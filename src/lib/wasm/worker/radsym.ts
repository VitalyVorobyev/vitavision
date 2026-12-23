import { generateId, mergeConfig } from "./util";
import { getRadsymModule } from "./modules";
import { median } from "../../covariance";
import type { RadsymCircle } from "../../types";

/** Values per circle in `detect_circles_detailed_with`: x, y, r, score, ringness, coverage, status (unread), centre σ, radius σ. */
const DETAILED_STRIDE = 9;

/**
 * The `DetectCirclesConfig` the processor is built from: the library defaults with the stored
 * document deep-merged over them, and `radius_hint`, which the editor derives rather than offers:
 * the middle of the voting radii. The library measures each radius on the image and starts from
 * the hint where it finds no edge at first, so it matters little (radsym 0.7.1, ring-grid sample):
 * the outer edges (20-25 px) give 120 circles with any hint in the range and 117 with the library's
 * fixed 10 px; the inner discs (9-12 px) give 87 with the middle, 90 with 10 px and 80 with 20 px.
 *
 * @param defaults - `default_config_json()` of @vitavision/radsym.
 * @param document - The stored config document (`config` of the editor's radsym config).
 */
export function radsymDetectionConfig(
    defaults: Record<string, unknown>,
    document: Record<string, unknown>,
): Record<string, unknown> {
    const merged = mergeConfig(defaults, document);
    const radii = Array.isArray(merged.radii)
        ? merged.radii.filter((radius): radius is number => typeof radius === "number" && Number.isFinite(radius))
        : [];
    if (radii.length === 0) return merged;
    return { ...merged, radius_hint: (Math.min(...radii) + Math.max(...radii)) / 2 };
}

/** A reported σ, or `null` for the library's "unknown" (NaN). */
const sigmaOrNull = (value: number | undefined): number | null =>
    value !== undefined && Number.isFinite(value) ? value : null;

/** Adapt `detect_circles_detailed_with` output (stride 9) to `RadsymResult`. */
export function adaptRadsymDetailedResult(raw: Float32Array, width: number, height: number, runtimeMs: number) {
    const circles: RadsymCircle[] = [];

    // Whole records only: a trailing partial record is ignored.
    for (let i = 0; i + DETAILED_STRIDE <= raw.length; i += DETAILED_STRIDE) {
        const x = raw[i] ?? NaN;
        const y = raw[i + 1] ?? NaN;
        const radius = raw[i + 2] ?? NaN;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !(radius > 0)) continue;

        circles.push({
            id: generateId(),
            x,
            y,
            radius,
            score: raw[i + 3] ?? NaN,
            ringness: raw[i + 4] ?? NaN,
            coverage: raw[i + 5] ?? NaN,
            center_sigma: sigmaOrNull(raw[i + 7]),
            radius_sigma: sigmaOrNull(raw[i + 8]),
        });
    }

    circles.sort((a, b) => b.score - a.score);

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
            count: circles.length,
            median_sigma_px: median(circles.flatMap(({ center_sigma }) => center_sigma ?? [])),
            runtime_ms: runtimeMs,
        },
        circles,
    };
}

/** What the editor stores for radsym: the proposal algorithm beside the package's `DetectCirclesConfig`. */
interface RadsymRequest {
    algorithm?: string;
    config?: Record<string, unknown>;
}

/**
 * A processor built from `radsymDetectionConfig`. `with_config_json` throws on an ill-typed or
 * invalid field; enum values keep their Rust names ("Bright", "Sobel").
 */
async function createProcessor(request: RadsymRequest) {
    const mod = await getRadsymModule();
    const defaults = JSON.parse(mod.default_config_json()) as Record<string, unknown>;
    const config = radsymDetectionConfig(defaults, request.config ?? {});
    return mod.RadSymProcessor.with_config_json(JSON.stringify(config));
}

export async function handleRadsym(pixels: Uint8Array, width: number, height: number, config: Record<string, unknown>) {
    const request = config as RadsymRequest;
    const processor = await createProcessor(request);
    try {
        const algorithm = request.algorithm ?? "frst";

        const t0 = performance.now();
        const result = processor.detect_circles_detailed_with(pixels, width, height, algorithm);
        const runtimeMs = performance.now() - t0;

        return adaptRadsymDetailedResult(result, width, height, runtimeMs);
    } finally {
        processor.free();
    }
}

export async function handleRadsymHeatmap(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Record<string, unknown>,
): Promise<{ rgba: Uint8Array; width: number; height: number }> {
    const request = config as RadsymRequest;
    const processor = await createProcessor(request);
    try {
        const algorithm = request.algorithm ?? "frst";
        const colormap = (config.colormap as string) ?? "magma";
        const rgba = processor.response_heatmap(pixels, width, height, algorithm, colormap);

        return { rgba, width, height };
    } finally {
        processor.free();
    }
}
