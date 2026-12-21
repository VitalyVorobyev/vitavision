import { describe, expect, it } from "vitest";
import {
    NARRATIVE_LABEL_FONT_PX,
    NARRATIVE_LABEL_LEGIBILITY_FLOOR_PX,
    NARRATIVE_MIN_LEGIBLE_SCALE,
    unionBox,
} from "./initialCamera.ts";
import type { ViewportBounds } from "../graph/useViewport.ts";

describe("NARRATIVE_MIN_LEGIBLE_SCALE", () => {
    it("is derived from the label font size and the legibility floor, not hard-coded", () => {
        expect(NARRATIVE_MIN_LEGIBLE_SCALE).toBeCloseTo(
            NARRATIVE_LABEL_LEGIBILITY_FLOOR_PX / NARRATIVE_LABEL_FONT_PX,
            10,
        );
        // At this scale, the 12px label renders at exactly the 11px floor.
        expect(NARRATIVE_LABEL_FONT_PX * NARRATIVE_MIN_LEGIBLE_SCALE).toBeCloseTo(
            NARRATIVE_LABEL_LEGIBILITY_FLOOR_PX,
            10,
        );
    });
});

describe("unionBox", () => {
    it("returns null for an empty list", () => {
        expect(unionBox([])).toBeNull();
    });

    it("returns the single box unchanged", () => {
        const b: ViewportBounds = { minX: 1, minY: 2, maxX: 3, maxY: 4 };
        expect(unionBox([b])).toEqual(b);
    });

    it("unions several boxes", () => {
        const a: ViewportBounds = { minX: 0, minY: 0, maxX: 10, maxY: 10 };
        const b: ViewportBounds = { minX: 5, minY: -5, maxX: 20, maxY: 8 };
        expect(unionBox([a, b])).toEqual({ minX: 0, minY: -5, maxX: 20, maxY: 10 });
    });
});
