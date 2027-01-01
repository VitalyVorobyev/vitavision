import { describe, it, expect } from "vitest";
import { createTestContext } from "../context.ts";
import { blogStageRule } from "./blog-stage.ts";
import { schemasRule } from "./schemas.ts";
import type { MarkdownDirEntry } from "../../lib/content-kinds.ts";

function blog(overrides: Record<string, unknown>): MarkdownDirEntry {
    return {
        file: "post.md",
        slug: "post",
        data: { title: "T", date: "2020-01-01", summary: "S", tags: ["cv"], ...overrides },
        content: "body",
    };
}
const run = (overrides: Record<string, unknown>) => blogStageRule(createTestContext({ blog: [blog(overrides)] }));

describe("blogStageRule", () => {
    it("accepts a stage on a draft, and any post without one", () => {
        expect(run({ draft: true, stage: "outline" })).toEqual([]);
        expect(run({ draft: true, stage: "draft" })).toEqual([]);
        expect(run({ draft: true })).toEqual([]);
        expect(run({})).toEqual([]);
    });

    it.each([{ stage: "outline" }, { stage: "draft", draft: false }])("rejects %o", (overrides) => {
        expect(run(overrides)).toEqual([
            { level: "error", message: "[post.md] stage is only for a post with draft: true" },
        ]);
    });

    it("leaves an unknown value to the schema rule", () => {
        const diagnostics = schemasRule(createTestContext({ blog: [blog({ draft: true, stage: "idea" })] }));
        expect(diagnostics).toHaveLength(1);
        expect(diagnostics[0].message).toContain("blog frontmatter: stage");
    });
});
