import { describe, it, expect } from "vitest";
import { adaptChessCornersResult, radonHeatmapOffset, upscaleFactor } from "../chessCorners";

/** Build a synthetic stride-7 `detect_rgba` output: x, y, response,
 * axis0_angle, axis0_fitStdError, axis1_angle, axis1_fitStdError per corner. */
function makeRaw(corners: Array<{ x: number; y: number; response: number }>): Float32Array {
    const out = new Float32Array(corners.length * 7);
    corners.forEach((c, i) => {
        out.set([c.x, c.y, c.response, 0.1 * i, 0.02, 0.1 * i + Math.PI / 2, 0.03], i * 7);
    });
    return out;
}

describe("adaptChessCornersResult", () => {
    it("throws when the buffer length is not a multiple of the stride", () => {
        const bad = new Float32Array(10); // not a multiple of 7
        expect(() => adaptChessCornersResult(bad, 100, 100, 1)).toThrow(/unexpected output length/i);
    });

    it("maps a stride-7 buffer into corners with normalized coords and axes", () => {
        const raw = makeRaw([{ x: 10, y: 20, response: 50 }]);
        const result = adaptChessCornersResult(raw, 100, 200, 5);

        expect(result.status).toBe("success");
        expect(result.image_width).toBe(100);
        expect(result.image_height).toBe(200);
        expect(result.corners).toHaveLength(1);

        const c = result.corners[0]!;
        expect(c.x).toBe(10);
        expect(c.y).toBe(20);
        expect(c.x_norm).toBeCloseTo(0.1);
        expect(c.y_norm).toBeCloseTo(0.1);
        expect(c.response).toBe(50);
        expect(c.axes).toHaveLength(2);
        expect(c.axes[0].direction.dx).toBeCloseTo(Math.cos(c.axes[0].angle_rad));
        expect(c.axes[0].direction.dy).toBeCloseTo(Math.sin(c.axes[0].angle_rad));
        // Single corner: response range is zero, so confidence defaults to 1 ("high").
        expect(c.confidence).toBe(1);
        expect(c.confidence_level).toBe("high");
    });

    it("sorts corners by confidence descending and buckets confidence levels", () => {
        const raw = makeRaw([
            { x: 0, y: 0, response: 10 },
            { x: 1, y: 1, response: 100 },
            { x: 2, y: 2, response: 55 },
        ]);
        const result = adaptChessCornersResult(raw, 10, 10, 1);

        expect(result.corners.map((c) => c.response)).toEqual([100, 55, 10]);
        expect(result.corners[0]!.confidence).toBe(1);
        expect(result.corners[0]!.confidence_level).toBe("high");
        expect(result.corners[2]!.confidence).toBe(0);
        expect(result.corners[2]!.confidence_level).toBe("low");
    });

    it("drops non-finite corners", () => {
        const raw = makeRaw([
            { x: NaN, y: 0, response: 10 },
            { x: 1, y: 1, response: 20 },
        ]);
        const result = adaptChessCornersResult(raw, 10, 10, 1);
        expect(result.corners).toHaveLength(1);
        expect(result.summary.count).toBe(1);
    });

    it("handles an empty detection", () => {
        const result = adaptChessCornersResult(new Float32Array(0), 10, 10, 1);
        expect(result.corners).toHaveLength(0);
        expect(result.summary.count).toBe(0);
        expect(result.summary.response_min).toBeNull();
        expect(result.summary.response_max).toBeNull();
        expect(result.summary.confidence_min).toBeNull();
    });

    it("stamps runtime_ms into the summary", () => {
        const result = adaptChessCornersResult(new Float32Array(0), 10, 10, 42.5);
        expect(result.summary.runtime_ms).toBe(42.5);
    });

    it("attaches each corner's covariance by detector index, skipping corners without one", () => {
        const raw = makeRaw([
            { x: NaN, y: 0, response: 10 },
            { x: 1, y: 1, response: 30 },
            { x: 2, y: 2, response: 20 },
        ]);
        // Corner 0 is dropped (non-finite), corner 1 has a covariance, corner 2 has NaN (none).
        const covariance = new Float32Array([0.01, 0, 0.01, 0.04, 0, 0.01, NaN, NaN, NaN]);
        const result = adaptChessCornersResult(raw, 10, 10, 1, { covariance, noiseSigma: 1.5 });
        const [first, second] = result.corners;
        expect(first!.x).toBe(1);
        expect(first!.covariance?.xx).toBeCloseTo(0.04);
        expect(first!.covariance?.yy).toBeCloseTo(0.01);
        expect(second!.covariance).toBeUndefined();
        expect(result.summary.median_sigma_px).toBeCloseTo(0.2);
        expect(result.summary.noise_sigma).toBe(1.5);
    });

    it("reports no σ without a covariance (uncertainty off: all NaN, noise undefined)", () => {
        const raw = makeRaw([{ x: 1, y: 1, response: 30 }]);
        const result = adaptChessCornersResult(raw, 10, 10, 1, {
            covariance: new Float32Array([NaN, NaN, NaN]),
            noiseSigma: undefined,
        });
        expect(result.corners[0]!.covariance).toBeUndefined();
        expect(result.summary.median_sigma_px).toBeNull();
        expect(result.summary.noise_sigma).toBeNull();
    });
});

describe("Radon heatmap placement", () => {
    it("reads the integer upscale factor of a DetectorConfig", () => {
        expect(upscaleFactor({ upscale: "disabled" })).toBe(1);
        expect(upscaleFactor({ upscale: { fixed: 3 } })).toBe(3);
        expect(upscaleFactor({})).toBe(1);
    });

    it("shifts the map by -(u - 1) / 2u under upscale u (measured on chess-corners 2.1.1)", () => {
        expect(radonHeatmapOffset(1)).toBeCloseTo(0);
        expect(radonHeatmapOffset(2)).toBeCloseTo(-0.25);
        expect(radonHeatmapOffset(3)).toBeCloseTo(-1 / 3);
    });
});
