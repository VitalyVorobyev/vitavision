import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RunRegion } from "../../../../lib/types";
import * as proxy from "../../../../lib/wasm/wasmWorkerProxy";
import { loadAllAlgorithms } from "../registry";

vi.mock("../../../../lib/wasm/wasmWorkerProxy", () => ({
    detectChessCornersWasm: vi.fn().mockResolvedValue({}),
    detectChessboardWasm: vi.fn().mockResolvedValue({}),
    detectCharucoWasm: vi.fn().mockResolvedValue({}),
    detectMarkerboardWasm: vi.fn().mockResolvedValue({}),
    detectRinggridWasm: vi.fn().mockResolvedValue({}),
    detectRadsymWasm: vi.fn().mockResolvedValue({}),
    detectPuzzleboardWasm: vi.fn().mockResolvedValue({}),
    detectPuzzlepoleWasm: vi.fn().mockResolvedValue({}),
    matchTemplateWasm: vi.fn().mockResolvedValue({}),
    matchShapeWasm: vi.fn().mockResolvedValue({}),
    measureCaliperWasm: vi.fn().mockResolvedValue({}),
    extractLaserStripeWasm: vi.fn().mockResolvedValue({}),
}));

const DETECT: Record<string, keyof typeof proxy> = {
    "chess-corners": "detectChessCornersWasm",
    chessboard: "detectChessboardWasm",
    charuco: "detectCharucoWasm",
    markerboard: "detectMarkerboardWasm",
    ringgrid: "detectRinggridWasm",
    radsym: "detectRadsymWasm",
    puzzleboard: "detectPuzzleboardWasm",
    puzzlepole: "detectPuzzlepoleWasm",
    "template-match": "matchTemplateWasm",
    "shape-match": "matchShapeWasm",
    caliper: "measureCaliperWasm",
    "laser-stripe": "extractLaserStripeWasm",
};

const REGIONS: Record<RunRegion["shape"], RunRegion> = {
    box: { shape: "box", x: 1, y: 2, width: 30, height: 40 },
    line: { shape: "line", x0: 1, y0: 2, x1: 30, y1: 40 },
};

describe("the stored config is the WASM document", () => {
    beforeEach(() => vi.clearAllMocks());

    it("reaches the worker exactly as stored, for every algorithm, preset and sample default", async () => {
        for (const algo of await loadAllAlgorithms()) {
            const configs = [
                algo.initialConfig,
                ...(algo.presets ?? []).map((p) => p.config),
                ...Object.values(algo.sampleDefaults ?? {}),
            ];
            const call = vi.mocked(proxy[DETECT[algo.id]!] as typeof proxy.detectRadsymWasm);
            for (const config of configs) {
                call.mockClear();
                const region = algo.region && REGIONS[algo.region.shape];
                await algo.runWasm!({ pixels: new Uint8Array(4), width: 1, height: 1, config, region });
                expect(call, algo.id).toHaveBeenCalledTimes(1);
                expect(call.mock.calls[0]![3], algo.id).toBe(config);
                expect((call.mock.calls[0] as unknown[])[4], algo.id).toBe(region);
            }
        }
    });

    it("an algorithm that reads a region refuses to run without one", async () => {
        const readers = (await loadAllAlgorithms()).filter((algo) => algo.region);
        expect(readers.map((algo) => algo.id)).toEqual(["template-match", "shape-match", "caliper"]);
        for (const algo of readers) {
            const config = algo.initialConfig;
            await expect(
                algo.runWasm!({ pixels: new Uint8Array(4), width: 1, height: 1, config }),
                algo.id,
            ).rejects.toThrow(/^Draw a /);
        }
    });

    it("radsym attaches its config to the result, for the heatmap overlay", async () => {
        const [radsym] = (await loadAllAlgorithms()).filter((a) => a.id === "radsym");
        const result = (await radsym!.runWasm!({
            pixels: new Uint8Array(4),
            width: 1,
            height: 1,
            config: radsym!.initialConfig,
        })) as Record<string, unknown>;
        expect(result._heatmapConfig).toBe(radsym!.initialConfig);
    });
});

describe("the editor's markerboard presets", () => {
    it("keep circle polarity on the generator's parity rule (white iff column + row is even)", async () => {
        const algo = (await loadAllAlgorithms()).find((a) => a.id === "markerboard")!;
        const configs = [algo.initialConfig, ...algo.presets!.map((p) => p.config)] as Array<{
            board: { circles: Array<{ cell: { i: number; j: number }; polarity: string }> };
        }>;
        for (const config of configs) {
            expect(config.board.circles).toHaveLength(3);
            for (const { cell, polarity } of config.board.circles) {
                expect(polarity, `(i ${cell.i}, j ${cell.j})`).toBe((cell.i + cell.j) % 2 === 0 ? "white" : "black");
            }
        }
    });
});
