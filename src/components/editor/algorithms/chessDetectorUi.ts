import type { FieldUi, JsonSchema, UiGroup, UiSchema } from "@vitavision/forms";

import { hidden, hideContainers } from "./schemaTools";

/*
 * The ChESS corner front-end is one document, `DetectorConfig`, wherever it appears: it IS
 * the chess-corners config, and it is the `chess` block of every calib-targets params
 * document. Its labels, hints and paths live here once; each algorithm's UiSchema places
 * them under its own prefix ("" for chess-corners, "chess" for the board detectors).
 *
 * The schema's own `strategy` selector is always hidden: the ChESS knobs inside
 * `strategy.chess` are listed leaf by leaf. Radon reads `threshold` as a fraction of the frame
 * maximum instead of an absolute response floor, so it gets its own labels and hints
 * (`radonDetectorFields`), and only the chess-corners form offers it, through its own strategy
 * switch (`chessCorners/StrategyConfigForm.tsx`); the board detectors' `chess` block stays ChESS.
 *
 * The subpixel stage is two controls: the ChESS center of mass (`strategy.chess.center_of_mass`,
 * the detector's own localizer) and the optional image refiner (`refiner`: the saddle-point fit,
 * which replaces the center of mass, or none; on by default in chess-corners, off in the board
 * detectors). `strategy.chess.on_refiner_reject` (what happens to a corner the refiner rejects) is
 * not offered: it is what the defaults or the chosen preset say.
 * `uncertainty` (position covariance) is not a schema field either: the chess-corners form and the
 * board forms (`BoardConfigForm.tsx`) offer it as their own switch.
 */

/** The library's propagated position uncertainty, with the image noise estimated per image. */
export const PROPAGATED_UNCERTAINTY = { propagated: { noise: "estimate" } } as const;

/** Whether a `DetectorConfig` document asks for a position uncertainty (anything but `"off"`). */
export const uncertaintyOn = (chess: unknown): boolean => {
    const uncertainty = (chess as { uncertainty?: unknown } | null | undefined)?.uncertainty;
    return uncertainty !== undefined && uncertainty !== "off";
};

/** A `DetectorConfig` document with the position uncertainty on or off. */
export const withUncertainty = (chess: Record<string, unknown>, on: boolean): Record<string, unknown> => ({
    ...chess,
    uncertainty: on ? structuredClone(PROPAGATED_UNCERTAINTY) : "off",
});

/** Whether a `DetectorConfig` document upscales the image and has no image refiner: such corners have no uncertainty. */
export const upscaleWithoutRefiner = (chess: unknown): boolean => {
    const { upscale, refiner } = (chess ?? {}) as { upscale?: unknown; refiner?: unknown };
    return upscale !== undefined && upscale !== "disabled" && (refiner === undefined || refiner === null);
};

const at = (prefix: string, path: string): string => (prefix === "" ? path : `${prefix}.${path}`);

/** The paths of the detector's primary knobs: what "Detection" shows. */
export function chessDetectionPaths(prefix: string): string[] {
    return [
        at(prefix, "threshold"),
        at(prefix, "detection.nms_radius"),
        at(prefix, "detection.min_cluster_size"),
        at(prefix, "strategy.chess.ring"),
    ];
}

/** The path of the coarse-to-fine pyramid block. */
export const chessPyramidPath = (prefix: string): string => at(prefix, "multiscale");

/** The paths of the detector's tuning knobs, behind "Advanced". */
export function chessAdvancedPaths(prefix: string): string[] {
    return [
        at(prefix, "upscale"),
        at(prefix, "refiner"),
        at(prefix, "strategy.chess.center_of_mass.radius"),
        at(prefix, "orientation_method"),
        at(prefix, "merge_radius"),
    ];
}

/** Every path the detector contributes, in the order the standalone form shows them. */
export const chessDetectorPaths = (prefix: string): string[] => [
    ...chessDetectionPaths(prefix),
    chessPyramidPath(prefix),
    ...chessAdvancedPaths(prefix),
];

