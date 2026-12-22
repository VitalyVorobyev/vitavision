import type { AlgorithmDefinition, AlgorithmSummaryEntry, DiagnosticEntry } from "../types";
import type { PolylineFeature } from "../../../../store/editor/useEditorStore";
import type { LaserStripeResult } from "../../../../lib/types";
import { extractLaserStripeWasm } from "../../../../lib/wasm/wasmWorkerProxy";

import { createConfigForm } from "../createConfigForm";
import { initialConfig } from "./config";
import { schema } from "./schema";
import { ui } from "./ui";

const toSummary = (result: LaserStripeResult): AlgorithmSummaryEntry[] => [
    { label: result.axis === "rows" ? "Rows" : "Columns", value: `${result.valid_count} / ${result.scan_count}` },
    ...(result.mean_width === null ? [] : [{ label: "Mean width", value: `${result.mean_width.toFixed(2)} px` }]),
    { label: "Runtime", value: `${result.runtime_ms.toFixed(2)} ms` },
];

const toDiagnostics = (result: LaserStripeResult): DiagnosticEntry[] =>
    result.valid_count === 0
        ? [{ level: "warning", message: "No stripe found", detail: "Check the scan direction and the width range." }]
        : [];

/** One polyline per run of neighbouring valid scans; a scan alone between two gaps makes no line. */
const toFeatures = (result: LaserStripeResult, runId: string): PolylineFeature[] => {
    const runs: { points: number[]; widths: number[] }[] = [];
    let current: (typeof runs)[number] | null = null;
    for (const { scan, center, width, valid } of result.samples) {
        if (!valid || center === null) {
            current = null;
            continue;
        }
        if (current === null) {
            current = { points: [], widths: [] };
            runs.push(current);
        }
        current.points.push(...(result.axis === "rows" ? [center, scan] : [scan, center]));
        if (width !== null) current.widths.push(width);
    }
    return runs
        .filter(({ points }) => points.length >= 4)
        .map(({ points, widths }, index) => ({
            id: `${runId}-stripe-${index}`,
            type: "polyline",
            source: "algorithm",
            algorithmId: "laser-stripe",
            runId,
            readonly: true,
            points,
            meta: { kind: "laser_stripe", width: widths.reduce((sum, w) => sum + w, 0) / widths.length },
        }));
};

export const laserStripeAlgorithm: AlgorithmDefinition = {
    id: "laser-stripe",
    title: "Laser Stripe",
    description: "Trace the centre of a bright laser line, one subpixel position per row or column.",
    initialConfig,
    executionModes: ["wasm"],
    ConfigComponent: createConfigForm({ schema, ui }),
    run: () => Promise.reject(new Error("Laser stripe extraction is only available via client-side WASM.")),
    runWasm: ({ pixels, width, height, config }) => extractLaserStripeWasm(pixels, width, height, config),
    toFeatures: (result, runId) => toFeatures(result as LaserStripeResult, runId),
    summary: (result) => toSummary(result as LaserStripeResult),
    diagnostics: (result) => toDiagnostics(result as LaserStripeResult),
};
