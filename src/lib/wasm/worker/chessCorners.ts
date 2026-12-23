import { generateId } from "./util";
import { getChessModule } from "./modules";
import { covarianceEllipse, median, type PositionCovariance } from "../../covariance";
import { fieldHeatmap, type HeatmapColormap, type HeatmapImage } from "../../heatmap";

/** The library's position uncertainty, as the corners and the run summary carry it. */
export interface ChessUncertainty {
    /** `positionCovariance()`: xx, xy, yy per corner, px², NaN for a corner without one. */
    covariance: Float32Array;
    /** `noiseSigma()`: the noise σ the covariance was computed with, grey levels. */
    noiseSigma: number | undefined;
}

/** The covariance of corner `index`, or undefined when the library reported none for it. */
function covarianceAt(covariance: Float32Array | undefined, index: number): PositionCovariance | undefined {
    if (!covariance) return undefined;
    const [xx, xy, yy] = [covariance[3 * index], covariance[3 * index + 1], covariance[3 * index + 2]];
    if (xx === undefined || xy === undefined || yy === undefined) return undefined;
    const cov = { xx, xy, yy };
    return covarianceEllipse(cov) ? cov : undefined;
}

export function adaptChessCornersResult(
    raw: Float32Array,
    width: number,
    height: number,
    runtimeMs: number,
    uncertainty?: ChessUncertainty,
) {
    // chess-corners 1.x narrowed the per-corner stride from 9 to 7: `contrast`
    // and `fit_rms` were removed along with the response-fit prefilter that
    // produced them. Nothing in the type-checker sees this — the detector
    // returns a bare Float32Array — so a stale stride here would silently
    // reinterpret axis angles as contrast and shear every corner's geometry.
    // chess-corners 2.x renamed the two per-axis error slots `sigma` -> `fitStdError` (the
    // residual-scaled standard error of the axis fit, a fit-quality score and not a calibrated
    // 1-sigma bound) without changing the layout: the stride is still 7.
    const stride = 7; // x, y, response, axis0_angle, axis0_fitStdError, axis1_angle, axis1_fitStdError
    if (raw.length % stride !== 0) {
        throw new Error(`chess-corners: unexpected output length ${raw.length} (expected multiple of ${stride})`);
    }
    const count = raw.length / stride;
    const corners = [];

    let responseMin = Infinity;
    let responseMax = -Infinity;
    let responseSum = 0;

    // `raw.length % stride === 0` is checked above and `count = raw.length / stride`,
    // so every `raw[i * stride + k]` (k < stride) below is in bounds.
    for (let i = 0; i < count; i++) {
        const x = raw[i * stride]!;
        const y = raw[i * stride + 1]!;
        const response = raw[i * stride + 2]!;
        const axis0_angle = raw[i * stride + 3]!;
        const axis0_fit_std_error = raw[i * stride + 4]!;
        const axis1_angle = raw[i * stride + 5]!;
        const axis1_fit_std_error = raw[i * stride + 6]!;

        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(response)) continue;

        responseMin = Math.min(responseMin, response);
        responseMax = Math.max(responseMax, response);
        responseSum += response;

        // `positionCovariance()` is in the detector's output order: index by `i`, before filtering.
        const covariance = covarianceAt(uncertainty?.covariance, i);
        corners.push({
            x,
            y,
            response,
            axis0_angle,
            axis0_fit_std_error,
            axis1_angle,
            axis1_fit_std_error,
            covariance,
        });
    }

    type AxisOut = {
        angle_rad: number;
        angle_deg: number;
        fit_std_error_rad: number;
        direction: { dx: number; dy: number };
    };

    const makeAxis = (angle: number, fitStdError: number): AxisOut => ({
        angle_rad: angle,
        angle_deg: (angle * 180) / Math.PI,
        fit_std_error_rad: fitStdError,
        direction: { dx: Math.cos(angle), dy: Math.sin(angle) },
    });

    const range = responseMax - responseMin;
    const cornersOut = corners.map((c, idx) => {
        const confidence = range > 0 ? (c.response - responseMin) / range : 1.0;
        const confidenceLevel: "low" | "medium" | "high" =
            confidence < 0.33 ? "low" : confidence < 0.66 ? "medium" : "high";

        return {
            id: generateId(),
            x: c.x,
            y: c.y,
            x_norm: c.x / width,
            y_norm: c.y / height,
            response: c.response,
            axes: [makeAxis(c.axis0_angle, c.axis0_fit_std_error), makeAxis(c.axis1_angle, c.axis1_fit_std_error)] as [
                AxisOut,
                AxisOut,
            ],
            confidence,
            confidence_level: confidenceLevel,
            ...(c.covariance && { covariance: c.covariance }),
            _index: idx,
        };
    });

    // Sort by confidence descending
    cornersOut.sort((a, b) => b.confidence - a.confidence);

    // Sorted by confidence descending: first = most confident, last = least.
    const mostConfident = cornersOut[0];
    const leastConfident = cornersOut[cornersOut.length - 1];
    const sigmas = cornersOut.flatMap((c) => {
        const ellipse = c.covariance ? covarianceEllipse(c.covariance) : null;
        return ellipse ? [ellipse.sigmaMajor] : [];
    });
    const noiseSigma = uncertainty?.noiseSigma;

    return {
        status: "success" as const,
        key: "wasm://local",
        storage_mode: "local" as const,
        image_width: width,
        image_height: height,
        frame: {
            name: "image_px_center" as const,
            origin: "top_left" as const,
            x_axis: "right" as const,
            y_axis: "down" as const,
            units: "pixels" as const,
        },
        summary: {
            count: cornersOut.length,
            response_min: cornersOut.length > 0 ? responseMin : null,
            response_max: cornersOut.length > 0 ? responseMax : null,
            response_mean: cornersOut.length > 0 ? responseSum / cornersOut.length : null,
            confidence_min: leastConfident ? leastConfident.confidence : null,
            confidence_max: mostConfident ? mostConfident.confidence : null,
            median_sigma_px: median(sigmas),
            noise_sigma:
                sigmas.length > 0 && noiseSigma !== undefined && Number.isFinite(noiseSigma) ? noiseSigma : null,
            runtime_ms: runtimeMs,
        },
        corners: cornersOut.map(({ _index: _, ...rest }) => rest),
    };
}

