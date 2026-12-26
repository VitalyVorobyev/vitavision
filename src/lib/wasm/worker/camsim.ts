/**
 * The camera view of a generated target: render the printed page with the library's own
 * renderer, warp it through the simulated camera (`src/lib/camsim`), and return the image with
 * its ground truth.
 *
 * The page is rendered at 10 px/mm (254 dpi), not at the generator's print DPI: the renderers
 * snap edges to whole pixels, and at 10 px/mm every 0.1 mm position lands on a pixel edge, so
 * the page raster matches the geometry exactly (measured: a fronto-parallel render reproduces
 * the chessboard corners to 0.000 px). Very large custom pages drop to 5 or 2 px/mm.
 *
 * The last page raster is cached, so a pose change only re-warps. PNG decoding and encoding are
 * injected: the worker uses `createImageBitmap` / `OffscreenCanvas`, the bun scripts `pngjs`.
 */

import type { PageConfig, TargetConfig } from "../../../components/targetgen/types";
import { toPrintableDocument } from "../../../components/targetgen/printableDocument";
import { toRinggridRenderOptions } from "../../../components/targetgen/ringgridTarget";
import { resolvePageDimensions } from "../../../components/targetgen/svg/paperConstants";
import {
    cameraModel,
    clampEffects,
    clampPose,
    NOISE_SEED,
    type CameraEffects,
    type PlacedPose,
} from "../../camsim/camera";
import { renderView, type PageRaster, type RenderTimings } from "../../camsim/render";
import { boardGeometry, type BoardGeometry } from "../../camsim/targetGeometry";
import { makeTruth, type CameraTruth } from "../../camsim/truth";
import { handleRenderTargetBundle } from "./calibTargets";
import { handleRenderRinggridBundle, handleRinggridTarget } from "./ringgrid";

export interface SimulateCameraRequest {
    target: TargetConfig;
    page: PageConfig;
    pose: PlacedPose;
    effects: CameraEffects;
    /** Noise seed; left out, the same one for every view (`NOISE_SEED`). */
    seed?: number;
}

export interface SimulateCameraResult {
    /** The camera image as an 8-bit PNG. */
    png: Uint8Array;
    width: number;
    height: number;
    truth: CameraTruth;
    /** Milliseconds: page render (0 when cached), warp, effects, PNG encode. */
    timings: { pageMs: number; warpMs: number; effectsMs: number; encodeMs: number };
}

export interface GrayImage {
    gray: Uint8Array;
    width: number;
    height: number;
}

export interface CameraSimDeps {
    decodePng: (png: Uint8Array) => Promise<GrayImage>;
    encodePng: (gray: Uint8Array, width: number, height: number) => Promise<Uint8Array>;
}

/** Raster scale for a page: 10 px/mm unless the page would exceed 16 MP. */
export function pagePxPerMm(widthMm: number, heightMm: number): number {
    for (const ppm of [10, 5, 2]) if (widthMm * heightMm * ppm * ppm <= 16e6) return ppm;
    return 1;
}

/**
 * The page to render a calib-targets board on: the same page, widened or heightened by under a
 * pixel when centring would put the board's corner between two pixels. calib-targets snaps every
 * edge to a whole pixel, so on Letter (215.9 mm) a 140 mm board starting at 37.95 mm would be
 * drawn half a pixel off its geometry (measured: 0.2 px median truth error). Less than 0.1 mm of
 * paper is invisible in the camera image; the truth follows the page actually rendered.
 */
export function pixelAlignedPage(target: TargetConfig, page: PageConfig, ppm: number): PageConfig {
    const { widthMm, heightMm } = resolvePageDimensions(page);
    const [ox, oy] = boardGeometry(target, page).boardOriginMm;
    const pad = (originMm: number) => {
        const frac = originMm * ppm - Math.floor(originMm * ppm);
        return frac < 1e-6 || frac > 1 - 1e-6 ? 0 : (2 * (1 - frac)) / ppm;
    };
    const [dw, dh] = [pad(ox), pad(oy)];
    if (dw === 0 && dh === 0) return page;
    return {
        ...page,
        sizeKind: "custom",
        orientation: "portrait",
        customWidthMm: widthMm + dw,
        customHeightMm: heightMm + dh,
    };
}

interface CachedPage {
    key: string;
    raster: PageRaster;
    geometry: BoardGeometry;
}

