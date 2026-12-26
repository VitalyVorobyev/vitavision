/**
 * Web Worker for running WASM-based CV algorithms off the main thread.
 *
 * Lazily loads WASM modules on first use. Accepts detection requests via
 * postMessage and returns results (or errors) with correlation IDs.
 *
 * This file is the Worker ENTRY POINT ONLY — the proxy spawns it via
 * `new Worker(new URL("./wasmWorker.ts", import.meta.url), { type: "module" })`,
 * so the filename must not change. All actual detection/adaptation logic
 * lives in `./worker/*`; those modules never touch `self`/`postMessage`.
 */

import type { CommandRequest, DetectionRequest, WorkerCommand, WorkerRequest, WorkerResponse } from "./worker/protocol";
import { handleChessCorners, handleChessCornersHeatmap } from "./worker/chessCorners";
import {
    handleCalibTarget,
    handleRenderTargetBundle,
    handlePuzzlepolePeriods,
    handleArucoDictionaries,
    handleRenderScreenTarget,
} from "./worker/calibTargets";
import { handlePuzzleboard, handlePuzzleboardGenPng } from "./worker/puzzleboard";
import { handlePuzzlepole } from "./worker/puzzlepole";
import {
    handleRinggrid,
    handleRinggridHeatmap,
    handleRenderRinggridBundle,
    handleRinggridPageSize,
    handleRinggridTarget,
    handleRenderRinggridScreenTarget,
} from "./worker/ringgrid";
import { handleRadsym, handleRadsymHeatmap } from "./worker/radsym";
import { handleTemplateMatch } from "./worker/corrmatch";
import { handleCaliper, handleLaserStripe, handleShapeMatch } from "./worker/visionMetrology";
import { createCameraSimulator, workerPngCodec, type SimulateCameraRequest } from "./worker/camsim";
import { handleCalibrateCamera, handleExportCalibration } from "./worker/calibration";
import type { CalibrateRequest, ExportCalibrationRequest } from "../calibration/solver";
import type { RingGridConfig } from "../../components/targetgen/types";
import type { HeatmapColormap } from "../heatmap";

export type { AlgorithmType, WorkerCommand, WorkerRequest, WorkerResponse } from "./worker/protocol";

async function runDetection(req: DetectionRequest): Promise<unknown> {
    const { algorithm, pixels, width, height, region } = req;
    const config = req.config as Record<string, unknown>;

    if (algorithm === "chess-corners") return handleChessCorners(pixels, width, height, config);
    if (algorithm === "ringgrid") return handleRinggrid(pixels, width, height, config);
    if (algorithm === "radsym") return handleRadsym(pixels, width, height, config);
    if (algorithm === "puzzleboard") return handlePuzzleboard(pixels, width, height, config);
    if (algorithm === "puzzlepole") return handlePuzzlepole(pixels, width, height, config);
    if (algorithm === "template-match") return handleTemplateMatch(pixels, width, height, config, region);
    if (algorithm === "shape-match") return handleShapeMatch(pixels, width, height, config, region);
    if (algorithm === "caliper") return handleCaliper(pixels, width, height, config, region);
    if (algorithm === "laser-stripe") return handleLaserStripe(pixels, width, height, config);
    return handleCalibTarget(algorithm, pixels, width, height, config);
}

const simulateCamera = createCameraSimulator(workerPngCodec);

interface Dispatched {
    result: unknown;
    transfer?: Transferable[];
}

const commandTable: Record<WorkerCommand, (req: CommandRequest) => Promise<Dispatched>> = {
    "radsym-heatmap": async (req) => {
        const heatmap = await handleRadsymHeatmap(
            req.pixels,
            req.width,
            req.height,
            req.config as Record<string, unknown>,
        );
        return { result: heatmap, transfer: [heatmap.rgba.buffer] };
    },
    "chess-corners-heatmap": async (req) => {
        const { config, colormap } = req.config as { config: Record<string, unknown>; colormap: HeatmapColormap };
        const heatmap = await handleChessCornersHeatmap(req.pixels, req.width, req.height, config, colormap);
        return { result: heatmap, transfer: [heatmap.rgba.buffer] };
    },
    "ringgrid-heatmap": async (req) => {
        const { config, colormap } = req.config as { config: Record<string, unknown>; colormap: HeatmapColormap };
        const heatmap = await handleRinggridHeatmap(req.pixels, req.width, req.height, config, colormap);
        return { result: heatmap, transfer: [heatmap.rgba.buffer] };
    },
    "puzzleboard-gen-png": async (req) => {
        const c = req.config as Record<string, unknown>;
        const rows = (c.rows as number) ?? 7;
        const cols = (c.cols as number) ?? 10;
        const cellSizeMm = (c.cellSizeMm as number) ?? 15;
        const dpi = (c.pngDpi as number) ?? 300;
        const genResult = await handlePuzzleboardGenPng(rows, cols, cellSizeMm, dpi);
        return { result: genResult, transfer: [genResult.png.buffer] };
    },
    "render-target-bundle": async (req) => {
        const bundleResult = await handleRenderTargetBundle(req.config);
        return { result: bundleResult, transfer: [bundleResult.png.buffer] };
    },
    "puzzlepole-periods": async () => ({ result: await handlePuzzlepolePeriods() }),
    "aruco-dictionaries": async () => ({ result: await handleArucoDictionaries() }),
    "ringgrid-target": async (req) => ({ result: await handleRinggridTarget(req.config as RingGridConfig) }),
    "render-ringgrid-bundle": async (req) => {
        const { targetJson, optionsJson } = req.config as { targetJson: string; optionsJson: string };
        const bundleResult = await handleRenderRinggridBundle(targetJson, optionsJson);
        return { result: bundleResult, transfer: [bundleResult.png.buffer] };
    },
    "ringgrid-page-size": async (req) => {
        const { targetJson, optionsJson } = req.config as { targetJson: string; optionsJson: string };
        const sizeResult = await handleRinggridPageSize(targetJson, optionsJson);
        return { result: sizeResult };
    },
    "render-screen-target": async (req) => {
        const { target, screen } = req.config as { target: unknown; screen: unknown };
        const bundle = await handleRenderScreenTarget(target, screen);
        return { result: bundle, transfer: [bundle.png.buffer] };
    },
    "render-ringgrid-screen-target": async (req) => {
        const { targetJson, optionsJson } = req.config as { targetJson: string; optionsJson: string };
        const bundle = await handleRenderRinggridScreenTarget(targetJson, optionsJson);
        return { result: bundle, transfer: [bundle.png.buffer] };
    },
    "simulate-camera": async (req) => {
        const view = await simulateCamera(req.config as SimulateCameraRequest);
        return { result: view, transfer: [view.png.buffer] };
    },
    "calibrate-camera": async (req) => ({ result: await handleCalibrateCamera(req.config as CalibrateRequest) }),
    "export-calibration": async (req) => ({
        result: await handleExportCalibration(req.config as ExportCalibrationRequest),
    }),
};

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
    const req = event.data;
    const { id } = req;

    try {
        // A request carries `algorithm` iff it is a detection request; a
        // missing `command` on that shape is equivalent to "detect". Commands
        // never carry `algorithm` (see worker/protocol.ts).
        const { result, transfer } =
            "algorithm" in req
                ? { result: await runDetection(req), transfer: undefined }
                : await commandTable[req.command](req);
        (self as unknown as Worker).postMessage({ id, result } satisfies WorkerResponse, transfer ?? []);
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        (self as unknown as Worker).postMessage({ id, error: message } satisfies WorkerResponse);
    }
};
