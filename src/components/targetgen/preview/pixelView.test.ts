import { toImage } from "@vitavision/stage2d";
import { describe, expect, it } from "vitest";

import type { ScreenGeometry } from "../types";
import { pixelsFocus, prefersBlackText, viewCentredOn, visibleWindow } from "./pixelView";

const IMAGE = { width: 100, height: 50 };

describe("visibleWindow", () => {
    it("covers the partly visible pixels at both ends", () => {
        // Columns from 10.5 to 20.5, rows from 5 to 10.
        expect(visibleWindow({ scale: 10, tx: -105, ty: -50 }, { width: 100, height: 50 }, IMAGE)).toEqual({
            x: 10,
            y: 5,
            width: 11,
            height: 5,
        });
    });

    it("stops at the image", () => {
        expect(visibleWindow({ scale: 1, tx: 20, ty: -30 }, { width: 500, height: 500 }, IMAGE)).toEqual({
            x: 0,
            y: 30,
            width: 100,
            height: 20,
        });
    });

    it("is null when the image is off screen", () => {
        expect(visibleWindow({ scale: 1, tx: 60, ty: 0 }, { width: 50, height: 50 }, IMAGE)).toBeNull();
        expect(visibleWindow({ scale: 1, tx: 0, ty: -50 }, { width: 50, height: 50 }, IMAGE)).toBeNull();
    });
});

describe("pixelsFocus", () => {
    it("is the corner between pixels one square in from the board's origin", () => {
        const grid: ScreenGeometry = {
            kind: "grid",
            squareSizePx: 80,
            squareSizeMm: 20,
            requestedSquareSizeMm: 20,
            boardOriginPx: [160, 40],
        };
        // Between columns 239 and 240, and rows 119 and 120.
        expect(pixelsFocus(grid)).toEqual({ x: 239.5, y: 119.5 });
    });

    it("is on the first ring's outer edge, up and to the left of its centre", () => {
        const ring: ScreenGeometry = {
            kind: "ringgrid",
            rows: 10,
            columns: 10,
            markerCount: 95,
            drawnMarkerDiameterPx: 48,
            drawnMarkerDiameterMm: 12,
            codeBandWidthPx: 5,
            boardOriginPx: [60.25, 40.75],
        };
        const focus = pixelsFocus(ring);
        expect(Math.hypot(focus.x - 60.25, focus.y - 40.75)).toBeCloseTo(24);
        expect(focus.x - 60.25).toBeCloseTo(focus.y - 40.75);
        expect(focus.x).toBeLessThan(60.25);
    });
});

describe("viewCentredOn", () => {
    it("puts the point in the middle of the viewport", () => {
        const view = viewCentredOn({ x: 12, y: 7.5 }, { width: 300, height: 200 }, 32);
        expect(toImage(view, { x: 150, y: 100 })).toEqual({ x: 12, y: 7.5 });
    });
});

describe("prefersBlackText", () => {
    it("picks the ink with the higher WCAG contrast on every gray", () => {
        for (let gray = 0; gray < 256; gray++) {
            const c = gray / 255;
            const luminance = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
            expect(prefersBlackText(gray)).toBe((luminance + 0.05) / 0.05 > 1.05 / (luminance + 0.05));
        }
    });
});
