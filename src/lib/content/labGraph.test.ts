import { describe, expect, it } from "vitest";
import type { LabGroup, LabIndexEntry } from "./schema.ts";
import { buildLabGraph, downstreamOf, edgeKey, emphasisOf, orderLayers, upstreamOf } from "./labGraph.ts";

function lab(slug: string, group: LabGroup, order: number, builtOn?: string[]): LabIndexEntry {
    return {
        slug,
        frontmatter: {
            title: slug,
            summary: "s",
            group,
            order,
            languages: ["rust"],
            mode: "external",
            links: { repo: `https://github.com/example/${slug}`, docs: "https://example.org/" },
            ...(builtOn && { builtOn }),
        },
    };
}

// The ecosystem as content/labs/*.md declares it.
const ecosystem = [
    lab("chess-corners", "detection-targets", 1),
    lab("calib-targets", "detection-targets", 2, ["chess-corners"]),
    lab("ringgrid", "detection-targets", 3, ["radsym"]),
    lab("radsym", "detection-targets", 4),
    lab("calibration-rs", "calibration", 1, ["chess-corners", "calib-targets", "ringgrid", "vision-metrology"]),
    lab("calib-light", "calibration", 2, ["etendue"]),
    lab("vision-metrology", "metrology-matching", 1, ["corrmatch-rs"]),
    lab("corrmatch-rs", "metrology-matching", 2),
    lab("vision-guidance", "guidance-optics", 1, ["etendue", "vision-metrology"]),
    lab("etendue", "guidance-optics", 2, ["calibration-rs"]),
    lab("viva-genicam", "cameras", 1),
    lab("lab-ui", "tooling", 1),
    lab("handpong", "tooling", 3),
];

describe("buildLabGraph", () => {
    const graph = buildLabGraph(ecosystem);

    it("keeps only labs with an edge on the map", () => {
        expect(graph.connected).toHaveLength(10);
        expect(graph.connected).not.toContain("viva-genicam");
        expect(graph.connected).not.toContain("lab-ui");
        expect(graph.connected).not.toContain("handpong");
    });

    it("layers by the longest path from a root", () => {
        expect(Object.fromEntries(graph.layer)).toEqual({
            "chess-corners": 0,
            radsym: 0,
            "corrmatch-rs": 0,
            "calib-targets": 1,
            ringgrid: 1,
            "vision-metrology": 1,
            "calibration-rs": 2,
            etendue: 3,
            "calib-light": 4,
            "vision-guidance": 4,
        });
    });

    it("derives usedBy as the reverse of builtOn", () => {
        expect(graph.usedBy.get("chess-corners")).toEqual(["calib-targets", "calibration-rs"]);
        expect(graph.usedBy.get("etendue")).toEqual(["calib-light", "vision-guidance"]);
        expect(graph.usedBy.get("vision-guidance")).toEqual([]);
        expect(graph.edges).toHaveLength(11);
    });

    it("finds transitive upstream and downstream sets", () => {
        expect([...upstreamOf(graph, "etendue")].sort()).toEqual([
            "calib-targets",
            "calibration-rs",
            "chess-corners",
            "corrmatch-rs",
            "radsym",
            "ringgrid",
            "vision-metrology",
        ]);
        expect([...downstreamOf(graph, "radsym")].sort()).toEqual([
            "calib-light",
            "calibration-rs",
            "etendue",
            "ringgrid",
            "vision-guidance",
        ]);
    });

    it("emphasises only edges on a path through the focused lab", () => {
        const { nodes, edges } = emphasisOf(graph, "etendue");
        expect(nodes.has("vision-metrology")).toBe(true);
        expect(nodes.has("vision-guidance")).toBe(true);
        // vision-metrology → vision-guidance bypasses etendue.
        expect(edges.has(edgeKey({ from: "vision-metrology", to: "vision-guidance" }))).toBe(false);
        expect(edges.has(edgeKey({ from: "calibration-rs", to: "etendue" }))).toBe(true);
        expect(edges.has(edgeKey({ from: "chess-corners", to: "calib-targets" }))).toBe(true);
        expect(edges.has(edgeKey({ from: "etendue", to: "calib-light" }))).toBe(true);
    });

    it("drops builtOn entries that name a lab not given", () => {
        const partial = buildLabGraph([lab("a", "calibration", 1, ["hidden"]), lab("b", "calibration", 2)]);
        expect(partial.edges).toEqual([]);
        expect(partial.connected).toEqual([]);
    });

    it("does not hang on a cycle", () => {
        const cyclic = buildLabGraph([lab("a", "calibration", 1, ["b"]), lab("b", "calibration", 2, ["a"])]);
        expect(cyclic.connected).toEqual(["a", "b"]);
    });
});

describe("orderLayers", () => {
    it("orders roots in hub order and later layers by their dependencies' mean position", () => {
        expect(orderLayers(buildLabGraph(ecosystem))).toEqual([
            ["chess-corners", "radsym", "corrmatch-rs"],
            ["calib-targets", "ringgrid", "vision-metrology"],
            ["calibration-rs"],
            ["etendue"],
            ["calib-light", "vision-guidance"],
        ]);
    });

    it("is empty for a graph without edges", () => {
        expect(orderLayers(buildLabGraph([lab("a", "calibration", 1)]))).toEqual([]);
    });
});
