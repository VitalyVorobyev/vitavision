// Static stand-ins for what the target generator gets from its WASM worker.
//
// In the app, the preview SVG comes from @vitavision/calib-targets / @vitavision/ringgrid
// (src/components/targetgen/svg/index.ts -> renderViaWasm.ts), `validateConfig` is async and
// reads the supported PuzzlePole periods from the same worker, and neither is available in a
// design render (no worker, no .wasm). The synced targetgen components are presentational:
// they display `state.previewSvg` and `state.validation`. So the previews build both here, as
// plain data -- a *sketch* of each board kind (alternating squares, markers as simple
// shapes), not the real pattern. Imports from src/ are limited to types and the pure page-size
// helper; do not import validation.ts, svg/index.ts or puzzlepole/periods.ts, which reach the
// worker proxy.

import { resolvePageDimensions } from "../../src/components/targetgen/svg/paperConstants";
import { DEFAULT_SCREEN } from "../../src/components/targetgen/reducer";
import type {
    PageConfig,
    ScreenRenderResult,
    TargetConfig,
    TargetGeneratorState,
    ValidationResult,
} from "../../src/components/targetgen/types";

export const A4_LANDSCAPE: PageConfig = {
    sizeKind: "a4",
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: "landscape",
    marginMm: 10,
    pngDpi: 300,
    showScaleLine: true,
};

export const A4_PORTRAIT: PageConfig = { ...A4_LANDSCAPE, orientation: "portrait" };

/**
 * A few real `[circumference_squares, start_row]` pairs, as `puzzlepole_periods()` returns
 * them (12 -> 73 is the first period the library lists for 12; 24 -> 75 is the medium preset).
 * In the app these come from the WASM worker; a design passes a list like this as
 * `puzzlepolePeriods` to `TargetConfigPanel`.
 */
export const PUZZLEPOLE_PERIODS: readonly (readonly [number, number])[] = [
    [12, 73],
    [24, 75],
];

/**
 * The names `list_aruco_dictionaries()` returns on calib-targets 0.18, in the library's order.
 * In the app they come from the WASM worker; a design passes a list like this as
 * `arucoDictionaries` to `TargetConfigPanel`.
 */
export const ARUCO_DICTIONARIES: readonly string[] = [
    "DICT_4X4_100",
    "DICT_4X4_1000",
    "DICT_4X4_250",
    "DICT_4X4_50",
    "DICT_5X5_100",
    "DICT_5X5_1000",
    "DICT_5X5_250",
    "DICT_5X5_50",
    "DICT_6X6_100",
    "DICT_6X6_1000",
    "DICT_6X6_250",
    "DICT_6X6_50",
    "DICT_7X7_100",
    "DICT_7X7_1000",
    "DICT_7X7_250",
    "DICT_7X7_50",
    "DICT_APRILTAG_16h5",
    "DICT_APRILTAG_25h9",
    "DICT_APRILTAG_36h10",
    "DICT_APRILTAG_36h11",
    "DICT_ARUCO_MIP_36h12",
    "DICT_ARUCO_ORIGINAL",
];

const INK = "#000";
const PAPER = "#fff";

/** Printed footprint of the board in mm (the same arithmetic as TargetPreview's computeBoardDims). */
export function boardSizeMm(target: TargetConfig): { w: number; h: number } {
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
        case "ringgrid": {
            const c = target.config;
            return {
                w: c.longRowCols * c.pitchMm + 2 * c.markerOuterRadiusMm,
                h: (c.rows - 1) * c.pitchMm * (Math.sqrt(3) / 2) + 2 * c.markerOuterRadiusMm,
            };
        }
        case "puzzleboard":
            return {
                w: target.config.cols * target.config.cellSizeMm,
                h: target.config.rows * target.config.cellSizeMm,
            };
        case "puzzlepole":
            return {
                w: target.config.axialSquares * target.config.squareSizeMm,
                h: (target.config.circumferenceSquares + 2) * target.config.squareSizeMm,
            };
    }
}

