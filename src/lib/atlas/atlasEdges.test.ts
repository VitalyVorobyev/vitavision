import { describe, expect, it } from "vitest";
import { atlasEdges } from "./atlasEdges";
import type { ForwardEdges } from "./contentGraphTypes";

const entry = (prerequisites: string[] = [], relations: ForwardEdges["relations"] = []): ForwardEdges => ({
    prerequisites,
    failureModes: [],
    relations,
});

describe("atlasEdges", () => {
    it("keeps authored direction and metadata, skipping mirrored entries and repeated symmetric ones", () => {
        const edges = atlasEdges({
            a: entry(
                ["c"],
                [
                    { type: "compared_with", target: "b", confidence: "high" },
                    { type: "extended_by", target: "b", confidence: "low", caution: "x" },
                ],
            ),
            b: entry([], [{ type: "compared_with", target: "a", confidence: "high" }]),
            c: entry([], [{ type: "compared_with", target: "a", confidence: "high", mirrored: true }]),
        });
        expect(edges).toEqual([
            { from: "a", to: "c", type: "prerequisite" },
            { from: "a", to: "b", type: "compared_with", confidence: "high" },
            { from: "a", to: "b", type: "extended_by", confidence: "low", caution: "x" },
        ]);
    });
});
