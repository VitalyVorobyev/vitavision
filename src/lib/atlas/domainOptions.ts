import { domainLabels, domainOrder } from "../../components/algorithms/domainLabels.ts";
import type { Domain } from "../content/schema.ts";

export function domainLabel(domain: string): string {
    return domainLabels[domain as Domain] ?? domain;
}

/** `domains` deduplicated, in the Atlas's canonical domain order (unknown keys last, A–Z). */
export function orderDomains(domains: Iterable<string>): string[] {
    const present = new Set(domains);
    const known = domainOrder.filter((d) => present.has(d));
    const unknown = [...present].filter((d) => !(domainOrder as string[]).includes(d)).sort();
    return [...known, ...unknown];
}

/** Select options for the domains in `domains`, canonical order. */
export function domainOptions(domains: Iterable<string>): { value: string; label: string }[] {
    return orderDomains(domains).map((d) => ({ value: d, label: domainLabel(d) }));
}
