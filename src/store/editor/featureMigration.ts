import type { Feature } from "./editorTypes";

/**
 * The feature file format. Version 1 (a bare JSON array, no `version`) stored coordinates with the
 * corner of pixel 0 at 0 and its centre at 0.5, because the editor painted the image at (0, 0) and
 * the adapters added 0.5 to every detector position. Versions 2 and 3
 * (`{ version, frame, features: [...] }`) store coordinates with the centre of pixel `i` at `i`:
 * the detectors' own frame (`image_px_center`) and the one `@vitavision/stage2d` draws in.
 * Version 2 files written between the stage2d move and version 3 still carry PuzzleBoard
 * detections 0.5 px right and down (its worker added 0.5); version 3 removes that.
 */
export const FEATURE_FILE_VERSION = 3;

/** The coordinate frame a version 3 file declares. */
export const FEATURE_FILE_FRAME = "image_px_center";

/** What a version 1 coordinate adds to a version 2 one (corner-of-pixel-0 origin to centre-of-pixel-0 origin). */
const V1_TO_V2_SHIFT = -0.5;

const shift = (value: number): number => value + V1_TO_V2_SHIFT;

/** Shift a flat `[x0, y0, x1, y1, …]` list; the result keeps the length of its input (and so a tuple type). */
function shiftFlat<T extends readonly number[]>(points: T): { -readonly [K in keyof T]: number } {
    return points.map(shift) as { -readonly [K in keyof T]: number };
}

/**
 * Move one version 1 feature into the version 2 frame: its pixel coordinates shift by -0.5.
 * Lengths (radii, widths, heights), angles, directions, scores and board millimetres do not.
 */
function migrateFeatureV1(feature: Feature): Feature {
    switch (feature.type) {
        case "point":
        case "bbox":
        case "ellipse":
        case "directed_point":
        case "circle":
        case "labeled_point":
            return { ...feature, x: shift(feature.x), y: shift(feature.y) };
        case "line":
        case "polyline":
        case "polygon":
            return { ...feature, points: shiftFlat(feature.points) } as Feature;
        case "ring_marker":
            // The ringgrid adapter added 0.5 to the marker centre but copied the fitted
            // ellipses' centres as the detector reported them, so only the centre moves.
            return { ...feature, x: shift(feature.x), y: shift(feature.y) };
        case "aruco_marker":
            return {
                ...feature,
                x: shift(feature.x),
                y: shift(feature.y),
                corners: shiftFlat(feature.corners),
            };
    }
}

/**
 * The features of a version 1 file, as version 2 features: the coordinates version 1 offset by
 * 0.5 shift back by -0.5 (see `FEATURE_FILE_VERSION`). Pure; the input is not changed.
 */
export function migrateFeaturesV1(features: readonly Feature[]): Feature[] {
    return features.map(migrateFeatureV1);
}

/**
 * The features of a version 2 file, as version 3 features: PuzzleBoard detections (the only ones
 * the version 2 writer left 0.5 px right and down) shift by -0.5. Everything else is unchanged.
 */
export function migrateFeaturesV2(features: readonly Feature[]): Feature[] {
    return features.map((feature) =>
        feature.algorithmId === "puzzleboard" && (feature.type === "labeled_point" || feature.type === "point")
            ? { ...feature, x: shift(feature.x), y: shift(feature.y) }
            : feature,
    );
}
