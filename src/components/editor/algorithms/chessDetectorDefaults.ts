import type { ConfigDocument } from "./types";

/*
 * The library defaults of the ChESS corner front-end (`DetectorConfig`), snapshotted so the
 * configs below can be written as "the defaults, plus what the app changes" without loading
 * a WASM module. `scripts/test-wasm-schemas.ts` compares both against the live
 * `default_detector_config_json()` / `default_chess_config()`, so a library change that moves
 * a default fails there rather than being silently shadowed here.
 *
 * The two differ in three values, all of them the library's own:
 *
 * - the standalone detector's absolute response floor is 30, the one the board detectors run
 *   with is 15;
 * - the standalone detector refines on the image (the saddle-point fit); the board detectors
 *   state `refiner: null`;
 * - the board detectors state `on_refiner_reject: "keep_center_of_mass"`, where the standalone
 *   one leaves the key out (`Drop` serialises as an absent key).
 */

/** The saddle-point image refiner with the library's own tuning, fitting a (2 · `radius` + 1)² patch. */
const saddlePoint = (radius: number): ConfigDocument => ({
    saddle_point: { radius, det_margin: 0.001, max_offset: 1.5, min_abs_det: 0.0001 },
});

const detectorConfig = (threshold: number, refiner: ConfigDocument | null): ConfigDocument => ({
    strategy: {
        chess: {
            ring: "canonical",
            center_of_mass: { radius: 2 },
        },
    },
    threshold,
    detection: { nms_radius: 2, min_cluster_size: 2 },
    multiscale: "single_scale",
    upscale: "disabled",
    refiner,
    orientation_method: "ring_fit",
    merge_radius: 3,
    uncertainty: "off",
});

/** `default_detector_config_json()` of @vitavision/chess-corners, which is `DetectorConfig.balanced()`. */
export const CHESS_CORNERS_DEFAULTS: ConfigDocument = detectorConfig(30, saddlePoint(3));

/** `DetectorConfig.fast()` of @vitavision/chess-corners: corners are sought at half resolution. */
export const CHESS_CORNERS_FAST: ConfigDocument = {
    ...CHESS_CORNERS_DEFAULTS,
    multiscale: { pyramid: { levels: 2, min_size: 128, refinement_radius: 3 } },
};

/** `DetectorConfig.thorough()` of @vitavision/chess-corners: corners are sought at double resolution. */
export const CHESS_CORNERS_THOROUGH: ConfigDocument = {
    ...detectorConfig(30, saddlePoint(2)),
    strategy: { chess: { ring: "canonical", center_of_mass: { radius: 2 }, on_refiner_reject: "keep_center_of_mass" } },
    upscale: { fixed: 2 },
};

/**
 * `DetectorConfig.radon().toJson()` of @vitavision/chess-corners: the Radon (Duda-Frese) strategy
 * with its own tuning, a relative threshold (a fraction of the frame maximum) and the wider NMS
 * radius of the Radon presets. Checked against the live value like the two above.
 */
export const RADON_DEFAULTS: ConfigDocument = {
    ...detectorConfig(0.28, saddlePoint(2)),
    strategy: { radon: { ray_radius: 4, image_upsample: 2, response_blur_radius: 1, peak_fit: "gaussian" } },
    detection: { nms_radius: 4, min_cluster_size: 2 },
};

/** `default_chess_config()` of @vitavision/calib-targets. */
export const CALIB_CHESS_DEFAULTS: ConfigDocument = {
    ...detectorConfig(15, null),
    strategy: { chess: { ring: "canonical", center_of_mass: { radius: 2 }, on_refiner_reject: "keep_center_of_mass" } },
};
