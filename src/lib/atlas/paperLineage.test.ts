import { describe, expect, it } from "vitest";
import { primaryPagesLineage } from "./paperLineage.ts";
import type { ContentGraph } from "../../generated/content-graph.ts";

function node(slug: string): ContentGraph["nodes"][string] {
    return { slug, type: "algorithm", title: `Title of ${slug}`, summary: "", path: `/atlas/${slug}` };
}

const graph: ContentGraph = {
    nodes: {
        a: node("a"),
        lonely: node("lonely"),
        successor: node("successor"),
        peer: node("peer"),
        extender: node("extender"),
        // "hidden", the draft target of a relation below, has no node.
    },
    forward: {
        a: {
            prerequisites: ["lonely"],
            failureModes: [],
            relations: [
                { type: "compared_with", target: "peer", confidence: "medium" },
                { type: "compared_with", target: "peer", confidence: "medium" },
                { type: "generalized_by", target: "successor", confidence: "high" },
                { type: "extended_by", target: "hidden", confidence: "high" },
            ],
        },
        lonely: { prerequisites: [], failureModes: [], relations: [] },
    },
    reverse: {
        a: {
            usedBy: [],
            affects: [],
            generalises: [],
            extending: [{ slug: "extender", confidence: "low" }],
            fedBy: [],
            hasLearnedAlternative: [],
        },
    },
    depth: {},
};

describe("primaryPagesLineage", () => {
    it("groups a page's typed relations under the sidebar labels, in the sidebar order", () => {
        expect(primaryPagesLineage(["a"], graph)).toEqual([
            {
                slug: "a",
                title: "Title of a",
                groups: [
                    {
                        label: "Generalised by",
                        relations: [
                            {
                                target: "successor",
                                title: "Title of successor",
                                path: "/atlas/successor",
                                confidence: "high",
                            },
                        ],
                    },
                    {
                        label: "Extends",
                        relations: [
                            {
                                target: "extender",
                                title: "Title of extender",
                                path: "/atlas/extender",
                                confidence: "low",
                            },
                        ],
                    },
                    {
                        label: "Compared with",
                        relations: [
                            { target: "peer", title: "Title of peer", path: "/atlas/peer", confidence: "medium" },
                        ],
                    },
                ],
            },
        ]);
    });

    it("leaves out draft targets, prerequisites, pages with no typed relation and unknown slugs", () => {
        const [lineage] = primaryPagesLineage(["a", "lonely", "missing"], graph);
        expect(primaryPagesLineage(["lonely", "missing"], graph)).toEqual([]);
        expect(lineage?.groups.flatMap((g) => g.relations.map((r) => r.target))).not.toContain("hidden");
        expect(lineage?.groups.flatMap((g) => g.relations.map((r) => r.target))).not.toContain("lonely");
    });
});
