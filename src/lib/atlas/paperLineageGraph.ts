/** The citation lineage around one paper, as nodes and edges for `layoutTimeline`. */
import type { PapersById } from "./paperRefTypes.ts";
import type { ScholarlyIndex } from "./scholarlyTypes.ts";

export type LineageRole = "focus" | "ancestor" | "descendant";

export interface PaperLineageNode {
    id: string;
    title: string;
    year?: number;
    kind: "paper";
    /** An ancestor is cited by the focus paper, directly or not; a descendant cites it. */
    role: LineageRole;
    /** Citation steps from the focus paper. */
    distance: number;
}

export interface PaperLineageEdge {
    /** The citing paper. */
    from: string;
    /** The cited paper. */
    to: string;
    type: "cites";
}

export interface PaperLineageGraph {
    /** By year, then id. */
    nodes: PaperLineageNode[];
    /** Every citation between two of the nodes. */
    edges: PaperLineageEdge[];
}

type Citations = Readonly<Record<string, Pick<ScholarlyIndex["papers"][string], "cites" | "citedBy">>>;

/** `null` for a paper the scholarly index does not have. */
export function paperLineageGraph(
    paperId: string,
    steps: number,
    citations: Citations,
    papers: Readonly<PapersById>,
): PaperLineageGraph | null {
    if (!Object.hasOwn(citations, paperId)) return null;
    const found = new Map<string, { role: LineageRole; distance: number }>([[paperId, { role: "focus", distance: 0 }]]);
    const walk = (role: LineageRole, field: "cites" | "citedBy") => {
        let frontier = [paperId];
        for (let distance = 1; distance <= steps && frontier.length > 0; distance++) {
            const next: string[] = [];
            for (const id of frontier) {
                for (const other of citations[id]?.[field] ?? []) {
                    if (found.has(other) || !Object.hasOwn(citations, other)) continue;
                    found.set(other, { role, distance });
                    next.push(other);
                }
            }
            frontier = next;
        }
    };
    walk("ancestor", "cites");
    walk("descendant", "citedBy");

    const nodes = [...found].map(([id, { role, distance }]): PaperLineageNode => {
        const paper = papers[id];
        const year = paper?.year;
        return {
            id,
            title: paper?.title ?? id,
            ...(year === undefined ? {} : { year }),
            kind: "paper",
            role,
            distance,
        };
    });
    nodes.sort((a, b) => (a.year ?? 0) - (b.year ?? 0) || a.id.localeCompare(b.id));
    const edges = nodes.flatMap(({ id }) =>
        (citations[id]?.cites ?? [])
            .filter((cited) => found.has(cited))
            .map((cited): PaperLineageEdge => ({ from: id, to: cited, type: "cites" })),
    );
    return { nodes, edges };
}
