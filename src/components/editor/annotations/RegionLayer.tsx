import { useMemo, useState } from "react";
import {
    AreaSet,
    ContourEditor,
    DraftShape,
    overlayRole,
    PolylineSet,
    ShapeEditor,
    StageSurface,
    useStage,
    useStageHitTest,
    type StageDrag,
    type StagePress,
} from "@vitavision/stage2d";

import type { Feature, LineFeature, RegionFeature } from "../../../store/editor/useEditorStore";
import type { RegionSpec } from "../algorithms/types";
import { movedLineEnd, movedRegion, regionFromDrag, type Point2 } from "./drawing";
import RegionTag from "./RegionTag";
import { bboxToShape, shapeRing, shapeToBbox } from "./shapeConvert";

/** The overlay role the region is painted in: the model's, as opposed to a detection's. */
const ROLE = "model";

interface RegionLayerProps {
    /** The region the selected algorithm reads; `null` when it reads none, and then nothing is drawn or drawable. */
    spec: RegionSpec | null;
    /** The drawn region, unless it is hidden. */
    region: RegionFeature | null;
    /** The next drag draws a region. */
    drawing: boolean;
    /** Every feature by id, so a hit on any layer (a detection's too) maps back to its feature. */
    featureById: ReadonlyMap<string, Feature>;
    selectedId: string | null;
    onSelect: (id: string | null) => void;
    /** The region as it is moved and resized: called on every move of the pointer. */
    onChange: (region: RegionFeature) => void;
    /** A drag drew a region. */
    onDraw: (region: RegionFeature) => void;
    /** A touch tap picked a feature (or the background): the touch counterpart of hovering it. */
    onTap: (feature: Feature | null, client: Point2) => void;
}

const lineEnds = ([x0, y0, x1, y1]: LineFeature["points"]): Point2[] => [
    { x: x0, y: y0 },
    { x: x1, y: y1 },
];

/**
 * The region the selected algorithm reads, and the canvas's one press target, in the order they
 * must stack: the surface under the handles, above every layer it hit-tests.
 *
 * A press is a hit-test (`useStageHitTest`, across the detection overlays' layers too), never a
 * handler on an element: a hit selects, and on the region also starts moving it. A selected region
 * has handles: `ShapeEditor`'s on a box, the two ends of a line.
 */
export default function RegionLayer({
    spec,
    region,
    drawing,
    featureById,
    selectedId,
    onSelect,
    onChange,
    onDraw,
    onTap,
}: RegionLayerProps) {
    const { hitTest } = useStageHitTest();
    const stage = useStage();
    const [draft, setDraft] = useState<{ from: Point2; to: Point2 } | null>(null);

    const editing = !drawing && region !== null && region.id === selectedId;
    const selection = useMemo(() => (selectedId === null ? [] : [selectedId]), [selectedId]);
    const box = region?.type === "bbox" ? region : null;
    const line = region?.type === "line" ? region : null;
    const boxItems = useMemo(
        () => (box && !editing ? [{ id: box.id, points: shapeRing(bboxToShape(box)), role: ROLE } as const] : []),
        [box, editing],
    );
    const lineItems = useMemo(() => (line ? [{ id: line.id, points: line.points }] : []), [line]);

    const beginDraw = (shape: RegionSpec["shape"], { point: from }: StagePress): StageDrag => ({
        onMove: (to) => setDraft({ from, to }),
        onEnd: (to, _event, moved) => {
            setDraft(null);
            if (moved) onDraw(regionFromDrag(shape, from, to));
        },
        onCancel: () => setDraft(null),
    });

    const beginSelect = (press: StagePress): StageDrag => {
        const hit = hitTest(press.point, press.radius);
        const feature = hit ? (featureById.get(String(hit.id)) ?? null) : null;
        const pick = () => {
            onSelect(feature?.id ?? null);
            if (press.touch) onTap(feature, press.client);
        };
        const grabbed = region !== null && feature?.id === region.id ? region : null;
        // A finger picks up only a region that is already selected; on anything else it may start a pan,
        // so a touch selects at the release of a tap.
        if (press.touch && !(grabbed && editing)) {
            return {
                onEnd: (_point, _event, moved) => {
                    if (!moved) pick();
                },
            };
        }
        pick();
        if (!grabbed) return {};
        // `ContourEditor`'s handles are 5 px: near an end counts as on it, within the pointer's own tolerance.
        const nearEnd =
            editing && grabbed.type === "line"
                ? lineEnds(grabbed.points).findIndex(
                      (end) =>
                          Math.hypot(end.x - press.point.x, end.y - press.point.y) <= stage.imageLength(press.radius),
                  )
                : -1;
        const moveTo = (p: Point2) => {
            const delta = { x: p.x - press.point.x, y: p.y - press.point.y };
            onChange(
                grabbed.type === "line" && nearEnd >= 0
                    ? movedLineEnd(grabbed, nearEnd, delta)
                    : movedRegion(grabbed, delta),
            );
        };
        return {
            claimsTouch: true,
            onMove: moveTo,
            onEnd: (p, _event, moved) => {
                if (moved) moveTo(p);
            },
            onCancel: () => onChange(grabbed),
        };
    };

    return (
        <>
            {boxItems.length > 0 && <AreaSet items={boxItems} role={ROLE} selectedIds={selection} label="Region" />}
            {lineItems.length > 0 && (
                <PolylineSet items={lineItems} stroke={overlayRole(ROLE)} selected={selection} label="Region" />
            )}
            {spec && region && <RegionTag feature={region} label={spec.label} />}
            {spec && <DraftShape shape={draft && { kind: spec.shape === "box" ? "rect" : "line", ...draft }} />}
            <StageSurface
                onPress={(press) => (drawing && spec ? beginDraw(spec.shape, press) : beginSelect(press))}
                cursor={drawing ? "crosshair" : undefined}
            />
            {editing && spec && box && (
                <ShapeEditor
                    kind="rect"
                    value={bboxToShape(box)}
                    label={spec.label}
                    onValueChange={(shape) => onChange({ ...box, ...shapeToBbox(shape) })}
                />
            )}
            {editing && spec && line && (
                <ContourEditor
                    points={lineEnds(line.points)}
                    closed={false}
                    editable
                    stroke={overlayRole("selection")}
                    label={spec.label}
                    // Below the line's own layer: a hit must name the region, not the editor's segment.
                    priority={-1}
                    onChange={([start, end, ...more]) => {
                        // The editor can insert a vertex; a line has two.
                        if (start && end && more.length === 0) {
                            onChange({ ...line, points: [start.x, start.y, end.x, end.y] });
                        }
                    }}
                />
            )}
        </>
    );
}
