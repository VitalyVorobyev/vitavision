/**
 * One method family: its pages with the typed edges among them (ready for `layoutTimeline`), and
 * its links to other families' pages.
 */
import { atlasEdges, type AtlasEdge, type EdgeSource } from "./atlasEdges.ts";
import { byTitle, type ClusterPageKind } from "./clusterMap.ts";
import type { TypedRelation } from "./contentGraphTypes.ts";
import type { FamilyInput } from "./familyMap.ts";

export interface FamilyViewPage {
    slug: string;
    title: string;
    kind: ClusterPageKind;
    year?: number | undefined;
}

export interface FamilyViewNode {
    id: string;
    title: string;
    kind: ClusterPageKind;
    year?: number;
}

/** An edge leaving the family; `from` → `to` stays as authored. */
export interface FamilyExternalLink extends AtlasEdge {
    /** The end inside this family. */
    page: string;
    /** The end in the other family. */
    other: string;
}

export interface FamilyExternalGroup {
    familyId: string;
    label: string;
    count: number;
    /** Prerequisites last; then by inside page, then other page. */
    links: FamilyExternalLink[];
}

export interface FamilyView {
    id: string;
    label: string;
    domain: string;
    /** By year (undated first), then title. */
    nodes: FamilyViewNode[];
    /** Between two pages of the family. */
    edges: AtlasEdge[];
    /** Most links first, ties in file order. */
    external: FamilyExternalGroup[];
}

const byEnds = (a: { from: string; to: string; type: string }, b: { from: string; to: string; type: string }) =>
    a.from.localeCompare(b.from) || a.to.localeCompare(b.to) || a.type.localeCompare(b.type);

export function buildFamilyView(
    familyId: string,
    families: readonly FamilyInput[],
    pages: readonly FamilyViewPage[],
    forward: Readonly<Record<string, EdgeSource<TypedRelation>>>,
): FamilyView | null {
    const family = families.find((f) => f.id === familyId);
    if (!family) return null;
    const bySlug = new Map(pages.map((p) => [p.slug, p]));
    const familyOf = new Map(families.flatMap((f) => f.pages.map((slug) => [slug, f.id] as const)));

    const nodes = family.pages
        .flatMap((slug): FamilyViewNode[] => {
            const page = bySlug.get(slug);
            if (!page) return [];
            const { title, kind, year } = page;
            return [{ id: slug, title, kind, ...(year === undefined ? {} : { year }) }];
        })
        .sort((a, b) => (a.year ?? -Infinity) - (b.year ?? -Infinity) || byTitle(a, b));

    const edges: AtlasEdge[] = [];
    const outward = new Map<string, FamilyExternalLink[]>();
    for (const edge of atlasEdges(forward)) {
        if (!bySlug.has(edge.from) || !bySlug.has(edge.to)) continue;
        const a = familyOf.get(edge.from);
        const b = familyOf.get(edge.to);
        if (a === familyId && b === familyId) {
            edges.push(edge);
            continue;
        }
        const otherFamily = a === familyId ? b : b === familyId ? a : undefined;
        if (otherFamily === undefined) continue;
        const [page, other] = a === familyId ? [edge.from, edge.to] : [edge.to, edge.from];
        const links = outward.get(otherFamily) ?? [];
        links.push({ ...edge, page, other });
        outward.set(otherFamily, links);
    }

    const external = families.flatMap((f): FamilyExternalGroup[] => {
        const links = outward.get(f.id);
        if (!links) return [];
        links.sort(
            (x, y) =>
                Number(x.type === "prerequisite") - Number(y.type === "prerequisite") ||
                x.page.localeCompare(y.page) ||
                x.other.localeCompare(y.other) ||
                byEnds(x, y),
        );
        return [{ familyId: f.id, label: f.label, count: links.length, links }];
    });
    external.sort((a, b) => b.count - a.count);

    const { id, label, domain } = family;
    return { id, label, domain, nodes, edges: edges.sort(byEnds), external };
}
