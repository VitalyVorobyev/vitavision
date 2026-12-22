import type { CaliperResult, LaserStripeResult, RunRegion, ShapeMatchResult } from "../../types";
import { getVisionMetrologyModule } from "./modules";
import { mergeConfig, rgbaToGray } from "./util";

type Json = Record<string, unknown>;

/** The library defaults with the stored document merged over them, as the JSON text the calls take. */
const requestOf = (defaultsJson: string, config: Json): string =>
    JSON.stringify(mergeConfig(JSON.parse(defaultsJson) as Json, config));

/** Teach an edge model from `region` and find it in the same image. */
export async function handleShapeMatch(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Json,
    region: RunRegion | undefined,
): Promise<ShapeMatchResult> {
    if (region?.shape !== "box") throw new Error("Shape matching needs a box around the part.");
    const mod = await getVisionMetrologyModule();
    const request = requestOf(mod.shape_match_default_config_json(), config);
    const gray = rgbaToGray(pixels);

    const t0 = performance.now();
    const json = mod.shape_match(gray, width, height, region.x, region.y, region.width, region.height, request);
    const runtime_ms = performance.now() - t0;
    return { ...(JSON.parse(json) as Pick<ShapeMatchResult, "model" | "matches">), region, runtime_ms };
}

/** Measure edges and edge pairs along `region`. The library's sampled profile is not passed on. */
export async function handleCaliper(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Json,
    region: RunRegion | undefined,
): Promise<CaliperResult> {
    if (region?.shape !== "line") throw new Error("The caliper needs a line to measure along.");
    const mod = await getVisionMetrologyModule();
    const request = requestOf(mod.caliper_default_config_json(), config);
    const gray = rgbaToGray(pixels);

    const t0 = performance.now();
    const json = mod.caliper(gray, width, height, region.x0, region.y0, region.x1, region.y1, request);
    const runtime_ms = performance.now() - t0;
    const { corners, edges, pairs, rejected } = JSON.parse(json) as Omit<CaliperResult, "runtime_ms">;
    return { corners, edges, pairs, rejected, runtime_ms };
}

/** Extract a bright stripe over the whole image. */
export async function handleLaserStripe(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Json,
): Promise<LaserStripeResult> {
    const mod = await getVisionMetrologyModule();
    const request = requestOf(mod.laser_stripe_default_config_json(), config);
    const gray = rgbaToGray(pixels);

    const t0 = performance.now();
    const json = mod.laser_stripe(gray, width, height, request);
    const runtime_ms = performance.now() - t0;
    return { ...(JSON.parse(json) as Omit<LaserStripeResult, "runtime_ms">), runtime_ms };
}
