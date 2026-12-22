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
    puzzlepole: "puzzlepole",
    "template-match": "parts",
    "shape-match": "parts",
    caliper: "plate",
    "laser-stripe": "laser",
};

/**
 * Route that opens the editor with `algorithmId` and its sample image preselected. With `labSlug`
 * the editor opens scoped to that lab (`?lab=`): its algorithms and samples first, and a link back.
 */
export function buildEditorLink(algorithmId: string, labSlug?: string): string {
    const sample = EDITOR_ALGORITHM_SAMPLES[algorithmId];
    const base = sample ? `/editor?algo=${algorithmId}&sample=${sample}` : `/editor?algo=${algorithmId}`;
    return labSlug ? `${base}&lab=${encodeURIComponent(labSlug)}` : base;
}
