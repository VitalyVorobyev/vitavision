/**
 * Camera calibration from views of a planar target (`@vitavision/calibration`). The package takes
 * and returns JSON strings; its types are generated from the library's schemas.
 */

import type { InterchangeFiles, PlanarIntrinsicsConfig, PlanarIntrinsicsExport } from "@vitavision/calibration";

import {
    solverConfig,
    type CalibrateRequest,
    type CalibrateResult,
    type ExportCalibrationRequest,
} from "../../calibration/solver";
import { getCalibrationModule } from "./modules";

export async function handleCalibrateCamera({ views, options }: CalibrateRequest): Promise<CalibrateResult> {
    const mod = await getCalibrationModule();
    const defaults = JSON.parse(mod.defaultPlanarIntrinsicsConfig()) as PlanarIntrinsicsConfig;
    const dataset = {
        views: views.map((points) => ({
            obs: { points_3d: points.map((p) => p.targetM), points_2d: points.map((p) => p.imagePx) },
            meta: null,
        })),
    };
    const t0 = performance.now();
    const json = mod.calibratePlanarIntrinsics(
        JSON.stringify(dataset),
        JSON.stringify(solverConfig(defaults, options)),
    );
    return { calibration: JSON.parse(json) as PlanarIntrinsicsExport, runtimeMs: performance.now() - t0 };
}

/** Write a calibration as another tool's file. Throws the library's message when the format cannot hold the camera. */
export async function handleExportCalibration(req: ExportCalibrationRequest): Promise<InterchangeFiles> {
    const mod = await getCalibrationModule();
    const { calibration, format, cameraId, width, height } = req;
    return JSON.parse(
        mod.exportCalibration(JSON.stringify(calibration), format, cameraId, width, height),
    ) as InterchangeFiles;
}
