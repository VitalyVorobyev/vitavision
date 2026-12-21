import { describe, it, expect } from "vitest";
import { adaptRinggridResult } from "../ringgrid";

/** A `detect_with_diagnostics` payload: `{ result, diagnostics }` with `diagnostics.markers` aligned 1:1. */
const envelope = (markers: unknown[], diagnosticMarkers: unknown[], extra: Record<string, unknown> = {}) =>
    JSON.stringify({
        result: { detected_markers: markers, ...(extra.result as object) },
        diagnostics: { markers: diagnosticMarkers, ...(extra.diagnostics as object) },
    });

// Shapes as ringgrid 0.20 emits them for /ringgrid.png (marker 0 is decoded, marker 65 was added by completion).
const decodedMarker = {
    id: 169,
    grid_coord: [-2, 5],
    confidence: 0.42,
    center: [626.4, 327.3],
    board_xy_mm: [97, 144],
    ellipse_outer: { cx: 626.4, cy: 327.3, a: 22.2, b: 21.2, angle: 0.65 },
    ellipse_inner: { cx: 626.4, cy: 327.3, a: 10.5, b: 10, angle: 0.71 },
    center_source: { kind: "projective_center" },
};
const decodedDiag = {
    fit: {
        n_angles_total: 48,
        rms_residual_outer: 0.238,
        rms_residual_inner: 0.139,
        ransac_inlier_ratio_outer: 1,
        ransac_inlier_ratio_inner: 1,
        h_reproj_err_px: 0.543,
        inner_fit_status: "ok",
    },
    decode: { observed_word: 6792, best_id: 169, rotation: 3.5 },
    source: "fit_decoded",
    edge_points_outer: [[1, 2]],
};
const completedMarker = { ...decodedMarker, id: 61, center: [10, 20] };
const completedDiag = { fit: { ...decodedDiag.fit, rms_residual_outer: 0.66 }, decode: null, source: "completion" };

describe("adaptRinggridResult", () => {
    it("has no `frame` field, unlike the other adapters' envelopes", () => {
        const result = adaptRinggridResult(envelope([], []), 640, 480, 1);
        expect(result).not.toHaveProperty("frame");
    });

    it("handles a missing result and diagnostics as empty", () => {
        const result = adaptRinggridResult(JSON.stringify({}), 640, 480, 1);
        expect(result.markers).toHaveLength(0);
        expect(result.summary).toMatchObject({ marker_count: 0, decoded_count: 0, ransac: null, board_complete: null });
    });

    it("joins diagnostics.markers[i] onto detected_markers[i]", () => {
        const result = adaptRinggridResult(envelope([decodedMarker], [decodedDiag]), 640, 480, 9);
        const m = result.markers[0]!;
        expect(m.id).toBe(169);
        expect(m.center).toEqual({ x: 626.4, y: 327.3 });
        expect(m.decode).toEqual({ observed_word: 6792, best_id: 169, rotation: 3.5 });
        expect(m.fit).toEqual({
            rms_residual_outer: 0.238,
            rms_residual_inner: 0.139,
            ransac_inlier_ratio_outer: 1,
            ransac_inlier_ratio_inner: 1,
            h_reproj_err_px: 0.543,
        });
        expect(m.board_xy_mm).toEqual({ x: 97, y: 144 });
        expect(result.summary.runtime_ms).toBe(9);
    });

    it("keeps the id of a marker labelled without a decode, and counts only read codes as decoded", () => {
        const result = adaptRinggridResult(
            envelope([decodedMarker, completedMarker], [decodedDiag, completedDiag]),
            640,
            480,
            1,
        );
        expect(result.markers[1]!.id).toBe(61);
        expect(result.markers[1]!.decode).toBeNull();
        expect(result.markers[1]!.fit?.rms_residual_outer).toBe(0.66);
        expect(result.summary.marker_count).toBe(2);
        expect(result.summary.decoded_count).toBe(1);
    });

    it("summarises the homography RANSAC fit and board completeness", () => {
        const ransac = { n_candidates: 81, n_inliers: 78, threshold_px: 5, mean_err_px: 1.697, p95_err_px: 3.9 };
        const result = adaptRinggridResult(
            envelope([decodedMarker], [decodedDiag], {
                result: { board_frame: { kind: "absolute", complete: false } },
                diagnostics: { ransac, timings: { total_ms: 59.7 } },
            }),
            640,
            480,
            1,
        );
        expect(result.summary.ransac).toEqual(ransac);
        expect(result.summary.board_complete).toBe(false);
    });

    it("refuses diagnostics that are not aligned with the detections", () => {
        expect(() => adaptRinggridResult(envelope([decodedMarker], []), 640, 480, 1)).toThrow(/diagnostics/);
    });

    it("defaults id, decode, fit and board_xy_mm to null when absent", () => {
        const raw = envelope(
            [{ center: [1, 2], ellipse_outer: { cx: 1, cy: 2, a: 1, b: 1, angle: 0 }, board_xy_mm: null }],
            [{ fit: null, decode: null, source: "fit_decoded" }],
        );
        const m = adaptRinggridResult(raw, 10, 10, 1).markers[0]!;
        expect(m.id).toBeNull();
        expect(m.decode).toBeNull();
        expect(m.fit).toBeNull();
        expect(m.board_xy_mm).toBeNull();
    });

    it("falls back ellipse_inner to a degenerate ellipse at the center when absent", () => {
        const raw = envelope([{ center: [3, 4], ellipse_outer: { cx: 3, cy: 4, a: 5, b: 5, angle: 0 } }], [{}]);
        const result = adaptRinggridResult(raw, 10, 10, 1);
        expect(result.markers[0]!.ellipse_inner).toEqual({ cx: 3, cy: 4, a: 0, b: 0, angle: 0 });
    });
});
