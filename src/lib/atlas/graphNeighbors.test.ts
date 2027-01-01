import { describe, expect, it } from "vitest";
import { contentGraph } from "../../generated/content-graph";
import { atlasEdges } from "./atlasEdges";
import { NEIGHBOR_GROUPS, getNeighbors, groupNeighbors, shortTitle, type Neighbor } from "./graphNeighbors";

const edge = (type: string) => atlasEdges(contentGraph.forward).find((e) => e.type === type)!;
const linkTo = (page: string, other: string) => getNeighbors(page)!.find((n) => n.slug === other)!.links;

describe("getNeighbors", () => {
    it("returns null for an unknown slug", () => {
        expect(getNeighbors("does-not-exist")).toBeNull();
        expect(getNeighbors("constructor")).toBeNull();
    });

    it("names every neighbour once, and never the page itself", () => {
        for (const slug of Object.keys(contentGraph.nodes)) {
            const slugs = getNeighbors(slug)!.map((n) => n.slug);
            expect(new Set(slugs).size).toBe(slugs.length);
            expect(slugs).not.toContain(slug);
        }
    });

    it("carries every authored edge at both of its ends", () => {
        const links = Object.keys(contentGraph.nodes).flatMap((slug) => getNeighbors(slug)!.flatMap((n) => n.links));
        expect(links).toHaveLength(2 * atlasEdges(contentGraph.forward).length);
    });

    it("keeps the three symmetric types apart, the same from both ends", () => {
        for (const type of ["alternative_formulation_of", "parallel_foundation_with", "compared_with"]) {
            const { from, to } = edge(type);
            for (const links of [linkTo(from, to), linkTo(to, from)]) {
                expect(links).toContainEqual(expect.objectContaining({ type, direction: "out" }));
            }
        }
    });

    it("keeps generalized_by apart from extended_by, with its direction", () => {
        for (const type of ["generalized_by", "extended_by"]) {
            const { from, to } = edge(type);
            expect(linkTo(from, to)).toContainEqual(expect.objectContaining({ type, direction: "out" }));
            expect(linkTo(to, from)).toContainEqual(expect.objectContaining({ type, direction: "in" }));
        }
    });

    it("passes on confidence and caution", () => {
        const doubtful = atlasEdges(contentGraph.forward).find((e) => e.caution && e.confidence === "medium")!;
        expect(linkTo(doubtful.from, doubtful.to)).toContainEqual(
            expect.objectContaining({ confidence: "medium", caution: doubtful.caution }),
        );
    });
});

describe("groupNeighbors", () => {
    const neighbors: Neighbor[] = [
        {
            slug: "a",
            links: [
                { type: "feeds_into", direction: "in" },
                { type: "prerequisite", direction: "out" },
            ],
        },
        { slug: "b", links: [{ type: "prerequisite", direction: "out" }] },
        { slug: "c", links: [{ type: "extended_by", direction: "out" }] },
    ];
    const names = (hidden: Parameters<typeof groupNeighbors>[1]) =>
        groupNeighbors(neighbors, hidden).map((g) => [g.type, g.direction, g.neighbors.map((n) => n.slug)]);

    it("puts a neighbour under its most telling relation, in the order of NEIGHBOR_GROUPS", () => {
        expect(names(new Set())).toEqual([
            ["extended_by", "out", ["c"]],
            ["feeds_into", "in", ["a"]],
            ["prerequisite", "out", ["b"]],
        ]);
    });

    it("moves a neighbour to its next relation when the first is hidden, and drops one with none left", () => {
        expect(names(new Set(["feeds_into"]))).toEqual([
            ["extended_by", "out", ["c"]],
            ["prerequisite", "out", ["a", "b"]],
        ]);
        expect(names(new Set(["prerequisite", "extended_by"]))).toEqual([["feeds_into", "in", ["a"]]]);
    });

    it("has a group for every link the graph can produce", () => {
        const known = new Set(NEIGHBOR_GROUPS.map((g) => `${g.type} ${g.direction}`));
        for (const slug of Object.keys(contentGraph.nodes))
            for (const { links } of getNeighbors(slug)!)
                for (const l of links) expect(known).toContain(`${l.type} ${l.direction}`);
    });
});

describe("shortTitle", () => {
    it("returns text before a colon", () => {
        expect(shortTitle("SURF: Speeded-Up Robust Features")).toBe("SURF");
    });

    it("returns text before an en-dash", () => {
        expect(shortTitle("Felzenszwalb–Huttenlocher Graph-Based Image Segmentation")).toBe("Felzenszwalb");
    });

    it("falls back to first two words when no delimiter is present", () => {
        expect(shortTitle("Harris Corner Detector")).toBe("Harris Corner");
    });

    it("handles a single-word title", () => {
        expect(shortTitle("RANSAC")).toBe("RANSAC");
    });
});
