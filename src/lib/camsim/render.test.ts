import { describe, expect, it } from "vitest";

import { CAMERA, cameraModel, DEFAULT_EFFECTS, FOCAL_PX } from "./camera";
import { renderView, type PageRaster } from "./render";

// A 20 × 15 mm page at 10 px/mm holding a smooth pattern (smooth, so supersampling does not blur it).
const PPM = 10;
const SW = 200;
const SH = 150;
const pattern = (i: number, j: number) => Math.round(128 + 100 * Math.sin(i / 7) * Math.cos(j / 9));
const gray = new Uint8Array(SW * SH);
for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) gray[j * SW + i] = pattern(i, j);
const page: PageRaster = { gray, width: SW, height: SH, pxPerMm: PPM, sampleOffsetPx: 0.5, boardOriginMm: [0, 0] };
const board = { sizeMm: [20, 15] as [number, number], centreMm: [10, 7.5] as [number, number] };
const toImageGrey = (v: number) => CAMERA.inkGrey + (v * (CAMERA.paperGrey - CAMERA.inkGrey)) / 255;

describe("renderView", () => {
    it("a fronto-parallel view at the page's own scale reproduces the page", () => {
        // One image pixel per page pixel: f / d = 10 px/mm.
        const extent = Math.max(20 / CAMERA.width, 15 / CAMERA.height);
        const fillPct = 100 * extent * PPM;
        const model = cameraModel(board, { tiltXDeg: 0, tiltYDeg: 0, rollDeg: 0, fillPct }, 0);
        expect(model.f / model.G[8]).toBeCloseTo(PPM, 9);
        const out = renderView(page, model, DEFAULT_EFFECTS, 1);
        // Image pixel u sees board x = (u - cx) / 10 + 10 mm, the page pixel i = u - (cx - 99.5).
        const du = model.cx - 99.5;
        const dv = model.cy - 74.5;
        let worst = 0;
        for (let j = 2; j < SH - 2; j++) {
            for (let i = 2; i < SW - 2; i++) {
                const got = out[(j + dv) * CAMERA.width + (i + du)]!;
                worst = Math.max(worst, Math.abs(got - toImageGrey(pattern(i, j))));
            }
        }
        expect(worst).toBeLessThanOrEqual(1.5);
        // Outside the page: the background grey.
        expect(out[0]).toBe(CAMERA.backgroundGrey);
    });

    it("noise is seeded: the same seed gives the same image, another seed another one", () => {
        const model = cameraModel(board, { tiltXDeg: 20, tiltYDeg: -10, rollDeg: 5, fillPct: 60 }, -0.1);
        const effects = { blurSigmaPx: 1, noiseSigma: 4, k1: -0.1 };
        const a = renderView(page, model, effects, 7);
        const b = renderView(page, model, effects, 7);
        const c = renderView(page, model, effects, 8);
        expect(a).toEqual(b);
        expect(a).not.toEqual(c);
    });

    it("blur keeps the mean and lowers the contrast", () => {
        const model = cameraModel(board, { tiltXDeg: 0, tiltYDeg: 0, rollDeg: 0, fillPct: 90 }, 0);
        const sharp = renderView(page, model, DEFAULT_EFFECTS, 1);
        const blurred = renderView(page, model, { ...DEFAULT_EFFECTS, blurSigmaPx: 2 }, 1);
        const stats = (img: Uint8Array) => {
            let sum = 0;
            let sq = 0;
            for (const v of img) {
                sum += v;
                sq += v * v;
            }
            const mean = sum / img.length;
            return { mean, sd: Math.sqrt(sq / img.length - mean * mean) };
        };
        const s = stats(sharp);
        const b = stats(blurred);
        expect(Math.abs(s.mean - b.mean)).toBeLessThan(0.5);
        expect(b.sd).toBeLessThan(s.sd);
    });

    it("renders the fixed camera's frame size", () => {
        const model = cameraModel(board, { tiltXDeg: 0, tiltYDeg: 0, rollDeg: 0, fillPct: 50 }, 0);
        expect(renderView(page, model, DEFAULT_EFFECTS, 1)).toHaveLength(CAMERA.width * CAMERA.height);
        expect(model.f).toBe(FOCAL_PX);
    });
});
