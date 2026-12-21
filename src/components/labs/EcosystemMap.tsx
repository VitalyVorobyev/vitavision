import { useMemo, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import { Link } from "react-router";
import { cn, focusRing } from "@vitavision/ui";
import type { LabIndexEntry } from "../../lib/content/schema.ts";
import { LAB_GROUPS, LAB_GROUP_ACCENT } from "../../lib/content/labGroups.ts";
import { buildLabGraph, edgeKey, emphasisOf, orderLayers } from "../../lib/content/labGraph.ts";
import type { LabGraph } from "../../lib/content/labGraph.ts";

// ── Geometry (wide screens: layers left to right) ────────────────────────────

const FONT_PX = 13;
const CHAR_PX = FONT_PX * 0.6; // IBM Plex Mono advance width
const NODE_H = 34;
const TICK_X = 9; // accent tick, inside the node's left edge
const TEXT_X = 19;
const PAD_RIGHT = 12;
const COL_GAP = 72;
const ROW_PITCH = 52;
const MARGIN = 2;

interface Box {
    x: number;
    y: number;
    w: number;
    layer: number;
}

interface Column {
    x: number;
    w: number;
    /** Vertical centres of the column's nodes. */
    centres: number[];
}

interface Layout {
    width: number;
    height: number;
    boxes: Map<string, Box>;
    columns: Column[];
}

function nodeWidth(title: string): number {
    return Math.ceil(TEXT_X + title.length * CHAR_PX + PAD_RIGHT);
}

/** Column per layer (as wide as its widest node), nodes centred in it and spread about the vertical middle. */
function layoutLayers(layers: string[][], titleOf: (slug: string) => string): Layout {
    const maxRows = Math.max(...layers.map((layer) => layer.length));
    const height = (maxRows - 1) * ROW_PITCH + NODE_H + 2 * MARGIN;
    const middle = height / 2;
    const boxes = new Map<string, Box>();
    const columns: Column[] = [];
    let x = MARGIN;
    layers.forEach((layer, index) => {
        const colW = Math.max(...layer.map((slug) => nodeWidth(titleOf(slug))));
        const centres = layer.map((_, i) => middle + (i - (layer.length - 1) / 2) * ROW_PITCH);
        layer.forEach((slug, i) => {
            const w = nodeWidth(titleOf(slug));
            boxes.set(slug, { x: x + (colW - w) / 2, y: centres[i]! - NODE_H / 2, w, layer: index });
        });
        columns.push({ x, w: colW, centres });
        x += colW + COL_GAP;
    });
    return { width: x - COL_GAP + MARGIN, height, boxes, columns };
}

/**
 * An edge between adjacent layers is one S-curve. An edge that skips layers bends in the first
 * gap onto a lane clear of the skipped columns' nodes, runs straight, and bends into its target
 * in the last gap. Lane candidates, in order: the source's height, the target's, their middle,
 * then the midpoints between rows.
 */
function edgePath(from: Box, to: Box, columns: Column[]): string {
    const x1 = from.x + from.w;
    const y1 = from.y + NODE_H / 2;
    const x2 = to.x;
    const y2 = to.y + NODE_H / 2;
    const skipped = columns.slice(from.layer + 1, to.layer);
    if (skipped.length === 0) {
        const mx = (x1 + x2) / 2;
        return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
    }
    const clear = (y: number) => skipped.every((col) => col.centres.every((c) => Math.abs(c - y) >= NODE_H / 2 + 6));
    const between = skipped.flatMap((col) => col.centres.map((c) => c + ROW_PITCH / 2));
    const lane = [y1, y2, (y1 + y2) / 2, ...between].find(clear) ?? (y1 + y2) / 2;
    const enter = skipped[0]!.x;
    const last = skipped[skipped.length - 1]!;
    const leave = last.x + last.w;
    const m1 = (x1 + enter) / 2;
    const m2 = (leave + x2) / 2;
    return `M${x1},${y1} C${m1},${y1} ${m1},${lane} ${enter},${lane} L${leave},${lane} C${m2},${lane} ${m2},${y2} ${x2},${y2}`;
}

// ── Emphasis: hover / keyboard focus, or a first tap on touch ────────────────

function useEmphasis(graph: LabGraph) {
    const [active, setActive] = useState<string | null>(null);
    const pointerType = useRef<string | null>(null);
    const emphasis = useMemo(() => (active === null ? null : emphasisOf(graph, active)), [graph, active]);

    const nodeProps = (slug: string) => ({
        onPointerEnter: (e: PointerEvent) => {
            if (e.pointerType === "mouse") setActive(slug);
        },
        onPointerLeave: (e: PointerEvent) => {
            if (e.pointerType === "mouse") setActive((current) => (current === slug ? null : current));
        },
        onPointerDown: (e: PointerEvent) => {
            pointerType.current = e.pointerType;
        },
        onPointerCancel: () => {
            pointerType.current = null;
        },
        // Keyboard focus emphasises; focus that comes with a tap or click is left to onClick.
        onFocus: () => {
            if (pointerType.current === null) setActive(slug);
        },
        onBlur: () => setActive((current) => (current === slug ? null : current)),
        onClick: (e: MouseEvent) => {
            const type = pointerType.current;
            pointerType.current = null;
            // On touch the first tap emphasises; a tap on the emphasised node follows the link.
            if ((type === "touch" || type === "pen") && active !== slug) {
                e.preventDefault();
                setActive(slug);
            }
        },
    });

    const clearOnBackground = (e: MouseEvent) => {
        if (!(e.target instanceof Element) || e.target.closest("a") === null) setActive(null);
    };

    return { active, emphasis, nodeProps, clearOnBackground };
}

type Emphasis = ReturnType<typeof useEmphasis>;

function nodeState(slug: string, state: Emphasis): "active" | "on" | "off" | "idle" {
    if (state.emphasis === null) return "idle";
    if (slug === state.active) return "active";
    return state.emphasis.nodes.has(slug) ? "on" : "off";
}

// ── Renderings ───────────────────────────────────────────────────────────────

interface RenderProps {
    graph: LabGraph;
    layers: string[][];
    state: Emphasis;
}

function MapSvg({ graph, layers, state }: RenderProps) {
    const titleOf = (slug: string) => graph.labs.get(slug)?.frontmatter.title ?? slug;
    const { width, height, boxes, columns } = layoutLayers(layers, titleOf);

    return (
        <svg
            viewBox={`0 0 ${width} ${height}`}
            width={width}
            height={height}
            className="hidden h-auto w-full lg:block"
            style={{ maxWidth: width }}
            onClick={state.clearOnBackground}
        >
            <g fill="none" strokeWidth={1.25}>
                {graph.edges.map((edge) => {
                    const from = boxes.get(edge.from);
                    const to = boxes.get(edge.to);
                    if (!from || !to) return null;
                    const on = state.emphasis?.edges.has(edgeKey(edge));
                    return (
                        <path
                            key={edgeKey(edge)}
                            d={edgePath(from, to, columns)}
                            className={cn(
                                "transition-opacity",
                                state.emphasis === null && "stroke-fg-muted opacity-60",
                                on && "stroke-fg",
                                state.emphasis !== null && !on && "stroke-fg-muted opacity-15",
                            )}
                        />
                    );
                })}
            </g>
            {graph.connected.map((slug) => {
                const box = boxes.get(slug);
                const lab = graph.labs.get(slug);
                if (!box || !lab) return null;
                const status = nodeState(slug, state);
                return (
                    <Link
                        key={slug}
                        to={`/labs/${slug}`}
                        {...state.nodeProps(slug)}
                        className={cn("outline-none transition-opacity", status === "off" && "opacity-30")}
                    >
                        <rect
                            x={box.x}
                            y={box.y}
                            width={box.w}
                            height={NODE_H}
                            rx={6}
                            className={cn(
                                "fill-surface",
                                status === "active"
                                    ? "stroke-signal"
                                    : status === "on"
                                      ? "stroke-fg/40"
                                      : "stroke-line",
                            )}
                            strokeWidth={status === "active" ? 1.5 : 1}
                        />
                        <rect
                            x={box.x + TICK_X}
                            y={box.y + 10}
                            width={3}
                            height={NODE_H - 20}
                            rx={1.5}
                            className={LAB_GROUP_ACCENT[lab.frontmatter.group].fill}
                        />
                        <text
                            x={box.x + TEXT_X}
                            y={box.y + NODE_H / 2}
                            dominantBaseline="central"
                            className={cn("font-mono", status === "active" ? "fill-signal underline" : "fill-fg")}
                            style={{ fontSize: FONT_PX }}
                        >
                            {lab.frontmatter.title}
                        </text>
                    </Link>
                );
            })}
        </svg>
    );
}

/** Narrow screens: the same layers stacked top to bottom, chips wrapping within a layer. */
function MapStack({ graph, layers, state }: RenderProps) {
    return (
        <ol className="divide-y divide-line lg:hidden" onClick={state.clearOnBackground}>
            {layers.map((layer) => (
                <li key={layer.join(" ")} className="py-2.5 first:pt-0 last:pb-0">
                    <ul className="flex flex-wrap gap-2">
                        {layer.map((slug) => {
                            const lab = graph.labs.get(slug);
                            if (!lab) return null;
                            const status = nodeState(slug, state);
                            return (
                                <li key={slug}>
                                    <Link
                                        to={`/labs/${slug}`}
                                        {...state.nodeProps(slug)}
                                        className={cn(
                                            "inline-flex min-h-11 items-center gap-2 rounded-control border bg-surface px-3 font-mono text-[13px] transition-opacity",
                                            focusRing,
                                            status === "active"
                                                ? "border-signal text-signal underline"
                                                : status === "on"
                                                  ? "border-fg/40 text-fg"
                                                  : "border-line text-fg",
                                            status === "off" && "opacity-30",
                                        )}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                "h-3.5 w-[3px] rounded-full",
                                                LAB_GROUP_ACCENT[lab.frontmatter.group].bg,
                                            )}
                                        />
                                        {lab.frontmatter.title}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </li>
            ))}
        </ol>
    );
}

/** The libraries that build on one another, in layers from the foundations outwards. Omitted when no lab has an edge. */
export default function EcosystemMap({ labs }: { labs: readonly LabIndexEntry[] }) {
    const graph = useMemo(() => buildLabGraph(labs), [labs]);
    const layers = useMemo(() => orderLayers(graph), [graph]);
    const state = useEmphasis(graph);

    if (layers.length === 0) return null;

    const groups = LAB_GROUPS.filter(({ id }) =>
        graph.connected.some((slug) => graph.labs.get(slug)?.frontmatter.group === id),
    );

    return (
        <nav aria-label="Library map" className="space-y-4">
            <MapSvg graph={graph} layers={layers} state={state} />
            <MapStack graph={graph} layers={layers} state={state} />
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-fg-muted">
                {groups.map(({ id, label }) => (
                    <li key={id} className="inline-flex items-center gap-1.5">
                        <span aria-hidden="true" className={cn("size-2 rounded-full", LAB_GROUP_ACCENT[id].bg)} />
                        {label}
                    </li>
                ))}
            </ul>
        </nav>
    );
}
