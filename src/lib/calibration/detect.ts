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

/**
 * The largest photo searched for a target of `kind`, in pixels. At 48 MP the corner detectors take
 * 2 to 3 s and 250 MB in the worker. The ring grid takes about half a minute and 900 MB at 12 MP, and
 * loses markers above 16 MP: of 196, about 185 were found at 16, 145 at 20 and 81 at 24.
 */
export const maxPixelsFor = (kind: CalibrationTargetKind): number => (kind === "ringgrid" ? 16e6 : 50e6);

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
