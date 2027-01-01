// PeopleNetwork — interactive co-author network for the People view.
//
// Fetches its own data (`useScholarlyIndex` / `useAuthorsIndex`), resolves an
// alias id passed in `focusId` to its canonical id, and renders a
// self-contained panel: toolbar (search + Era + Labels) plus the pannable/
// zoomable SVG canvas with its overlays (legend, minimap, zoom buttons, and
// — when focused — a details card). Graph data derivation lives in
// `useNetworkLayout.ts`; pan/zoom + click/keyboard wiring lives in
// `NetworkCanvas.tsx`; pure layout/filter/search logic lives in
// `src/lib/atlas/peopleNetwork.ts`.

import { useCallback, useEffect, useMemo, useState } from "react";
import { useScholarlyIndex } from "../../../lib/atlas/useScholarlyIndex.ts";
import { useAuthorsIndex } from "../../../lib/atlas/useAuthorsIndex.ts";
import useMediaQuery from "../../../hooks/useMediaQuery.ts";
import { useViewport } from "../../../lib/graph/useViewport.ts";
import {
    cameraFitBounds,
    FOCUS_LABEL_BUDGET,
    hoverLabelAnchor,
    labelFrame,
    layoutLabels,
    selectFocusLabelCandidates,
    selectOverviewLabelCandidates,
    type CoauthorTie,
    type Era,
    type LabelMode,
} from "../../../lib/atlas/peopleNetwork.ts";
import { useNetworkLayout } from "./useNetworkLayout.ts";
import { useLabelMeasure } from "./useLabelMeasure.ts";
import { useOverlayRects } from "./useOverlayRects.ts";
import { NetworkCanvas } from "./NetworkCanvas.tsx";
import { NetworkToolbar } from "./NetworkToolbar.tsx";
import { FocusCard } from "./FocusCard.tsx";
import { Legend } from "./Legend.tsx";
import { Minimap } from "./Minimap.tsx";
import ZoomControls from "../../shared/ZoomControls.tsx";

export interface PeopleNetworkProps {
    /** Focused person (canonical author id) or undefined for the overview. */
    focusId: string | undefined;
    onFocusChange: (id: string | undefined) => void;
    /** The People view's shared Era / Domain / Family filters: authors outside them are dimmed. */
    era: Era;
    /** A domain key, or `""` for any. */
    domain: string;
    /** A family id, or `""` for any. */
    family: string;
}

const FOCUS_MAX_SCALE = 3;
const FIT_PADDING = 64;
const FIT_SCALE_MIN = 0.25;

