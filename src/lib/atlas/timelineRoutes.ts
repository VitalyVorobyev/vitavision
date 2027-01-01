/**
 * Paths for the edges of a `layoutTimeline` chart. An edge that skips columns runs through the
 * space between the boxes there, one track per edge, so no line passes behind a box it does not
 * join. Deterministic.
 */
import type { TimelineEdge, TimelineLayout } from "./timelineLayout.ts";

export interface RouteOptions {
    nodeWidth: number;
    nodeHeight: number;
    /** As given to the layout; also the free space above the first lane and below the last. */
    rowGap: number;
}

export interface TimelineRoute<E extends TimelineEdge> {
    edge: E;
    /** SVG path from the left box to the right one (within a column: from the upper to the lower). */
    d: string;
    /** `d` runs from `edge.to` to `edge.from`. */
    reversed: boolean;
}

/** Between two tracks in the same space. */
const TRACK = 5;
/** Between a track and a box. */
const CLEAR = 7;
/** Largest distance between two edge ends on one side of a box. */
const PORT = 8;

interface Draft<E> {
    edge: E;
    left: string;
    right: string;
    /** Track height per column passed. */
    via: { x: number; y: number }[];
}

export function routeTimeline<E extends TimelineEdge>(
    layout: TimelineLayout,
    edges: readonly E[],
    { nodeWidth, nodeHeight, rowGap }: RouteOptions,
): TimelineRoute<E>[] {
    const at = new Map(layout.nodes.map((n) => [n.id, n]));
    const columns = [...new Set(layout.nodes.map((n) => n.x))].sort((a, b) => a - b);
    const mid = (id: string) => at.get(id)!.y + nodeHeight / 2;

    /** Free track heights per column, and how often each is taken. */
    const tracks = new Map(
        columns.map((x) => {
            const boxes = layout.nodes.filter((n) => n.x === x);
            const free = new Map<number, number>();
            for (let y = TRACK - rowGap; y <= layout.height + rowGap - TRACK; y += TRACK) {
                if (boxes.every((b) => y < b.y - CLEAR || y > b.y + nodeHeight + CLEAR)) free.set(y, 0);
            }
            return [x, free] as const;
        }),
    );
    const takeTrack = (x: number, wanted: number): number => {
        const free = tracks.get(x)!;
        let best = wanted;
        let bestCost = Infinity;
        for (const [y, taken] of free) {
            const cost = Math.abs(y - wanted) + taken * 1000;
            if (cost < bestCost) {
                best = y;
                bestCost = cost;
            }
        }
        free.set(best, (free.get(best) ?? 0) + 1);
        return best;
    };

    const drafts = edges.flatMap((edge): Draft<E>[] => {
        const a = at.get(edge.from);
        const b = at.get(edge.to);
        if (!a || !b || a === b) return [];
        const [l, r] = a.x < b.x || (a.x === b.x && a.y < b.y) ? [a, b] : [b, a];
        return [{ edge, left: l.id, right: r.id, via: [] }];
    });
    const columnOf = (id: string) => columns.indexOf(at.get(id)!.x);
    const reach = (d: Draft<E>) => columnOf(d.right) - columnOf(d.left);
    // Short edges first: they have the least room to go around.
    for (const draft of [...drafts].sort((p, q) => reach(p) - reach(q))) {
        const last = columnOf(draft.right);
        let y = mid(draft.left);
        for (let c = columnOf(draft.left) + 1; c < last; c++) {
            const x = columns[c]!;
            y = takeTrack(x, y + (mid(draft.right) - y) / (last - c + 1));
            draft.via.push({ x, y });
        }
    }

    // The ends on one side of a box are spread in the order their lines leave it.
    const ports = new Map<string, { draft: Draft<E>; towards: number }[]>();
    const addPort = (key: string, draft: Draft<E>, towards: number) => {
        ports.set(key, [...(ports.get(key) ?? []), { draft, towards }]);
    };
    for (const draft of drafts) {
        const sameColumn = reach(draft) === 0;
        addPort(`${draft.left} right`, draft, draft.via[0]?.y ?? mid(draft.right));
        addPort(`${draft.right} ${sameColumn ? "right" : "left"}`, draft, draft.via.at(-1)?.y ?? mid(draft.left));
    }
    const portY = (id: string, side: "left" | "right", draft: Draft<E>): number => {
        const ends = ports.get(`${id} ${side}`)!;
        const sorted = [...ends].sort((p, q) => p.towards - q.towards);
        const step = Math.min(PORT, (nodeHeight - 14) / Math.max(1, sorted.length - 1));
        return mid(id) + (sorted.findIndex((p) => p.draft === draft) - (sorted.length - 1) / 2) * step;
    };

    return drafts.map((draft) => {
        const { edge, left, right, via } = draft;
        const startX = at.get(left)!.x + nodeWidth;
        const endX = at.get(right)!.x;
        const reversed = edge.from !== left;
        const y0 = portY(left, "right", draft);
        if (reach(draft) === 0) {
            const y1 = portY(right, "right", draft);
            const bulge = startX + Math.min(34, 12 + (y1 - y0) / 8);
            return {
                edge,
                reversed,
                d: `M${startX} ${n(y0)}C${n(bulge)} ${n(y0)} ${n(bulge)} ${n(y1)} ${startX} ${n(y1)}`,
            };
        }
        const stops = [...via, { x: endX, y: portY(right, "left", draft) }];
        let d = `M${startX} ${n(y0)}`;
        let x = startX;
        let y = y0;
        for (const stop of stops) {
            const half = (stop.x - x) / 2;
            d += `C${n(x + half)} ${n(y)} ${n(x + half)} ${n(stop.y)} ${n(stop.x)} ${n(stop.y)}`;
            ({ x, y } = stop);
            if (stop.x !== endX) {
                x += nodeWidth;
                d += `H${n(x)}`;
            }
        }
        return { edge, reversed, d };
    });
}

const n = (v: number) => String(Math.round(v * 10) / 10);
