import { shapeCorner, shapeFromCorner, shapeHandlePoint, type RotatedShape } from "@vitavision/stage2d";

import type { BBoxFeature } from "../../../store/editor/useEditorStore";

/*
 * The store keeps a rotated bbox the way the exported feature JSON says it: its top-left corner
 * `(x, y)`, `width`, `height` and `rotation` in DEGREES, clockwise on screen, ABOUT THAT CORNER.
 * The stage works on a `RotatedShape` instead: centre, full extents and RADIANS about the centre.
 * These functions are the only place the two meet.
 */

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** The geometry of a bbox feature. */
export type BBoxGeometry = Pick<BBoxFeature, "x" | "y" | "width" | "height" | "rotation">;

/** The shape a bbox draws as: the same rectangle, turned about its centre. */
export function bboxToShape(bbox: BBoxGeometry): RotatedShape {
    return shapeFromCorner({ x: bbox.x, y: bbox.y }, bbox.width, bbox.height, bbox.rotation * DEG_TO_RAD);
}

/** The bbox geometry of an edited shape: the corner the rotation is about, the size, and degrees. */
export function shapeToBbox(shape: RotatedShape): BBoxGeometry {
    const corner = shapeCorner(shape);
    return {
        x: corner.x,
        y: corner.y,
        width: shape.width,
        height: shape.height,
        rotation: shape.rotation * RAD_TO_DEG,
    };
}

/** The four corners of a rotated rectangle as a flat ring `[x0, y0, …]`, clockwise from the top-left. */
export function shapeRing(shape: RotatedShape): number[] {
    return (["nw", "ne", "se", "sw"] as const).flatMap((handle) => {
        const p = shapeHandlePoint(shape, handle);
        return [p.x, p.y];
    });
}