export default function PeopleNetwork({ focusId, onFocusChange, era, domain, family }: PeopleNetworkProps) {
    const { index: scholarly, status } = useScholarlyIndex();
    const authorsIdx = useAuthorsIndex();
    const isPhone = useMediaQuery("(max-width: 767px)");

    const [labelMode, setLabelMode] = useState<LabelMode>("top20");
    const [hoveredId, setHoveredId] = useState<string | null>(null);

    const {
        effectiveFocusId,
        activeFocusId,
        focusPerson,
        nodes,
        edges,
        bounds,
        ties,
        ringIds,
        hotIds,
        positions,
        adjacency,
        renderNodes,
        labelPeople,
        cameraBounds,
        matches,
    } = useNetworkLayout({ scholarly, authorsIdx, focusId, era, domain, family });

    // Keep the URL/parent in sync when focusId turns out to be an alias.
    useEffect(() => {
        if (focusId && effectiveFocusId && effectiveFocusId !== focusId) onFocusChange(effectiveFocusId);
    }, [focusId, effectiveFocusId, onFocusChange]);

    // ── Pan/zoom ─────────────────────────────────────────────────────────────
    //
    // The camera target IS the `bounds` fed to `useViewport` — biased away
    // from whichever fixed-position overlay would otherwise sit on top of it
    // (see `cameraFitBounds`: minimap+legend in the overview, the details
    // card once focused). Its own auto-fit effect (keyed on `refitKey`) then
    // does all the fitting — animated on a focus transition, instant on
    // resize. This (rather than a second effect calling `fitBounds`
    // manually) avoids a race between two effects fighting over view state.
    // Label placement below works in the frame of this same fitted camera and
    // keeps clear of the overlays' rendered rects.
    const viewportFitBounds = useMemo(
        () => cameraFitBounds(cameraBounds, isPhone, Boolean(activeFocusId)),
        [cameraBounds, isPhone, activeFocusId],
    );
    const viewportBounds = scholarly ? viewportFitBounds : null;
    const fitScaleMax = activeFocusId ? FOCUS_MAX_SCALE : 1.6;

    const {
        viewportRef,
        planeRef,
        view,
        animate,
        vp,
        fitView,
        zoomAroundCenter,
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onPointerCancel,
    } = useViewport({
        bounds: viewportBounds,
        refitKey: activeFocusId ?? "overview",
        fitPadding: FIT_PADDING,
        fitScaleMin: FIT_SCALE_MIN,
        fitScaleMax,
        zoomScaleMin: 0.2,
        zoomScaleMax: 4,
    });

    const measure = useLabelMeasure(viewportRef);
    const overlayRects = useOverlayRects(viewportRef, planeRef);

    // Labels render at a constant screen size, so they are laid out in the frame of the camera
    // fitted to this box (the same fit `useViewport` applies), with the overlays' rendered
    // rects kept clear. It recomputes only on focus/era/labelMode/viewport/overlay changes —
    // a hover/tap doesn't change any of those. The one-off hover/tap "reveal a name" label
    // below is kept OUT of this memo so hovering never re-runs the layout.
    const { labels, unlabelledTies, contentPerScreenPx } = useMemo(() => {
        const frame = labelFrame(viewportFitBounds, vp, overlayRects, {
            padding: FIT_PADDING,
            minScale: FIT_SCALE_MIN,
            maxScale: fitScaleMax,
        });
        const { canvas, reserved } = frame;
        if (activeFocusId) {
            // A phone's narrow canvas has far less room per label than
            // desktop — shrink both the mandatory-tie budget and the
            // optional-context count so a high-degree focus doesn't cram as
            // many competing labels into the same small frame.
            const tieBudget = isPhone ? 6 : FOCUS_LABEL_BUDGET;
            const extraLimit = isPhone ? 2 : 8;
            const { candidates } = selectFocusLabelCandidates(
                labelPeople,
                activeFocusId,
                ties,
                labelMode,
                extraLimit,
                tieBudget,
            );
            const focus = labelPeople.find((p) => p.id === activeFocusId);
            const placed = layoutLabels(candidates, canvas, reserved, frame.contentPerScreenPx, {
                measure,
                ...(focus && { origin: focus }),
            });
            // Every tie without a label — over budget, or hidden for want of room — is
            // revealed on hover / tap instead.
            const placedIds = new Set(placed.map((l) => l.id));
            return {
                labels: placed,
                unlabelledTies: ties.filter((t) => !placedIds.has(t.id)),
                contentPerScreenPx: frame.contentPerScreenPx,
            };
        }
        // Under a filter the names are those of the people it leaves.
        const named = matches ? labelPeople.filter((p) => matches.has(p.id)) : labelPeople;
        const candidates = selectOverviewLabelCandidates(named, labelMode);
        return {
            labels: layoutLabels(candidates, canvas, reserved, frame.contentPerScreenPx, { measure }),
            unlabelledTies: [] as CoauthorTie[],
            contentPerScreenPx: frame.contentPerScreenPx,
        };
    }, [
        labelPeople,
        matches,
        activeFocusId,
        ties,
        labelMode,
        viewportFitBounds,
        vp,
        overlayRects,
        fitScaleMax,
        isPhone,
        measure,
    ]);

    // Hover (mouse) / tap-reveal (touch, first tap) shows an unlabelled tie's
    // name without re-running the full layout above.
    const unlabelledTieIds = useMemo(() => new Set(unlabelledTies.map((t) => t.id)), [unlabelledTies]);
    const hoverLabel = useMemo(() => {
        if (!hoveredId || !unlabelledTieIds.has(hoveredId)) return null;
        const node = renderNodes.find((n) => n.id === hoveredId);
        if (!node) return null;
        return hoverLabelAnchor(node, labels, contentPerScreenPx, undefined, measure);
    }, [hoveredId, unlabelledTieIds, renderNodes, labels, contentPerScreenPx, measure]);
    const canvasLabels = useMemo(() => (hoverLabel ? [...labels, hoverLabel] : labels), [labels, hoverLabel]);

    const nameOf = useCallback((id: string) => authorsIdx.authors[id]?.name ?? id, [authorsIdx]);
    const groupOf = useCallback((id: string) => scholarly?.authors[id]?.group ?? ("other" as const), [scholarly]);

    // ── Render ───────────────────────────────────────────────────────────────

    return (
        <div className="w-full h-[min(72vh,620px)] md:h-[700px] rounded-panel border border-line bg-surface overflow-hidden flex flex-col">
            <NetworkToolbar
                scholarly={{ authors: scholarly?.authors ?? {} }}
                authorsIdx={{ authors: authorsIdx.authors }}
                onSelectPerson={onFocusChange}
                labelMode={labelMode}
                onLabelModeChange={setLabelMode}
            />
            <div className="relative flex-1 min-h-0">
                {/*
                 * NetworkCanvas (and the PannableViewport/viewportRef it owns) is ALWAYS
                 * mounted, even before data loads — `useViewport`'s one-time ResizeObserver
                 * mount effect measures `viewportRef.current` synchronously on first commit,
                 * and an element that doesn't exist yet on that first commit never gets
                 * measured (the effect has an empty dep array, so it never gets a second
                 * chance). Swapping the canvas out for a loading placeholder and back in
                 * once `status` flips to "ready" would leave `vp` permanently {w:0,h:0},
                 * silently no-opping every future fit. The loading/error state is instead a
                 * transparent overlay on top of the (empty) canvas.
                 */}
                <NetworkCanvas
                    viewportRef={viewportRef}
                    planeRef={planeRef}
                    view={view}
                    animate={animate}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerCancel}
                    bounds={bounds}
                    edges={edges}
                    positions={positions}
                    renderNodes={renderNodes}
                    labels={canvasLabels}
                    adjacency={adjacency}
                    ringIds={ringIds}
                    matches={matches}
                    focusId={activeFocusId}
                    hoveredId={hoveredId}
                    onHover={setHoveredId}
                    onSelect={onFocusChange}
                    onClear={() => {
                        onFocusChange(undefined);
                        setHoveredId(null);
                    }}
                    onPinchZoom={zoomAroundCenter}
                    ariaLabel={
                        activeFocusId
                            ? `Co-author network focused on ${nameOf(activeFocusId)}, coloured by community`
                            : "Co-author network across the Atlas, coloured by community"
                    }
                    overlays={
                        <>
                            {!isPhone && (
                                <Minimap
                                    nodes={nodes}
                                    groupOf={groupOf}
                                    bounds={bounds}
                                    view={view}
                                    vp={vp}
                                    dimId={(id) =>
                                        (Boolean(activeFocusId) && !hotIds.has(id)) || matches?.has(id) === false
                                    }
                                />
                            )}
                            <Legend isPhone={isPhone} />
                            <ZoomControls
                                orientation="column"
                                className="absolute bottom-3 right-3 gap-1.5"
                                buttonClassName="size-11"
                                onZoomIn={() => zoomAroundCenter(1.25)}
                                onZoomOut={() => zoomAroundCenter(1 / 1.25)}
                                onFit={() => fitView(true)}
                            />
                            {activeFocusId && focusPerson && (
                                <FocusCard
                                    id={activeFocusId}
                                    name={nameOf(activeFocusId)}
                                    paperCount={authorsIdx.authors[activeFocusId]?.papers.length ?? 0}
                                    pageCount={focusPerson.pageCount}
                                    ties={ties}
                                    unlabelledCount={unlabelledTies.length}
                                    nameOf={nameOf}
                                    isPhone={isPhone}
                                    onClose={() => {
                                        onFocusChange(undefined);
                                        setHoveredId(null);
                                    }}
                                />
                            )}
                        </>
                    }
                />
                {status === "error" && (
                    <div className="absolute inset-0 grid place-items-center bg-surface/80 text-sm text-fg-muted">
                        Couldn&apos;t load the co-author network.
                    </div>
                )}
                {status !== "ready" && status !== "error" && (
                    <div className="absolute inset-0 grid place-items-center bg-surface/80 text-sm text-fg-muted">
                        Loading co-author network…
                    </div>
                )}
            </div>
        </div>
    );
}
