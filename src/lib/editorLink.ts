import type { SampleId } from "../store/editor/useEditorStore";

/**
 * Sample image that makes each editor algorithm runnable in one click. The keys are the
 * editor's algorithm ids (`ALGORITHM_MANIFEST`); this module imports no browser code, so
 * the content validator reads the same table.
 */
export const EDITOR_ALGORITHM_SAMPLES: Readonly<Record<string, SampleId>> = {
    "chess-corners": "chessboard",
    chessboard: "chessboard",
    charuco: "charuco",
    markerboard: "markerboard",
    ringgrid: "ringgrid",
    radsym: "ringgrid",
    puzzleboard: "puzzleboard",
};

/** Route that opens the editor with `algorithmId` and its sample image preselected. */
export function buildEditorLink(algorithmId: string): string {
    const sample = EDITOR_ALGORITHM_SAMPLES[algorithmId];
    return sample ? `/editor?algo=${algorithmId}&sample=${sample}` : `/editor?algo=${algorithmId}`;
}
