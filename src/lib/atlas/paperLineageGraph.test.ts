import { describe, expect, it } from "vitest";
import { paperLineageGraph } from "./paperLineageGraph";
import type { PapersById } from "./paperRefTypes";

const paper = (id: string, year: number) => ({ id, title: id.toUpperCase(), authors: [], year, venue: "", url: "" });
const PAPERS: PapersById = Object.fromEntries(
    [paper("root", 1980), paper("base", 1990), paper("focus", 2000), paper("next", 2010), paper("side", 2005)].map(
        (p) => [p.id, p],
    ),
);
const CITATIONS = {
    root: { cites: [], citedBy: ["base"] },
    base: { cites: ["root"], citedBy: ["focus", "side"] },
    focus: { cites: ["base"], citedBy: ["next"] },
    next: { cites: ["focus", "root"], citedBy: [] },
    side: { cites: ["base"], citedBy: [] },
};

describe("paperLineageGraph", () => {
    it("walks ancestors and descendants separately, up to the given steps", () => {
        const one = paperLineageGraph("focus", 1, CITATIONS, PAPERS)!;
        expect(one.nodes.map((n) => [n.id, n.role, n.distance])).toEqual([
            ["base", "ancestor", 1],
            ["focus", "focus", 0],
            ["next", "descendant", 1],
        ]);
        expect(one.nodes[0]).toMatchObject({ title: "BASE", year: 1990, kind: "paper" });

        // `side` cites an ancestor but not the focus paper, so it is not part of the lineage.
        const two = paperLineageGraph("focus", 2, CITATIONS, PAPERS)!;
        expect(two.nodes.map((n) => n.id)).toEqual(["root", "base", "focus", "next"]);
    });

    it("returns every citation between its nodes, citing paper first", () => {
        expect(paperLineageGraph("focus", 2, CITATIONS, PAPERS)!.edges).toEqual([
            { from: "base", to: "root", type: "cites" },
            { from: "focus", to: "base", type: "cites" },
            { from: "next", to: "focus", type: "cites" },
            { from: "next", to: "root", type: "cites" },
        ]);
    });

    it("keeps the focus paper alone at zero steps and is null for an unknown paper", () => {
        expect(paperLineageGraph("focus", 0, CITATIONS, PAPERS)!.nodes).toHaveLength(1);
        expect(paperLineageGraph("nope", 2, CITATIONS, PAPERS)).toBeNull();
    });
});
