// graphLayout.ts — pure layout logic of the one-page graph: the page in the centre, its neighbours
// in a lane per side. No React, so the algorithm is unit-tested without mounting the tree.

import { contentGraph } from "../../generated/content-graph.ts";
import { algorithmPages } from "../../generated/content-index.ts";
import type { ViewportBounds } from "../graph/useViewport.ts";
import { graphKindAccent } from "../graph/graphTheme.ts";
import type { Neighbor, NeighborGroup, NeighborLane } from "./graphNeighbors.ts";

export const GG = {
    centerW: 220,
    centerH: 96,
    nodeW: 196,
    nodeH: 64,
    gap: 12,
    /** Between cards of neighbouring columns, or of neighbouring rows above and below: an edge to the
     *  far one turns here. */
    turnGap: 44,
    /** Between the centre card and a side lane: room for the edges. */
    sideGap: 110,
    /** Between the centre card (or a taller side lane) and the lanes above and below. */
    rowGap: 64,
    pad: 24,
    /** A side lane takes another column past this many cards, up to `sideColumns`. */
    sideRows: 6,
    sideColumns: 3,
    /** Cards in a row above or below. */
    rowCards: 5,
    trailMaxVisible: 4,
} as const;

export const KIND_LABEL: Record<string, string> = {
    algorithm: "Algorithm",
    model: "Model",
    concept: "Concept",
};

export const KIND_ACCENT: Record<string, string> = {
    algorithm: graphKindAccent("algorithm"),
    model: graphKindAccent("model"),
    concept: graphKindAccent("concept"),
};

export interface PositionedNode extends Neighbor {
    /** Top-left corner. */
    x: number;
    y: number;
    /** SVG path of its edge, from the centre card to this one, around the cards between them. */
    path: string;
}

export interface Layout {
    positions: PositionedNode[];
    canvasW: number;
    canvasH: number;
    /** Centre of the focused page's card. */
    cx: number;
    cy: number;
}

const span = (count: number, size: number, gap: number = GG.gap) => count * size + Math.max(0, count - 1) * gap;

const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));

/** Cards per column of a side lane: as few columns as `sideRows` allows, at most `sideColumns`. */
const sideRows = (count: number) => Math.max(GG.sideRows, Math.ceil(count / GG.sideColumns));

const clampIndex = (i: number, last: number) => Math.max(0, Math.min(last, i));

/** Curves from stop to stop, running straight for `through` past each card on the way. */
function edgePath(start: [number, number], stops: [number, number][], through: number, axis: "x" | "y"): string {
    let [x, y] = start;
    let d = `M${round(x)} ${round(y)}`;
    stops.forEach(([tx, ty], i) => {
        d +=
            axis === "x"
                ? `C${round((x + tx) / 2)} ${round(y)} ${round((x + tx) / 2)} ${round(ty)} ${round(tx)} ${round(ty)}`
                : `C${round(x)} ${round((y + ty) / 2)} ${round(tx)} ${round((y + ty) / 2)} ${round(tx)} ${round(ty)}`;
        [x, y] = [tx, ty];
        if (i === stops.length - 1) return;
        if (axis === "x") x += through;
        else y += through;
        d += `L${round(x)} ${round(y)}`;
    });
    return d;
}

const round = (v: number) => Math.round(v * 10) / 10;

