/**
 * Render the camera view of a printed page: inverse warp with 2 × 2 supersampling and bilinear
 * sampling of the page raster, then the optional effects (Gaussian blur, seeded additive
 * noise). Pure TypeScript on typed arrays, so it runs in the worker and under bun alike.
 */

import { CAMERA, undistortTable, invert3, type CameraEffects, type CameraModel } from "./camera";

/** A rendered page as 8-bit grey, with the scale and placement that tie it to the board frame. */
export interface PageRaster {
    gray: Uint8Array;
    width: number;
    height: number;
    pxPerMm: number;
    /**
     * Where a raster sample sits inside its pixel: pixel index i holds the page at
     * (i + sampleOffsetPx) / pxPerMm mm. 0.5 when the renderer fills pixels by area (edges on
     * pixel boundaries, as calib-targets does); 0 when it tests the pixel index itself (ringgrid).
     */
    sampleOffsetPx: number;
    /** The board frame's origin on the page, in page mm. */
    boardOriginMm: [number, number];
}

export interface RenderTimings {
    warpMs: number;
    effectsMs: number;
}

/** xorshift32 → uniform in [0, 1). */
function makeRng(seed: number): () => number {
    let s = seed >>> 0 || 1;
    return () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return (s >>> 0) / 4294967296;
    };
}

function gaussianBlur(img: Float32Array, w: number, h: number, sigma: number): void {
    const r = Math.max(1, Math.ceil(3 * sigma));
    const k = new Float32Array(2 * r + 1);
    let sum = 0;
    for (let i = -r; i <= r; i++) {
        const v = Math.exp((-i * i) / (2 * sigma * sigma));
        k[i + r] = v;
        sum += v;
    }
    for (let i = 0; i < k.length; i++) k[i]! /= sum;
    const tmp = new Float32Array(img.length);
    for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
            let a = 0;
            for (let i = -r; i <= r; i++) {
                const xx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i;
                a += k[i + r]! * img[row + xx]!;
            }
            tmp[row + x] = a;
        }
    }
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            let a = 0;
            for (let i = -r; i <= r; i++) {
                const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i;
                a += k[i + r]! * tmp[yy * w + x]!;
            }
            img[y * w + x] = a;
        }
    }
}

function addNoise(img: Float32Array, sigma: number, seed: number): void {
    const rnd = makeRng(seed);
    for (let i = 0; i < img.length; i += 2) {
        const u1 = Math.max(rnd(), 1e-12);
        const u2 = rnd();
        const m = sigma * Math.sqrt(-2 * Math.log(u1));
        img[i]! += m * Math.cos(2 * Math.PI * u2);
        if (i + 1 < img.length) img[i + 1]! += m * Math.sin(2 * Math.PI * u2);
    }
}

/** The camera image of `page` under `model`, as 8-bit grey (width × height of the model). */
export function renderView(
    page: PageRaster,
    model: CameraModel,
    effects: CameraEffects,
    seed: number,
    timings?: RenderTimings,
): Uint8Array {
    const t0 = performance.now();
    const { width: W, height: H, f, cx, cy } = model;
    const Gi = invert3(model.G);
    const ss = CAMERA.supersample;
    const { gray: src, width: SW, height: SH, pxPerMm, sampleOffsetPx } = page;
    const [ox, oy] = page.boardOriginMm;
    const ink = CAMERA.inkGrey;
    const span = (CAMERA.paperGrey - CAMERA.inkGrey) / 255;
    const bg = CAMERA.backgroundGrey;
    const hasK1 = model.k1 !== 0;
    const { table: lut, step: lutStep } = undistortTable(model.k1, Math.hypot(W / 2 + 1, H / 2 + 1) / f);
    const lutLast = lut.length - 1;

    const out = new Float32Array(W * H);
    for (let py = 0; py < H; py++) {
        for (let px = 0; px < W; px++) {
            let acc = 0;
            for (let sy = 0; sy < ss; sy++) {
                for (let sx = 0; sx < ss; sx++) {
                    let x = (px + (sx + 0.5) / ss - 0.5 - cx) / f;
                    let y = (py + (sy + 0.5) / ss - 0.5 - cy) / f;
                    if (hasK1) {
                        // r_u / r_d from the table, linearly interpolated
                        const t = Math.sqrt(x * x + y * y) / lutStep;
                        const i = t | 0;
                        const s = i < lutLast ? lut[i]! + (lut[i + 1]! - lut[i]!) * (t - i) : NaN;
                        if (!(s > 0)) {
                            acc += bg;
                            continue;
                        }
                        x *= s;
                        y *= s;
                    }
                    const w = Gi[6] * x + Gi[7] * y + Gi[8];
                    let val = bg;
                    if (w > 0) {
                        // board mm → page mm → raster index
                        const qx = ((Gi[0] * x + Gi[1] * y + Gi[2]) / w + ox) * pxPerMm - sampleOffsetPx;
                        const qy = ((Gi[3] * x + Gi[4] * y + Gi[5]) / w + oy) * pxPerMm - sampleOffsetPx;
                        if (qx >= 0 && qy >= 0 && qx < SW - 1 && qy < SH - 1) {
                            const x0 = qx | 0;
                            const y0 = qy | 0;
                            const fx = qx - x0;
                            const fy = qy - y0;
                            const i = y0 * SW + x0;
                            const v =
                                (src[i]! * (1 - fx) + src[i + 1]! * fx) * (1 - fy) +
                                (src[i + SW]! * (1 - fx) + src[i + SW + 1]! * fx) * fy;
                            val = ink + v * span;
                        }
                    }
                    acc += val;
                }
            }
            out[py * W + px] = acc / (ss * ss);
        }
    }
    const t1 = performance.now();
    if (effects.blurSigmaPx > 0) gaussianBlur(out, W, H, effects.blurSigmaPx);
    if (effects.noiseSigma > 0) addNoise(out, effects.noiseSigma, seed);
    const g8 = new Uint8Array(W * H);
    for (let i = 0; i < out.length; i++) g8[i] = Math.max(0, Math.min(255, Math.round(out[i]!)));
    if (timings) {
        timings.warpMs = t1 - t0;
        timings.effectsMs = performance.now() - t1;
    }
    return g8;
}