/** Labels, hints and widgets under `prefix`. */
export function chessDetectorFields(prefix: string): Record<string, FieldUi> {
    const entries: Array<[string, FieldUi]> = [
        [
            "threshold",
            {
                label: "Response threshold",
                hint: "Absolute floor on the raw ChESS response. Lower values detect more corners but may increase false positives.",
            },
        ],
        [
            "detection.nms_radius",
            { label: "NMS radius", hint: "Non-maximum suppression radius in pixels. Prevents duplicate detections." },
        ],
        [
            "detection.min_cluster_size",
            {
                label: "Min cluster size",
                hint: "Minimum number of pixels in a detected cluster to accept a corner candidate.",
            },
        ],
        [
            "strategy.chess.ring",
            {
                label: "Detector ring",
                hint: "Canonical samples the paper's radius-5 ring. Broad samples a radius-10 ring: a wider search window for better recall, at the cost of more false positives.",
                enumLabels: { canonical: "Canonical", broad: "Broad" },
            },
        ],
        [
            "multiscale",
            {
                label: "Multiscale",
                hint: "Single scale runs the detector once on the full image. Pyramid detects seeds on a coarse level and refines them into the base image.",
                enumLabels: { single_scale: "Single scale", pyramid: "Pyramid" },
            },
        ],
        [
            "multiscale.pyramid.levels",
            { label: "Pyramid levels", hint: "Number of image pyramid levels for multiscale detection." },
        ],
        [
            "multiscale.pyramid.min_size",
            { label: "Pyramid min size", hint: "Minimum image dimension at the coarsest pyramid level (pixels)." },
        ],
        [
            "multiscale.pyramid.refinement_radius",
            {
                label: "Refinement radius",
                hint: "Half-radius of the window, at the coarse level, in which each seed is refined into the base image.",
            },
        ],
        [
            "upscale",
            {
                label: "Upscale",
                hint: "Optional integer upscaling before detection, for detecting corners in very small images. Off, or a factor of 2, 3 or 4.",
                enumLabels: { disabled: "Off", fixed: "Fixed factor" },
            },
        ],
        ["upscale.fixed", { label: "Factor", unit: "×" }],
        [
            "refiner",
            {
                label: "Image refiner",
                hint: "Optional saddle-point refinement on the image patch (a quadratic surface fit), replacing the center of mass. Off keeps the detector's own center-of-mass localizer.",
            },
        ],
        [
            "strategy.chess.center_of_mass.radius",
            {
                label: "Center-of-mass radius",
                hint: "Half-size of the window the detector's own subpixel localizer averages over. Unused while an image refiner is set.",
            },
        ],
        [
            "orientation_method",
            {
                label: "Orientation method",
                hint: "How the two grid axes are fitted at each corner. Ring fit suits ordinary chessboards; disk fit suits strong projective skew. None skips the fit.",
                enumLabels: { ring_fit: "Ring fit", disk_fit: "Disk fit" },
            },
        ],
        [
            "merge_radius",
            {
                label: "Merge radius",
                hint: "Two refined corners closer than this are merged into one: raise it to remove duplicates, lower it if distinct corners get merged.",
            },
        ],
    ];
    return Object.fromEntries(entries.map(([path, ui]) => [at(prefix, path), ui]));
}

/** The paths of the Radon detector's primary knobs (top-level form only). */
export const radonDetectionPaths = (): string[] => [
    "threshold",
    "detection.nms_radius",
    "detection.min_cluster_size",
    "strategy.radon.image_upsample",
];

/** The paths of the Radon detector's tuning knobs, behind "Advanced". */
export const radonAdvancedPaths = (): string[] => [
    "upscale",
    "refiner",
    "strategy.radon.ray_radius",
    "strategy.radon.response_blur_radius",
    "strategy.radon.peak_fit",
    "orientation_method",
    "merge_radius",
];

/**
 * Labels and hints of the standalone detector running the Radon (Duda-Frese) strategy: the
 * shared knobs keep the ChESS wording, the ones whose meaning differs are restated.
 *
 * Every top-level knob reaches the Radon branch (`dispatch_strategy` in
 * chess-corners-2.2.0/src/multiscale.rs builds the Radon run from `cfg.refiner`,
 * `cfg.orientation_method` and `cfg.merge_radius`; `radon_detector_params` in
 * chess-corners-2.2.0/src/config/detection.rs takes `detection.*` and `threshold`).
 */
export function radonDetectorFields(): Record<string, FieldUi> {
    return {
        ...chessDetectorFields(""),
        // A fraction of the per-frame maximum response, in [0, 1]: `threshold_rel` of
        // `RadonDetectorParams` (chess-corners-core-2.2.0/src/detect/radon/response.rs).
        threshold: {
            label: "Relative threshold",
            hint: "Fraction of the strongest response in the frame that a corner must reach. Lower values detect more corners but may increase false positives.",
            max: 1,
            step: 0.01,
        },
        "detection.nms_radius": {
            label: "NMS radius",
            hint: "Non-maximum suppression radius, in working-resolution pixels (after supersampling). Prevents duplicate detections.",
        },
        // `1` or `2`; the core clamps larger factors to 2 (`MAX_IMAGE_UPSAMPLE`,
        // chess-corners-core-2.2.0/src/detect/radon/response.rs).
        "strategy.radon.image_upsample": {
            label: "Supersampling",
            unit: "×",
            hint: "1 runs on the input pixel grid. 2, the paper's setting, upsamples the image first for sub-pixel ray positions: more accurate on low-resolution images, and slower.",
        },
        refiner: {
            label: "Image refiner",
            hint: "Optional saddle-point refinement on the image patch (a quadratic surface fit), run on top of the peak fit. A corner it does not refine keeps its peak-fit position.",
        },
        "strategy.radon.ray_radius": {
            label: "Ray radius",
            hint: "Half-length of each Radon ray, in working-resolution pixels. Shorter rays are faster; longer rays are more discriminating but may cross into neighbouring cells.",
        },
        "strategy.radon.response_blur_radius": {
            label: "Response blur radius",
            hint: "Half-size of the box blur applied to the response map, in working-resolution pixels. 0 turns it off; 1 is a 3×3 box.",
        },
        "strategy.radon.peak_fit": {
            label: "Peak fit",
            hint: "The subpixel localizer: a 3-point fit of the response peak, on the log response (Gaussian, the paper's setting) or on the raw response (Parabolic).",
            enumLabels: { gaussian: "Gaussian", parabolic: "Parabolic" },
        },
    };
}

