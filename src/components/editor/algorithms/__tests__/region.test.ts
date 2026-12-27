import { describe, expect, it } from "vitest";

import type { BoxRegion, LineRegion } from "../../../../lib/types";
import type { BBoxFeature, LineFeature } from "../../../../store/editor/useEditorStore";
import { shapeToBbox } from "../../annotations/shapeConvert";
import { describeRegion, pixelBoxShape, regionFeature, resolveRegion, sampleRegion } from "../region";

const IMAGE = { width: 200, height: 100 };

const box = (x: number, y: number, width = 20, height = 20, rotation = 0): BBoxFeature => ({
    id: "box",
    type: "bbox",
    source: "manual",
    x,
    y,
    width,
    height,
    rotation,
});
const line = (...points: LineFeature["points"]): LineFeature => ({
    id: "line",
    type: "line",
    source: "manual",
    points,
});

describe("resolveRegion", () => {
    const pixels = (feature: BBoxFeature) => resolveRegion(feature, IMAGE);

    it("counts a shape that is too small, or outside the image, as none", () => {
        expect(pixels(box(10, 10, 7, 30))).toBeNull();
        expect(pixels(box(300, 10))).toBeNull();
        expect(resolveRegion(line(5, 5, 8, 5), IMAGE)).toBeNull();
    });

    it("covers the pixels whose area the box outlines: pixel i spans i - 0.5 to i + 0.5", () => {
        expect(pixels(box(9.5, 19.5, 30, 12))).toEqual({ shape: "box", x: 10, y: 20, width: 30, height: 12 });
        // A drag snaps to the nearest pixel edges, never by more than half a pixel.
        expect(pixels(box(9.8, 19.1, 30, 12))).toEqual({ shape: "box", x: 10, y: 20, width: 30, height: 12 });
    });

    it("uses a rotated box through its axis-aligned bounds", () => {
        const turned = box(0, 0);
        Object.assign(turned, shapeToBbox({ cx: 99.5, cy: 49.5, width: 40, height: 20, rotation: Math.PI / 2 }));
        expect(pixels(turned)).toEqual({ shape: "box", x: 90, y: 30, width: 20, height: 40 });
    });

    it("clips the box to the image", () => {
        expect(pixels(box(-20, 80, 60, 60))).toEqual({ shape: "box", x: 0, y: 81, width: 41, height: 19 });
        expect(pixels(box(150, -10, 100, 30))).toEqual({ shape: "box", x: 151, y: 0, width: 49, height: 21 });
    });

    it("passes a line as drawn, direction included", () => {
        const region = resolveRegion(line(50.25, 10, 10, 40.75), IMAGE);
        expect(region).toEqual({ shape: "line", x0: 50.25, y0: 10, x1: 10, y1: 40.75 });
    });
});

describe("regionFeature", () => {
    it("reads back as the same region: box and line survive the round trip", () => {
        const pixelBox: BoxRegion = { shape: "box", x: 12, y: 0, width: 31, height: 18 };
        const segment: LineRegion = { shape: "line", x0: 1.5, y0: 2.25, x1: 60, y1: 70 };
        expect(resolveRegion(regionFeature(pixelBox), IMAGE)).toEqual(pixelBox);
        expect(resolveRegion(regionFeature(segment), IMAGE)).toEqual(segment);
    });

    it("outlines the block's pixels: the centre of columns 10 to 13 is 11.5", () => {
        const shape = pixelBoxShape({ shape: "box", x: 10, y: 20, width: 4, height: 5 });
        expect(shape).toEqual({ cx: 11.5, cy: 22, width: 4, height: 5, rotation: 0 });
    });

    it("is not an algorithm's", () => {
        expect(regionFeature({ shape: "box", x: 1, y: 2, width: 30, height: 40 }).source).toBe("manual");
    });
});

describe("sampleRegion", () => {
    const algorithm = {
        region: { shape: "box", label: "Template" },
        sampleRegions: { parts: { shape: "box", x: 10, y: 10, width: 30, height: 30 } },
    } as const;

    it("gives the sample's region", () => {
        expect(sampleRegion(algorithm, "parts")).toMatchObject({ type: "bbox", x: 9.5, y: 9.5, width: 30 });
    });

    it("gives none on another sample, an upload, or for an algorithm that reads no region", () => {
        expect(sampleRegion(algorithm, "chessboard")).toBeNull();
        expect(sampleRegion(algorithm, "upload")).toBeNull();
        expect(sampleRegion({ sampleRegions: algorithm.sampleRegions }, "parts")).toBeNull();
    });
});

describe("describeRegion", () => {
    it("says a box's size and a line's length", () => {
        expect(describeRegion({ shape: "box", x: 1, y: 2, width: 120, height: 80 })).toBe("120 × 80 px");
        expect(describeRegion({ shape: "line", x0: 0, y0: 0, x1: 30, y1: 40 })).toBe("50.0 px");
    });
});
