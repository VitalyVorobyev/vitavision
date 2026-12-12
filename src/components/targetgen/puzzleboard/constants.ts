import type { PuzzleboardConfig, PuzzlepoleConfig } from "../types";

export const PUZZLEBOARD_QUIET_ZONE_MM = 5;

/**
 * Side of the master pattern a PuzzleBoard / PuzzlePole is cut from, in squares.
 * Every range below was measured against `@vitavision/calib-targets` 0.18
 * (`render_target_bundle_json`), not read off the schema's prose.
 */
export const PUZZLE_MASTER_SQUARES = 501;

/** `rows` and `cols` of a PuzzleBoard: the library rejects 3 and fewer ("must be in [4, 501]"). */
export const PUZZLEBOARD_MIN_SQUARES = 4;

/** The library's own default edge-dot diameter, as a fraction of the square side. */
export const PUZZLE_DEFAULT_DOT_DIAMETER_REL = 1 / 3;

/** Edge-dot diameter is accepted in (0, 1]: 0 and anything above 1 are rejected. */
export function puzzleDotDiameterErrors(dotDiameterRel: number): string[] {
    return dotDiameterRel > 0 && dotDiameterRel <= 1
        ? []
        : ["Dot diameter must be above 0 and at most 1 (of a square)."];
}

function isWholeNumber(n: number): boolean {
    return Number.isInteger(n) && n >= 0;
}

/**
 * Readable errors for a PuzzleBoard config, mirroring what the library rejects:
 * `rows`/`cols` in [4, 501], whole-number `origin_row`/`origin_col`, and the
 * board must stay inside the 501 x 501 master pattern ("origin + size exceeds").
 */
export function puzzleboardConfigErrors(c: PuzzleboardConfig): string[] {
    const errors: string[] = [];
    for (const [label, n] of [
        ["Rows", c.rows],
        ["Cols", c.cols],
    ] as const) {
        if (!Number.isInteger(n) || n < PUZZLEBOARD_MIN_SQUARES || n > PUZZLE_MASTER_SQUARES) {
            errors.push(`${label} must be a whole number from ${PUZZLEBOARD_MIN_SQUARES} to ${PUZZLE_MASTER_SQUARES}.`);
        }
    }
    if (!isWholeNumber(c.originRow) || !isWholeNumber(c.originCol)) {
        errors.push("Origin row and column must be whole numbers, 0 or more.");
    } else {
        if (c.originRow + c.rows > PUZZLE_MASTER_SQUARES) {
            errors.push(
                `Origin row ${c.originRow} plus ${c.rows} rows runs past the ${PUZZLE_MASTER_SQUARES}-square master pattern ` +
                    `(origin row at most ${PUZZLE_MASTER_SQUARES - c.rows}).`,
            );
        }
        if (c.originCol + c.cols > PUZZLE_MASTER_SQUARES) {
            errors.push(
                `Origin column ${c.originCol} plus ${c.cols} columns runs past the ${PUZZLE_MASTER_SQUARES}-square master pattern ` +
                    `(origin column at most ${PUZZLE_MASTER_SQUARES - c.cols}).`,
            );
        }
    }
    errors.push(...puzzleDotDiameterErrors(c.dotDiameterRel));
    return errors;
}

/**
 * Readable errors for the optional PuzzlePole fields: `axial_start_col` must be a
 * whole number and the strip, `axial_squares + 1` columns wide in the master pattern,
 * must fit inside it (490 + 10 + 1 = 501 is accepted, 491 + 10 + 1 is "not a valid axial extent").
 */
export function puzzlepoleOptionalFieldErrors(c: PuzzlepoleConfig): string[] {
    const errors: string[] = [];
    if (!isWholeNumber(c.axialStartCol)) {
        errors.push("Start column must be a whole number, 0 or more.");
    } else if (c.axialStartCol + c.axialSquares + 1 > PUZZLE_MASTER_SQUARES) {
        errors.push(
            `Start column ${c.axialStartCol} plus ${c.axialSquares} squares runs past the ${PUZZLE_MASTER_SQUARES}-square ` +
                `master pattern (start column at most ${PUZZLE_MASTER_SQUARES - c.axialSquares - 1}).`,
        );
    }
    errors.push(...puzzleDotDiameterErrors(c.dotDiameterRel));
    return errors;
}
