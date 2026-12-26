import { describe, expect, it } from "vitest";

import type { CalibrationReport, ViewReport } from "../../lib/calibration/report";
import { residualScale, residualVectors } from "./residuals";
import { decimalsFor, fixed } from "./text";

describe("numbers", () => {
    it("show sigma with two digits where there is room, and no negative zero", () => {
        expect(decimalsFor(0.356, 3)).toBe(2);
        expect(decimalsFor(12, 3)).toBe(0);
        expect(decimalsFor(0.000068, 5)).toBe(5);
        expect(decimalsFor(null, 3)).toBe(3);
        expect(fixed(-0.001, 2)).toBe("0.00");
        expect(fixed(-0.12, 2)).toBe("-0.12");
    });
});

describe("residuals", () => {
    const report = (rmsPx: number, maxPx: number) =>
        ({ rmsPx, frame: { width: 1000, height: 800 }, views: [{ maxPx } as ViewReport] }) as CalibrationReport;

    it("are scaled by a round number that keeps the longest one within a fifth of the photo", () => {
        expect(residualScale(report(0.1, 0.3))).toBe(200);
        expect(residualScale(report(0.1, 40))).toBe(5);
        expect(residualScale(report(30, 300))).toBe(1);
        expect(residualScale(report(0, 0))).toBe(1);
    });

    it("run from the detected point to the projected one; a point without a projection has none", () => {
        expect(
            residualVectors([
                { observedPx: [10, 20], projectedPx: [10.5, 19], errorPx: 1.1 },
                { observedPx: [30, 40], projectedPx: null, errorPx: 0 },
            ]),
        ).toEqual({ anchors: [10, 20], vectors: [0.5, -1] });
    });
});
