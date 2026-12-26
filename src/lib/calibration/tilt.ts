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

import type { PointPair } from "./correspondences";
import type { ImageFrame } from "./orientation";

type Vec3 = [number, number, number];

export type Quaternion = readonly [x: number, y: number, z: number, w: number];

/** The target's x and y axes in the camera frame: the first two columns of the rotation matrix. */
function targetAxes([x, y, z, w]: Quaternion): [Vec3, Vec3] {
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
export const effectiveTiltDeg = (rotations: readonly Quaternion[]): number =>
    effectiveTiltOf(rotations.map(targetAxes));

function effectiveTiltOf(views: ReadonlyArray<readonly [Vec3, Vec3]>): number {
    // Normal equations of the unknowns fx/fy, cx, cy and, last, s. Eliminating the first three
    // leaves on the diagonal what the views say about s alone.
    const m = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    for (const [a, b] of views) {
        const length = [0, 1].map((i) => (a[i]! ** 2 - b[i]! ** 2) / 2) as [number, number];
        const angle = [0, 1].map((i) => a[i]! * b[i]!) as [number, number];
        const rows = [
            [length[0] - length[1], a[0] * a[2] - b[0] * b[2], a[1] * a[2] - b[1] * b[2], length[0] + length[1]],
            [angle[0] - angle[1], a[0] * b[2] + a[2] * b[0], a[1] * b[2] + a[2] * b[1], angle[0] + angle[1]],
        ];
        for (const row of rows) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m[i]![j]! += row[i]! * row[j]!;
    }
    const n = views.length;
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

/** The first two columns of the homography from the target's plane to `points`' pixels, less `centre` and over `unit`. */
function homographyAxes(points: readonly PointPair[], centre: readonly [number, number], unit: number): [Vec3, Vec3] {
    const mean = (i: 0 | 1) => points.reduce((sum, p) => sum + p.targetM[i], 0) / points.length;
    const [mx, my] = [mean(0), mean(1)];
    const size = Math.max(...points.map(({ targetM: [x, y] }) => Math.hypot(x - mx, y - my)));
    // Least squares for the eight entries, the ninth being 1: the target's middle is in front of the camera.
    const m = Array.from({ length: 8 }, () => new Array<number>(9).fill(0));
    for (const { targetM, imagePx } of points) {
        const [x, y] = [(targetM[0] - mx) / size, (targetM[1] - my) / size];
        const [u, v] = [(imagePx[0] - centre[0]) / unit, (imagePx[1] - centre[1]) / unit];
        for (const row of [
            [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
            [0, 0, 0, x, y, 1, -v * x, -v * y, v],
        ]) {
            for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) m[i]![j]! += row[i]! * row[j]!;
        }
    }
    for (let k = 0; k < 8; k++) {
        for (let i = k + 1; i < 8; i++) {
            const factor = m[i]![k]! / m[k]![k]!;
            for (let j = k; j < 9; j++) m[i]![j]! -= factor * m[k]![j]!;
        }
    }
    const h = new Array<number>(8).fill(0);
    for (let i = 7; i >= 0; i--) {
        const rest = h.reduce((sum, value, j) => (j > i ? sum + value * m[i]![j]! : sum), 0);
        h[i] = (m[i]![8]! - rest) / m[i]![i]!;
    }
    return [
        [h[0]!, h[3]!, h[6]!],
        [h[1]!, h[4]!, h[7]!],
    ];
}

/**
 * `effectiveTiltDeg` before there is a calibration, to tell whether a set of views that the solver
 * refused lacks tilt. The camera is taken as square pixels with the centre of the image as its
 * principal point; the focal length is what then suits all views best. Views that face the camera say
 * nothing about it, and the longer it is taken, the more tilt their distortion would pass for: a
 * weak pull to the image's larger side, a common lens, decides there.
 */
export function estimatedTiltDeg(views: ReadonlyArray<readonly PointPair[]>, { width, height }: ImageFrame): number {
    const unit = Math.max(width, height);
    const axes = views.map((points) => homographyAxes(points, [(width - 1) / 2, (height - 1) / 2], unit));
    // Both of Zhang's conditions are linear in g = 1 / f².
    const pull = 1e-5 * views.length; // a tenth of what views at some 12° say
    let [pp, pq] = [pull, -pull];
    for (const [a, b] of axes) {
        const scale = a[0] ** 2 + a[1] ** 2 + b[0] ** 2 + b[1] ** 2;
        for (const [p, q] of [
            [a[0] * b[0] + a[1] * b[1], a[2] * b[2]],
            [(a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2) / 2, (a[2] ** 2 - b[2] ** 2) / 2],
        ] as const) {
            pp += (p / scale) ** 2;
            pq += (p * q) / scale ** 2;
        }
    }
    const g = Math.max(1 / 10 ** 2, -pq / pp); // no lens longer than ten times the image
    const inFront = ([x, y, z]: Vec3): Vec3 => {
        const [cx, cy] = [x * Math.sqrt(g), y * Math.sqrt(g)];
        const length = Math.hypot(cx, cy, z);
        return [cx / length, cy / length, z / length];
    };
    return effectiveTiltOf(axes.map(([a, b]) => [inFront(a), inFront(b)] as const));
}
