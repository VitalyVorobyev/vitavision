import type {
    TargetConfig,
    PageConfig,
    ValidationResult,
    CharucoConfig,
    RingGridConfig,
    ScreenGeometry,
    ScreenSettings,
} from "./types";
import { isScreenSupported, screenUnsupportedMessage } from "./screenTarget";
import { resolvePageDimensions } from "./svg/paperConstants";
import {
    PUZZLEBOARD_QUIET_ZONE_MM,
    puzzleboardConfigErrors,
    puzzlepoleOptionalFieldErrors,
} from "./puzzleboard/constants";
import { toRinggridBoardSizeOptions, toRinggridRenderOptions } from "./ringgridTarget";
import { ringgridBoardSizeMmWasm, ringgridTargetJsonWasm } from "../../lib/wasm/wasmWorkerProxy";
import { puzzlepoleBoardSizeMm, puzzlepoleConfigErrors } from "./puzzlepole/geometry";
import { loadPuzzlepolePeriods } from "./puzzlepole/periods";

/** Number of markers a ChArUco board requires (one per white square). */
function charucoMarkerCount(c: CharucoConfig): number {
    return Math.floor((c.rows * c.cols) / 2);
}

/** Extract pool size from dictionary name, e.g. "DICT_4X4_250" -> 250. */
function dictionaryPoolSize(name: string): number | null {
    // Standard dictionaries: DICT_NxN_SIZE
    const match = name.match(/_(\d+)$/);
    if (match) return Number(match[1]);
    // AprilTag / ArUco original — large enough for any practical board
    return null;
}

/** Config checks shared by the print and screen media (no page involved). */
function charucoConfigErrors(c: CharucoConfig): string[] {
    const errors: string[] = [];
    if (c.markerSizeRel <= 0 || c.markerSizeRel >= 1) {
        errors.push("Marker size ratio must be between 0 and 1.");
    }
    const needed = charucoMarkerCount(c);
    const poolSize = dictionaryPoolSize(c.dictionary);
    if (poolSize !== null && needed > poolSize) {
        errors.push(
            `Board requires ${needed} markers but dictionary ${c.dictionary} only has ${poolSize}. ` +
                `Use a larger dictionary or reduce board dimensions.`,
        );
    }
    return errors;
}

const MAX_SCREEN_PX = 16384;

/**
 * Screen-medium validation: the pure checks that need no rendering. Whatever
 * only the library can judge (a ChArUco dictionary that is too small, a board
 * that cannot fit the display, a ring grid that cannot fit at the marker
 * diameter) comes back as a render error and is surfaced by the caller as a
 * validation error with the library's own message.
 */
export function validateScreenConfig(target: TargetConfig, screen: ScreenSettings): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!isScreenSupported(target.targetType)) {
        errors.push(screenUnsupportedMessage(target.targetType));
    }

    for (const [label, v] of [
        ["Width", screen.widthPx],
        ["Height", screen.heightPx],
    ] as const) {
        if (!Number.isInteger(v) || v < 1 || v > MAX_SCREEN_PX) {
            errors.push(`${label} must be a whole number of pixels between 1 and ${MAX_SCREEN_PX}.`);
        }
    }
    if (!Number.isFinite(screen.pixelPitchMm) || screen.pixelPitchMm <= 0) {
        errors.push("Pixel pitch must be a positive number of millimeters.");
    }
    if (screen.marginPx !== null && (!Number.isInteger(screen.marginPx) || screen.marginPx < 0)) {
        errors.push("Margin must be a whole number of pixels, 0 or more (or blank for the library default).");
    }

    if (target.targetType === "charuco") {
        errors.push(...charucoConfigErrors(target.config));
    }
    if (target.targetType === "puzzleboard") {
        errors.push(...puzzleboardConfigErrors(target.config));
    }
    return { errors, warnings };
}

/** Warnings that depend on the realised geometry of a successful screen render. */
export function screenGeometryWarnings(geometry: ScreenGeometry): string[] {
    if (geometry.kind === "grid" && geometry.squareSizePx < 12) {
        return [`Squares are only ${geometry.squareSizePx} px wide — corner detection may be unreliable at that size.`];
    }
    if (geometry.kind === "ringgrid" && geometry.drawnMarkerDiameterPx < 24) {
        return [
            `Markers are only ${geometry.drawnMarkerDiameterPx.toFixed(0)} px across — detection may be unreliable at that size.`,
        ];
    }
    return [];
}

