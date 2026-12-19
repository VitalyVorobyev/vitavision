/**
 * Pure derivations for the paper page (`/papers/:id`).
 *
 * Everything here is a plain function over already-loaded index data — no
 * fetching, no React. `PaperPage.tsx` and its subcomponents call these to
 * turn `ScholarlyPaper` + `PapersById` + `AuthorsIndex` records into the
 * exact rows the UI renders.
 */
import type { ScholarlyPageMeta, ScholarlyPaper, ScholarlyUse } from "./scholarlyTypes.ts";
import type { PaperRef, PapersById } from "./paperRefTypes.ts";
import { groupPagesByDomain, type PageGroup } from "./pageGroups.ts";

// ── Readout ──────────────────────────────────────────────────────────────────

/** Primary · Citing · Narratives · Cited by; a zero count is `undefined` (the strip skips it).
 *  `paper` is `undefined` for a registry paper the scholarly index carries nothing for. */
export function paperReadout(paper: ScholarlyPaper | undefined): { label: string; value: number | undefined }[] {
    const count = (n: number | undefined) => (n ? n : undefined);
    return [
        { label: "Primary", value: count(paper?.primaryPages.length) },
        { label: "Citing", value: count(paper?.citingPages.length) },
        { label: "Narratives", value: count(paper?.narratives.length) },
        { label: "Cited by", value: count(paper?.citedBy.length) },
    ];
}

// ── Citing pages, grouped by domain ─────────────────────────────────────────

/** `citingPages` (reference-only pages) grouped by domain — see `groupPagesByDomain`. */
export function groupCitingPagesByDomain(
    citingPages: readonly string[],
    pages: Record<string, ScholarlyPageMeta>,
): PageGroup[] {
    return groupPagesByDomain(
        citingPages.flatMap((slug) => {
            const meta = pages[slug];
            return meta ? [{ slug, title: meta.title, isPrimary: false }] : [];
        }),
        pages,
    );
}

// ── Used in ──────────────────────────────────────────────────────────────────

const USE_PATH: Record<ScholarlyUse["kind"], string> = { lab: "/labs", post: "/blog", demo: "/demos" };
const USE_LABEL: Record<ScholarlyUse["kind"], string> = { lab: "Lab", post: "Post", demo: "Demo" };

/** A lab, post or demo as a link: its route and its kind's label. */
export function usedInLink(use: ScholarlyUse): { href: string; kindLabel: string } {
    return { href: `${USE_PATH[use.kind]}/${use.slug}`, kindLabel: USE_LABEL[use.kind] };
}

// ── Header ───────────────────────────────────────────────────────────────────

/** The host a paper URL points at, without "www." — the label of the link to the paper.
 *  `undefined` when the URL does not parse. */
export function paperUrlHost(url: string): string | undefined {
    try {
        return new URL(url).hostname.replace(/^www\./, "") || undefined;
    } catch {
        return undefined;
    }
}

// ── Cite ─────────────────────────────────────────────────────────────────────

/** "Venue Year" — the venue alone when it already names the year. */
export function venueYear(paper: Pick<PaperRef, "venue" | "year">, separator = " "): string {
    if (paper.venue.includes(String(paper.year))) return paper.venue;
    return [paper.venue, paper.year].filter(Boolean).join(separator);
}

/** "Authors. Title. Venue Year." */
export function citeLine(paper: Pick<PaperRef, "authors" | "title" | "venue" | "year">): string {
    return `${paper.authors.join(", ")}. ${paper.title}. ${venueYear(paper)}.`;
}

// ── "Also by" (rail) ─────────────────────────────────────────────────────────

export interface SameAuthorPaper {
    id: string;
    year: number;
    title: string;
    /** Subset of the subject `authorIds`, in subject order, credited on this paper. */
    authorIds: string[];
}

interface AuthorsLike {
    authors: Record<string, { papers: string[] }>;
}

/** Every other registry paper (co-)authored by any of `authorIds`, newest first — the rail's
 *  "Also by" list. A paper reachable through more than one subject author is listed once,
 *  with `authorIds` naming every subject author credited on it. */