export function computeLayout(groups: readonly NeighborGroup[]): Layout {
    const lane = (side: NeighborLane) => groups.filter((g) => g.lane === side).flatMap((g) => g.neighbors);
    const [west, east, north, south] = [lane("west"), lane("east"), lane("north"), lane("south")];

    const sideWidth = (count: number) =>
        count === 0 ? 0 : GG.sideGap + span(Math.ceil(count / sideRows(count)), GG.nodeW, GG.turnGap);
    const sideHeight = (count: number) => span(Math.min(count, sideRows(count)), GG.nodeH);
    const rowsHeight = (count: number) =>
        count === 0 ? 0 : GG.rowGap + span(Math.ceil(count / GG.rowCards), GG.nodeH, GG.turnGap);
    const rowWidth = (count: number) => span(Math.min(count, GG.rowCards), GG.nodeW);

    // A row wider than the centre card clears the side lanes only above their full height.
    const wide = Math.max(rowWidth(north.length), rowWidth(south.length)) > GG.centerW + GG.sideGap;
    const middle = Math.max(GG.centerH, ...(wide ? [sideHeight(west.length), sideHeight(east.length)] : []));
    const halfW = Math.max(
        GG.centerW / 2 + Math.max(sideWidth(west.length), sideWidth(east.length)),
        rowWidth(north.length) / 2,
        rowWidth(south.length) / 2,
    );
    const halfH = Math.max(
        middle / 2 + Math.max(rowsHeight(north.length), rowsHeight(south.length)),
        sideHeight(west.length) / 2,
        sideHeight(east.length) / 2,
    );
    const cx = GG.pad + halfW;
    const cy = GG.pad + halfH;

    const positions: PositionedNode[] = [];
    const placeSide = (items: Neighbor[], sign: 1 | -1) => {
        const rows = sideRows(items.length);
        const top = (column: number) => cy - span(Math.min(rows, items.length - column * rows), GG.nodeH) / 2;
        items.forEach((item, i) => {
            const column = Math.floor(i / rows);
            const near = (c: number) => cx + sign * (GG.centerW / 2 + GG.sideGap + c * (GG.nodeW + GG.turnGap));
            const y = top(column) + (i % rows) * (GG.nodeH + GG.gap);
            const mid = y + GG.nodeH / 2;
            const startX = cx + (sign * GG.centerW) / 2;
            const startY = cy + clamp((mid - cy) * 0.2, GG.centerH / 2 - 12);
            const stops = Array.from({ length: column }, (_, c): [number, number] => {
                // The space between two cards of column `c` nearest to the far card.
                const pitch = GG.nodeH + GG.gap;
                const first = top(c) - GG.gap / 2;
                return [near(c), first + clampIndex(Math.round((mid - first) / pitch), rows) * pitch];
            });
            positions.push({
                ...item,
                x: sign === 1 ? near(column) : near(column) - GG.nodeW,
                y,
                path: edgePath([startX, startY], [...stops, [near(column), mid]], sign * GG.nodeW, "x"),
            });
        });
    };
    const placeRows = (items: Neighbor[], sign: 1 | -1) => {
        const left = (row: number) => cx - span(Math.min(GG.rowCards, items.length - row * GG.rowCards), GG.nodeW) / 2;
        items.forEach((item, i) => {
            const row = Math.floor(i / GG.rowCards);
            const near = (r: number) => cy + sign * (middle / 2 + GG.rowGap + r * (GG.nodeH + GG.turnGap));
            const x = left(row) + (i % GG.rowCards) * (GG.nodeW + GG.gap);
            const mid = x + GG.nodeW / 2;
            const startX = cx + clamp((mid - cx) * 0.2, GG.centerW / 2 - 16);
            const startY = cy + (sign * GG.centerH) / 2;
            const stops = Array.from({ length: row }, (_, r): [number, number] => {
                const pitch = GG.nodeW + GG.gap;
                const first = left(r) - GG.gap / 2;
                return [first + clampIndex(Math.round((mid - first) / pitch), GG.rowCards) * pitch, near(r)];
            });
            positions.push({
                ...item,
                x,
                y: sign === 1 ? near(row) : near(row) - GG.nodeH,
                path: edgePath([startX, startY], [...stops, [mid, near(row)]], sign * GG.nodeH, "y"),
            });
        });
    };
    placeSide(west, -1);
    placeSide(east, 1);
    placeRows(north, -1);
    placeRows(south, 1);

    return { positions, canvasW: 2 * cx, canvasH: 2 * cy, cx, cy };
}

/** The box around the centre card and every neighbour, for `useViewport`. */
export function layoutBounds(layout: Layout): ViewportBounds {
    return {
        minX: Math.min(layout.cx - GG.centerW / 2, ...layout.positions.map((p) => p.x)),
        minY: Math.min(layout.cy - GG.centerH / 2, ...layout.positions.map((p) => p.y)),
        maxX: Math.max(layout.cx + GG.centerW / 2, ...layout.positions.map((p) => p.x + GG.nodeW)),
        maxY: Math.max(layout.cy + GG.centerH / 2, ...layout.positions.map((p) => p.y + GG.nodeH)),
    };
}

/** `focusSlug` when the graph has it, else the first algorithm page. */
export function resolveInitialSlug(focusSlug: string | undefined): string | null {
    if (focusSlug && Object.hasOwn(contentGraph.nodes, focusSlug)) return focusSlug;
    return algorithmPages.find((page) => Object.hasOwn(contentGraph.nodes, page.slug))?.slug ?? null;
}
