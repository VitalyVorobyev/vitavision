import type { MarkerBoardConfig } from "./types";

/** The cell under a point given in mm from the page's top-left corner, or null off the board. */
export function markerboardCellAt(
    config: MarkerBoardConfig,
    page: { widthMm: number; heightMm: number },
    pointMm: { x: number; y: number },
): { i: number; j: number } | null {
    const rows = config.innerRows + 1;
    const cols = config.innerCols + 1;
    // The renderer centres the board on the page.
    const i = Math.floor((pointMm.y - (page.heightMm - rows * config.squareSizeMm) / 2) / config.squareSizeMm);
    const j = Math.floor((pointMm.x - (page.widthMm - cols * config.squareSizeMm) / 2) / config.squareSizeMm);
    return i >= 0 && i < rows && j >= 0 && j < cols ? { i, j } : null;
}

/**
 * The circles with the one nearest to `cell` moved there, or null when a circle already is.
 * The library fixes the count at three, so a click relocates and never adds or removes.
 */
export function moveNearestCircle(
    circles: MarkerBoardConfig["circles"],
    cell: { i: number; j: number },
): MarkerBoardConfig["circles"] | null {
    const distances = circles.map((circle) => (circle.cell.i - cell.i) ** 2 + (circle.cell.j - cell.j) ** 2);
    const least = Math.min(...distances);
    if (least === 0) return null;
    const nearest = distances.indexOf(least);
    return circles.map((circle, index) => (index === nearest ? { cell } : circle)) as MarkerBoardConfig["circles"];
}
