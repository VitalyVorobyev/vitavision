/** Diacritic-insensitive, lowercased comparison key, e.g. "Hervé Jégou" and
 *  "herve jegou" both normalize to "herve jegou". Shared by the People and Papers tables. */
export function normalizeSearchText(s: string): string {
    return s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

/** One searchable string from several fields; the separator keeps a needle from matching across two of them. */
export function searchHaystack(fields: readonly string[]): string {
    return fields.map(normalizeSearchText).join(" ␟ ");
}
