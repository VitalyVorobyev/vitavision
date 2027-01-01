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

/** `?hide=`: the edge types switched off, comma-separated; unknown names are ignored. */
export function parseHidden(params: URLSearchParams): ReadonlySet<EdgeType> {
    return new Set((params.get("hide") ?? "").split(",").filter(isEdgeType));
}

/** `params` with `hidden` written to it. */
export function withHidden(params: URLSearchParams, hidden: ReadonlySet<EdgeType>): URLSearchParams {
    const next = new URLSearchParams(params);
    next.delete("hide");
    const names = EDGE_TYPE_ORDER.filter((type) => hidden.has(type));
    if (names.length > 0) next.set("hide", names.join(","));
    return next;
}

/** `href` with the filter of the current URL, for a link from one filtered view to another. */
export function keepHidden(href: string, current: URLSearchParams): string {
    const hidden = parseHidden(current);
    if (hidden.size === 0) return href;
    const [path, query] = href.split("?");
    return `${path}?${withHidden(new URLSearchParams(query), hidden).toString()}`;
}

/** Parameters only the Graph view reads; switching to another view drops them. */
export const GRAPH_ONLY_PARAMS = ["family", "select", "connect", "from", "to", "hide"] as const;
