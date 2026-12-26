/**
 * What a calibration says, computed from the library's export: parameters with their standard
 * deviations, errors per view, image coverage, and what is wrong with the set of views.
 */

import type { PlanarIntrinsicsExport, UncertaintyUnavailable } from "@vitavision/calibration";

import { median } from "../covariance";
import { mapPoint, type ImageFrame } from "./orientation";
import { DISTORTION_TERMS, type DistortionTerm, type SolveOptions } from "./solver";
import { effectiveTiltDeg, tiltDeg, WEAK_TILT_DEG } from "./tilt";

export type ParameterName = "fx" | "fy" | "cx" | "cy" | DistortionTerm;

export interface ParameterEstimate {
    name: ParameterName;
    /** Pixels for the intrinsics, dimensionless for the distortion. */
    value: number;
    /** Standard deviation; null when the parameter was held or the library gives no covariance. */
    sigma: number | null;
    /** False for a distortion term held at zero. */
    estimated: boolean;
}

/** One point's residual, in the pixels of its own image as shown. */
export interface Residual {
    observedPx: [number, number];
    /** Null when the point does not project. */
    projectedPx: [number, number] | null;
    errorPx: number | null;
}

export interface ViewReport {
    id: string;
    /** Root mean square of the point errors. */
    rmsPx: number;
    maxPx: number;
    /** Angle between the target's normal and the optical axis. */
    tiltDeg: number;
    /** The view fits far worse than the others: a candidate to exclude (`outlierViews`). */
    outlier: boolean;
    residuals: Residual[];
}

export interface Coverage {
    cols: number;
    rows: number;
    /** Points per cell, row by row. */
    counts: number[];
    /** Share of cells holding a point, 0 to 1. */
    share: number;
}

export interface CalibrationReport {
    /** The pixel frame of the camera parameters. */
    frame: ImageFrame;
    parameters: ParameterEstimate[];
    /** Why the parameters have no sigma; null when they have. */
    noSigma: UncertaintyUnavailable["kind"] | null;
    /** Root mean square of the point errors |projected - observed| over all points, as OpenCV reports it. */
    rmsPx: number;
    /** Mean of the point errors. The library's `mean_reproj_error` is this number. */
    meanPx: number;
    pointCount: number;
    /** One per solved view, in the order given. */
    views: ViewReport[];
    coverage: Coverage;
    /** How well the views' tilts determine the focal length, as one angle (`tilt.ts`). */
    effectiveTiltDeg: number;
    /** The tilts are too small, or too alike, for a reliable focal length. */
    weakTilt: boolean;
    /** What was asked of the solver. */
    options: SolveOptions;
    runtimeMs: number;
    /** The library's result, for `exportCalibrationWasm` and as a JSON download. */
    calibration: PlanarIntrinsicsExport;
}

/** The cells the library's quality report counts (8 x 6), turned with a portrait image. */
export function coverageOf(points: ReadonlyArray<[number, number]>, width: number, height: number): Coverage {
    const [cols, rows] = width >= height ? [8, 6] : [6, 8];
    const counts = new Array<number>(cols * rows).fill(0);
    // Pixel i covers [i - 0.5, i + 0.5).
    const cell = (v: number, size: number, n: number) =>
        Math.min(n - 1, Math.max(0, Math.floor(((v + 0.5) / size) * n)));
    for (const [x, y] of points) counts[cell(y, height, rows) * cols + cell(x, width, cols)]! += 1;
    return { cols, rows, counts, share: counts.filter((n) => n > 0).length / counts.length };
}

/**
 * The views whose RMS error stands out: above the median by more than three robust standard
 * deviations (1.4826 x the median absolute deviation) and above twice the median. The second
 * condition keeps a set of nearly equal views, whose deviation is tiny, from flagging one. Under
 * five views the median says too little, and none is flagged.
 */
