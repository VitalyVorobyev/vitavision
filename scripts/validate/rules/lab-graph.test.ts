import { describe, it, expect } from "vitest";
import { createTestContext } from "../context.ts";
import { labGraphRule } from "./lab-graph.ts";
import { labSlug } from "../../lib/content-kinds.ts";
import type { MarkdownDirEntry } from "../../lib/content-kinds.ts";

const base = {
    title: "Lab",
    summary: "A library.",
    group: "calibration",
    order: 1,
    languages: ["rust"],
    mode: "external",
    links: { repo: "https://github.com/example/lab", docs: "https://example.org/book/" },
};

function lab(file: string, extra: Record<string, unknown> = {}): MarkdownDirEntry {
    return { file, slug: labSlug(file), data: { ...base, ...extra }, content: "body" };
}

function atlasPage(file: string, draft = false): MarkdownDirEntry {
    return {
        file,
        slug: file.replace(/\.md$/, ""),
        data: { title: "T", date: "2020-01-01", summary: "S", tags: ["classical"], ...(draft && { draft: true }) },
        content: "body",
    };
}

describe("labGraphRule", () => {
    it("passes for a DAG of existing labs", () => {
        const ctx = createTestContext({
            labs: [lab("a.md"), lab("b.md", { builtOn: ["a"] }), lab("c.md", { builtOn: ["a", "b"] })],
        });
        expect(labGraphRule(ctx)).toEqual([]);
    });

    it("flags an unknown lab slug and a self-reference", () => {
        const ctx = createTestContext({ labs: [lab("a.md", { builtOn: ["ghost", "a"] })] });
        expect(labGraphRule(ctx)).toEqual([
            { level: "error", message: "[a.md] broken builtOn reference: ghost (lab slug not found)" },
            { level: "error", message: "[a.md] builtOn names the lab itself: a" },
        ]);
    });

    it("flags a cycle once", () => {
        const ctx = createTestContext({
            labs: [
                lab("a.md", { builtOn: ["c"] }),
                lab("b.md", { builtOn: ["a"] }),
                lab("c.md", { builtOn: ["b"] }),
                lab("d.md", { builtOn: ["a"] }),
            ],
        });
        const diagnostics = labGraphRule(ctx);
        expect(diagnostics).toHaveLength(1);
        expect(diagnostics[0]?.message).toBe("[a.md] builtOn cycle: a → c → b → a");
    });

    it("flags a published lab whose relatedAtlas points at a draft page, but not a draft lab", () => {
        const ctx = createTestContext({
            algorithms: [atlasPage("live.md"), atlasPage("hidden.md", true)],
            labs: [
                lab("a.md", { relatedAtlas: ["live", "hidden"] }),
                lab("b.md", { relatedAtlas: ["hidden"], draft: true }),
            ],
        });
        expect(labGraphRule(ctx)).toEqual([
            { level: "error", message: "[a.md] relatedAtlas points at a draft Atlas page: hidden" },
        ]);
    });
});
