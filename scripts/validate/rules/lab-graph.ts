/**
 * Rule: the labs' dependency graph and their Atlas links.
 *
 * `builtOn` (a lab's code dependencies on other labs) must name existing lab slugs, never
 * the lab itself, and never close a cycle — /labs lays the graph out in layers, which needs a
 * DAG. A published lab's `relatedAtlas` must point at published Atlas pages: the Atlas page
 * lists the lab back, and a draft target would leave that link one-sided. Existence of the
 * `relatedAtlas` slugs is rules/cross-refs.ts's job and is not repeated here.
 */
import type { Diagnostic, ValidationContext } from "../types.ts";

function stringArray(value: unknown): string[] {
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

export function labGraphRule(ctx: ValidationContext): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];
    const builtOn = new Map<string, string[]>();
    const fileBySlug = new Map<string, string>();

    for (const e of ctx.labEntries) {
        fileBySlug.set(e.slug, e.file);
        const deps = stringArray(e.data.builtOn);
        const valid: string[] = [];
        for (const dep of deps) {
            if (dep === e.slug) {
                diagnostics.push({ level: "error", message: `[${e.file}] builtOn names the lab itself: ${dep}` });
            } else if (!ctx.labSlugs.has(dep)) {
                diagnostics.push({
                    level: "error",
                    message: `[${e.file}] broken builtOn reference: ${dep} (lab slug not found)`,
                });
            } else {
                valid.push(dep);
            }
        }
        builtOn.set(e.slug, valid);

        const isDraft = e.data.draft === true;
        if (!isDraft) {
            for (const slug of stringArray(e.data.relatedAtlas)) {
                if (ctx.atlasBySlug.get(slug)?.isDraft) {
                    diagnostics.push({
                        level: "error",
                        message: `[${e.file}] relatedAtlas points at a draft Atlas page: ${slug}`,
                    });
                }
            }
        }
    }

    // Cycle detection: depth-first search, reporting each cycle once from its first-seen node.
    const state = new Map<string, "visiting" | "done">();
    const reported = new Set<string>();
    const visit = (slug: string, path: string[]): void => {
        state.set(slug, "visiting");
        for (const dep of builtOn.get(slug) ?? []) {
            const depState = state.get(dep);
            if (depState === "visiting") {
                const cycle = [...path.slice(path.indexOf(dep)), dep];
                const key = [...new Set(cycle)].sort().join(",");
                if (!reported.has(key)) {
                    reported.add(key);
                    diagnostics.push({
                        level: "error",
                        message: `[${fileBySlug.get(dep) ?? dep}] builtOn cycle: ${cycle.join(" → ")}`,
                    });
                }
            } else if (depState === undefined) {
                visit(dep, [...path, dep]);
            }
        }
        state.set(slug, "done");
    };
    for (const slug of builtOn.keys()) if (!state.has(slug)) visit(slug, [slug]);

    return diagnostics;
}
