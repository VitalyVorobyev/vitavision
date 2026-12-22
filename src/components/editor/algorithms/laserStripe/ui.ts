import type { UiGroup, UiSchema } from "@vitavision/forms";

import { hideContainers } from "../schemaTools";
import { schema } from "./schema";

const groups: UiGroup[] = [
    { id: "stripe", title: "Stripe", fields: ["axis", "min_width", "max_width", "min_score"] },
    { id: "tracking", title: "Tracking", fields: ["sigma", "max_jump_px", "median_half_window"] },
];

export const hiddenPaths: string[] = [];

export const ui: UiSchema = {
    groups,
    fields: {
        axis: {
            label: "Scan along",
            hint: "Rows for a stripe that runs top to bottom, columns for one that runs left to right.",
            widget: "segmented",
            enumLabels: { rows: "Rows", columns: "Columns" },
        },
        min_width: { label: "Min width", hint: "Narrowest stripe to accept.", unit: "px", step: 0.5 },
        max_width: { label: "Max width", hint: "Widest stripe to accept.", unit: "px", step: 0.5 },
        min_score: { label: "Min score", hint: "Lowest score of a stripe; a row that stays below it is a gap." },
        sigma: { label: "Smoothing", hint: "Gaussian smoothing along each scan.", unit: "px", step: 0.1 },
        max_jump_px: {
            label: "Max jump",
            hint: "Largest move of the centre between neighbouring scans.",
            unit: "px",
        },
        median_half_window: {
            label: "Median window",
            hint: "Half-window of a running median over the centres, in scans; empty for none.",
            clearTo: "null",
        },
        ...hideContainers(schema, groups),
    },
};
