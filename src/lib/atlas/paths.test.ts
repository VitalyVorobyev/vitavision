import { describe, expect, it } from "vitest";
import { lcg } from "./clusterMap";
import type { ForwardEdges, GraphNode } from "./contentGraphTypes";
import { findPagePaths, findPaperPaths, findPersonPaths, type PathResult } from "./paths";
import { buildPathGraph, shortestPaths, type PathLink } from "./shortestPaths";
import { contentGraph } from "../../generated/content-graph";

const link = (a: string, b: string, cost = 1): PathLink<object> => ({ a, b, cost, data: {} });
const routes = <E>(result: PathResult<E>) =>
    result.status === "ok" ? result.paths.map((p) => [p.nodes.join(""), p.cost]) : result.status;

describe("shortestPaths", () => {
    //   a — b — d
    //   a — c — d      and a long way a — e — f — d
    const links = [
        link("a", "c"),
        link("c", "d"),
        link("a", "b"),
        link("b", "d"),
        link("a", "e"),
        link("e", "f"),
        link("f", "d"),
        link("x", "y"),
    ];
    const graph = buildPathGraph(["a", "b", "c", "d", "e", "f", "x", "y"], links);

    it("returns up to k simple paths, shortest first, ties by node id", () => {
        expect(routes(shortestPaths(graph, "a", "d"))).toEqual([
            ["abd", 2],
            ["acd", 2],
            ["aefd", 3],
        ]);
        expect(routes(shortestPaths(graph, "a", "d", { k: 1 }))).toEqual([["abd", 2]]);
        expect(routes(shortestPaths(graph, "x", "y"))).toEqual([["xy", 1]]);
    });

    it("does not depend on the order of the input", () => {
        const reversed = buildPathGraph(["y", "x", "f", "e", "d", "c", "b", "a"], [...links].reverse());
        expect(shortestPaths(reversed, "a", "d")).toEqual(shortestPaths(graph, "a", "d"));
    });

    it("prefers the cheaper path, then the one with fewer steps", () => {
        const weighted = buildPathGraph(
            ["a", "b", "c", "d"],
            [link("a", "d", 2), link("a", "b"), link("b", "d"), link("a", "c", 0.5), link("c", "d", 0.5)],
        );
        expect(routes(shortestPaths(weighted, "a", "d"))).toEqual([
            ["acd", 1],
            ["ad", 2],
            ["abd", 2],
        ]);
    });

    it("can leave out a path that goes around a direct link", () => {
        const triangle = buildPathGraph(
            ["a", "b", "c", "d"],
            [link("a", "b"), link("b", "c"), link("a", "c"), link("c", "d"), link("a", "d")],
        );
        expect(routes(shortestPaths(triangle, "b", "d"))).toEqual([
            ["bad", 2],
            ["bcd", 2],
            ["bacd", 3],
        ]);
        expect(routes(shortestPaths(triangle, "b", "d", { skipDetours: true }))).toEqual([
            ["bad", 2],
            ["bcd", 2],
        ]);
        expect(routes(shortestPaths(triangle, "a", "d", { skipDetours: true }))).toEqual([["ad", 1]]);
    });

    it("says why there is no path", () => {
        expect(shortestPaths(graph, "a", "x")).toEqual({ status: "unconnected" });
        expect(shortestPaths(graph, "a", "a")).toEqual({ status: "same" });
        expect(shortestPaths(graph, "a", "nope")).toEqual({ status: "unknown", ids: ["nope"] });
        expect(shortestPaths(graph, "nope", "nope")).toEqual({ status: "unknown", ids: ["nope"] });
    });
});

const pageNode = (slug: string): GraphNode => ({ slug, type: "algorithm", title: slug, summary: "", path: "" });
const entry = (prerequisites: string[] = [], relations: ForwardEdges["relations"] = []): ForwardEdges => ({
    prerequisites,
    failureModes: [],
    relations,
});

