import { describe, expect, it } from "vitest";
import { draftTexts, leaksIn } from "./draft-leaks.ts";

const entry = (data: Record<string, unknown>, content: string) => ({ file: "a.md", slug: "a", data, content });
const BODY = "# Goal\n\nShort. The **blurred** code sectors pull each edge point in or out, and so on.\n";

describe("draftTexts", () => {
    it("takes the title and the longest run of plain words", () => {
        expect(draftTexts([entry({ title: "Rings under blur", draft: true }, BODY)])).toEqual([
            { file: "a.md", title: "Rings under blur", phrase: "code sectors pull each edge point in or out" },
        ]);
    });

    it("covers dev pages and skips published ones", () => {
        expect(draftTexts([entry({ title: "One two three", dev: true }, BODY)])).toHaveLength(1);
        expect(draftTexts([entry({ title: "One two three" }, BODY)])).toEqual([]);
    });

    it("leaves out a title or a body too short to be told from another page", () => {
        expect(draftTexts([entry({ title: "PuzzleBoard", draft: true }, "# PuzzleBoard\n")])).toEqual([
            { file: "a.md" },
        ]);
    });
});

describe("leaksIn", () => {
    const drafts = draftTexts([entry({ title: "Rings under blur", draft: true }, BODY)]);

    it("finds the title and the text, also inside an escaped string", () => {
        const module = JSON.stringify({
            title: "Rings under blur",
            html: '<p class="x">code sectors pull each edge point in or out,</p>',
        });
        expect(leaksIn(module, drafts)).toEqual([
            "title of a.md",
            'text of a.md ("code sectors pull each edge point in or out")',
        ]);
    });

    it("finds nothing in other text, nor for a draft with nothing to look for", () => {
        expect(leaksIn("Rings in focus", drafts)).toEqual([]);
        expect(leaksIn("PuzzleBoard", [{ file: "a.md" }])).toEqual([]);
    });
});
