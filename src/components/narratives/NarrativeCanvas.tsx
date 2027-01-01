import { useEffect, useMemo, useRef, useState } from "react";
import type { NarrativeEdgeType, NarrativeNode, ResolvedNarrative } from "../../lib/content/schema.ts";
import type { Box } from "../../lib/graph/edgeGeometry.ts";
import { useViewport, type ViewportBounds } from "../../lib/graph/useViewport.ts";
import ZoomControls from "../shared/ZoomControls.tsx";
import { PannableViewport } from "../atlas/graph/PannableViewport.tsx";
import { EdgeMarkers } from "../atlas/graph/EdgeMarkers.tsx";
import { NARRATIVE_EDGE_DASH, areaColor, narrativeEdgeColor } from "../../lib/narratives/narrativeLayout.ts";
import {
    MAP_PADDING,
    MAX_SCALE,
    MIN_LEGIBLE_SCALE,
    PERIODS_H,
    SMALL_FONT,
    TITLE_FONT,
    arrangeLens,
    labelAt,
    type EdgeLabel,
    type MapEdge,
    type NarrativeMap,
    type Size,
} from "../../lib/narratives/arrangeLens.ts";
import { openingBounds, unionBox } from "../../lib/narratives/initialCamera.ts";
import NarrativeLegend from "./NarrativeLegend.tsx";

/** How long the cards take to slide to a new lens's places. */
const LENS_TRANSITION_MS = 380;

interface NarrativeCanvasProps {
    narrative: ResolvedNarrative;
    lensId: string;
    /** Node ids the active walkthrough step focuses; `null` when not stepping (nothing dims). */
    focusIds: string[] | null;
    selectedId: string | null;
    onSelect: (id: string | null) => void;
    /** Reveal mode: default "focus" — pass the narrative's authored mode. */
    walkthrough?: "focus" | "reveal";
    /** Union of every focus set from step 0 through the active step; `null` when not stepping. */
    revealedIds?: string[] | null;
}

// ── Card ─────────────────────────────────────────────────────────────────────

interface NodeCardProps {
    node: NarrativeNode;
    box: Box;
    titleLines: NarrativeMap["titleLines"];
    areaIds: string[];
    dimmed: boolean;
    hidden: boolean;
    selected: boolean;
    onSelect: (id: string | null) => void;
    onHover: (id: string | null) => void;
}

function NodeCard({ node, box, titleLines, areaIds, dimmed, hidden, selected, onSelect, onHover }: NodeCardProps) {
    const accent = areaColor(areaIds, node.area);
    const meta =
        node.kind === "paper"
            ? ["paper", node.authorsShort, String(node.year)].filter(Boolean).join(" · ")
            : node.kind === "question"
              ? "question"
              : [node.pageKind, node.year != null ? String(node.year) : ""].filter(Boolean).join(" · ");

    return (
        <button
            type="button"
            aria-pressed={selected}
            data-narrative-node={node.id}
            onClick={() => onSelect(selected ? null : node.id)}
            onPointerEnter={(e) => {
                if (e.pointerType === "mouse") onHover(node.id);
            }}
            onPointerLeave={() => onHover(null)}
            onFocus={() => onHover(node.id)}
            onBlur={() => onHover(null)}
            className={`absolute left-0 top-0 flex flex-col justify-center gap-0.5 overflow-hidden rounded-control bg-surface px-2.5 py-1 text-left shadow-sm ${
                node.kind === "paper" || node.kind === "question" ? "border border-dashed" : "border"
            } ${selected ? "border-line-strong ring-2 ring-signal/50" : "border-line hover:border-line-strong"}`}
            style={{
                width: box.w,
                height: box.h,
                transform: `translate3d(${box.x}px, ${box.y}px, 0)`,
                transition: `transform ${LENS_TRANSITION_MS}ms cubic-bezier(0.4, 0, 0.2, 1), opacity 220ms ease`,
                opacity: hidden ? 0 : dimmed ? 0.26 : 1,
                pointerEvents: hidden ? "none" : undefined,
                touchAction: "none",
            }}
        >
            <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px]" style={{ background: accent }} />
            <span
                data-narrative-title=""
                className={`font-semibold leading-tight text-fg -tracking-[0.1px] ${titleLines === 3 ? "line-clamp-3" : "line-clamp-2"}`}
                style={{ fontSize: TITLE_FONT }}
            >
                {node.kind === "question" && <span aria-hidden="true">? </span>}
                {node.title}
            </span>
            <span className="block truncate text-fg-muted" style={{ fontSize: SMALL_FONT, lineHeight: "14px" }}>
                {meta}
            </span>
        </button>
    );
}

// ── Periods (timeline lens only) ─────────────────────────────────────────────

