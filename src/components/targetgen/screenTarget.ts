/**
 * Pure mapping between the app's `TargetConfig` / `ScreenSettings` and the
 * native-resolution "screen target" renderers of the two WASM libraries:
 *
 *   - `@vitavision/calib-targets` `render_screen_target(target, screen)` —
 *     chessboard, ChArUco, PuzzleBoard. `target` is the printable target spec
 *     (the same object `printableDocument.ts` builds), `screen` is
 *     `{ width_px, height_px, pixel_pitch_mm, margin_px? }`. It keeps the board
 *     dimensions, snaps the square size to a whole number of pixels and centres
 *     the board; the sidecar (`json_text`) reports the realised geometry.
 *   - `@vitavision/ringgrid` `render_fitted_screen_target_json(target_json,
 *     options_json)` — ring grid. The library FITS rows/columns to fill the
 *     screen, so the app's rows / long-row-cols fields do not determine the
 *     output (they only seed the template); the pitch and ring proportions do.
 *
 * Verified against the real 0.18 modules by calling them (not inferred from the
 * .d.ts): ringgrid's `marker_diameter_mm` is the DRAWN diameter, i.e.
 * `2 * (outer_radius + ring_width / 2)` — with the default config (5.6 mm outer
 * radius, 0.8 mm ring width) a request of 12 mm returns
 * `drawn_marker_diameter_mm = 12` and leaves the template's radii untouched.
 *
 * Dependency-free (no WASM import), so it is unit-testable and shared by the
 * worker handlers, the app and `scripts/test-target-generators.ts`.
 */

import type {
    RingGridConfig,
    ScreenGeometry,
    ScreenRenderResult,
    ScreenSettings,
    TargetConfig,
    TargetType,
} from "./types";
import { PUZZLE_MASTER_SQUARES, PUZZLEBOARD_MIN_SQUARES } from "./puzzleboard/constants";
import { toPrintableDocument, type PrintableTargetSpec } from "./printableDocument";

/** Kinds the screen renderers support. Marker board and PuzzlePole do not. */
export const SCREEN_TARGET_TYPES: readonly TargetType[] = ["chessboard", "charuco", "puzzleboard", "ringgrid"];

export function isScreenSupported(targetType: TargetType): boolean {
    return SCREEN_TARGET_TYPES.includes(targetType);
}

export function screenUnsupportedMessage(targetType: TargetType): string {
    const label = targetType === "markerboard" ? "Marker board" : "PuzzlePole";
    return `${label} is not available as a screen target. Choose a chessboard, ChArUco, PuzzleBoard or ring grid, or switch the medium back to Print.`;
}

// ── library inputs ───────────────────────────────────────────────────────────

export interface ScreenOptionsJson {
    width_px: number;
    height_px: number;
    pixel_pitch_mm: number;
    margin_px?: number;
}

export function toScreenOptions(screen: ScreenSettings): ScreenOptionsJson {
    const opts: ScreenOptionsJson = {
        width_px: screen.widthPx,
        height_px: screen.heightPx,
        pixel_pitch_mm: screen.pixelPitchMm,
    };
    if (screen.marginPx !== null) opts.margin_px = screen.marginPx;
    return opts;
}

/**
 * The calib-targets screen spec for chessboard / charuco / puzzleboard — the
 * printable spec, without the page. Throws for any other kind.
 */
export function toScreenTargetSpec(target: TargetConfig): PrintableTargetSpec {
    switch (target.targetType) {
        case "chessboard":
        case "charuco":
        case "puzzleboard": {
            // The page argument only feeds the document's `page` block, which a
            // screen target does not use; any valid PageConfig will do.
            const doc = toPrintableDocument(target, {
                sizeKind: "a4",
                customWidthMm: 210,
                customHeightMm: 297,
                orientation: "landscape",
                marginMm: 0,
                pngDpi: 300,
                showScaleLine: false,
            });
            return doc.target;
        }
        default:
            throw new Error(screenUnsupportedMessage(target.targetType));
    }
}

/**
 * Drawn marker diameter (outer edge to outer edge) of a ring-grid config, in mm: a coded
 * ring is stroked about its centreline radius, a plain marker is the filled annulus out to
 * the outer radius. Measured: with this diameter the library leaves the template's radii
 * untouched, for both markings.
 */
export function ringgridDrawnMarkerDiameterMm(c: RingGridConfig): number {
    return c.marking === "plain" ? 2 * c.markerOuterRadiusMm : 2 * (c.markerOuterRadiusMm + c.markerRingWidthMm / 2);
}

