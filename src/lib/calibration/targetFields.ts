/** The numbers a user states about each kind of target, with the bounds of the generator's form. */

import { PUZZLE_MASTER_SQUARES, PUZZLEBOARD_MIN_SQUARES } from "../../components/targetgen/puzzleboard/constants";
import { ringgridCoding } from "../../components/targetgen/ringgridTarget";
import type { CalibrationTarget, CalibrationTargetKind } from "./target";

export interface NumberField {
    /** A key of the kind's config. */
    key: string;
    label: string;
    unit?: string;
    min: number;
    max: number;
    step: number;
    /** A value outside the bounds that another control sets: code period 1 is "Coded", not a sparse period. */
    off?: number;
    /** Set for a field most users leave alone. */
    more?: true;
    /** Shown only while this holds, e.g. the hex lattice's own column count. */
    when?: (target: CalibrationTarget) => boolean;
}

const count = (key: string, label: string, min: number, max: number): NumberField => ({
    key,
    label,
    min,
    max,
    step: 1,
});
const millimetres = (key: string, label: string, min: number, max: number, step = 0.5): NumberField => ({
    key,
    label,
    unit: "mm",
    min,
    max,
    step,
});
const more = (field: NumberField): NumberField => ({ ...field, more: true });

const SQUARE_SIZE = millimetres("squareSizeMm", "Square size", 1, 500);
const isHex = (t: CalibrationTarget) => t.kind === "ringgrid" && t.config.lattice === "hex";
const isRect = (t: CalibrationTarget) => t.kind === "ringgrid" && t.config.lattice === "rect";
const isSparse = (t: CalibrationTarget) => t.kind === "ringgrid" && ringgridCoding(t.config) === "sparse";
const isCoded = (t: CalibrationTarget) => t.kind === "ringgrid" && t.config.marking === "coded";

export const TARGET_FIELDS: Readonly<Record<CalibrationTargetKind, readonly NumberField[]>> = {
    chessboard: [SQUARE_SIZE],
    charuco: [
        count("rows", "Rows", 2, 100),
        count("cols", "Cols", 2, 100),
        SQUARE_SIZE,
        { key: "markerSizeRel", label: "Marker ratio", min: 0.1, max: 0.99, step: 0.05 },
        more(count("borderBits", "Border bits", 0, 16)),
    ],
    markerboard: [
        count("innerRows", "Inner rows", 1, 100),
        count("innerCols", "Inner cols", 1, 100),
        SQUARE_SIZE,
        { key: "circleDiameterRel", label: "Circle diameter", min: 0.1, max: 0.99, step: 0.05 },
    ],
    puzzleboard: [
        count("rows", "Rows", PUZZLEBOARD_MIN_SQUARES, PUZZLE_MASTER_SQUARES),
        count("cols", "Cols", PUZZLEBOARD_MIN_SQUARES, PUZZLE_MASTER_SQUARES),
        millimetres("cellSizeMm", "Cell size", 1, 100),
        more(count("originRow", "Origin row", 0, PUZZLE_MASTER_SQUARES)),
        more(count("originCol", "Origin col", 0, PUZZLE_MASTER_SQUARES)),
    ],
    ringgrid: [
        // A screen target is fitted to its display: a 4K one holds over 100 rows of small rings.
        count("rows", "Rows", 1, 500),
        { ...count("longRowCols", "Long row cols", 1, 500), when: isHex },
        { ...count("cols", "Cols", 1, 500), when: isRect },
        millimetres("pitchMm", "Pitch", 0.5, 100),
        { ...count("codePeriod", "Code every", 2, 50), off: 1, when: isSparse },
        more(millimetres("markerOuterRadiusMm", "Outer radius", 0.1, 50, 0.1)),
        more(millimetres("markerInnerRadiusMm", "Inner radius", 0.1, 50, 0.1)),
        { ...more(millimetres("markerRingWidthMm", "Ring width", 0.05, 10, 0.05)), when: isCoded },
    ],
};

export const TARGET_LABELS: Readonly<Record<CalibrationTargetKind, string>> = {
    chessboard: "Chessboard",
    charuco: "ChArUco",
    markerboard: "Marker board",
    puzzleboard: "PuzzleBoard",
    ringgrid: "Ring grid",
};

/** The target in one line: "ChArUco 8 × 11, 20 mm" (rows by columns, as the generator names its files). */
export function targetSummary(target: CalibrationTarget): string {
    const label = TARGET_LABELS[target.kind];
    switch (target.kind) {
        case "chessboard":
            return `${label}, ${target.config.squareSizeMm} mm`;
        case "charuco":
            return `${label} ${target.config.rows} × ${target.config.cols}, ${target.config.squareSizeMm} mm`;
        case "markerboard":
            return `${label} ${target.config.innerRows} × ${target.config.innerCols}, ${target.config.squareSizeMm} mm`;
        case "puzzleboard":
            return `${label} ${target.config.rows} × ${target.config.cols}, ${target.config.cellSizeMm} mm`;
        case "ringgrid": {
            const { lattice, rows, longRowCols, cols, pitchMm } = target.config;
            return `${label} ${rows} × ${lattice === "hex" ? longRowCols : cols}, ${pitchMm} mm`;
        }
    }
}
