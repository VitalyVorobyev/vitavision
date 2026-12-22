import type { AlgorithmDefinition, DiagnosticEntry } from "../types";
import type { CalibrationTargetResult } from "../../../../lib/types";
import { detectChessboardWasm } from "../../../../lib/wasm/wasmWorkerProxy";
import {
    calibrationCornerFeatures,
    calibrationSummary,
    calibRawResult,
    ranSweep,
    uncertaintyDiagnostics,
} from "./shared";
import { createBoardForm } from "../createConfigForm";
import { keepRunConfig } from "../runConfig";
import { initialConfig } from "./chessboard/config";
import { schema } from "./chessboard/schema";
import { sweepUi, ui } from "./chessboard/ui";

const toDiagnostics = (result: CalibrationTargetResult): DiagnosticEntry[] => {
    const entries: DiagnosticEntry[] = [];
    if (result.summary.corner_count === 0) {
        entries.push({
            level: "error",
            message: "No corners detected",
            detail: `Check that the image contains a chessboard pattern, or lower the ${ranSweep(result) ? "response" : "corner strength"} threshold.`,
        });
    } else if (result.summary.corner_count < 10) {
        entries.push({
            level: "warning",
            message: `Low corner count: ${result.summary.corner_count}`,
            detail: "The board may be partially occluded or the expected size may be wrong.",
        });
    }
    return [...entries, ...uncertaintyDiagnostics(result)];
};

export const chessboardAlgorithm: AlgorithmDefinition = {
    id: "chessboard",
    title: "Chessboard",
    description: "Detect labeled chessboard corner grid with subpixel accuracy.",
    initialConfig,
    executionModes: ["wasm"],
    sampleDefaults: {
        chessboard: { ...initialConfig },
    },
    ConfigComponent: createBoardForm({ schema, ui, sweepUi }),
    run: () => Promise.reject(new Error("Chessboard detection is only available via client-side WASM.")),
    runWasm: async ({ pixels, width, height, config }) =>
        keepRunConfig(await detectChessboardWasm(pixels, width, height, config), config),
    toFeatures: (result, runId) => calibrationCornerFeatures(result as CalibrationTargetResult, runId, "chessboard"),
    summary: (result) => calibrationSummary(result as CalibrationTargetResult),
    diagnostics: (result) => toDiagnostics(result as CalibrationTargetResult),
    rawResult: (result) => calibRawResult("chessboard", result),
};
