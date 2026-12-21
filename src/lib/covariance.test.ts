import { describe, expect, it } from "vitest";

import { covarianceEllipse, median } from "./covariance";

describe("covarianceEllipse", () => {
    it("reads an axis-aligned covariance", () => {
        const e = covarianceEllipse({ xx: 0.04, xy: 0, yy: 0.01 })!;
        expect(e.sigmaMajor).toBeCloseTo(0.2);
        expect(e.sigmaMinor).toBeCloseTo(0.1);
        expect(e.angle).toBeCloseTo(0);
    });

    it("puts the major axis along y when y varies more", () => {
        const e = covarianceEllipse({ xx: 0.01, xy: 0, yy: 0.09 })!;
        expect(e.sigmaMajor).toBeCloseTo(0.3);
        expect(e.sigmaMinor).toBeCloseTo(0.1);
        expect(Math.abs(e.angle)).toBeCloseTo(Math.PI / 2);
    });

    it("recovers a rotated ellipse", () => {
        // R(30°) · diag(0.09, 0.01) · R(30°)ᵀ
        const t = Math.PI / 6;
        const [c, s] = [Math.cos(t), Math.sin(t)];
        const cov = { xx: 0.09 * c * c + 0.01 * s * s, xy: (0.09 - 0.01) * c * s, yy: 0.09 * s * s + 0.01 * c * c };
        const e = covarianceEllipse(cov)!;
        expect(e.sigmaMajor).toBeCloseTo(0.3);
        expect(e.sigmaMinor).toBeCloseTo(0.1);
        expect(e.angle).toBeCloseTo(t);
    });

    it("treats an isotropic covariance as a circle", () => {
        const e = covarianceEllipse({ xx: 0.0128, xy: 0, yy: 0.0128 })!;
        expect(e.sigmaMajor).toBeCloseTo(e.sigmaMinor);
    });

    it("rejects what is not a covariance", () => {
        expect(covarianceEllipse({ xx: NaN, xy: NaN, yy: NaN })).toBeNull();
        expect(covarianceEllipse({ xx: -1, xy: 0, yy: 1 })).toBeNull();
        expect(covarianceEllipse({ xx: 1, xy: 2, yy: 1 })).toBeNull();
    });
});

describe("median", () => {
    it("takes the middle value, or the mean of the two middle ones", () => {
        expect(median([3, 1, 2])).toBe(2);
        expect(median([4, 1, 3, 2])).toBe(2.5);
        expect(median([])).toBeNull();
    });
});
