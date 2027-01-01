/**
 * Pure derivations for the Atlas Papers table (`/atlas?view=papers`).
 *
 * Combines paper metadata (`PapersById` — title/authors/venue/year) with the
 * scholarly index's per-paper citation data (primary/citing Atlas pages,
 * registry `citedBy`) into flat, filterable, sortable rows. No React, no
 * fetching — `AtlasPapersView.tsx` calls these over already-loaded index data.
 */
import type { PapersById } from "./paperRefTypes.ts";
import type { ScholarlyIndex } from "./scholarlyTypes.ts";
import { paperNicknameTags, shortAuthorList } from "./paperView.ts";
import { directed, type TableOrder } from "./tableOrder.ts";
import { domainOptions, orderDomains } from "./domainOptions.ts";
import { familiesOfPaper } from "./paperFamilies.ts";
import { inYears, type YearRange } from "./yearRange.ts";
import { normalizeSearchText, searchHaystack } from "./searchText.ts";

export interface PaperPageTag {
    slug: string;
    title: string;
}

export interface PaperRow {
    id: string;
    year: number;
    title: string;
    venue: string;
    /** "Surname, Surname et al." — display byline. */
    authorsShort: string;
    /** Pages whose `sources.primary` is this paper (build-order = title A–Z). */
    primaryPages: PaperPageTag[];
    /** Distinct published pages citing it, primary or reference. */
    pageCount: number;
    /** Domains of those pages (raw domain keys, canonical order). */
    domains: string[];
    /** Method families (see `familiesOfPaper`), in the order of families.yaml. */
    families: string[];
    /** Registry papers citing this one (`ScholarlyPaper.citedBy.length`). */
    citedByCount: number;
    /** False when no reference list of the paper was read. */
    citesKnown: boolean;
    hasPage: boolean;
    /** Normalized title, venue, author names and id nickname: the haystack of the search box. */
    search: string;
}

/** One row per paper in `papers`; citation data defaults to zero/empty when
 *  the scholarly index hasn't loaded yet or the paper carries no scholarly
 *  information (cited by nothing, cites nothing — see scholarly.ts). */
export function buildPaperRows(papers: PapersById, scholarly: ScholarlyIndex | undefined): PaperRow[] {
    return Object.values(papers).map((p) => {
        const sp = scholarly?.papers[p.id];
        const primaryPages: PaperPageTag[] = (sp?.primaryPages ?? [])
            .map((slug) => {
                const meta = scholarly?.pages[slug];
                return meta ? { slug, title: meta.title } : undefined;
            })
            .filter((t): t is PaperPageTag => t !== undefined);
        const pageSlugs = new Set([...(sp?.primaryPages ?? []), ...(sp?.citingPages ?? [])]);
        const domains = new Set<string>();
        for (const slug of pageSlugs) {
            const domain = scholarly?.pages[slug]?.domain;
            if (domain) domains.add(domain);
        }
        return {
            id: p.id,
            year: p.year,
            title: p.title,
            venue: p.venue,
            authorsShort: shortAuthorList(p.authors),
            primaryPages,
            pageCount: pageSlugs.size,
            domains: orderDomains(domains),
            families: familiesOfPaper(sp),
            citedByCount: sp?.citedBy.length ?? 0,
            citesKnown: sp?.citesKnown ?? true,
            hasPage: primaryPages.length > 0,
            search: searchHaystack([p.title, p.venue, ...p.authors, ...paperNicknameTags(p.id)]),
        };
    });
}

export type PapersFilter = "all" | "has-page" | "no-page";

export interface PapersFilterState {
    query: string;
    /** `""` = any domain. */
    domain: string;
    /** `""` = any family. */
    family: string;
    years: YearRange;
    page: PapersFilter;
}

