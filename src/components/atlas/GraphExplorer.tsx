// GraphExplorer — one page of the Atlas graph with its neighbours (`?focus=`).
//
// Above the lg breakpoint: a canvas with the page in the centre and a card per neighbour.
// Below lg: the page's card and its neighbours listed by relation.
// Both shapes share the same trail state machine and navigation contract.

import { useMemo } from "react";
import useMediaQuery from "../../hooks/useMediaQuery.ts";
import { contentGraph } from "../../generated/content-graph.ts";
import { useViewport } from "../../lib/graph/useViewport.ts";
import { computeLayout, layoutBounds, resolveInitialSlug } from "../../lib/atlas/graphLayout.ts";
import { getNeighbors, groupNeighbors } from "../../lib/atlas/graphNeighbors.ts";
import { useGraphTrail } from "../../lib/atlas/graphTrail.ts";
import { FocusedEntryPanel } from "./FocusedEntryPanel.tsx";
import ZoomControls from "../shared/ZoomControls.tsx";
import { CenterCard } from "./graph/CenterCard.tsx";
import { EdgesLayer } from "./graph/EdgesLayer.tsx";
import { FamilyLink } from "./graph/FamilyLink.tsx";
import { GraphBar, MapLink } from "./graph/GraphBar.tsx";
import { MobileGraphView } from "./graph/MobileGraphView.tsx";
import { NeighborCard } from "./graph/NeighborCard.tsx";
import { PannableViewport } from "./graph/PannableViewport.tsx";
import { RelationFacts } from "./graph/RelationFacts.tsx";
import { RelationFilter } from "./graph/RelationFilter.tsx";
import { useRelationFilter } from "./graph/useRelationFilter.ts";
import { TrailStrip } from "./graph/TrailStrip.tsx";
import { useEmphasis } from "./graph/useEmphasis.ts";

/** Cards are set in 12 px type, so this is the smallest scale that keeps it at 11 px. */
const MIN_FIT_SCALE = 0.92;

export interface GraphExplorerProps {
    focusSlug?: string;
}

export default function GraphExplorer({ focusSlug }: GraphExplorerProps) {
    const isDesktop = useMediaQuery("(min-width: 1024px)");
    const initialSlug = useMemo(() => resolveInitialSlug(focusSlug), [focusSlug]);
    const { history, current, future, back, forward, navigate, jumpToHistory } = useGraphTrail(initialSlug);
    const filter = useRelationFilter();

    const neighbors = useMemo(() => getNeighbors(current) ?? [], [current]);
    const types = useMemo(() => new Set(neighbors.flatMap((n) => n.links.map((l) => l.type))), [neighbors]);
    const groups = useMemo(() => groupNeighbors(neighbors, filter.hidden), [neighbors, filter.hidden]);
    const layout = useMemo(() => computeLayout(groups), [groups]);
    const bounds = useMemo(() => layoutBounds(layout), [layout]);

    const emphasis = useEmphasis();
    // An item picked out before a move may not be a neighbour of the new page.
    const active = layout.positions.find((p) => p.slug === emphasis.active) ?? null;

    const { viewportRef, planeRef, view, animate, fitView, zoomAroundCenter, ...pointerHandlers } = useViewport({
        bounds,
        refitKey: current,
        onPanStart: emphasis.clear,
        fitPadding: 24,
        fitScaleMin: MIN_FIT_SCALE,
        fitScaleMax: 1,
    });

    if (!current) {
        return (
            <div className="flex items-center justify-center py-20 text-[13px] text-fg-muted">
                No graph data available.
            </div>
        );
    }

    if (!isDesktop) {
        return (
            <MobileGraphView
                history={history}
                current={current}
                groups={groups}
                filter={filter}
                types={types}
                onBack={back}
                onNavigate={navigate}
            />
        );
    }

    return (
        <div className="flex h-[calc(100vh-11rem)] min-h-[460px] flex-col">
            <GraphBar connectFrom={current} onFind={navigate}>
                <MapLink />
                <FamilyLink slug={current} />
                <span aria-hidden="true" className="h-4 w-px shrink-0 bg-line" />
                <TrailStrip
                    history={history}
                    current={current}
                    future={future}
                    onBack={back}
                    onForward={forward}
                    onJump={jumpToHistory}
                />
            </GraphBar>

            <div className="flex min-h-0 flex-1">
                <div className="flex min-w-0 flex-1 flex-col">
                    <PannableViewport
                        viewportRef={viewportRef}
                        planeRef={planeRef}
                        viewportClassName="relative min-h-0 flex-1 overflow-hidden"
                        planeClassName="absolute top-0 left-0"
                        view={view}
                        animate={animate}
                        planeWidth={layout.canvasW}
                        planeHeight={layout.canvasH}
                        onPointerDown={pointerHandlers.onPointerDown}
                        onPointerMove={pointerHandlers.onPointerMove}
                        onPointerUp={pointerHandlers.onPointerUp}
                        onPointerCancel={pointerHandlers.onPointerCancel}
                        overlays={
                            <ZoomControls
                                orientation="column"
                                className="absolute bottom-3 right-3"
                                onZoomIn={() => zoomAroundCenter(1.25)}
                                onZoomOut={() => zoomAroundCenter(1 / 1.25)}
                                onFit={() => fitView(true)}
                            />
                        }
                    >
                        <EdgesLayer layout={layout} active={active?.slug ?? null} />
                        <CenterCard slug={current} layout={layout} />
                        {layout.positions.map((pos) => (
                            <NeighborCard
                                key={pos.slug}
                                pos={pos}
                                status={active === null ? "idle" : active === pos ? "active" : "off"}
                                itemProps={emphasis.itemProps(pos.slug)}
                                onNavigate={navigate}
                            />
                        ))}
                    </PannableViewport>
                    <RelationFilter
                        filter={filter}
                        types={types}
                        className="border-t border-line bg-surface px-4 py-2.5"
                    />
                </div>

                {/* The focused page, or the neighbour picked out with its relations to it. */}
                <aside className="w-[300px] shrink-0 overflow-y-auto border-l border-line bg-surface p-5">
                    <FocusedEntryPanel slug={active?.slug ?? current}>
                        {active && (
                            <div className="flex flex-col gap-2">
                                <RelationFacts links={active.links} subject={contentGraph.nodes[current]?.title}>
                                    <span className="text-fg">{contentGraph.nodes[active.slug]?.title}</span>
                                </RelationFacts>
                            </div>
                        )}
                    </FocusedEntryPanel>
                </aside>
            </div>
        </div>
    );
}
