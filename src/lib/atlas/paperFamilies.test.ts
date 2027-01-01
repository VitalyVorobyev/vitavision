import { describe, expect, it } from "vitest";
import { familiesOfPaper, familiesOfPapers, familyOptions } from "./paperFamilies.ts";

const FAMILY_OF = { sift: "local-features", canny: "edges-and-shapes", scale: "image-operators" };

describe("familiesOfPaper", () => {
    it("takes the pages a paper is the primary source of, in the order of families.yaml", () => {
        const paper = { primaryPages: ["canny", "sift"], citingPages: ["scale"] };
        expect(familiesOfPaper(paper, FAMILY_OF)).toEqual(["local-features", "edges-and-shapes"]);
    });

    it("takes the citing pages only when no page is built on the paper", () => {
        expect(familiesOfPaper({ primaryPages: [], citingPages: ["scale"] }, FAMILY_OF)).toEqual(["image-operators"]);
    });

    it("takes a family from the citing pages only when it holds half of them and more than one", () => {
        const familyOf = { ...FAMILY_OF, orb: "local-features" };
        const cited = (citingPages: string[]) => familiesOfPaper({ primaryPages: [], citingPages }, familyOf);
        expect(cited(["sift", "canny"])).toEqual([]);
        expect(cited(["sift", "canny", "orb"])).toEqual(["local-features"]);
        expect(cited(["sift", "canny", "orb", "scale"])).toEqual(["local-features"]);
    });

    it("gives no family to an unknown paper or to pages without one", () => {
        expect(familiesOfPaper(undefined, FAMILY_OF)).toEqual([]);
        expect(familiesOfPaper({ primaryPages: ["other"], citingPages: [] }, FAMILY_OF)).toEqual([]);
    });
});

describe("familiesOfPapers", () => {
    it("joins the families of several papers without repeats", () => {
        const page = (slug: string) => ({ primaryPages: [slug], citingPages: [] });
        const papers = { a: page("superpoint"), b: page("sift"), c: page("canny-edge-detector") };
        expect(familiesOfPapers(["c", "a", "b", "missing"], papers)).toEqual(["local-features", "edges-and-shapes"]);
    });
});

describe("familyOptions", () => {
    const rows = [
        { families: ["edges-and-shapes"], domains: ["features"] },
        { families: ["depth"], domains: ["depth"] },
    ];
    const values = (domain: string, chosen = "") => familyOptions(rows, domain, chosen).map((o) => o.value);

    it("offers the families of the rows in the domain, and the chosen one", () => {
        expect(values("").sort()).toEqual(["depth", "edges-and-shapes"]);
        expect(values("features")).toEqual(["edges-and-shapes"]);
        expect(values("features", "depth").sort()).toEqual(["depth", "edges-and-shapes"]);
    });
});
