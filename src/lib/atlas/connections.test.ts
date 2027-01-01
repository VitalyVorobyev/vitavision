import { describe, expect, it } from "vitest";
import { citationChain, pageStep, paperStep, personStep, searchPapers, toConnection } from "./connections";
import type { PaperRef } from "./paperRefTypes";

const paper = (id: string, title: string, authors: string[], year: number): PaperRef => ({
    id,
    title,
    authors,
    year,
    venue: "",
    url: "",
});
const papers = {
    sift: paper("sift", "Distinctive Image Features", ["D. G. Lowe"], 2004),
    orb: paper("orb", "ORB: An Efficient Alternative", ["E. Rublee"], 2011),
    jegou: paper("jegou", "Image Features at Scale", ["H. Jégou"], 2010),
};

describe("steps are read in the direction of travel", () => {
    const edge = { from: "tsai", to: "zhang", type: "generalized_by", confidence: "medium", caution: "c" } as const;

    it("for a page relation, with its confidence and caution", () => {
        expect(pageStep({ edge, from: "tsai" })).toEqual({
            kind: "relation",
            link: { type: "generalized_by", direction: "out", confidence: "medium", caution: "c" },
        });
        expect(pageStep({ edge, from: "zhang" })).toMatchObject({ link: { direction: "in" } });
    });

    it("for a citation", () => {
        expect(paperStep({ citing: "orb", cited: "sift", from: "orb" })).toMatchObject({ phrase: "cites" });
        expect(paperStep({ citing: "orb", cited: "sift", from: "sift" })).toMatchObject({ phrase: "is cited by" });
    });

    it("names the papers two people wrote", () => {
        expect(personStep({ paperIds: ["sift", "ghost"] }, papers)).toEqual({
            kind: "wrote",
            papers: [
                { id: "sift", title: "Distinctive Image Features" },
                { id: "ghost", title: "ghost" },
            ],
        });
    });
});

describe("citationChain", () => {
    it("joins two people by who wrote what and what cites what", () => {
        const stop = (id: string) => ({ id, title: id, href: `/${id}` });
        const chain = citationChain({ paperIds: ["p", "q"], direction: "citedBy" }, stop("a"), stop("b"), stop);
        expect(chain.stops.map((s) => s.id)).toEqual(["a", "p", "q", "b"]);
        expect(chain.steps.map((s) => s.kind === "phrase" && s.phrase)).toEqual([
            "wrote",
            "is cited by",
            "was written by",
        ]);
    });
});

describe("toConnection", () => {
    const stop = (id: string) => ({ id, title: id.toUpperCase(), href: `/${id}` });

    it("turns every path into a chain", () => {
        const result = toConnection(
            {
                status: "ok",
                paths: [{ cost: 1, nodes: ["a", "b"], steps: [{ from: "a", to: "b", citing: "a", cited: "b" }] }],
            },
            stop,
            paperStep,
        );
        expect(result).toEqual({
            status: "ok",
            chains: [{ stops: [stop("a"), stop("b")], steps: [{ kind: "phrase", phrase: "cites" }] }],
        });
    });

    it("passes the other answers on", () => {
        expect(toConnection({ status: "unconnected" }, stop, paperStep)).toEqual({ status: "unconnected" });
    });
});

describe("searchPapers", () => {
    const citations = { sift: { citedBy: ["orb"] }, orb: { citedBy: [] }, jegou: { citedBy: ["orb", "sift"] } };
    const find = (query: string) => searchPapers(query, papers, citations);

    it("matches every word in title, author or year, without accents, the most cited first", () => {
        expect(find("image features")).toEqual(["jegou", "sift"]);
        expect(find("lowe 2004")).toEqual(["sift"]);
        expect(find("jegou")).toEqual(["jegou"]);
        expect(find("  ")).toEqual([]);
    });
});
