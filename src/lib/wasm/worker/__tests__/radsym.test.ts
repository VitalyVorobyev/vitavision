import { describe, it, expect } from "vitest";

import { RADSYM_DEFAULTS, initialConfig } from "../../../../components/editor/algorithms/radsym/config";
import { adaptRadsymDetailedResult, radsymDetectionConfig } from "../radsym";

type Detailed = {
    x: number;
    y: number;
    r: number;
    score: number;
    ringness?: number;
    coverage?: number;
    status?: number;
    centerSigma?: number;
    radiusSigma?: number;
};

/** A synthetic stride-9 `detect_circles_detailed_with` output. */
function makeRaw(circles: Detailed[]): Float32Array {
    const out = new Float32Array(circles.length * 9);
    circles.forEach((c, i) =>
        out.set(
            [
                c.x,
                c.y,
                c.r,
                c.score,
                c.ringness ?? 0.9,
                c.coverage ?? 0.8,
                c.status ?? 0,
                c.centerSigma ?? NaN,
                c.radiusSigma ?? NaN,
            ],
            i * 9,
        ),
    );
    return out;
}

describe("radsymDetectionConfig", () => {
    it("derives radius_hint as the middle of the voting radii", () => {
        const config = radsymDetectionConfig(RADSYM_DEFAULTS, { radii: [20, 21, 22, 23, 24, 25] });
        expect(config.radius_hint).toBe(22.5);
    });

    it("reads the range from the smallest and largest radius, in any order", () => {
        expect(radsymDetectionConfig(RADSYM_DEFAULTS, { radii: [12, 4, 9] }).radius_hint).toBe(8);
    });

    it("ignores a radius_hint the document carries", () => {
        expect(radsymDetectionConfig(RADSYM_DEFAULTS, { radii: [9, 10, 11, 12], radius_hint: 40 }).radius_hint).toBe(
            10.5,
        );
    });

    it("keeps the default hint when the document has no radii", () => {
        expect(radsymDetectionConfig(RADSYM_DEFAULTS, { radii: [] }).radius_hint).toBe(RADSYM_DEFAULTS.radius_hint);
    });

    it("deep-merges the document over the library defaults", () => {
        const config = radsymDetectionConfig(RADSYM_DEFAULTS, {
            polarity: "Dark",
            advanced: { nms: { radius: 15 } },
        });
        expect(config.polarity).toBe("Dark");
        expect(config.gradient_operator).toBe("Sobel");
        expect((config.advanced as { nms: unknown }).nms).toEqual({ radius: 15, threshold: 0, max_detections: 1000 });
        expect((config.advanced as { scoring: unknown }).scoring).toEqual(
            (RADSYM_DEFAULTS.advanced as { scoring: unknown }).scoring,
        );
    });

    it("maps the editor's starting config to the outer-edge detection", () => {
        const config = radsymDetectionConfig(RADSYM_DEFAULTS, initialConfig.config as Record<string, unknown>);
        expect(config).toMatchObject({
            radii: [20, 21, 22, 23, 24, 25],
            polarity: "Dark",
            radius_hint: 22.5,
            min_score: 0.5,
            advanced: {
                frst: { smoothing_factor: 0.2 },
                nms: { radius: 15, max_detections: 150 },
                refinement: { max_center_drift: 0.5 },
            },
        });
    });
});

describe("adaptRadsymDetailedResult", () => {
    it("maps a stride-9 buffer into circles with radius and scores", () => {
        const raw = makeRaw([
            { x: 10, y: 20, r: 22.5, score: 0.9, ringness: 0.95, coverage: 0.82, centerSigma: 0.12, radiusSigma: 0.08 },
        ]);
        const result = adaptRadsymDetailedResult(raw, 100, 100, 4);
        expect(result.status).toBe("success");
        expect(result.circles).toHaveLength(1);
        const circle = result.circles[0]!;
        expect(circle).toMatchObject({ x: 10, y: 20, radius: 22.5 });
        expect(circle.score).toBeCloseTo(0.9);
        expect(circle.ringness).toBeCloseTo(0.95);
        expect(circle.coverage).toBeCloseTo(0.82);
        expect(circle.center_sigma).toBeCloseTo(0.12);
        expect(circle.radius_sigma).toBeCloseTo(0.08);
        expect(typeof circle.id).toBe("string");
        expect(result.summary).toEqual({ count: 1, median_sigma_px: circle.center_sigma, runtime_ms: 4 });
    });

    it("reports an unknown (NaN) σ as null, and the median of the known ones", () => {
        const circle = { x: 1, y: 1, r: 5, score: 1 };
        const raw = makeRaw([circle, { ...circle, centerSigma: 0.25 }, { ...circle, centerSigma: 0.75 }]);
        const result = adaptRadsymDetailedResult(raw, 10, 10, 1);
        expect(result.circles.map((c) => c.center_sigma)).toEqual([null, 0.25, 0.75]);
        expect(result.circles[0]!.radius_sigma).toBeNull();
        expect(result.summary.median_sigma_px).toBe(0.5);
        expect(adaptRadsymDetailedResult(makeRaw([circle]), 10, 10, 1).summary.median_sigma_px).toBeNull();
    });

    it("sorts circles by score descending", () => {
        const raw = makeRaw([
            { x: 0, y: 0, r: 5, score: 0.2 },
            { x: 1, y: 1, r: 5, score: 0.9 },
            { x: 2, y: 2, r: 5, score: 0.5 },
        ]);
        const scores = adaptRadsymDetailedResult(raw, 10, 10, 1).circles.map((c) => c.score);
        expect(scores[0]).toBeCloseTo(0.9);
        expect(scores[1]).toBeCloseTo(0.5);
        expect(scores[2]).toBeCloseTo(0.2);
    });

    it("drops a circle with a non-finite centre or no radius", () => {
        const raw = makeRaw([
            { x: NaN, y: 0, r: 5, score: 1 },
            { x: 1, y: 1, r: 0, score: 1 },
            { x: 1, y: 1, r: 5, score: 1 },
        ]);
        expect(adaptRadsymDetailedResult(raw, 10, 10, 1).circles).toHaveLength(1);
    });

    it("handles an empty detection", () => {
        const result = adaptRadsymDetailedResult(new Float32Array(0), 10, 10, 1);
        expect(result.circles).toHaveLength(0);
        expect(result.summary.count).toBe(0);
    });

    it("ignores a trailing partial record", () => {
        const raw = new Float32Array([...makeRaw([{ x: 10, y: 20, r: 5, score: 0.5 }]), 30, 40, 5]);
        const result = adaptRadsymDetailedResult(raw, 100, 100, 1);
        expect(result.circles).toHaveLength(1);
        expect(result.circles[0]).toMatchObject({ x: 10, y: 20 });
    });
});
