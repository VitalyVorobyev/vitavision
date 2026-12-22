import type { AlgorithmDefinition, AlgorithmSummaryEntry, DiagnosticEntry } from "../types";
import type { BBoxFeature, Feature, LineFeature, PointFeature } from "../../../../store/editor/useEditorStore";
import type { CaliperResult } from "../../../../lib/types";
import { measureCaliperWasm } from "../../../../lib/wasm/wasmWorkerProxy";

import { shapeToBbox } from "../../annotations/shapeConvert";
import { createConfigForm } from "../createConfigForm";
import { initialConfig, slotRegion } from "./config";
import { schema } from "./schema";
import { ui } from "./ui";

const formatWidth = (width: number): string => `${width.toFixed(2)} px`;

/** Widths the summary spells out; a comb of edges would run off the panel. */
const MAX_LISTED_WIDTHS = 4;

const toSummary = (result: CaliperResult): AlgorithmSummaryEntry[] => {
    const { pairs } = result;
    const listed = pairs.slice(0, MAX_LISTED_WIDTHS).map((pair) => pair.width.toFixed(2));
    if (pairs.length > MAX_LISTED_WIDTHS) listed.push("…");
    return [
        { label: "Edges", value: `${result.edges.length}` },
        ...(pairs.length > 0
            ? [{ label: pairs.length === 1 ? "Width" : "Widths", value: `${listed.join(", ")} px` }]
            : []),
        { label: "Runtime", value: `${result.runtime_ms.toFixed(2)} ms` },
    ];
};

/** What the library's reject reasons mean for the line the user drew. */
const REJECTIONS: Readonly<Record<string, { message: string; detail: string }>> = {
    no_edge: { message: "No edge along the line", detail: "Move the line across an edge or lower the threshold." },
    wrong_polarity: { message: "No edge of the chosen polarity", detail: "Reverse the line or accept any polarity." },
    too_oblique: { message: "The edge is not square to the line", detail: "Turn the line or raise the max obliquity." },
    off_image: { message: "The strip leaves the image", detail: "Move the line inside or reduce the half-width." },
    profile_too_short: { message: "The line is too short", detail: "Draw a longer line." },
};

const toDiagnostics = ({ rejected }: CaliperResult): DiagnosticEntry[] => {
    if (rejected === null) return [];
    return [
        { level: "warning", ...(REJECTIONS[rejected] ?? { message: `No edges: ${rejected.replaceAll("_", " ")}` }) },
    ];
};

const toFeatures = (result: CaliperResult, runId: string): Feature[] => {
    const base = { source: "algorithm", algorithmId: "caliper", runId, readonly: true } as const;

    const pairs = result.pairs.map(({ first, second, width }, index): LineFeature => ({
        ...base,
        id: `${runId}-pair-${index}`,
        type: "line",
        points: [first.x, first.y, second.x, second.y],
        label: formatWidth(width),
        meta: { kind: "caliper_pair", width },
    }));
    const edges = result.edges.map((edge, index): PointFeature => ({
        ...base,
        id: `${runId}-edge-${index}`,
        type: "point",
        x: edge.x,
        y: edge.y,
        meta: { kind: "caliper_edge", polarity: edge.polarity, contrast: edge.amplitude },
    }));

    // The strip: its long side from the start of the line to the end, its short side across it.
    const [startA, endA, endB, startB] = result.corners;
    const along = [endA[0] - startA[0], endA[1] - startA[1]] as const;
    const strip: BBoxFeature = {
        ...base,
        id: `${runId}-strip`,
        type: "bbox",
        ...shapeToBbox({
            cx: (startA[0] + endB[0]) / 2,
            cy: (startA[1] + endB[1]) / 2,
            width: Math.hypot(...along),
            height: Math.hypot(startB[0] - startA[0], startB[1] - startA[1]),
            rotation: Math.atan2(along[1], along[0]),
        }),
        meta: { kind: "caliper_region" },
    };
    return [...pairs, ...edges, strip];
};

export const caliperAlgorithm: AlgorithmDefinition = {
    id: "caliper",
    title: "Caliper",
    description: "Measure edges and widths along a line, to a fraction of a pixel.",
    initialConfig,
    region: { shape: "line", label: "Line" },
    sampleRegions: { plate: slotRegion },
    executionModes: ["wasm"],
    ConfigComponent: createConfigForm({ schema, ui }),
    run: () => Promise.reject(new Error("The caliper is only available via client-side WASM.")),
    runWasm: ({ pixels, width, height, config, region }) => {
        if (region?.shape !== "line") return Promise.reject(new Error("Draw a line to measure along."));
        return measureCaliperWasm(pixels, width, height, config, region);
    },
    toFeatures: (result, runId) => toFeatures(result as CaliperResult, runId),
    summary: (result) => toSummary(result as CaliperResult),
    diagnostics: (result) => toDiagnostics(result as CaliperResult),
};