export function outlierViews(rms: readonly number[]): boolean[] {
    const middle = median(rms);
    if (middle === null || rms.length < 5) return rms.map(() => false);
    const spread = 1.4826 * median(rms.map((v) => Math.abs(v - middle)))!;
    const limit = Math.max(middle + 3 * spread, 2 * middle);
    return rms.map((v) => v > limit);
}

/** One solved view: its id, and the frame of its image (residuals are reported in it). */
export interface SolvedView {
    id: string;
    frame: ImageFrame;
}

/** The report on `calibration`, solved from `views` with their points in `frame`. */
export function buildReport(
    calibration: PlanarIntrinsicsExport,
    views: readonly SolvedView[],
    frame: ImageFrame,
    options: SolveOptions,
    runtimeMs: number,
): CalibrationReport {
    const { camera, uncertainty, cam_se3_target: poses, diagnostics } = calibration;
    if (camera.distortion.type !== "brown_conrady5") {
        throw new Error(`Unexpected distortion model: ${camera.distortion.type}`);
    }
    const values = { ...camera.intrinsics, ...camera.distortion };
    const covariance = uncertainty.status === "available" ? uncertainty : null;
    const estimated = new Set<ParameterName>(["fx", "fy", "cx", "cy", ...options.distortion]);
    const parameters = (["fx", "fy", "cx", "cy", ...DISTORTION_TERMS] as const).map((name): ParameterEstimate => {
        const i = covariance?.labels.indexOf(name) ?? -1;
        return {
            name,
            value: values[name],
            sigma: i >= 0 ? Math.sqrt(covariance!.covariance[i]![i]!) : null,
            estimated: estimated.has(name),
        };
    });

    const residuals = views.map((): Residual[] => []);
    const observed: Array<[number, number]> = [];
    for (const r of diagnostics.per_feature_residuals.target ?? []) {
        const own = views[r.view]!.frame;
        observed.push(r.observed_px);
        residuals[r.view]!.push({
            observedPx: mapPoint(frame, own, r.observed_px),
            projectedPx: r.projected_px && mapPoint(frame, own, r.projected_px),
            errorPx: r.error_px,
        });
    }
    const errors = residuals.map((list) => list.flatMap((r) => (r.errorPx === null ? [] : [r.errorPx])));
    const all = errors.flat();
    const rms = (list: number[]) => Math.sqrt(list.reduce((sum, e) => sum + e * e, 0) / list.length);
    const viewRms = errors.map(rms);
    const outliers = outlierViews(viewRms);
    const tilt = effectiveTiltDeg(poses.map((pose) => pose.rotation));

    return {
        frame,
        parameters,
        noSigma: uncertainty.status === "available" ? null : uncertainty.reason.kind,
        rmsPx: rms(all),
        meanPx: all.reduce((sum, e) => sum + e, 0) / all.length,
        pointCount: observed.length,
        views: views.map(({ id }, i) => ({
            id,
            rmsPx: viewRms[i]!,
            maxPx: Math.max(...errors[i]!),
            tiltDeg: tiltDeg(poses[i]!.rotation),
            outlier: outliers[i]!,
            residuals: residuals[i]!,
        })),
        coverage: coverageOf(observed, frame.width, frame.height),
        effectiveTiltDeg: tilt,
        weakTilt: tilt < WEAK_TILT_DEG,
        options,
        runtimeMs,
        calibration,
    };
}

export interface TruthComparison {
    name: ParameterName;
    truth: number;
    value: number;
    sigma: number | null;
    error: number;
    /** Error over sigma; null without one. */
    errorSigmas: number | null;
}

/** The estimated parameters against known ones (the sample set). */
export function compareWithTruth(
    report: CalibrationReport,
    truth: Readonly<Record<ParameterName, number>>,
): TruthComparison[] {
    return report.parameters
        .filter((p) => p.estimated)
        .map(({ name, value, sigma }) => {
            const error = value - truth[name];
            return { name, truth: truth[name], value, sigma, error, errorSigmas: sigma ? error / sigma : null };
        });
}
