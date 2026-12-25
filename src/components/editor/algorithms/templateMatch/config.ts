import { mergeConfig } from "../../../../lib/wasm/worker/util";
import type { BoxRegion } from "../../../../lib/types";
import type { ConfigDocument } from "../types";

/*
 * The field names of the corrmatch config document are in this module (the starting config), in
 * `ui.ts` (the form) and in `../legacyConfig.ts` (documents saved for corrmatch 0.2).
 */

/** `default_config_json()` of @vitavision/corrmatch. */
export const TEMPLATE_MATCH_DEFAULTS: ConfigDocument = {
    compile: { max_levels: 6, rotation: null, scale: null },
    match: {
        metric: "zncc",
        parallel: false,
        min_score: null,
        min_variance: 1e-8,
        min_distance: null,
        region: null,
        angles: null,
        beam_width: 8,
        roi_radius: 4,
        least_squares: true,
    },
    top_k: 1,
};

/** The rotation search the library runs for `rotation: {}`: every angle. */
export const FULL_ROTATION: ConfigDocument = {
    range: { min_deg: -180, max_deg: 180 },
    coarse_step_deg: 10,
    min_step_deg: 0.5,
};

/*
 * The library starts with the single best match, upright and whatever its score. The editor looks
 * for every copy of the part at any angle, which needs a floor on the score: on the bracket
 * sample the copies score 0.99 and the best wrong place 0.63, or 0.64 with the scale search on
 * (corrmatch 0.4.1).
 */
export const initialConfig: ConfigDocument = mergeConfig(TEMPLATE_MATCH_DEFAULTS, {
    compile: { rotation: FULL_ROTATION },
    match: { min_score: 0.7 },
    top_k: 20,
});

/** The upright bracket of `public/parts.png`. */
export const bracketRegion: BoxRegion = { shape: "box", x: 60, y: 56, width: 96, height: 96 };
