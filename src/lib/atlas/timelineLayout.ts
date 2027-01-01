/**
 * A time-axis layout: one column per year that has a node (empty spans collapse), foundations and
 * undated nodes in a leading column, and lanes chosen so that linked boxes sit near each other.
 * Deterministic and independent of the input order.
 */
export interface TimelineNode {
    id: string;
    title: string;
    year?: number | undefined;
    kind: string;
    /** Puts the node in the leading column whatever its year. Concepts always are. */
    foundation?: boolean | undefined;
}

export interface TimelineEdge {
    from: string;
    to: string;
    type: string;
}

export interface TimelineOptions {
    /** Size of every labelled box. */
    nodeWidth: number;
    nodeHeight: number;
    /** Between neighbouring columns. Default 24. */
    columnGap?: number;
    /** Between lanes. Default 12. */
    rowGap?: number;
    /** Extra space where years without nodes were left out, and after the leading column. Default 24. */
    breakGap?: number;
}

/** `x`, `y` are the box's top-left corner. */
export interface PlacedTimelineNode {
    id: string;
    x: number;
    y: number;
    lane: number;
}

export interface TimelineTick {
    year: number;
    /** Centre of the year's column. */
    x: number;
    /** One or more years are skipped just before this one. */
    gapBefore: boolean;
}

export interface TimelineLayout {
    width: number;
    height: number;
    /** By column, then lane. */
    nodes: PlacedTimelineNode[];
    ticks: TimelineTick[];
    /** The leading column, or `null` when every node is dated and none is a foundation. */
    foundation: { x: number; width: number } | null;
}

const isFoundation = (n: TimelineNode) => n.foundation === true || n.kind === "concept" || n.year === undefined;

const byYearThenTitle = (a: TimelineNode, b: TimelineNode) =>
    (a.year ?? -Infinity) - (b.year ?? -Infinity) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id);

/** Distinct lanes in `[0, count)` for nodes sorted by `desired`, minimising the squared distance. */
function assignLanes(desired: readonly number[], count: number): number[] {
    const n = desired.length;
    // cost[i][l]: best cost with node i in lane l; from[i][l]: the lane of node i − 1 that gave it.
    const cost = desired.map(() => Array.from({ length: count }, () => Infinity));
    const from = desired.map(() => Array.from({ length: count }, () => -1));
    for (let i = 0; i < n; i++) {
        let best = i === 0 ? 0 : Infinity;
        let bestLane = -1;
        for (let l = 0; l < count; l++) {
            if (i > 0 && l > 0 && cost[i - 1]![l - 1]! < best) {
                best = cost[i - 1]![l - 1]!;
                bestLane = l - 1;
            }
            cost[i]![l] = best + (l - desired[i]!) ** 2;
            from[i]![l] = bestLane;
        }
    }
    const lanes = Array.from({ length: n }, () => 0);
    let lane = cost[n - 1]!.indexOf(Math.min(...cost[n - 1]!));
    for (let i = n - 1; i >= 0; i--) {
        lanes[i] = lane;
        lane = from[i]![lane]!;
    }
    return lanes;
}

/** Total lane distance of the links, plus a penalty for each box a straight link would run through. */
function laneCost(
    links: readonly [number, number][],
    column: readonly number[],
    lane: readonly number[],
    occupied: readonly ReadonlySet<number>[],
): number {
    let total = 0;
    for (const [a, b] of links) {
        const [p, q] = column[a]! <= column[b]! ? [a, b] : [b, a];
        const rise = lane[q]! - lane[p]!;
        total += Math.abs(rise);
        const span = column[q]! - column[p]!;
        for (let c = column[p]! + 1; c < column[q]!; c++) {
            const at = lane[p]! + (rise * (c - column[p]!)) / span;
            const nearest = Math.round(at);
            if (Math.abs(at - nearest) < 0.5 && occupied[c]!.has(nearest)) total += 2;
        }
    }
    return total;
}

const SWEEPS = 12;

