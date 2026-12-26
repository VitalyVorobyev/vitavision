import { Toaster, TooltipProvider } from "@vitavision/ui";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { exportFor, found } from "../lib/calibration/__fixtures__/worker";
import { DEFAULT_SOLVE_OPTIONS } from "../lib/calibration/solver";
import { defaultCalibrationTarget } from "../lib/calibration/target";
import { calibrateLink } from "../lib/calibration/targetParam";
import { decodeImageBlob } from "../lib/wasm/imageDecoder";
import { calibrateCameraWasm, detectCharucoWasm, exportCalibrationWasm } from "../lib/wasm/wasmWorkerProxy";
import { useCalibrationStore } from "../store/calibration/useCalibrationStore";
import Calibrate from "./Calibrate";

vi.mock("../lib/wasm/wasmWorkerProxy", () => ({
    arucoDictionariesWasm: vi.fn(() => Promise.resolve(["DICT_4X4_250"])),
    detectCharucoWasm: vi.fn(),
    detectChessboardWasm: vi.fn(),
    detectMarkerboardWasm: vi.fn(),
    detectPuzzleboardWasm: vi.fn(),
    detectRinggridWasm: vi.fn(),
    calibrateCameraWasm: vi.fn(),
    exportCalibrationWasm: vi.fn(),
    simulateCameraWasm: vi.fn(),
}));
vi.mock("../lib/wasm/imageDecoder", async (original) => ({
    ...(await original<object>()),
    decodeImageBlob: vi.fn(),
}));
// The canvas has no size in jsdom; the browser test covers it.
vi.mock("../components/calibrate/PhotoStage", () => ({
    default: ({ view }: { view: { name: string } }) => <h2>Stage: {view.name}</h2>,
}));

const store = useCalibrationStore.getState;
function Address() {
    const { pathname, search } = useLocation();
    return <output data-testid="address">{decodeURIComponent(pathname + search)}</output>;
}

const show = (url = "/tools/calibrate") =>
    render(
        <HelmetProvider>
            <MemoryRouter initialEntries={[url]}>
                <TooltipProvider>
                    <Calibrate />
                </TooltipProvider>
                <Toaster />
                <Address />
            </MemoryRouter>
        </HelmetProvider>,
    );

/** Choose `count` photos in the page's file input. */
function choose(count: number): void {
    const files = Array.from({ length: count }, (_, i) => new File(["x"], `photo-${i + 1}.png`, { type: "image/png" }));
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files } });
}
/** Below 1024 px the panels are tabs. */
const narrow = () =>
    vi.stubGlobal("matchMedia", (query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    }));
const button = (name: string) => screen.findByRole<HTMLButtonElement>("button", { name });
const row = (name: RegExp) => screen.getByRole("row", { name });

beforeEach(() => {
    store().setTarget(defaultCalibrationTarget("charuco"));
    store().setOptions(DEFAULT_SOLVE_OPTIONS);
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("GIF89a")));
    let next = 0;
    URL.createObjectURL = () => `blob:${next++}`;
    URL.revokeObjectURL = () => undefined;
    vi.mocked(decodeImageBlob).mockResolvedValue({ pixels: new Uint8Array(4), width: 400, height: 300 });
    vi.mocked(detectCharucoWasm).mockResolvedValue(found);
    vi.mocked(calibrateCameraWasm).mockImplementation((request) =>
        Promise.resolve({ calibration: exportFor(request), runtimeMs: 5 }),
    );
});

