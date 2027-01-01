import { describe, expect, it } from "vitest";
import { atlasFamilyMap } from "./atlasFamilies";
import type { ForwardEdges } from "./contentGraphTypes";
import { buildFamilyView, type FamilyViewPage } from "./familyView";

const family = (id: string, pages: string[]) => ({ id, label: id.toUpperCase(), domain: "features", pages });
const FAMILIES = [family("one", ["a", "b", "c"]), family("two", ["d"]), family("three", ["e", "f"])];
const PAGES: FamilyViewPage[] = [
    { slug: "a", title: "A", kind: "algorithm", year: 2000 },
    { slug: "b", title: "B", kind: "model", year: 1990 },
    { slug: "c", title: "C", kind: "concept" },
    { slug: "d", title: "D", kind: "algorithm" },
    { slug: "e", title: "E", kind: "algorithm" },
    { slug: "f", title: "F", kind: "algorithm" },
];
const entry = (prerequisites: string[] = [], relations: ForwardEdges["relations"] = []): ForwardEdges => ({
    prerequisites,
    failureModes: [],
    relations,
});
const FORWARD: Record<string, ForwardEdges> = {
    a: entry(["c", "d"], [{ type: "compared_with", target: "b", confidence: "medium", caution: "note" }]),
    b: entry(["e"], [{ type: "compared_with", target: "a", confidence: "medium", mirrored: true }]),
    e: entry(["c", "draft"], [{ type: "extended_by", target: "a", confidence: "high" }]),
    d: entry(["e"]),
};

describe("buildFamilyView", () => {
    const view = buildFamilyView("one", FAMILIES, PAGES, FORWARD)!;

    it("lists the family's pages, undated first, then by year", () => {
        expect(view.nodes.map((n) => n.id)).toEqual(["c", "b", "a"]);
        expect(view.nodes[0]).toEqual({ id: "c", title: "C", kind: "concept" });
    });

    it("keeps the edges among its pages once, with their metadata", () => {
        expect(view.edges).toEqual([
            { from: "a", to: "b", type: "compared_with", confidence: "medium", caution: "note" },
            { from: "a", to: "c", type: "prerequisite" },
        ]);
    });

    it("groups the links to other families, most first, in their authored direction", () => {
        expect(view.external.map((g) => [g.familyId, g.count])).toEqual([
            ["three", 3],
            ["two", 1],
        ]);
        expect(view.external[0]!.links.map((l) => [l.page, l.other, l.from, l.type])).toEqual([
            ["a", "e", "e", "extended_by"],
            ["b", "e", "b", "prerequisite"],
            ["c", "e", "e", "prerequisite"],
        ]);
    });

    it("is null for an unknown family", () => {
        expect(buildFamilyView("none", FAMILIES, PAGES, FORWARD)).toBeNull();
    });
});

describe("the published Atlas", () => {
    it("builds a view of every family with its edges inside the family", () => {
        const map = atlasFamilyMap();
        for (const f of map.data.families) {
            const view = map.view(f.id)!;
            const own = new Set(view.nodes.map((n) => n.id));
            expect(own.size).toBe(f.total);
            expect(view.edges.every((e) => own.has(e.from) && own.has(e.to))).toBe(true);
            expect(view.external.every((g) => g.links.every((l) => own.has(l.page) && !own.has(l.other)))).toBe(true);
        }
    });
});
