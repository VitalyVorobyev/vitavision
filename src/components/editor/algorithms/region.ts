import { v4 as uuidv4 } from "uuid";
import type { RotatedShape } from "@vitavision/stage2d";

import type { BoxRegion, LineRegion, RunRegion } from "../../../lib/types";
import { REGION_COLORS } from "../../../store/editor/featureColors";
import type { LineFeature, RegionFeature, SampleId } from "../../../store/editor/useEditorStore";
import { bboxToShape, shapeRing, shapeToBbox, type BBoxGeometry } from "../annotations/shapeConvert";
import type { AlgorithmDefinition } from "./types";

/*
 * The region an algorithm reads: a hand-drawn box or line, one per algorithm and image.
 *
 * Features and the WASM libraries share one frame, pixel centres: coordinate `i` is the centre of
 * pixel `i`, so a line is passed as it is drawn. A box is a block of whole pixels to the libraries
 * and an outline to the editor, and the outline of the block `x … x + width - 1` runs from
 * `x - 0.5` to `x + width - 0.5`. `pixelsInBox` and `pixelBoxShape` are the only two places that
 * half pixel appears, one for each direction.
 */

/** A box with a shorter side has too little in it to search for (pixels). */
const MIN_BOX_SIDE = 8;
/** A shorter line has no room for an edge and its surroundings (pixels). */
const MIN_LINE_LENGTH = 5;

interface ImageSize {
    width: number;
    height: number;
}

/** The whole pixels a drawn box covers: its axis-aligned bounds, clipped to the image. `null` when too few are left. */
function pixelsInBox(bbox: BBoxGeometry, image: ImageSize): BoxRegion | null {
    const ring = shapeRing(bboxToShape(bbox));
    const xs = ring.filter((_, i) => i % 2 === 0);
    const ys = ring.filter((_, i) => i % 2 === 1);
    const firstPixel = (edge: number) => Math.max(0, Math.round(edge + 0.5));
    const x = firstPixel(Math.min(...xs));
    const y = firstPixel(Math.min(...ys));
    const width = Math.min(image.width, Math.round(Math.max(...xs) + 0.5)) - x;
    const height = Math.min(image.height, Math.round(Math.max(...ys) + 0.5)) - y;
    return width >= MIN_BOX_SIDE && height >= MIN_BOX_SIDE ? { shape: "box", x, y, width, height } : null;
}

/** The outline of a block of whole pixels. */
export function pixelBoxShape(box: BoxRegion): RotatedShape {
    return {
        cx: box.x + box.width / 2 - 0.5,
        cy: box.y + box.height / 2 - 0.5,
        width: box.width,
        height: box.height,
        rotation: 0,
    };
}

function lineRegion([x0, y0, x1, y1]: LineFeature["points"]): LineRegion | null {
    return Math.hypot(x1 - x0, y1 - y0) >= MIN_LINE_LENGTH ? { shape: "line", x0, y0, x1, y1 } : null;
}

/** The region a run reads from what is drawn; `null` when that is too small, or a box outside the image. */
export function resolveRegion(feature: RegionFeature, image: ImageSize): RunRegion | null {
    return feature.type === "bbox" ? pixelsInBox(feature, image) : lineRegion(feature.points);
}

/** The size of a region as the panel shows it: `120 × 80 px`, or a line's length. */
export function describeRegion(region: RunRegion): string {
    return region.shape === "box"
        ? `${region.width} × ${region.height} px`
        : `${Math.hypot(region.x1 - region.x0, region.y1 - region.y0).toFixed(1)} px`;
}

/** The hand-drawn feature that stands for a region; `resolveRegion` reads the same region back from it. */
export function regionFeature(region: RunRegion): RegionFeature {
    const base = { id: uuidv4(), source: "manual" } as const;
    if (region.shape === "line") {
        const { x0, y0, x1, y1 } = region;
        return { ...base, type: "line", points: [x0, y0, x1, y1], color: REGION_COLORS.line };
    }
    return { ...base, type: "bbox", ...shapeToBbox(pixelBoxShape(region)), color: REGION_COLORS.bbox };
}

/** The region an algorithm starts with on a sample image, or `null`: one that reads none, or an image without one. */
export function sampleRegion(
    { region, sampleRegions }: Pick<AlgorithmDefinition, "region" | "sampleRegions">,
    sampleId: SampleId,
): RegionFeature | null {
    const start = sampleRegions?.[sampleId];
    return region && start ? regionFeature(start) : null;
}
