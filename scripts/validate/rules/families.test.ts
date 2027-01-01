import { describe, it, expect } from "vitest";
import { stringify } from "yaml";
import { createTestContext } from "../context.ts";
import { familiesRule } from "./families.ts";
import type { MarkdownDirEntry } from "../../lib/content-kinds.ts";

function page(file: string, overrides: Record<string, unknown> = {}): MarkdownDirEntry {
    return {
        file,
        slug: file.replace(/\.md$/, ""),
        data: { title: "T", date: "2020-01-01", summary: "S", tags: ["classical"], ...overrides },
        content: "body",
    };
}

const family = (id: string, pages: string[], extra: Record<string, unknown> = {}) => ({
    id,
    label: "Label",
    domain: "features",
    pages,
    ...extra,
});

/** Published pages `a` (algorithm) and `c` (concept), a draft `d` and a dev page `e`. */
function run(families: unknown[] | string, includeDrafts = false): string[] {
    const ctx = createTestContext({
        algorithms: [page("a.md"), page("d.md", { draft: true }), page("e.md", { dev: true })],
        concepts: [page("c.md")],
        families: typeof families === "string" ? families : stringify({ families }),
        includeDrafts,
    });
    return familiesRule(ctx).map((d) => `${d.level}: ${d.message}`);
}

const F = "error: [content/families.yaml]";

describe("familiesRule", () => {
    it("passes when every published page is in exactly one family", () => {
        expect(run([family("one", ["a"]), family("two-b", ["c"])])).toEqual([]);
        expect(run([family("one", ["a", "c"])], true)).toEqual([]);
    });

    it("is skipped without a file", () => {
        expect(familiesRule(createTestContext({ algorithms: [page("a.md")] }))).toEqual([]);
    });

    it("flags a published page that is in no family", () => {
        expect(run([family("one", ["a"])])).toEqual([
            `${F} page "c" (content/concepts/c.md) is in no family — add it to the pages of one family`,
        ]);
    });

    it("flags an unknown slug", () => {
        expect(run([family("one", ["a", "c", "ghost"])])).toEqual([
            `${F} family "one": unknown page "ghost" — no algorithm, model or concept has this slug`,
        ]);
    });

    it("flags a draft and a dev page, also under includeDrafts", () => {
        for (const includeDrafts of [false, true]) {
            expect(run([family("one", ["a", "c", "d", "e"])], includeDrafts)).toEqual([
                `${F} family "one": page "d" (content/algorithms/d.md) is a draft or dev page — remove it until it is published`,
                `${F} family "one": page "e" (content/algorithms/e.md) is a draft or dev page — remove it until it is published`,
            ]);
        }
    });

    it("flags a page listed twice, across families or within one", () => {
        expect(run([family("one", ["a", "c"]), family("two", ["a"])])).toEqual([
            `${F} page "a" is listed in family "one" and in "two" — keep one entry`,
        ]);
        expect(run([family("one", ["a", "a", "c"])])).toEqual([
            `${F} page "a" is listed in family "one" and in "one" — keep one entry`,
        ]);
    });

    it("flags a repeated family id", () => {
        expect(run([family("one", ["a"]), family("one", ["c"])])).toEqual([
            `${F} family id "one" is used twice — rename one of them`,
        ]);
    });

    it("flags an id that is not kebab-case", () => {
        expect(run([family("Not_Kebab", ["a", "c"])])).toEqual([`${F} family "Not_Kebab" id: id is not kebab-case`]);
    });

    it("flags an empty family", () => {
        expect(run([family("one", ["a", "c"]), family("empty", [])])).toEqual([
            `${F} family "empty" pages: family has no pages`,
        ]);
    });

    it("flags a label over 32 characters", () => {
        expect(run([family("one", ["a", "c"], { label: "x".repeat(32) })])).toEqual([]);
        expect(run([family("one", ["a", "c"], { label: "x".repeat(33) })])).toEqual([
            `${F} family "one" label: label is longer than 32 characters`,
        ]);
    });

    it("flags a domain outside the enum, an unknown key and broken YAML", () => {
        expect(run([family("one", ["a", "c"], { domain: "misc" })])[0]).toContain(`${F} family "one" domain: `);
        expect(run([family("one", ["a", "c"], { colour: "red" })])[0]).toContain(`${F} family "one": `);
        expect(run("families: [")[0]).toContain(`${F} not valid YAML`);
    });
});
