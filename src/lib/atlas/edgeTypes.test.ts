import { describe, expect, it } from "vitest";
import { EDGE_TYPES, EDGE_TYPE_ORDER, edgePhrase, isEdgeType } from "./edgeTypes";
import { connectHref, familyHref, keepHidden, parseConnect, parseHidden, withHidden } from "./graphLinks";

describe("EDGE_TYPES", () => {
    it("has all seven relations and prerequisites, each with its own label", () => {
        expect(EDGE_TYPE_ORDER).toHaveLength(8);
        expect(new Set(EDGE_TYPE_ORDER.map((t) => EDGE_TYPES[t].label)).size).toBe(8);
    });

    it("tells every line apart without its colour", () => {
        const looks = EDGE_TYPE_ORDER.map((t) => {
            const { dash, double, head } = EDGE_TYPES[t].line;
            return JSON.stringify({ dash, double, head });
        });
        expect(new Set(looks).size).toBe(8);
    });

    it("gives an arrowhead to exactly the types that read differently from their two ends", () => {
        for (const type of EDGE_TYPE_ORDER) {
            const { phrase, line } = EDGE_TYPES[type];
            expect(line.head !== undefined, type).toBe(phrase.out !== phrase.in);
        }
    });

    it("reads an edge from either end", () => {
        const edge = { from: "tsai", type: "generalized_by" } as const;
        expect(edgePhrase(edge, "tsai")).toBe("is generalised by");
        expect(edgePhrase(edge, "zhang")).toBe("generalises");
    });

    it("does not take an inherited name for a type", () => {
        expect(isEdgeType("prerequisite")).toBe(true);
        expect(isEdgeType("toString")).toBe(false);
    });
});

describe("graph URLs", () => {
    const query = (href: string) => new URLSearchParams(href.split("?")[1]);

    it("round-trips a connection", () => {
        expect(parseConnect(query(connectHref({ kind: "papers", from: "a", to: "b" })))).toEqual({
            kind: "papers",
            from: "a",
            to: "b",
        });
        expect(parseConnect(query(connectHref({ kind: "people" })))).toEqual({ kind: "people", from: "", to: "" });
    });

    it("takes ends without a valid kind for pages, and no ends for no connection", () => {
        expect(parseConnect(new URLSearchParams("from=a&to=b"))?.kind).toBe("pages");
        expect(parseConnect(new URLSearchParams("connect=cats&from=a"))?.kind).toBe("pages");
        expect(parseConnect(new URLSearchParams("view=graph&family=x"))).toBeNull();
    });

    it("reads and writes the hidden types, unknown names dropped", () => {
        const params = new URLSearchParams("view=graph&hide=prerequisite,nonsense,compared_with");
        const hidden = parseHidden(params);
        expect([...hidden]).toEqual(["prerequisite", "compared_with"]);
        expect(withHidden(params, hidden).get("hide")).toBe("compared_with,prerequisite");
        expect(withHidden(params, new Set()).has("hide")).toBe(false);
    });

    it("carries the filter to another graph view", () => {
        const href = keepHidden(familyHref("depth", "midas"), new URLSearchParams("hide=prerequisite"));
        expect(Object.fromEntries(query(href))).toEqual({
            view: "graph",
            family: "depth",
            select: "midas",
            hide: "prerequisite",
        });
        expect(keepHidden("/atlas?view=graph", new URLSearchParams())).toBe("/atlas?view=graph");
    });
});