function squares(cols: number, rows: number, size: number, ox: number, oy: number): string {
    let out = "";
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if ((r + c) % 2 === 0)
                out += `<rect x="${ox + c * size}" y="${oy + r * size}" width="${size}" height="${size}"/>`;
        }
    }
    return out;
}

/** Deterministic pseudo-bits so a "marker" looks like a code without being one. */
function bit(i: number, j: number, k: number): boolean {
    return ((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) % 3 === 0;
}

function boardBody(target: TargetConfig, ox: number, oy: number): string {
    switch (target.targetType) {
        case "chessboard": {
            const { squareSizeMm: s, innerCols, innerRows } = target.config;
            return `<g fill="${INK}">${squares(innerCols + 1, innerRows + 1, s, ox, oy)}</g>`;
        }
        case "charuco": {
            const { squareSizeMm: s, cols, rows, markerSizeRel } = target.config;
            const m = s * markerSizeRel;
            let markers = "";
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if ((r + c) % 2 === 0) continue;
                    const x = ox + c * s + (s - m) / 2;
                    const y = oy + r * s + (s - m) / 2;
                    markers += `<rect x="${x}" y="${y}" width="${m}" height="${m}" fill="${INK}"/>`;
                    for (let k = 0; k < 16; k++) {
                        if (!bit(r, c, k)) continue;
                        const cell = m / 6;
                        markers += `<rect x="${x + cell + (k % 4) * cell}" y="${y + cell + Math.floor(k / 4) * cell}" width="${cell}" height="${cell}" fill="${PAPER}"/>`;
                    }
                }
            }
            return `<g fill="${INK}">${squares(cols, rows, s, ox, oy)}</g>${markers}`;
        }
        case "markerboard": {
            const { squareSizeMm: s, innerCols, innerRows, circleDiameterRel, circles } = target.config;
            let dots = "";
            for (const { cell } of circles) {
                const dark = (cell.i + cell.j) % 2 === 0;
                dots += `<circle cx="${ox + (cell.j + 0.5) * s}" cy="${oy + (cell.i + 0.5) * s}" r="${(s * circleDiameterRel) / 2}" fill="${dark ? PAPER : INK}"/>`;
            }
            return `<g fill="${INK}">${squares(innerCols + 1, innerRows + 1, s, ox, oy)}</g>${dots}`;
        }
        case "ringgrid": {
            const c = target.config;
            let rings = "";
            for (let r = 0; r < c.rows; r++) {
                const cols = r % 2 === 0 ? c.longRowCols : c.longRowCols - 1;
                const shift = r % 2 === 0 ? 0 : c.pitchMm / 2;
                for (let k = 0; k < cols; k++) {
                    const cx = ox + c.markerOuterRadiusMm + shift + k * c.pitchMm;
                    const cy = oy + c.markerOuterRadiusMm + r * c.pitchMm * (Math.sqrt(3) / 2);
                    rings += `<circle cx="${cx}" cy="${cy}" r="${c.markerOuterRadiusMm - c.markerRingWidthMm / 2}" fill="none" stroke="${INK}" stroke-width="${c.markerRingWidthMm}"/>`;
                    rings += `<circle cx="${cx}" cy="${cy}" r="${c.markerInnerRadiusMm}" fill="none" stroke="${INK}" stroke-width="${c.markerRingWidthMm}"/>`;
                }
            }
            return rings;
        }
        case "puzzleboard": {
            const { cellSizeMm: s, cols, rows } = target.config;
            let dots = "";
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols - 1; c++) {
                    dots += `<circle cx="${ox + (c + 1) * s}" cy="${oy + (r + 0.5) * s}" r="${s * 0.12}" fill="${bit(r, c, 1) ? PAPER : INK}"/>`;
                }
            }
            return `<g fill="${INK}">${squares(cols, rows, s, ox, oy)}</g>${dots}`;
        }
        case "puzzlepole": {
            const { squareSizeMm: s, axialSquares, circumferenceSquares } = target.config;
            return `<g fill="${INK}">${squares(axialSquares, circumferenceSquares + 2, s, ox, oy)}</g>`;
        }
    }
}

