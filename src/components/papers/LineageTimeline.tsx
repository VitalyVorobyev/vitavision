// LineageTimeline — a paper among the papers it builds on (to its left) and those built upon it,
// on a time axis. Every box opens its paper; hover, focus or a first tap shows its citations here.

import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router";
import { focusRing } from "@vitavision/ui";
import type { LineagePicture } from "../../lib/atlas/lineagePicture.ts";
import type { PaperLineageNode } from "../../lib/atlas/paperLineageGraph.ts";
import { useEmphasis } from "../atlas/graph/useEmphasis.ts";
import { TimelineChart } from "../atlas/timeline/TimelineChart.tsx";
import { timelineBoxClass, type TimelineStatus } from "../atlas/timeline/timelineBox.ts";

/** How a paper stands to the one the page is about, for its accessible name. */
function standing({ role, distance }: PaperLineageNode): string {
    if (role === "focus") return "this paper";
    if (distance === 1) return role === "ancestor" ? "cited by this paper" : "cites this paper";
    return `${distance} citation steps ${role === "ancestor" ? "before" : "after"}`;
}

interface LineageTimelineProps {
    picture: LineagePicture;
    /** The line above the chart while no paper is picked out. */
    summary: string;
    paperId: string;
    /** Before the readout line above the chart. */
    control: ReactNode;
}

export function LineageTimeline({ picture, summary, paperId, control }: LineageTimelineProps) {
    const emphasis = useEmphasis();
    const { nodes, edges, implied } = picture;
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const active = emphasis.active === null ? undefined : byId.get(emphasis.active);

    const renderNode = (node: PaperLineageNode, status: TimelineStatus, style: CSSProperties) => (
        <Link
            key={node.id}
            to={`/papers/${node.id}`}
            {...emphasis.itemProps(node.id)}
            aria-label={[node.title, node.year, standing(node)].filter(Boolean).join(", ")}
            aria-current={node.id === paperId ? "page" : undefined}
            data-status={status}
            className={`${timelineBoxClass(status, node.id === paperId)} ${focusRing}`}
            style={style}
        >
            <span className="line-clamp-3">{node.title}</span>
        </Link>
    );

    return (
        <>
            {/* The full title of the box picked out; the row keeps its height, so nothing moves. */}
            <div className="flex min-h-10 items-center gap-4">
                {control}
                <p aria-hidden="true" className="m-0 min-w-0 flex-1 text-sm leading-5 text-fg">
                    {active ? (
                        <>
                            {active.title} <span className="font-mono text-xs text-fg-muted">{active.year}</span>
                        </>
                    ) : (
                        <span className="font-mono text-xs text-fg-muted">{summary}</span>
                    )}
                </p>
            </div>
            <TimelineChart
                label="Citations by year"
                nodes={nodes}
                edges={edges}
                moreEdges={implied}
                nodeWidth={184}
                nodeHeight={58}
                rowGap={26}
                active={active?.id ?? null}
                inView={paperId}
                className="max-h-[520px] rounded-panel border border-line"
                renderNode={renderNode}
                renderEdge={({ edge, d }, status) => {
                    const own = edge.from === paperId || edge.to === paperId;
                    return (
                        <path
                            key={`${edge.from} ${edge.to}`}
                            d={d}
                            fill="none"
                            strokeWidth={status === "near" || (own && status === "idle") ? 1.6 : 1}
                            className={
                                status === "near" || (own && status === "idle") ? "stroke-signal" : "stroke-fg-muted"
                            }
                            opacity={status === "near" ? 1 : status === "off" ? 0.12 : own ? 0.8 : 0.35}
                        />
                    );
                }}
                onBackground={emphasis.clear}
            />
            <ul className="sr-only" aria-label="Citations between the papers">
                {[...edges, ...implied].map(({ from, to }) => (
                    <li key={`${from} ${to}`}>
                        {byId.get(from)?.title} cites {byId.get(to)?.title}
                    </li>
                ))}
            </ul>
        </>
    );
}
