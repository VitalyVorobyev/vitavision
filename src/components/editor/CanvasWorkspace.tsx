import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    HeatmapLayer,
    ImageLayer,
    ImageStage,
    StageLayersMenu,
    StageReadout,
    StageToolbar,
    type StageLayer,
} from "@vitavision/stage2d";
import { TargetOverlay, type TargetHit } from "@vitavision/overlays";
import { useShallow } from "zustand/react/shallow";

import RegionLayer from "./annotations/RegionLayer";
import CircleOverlay from "./overlay/CircleOverlay";
import MeasurementOverlay from "./overlay/MeasurementOverlay";
import { isMeasurementFeature, detectionGroups, hasLatticeOverlay, toTargetDetection } from "./overlay/targetDetection";
import FeatureTooltip, { type DirectedPointTooltipState } from "./canvas/FeatureTooltip";
import CanvasControlsPopover from "./canvas/CanvasControlsPopover";
import CanvasTools from "./canvas/CanvasTools";
import { useCursorReadout } from "./hooks/useCursorReadout";
import { usePixelSampler } from "./hooks/usePixelSampler";
import { useAlgorithmHeatmap } from "./algorithms/useAlgorithmHeatmap";
import { useLoadedAlgorithm } from "./algorithms/useLoadedAlgorithm";
import { resolveRegion } from "./algorithms/region";
import UncertaintyOverlay, { UNCERTAINTY_SCALE } from "./overlay/UncertaintyOverlay";
import { isFeatureVisible } from "../../store/editor/featureGroups";
import { hasCovariance } from "../../store/editor/features";
import {
    useEditorStore,
    useShownFeatures,
    type CircleFeature,
    type Feature,
    type OverlayVisibilityKey,
    type RegionFeature,
} from "../../store/editor/useEditorStore";
import useViewportMode from "../../hooks/useViewportMode";

/** The stage toolbar's 28 px buttons grow to finger size on touch (its own buttons, the layers trigger and the zoom menu). */
const TOUCH_TOOLBAR = "[&>button]:size-10 [&>div>button]:h-10";
/** Where a tooltip sits from the pointer. */
const TOOLTIP_OFFSET_PX = 12;