afterEach(() => {
    store().clear();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

describe("the calibration page", () => {
    it("starts with the target and the photos, and nothing else", async () => {
        show();
        expect(await button("Load sample")).toBeEnabled();
        expect(screen.getByText("Photos stay on this device.")).toBeInTheDocument();
        expect(screen.getByRole("spinbutton", { name: "Rows" })).toBeInTheDocument();
        expect(screen.queryByText("Result")).not.toBeInTheDocument();
    });

    it("takes the target from the link, and the address follows an edit", async () => {
        const target = defaultCalibrationTarget("chessboard");
        if (target.kind === "chessboard") target.config.squareSizeMm = 29.87;
        show(calibrateLink(target));
        await waitFor(() => expect(store().target).toEqual(target));
        const size = screen.getByRole("spinbutton", { name: /Square size/ });
        fireEvent.change(size, { target: { value: "30" } });
        fireEvent.blur(size);
        expect(store().target).toEqual({ kind: "chessboard", config: { squareSizeMm: 30 } });
        const edited = decodeURIComponent(calibrateLink(store().target));
        await waitFor(() => expect(screen.getByTestId("address")).toHaveTextContent(edited));
    });

    it("detects and solves by itself, and solves again without an excluded photo", async () => {
        show();
        choose(5);
        expect(await screen.findByText("Target found in 5 of 5")).toBeInTheDocument();
        expect(await screen.findByText("5 of 5")).toBeInTheDocument();
        expect(within(screen.getByRole("table", { name: "Camera parameters" })).getByText("fx")).toBeInTheDocument();
        // The export says sigma 2 for every parameter.
        expect(screen.getByRole("row", { name: /^fx/ })).toHaveTextContent("fx1000.02.0");
        expect(screen.queryByText("Truth")).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("checkbox", { name: "Include photo-5.png" }));
        expect(await screen.findByText("4 of 5")).toBeInTheDocument();
        expect(row(/photo-5/)).toHaveTextContent("Excluded");
        expect(vi.mocked(calibrateCameraWasm).mock.lastCall![0].views).toHaveLength(4);
        // The checkbox is not a click on the row.
        expect(screen.getByRole("heading", { name: "Stage: photo-1.png" })).toBeInTheDocument();
    });

    it("says why a photo is unusable and that too few are left", async () => {
        vi.mocked(detectCharucoWasm).mockResolvedValue({ detection: { corners: [] } });
        show();
        choose(2);
        expect(await screen.findByText("0 usable, 3 needed")).toBeInTheDocument();
        expect(screen.getAllByText("Target not found")).toHaveLength(2);
        expect(calibrateCameraWasm).not.toHaveBeenCalled();
    });

    it("marks a result that can no longer be updated as out of date and locks its downloads", async () => {
        show();
        choose(3);
        expect(await button("OpenCV")).toBeEnabled();
        fireEvent.click(await button("Remove photo-3.png"));
        expect(await screen.findByText("Out of date")).toBeInTheDocument();
        expect(screen.getByText("2 usable, 3 needed")).toBeInTheDocument();
        // The three it was solved from, not "3 of 2".
        expect(screen.queryByText(/of 2$/, { selector: "dd" })).not.toBeInTheDocument();
        expect(await button("OpenCV")).toBeDisabled();
    });

    it("offers to solve again after the solver failed", async () => {
        vi.mocked(calibrateCameraWasm).mockRejectedValueOnce(new Error("worker lost"));
        show();
        choose(3);
        fireEvent.click(await button("Solve again"));
        expect(await screen.findByTestId("calibration-rms")).toBeInTheDocument();
        expect(screen.queryByText("Calibration failed")).not.toBeInTheDocument();
    });

    it("stops detecting on Cancel and goes on with Detect", async () => {
        let release = () => {};
        vi.mocked(detectCharucoWasm).mockImplementationOnce(
            () => new Promise((resolve) => (release = () => resolve(found))),
        );
        show();
        choose(4);
        await waitFor(() => expect(detectCharucoWasm).toHaveBeenCalled());
        expect(screen.getByRole("progressbar", { name: "Detecting" })).toBeInTheDocument();
        fireEvent.click(await button("Cancel"));
        release();
        fireEvent.click(await button("Detect"));
        expect(await screen.findByText("4 of 4")).toBeInTheDocument();
    });

    it("on a narrow screen arrow keys move through the photos, and Enter opens one", async () => {
        narrow();
        show();
        choose(3);
        await screen.findByTestId("calibration-rms");
        const tab = (name: string) => screen.getByRole("tab", { name });
        fireEvent.click(tab("Photos"));
        row(/photo-1/).focus();
        fireEvent.keyDown(row(/photo-1/), { key: "ArrowDown" });
        expect(row(/photo-2/)).toHaveFocus();
        expect(tab("Photos")).toHaveAttribute("aria-selected", "true");

        fireEvent.keyDown(row(/photo-2/), { key: "Enter" });
        expect(tab("View")).toHaveAttribute("aria-selected", "true");
        expect(tab("View")).toHaveFocus();
        expect(screen.getByRole("heading", { name: "Stage: photo-2.png" })).toBeInTheDocument();
    });

    it("on a narrow screen the photos say that their numbers are out of date", async () => {
        narrow();
        show();
        choose(3);
        await screen.findByTestId("calibration-rms");
        fireEvent.click(screen.getByRole("tab", { name: "Photos" }));
        const panel = within(screen.getByRole("tabpanel", { name: "Photos" }));
        expect(panel.queryByText("Out of date")).not.toBeInTheDocument();
        fireEvent.click(await button("Remove photo-3.png"));
        expect(await panel.findByText("Out of date")).toBeInTheDocument();
    });

    it("removing photos keeps the focus: next row, the one before, then adding photos", async () => {
        show();
        choose(3);
        await screen.findByTestId("calibration-rms");
        const remove = async (name: string) => {
            const control = await button(`Remove ${name}`);
            control.focus();
            fireEvent.click(control);
        };
        await remove("photo-2.png");
        expect(row(/photo-3/)).toHaveFocus();
        await remove("photo-3.png");
        expect(row(/photo-1/)).toHaveFocus();
        await remove("photo-1.png");
        expect(await button("Choose photos…")).toHaveFocus();
    });

    it("says that a link's target is not readable, and drops it from the address", async () => {
        show('/tools/calibrate?target={"kind":"charuco"}');
        expect(await screen.findByText("The link's target is not readable")).toBeInTheDocument();
        await waitFor(() => expect(screen.getByTestId("address")).toHaveTextContent(/^\/tools\/calibrate$/));
    });

    it("the JSON names the image size and the photo of each pose", async () => {
        const saved: Blob[] = [];
        show();
        choose(3);
        const json = await button("JSON");
        URL.createObjectURL = (blob) => `blob:${saved.push(blob as Blob)}`;
        fireEvent.click(json);
        const file = JSON.parse(await saved[0]!.text()) as Record<string, unknown>;
        expect(file).toMatchObject({ width: 400, height: 300, camera: { intrinsics: { fx: 1000 } } });
        expect(file["cam_se3_target"]).toEqual(
            [1, 2, 3].map((i) => ({ photo: `photo-${i}.png`, rotation: [0, 0, 0, 1], translation: [0, 0, 1] })),
        );
    });

    it("says what to turn off for Kalibr, without asking the library", async () => {
        show();
        choose(3);
        await button("Kalibr");
        const solves = vi.mocked(calibrateCameraWasm).mock.calls.length;
        fireEvent.click(screen.getByText("k3"));
        await waitFor(() => expect(calibrateCameraWasm).toHaveBeenCalledTimes(solves + 1));
        await waitFor(async () => expect(await button("Kalibr")).toBeEnabled());
        fireEvent.click(await button("Kalibr"));
        expect(await screen.findByText("Turn off k3 for Kalibr")).toBeInTheDocument();
        expect(exportCalibrationWasm).not.toHaveBeenCalled();
    });

    it("names the format in the message when a file cannot be made", async () => {
        vi.mocked(exportCalibrationWasm).mockRejectedValue(new Error("no place for it"));
        show();
        choose(3);
        fireEvent.click(await button("Kalibr"));
        await waitFor(() =>
            expect(exportCalibrationWasm).toHaveBeenCalledWith(
                expect.objectContaining({ format: "kalibr", width: 400, height: 300 }),
            ),
        );
        expect(await screen.findByText("No Kalibr file: no place for it")).toBeInTheDocument();
    });
});