/** A detector built from a stored `DetectorConfig` document (see `handleChessCorners`). */
async function createDetector(config: Record<string, unknown>) {
    const mod = await getChessModule();
    const cfg = mod.DetectorConfig.fromJson(JSON.stringify(config));
    try {
        return mod.ChessDetector.withConfig(cfg);
    } finally {
        cfg.free();
    }
}

/**
 * Run the ChESS detector with `config`: a `DetectorConfig` document, in the shape
 * `schemas/detector_config.json` describes (the editor stores exactly that).
 *
 * `DetectorConfig.fromJson` takes a partial document and fills what is missing from the
 * library defaults, and validates the rest (`ChessDetector.withConfig` rejects, with a
 * descriptive Rust error, an upscale factor outside 2..=4, zero pyramid levels, ...).
 *
 * `withConfig` only *borrows* the config — it snapshots it into the detector without
 * consuming the handle — so `cfg` must be freed explicitly afterwards, otherwise the
 * WASM-side allocation leaks on every detection in the live editor/webcam path.
 *
 * The position covariance is read after every run: under `uncertainty: "off"` (the default) it
 * is all NaN, and on upscaled input it is NaN for every corner the image refiner did not place
 * (chess-corners 2.2.0), so those corners carry none.
 */
export async function handleChessCorners(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Record<string, unknown>,
) {
    const detector = await createDetector(config);
    try {
        const t0 = performance.now();
        const result = detector.detect_rgba(pixels, width, height);
        const runtimeMs = performance.now() - t0;
        const uncertainty = { covariance: detector.positionCovariance(), noiseSigma: detector.noiseSigma() };

        return adaptChessCornersResult(result, width, height, runtimeMs, uncertainty);
    } finally {
        detector.free();
    }
}

/** The integer upscale factor of a `DetectorConfig` document: `{ fixed: k }`, else 1. */
export function upscaleFactor(config: Record<string, unknown>): number {
    const upscale = config.upscale as { fixed?: unknown } | null | undefined;
    const factor = upscale !== null && typeof upscale === "object" ? upscale.fixed : undefined;
    return typeof factor === "number" && factor >= 1 ? factor : 1;
}

/**
 * Where the Radon heatmap's pixel k sits on the image: k / scale + offset. Measured on
 * chess-corners 2.2.0 against the corners without an image refiner (parabolic peak of the map vs
 * the corner, mean over the board): the image supersampling (`image_upsample`) keeps pixel centres
 * (pixel k at k / upsample), and the integer upscale before it keeps pixel areas (upscaled pixel
 * j at (j + 0.5) / u - 0.5), so with upscale u the map is shifted by -(u - 1) / (2u).
 */
export const radonHeatmapOffset = (upscale: number): number => -(upscale - 1) / (2 * upscale);

/**
 * The response map of the detector `config` selects, coloured: the ChESS response
 * (`diagnostics_response_rgba`, one value per image pixel, whatever the upscale) or the Radon
 * heatmap (`diagnostics_radon_heatmap_rgba`, at the working resolution `diagnostics_radon_heatmap_scale()`
 * times the image's).
 */
export async function handleChessCornersHeatmap(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Record<string, unknown>,
    colormap: HeatmapColormap,
): Promise<HeatmapImage> {
    const detector = await createDetector(config);
    try {
        const strategy = config.strategy as Record<string, unknown> | undefined;
        if (strategy !== undefined && "radon" in strategy) {
            const values = detector.diagnostics_radon_heatmap_rgba(pixels, width, height);
            const field = {
                values,
                width: detector.diagnostics_radon_heatmap_width(),
                height: detector.diagnostics_radon_heatmap_height(),
                scale: detector.diagnostics_radon_heatmap_scale(),
                offset: radonHeatmapOffset(upscaleFactor(config)),
            };
            return fieldHeatmap(field, colormap);
        }
        const values = detector.diagnostics_response_rgba(pixels, width, height);
        const field = {
            values,
            width: detector.diagnostics_response_width(),
            height: detector.diagnostics_response_height(),
            scale: 1,
            offset: 0,
        };
        return fieldHeatmap(field, colormap);
    } finally {
        detector.free();
    }
}
