/** Find the target in one image, through the worker the editor uses. */

import { PUZZLEBOARD_MISS } from "../wasm/worker/protocol";
import {
    detectCharucoWasm,
    detectChessboardWasm,
    detectMarkerboardWasm,
    detectPuzzleboardWasm,
    detectRinggridWasm,
    ringgridTargetJsonWasm,
} from "../wasm/wasmWorkerProxy";
import type { DecodedImage } from "../wasm/imageDecoder";
import { correspondencesFrom, type Correspondences } from "./correspondences";
import { detectionFor, type CalibrationTarget, type CalibrationTargetKind } from "./target";

const DETECTORS: Record<CalibrationTargetKind, typeof detectChessboardWasm> = {
    chessboard: detectChessboardWasm,
    charuco: detectCharucoWasm,
    markerboard: detectMarkerboardWasm,
    puzzleboard: detectPuzzleboardWasm,
    ringgrid: detectRinggridWasm,
};

/**
 * The point pairs of `target` in an image; none when it is not there. Rejects when the detector
 * refuses its input. The pixel buffer is transferred to the worker and cannot be used afterwards.
 */
export async function detectTarget(target: CalibrationTarget, image: DecodedImage): Promise<Correspondences> {
    const spec = target.kind === "ringgrid" ? await ringgridTargetJsonWasm(target.config) : undefined;
    const { config } = detectionFor(target, spec);
    try {
        const result = await DETECTORS[target.kind](image.pixels, image.width, image.height, config);
        return correspondencesFrom(target, result);
    } catch (error) {
        // The other detectors return an empty result for an image without the target.
        if (error instanceof Error && error.message === PUZZLEBOARD_MISS) return { points: [], offBoard: 0 };
        throw error;
    }
}
