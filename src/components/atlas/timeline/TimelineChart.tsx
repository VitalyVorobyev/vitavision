// TimelineChart — titled boxes on a time axis with the lines between them, scrolling inside its
// own box. Shared by the family view and a paper's lineage, which decide what a box and a line are.

import { useEffect, useMemo, useRef, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { cn } from "@vitavision/ui";
import { layoutTimeline, type TimelineEdge, type TimelineNode } from "../../../lib/atlas/timelineLayout.ts";
import { routeTimeline, type TimelineRoute } from "../../../lib/atlas/timelineRoutes.ts";
import type { TimelineStatus } from "./timelineBox.ts";

const PAD_X = 20;
/** Lines within the last column bulge out to its right. */
const PAD_RIGHT = 32;
const AXIS_HEIGHT = 30;

export interface TimelineChartProps<N extends TimelineNode, E extends TimelineEdge> {
    /** Names the chart. */
    label: string;
    nodes: readonly N[];
    /** They also decide the lanes. */
    edges: readonly E[];
    /** Drawn only for the picked-out node. */
    moreEdges?: readonly E[];
    nodeWidth: number;
    nodeHeight: number;
    /** Between lanes, and above and below them: the room for lines that pass. */
    rowGap: number;
    /** The picked-out node: its lines and their other ends stand out. */
    active: string | null;
    /** The node brought into view at the start, and whenever it changes. */
    inView?: string | null;
    renderNode: (node: N, status: TimelineStatus, style: CSSProperties) => ReactNode;
    renderEdge: (route: TimelineRoute<E>, status: TimelineStatus) => ReactNode;
    /** Inside the `<svg>`, before the lines. */
    defs?: ReactNode;
    /** A click or tap beside the boxes. */
    onBackground?: () => void;
    className?: string;
}

const joins = ({ from, to }: TimelineEdge, id: string) => from === id || to === id;

export function TimelineChart<N extends TimelineNode, E extends TimelineEdge>({
    label,
    nodes,
    edges,
    moreEdges,
    nodeWidth,
    nodeHeight,
    rowGap,
    active,
    inView = null,
    renderNode,
    renderEdge,
    defs,
    onBackground,
    className,
}: TimelineChartProps<N, E>) {
    const box = useRef<HTMLDivElement>(null);
    const layout = useMemo(
        () => layoutTimeline(nodes, edges, { nodeWidth, nodeHeight, rowGap, columnGap: 44, breakGap: 20 }),
        [nodes, edges, nodeWidth, nodeHeight, rowGap],
    );
    const routes = useMemo(
        () => routeTimeline(layout, edges, { nodeWidth, nodeHeight, rowGap }),
        [layout, edges, nodeWidth, nodeHeight, rowGap],
    );
    const own = useMemo(
        () => (active === null ? [] : [...edges, ...(moreEdges ?? [])].filter((e) => joins(e, active))),
        [edges, moreEdges, active],
    );
    // Routed by themselves, so that lines that come and go leave the others in place.
    const ownRoutes = useMemo(
        () => routeTimeline(layout, own, { nodeWidth, nodeHeight, rowGap }),
        [layout, own, nodeWidth, nodeHeight, rowGap],
    );
    const byId = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
    const near = new Set(own.flatMap((e) => [e.from, e.to]));

    // Scrolls the chart only, never the page.
    useEffect(() => {
        const el = box.current;
        const target = layout.nodes.find((node) => node.id === inView);
        if (!el || !target) return;
        const left = PAD_X + target.x;
        if (left < el.scrollLeft || left + nodeWidth > el.scrollLeft + el.clientWidth) {
            el.scrollLeft = left - (el.clientWidth - nodeWidth) / 2;
        }
        const top = AXIS_HEIGHT + rowGap + target.y;
        if (top < el.scrollTop + AXIS_HEIGHT || top + nodeHeight > el.scrollTop + el.clientHeight) {
            el.scrollTop = top - (el.clientHeight - nodeHeight) / 2;
        }
    }, [layout, inView, nodeWidth, nodeHeight, rowGap]);

    const width = layout.width + PAD_X + PAD_RIGHT;
    const height = layout.height + 2 * rowGap;
    const nodeStatus = (id: string): TimelineStatus =>
        active === null ? "idle" : id === active ? "active" : near.has(id) ? "near" : "off";

    const handleBackground = (e: MouseEvent) => {
        if (e.target instanceof Element && !e.target.closest("a, button")) onBackground?.();
    };

    return (
        <div
            ref={box}
            role="group"
            aria-label={label}
            className={cn("relative overflow-auto bg-surface", className)}
            onClick={handleBackground}
        >
            <div className="flex min-h-full min-w-full flex-col" style={{ width }}>
                <div aria-hidden="true" className="sticky top-0 z-10 shrink-0 border-b border-line bg-surface">
                    <div
                        className="relative mx-auto text-[12px] leading-[30px] text-fg-muted"
                        style={{ width, height: AXIS_HEIGHT }}
                    >
                        {layout.foundation && (
                            <span
                                className="absolute text-center"
                                style={{ left: PAD_X, width: layout.foundation.width }}
                            >
                                Foundations
                            </span>
                        )}
                        {layout.ticks.map((tick) => (
                            <span
                                key={tick.year}
                                className="absolute text-center font-mono tabular-nums"
                                style={{ left: PAD_X + tick.x - nodeWidth / 2, width: nodeWidth }}
                            >
                                {tick.year}
                                {tick.gapBefore && (
                                    <span className="absolute -left-10 w-6 text-center text-fg-subtle">⋯</span>
                                )}
                            </span>
                        ))}
                    </div>
                </div>
                <div className="relative m-auto shrink-0" style={{ width, height }}>
                    <svg
                        aria-hidden="true"
                        width={width}
                        height={height}
                        viewBox={`${-PAD_X} ${-rowGap} ${width} ${height}`}
                        className="pointer-events-none absolute inset-0"
                    >
                        {defs}
                        {routes
                            .filter(({ edge }) => active === null || !joins(edge, active))
                            .map((route) => renderEdge(route, active === null ? "idle" : "off"))}
                        {ownRoutes.map((route) => renderEdge(route, "near"))}
                    </svg>
                    {layout.nodes.map(({ id, x, y }) =>
                        renderNode(byId.get(id)!, nodeStatus(id), {
                            position: "absolute",
                            left: PAD_X + x,
                            top: rowGap + y,
                            width: nodeWidth,
                            height: nodeHeight,
                        }),
                    )}
                </div>
            </div>
        </div>
    );
}
