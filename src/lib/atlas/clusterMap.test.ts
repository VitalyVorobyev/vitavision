import { describe, expect, it } from "vitest";
import { labelInside, linkThreshold, strongLinks, type ClusterLink } from "./clusterMap";

const link = (a: string, b: string, count: number): ClusterLink => ({
    a,
    b,
    relations: 0,
    prerequisites: count,
    count,
});

describe("linkThreshold", () => {
    it("is the median pair count", () => {
        expect(linkThreshold([link("a", "b", 9), link("a", "c", 1), link("b", "c", 4)])).toBe(4);
        expect(linkThreshold([link("a", "b", 9), link("a", "c", 2), link("b", "c", 4), link("c", "d", 1)])).toBe(3);
        expect(linkThreshold([])).toBe(Infinity);
    });
});

describe("strongLinks", () => {
    it("keeps the links at or above the median, plus each cluster's strongest", () => {
        const links = [link("a", "b", 9), link("a", "c", 5), link("b", "c", 4), link("c", "d", 1)];
        // Median 4.5: a–b and a–c pass; d's only link (c–d) is its strongest, so it is kept too.
        expect(strongLinks(["a", "b", "c", "d"], links).map((l) => `${l.a}-${l.b}`)).toEqual(["a-b", "a-c", "c-d"]);
    });
});

describe("labelInside", () => {
    it("puts a name inside its circle only when it fits", () => {
        expect(labelInside(100, "Geometry")).toBe(true);
        expect(labelInside(60, "Representation learning")).toBe(false);
        expect(labelInside(22, "Ok")).toBe(false);
    });
});
