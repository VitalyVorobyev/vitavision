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
 * - the board detectors' document states `refiner: null` (no image refiner) and
 *   `on_refiner_reject: "keep_center_of_mass"`, where the standalone one leaves both out
 *   (`Option::None` / `Drop` serialise as an absent key).
 */

const detectorConfig = (threshold: number): ConfigDocument => ({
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
    orientation_method: "ring_fit",
    merge_radius: 3,
    uncertainty: "off",
});

/** `default_detector_config_json()` of @vitavision/chess-corners. */
export const CHESS_CORNERS_DEFAULTS: ConfigDocument = detectorConfig(30);

/**
 * `DetectorConfig.radon().toJson()` of @vitavision/chess-corners: the Radon (Duda-Frese) strategy
 * with its own tuning, a relative threshold (a fraction of the frame maximum) and the wider NMS
 * radius of the Radon presets. Checked against the live value like the two above.
 */
export const RADON_DEFAULTS: ConfigDocument = {
    ...detectorConfig(0.28),
    strategy: { radon: { ray_radius: 4, image_upsample: 2, response_blur_radius: 1, peak_fit: "gaussian" } },
    detection: { nms_radius: 4, min_cluster_size: 2 },
};

/** `default_chess_config()` of @vitavision/calib-targets. */
export const CALIB_CHESS_DEFAULTS: ConfigDocument = {
    ...detectorConfig(15),
    strategy: { chess: { ring: "canonical", center_of_mass: { radius: 2 }, on_refiner_reject: "keep_center_of_mass" } },
    refiner: null,
};
