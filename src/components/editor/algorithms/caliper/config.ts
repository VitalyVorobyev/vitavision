import type { LineRegion } from "../../../../lib/types";
import type { ConfigDocument } from "../types";

/** `caliper_default_config_json()` of @vitavision/vision-metrology. */
export const CALIPER_DEFAULTS: ConfigDocument = {
    half_width: 8,
    sigma: 1,
    threshold: 5,
    polarity: "any",
    select: "all",
    derivative: "derivative_of_gaussian",
    max_obliquity_deg: 180,
};

export const initialConfig: ConfigDocument = structuredClone(CALIPER_DEFAULTS);

/** Across the slot of `public/plate.png`, square to its long sides: the plate is turned by -6°. */
export const slotRegion: LineRegion = { shape: "line", x0: 258.34, y0: 246.48, x1: 381.66, y1: 233.52 };
