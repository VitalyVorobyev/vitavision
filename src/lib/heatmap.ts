/*
 * Response maps as heatmaps: a float field coloured through a colour map, and where it sits on
 * the image. Pure, so the worker colours a map before it crosses to the main thread and the
 * tests can check every step.
 */

/** The colour maps the heatmap controls offer (the names radsym's `response_heatmap` takes). */
export type HeatmapColormap = "magma" | "jet" | "hot";

/** Where a raster sits, in image coordinates: the top-left edge of its first pixel and its extent (stage2d `HeatmapLayer`'s `rect`). */
export interface HeatmapRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** A coloured heatmap. Without `rect` it covers the image 1:1. */
export interface HeatmapImage {
    rgba: Uint8Array;
    width: number;
    height: number;
    rect?: HeatmapRect | undefined;
}

/**
 * A float map and its sampling: its pixel (i, j) is centred on the image point
 * (i / scale + offset, j / scale + offset), in the editor's frame (the centre of the image's
 * top-left pixel is (0, 0)).
 */
export interface FloatField {
    values: Float32Array;
    width: number;
    height: number;
    scale: number;
    offset: number;
}

/**
 * The most pixels a heatmap raster may have: 4096², the canvas area Safari allows. A larger
 * field is max-pooled down to fit.
 */
export const MAX_HEATMAP_PIXELS = 4096 * 4096;

type Rgb = readonly [number, number, number];

/** matplotlib's magma at t = 0, 1/8, …, 1. */
const MAGMA: readonly Rgb[] = [
    [0, 0, 4],
    [28, 16, 68],
    [79, 18, 123],
    [129, 37, 129],
    [181, 54, 122],
    [229, 80, 100],
    [251, 135, 97],
    [254, 194, 135],
    [252, 253, 191],
];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * The colour of `t` in [0, 1] (clamped) on the colour map `name`, as 0-255 RGB.
 *
 * - magma: matplotlib's, interpolated between nine samples;
 * - jet: dark blue, blue, cyan, yellow, red, dark red (MATLAB's piecewise-linear jet);
 * - hot: black, red, yellow, white.
 */
export function colormapRgb(name: HeatmapColormap, t: number): Rgb {
    const v = clamp01(Number.isFinite(t) ? t : 0);
    if (name === "jet") {
        const ch = (c: number) => Math.round(255 * clamp01(1.5 - Math.abs(4 * v - c)));
        return [ch(3), ch(2), ch(1)];
    }
    if (name === "hot") {
        const ch = (k: number) => Math.round(255 * clamp01(3 * v - k));
        return [ch(0), ch(1), ch(2)];
    }
    const pos = v * (MAGMA.length - 1);
    const i = Math.min(Math.floor(pos), MAGMA.length - 2);
    const f = pos - i;
    const [a, b] = [MAGMA[i]!, MAGMA[i + 1]!];
    return [
        Math.round(a[0] + (b[0] - a[0]) * f),
        Math.round(a[1] + (b[1] - a[1]) * f),
        Math.round(a[2] + (b[2] - a[2]) * f),
    ];
}

/**
 * The displayed level of a response `v` on a map whose largest value is `max`: the square root
 * (gamma 0.5) of `v / max`, in [0, 1]. A response is evidence where it is positive, so a negative
 * value (the ChESS response is negative over most of an image), a non-finite one and any value on
 * a map with no positive response show as 0. The square root lifts weak responses into view
 * without lifting the background: 1 % of the peak shows at 0.1.
 */
export function displayLevel(v: number, max: number): number {
    if (!(max > 0) || !(v > 0)) return 0;
    return Math.sqrt(Math.min(1, v / max));
}

/**
 * Colour a float map for display over the image: each pixel's displayed level
 * (`displayLevel`, 8-bit) picks its colour on the colour map AND sets its alpha, so a weak
 * response leaves the image untouched and a peak glows over it (the layer's opacity multiplies
 * on top). A non-finite value is fully transparent.
 */
export function colorizeField(values: Float32Array, colormap: HeatmapColormap): Uint8Array {
    let max = 0;
    for (const v of values) if (v > max) max = v;
    const lut = new Uint8Array(256 * 3);
    for (let k = 0; k < 256; k++) lut.set(colormapRgb(colormap, k / 255), k * 3);
    const rgba = new Uint8Array(values.length * 4);
    for (let p = 0; p < values.length; p++) {
        const k = Math.round(255 * displayLevel(values[p]!, max));
        if (k === 0) continue;
        const o = p * 4;
        rgba[o] = lut[k * 3]!;
        rgba[o + 1] = lut[k * 3 + 1]!;
        rgba[o + 2] = lut[k * 3 + 2]!;
        rgba[o + 3] = k;
    }
    return rgba;
}

/** The smallest integer factor that brings a width × height raster within `maxPixels`. */
export function poolFactor(width: number, height: number, maxPixels: number): number {
    let p = 1;
    while (Math.ceil(width / p) * Math.ceil(height / p) > maxPixels) p++;
    return p;
}

/** Max-pool a map by `p` × `p` blocks (the last row and column of blocks may be partial); NaN is ignored. */
export function poolMax(
    values: Float32Array,
    width: number,
    height: number,
    p: number,
): { values: Float32Array; width: number; height: number } {
    if (p === 1) return { values, width, height };
    const w = Math.ceil(width / p);
    const h = Math.ceil(height / p);
    const out = new Float32Array(w * h).fill(NaN);
    for (let y = 0; y < height; y++) {
        const row = Math.floor(y / p) * w;
        for (let x = 0; x < width; x++) {
            const v = values[y * width + x]!;
            const o = row + Math.floor(x / p);
            if (v > out[o]! || Number.isNaN(out[o]!)) out[o] = v;
        }
    }
    return { values: out, width: w, height: h };
}

/**
 * Where a raster of `width × height` pixels, each covering `p` × `p` pixels of `field`, sits on
 * the image; `undefined` when it covers the image 1:1 (the layer's default).
 *
 * The field's pixel k is centred on k / scale + offset, so its footprint starts half a field
 * pixel before that, and the raster spans `width · p` field pixels.
 */
export function fieldRect(
    field: Pick<FloatField, "scale" | "offset">,
    width: number,
    height: number,
    p: number,
): HeatmapRect | undefined {
    const { scale, offset } = field;
    if (scale === 1 && offset === 0 && p === 1) return undefined;
    const edge = offset - 0.5 / scale;
    return { x: edge, y: edge, width: (width * p) / scale, height: (height * p) / scale };
}

/** A float field as a heatmap: pooled to fit `maxPixels`, coloured, and placed. */
export function fieldHeatmap(
    field: FloatField,
    colormap: HeatmapColormap,
    maxPixels: number = MAX_HEATMAP_PIXELS,
): HeatmapImage {
    const p = poolFactor(field.width, field.height, maxPixels);
    const pooled = poolMax(field.values, field.width, field.height, p);
    return {
        rgba: colorizeField(pooled.values, colormap),
        width: pooled.width,
        height: pooled.height,
        rect: fieldRect(field, pooled.width, pooled.height, p),
    };
}
