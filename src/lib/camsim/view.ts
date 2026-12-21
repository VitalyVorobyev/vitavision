/**
 * A simulated camera image as the editor holds it: what was rendered (target, page, pose,
 * effects) and the ground truth that goes with the pixels. The pixels themselves are the
 * editor's image (a blob: URL), so a reload loses the view, as it loses any uploaded image.
 */

import type { PageConfig, TargetConfig } from "../../components/targetgen/types";
import { simulateCameraWasm } from "../wasm/wasmWorkerProxy";
import type { CameraEffects, CameraPose } from "./camera";
import type { CameraTruth } from "./truth";

export interface SimulatedView {
    target: TargetConfig;
    page: PageConfig;
    pose: CameraPose;
    effects: CameraEffects;
    truth: CameraTruth;
}

export interface RenderedView {
    /** A blob: URL of the PNG; the caller owns it (revoke when replaced). */
    url: string;
    width: number;
    height: number;
    view: SimulatedView;
}

/** Render the camera view in the worker. */
export async function renderCameraView(
    target: TargetConfig,
    page: PageConfig,
    pose: CameraPose,
    effects: CameraEffects,
): Promise<RenderedView> {
    const result = await simulateCameraWasm({ target, page, pose, effects });
    const url = URL.createObjectURL(new Blob([new Uint8Array(result.png)], { type: "image/png" }));
    return {
        url,
        width: result.width,
        height: result.height,
        view: { target, page, pose, effects, truth: result.truth },
    };
}
