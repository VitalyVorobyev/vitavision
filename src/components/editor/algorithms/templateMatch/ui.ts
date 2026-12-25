import type { UiGroup, UiSchema } from "@vitavision/forms";

import { hidden, hideContainers } from "../schemaTools";
import { schema } from "./schema";

const groups: UiGroup[] = [
    { id: "matches", title: "Matches", fields: ["match.min_score", "top_k", "match.min_distance"] },
    { id: "range", title: "Search range", fields: ["compile.rotation", "compile.scale"] },
    {
        id: "advanced",
        title: "Advanced",
        collapsible: true,
        fields: ["compile.max_levels", "match.beam_width", "match.roi_radius"],
    },
];

/**
 * Fields deliberately not offered:
 *
 * - `metric`: SSD scores are minus the mean squared grey-level difference, so no min score fits both metrics;
 * - `parallel`: the WebAssembly build has no threads;
 * - `region`: the box drawn on the image is the template, and the whole image is searched;
 * - `angles`: narrows a compiled template between searches; here every run compiles, with `compile.rotation.range`;
 * - `min_variance`: skips flat windows, which the min score already drops;
 * - `least_squares`: off is for callers that refine the matches themselves.
 */
export const hiddenPaths: string[] = [
    "match.metric",
    "match.parallel",
    "match.region",
    "match.angles",
    "match.min_variance",
    "match.least_squares",
];

export const ui: UiSchema = {
    groups,
    fields: {
        "match.min_score": {
            label: "Min score",
            hint: "Lowest score of a match. A perfect copy scores 1.",
            step: 0.05,
            clearTo: "null",
        },
        top_k: { label: "Max matches", hint: "Most matches to return, best first." },
        "match.min_distance": {
            label: "Min distance",
            hint: "Matches closer than this along both axes are one object; empty for a quarter of the template's shorter side.",
            clearTo: "null",
        },
        "compile.rotation": { label: "Rotation", hint: "Angles to search; off for upright copies only (much faster)." },
        "compile.rotation.range": { frame: false },
        "compile.rotation.range.min_deg": { label: "From", min: -180, max: 180 },
        "compile.rotation.range.max_deg": { label: "To", min: -180, max: 180 },
        "compile.rotation.coarse_step_deg": {
            label: "Coarse step",
            hint: "Step on the coarsest pyramid level; it halves on each finer one.",
        },
        "compile.rotation.min_step_deg": { label: "Fine step", hint: "Smallest step on any level." },
        "compile.scale": {
            label: "Scale",
            hint: "Sizes to search, relative to the template; off for the drawn size only (much faster).",
        },
        "compile.scale.min": { label: "From", unit: "×", step: 0.05 },
        "compile.scale.max": { label: "To", unit: "×", step: 0.05 },
        "compile.scale.coarse_step": {
            label: "Coarse step",
            hint: "Step on the coarsest pyramid level; it halves on each finer one.",
            step: 0.01,
        },
        "compile.scale.min_step": { label: "Fine step", hint: "Smallest step on any level.", step: 0.005 },
        "compile.max_levels": { label: "Pyramid levels", hint: "Most pyramid levels to build." },
        "match.beam_width": { label: "Beam width", hint: "Candidates kept from one pyramid level to the next." },
        "match.roi_radius": {
            label: "Search radius",
            hint: "How far around a candidate the next level looks.",
        },
        ...hidden(...hiddenPaths),
        ...hideContainers(schema, groups),
    },
};
