// Lays a narrative lens out for the canvas it is shown in, so that its cards can be read while the
// whole map is in view.
//
// The authored coordinates give the rows and the order of the stops within a row. The spacing is
// chosen here: empty columns are closed up, a row too long for the canvas wraps onto further lines,
// and the lines share the height. How many columns there are, how tall the cards, and at which
// scale they are drawn follow from one question: where do the edge labels find room?
//
// The `timeline` lens has columns of years instead of an order: each column is a period, and stops
// of one row and period stand below each other.
//
// Deterministic. No React, no DOM.

import { buildEdge, type Box, type EdgeGeometry } from "../graph/edgeGeometry.ts";
import type { NarrativeLens } from "../content/schema.ts";

// ── Metrics (content px) ─────────────────────────────────────────────────────

export const CARD_W = 168;
/** Card height with room for two and for three lines of title. */
const CARD_H = { 2: 60, 3: 75 } as const;
type TitleLines = keyof typeof CARD_H;

/** Font sizes on the map; a card's title is the one a reader has to make out. */
export const TITLE_FONT = 12;
export const SMALL_FONT = 11;
/** The smallest title on screen. */
export const LEGIBLE_PX = 11;
/** The smallest scale a map opens at. */
export const MIN_LEGIBLE_SCALE = LEGIBLE_PX / TITLE_FONT;

export const MAP_PADDING = 14;
/** Height of the line of periods above a timeline. */
export const PERIODS_H = 26;

export const MAX_SCALE = 1.3;
const SCALES = [MAX_SCALE, 1.2, 1.1, 1, 0.96, MIN_LEGIBLE_SCALE];
const MAX_COLUMNS = 6;
const GAP_X = { min: 36, max: 200 };
const GAP_Y = { min: 20, max: 72 };
/** The gap between the lines of one wrapped row, relative to the gap between two rows. */
const WRAP_GAP = 0.7;

/** Authored rows closer than this (in grid units) are one row. */
const SAME_ROW = 0.46;

export interface Size {
    w: number;
    h: number;
}

export interface EdgeLabel {
    /** One or two lines. */
    lines: string[];
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface MapEdge {
    /** Index into the links passed in. */
    index: number;
    geometry: EdgeGeometry;
    /** `null`: no label, or no room for it that no card covers. */
    label: EdgeLabel | null;
}

export interface NarrativeMap {
    cards: Record<string, Box>;
    titleLines: TitleLines;
    edges: MapEdge[];
    /** Timeline: the column of each period, by its first and last x in the lens. */
    periods: { x: number; from: number; to: number }[];
    width: number;
    height: number;
    /** The scale that shows the whole map; below `MIN_LEGIBLE_SCALE` the map opens on its beginning. */
    scale: number;
}

export interface MapLink {
    from: string;
    to: string;
    label?: string | undefined;
}

// ── Lines ────────────────────────────────────────────────────────────────────

interface Stop {
    id: string;
    /** Column in half steps: cards of one line are at least 2 apart. */
    slot: number;
    /** Authored x as a slot, which the stop is drawn towards; `null` for a wrapped row. */
    wanted: number | null;
}

interface Line {
    stops: Stop[];
    /** Continues the row of the line above. */
    wrapped: boolean;
}

/** The authored rows from top to bottom, each from left to right. */
export function lensRows(coords: NarrativeLens["coords"]): { id: string; x: number }[][] {
    const stops = Object.entries(coords)
        .map(([id, [x, y]]) => ({ id, x, y }))
        .sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
    const rows: (typeof stops)[] = [];
    for (const stop of stops) {
        const row = rows.at(-1);
        if (row && stop.y - row.at(-1)!.y < SAME_ROW) row.push(stop);
        else rows.push([stop]);
    }
    return rows.map((row) => row.sort((a, b) => a.x - b.x || a.id.localeCompare(b.id)).map(({ id, x }) => ({ id, x })));
}

/** Rows cut into lines of at most `columns` stops, as even as they come. */
function wrapRows(coords: NarrativeLens["coords"], columns: number): Line[] {
    const xs = Object.values(coords).map(([x]) => x);
    const min = Math.min(...xs);
    const span = Math.max(...xs) - min || 1;
    const last = 2 * (columns - 1);
    return lensRows(coords).flatMap((row) => {
        const count = Math.ceil(row.length / columns);
        return Array.from({ length: count }, (_, k) => {
            const part = row.slice(Math.ceil((k * row.length) / count), Math.ceil(((k + 1) * row.length) / count));
            return {
                wrapped: k > 0,
                stops: part.map(({ id, x }, i) => ({
                    id,
                    slot: 2 * i,
                    wanted: count > 1 ? null : ((x - min) / span) * last,
                })),
            };
        });
    });
}

/** Every way to put `count` stops on the slots `0..last`, in order and at least 2 apart. */
function placements(count: number, last: number, from = 0): number[][] {
    if (count === 0) return [[]];
    const out: number[][] = [];
    for (let slot = from; slot + 2 * (count - 1) <= last; slot++) {
        for (const rest of placements(count - 1, last, slot + 2)) out.push([slot, ...rest]);
    }
    return out;
}

/** Costs of a placement, in columns of line length. */
const COST = { behind: 3, crossing: 0.6, unwanted: 0.35 };
/** Half of a card, in columns and lines. */
const HALF = { x: 0.36, y: 0.37 };
const LINE_HEIGHT_IN_COLUMNS = 0.4;

type Point = readonly [number, number];

/** Does the straight line from `a` to `b` run through the card centred at `c`? */
function runsBehind(a: Point, b: Point, c: Point): boolean {
    let from = 0;
    let to = 1;
    for (const axis of [0, 1] as const) {
        const half = axis === 0 ? HALF.x : HALF.y;
        const delta = b[axis] - a[axis];
        const offset = c[axis] - a[axis];
        if (delta === 0) {
            if (Math.abs(offset) >= half) return false;
            continue;
        }
        const [t1, t2] = [(offset - half) / delta, (offset + half) / delta];
        from = Math.max(from, Math.min(t1, t2));
        to = Math.min(to, Math.max(t1, t2));
    }
    return from < to;
}

const turn = (a: Point, b: Point, p: Point) => Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));

