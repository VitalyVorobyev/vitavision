// DomainMap — the Graph view with no page focused: the whole Atlas as one cluster per domain.
//
// Wide screens: the map (cluster area ∝ page count, the strongest cross-domain links) with a
// side panel listing the domains, or the selected domain's pages. Narrow screens: the domains as
// a stacked list (count + bar), the selected domain's pages opening under it — the map's labels
// would be unreadable at phone width. The selected domain lives in `?domain=`; a page link opens
// the focused graph (`?focus=`).

import { useMemo, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { X } from "lucide-react";
import { IconButton, cn, focusRing } from "@vitavision/ui";
import { atlasDomainMap } from "../../lib/atlas/atlasDomainMap.ts";
import type { AtlasDomainMap } from "../../lib/atlas/atlasDomainMap.ts";
import { DOMAIN_MAP_GEOMETRY as G, labelInside, pagesByKind } from "../../lib/atlas/domainMap.ts";
import type { DomainCluster, DomainPageKind } from "../../lib/atlas/domainMap.ts";
import { KIND_ACCENT } from "../../lib/atlas/graphLayout.ts";
import { focusHref } from "../../lib/atlas/graphLinks.ts";
import { GRAPH_CANVAS_GRADIENT } from "../../lib/graph/graphTheme.ts";
import { NodeFinder } from "./graph/NodeFinder.tsx";
import { nodeFinderSearch } from "./graph/nodeFinderSearch.tsx";

const KIND_PLURAL: Record<DomainPageKind, string> = {
    algorithm: "Algorithms",
    model: "Models",
    concept: "Concepts",
};

// ── Selection (URL) and emphasis (hover / keyboard focus) ────────────────────

function useDomainMapState(map: AtlasDomainMap) {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const selected = map.cluster(params.get("domain"));
    const [hovered, setHovered] = useState<string | null>(null);
    const pointerDown = useRef(false);

    const hrefFor = (domain: string | null) => {
        const next = new URLSearchParams(params);
        next.delete("focus");
        next.set("view", "graph");
        if (domain === null) next.delete("domain");
        else next.set("domain", domain);
        return `/atlas?${next.toString()}`;
    };
    const select = (domain: string | null) => {
        void navigate(hrefFor(domain), { replace: true });
    };

    const active = hovered ?? selected?.domain ?? null;
    const emphasis = useMemo(() => (active === null ? null : { active, near: map.neighbours(active) }), [map, active]);

    /** Hover (mouse) and keyboard focus emphasise; a click or tap selects through the link itself. */
    const clusterProps = (domain: string) => ({
        to: hrefFor(selected?.domain === domain ? null : domain),
        replace: true,
        "aria-current": selected?.domain === domain ? ("true" as const) : undefined,
        onPointerEnter: (e: PointerEvent) => {
            if (e.pointerType === "mouse") setHovered(domain);
        },
        onPointerLeave: (e: PointerEvent) => {
            if (e.pointerType === "mouse") setHovered((cur) => (cur === domain ? null : cur));
        },
        onPointerDown: () => {
            pointerDown.current = true;
        },
        onFocus: () => {
            if (!pointerDown.current) setHovered(domain);
            pointerDown.current = false;
        },
        onBlur: () => setHovered((cur) => (cur === domain ? null : cur)),
        onClick: () => {
            pointerDown.current = false;
        },
    });

    /** Escape clears the selection, unless it is closing the node finder. */
    const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape" && selected && !(e.target instanceof HTMLInputElement)) select(null);
    };

    return { selected, emphasis, select, clusterProps, onKeyDown };
}

type MapState = ReturnType<typeof useDomainMapState>;

function clusterStatus(domain: string, state: MapState): "selected" | "active" | "near" | "off" | "idle" {
    if (state.selected?.domain === domain) return "selected";
    if (state.emphasis === null) return "idle";
    if (state.emphasis.active === domain) return "active";
    return state.emphasis.near.has(domain) ? "near" : "off";
}

// ── The map (wide screens) ───────────────────────────────────────────────────

function countFontPx(r: number): number {
    return Math.max(12, Math.min(22, Math.round(r * 0.3)));
}

