import type { RunRegion, TemplateMatchResult } from "../../types";
import { getCorrmatchModule } from "./modules";
import { mergeConfig, rgbaToGray } from "./util";

type Json = Record<string, unknown>;

/** Cut the template from `region` and find it in the same image. `config` is a `MatchRequestConfig` document. */
export async function handleTemplateMatch(
    pixels: Uint8Array,
    width: number,
    height: number,
    config: Json,
    region: RunRegion | undefined,
): Promise<TemplateMatchResult> {
    if (region?.shape !== "box") throw new Error("Template matching needs a box around the template.");
    const mod = await getCorrmatchModule();
    const request = mergeConfig(JSON.parse(mod.default_config_json()) as Json, config);
    const gray = rgbaToGray(pixels);

    const t0 = performance.now();
    const json = mod.match_region_json(
        gray,
        width,
        height,
        region.x,
        region.y,
        region.width,
        region.height,
        JSON.stringify(request),
    );
    const runtime_ms = performance.now() - t0;
    return { ...(JSON.parse(json) as Omit<TemplateMatchResult, "runtime_ms">), runtime_ms };
}