/** Lanes by repeated barycentre sweeps over the columns; the cheapest pass wins. */
function chooseLanes(columns: readonly number[][], column: number[], links: [number, number][]): number[] {
    const n = column.length;
    const tallest = Math.max(...columns.map((c) => c.length));
    // A little room beyond the tallest column, so that a long chain can run past a full one.
    const count = Math.max(tallest, Math.min(tallest + 2, Math.ceil(Math.sqrt(n))));
    const neighbours = column.map((): number[] => []);
    for (const [a, b] of links) {
        neighbours[a]!.push(b);
        neighbours[b]!.push(a);
    }
    const lane = column.map(() => 0);
    const placed = column.map(() => false);
    for (const members of columns) {
        members.forEach((m, i) => {
            lane[m] = Math.floor((count - members.length) / 2) + i;
        });
    }

    let best = lane.slice();
    let bestCost = Infinity;
    for (let sweep = 0; sweep < SWEEPS; sweep++) {
        for (let k = 0; k < columns.length; k++) {
            const members = columns[sweep % 2 === 0 ? k : columns.length - 1 - k]!;
            const wanted = members.map((m) => {
                // The first pass has only one side placed; later ones use every neighbour.
                const near = neighbours[m]!.filter((o) => sweep > 0 || placed[o]);
                const mean = near.length > 0 ? near.reduce((sum, o) => sum + lane[o]!, 0) / near.length : lane[m]!;
                return { m, mean };
            });
            wanted.sort((a, b) => a.mean - b.mean || lane[a.m]! - lane[b.m]! || a.m - b.m);
            const lanes = assignLanes(
                wanted.map((w) => w.mean),
                count,
            );
            wanted.forEach(({ m }, i) => {
                lane[m] = lanes[i]!;
                placed[m] = true;
            });
        }
        const occupied = columns.map((members) => new Set(members.map((m) => lane[m]!)));
        const cost = laneCost(links, column, lane, occupied);
        if (cost < bestCost) {
            bestCost = cost;
            best = lane.slice();
        }
    }
    const lowest = Math.min(...best);
    return best.map((l) => l - lowest);
}

export function layoutTimeline(
    nodes: readonly TimelineNode[],
    edges: readonly TimelineEdge[],
    { nodeWidth, nodeHeight, columnGap = 24, rowGap = 12, breakGap = 24 }: TimelineOptions,
): TimelineLayout {
    if (nodes.length === 0) return { width: 0, height: 0, nodes: [], ticks: [], foundation: null };
    const sorted = [...nodes].sort(byYearThenTitle);
    const leading = sorted.filter(isFoundation);
    const dated = sorted.filter((n) => !isFoundation(n));
    const years = [...new Set(dated.map((n) => n.year!))];

    const columnX: number[] = [];
    const ticks: TimelineTick[] = [];
    let x = 0;
    if (leading.length > 0) {
        columnX.push(0);
        x = nodeWidth + columnGap + breakGap;
    }
    years.forEach((year, i) => {
        const gapBefore = i > 0 && year - years[i - 1]! > 1;
        if (gapBefore) x += breakGap;
        columnX.push(x);
        ticks.push({ year, x: x + nodeWidth / 2, gapBefore });
        x += nodeWidth + columnGap;
    });

    const offset = leading.length > 0 ? 1 : 0;
    const ordered = [...leading, ...dated];
    const column = ordered.map((n) => (isFoundation(n) ? 0 : offset + years.indexOf(n.year!)));
    const columns = columnX.map((_, c) => ordered.flatMap((__, i) => (column[i] === c ? [i] : [])));

    const index = new Map(ordered.map((n, i) => [n.id, i]));
    const seen = new Set<string>();
    const links = edges.flatMap((e): [number, number][] => {
        const a = index.get(e.from);
        const b = index.get(e.to);
        if (a === undefined || b === undefined || a === b) return [];
        const pair: [number, number] = a < b ? [a, b] : [b, a];
        const key = pair.join();
        if (seen.has(key)) return [];
        seen.add(key);
        return [pair];
    });
    links.sort((p, q) => p[0] - q[0] || p[1] - q[1]);

    const lane = chooseLanes(columns, column, links);
    const placed = ordered.map((n, i) => ({
        id: n.id,
        x: columnX[column[i]!]!,
        y: lane[i]! * (nodeHeight + rowGap),
        lane: lane[i]!,
    }));
    placed.sort((a, b) => a.x - b.x || a.lane - b.lane);
    return {
        width: columnX.at(-1)! + nodeWidth,
        height: Math.max(...lane) * (nodeHeight + rowGap) + nodeHeight,
        nodes: placed,
        ticks,
        foundation: leading.length > 0 ? { x: 0, width: nodeWidth } : null,
    };
}
