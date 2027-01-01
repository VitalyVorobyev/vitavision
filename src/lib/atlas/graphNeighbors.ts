import { contentGraph } from "../../generated/content-graph";
import { atlasEdges } from "./atlasEdges.ts";
import { edgeDirection, type EdgeDirection, type EdgeType } from "./edgeTypes.ts";
import type { TypedRelation } from "./contentGraphTypes.ts";

/**
 * Returns the short display title for a page: the text before ':' or '–',
 * or the first two words if neither delimiter is present.
 */
export function shortTitle(title: string): string {
    // Split on colon or en-dash
    const colonIdx = title.indexOf(":");
    const dashIdx = title.indexOf("–"); // en-dash
    const splitIdx =
        colonIdx >= 0 && dashIdx >= 0
            ? Math.min(colonIdx, dashIdx)
            : colonIdx >= 0
              ? colonIdx
              : dashIdx >= 0
                ? dashIdx
                : -1;

    if (splitIdx > 0) {
        return title.slice(0, splitIdx).trim();
    }

    // Fall back to first two words
    const words = title.trim().split(/\s+/);
    return words.slice(0, 2).join(" ");
}

/** One edge between a page and its neighbour, read from the page. */
export interface NeighborLink {
    type: EdgeType;
    direction: EdgeDirection;
    /** Absent on a prerequisite. */
    confidence?: TypedRelation["confidence"];
    caution?: string;
}

export interface Neighbor {
    slug: string;
    /** Every edge between the two pages, the most telling first (`NEIGHBOR_GROUPS`). */
    links: NeighborLink[];
}

export type NeighborLane = "west" | "east" | "north" | "south";

/** How a neighbour can stand to a page, the most telling first, with its side on the canvas. */
export const NEIGHBOR_GROUPS: readonly { type: EdgeType; direction: EdgeDirection; lane: NeighborLane }[] = [
    { type: "learned_alternative_of", direction: "in", lane: "south" },
    { type: "learned_alternative_of", direction: "out", lane: "south" },
    { type: "generalized_by", direction: "out", lane: "east" },
    { type: "generalized_by", direction: "in", lane: "west" },
    { type: "extended_by", direction: "out", lane: "east" },
    { type: "extended_by", direction: "in", lane: "west" },
    { type: "alternative_formulation_of", direction: "out", lane: "north" },
    { type: "parallel_foundation_with", direction: "out", lane: "north" },
    { type: "compared_with", direction: "out", lane: "north" },
    { type: "feeds_into", direction: "out", lane: "east" },
    { type: "feeds_into", direction: "in", lane: "west" },
    { type: "prerequisite", direction: "out", lane: "west" },
    { type: "prerequisite", direction: "in", lane: "east" },
];

/** A symmetric type reads the same from both ends, so it has one group, `out`. */
const ONE_SIDED = new Set(
    NEIGHBOR_GROUPS.filter((g) => !NEIGHBOR_GROUPS.some((o) => o.type === g.type && o.direction === "in")).map(
        (g) => g.type,
    ),
);

export const groupIndex = ({ type, direction }: Pick<NeighborLink, "type" | "direction">) =>
    NEIGHBOR_GROUPS.findIndex((g) => g.type === type && g.direction === direction);

let cached: Map<string, Map<string, NeighborLink[]>> | null = null;

function neighborIndex(): Map<string, Map<string, NeighborLink[]>> {
    if (cached) return cached;
    const index = new Map(
        Object.keys(contentGraph.nodes).map((slug) => [slug, new Map<string, NeighborLink[]>()] as const),
    );
    for (const edge of atlasEdges(contentGraph.forward)) {
        const { from, to, type, confidence, caution } = edge;
        if (from === to || !index.has(from) || !index.has(to)) continue;
        for (const [page, other] of [
            [from, to],
            [to, from],
        ] as const) {
            const row = index.get(page)!;
            const links = row.get(other) ?? [];
            links.push({
                type,
                direction: ONE_SIDED.has(type) ? "out" : edgeDirection(edge, page),
                ...(confidence === undefined ? {} : { confidence }),
                ...(caution === undefined ? {} : { caution }),
            });
            row.set(other, links);
        }
    }
    for (const row of index.values())
        for (const links of row.values()) links.sort((a, b) => groupIndex(a) - groupIndex(b));
    cached = index;
    return index;
}

/** The published pages with an edge to `slug`, each once; `null` for a slug the graph does not have. */
export function getNeighbors(slug: string): Neighbor[] | null {
    const row = neighborIndex().get(slug);
    return row ? [...row].map(([other, links]) => ({ slug: other, links })) : null;
}

/** The neighbours under the first relation that is not in `hidden`; empty groups are left out. */
export interface NeighborGroup {
    type: EdgeType;
    direction: EdgeDirection;
    lane: NeighborLane;
    /** `links` without the hidden types. */
    neighbors: Neighbor[];
}

export function groupNeighbors(
    neighbors: readonly Neighbor[],
    hidden: ReadonlySet<EdgeType> = new Set(),
): NeighborGroup[] {
    const groups = NEIGHBOR_GROUPS.map((group): NeighborGroup => ({ ...group, neighbors: [] }));
    for (const { slug, links } of neighbors) {
        const shown = links.filter((link) => !hidden.has(link.type));
        if (shown[0]) groups[groupIndex(shown[0])]!.neighbors.push({ slug, links: shown });
    }
    return groups.filter((group) => group.neighbors.length > 0);
}