export async function validateConfig(target: TargetConfig, page: PageConfig): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const dims = resolvePageDimensions(page);

    if (dims.widthMm <= 0 || dims.heightMm <= 0) {
        errors.push("Page dimensions must be positive.");
        return { errors, warnings };
    }

    const drawW = dims.widthMm - 2 * dims.marginMm;
    const drawH = dims.heightMm - 2 * dims.marginMm;

    if (drawW <= 0 || drawH <= 0) {
        errors.push("Margins are too large for the page.");
        return { errors, warnings };
    }

    let boardW: number;
    let boardH: number;
    let smallFeatureWarning = false;
    // A ring grid's fit is judged by the library against the real page (see `validateRingGrid`),
    // not by the square footprint it reports for the board.
    let libraryChecksFit = false;

    switch (target.targetType) {
        case "chessboard": {
            const c = target.config;
            boardW = (c.innerCols + 1) * c.squareSizeMm;
            boardH = (c.innerRows + 1) * c.squareSizeMm;
            if (c.squareSizeMm < 5) smallFeatureWarning = true;
            break;
        }
        case "markerboard": {
            const c = target.config;
            const totalRows = c.innerRows + 1;
            const totalCols = c.innerCols + 1;
            boardW = totalCols * c.squareSizeMm;
            boardH = totalRows * c.squareSizeMm;
            if (c.squareSizeMm < 5) smallFeatureWarning = true;

            // Validate circles. The type declares a 3-tuple, but a config can
            // also arrive via JSON import (see TargetTypeSelector's handleImport),
            // which bypasses the type checker at runtime.
            if (c.circles.length !== 3) {
                errors.push(
                    `Marker board requires exactly 3 circles, got ${String(c.circles.length)}. ` +
                        `The @vitavision/calib-targets library fixes this count (MarkerCircleSpec is a [T; 3] array).`,
                );
            }
            const seen = new Set<string>();
            for (const circ of c.circles) {
                const { i, j } = circ.cell;
                if (i < 0 || i >= totalRows || j < 0 || j >= totalCols) {
                    errors.push(`Circle at (${i}, ${j}) is outside the board.`);
                }
                const key = `${i},${j}`;
                if (seen.has(key)) {
                    warnings.push(`Duplicate circle at (${i}, ${j}).`);
                }
                seen.add(key);
            }
            break;
        }
        case "charuco": {
            const c = target.config;
            boardW = c.cols * c.squareSizeMm;
            boardH = c.rows * c.squareSizeMm;
            if (c.squareSizeMm < 5) smallFeatureWarning = true;

            errors.push(...charucoConfigErrors(c));
            break;
        }
        case "ringgrid": {
            const c = target.config;
            if (c.pitchMm < 4) smallFeatureWarning = true;
            [boardW, boardH] = await validateRingGrid(c, page, errors);
            libraryChecksFit = true;
            break;
        }
        case "puzzleboard": {
            const c = target.config;
            boardW = c.cols * c.cellSizeMm + 2 * PUZZLEBOARD_QUIET_ZONE_MM;
            boardH = c.rows * c.cellSizeMm + 2 * PUZZLEBOARD_QUIET_ZONE_MM;
            if (c.cellSizeMm < 5) smallFeatureWarning = true;
            errors.push(...puzzleboardConfigErrors(c));
            break;
        }
        case "puzzlepole": {
            const c = target.config;
            // The supported periods belong to the library, so they are read
            // from it (once, through the worker) rather than copied here.
            try {
                errors.push(...puzzlepoleConfigErrors(c, await loadPuzzlepolePeriods()));
            } catch (e) {
                errors.push(
                    `Could not read the supported PuzzlePole periods: ${e instanceof Error ? e.message : String(e)}`,
                );
            }
            errors.push(...puzzlepoleOptionalFieldErrors(c));
            ({ widthMm: boardW, heightMm: boardH } = puzzlepoleBoardSizeMm(c));
            if (c.squareSizeMm < 5) smallFeatureWarning = true;
            break;
        }
    }

    if (!libraryChecksFit) {
        if (boardW > drawW || boardH > drawH) {
            errors.push(
                `Board (${boardW.toFixed(1)} x ${boardH.toFixed(1)} mm) does not fit ` +
                    `the printable area (${drawW.toFixed(1)} x ${drawH.toFixed(1)} mm).`,
            );
        } else {
            const remainW = drawW - boardW;
            const remainH = drawH - boardH;
            if (remainW < 5 || remainH < 5) {
                warnings.push("Board nearly fills the page — less than 5 mm clearance.");
            }
        }
    }

    if (smallFeatureWarning) {
        warnings.push("Very small features may be hard to detect reliably.");
    }

    return { errors, warnings, boardWidthMm: boardW, boardHeightMm: boardH };
}

/**
 * Asks the library to build the target, report its footprint and say whether it fits the page.
 *
 * `@vitavision/ringgrid` is authoritative on whether a ring grid exists: its constructors
 * reject overlapping markers, a code band that does not fit between the rings, too few cells
 * for the origin dots, and more coded cells than the codebook holds ("coded target has N
 * cells but the embedded codebook holds only M codewords"). Its page-size query rejects a
 * target that does not fit the page ("target needs W x H mm but the printable area is only
 * ..."). The footprint it reports for the bare board is a square of the longer side, so the
 * fit is asked of the real page rather than derived from that square, which would refuse
 * boards that print fine on a landscape sheet. Each rejection is surfaced as a validation
 * ERROR with the library's own message rather than re-deriving those rules in TypeScript.
 */
async function validateRingGrid(c: RingGridConfig, page: PageConfig, errors: string[]): Promise<[number, number]> {
    try {
        const targetJson = await ringgridTargetJsonWasm(c);
        const board = await ringgridBoardSizeMmWasm(targetJson, JSON.stringify(toRinggridBoardSizeOptions()));
        try {
            await ringgridBoardSizeMmWasm(targetJson, JSON.stringify(toRinggridRenderOptions(page)));
        } catch (e) {
            errors.push(e instanceof Error ? e.message : String(e));
        }
        return board;
    } catch (e) {
        errors.push(`Ring grid target is invalid: ${e instanceof Error ? e.message : String(e)}`);
        return [0, 0];
    }
}
