/**
 * Rule 4c: `relations[].caution` length cap.
 *
 * CLAUDE.md → "Relations field": caution is a one-line note, ≤ 200 characters.
 * Applies to algorithms, models and concepts.
 */
import type { Diagnostic, TypedRelation, ValidationContext } from "../types.ts";

export const MAX_CAUTION_LENGTH = 200;

export function relationCautionRule(ctx: ValidationContext): Diagnostic[] {
    const diagnostics: Diagnostic[] = [];

    for (const e of [...ctx.algoFiltered, ...ctx.modelFiltered, ...ctx.conceptFiltered]) {
        const relations = (e.frontmatter.relations as TypedRelation[] | undefined) ?? [];
        for (const rel of relations) {
            if (typeof rel.caution !== "string") continue;
            if (rel.caution.length > MAX_CAUTION_LENGTH) {
                diagnostics.push({
                    level: "error",
                    message: `[${e.file}] relations[] caution for target "${rel.target}" is ${rel.caution.length} characters (max ${MAX_CAUTION_LENGTH}) — shorten it; longer nuance belongs in a research note`,
                });
            }
        }
    }

    return diagnostics;
}
