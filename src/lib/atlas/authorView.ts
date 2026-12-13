/**
 * Pure derivations for the author page (`/authors/:id`).
 *
 * Plain functions over already-loaded index data — no fetching, no React. `AuthorPage.tsx`
 * and its subcomponents turn `ScholarlyAuthor` / `ScholarlyPaper` + `PapersById` records into
 * the rows they render.
 */
import type { ScholarlyAuthor, ScholarlyPageMeta, ScholarlyNarrativeRef, ScholarlyPaper } from "./scholarlyTypes.ts";
import type { PapersById } from "./paperRefTypes.ts";
import type { AuthorRef } from "../../generated/authors-index.ts";
import { resolveAuthorIds } from "./authorLinks.ts";
import { authorSortKey } from "./authorStats.ts";
import { formatYears } from "./peopleDirectory.ts";
import { groupPagesByDomain, type PageChip, type PageGroup } from "./pageGroups.ts";
import { shortAuthorList } from "./paperView.ts";
import { directed, type TableOrder } from "./tableOrder.ts";

function pluralize(n: number, singular: string, plural = `${singular}s`): string {
    return n === 1 ? singular : plural;
}

// ── Readout ──────────────────────────────────────────────────────────────────

export interface ReadoutFact {
    label: string;
    /** `undefined` when there is nothing to state (the strip skips it). */
    value: string | number | undefined;
}

/** A count as a readout value: `undefined` (skipped) when zero. */
function nonZero(n: number): number | undefined {
    return n === 0 ? undefined : n;
}

/** Papers · Primary · Pages · Domains · Years; zero counts and unknown years are skipped. */
export function authorReadout(paperCount: number, author: ScholarlyAuthor | undefined): ReadoutFact[] {
    return [
        { label: "Papers", value: nonZero(paperCount) },
        { label: "Primary", value: nonZero(author?.primaryPages.length ?? 0) },
        { label: "Pages", value: nonZero(author?.pageCount ?? 0) },
        { label: "Domains", value: nonZero(author?.domains.length ?? 0) },
        {
            label: "Years",
            value: author && author.firstYear > 0 ? formatYears(author.firstYear, author.lastYear) : undefined,
        },
    ];
}

// ── Pages by domain ──────────────────────────────────────────────────────────

/**
 * Every Atlas page touched by any of the author's papers, grouped by domain. A page reached
 * as primary (through one paper) and as a reference (through another) counts as primary.
 */
export function groupContributionByDomain(
    paperIds: readonly string[],
    scholarlyPapers: Record<string, ScholarlyPaper>,
    pages: Record<string, ScholarlyPageMeta>,
): PageGroup[] {
    const bySlug = new Map<string, PageChip>();
    for (const paperId of paperIds) {
        const paper = scholarlyPapers[paperId];
        if (!paper) continue;
        for (const slug of paper.primaryPages) {
            const meta = pages[slug];
            if (meta) bySlug.set(slug, { slug, title: meta.title, isPrimary: true });
        }
        for (const slug of paper.citingPages) {
            const meta = pages[slug];
            if (meta && !bySlug.has(slug)) bySlug.set(slug, { slug, title: meta.title, isPrimary: false });
        }
    }
    return groupPagesByDomain(bySlug.values(), pages);
}

// ── Narratives ───────────────────────────────────────────────────────────────

/** Distinct narratives reached by any of the author's papers, A–Z by title. */
export function authorNarrativesUnion(
    paperIds: readonly string[],
    scholarlyPapers: Record<string, ScholarlyPaper>,
): ScholarlyNarrativeRef[] {
    const bySlug = new Map<string, ScholarlyNarrativeRef>();
    for (const paperId of paperIds) {
        for (const n of scholarlyPapers[paperId]?.narratives ?? []) {
            if (!bySlug.has(n.slug)) bySlug.set(n.slug, n);
        }
    }
    return [...bySlug.values()].sort((a, b) => a.title.localeCompare(b.title));
}

// ── Papers table ─────────────────────────────────────────────────────────────

export interface PageTag {
    slug: string;
    title: string;
}

export interface AuthorPaperRow {
    id: string;
    year: number;
    title: string;
    /** "Surname, Surname et al. · Venue". */
    byline: string;
    /** The author is the paper's first-listed author. */
    firstAuthor: boolean;
    /** Pages whose primary source is this paper. */
    pages: PageTag[];
    /** Atlas pages citing the paper, primary or reference. */
    pageCount: number;
}

interface AuthorsLike {
    authors: Record<string, AuthorRef>;
    paperAuthors: Record<string, string[]>;
}

