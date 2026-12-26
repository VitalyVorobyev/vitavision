/**
 * The simulated camera: a fixed pinhole camera looking at a planar target, with an optional
 * one-coefficient radial distortion. Pure math, no DOM: the worker renders with it
 * (`render.ts`) and the editor maps target points to image pixels with it (`truth.ts`).
 *
 * Frames and conventions:
 * - **Board frame**: millimetres on the target plane, origin at the board's top-left, x right,
 *   y down (the frame the detectors report target coordinates in).
 * - **Camera frame**: x right, y down, z forward. The board centre sits on the optical axis at
 *   distance `d`, or beside it at the same depth when the pose has an offset; the board is rotated by R = Rz(roll) · Ry(tiltY) · Rx(tiltX) about its centre.
 * - **Normalised coordinates**: (X/Z, Y/Z), then distorted by `1 + k1 r²`.
 * - **Image pixels**: pixel-centre convention — integer coordinates are pixel centres, so the
 *   pixel (i, j) covers [i - 0.5, i + 0.5) × [j - 0.5, j + 0.5). u = f·x + cx.
 */

export type Mat3 = [number, number, number, number, number, number, number, number, number];

/** The fixed camera of the simulation (v1: one camera, no sensor model). */
export const CAMERA = {
    width: 1280,
    height: 960,
    hfovDeg: 60,
    /** Samples per pixel along each axis (2 → 2 × 2 = 4 samples per pixel). */
    supersample: 2,
    /** Grey level outside the printed page. */
    backgroundGrey: 110,
    /** Grey levels the page's white and black map to. */
    paperGrey: 240,
    inkGrey: 40,
} as const;

/** Focal length in pixels for the fixed horizontal field of view. */
export const FOCAL_PX = CAMERA.width / 2 / Math.tan(((CAMERA.hfovDeg / 2) * Math.PI) / 180);

export interface CameraPose {
    tiltXDeg: number;
    tiltYDeg: number;
    rollDeg: number;
    /** The board's larger relative extent, fronto-parallel, as a percentage of the frame. */
    fillPct: number;
}

/** A pose whose board may sit beside the optical axis (the calibration sample set). */
export interface PlacedPose extends CameraPose {
    /**
     * Where the board's centre lands without distortion, as a percentage of the frame's width and
     * height from the principal point. Left out: on the optical axis.
     */
    offsetPct?: [number, number];
}

export interface CameraEffects {
    /** Gaussian blur sigma in pixels; 0 is off. */
    blurSigmaPx: number;
    /** Additive Gaussian noise sigma in grey levels; 0 is off. */
    noiseSigma: number;
    /** Radial distortion coefficient on normalised coordinates; 0 is off. */
    k1: number;
}

export const DEFAULT_POSE: CameraPose = { tiltXDeg: 15, tiltYDeg: -10, rollDeg: 0, fillPct: 70 };
export const DEFAULT_EFFECTS: CameraEffects = { blurSigmaPx: 0, noiseSigma: 0, k1: 0 };

/** Slider ranges of the Camera controls (and the clamp `clampPose` / `clampEffects` apply). */
export const POSE_LIMITS = {
    tiltDeg: 60,
    rollDeg: 180,
    fillPct: { min: 20, max: 100 },
    offsetPct: 50,
    blurSigmaPx: 3,
    noiseSigma: 10,
    /** |k1| ≤ 0.25 keeps the forward distortion monotonic across the whole 1280 × 960 frame. */
    k1: 0.25,
} as const;

