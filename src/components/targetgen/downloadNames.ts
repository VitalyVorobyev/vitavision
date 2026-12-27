import type { TargetConfig } from "./types";

/** `vitavision_<kind>_<rows>x<cols>` for a printed target (no extension). */
export function printDownloadBase(target: TargetConfig): string {
    let dims: [number, number];
    switch (target.targetType) {
        case "chessboard":
        case "markerboard":
            dims = [target.config.innerRows, target.config.innerCols];
            break;
        case "charuco":
        case "puzzleboard":
            dims = [target.config.rows, target.config.cols];
            break;
        case "ringgrid": {
            const { lattice, rows, longRowCols, cols } = target.config;
            dims = [rows, lattice === "hex" ? longRowCols : cols];
            break;
        }
        case "puzzlepole":
            dims = [target.config.circumferenceSquares, target.config.axialSquares];
            break;
    }
    return `vitavision_${target.targetType}_${dims.join("x")}`;
}
