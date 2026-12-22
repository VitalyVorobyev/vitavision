import type { UiGroup, UiSchema } from "@vitavision/forms";

import { hideContainers } from "../schemaTools";
import { schema } from "./schema";

const groups: UiGroup[] = [
    { id: "strip", title: "Strip", fields: ["half_width", "sigma"] },
    { id: "edges", title: "Edges", fields: ["threshold", "polarity", "select"] },
    { id: "advanced", title: "Advanced", collapsible: true, fields: ["max_obliquity_deg", "derivative"] },
];

export const hiddenPaths: string[] = [];

export const ui: UiSchema = {
    groups,
    fields: {
        half_width: {
            label: "Half-width",
            hint: "Pixels averaged to each side of the line. Widen only while the edge stays square to the line.",
            unit: "px",
        },
        sigma: { label: "Smoothing", hint: "Gaussian smoothing along the line.", unit: "px", step: 0.1 },
        threshold: { label: "Threshold", hint: "Weakest edge to report, in grey levels per pixel." },
        polarity: {
            label: "Polarity",
            hint: "Edge direction to keep along the line. Widths ignore it.",
            widget: "segmented",
            enumLabels: { any: "Any", rising: "Rising", falling: "Falling" },
        },
        select: {
            label: "Report",
            hint: "Edges to report. Widths ignore it.",
            widget: "select",
            enumLabels: { all: "All edges", first: "First", last: "Last", strongest: "Strongest" },
        },
        max_obliquity_deg: {
            label: "Max obliquity",
            hint: "Largest angle between the line and the gradient at an edge; 180 turns the check off.",
            unit: "°",
        },
        derivative: {
            label: "Derivative",
            hint: "How the averaged profile is differentiated.",
            enumLabels: {
                derivative_of_gaussian: "Derivative of Gaussian",
                smooth_then_central: "Smooth, then central difference",
                continuous: "Continuous",
            },
            seeds: { smooth_then_central: { smooth_then_central: { radius_px: 1 } } },
        },
        ...hideContainers(schema, groups),
    },
};
