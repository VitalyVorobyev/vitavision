import type { AlgorithmDefinition, AlgorithmSummaryEntry, DiagnosticEntry } from "../types";
import type { DirectedPointFeature, Feature } from "../../../../store/editor/useEditorStore";
import type { ChessCornersResult } from "../../../../lib/types";
import { detectChessCornersWasm, generateChessCornersHeatmap } from "../../../../lib/wasm/wasmWorkerProxy";

import { runConfigOf, keepRunConfig } from "../runConfig";
import { initialConfig, presets } from "./config";
import { StrategyConfigForm } from "./StrategyConfigForm";

const toDiagnostics = (result: ChessCornersResult): DiagnosticEntry[] => {
    const entries: DiagnosticEntry[] = [];
    if (result.summary.count === 0) {
        entries.push({
            level: "warning",
            message: "No corners detected",
            detail: "Try lowering the threshold or check that the image contains X-junctions.",
        });
    }
    // Uncertainty was asked for but no corner has one: on upscaled input only the image refiner reports it.
    const uncertainty = runConfigOf(result).uncertainty;
    if (
        uncertainty !== undefined &&
        uncertainty !== "off" &&
        result.summary.count > 0 &&
        result.summary.median_sigma_px == null
    ) {
        entries.push({
            level: "info",
            message: "No position uncertainty",
            detail: "Upscaled input needs the image refiner.",
        });
    }
    return entries;
};

const toSummary = (result: ChessCornersResult): AlgorithmSummaryEntry[] => {
    const { count, median_sigma_px, noise_sigma, runtime_ms } = result.summary;
    const rows: AlgorithmSummaryEntry[] = [{ label: "Corners", value: `${count}` }];
    // Present only when the run propagated a position uncertainty (results saved before it have neither).
    if (median_sigma_px != null) rows.push({ label: "Median σ", value: `${median_sigma_px.toFixed(3)} px` });
    if (noise_sigma != null) rows.push({ label: "Noise σ", value: noise_sigma.toFixed(2) });
    rows.push({ label: "Runtime", value: `${runtime_ms.toFixed(2)} ms` });
    return rows;
};

const toFeatures = (result: ChessCornersResult, runId: string): Feature[] => {
    const features: DirectedPointFeature[] = result.corners.map((corner) => ({
        id: corner.id,
        type: "directed_point",
        source: "algorithm",
        algorithmId: "chess-corners",
        runId,
        readonly: true,
        // The detector's own frame: the centre of the top-left pixel is (0, 0), as on the stage.
        x: corner.x,
        y: corner.y,
        // `sigmaRad` is the persisted name of the axis error slot (saved feature JSON uses it);
        // the value is the fit standard error, not a calibrated 1-sigma (see ChessCornerAxis).
        axes: [
            {
                dx: corner.axes[0].direction.dx,
                dy: corner.axes[0].direction.dy,
                angleRad: corner.axes[0].angle_rad,
                sigmaRad: corner.axes[0].fit_std_error_rad,
            },
            {
                dx: corner.axes[1].direction.dx,
                dy: corner.axes[1].direction.dy,
                angleRad: corner.axes[1].angle_rad,
                sigmaRad: corner.axes[1].fit_std_error_rad,
            },
        ],
        score: corner.confidence,
        label: `corner ${corner.id.slice(0, 8)}`,
        ...(corner.covariance && { covariance: corner.covariance }),
    }));

    return features;
};

export const chessCornersAlgorithm: AlgorithmDefinition = {
    id: "chess-corners",
    title: "ChESS Corners",
    description: "Detect ChESS X-junction keypoints with subpixel positions and two-axis orientation descriptors.",
    blogSlug: "pyramidal-blur-aware-xcorner",
    initialConfig,
    presets,
    executionModes: ["wasm"],
    ConfigComponent: StrategyConfigForm,
    run: () => Promise.reject(new Error("ChESS corner detection is only available via client-side WASM.")),
    runWasm: async ({ pixels, width, height, config }) =>
        keepRunConfig(await detectChessCornersWasm(pixels, width, height, config), config),
    toFeatures: (result, runId) => toFeatures(result as ChessCornersResult, runId),
    summary: (result) => toSummary(result as ChessCornersResult),
    diagnostics: (result) => toDiagnostics(result as ChessCornersResult),
    heatmap: {
        title: "Response Heatmap",
        generate: ({ pixels, width, height, result, colormap }) =>
            generateChessCornersHeatmap(pixels, width, height, runConfigOf(result), colormap),
    },
};