describe("findPagePaths", () => {
    const graph = {
        nodes: Object.fromEntries(["a", "b", "c"].map((s) => [s, pageNode(s)])),
        forward: {
            a: entry(["b"]),
            c: entry([], [{ type: "feeds_into" as const, target: "b", confidence: "high" as const }]),
        },
    };

    it("walks edges both ways and keeps their type and direction", () => {
        expect(findPagePaths("a", "c", graph)).toEqual({
            status: "ok",
            paths: [
                {
                    cost: 2.5,
                    nodes: ["a", "b", "c"],
                    steps: [
                        { from: "a", to: "b", edge: { from: "a", to: "b", type: "prerequisite" } },
                        { from: "b", to: "c", edge: { from: "c", to: "b", type: "feeds_into", confidence: "high" } },
                    ],
                },
            ],
        });
    });

    it("connects harris-corner-detector and superpoint along real edges", () => {
        const result = findPagePaths("harris-corner-detector", "superpoint", contentGraph);
        if (result.status !== "ok") throw new Error(result.status);
        for (const { nodes, steps } of result.paths) {
            expect(new Set(nodes).size).toBe(nodes.length);
            for (const { from, to, edge } of steps) {
                expect([from, to].sort()).toEqual([edge.from, edge.to].sort());
                const forward = contentGraph.forward[edge.from]!;
                if (edge.type === "prerequisite") expect(forward.prerequisites).toContain(edge.to);
                else expect(forward.relations).toContainEqual(expect.objectContaining({ target: edge.to }));
            }
        }
    });
});

describe("findPaperPaths", () => {
    it("keeps who cites whom", () => {
        const papers = { a: { cites: ["b"] }, b: { cites: [] }, c: { cites: ["b"] } };
        const result = findPaperPaths("a", "c", papers);
        expect(result.status === "ok" && result.paths[0]!.steps).toEqual([
            { from: "a", to: "b", citing: "a", cited: "b" },
            { from: "b", to: "c", citing: "c", cited: "b" },
        ]);
    });
});

describe("findPersonPaths", () => {
    const author = {
        firstYear: 2000,
        lastYear: 2000,
        pageCount: 1,
        primaryPages: [],
        domains: [],
        group: "other" as const,
    };

    it("keeps the shared papers of each step", () => {
        const scholarly = {
            authors: { a: author, b: author, c: author, alone: author },
            coauthorPapers: { a: { b: ["p1"] }, b: { a: ["p1"], c: ["p2", "p3"] }, c: { b: ["p2", "p3"] } },
        };
        const result = findPersonPaths("c", "a", scholarly);
        expect(result.status === "ok" && result.paths[0]!.steps).toEqual([
            { from: "c", to: "b", paperIds: ["p2", "p3"] },
            { from: "b", to: "a", paperIds: ["p1"] },
        ]);
        expect(findPersonPaths("a", "alone", scholarly)).toEqual({ status: "unconnected" });
    });

    it("answers fast enough for a click on 860 people and 5,900 ties", () => {
        const random = lcg(7);
        const ids = Array.from({ length: 860 }, (_, i) => `A${i}`);
        const coauthorPapers: Record<string, Record<string, string[]>> = {};
        const tie = (a: string, b: string) => {
            (coauthorPapers[a] ??= {})[b] = ["p"];
            (coauthorPapers[b] ??= {})[a] = ["p"];
        };
        ids.slice(1).forEach((id, i) => tie(id, ids[i]!));
        for (let i = 0; i < 5000; i++) {
            const a = Math.floor(random() * 860);
            const b = (a + 1 + Math.floor(random() * 40)) % 860;
            tie(ids[a]!, ids[b]!);
        }
        const scholarly = { authors: Object.fromEntries(ids.map((id) => [id, author])), coauthorPapers };
        // The best of several runs, so that a busy machine does not fail the test.
        const times = Array.from({ length: 7 }, () => {
            const start = performance.now();
            expect(findPersonPaths("A0", "A430", scholarly).status).toBe("ok");
            return performance.now() - start;
        });
        expect(Math.min(...times)).toBeLessThan(50);
    });
});
