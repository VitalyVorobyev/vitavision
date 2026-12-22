import type { RotatedShape } from "@vitavision/stage2d";

import type { BBoxFeature } from "../../../store/editor/useEditorStore";
import { shapeToBbox } from "../annotations/shapeConvert";

/** A found copy of a taught region: the region's box moved onto it, labelled with its score. */
export function matchFeature(match: {
    id: string;
    algorithmId: string;
    runId: string;
    kind: string;
    shape: RotatedShape;
    score: number;
    contour?: number[];
}): BBoxFeature {
    const { id, algorithmId, runId, kind, shape, score, contour } = match;
    const geometry = shapeToBbox(shape);
    return {
        id,
        type: "bbox",
        source: "algorithm",
        algorithmId,
        runId,
        readonly: true,
        ...geometry,
        label: score.toFixed(2),
        ...(contour && { contour }),
        meta: { kind, score, rotation: geometry.rotation },
    };
}
