import { useMemo } from "react";
import { EllipseSet, type EllipseSetItem } from "@vitavision/stage2d";

import { covarianceEllipse } from "../../../lib/covariance";
import type { DirectedPointFeature } from "../../../store/editor/useEditorStore";

/**
 * How much the 1σ ellipses are magnified. A ChESS corner's σ is about 0.1 px (median σ major,
 * chess-corners 2.1.1: 0.10-0.12 px on the chessboard, ChArUco and marker-board samples with the
 * editor's ChESS start, 0.06-0.12 px with Radon), invisible at true size. At ×50 the median
 * ellipse is 3-6 px across its semi-axis, and on those samples no two neighbouring corners'
 * ellipses overlap with either start (the tightest pair, on the ChArUco sample, would touch at ×58).
 */
export const UNCERTAINTY_SCALE = 50;

/** The 1σ position-covariance ellipse of each corner, magnified `UNCERTAINTY_SCALE` times. Decorative: not pickable. */
export default function UncertaintyOverlay({ corners }: { corners: readonly DirectedPointFeature[] }) {
    const items = useMemo<EllipseSetItem[]>(
        () =>
            corners.flatMap((corner) => {
                const ellipse = corner.covariance ? covarianceEllipse(corner.covariance) : null;
                if (!ellipse) return [];
                return [
                    {
                        id: corner.id,
                        x: corner.x,
                        y: corner.y,
                        rx: ellipse.sigmaMajor * UNCERTAINTY_SCALE,
                        ry: ellipse.sigmaMinor * UNCERTAINTY_SCALE,
                        angle: ellipse.angle,
                    },
                ];
            }),
        [corners],
    );
    if (items.length === 0) return null;
    return <EllipseSet items={items} role="model" pickable={false} />;
}
