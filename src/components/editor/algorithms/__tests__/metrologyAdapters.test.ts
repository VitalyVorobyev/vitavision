import { describe, expect, it } from "vitest";

import type {
    CaliperEdge,
    CaliperResult,
    LaserStripeResult,
    ShapeMatchResult,
    TemplateMatchResult,
} from "../../../../lib/types";
import type { BBoxFeature, LineFeature, PointFeature, PolylineFeature } from "../../../../store/editor/useEditorStore";
import { featureSchema } from "../../../../store/editor/featureSchema";
import { bboxToShape } from "../../annotations/shapeConvert";
import { caliperAlgorithm } from "../caliper/adapter";
import { laserStripeAlgorithm } from "../laserStripe/adapter";
import { shapeMatchAlgorithm } from "../shapeMatch/adapter";
import { templateMatchAlgorithm } from "../templateMatch/adapter";

const row = (entries: { label: string; value: string }[], label: string) =>
    entries.find((entry) => entry.label === label)?.value;

describe("template-match", () => {
    const result: TemplateMatchResult = {
        matches: [
            { center_x: 59.5, center_y: 39.5, angle_deg: 0, scale: 1, score: 1 },
            { center_x: 150, center_y: 90, angle_deg: 35, scale: 1.2, score: 0.931 },
        ],
        template_width: 40,
        template_height: 30,
        runtime_ms: 12.3,
    };

    it("draws the template box on every match, about its centre, turned by its angle, at its scale", () => {
        const features = templateMatchAlgorithm.toFeatures(result, "r") as BBoxFeature[];
        expect(features).toHaveLength(2);
        // Upright on pixels 40..79 × 25..54: the outline runs along the pixels' outer edges.
        expect(features[0]).toMatchObject({ x: 39.5, y: 24.5, width: 40, height: 30, rotation: 0, label: "1.00" });
        const turned = bboxToShape(features[1]!);
        expect(turned.cx).toBeCloseTo(150, 9);
        expect(turned.cy).toBeCloseTo(90, 9);
        expect((turned.rotation * 180) / Math.PI).toBeCloseTo(35, 9);
        expect(turned.width).toBeCloseTo(48, 9);
        expect(turned.height).toBeCloseTo(36, 9);
        expect(features[1]!.meta).toMatchObject({ kind: "template_match", score: 0.931 });
    });

    it("summarises, and warns when nothing matched", () => {
        expect(row(templateMatchAlgorithm.summary(result), "Matches")).toBe("2");
        expect(row(templateMatchAlgorithm.summary(result), "Best score")).toBe("1.000");
        expect(templateMatchAlgorithm.diagnostics!(result)).toEqual([]);
        const none = { ...result, matches: [] };
        expect(row(templateMatchAlgorithm.summary(none), "Best score")).toBeUndefined();
        expect(templateMatchAlgorithm.diagnostics!(none)[0]!.level).toBe("warning");
    });
});

describe("shape-match", () => {
    // The model's origin is off the middle of the region, as a real one is.
    const result: ShapeMatchResult = {
        model: { points: 2, origin: [56, 44] },
        region: { shape: "box", x: 40, y: 30, width: 40, height: 20 },
        matches: [
            {
                x: 56,
                y: 44,
                angle_deg: 0,
                score: 1,
                contour: [
                    [50, 40],
                    [62, 48],
                ],
            },
            {
                x: 100,
                y: 100,
                angle_deg: 90,
                scale: 2,
                score: 0.8,
                contour: [
                    [108, 88],
                    [92, 112],
                ],
            },
        ],
        runtime_ms: 5,
    };

    it("returns the taught region itself for the match on it", () => {
        const [self] = shapeMatchAlgorithm.toFeatures(result, "r") as BBoxFeature[];
        expect(self).toMatchObject({ x: 39.5, y: 29.5, width: 40, height: 20, rotation: 0 });
    });

    it("carries the region along with the model's origin, not on it, with rotation and scale", () => {
        const moved = bboxToShape((shapeMatchAlgorithm.toFeatures(result, "r") as BBoxFeature[])[1]!);
        // The region's centre (59.5, 39.5) is (3.5, -4.5) from the origin: a quarter turn makes it (4.5, 3.5).
        expect(moved.cx).toBeCloseTo(100 + 2 * 4.5, 9);
        expect(moved.cy).toBeCloseTo(100 + 2 * 3.5, 9);
        expect([moved.width, moved.height]).toEqual([80, 40]);
    });

    it("keeps the contour points on the match's one feature, in a shape the export schema accepts", () => {
        const features = shapeMatchAlgorithm.toFeatures(result, "r") as BBoxFeature[];
        expect(features).toHaveLength(2);
        expect(features[0]!.contour).toEqual([50, 40, 62, 48]);
        expect(featureSchema.parse(features[0])).toMatchObject({ contour: [50, 40, 62, 48] });
        expect(row(shapeMatchAlgorithm.summary(result), "Model points")).toBe("2");
    });

    it("refines by least squares from the start", () => {
        expect(shapeMatchAlgorithm.initialConfig).toMatchObject({ refinement: "least_squares" });
    });
});