const crosses = (a: Point, b: Point, c: Point, d: Point) =>
    turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;

function costOf(lines: readonly Line[], links: readonly MapLink[]): number {
    const at = new Map<string, Point>();
    let cost = 0;
    lines.forEach(({ stops }, row) => {
        for (const { id, slot, wanted } of stops) {
            at.set(id, [slot / 2, row]);
            if (wanted !== null) cost += (COST.unwanted * Math.abs(slot - wanted)) / 2;
        }
    });
    const drawn = links.flatMap(({ from, to }) => {
        const [a, b] = [at.get(from), at.get(to)];
        return a && b ? [[a, b] as const] : [];
    });
    drawn.forEach(([a, b], i) => {
        cost += Math.hypot(b[0] - a[0], (b[1] - a[1]) * LINE_HEIGHT_IN_COLUMNS);
        for (const c of at.values()) if (c !== a && c !== b && runsBehind(a, b, c)) cost += COST.behind;
        for (const [c, d] of drawn.slice(i + 1)) {
            if (a === c || a === d || b === c || b === d) continue;
            if (crosses(a, b, c, d)) cost += COST.crossing;
        }
    });
    return cost;
}

/** Moves the stops of one line at a time to the slots that cost least, until nothing improves. */
function settle(lines: Line[], links: readonly MapLink[], columns: number): void {
    const last = 2 * (columns - 1);
    let best = Infinity;
    for (let sweep = 0, better = true; better && sweep < 8; sweep++) {
        better = false;
        for (const { stops } of lines) {
            let chosen = stops.map((s) => s.slot);
            for (const slots of placements(stops.length, last)) {
                stops.forEach((s, i) => (s.slot = slots[i]!));
                const cost = costOf(lines, links);
                if (cost < best - 1e-9) {
                    best = cost;
                    chosen = slots;
                    better = true;
                }
            }
            stops.forEach((s, i) => (s.slot = chosen[i]!));
        }
    }
}

// ── Periods (timeline) ───────────────────────────────────────────────────────

/** Every way to cut `n` values into `parts` runs, as the first index of each run. */
function cuts(n: number, parts: number, from = 0): number[][] {
    if (parts === 1) return [[from]];
    const out: number[][] = [];
    for (let next = from + 1; next <= n - parts + 1; next++) {
        for (const rest of cuts(n, parts - 1, next)) out.push([from, ...rest]);
    }
    return out;
}

