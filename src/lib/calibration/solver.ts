/**
 * What goes to the solver and comes back (`src/lib/wasm/worker/calibration.ts` runs it). No WASM
 * here: the page and the worker both import this file.
 */

import type { PlanarIntrinsicsConfig, PlanarIntrinsicsExport } from "@vitavision/calibration";

import { deepMerge } from "../wasm/worker/util";
import type { PointPair } from "./correspondences";

/** The Brown-Conrady coefficients, in the order the reports list them. */
export const DISTORTION_TERMS = ["k1", "k2", "k3", "p1", "p2"] as const;
export type DistortionTerm = (typeof DISTORTION_TERMS)[number];

export interface SolveOptions {
    /** The distortion terms to estimate; the others are zero. */
    distortion: readonly DistortionTerm[];
    /** Residual length in pixels from which a point counts less (Huber); null for plain least squares. */
    robustScalePx: number | null;
}

/**
 * The terms are the library's own choice: k3 needs strong distortion to be told from k2. The loss
 * is on, unlike the library's default: residuals of good corners stay well under 1 px, where Huber
 * is least squares, while one wrongly labelled corner among 433, 13 px off, moved the principal
 * point by 11 px without it and by 1.6 px with it.
 */
export const DEFAULT_SOLVE_OPTIONS: SolveOptions = { distortion: ["k1", "k2", "p1", "p2"], robustScalePx: 1 };

/** The solver needs three views, whatever is estimated. */
export const MIN_VIEWS = 3;

export interface CalibrateRequest {
    /** The point pairs of each view, at least three views. */
    views: PointPair[][];
    options: SolveOptions;
}

export interface CalibrateResult {
    calibration: PlanarIntrinsicsExport;
    runtimeMs: number;
}

export const EXPORT_FORMATS = ["opencv", "ros", "kalibr"] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export interface ExportCalibrationRequest {
    calibration: PlanarIntrinsicsExport;
    format: ExportFormat;
    /** Names the camera and its file. */
    cameraId: string;
    width: number;
    height: number;
}

/**
 * `defaults` (the library's own) with `options` over them. `hold_fixed_k1_k2` makes "not estimated"
 * mean zero: without it the library keeps a fixed k1 or k2 at the value of its linear start.
 */
export function solverConfig(defaults: PlanarIntrinsicsConfig, options: SolveOptions): PlanarIntrinsicsConfig {
    const { distortion, robustScalePx } = options;
    return deepMerge(defaults as unknown as Record<string, unknown>, {
        camera: { fix: { distortion: DISTORTION_TERMS.filter((term) => !distortion.includes(term)) } },
        intrinsics_init: { hold_fixed_k1_k2: true },
        ...(robustScalePx !== null && {
            optimize: { reprojection_loss: { kind: "huber", scale: robustScalePx } },
        }),
    }) as unknown as PlanarIntrinsicsConfig;
}
