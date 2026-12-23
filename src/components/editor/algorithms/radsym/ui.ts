import type { UiGroup, UiSchema } from "@vitavision/forms";

import { hidden, hideContainers } from "../schemaTools";
import { schema } from "./schema";

const ALPHA = "config.advanced.frst.alpha";

const groupsWith = (detection: string[]): UiGroup[] => [
    { id: "algorithm", title: "Response algorithm", fields: ["algorithm"] },
    { id: "radius", title: "Radius range", fields: ["config.radii"] },
    {
        id: "detection",
        title: "Detection",
        fields: [
            ...detection,
            "config.advanced.frst.gradient_threshold",
            "config.advanced.frst.smoothing_factor",
            "config.polarity",
        ],
    },
    {
        id: "post",
        title: "Post-processing",
        fields: [
            "config.advanced.nms.radius",
            "config.min_score",
            "config.advanced.nms.max_detections",
            "config.gradient_operator",
        ],
    },
];

const groups = groupsWith([ALPHA]);
/** Alpha is the orientation exponent of the multi-radius FRST; the fused FRST and both RSDs do not read it. */
const groupsWithoutAlpha = groupsWith([]);

/**
 * Fields deliberately not offered; the schema's other fields are all in a group.
 *
 * - `radius_hint`: the worker derives it from the radius range (`radsymDetectionConfig`),
 *   whatever the document holds.
 * - `proposer`: the form's `algorithm` is the choice; the worker passes it to every call.
 * - `advanced.nms.threshold`: a cut in raw response units, which mean nothing on screen;
 *   `min_score` is the cut the form offers.
 * - `advanced.scoring`, `advanced.refinement` and `roi`: library defaults.
 */
export const hiddenPaths: string[] = [
    "config.radius_hint",
    "config.proposer",
    "config.roi",
    "config.advanced.nms.threshold",
    "config.advanced.scoring",
    "config.advanced.refinement",
];

/** The hidden fields while an algorithm other than `frst` is selected. */
export const hiddenPathsWithoutAlpha: string[] = [...hiddenPaths, ALPHA];

const fields: UiSchema["fields"] = {
    algorithm: {
        label: "Algorithm",
        hint: "Voting algorithm for the response map. FRST uses orientation; RSD uses magnitude only.",
        widget: "select",
        enumLabels: {
            frst: "FRST (multi-radius)",
            frst_fused: "FRST fused (faster)",
            rsd: "RSD (magnitude-only)",
            rsd_fused: "RSD fused (faster)",
        },
    },
    "config.radii": { span: 2 },
    [ALPHA]: {
        label: "Alpha",
        hint: "Radial strictness exponent. Higher = stricter radial symmetry.",
    },
    "config.advanced.frst.gradient_threshold": {
        label: "Gradient threshold",
        hint: "Minimum gradient magnitude to cast votes. 0 = no threshold.",
    },
    "config.advanced.frst.smoothing_factor": {
        label: "Smoothing",
        hint: "Gaussian smoothing factor (kn). Higher = smoother vote maps.",
    },
    "config.polarity": {
        label: "Polarity",
        hint: "Detect bright centers, dark centers, or both.",
        widget: "segmented",
    },
    "config.advanced.nms.radius": { label: "NMS radius", hint: "Non-maximum suppression radius in pixels." },
    "config.min_score": {
        label: "Min score",
        hint: "Lowest support score of a circle: roughly the fraction of it that is visible.",
        step: 0.05,
    },
    "config.advanced.nms.max_detections": {
        label: "Max proposals",
        hint: "Maximum number of proposals to return.",
    },
    "config.gradient_operator": {
        label: "Gradient",
        hint: "Gradient operator for edge detection.",
        widget: "segmented",
    },
};

/** The form while `frst` is selected. */
export const ui: UiSchema = {
    groups,
    fields: { ...fields, ...hidden(...hiddenPaths), ...hideContainers(schema, groups) },
};

/** The form while `frst_fused`, `rsd` or `rsd_fused` is selected: no Alpha. */
export const uiWithoutAlpha: UiSchema = {
    groups: groupsWithoutAlpha,
    fields: {
        ...fields,
        ...hidden(...hiddenPathsWithoutAlpha),
        ...hideContainers(schema, groupsWithoutAlpha),
    },
};

/** The form for a stored config: Alpha only where the selected algorithm reads it. */
export function uiFor(config: unknown): UiSchema {
    const algorithm = (config as { algorithm?: unknown } | null)?.algorithm ?? "frst";
    return algorithm === "frst" ? ui : uiWithoutAlpha;
}