/** Timeline rows over `columns` periods, cut so that the fewest lines are needed. `packed`: the rows
 *  are given up, and the stops of a period stand below each other without empty places. */
function periodLines(
    coords: NarrativeLens["coords"],
    columns: number,
    packed: boolean,
): { lines: Line[]; periods: { from: number; to: number }[] } | null {
    const xs = [...new Set(Object.values(coords).map(([x]) => x))].sort((a, b) => a - b);
    if (columns > xs.length) return null;
    const rows = packed ? [lensRows(coords).flat()] : lensRows(coords);
    let best: { starts: number[]; cost: number } | null = null;
    for (const starts of cuts(xs.length, columns)) {
        const period = (x: number) => starts.filter((s) => x >= xs[s]!).length - 1;
        let cost = 0;
        for (const row of rows) {
            const counts = new Map<number, number>();
            for (const { x } of row) counts.set(period(x), (counts.get(period(x)) ?? 0) + 1);
            cost += Math.max(...counts.values());
        }
        // Of cuts with the same number of lines, the one with the periods most alike in length.
        const lengths = starts.map(
            (s, i) => (xs[(starts[i + 1] ?? xs.length) - 1]! - xs[s]!) / (xs.at(-1)! - xs[0]! || 1),
        );
        cost += lengths.reduce((sum, l) => sum + l * l, 0) / 2;
        if (!best || cost < best.cost) best = { starts, cost };
    }
    if (!best) return null;
    const { starts } = best;
    const lines = rows.flatMap((row) => {
        const out: Line[] = [];
        const filled = new Map<number, number>();
        for (const { id, x } of row) {
            const column = starts.filter((s) => x >= xs[s]!).length - 1;
            const k = filled.get(column) ?? 0;
            filled.set(column, k + 1);
            (out[k] ??= { stops: [], wrapped: k > 0 && !packed }).stops.push({ id, slot: 2 * column, wanted: null });
        }
        return out;
    });
    return {
        lines,
        periods: starts.map((s, i) => ({ from: xs[s]!, to: xs[(starts[i + 1] ?? xs.length) - 1]! })),
    };
}

// ── Labels ───────────────────────────────────────────────────────────────────

/** Width of a character of a label, a little more than the sans at `SMALL_FONT` needs on average. */
const CHAR_W = 5.9;
const LABEL_LINE_H = 13;
const labelSize = (lines: string[]): Size => ({
    w: Math.max(...lines.map((l) => l.length)) * CHAR_W + 10,
    h: lines.length * LABEL_LINE_H + 3,
});

/** `text` in two lines, cut at the space nearest to its middle; `null` for a single word. */
function halves(text: string): string[] | null {
    const spaces = [...text.matchAll(/ /g)].map((m) => m.index);
    if (spaces.length === 0) return null;
    const mid = text.length / 2;
    const cut = spaces.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
    return [text.slice(0, cut), text.slice(cut + 1)];
}

/** Points of a line at which it is tested. */
const SAMPLES = Array.from({ length: 23 }, (_, i) => (i + 1) / 24);
/** Places for a label along its line, the middle first. */
const ALONG = [0.5, 0.44, 0.56, 0.38, 0.62, 0.32, 0.68, 0.26, 0.74, 0.2, 0.8, 0.14, 0.86];

function pointAt({ start, c1, c2, end }: EdgeGeometry, t: number): { x: number; y: number } {
    const u = 1 - t;
    const at = (axis: "x" | "y") =>
        u ** 3 * start[axis] + 3 * u * u * t * c1[axis] + 3 * u * t * t * c2[axis] + t ** 3 * end[axis];
    return { x: at("x"), y: at("y") };
}

/** A label at the middle of its line, whatever is there. */
export function labelAt(geometry: EdgeGeometry, text: string): EdgeLabel {
    const lines = halves(text) ?? [text];
    return { lines, ...pointAt(geometry, 0.5), ...labelSize(lines) };
}

const overlaps = (a: Box, b: Box, room: number) =>
    a.x < b.x + b.w + room && b.x < a.x + a.w + room && a.y < b.y + b.h + room && b.y < a.y + a.h + room;

