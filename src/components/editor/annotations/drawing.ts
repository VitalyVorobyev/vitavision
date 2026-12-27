import { v4 as uuidv4 } from "uuid";

import { REGION_COLORS } from "../../../store/editor/featureColors";
import type { LineFeature, RegionFeature } from "../../../store/editor/useEditorStore";
import type { RegionSpec } from "../algorithms/types";

/*
 * What a drawing or moving gesture makes of a region. Coordinates are the stage's image
 * coordinates (the centre of pixel `i` at `i`), stored as they are.
 */

export interface Point2 {
    x: number;
    y: number;
}

/** The region a drag from `from` to `to` draws. */
export function regionFromDrag(shape: RegionSpec["shape"], from: Point2, to: Point2): RegionFeature {
    const base = { id: uuidv4(), source: "manual" } as const;
    if (shape === "line") {
        return { ...base, type: "line", points: [from.x, from.y, to.x, to.y], color: REGION_COLORS.line };
    }
    return {
        ...base,
        type: "bbox",
        x: Math.min(from.x, to.x),
        y: Math.min(from.y, to.y),
        width: Math.abs(to.x - from.x),
        height: Math.abs(to.y - from.y),
        rotation: 0,
        color: REGION_COLORS.bbox,
    };
}

/** `region` moved by `delta`. A bbox turns about its corner, so moving the corner moves it whatever its rotation. */
export function movedRegion(region: RegionFeature, delta: Point2): RegionFeature {
    if (region.type === "bbox") return { ...region, x: region.x + delta.x, y: region.y + delta.y };
    const points = region.points.map((v, i) => v + (i % 2 === 0 ? delta.x : delta.y)) as LineFeature["points"];
    return { ...region, points };
}

/** `line` with one end (0 or 1) moved by `delta`. */
export function movedLineEnd(line: LineFeature, end: number, delta: Point2): LineFeature {
    const points = line.points.map((v, i) =>
        Math.floor(i / 2) === end ? v + (i % 2 === 0 ? delta.x : delta.y) : v,
    ) as LineFeature["points"];
    return { ...line, points };
}
