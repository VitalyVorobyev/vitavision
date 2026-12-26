/**
 * Rule: lab pages' `algorithms` must be ids the editor can run.
 *
 * The id set is the key set of `EDITOR_ALGORITHM_SAMPLES` (src/lib/editorLink.ts), a
 * browser-free table the editor registry is tested against — the validator never
 * imports the registry itself. Frontmatter shape, the rule that a native lab
 * needs algorithms or a tool, and the external-needs-demo-or-docs rule are zod issues, reported by rules/schemas.ts.
 */
import { EDITOR_ALGORITHM_SAMPLES } from "../../../src/lib/editorLink.ts";
import type { Diagnostic, ValidationContext } from "../types.ts";

export function labsRule(ctx: ValidationContext): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const e of ctx.bodyEntries) {
        if (e.kind !== "lab" || !Array.isArray(e.data.algorithms)) continue;
        for (const id of e.data.algorithms) {
            if (typeof id === "string" && !(id in EDITOR_ALGORITHM_SAMPLES)) {
                diagnostics.push({
                    level: "error",
                    message: `[${e.file}] unknown editor algorithm id: ${id} (known: ${Object.keys(EDITOR_ALGORITHM_SAMPLES).join(", ")})`,
                });
            }
        }
    }

    return diagnostics;
}
