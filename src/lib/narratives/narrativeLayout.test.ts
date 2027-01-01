import { describe, expect, it } from "vitest";
import { NARRATIVE_EDGE_REL, areaColor } from "./narrativeLayout.ts";
import { GRAPH_REL_COLOR_VAR } from "../graph/graphTheme.ts";

describe("NARRATIVE_EDGE_REL", () => {
    it("maps every narrative edge type onto a defined --graph-rel-* token", () => {
        for (const rel of Object.values(NARRATIVE_EDGE_REL)) {
            expect(GRAPH_REL_COLOR_VAR[rel]).toBeDefined();
        }
    });

    it("uses the agreed token per edge type", () => {
        expect(NARRATIVE_EDGE_REL).toEqual({
            prerequisite: "prerequisites",
            evolution: "extended_by",
            bridge: "feeds_into",
            contrast: "compared_with",
        });
    });
});

describe("areaColor", () => {
    it("is stable per area and distinct across areas", () => {
        const areas = ["foundations", "architectures"];
        expect(areaColor(areas, "foundations")).toBe(areaColor(areas, "foundations"));
        expect(areaColor(areas, "foundations")).not.toBe(areaColor(areas, "architectures"));
    });

    it("falls back to the first hue for an unknown area", () => {
        expect(areaColor(["a", "b"], "missing")).toBe(areaColor(["a", "b"], "a"));
    });
});
