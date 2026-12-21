// Camera constants and helpers for NarrativeCanvas's walkthrough framing.
//
// The canvas opens with the whole constellation fitted (BL-039), exactly as the fit-to-view
// control frames it. A walkthrough step frames its focused chips instead, never below the
// legibility floor defined here (BL-034), so a step's titles stay readable without zooming.
//
// No React, no DOM.

import type { ViewportBounds } from "../graph/useViewport.ts";

// ── Legibility floor ─────────────────────────────────────────────────────────

/**
 * CSS font-size (plane/content px) of a chip's title label — must match the
 * `text-[12px]` class on `NodeChip`'s title `<span>` in NarrativeCanvas.tsx.
 * A CSS pixel here is one content unit at camera scale 1, so this is also the
 * label's on-screen size at scale 1.
 */
export const NARRATIVE_LABEL_FONT_PX = 12;

/**
 * Smallest on-screen label size (px) a reader can make out without zooming
 * in first. ~11px is the commonly cited floor for body-adjacent UI text
 * (WCAG-adjacent readability guidance); below it, a title reads as a grey
 * smudge rather than words.
 */
export const NARRATIVE_LABEL_LEGIBILITY_FLOOR_PX = 11;

/**
 * Minimum camera scale that keeps the chip title legible: at this scale, a
 * `NARRATIVE_LABEL_FONT_PX` label renders at exactly
 * `NARRATIVE_LABEL_LEGIBILITY_FLOOR_PX` on screen. Derived, not hard-coded —
 * change either constant above and this follows.
 */
export const NARRATIVE_MIN_LEGIBLE_SCALE = NARRATIVE_LABEL_LEGIBILITY_FLOOR_PX / NARRATIVE_LABEL_FONT_PX;

/** Cap applied when framing a walkthrough step's focus box — never zoom in past 1x on a tight cluster. */
export const NARRATIVE_STEP_MAX_SCALE = 1;

/** Union bounding box of one or more chip boxes (already in `nodeBox`'s content space). */
export function unionBox(boxes: readonly ViewportBounds[]): ViewportBounds | null {
    if (boxes.length === 0) return null;
    return {
        minX: Math.min(...boxes.map((b) => b.minX)),
        minY: Math.min(...boxes.map((b) => b.minY)),
        maxX: Math.max(...boxes.map((b) => b.maxX)),
        maxY: Math.max(...boxes.map((b) => b.maxY)),
    };
}
