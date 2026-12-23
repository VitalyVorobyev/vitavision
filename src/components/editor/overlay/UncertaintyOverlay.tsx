import { useMemo } from "react";
import { EllipseSet, type EllipseSetItem } from "@vitavision/stage2d";

import { covarianceEllipse } from "../../../lib/covariance";
import type { CornerWithCovariance } from "../../../store/editor/editorTypes";

/**
 * How much the 1σ ellipses are magnified. A corner's σ is 0.05-0.06 px (median σ major,
 * chess-corners 2.2.0 on the chessboard, ChArUco and marker-board samples, ChESS and Radon) or
 * 0.10-0.12 px (the board detectors, calib-targets 0.18.1), invisible at true size. At ×50 those are
 * 3-6 px, and neighbours stay apart: the tightest pairs would touch at ×73 (ChESS, on the ChArUco
 * sample) and ×142 (a board detector). The exception is a point the fit barely determines, which
 * is meant to stand out: one on the marker-board sample has a σ of 4 px.
 */
export const UNCERTAINTY_SCALE = 50;

/** The 1σ position-covariance ellipse of each corner, magnified `UNCERTAINTY_SCALE` times. Decorative: not pickable. */
export default function UncertaintyOverlay({ corners }: { corners: readonly CornerWithCovariance[] }) {
    const items = useMemo<EllipseSetItem[]>(
        () =>
            corners.flatMap((corner) => {
                const ellipse = covarianceEllipse(corner.covariance);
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
