import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import { ALGORITHM_MANIFEST } from "../components/editor/algorithms/registry";
import { EDITOR_ALGORITHM_SAMPLES } from "../lib/editorLink";
import type { SampleId } from "../store/editor/useEditorStore";
import type { LabIndexEntry } from "../lib/content/schema.ts";
import { readLabSlug } from "./useEditorDeepLink";

/** The lab the editor is scoped to: what its picker and gallery lead with, and where the back link goes. */
export interface EditorLab {
    slug: string;
    title: string;
    /** The lab's algorithm ids that the editor registers, in the lab's order. */
    algorithms: string[];
    /** The sample images those algorithms run on, in the same order and without repeats. */
    samples: SampleId[];
}

/** The lab list is a generated index of every page's frontmatter: only a `?lab=` link pays to load it. */
let labsPromise: Promise<LabIndexEntry[]> | null = null;
function loadLabs() {
    labsPromise ??= import("../generated/content-index.ts").then((module) => module.labPages);
    return labsPromise;
}

/**
 * The lab named by `?lab=<slug>`, or `null`: no parameter, an unknown or draft lab, a lab with no
 * algorithm the editor registers, or while the lab index is still loading.
 */
export default function useEditorLab(): EditorLab | null {
    const [searchParams] = useSearchParams();
    const slug = readLabSlug(searchParams);
    const [resolved, setResolved] = useState<EditorLab | null>(null);

    useEffect(() => {
        if (slug === null) return;
        let cancelled = false;
        void loadLabs().then((labs) => {
            if (cancelled) return;
            const lab = labs.find((entry) => entry.slug === slug && !entry.frontmatter.draft);
            const algorithms = (lab?.frontmatter.algorithms ?? []).filter((id) =>
                ALGORITHM_MANIFEST.some((entry) => entry.id === id),
            );
            if (!lab || algorithms.length === 0) {
                setResolved(null);
                return;
            }
            const samples = [...new Set(algorithms.flatMap((id) => EDITOR_ALGORITHM_SAMPLES[id] ?? []))] as SampleId[];
            setResolved({ slug, title: lab.frontmatter.title, algorithms, samples });
        });
        return () => {
            cancelled = true;
        };
    }, [slug]);

    return slug !== null && resolved?.slug === slug ? resolved : null;
}
