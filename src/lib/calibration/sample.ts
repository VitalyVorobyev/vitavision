/**
 * The sample set: simulated photos of a ChArUco board, rendered in the browser on demand, with the
 * camera that took them known. The same request always gives the same image.
 */

import { defaultConfigForType } from "../../components/targetgen/reducer";
import type { PageConfig, TargetConfig } from "../../components/targetgen/types";
import { CAMERA, FOCAL_PX, type CameraEffects, type PlacedPose } from "../camsim/camera";
import type { SimulateCameraRequest } from "../wasm/worker/camsim";
import type { ParameterName } from "./report";

/** An 11 x 8 ChArUco board of 20 mm squares, the target generator's default. */
export const SAMPLE_TARGET: TargetConfig = {
    targetType: "charuco",
    config: defaultConfigForType("charuco"),
} as TargetConfig;

const PAGE: PageConfig = {
    sizeKind: "a4",
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: "landscape",
    marginMm: 10,
    pngDpi: 300,
    showScaleLine: false,
};

export const SAMPLE_EFFECTS: CameraEffects = { blurSigmaPx: 0.8, noiseSigma: 3, k1: -0.12 };

const pose = (
    tiltXDeg: number,
    tiltYDeg: number,
    rollDeg: number,
    fillPct: number,
    offsetPct: [number, number],
): PlacedPose => ({ tiltXDeg, tiltYDeg, rollDeg, fillPct, offsetPct });

/**
 * Twelve poses as a careful user would take them: tilted 15° to 35° to all sides, rolled, near and
 * far, and with the board in each corner of the frame. The first eight serve on their own.
 */
export const SAMPLE_POSES: readonly PlacedPose[] = [
    pose(22, 0, 4, 62, [-15, -12]),
    pose(0, -25, -8, 60, [16, -12]),
    pose(-24, 6, 92, 48, [15, 10]),
    pose(5, 26, 175, 58, [-16, 12]),
    pose(20, 20, 30, 50, [0, 0]),
    pose(-20, 22, -35, 52, [14, -10]),
    pose(-18, -24, 85, 45, [-20, 5]),
    pose(28, -16, -12, 64, [-10, 14]),
    pose(-30, 0, 10, 75, [2, -3]),
    pose(8, 32, -95, 42, [22, -12]),
    pose(16, -8, 60, 45, [-22, -14]),
    pose(-12, -14, -170, 55, [18, 16]),
];

/** What to render for sample view `index`. Each view has its own noise. */
export function sampleRequest(index: number, target: TargetConfig = SAMPLE_TARGET): SimulateCameraRequest {
    return { target, page: PAGE, pose: SAMPLE_POSES[index]!, effects: SAMPLE_EFFECTS, seed: 1000 + 7919 * index };
}

/** The simulated camera, which a calibration of the sample set should find. */
export const SAMPLE_TRUTH: Readonly<Record<ParameterName, number>> = {
    fx: FOCAL_PX,
    fy: FOCAL_PX,
    cx: (CAMERA.width - 1) / 2,
    cy: (CAMERA.height - 1) / 2,
    k1: SAMPLE_EFFECTS.k1,
    k2: 0,
    k3: 0,
    p1: 0,
    p2: 0,
};
