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
};

/** A synthetic stride-8 `detect_circles_detailed_with` output. */
function makeRaw(circles: Detailed[]): Float32Array {
    const out = new Float32Array(circles.length * 8);
    circles.forEach((c, i) =>
        out.set([c.x, c.y, c.r, c.score, c.ringness ?? 0.9, c.coverage ?? 0.8, 0, c.status ?? 0], i * 8),
    );
    return out;
}

const refinementOf = (config: Record<string, unknown>) =>
    (config.advanced as { refinement: Record<string, unknown> }).refinement;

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

    it("fixes the refinement to one step, over the rest of the refinement defaults", () => {
        const config = radsymDetectionConfig(RADSYM_DEFAULTS, {
            advanced: { refinement: { convergence_tol: 0.1, max_center_drift: 0.5, max_iterations: 4 } },
        });
        const refinement = refinementOf(config);
        expect(refinement.convergence_tol).toBe(1000);
        expect(refinement.max_center_drift).toBe(1);
        expect(refinement.max_iterations).toBe(4);
        expect(refinement.advanced).toEqual(refinementOf(RADSYM_DEFAULTS).advanced);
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
            min_score: 0.85,
            advanced: {
                frst: { smoothing_factor: 0.2 },
                nms: { radius: 15, max_detections: 150 },
                refinement: { convergence_tol: 1000, max_center_drift: 1 },
            },
        });
    });
});

describe("adaptRadsymDetailedResult", () => {
    it("maps a stride-8 buffer into circles with radius, scores and status", () => {
        const raw = makeRaw([{ x: 10, y: 20, r: 22.5, score: 0.9, ringness: 0.95, coverage: 0.82, status: 0 }]);
        const result = adaptRadsymDetailedResult(raw, 100, 100, 4);
        expect(result.status).toBe("success");
        expect(result.circles).toHaveLength(1);
        const circle = result.circles[0]!;
        expect(circle).toMatchObject({ x: 10, y: 20, radius: 22.5, status: "Converged" });
        expect(circle.score).toBeCloseTo(0.9);
        expect(circle.ringness).toBeCloseTo(0.95);
        expect(circle.coverage).toBeCloseTo(0.82);
        expect(typeof circle.id).toBe("string");
        expect(result.summary).toEqual({ count: 1, runtime_ms: 4 });
    });

    it("names every refinement status", () => {
        const raw = makeRaw([0, 1, 2, 3].map((status) => ({ x: status, y: 0, r: 5, score: 1 - status / 10, status })));
        expect(adaptRadsymDetailedResult(raw, 10, 10, 1).circles.map((c) => c.status)).toEqual([
            "Converged",
            "MaxIterations",
            "Degenerate",
            "OutOfBounds",
        ]);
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