/** Where a label goes, the best first: on a stretch its line has to itself, both ends of the line in sight. */
const LABEL_PLACES = [
    { ends: 14, alone: true },
    { ends: 2, alone: true },
    { ends: 14, alone: false },
    { ends: 2, alone: false },
];

/** Puts each label on its line where neither a card nor another label is; the shortest lines choose first. */
function placeLabels(edges: MapEdge[], links: readonly MapLink[], cards: Box[], area: Size): number {
    const taken: Box[] = [];
    const curves = edges.map((edge) => ({
        edge,
        points: SAMPLES.map((t) => ({ ...pointAt(edge.geometry, t), w: 0, h: 0 })),
    }));
    let missing = 0;
    const length = ({ geometry: { start, end } }: MapEdge) => Math.hypot(end.x - start.x, end.y - start.y);
    for (const edge of edges.filter((e) => links[e.index]?.label).sort((a, b) => length(a) - length(b))) {
        const text = links[edge.index]!.label!;
        const { start, end } = edge.geometry;
        const shapes = [[text], halves(text)].filter((lines) => lines !== null);
        for (const { ends, alone } of LABEL_PLACES) {
            for (const lines of shapes) {
                if (edge.label) break;
                const { w, h } = labelSize(lines);
                for (const t of ALONG) {
                    const { x, y } = pointAt(edge.geometry, t);
                    const box = { x: x - w / 2, y: y - h / 2, w, h };
                    if (box.x < 0 || box.y < 0 || box.x + w > area.w || box.y + h > area.h) continue;
                    if ([start, end].some((p) => overlaps(box, { x: p.x, y: p.y, w: 0, h: 0 }, ends))) continue;
                    if (cards.some((c) => overlaps(box, c, 1)) || taken.some((l) => overlaps(box, l, 2))) continue;
                    if (alone && curves.some((c) => c.edge !== edge && c.points.some((p) => overlaps(box, p, 0)))) {
                        continue;
                    }
                    edge.label = { lines, x, y, w, h };
                    taken.push(box);
                    break;
                }
            }
        }
        if (!edge.label) missing++;
    }
    return missing;
}

// ── Lines around cards ───────────────────────────────────────────────────────

const sampled = (geometry: EdgeGeometry) => SAMPLES.map((t) => pointAt(geometry, t));

/** Number of `cards` a line through `points` runs behind. */
function hits(points: readonly { x: number; y: number }[], cards: readonly Box[]): number {
    let count = 0;
    for (const c of cards) {
        for (const { x, y } of points) {
            if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) {
                count++;
                break;
            }
        }
    }
    return count;
}

const SIDES = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] } as const;
type Side = keyof typeof SIDES;

/** A curve from one side of `a` to one side of `b`, leaving each `shift` px beside its middle. */
function curve(a: Box, sideA: Side, b: Box, sideB: Side, reach: number, shift: number): EdgeGeometry {
    const end = (box: Box, side: Side) => {
        const [dx, dy] = SIDES[side];
        const x = box.x + (box.w * (1 + dx)) / 2 + (dx === 0 ? shift : 0);
        const y = box.y + (box.h * (1 + dy)) / 2 + (dy === 0 ? shift : 0);
        return { point: { x, y, side }, control: { x: x + dx * reach, y: y + dy * reach } };
    };
    const [from, to] = [end(a, sideA), end(b, sideB)];
    const xy = ({ x, y }: { x: number; y: number }) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    return {
        path: `M ${xy(from.point)} C ${xy(from.control)}, ${xy(to.control)}, ${xy(to.point)}`,
        start: from.point,
        end: to.point,
        c1: from.control,
        c2: to.control,
        labelX: (from.point.x + to.point.x) / 2,
        labelY: (from.point.y + to.point.y) / 2,
    };
}

interface Routed {
    geometry: EdgeGeometry;
    /** Cards the line runs behind. */
    behind: number;
}

/** The line between two cards: the direct one, or if that runs behind a card, the shortest that runs
 *  behind the fewest and stays on the map. `lane` sets lines that go the same way around apart. */
