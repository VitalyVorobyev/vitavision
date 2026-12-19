/**
 * Header-sort state shared by the People and Papers tables, and its URL form
 * (`?order=pages:desc`). Pure — the views feed it straight to the ui `Table`
 * (`manualSort`) and to the row sorters in `peopleDirectory.ts` / `papersDirectory.ts`.
 */

export type OrderDirection = "ascending" | "descending";

export interface TableOrder<K extends string = string> {
    key: K;
    direction: OrderDirection;
}

/** `key:asc` / `key:desc`, or `null` when `raw` is empty, malformed, or names a key outside `keys`. */
export function parseOrder<K extends string>(raw: string | null | undefined, keys: readonly K[]): TableOrder<K> | null {
    if (!raw) return null;
    const [key, dir] = raw.split(":");
    if (!key || (dir !== "asc" && dir !== "desc")) return null;
    const match = keys.find((k) => k === key);
    return match ? { key: match, direction: dir === "asc" ? "ascending" : "descending" } : null;
}

/** The URL form of `order`; `""` for none, and for the view's default order (`fallback`), which
 *  needs no parameter. */
export function formatOrder(order: TableOrder | null, fallback: TableOrder | null = null): string {
    if (!order || (fallback && order.key === fallback.key && order.direction === fallback.direction)) return "";
    return `${order.key}:${order.direction === "ascending" ? "asc" : "desc"}`;
}

/** Applies a direction to an ascending comparator. */
export function directed<T>(cmp: (a: T, b: T) => number, direction: OrderDirection): (a: T, b: T) => number {
    return direction === "ascending" ? cmp : (a, b) => cmp(b, a);
}

/** A header sort narrowed to `keys`; `null` for no sort or a key outside `keys`. */
export function orderOf<K extends string>(
    sort: { key: string; direction: OrderDirection } | null,
    keys: readonly K[],
): TableOrder<K> | null {
    const key = sort ? keys.find((k) => k === sort.key) : undefined;
    return sort && key ? { key, direction: sort.direction } : null;
}
