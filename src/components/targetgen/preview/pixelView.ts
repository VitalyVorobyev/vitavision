import { PIXEL_CENTRE, type Box, type StageView } from "@vitavision/stage2d";

import type { ScreenGeometry } from "../types";

/** Zoom levels, in CSS px per image px. */
export const GRID_SCALE = 8;
export const VALUES_SCALE = 28;
/** The Pixels button's zoom: past `VALUES_SCALE`, within the toolbar's own range (up to 32). */
export const PIXELS_SCALE = 32;
export const MAX_SCREEN_SCALE = 64;

/** A block of whole image pixels: columns `x` to `x + width - 1`, rows `y` to `y + height - 1`. */
export interface PixelWindow {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** The pixels at least partly inside the viewport, or null when none is. */
export function visibleWindow(view: StageView, box: Box, image: Box): PixelWindow | null {
    const x = Math.max(0, Math.floor(-view.tx / view.scale));
    const y = Math.max(0, Math.floor(-view.ty / view.scale));
    const width = Math.min(image.width, Math.ceil((box.width - view.tx) / view.scale)) - x;
    const height = Math.min(image.height, Math.ceil((box.height - view.ty) / view.scale)) - y;
    return width > 0 && height > 0 ? { x, y, width, height } : null;
}

/**
 * Where to look at the pixels, in the stage's coordinates (integers are pixel centres).
 *
 * Checkerboards (calib-targets): `boardOriginPx` is the board's top-left corner counted in
 * whole pixels, where a pixel's centre is at +0.5. The view goes to the first inner corner,
 * one square in.
 *
 * Ring grid (ringgrid): `boardOriginPx` is the centre of the first ring, and pixel centres are
 * integers as here. The view goes to the ring's outer edge at the upper left: along a diagonal
 * the edge crosses pixels, so they are gray.
 */
export function pixelsFocus(geometry: ScreenGeometry): { x: number; y: number } {
    const [x, y] = geometry.boardOriginPx;
    if (geometry.kind === "ringgrid") {
        const reach = (geometry.drawnMarkerDiameterPx / 2) * Math.SQRT1_2;
        return { x: x - reach, y: y - reach };
    }
    return { x: x + geometry.squareSizePx - PIXEL_CENTRE, y: y + geometry.squareSizePx - PIXEL_CENTRE };
}

/** The view with `focus` in the middle of the viewport. */
export function viewCentredOn(focus: { x: number; y: number }, box: Box, scale: number): StageView {
    return {
        scale,
        tx: box.width / 2 - (focus.x + PIXEL_CENTRE) * scale,
        ty: box.height / 2 - (focus.y + PIXEL_CENTRE) * scale,
    };
}

/** Whether black text reads better than white on an sRGB gray: equal contrast is at about 117. */
export function prefersBlackText(gray: number): boolean {
    return gray > 117;
}