/**
 * The fields that draw `c`'s markers `diameterMm` across: radii, ring width and pitch scaled by
 * one factor, so the proportions (and with them the library's overlap and code-band checks) hold.
 * Empty for a diameter that is not a positive number, which would destroy the proportions.
 */
export function ringgridDiameterFields(c: RingGridConfig, diameterMm: number): Partial<RingGridConfig> {
    const scale = diameterMm / ringgridDrawnMarkerDiameterMm(c);
    if (!Number.isFinite(scale) || scale <= 0) return {};
    return {
        markerOuterRadiusMm: c.markerOuterRadiusMm * scale,
        markerInnerRadiusMm: c.markerInnerRadiusMm * scale,
        markerRingWidthMm: c.markerRingWidthMm * scale,
        pitchMm: c.pitchMm * scale,
    };
}

export interface RinggridScreenOptionsJson extends ScreenOptionsJson {
    marker_diameter_mm: number;
}

export function toRinggridScreenOptions(c: RingGridConfig, screen: ScreenSettings): RinggridScreenOptionsJson {
    return { ...toScreenOptions(screen), marker_diameter_mm: ringgridDrawnMarkerDiameterMm(c) };
}

// ── pixel pitch ──────────────────────────────────────────────────────────────

/** The pixel pitch as the user reads it: µm with at most 2 decimals. */
export function pixelPitchUm(pixelPitchMm: number): number {
    return Math.round(pixelPitchMm * 1e5) / 100;
}

/** A typed pitch in µm as the mm the library takes, at the 0.01 µm the field shows. */
export function pixelPitchMmFromUm(um: number): number {
    return Math.round(um * 100) / 1e5;
}

// ── library outputs ──────────────────────────────────────────────────────────

/** `ScreenTargetMetadata` of calib-targets (the parsed `json_text`). */
interface CalibScreenMetadata {
    board_origin_px: [number, number];
    requested_square_size_mm: number;
    square_size_px: number;
    target: { square_size_mm: number };
}

/** `ScreenTargetMetadata` of ringgrid (the bundle's `metadata`). */
export interface RinggridScreenMetadata {
    screen: unknown;
    board_origin_px: [number, number];
    rows: number;
    columns: number;
    marker_count: number;
    drawn_marker_diameter_mm: number;
    drawn_marker_diameter_px: number;
    code_band_width_px: number | null;
}

export function geometryFromCalibSidecar(jsonText: string): ScreenGeometry {
    const m = JSON.parse(jsonText) as CalibScreenMetadata;
    return {
        kind: "grid",
        squareSizePx: m.square_size_px,
        squareSizeMm: m.target.square_size_mm,
        requestedSquareSizeMm: m.requested_square_size_mm,
        boardOriginPx: m.board_origin_px,
    };
}

export function geometryFromRinggridMetadata(m: RinggridScreenMetadata): ScreenGeometry {
    return {
        kind: "ringgrid",
        rows: m.rows,
        columns: m.columns,
        markerCount: m.marker_count,
        drawnMarkerDiameterPx: m.drawn_marker_diameter_px,
        drawnMarkerDiameterMm: m.drawn_marker_diameter_mm,
        codeBandWidthPx: m.code_band_width_px,
        boardOriginPx: m.board_origin_px,
    };
}

/**
 * Sidecar for a ring-grid screen target. The library's `json_text` is only the
 * fitted detector spec; the realised screen geometry lives in the separate
 * `metadata` object. Both are saved so the file is self-describing:
 *
 *     { "schema": "vitavision.screen-target.ringgrid.v1",
 *       "metadata": <ringgrid ScreenTargetMetadata>,
 *       "target": <fitted ringgrid.target.v6 spec — pass this to the detector> }
 *
 * (calib-targets' own `json_text` already contains everything and is saved
 * verbatim.)
 */
export function buildRinggridSidecar(metadata: RinggridScreenMetadata, fittedSpecJson: string): string {
    return JSON.stringify(
        {
            schema: "vitavision.screen-target.ringgrid.v1",
            metadata,
            target: JSON.parse(fittedSpecJson) as unknown,
        },
        null,
        2,
    );
}

export function toScreenRenderResult(
    png: Uint8Array,
    sidecarJson: string,
    geometry: ScreenGeometry,
    screen: ScreenSettings,
): ScreenRenderResult {
    return { png, sidecarJson, geometry, widthPx: screen.widthPx, heightPx: screen.heightPx };
}