describe("caliper", () => {
    const edge = (x: number, polarity: CaliperEdge["polarity"]): CaliperEdge => ({
        x,
        y: 20,
        distance: x - 10,
        amplitude: 50,
        polarity,
    });
    const [first, second] = [edge(39.5, "rising"), edge(59.5, "falling")];
    const result: CaliperResult = {
        corners: [
            [10, 12],
            [90, 12],
            [90, 28],
            [10, 28],
        ],
        edges: [first, second],
        pairs: [{ first, second, width: 20 }],
        rejected: null,
        runtime_ms: 0.2,
    };

    it("draws the width as a labelled line, the edges as points and the strip as a box", () => {
        const features = caliperAlgorithm.toFeatures(result, "r");
        expect(features.map((f) => f.type)).toEqual(["line", "point", "point", "bbox"]);
        expect(features[0] as LineFeature).toMatchObject({ points: [39.5, 20, 59.5, 20], label: "20.00 px" });
        expect(features[1] as PointFeature).toMatchObject({ x: 39.5, y: 20, meta: { polarity: "rising" } });
        expect(bboxToShape(features[3] as BBoxFeature)).toEqual({ cx: 50, cy: 20, width: 80, height: 16, rotation: 0 });
    });

    it("turns the strip with the line", () => {
        const turned: CaliperResult = {
            ...result,
            corners: [
                [28, 10],
                [28, 90],
                [12, 90],
                [12, 10],
            ],
        };
        const strip = bboxToShape(caliperAlgorithm.toFeatures(turned, "r").at(-1) as BBoxFeature);
        expect(strip.cx).toBeCloseTo(20, 9);
        expect(strip.cy).toBeCloseTo(50, 9);
        expect([strip.width, strip.height]).toEqual([80, 16]);
        expect(strip.rotation).toBeCloseTo(Math.PI / 2, 9);
    });

    it("summarises the widths, and cuts a long list short", () => {
        expect(row(caliperAlgorithm.summary(result), "Width")).toBe("20.00 px");
        const comb = { ...result, pairs: Array.from({ length: 6 }, () => result.pairs[0]!) };
        expect(row(caliperAlgorithm.summary(comb), "Widths")).toBe("20.00, 20.00, 20.00, 20.00, … px");
    });

    it("says a rejection in plain words", () => {
        const rejected = { ...result, edges: [], pairs: [], rejected: "no_edge" };
        expect(caliperAlgorithm.diagnostics!(result)).toEqual([]);
        expect(caliperAlgorithm.diagnostics!(rejected)).toEqual([
            {
                level: "warning",
                message: "No edge along the line",
                detail: "Move the line across an edge or lower the threshold.",
            },
        ]);
        expect(caliperAlgorithm.diagnostics!({ ...rejected, rejected: "low_contrast" })[0]!.message).toBe(
            "No edges: low contrast",
        );
        expect(caliperAlgorithm.toFeatures(rejected, "r").map((f) => f.type)).toEqual(["bbox"]);
    });
});

describe("laser-stripe", () => {
    const scans = (centers: (number | null)[], axis: LaserStripeResult["axis"]): LaserStripeResult => ({
        axis,
        scan_count: centers.length,
        valid_count: centers.filter((c) => c !== null).length,
        mean_width: 5,
        samples: centers.map((center, scan) => ({
            scan,
            center,
            width: center === null ? null : 5,
            valid: center !== null,
        })),
        runtime_ms: 1,
    });

    it("breaks the line at invalid scans and drops a scan alone between two gaps", () => {
        const result = scans([10, 11, null, 30, null, 20, 21, 22], "rows");
        const lines = laserStripeAlgorithm.toFeatures(result, "r") as PolylineFeature[];
        expect(lines.map((l) => l.points)).toEqual([
            [10, 0, 11, 1],
            [20, 5, 21, 6, 22, 7],
        ]);
        expect(lines[0]!.meta).toMatchObject({ kind: "laser_stripe", width: 5 });
    });

    it("reads the scan as x when scanning columns", () => {
        const [only] = laserStripeAlgorithm.toFeatures(scans([10, 11], "columns"), "r") as PolylineFeature[];
        expect(only!.points).toEqual([0, 10, 1, 11]);
    });

    it("summarises the valid scans, and warns when there are none", () => {
        expect(row(laserStripeAlgorithm.summary(scans([1, null, 2], "rows")), "Rows")).toBe("2 / 3");
        const none = { ...scans([null, null], "columns"), mean_width: null };
        expect(row(laserStripeAlgorithm.summary(none), "Columns")).toBe("0 / 2");
        expect(row(laserStripeAlgorithm.summary(none), "Mean width")).toBeUndefined();
        expect(laserStripeAlgorithm.diagnostics!(none)[0]!.message).toBe("No stripe found");
    });
});
