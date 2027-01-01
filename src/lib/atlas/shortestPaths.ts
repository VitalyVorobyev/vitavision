/**
 * Up to k shortest simple paths in an undirected weighted graph (Yen over Dijkstra). Paths are
 * ordered by cost, then number of steps, then node ids, so the result does not depend on the order
 * the graph was given in.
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

function compareNodes(a: readonly number[], b: readonly number[]): number {
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
    return a.length - b.length;
}

/** Whether two stops that are not neighbours on the path are linked: a shorter way was there. */
function hasDetour<E>({ arcs }: PathGraph<E>, nodes: readonly number[]): boolean {
    return nodes.some((node, i) => {
        const later = new Set(nodes.slice(i + 2));
        return arcs[node]!.some(({ to }) => later.has(to));
    });
}

/** Paths looked at before giving up on finding k without a detour. */
const MAX_TRIED = 24;

export interface PathOptions {
    k?: number;
    /** Leave out a path through two linked stops that goes around by a third. */
    skipDetours?: boolean;
}

export function shortestPaths<E>(
    graph: PathGraph<E>,
    from: string,
    to: string,
    { k = 3, skipDetours = false }: PathOptions = {},
): PathResult<E> {
    const source = graph.index.get(from);
    const target = graph.index.get(to);
    if (source === undefined || target === undefined) {
        return { status: "unknown", ids: [...new Set([from, to])].filter((id) => !graph.index.has(id)) };
    }
    if (source === target) return { status: "same" };
    const first = dijkstra(graph, source, target, new Set(), new Set());
    if (!first) return { status: "unconnected" };

    const found = [first];
    const kept = () => (skipDetours ? found.filter((nodes) => !hasDetour(graph, nodes)) : found);
    const candidates = new Map<string, { nodes: number[]; cost: number }>();
    while (kept().length < k && found.length < MAX_TRIED) {
        const previous = found[found.length - 1]!;
        for (let i = 0; i < previous.length - 1; i++) {
            const root = previous.slice(0, i + 1);
            const taken = new Set(
                found.filter((p) => compareNodes(p.slice(0, i + 1), root) === 0).map((p) => p[i + 1]!),
            );
            const spur = dijkstra(graph, previous[i]!, target, new Set(root.slice(0, i)), taken);
            if (!spur) continue;
            const nodes = [...root.slice(0, i), ...spur];
            candidates.set(nodes.join(), { nodes, cost: costOf(graph, nodes) });
        }
        const next = [...candidates.values()].sort(
            (x, y) => x.cost - y.cost || x.nodes.length - y.nodes.length || compareNodes(x.nodes, y.nodes),
        )[0];
        if (!next) break;
        candidates.delete(next.nodes.join());
        found.push(next.nodes);
    }

    const paths = kept().map((nodes): Path<E> => ({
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
