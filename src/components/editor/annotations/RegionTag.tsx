import { useMemo } from "react";
import { PointSet, useStage, type MarkerShape } from "@vitavision/stage2d";

import type { Feature } from "../../../store/editor/useEditorStore";
import { bboxToShape, shapeRing } from "./shapeConvert";

/** A marker that draws nothing: the tag is the stage's own label text. */
const NO_MARK: MarkerShape = { paint: "line", size: 0, path: () => "" };
const MARKERS = { none: NO_MARK } as const;

/** How far below the shape the tag sits, in screen pixels: clear of a box's handles and of the default caliper strip. */
const TAG_DROP_PX = 28;

/** Where the tag of a shape goes: under a box's lower left corner, or under a line's start. */
function anchorOf(feature: Feature): { x: number; y: number } | null {
    if (feature.type === "line") return { x: feature.points[0], y: feature.points[1] };
    if (feature.type !== "bbox") return null;
    const ring = shapeRing(bboxToShape(feature));
    return {
        x: Math.min(...ring.filter((_, i) => i % 2 === 0)),
        y: Math.max(...ring.filter((_, i) => i % 2 === 1)),
    };
}

/** The name of the hand-drawn shape the selected algorithm reads, written beside it. */
export default function RegionTag({ feature, label }: { feature: Feature; label: string }) {
    const { scale } = useStage().view;
    const items = useMemo(() => {
        const anchor = anchorOf(feature);
        return anchor ? [{ id: feature.id, x: anchor.x, y: anchor.y + TAG_DROP_PX / scale, label }] : [];
    }, [feature, label, scale]);
    return <PointSet items={items} kind="none" markers={MARKERS} pickable={false} label={label} />;
}
