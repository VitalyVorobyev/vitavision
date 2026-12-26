import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { exportFor, found } from "../../lib/calibration/__fixtures__/worker";
import { defaultCalibrationTarget } from "../../lib/calibration/target";
import { installStaleChunkReload } from "../../lib/staleChunk";
import { decodeImageBlob, ImageTooLargeError } from "../../lib/wasm/imageDecoder";
import { calibrateCameraWasm, detectCharucoWasm, simulateCameraWasm } from "../../lib/wasm/wasmWorkerProxy";
import { useCalibrationStore } from "./useCalibrationStore";

vi.mock("../../lib/wasm/wasmWorkerProxy", () => ({
    detectCharucoWasm: vi.fn(),
    detectChessboardWasm: vi.fn(),
    detectMarkerboardWasm: vi.fn(),
    detectPuzzleboardWasm: vi.fn(),
    detectRinggridWasm: vi.fn(),
    calibrateCameraWasm: vi.fn(),
    simulateCameraWasm: vi.fn(),
}));
vi.mock("../../lib/wasm/imageDecoder", async (original) => ({
    ...(await original<object>()),
    decodeImageBlob: vi.fn(),
}));

const store = useCalibrationStore.getState;
const statuses = () => store().views.map((v) => v.reason?.kind ?? v.status);
const file = (name: string) => new File(["x"], name, { type: "image/png" });

/** What every photo's file holds; only its header is read. */
let photo = "GIF89a";
let nextUrl = 0;
const revoked: string[] = [];

beforeEach(() => {
    store().setTarget(defaultCalibrationTarget("charuco"));
    vi.stubGlobal("fetch", () => Promise.resolve(new Response(photo)));
    URL.createObjectURL = () => `blob:${nextUrl++}`;
    URL.revokeObjectURL = (url) => void revoked.push(url);
    vi.mocked(decodeImageBlob).mockImplementation(() =>
        Promise.resolve({ pixels: new Uint8Array(4), width: 400, height: 300 }),
    );
    vi.mocked(detectCharucoWasm).mockResolvedValue(found);
    vi.mocked(calibrateCameraWasm).mockImplementation((request) =>
        Promise.resolve({ calibration: exportFor(request), runtimeMs: 5 }),
    );
});

