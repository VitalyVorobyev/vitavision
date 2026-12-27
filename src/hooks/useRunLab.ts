import { useParams } from "react-router";

import { ALGORITHM_MANIFEST } from "../components/editor/algorithms/registry";
import { ALGORITHM_SAMPLES, isRunLab, RUN_LABS, type RunLabEntry } from "../lib/labRunLink";
import { SAMPLE_GALLERY_IMAGES } from "../store/editor/galleryImages";
import type { SampleId } from "../store/editor/useEditorStore";

/** The lab of a run page: what its picker and gallery show, and where the back link goes. */
export interface RunLab {
    slug: string;
    title: string;
    /** The lab's algorithm ids, in the lab's order. */
    algorithms: string[];
    /** The sample images those algorithms run on, in the same order and without repeats. */
    samples: SampleId[];
}

/** The samples an algorithm runs on: the one its links open first, then the others the gallery recommends it for. */
export function samplesOf(algorithmId: string): SampleId[] {
    const title = ALGORITHM_MANIFEST.find((entry) => entry.id === algorithmId)?.title;
    const recommended = SAMPLE_GALLERY_IMAGES.filter(
        (image) => title !== undefined && image.recommendedAlgorithms?.includes(title),
    ).map((image) => image.sampleId);
    const first = ALGORITHM_SAMPLES[algorithmId];
    return first ? [first, ...recommended] : recommended;
}

/** One object per lab, so that the hook's result is stable between renders. */
const LABS: ReadonlyMap<string, RunLab> = new Map(
    Object.entries(RUN_LABS).map(([slug, { title, algorithms }]: [string, RunLabEntry]) => [
        slug,
        {
            slug,
            title,
            algorithms: [...algorithms],
            samples: [...new Set(algorithms.flatMap(samplesOf))],
        },
    ]),
);

export function getRunLab(slug: string | undefined): RunLab | null {
    return isRunLab(slug) ? (LABS.get(slug) ?? null) : null;
}

/** The lab of the route `/labs/:slug/run`, or `null` for an unknown slug or a lab without algorithms. */
export default function useRunLab(): RunLab | null {
    return getRunLab(useParams<{ slug: string }>().slug);
}
