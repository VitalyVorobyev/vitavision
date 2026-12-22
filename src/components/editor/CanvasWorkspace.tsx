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
import { Button } from "@vitavision/ui";
import { useShallow } from "zustand/react/shallow";

import AnnotationLayer from "./annotations/AnnotationLayer";
import CircleOverlay from "./overlay/CircleOverlay";
import MeasurementOverlay from "./overlay/MeasurementOverlay";
import {
    isDetectionFeature,
    isMeasurementFeature,
    detectionGroups,
    hasLatticeOverlay,
    toTargetDetection,
} from "./overlay/targetDetection";
import FeatureTooltip, { type DirectedPointTooltipState } from "./canvas/FeatureTooltip";
import CanvasControlsPopover from "./canvas/CanvasControlsPopover";
import { useCursorReadout } from "./hooks/useCursorReadout";
import { usePixelSampler } from "./hooks/usePixelSampler";
import { useDrawing } from "./hooks/useDrawing";
import { useAlgorithmHeatmap } from "./algorithms/useAlgorithmHeatmap";
import { useLoadedAlgorithm } from "./algorithms/useLoadedAlgorithm";
import { useRunRegion } from "./algorithms/useRunRegion";
import UncertaintyOverlay, { UNCERTAINTY_SCALE } from "./overlay/UncertaintyOverlay";
import { isFeatureVisible } from "../../store/editor/featureGroups";
import {
    useEditorStore,
    type CircleFeature,
    type DirectedPointFeature,
    type Feature,
    type OverlayVisibilityKey,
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
        toolVersion,
        features,
        addFeature,
        updateFeature,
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
            toolVersion: s.toolVersion,
            features: s.features,
            addFeature: s.addFeature,
            updateFeature: s.updateFeature,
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

    const drawing = useDrawing(activeTool, toolVersion, addFeature);

    /* ── What is drawn ── */

    const featureById = useMemo(() => new Map(features.map((feature) => [feature.id, feature])), [features]);
    const visibleGroups = useMemo(
        () => features.filter((feature) => isFeatureVisible(feature, featureGroupVisibility)),
        [features, featureGroupVisibility],
    );
    const visible = useMemo(
        () => (overlayVisibility.features ? visibleGroups.filter(isDetectionFeature) : []),
        [visibleGroups, overlayVisibility.features],
    );
    const annotations = useMemo(
        () => (overlayVisibility.annotations ? visibleGroups.filter((feature) => !isDetectionFeature(feature)) : []),
        [visibleGroups, overlayVisibility.annotations],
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
                key: group.key,
                detection: toTargetDetection(group.algorithmId, group.features, group.result),
            })),
        [visible, lastAlgorithmResult],
    );
    const selection = useMemo(() => (selectedFeatureId === null ? [] : [selectedFeatureId]), [selectedFeatureId]);
    const gridOverlay = overlayVisibility.algorithmOverlay;

    const runRegion = useRunRegion(useLoadedAlgorithm(selectedAlgorithmId));
    const region = runRegion?.resolved
        ? { featureId: runRegion.resolved.featureId, label: runRegion.spec.label }
        : null;

    // Corners that carry a position covariance (chess-corners with Uncertainty on).
    const uncertain = useMemo(
        () =>
            visible.filter(
                (feature): feature is DirectedPointFeature =>
                    feature.type === "directed_point" && feature.covariance !== undefined,
            ),
        [visible],
    );

    const image = useMemo(() => ({ width: imageWidth, height: imageHeight }), [imageWidth, imageHeight]);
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
            { id: "annotations", label: "Manual annotations", visible: overlayVisibility.annotations },
            {
                id: "algorithmOverlay",
                label: "Target overlay",
                visible: overlayVisibility.algorithmOverlay,
                disabled: !hasLattice,
            },
        ],
        [overlayVisibility, heatmapData, heatmapVisible, uncertain.length, hasLattice],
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

    const drawsShapes = activeTool === "POLYLINE" || activeTool === "POLYGON";
    const controlHints = isTouchPrimary
        ? [
              activeTool === "SELECT" ? "Tap selects or edits" : "Tap uses the active tool",
              activeTool === "SELECT" ? "Drag pans the canvas" : "Two fingers pan",
              "Pinch zooms",
              ...(drawsShapes ? ["Use Finish shape to complete the outline"] : []),
          ]
        : [
              activeTool === "SELECT" ? "Left click selects or edits" : "Left click uses the active tool",
              "Right drag pans",
              "Wheel zooms",
              ...(drawsShapes ? ["Double click finishes the shape"] : []),
          ];

    return (
        <div
            ref={containerRef}
            data-testid="editor-canvas"
            className="w-full h-full relative overflow-hidden"
            onContextMenu={(event) => event.preventDefault()}
            onPointerMove={onPointerMove}
        >
            {!imageSrc && (
                <div className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none gap-2">
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="36"
                        height="36"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-fg-muted/40"
                    >
                        <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                        <circle cx="9" cy="9" r="2" />
                        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                    </svg>
                    <p className="text-sm text-fg-muted/60">Drop an image here or use the gallery</p>
                </div>
            )}

            <FeatureTooltip tooltip={tooltip} />
            {isTouchPrimary && drawsShapes && drawing.hasVertices && (
                <div className="absolute top-3 left-3 z-20">
                    <Button onClick={() => drawing.finish()} className="shadow-xs">
                        Finish shape
                    </Button>
                </div>
            )}

            {imageSrc && imageWidth > 0 && imageHeight > 0 && (
                <ImageStage
                    image={image}
                    view={view}
                    onView={setView}
                    initialView="fit"
                    panButton="right"
                    doubleClickFit={false}
                    touchPan={activeTool === "SELECT" ? "one-finger" : "two-finger"}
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
                    {overlayVisibility.image && (
                        <ImageLayer src={imageSrc} alt={imageName ?? "Image under annotation"} />
                    )}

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

                    <AnnotationLayer
                        tool={activeTool}
                        drawing={drawing}
                        annotations={annotations}
                        featureById={featureById}
                        selectedId={selectedFeatureId}
                        region={region}
                        onSelect={setSelectedFeatureId}
                        onUpdate={updateFeature}
                        onTap={tooltipAt}
                    />
                </ImageStage>
            )}
        </div>
    );
}
