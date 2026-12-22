import type { AlgorithmDefinition, AlgorithmSummaryEntry, DiagnosticEntry } from "../types";
import type { PuzzlePoleDetectResult } from "../../../../lib/types";
import { detectPuzzlepoleWasm } from "../../../../lib/wasm/wasmWorkerProxy";
import type { LabeledPointFeature } from "../../../../store/editor/useEditorStore";
import { calibRawResult, detectionQualitySummary, uncertaintyDiagnostics } from "../calibrationTargets/shared";
import { keepRunConfig } from "../runConfig";
import { initialConfig } from "./config";
import { PoleConfigForm } from "./PoleConfigForm";

const toFeatures = (result: PuzzlePoleDetectResult, runId: string): LabeledPointFeature[] =>
    result.detection.corners
        .filter((c) => c.grid !== null && c.master_id !== null)
        .map((c) => ({
            id: c.id,
            type: "labeled_point" as const,
            source: "algorithm" as const,
            algorithmId: "puzzlepole",
            runId,
            readonly: true,
            x: c.x,
            y: c.y,
            score: c.score,
            gridIndex: c.grid!,
            masterId: c.master_id!,
            // The corner on the unrolled strip: the pole's counterpart of a board's target position.
            targetPosMm: c.surface_position ?? undefined,
            ...(c.covariance && { covariance: c.covariance }),
        }));

const toSummary = (r: PuzzlePoleDetectResult): AlgorithmSummaryEntry[] => {
    const rows: AlgorithmSummaryEntry[] = [{ label: "Corners", value: `${r.summary.corner_count}` }];
    if (r.spec !== null) {
        rows.push({ label: "Rings seen", value: `${r.summary.rings_seen} of ${r.spec.circumference_squares}` });
    }
    if (r.decode !== null) {
        rows.push(
            { label: "Mean confidence", value: `${(r.decode.mean_confidence * 100).toFixed(1)}%` },
            { label: "Bit error rate", value: `${(r.decode.bit_error_rate * 100).toFixed(1)}%` },
        );
    }
    return [
        ...rows,
        ...detectionQualitySummary(r.quality),
        { label: "Runtime", value: `${r.summary.runtime_ms.toFixed(2)} ms` },
    ];
};

const toDiagnostics = (r: PuzzlePoleDetectResult): DiagnosticEntry[] =>
    r.summary.corner_count === 0
        ? [
              {
                  level: "error",
                  message: "No pole decoded",
                  detail: "Check that around, seam row, along and start col match the printed pole.",
              },
          ]
        : uncertaintyDiagnostics(r);

export const puzzlepoleAlgorithm: AlgorithmDefinition = {
    id: "puzzlepole",
    title: "PuzzlePole",
    description: "PuzzleBoard pattern wrapped round a cylinder: absolute corner ids from any side.",
    initialConfig,
    executionModes: ["wasm"],
    ConfigComponent: PoleConfigForm,
    run: () => Promise.reject(new Error("PuzzlePole detection is only available via client-side WASM.")),
    runWasm: async ({ pixels, width, height, config }) =>
        keepRunConfig(await detectPuzzlepoleWasm(pixels, width, height, config), config),
    toFeatures: (result, runId) => toFeatures(result as PuzzlePoleDetectResult, runId),
    summary: (result) => toSummary(result as PuzzlePoleDetectResult),
    diagnostics: (result) => toDiagnostics(result as PuzzlePoleDetectResult),
    rawResult: (result) => calibRawResult("puzzlepole", result),
};
