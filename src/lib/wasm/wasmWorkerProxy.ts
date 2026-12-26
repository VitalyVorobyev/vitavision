/**
 * Main-thread typed API for communicating with the WASM Web Worker.
 *
 * Spawns the Worker lazily on first call and uses Transferable ArrayBuffers
 * for zero-copy pixel transfer.
 */

import type { AlgorithmType, WorkerCommand, WorkerResponse } from "./worker/protocol";
import type { RingGridConfig } from "../../components/targetgen/types";
import type { SimulateCameraRequest, SimulateCameraResult } from "./worker/camsim";
import type { CalibrateRequest, CalibrateResult, ExportCalibrationRequest } from "../calibration/solver";
import type { InterchangeFiles } from "@vitavision/calibration";
import type { HeatmapColormap, HeatmapImage } from "../heatmap";
import type {
    BoxRegion,
    CaliperResult,
    LaserStripeResult,
    LineRegion,
    RunRegion,
    ShapeMatchResult,
    TemplateMatchResult,
} from "../types";

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
    if (!worker) {
        worker = new Worker(new URL("./wasmWorker.ts", import.meta.url), { type: "module" });
        worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
            const { id, result, error } = event.data;
            const entry = pending.get(id);
            if (!entry) return;
            pending.delete(id);
            if (error) {
                entry.reject(new Error(error));
            } else {
                entry.resolve(result);
            }
        };
        worker.onerror = (event) => {
            // Reject all pending requests on worker crash
            const err = new Error(`WASM Worker error: ${event.message}`);
            for (const entry of pending.values()) {
                entry.reject(err);
            }
            pending.clear();
            worker = null;
        };
    }
    return worker;
}

function postDetection(
    algorithm: AlgorithmType,
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
    region?: RunRegion,
): Promise<unknown> {
    return new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });

        const w = getWorker();
        w.postMessage(
            { id, algorithm, pixels, width, height, config, region },
            [pixels.buffer], // Transfer ownership for zero-copy
        );
    });
}

/** Post a non-detection command. Commands never carry `algorithm` — the
 * command name alone selects the worker-side handler (see worker/protocol.ts). */
function postCommand(
    command: WorkerCommand,
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<unknown> {
    return new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });

        const w = getWorker();
        w.postMessage(
            { id, command, pixels, width, height, config },
            [pixels.buffer], // Transfer ownership for zero-copy
        );
    });
}

// ── Typed public API ─────────────────────────────────────────────────────────

export async function detectChessCornersWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<unknown> {
    return postDetection("chess-corners", pixels, width, height, config);
}

export async function detectChessboardWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<unknown> {
    return postDetection("chessboard", pixels, width, height, config);
}

export async function detectCharucoWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<unknown> {
    return postDetection("charuco", pixels, width, height, config);
}

export async function detectMarkerboardWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<unknown> {
    return postDetection("markerboard", pixels, width, height, config);
}

export async function detectRinggridWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<unknown> {
    return postDetection("ringgrid", pixels, width, height, config);
}

export async function detectRadsymWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<unknown> {
    return postDetection("radsym", pixels, width, height, config);
}

export async function detectPuzzleboardWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<unknown> {
    return postDetection("puzzleboard", pixels, width, height, config);
}

export async function detectPuzzlepoleWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<unknown> {
    return postDetection("puzzlepole", pixels, width, height, config);
}

/** Matches of the template cut from `region` (corrmatch). */
export async function matchTemplateWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
    region: BoxRegion,
): Promise<TemplateMatchResult> {
    return postDetection("template-match", pixels, width, height, config, region) as Promise<TemplateMatchResult>;
}

/** Matches of the edge model taught from `region` (vision-metrology). */
export async function matchShapeWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
    region: BoxRegion,
): Promise<ShapeMatchResult> {
    return postDetection("shape-match", pixels, width, height, config, region) as Promise<ShapeMatchResult>;
}

/** Edges and edge pairs along `region` (vision-metrology). */
export async function measureCaliperWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
    region: LineRegion,
): Promise<CaliperResult> {
    return postDetection("caliper", pixels, width, height, config, region) as Promise<CaliperResult>;
}

