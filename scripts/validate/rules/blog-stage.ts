/**
 * Rule: `stage` says how far a blog draft is, so it is an error on a post that is not
 * `draft: true`. Its value is checked by the blog schema (rules/schemas.ts).
 */
import type { Diagnostic, ValidationContext } from "../types.ts";

export function blogStageRule(ctx: ValidationContext): Diagnostic[] {
    return ctx.blogEntries
        .filter(({ data }) => data.stage !== undefined && data.draft !== true)
        .map(({ file }) => ({ level: "error", message: `[${file}] stage is only for a post with draft: true` }));
}