/** One row per resolvable paper of the author, in id order (sort with `sortAuthorPaperRows`). */
export function buildAuthorPaperRows(
    authorId: string,
    paperIds: readonly string[],
    papers: PapersById,
    authorsIndex: AuthorsLike,
    scholarlyPapers: Record<string, ScholarlyPaper>,
    pages: Record<string, ScholarlyPageMeta>,
): AuthorPaperRow[] {
    return paperIds.flatMap((id) => {
        const paper = papers[id];
        if (!paper) return [];
        const sp = scholarlyPapers[id];
        const [firstId] = resolveAuthorIds(paper.authors, authorsIndex.paperAuthors[id], authorsIndex.authors);
        return [
            {
                id,
                year: paper.year,
                title: paper.title,
                byline: [shortAuthorList(paper.authors), paper.venue].filter(Boolean).join(" · "),
                firstAuthor: firstId === authorId,
                pages: (sp?.primaryPages ?? []).map((slug) => ({ slug, title: pages[slug]?.title ?? slug })),
                pageCount: (sp?.primaryPages.length ?? 0) + (sp?.citingPages.length ?? 0),
            },
        ];
    });
}

export const AUTHOR_PAPER_SORT_KEYS = ["year", "title", "pages"] as const;
export type AuthorPaperOrder = TableOrder<(typeof AUTHOR_PAPER_SORT_KEYS)[number]>;
export const AUTHOR_PAPER_DEFAULT_ORDER: AuthorPaperOrder = { key: "year", direction: "descending" };

/** Sorted by `order`; ties: newest first, then title. */
export function sortAuthorPaperRows(rows: readonly AuthorPaperRow[], order: AuthorPaperOrder): AuthorPaperRow[] {
    const byKey: Record<AuthorPaperOrder["key"], (a: AuthorPaperRow, b: AuthorPaperRow) => number> = {
        year: (a, b) => a.year - b.year,
        title: (a, b) => a.title.localeCompare(b.title),
        pages: (a, b) => a.pageCount - b.pageCount,
    };
    const primary = directed(byKey[order.key], order.direction);
    return [...rows].sort(
        (a, b) => primary(a, b) || b.year - a.year || a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
    );
}

// ── Co-authors table ─────────────────────────────────────────────────────────

export interface CoAuthorSharedPaper {
    id: string;
    year: number;
    title: string;
}

export interface CoAuthorRow {
    id: string;
    name: string;
    shared: number;
    sharedPapers: CoAuthorSharedPaper[];
}

/** Resolves each co-author's shared paper ids for display, newest first; unknown ids are dropped. */
export function buildCoAuthorRows(
    coAuthors: readonly { id: string; name: string; shared: number; sharedPaperIds: string[] }[],
    papers: PapersById,
): CoAuthorRow[] {
    return coAuthors.map((co) => ({
        id: co.id,
        name: co.name,
        shared: co.shared,
        sharedPapers: co.sharedPaperIds
            .map((id) => papers[id])
            .filter((p): p is NonNullable<typeof p> => !!p)
            .map((p) => ({ id: p.id, year: p.year, title: p.title }))
            .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title)),
    }));
}

export const COAUTHOR_SORT_KEYS = ["name", "shared"] as const;
export type CoAuthorOrder = TableOrder<(typeof COAUTHOR_SORT_KEYS)[number]>;
export const COAUTHOR_DEFAULT_ORDER: CoAuthorOrder = { key: "shared", direction: "descending" };

/** Sorted by `order` (names surname-first); ties: most shared first, then surname. */
export function sortCoAuthorRows(rows: readonly CoAuthorRow[], order: CoAuthorOrder): CoAuthorRow[] {
    const byName = (a: CoAuthorRow, b: CoAuthorRow) => authorSortKey(a.name).localeCompare(authorSortKey(b.name));
    const primary = directed(order.key === "name" ? byName : (a, b) => a.shared - b.shared, order.direction);
    return [...rows].sort((a, b) => primary(a, b) || b.shared - a.shared || byName(a, b) || a.id.localeCompare(b.id));
}

// ── SEO description ──────────────────────────────────────────────────────────

/** SeoHead / postbuild description for an author page — shared so the client
 *  render and the prerendered `<meta>` tags never drift apart. */
export function authorSeoDescription(name: string, paperCount: number, pageCount: number): string {
    const paperWord = pluralize(paperCount, "paper");
    return `${name} — ${paperCount} ${paperWord} underpinning ${pageCount} page${pageCount === 1 ? "" : "s"} of the VitaVision computer vision atlas.`;
}
