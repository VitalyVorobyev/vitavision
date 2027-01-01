/** The families of the published Atlas, from the generated files (see familyMap.ts, familyView.ts). */
import { contentGraph } from "../../generated/content-graph.ts";
import { algorithmPages, conceptPages, modelPages } from "../../generated/content-index.ts";
import { atlasFamilies, familyOfPage } from "../../generated/families.ts";
import {
    aggregateFamilies,
    drawnFamilyLinks,
    layoutFamilyMap,
    type FamilyCluster,
    type FamilyLink,
    type FamilyMapData,
    type FamilyMapLayout,
} from "./familyMap.ts";
import { buildFamilyView, type FamilyView, type FamilyViewPage } from "./familyView.ts";

export interface AtlasFamilyMap {
    data: FamilyMapData;
    /** The links the map draws, strongest first. */
    links: FamilyLink[];
    /** Computed on first read; takes on the order of 100 ms. */
    readonly layout: FamilyMapLayout;
    family: (id: string | null) => FamilyCluster | null;
    familyOf: (slug: string) => FamilyCluster | null;
    /** Families joined to `id` by a drawn link. */
    neighbours: (id: string) => Set<string>;
    view: (id: string) => FamilyView | null;
}

let cached: AtlasFamilyMap | null = null;

export function atlasFamilyMap(): AtlasFamilyMap {
    if (cached) return cached;
    const pages: FamilyViewPage[] = (
        [
            ["algorithm", algorithmPages],
            ["model", modelPages],
            ["concept", conceptPages],
        ] as const
    ).flatMap(([kind, entries]) =>
        entries.map(({ slug, frontmatter }) => {
            const { title, year } = frontmatter as { title: string; year?: number };
            return { slug, kind, title, year };
        }),
    );
    const data = aggregateFamilies(atlasFamilies, pages, contentGraph.forward);
    const links = drawnFamilyLinks(data);
    const byId = new Map(data.families.map((f) => [f.id, f]));
    let layout: FamilyMapLayout | null = null;
    const family = (id: string | null) => (id === null ? null : (byId.get(id) ?? null));
    cached = {
        data,
        links,
        get layout() {
            layout ??= layoutFamilyMap(data, links);
            return layout;
        },
        family,
        familyOf: (slug) => family(familyOfPage[slug] ?? null),
        neighbours: (id) => new Set(links.flatMap((l) => (l.a === id ? [l.b] : l.b === id ? [l.a] : []))),
        view: (id) => buildFamilyView(id, atlasFamilies, pages, contentGraph.forward),
    };
    return cached;
}