export default function CanvasWorkspace() {
    const {
        imageSrc,
        imageName,
        imageWidth,
        imageHeight,
        view,
        setView,
        activeTool,
        setActiveTool,
        features,
        setRegion,
        selectedFeatureId,
        setSelectedFeatureId,
        selectedAlgorithmId,
        lastAlgorithmResult,
        featureGroupVisibility,
        overlayVisibility,
        setOverlayVisibility,
        overlayToggles,
        heatmapData,
        heatmapVisible,
        setHeatmapVisible,
        heatmapOpacity,
    } = useEditorStore(
        useShallow((s) => ({
            imageSrc: s.imageSrc,
            imageName: s.imageName,
            imageWidth: s.imageWidth,
            imageHeight: s.imageHeight,
            view: s.view,
            setView: s.setView,
            activeTool: s.activeTool,
            setActiveTool: s.setActiveTool,
            features: s.features,
            setRegion: s.setRegion,
            selectedFeatureId: s.selectedFeatureId,
            setSelectedFeatureId: s.setSelectedFeatureId,
            selectedAlgorithmId: s.selectedAlgorithmId,
            lastAlgorithmResult: s.lastAlgorithmResult,
            featureGroupVisibility: s.featureGroupVisibility,
            overlayVisibility: s.overlayVisibility,
            setOverlayVisibility: s.setOverlayVisibility,
            overlayToggles: s.overlayToggles,
            heatmapData: s.heatmapData,
            heatmapVisible: s.heatmapVisible,
            setHeatmapVisible: s.setHeatmapVisible,
            heatmapOpacity: s.heatmapOpacity,
        })),
    );

    const containerRef = useRef<HTMLDivElement>(null);
    const pointerRef = useRef({ x: 0, y: 0 });
    const [tooltip, setTooltip] = useState<DirectedPointTooltipState | null>(null);
    const { isTouchPrimary } = useViewportMode();
    const { sampleAt } = usePixelSampler(imageSrc, imageWidth, imageHeight);
    const setCursorPixel = useCursorReadout((s) => s.setPixel);
    useEffect(() => () => setCursorPixel(null), [setCursorPixel]);

    useAlgorithmHeatmap();

    /* ── What is drawn ── */

    const { region, shown } = useShownFeatures();
    const featureById = useMemo(() => new Map(shown.map((feature) => [feature.id, feature])), [shown]);
    const visible = useMemo(
        () =>
            overlayVisibility.features
                ? features.filter((feature) => isFeatureVisible(feature, featureGroupVisibility))
                : [],
        [features, featureGroupVisibility, overlayVisibility.features],
    );
    // Circles are drawn at their radius by `CircleOverlay`, boxes, lines and polylines by
    // `MeasurementOverlay`; the target overlay takes the rest.
    const circles = useMemo(
        () => visible.filter((feature): feature is CircleFeature => feature.type === "circle"),
        [visible],
    );
    const measurements = useMemo(() => visible.filter(isMeasurementFeature), [visible]);
    const detections = useMemo(
        () =>
            detectionGroups(
                visible.filter((feature) => feature.type !== "circle" && !isMeasurementFeature(feature)),
                lastAlgorithmResult,
            ).map((group) => ({
                key: group.algorithmId,
                detection: toTargetDetection(group.algorithmId, group.features, group.result),
            })),
        [visible, lastAlgorithmResult],
    );
    const selection = useMemo(() => (selectedFeatureId === null ? [] : [selectedFeatureId]), [selectedFeatureId]);
    const gridOverlay = overlayVisibility.algorithmOverlay;

    const regionSpec = useLoadedAlgorithm(selectedAlgorithmId)?.region ?? null;
    const regionVisible =
        region !== null && overlayVisibility.region && isFeatureVisible(region, featureGroupVisibility);
    const drawing = regionSpec !== null && activeTool === "REGION";

    // Corners that carry a position covariance (a corner or board detector run with Uncertainty on).
    const uncertain = useMemo(() => visible.filter(hasCovariance), [visible]);

    const image = useMemo(() => ({ width: imageWidth, height: imageHeight }), [imageWidth, imageHeight]);
    const drawRegion = (drawn: RegionFeature) => {
        // A drag too small to run on is a slip: the region there was stays.
        if (!resolveRegion(drawn, image)) return;
        setRegion(drawn);
        setSelectedFeatureId(drawn.id);
        setActiveTool("SELECT");
    };

    const hasLattice = lastAlgorithmResult ? hasLatticeOverlay(lastAlgorithmResult.algorithmId) : false;

    /* ── The layers menu ── */

    const layers = useMemo<StageLayer[]>(
        () => [
            { id: "image", label: "Image", visible: overlayVisibility.image },
            // Once a map has been computed (the results panel's "Show heatmap"), not before: an
            // unrequested map would leave the menu reporting a hidden layer after every run.
            ...(heatmapData ? [{ id: "heatmap", label: "Heatmap", visible: heatmapVisible }] : []),
            { id: "features", label: "Detected features", visible: overlayVisibility.features },
            ...(uncertain.length > 0
                ? [
                      {
                          id: "uncertainty",
                          label: `Uncertainty ×${UNCERTAINTY_SCALE}`,
                          visible: overlayVisibility.uncertainty,
                      },
                  ]
                : []),
            ...(regionSpec ? [{ id: "region", label: regionSpec.label, visible: overlayVisibility.region }] : []),
            {
                id: "algorithmOverlay",
                label: "Target overlay",
                visible: overlayVisibility.algorithmOverlay,
                disabled: !hasLattice,
            },
        ],
        [overlayVisibility, heatmapData, heatmapVisible, uncertain.length, hasLattice, regionSpec],
    );
    const onLayerVisible = useCallback(
        (id: string, next: boolean) => {
            if (id === "heatmap") setHeatmapVisible(next);
            else setOverlayVisibility(id as OverlayVisibilityKey, next);
        },
        [setHeatmapVisible, setOverlayVisibility],
    );

    /* ── Hover and tap affordances ── */

    const tooltipAt = useCallback((feature: Feature | null, client: { x: number; y: number }) => {
        const box = containerRef.current?.getBoundingClientRect();
        if (feature?.type !== "directed_point" || !box) {
            setTooltip(null);
            return;
        }
        setTooltip({
            feature,
            left: client.x - box.left + TOOLTIP_OFFSET_PX,
            top: client.y - box.top + TOOLTIP_OFFSET_PX,
        });
    }, []);

    // The mouse hovers a corner: show its numbers beside the pointer. A touch has no hover, so a tap shows them (see `onTap`).
    const onOverlayHover = useCallback(
        (hit: TargetHit | null) =>
            tooltipAt(hit ? (featureById.get(String(hit.id)) ?? null) : null, pointerRef.current),
        [featureById, tooltipAt],
    );

    const onPointerMove = (event: React.PointerEvent) => {
        pointerRef.current = { x: event.clientX, y: event.clientY };
        if (tooltip && event.pointerType !== "touch") tooltipAt(tooltip.feature, pointerRef.current);
    };

    /* ── Derived ── */

    const drawHint = regionSpec && `${isTouchPrimary ? "One finger" : "Left drag"} draws the ${regionSpec.shape}`;
    const controlHints = isTouchPrimary
        ? drawing && drawHint
            ? [drawHint, "Two fingers pan", "Pinch zooms"]
            : ["Tap selects", "Drag pans", "Pinch zooms"]
        : [drawing && drawHint ? drawHint : "Left click selects", "Right drag pans", "Wheel zooms"];

    return (
        <div
            ref={containerRef}
            data-testid="editor-canvas"
            className="w-full h-full relative overflow-hidden"
            onContextMenu={(event) => event.preventDefault()}
            onPointerMove={onPointerMove}
        >
            <FeatureTooltip tooltip={tooltip} />
            {regionSpec && (
                <CanvasTools
                    shape={regionSpec.shape}
                    drawing={drawing}
                    onDrawing={(next) => setActiveTool(next ? "REGION" : "SELECT")}
                    touch={isTouchPrimary}
                />
            )}

            {imageSrc && imageWidth > 0 && imageHeight > 0 && (
                <ImageStage
                    image={image}
                    view={view}
                    onView={setView}
                    initialView="fit"
                    panButton="right"
                    doubleClickFit={false}
                    touchPan={drawing ? "two-finger" : "one-finger"}
                    panKeys={false}
                    onHover={(point) => setCursorPixel(point ? sampleAt(point) : null)}
                    toolbar={
                        <StageToolbar {...(isTouchPrimary && { className: TOUCH_TOOLBAR })}>
                            <StageLayersMenu layers={layers} onVisibleChange={onLayerVisible} />
                            <CanvasControlsPopover lines={controlHints} />
                        </StageToolbar>
                    }
                    readout={<StageReadout />}
                    className="rounded-none border-0"
                >
                    {overlayVisibility.image && <ImageLayer src={imageSrc} alt={imageName ?? "Image"} />}

                    {heatmapData && (
                        <HeatmapLayer
                            rgba={heatmapData.rgba}
                            width={heatmapData.width}
                            height={heatmapData.height}
                            rect={heatmapData.rect}
                            opacity={heatmapOpacity}
                            visible={heatmapVisible}
                        />
                    )}

                    {detections.map(({ key, detection }) => (
                        <TargetOverlay
                            key={key}
                            detection={detection}
                            showEdges={gridOverlay && overlayToggles.edges}
                            showLabels={gridOverlay && overlayToggles.labels}
                            selectedIds={selection}
                            onHoverChange={onOverlayHover}
                            layerIdPrefix={`det-${key}`}
                        />
                    ))}

                    <MeasurementOverlay features={measurements} selectedIds={selection} layerIdPrefix="det" />

                    <CircleOverlay circles={circles} selectedIds={selection} layerIdPrefix="det" />

                    {overlayVisibility.uncertainty && <UncertaintyOverlay corners={uncertain} />}

                    <RegionLayer
                        spec={regionSpec}
                        region={regionVisible ? region : null}
                        drawing={drawing}
                        featureById={featureById}
                        selectedId={selectedFeatureId}
                        onSelect={setSelectedFeatureId}
                        onChange={setRegion}
                        onDraw={drawRegion}
                        onTap={tooltipAt}
                    />
                </ImageStage>
            )}
        </div>
    );
}
