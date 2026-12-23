import type { AlgorithmDefinition, AlgorithmSummaryEntry, DiagnosticEntry } from "../types";
import type { BBoxFeature } from "../../../../store/editor/useEditorStore";
import type { TemplateMatchResult } from "../../../../lib/types";
import { matchTemplateWasm } from "../../../../lib/wasm/wasmWorkerProxy";

import { createConfigForm } from "../createConfigForm";
import { matchFeature } from "../matchFeature";
import { bracketRegion, initialConfig } from "./config";
import { schema } from "./schema";
import { ui } from "./ui";

const toSummary = (result: TemplateMatchResult): AlgorithmSummaryEntry[] => {
    const best = result.matches[0];
    return [
        { label: "Matches", value: `${result.matches.length}` },
        ...(best ? [{ label: "Best score", value: best.score.toFixed(3) }] : []),
        { label: "Runtime", value: `${result.runtime_ms.toFixed(2)} ms` },
    ];
};

const toDiagnostics = (result: TemplateMatchResult): DiagnosticEntry[] =>
    result.matches.length === 0
        ? [{ level: "warning", message: "No matches found", detail: "Lower the min score." }]
        : [];

const toFeatures = (result: TemplateMatchResult, runId: string): BBoxFeature[] =>
    result.matches.map((match, index) =>
        matchFeature({
            id: `${runId}-match-${index}`,
            algorithmId: "template-match",
            runId,
            kind: "template_match",
            shape: {
                cx: match.center_x,
                cy: match.center_y,
                width: match.scale * result.template_width,
                height: match.scale * result.template_height,
                rotation: (match.angle_deg * Math.PI) / 180,
            },
            score: match.score,
        }),
    );

export const templateMatchAlgorithm: AlgorithmDefinition = {
    id: "template-match",
    title: "Template Match",
    description:
        "Find copies of an image patch, at any rotation and optionally at other sizes, by normalized cross-correlation.",
    initialConfig,
    region: { shape: "box", label: "Template" },
    sampleRegions: { parts: bracketRegion },
    executionModes: ["wasm"],
    ConfigComponent: createConfigForm({ schema, ui }),
    run: () => Promise.reject(new Error("Template matching is only available via client-side WASM.")),
    runWasm: ({ pixels, width, height, config, region }) => {
        if (region?.shape !== "box") return Promise.reject(new Error("Draw a box around the template."));
        return matchTemplateWasm(pixels, width, height, config, region);
    },
    toFeatures: (result, runId) => toFeatures(result as TemplateMatchResult, runId),
    summary: (result) => toSummary(result as TemplateMatchResult),
    diagnostics: (result) => toDiagnostics(result as TemplateMatchResult),
};
