import type { LabIndexEntry } from "./schema.ts";
import { LAB_GROUPS } from "./labGroups.ts";

/** A code dependency between two libraries: `from` is the library `to` is built on. */
export interface LabEdge {
    from: string;
    to: string;
}

/** The dependency graph of the given labs, from their `builtOn` lists. */
export interface LabGraph {
    /** Every given lab, by slug. */
    labs: ReadonlyMap<string, LabIndexEntry>;
    /** Direct dependencies (`builtOn`), restricted to the given labs. */
    builtOn: ReadonlyMap<string, readonly string[]>;
    /** Direct dependants: the reverse of `builtOn`. */
    usedBy: ReadonlyMap<string, readonly string[]>;
    /** Every edge, dependency first. */
    edges: readonly LabEdge[];
    /** Slugs that take part in at least one edge, in hub order. */
    connected: readonly string[];
    /** Longest path from a root (a lab built on nothing); roots are 0. Connected labs only. */
    layer: ReadonlyMap<string, number>;
}

function hubRank(lab: LabIndexEntry): [number, number, string] {
    const group = LAB_GROUPS.findIndex((g) => g.id === lab.frontmatter.group);
    return [group, lab.frontmatter.order, lab.frontmatter.title];
}

function compareHub(a: LabIndexEntry, b: LabIndexEntry): number {
    const [ga, oa, ta] = hubRank(a);
    const [gb, ob, tb] = hubRank(b);
    return ga - gb || oa - ob || ta.localeCompare(tb);
}

/**
 * Builds the graph. `builtOn` entries naming a lab that is not in `labs` (a draft hidden from
 * this reader, say) are dropped. The data is assumed acyclic — the validator enforces it — but a
 * cycle cannot hang the layering: a node's layer is capped at the node count.
 */
export function buildLabGraph(labs: readonly LabIndexEntry[]): LabGraph {
    const bySlug = new Map(labs.map((lab) => [lab.slug, lab]));
    const builtOn = new Map<string, string[]>();
    const usedBy = new Map<string, string[]>();
    const edges: LabEdge[] = [];
    const sorted = [...labs].sort(compareHub);

    for (const lab of sorted) {
        const deps = (lab.frontmatter.builtOn ?? []).filter((dep) => dep !== lab.slug && bySlug.has(dep));
        builtOn.set(lab.slug, deps);
        for (const dep of deps) {
            edges.push({ from: dep, to: lab.slug });
            const list = usedBy.get(dep) ?? [];
            list.push(lab.slug);
            usedBy.set(dep, list);
        }
    }
    for (const lab of sorted) if (!usedBy.has(lab.slug)) usedBy.set(lab.slug, []);

    const connected = sorted
        .map((lab) => lab.slug)
        .filter((slug) => (builtOn.get(slug)?.length ?? 0) > 0 || (usedBy.get(slug)?.length ?? 0) > 0);

    const layer = new Map<string, number>();
    const limit = connected.length;
    const layerOf = (slug: string, depth: number): number => {
        const known = layer.get(slug);
        if (known !== undefined) return known;
        const deps = builtOn.get(slug) ?? [];
        const value =
            deps.length === 0 || depth >= limit ? 0 : Math.max(...deps.map((dep) => layerOf(dep, depth + 1) + 1));
        layer.set(slug, value);
        return value;
    };
    for (const slug of connected) layerOf(slug, 0);

    return { labs: bySlug, builtOn, usedBy, edges, connected, layer };
}

function closure(start: string, next: ReadonlyMap<string, readonly string[]>): Set<string> {
    const seen = new Set<string>();
    const stack = [...(next.get(start) ?? [])];
    while (stack.length > 0) {
        const slug = stack.pop()!;
        if (seen.has(slug) || slug === start) continue;
        seen.add(slug);
        stack.push(...(next.get(slug) ?? []));
    }
    return seen;
}

/** Every library `slug` stands on, directly or through another. */
export function upstreamOf(graph: LabGraph, slug: string): Set<string> {
    return closure(slug, graph.builtOn);
}

/** Every library built on `slug`, directly or through another. */
export function downstreamOf(graph: LabGraph, slug: string): Set<string> {
    return closure(slug, graph.usedBy);
}

/** What to emphasise when `slug` is focused: itself, its upstream and downstream, and the edges on paths through it. */
export function emphasisOf(graph: LabGraph, slug: string): { nodes: Set<string>; edges: Set<string> } {
    const up = upstreamOf(graph, slug);
    const down = downstreamOf(graph, slug);
    const nodes = new Set([slug, ...up, ...down]);
    const edges = new Set<string>();
    for (const edge of graph.edges) {
        const upstreamEdge = up.has(edge.from) && (edge.to === slug || up.has(edge.to));
        const downstreamEdge = down.has(edge.to) && (edge.from === slug || down.has(edge.from));
        if (upstreamEdge || downstreamEdge) edges.add(edgeKey(edge));
    }
    return { nodes, edges };
}

export function edgeKey(edge: LabEdge): string {
    return `${edge.from}>${edge.to}`;
}

/**
 * Connected labs bucketed by layer, each bucket ordered to keep edges from crossing: layer 0 in
 * hub order, every later layer by the mean centred position of its nodes' dependencies (the
 * barycentre heuristic), ties in hub order.
 */
export function orderLayers(graph: LabGraph): string[][] {
    const depth = Math.max(-1, ...graph.connected.map((slug) => graph.layer.get(slug) ?? 0)) + 1;
    const layers: string[][] = Array.from({ length: depth }, () => []);
    for (const slug of graph.connected) layers[graph.layer.get(slug) ?? 0]!.push(slug);

    const position = new Map<string, number>();
    const place = (layer: string[]) => layer.forEach((slug, i) => position.set(slug, i - (layer.length - 1) / 2));
    const hubIndex = new Map(graph.connected.map((slug, i) => [slug, i]));

    layers.forEach((layer, index) => {
        if (index > 0) {
            const barycentre = (slug: string) => {
                const deps = (graph.builtOn.get(slug) ?? []).map((dep) => position.get(dep) ?? 0);
                return deps.reduce((sum, p) => sum + p, 0) / Math.max(1, deps.length);
            };
            layer.sort((a, b) => barycentre(a) - barycentre(b) || hubIndex.get(a)! - hubIndex.get(b)!);
        }
        place(layer);
    });
    return layers;
}
