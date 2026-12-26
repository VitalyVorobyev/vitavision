/** Answers of the worker for tests that mock it: a detection and a solution. */

import type { PlanarIntrinsicsExport } from "@vitavision/calibration";

import type { CalibrateRequest } from "../solver";

/** A 4 x 3 patch of the board's corners. */
export const found = {
    detection: {
        corners: Array.from({ length: 12 }, (_, i) => {
            const [col, row] = [(i % 4) + 1, Math.floor(i / 4) + 1];
            return { x: 50 * col, y: 50 * row, grid: null, target_position: { x: 20 * col, y: 20 * row } };
        }),
    },
};

/** An export for `request`: every point of view v is (v + 1) x 0.1 px off along x. */
export function exportFor({ views }: CalibrateRequest): PlanarIntrinsicsExport {
    const labels = ["fx", "fy", "cx", "cy", "k1", "k2", "p1", "p2"];
    return {
        camera: {
            intrinsics: { fx: 1000, fy: 1001, cx: 199.5, cy: 149.5 },
            distortion: { type: "brown_conrady5", k1: -0.1, k2: 0, k3: 0, p1: 0, p2: 0, iters: 8 },
        },
        cam_se3_target: views.map(() => ({ rotation: [0, 0, 0, 1], translation: [0, 0, 1] })),
        uncertainty: {
            status: "available",
            labels,
            covariance: labels.map((_, i) => labels.map((__, j) => (i === j ? 4 : 0))),
        },
        diagnostics: {
            per_feature_residuals: {
                target: views.flatMap((points, view) =>
                    points.map(({ imagePx: [x, y], targetM }, feature) => ({
                        view,
                        feature,
                        camera: 0,
                        observed_px: [x, y],
                        projected_px: [x + 0.1 * (view + 1), y],
                        error_px: 0.1 * (view + 1),
                        target_xyz_m: targetM,
                    })),
                ),
            },
        },
    } as unknown as PlanarIntrinsicsExport;
}