export function sameAuthorsPapers(
    currentPaperId: string,
    authorIds: readonly string[],
    authorsIndex: AuthorsLike,
    papers: PapersById,
): SameAuthorPaper[] {
    const creditedBy = new Map<string, Set<string>>();
    for (const authorId of authorIds) {
        const ref = authorsIndex.authors[authorId];
        if (!ref) continue;
        for (const paperId of ref.papers) {
            if (paperId === currentPaperId) continue;
            if (!papers[paperId]) continue;
            const set = creditedBy.get(paperId) ?? new Set<string>();
            set.add(authorId);
            creditedBy.set(paperId, set);
        }
    }

    const rows: SameAuthorPaper[] = [...creditedBy.entries()].flatMap(([paperId, credited]) => {
        const paper = papers[paperId];
        if (!paper) return []; // unreachable: only ids present in `papers` were inserted above
        return [
            {
                id: paperId,
                year: paper.year,
                title: paper.title,
                authorIds: authorIds.filter((a) => credited.has(a)),
            },
        ];
    });

    rows.sort((a, b) => b.year - a.year || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
    return rows;
}

// ── Nickname tokens (search) ─────────────────────────────────────────────────

/**
 * Registry paper ids follow the `<surname><year>-<nickname[-more-words]>`
 * convention (e.g. "he2016-resnet", "longuet-higgins1981-eight-point"). This
 * extracts the nickname tokens after the first surname+year token — the part
 * a reader is likely to actually type ("resnet", "eight", "point") — so a
 * colloquial-name query can find the paper even though that word never
 * appears in its title or venue. Returns `[]` when no token contains a digit
 * (no year token found).
 *
 * Shared by the MiniSearch paper record builder (`scripts/content-search.ts`)
 * and the Papers view's own local search (`buildPaperRows` in
 * `papersDirectory.ts`), so a "resnet" query behaves the same whether it
 * lands via the Atlas catalog's People & Papers matches or is typed directly
 * into the Papers view.
 */
export function paperNicknameTags(id: string): string[] {
    const tokens = id.split("-");
    const yearIdx = tokens.findIndex((t) => /\d/.test(t));
    if (yearIdx === -1 || yearIdx === tokens.length - 1) return [];
    return tokens.slice(yearIdx + 1);
}

// ── Short author list ────────────────────────────────────────────────────────

/** "Surname, Surname et al." — every surname for up to 3 authors, else the
 *  first two plus "et al.". A tighter truncation than `authorsShortSegments`
 *  (which keeps 4), sized for a table byline. */
export function shortAuthorList(authors: readonly string[]): string {
    const lastNames = authors.map((a) => a.trim().split(/\s+/).pop() ?? a);
    if (lastNames.length <= 3) return lastNames.join(", ");
    return `${lastNames.slice(0, 2).join(", ")} et al.`;
}

// ── Primary-card summary ─────────────────────────────────────────────────────

/** First sentence of a content-graph `summary`, truncated before any inline
 *  math (`$...$`) — the Atlas write-up voice often opens a sentence with a
 *  plain clause and continues into LaTeX, which reads poorly as a stub
 *  fragment on a card. When truncated before `$`, a trailing period is added
 *  if the cut text doesn't already end in sentence punctuation. */
export function firstSentence(summary: string): string {
    const dollarIdx = summary.indexOf("$");
    const scope = dollarIdx === -1 ? summary : summary.slice(0, dollarIdx);
    const match = scope.match(/^[\s\S]*?[.!?](?=\s|$)/);
    let sentence = (match ? match[0] : scope).trim();
    if (dollarIdx !== -1 && sentence.length > 0 && !/[.!?]$/.test(sentence)) {
        sentence += ".";
    }
    return sentence;
}

// ── SEO description ──────────────────────────────────────────────────────────

/** SeoHead / postbuild description for a paper page — shared so the client
 *  render and the prerendered `<meta>` tags never drift apart. */
export function paperSeoDescription(
    paper: { title: string; venue: string; year: number },
    primaryPageCount: number,
): string {
    if (primaryPageCount > 0) {
        return `${paper.title} (${paper.venue} ${paper.year}) — the paper behind ${primaryPageCount} VitaVision Atlas page${primaryPageCount === 1 ? "" : "s"}.`;
    }
    return `${paper.title} (${paper.venue} ${paper.year}) — cited across the VitaVision computer vision atlas.`;
}
