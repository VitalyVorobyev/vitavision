// NeighborCard — one neighbour on the one-page graph canvas, with its relations to the page in the
// centre. A click recentres the graph on it; hover, focus or a first tap picks it out.

import { contentGraph } from "../../../generated/content-graph.ts";
import { EDGE_TYPES } from "../../../lib/atlas/edgeTypes.ts";
import { entryMeta } from "../../../lib/atlas/focusEntry.ts";
import { GG, KIND_ACCENT, type PositionedNode } from "../../../lib/atlas/graphLayout.ts";
import { cn, focusRing } from "@vitavision/ui";
import type { Emphasis } from "./useEmphasis.ts";

export interface NeighborCardProps {
    pos: PositionedNode;
    status: "active" | "off" | "idle";
    itemProps: ReturnType<Emphasis["itemProps"]>;
    onNavigate: (slug: string) => void;
}

export function NeighborCard({ pos, status, itemProps, onNavigate }: NeighborCardProps) {
    const node = contentGraph.nodes[pos.slug];
    if (!node) return null;
    const { kind, year } = entryMeta(pos.slug);
    const relations = pos.links.map((l) => EDGE_TYPES[l.type].heading[l.direction]).join(" · ");

    return (
        <button
            type="button"
            {...itemProps}
            onClick={(e) => {
                if (!itemProps.onClick(e)) onNavigate(pos.slug);
            }}
            title={node.title}
            className={cn(
                "absolute flex flex-col justify-center gap-0.5 overflow-hidden rounded-control border bg-surface px-3 text-left transition-colors",
                focusRing,
                status === "active" ? "border-signal bg-raised" : "border-line-strong",
                status === "off" && "border-line",
            )}
            style={{ left: pos.x, top: pos.y, width: GG.nodeW, height: GG.nodeH }}
        >
            <span aria-hidden className="absolute inset-y-0 left-0 w-[3px]" style={{ background: KIND_ACCENT[kind] }} />
            <span
                className={cn(
                    "line-clamp-2 text-[13px] font-semibold leading-4",
                    status === "off" ? "text-fg-subtle" : "text-fg",
                )}
            >
                {node.title}
            </span>
            <span
                className={cn(
                    "flex items-baseline gap-2 text-[12px] leading-4",
                    status === "off" ? "text-fg-subtle" : "text-fg-muted",
                )}
            >
                <span className="min-w-0 flex-1 truncate">{relations}</span>
                {year !== undefined && <span className="shrink-0 font-mono tabular-nums">{year}</span>}
            </span>
        </button>
    );
}
