import { RADON_DEFAULTS } from "../components/editor/algorithms/chessDetectorDefaults";
import type { SampleId } from "../store/editor/useEditorStore";

/**
 * The labs whose algorithms run on this site, by slug: their titles and algorithm ids as in
 * `content/labs/<slug>.md` (rules/labs.ts keeps the two equal). A table of its own so that the run
 * page and the links to it do not load the generated index of every page's frontmatter.
 */
export const RUN_LABS = {
    "chess-corners": { title: "chess-corners", algorithms: ["chess-corners"] },
    "calib-targets": {
        title: "calib-targets",
        algorithms: ["chessboard", "charuco", "markerboard", "puzzleboard", "puzzlepole"],
    },
    ringgrid: { title: "ringgrid", algorithms: ["ringgrid"] },
    radsym: { title: "radsym", algorithms: ["radsym"] },
    "corrmatch-rs": { title: "corrmatch", algorithms: ["template-match"] },
    "vision-metrology": { title: "vision-metrology", algorithms: ["shape-match", "caliper", "laser-stripe"] },
} as const satisfies Record<string, RunLabEntry>;

export interface RunLabEntry {
    title: string;
    algorithms: readonly string[];
}

/** Sample image that makes each algorithm runnable in one click, by algorithm id (`ALGORITHM_MANIFEST`). */
export const ALGORITHM_SAMPLES: Readonly<Record<string, SampleId>> = {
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
const PRESETS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
    "chess-corners": { radon: RADON_DEFAULTS },
};

/** The `config` URL parameter's encoding: a JSON text in base64url. */
export function toBase64Url(json: string): string {
    return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Whether `slug` names a lab with a run page. */
export function isRunLab(slug: string | null | undefined): slug is keyof typeof RUN_LABS {
    return typeof slug === "string" && Object.hasOwn(RUN_LABS, slug);
}

export function labRunPath(slug: string): string {
    return `/labs/${slug}/run`;
}

/** The slug of the lab that runs `algorithmId`, or `null`. */
export function labOfAlgorithm(algorithmId: string): string | null {
    const labs: [string, RunLabEntry][] = Object.entries(RUN_LABS);
    return labs.find(([, { algorithms }]) => algorithms.includes(algorithmId))?.[0] ?? null;
}

/**
 * Link to the run page of the algorithm's lab, with the algorithm and its sample image preselected;
 * `/labs` for an algorithm no lab runs. `preset` names a starting config to carry in the link (`?config=`).
 */
export function buildLabRunLink(algorithmId: string, preset?: string): string {
    const slug = labOfAlgorithm(algorithmId);
    if (slug === null) return "/labs";
    const params = new URLSearchParams({ algo: algorithmId });
    const sample = ALGORITHM_SAMPLES[algorithmId];
    if (sample) params.set("sample", sample);
    const config = preset ? PRESETS[algorithmId]?.[preset] : undefined;
    if (config) params.set("config", toBase64Url(JSON.stringify(config)));
    return `${labRunPath(slug)}?${params.toString()}`;
}