/** The centre of a bright stripe, one sample per row or column (vision-metrology). */
export async function extractLaserStripeWasm(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<LaserStripeResult> {
    return postDetection("laser-stripe", pixels, width, height, config) as Promise<LaserStripeResult>;
}

export async function generatePuzzleboardPngWasm(
    rows: number,
    cols: number,
    cellSizeMm: number,
    pngDpi: number,
): Promise<{ png: Uint8Array; mimeType: string }> {
    return postCommand("puzzleboard-gen-png", new Uint8Array(0), 0, 0, { rows, cols, cellSizeMm, pngDpi }) as Promise<{
        png: Uint8Array;
        mimeType: string;
    }>;
}

export async function renderTargetBundleWasm(
    doc: unknown,
): Promise<{ svg: string; dxf: string; json: string; png: Uint8Array }> {
    return postCommand("render-target-bundle", new Uint8Array(0), 0, 0, doc) as Promise<{
        svg: string;
        dxf: string;
        json: string;
        png: Uint8Array;
    }>;
}

export async function puzzlepolePeriodsWasm(): Promise<Array<[number, number]>> {
    return postCommand("puzzlepole-periods", new Uint8Array(0), 0, 0, {}) as Promise<Array<[number, number]>>;
}

/** Every ArUco / AprilTag dictionary name the library can print (`list_aruco_dictionaries()`). */
export async function arucoDictionariesWasm(): Promise<string[]> {
    return postCommand("aruco-dictionaries", new Uint8Array(0), 0, 0, {}) as Promise<string[]>;
}

/** The library-built `ringgrid.target.v6` spec (JSON text) of a ring-grid config; rejects with the library's message. */
export async function ringgridTargetJsonWasm(config: RingGridConfig): Promise<string> {
    return postCommand("ringgrid-target", new Uint8Array(0), 0, 0, config) as Promise<string>;
}

export async function renderRinggridBundleWasm(
    targetJson: string,
    optionsJson: string,
): Promise<{ svg: string; dxf: string; json: string; png: Uint8Array }> {
    return postCommand("render-ringgrid-bundle", new Uint8Array(0), 0, 0, { targetJson, optionsJson }) as Promise<{
        svg: string;
        dxf: string;
        json: string;
        png: Uint8Array;
    }>;
}

export async function ringgridBoardSizeMmWasm(targetJson: string, optionsJson: string): Promise<[number, number]> {
    return postCommand("ringgrid-page-size", new Uint8Array(0), 0, 0, { targetJson, optionsJson }) as Promise<
        [number, number]
    >;
}

export async function generateRadsymHeatmap(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
): Promise<HeatmapImage> {
    return postCommand("radsym-heatmap", pixels, width, height, config) as Promise<HeatmapImage>;
}

/** The response map of a chess-corners config (ChESS response or Radon heatmap), coloured and placed. */
export async function generateChessCornersHeatmap(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
    colormap: HeatmapColormap,
): Promise<HeatmapImage> {
    return postCommand("chess-corners-heatmap", pixels, width, height, { config, colormap }) as Promise<HeatmapImage>;
}

/** The proposal vote map of a ring-grid config, coloured. */
export async function generateRinggridHeatmap(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: unknown,
    colormap: HeatmapColormap,
): Promise<HeatmapImage> {
    return postCommand("ringgrid-heatmap", pixels, width, height, { config, colormap }) as Promise<HeatmapImage>;
}

/** Render a chessboard / ChArUco / PuzzleBoard as a native-resolution screen PNG
 * (`png` bytes are transferred, not copied) plus the library's JSON sidecar. */
export async function renderScreenTargetWasm(
    target: unknown,
    screen: unknown,
): Promise<{ png: Uint8Array; json: string }> {
    return postCommand("render-screen-target", new Uint8Array(0), 0, 0, { target, screen }) as Promise<{
        png: Uint8Array;
        json: string;
    }>;
}

/** Fit and render a ring grid as a native-resolution screen PNG. `json` is the
 * fitted detector spec; `metadata` is the realised screen geometry. */
export async function renderRinggridScreenTargetWasm(
    targetJson: string,
    optionsJson: string,
): Promise<{ png: Uint8Array; json: string; metadata: unknown }> {
    return postCommand("render-ringgrid-screen-target", new Uint8Array(0), 0, 0, {
        targetJson,
        optionsJson,
    }) as Promise<{ png: Uint8Array; json: string; metadata: unknown }>;
}

/** The camera view of a generated target (rendered page warped through the simulated camera) and its ground truth. */
export async function simulateCameraWasm(request: SimulateCameraRequest): Promise<SimulateCameraResult> {
    return postCommand("simulate-camera", new Uint8Array(0), 0, 0, request) as Promise<SimulateCameraResult>;
}

/** Calibrate one camera from the point pairs of its views; rejects with the library's message. */
export async function calibrateCameraWasm(request: CalibrateRequest): Promise<CalibrateResult> {
    return postCommand("calibrate-camera", new Uint8Array(0), 0, 0, request) as Promise<CalibrateResult>;
}

/** A calibration as an OpenCV, ROS or Kalibr file; rejects when the format cannot hold the camera. */
export async function exportCalibrationWasm(request: ExportCalibrationRequest): Promise<InterchangeFiles> {
    return postCommand("export-calibration", new Uint8Array(0), 0, 0, request) as Promise<InterchangeFiles>;
}