/** The years each column of the timeline covers, above it. */
function Periods({ map, nodes }: { map: NarrativeMap; nodes: readonly NarrativeNode[] }) {
    return map.periods.map((period) => {
        const years = nodes.flatMap((n) => {
            const box = map.cards[n.id];
            const inColumn = box !== undefined && Math.abs(box.x + box.w / 2 - period.x) < 1;
            return inColumn && "year" in n && n.year != null ? [n.year] : [];
        });
        if (years.length === 0) return null;
        const [from, to] = [Math.min(...years), Math.max(...years)];
        return (
            <span
                key={period.x}
                className="absolute top-0 -translate-x-1/2 font-mono text-fg-muted"
                style={{ left: period.x, fontSize: SMALL_FONT, lineHeight: `${PERIODS_H - 8}px` }}
            >
                {from === to ? from : `${from}–${to}`}
            </span>
        );
    });
}

// ── Edge label ───────────────────────────────────────────────────────────────

function LabelPill({ label, color, opacity }: { label: EdgeLabel; color: string; opacity: number }) {
    const { x, y, w, h, lines } = label;
    return (
        <span
            data-narrative-label=""
            className="absolute flex flex-col items-center justify-center rounded-[3px] border bg-surface text-center whitespace-nowrap text-fg-muted"
            style={{
                left: x - w / 2,
                top: y - h / 2,
                width: w,
                height: h,
                fontSize: SMALL_FONT,
                lineHeight: "13px",
                borderColor: color,
                opacity,
            }}
        >
            {lines.map((line) => (
                <span key={line}>{line}</span>
            ))}
        </span>
    );
}

// ── Canvas ──────────────────────────────────────────────────────────────────

/** The narrative's map in one lens, laid out for the space it has, with its legend and zoom below. */
export default function NarrativeCanvas(props: NarrativeCanvasProps) {
    const { narrative } = props;
    const frame = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState<Size | null>(null);
    useEffect(() => {
        const el = frame.current;
        if (!el) return;
        const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        measure();
        return () => observer.disconnect();
    }, []);

    const edgeTypes = useMemo(
        () => [...new Set<NarrativeEdgeType>(narrative.edges.map((e) => e.type))],
        [narrative.edges],
    );
    const zoomRef = useRef<ZoomActions | null>(null);

    return (
        <div className="flex flex-col gap-2">
            <div ref={frame} className="h-[min(78vh,720px)] min-h-[420px]">
                {size !== null && size.w > 0 && (
                    <ConstellationMap {...props} size={size} edgeTypes={edgeTypes} zoomRef={zoomRef} />
                )}
            </div>
            <div className="flex items-start justify-between gap-4">
                <NarrativeLegend
                    edgeTypes={edgeTypes}
                    areas={narrative.areas}
                    hasQuestionNodes={narrative.nodes.some((n) => n.kind === "question")}
                />
                <ZoomControls
                    className="shrink-0"
                    buttonClassName="pointer-coarse:size-10"
                    onZoomIn={() => zoomRef.current?.by(1.25)}
                    onZoomOut={() => zoomRef.current?.by(1 / 1.25)}
                    onFit={() => zoomRef.current?.fit()}
                />
            </div>
        </div>
    );
}

interface ZoomActions {
    by: (factor: number) => void;
    fit: () => void;
}

interface ConstellationMapProps extends NarrativeCanvasProps {
    size: Size;
    edgeTypes: NarrativeEdgeType[];
    /** Set to the map's camera moves, for the controls outside it. */
    zoomRef: React.RefObject<ZoomActions | null>;
}

