/**
 * How two pages, two papers or two people are connected: up to three different routes each, the shortest first. A step's
 * `from` → `to` is the direction of travel; its payload keeps the direction of the underlying fact.
 */
import { atlasEdges, type AtlasEdge } from "./atlasEdges.ts";
import type { ContentGraph } from "./contentGraphTypes.ts";
import type { ScholarlyIndex } from "./scholarlyTypes.ts";
import { buildPathGraph, shortestPaths, type PathLink, type PathResult } from "./shortestPaths.ts";

export type { Path, PathResult, PathStep } from "./shortestPaths.ts";

export const PAGE_PATH_COST = { relation: 1, prerequisite: 1.5 } as const;

export interface PagePathEdge {
    /** As authored: `edge.from` → `edge.type` → `edge.to`. */
    edge: AtlasEdge;
}

export interface PaperPathEdge {
    citing: string;
    cited: string;
}

export interface PersonPathEdge {
    /** The papers the two share, oldest first. */
    paperIds: string[];
}

export function findPagePaths(
    from: string,
    to: string,
    graph: Pick<ContentGraph, "nodes" | "forward">,
): PathResult<PagePathEdge> {
    const links = atlasEdges(graph.forward).map((edge): PathLink<PagePathEdge> => ({
        a: edge.from,
        b: edge.to,
        cost: edge.type === "prerequisite" ? PAGE_PATH_COST.prerequisite : PAGE_PATH_COST.relation,
        data: { edge },
    }));
    return shortestPaths(buildPathGraph(Object.keys(graph.nodes), links), from, to);
}

export function findPaperPaths(
    from: string,
    to: string,
    papers: Readonly<Record<string, Pick<ScholarlyIndex["papers"][string], "cites">>>,
): PathResult<PaperPathEdge> {
    const links = Object.entries(papers).flatMap(([citing, { cites }]) =>
        cites.map((cited): PathLink<PaperPathEdge> => ({ a: citing, b: cited, cost: 1, data: { citing, cited } })),
    );
    return shortestPaths(buildPathGraph(Object.keys(papers), links), from, to);
}

/**
 * Ids are canonical author ids (aliases already resolved). The search runs over people and papers
 * in turn, so that two routes differ in their papers too: the authors of one paper are all linked,
 * and another of them in the same place would tell the reader nothing.
 */
export function findPersonPaths(
    from: string,
    to: string,
    { authors, coauthorPapers }: Pick<ScholarlyIndex, "authors" | "coauthorPapers">,
): PathResult<PersonPathEdge> {
    const paperNode = (id: string) => `paper ${id}`;
    const links = new Map<string, PathLink<object>>();
    for (const [person, row] of Object.entries(coauthorPapers)) {
        for (const id of Object.values(row).flat()) {
            links.set(`${person} ${id}`, { a: person, b: paperNode(id), cost: 0.5, data: {} });
        }
    }
    const nodes = [...Object.keys(authors), ...[...links.values()].map((l) => l.b)];
    // Two co-authors need no second route. A step between people is two here.
    const k = coauthorPapers[from]?.[to] ? 1 : 3;
    const result = shortestPaths(buildPathGraph(nodes, links.values()), from, to, { k, extraSteps: 4 });
    if (result.status !== "ok") return result;
    const paths = result.paths.map(({ cost, nodes: stops }) => {
        const people = stops.filter((_, i) => i % 2 === 0);
        const steps = people.slice(1).map((person, i) => {
            const previous = people[i]!;
            return { from: previous, to: person, paperIds: coauthorPapers[previous]![person]! };
        });
        return { cost, nodes: people, steps };
    });
    return { status: "ok", paths };
}

/** A paper of one person that cites one of the other's, or cites a paper that does. */
export interface CitationLink {
    /** The papers from `from`'s to `to`'s, two or three. */
    paperIds: string[];
    /** `cites`: every paper cites the next one; `citedBy`: every one is cited by it. */
    direction: "cites" | "citedBy";
}

/** The shortest citation chain, of at most two steps, from one of `from` to one of `to`. */
export function findCitationLink(
    from: readonly string[],
    to: readonly string[],
    papers: Readonly<Record<string, Pick<ScholarlyIndex["papers"][string], "cites" | "citedBy">>>,
): CitationLink | null {
    const ends = new Set(to);
    for (const steps of [1, 2]) {
        for (const direction of ["cites", "citedBy"] as const) {
            let chains = from.map((id) => [id]);
            for (let i = 0; i < steps; i++) {
                chains = chains.flatMap((chain) =>
                    (papers[chain.at(-1)!]?.[direction] ?? []).map((next) => [...chain, next]),
                );
            }
            const paperIds = chains.find((chain) => ends.has(chain.at(-1)!));
            if (paperIds) return { paperIds, direction };
        }
    }
    return null;
}