/** Name and count: both inside the circle when the name fits, else the count inside and the name under it. */
function ClusterText({
    x,
    y,
    r,
    label,
    total,
    className,
}: {
    x: number;
    y: number;
    r: number;
    label: string;
    total: number;
    className: string;
}) {
    const inside = labelInside(r, label);
    const name = { fontSize: G.labelFontPx };
    return (
        <g textAnchor="middle" className={cn("font-mono", className)}>
            <text
                x={x}
                y={inside ? y + 3 : y}
                dominantBaseline={inside ? "hanging" : "central"}
                className="tabular-nums"
                style={{ fontSize: countFontPx(r) }}
            >
                {total}
            </text>
            {inside ? (
                <text x={x} y={y - 4} style={name}>
                    {label}
                </text>
            ) : (
                <text
                    x={x}
                    y={y + r + G.labelGap}
                    dominantBaseline="hanging"
                    strokeWidth={4}
                    strokeLinejoin="round"
                    className="stroke-surface [paint-order:stroke]"
                    style={name}
                >
                    {label}
                </text>
            )}
        </g>
    );
}

function MapSvg({ map, state }: { map: AtlasDomainMap; state: MapState }) {
    const { width, height, nodes } = map.layout;
    const at = new Map(nodes.map((n) => [n.domain, n]));
    const maxCount = map.links[0]?.count ?? 1;

    const clearOnBackground = (e: MouseEvent) => {
        if (e.target instanceof Element && e.target.closest("a") === null && state.selected) state.select(null);
    };

    return (
        <svg
            viewBox={`0 0 ${width} ${height}`}
            className="block h-full w-full"
            style={{ maxWidth: width * 1.3, maxHeight: height * 1.3, touchAction: "manipulation" }}
            onClick={clearOnBackground}
        >
            <g aria-hidden="true" strokeLinecap="round">
                {map.links.map((link) => {
                    const p = at.get(link.a);
                    const q = at.get(link.b);
                    if (!p || !q) return null;
                    const on =
                        state.emphasis !== null &&
                        (link.a === state.emphasis.active || link.b === state.emphasis.active);
                    return (
                        <line
                            key={`${link.a} ${link.b}`}
                            x1={p.x}
                            y1={p.y}
                            x2={q.x}
                            y2={q.y}
                            strokeWidth={Math.max(1.25, (8 * link.count) / maxCount)}
                            className={cn(
                                "transition-opacity",
                                on ? "stroke-fg opacity-70" : "stroke-fg-muted",
                                !on && (state.emphasis === null ? "opacity-35" : "opacity-10"),
                            )}
                        />
                    );
                })}
            </g>
            {map.data.clusters.map((cluster) => {
                const node = at.get(cluster.domain);
                if (!node) return null;
                const status = clusterStatus(cluster.domain, state);
                const strong = status === "selected" || status === "active";
                return (
                    <Link
                        key={cluster.domain}
                        {...state.clusterProps(cluster.domain)}
                        aria-label={`${cluster.label}, ${cluster.total} pages`}
                        className="group outline-none"
                    >
                        <circle
                            cx={node.x}
                            cy={node.y}
                            r={node.r + 5}
                            strokeWidth={2}
                            className="fill-none stroke-signal opacity-0 group-focus-visible:opacity-100"
                        />
                        <circle
                            cx={node.x}
                            cy={node.y}
                            r={node.r}
                            strokeWidth={strong ? 2 : 1}
                            className={cn(
                                "fill-surface",
                                // Dimmed by colour, not opacity: an opaque fill keeps the links underneath hidden.
                                status === "selected"
                                    ? "stroke-signal"
                                    : status === "active"
                                      ? "stroke-fg"
                                      : status === "off"
                                        ? "stroke-line"
                                        : "stroke-line-strong group-hover:stroke-fg",
                            )}
                        />
                        {status === "selected" && (
                            <circle cx={node.x} cy={node.y} r={node.r} className="fill-signal/10" />
                        )}
                        <ClusterText
                            x={node.x}
                            y={node.y}
                            r={node.r}
                            label={cluster.label}
                            total={cluster.total}
                            className={cn(
                                status === "selected" ? "fill-signal" : status === "off" ? "fill-fg-subtle" : "fill-fg",
                                strong && "font-semibold",
                            )}
                        />
                    </Link>
                );
            })}
        </svg>
    );
}

// ── Domain list (count + bar) and a domain's pages ───────────────────────────

