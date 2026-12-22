import { mergeConfig } from "../../../../lib/wasm/worker/util";
import type { ConfigDocument } from "../types";

/** `shape_match_default_config_json()` of @vitavision/vision-metrology. */
export const SHAPE_MATCH_DEFAULTS: ConfigDocument = {
    min_score: 0.5,
    max_matches: 1,
    angle_range_deg: null,
    scale_range: null,
    polarity: "match",
    greediness: 0.9,
    proposal_min_score: null,
    refinement: "interpolate",
    model_min_contrast: { raw: 0 },
    min_contrast: { raw: 10 },
};

/*
 * The library starts with the single best match. The editor looks for every copy of the part; on
 * the bracket sample the copies score 1.00 and the same bracket half a turn off 0.59.
 *
 * `least_squares` instead of the library's `interpolate`: on that sample it brings the position
 * error from 0.11 px to 0.003 px and the angle error from 0.17° to 0.006° (worst of six copies),
 * in the same time.
 */
export const initialConfig: ConfigDocument = mergeConfig(SHAPE_MATCH_DEFAULTS, {
    min_score: 0.7,
    max_matches: 20,
    refinement: "least_squares",
});
