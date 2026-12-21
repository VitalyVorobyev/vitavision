/**
 * Ground truth of a simulated camera image, and a detection's error against it.
 *
 * Detections are paired with the truth by the target coordinate the detector reports where it
 * reports one (ChArUco and marker board `target_position`, PuzzleBoard master
 * `target_position`, ring grid `board_xy_mm`), else by the nearest projected feature
 * (chessboard, whose grid labels are local).
 *
 * Pixel conventions of the worker outputs, measured on fronto-parallel renders where the truth
 * is exact (see `scripts/test-wasm-schemas.ts`): chessboard, ChArUco, marker board and ring
 * grid, and PuzzleBoard return pixel-centre coordinates (integer = pixel centre), the frame the
 * truth is projected in, so detections are compared with it as they are.
 */

import type { AlgorithmSummaryEntry } from "../../components/editor/algorithms/types";
import type { CalibrationTargetResult, PuzzleBoardDetectResult, RinggridDetectResult } from "../types";
import { homographyPx, projectBoardPoint, type CameraModel, type Mat3 } from "./camera";
import type { SimTargetKind } from "./targetGeometry";

export interface CameraTruth {
    kind: SimTargetKind;
    model: CameraModel;
    /** Board mm → undistorted image pixels (K · G); apply `model.k1` on top for the image. */
    H: Mat3;
    /** The expected features, in board mm. */
    points: Array<[number, number]>;
    /** Subtracted from a reported target coordinate to land in the board frame. */
    masterOffsetMm: [number, number];
}

export function makeTruth(
    kind: SimTargetKind,
    model: CameraModel,
    points: Array<[number, number]>,
    masterOffsetMm: [number, number],
): CameraTruth {
    return { kind, model, H: homographyPx(model), points, masterOffsetMm };
}

/** The editor algorithm that detects each simulated target kind. */
export const DETECTOR_FOR_KIND: Record<SimTargetKind, string> = {
    chessboard: "chessboard",
    charuco: "charuco",
    markerboard: "markerboard",
    puzzleboard: "puzzleboard",
    ringgrid: "ringgrid",
};

/** One detection: its image position (worker output) and, if reported, its target coordinate (mm). */
interface Observation {
    x: number;
    y: number;
    target: { x: number; y: number } | null;
}

function observations(kind: SimTargetKind, result: unknown): Observation[] {
    if (kind === "ringgrid") {
        return ((result as RinggridDetectResult).markers ?? []).map((m) => ({
            x: m.center.x,
            y: m.center.y,
            target: m.board_xy_mm,
        }));
    }
    const corners = (result as CalibrationTargetResult | PuzzleBoardDetectResult).detection?.corners ?? [];
    return corners.map((c) => ({ x: c.x, y: c.y, target: kind === "chessboard" ? null : c.target_position }));
}

export interface TruthError {
    /** Distinct expected features a detection was paired with. */
    matched: number;
    expected: number;
    /** Pixel errors of the paired detections, ascending. */
    errorsPx: number[];
}

const TARGET_TOLERANCE_MM = 1e-3;

/** Pair a detection result with the truth and measure each paired detection's pixel error. */
export function truthError(truth: CameraTruth, result: unknown): TruthError {
    const projected = truth.points.map(([x, y]) => projectBoardPoint(truth.model, x, y));
    const obs = observations(truth.kind, result);
    const byTarget = obs.some((o) => o.target !== null);
    const [mx, my] = truth.masterOffsetMm;
    const paired = new Set<number>();
    const errorsPx: number[] = [];
    for (const o of obs) {
        const { x, y } = o;
        let best = -1;
        if (byTarget) {
            if (!o.target) continue;
            const tx = o.target.x - mx;
            const ty = o.target.y - my;
            best = truth.points.findIndex(
                ([px, py]) => Math.abs(px - tx) < TARGET_TOLERANCE_MM && Math.abs(py - ty) < TARGET_TOLERANCE_MM,
            );
        } else {
            let bestD = Infinity;
            projected.forEach((p, i) => {
                if (!p) return;
                const d = Math.hypot(p[0] - x, p[1] - y);
                if (d < bestD) {
                    bestD = d;
                    best = i;
                }
            });
        }
        const p = best >= 0 ? projected[best] : null;
        if (!p) continue;
        paired.add(best);
        errorsPx.push(Math.hypot(p[0] - x, p[1] - y));
    }
    errorsPx.sort((a, b) => a - b);
    return { matched: paired.size, expected: truth.points.length, errorsPx };
}

function median(sorted: number[]): number {
    const n = sorted.length;
    return n % 2 === 1 ? sorted[(n - 1) / 2]! : (sorted[n / 2 - 1]! + sorted[n / 2]!) / 2;
}

/** The run-summary rows for a detection on a simulated image; empty for another algorithm. */
export function truthSummary(truth: CameraTruth, algorithmId: string, result: unknown): AlgorithmSummaryEntry[] {
    if (DETECTOR_FOR_KIND[truth.kind] !== algorithmId) return [];
    const e = truthError(truth, result);
    const rows: AlgorithmSummaryEntry[] = [{ label: "Truth matched", value: `${e.matched} / ${e.expected}` }];
    if (e.errorsPx.length > 0) {
        rows.push(
            { label: "Truth median", value: `${median(e.errorsPx).toFixed(2)} px` },
            { label: "Truth max", value: `${e.errorsPx[e.errorsPx.length - 1]!.toFixed(2)} px` },
        );
    }
    return rows;
}

export { median as medianOfSorted };
