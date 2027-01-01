/**
 * Up to k different routes between two nodes of an undirected weighted graph: each is the shortest
 * one around the stops of those before it. Equal ones are told apart by number of steps, then node
 * ids, so the result does not depend on the order the graph was given in.
 */
export interface PathLink<E> {
    a: string;
    b: string;
    /** Positive; the same in both directions. */
    cost: number;
    data: E;
}

export interface PathGraph<E> {
    /** Sorted; a node's index is its rank here. */
    ids: string[];
    index: Map<string, number>;
    /** Per node, one arc per neighbour, by neighbour index. */
    arcs: { to: number; cost: number; data: E }[][];
}

export type PathStep<E> = { from: string; to: string } & E;

export interface Path<E> {
    cost: number;
    /** Both ends included. */
    nodes: string[];
    steps: PathStep<E>[];
}

export type PathResult<E> =
    | { status: "ok"; paths: Path<E>[] }
    | { status: "unknown"; ids: string[] }
    | { status: "same" }
    | { status: "unconnected" };

/**
 * Links between unknown ids and self-links are dropped. Of several links between two nodes the
 * cheapest is kept, and of equally cheap ones the first given.
 */
export function buildPathGraph<E>(ids: Iterable<string>, links: Iterable<PathLink<E>>): PathGraph<E> {
    const sorted = [...new Set(ids)].sort();
    const index = new Map(sorted.map((id, i) => [id, i]));
    const rows = sorted.map(() => new Map<number, { to: number; cost: number; data: E }>());
    for (const { a, b, cost, data } of links) {
        const i = index.get(a);
        const j = index.get(b);
        if (i === undefined || j === undefined || i === j) continue;
        const known = rows[i]!.get(j);
        if (known && known.cost <= cost) continue;
        rows[i]!.set(j, { to: j, cost, data });
        rows[j]!.set(i, { to: i, cost, data });
    }
    return { ids: sorted, index, arcs: rows.map((row) => [...row.values()].sort((x, y) => x.to - y.to)) };
}

// Cost and step count folded into one number: a path has fewer than 1e6 steps.
const HOP = 1e-6;

/** The lexicographically first of the cheapest paths from `source` to `target`, as node indices. */
function dijkstra<E>(
    { arcs }: PathGraph<E>,
    source: number,
    target: number,
    banned: ReadonlySet<number>,
    bannedFirst: ReadonlySet<number>,
): number[] | null {
    // Distances are to the target, so that the walk from the source can choose the smallest id.
    const distance = Array.from({ length: arcs.length }, () => Infinity);
    const heap: [number, number][] = [];
    const push = (d: number, node: number) => {
        let i = heap.push([d, node]) - 1;
        while (i > 0) {
            const parent = (i - 1) >> 1;
            if (heap[parent]![0] <= d) break;
            [heap[i], heap[parent]] = [heap[parent]!, heap[i]!];
            i = parent;
        }
    };
    const pop = (): [number, number] => {
        const top = heap[0]!;
        const last = heap.pop()!;
        if (heap.length > 0) {
            heap[0] = last;
            let i = 0;
            for (;;) {
                let child = 2 * i + 1;
                if (child >= heap.length) break;
                if (child + 1 < heap.length && heap[child + 1]![0] < heap[child]![0]) child += 1;
                if (heap[child]![0] >= heap[i]![0]) break;
                [heap[i], heap[child]] = [heap[child]!, heap[i]!];
                i = child;
            }
        }
        return top;
    };
    const blocked = (from: number, to: number) =>
        banned.has(from) || banned.has(to) || (from === source && bannedFirst.has(to));

    distance[target] = 0;
    push(0, target);
    while (heap.length > 0) {
        const [d, node] = pop();
        if (node === source) break;
        if (d > distance[node]!) continue;
        for (const { to, cost } of arcs[node]!) {
            if (blocked(to, node)) continue;
            const next = d + cost + HOP;
            if (next < distance[to]! - HOP / 2) {
                distance[to] = next;
                push(next, to);
            }
        }
    }
    if (distance[source] === Infinity) return null;

    const path = [source];
    let node = source;
    while (node !== target) {
        const here = distance[node]!;
        const step = arcs[node]!.find(
            ({ to, cost }) => !blocked(node, to) && Math.abs(distance[to]! + cost + HOP - here) < HOP / 2,
        )!;
        node = step.to;
        path.push(node);
    }
    return path;
}

const arcBetween = <E>(graph: PathGraph<E>, from: number, to: number) => graph.arcs[from]!.find((a) => a.to === to)!;

function costOf<E>(graph: PathGraph<E>, nodes: readonly number[]): number {
    let cost = 0;
    for (let i = 1; i < nodes.length; i++) cost += arcBetween(graph, nodes[i - 1]!, nodes[i]!).cost;
    return cost;
}

export interface PathOptions {
    k?: number;
    /** How many more steps than the first path another one may have. */
    extraSteps?: number;
}

/**
 * The shortest path and then, while there is one, the shortest that shares no stop between the two
 * ends with those before it.
 */
export function shortestPaths<E>(
    graph: PathGraph<E>,
    from: string,
    to: string,
    { k = 3, extraSteps = 2 }: PathOptions = {},
): PathResult<E> {
    const source = graph.index.get(from);
    const target = graph.index.get(to);
    if (source === undefined || target === undefined) {
        return { status: "unknown", ids: [...new Set([from, to])].filter((id) => !graph.index.has(id)) };
    }
    if (source === target) return { status: "same" };

    const found: number[][] = [];
    const passed = new Set<number>();
    const direct = new Set<number>();
    while (found.length < k) {
        const next = dijkstra(graph, source, target, passed, direct);
        if (!next || (found[0] && next.length > found[0].length + extraSteps)) break;
        found.push(next);
        for (const stop of next.slice(1, -1)) passed.add(stop);
        if (next.length === 2) direct.add(target);
    }
    if (found.length === 0) return { status: "unconnected" };

    const paths = found.map((nodes): Path<E> => ({
        cost: costOf(graph, nodes),
        nodes: nodes.map((n) => graph.ids[n]!),
        steps: nodes.slice(1).map((n, i): PathStep<E> => ({
            ...arcBetween(graph, nodes[i]!, n).data,
            from: graph.ids[nodes[i]!]!,
            to: graph.ids[n]!,
        })),
    }));
    return { status: "ok", paths };
}
