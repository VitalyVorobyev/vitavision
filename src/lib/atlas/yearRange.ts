/** A range of publication years, open at either end, and its URL form (`1995-2005`, `1995-`, `-2005`). */
export interface YearRange {
    from: number | null;
    to: number | null;
}

export const ANY_YEAR: YearRange = { from: null, to: null };

export function parseYears(raw: string | null): YearRange {
    const match = /^(\d{4})?-(\d{4})?$/.exec(raw ?? "");
    if (!match) return ANY_YEAR;
    const [from, to] = [match[1], match[2]].map((y) => (y === undefined ? null : Number(y))) as [
        number | null,
        number | null,
    ];
    return from !== null && to !== null && from > to ? { from: to, to: from } : { from, to };
}

/** `""` for any year. */
export const formatYearRange = ({ from, to }: YearRange): string =>
    from === null && to === null ? "" : `${from ?? ""}-${to ?? ""}`;

export const inYears = ({ from, to }: YearRange, year: number): boolean =>
    (from === null || year >= from) && (to === null || year <= to);
