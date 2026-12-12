import detectConfig from "@vitavision/ringgrid/schemas/detect_config.json";
import targetSpec from "@vitavision/ringgrid/schemas/target_spec.json";

import type { JsonSchema } from "@vitavision/forms";

import { asSchema, composeSchema } from "../schemaTools";

/**
 * The detection config's schema without the `tiers` scale mode. Its payload is a list of
 * scale tiers the generic form cannot edit (it would offer the mode with nothing to fill in, and
 * the run would silently find no markers), so the picker offers Fixed and Adaptive only.
 */
function withoutTiersScale(config: JsonSchema): JsonSchema {
    const defs = config.$defs ?? {};
    const scaleMode = defs.ScaleMode;
    if (scaleMode?.oneOf === undefined) return config;
    const isTiers = (variant: JsonSchema) => variant.properties?.mode?.const === "tiers";
    return {
        ...config,
        $defs: { ...defs, ScaleMode: { ...scaleMode, oneOf: scaleMode.oneOf.filter((variant) => !isTiers(variant)) } },
    };
}

export const schema = composeSchema("Ring grid", {
    board: asSchema(targetSpec),
    config: withoutTiersScale(asSchema(detectConfig)),
});