/**
 * The schema's detector strategy selector and the position-uncertainty switch, which are not
 * offered as schema fields (see the note at the top).
 */
export const chessDetectorHidden = (prefix: string): string[] => [at(prefix, "strategy"), at(prefix, "uncertainty")];

/*
 * The chessboard-detector block (`ChessboardParams`) the board detectors share: its three
 * stable knobs, and the opt-in `advanced` tuning block behind a switch.
 */

/** The paths of the three stable knobs of a `ChessboardParams` document at `prefix`. */
export const chessboardKnobPaths = (prefix: string): string[] => [
    at(prefix, "min_corner_strength"),
    at(prefix, "min_labeled_corners"),
    at(prefix, "max_components"),
];

/** The path of the opt-in, unstable tuning block of a `ChessboardParams` document at `prefix`. */
export const chessboardTuningPath = (prefix: string): string => at(prefix, "advanced");

/** Labels and hints for a `ChessboardParams` document at `prefix`. */
function chessboardFields(prefix: string): Record<string, FieldUi> {
    const entries: Array<[string, FieldUi]> = [
        [
            "min_corner_strength",
            {
                label: "Min corner strength",
                hint: "Absolute floor on the raw ChESS response. Lower values detect weaker corners but may increase false positives.",
            },
        ],
        [
            "min_labeled_corners",
            {
                label: "Min labeled corners",
                hint: "Fewest grid-labeled corners a detected board component may have. Raise it to ignore small fragments. Library default: 8.",
            },
        ],
        [
            "max_components",
            {
                label: "Max components",
                hint: "Most separate grid components returned per image. Library default: 3.",
            },
        ],
        [
            "advanced",
            {
                label: "Chessboard tuning",
                hint: "Per-stage tuning knobs of the chessboard detector. Unstable: not covered by the library's semver, and best left off unless a specific image fails. Off keeps the precision-by-construction defaults.",
            },
        ],
    ];
    return Object.fromEntries(entries.map(([path, ui]) => [at(prefix, path), ui]));
}

/**
 * The form of a board detector (chessboard, ChArUco, marker board, PuzzleBoard, PuzzlePole): its own groups and
 * fields, plus the two detector blocks all five carry (the ChESS corner front-end under `chess`, the
 * chessboard detector under `chessboardPrefix`), the paths deliberately not offered, and a hidden
 * container for any top-level object no group lists.
 *
 * @param options.schema - The algorithm's root schema.
 * @param options.groups - The form's groups.
 * @param options.sweepGroups - The groups shown while the multi-config sweep is on: what it reads.
 * @param options.chessboardPrefix - Where the chessboard-detector block sits in the document.
 * @param options.fields - Labels and hints for the algorithm's own fields.
 * @param options.extraHidden - Paths hidden beyond the corner detector's strategy selector.
 * @returns `hiddenPaths` (also checked by the tests), the `ui`, and the `sweepUi`, which hides every other field.
 */
export function boardUi(options: {
    schema: JsonSchema;
    groups: UiGroup[];
    sweepGroups: UiGroup[];
    chessboardPrefix: string;
    fields: Record<string, FieldUi>;
    extraHidden?: string[];
}): { hiddenPaths: string[]; ui: UiSchema; sweepUi: UiSchema } {
    const { schema, groups, sweepGroups, chessboardPrefix, fields, extraHidden = [] } = options;
    const hiddenPaths = [...chessDetectorHidden("chess"), ...extraHidden];
    const uiOf = (shown: UiGroup[]): UiSchema => ({
        groups: shown,
        fields: {
            ...chessDetectorFields("chess"),
            ...chessboardFields(chessboardPrefix),
            ...fields,
            ...hidden(...hiddenPaths),
            ...hideContainers(schema, shown),
        },
    });
    return { hiddenPaths, ui: uiOf(groups), sweepUi: uiOf(sweepGroups) };
}
