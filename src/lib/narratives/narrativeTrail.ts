// A narrative's reading path through its Atlas pages, and where a given page sits on it.
//
// The build (scripts/narrative-build.ts `buildNarrativeTrails`) emits one trail per published
// narrative into src/generated/narrative-refs.ts. An Atlas page opened with `?narrative=<slug>`
// resolves its position here to render the reading strip (previous / next page, back to the
// narrative at this page's step). No React, no DOM.

/** The query parameter that carries the narrative a reader arrived from. */
export const NARRATIVE_PARAM = "narrative";

export interface NarrativeTrailPage {
    slug: string;
    title: string;
    /** 1-based walkthrough step that first focuses this page; `null` when no step does. */
    step: number | null;
}

export interface NarrativeTrail {
    title: string;
    /** Page nodes in walkthrough order; paper and question nodes are not on the trail. */
    pages: NarrativeTrailPage[];
}

interface TrailNode {
    id: string;
    kind: "page" | "paper" | "question";
    slug?: string;
    title: string;
}

/**
 * Orders a narrative's page nodes by the first step that focuses each, in that step's focus
 * order; page nodes no step focuses follow in node order. A page referenced by two nodes
 * appears once, at its first position.
 */
export function buildTrail(
    title: string,
    nodes: readonly TrailNode[],
    steps: readonly { focus: string[] }[],
): NarrativeTrail {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const pages: NarrativeTrailPage[] = [];
    const seen = new Set<string>();
    const add = (node: TrailNode | undefined, step: number | null) => {
        if (!node || node.kind !== "page" || !node.slug || seen.has(node.slug)) return;
        seen.add(node.slug);
        pages.push({ slug: node.slug, title: node.title, step });
    };
    steps.forEach((s, i) => {
        for (const id of s.focus) add(byId.get(id), i + 1);
    });
    for (const node of nodes) add(node, null);
    return { title, pages };
}

export interface TrailPosition {
    narrative: { slug: string; title: string };
    /** Link back to the narrative, opened at this page's step when it has one. */
    backTo: string;
    prev: NarrativeTrailPage | null;
    next: NarrativeTrailPage | null;
}

/** Where `pageSlug` sits on the trail of `narrativeSlug`; `null` for an unknown narrative or a page not on it. */
export function trailPosition(
    trails: Readonly<Record<string, NarrativeTrail>>,
    narrativeSlug: string | null,
    pageSlug: string,
): TrailPosition | null {
    if (!narrativeSlug || !Object.hasOwn(trails, narrativeSlug)) return null;
    const trail = trails[narrativeSlug];
    if (!trail) return null;
    const i = trail.pages.findIndex((p) => p.slug === pageSlug);
    if (i < 0) return null;
    const here = trail.pages[i];
    const base = `/atlas/narratives/${narrativeSlug}`;
    return {
        narrative: { slug: narrativeSlug, title: trail.title },
        backTo: here?.step != null ? `${base}?step=${here.step}` : base,
        prev: trail.pages[i - 1] ?? null,
        next: trail.pages[i + 1] ?? null,
    };
}

/** An Atlas page path that keeps the reader on `narrativeSlug`'s trail. */
export function atlasPathInNarrative(pageSlug: string, narrativeSlug: string): string {
    return `/atlas/${pageSlug}?${NARRATIVE_PARAM}=${encodeURIComponent(narrativeSlug)}`;
}

const ATLAS_HREF = /href="\/atlas\/([a-z0-9-]+)(#[^"]*)?"/g;

/**
 * Rewrites the narrative prose's links to pages on its trail so they carry the narrative
 * (`href="/atlas/<slug>[#anchor]"` → `href="/atlas/<slug>?narrative=<narrative>[#anchor]"`).
 * Other links, and links that already carry a query, are left as they are.
 */
export function linkPagesToNarrative(html: string, narrativeSlug: string, pageSlugs: ReadonlySet<string>): string {
    return html.replace(ATLAS_HREF, (match, slug: string, hash: string | undefined) =>
        pageSlugs.has(slug) ? `href="${atlasPathInNarrative(slug, narrativeSlug)}${hash ?? ""}"` : match,
    );
}
