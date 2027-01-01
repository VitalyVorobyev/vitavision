/**
 * Pure derivations for the Atlas People table (`/atlas?view=people`).
 *
 * Combines the scholarly index (domains / page counts / first-last year — see
 * `scholarlyTypes.ts`) with the authors index (display name / paper count) and the
 * papers index (titles, for search) into flat, filterable, sortable rows. No React,
 * no fetching — `AtlasPeopleView.tsx` calls these over already-loaded index data.
 */
import type { ScholarlyIndex } from "./scholarlyTypes.ts";
import type { AuthorsIndex } from "../../generated/authors-index.ts";
import type { PapersById } from "./paperRefTypes.ts";
import { authorSortKey } from "./authorStats.ts";
import { eraIntersects, type Era } from "./peopleNetwork.ts";
import { directed, type TableOrder } from "./tableOrder.ts";
import { domainOptions } from "./domainOptions.ts";
import { familiesOfPapers } from "./paperFamilies.ts";
import { normalizeSearchText, searchHaystack } from "./searchText.ts";

export interface PeopleRow {
    id: string;
    name: string;
    /** Registry papers credited to the person. */
    papers: number;
    /** Distinct published Atlas pages citing any of their papers. */
    pages: number;
    /** Pages for which one of their papers is the primary source. */
    primary: number;
    /** Every domain reached, largest-page-count first (raw domain keys). */
    domains: string[];
    /** The families of their papers, in the order of families.yaml. */
    families: string[];
    firstYear: number;
    lastYear: number;
    /** Surname-first collation key — `authorStats.ts#authorSortKey`. */
    sortKey: string;
    /** Normalized name + paper titles, the haystack of the search box. */
    search: string;
}

/** Every canonical author in the scholarly index (already alias-resolved by the build). */
export function buildPeopleRows(
    scholarly: ScholarlyIndex,
    authorsIndex: AuthorsIndex,
    papersById: PapersById,
): PeopleRow[] {
    return Object.entries(scholarly.authors).map(([id, author]) => {
        const ref = authorsIndex.authors[id];
        const name = ref?.name ?? id;
        const titles = (ref?.papers ?? []).map((p) => papersById[p]?.title).filter((t): t is string => Boolean(t));
        return {
            id,
            name,
            papers: ref?.papers.length ?? 0,
            pages: author.pageCount,
            primary: author.primaryPages.length,
            domains: author.domains.map((d) => d.domain),
            families: familiesOfPapers(ref?.papers ?? [], scholarly.papers),
            firstYear: author.firstYear,
            lastYear: author.lastYear,
            sortKey: authorSortKey(name),
            search: searchHaystack([name, ...titles]),
        };
    });
}

/** Domains reached by at least one person, in the Atlas's canonical domain order. */
export function peopleDomainOptions(rows: PeopleRow[]): { value: string; label: string }[] {
    return domainOptions(rows.flatMap((r) => r.domains));
}

export interface PeopleFilter {
    query: string;
    /** `""` = any domain. */
    domain: string;
    /** `""` = any family. */
    family: string;
    era: Era;
}

/** Name or paper-title search, ANY-domain and ANY-family match, and era-overlap filter, ANDed. */
export function filterPeopleRows(rows: PeopleRow[], { query, domain, family, era }: PeopleFilter): PeopleRow[] {
    const needle = normalizeSearchText(query.trim());
    return rows.filter(
        (r) =>
            (!needle || r.search.includes(needle)) &&
            (!domain || r.domains.includes(domain)) &&
            (!family || r.families.includes(family)) &&
            eraIntersects(era, r.firstYear, r.lastYear),
    );
}

export const PEOPLE_SORT_KEYS = ["name", "years", "papers", "primary", "pages"] as const;
export type PeopleSortKey = (typeof PEOPLE_SORT_KEYS)[number];
export type PeopleOrder = TableOrder<PeopleSortKey>;

/** The order with no header sort in the URL: Primary desc (ties: Pages desc, then name). The
 *  table shows it on the Primary header. */
export const PEOPLE_DEFAULT_ORDER: PeopleOrder = { key: "primary", direction: "descending" };

/** Primary desc, then Pages desc, then name. */
function byDefault(a: PeopleRow, b: PeopleRow): number {
    return b.primary - a.primary || b.pages - a.pages || a.sortKey.localeCompare(b.sortKey) || a.id.localeCompare(b.id);
}

const ASCENDING: Record<PeopleSortKey, (a: PeopleRow, b: PeopleRow) => number> = {
    name: (a, b) => a.sortKey.localeCompare(b.sortKey),
    years: (a, b) => a.firstYear - b.firstYear || a.lastYear - b.lastYear,
    papers: (a, b) => a.papers - b.papers,
    primary: (a, b) => a.primary - b.primary,
    pages: (a, b) => a.pages - b.pages,
};

/** Stable-sorted copy by the header order; ties fall back to the default order. Never mutates the input. */
export function sortPeopleRows(rows: PeopleRow[], order: PeopleOrder): PeopleRow[] {
    const cmp = directed(ASCENDING[order.key], order.direction);
    return [...rows].sort((a, b) => cmp(a, b) || byDefault(a, b));
}

export interface DomainBadges {
    shown: string[];
    /** Domains beyond `shown`. */
    more: number;
}

/** The two domains a row shows as badges, plus the "+n" for the rest. A domain the table is
 *  filtered by comes first, so the badge that explains why the row is listed is always visible. */
export function domainBadges(domains: string[], preferred = "", limit = 2): DomainBadges {
    const ordered =
        preferred && domains.includes(preferred) ? [preferred, ...domains.filter((d) => d !== preferred)] : domains;
    return { shown: ordered.slice(0, limit), more: Math.max(0, ordered.length - limit) };
}

export function formatYears(first: number, last: number): string {
    return first === last ? String(first) : `${first}–${last}`;
}