/** Search, domain-of-citing-pages, family, years, and has/lacks-a-page filter, ANDed. */
export function filterPaperRows(
    rows: PaperRow[],
    { query, domain, family, years, page }: PapersFilterState,
): PaperRow[] {
    const needle = normalizeSearchText(query.trim());
    return rows.filter(
        (r) =>
            (page === "all" || r.hasPage === (page === "has-page")) &&
            (!domain || r.domains.includes(domain)) &&
            (!family || r.families.includes(family)) &&
            inYears(years, r.year) &&
            (!needle || r.search.includes(needle)),
    );
}

/** Domains of the pages citing any paper, in the Atlas's canonical domain order. */
export function paperDomainOptions(rows: PaperRow[]): { value: string; label: string }[] {
    return domainOptions(rows.flatMap((r) => r.domains));
}

/** The years papers were published in, newest first, as the options of the two ends of a range. An
 *  end offers no year beyond the other. */
export function paperYearOptions(
    rows: PaperRow[],
    { from, to }: YearRange,
): Record<"from" | "to", { value: string; label: string }[]> {
    const years = [...new Set([...rows.map((r) => r.year), ...[from, to].filter((y) => y !== null)])].sort(
        (a, b) => b - a,
    );
    const options = (list: number[]) => list.map((y) => ({ value: String(y), label: String(y) }));
    return {
        from: options(years.filter((y) => to === null || y <= to)),
        to: options(years.filter((y) => from === null || y >= from)),
    };
}

/** `cited` = Pages + Papers: the "Without page" default, a column only on the phone layout. */
export const PAPER_SORT_KEYS = ["year", "title", "page", "pages", "papers", "cited"] as const;
export type PaperSortKey = (typeof PAPER_SORT_KEYS)[number];
export type PapersOrder = TableOrder<PaperSortKey>;

function tieBreak(a: PaperRow, b: PaperRow): number {
    return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
}

/** The order with no header sort in the URL: Year desc — except under "Without page", where it
 *  is the most built-upon first, (Pages + Papers) desc. */
export function papersDefaultOrder(page: PapersFilter): PapersOrder {
    return page === "no-page" ? { key: "cited", direction: "descending" } : { key: "year", direction: "descending" };
}

/** Year desc by default; among papers without a page, the most built-upon first. Ties: title. */
function byDefault(page: PapersFilter): (a: PaperRow, b: PaperRow) => number {
    if (page === "no-page") {
        return (a, b) =>
            b.pageCount + b.citedByCount - (a.pageCount + a.citedByCount) || b.year - a.year || tieBreak(a, b);
    }
    return (a, b) => b.year - a.year || tieBreak(a, b);
}

const ASCENDING: Record<Exclude<PaperSortKey, "page">, (a: PaperRow, b: PaperRow) => number> = {
    year: (a, b) => a.year - b.year,
    title: (a, b) => a.title.localeCompare(b.title),
    pages: (a, b) => a.pageCount - b.pageCount,
    papers: (a, b) => a.citedByCount - b.citedByCount,
    cited: (a, b) => a.pageCount + a.citedByCount - (b.pageCount + b.citedByCount),
};

/** Stable-sorted copy by the header order (ties fall back to the default order for the active
 *  page filter); `null` gives the default order. Papers without a page sort last under the
 *  Page header in both directions. Never mutates the input. */
export function sortPaperRows(rows: PaperRow[], order: PapersOrder | null, page: PapersFilter = "all"): PaperRow[] {
    const fallback = byDefault(page);
    if (!order) return [...rows].sort(fallback);
    if (order.key === "page") {
        const sign = order.direction === "ascending" ? 1 : -1;
        return [...rows].sort((a, b) => {
            const ta = a.primaryPages[0]?.title;
            const tb = b.primaryPages[0]?.title;
            if (ta === undefined || tb === undefined) {
                return ta === tb ? fallback(a, b) : ta === undefined ? 1 : -1;
            }
            return sign * ta.localeCompare(tb) || fallback(a, b);
        });
    }
    const cmp = directed(ASCENDING[order.key], order.direction);
    return [...rows].sort((a, b) => cmp(a, b) || fallback(a, b));
}
