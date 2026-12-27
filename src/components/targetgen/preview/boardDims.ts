import { PUZZLEBOARD_QUIET_ZONE_MM } from "../puzzleboard/constants";
import { puzzlepoleBoardSizeMm } from "../puzzlepole/geometry";
import type { TargetGeneratorState } from "../types";

/** Printed footprint of the board in mm. */
export function computeBoardDims({ target, validation }: Pick<TargetGeneratorState, "target" | "validation">): {
    w: number;
    h: number;
} {
    switch (target.targetType) {
        case "chessboard":
        case "markerboard":
            return {
                w: (target.config.innerCols + 1) * target.config.squareSizeMm,
                h: (target.config.innerRows + 1) * target.config.squareSizeMm,
            };
        case "charuco":
            return {
                w: target.config.cols * target.config.squareSizeMm,
                h: target.config.rows * target.config.squareSizeMm,
            };
        case "ringgrid":
            // Known only from a WASM call, which `validateConfig` already makes on every
            // change; 0 x 0 until its first result.
            return { w: validation.boardWidthMm ?? 0, h: validation.boardHeightMm ?? 0 };
        case "puzzleboard":
            return {
                w: target.config.cols * target.config.cellSizeMm + 2 * PUZZLEBOARD_QUIET_ZONE_MM,
                h: target.config.rows * target.config.cellSizeMm + 2 * PUZZLEBOARD_QUIET_ZONE_MM,
            };
        case "puzzlepole": {
            const { widthMm, heightMm } = puzzlepoleBoardSizeMm(target.config);
            return { w: widthMm, h: heightMm };
        }
    }
}
