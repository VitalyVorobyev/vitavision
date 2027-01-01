/**
 * What is drawn of a paper's citation lineage: the papers that matter most when there are too many,
 * and of their citations only those that no chain of others already tells.
 */
import type { PaperLineageEdge, PaperLineageGraph, PaperLineageNode } from "./paperLineageGraph.ts";
import type { ScholarlyIndex } from "./scholarlyTypes.ts";

/** Papers in one picture, the focus paper included. */
export const MAX_DRAWN = 30;

export interface LineagePicture {
    nodes: PaperLineageNode[];
    /** The transitive reduction of the citations between the nodes, each of an earlier paper. */
    edges: PaperLineageEdge[];
    /** The other citations between the nodes. */
    implied: PaperLineageEdge[];
}

type Ranks = Readonly<Record<string, Pick<ScholarlyIndex["papers"][string], "primaryPages" | "citedBy">>>;

/**
 * At most `max` papers: the closest first, then those with an Atlas page, then the most cited. The
 * papers before and after the focus paper are ranked apart, and neither side takes more than half
 * of the room while the other still needs it; otherwise a much cited paper would lose its origins.
 */
function choosePapers(nodes: readonly PaperLineageNode[], papers: Ranks, max: number): PaperLineageNode[] {
    if (nodes.length <= max) return [...nodes];
    const hasPage = (n: PaperLineageNode) => Number((papers[n.id]?.primaryPages.length ?? 0) > 0);
    const cited = (n: PaperLineageNode) => papers[n.id]?.citedBy.length ?? 0;
    const side = (role: PaperLineageNode["role"]) =>
        nodes
            .filter((n) => n.role === role)
            .sort(
                (a, b) =>
                    a.distance - b.distance ||
                    hasPage(b) - hasPage(a) ||
                    cited(b) - cited(a) ||
                    a.id.localeCompare(b.id),
            );
    const before = side("ancestor");
    const after = side("descendant");
    const room = max - 1;
    const half = Math.floor(room / 2);
    const ancestors = Math.min(before.length, Math.max(half, room - after.length));
    const kept = new Set([...before.slice(0, ancestors), ...after.slice(0, room - ancestors)]);
    return nodes.filter((n) => n.role === "focus" || kept.has(n));
}

/** The nodes' ranks in time: by year, and within a year a cited paper before the one citing it. */
function rankByTime(nodes: readonly PaperLineageNode[], cites: ReadonlyMap<string, string[]>): Map<string, number> {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const rank = new Map<string, number>();
    const seen = new Set<string>();
    const visit = (id: string) => {
        if (seen.has(id)) return;
        seen.add(id);
        for (const cited of cites.get(id) ?? []) if (byId.get(cited)!.year === byId.get(id)!.year) visit(cited);
        rank.set(id, rank.size);
    };
    for (const { id } of nodes) visit(id);
    return rank;
}

/** Whether citations lead from `from` to `to` by way of another paper. */
function hasChain(from: string, to: string, cites: ReadonlyMap<string, string[]>): boolean {
    const seen = new Set<string>();
    const open = (cites.get(from) ?? []).filter((id) => id !== to);
    for (let at = open.pop(); at !== undefined; at = open.pop()) {
        if (at === to) return true;
        if (seen.has(at)) continue;
        seen.add(at);
        open.push(...(cites.get(at) ?? []));
    }
    return false;
}

/**
 * The citations of an earlier paper that no chain of such citations tells. One of a later paper —
 * a preprint, or one half of two papers that cite each other — would read as running back in time:
 * it is drawn only when nothing else joins the two papers.
 */
function reduce(nodes: readonly PaperLineageNode[], edges: readonly PaperLineageEdge[]) {
    const citesOf = (list: readonly PaperLineageEdge[]) => {
        const cites = new Map<string, string[]>();
        for (const { from, to } of list) cites.set(from, [...(cites.get(from) ?? []), to]);
        return cites;
    };
    const rank = rankByTime(nodes, citesOf(edges));
    const isBackward = (e: PaperLineageEdge) => rank.get(e.from)! < rank.get(e.to)!;
    const forward = edges.filter((e) => !isBackward(e));
    const cites = citesOf(forward);
    const drawn = new Set(forward.filter((e) => !hasChain(e.from, e.to, cites)));

    const group = new Map(nodes.map((n) => [n.id, n.id]));
    const join = ({ from, to }: PaperLineageEdge): boolean => {
        const [a, b] = [group.get(from)!, group.get(to)!];
        if (a === b) return false;
        for (const [id, g] of group) if (g === b) group.set(id, a);
        return true;
    };
    for (const edge of drawn) join(edge);
    for (const edge of edges.filter(isBackward)) if (join(edge)) drawn.add(edge);
    return { edges: edges.filter((e) => drawn.has(e)), implied: edges.filter((e) => !drawn.has(e)) };
}

export function lineagePicture(graph: PaperLineageGraph, papers: Ranks, max = MAX_DRAWN): LineagePicture {
    const nodes = choosePapers(graph.nodes, papers, max);
    const shown = new Set(nodes.map((n) => n.id));
    return {
        nodes,
        ...reduce(
            nodes,
            graph.edges.filter((e) => shown.has(e.from) && shown.has(e.to)),
        ),
    };
}
