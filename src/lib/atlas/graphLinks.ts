// graphLinks.ts — URLs into the Atlas Graph view: the focused graph on a page, and the domain map.

import { getFocusEntry } from "./focusEntry.ts";

/** The focused graph on `slug`. */
export function focusHref(slug: string): string {
    return `/atlas?view=graph&focus=${encodeURIComponent(slug)}`;
}

/** The domain map with `slug`'s domain selected (the bare map when the page has none). */
export function mapHref(slug: string): string {
    const domain = getFocusEntry(slug)?.fm.domain;
    return typeof domain === "string" ? `/atlas?view=graph&domain=${encodeURIComponent(domain)}` : "/atlas?view=graph";
}
