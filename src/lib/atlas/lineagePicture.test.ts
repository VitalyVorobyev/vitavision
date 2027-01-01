import { describe, expect, it } from "vitest";
import { lineagePicture } from "./lineagePicture";
import { paperLineageGraph } from "./paperLineageGraph";

type Cites = Record<string, string[]>;

/** Papers `<letter>` with years in alphabetical order; `cites` as given. */
function setup(cites: Cites, withPage: string[] = []) {
    const ids = Object.keys(cites).sort();
    const citations = Object.fromEntries(
        ids.map((id) => [
            id,
            {
                cites: cites[id]!,
                citedBy: ids.filter((o) => cites[o]!.includes(id)),
                primaryPages: withPage.includes(id) ? [id] : [],
            },
        ]),
    );
    const papers = Object.fromEntries(
        ids.map((id, i) => [id, { id, title: id, authors: [], year: 2000 + i, venue: "", url: "" }]),
    );
    return (focus: string, max?: number, steps = 1) =>
        lineagePicture(paperLineageGraph(focus, steps, citations, papers)!, citations, max);
}
const names = (edges: { from: string; to: string }[]) => edges.map((e) => e.from + e.to).sort();

describe("lineagePicture, citations", () => {
    it("leaves out a citation that a chain of others tells", () => {
        const picture = setup({ a: [], b: ["a"], c: ["a", "b"], d: ["a", "b", "c"] })("a");
        expect(names(picture.edges)).toEqual(["ba", "cb", "dc"]);
        expect(names(picture.implied)).toEqual(["ca", "da", "db"]);
    });

    it("draws the later paper's citation of two that cite each other", () => {
        const picture = setup({ a: ["b"], b: ["a"], c: ["a", "b"] })("a");
        expect(names(picture.edges)).toEqual(["ba", "cb"]);
        expect(names(picture.implied)).toEqual(["ab", "ca"]);
    });

    it("does not take a citation of a later paper for a part of a chain", () => {
        // b cites c, which came out after it: a → c is no step on b's way to a.
        const picture = setup({ a: [], b: ["a", "c"], c: ["a"] })("a");
        expect(names(picture.edges)).toEqual(["ba", "ca"]);
        expect(names(picture.implied)).toEqual(["bc"]);
    });

    it("draws a citation of a later paper when nothing else joins the two", () => {
        expect(names(setup({ a: ["b"], b: [] })("a").edges)).toEqual(["ab"]);
    });

    it("follows a chain within one year", () => {
        const year = { title: "", year: 2000, kind: "paper", role: "descendant", distance: 1 } as const;
        const cite = (from: string, to: string) => ({ from, to, type: "cites" }) as const;
        const picture = lineagePicture(
            {
                nodes: [
                    { ...year, id: "a" },
                    { ...year, id: "b" },
                    { ...year, id: "c", role: "focus" },
                ],
                edges: [cite("a", "b"), cite("a", "c"), cite("b", "c")],
            },
            {},
        );
        expect(names(picture.edges)).toEqual(["ab", "bc"]);
    });

    it("keeps every paper joined to the focus paper on a longer cycle", () => {
        const { nodes, edges } = setup({ a: ["c"], b: ["a"], c: ["b"] })("a");
        expect(nodes).toHaveLength(3);
        const joined = new Set(["a"]);
        for (let i = 0; i < 3; i++) {
            for (const { from, to } of edges) if (joined.has(from) || joined.has(to)) joined.add(from).add(to);
        }
        expect(joined.size).toBe(3);
    });
});

describe("lineagePicture, papers", () => {
    it("keeps the closest first, then those with a page, then the most cited", () => {
        // b–f cite a; g cites b and e, h cites e.
        const cites = { a: [], b: ["a"], c: ["a"], d: ["a"], e: ["a"], f: ["a"], g: ["b", "e"], h: ["e"] };
        const shown = (max: number) =>
            setup(cites, ["d"])("a", max, 2)
                .nodes.map((n) => n.id)
                .join("");
        expect(shown(2)).toBe("ad");
        expect(shown(4)).toBe("abde");
        expect(shown(6)).toBe("abcdef");
        expect(shown(7)).toBe("abcdefg");
    });

    it("keeps room for the papers it builds on", () => {
        const late = "fghijklm".split("");
        const cites: Cites = { a: [], b: [], e: ["a", "b"], ...Object.fromEntries(late.map((id) => [id, ["e"]])) };
        const shown = setup(cites)("e", 6).nodes;
        expect(shown.filter((n) => n.role === "ancestor")).toHaveLength(2);
        expect(shown).toHaveLength(6);
    });
});
