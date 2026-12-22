import { describe, expect, it } from "vitest";

import { puzzlepoleAlgorithm } from "../../../../components/editor/algorithms/puzzlepole/adapter";
import type { LabeledPointFeature } from "../../../../store/editor/useEditorStore";
import { adaptPuzzlepoleResult } from "../puzzlepole";

// Two corners and the blocks around them exactly as `detect_puzzlepole` (calib-targets 0.18)
// returned them for public/puzzlepole.png with default_puzzlepole_params(24, 12, 20).
const RAW = {
    corners: [
        {
            grid: { u: 11, v: 21 },
            id: 284,
            object_position: [54.01899337768555, -54.018959045410156, 220],
            position: [129.82742309570312, 161.2419891357422],
            position_covariance: null,
            score: 1523.199951171875,
            surface_position: [220, 420],
        },
        {
            grid: { u: 1, v: 4 },
            id: 53,
            object_position: [38.197181701660156, 66.15946960449219, 20],
            position: [394.6033630371094, 567.4517211914062],
            position_covariance: null,
            score: 386,
            surface_position: [20, 80],
        },
    ],
    alignment: {
        lattice: "square",
        matrix: [
            [0, -1],
            [1, 0],
        ],
        translation: [11, 23],
    },
    decode: {
        bit_error_rate: 0,
        dot_dissent_rate: 0,
        edges_matched: 123,
        edges_observed: 123,
        logical_bit_error_rate: 0,
        logical_bits: 45,
        master_origin_col: 11,
        master_origin_row: 23,
        mean_confidence: 0.8593201041221619,
    },
    quality: {
        covariance_coverage: 0,
        local_residual_count: 0,
        local_residual_rms_px: null,
        median_sigma_px: null,
        noise_sigma: null,
        p95_sigma_px: null,
        variance_factor: null,
        variance_factor_count: 0,
    },
    spec: { axial_squares: 12, axial_start_col: 0, cell_size_mm: 20, circumference_squares: 24, start_row: 242 },
};

describe("adaptPuzzlepoleResult", () => {
    it("keeps the detector's pixel frame and maps grid, id and the strip position", () => {
        const result = adaptPuzzlepoleResult(RAW, 7, 520, 700);
        const [first] = result.detection.corners;
        expect(first).toMatchObject({
            x: 129.82742309570312,
            y: 161.2419891357422,
            score: 1523.199951171875,
            grid: { i: 11, j: 21 },
            master_id: 284,
            surface_position: { x: 220, y: 420 },
            object_position: [54.01899337768555, -54.018959045410156, 220],
        });
        expect(result.summary).toEqual({ corner_count: 2, rings_seen: 2, runtime_ms: 7 });
        expect(result.decode).toEqual({
            edges_observed: 123,
            edges_matched: 123,
            mean_confidence: 0.8593201041221619,
            bit_error_rate: 0,
        });
        expect(result.spec?.circumference_squares).toBe(24);
    });

    it("carries a corner's position covariance into its feature", () => {
        const covariance = { xx: 0.01, xy: 0, yy: 0.02 };
        const [first, second] = RAW.corners;
        const raw = { ...RAW, corners: [{ ...first, position_covariance: covariance }, second] };
        const result = adaptPuzzlepoleResult(raw, 7, 520, 700);
        const features = puzzlepoleAlgorithm.toFeatures(result, "run") as LabeledPointFeature[];
        expect(features[0]!.covariance).toEqual(covariance);
        expect(features[1]).not.toHaveProperty("covariance");
    });

    it("turns a miss (null) into an empty result", () => {
        const result = adaptPuzzlepoleResult(null, 3, 10, 10);
        expect(result.detection.corners).toEqual([]);
        expect(result.decode).toBeNull();
        expect(result.spec).toBeNull();
        expect(result.quality).toBeNull();
    });
});

describe("puzzlepoleAlgorithm", () => {
    it("emits labeled points with the pole id and the strip position in mm", () => {
        const features = puzzlepoleAlgorithm.toFeatures(adaptPuzzlepoleResult(RAW, 7, 520, 700), "run-pp");
        expect(features).toHaveLength(2);
        const first = features[0] as LabeledPointFeature;
        expect(first).toMatchObject({
            type: "labeled_point",
            algorithmId: "puzzlepole",
            runId: "run-pp",
            readonly: true,
            gridIndex: { i: 11, j: 21 },
            masterId: 284,
            targetPosMm: { x: 220, y: 420 },
        });
    });

    it("summarises corners, rings, decode and runtime", () => {
        const summary = puzzlepoleAlgorithm.summary(adaptPuzzlepoleResult(RAW, 7, 520, 700));
        expect(summary).toEqual([
            { label: "Corners", value: "2" },
            { label: "Rings seen", value: "2 of 24" },
            { label: "Mean confidence", value: "85.9%" },
            { label: "Bit error rate", value: "0.0%" },
            { label: "Runtime", value: "7.00 ms" },
        ]);
        expect(puzzlepoleAlgorithm.diagnostics!(adaptPuzzlepoleResult(RAW, 7, 520, 700))).toEqual([]);
    });

    it("reports a miss as an error", () => {
        const miss = adaptPuzzlepoleResult(null, 3, 10, 10);
        expect(puzzlepoleAlgorithm.summary(miss).map((row) => row.label)).toEqual(["Corners", "Runtime"]);
        expect(puzzlepoleAlgorithm.diagnostics!(miss)).toMatchObject([{ level: "error", message: "No pole decoded" }]);
    });
});
