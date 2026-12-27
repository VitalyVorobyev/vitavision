/**
 * Rule: the lab pages and the run table agree. Each lab with `algorithms` has an entry in `RUN_LABS`
 * (src/lib/labRunLink.ts, the browser-free table behind /labs/<slug>/run) with the same title and
 * algorithms in the same order, and the table has no other entry. The ids must be keys of
 * `ALGORITHM_SAMPLES`, which a unit test compares with the algorithm registry — the validator never
 * imports the registry itself. Frontmatter shape, the rule that a native lab
 * needs algorithms or a tool, and the external-needs-demo-or-docs rule are zod issues, reported by rules/schemas.ts.
 */
import { ALGORITHM_SAMPLES, RUN_LABS, type RunLabEntry } from "../../../src/lib/labRunLink.ts";
import type { Diagnostic, ValidationContext } from "../types.ts";

export function labsRule(
    ctx: ValidationContext,
    runLabs: Readonly<Record<string, RunLabEntry>> = RUN_LABS,
): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];
    const error = (message: string) => diagnostics.push({ level: "error", message });
    const seen = new Set<string>();

    for (const e of ctx.bodyEntries) {
        if (e.kind !== "lab" || !Array.isArray(e.data.algorithms) || e.data.algorithms.length === 0) continue;
        const algorithms = e.data.algorithms.filter((id): id is string => typeof id === "string");
        for (const id of algorithms) {
            if (!Object.hasOwn(ALGORITHM_SAMPLES, id)) {
                error(`[${e.file}] unknown algorithm id: ${id} (known: ${Object.keys(ALGORITHM_SAMPLES).join(", ")})`);
            }
        }
        const entry = Object.hasOwn(runLabs, e.slug) ? runLabs[e.slug] : undefined;
        if (!entry) {
            error(`[${e.file}] lab with algorithms is missing from RUN_LABS (src/lib/labRunLink.ts)`);
            continue;
        }
        seen.add(e.slug);
        if (e.data.title !== entry.title) {
            error(`[${e.file}] title "${String(e.data.title)}" differs from RUN_LABS: "${entry.title}"`);
        }
        const [page, table] = [algorithms.join(", "), entry.algorithms.join(", ")];
        if (page !== table) error(`[${e.file}] algorithms [${page}] differ from RUN_LABS: [${table}]`);
    }

    for (const slug of Object.keys(runLabs)) {
        if (!seen.has(slug)) {
            error(`[src/lib/labRunLink.ts] RUN_LABS entry has no lab page with algorithms: ${slug}`);
        }
    }

    return diagnostics;
}
