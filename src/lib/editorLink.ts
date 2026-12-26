import { RADON_DEFAULTS } from "../components/editor/algorithms/chessDetectorDefaults";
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

/** Starting configs a page can ask for by name (`editorPreset` frontmatter), per algorithm id. */
const EDITOR_PRESETS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
    "chess-corners": { radon: RADON_DEFAULTS },
};

/** The `config` URL parameter's encoding: a JSON text in base64url. */
export function toBase64Url(json: string): string {
    return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Route that opens the editor with `algorithmId` and its sample image preselected. With `labSlug`
 * the editor opens scoped to that lab (`?lab=`): its algorithms and samples first, and a link back.
 * `preset` names a starting config of the algorithm to carry in the link (`?config=`).
 */
export function buildEditorLink(algorithmId: string, labSlug?: string, preset?: string): string {
    const sample = EDITOR_ALGORITHM_SAMPLES[algorithmId];
    let link = sample ? `/editor?algo=${algorithmId}&sample=${sample}` : `/editor?algo=${algorithmId}`;
    const config = preset ? EDITOR_PRESETS[algorithmId]?.[preset] : undefined;
    if (config) link += `&config=${toBase64Url(JSON.stringify(config))}`;
    return labSlug ? `${link}&lab=${encodeURIComponent(labSlug)}` : link;
}
