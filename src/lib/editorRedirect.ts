import { getRunLab, samplesOf } from "../hooks/useRunLab";
import { ALGORITHM_SAMPLES, isRunLab, labOfAlgorithm, labRunPath, RUN_LABS } from "./labRunLink";

/**
 * Where a link to the former `/editor` page goes: the run page of the lab that has its `algo`, else of
 * its `lab`, else of a lab that uses its `sample`; `/labs` when it names none of them. The other
 * parameters and the hash are kept.
 */
export function editorRedirect(search: string, hash = ""): string {
    const params = new URLSearchParams(search);
    const algo = params.get("algo");
    const labParam = params.get("lab");
    const sample = params.get("sample");
    params.delete("lab");

    let slug: string | null = null;
    if (algo !== null) {
        slug = labOfAlgorithm(algo);
    } else if (isRunLab(labParam)) {
        slug = labParam;
    } else if (sample !== null) {
        const algorithms = Object.keys(RUN_LABS).flatMap((lab) => getRunLab(lab)?.algorithms ?? []);
        // Prefer the algorithm whose own links open this sample to one it is only recommended for.
        const algorithm =
            algorithms.find((id) => ALGORITHM_SAMPLES[id] === sample) ??
            algorithms.find((id) => samplesOf(id).some((other) => other === sample));
        if (algorithm !== undefined) {
            slug = labOfAlgorithm(algorithm);
            params.set("algo", algorithm);
        }
    }

    if (slug === null) return "/labs";
    const query = params.toString();
    return `${labRunPath(slug)}${query ? `?${query}` : ""}${hash}`;
}
