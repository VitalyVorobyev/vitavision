import type { AlgorithmDefinition, AlgorithmSummaryEntry, DiagnosticEntry } from "../types";
import type { BBoxFeature } from "../../../../store/editor/useEditorStore";
import type { ShapeMatchResult } from "../../../../lib/types";
import { matchShapeWasm } from "../../../../lib/wasm/wasmWorkerProxy";

import { createConfigForm } from "../createConfigForm";
import { matchFeature } from "../matchFeature";
import { pixelBoxShape } from "../region";
import { bracketRegion } from "../templateMatch/config";
import { initialConfig } from "./config";
import { schema } from "./schema";
import { ui } from "./ui";

const toSummary = (result: ShapeMatchResult): AlgorithmSummaryEntry[] => {
    const best = result.matches[0];
    return [
        { label: "Matches", value: `${result.matches.length}` },
        ...(best ? [{ label: "Best score", value: best.score.toFixed(3) }] : []),
        { label: "Model points", value: `${result.model.points}` },
        { label: "Runtime", value: `${result.runtime_ms.toFixed(2)} ms` },
    ];
};

const toDiagnostics = (result: ShapeMatchResult): DiagnosticEntry[] =>
    result.matches.length === 0
        ? [{ level: "warning", message: "No matches found", detail: "Lower the min score or the min contrast." }]
        : [];

const toFeatures = (result: ShapeMatchResult, runId: string): BBoxFeature[] => {
    // A match says where the model's origin (the centroid of its points, not the middle of the
    // region) lands: the region's box is carried along by the same motion.
    const taught = pixelBoxShape(result.region);
    const [originX, originY] = result.model.origin;
    const [dx, dy] = [taught.cx - originX, taught.cy - originY];
    return result.matches.map((match, index) => {
        const rotation = (match.angle_deg * Math.PI) / 180;
        const scale = match.scale ?? 1;
        const [cos, sin] = [scale * Math.cos(rotation), scale * Math.sin(rotation)];
        return matchFeature({
            id: `${runId}-match-${index}`,
            algorithmId: "shape-match",
            runId,
            kind: "shape_match",
            shape: {
                cx: match.x + cos * dx - sin * dy,
                cy: match.y + sin * dx + cos * dy,
                width: scale * taught.width,
                height: scale * taught.height,
                rotation,
            },
            score: match.score,
            contour: match.contour.flat(),
        });
    });
};

export const shapeMatchAlgorithm: AlgorithmDefinition = {
    id: "shape-match",
    title: "Shape Match",
    description: "Find copies of a part by its edges, at any rotation, with subpixel position and angle.",
    initialConfig,
    region: { shape: "box", label: "Part" },
    sampleRegions: { parts: bracketRegion },
    executionModes: ["wasm"],
    ConfigComponent: createConfigForm({ schema, ui }),
    run: () => Promise.reject(new Error("Shape matching is only available via client-side WASM.")),
    runWasm: ({ pixels, width, height, config, region }) => {
        if (region?.shape !== "box") return Promise.reject(new Error("Draw a box around the part."));
        return matchShapeWasm(pixels, width, height, config, region);
    },
    toFeatures: (result, runId) => toFeatures(result as ShapeMatchResult, runId),
    summary: (result) => toSummary(result as ShapeMatchResult),
    diagnostics: (result) => toDiagnostics(result as ShapeMatchResult),
};
