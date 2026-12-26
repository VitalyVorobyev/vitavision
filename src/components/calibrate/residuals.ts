import type { CalibrationReport, Residual } from "../../lib/calibration/report";

/** Of the photo's width: how long the root-mean-square residual is drawn, and the longest one at most. */
const RMS_SHARE = 0.025;
const MAX_SHARE = 0.2;

/**
 * How many times their length the residuals are drawn: 1, 2 or 5 times a power of ten, one for all
 * photos of a result, so that a bad photo looks bad next to a good one.
 */
export function residualScale({ rmsPx, views, frame }: CalibrationReport): number {
    const max = Math.max(...views.map((v) => v.maxPx));
    const limit = Math.min((RMS_SHARE * frame.width) / rmsPx, (MAX_SHARE * frame.width) / max);
    if (!Number.isFinite(limit) || limit <= 1) return 1;
    const decade = 10 ** Math.floor(Math.log10(limit));
    return decade * (limit >= 5 * decade ? 5 : limit >= 2 * decade ? 2 : 1);
}

/** The residuals as `VectorField` takes them: from the detected point to where the camera model puts it. */
export function residualVectors(residuals: readonly Residual[]): { anchors: number[]; vectors: number[] } {
    const drawn = residuals.flatMap(({ observedPx, projectedPx }) =>
        projectedPx ? [{ observedPx, projectedPx }] : [],
    );
    return {
        anchors: drawn.flatMap((r) => r.observedPx),
        vectors: drawn.flatMap(({ observedPx: [x, y], projectedPx: [u, v] }) => [u - x, v - y]),
    };
}