function DomainPages({ cluster }: { cluster: DomainCluster }) {
    return (
        <div className="space-y-4">
            {pagesByKind(cluster).map(({ kind, pages }) => (
                <section key={kind}>
                    <h3 className="mb-1 flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.12em] text-fg-muted">
                        <span
                            aria-hidden="true"
                            className="size-1.5 shrink-0 rounded-full"
                            style={{ background: KIND_ACCENT[kind] }}
                        />
                        {KIND_PLURAL[kind]}
                        <span className="ml-auto font-mono tracking-normal tabular-nums">{pages.length}</span>
                    </h3>
                    <ul>
                        {pages.map((page) => (
                            <li key={page.slug}>
                                <Link
                                    to={focusHref(page.slug)}
                                    className={cn(
                                        "-mx-1 block rounded-control px-1 py-1.5 text-[13px] leading-snug text-fg hover:text-signal",
                                        focusRing,
                                    )}
                                >
                                    {page.title}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}

function DomainList({ map, state, expand }: { map: AtlasDomainMap; state: MapState; expand: boolean }) {
    const max = map.data.clusters[0]?.total ?? 1;
    return (
        <ul className="space-y-0.5">
            {map.data.clusters.map((cluster) => {
                const status = clusterStatus(cluster.domain, state);
                const isSelected = status === "selected";
                return (
                    <li key={cluster.domain}>
                        <Link
                            {...state.clusterProps(cluster.domain)}
                            aria-label={`${cluster.label}, ${cluster.total} pages`}
                            className={cn(
                                "flex min-h-11 flex-col justify-center gap-1.5 rounded-control px-2 py-1.5 hover:bg-raised",
                                focusRing,
                                (isSelected || status === "active") && "bg-raised",
                            )}
                        >
                            <span className="flex items-baseline justify-between gap-3 text-[13px]">
                                <span className={cn(isSelected ? "font-semibold text-signal" : "text-fg")}>
                                    {cluster.label}
                                </span>
                                <span className="font-mono text-[12px] tabular-nums text-fg-muted">
                                    {cluster.total}
                                </span>
                            </span>
                            <span aria-hidden="true" className="block h-1 rounded-full bg-line">
                                <span
                                    className={cn(
                                        "block h-full rounded-full",
                                        isSelected ? "bg-signal" : "bg-fg-muted",
                                    )}
                                    style={{ width: `${(100 * cluster.total) / max}%` }}
                                />
                            </span>
                        </Link>
                        {expand && isSelected && (
                            <div className="px-2 pb-3 pt-2">
                                <DomainPages cluster={cluster} />
                            </div>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}

function Totals({ map, className }: { map: AtlasDomainMap; className?: string }) {
    const pages = map.data.clusters.reduce((n, c) => n + c.total, 0);
    return (
        <dl className={cn("flex items-baseline gap-4 text-[11.5px]", className)}>
            {(
                [
                    ["Domains", map.data.clusters.length],
                    ["Pages", pages],
                ] as const
            ).map(([label, value]) => (
                <div key={label} className="flex items-baseline gap-1.5">
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-fg-muted">{label}</dt>
                    <dd className="font-mono font-semibold tabular-nums text-fg">{value}</dd>
                </div>
            ))}
        </dl>
    );
}

// ── View ─────────────────────────────────────────────────────────────────────

/** `wide`: the map with a side panel; otherwise the stacked list (the caller's `lg` breakpoint). */
export default function DomainMap({ wide }: { wide: boolean }) {
    const map = atlasDomainMap();
    const state = useDomainMapState(map);
    const navigate = useNavigate();
    const { selected } = state;

    if (!wide) {
        return (
            <nav aria-label="Domain map" onKeyDown={state.onKeyDown}>
                <Totals map={map} className="mb-2 px-2" />
                <DomainList map={map} state={state} expand />
            </nav>
        );
    }

    return (
        <nav
            aria-label="Domain map"
            onKeyDown={state.onKeyDown}
            className="flex h-[calc(100vh-11rem)] min-h-[460px] flex-col"
        >
            <div className="flex h-10 shrink-0 items-center border-y border-line bg-surface px-4">
                <Totals map={map} />
            </div>
            <div className="flex min-h-0 flex-1">
                <div className="relative min-w-0 flex-1" style={{ background: GRAPH_CANVAS_GRADIENT }}>
                    <NodeFinder search={nodeFinderSearch} onSelect={(slug) => void navigate(focusHref(slug))} />
                    <div className="flex h-full items-center justify-center px-6 pb-6 pt-16">
                        <MapSvg map={map} state={state} />
                    </div>
                </div>
                <aside className="w-[300px] shrink-0 overflow-y-auto border-l border-line bg-surface p-5">
                    {selected ? (
                        <>
                            <div className="mb-4 flex items-start gap-2">
                                <div className="min-w-0 flex-1">
                                    <h2 className="text-[16px] font-semibold leading-tight text-fg">
                                        {selected.label}
                                    </h2>
                                    <div className="mt-0.5 font-mono text-[12px] tabular-nums text-fg-muted">
                                        {selected.total} pages
                                    </div>
                                </div>
                                <IconButton label="Close" icon={<X />} size="sm" onClick={() => state.select(null)} />
                            </div>
                            <DomainPages cluster={selected} />
                        </>
                    ) : (
                        <DomainList map={map} state={state} expand={false} />
                    )}
                </aside>
            </div>
        </nav>
    );
}
