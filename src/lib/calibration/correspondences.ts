/**
 * Detector output to the point pairs the solver takes.
 *
 * What the five detectors report, established on simulated views (`scripts/test-calibration.ts`):
 * - ChArUco, marker board and PuzzleBoard corners carry `target_position`, ring-grid markers
 *   `board_xy_mm`: millimetres in the target's own frame, x right, y down.
 * - A chessboard corner has no target position. Its grid labels are local to the image, so the
 *   same corner has other labels in another view. That does no harm here: each view has its own
 *   pose, which takes up any rotation, shift or mirroring of the plane.
 * - The same holds for a plain ring grid without origin dots, whose lattice is labelled up to its
 *   symmetry (`relative_canonical`) and which gets no `board_xy_mm`.
 * - Image points have integer coordinates at pixel centres. The solver takes any one frame and
 *   answers in it, so cx and cy are in that convention too: a centred principal point is at
 *   ((width - 1) / 2, (height - 1) / 2), as in OpenCV.
 */

import type { CalibrationTargetResult, PuzzleBoardDetectResult, RinggridDetectResult } from "../types";
import type { CalibrationTarget } from "./target";

/** One feature: where it is seen and where it sits on the target. */
export interface PointPair {
    /** Pixels, integer at pixel centres. */
    imagePx: [number, number];
    /** Metres in the target's frame; z is 0. */
    targetM: [number, number, number];
}

type Xy = { x: number; y: number };

/** The point of a ring-grid cell in millimetres, up to a shift (hex cells are axial `(q, r)`). */
function ringgridCellMm(lattice: "hex" | "rect", pitchMm: number, { i, j }: { i: number; j: number }): Xy {
    if (lattice === "rect") return { x: i * pitchMm, y: j * pitchMm };
    return { x: Math.sqrt(3) * pitchMm * (i + j / 2), y: 1.5 * pitchMm * j };
}

/** The inner corners a target of known size has: counts along x and y, and where its frame starts, in squares. */
function innerCorners(target: Exclude<CalibrationTarget, { kind: "chessboard" | "ringgrid" }>) {
    switch (target.kind) {
        case "charuco":
            return { cols: target.config.cols - 1, rows: target.config.rows - 1, x0: 0, y0: 0 };
        case "markerboard":
            return { cols: target.config.innerCols, rows: target.config.innerRows, x0: 0, y0: 0 };
        case "puzzleboard": {
            const { cols, rows, originCol, originRow } = target.config;
            return { cols: cols - 1, rows: rows - 1, x0: originCol, y0: originRow };
        }
    }
}

export interface Correspondences {
    points: PointPair[];
    /**
     * Corners left out because the stated board has no corner there: now and then a detector labels
     * a square's corner on the board's outline, several pixels off; when they are many, the board
     * in the image is not the stated one.
     */
    offBoard: number;
}

/** The point pairs in `result`, the worker's detection of `target`. Features without a target position are left out. */
export function correspondencesFrom(target: CalibrationTarget, result: unknown): Correspondences {
    const points: PointPair[] = [];
    let offBoard = 0;
    const add = (image: Xy, targetMm: Xy | null) => {
        if (!targetMm || ![image.x, image.y, targetMm.x, targetMm.y].every(Number.isFinite)) return;
        points.push({ imagePx: [image.x, image.y], targetM: [targetMm.x / 1000, targetMm.y / 1000, 0] });
    };
    if (target.kind === "ringgrid") {
        const { lattice, pitchMm } = target.config;
        const { markers, summary } = result as RinggridDetectResult;
        const relative = summary.board_frame?.kind === "relative_canonical";
        for (const m of markers) {
            const cell = relative && m.grid_coord ? ringgridCellMm(lattice, pitchMm, m.grid_coord) : null;
            add(m.center, m.board_xy_mm ?? cell);
        }
        return { points, offBoard };
    }
    const { corners } = (result as CalibrationTargetResult | PuzzleBoardDetectResult).detection;
    if (target.kind === "chessboard") {
        const s = target.config.squareSizeMm;
        for (const c of corners) add(c, c.grid && { x: c.grid.i * s, y: c.grid.j * s });
        return { points, offBoard };
    }
    const square = target.kind === "puzzleboard" ? target.config.cellSizeMm : target.config.squareSizeMm;
    const { cols, rows, x0, y0 } = innerCorners(target);
    for (const c of corners) {
        if (!c.target_position) continue;
        // Inner corner (1, 1) is one square in from the board's top-left outer corner.
        const col = Math.round(c.target_position.x / square) - x0;
        const row = Math.round(c.target_position.y / square) - y0;
        if (col < 1 || col > cols || row < 1 || row > rows) offBoard++;
        else add(c, c.target_position);
    }
    return { points, offBoard };
}

/**
 * Fewest points a view may have. The solver's own limit is 4, which leaves a view 2 residuals more
 * than its pose has parameters; 8 leave 10, enough for a wrong point to show.
 */
export const MIN_POINTS_PER_VIEW = 8;

/** Whether all points but at most one lie on one line, which leaves the view's homography undetermined. */
export function nearlyCollinear(points: readonly PointPair[]): boolean {
    const n = points.length;
    if (n < 4) return true;
    const at = (i: number) => points[i]!.targetM;
    // A line through n - 1 points holds at least two of the first three.
    for (const [a, b] of [
        [0, 1],
        [0, 2],
        [1, 2],
    ] as const) {
        const [x0, y0] = at(a);
        const [dx, dy] = [at(b)[0] - x0, at(b)[1] - y0];
        const length = Math.hypot(dx, dy);
        const off = points.filter(
            ({ targetM: [x, y] }) => Math.abs((x - x0) * dy - (y - y0) * dx) > 1e-6 * length,
        ).length;
        if (off <= 1) return true;
    }
    return false;
}
