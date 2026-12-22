import type { UiGroup } from "@vitavision/forms";

import { boardUi, chessDetectorPaths, chessboardKnobPaths, chessboardTuningPath } from "../chessDetectorUi";
import { schema } from "./schema";

/** The pole's fields, labelled as the target generator labels them, so a print's settings carry over. */
export const POLE_FIELD_LABELS = {
    "pole.circumference_squares": "Around",
    "pole.start_row": "Seam row",
    "pole.axial_squares": "Along",
    "pole.cell_size_mm": "Square size",
    "pole.axial_start_col": "Start col",
} as const;

export const POLE_FIELD_HINTS = {
    "pole.circumference_squares": "Squares around the cylinder, as printed. Only a few values close seamlessly.",
    "pole.start_row": "Master-pattern row the printed strip starts at: the seam.",
} as const;

const poleGroup: UiGroup = { id: "pole", title: "Pole", fields: Object.keys(POLE_FIELD_LABELS) };

const groups: UiGroup[] = [
    poleGroup,
    {
        id: "decoding",
        title: "Decoding",
        collapsible: true,
        fields: [
            "decode.min_circumference_span",
            "decode.min_axial_span",
            "decode.min_bit_confidence",
            "decode.max_bit_error_rate",
            "decode.sample_radius_rel",
            "decode.search_all_components",
            "decode.scoring_mode",
        ],
    },
    { id: "chessboard", title: "Chessboard", collapsible: true, fields: chessboardKnobPaths("chessboard") },
    { id: "corners", title: "Corner detector", collapsible: true, fields: chessDetectorPaths("chess") },
    {
        id: "advanced",
        title: "Advanced",
        collapsible: true,
        fields: ["decode.advanced", chessboardTuningPath("chessboard")],
    },
];

export const { hiddenPaths, ui, sweepUi } = boardUi({
    schema,
    groups,
    sweepGroups: [poleGroup],
    chessboardPrefix: "chessboard",
    // A camera sees the outside of an opaque cylinder, never a mirror image of it: the library
    // documents rotations as the only meaningful symmetry for a pole.
    extraHidden: ["decode.symmetry_mode"],
    fields: {
        "pole.circumference_squares": {
            label: POLE_FIELD_LABELS["pole.circumference_squares"],
            hint: POLE_FIELD_HINTS["pole.circumference_squares"],
        },
        "pole.start_row": { label: POLE_FIELD_LABELS["pole.start_row"], hint: POLE_FIELD_HINTS["pole.start_row"] },
        "pole.axial_squares": {
            label: POLE_FIELD_LABELS["pole.axial_squares"],
            hint: "Squares along the cylinder axis.",
        },
        "pole.cell_size_mm": {
            label: POLE_FIELD_LABELS["pole.cell_size_mm"],
            unit: "mm",
            hint: "Side length of each square. It scales the corners' 3-D positions, not the detection.",
        },
        "pole.axial_start_col": {
            label: POLE_FIELD_LABELS["pole.axial_start_col"],
            hint: "Master-pattern column the strip is cut from. Poles cut from different columns share no corner.",
        },
        "decode.min_circumference_span": {
            label: "Min rows around",
            hint: "Corner rows around the circumference a decoded fragment must span.",
        },
        "decode.min_axial_span": {
            label: "Min columns along",
            hint: "Corner columns along the axis a decoded fragment must span.",
        },
        "decode.min_bit_confidence": {
            label: "Min bit confidence",
            hint: "Minimum confidence per bit sample (0–1). Higher values reject ambiguous bits.",
        },
        "decode.max_bit_error_rate": {
            label: "Max bit error rate",
            hint: "Maximum fraction of bits allowed to be wrong (0–1).",
        },
        "decode.sample_radius_rel": {
            label: "Sample radius (relative)",
            hint: "Scale of the edge-dot filter, as a fraction of the edge length.",
        },
        "decode.search_all_components": {
            label: "Search all components",
            hint: "When enabled, decode is attempted on all detected connected components.",
            widget: "checkbox",
        },
        "decode.scoring_mode": {
            label: "Scoring mode",
            hint: "Soft log-likelihood weights each bit by its confidence (default). Hard weighted treats every bit equally — useful when bit confidences are noisy.",
            enumLabels: { soft_log_likelihood: "Soft log-likelihood", hard_weighted: "Hard weighted" },
        },
        "decode.advanced": {
            label: "Decoder tuning",
            hint: "Soft-scorer and consensus tuning knobs of the decoder. Unstable: not covered by the library's semver, and best left off unless a specific image fails.",
        },
    },
});
