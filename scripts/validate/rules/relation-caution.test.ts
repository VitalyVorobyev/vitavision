import { describe, it, expect } from "vitest";
import { createTestContext } from "../context.ts";
import { relationCautionRule } from "./relation-caution.ts";
import type { MarkdownDirEntry } from "../../lib/content-kinds.ts";

function page(file: string, overrides: Record<string, unknown> = {}): MarkdownDirEntry {
    return {
        file,
        slug: file.replace(/\.md$/, ""),
        data: { title: "T", date: "2020-01-01", summary: "S", tags: ["classical"], ...overrides },
        content: "body",
    };
}

function withCaution(caution?: string) {
    return [
        { type: "compared_with", target: "b", confidence: "medium", ...(caution === undefined ? {} : { caution }) },
    ];
}

describe("relationCautionRule", () => {
    it("passes a 200-character caution", () => {
        const ctx = createTestContext({
            algorithms: [page("a.md", { relations: withCaution("x".repeat(200)) }), page("b.md")],
        });
        expect(relationCautionRule(ctx)).toEqual([]);
    });

    it("errors on a 201-character caution, naming page, target and length", () => {
        const ctx = createTestContext({
            algorithms: [page("a.md", { relations: withCaution("x".repeat(201)) }), page("b.md")],
        });
        const out = relationCautionRule(ctx);
        expect(out).toHaveLength(1);
        expect(out[0]!.level).toBe("error");
        expect(out[0]!.message).toContain("[a.md]");
        expect(out[0]!.message).toContain('"b"');
        expect(out[0]!.message).toContain("201");
    });

    it("passes when caution is absent", () => {
        const ctx = createTestContext({
            algorithms: [page("a.md", { relations: withCaution() }), page("b.md")],
        });
        expect(relationCautionRule(ctx)).toEqual([]);
    });

    it("also checks models and concepts", () => {
        const ctx = createTestContext({
            models: [page("m.md", { relations: withCaution("x".repeat(201)) })],
            concepts: [page("c.md", { relations: withCaution("x".repeat(201)) })],
        });
        expect(relationCautionRule(ctx)).toHaveLength(2);
    });
});
