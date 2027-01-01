import { describe, expect, it } from "vitest";
import { MAP_PADDING, MIN_LEGIBLE_SCALE } from "./arrangeLens.ts";
import { openingBounds, unionBox } from "./initialCamera.ts";
import type { ViewportBounds } from "../graph/useViewport.ts";

describe("unionBox", () => {
    it("returns null for an empty list", () => {
        expect(unionBox([])).toBeNull();
    });

    it("unions several boxes", () => {
        const a: ViewportBounds = { minX: 0, minY: 0, maxX: 10, maxY: 10 };
        const b: ViewportBounds = { minX: 5, minY: -5, maxX: 20, maxY: 8 };
        expect(unionBox([a])).toEqual(a);
        expect(unionBox([a, b])).toEqual({ minX: 0, minY: -5, maxX: 20, maxY: 10 });
    });
});

describe("openingBounds", () => {
    const canvas = { w: 800, h: 600 };

    it("is the whole map when the map is legible as a whole", () => {
        expect(openingBounds({ width: 700, height: 500, scale: 1 }, canvas)).toEqual({
            minX: 0,
            minY: 0,
            maxX: 700,
            maxY: 500,
        });
    });

    it("is the beginning of a larger map, at the smallest legible scale", () => {
        const b = openingBounds({ width: 700, height: 2000, scale: 0.3 }, canvas);
        expect(b).toMatchObject({ minX: 0, minY: 0, maxX: 700 });
        expect(canvas.h / (b.maxY + 2 * MAP_PADDING)).toBeCloseTo(MIN_LEGIBLE_SCALE, 6);
    });
});