function route(a: Box, b: Box, others: readonly Box[], area: Size, gapX: number, lane: number): Routed {
    const direct = buildEdge(a, b);
    let best: Routed = { geometry: direct, behind: hits(sampled(direct), others) };
    if (best.behind === 0) return best;
    const sides = Object.keys(SIDES) as Side[];
    const own = [a, b].map((c) => ({ x: c.x + 1, y: c.y + 1, w: c.w - 2, h: c.h - 2 }));
    let length = 0;
    const offset = (lane % 5) - 2;
    for (const reach of [0.55, 0.8, 1.1, 1.6].map((r) => r * gapX * (1 + offset * 0.09))) {
        for (const sideA of sides) {
            for (const sideB of sides) {
                const geometry = curve(a, sideA, b, sideB, reach, offset * 7);
                const points = sampled(geometry);
                const room = MAP_PADDING - 2;
                if (points.some((p) => p.x < -room || p.y < -room || p.x > area.w + room || p.y > area.h + room)) {
                    continue;
                }
                const behind = hits(points, others) + hits(points, own);
                if (behind > best.behind) continue;
                const span = points.slice(1).reduce((sum, p, i) => {
                    const q = points[i]!;
                    return sum + Math.hypot(p.x - q.x, p.y - q.y);
                }, 0);
                if (behind < best.behind || (length > 0 && span < length)) {
                    best = { geometry, behind };
                    length = span;
                }
            }
        }
    }
    return best;
}

/** Number of pairs of lines that cross, those that share a card left out. */
function countCrossings(edges: readonly MapEdge[]): number {
    const lines = edges.map(({ geometry }) =>
        [0, 0.2, 0.4, 0.6, 0.8, 1].map((t): Point => {
            const { x, y } = pointAt(geometry, t);
            return [x, y];
        }),
    );
    let count = 0;
    lines.forEach((a, i) => {
        for (const b of lines.slice(i + 1)) {
            const crossed = a.slice(1).some((a1, k) => b.slice(1).some((b1, l) => crosses(a[k]!, a1, b[l]!, b1)));
            if (crossed) count++;
        }
    });
    return count;
}

// ── The map ──────────────────────────────────────────────────────────────────

interface Grid {
    lines: Line[];
    columns: number;
    periods: { from: number; to: number }[];
    /** Taken off the score of every map drawn from it. */
    handicap?: number;
}

/** The grid in pixels at `scale`; `null` when it does not fit `canvas` with the least gaps. */
function draw(
    grid: Grid,
    links: readonly MapLink[],
    canvas: Size,
    scale: number,
    titleLines: TitleLines,
    overflow = false,
) {
    const { lines, columns, periods } = grid;
    const cardH = CARD_H[titleLines];
    const top = periods.length > 0 ? PERIODS_H : 0;
    const gaps = lines.slice(1).reduce((sum, l) => sum + (l.wrapped ? WRAP_GAP : 1), 0);
    const roomX = canvas.w / scale - 2 * MAP_PADDING - columns * CARD_W;
    const roomY = canvas.h / scale - 2 * MAP_PADDING - top - lines.length * cardH;
    const fit = (room: number, n: number, gap: { min: number; max: number }) =>
        n === 0 ? 0 : Math.max(gap.min, Math.min(gap.max, room / n));
    const [gapX, gapY] = [fit(roomX, columns - 1, GAP_X), fit(roomY, gaps, GAP_Y)];
    if (!overflow && (gapX * (columns - 1) > roomX + 0.01 || gapY * gaps > roomY + 0.01)) return null;

    const cards: Record<string, Box> = {};
    let y = top;
    lines.forEach(({ stops, wrapped }, i) => {
        if (i > 0) y += cardH + gapY * (wrapped ? WRAP_GAP : 1);
        for (const { id, slot } of stops) cards[id] = { x: (slot / 2) * (CARD_W + gapX), y, w: CARD_W, h: cardH };
    });
    const boxes = Object.values(cards);
    // Columns nobody stands in at either side are not part of the map.
    const left = periods.length > 0 ? 0 : Math.min(...boxes.map((b) => b.x));
    for (const box of boxes) box.x -= left;
    const width = Math.max(...boxes.map((b) => b.x + b.w));
    const height = y + cardH;
    let linesBehind = 0;
    const edges: MapEdge[] = links.flatMap(({ from, to }, index) => {
        const [a, b] = [cards[from], cards[to]];
        if (!a || !b) return [];
        const { geometry, behind } = route(
            a,
            b,
            boxes.filter((c) => c !== a && c !== b),
            { w: width, h: height },
            Math.max(gapX, GAP_X.min),
            index,
        );
        linesBehind += behind;
        return [{ index, geometry, label: null }];
    });
    const missing = placeLabels(edges, links, boxes, { w: width, h: height });
    const map: NarrativeMap = {
        cards,
        titleLines,
        edges,
        periods: periods.map((p, i) => ({ ...p, x: i * (CARD_W + gapX) + CARD_W / 2 - left })),
        width,
        height,
        scale: Math.min(MAX_SCALE, canvas.w / (width + 2 * MAP_PADDING), canvas.h / (height + 2 * MAP_PADDING)),
    };
    return { map, flaws: 2 * missing + linesBehind + CROSSING * countCrossings(edges) };
}

