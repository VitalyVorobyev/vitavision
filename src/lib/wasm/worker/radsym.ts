import { generateId, mergeConfig } from "./util";
import { getRadsymModule } from "./modules";
import type { RadsymCircle } from "../../types";

/** The refinement `status` codes of `detect_circles_detailed_with`, by value. */
const RADSYM_STATUS = ["Converged", "MaxIterations", "Degenerate", "OutOfBounds"] as const;

/** Values per circle in `detect_circles_detailed_with`: x, y, r, score, ringness, coverage, degenerate, status. */
const DETAILED_STRIDE = 8;

/**
 * Refinement as exactly one radial-centre step and one radius re-estimate, which then reports
 * Converged (the shift is always below a tolerance of 1000 px).
 *
 * radsym 0.5.0's radial-centre step is biased: `refine/radial_center.rs` minimises the distance
 * to the line through each sample perpendicular to its gradient (the tangent line) instead of
 * the line along it, so on rings that are not perfectly symmetric the steps compound, overshoot
 * the drift limit and come back OutOfBounds. One step stays within a pixel or two of the centre.
 * Remove this override (back to the library defaults) once radsym fixes the step.
 */
const ONE_STEP_REFINEMENT = { convergence_tol: 1000, max_center_drift: 1 } as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * The `DetectCirclesConfig` the processor is built from: the library defaults with the stored
 * document deep-merged over them, then the two values the editor derives rather than offers.
 *
 * - `radius_hint` is the middle of the voting radii. `frst_fused`, `rsd` and `rsd_fused` draw
 *   every circle at this radius; `frst` uses it only where its scale map is empty.
 * - `advanced.refinement` takes `ONE_STEP_REFINEMENT`.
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
    const advanced = isRecord(merged.advanced) ? merged.advanced : {};
    const refinement = isRecord(advanced.refinement) ? advanced.refinement : {};
    return {
        ...merged,
        ...(radii.length > 0 && { radius_hint: (Math.min(...radii) + Math.max(...radii)) / 2 }),
        advanced: { ...advanced, refinement: { ...refinement, ...ONE_STEP_REFINEMENT } },
    };
}

/** Adapt `detect_circles_detailed_with` output (stride 8) to `RadsymResult`. */
export function adaptRadsymDetailedResult(raw: Float32Array, width: number, height: number, runtimeMs: number) {
    const circles: RadsymCircle[] = [];

    // Whole records only: a trailing partial record is ignored.
    for (let i = 0; i + DETAILED_STRIDE <= raw.length; i += DETAILED_STRIDE) {
        const x = raw[i] ?? NaN;
        const y = raw[i + 1] ?? NaN;
        const radius = raw[i + 2] ?? NaN;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !(radius > 0)) continue;

        const status = raw[i + 7] ?? NaN;
        circles.push({
            id: generateId(),
            x,
            y,
            radius,
            score: raw[i + 3] ?? NaN,
            ringness: raw[i + 4] ?? NaN,
            coverage: raw[i + 5] ?? NaN,
            status: RADSYM_STATUS[status] ?? String(status),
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
