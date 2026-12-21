/** A 2×2 position covariance, px²: `[[xx, xy], [xy, yy]]`. */
export interface PositionCovariance {
    xx: number;
    xy: number;
    yy: number;
}

/** The 1σ ellipse of a position covariance. */
export interface CovarianceEllipse {
    /** Standard deviation along the major axis, px. */
    sigmaMajor: number;
    /** Standard deviation along the minor axis, px. */
    sigmaMinor: number;
    /** Direction of the major axis, radians from +x towards +y (clockwise on screen, y down). */
    angle: number;
}

/**
 * The 1σ ellipse of `cov`: the square roots of its eigenvalues and the direction of the larger
 * one's eigenvector. `null` for a value that is not a covariance (a non-finite entry, a negative
 * variance, or a negative determinant beyond rounding).
 */
export function covarianceEllipse(cov: PositionCovariance): CovarianceEllipse | null {
    const { xx, xy, yy } = cov;
    if (![xx, xy, yy].every(Number.isFinite) || xx < 0 || yy < 0) return null;
    const mean = (xx + yy) / 2;
    const radius = Math.hypot((xx - yy) / 2, xy);
    const major = mean + radius;
    const minor = mean - radius;
    // A positive semi-definite matrix has minor >= 0; f32 rounding can leave it a hair below.
    if (minor < -1e-9 * Math.max(major, 1)) return null;
    return {
        sigmaMajor: Math.sqrt(major),
        sigmaMinor: Math.sqrt(Math.max(minor, 0)),
        angle: 0.5 * Math.atan2(2 * xy, xx - yy),
    };
}

/** The median of `values`, or `null` when there are none. */
export function median(values: readonly number[]): number | null {
    if (values.length === 0) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}
