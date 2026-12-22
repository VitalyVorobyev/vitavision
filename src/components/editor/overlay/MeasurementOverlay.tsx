import { useMemo } from "react";
import {
    AreaSet,
    MeasureOverlay,
    overlayRole,
    PointSet,
    PolylineSet,
    STAGE_HIT_PRIORITY,
    useStage,
    type AreaSetItem,
    type MarkerShape,
    type MeasurePrimitive,
    type PointSetItem,
    type PolylineSetItem,
} from "@vitavision/stage2d";

import type { LineFeature } from "../../../store/editor/useEditorStore";
import { bboxToShape, shapeRing } from "../annotations/shapeConvert";
import type { MeasurementFeature } from "./targetDetection";

/** One contour point: a disc of radius 1 screen px, so neighbours a pixel apart read as an outline. */
const CONTOUR_DOT: MarkerShape = { paint: "disc", size: 1, path: (x, y) => `M${x} ${y}h0` };
const MARKERS = { "contour-dot": CONTOUR_DOT } as const;

/** A handler is what makes `MeasureOverlay` pickable; it tracks its own hover. */
const PICKABLE = () => {};

/** How far a width's dimension line stands off the edges it joins, in screen pixels. */
const DIMENSION_OFFSET_PX = 24;

interface Items {
    boxes: AreaSetItem[];
    contour: PointSetItem[];
    traces: PolylineSetItem[];
    widths: LineFeature[];
}

function buildItems(features: readonly MeasurementFeature[]): Items {
    const items: Items = { boxes: [], contour: [], traces: [], widths: [] };
    for (const feature of features) {
        const { id } = feature;
        if (feature.type === "polyline") items.traces.push({ id, points: feature.points });
        else if (feature.type === "line") items.widths.push(feature);
        else {
            const strip = feature.meta?.kind === "caliper_region";
            items.boxes.push({
                id,
                points: shapeRing(bboxToShape(feature)),
                label: feature.label,
                role: strip ? "structure" : "feature",
            });
            const contour = feature.contour ?? [];
            for (let i = 0; i + 1 < contour.length; i += 2) {
                items.contour.push({ id: `${id}:${i}`, x: contour[i]!, y: contour[i + 1]! });
            }
        }
    }
    return items;
}

interface MeasurementOverlayProps {
    features: readonly MeasurementFeature[];
    selectedIds: readonly string[];
    /** Prefix of the hit-test layer ids. */
    layerIdPrefix: string;
}

/**
 * What an algorithm found or measured, as opposed to a calibration target's corners: boxes (with
 * the contour points of a shape match), widths as dimension lines, and traced polylines. A box is
 * picked below the hand-drawn ones, since the first match lies exactly on the box it was taught from.
 */
export default function MeasurementOverlay({ features, selectedIds, layerIdPrefix }: MeasurementOverlayProps) {
    const { image, view } = useStage();
    const { boxes, contour, traces, widths } = useMemo(() => buildItems(features), [features]);

    const dimensions = widths.map((line): MeasurePrimitive => {
        const [x1, y1, x2, y2] = line.points;
        return {
            kind: "dimension",
            id: line.id,
            x1,
            y1,
            x2,
            y2,
            label: line.label ?? "",
            offset: DIMENSION_OFFSET_PX / view.scale,
            role: "feature",
            state: selectedIds.includes(line.id) ? "selected" : "default",
        };
    });

    return (
        <>
            {boxes.length > 0 && (
                <AreaSet
                    items={boxes}
                    selectedIds={selectedIds}
                    fillOpacity={0}
                    layerId={`${layerIdPrefix}-boxes`}
                    priority={STAGE_HIT_PRIORITY.area - 1}
                    label="Detected boxes"
                />
            )}
            {contour.length > 0 && (
                <PointSet
                    items={contour}
                    kind="contour-dot"
                    markers={MARKERS}
                    labels={false}
                    halo={false}
                    pickable={false}
                    label="Contour points"
                />
            )}
            {traces.length > 0 && (
                <PolylineSet
                    items={traces}
                    stroke={overlayRole("feature")}
                    selected={selectedIds}
                    layerId={`${layerIdPrefix}-traces`}
                    label="Traces"
                />
            )}
            {dimensions.length > 0 && (
                <MeasureOverlay
                    nativeWidth={image.width}
                    nativeHeight={image.height}
                    primitives={dimensions}
                    strokeScale={view.scale}
                    onHoverChange={PICKABLE}
                    layerId={`${layerIdPrefix}-widths`}
                />
            )}
        </>
    );
}
