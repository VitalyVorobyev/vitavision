import type { UiGroup, UiSchema } from "@vitavision/forms";

import { schema } from "./schema";
import { hideContainers } from "../schemaTools";

const groups: UiGroup[] = [
    { id: "matches", title: "Matches", fields: ["min_score", "max_matches", "polarity", "refinement"] },
    { id: "range", title: "Search range", fields: ["angle_range_deg", "scale_range"] },
    {
        id: "advanced",
        title: "Advanced",
        collapsible: true,
        fields: ["min_contrast", "model_min_contrast", "greediness", "proposal_min_score"],
    },
];

export const hiddenPaths: string[] = [];

const contrast = {
    enumLabels: { raw: "Gradient", fraction_of_range: "Fraction of range" },
    seeds: { raw: { raw: 10 }, fraction_of_range: { fraction_of_range: 0.05 } },
};

export const ui: UiSchema = {
    groups,
    fields: {
        min_score: {
            label: "Min score",
            hint: "Lowest score of a match: roughly the visible fraction of the part's outline.",
            step: 0.05,
        },
        max_matches: { label: "Max matches", hint: "Most matches to return; empty for no limit.", clearTo: "null" },
        polarity: {
            label: "Polarity",
            hint: "Which reversals of edge contrast still count as the part.",
            widget: "select",
            enumLabels: {
                match: "As taught",
                ignore_global: "Whole part may invert",
                ignore_local: "Each edge may invert",
            },
        },
        refinement: {
            label: "Refinement",
            hint: "How the position and angle of a match are refined.",
            widget: "select",
            enumLabels: { none: "None", interpolate: "Interpolate", least_squares: "Least squares" },
        },
        angle_range_deg: {
            label: "Rotation",
            hint: "Rotations to search, min and max; off for every rotation.",
            unit: "°",
        },
        scale_range: { label: "Scale", hint: "Scales to search, min and max; off for the taught size only." },
        min_contrast: {
            label: "Min contrast",
            hint: "Gradients in the image weaker than this add nothing to the score.",
            ...contrast,
        },
        model_min_contrast: {
            label: "Model min contrast",
            hint: "Edges in the taught region weaker than this stay out of the model.",
            ...contrast,
        },
        greediness: {
            label: "Greediness",
            hint: "0 never misses a match that reaches the min score, 1 is fastest.",
            step: 0.1,
        },
        proposal_min_score: {
            label: "Candidate min score",
            hint: "Lower score that lets a coarse candidate be refined; empty uses the min score.",
            step: 0.05,
            clearTo: "null",
        },
        ...hideContainers(schema, groups),
    },
};