/** What giving up the rows of a timeline costs, in the same measure. */
const PACKED = 0.3;
/** What one flaw (a line behind a card, half a missing label) costs, in the same measure. */
const FLAW = 0.06;
/** A crossing in flaws. */
const CROSSING = 0.2;
/** What a map costs that leaves the whole width of the canvas empty. */
const UNUSED_WIDTH = 0.5;
/** What a third line of title is worth. */
const THIRD_LINE = 0.04;

/** The lens laid out for `canvas`. */
export function arrangeLens(lens: NarrativeLens, links: readonly MapLink[], canvas: Size): NarrativeMap {
    const count = Object.keys(lens.coords).length;
    if (count === 0) {
        return { cards: {}, titleLines: 2, edges: [], periods: [], width: CARD_W, height: CARD_H[2], scale: 1 };
    }
    /** The columns to choose from: more than the canvas holds at the smallest scale are not worth arranging. */
    const columnCounts = Array.from({ length: Math.min(MAX_COLUMNS, count) }, (_, i) => i + 1).filter(
        (n) => n === 1 || (n * CARD_W + (n - 1) * GAP_X.min + 2 * MAP_PADDING) * MIN_LEGIBLE_SCALE <= canvas.w,
    );
    const timeline = (packed: boolean): Grid[] =>
        columnCounts.flatMap((columns) => {
            const cut = periodLines(lens.coords, columns, packed);
            return cut ? [{ columns, ...cut, handicap: packed ? PACKED : 0 }] : [];
        });
    if (lens.id === "timeline") {
        const packed = timeline(true);
        return bestMap([...timeline(false), ...packed], links, canvas) ?? tallMap(packed, links, canvas);
    }
    const grids = columnCounts.map((columns): Grid => {
        const lines = wrapRows(lens.coords, columns);
        settle(lines, links, columns);
        return { columns, lines, periods: [] };
    });
    return bestMap(grids, links, canvas) ?? tallMap(grids, links, canvas);
}

/** Too much for the canvas: legible all the same, and taller than it. */
const tallMap = (grids: Grid[], links: readonly MapLink[], canvas: Size): NarrativeMap =>
    draw(grids.at(-1)!, links, canvas, MIN_LEGIBLE_SCALE, 2, true)!.map;

/** Of every grid, card height and scale that fits `canvas`, the one that is largest with the fewest flaws. */
function bestMap(grids: Grid[], links: readonly MapLink[], canvas: Size): NarrativeMap | null {
    let best: { map: NarrativeMap; score: number } | null = null;
    for (const grid of grids) {
        for (const titleLines of [3, 2] as const) {
            const bonus = (titleLines === 3 ? THIRD_LINE : 0) - (grid.handicap ?? 0);
            for (const scale of SCALES) {
                // The scales fall: no later map of this grid can be better either.
                if (best && scale + bonus <= best.score) break;
                const drawn = draw(grid, links, canvas, scale, titleLines);
                if (!drawn) continue;
                const unused = 1 - (drawn.map.width + 2 * MAP_PADDING) / (canvas.w / scale);
                const score = scale + bonus - FLAW * drawn.flaws - UNUSED_WIDTH * Math.max(0, unused);
                if (!best || score > best.score + 1e-9) best = { map: drawn.map, score };
            }
        }
    }
    return best?.map ?? null;
}
