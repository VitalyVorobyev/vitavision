import { describe, it, expect } from "vitest";
import { ringgridAlgorithm } from "../../../../components/editor/algorithms/ringgrid/adapter";
import { keepRunConfig } from "../../../../components/editor/algorithms/runConfig";
import { toTargetDetection } from "../../../../components/editor/overlay/targetDetection";
import { adaptRinggridResult } from "../ringgrid";
import libraryOutputs from "./fixtures/ringgrid-outputs.json";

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
        expect(result.summary).toMatchObject({ marker_count: 0, decoded_count: 0, ransac: null, board_frame: null });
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
        expect(m.grid_coord).toEqual({ i: -2, j: 5 });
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
        expect(result.summary.board_frame).toEqual({ kind: "absolute", complete: false });
    });

    it("refuses diagnostics that are not aligned with the detections", () => {
        expect(() => adaptRinggridResult(envelope([decodedMarker], []), 640, 480, 1)).toThrow(/diagnostics/);
    });

    it("defaults id, decode, fit, grid_coord and board_xy_mm to null when absent", () => {
        const raw = envelope(
            [{ center: [1, 2], ellipse_outer: { cx: 1, cy: 2, a: 1, b: 1, angle: 0 }, board_xy_mm: null }],
            [{ fit: null, decode: null, source: "fit_decoded" }],
        );
        const m = adaptRinggridResult(raw, 10, 10, 1).markers[0]!;
        expect(m.id).toBeNull();
        expect(m.decode).toBeNull();
        expect(m.fit).toBeNull();
        expect(m.grid_coord).toBeNull();
        expect(m.board_xy_mm).toBeNull();
    });

    it("falls back ellipse_inner to a degenerate ellipse at the center when absent", () => {
        const raw = envelope([{ center: [3, 4], ellipse_outer: { cx: 3, cy: 4, a: 5, b: 5, angle: 0 } }], [{}]);
        const result = adaptRinggridResult(raw, 10, 10, 1);
        expect(result.markers[0]!.ellipse_inner).toEqual({ cx: 3, cy: 4, a: 0, b: 0, angle: 0 });
    });
});

/*
 * `fixtures/ringgrid-outputs.json`: what `detect_with_diagnostics_rgba` of ringgrid 0.20.2 returned for
 * the library's rendered sample of each target kind (`book/demo/samples` in its repository), for a
 * sparsely coded target from its renderer, and for a coded target on an image of a plain one
 * (`unlabelled`). Each entry keeps up to two markers of the run and the diagnostics the worker reads.
 */
describe("library output of every target kind", () => {
    type Kind = keyof typeof libraryOutputs;

    const run = (kind: Kind) => {
        const { target, output } = libraryOutputs[kind];
        const result = keepRunConfig(adaptRinggridResult(JSON.stringify(output), 1000, 1000, 1), { board: target });
        const features = ringgridAlgorithm.toFeatures(result, "run");
        return {
            result,
            labels: toTargetDetection("ringgrid", features).rings?.map((ring) => ring.label),
            groups: features.map((feature) => feature.meta?.kind),
            grids: features.map((feature) => feature.meta?.grid),
            summary: ringgridAlgorithm.summary(result).map((row) => row.label),
            diagnostics: ringgridAlgorithm.diagnostics!(result).map((entry) => entry.message),
        };
    };

    it.each<[Kind, string[]]>([
        ["hex-coded", ["140", "101"]],
        ["rect-coded", ["189", "246"]],
    ])("%s: markers are labelled by id and carry their cell", (kind, ids) => {
        const { labels, groups, grids, summary, diagnostics } = run(kind);
        expect(labels).toEqual(ids);
        expect(groups).toEqual(["ringgrid_decoded", "ringgrid_decoded"]);
        expect(grids).toContainEqual({ i: 0, j: 0 });
        expect(grids).toContainEqual({ i: -3, j: 3 });
        expect(summary).toContain("Decoded");
        expect(diagnostics).toEqual([]);
    });

    it.each<Kind>(["hex-plain-dots", "rect-plain-dots"])(
        "%s: markers are labelled by their cell on the board",
        (kind) => {
            const { result, labels, groups, summary, diagnostics } = run(kind);
            expect(new Set(labels)).toEqual(new Set(["-3,3", "0,0"]));
            expect(groups).toEqual(["ringgrid", "ringgrid"]);
            expect(result.markers.every((marker) => marker.board_xy_mm !== null)).toBe(true);
            expect(summary).not.toContain("Decoded");
            expect(diagnostics).toEqual([]);
        },
    );

    it.each<Kind>(["hex-plain-nodots", "rect-plain-nodots"])(
        "%s: markers are labelled by a relative cell, and the origin is reported unresolved",
        (kind) => {
            const { result, labels, groups, diagnostics } = run(kind);
            expect(new Set(labels)).toEqual(new Set(["10,7", "8,6"]));
            expect(groups).toEqual(["ringgrid", "ringgrid"]);
            expect(result.markers.every((marker) => marker.board_xy_mm === null)).toBe(true);
            expect(diagnostics).toEqual(["Board origin not resolved"]);
        },
    );

    it("sparsely coded: a coded marker shows its id, a plain one its cell", () => {
        const { labels, groups, summary } = run("hex-sparse");
        expect(labels).toEqual(["9", "0,0"]);
        expect(groups).toEqual(["ringgrid_decoded", "ringgrid"]);
        expect(summary).toContain("Decoded");
    });

    it("a marker the board does not explain has no label", () => {
        const { result, labels, groups } = run("unlabelled");
        expect(result.summary.board_frame).toBeNull();
        expect(labels).toEqual([undefined]);
        expect(groups).toEqual(["ringgrid_proposal"]);
    });
});