/** The noise seed: fixed, so the same pose and effects always give the same image. */
export const NOISE_SEED = 0x5eed;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function clampPose(p: PlacedPose): PlacedPose {
    return {
        tiltXDeg: clamp(p.tiltXDeg, -POSE_LIMITS.tiltDeg, POSE_LIMITS.tiltDeg),
        tiltYDeg: clamp(p.tiltYDeg, -POSE_LIMITS.tiltDeg, POSE_LIMITS.tiltDeg),
        rollDeg: clamp(p.rollDeg, -POSE_LIMITS.rollDeg, POSE_LIMITS.rollDeg),
        fillPct: clamp(p.fillPct, POSE_LIMITS.fillPct.min, POSE_LIMITS.fillPct.max),
        ...(p.offsetPct && {
            offsetPct: [
                clamp(p.offsetPct[0], -POSE_LIMITS.offsetPct, POSE_LIMITS.offsetPct),
                clamp(p.offsetPct[1], -POSE_LIMITS.offsetPct, POSE_LIMITS.offsetPct),
            ],
        }),
    };
}

export function clampEffects(e: CameraEffects): CameraEffects {
    return {
        blurSigmaPx: clamp(e.blurSigmaPx, 0, POSE_LIMITS.blurSigmaPx),
        noiseSigma: clamp(e.noiseSigma, 0, POSE_LIMITS.noiseSigma),
        k1: clamp(e.k1, -POSE_LIMITS.k1, POSE_LIMITS.k1),
    };
}

// ── 3 × 3 helpers (row-major) ────────────────────────────────────────────────

export function mul3(a: Mat3, b: Mat3): Mat3 {
    const out = new Array<number>(9).fill(0) as Mat3;
    for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++)
            out[r * 3 + c] = a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!;
    return out;
}

export function invert3(m: Mat3): Mat3 {
    const [a, b, c, d, e, f, g, h, i] = m;
    const A = e * i - f * h;
    const B = -(d * i - f * g);
    const C = d * h - e * g;
    const det = a * A + b * B + c * C;
    if (Math.abs(det) < 1e-300) throw new Error("singular 3x3 matrix");
    return [
        A / det,
        -(b * i - c * h) / det,
        (b * f - c * e) / det,
        B / det,
        (a * i - c * g) / det,
        -(a * f - c * d) / det,
        C / det,
        -(a * h - b * g) / det,
        (a * e - b * d) / det,
    ];
}

/** Apply a homography to (x, y); null when the point maps to or behind the line at infinity. */
export function applyH(h: Mat3, x: number, y: number): [number, number] | null {
    const w = h[6] * x + h[7] * y + h[8];
    if (!(w > 1e-12)) return null;
    return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
}

/** R = Rz(roll) · Ry(tiltY) · Rx(tiltX). */
export function rotationMatrix(pose: Pick<CameraPose, "tiltXDeg" | "tiltYDeg" | "rollDeg">): Mat3 {
    const rad = Math.PI / 180;
    const a = pose.tiltXDeg * rad;
    const b = pose.tiltYDeg * rad;
    const c = pose.rollDeg * rad;
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
    return [
        cz * cy,
        cz * sy * sx - sz * cx,
        cz * sy * cx + sz * sx,
        sz * cy,
        sz * sy * sx + cz * cx,
        sz * sy * cx - cz * sx,
        -sy,
        cy * sx,
        cy * cx,
    ];
}

/** Distance (mm) at which a fronto-parallel board's larger relative extent fills `fillPct` of the frame. */
export function distanceForFill(boardWidthMm: number, boardHeightMm: number, fillPct: number): number {
    const extent = Math.max(boardWidthMm / CAMERA.width, boardHeightMm / CAMERA.height);
    return (FOCAL_PX * extent) / (fillPct / 100);
}

/**
 * Everything needed to map a board point to an image pixel. Plain JSON: it travels from the
 * worker to the editor store with the image.
 */
export interface CameraModel {
    width: number;
    height: number;
    f: number;
    cx: number;
    cy: number;
    k1: number;
    /** Board mm (homogeneous) → normalised, undistorted camera coordinates (homogeneous). */
    G: Mat3;
}

/** The board's extent: its size and its centre, both in board mm. */
export interface BoardExtent {
    sizeMm: [number, number];
    centreMm: [number, number];
}