async function renderPage(
    target: TargetConfig,
    page: PageConfig,
    deps: CameraSimDeps,
): Promise<Omit<CachedPage, "key">> {
    const { widthMm, heightMm } = resolvePageDimensions(page);
    const ppm = pagePxPerMm(widthMm, heightMm);
    let png: Uint8Array;
    let geometry: BoardGeometry;
    let sampleOffsetPx: number;
    if (target.targetType === "ringgrid") {
        const bundle = await handleRenderRinggridBundle(
            await handleRinggridTarget(target.config),
            JSON.stringify({ ...toRinggridRenderOptions(page), png_dpi: ppm * 25.4 }),
        );
        png = bundle.png;
        geometry = boardGeometry(target, page, bundle.dxf);
        // ringgrid fills a pixel when its index (not its centre) is inside a shape: measured on
        // a 10 px/mm render, a marker's inner disc is centred on index x·ppm, not x·ppm − 0.5.
        sampleOffsetPx = 0;
    } else {
        const renderPage = pixelAlignedPage(target, page, ppm);
        png = (await handleRenderTargetBundle(toPrintableDocument(target, { ...renderPage, pngDpi: ppm * 25.4 }))).png;
        geometry = boardGeometry(target, renderPage);
        // calib-targets fills pixels by area, with edges on pixel boundaries.
        sampleOffsetPx = 0.5;
    }
    const img = await deps.decodePng(png);
    const raster: PageRaster = { ...img, pxPerMm: ppm, sampleOffsetPx, boardOriginMm: geometry.boardOriginMm };
    return { raster, geometry };
}

/** A simulator holding the last page raster. */
export function createCameraSimulator(deps: CameraSimDeps) {
    let cached: CachedPage | null = null;
    return async function simulate(req: SimulateCameraRequest): Promise<SimulateCameraResult> {
        const key = JSON.stringify({ target: req.target, page: req.page });
        let pageMs = 0;
        if (cached?.key !== key) {
            const t0 = performance.now();
            cached = { key, ...(await renderPage(req.target, req.page, deps)) };
            pageMs = performance.now() - t0;
        }
        const { raster, geometry } = cached;
        const pose = clampPose(req.pose);
        const effects = clampEffects(req.effects);
        const model = cameraModel(geometry, pose, effects.k1);
        const timings: RenderTimings = { warpMs: 0, effectsMs: 0 };
        const gray = renderView(raster, model, effects, req.seed ?? NOISE_SEED, timings);
        const t1 = performance.now();
        const png = await deps.encodePng(gray, model.width, model.height);
        return {
            png,
            width: model.width,
            height: model.height,
            truth: makeTruth(geometry.kind, model, geometry.points, geometry.masterOffsetMm),
            timings: { pageMs, warpMs: timings.warpMs, effectsMs: timings.effectsMs, encodeMs: performance.now() - t1 },
        };
    };
}

/** PNG decode / encode with the worker's `createImageBitmap` and `OffscreenCanvas`. */
export const workerPngCodec: CameraSimDeps = {
    async decodePng(png) {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(png)], { type: "image/png" }), {
            colorSpaceConversion: "none",
            premultiplyAlpha: "none",
        });
        const { width, height } = bitmap;
        const ctx = new OffscreenCanvas(width, height).getContext("2d");
        if (!ctx) throw new Error("Failed to create an OffscreenCanvas 2D context");
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        const rgba = ctx.getImageData(0, 0, width, height).data;
        const gray = new Uint8Array(width * height);
        for (let i = 0; i < gray.length; i++) gray[i] = rgba[i * 4]!;
        return { gray, width, height };
    },
    async encodePng(gray, width, height) {
        const rgba = new Uint8ClampedArray(width * height * 4);
        for (let i = 0; i < gray.length; i++) {
            const v = gray[i]!;
            rgba[i * 4] = v;
            rgba[i * 4 + 1] = v;
            rgba[i * 4 + 2] = v;
            rgba[i * 4 + 3] = 255;
        }
        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Failed to create an OffscreenCanvas 2D context");
        ctx.putImageData(new ImageData(rgba, width, height), 0, 0);
        const blob = await canvas.convertToBlob({ type: "image/png" });
        return new Uint8Array(await blob.arrayBuffer());
    },
};
