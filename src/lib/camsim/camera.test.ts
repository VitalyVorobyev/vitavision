import { describe, expect, it } from "vitest";

import {
    applyH,
    CAMERA,
    cameraModel,
    distanceForFill,
    distort,
    FOCAL_PX,
    homographyPx,
    makeUndistortScale,
    mul3,
    projectBoardPoint,
    rotationMatrix,
    type Mat3,
} from "./camera";

const board = { sizeMm: [220, 160] as [number, number], centreMm: [110, 80] as [number, number] };
const flat = { tiltXDeg: 0, tiltYDeg: 0, rollDeg: 0, fillPct: 70 };

describe("pose → homography", () => {
    it("focal length gives a 60° horizontal field of view", () => {
        expect(2 * Math.atan(CAMERA.width / 2 / FOCAL_PX) * (180 / Math.PI)).toBeCloseTo(60, 10);
    });

    it("the rotation is orthonormal with determinant 1", () => {
        const R = rotationMatrix({ tiltXDeg: 25, tiltYDeg: -20, rollDeg: 8 });
        const Rt: Mat3 = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
        const I = mul3(R, Rt);
        [1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((v, i) => expect(I[i]).toBeCloseTo(v, 12));
    });

    it("fronto-parallel: the board centre is the principal point and the board fills the requested fraction", () => {
        const m = cameraModel(board, flat, 0);
        const c = projectBoardPoint(m, 110, 80)!;
        expect(c[0]).toBeCloseTo(m.cx, 9);
        expect(c[1]).toBeCloseTo(m.cy, 9);
        const left = projectBoardPoint(m, 0, 80)!;
        const right = projectBoardPoint(m, 220, 80)!;
        // 220 / 1280 > 160 / 960, so the width is the extent that fills 70 %.
        expect((right[0] - left[0]) / CAMERA.width).toBeCloseTo(0.7, 9);
        expect(distanceForFill(220, 160, 70)).toBeCloseTo((FOCAL_PX * 220) / (0.7 * CAMERA.width), 9);
    });

    it("an offset moves the board's centre by that share of the frame and keeps its depth", () => {
        const tilted = { tiltXDeg: 25, tiltYDeg: -20, rollDeg: 8, fillPct: 50 };
        const centred = cameraModel(board, tilted, 0);
        const m = cameraModel(board, { ...tilted, offsetPct: [15, -10] }, 0);
        const c = projectBoardPoint(m, 110, 80)!;
        expect(c[0]).toBeCloseTo(m.cx + 0.15 * CAMERA.width, 9);
        expect(c[1]).toBeCloseTo(m.cy - 0.1 * CAMERA.height, 9);
        expect(m.G.slice(6)).toEqual(centred.G.slice(6));
        expect(cameraModel(board, { ...tilted, offsetPct: [0, 0] }, 0)).toEqual(centred);
    });

    it("roll 90° turns the board's x axis into the image's y axis", () => {
        const m = cameraModel(board, { ...flat, rollDeg: 90 }, 0);
        const c = projectBoardPoint(m, 110, 80)!;
        const px = projectBoardPoint(m, 120, 80)!;
        expect(px[0] - c[0]).toBeCloseTo(0, 9);
        expect(px[1] - c[1]).toBeGreaterThan(0);
    });

    it("K · G and the projection agree without distortion, and a tilt foreshortens one side", () => {
        const m = cameraModel(board, { tiltXDeg: 25, tiltYDeg: -20, rollDeg: 8, fillPct: 70 }, 0);
        const H = homographyPx(m);
        for (const [x, y] of [
            [0, 0],
            [220, 0],
            [37.5, 121.25],
            [220, 160],
        ] as const) {
            const a = applyH(H, x, y)!;
            const b = projectBoardPoint(m, x, y)!;
            expect(a[0]).toBeCloseTo(b[0], 9);
            expect(a[1]).toBeCloseTo(b[1], 9);
        }
        const tilted = cameraModel(board, { ...flat, tiltXDeg: 30 }, 0);
        const width = (y: number) => projectBoardPoint(tilted, 220, y)![0] - projectBoardPoint(tilted, 0, y)![0];
        expect(width(0)).not.toBeCloseTo(width(160), 1);
    });
});

describe("radial distortion", () => {
    it.each([-0.25, -0.1, 0.1, 0.25])("undistortion inverts distortion across the frame (k1 = %s)", (k1) => {
        const rdMax = Math.hypot(CAMERA.width / 2 + 1, CAMERA.height / 2 + 1) / FOCAL_PX;
        const undistortScale = makeUndistortScale(k1, rdMax);
        for (let i = 1; i <= 40; i++) {
            const angle = i * 0.7;
            const rd = (rdMax * i) / 41;
            const [xd, yd] = [rd * Math.cos(angle), rd * Math.sin(angle)];
            const s = undistortScale(rd);
            const [x, y] = distort(k1, xd * s, yd * s);
            // within a thousandth of a pixel
            expect(Math.hypot(x - xd, y - yd) * FOCAL_PX).toBeLessThan(1e-3);
        }
    });

    it("a radius past the fold of a strong barrel distortion has no preimage", () => {
        const scale = makeUndistortScale(-0.5, 1);
        // r(1 - 0.5 r²) peaks at r = sqrt(2/3), r_d ≈ 0.544
        expect(scale(0.5)).toBeGreaterThan(1);
        expect(Number.isNaN(scale(0.6))).toBe(true);
    });

    it("the projection applies k1 on normalised coordinates", () => {
        const m0 = cameraModel(board, flat, 0);
        const m1 = cameraModel(board, flat, -0.2);
        const p0 = projectBoardPoint(m0, 0, 0)!;
        const p1 = projectBoardPoint(m1, 0, 0)!;
        const r0 = Math.hypot(p0[0] - m0.cx, p0[1] - m0.cy) / FOCAL_PX;
        const r1 = Math.hypot(p1[0] - m1.cx, p1[1] - m1.cy) / FOCAL_PX;
        expect(r1).toBeCloseTo(r0 * (1 - 0.2 * r0 * r0), 12);
    });
});
