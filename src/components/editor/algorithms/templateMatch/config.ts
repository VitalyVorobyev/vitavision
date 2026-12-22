import type { UiGroup, UiSchema } from "@vitavision/forms";

import { mergeConfig } from "../../../../lib/wasm/worker/util";
import type { BoxRegion } from "../../../../lib/types";
import { hidden, hideContainers } from "../schemaTools";
import type { ConfigDocument } from "../types";
import { schema } from "./schema";

/*
 * Every field name of the corrmatch config document that the editor sets or reads is in this
 * module: the starting config and the form.
 */

/** `default_config_json()` of @vitavision/corrmatch. */
export const TEMPLATE_MATCH_DEFAULTS: ConfigDocument = {
    compile: {
        max_levels: 6,
        coarse_step_deg: 10,
        min_step_deg: 0.5,
        fill_value: 0,
        precompute_coarsest: true,
    },
    match: {
        metric: "zncc",
        rotation: "disabled",
        parallel: false,
        max_image_levels: 6,
        beam_width: 8,
        per_angle_topk: 3,
        nms_radius: 6,
        roi_radius: 8,
        angle_half_range_steps: 1,
        min_var_i: 1e-8,
        min_score: null,
    },
    top_k: 1,
};

/*
 * The library starts with the single best match, upright and whatever its score. The editor looks
 * for every copy of the part at any angle, which needs a floor on the score: on the bracket
 * sample the copies score 0.99 and the best wrong place 0.66.
 */
export const initialConfig: ConfigDocument = mergeConfig(TEMPLATE_MATCH_DEFAULTS, {
    match: { rotation: "enabled", min_score: 0.7 },
    top_k: 20,
});

/** The upright bracket of `public/parts.png`. */
export const bracketRegion: BoxRegion = { shape: "box", x: 60, y: 56, width: 96, height: 96 };

const groups: UiGroup[] = [
    { id: "matches", title: "Matches", fields: ["match.rotation", "match.min_score", "top_k", "match.metric"] },
    {
        id: "search",
        title: "Search",
        collapsible: true,
        fields: [
            "compile.coarse_step_deg",
            "compile.min_step_deg",
            "compile.max_levels",
            "match.max_image_levels",
            "match.beam_width",
            "match.per_angle_topk",
            "match.angle_half_range_steps",
            "match.nms_radius",
            "match.roi_radius",
        ],
    },
];

/**
 * Fields deliberately not offered: the WebAssembly build has no threads (`parallel`), and the rest
 * are numerical guards and a speed trade that leave the matches alone.
 */
export const hiddenPaths: string[] = [
    "match.parallel",
    "match.min_var_i",
    "compile.fill_value",
    "compile.precompute_coarsest",
];

export const ui: UiSchema = {
    groups,
    fields: {
        "match.rotation": {
            label: "Rotation",
            hint: "Search every angle, or upright copies only (much faster).",
            widget: "segmented",
            enumLabels: { disabled: "Off", enabled: "On" },
        },
        "match.min_score": {
            label: "Min score",
            hint: "Lowest score of a match, applied at every pyramid level. ZNCC is 1 for a perfect copy; SSD scores are negative, so clear this for SSD.",
            step: 0.05,
            clearTo: "null",
        },
        top_k: { label: "Max matches", hint: "Most matches to return, best first." },
        "match.metric": {
            label: "Metric",
            hint: "ZNCC ignores brightness and contrast changes; SSD does not.",
            widget: "segmented",
            enumLabels: { zncc: "ZNCC", ssd: "SSD" },
        },
        "compile.coarse_step_deg": {
            label: "Coarse angle step",
            hint: "Rotation step on the coarsest pyramid level; it halves on each finer one.",
        },
        "compile.min_step_deg": { label: "Fine angle step", hint: "Smallest rotation step on any level." },
        "compile.max_levels": { label: "Template levels", hint: "Most pyramid levels to build for the template." },
        "match.max_image_levels": { label: "Image levels", hint: "Most pyramid levels to build for the image." },
        "match.beam_width": { label: "Beam width", hint: "Candidates kept from one pyramid level to the next." },
        "match.per_angle_topk": { label: "Peaks per angle" },
        "match.angle_half_range_steps": {
            label: "Angle neighbourhood",
            hint: "Angle steps tried to each side of a candidate on the next level.",
        },
        "match.nms_radius": { label: "Min distance", hint: "Matches closer than this are merged, on each level." },
        "match.roi_radius": {
            label: "Search radius",
            hint: "How far around a candidate the next level looks.",
        },
        ...hidden(...hiddenPaths),
        ...hideContainers(schema, groups),
    },
};
