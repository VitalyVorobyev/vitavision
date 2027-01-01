/**
 * The Atlas as one cluster per method family (`content/families.yaml`): page counts by kind, the
 * links between families, which of them the map draws, and (`familyLayout.ts`) their positions.
 *
 * Pure. Edges follow `atlasEdges.ts`: authored once, undirected for the map.
 */
import { atlasEdges, type EdgeSource } from "./atlasEdges.ts";
import {
    byTitle,
    linkCounter,
    strongLinks,
    type ClusterLink,
    type ClusterPage,
    type ClusterPageKind,
} from "./clusterMap.ts";
import type { RelationType, TypedRelation } from "./contentGraphTypes.ts";

export * from "./familyLayout.ts";

export interface FamilyInput {
    id: string;
    label: string;
    domain: string;
    pages: readonly string[];
}

export type FamilyPage = ClusterPage;

export interface FamilyCluster {
    id: string;
    label: string;
    domain: string;
    total: number;
    byKind: Record<ClusterPageKind, number>;
    /** Sorted by title. */
    pages: FamilyPage[];
    /** Edges between two pages of this family. */
    within: number;
}

/** An unordered family pair, `a` before `b` in file order. */
export interface FamilyLink extends ClusterLink {
    /** The typed relations among `relations`, by type. */
    byType: Partial<Record<RelationType, number>>;
}

export interface FamilyMapData {
    /** In file order. */
    families: FamilyCluster[];
    /** Every pair with at least one crossing edge, strongest first. */
    links: FamilyLink[];
    within: number;
    across: number;
}

export function aggregateFamilies(
    families: readonly FamilyInput[],
    pages: readonly FamilyPage[],
    forward: Readonly<Record<string, EdgeSource<TypedRelation>>>,
): FamilyMapData {
    const bySlug = new Map(pages.map((p) => [p.slug, p]));
    const familyOf = new Map<string, string>();
    const clusters = families.map((family): FamilyCluster => {
        const own = family.pages.flatMap((slug) => {
            const page = bySlug.get(slug);
            return page ? [{ slug, title: page.title, kind: page.kind }] : [];
        });
        const byKind = { algorithm: 0, model: 0, concept: 0 };
        for (const page of own) {
            byKind[page.kind] += 1;
            familyOf.set(page.slug, family.id);
        }
        const { id, label, domain } = family;
        return { id, label, domain, total: own.length, byKind, pages: own.sort(byTitle), within: 0 };
    });

    const counter = linkCounter(familyOf, new Map(families.map((f, i) => [f.id, i])));
    const types = new Map<ClusterLink, Partial<Record<RelationType, number>>>();
    for (const { from, to, type } of atlasEdges(forward)) {
        if (type === "prerequisite") {
            counter.add(from, to, "prerequisites");
            continue;
        }
        const link = counter.add(from, to, "relations");
        if (!link) continue;
        const byType = types.get(link) ?? {};
        byType[type] = (byType[type] ?? 0) + 1;
        types.set(link, byType);
    }

    let within = 0;
    for (const cluster of clusters) {
        cluster.within = counter.within.get(cluster.id) ?? 0;
        within += cluster.within;
    }
    const links = counter.links().map((link) => ({ ...link, byType: types.get(link) ?? {} }));
    return { families: clusters, links, within, across: counter.across() };
}

/** Every pair at or above the median pair count, plus each family's strongest. Strongest first. */
export function drawnFamilyLinks(data: Pick<FamilyMapData, "families" | "links">): FamilyLink[] {
    return strongLinks(
        data.families.map((f) => f.id),
        data.links,
    );
}
