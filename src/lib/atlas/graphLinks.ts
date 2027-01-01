// graphLinks.ts — the URLs of the Atlas Graph view: the family map, a family, one page with its
// neighbours, and the connections between two ends. One place writes and reads their parameters.

import { EDGE_TYPE_ORDER, isEdgeType, type EdgeType } from "./edgeTypes.ts";

const graphHref = (params: Record<string, string>) =>
    `/atlas?${new URLSearchParams({ view: "graph", ...params }).toString()}`;

/** The opening view: every family. */
export const mapHref = graphHref({});

/** The map with one domain's families picked out. */
export const domainHref = (domain: string) => graphHref({ domain });

/** One family on its time axis, with `page` selected if given. */
export const familyHref = (family: string, page?: string) =>
    graphHref({ family, ...(page === undefined ? {} : { select: page }) });

/** `slug` with its neighbours. */
export const focusHref = (slug: string) => graphHref({ focus: slug });

// ── Connections ──────────────────────────────────────────────────────────────

/** What `from` and `to` name: Atlas slugs, registry paper ids or author ids. */
export const CONNECT_KINDS = ["pages", "papers", "people"] as const;
export type ConnectKind = (typeof CONNECT_KINDS)[number];

export interface ConnectParams {
    kind: ConnectKind;
    from: string;
    /** `""`: not chosen yet, as `from`. */
    to: string;
}

export const connectHref = ({ kind, from, to }: { kind: ConnectKind; from?: string; to?: string }) =>
    graphHref({ connect: kind, ...(from ? { from } : {}), ...(to ? { to } : {}) });

/** `null` when the URL does not ask for connections. Without a valid `connect` the ends are pages. */
export function parseConnect(params: URLSearchParams): ConnectParams | null {
    if (!["connect", "from", "to"].some((key) => params.has(key))) return null;
    const kind = CONNECT_KINDS.find((k) => k === params.get("connect")) ?? "pages";
    return { kind, from: params.get("from") ?? "", to: params.get("to") ?? "" };
}

// ── Hidden edge types ────────────────────────────────────────────────────────

/** `?hide=` when the reader switched everything on in a view that hides some types at the start. */
const NONE = "none";

/** `?hide=`: the edge types switched off, comma-separated, or `none`; without it, the view's `defaults`. */
export function parseHidden(params: URLSearchParams, defaults: ReadonlySet<EdgeType>): ReadonlySet<EdgeType> {
    const asked = params.get("hide");
    if (asked === NONE) return new Set();
    const types = (asked ?? "").split(",").filter(isEdgeType);
    return types.length > 0 ? new Set(types) : defaults;
}

/** `params` with `hidden` written to it; nothing is written for the view's `defaults`. */
export function withHidden(
    params: URLSearchParams,
    hidden: ReadonlySet<EdgeType>,
    defaults: ReadonlySet<EdgeType>,
): URLSearchParams {
    const next = new URLSearchParams(params);
    const names = (types: ReadonlySet<EdgeType>) => EDGE_TYPE_ORDER.filter((type) => types.has(type)).join(",");
    if (names(hidden) === names(defaults)) next.delete("hide");
    else next.set("hide", names(hidden) || NONE);
    return next;
}

/** `href` with the filter of the current URL, for a link from one filtered view to another. */
export function keepHidden(href: string, current: URLSearchParams): string {
    const hide = current.get("hide");
    return hide === null ? href : `${href}&${new URLSearchParams({ hide }).toString()}`;
}

/** Parameters only the Graph view reads; switching to another view drops them. `family` is shared with
 *  the People and Papers filters (see `buildParams`). */
export const GRAPH_ONLY_PARAMS = ["select", "connect", "from", "to", "hide"] as const;
