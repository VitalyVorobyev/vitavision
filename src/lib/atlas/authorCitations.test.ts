import { describe, expect, it } from "vitest";
import { authorCitations } from "./authorCitations.ts";
import type { PapersById } from "./paperRefTypes.ts";

/** paper → authors, and paper → papers it cites. */
function setup(paperAuthors: Record<string, string[]>, cites: Record<string, string[]>) {
    const papers: PapersById = {};
    const scholarly: Record<string, { cites: string[]; citedBy: string[] }> = {};
    const authors: Record<string, { name: string; papers: string[] }> = {};
    Object.entries(paperAuthors).forEach(([id, ids], i) => {
        papers[id] = { id, title: id, authors: ids, year: 2000 + i, venue: "", url: "" };
        scholarly[id] = {
            cites: cites[id] ?? [],
            citedBy: Object.keys(cites).filter((from) => cites[from]!.includes(id)),
        };
        for (const a of ids) (authors[a] ??= { name: a.toUpperCase(), papers: [] }).papers.push(id);
    });
    return (author: string, side: "cites" | "citedBy") =>
        authorCitations(author, side, { authors, paperAuthors }, scholarly, papers).map((row) => ({
            authors: row.authors.map((a) => a.id),
            citations: row.citations,
            papers: row.papers.map((p) => `${p.id}×${p.citations}`),
        }));
}

describe("authorCitations", () => {
    it("counts a pair of papers once per author, and names the papers", () => {
        const of = setup(
            { old: ["ann"], older: ["ann", "bob"], mine1: ["me"], mine2: ["me"] },
            { mine1: ["old", "older"], mine2: ["old"] },
        );
        expect(of("me", "cites")).toEqual([
            { authors: ["ann"], citations: 3, papers: ["older×1", "old×2"] },
            { authors: ["bob"], citations: 1, papers: ["older×1"] },
        ]);
        expect(of("ann", "citedBy")).toEqual([{ authors: ["me"], citations: 3, papers: ["mine2×1", "mine1×2"] }]);
    });

    it("leaves out self-citations, this author's and a co-author's", () => {
        const of = setup(
            { first: ["me", "ann", "bob"], second: ["me", "ann"], third: ["ann", "cat"] },
            {
                second: ["first"],
                third: ["first"],
            },
        );
        expect(of("me", "cites")).toEqual([]);
        // `third` is by ann, an author of `first`: it counts for cat alone.
        expect(of("me", "citedBy")).toEqual([{ authors: ["cat"], citations: 1, papers: ["third×1"] }]);
    });

    it("gives a paper with many authors one row, after the smaller bylines with as many citations", () => {
        const crowd = Array.from({ length: 30 }, (_, i) => `x${i}`);
        const of = setup({ big: crowd, small: ["zoe"], mine: ["me"] }, { mine: ["big", "small"] });
        expect(of("me", "cites").map((r) => r.authors.length)).toEqual([1, 30]);
        expect(of("me", "cites")[1]!.authors).toEqual(crowd);
    });

    it("is empty for an unknown author", () => {
        expect(setup({}, {})("nobody", "cites")).toEqual([]);
    });
});