/**
 * The target as it is drawn on the screen, which is what a calibration must use: the square size
 * snapped to whole pixels, or the ring grid's fitted rows and columns (`columns` counts the hex
 * lattice's longest row). Six significant digits keep the size readable.
 */
export function realisedTarget(target: TargetConfig, geometry: ScreenGeometry): TargetConfig {
    if (geometry.kind === "ringgrid") {
        if (target.targetType !== "ringgrid") return target;
        const { rows, columns } = geometry;
        return { ...target, config: { ...target.config, rows, longRowCols: columns, cols: columns } };
    }
    const size = Number(geometry.squareSizeMm.toPrecision(6));
    switch (target.targetType) {
        case "chessboard":
            return { ...target, config: { ...target.config, squareSizeMm: size } };
        case "charuco":
            return { ...target, config: { ...target.config, squareSizeMm: size } };
        case "puzzleboard":
            return { ...target, config: { ...target.config, cellSizeMm: size } };
        default:
            return target;
    }
}

// ── filling the display ──────────────────────────────────────────────────────

/** Kinds whose rows and columns the user sets. The library fits a ring grid by itself. */
export type SquareGridTarget = Extract<TargetConfig, { targetType: "chessboard" | "charuco" | "puzzleboard" }>;

export function isSquareGrid(target: TargetConfig): target is SquareGridTarget {
    return isScreenSupported(target.targetType) && target.targetType !== "ringgrid";
}

/** The most rows or columns the chessboard (inner corners) and ChArUco (squares) fields accept. */
const MAX_FIELD_COUNT = 100;

/** The margin the library keeps when none is given. */
const DEFAULT_MARGIN_PX = 1;

/** Rows and columns the library and the fields accept, in squares. */
function gridLimits(target: SquareGridTarget): { min: number; maxRows: number; maxCols: number } {
    switch (target.targetType) {
        case "chessboard":
            // Inner corners are one fewer than squares; the library wants at least 2 x 2 of them.
            return { min: 3, maxRows: MAX_FIELD_COUNT + 1, maxCols: MAX_FIELD_COUNT + 1 };
        case "charuco":
            return { min: 2, maxRows: MAX_FIELD_COUNT, maxCols: MAX_FIELD_COUNT };
        case "puzzleboard":
            return {
                min: PUZZLEBOARD_MIN_SQUARES,
                maxRows: PUZZLE_MASTER_SQUARES - target.config.originRow,
                maxCols: PUZZLE_MASTER_SQUARES - target.config.originCol,
            };
    }
}

/** `target` with `rows` x `cols` squares, everything else kept. */
export function withGrid(target: SquareGridTarget, rows: number, cols: number): SquareGridTarget {
    switch (target.targetType) {
        case "chessboard":
            return { ...target, config: { ...target.config, innerRows: rows - 1, innerCols: cols - 1 } };
        case "charuco":
            return { ...target, config: { ...target.config, rows, cols } };
        case "puzzleboard":
            return { ...target, config: { ...target.config, rows, cols } };
    }
}

/**
 * The smallest board of the same config. The library draws it at the square size it snaps the
 * requested one to, where a larger board may have to shrink to fit the display.
 */
export function smallestBoard(target: SquareGridTarget): SquareGridTarget {
    const { min } = gridLimits(target);
    return withGrid(target, min, min);
}

/** The most rows and columns, in squares, that fit `screen` at `squarePx` pixels a square. */
export function filledGrid(
    target: SquareGridTarget,
    screen: ScreenSettings,
    squarePx: number,
): { rows: number; cols: number } {
    const { min, maxRows, maxCols } = gridLimits(target);
    const margin = screen.marginPx ?? DEFAULT_MARGIN_PX;
    const fit = (lengthPx: number, max: number) =>
        Math.max(min, Math.min(max, Math.floor((lengthPx - 2 * margin) / squarePx)));
    return { rows: fit(screen.heightPx, maxRows), cols: fit(screen.widthPx, maxCols) };
}

// ── names ────────────────────────────────────────────────────────────────────