/** The camera that sees `board` under `pose`: its centre on the optical axis (or `offsetPct` beside it), at the distance `fillPct` sets. */
export function cameraModel(board: BoardExtent, pose: PlacedPose, k1: number): CameraModel {
    const R = rotationMatrix(pose);
    const d = distanceForFill(board.sizeMm[0], board.sizeMm[1], pose.fillPct);
    // X_cam = R (X_board - centre) + (tx, ty, d), with X_board = (x, y, 0).
    const [ox, oy] = board.centreMm;
    const [offsetX, offsetY] = pose.offsetPct ?? [0, 0];
    const tx = ((offsetX / 100) * CAMERA.width * d) / FOCAL_PX;
    const ty = ((offsetY / 100) * CAMERA.height * d) / FOCAL_PX;
    const G: Mat3 = [
        R[0],
        R[1],
        tx - R[0] * ox - R[1] * oy,
        R[3],
        R[4],
        ty - R[3] * ox - R[4] * oy,
        R[6],
        R[7],
        d - R[6] * ox - R[7] * oy,
    ];
    return {
        width: CAMERA.width,
        height: CAMERA.height,
        f: FOCAL_PX,
        cx: (CAMERA.width - 1) / 2,
        cy: (CAMERA.height - 1) / 2,
        k1,
        G,
    };
}

/** The pinhole homography board mm → undistorted image pixels, K · G. */
export function homographyPx(m: CameraModel): Mat3 {
    return mul3([m.f, 0, m.cx, 0, m.f, m.cy, 0, 0, 1], m.G);
}

export function distort(k1: number, x: number, y: number): [number, number] {
    const s = 1 + k1 * (x * x + y * y);
    return [x * s, y * s];
}

/** Map a board point (mm) to an image pixel (pixel-centre convention); null behind the camera. */
export function projectBoardPoint(m: CameraModel, x: number, y: number): [number, number] | null {
    const n = applyH(m.G, x, y);
    if (!n) return null;
    const [xd, yd] = distort(m.k1, n[0], n[1]);
    return [m.f * xd + m.cx, m.f * yd + m.cy];
}

/**
 * Undistortion for `1 + k1 r²` as a radius lookup: the factor r_u / r_d tabulated against r_d
 * on [0, rdMax] by Newton's method, NaN where the distorted radius has no preimage (past the
 * fold of a strong barrel distortion). Read it back with linear interpolation
 * (`makeUndistortScale`, or inline in the warp's inner loop).
 */
export function undistortTable(k1: number, rdMax: number, samples = 4096): { table: Float64Array; step: number } {
    const step = rdMax / (samples - 1);
    const table = new Float64Array(samples).fill(1);
    if (k1 === 0) return { table, step };
    // For k1 < 0 the forward map r(1 + k1 r²) peaks at r* = 1/sqrt(-3 k1).
    const rFold = k1 < 0 ? 1 / Math.sqrt(-3 * k1) : Infinity;
    const rdFold = k1 < 0 ? rFold * (1 + k1 * rFold * rFold) : Infinity;
    let ru = 0;
    for (let i = 1; i < samples; i++) {
        const rd = i * step;
        if (rd >= rdFold) {
            table[i] = NaN;
            continue;
        }
        if (ru === 0) ru = rd;
        for (let it = 0; it < 30; it++) {
            const next = ru - (ru * (1 + k1 * ru * ru) - rd) / (1 + 3 * k1 * ru * ru);
            const done = Math.abs(next - ru) < 1e-15;
            ru = Math.min(next, rFold);
            if (done) break;
        }
        table[i] = ru / rd;
    }
    return { table, step };
}

/** r_u / r_d as a function of r_d (see `undistortTable`); NaN outside [0, rdMax] or past the fold. */
export function makeUndistortScale(k1: number, rdMax: number): (rd: number) => number {
    const { table, step } = undistortTable(k1, rdMax);
    const last = table.length - 1;
    return (rd: number) => {
        const t = rd / step;
        const i = Math.floor(t);
        if (i >= last) return i === last && t === last ? table[last]! : NaN;
        const a = t - i;
        return table[i]! * (1 - a) + table[i + 1]! * a;
    };
}
