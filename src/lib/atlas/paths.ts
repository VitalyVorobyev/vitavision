/**
 * How two pages, two papers or two people are connected: up to three shortest paths each. A step's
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

/** Ids are canonical author ids (aliases already resolved). */
export function findPersonPaths(
    from: string,
    to: string,
    scholarly: Pick<ScholarlyIndex, "authors" | "coauthorPapers">,
): PathResult<PersonPathEdge> {
    const links: PathLink<PersonPathEdge>[] = [];
    for (const [a, row] of Object.entries(scholarly.coauthorPapers)) {
        for (const [b, paperIds] of Object.entries(row)) {
            if (a < b) links.push({ a, b, cost: 1, data: { paperIds } });
        }
    }
    // The authors of one paper are all linked, so most other ways between two people go around it.
    return shortestPaths(buildPathGraph(Object.keys(scholarly.authors), links), from, to, { skipDetours: true });
}