/** `vitavision_<kind>[_<dims>]-screen-<w>x<h>` (no extension). */
export function screenDownloadBase(target: TargetConfig, screen: ScreenSettings): string {
    let name: string;
    switch (target.targetType) {
        case "chessboard":
            name = `chessboard_${target.config.innerRows}x${target.config.innerCols}`;
            break;
        case "charuco":
            name = `charuco_${target.config.rows}x${target.config.cols}`;
            break;
        case "puzzleboard":
            name = `puzzleboard_${target.config.rows}x${target.config.cols}`;
            break;
        default:
            // Ring grid rows/cols are fitted by the library; marker board and
            // PuzzlePole are not screen kinds. The kind alone names the file.
            name = target.targetType;
    }
    return `vitavision_${name}-screen-${screen.widthPx}x${screen.heightPx}`;
}

// ── browser display size ─────────────────────────────────────────────────────

/** Native pixel size of this browser's display, or `undefined` (SSR / no `window`). */
export function detectDisplayPx(): { widthPx: number; heightPx: number } | undefined {
    if (typeof window === "undefined" || !window.screen) return undefined;
    const dpr = window.devicePixelRatio || 1;
    const widthPx = Math.round(window.screen.width * dpr);
    const heightPx = Math.round(window.screen.height * dpr);
    if (!(widthPx > 0 && heightPx > 0)) return undefined;
    return { widthPx, heightPx };
}

// ── showing the target 1:1 ───────────────────────────────────────────────────

/** What the browser reports about the display the page is on (`screen.width|height`, `devicePixelRatio`). */
export interface DisplayMetrics {
    screenWidth: number;
    screenHeight: number;
    devicePixelRatio: number;
}

/**
 * CSS size at which an image of `widthPx` x `heightPx` pixels covers exactly that many device
 * pixels: one image pixel per physical pixel. Exact only when `devicePixelRatio` is a whole number.
 */
export function oneToOneCssSize(
    image: { widthPx: number; heightPx: number },
    devicePixelRatio: number,
): { width: number; height: number } {
    return { width: image.widthPx / devicePixelRatio, height: image.heightPx / devicePixelRatio };
}

/** `devicePixelRatio` is "whole" to within float noise (a ratio of 1.0000000002 is still 1). */
function isWholeRatio(devicePixelRatio: number): boolean {
    return Math.abs(devicePixelRatio - Math.round(devicePixelRatio)) < 1e-3;
}

/**
 * Same proportions to 0.5 %, which absorbs the rounding of `screen.width|height` to CSS pixels.
 * Proportions and not sizes: browser zoom changes `devicePixelRatio` but may leave
 * `screen.width` as it was, so the native size computed from them is then wrong.
 */
function sameProportions(image: { widthPx: number; heightPx: number }, display: DisplayMetrics): boolean {
    const ratio = (image.widthPx * display.screenHeight) / (image.heightPx * display.screenWidth);
    return Math.abs(ratio - 1) < 5e-3;
}

/**
 * Why fullscreen would resample the pattern on this display, or `undefined` when it would not. A
 * non-whole `devicePixelRatio` means browser zoom or OS display scaling: no CSS size then maps
 * the image onto whole device pixels. A target with other proportions is made for another
 * display, where this one's scaling does not matter.
 */
export function fullscreenWarning(
    image: { widthPx: number; heightPx: number },
    display: DisplayMetrics,
): string | undefined {
    const { devicePixelRatio } = display;
    if (isWholeRatio(devicePixelRatio) || !sameProportions(image, display)) return undefined;
    return (
        `This page is scaled by ${Number(devicePixelRatio.toFixed(3))}× (browser zoom or OS display scaling), ` +
        `so one image pixel cannot land on exactly one screen pixel and the pattern will be resampled. ` +
        `Reset the browser zoom to 100 % and set the display scaling to a whole number (100 %, 200 %).`
    );
}

/** How a target of another size than this display appears on it; `undefined` when the sizes match. */
export function fullscreenSizeNote(
    image: { widthPx: number; heightPx: number },
    display: DisplayMetrics,
): string | undefined {
    const nativeWidth = Math.round(display.screenWidth * display.devicePixelRatio);
    const nativeHeight = Math.round(display.screenHeight * display.devicePixelRatio);
    if (image.widthPx === nativeWidth && image.heightPx === nativeHeight) return undefined;
    const smaller = image.widthPx <= nativeWidth && image.heightPx <= nativeHeight;
    return (
        `This display is ${nativeWidth} × ${nativeHeight} px, the target ${image.widthPx} × ${image.heightPx} px: ` +
        `shown 1:1 and centred, with ${smaller ? "a plain border" : "its edges cropped"}`
    );
}
