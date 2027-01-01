/** Narratives that share stops with another one. No React, no DOM. */
import type { NarrativeTrail } from "./narrativeTrail.ts";

export interface RelatedNarrative {
    slug: string;
    title: string;
    /** The shared pages, in the order of the narrative being read. */
    shared: { slug: string; title: string }[];
}

/**
 * The narratives with the most pages in common with `slug`, at most `limit`. Equal numbers: first
 * the one with the larger share of its own pages in common, then by title. Paper and question stops
 * are not on a trail, so they are not counted.
 */
export function relatedNarratives(
    slug: string,
    trails: Readonly<Record<string, NarrativeTrail>>,
    limit = 5,
): RelatedNarrative[] {
    const own = Object.hasOwn(trails, slug) ? trails[slug]!.pages : [];
    return Object.entries(trails)
        .filter(([other]) => other !== slug)
        .map(([other, trail]) => {
            const theirs = new Set(trail.pages.map((p) => p.slug));
            const shared = own.filter((p) => theirs.has(p.slug)).map((p) => ({ slug: p.slug, title: p.title }));
            return { slug: other, title: trail.title, shared, share: shared.length / theirs.size };
        })
        .filter((n) => n.shared.length > 0)
        .sort((a, b) => b.shared.length - a.shared.length || b.share - a.share || a.title.localeCompare(b.title))
        .slice(0, limit)
        .map(({ share: _, ...related }) => related);
}
