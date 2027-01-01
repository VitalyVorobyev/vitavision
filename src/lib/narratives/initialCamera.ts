// Camera helpers for NarrativeCanvas.
//
// The canvas opens with the whole map in view (BL-039), which `arrangeLens` lays out to be readable
// at that scale. A map too large for its canvas opens on its beginning instead; a walkthrough step
// frames its cards. Neither goes below the smallest legible scale (BL-034).
//
// No React, no DOM.

import type { ViewportBounds } from "../graph/useViewport.ts";
import { MAP_PADDING, MIN_LEGIBLE_SCALE, type NarrativeMap, type Size } from "./arrangeLens.ts";

/** Union bounding box of one or more card boxes. */
export function unionBox(boxes: readonly ViewportBounds[]): ViewportBounds | null {
    if (boxes.length === 0) return null;
    return {
        minX: Math.min(...boxes.map((b) => b.minX)),
        minY: Math.min(...boxes.map((b) => b.minY)),
        maxX: Math.max(...boxes.map((b) => b.maxX)),
        maxY: Math.max(...boxes.map((b) => b.maxY)),
    };
}

/** What the map opens on: all of it, or as much of its beginning as the canvas shows legibly. */
export function openingBounds(
    { width, height, scale }: Pick<NarrativeMap, "width" | "height" | "scale">,
    canvas: Size,
): ViewportBounds {
    const whole = { minX: 0, minY: 0, maxX: width, maxY: height };
    // The opening scale comes out of a division: leave room for its rounding.
    if (scale > MIN_LEGIBLE_SCALE - 1e-6) return whole;
    const shown = (side: number) => side / MIN_LEGIBLE_SCALE - 2 * MAP_PADDING;
    return { ...whole, maxX: Math.min(width, shown(canvas.w)), maxY: Math.min(height, shown(canvas.h)) };
}
