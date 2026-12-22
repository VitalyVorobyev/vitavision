import { mergeConfig } from "../../../../lib/wasm/worker/util";
import type { ConfigDocument } from "../types";

/** `laser_stripe_default_config_json()` of @vitavision/vision-metrology. */
export const LASER_STRIPE_DEFAULTS: ConfigDocument = {
    axis: "rows",
    min_score: 0,
    min_width: 2,
    max_width: 10,
    sigma: 1.2,
    max_jump_px: 8,
    median_half_window: null,
};

/*
 * The library accepts any score, so a row without a stripe reports a centre in the noise. On the
 * laser sample noise scores up to 1.7 and the stripe 84 and more.
 */
export const initialConfig: ConfigDocument = mergeConfig(LASER_STRIPE_DEFAULTS, { min_score: 10 });