/** A sketch of the page the app would render: white sheet, the board centred in the margins. */
export function staticPreviewSvg(target: TargetConfig, page: PageConfig): string {
    const { widthMm: W, heightMm: H } = resolvePageDimensions(page);
    const { w, h } = boardSizeMm(target);
    const ox = (W - w) / 2;
    const oy = (H - h) / 2;
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm">` +
        `<rect width="${W}" height="${H}" fill="${PAPER}"/>${boardBody(target, ox, oy)}</svg>`
    );
}

/** `validateConfig`'s fit check, by hand (the real one is async and reaches the worker). */
export function staticValidation(target: TargetConfig, page: PageConfig): ValidationResult {
    const { widthMm, heightMm, marginMm } = resolvePageDimensions(page);
    const drawW = widthMm - 2 * marginMm;
    const drawH = heightMm - 2 * marginMm;
    const { w, h } = boardSizeMm(target);
    const errors =
        w > drawW || h > drawH
            ? [
                  `Board (${w.toFixed(1)} x ${h.toFixed(1)} mm) does not fit the printable area (${drawW.toFixed(1)} x ${drawH.toFixed(1)} mm).`,
              ]
            : [];
    return { errors, warnings: [], boardWidthMm: w, boardHeightMm: h };
}

/** A settled generator state: preview rendered, validation resolved. */
export function settledState(target: TargetConfig, page: PageConfig = A4_LANDSCAPE): TargetGeneratorState {
    return {
        target,
        page,
        medium: "print",
        screen: { ...DEFAULT_SCREEN },
        screenPrefilled: false,
        screenResult: null,
        previewSvg: staticPreviewSvg(target, page),
        validation: staticValidation(target, page),
        configCache: {},
    };
}

/**
 * A settled SCREEN state. The real PNG comes from the WASM worker; `screenResult` here carries
 * a tiny stand-in checkerboard PNG and the sidecar numbers of a real 1920 x 1080 render
 * (chessboard 8 x 11 inner, 20 mm requested, 0.2745 mm pitch) so the geometry panel and the
 * pixelated preview have something true-to-shape to show.
 */
const CHECKER_8X8_PNG_BASE64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAAAAADhZOFXAAAAIklEQVR4ATXBsQEAMAjAIPT/n9PFwpCR9RXFOkNG1lcU6zzIfQwBpEIBKwAAAABJRU5ErkJggg==";

export function stubPng(): Uint8Array {
    const bin = atob(CHECKER_8X8_PNG_BASE64);
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export const SCREEN_GRID_RESULT: ScreenRenderResult = {
    png: stubPng(),
    sidecarJson: "{}",
    widthPx: 1920,
    heightPx: 1080,
    geometry: {
        kind: "grid",
        squareSizePx: 73,
        squareSizeMm: 20.0385,
        requestedSquareSizeMm: 20,
        boardOriginPx: [522, 211],
    },
};

export const SCREEN_RINGGRID_RESULT: ScreenRenderResult = {
    png: stubPng(),
    sidecarJson: "{}",
    widthPx: 1920,
    heightPx: 1080,
    geometry: {
        kind: "ringgrid",
        rows: 22,
        columns: 34,
        markerCount: 737,
        drawnMarkerDiameterPx: 48,
        drawnMarkerDiameterMm: 12,
        codeBandWidthPx: 6.4,
        boardOriginPx: [44.98, 35.5],
    },
};

export function settledScreenState(target: TargetConfig, result: ScreenRenderResult): TargetGeneratorState {
    return {
        ...settledState(target),
        medium: "screen",
        screenPrefilled: true,
        screenResult: result,
        previewSvg: "",
        validation: { errors: [], warnings: [] },
    };
}

/** The first element of a preset list (`noUncheckedIndexedAccess` makes `xs[0]` possibly undefined). */
export function first<T>(xs: readonly T[]): T {
    const x = xs[0];
    if (x === undefined) throw new Error("empty list");
    return x;
}
