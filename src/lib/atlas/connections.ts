/**
 * The connections view's model: a found path as a chain of titled links with a sentence part
 * between every two of them, read in the direction of travel.
 */
import type { NeighborLink } from "./graphNeighbors.ts";
import { edgeDirection } from "./edgeTypes.ts";
import type { CitationLink, PagePathEdge, PaperPathEdge, Path, PathResult, PersonPathEdge } from "./paths.ts";
import type { PapersById } from "./paperRefTypes.ts";
import { normalizeSearchText, searchHaystack } from "./searchText.ts";

/** One end or stop of a path. */
export interface ChainStop {
    id: string;
    title: string;
    href: string;
    /** After the title: a year. */
    meta?: string | undefined;
    /** Kind of an Atlas page. */
    kind?: "algorithm" | "model" | "concept";
}

/** What joins two neighbouring stops: `relation` is read from the upper one. */
export type ChainStep =
    | { kind: "relation"; link: NeighborLink }
    | { kind: "phrase"; phrase: string }
    | { kind: "wrote"; papers: { id: string; title: string }[] };

export interface Chain {
    stops: ChainStop[];
    /** One fewer than `stops`. */
    steps: ChainStep[];
}

export type Connection = { status: "ok"; chains: Chain[] } | { status: "unknown" | "same" | "unconnected" };

export function pageStep({ edge, from }: { from: string } & PagePathEdge): ChainStep {
    const { type, confidence, caution } = edge;
    const link: NeighborLink = {
        type,
        direction: edgeDirection(edge, from),
        ...(confidence === undefined ? {} : { confidence }),
        ...(caution === undefined ? {} : { caution }),
    };
    return { kind: "relation", link };
}

export function paperStep({ citing, from }: { from: string } & PaperPathEdge): ChainStep {
    return { kind: "phrase", phrase: citing === from ? "cites" : "is cited by" };
}

export function personStep({ paperIds }: PersonPathEdge, papers: Readonly<PapersById>): ChainStep {
    return { kind: "wrote", papers: paperIds.map((id) => ({ id, title: papers[id]?.title ?? id })) };
}

/** Two people joined through a citation between their papers: who wrote what, and what cites what. */
export function citationChain(
    { paperIds, direction }: CitationLink,
    from: ChainStop,
    to: ChainStop,
    paper: (id: string) => ChainStop,
): Chain {
    const phrase = direction === "cites" ? "cites" : "is cited by";
    return {
        stops: [from, ...paperIds.map(paper), to],
        steps: [
            { kind: "phrase", phrase: "wrote" },
            ...paperIds.slice(1).map((): ChainStep => ({ kind: "phrase", phrase })),
            { kind: "phrase", phrase: "was written by" },
        ],
    };
}

export function toConnection<E>(
    result: PathResult<E>,
    stop: (id: string) => ChainStop,
    step: (step: Path<E>["steps"][number]) => ChainStep,
): Connection {
    if (result.status !== "ok") return { status: result.status };
    return {
        status: "ok",
        chains: result.paths.map((path) => ({ stops: path.nodes.map(stop), steps: path.steps.map(step) })),
    };
}

/** Papers whose title, authors, year or id have every word of `query`, the most cited first. */
export function searchPapers(
    query: string,
    papers: Readonly<PapersById>,
    citations: Readonly<Record<string, { citedBy: readonly string[] }>>,
    limit = 8,
): string[] {
    const words = normalizeSearchText(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return Object.keys(citations)
        .filter((id) => {
            const paper = papers[id];
            if (!paper) return false;
            const text = searchHaystack([paper.title, ...paper.authors, String(paper.year), id]);
            return words.every((word) => text.includes(word));
        })
        .sort((a, b) => citations[b]!.citedBy.length - citations[a]!.citedBy.length || a.localeCompare(b))
        .slice(0, limit);
}
