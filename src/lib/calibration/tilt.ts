/**
 * Whether the views are tilted enough, and in enough directions, to measure the focal length.
 *
 * A view constrains the camera matrix through two conditions (Zhang 2000): the target's x and y
 * axes, read off the image through the camera, must come out orthogonal and equally long. If the
 * camera's metric is wrong by a small symmetric matrix D (relative errors of fx and fy on the
 * diagonal, shifts of cx and cy beside it), a view with target axes r1, r2 in the camera frame
 * misses the conditions by
 *
 *     (r1' D r1 - r2' D r2) / 2   and   r1' D r2.
 *
 * For an error s common to fx and fy that is s sin²θ / 2 at tilt θ: a target facing the camera says
 * nothing about the focal length. Least squares over all views, with fx/fy, cx and cy free, gives
 * how well s is determined; `effectiveTiltDeg` states it as the tilt at which views tilted evenly
 * all round would determine it equally well. Views tilted all the same way, or by one angle to
 * either side of one axis, give 0 whatever the angle.
 */

export type Quaternion = readonly [x: number, y: number, z: number, w: number];

/** The target's x and y axes in the camera frame: the first two columns of the rotation matrix. */
function targetAxes([x, y, z, w]: Quaternion): [number[], number[]] {
    return [
        [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
        [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    ];
}

/** Angle between the target's normal and the optical axis; which way the normal points does not matter. */
export function tiltDeg([x, y]: Quaternion): number {
    const nz = 1 - 2 * (x * x + y * y);
    return (Math.acos(Math.min(1, Math.abs(nz))) * 180) / Math.PI;
}

/** See the head of this file; `rotations` are the solver's `cam_se3_target` of the views. */
export function effectiveTiltDeg(rotations: readonly Quaternion[]): number {
    // Normal equations of the unknowns fx/fy, cx, cy and, last, s. Eliminating the first three
    // leaves on the diagonal what the views say about s alone.
    const m = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    for (const rotation of rotations) {
        const [a, b] = targetAxes(rotation) as [[number, number, number], [number, number, number]];
        const length = [0, 1].map((i) => (a[i]! ** 2 - b[i]! ** 2) / 2) as [number, number];
        const angle = [0, 1].map((i) => a[i]! * b[i]!) as [number, number];
        const rows = [
            [length[0] - length[1], a[0] * a[2] - b[0] * b[2], a[1] * a[2] - b[1] * b[2], length[0] + length[1]],
            [angle[0] - angle[1], a[0] * b[2] + a[2] * b[0], a[1] * b[2] + a[2] * b[1], angle[0] + angle[1]],
        ];
        for (const row of rows) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m[i]![j]! += row[i]! * row[j]!;
    }
    const n = rotations.length;
    for (let k = 0; k < 3; k++) {
        const pivot = m[k]![k]!;
        // Undetermined on its own: it is then free to take up what it shares with s.
        if (pivot < 1e-9 * n) continue;
        for (let i = k + 1; i < 4; i++) {
            const factor = m[i]![k]! / pivot;
            for (let j = k; j < 4; j++) m[i]![j]! -= factor * m[k]![j]!;
        }
    }
    // One view at tilt θ has s-information sin⁴θ / 4.
    const sin4 = Math.max(0, (4 * m[3]![3]!) / n);
    return (Math.asin(Math.min(1, sin4 ** 0.25)) * 180) / Math.PI;
}

/**
 * Below this effective tilt the focal length's sigma is more than twice what 20° gives, the middle
 * of the recommended 15° to 30°, and grows as 1 / sin² of the angle. Measured with the solver on
 * simulated points (`scripts/test-calibration.ts`).
 */
export const WEAK_TILT_DEG = 12;
