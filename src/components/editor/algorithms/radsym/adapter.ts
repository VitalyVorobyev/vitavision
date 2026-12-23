import type { AlgorithmDefinition, AlgorithmSummaryEntry, DiagnosticEntry } from "../types";
import type { CircleFeature, Feature } from "../../../../store/editor/useEditorStore";
import type { RadsymResult } from "../../../../lib/types";
import { detectRadsymWasm, generateRadsymHeatmap } from "../../../../lib/wasm/wasmWorkerProxy";

import { createConfigForm } from "../createConfigForm";
import { runConfigOf } from "../runConfig";
import { initialConfig, presets } from "./config";
import { renderRadsymField } from "./RadiusRange";
import { schema } from "./schema";
import { uiFor } from "./ui";

const toSummary = (result: RadsymResult): AlgorithmSummaryEntry[] => {
    const { count, median_sigma_px, runtime_ms } = result.summary;
    return [
        { label: "Circles", value: `${count}` },
        ...(median_sigma_px !== null ? [{ label: "Median σ", value: `${median_sigma_px.toFixed(3)} px` }] : []),
        { label: "Runtime", value: `${runtime_ms.toFixed(2)} ms` },
    ];
};

const toDiagnostics = (result: RadsymResult): DiagnosticEntry[] => {
    if (result.summary.count === 0) {
        return [{ level: "warning", message: "No circles found", detail: "Check the radius range and polarity." }];
    }
    return [];
};

const toFeatures = (result: RadsymResult, runId: string): Feature[] => {
    return result.circles.map((c): CircleFeature => ({
        id: c.id,
        type: "circle",
        source: "algorithm",
        algorithmId: "radsym",
        runId,
        readonly: true,
        x: c.x,
        y: c.y,
        radius: c.radius,
        score: c.score,
        ...(c.center_sigma !== null && { centerSigma: c.center_sigma }),
        ...(c.radius_sigma !== null && { radiusSigma: c.radius_sigma }),
        meta: { kind: "radsym_circle", ringness: c.ringness, coverage: c.coverage },
    }));
};

export const radsymAlgorithm: AlgorithmDefinition = {
    id: "radsym",
    title: "Radial Symmetry",
    description: "Detect circles by radial-symmetry voting (FRST / RSD), support scoring and refinement.",
    initialConfig,
    presets,
    executionModes: ["wasm"],
    ConfigComponent: createConfigForm({ schema, ui: uiFor, renderField: renderRadsymField }),
    run: () => Promise.reject(new Error("Radial Symmetry detection is only available via client-side WASM.")),
    runWasm: async ({ pixels, width, height, config }) => {
        const result = await detectRadsymWasm(pixels, width, height, config);
        // The heatmap overlay is computed from the same config, so it shows the response the
        // circles were proposed from.
        (result as Record<string, unknown>)._heatmapConfig = config;
        return result;
    },
    toFeatures: (result, runId) => toFeatures(result as RadsymResult, runId),
    summary: (result) => toSummary(result as RadsymResult),
    diagnostics: (result) => toDiagnostics(result as RadsymResult),
    heatmap: {
        title: "FRST Heatmap",
        // radsym colours its own response (`response_heatmap`), with the same three colour maps.
        generate: ({ pixels, width, height, result, colormap }) =>
            generateRadsymHeatmap(pixels, width, height, { ...runConfigOf(result), colormap }),
    },
};
