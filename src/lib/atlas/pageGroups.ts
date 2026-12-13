/**
 * Atlas pages grouped by domain — the "Pages by domain" chips of the author page and the
 * citing-page chips of the paper page.
 */
import { domainLabel } from "./domainOptions.ts";
import type { ScholarlyPageMeta } from "./scholarlyTypes.ts";

export interface PageChip {
    slug: string;
    title: string;
    /** One of the subject's papers is the page's primary source. */
    isPrimary: boolean;
}

export interface PageGroup {
    domain: string;
    label: string;
    entries: PageChip[];
}

/**
 * Groups chips by their page's domain (domain-less pages under "Other"). Groups: largest
 * first, then label A–Z. Within a group: primary pages first, then title A–Z. Chips whose
 * slug is missing from `pages` are skipped.
 */
export function groupPagesByDomain(chips: Iterable<PageChip>, pages: Record<string, ScholarlyPageMeta>): PageGroup[] {
    const byDomain = new Map<string, PageChip[]>();
    for (const chip of chips) {
        const meta = pages[chip.slug];
        if (!meta) continue;
        const domain = meta.domain ?? "other";
        const list = byDomain.get(domain) ?? [];
        list.push(chip);
        byDomain.set(domain, list);
    }

    const groups = [...byDomain].map(([domain, entries]) => ({
        domain,
        label: domain === "other" ? "Other" : domainLabel(domain),
        entries: entries.sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.title.localeCompare(b.title)),
    }));
    return groups.sort((a, b) => b.entries.length - a.entries.length || a.label.localeCompare(b.label));
}
