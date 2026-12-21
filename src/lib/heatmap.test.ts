import { describe, expect, it } from "vitest";

import { colorizeField, colormapRgb, displayLevel, fieldHeatmap, fieldRect, poolFactor, poolMax } from "./heatmap";

describe("colormapRgb", () => {
    it("runs each map between its end colours", () => {
        expect(colormapRgb("magma", 0)).toEqual([0, 0, 4]);
        expect(colormapRgb("magma", 1)).toEqual([252, 253, 191]);
        expect(colormapRgb("jet", 0)).toEqual([0, 0, 128]);
        expect(colormapRgb("jet", 0.5)).toEqual([128, 255, 128]);
        expect(colormapRgb("jet", 1)).toEqual([128, 0, 0]);
        expect(colormapRgb("hot", 0)).toEqual([0, 0, 0]);
        expect(colormapRgb("hot", 1 / 3)).toEqual([255, 0, 0]);
        expect(colormapRgb("hot", 1)).toEqual([255, 255, 255]);
    });

    it("clamps t, and reads NaN as 0", () => {
        expect(colormapRgb("magma", -1)).toEqual(colormapRgb("magma", 0));
        expect(colormapRgb("hot", 2)).toEqual(colormapRgb("hot", 1));
        expect(colormapRgb("jet", NaN)).toEqual(colormapRgb("jet", 0));
    });

    it("brightens monotonically along magma and hot", () => {
        for (const name of ["magma", "hot"] as const) {
            let last = -1;
            for (let t = 0; t <= 1; t += 0.05) {
                const [r, g, b] = colormapRgb(name, t);
                const luma = 0.299 * r + 0.587 * g + 0.114 * b;
                expect(luma).toBeGreaterThanOrEqual(last);
                last = luma;
            }
        }
    });
});

describe("displayLevel", () => {
    it("is the square root of the normalised response, so weak responses show", () => {
        expect(displayLevel(100, 100)).toBe(1);
        expect(displayLevel(25, 100)).toBe(0.5);
        expect(displayLevel(1, 100)).toBeCloseTo(0.1, 12);
        expect(displayLevel(1e-4, 1)).toBeCloseTo(0.01, 12);
    });

    it("shows negative, non-finite and off-map values as 0, and clamps above the max", () => {
        expect(displayLevel(-5, 100)).toBe(0);
        expect(displayLevel(Number.NaN, 100)).toBe(0);
        expect(displayLevel(3, 0)).toBe(0);
        expect(displayLevel(3, -1)).toBe(0);
        expect(displayLevel(200, 100)).toBe(1);
    });
});

describe("colorizeField", () => {
    const px = (rgba: Uint8Array, i: number) => Array.from(rgba.slice(i * 4, i * 4 + 4));

    it("colours by the displayed level and sets alpha to it: background clear, peaks opaque", () => {
        const rgba = colorizeField(new Float32Array([-5, 0, 25, 100, NaN, 1]), "hot");
        // Negative, zero and NaN leave the image untouched.
        expect(px(rgba, 0)).toEqual([0, 0, 0, 0]);
        expect(px(rgba, 1)).toEqual([0, 0, 0, 0]);
        expect(px(rgba, 4)).toEqual([0, 0, 0, 0]);
        // A quarter of the peak shows at level 0.5: half-transparent, mid-colour.
        expect(px(rgba, 2)).toEqual([...colormapRgb("hot", 128 / 255), 128]);
        // The peak is the colour map's last colour, opaque.
        expect(px(rgba, 3)).toEqual([255, 255, 255, 255]);
        // 1 % of the peak is still visible (level 0.1), faintly.
        expect(px(rgba, 5)).toEqual([...colormapRgb("hot", 26 / 255), 26]);
    });

    it("alpha rises with the response", () => {
        const values = new Float32Array([0.001, 0.01, 0.1, 0.5, 1]);
        const rgba = colorizeField(values, "magma");
        const alphas = Array.from(values, (_, i) => rgba[i * 4 + 3]!);
        expect(alphas).toEqual([...alphas].sort((a, b) => a - b));
        expect(alphas[0]).toBeGreaterThan(0);
        expect(alphas[4]).toBe(255);
    });

    it("draws nothing for a map with no positive value", () => {
        expect(Array.from(colorizeField(new Float32Array([-1, -2]), "magma"))).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    });
});

describe("pooling", () => {
    it("finds the smallest factor that fits", () => {
        expect(poolFactor(4096, 3072, 4096 * 4096)).toBe(1);
        expect(poolFactor(8192, 6144, 4096 * 4096)).toBe(2);
        expect(poolFactor(5, 5, 4)).toBe(3);
    });

    it("keeps the maximum of each block, partial blocks included, ignoring NaN", () => {
        // 3 × 3 pooled by 2: blocks [0,1]×[0,1], [2]×[0,1], [0,1]×[2], [2]×[2]
        const v = new Float32Array([1, 5, 2, NaN, 3, 4, 7, 0, 6]);
        const out = poolMax(v, 3, 3, 2);
        expect(out.width).toBe(2);
        expect(out.height).toBe(2);
        expect(Array.from(out.values)).toEqual([5, 4, 7, 6]);
    });
});

describe("fieldRect", () => {
    it("leaves an image-resolution map to the layer's default", () => {
        expect(fieldRect({ scale: 1, offset: 0 }, 640, 480, 1)).toBeUndefined();
    });

    it("places a 2× map whose pixel k is centred on k / 2", () => {
        // Pixel 0 is centred on 0, so its footprint starts a quarter pixel left of the image's centre-0.
        expect(fieldRect({ scale: 2, offset: 0 }, 2048, 1152, 1)).toEqual({
            x: -0.25,
            y: -0.25,
            width: 1024,
            height: 576,
        });
    });

    it("places an upscaled map with its offset, and a pooled one over the same extent", () => {
        const field = { scale: 4, offset: -0.25 };
        const r1 = fieldRect(field, 4096, 2304, 1)!;
        const r2 = fieldRect(field, 2048, 1152, 2)!;
        expect(r1).toEqual({ x: -0.375, y: -0.375, width: 1024, height: 576 });
        expect(r2).toEqual(r1);
    });
});

describe("fieldHeatmap", () => {
    it("pools a field above the pixel limit and keeps its placement", () => {
        const field = { values: new Float32Array(16).map((_, i) => i), width: 4, height: 4, scale: 2, offset: 0 };
        const map = fieldHeatmap(field, "jet", 4);
        expect([map.width, map.height]).toEqual([2, 2]);
        expect(map.rgba.length).toBe(16);
        expect(map.rect).toEqual({ x: -0.25, y: -0.25, width: 2, height: 2 });
    });
});