afterEach(() => {
    store().clear();
    revoked.length = 0;
    photo = "GIF89a";
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

async function solvedSession(count = 3): Promise<void> {
    store().addFiles(Array.from({ length: count }, (_, i) => file(`${i}.png`)));
    await store().detect();
    await store().solve();
}

describe("detection", () => {
    it("goes on past views that fail, each with its reason", async () => {
        vi.mocked(decodeImageBlob)
            .mockRejectedValueOnce(new Error("InvalidStateError"))
            .mockRejectedValueOnce(new ImageTooLargeError(6000, 4000));
        vi.mocked(detectCharucoWasm)
            .mockRejectedValueOnce(new Error("bad board"))
            .mockResolvedValueOnce({ detection: { corners: [] } });
        store().addFiles(["a", "b", "c", "d", "e"].map(file));
        expect(statuses()).toEqual(Array(5).fill("queued"));
        await store().detect();
        expect(statuses()).toEqual(["cannot-decode", "too-large", "detector-failed", "no-target", "detected"]);
        expect(store().detecting).toBe(false);
        expect(store().views[4]!.frame).toEqual({ width: 400, height: 300, orientation: 1 });
    });

    it("allows larger photos for corners than for rings", async () => {
        const limitFor = async (kind: "charuco" | "ringgrid") => {
            store().clear();
            store().setTarget(defaultCalibrationTarget(kind));
            store().addFiles([file("a")]);
            await store().detect();
            return vi.mocked(decodeImageBlob).mock.lastCall![1];
        };
        // A photo of 4000 x 3000 is searched for either, one of 6000 x 4000 or 8000 x 6000 only for corners.
        expect(await limitFor("charuco")).toBeGreaterThanOrEqual(48e6);
        const rings = await limitFor("ringgrid");
        expect(rings).toBeGreaterThanOrEqual(12e6);
        expect(rings).toBeLessThan(24e6);
    });

    it("does not search a photo whose orientation cannot be told", async () => {
        photo = "a format of its own";
        store().addFiles([file("a")]);
        await store().detect();
        expect(statuses()).toEqual(["unknown-orientation"]);
        expect(detectCharucoWasm).not.toHaveBeenCalled();
    });

    it("runs one view at a time and can be cancelled and resumed", async () => {
        const answers: Array<(v: unknown) => void> = [];
        vi.mocked(detectCharucoWasm).mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
        store().addFiles(["a", "b"].map(file));
        const run = store().detect();
        await vi.waitFor(() => expect(answers).toHaveLength(1));
        expect(statuses()).toEqual(["detecting", "queued"]);

        store().cancelDetection();
        expect(statuses()).toEqual(["queued", "queued"]);
        answers[0]!(found);
        await run;
        // The answer that came after the cancellation is dropped.
        expect(statuses()).toEqual(["queued", "queued"]);
        expect(store().detecting).toBe(false);

        vi.mocked(detectCharucoWasm).mockResolvedValue(found);
        await store().detect();
        expect(statuses()).toEqual(["detected", "detected"]);
    });

    it("a new target sends every view back to the queue", async () => {
        store().addFiles([file("a")]);
        await store().detect();
        store().setTarget({ kind: "chessboard", config: { squareSizeMm: 20 } });
        expect(statuses()).toEqual(["queued"]);
    });
});

describe("solving", () => {
    it("reports the errors of each view, and any change makes the result stale", async () => {
        await solvedSession();
        const { report, stale, views } = store();
        expect(stale).toBe(false);
        expect(views.map((v) => v.rmsPx)).toEqual([0.1, 0.2, 0.3].map((v): unknown => expect.closeTo(v, 12)));
        expect(report!.rmsPx).toBeCloseTo(Math.sqrt((0.01 + 0.04 + 0.09) / 3), 12);
        expect(report!.meanPx).toBeCloseTo(0.2, 12);
        expect(report!.pointCount).toBe(36);
        expect(report!.parameters.find((p) => p.name === "fx")).toMatchObject({ value: 1000, sigma: 2 });
        expect(report!.parameters.find((p) => p.name === "k3")).toMatchObject({ sigma: null, estimated: false });
        // Every pose above faces the camera.
        expect(report!.weakTilt).toBe(true);

        store().setExcluded(views[0]!.id, true);
        expect(store().stale).toBe(true);
        expect(store().report).toBe(report);
        await store().solve();
        // Two views are not enough: the old report stays, marked stale.
        expect(store().problem).toEqual({ kind: "too-few-views", usable: 2, needed: 3 });
        store().setExcluded(views[0]!.id, false);
        expect(store().problem).toBeNull();
        await store().solve();
        expect(store().stale).toBe(false);
        store().setOptions({ distortion: ["k1"], robustScalePx: null });
        expect(store().stale).toBe(true);
    });

    it("a change while solving leaves the arriving result stale; a cleared session drops it", async () => {
        store().addFiles(["a", "b", "c", "d"].map(file));
        await store().detect();
        const running = store().solve();
        store().removeView(store().views[3]!.id);
        await running;
        expect(store().report!.views).toHaveLength(4);
        expect(store().stale).toBe(true);

        const dropped = store().solve();
        store().clear();
        await dropped;
        expect(store().report).toBeNull();
        expect(store().solving).toBe(false);
    });

    it("names too little tilt, and passes another failure on", async () => {
        vi.mocked(calibrateCameraWasm).mockRejectedValueOnce(
            new Error("the 3 views do not determine the camera intrinsics: parallel"),
        );
        await solvedSession();
        expect(store().problem).toEqual({ kind: "too-little-tilt" });
        vi.mocked(calibrateCameraWasm).mockRejectedValueOnce(new Error("boom"));
        await store().solve();
        expect(store().problem).toEqual({ kind: "solver-failed", message: "boom" });
    });
});

describe("photos", () => {
    it("revokes the blob URLs of removed views", () => {
        store().addFiles(["a", "b"].map(file));
        const [a, b] = store().views;
        store().removeView(a!.id);
        expect(revoked).toEqual([a!.src]);
        store().clear();
        expect(revoked).toEqual([a!.src, b!.src]);
        expect(store().views).toEqual([]);
    });

    it("cancelling the sample keeps the photos added meanwhile, and the target from before", async () => {
        const target = { kind: "chessboard", config: { squareSizeMm: 30 } } as const;
        store().setTarget(target);
        let release = () => {};
        vi.mocked(simulateCameraWasm).mockResolvedValueOnce({ png: new Uint8Array(4) } as never);
        vi.mocked(simulateCameraWasm).mockImplementationOnce(
            () => new Promise((resolve) => (release = () => resolve({ png: new Uint8Array(4) } as never))),
        );
        const loading = store().loadSample();
        await vi.waitFor(() => expect(store().views).toHaveLength(1));
        const sample = store().views[0]!;
        store().addFiles([file("own")]);
        store().cancelSample();
        release();
        await loading;
        expect(store().views.map((v) => v.name)).toEqual(["own"]);
        expect(revoked).toEqual([sample.src]);
        expect(store().target).toEqual(target);
        expect(store().loadingSample).toBe(false);
    });

    it("uploads block an automatic reload, the sample set does not and carries its truth", async () => {
        const reload = vi.fn();
        const stop = installStaleChunkReload(reload);
        const fail = () => window.dispatchEvent(new Event("vite:preloadError", { cancelable: true }));
        sessionStorage.clear();
        store().addFiles([file("a")]);
        fail();
        expect(reload).not.toHaveBeenCalled();
        expect(store().truth).toBeNull();

        vi.mocked(simulateCameraWasm).mockResolvedValue({ png: new Uint8Array(4) } as never);
        await store().loadSample();
        expect(store().views).toHaveLength(12);
        expect(store().views.every((v) => v.status === "queued")).toBe(true);
        expect(store().truth!.cx).toBe(639.5);
        fail();
        expect(reload).toHaveBeenCalledTimes(1);
        stop();
        store().addFiles([file("own")]);
        expect(store().truth).toBeNull();
    });
});
