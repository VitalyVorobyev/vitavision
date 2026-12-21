import { labPages } from "../../generated/content-index.ts";
import type { LabIndexEntry } from "./schema.ts";

/** A library listed on an Atlas page because the library's page lists that Atlas page. */
export interface AtlasLab {
    slug: string;
    title: string;
    href: string;
}

/** Atlas slug → the published labs whose `relatedAtlas` names it, in the order the labs are given. */
export function buildAtlasLabIndex(labs: readonly LabIndexEntry[]): Map<string, AtlasLab[]> {
    const index = new Map<string, AtlasLab[]>();
    for (const lab of labs) {
        if (lab.frontmatter.draft) continue;
        for (const atlasSlug of new Set(lab.frontmatter.relatedAtlas ?? [])) {
            const list = index.get(atlasSlug) ?? [];
            list.push({ slug: lab.slug, title: lab.frontmatter.title, href: `/labs/${lab.slug}` });
            index.set(atlasSlug, list);
        }
    }
    return index;
}

let cached: Map<string, AtlasLab[]> | null = null;

/** The libraries to show on the Atlas page `slug`; empty when none lists it. */
export function labsForAtlasPage(slug: string): AtlasLab[] {
    cached ??= buildAtlasLabIndex(labPages);
    return cached.get(slug) ?? [];
}
