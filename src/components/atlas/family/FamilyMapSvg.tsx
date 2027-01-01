// FamilyMapSvg — the drawing of the family map: domain regions, the links between families under
// them, and a circle per family with its page count and name. Circles and domain names are links.

import { useMemo } from "react";
import type { MouseEvent } from "react";
import { Link, useNavigate } from "react-router";
import { cn } from "@vitavision/ui";
import type { AtlasFamilyMap } from "../../../lib/atlas/atlasFamilies.ts";
import { CLUSTER_LABEL_GEOMETRY as G, labelInside, type Circle } from "../../../lib/atlas/clusterMap.ts";
import type { FamilyCluster, FamilyRegion } from "../../../lib/atlas/familyMap.ts";
import { domainHref, familyHref, mapHref } from "../../../lib/atlas/graphLinks.ts";
import type { Emphasis } from "../graph/useEmphasis.ts";
import { countLabel, kindCounts } from "./counts.ts";

/**
 * The layout reserves `labelCharPx` per character. The names are set in the sans face, which is
 * narrower than the mono one that figure comes from, so they can be this size (in map units).
 */
const NAME_SIZE = 13.8;
/** The map is never drawn smaller than this, which keeps `NAME_SIZE` above 11 px on screen. */
const MIN_SCALE = 0.82;

type Status = "active" | "near" | "off" | "idle";

function FamilyName({ node, label, total }: { node: Circle; label: string; total: number }) {
    const { x, y, r } = node;
    const inside = labelInside(r, label);
    return (
        <g textAnchor="middle">
            <text
                x={x}
                y={inside ? y + 4 : y}
                dominantBaseline={inside ? "hanging" : "central"}
                className="font-mono tabular-nums"
                style={{ fontSize: Math.max(NAME_SIZE, Math.min(20, r * 0.42)) }}
            >
                {total}
            </text>
            <text
                x={x}
                y={inside ? y - 4 : y + r + G.labelGap}
                dominantBaseline={inside ? undefined : "hanging"}
                strokeWidth={7}
                strokeLinejoin="round"
                className={inside ? undefined : "stroke-surface [paint-order:stroke]"}
                style={{ fontSize: NAME_SIZE }}
            >
                {label}
            </text>
        </g>
    );
}

interface FamilyNodeProps {
    family: FamilyCluster;
    node: Circle;
    status: Status;
    itemProps: ReturnType<Emphasis["itemProps"]>;
}

function FamilyNode({ family, node, status, itemProps }: FamilyNodeProps) {
    const { x, y, r } = node;
    return (
        <Link
            to={familyHref(family.id)}
            {...itemProps}
            aria-label={`${family.label}, ${countLabel(family.total, "page")}: ${kindCounts(family).join(", ")}`}
            data-status={status}
            className="group outline-none"
        >
            <circle
                cx={x}
                cy={y}
                r={r + 4}
                strokeWidth={2.5}
                className="fill-none stroke-signal opacity-0 group-focus-visible:opacity-100"
            />
            <circle
                cx={x}
                cy={y}
                r={r}
                strokeWidth={status === "active" ? 2.5 : 1.25}
                className={cn(
                    // An opaque fill in every state: the links stay hidden under the circle.
                    "fill-raised transition-colors",
                    status === "active" ? "stroke-signal" : status === "off" ? "stroke-line" : "stroke-fg-muted",
                )}
            />
            <g
                className={cn(
                    "transition-colors",
                    status === "off" ? "fill-fg-subtle" : "fill-fg",
                    status === "active" && "font-semibold",
                )}
            >
                <FamilyName node={node} label={family.label} total={family.total} />
            </g>
        </Link>
    );
}

