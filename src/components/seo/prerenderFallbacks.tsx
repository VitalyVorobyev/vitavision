import { ALGORITHM_MANIFEST } from "../editor/algorithms/registry.ts";
import useRunLab from "../../hooks/useRunLab.ts";
import { CALIBRATE_SEO, labRunSeo, TARGET_GENERATOR_SEO } from "./pageSeo.ts";
import SeoHead from "./SeoHead.tsx";

/** Stands in for a lab's run page, whose canvas and WASM workers exist only in the browser. */
export function LabRunFallback() {
    const lab = useRunLab();
    if (lab === null) throw new Error("LabRunFallback: not the run page of a lab");
    return (
        <div className="max-w-3xl mx-auto px-6 py-16">
            <SeoHead {...labRunSeo(lab)} />
            <h1 className="text-3xl font-bold tracking-tight mb-8">{lab.title}</h1>
            <dl className="space-y-4">
                {ALGORITHM_MANIFEST.filter(({ id }) => lab.algorithms.includes(id)).map(
                    ({ id, title, description }) => (
                        <div key={id}>
                            <dt className="font-medium">{title}</dt>
                            <dd className="text-sm text-fg-muted">{description}</dd>
                        </div>
                    ),
                )}
            </dl>
        </div>
    );
}

/** Stands in for the target generator, whose preview needs WASM. */
export function TargetGeneratorFallback() {
    return (
        <div className="max-w-3xl mx-auto px-6 py-16 text-center">
            <SeoHead {...TARGET_GENERATOR_SEO} />
            <h1 className="text-3xl font-bold tracking-tight mb-4">Calibration Target Generator</h1>
            <p className="text-fg-muted">{TARGET_GENERATOR_SEO.description}</p>
        </div>
    );
}

/** Stands in for the calibration page, whose detectors and solver are WASM. */
export function CalibrateFallback() {
    return (
        <div className="max-w-3xl mx-auto px-6 py-16 text-center">
            <SeoHead {...CALIBRATE_SEO} />
            <h1 className="text-3xl font-bold tracking-tight mb-4">{CALIBRATE_SEO.title}</h1>
            <p className="text-fg-muted">{CALIBRATE_SEO.description}</p>
        </div>
    );
}
