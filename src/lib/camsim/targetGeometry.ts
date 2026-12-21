/**
 * Where a generated target's features sit: the board frame the detectors report target
 * coordinates in, where that frame lies on the printed page, and the expected feature points.
 *
 * Placement, measured against the real renderers (calib-targets 0.18, ringgrid 0.20) on
 * fronto-parallel renders at 10 px/mm, where a centred board reproduces every detected corner
 * to 0.000 px:
 * - calib-targets centres the board's squares on the page (a PuzzleBoard's quiet zone is
 *   symmetric, so its squares are centred too);
 * - ringgrid centres the extent of its marker centres on the page. Its marker centres come
 *   from the bundle's DXF ("board-frame millimetres", y up), whose y is the negated board y.
 *   Every variant (hex / rect, coded / plain, with or without origin dots) is supported.
 *
 * Board frames, measured from the detectors' own `target_position` / `board_xy_mm`:
 * - chessboard: no target coordinates (local grid labels only); inner corner (u, v) is at
 *   ((u + 1) s, (v + 1) s) from the board's top-left outer corner;
 * - ChArUco and marker board (with `cell_size`): mm from the board's top-left outer corner;
 * - PuzzleBoard: mm from the master pattern's origin, so the board frame is that minus
 *   (origin_col, origin_row) · cell size;
 * - ring grid: the target spec's own board frame.
 */

import type { PageConfig, TargetConfig } from "../../components/targetgen/types";
import { resolvePageDimensions } from "../../components/targetgen/svg/paperConstants";
import type { BoardExtent } from "./camera";

/** The target kinds the camera view supports: the ones with a planar editor detector. */
export type SimTargetKind = "chessboard" | "charuco" | "markerboard" | "puzzleboard" | "ringgrid";

export interface BoardGeometry extends BoardExtent {
    kind: SimTargetKind;
    pageMm: [number, number];
    /** The board frame's origin on the page, in page mm. */
    boardOriginMm: [number, number];
    /** Every feature the detector should find (inner corners, marker centres), in board mm. */
    points: Array<[number, number]>;
    /** Subtracted from a detector's target coordinate to land in the board frame (PuzzleBoard only). */
    masterOffsetMm: [number, number];
}

/** Whether the camera view can show `target` and the editor can detect it: every planar kind. */
export function supportsCameraView(target: TargetConfig): boolean {
    return target.targetType !== "puzzlepole";
}

function gridPoints(cols: number, rows: number, step: number, offset: number): Array<[number, number]> {
    const pts: Array<[number, number]> = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) pts.push([(c + offset) * step, (r + offset) * step]);
    return pts;
}

/**
 * The ring-grid marker centres in board mm, read from the bundle's DXF: each marker is a pair
 * of concentric CIRCLE entities on the `rings` layer (coded and uncoded cells draw them at
 * different radii; origin dots are on `fiducials`), so the markers are the distinct centres.
 */
export function ringgridMarkersFromDxf(dxf: string): Array<[number, number]> {
    const lines = dxf.split(/\r?\n/).map((s) => s.trim());
    const seen = new Map<string, [number, number]>();
    for (let i = 1; i < lines.length; i++) {
        if (lines[i] !== "CIRCLE" || lines[i - 1] !== "0") continue;
        let x = NaN;
        let y = NaN;
        let layer = "";
        for (let j = i + 1; j + 1 < lines.length && lines[j] !== "0"; j += 2) {
            const v = lines[j + 1]!;
            if (lines[j] === "10") x = Number(v);
            else if (lines[j] === "20") y = Number(v);
            else if (lines[j] === "8") layer = v;
        }
        if (layer !== "rings" || !Number.isFinite(x) || !Number.isFinite(y)) continue;
        const key = `${x.toFixed(4)},${y.toFixed(4)}`;
        // DXF is y up; the board frame is y down.
        if (!seen.has(key)) seen.set(key, [x, y === 0 ? 0 : -y]);
    }
    return [...seen.values()];
}

const centred = (pageMm: number, boardMm: number) => (pageMm - boardMm) / 2;

/**
 * The geometry of a supported target on its page. `ringgridDxf` is the ring-grid bundle's DXF
 * (required for that kind, ignored otherwise).
 */
export function boardGeometry(target: TargetConfig, page: PageConfig, ringgridDxf?: string): BoardGeometry {
    const dims = resolvePageDimensions(page);
    const pageMm: [number, number] = [dims.widthMm, dims.heightMm];
    const grid = (
        kind: SimTargetKind,
        cols: number,
        rows: number,
        step: number,
        points: Array<[number, number]>,
        masterOffsetMm: [number, number] = [0, 0],
    ): BoardGeometry => {
        const w = cols * step;
        const h = rows * step;
        return {
            kind,
            pageMm,
            boardOriginMm: [centred(pageMm[0], w), centred(pageMm[1], h)],
            sizeMm: [w, h],
            centreMm: [w / 2, h / 2],
            points,
            masterOffsetMm,
        };
    };
    switch (target.targetType) {
        case "chessboard":
        case "markerboard": {
            const c = target.config;
            return grid(
                target.targetType,
                c.innerCols + 1,
                c.innerRows + 1,
                c.squareSizeMm,
                gridPoints(c.innerCols, c.innerRows, c.squareSizeMm, 1),
            );
        }
        case "charuco": {
            const c = target.config;
            return grid(
                "charuco",
                c.cols,
                c.rows,
                c.squareSizeMm,
                gridPoints(c.cols - 1, c.rows - 1, c.squareSizeMm, 1),
            );
        }
        case "puzzleboard": {
            const c = target.config;
            return grid(
                "puzzleboard",
                c.cols,
                c.rows,
                c.cellSizeMm,
                gridPoints(c.cols - 1, c.rows - 1, c.cellSizeMm, 1),
                [c.originCol * c.cellSizeMm, c.originRow * c.cellSizeMm],
            );
        }
        case "ringgrid": {
            if (ringgridDxf === undefined) throw new Error("ring grid geometry needs the bundle's DXF");
            const radius = target.config.markerOuterRadiusMm;
            const points = ringgridMarkersFromDxf(ringgridDxf);
            if (points.length === 0) throw new Error("no ring markers in the ring grid DXF");
            const xs = points.map((p) => p[0]);
            const ys = points.map((p) => p[1]);
            const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
            return {
                kind: "ringgrid",
                pageMm,
                boardOriginMm: [centred(pageMm[0], x1 - x0) - x0, centred(pageMm[1], y1 - y0) - y0],
                sizeMm: [x1 - x0 + 2 * radius, y1 - y0 + 2 * radius],
                centreMm: [(x0 + x1) / 2, (y0 + y1) / 2],
                points,
                masterOffsetMm: [0, 0],
            };
        }
        case "puzzlepole":
            throw new Error("PuzzlePole is not planar: the camera view does not support it");
    }
}