function RegionName({ region, selected, count }: { region: FamilyRegion; selected: boolean; count: number }) {
    return (
        <Link
            to={selected ? mapHref : domainHref(region.domain)}
            replace
            aria-label={`${region.label}, ${countLabel(count, "family")}`}
            aria-current={selected ? "true" : undefined}
            className="group outline-none"
        >
            <rect
                x={region.x + 3}
                y={region.y + 3}
                width={region.width - 6}
                height={22}
                rx={4}
                strokeWidth={2}
                className="fill-transparent stroke-signal [stroke-opacity:0] group-focus-visible:[stroke-opacity:1]"
            />
            <text
                x={region.x + 10}
                y={region.y + 19}
                strokeWidth={7}
                strokeLinejoin="round"
                style={{ fontSize: NAME_SIZE }}
                className={cn(
                    "stroke-surface font-medium [paint-order:stroke]",
                    selected ? "fill-signal" : "fill-fg-muted group-hover:fill-fg",
                )}
            >
                {region.label}
            </text>
        </Link>
    );
}

export interface FamilyMapSvgProps {
    map: AtlasFamilyMap;
    /** The domain picked out by the URL. */
    domain: string | null;
    emphasis: Emphasis;
}

export function FamilyMapSvg({ map, domain, emphasis }: FamilyMapSvgProps) {
    const navigate = useNavigate();
    const { width, height, nodes, regions } = map.layout;
    const at = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
    const { active } = emphasis;
    const near = useMemo(() => (active === null ? null : map.neighbours(active)), [map, active]);

    const status = (family: FamilyCluster): Status => {
        if (near) return family.id === active ? "active" : near.has(family.id) ? "near" : "off";
        if (domain !== null) return family.domain === domain ? "near" : "off";
        return "idle";
    };
    const inDomain = (id: string) => map.family(id)?.domain === domain;
    const maxCount = map.links[0]?.count ?? 1;

    const clearOnBackground = (e: MouseEvent) => {
        if (!(e.target instanceof Element) || e.target.closest("a")) return;
        emphasis.clear();
        if (domain !== null) void navigate(mapHref, { replace: true });
    };

    return (
        <svg
            viewBox={`0 0 ${width} ${height}`}
            className="mx-auto mt-2 block w-full"
            style={{
                maxWidth: width * 1.25,
                maxHeight: `max(calc(100vh - 15.5rem), ${Math.round(height * MIN_SCALE)}px)`,
                touchAction: "manipulation",
            }}
            onClick={clearOnBackground}
        >
            <g aria-hidden="true">
                {regions.map((r) => (
                    <rect
                        key={r.domain}
                        x={r.x}
                        y={r.y}
                        width={r.width}
                        height={r.height}
                        rx={8}
                        className={cn("fill-surface", r.domain === domain ? "stroke-signal" : "stroke-line")}
                    />
                ))}
            </g>
            <g aria-hidden="true" strokeLinecap="round">
                {map.links.map((link) => {
                    const p = at.get(link.a);
                    const q = at.get(link.b);
                    if (!p || !q) return null;
                    const on =
                        active !== null
                            ? link.a === active || link.b === active
                            : domain !== null && (inDomain(link.a) || inDomain(link.b));
                    const idle = active === null && domain === null;
                    const strokeWidth = Math.max(1, (7 * link.count) / maxCount);
                    return (
                        <line
                            key={`${link.a} ${link.b}`}
                            x1={p.x}
                            y1={p.y}
                            x2={q.x}
                            y2={q.y}
                            strokeWidth={strokeWidth}
                            className={cn(
                                "transition-opacity",
                                on ? "stroke-signal opacity-70" : "stroke-fg-muted",
                                !on && (idle ? (strokeWidth < 1.5 ? "opacity-20" : "opacity-30") : "opacity-10"),
                            )}
                        />
                    );
                })}
            </g>
            {regions.map((region) => {
                const families = map.data.families.filter((f) => f.domain === region.domain);
                return (
                    <g key={region.domain} role="group" aria-label={region.label}>
                        <RegionName region={region} selected={region.domain === domain} count={families.length} />
                        {families.map((family) => {
                            const node = at.get(family.id);
                            return (
                                node && (
                                    <FamilyNode
                                        key={family.id}
                                        family={family}
                                        node={node}
                                        status={status(family)}
                                        itemProps={emphasis.itemProps(family.id)}
                                    />
                                )
                            );
                        })}
                    </g>
                );
            })}
        </svg>
    );
}
