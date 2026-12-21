// atlasDomainMap.ts — the domain map of the published Atlas, computed once from the generated
// index and content graph (see domainMap.ts for the rules).

import { contentGraph } from "../../generated/content-graph.ts";
import { algorithmPages, conceptPages, modelPages } from "../../generated/content-index.ts";
import { aggregateDomains, drawnLinks, layoutDomainMap } from "./domainMap.ts";
import type { DomainCluster, DomainLink, DomainMapData, DomainMapLayout, DomainPageInput } from "./domainMap.ts";

export interface AtlasDomainMap {
    data: DomainMapData;
    /** The links the map draws, strongest first. */
    links: DomainLink[];
    /** Computed on first read (only the wide-screen map needs it). */
    readonly layout: DomainMapLayout;
    cluster: (domain: string | null) => DomainCluster | null;
    /** Domains joined to `domain` by a drawn link. */
    neighbours: (domain: string) => Set<string>;
}

let cached: AtlasDomainMap | null = null;

export function atlasDomainMap(): AtlasDomainMap {
    if (cached) return cached;
    const pages: DomainPageInput[] = [
        ...algorithmPages.map((p) => ({ slug: p.slug, kind: "algorithm" as const, frontmatter: p.frontmatter })),
        ...modelPages.map((p) => ({ slug: p.slug, kind: "model" as const, frontmatter: p.frontmatter })),
        ...conceptPages.map((p) => ({ slug: p.slug, kind: "concept" as const, frontmatter: p.frontmatter })),
    ];
    const data = aggregateDomains(pages, contentGraph.forward);
    const links = drawnLinks(data);
    const byDomain = new Map(data.clusters.map((c) => [c.domain, c]));
    const adjacency = new Map<string, Set<string>>();
    for (const { a, b } of links) {
        adjacency.set(a, (adjacency.get(a) ?? new Set()).add(b));
        adjacency.set(b, (adjacency.get(b) ?? new Set()).add(a));
    }
    let layout: DomainMapLayout | null = null;
    cached = {
        data,
        links,
        get layout() {
            layout ??= layoutDomainMap(data, links);
            return layout;
        },
        cluster: (domain) => (domain === null ? null : (byDomain.get(domain) ?? null)),
        neighbours: (domain) => adjacency.get(domain) ?? new Set(),
    };
    return cached;
}
