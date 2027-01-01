import { describe, expect, it } from "vitest";
import { atlasFamilyMap } from "./atlasFamilies";
import { footprint, type Rect } from "./clusterMap";
import type { ForwardEdges } from "./contentGraphTypes";
import {
    FAMILY_MAP_GEOMETRY as G,
    aggregateFamilies,
    drawnFamilyLinks,
    layoutFamilyMap,
    type FamilyInput,
    type FamilyMapLayout,
    type FamilyPage,
} from "./familyMap";
import { atlasFamilies } from "../../generated/families";

const family = (id: string, domain: string, pages: string[]): FamilyInput => ({ id, label: id, domain, pages });
const page = (slug: string, kind: FamilyPage["kind"] = "algorithm"): FamilyPage => ({ slug, title: slug, kind });
const entry = (prerequisites: string[] = [], relations: ForwardEdges["relations"] = []): ForwardEdges => ({
    prerequisites,
    failureModes: [],
    relations,
});

const FAMILIES = [
    family("one", "features", ["b", "a"]),
    family("two", "geometry", ["c"]),
    family("three", "features", ["d"]),
];
const PAGES = [page("a"), page("b", "concept"), page("c", "model"), page("d")];
const FORWARD: Record<string, ForwardEdges> = {
    a: entry(
        ["b", "c"],
        [
            { type: "compared_with", target: "c", confidence: "high" },
            { type: "feeds_into", target: "c", confidence: "high" },
        ],
    ),
    c: entry(
        ["ghost"],
        [
            { type: "compared_with", target: "a", confidence: "high" },
            { type: "compared_with", target: "d", confidence: "high" },
        ],
    ),
};

describe("aggregateFamilies", () => {
    const data = aggregateFamilies(FAMILIES, PAGES, FORWARD);

    it("counts pages by kind in file order, sorted by title inside a family", () => {
        expect(data.families.map((f) => [f.id, f.total, f.within])).toEqual([
            ["one", 2, 1],
            ["two", 1, 0],
            ["three", 1, 0],
        ]);
        expect(data.families[0]!.byKind).toEqual({ algorithm: 1, model: 0, concept: 1 });
        expect(data.families[0]!.pages.map((p) => p.slug)).toEqual(["a", "b"]);
    });

    it("splits links by prerequisites and relation type, a symmetric relation counted once", () => {
        expect(data.within).toBe(1);
        expect(data.across).toBe(4);
        expect(data.links).toEqual([
            {
                a: "one",
                b: "two",
                relations: 2,
                prerequisites: 1,
                count: 3,
                byType: { compared_with: 1, feeds_into: 1 },
            },
            { a: "two", b: "three", relations: 1, prerequisites: 0, count: 1, byType: { compared_with: 1 } },
        ]);
    });

    it("draws the links at or above the median and each family's strongest", () => {
        expect(drawnFamilyLinks(data).map((l) => l.b)).toEqual(["two", "three"]);
    });
});

const overlaps = (a: Rect, b: Rect) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.2 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.2;

const pairs = <T>(list: readonly T[]) => list.flatMap((a, i) => list.slice(i + 1).map((b) => [a, b] as const));

function problems(layout: FamilyMapLayout, families: readonly { id: string; label: string; domain: string }[]) {
    const out: string[] = [];
    const boxes = layout.nodes.map((node) => {
        const own = families.find((f) => f.id === node.id)!;
        const box = footprint(node, own.label);
        const region = layout.regions.find((r) => r.domain === own.domain)!;
        if (
            box.left < region.x ||
            box.right > region.x + region.width ||
            box.top < region.y + G.regionHeader ||
            box.bottom > region.y + region.height
        ) {
            out.push(`${node.id} leaves its region`);
        }
        return { name: node.id, box };
    });
    const regions = layout.regions.map((r) => ({
        name: r.domain,
        box: { left: r.x, right: r.x + r.width, top: r.y, bottom: r.y + r.height },
    }));
    for (const list of [boxes, regions]) {
        for (const [a, b] of pairs(list)) if (overlaps(a.box, b.box)) out.push(`${a.name} overlaps ${b.name}`);
    }
    return out;
}

describe("layoutFamilyMap", () => {
    const data = aggregateFamilies(FAMILIES, PAGES, FORWARD);

    it("places one region per domain without overlaps, the same way every time", () => {
        const layout = layoutFamilyMap(data, drawnFamilyLinks(data));
        expect(layout.regions.map((r) => r.domain).sort()).toEqual(["features", "geometry"]);
        expect(problems(layout, FAMILIES)).toEqual([]);
        expect(layoutFamilyMap(data, drawnFamilyLinks(data))).toEqual(layout);
    });

    it("returns an empty layout for no families", () => {
        expect(layoutFamilyMap({ families: [] }, [])).toEqual({ width: 0, height: 0, nodes: [], regions: [] });
    });
});

describe("the published Atlas", { timeout: 60_000 }, () => {
    const map = atlasFamilyMap();

    it("lays out every family, without overlaps, inside the target area", () => {
        const { layout } = map;
        expect(layout.nodes.map((n) => n.id)).toEqual(atlasFamilies.map((f) => f.id));
        expect(problems(layout, map.data.families)).toEqual([]);
        expect(layout.width).toBeLessThanOrEqual(G.maxWidth);
        expect(layout.height).toBeLessThanOrEqual(G.maxHeight);
        expect(layout.width).toBeGreaterThan(layout.height);
        expect(layoutFamilyMap(map.data, map.links)).toEqual(layout);
    });

    it("finds every page of every family and leaves no family without a drawn link", () => {
        expect(map.data.families.map((f) => f.total)).toEqual(atlasFamilies.map((f) => f.pages.length));
        for (const f of map.data.families) expect(map.neighbours(f.id).size).toBeGreaterThan(0);
        expect(map.familyOf("harris-corner-detector")?.id).toBe("local-features");
        expect(map.familyOf("no-such-page")).toBeNull();
    });
});