function ConstellationMap({
    narrative,
    lensId,
    focusIds,
    selectedId,
    onSelect,
    walkthrough = "focus",
    revealedIds = null,
    size,
    edgeTypes,
    zoomRef,
}: ConstellationMapProps) {
    const lens = useMemo(
        () => narrative.lenses.find((l) => l.id === lensId) ?? narrative.lenses[0],
        [narrative.lenses, lensId],
    );
    const map = useMemo(() => (lens ? arrangeLens(lens, narrative.edges, size) : null), [lens, narrative.edges, size]);
    const nodes = useMemo(() => narrative.nodes.filter((n) => map?.cards[n.id] !== undefined), [narrative.nodes, map]);
    const areaIds = useMemo(() => narrative.areas.map((a) => a.id), [narrative.areas]);
    const [hoveredId, setHoveredId] = useState<string | null>(null);

    const bounds = useMemo<ViewportBounds | null>(() => map && openingBounds(map, size), [map, size]);
    const fitScale = map?.scale ?? 1;

    const {
        viewportRef,
        planeRef,
        view,
        animate,
        vp,
        fitView,
        fitBounds,
        zoomAroundCenter,
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel,
    } = useViewport({
        bounds,
        refitKey: lens?.id ?? "",
        fitPadding: MAP_PADDING,
        fitScaleMin: Math.min(0.1, fitScale),
        fitScaleMax: MAX_SCALE,
        zoomScaleMin: Math.min(0.3, fitScale),
    });

    useEffect(() => {
        zoomRef.current = {
            by: zoomAroundCenter,
            fit: () => {
                if (map) fitBounds({ minX: 0, minY: 0, maxX: map.width, maxY: map.height }, true);
            },
        };
        return () => {
            zoomRef.current = null;
        };
    }, [zoomRef, zoomAroundCenter, fitBounds, map]);

    // Camera: a walkthrough step frames its cards, never below the smallest legible scale (BL-034)
    // and never closer than the whole map is shown. Otherwise the hook's own fit frames the map
    // (BL-039); on leaving the walkthrough, animate back to it.
    const hadFocusRef = useRef(false);
    useEffect(() => {
        if (vp.w === 0 || vp.h === 0 || !map) return;
        if (focusIds !== null && focusIds.length > 0) {
            const box = unionBox(
                focusIds.flatMap((id) => {
                    const card = map.cards[id];
                    return card ? [{ minX: card.x, minY: card.y, maxX: card.x + card.w, maxY: card.y + card.h }] : [];
                }),
            );
            if (!box) return;
            hadFocusRef.current = true;
            fitBounds(box, true, Math.max(1, fitScale), MIN_LEGIBLE_SCALE);
            return;
        }
        if (hadFocusRef.current) {
            hadFocusRef.current = false;
            fitView(true);
        }
    }, [focusIds, map, fitScale, vp.w, vp.h, fitBounds, fitView]);

    // Cards slide to their new places on a lens switch; the edges can't tween their `d`, so they
    // fade out and back in around the move instead of lagging visibly behind the cards.
    const [settledLens, setSettledLens] = useState<string | null>(null);
    const [settling, setSettling] = useState(true);
    if (settledLens !== lensId) {
        // Render-time state reset (same pattern as the atlas post pages).
        setSettledLens(lensId);
        setSettling(true);
    }
    useEffect(() => {
        if (!settling) return;
        const t = setTimeout(() => setSettling(false), LENS_TRANSITION_MS);
        return () => clearTimeout(t);
    }, [settling]);

    if (!map || nodes.length === 0) {
        return (
            <div className="flex items-center justify-center py-20 text-[13px] text-fg-muted">
                This narrative has no layout to draw.
            </div>
        );
    }

    const isDimmed = (id: string) => focusIds !== null && !focusIds.includes(id);
    const isHidden = (id: string) => walkthrough === "reveal" && focusIds !== null && !(revealedIds ?? []).includes(id);
    const linkOf = (edge: MapEdge) => narrative.edges[edge.index]!;
    const edgeOpacity = (edge: MapEdge, shown: number, dimmed: number) => {
        const { from, to } = linkOf(edge);
        return isHidden(from) || isHidden(to) ? 0 : isDimmed(from) || isDimmed(to) ? dimmed : shown;
    };
    const activeId = hoveredId ?? selectedId;
    const faded = { opacity: settling ? 0 : 1, transition: "opacity 200ms ease" };

    return (
        <PannableViewport
            viewportRef={viewportRef}
            planeRef={planeRef}
            viewportClassName="relative h-full w-full overflow-hidden rounded-xl border border-line"
            planeClassName="absolute left-0 top-0"
            view={view}
            animate={animate}
            planeWidth={map.width}
            planeHeight={map.height}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
        >
            <Periods map={map} nodes={nodes} />

            <svg
                className="pointer-events-none absolute left-0 top-0 overflow-visible"
                width={map.width}
                height={map.height}
                style={faded}
            >
                <EdgeMarkers
                    idPrefix="narr-arr-"
                    markers={edgeTypes.map((t) => ({ key: t, color: narrativeEdgeColor(t) }))}
                />
                {map.edges.map((edge) => {
                    const { from, to, type } = linkOf(edge);
                    const own = activeId !== null && (from === activeId || to === activeId);
                    return (
                        <path
                            key={edge.index}
                            d={edge.geometry.path}
                            fill="none"
                            stroke={narrativeEdgeColor(type)}
                            strokeWidth={own ? 2 : 1.3}
                            strokeDasharray={NARRATIVE_EDGE_DASH[type]}
                            opacity={edgeOpacity(edge, own ? 1 : 0.65, 0.14)}
                            markerEnd={`url(#narr-arr-${type})`}
                        />
                    );
                })}
            </svg>

            {nodes.map((node) => (
                <NodeCard
                    key={node.id}
                    node={node}
                    box={map.cards[node.id]!}
                    titleLines={map.titleLines}
                    areaIds={areaIds}
                    dimmed={isDimmed(node.id)}
                    hidden={isHidden(node.id)}
                    selected={selectedId === node.id}
                    onSelect={onSelect}
                    onHover={setHoveredId}
                />
            ))}

            {/* A label with no free place on its line shows while one of its ends is picked out. */}
            <div className="pointer-events-none absolute left-0 top-0" style={faded}>
                {map.edges.map((edge) => {
                    const { from, to, type, label: text } = linkOf(edge);
                    const own = activeId !== null && (from === activeId || to === activeId);
                    const label = edge.label ?? (own && text ? labelAt(edge.geometry, text) : null);
                    return (
                        label && (
                            <LabelPill
                                key={edge.index}
                                label={label}
                                color={narrativeEdgeColor(type)}
                                opacity={edgeOpacity(edge, 1, 0.15)}
                            />
                        )
                    );
                })}
            </div>
        </PannableViewport>
    );
}
