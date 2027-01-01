import { describe, it, expect } from "vitest";
import {
    buildPaperRows,
    filterPaperRows,
    sortPaperRows,
    paperDomainOptions,
    paperYearOptions,
    papersDefaultOrder,
} from "./papersDirectory.ts";
import { ANY_YEAR } from "./yearRange.ts";
import type { PapersById } from "./paperRefTypes.ts";
import type { ScholarlyIndex } from "./scholarlyTypes.ts";
import type { PaperRow } from "./papersDirectory.ts";

function scholarly(papers: ScholarlyIndex["papers"], pages: ScholarlyIndex["pages"] = {}): ScholarlyIndex {
    return {
        pages,
        papers,
        authors: {},
        coauthorPapers: {},
        network: { nodes: [], edges: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } },
    };
}

const PAPERS: PapersById = {
    resnet: {
        id: "resnet",
        title: "Deep Residual Learning for Image Recognition",
        authors: ["Kaiming He", "Xiangyu Zhang"],
        year: 2016,
        venue: "CVPR",
        url: "",
    },
    vit: {
        id: "vit",
        title: "An Image is Worth 16x16 Words",
        authors: ["Alexey Dosovitskiy"],
        year: 2020,
        venue: "ICLR",
        url: "",
    },
    sift: {
        id: "sift",
        title: "Distinctive Image Features from Scale-Invariant Keypoints",
        authors: ["David Lowe"],
        year: 2004,
        venue: "IJCV",
        url: "",
    },
    fast: {
        id: "fast",
        title: "Machine Learning for High-Speed Corner Detection",
        authors: ["Edward Rosten"],
        year: 2006,
        venue: "ECCV",
        url: "",
    },
};

const SCHOLARLY = scholarly(
    {
        resnet: {
            primaryPages: ["resnet-page"],
            citingPages: ["a", "b"],
            cites: [],
            citesKnown: true,
            citedBy: Array.from({ length: 15 }, (_, i) => `c${i}`),
            narratives: [],
            usedIn: [],
        },
        vit: {
            primaryPages: ["vit-page"],
            citingPages: [],
            cites: [],
            citesKnown: true,
            citedBy: ["c1"],
            narratives: [],
            usedIn: [],
        },
        sift: {
            primaryPages: [],
            citingPages: ["a"],
            cites: [],
            citesKnown: true,
            citedBy: ["c1", "c2"],
            narratives: [],
            usedIn: [],
        },
        // fast: no scholarly entry at all — never cited/citing.
    },
    {
        "resnet-page": { title: "ResNet", kind: "model", domain: "representation-learning" },
        "vit-page": { title: "ViT", kind: "model", domain: "representation-learning" },
        a: { title: "A", kind: "algorithm", domain: "features" },
        b: { title: "B", kind: "concept", domain: "geometry" },
    },
);

describe("buildPaperRows", () => {
    const rows = buildPaperRows(PAPERS, SCHOLARLY);

    it("marks hasPage true only when a primary page exists", () => {
        const resnet = rows.find((r) => r.id === "resnet")!;
        const sift = rows.find((r) => r.id === "sift")!;
        expect(resnet.hasPage).toBe(true);
        expect(resnet.primaryPages).toEqual([{ slug: "resnet-page", title: "ResNet" }]);
        expect(sift.hasPage).toBe(false);
        expect(sift.primaryPages).toEqual([]);
    });

    it("defaults citation counts to zero for a paper absent from the scholarly index", () => {
        const fast = rows.find((r) => r.id === "fast")!;
        expect(fast.citedByCount).toBe(0);
        expect(fast.pageCount).toBe(0);
        expect(fast.domains).toEqual([]);
        expect(fast.hasPage).toBe(false);
    });

    it("carries citedBy/citing counts through from the scholarly index", () => {
        const resnet = rows.find((r) => r.id === "resnet")!;
        expect(resnet.citedByCount).toBe(15);
        // primary page + two citing pages
        expect(resnet.pageCount).toBe(3);
    });

    it("collects the domains of every page citing the paper, in canonical order", () => {
        const resnet = rows.find((r) => r.id === "resnet")!;
        expect(resnet.domains).toEqual(["features", "representation-learning", "geometry"]);
    });

    it("builds a short author byline", () => {
        const resnet = rows.find((r) => r.id === "resnet")!;
        expect(resnet.authorsShort).toBe("He, Zhang");
    });

    it("works with no scholarly index at all (undefined)", () => {
        const rows2 = buildPaperRows(PAPERS, undefined);
        expect(rows2.every((r) => r.citedByCount === 0 && !r.hasPage)).toBe(true);
    });
});

const NO_FILTER = { query: "", domain: "", family: "", years: ANY_YEAR, page: "all" } as const;

describe("filterPaperRows", () => {
    const rows = buildPaperRows(PAPERS, SCHOLARLY);
    const ids = (r: PaperRow[]) => r.map((x) => x.id).sort();

    it("'all' returns everything", () => {
        expect(filterPaperRows(rows, NO_FILTER)).toHaveLength(4);
    });

    it("'has-page' keeps only papers with a primary page", () => {
        expect(ids(filterPaperRows(rows, { ...NO_FILTER, page: "has-page" }))).toEqual(["resnet", "vit"]);
    });

    it("'no-page' keeps only papers without one", () => {
        expect(ids(filterPaperRows(rows, { ...NO_FILTER, page: "no-page" }))).toEqual(["fast", "sift"]);
    });

    it("filters by the domain of the pages that use the paper", () => {
        expect(ids(filterPaperRows(rows, { ...NO_FILTER, domain: "geometry" }))).toEqual(["resnet"]);
        expect(ids(filterPaperRows(rows, { ...NO_FILTER, domain: "features" }))).toEqual(["resnet", "sift"]);
    });

    it("searches title and author, diacritic-insensitively", () => {
        expect(ids(filterPaperRows(rows, { ...NO_FILTER, query: "Worth 16x16" }))).toEqual(["vit"]);
        expect(ids(filterPaperRows(rows, { ...NO_FILTER, query: "lowe" }))).toEqual(["sift"]);
    });

    it("filters by family and by years", () => {
        const withFamilies = rows.map((r) => (r.id === "sift" ? { ...r, families: ["local-features"] } : r));
        expect(ids(filterPaperRows(withFamilies, { ...NO_FILTER, family: "local-features" }))).toEqual(["sift"]);
        expect(ids(filterPaperRows(rows, { ...NO_FILTER, years: { from: 2006, to: 2016 } }))).toEqual([
            "fast",
            "resnet",
        ]);
    });

    it("offers no year beyond the other end, and keeps a chosen year no paper has", () => {
        const options = paperYearOptions(rows, { from: 2005, to: 2016 });
        expect(options.from.map((o) => o.value)).toEqual(["2016", "2006", "2005", "2004"]);
        expect(options.to.map((o) => o.value)).toEqual(["2020", "2016", "2006", "2005"]);
    });

    it("ANDs the filters together", () => {
        expect(
            filterPaperRows(rows, { ...NO_FILTER, query: "image", domain: "features", page: "no-page" }).map(
                (r) => r.id,
            ),
        ).toEqual(["sift"]);
    });
});

describe("paperDomainOptions", () => {
    it("lists the domains in use, labelled, in canonical order", () => {
        const rows = buildPaperRows(PAPERS, SCHOLARLY);
        expect(paperDomainOptions(rows)).toEqual([
            { value: "features", label: "Features" },
            { value: "representation-learning", label: "Representation learning" },
            { value: "geometry", label: "Geometry" },
        ]);
    });
});

describe("sortPaperRows", () => {
    const rows = buildPaperRows(PAPERS, SCHOLARLY);
    const ids = (r: PaperRow[]) => r.map((x) => x.id);

    it("defaults to year descending", () => {
        expect(ids(sortPaperRows(rows, null))).toEqual(["vit", "resnet", "fast", "sift"]);
    });

    it("defaults to Pages + Papers descending when the 'no-page' filter is active", () => {
        const noPage = filterPaperRows(rows, { ...NO_FILTER, page: "no-page" });
        // sift: 1 page + 2 citing papers; fast: nothing.
        expect(ids(sortPaperRows(noPage, null, "no-page"))).toEqual(["sift", "fast"]);
    });

    it("sorts by a header in either direction, falling back to the default order on ties", () => {
        expect(ids(sortPaperRows(rows, { key: "year", direction: "ascending" }))).toEqual([
            "sift",
            "fast",
            "resnet",
            "vit",
        ]);
        expect(ids(sortPaperRows(rows, { key: "papers", direction: "descending" }))).toEqual([
            "resnet",
            "sift",
            "vit",
            "fast",
        ]);
        expect(ids(sortPaperRows(rows, { key: "pages", direction: "descending" }))).toEqual([
            "resnet",
            "vit",
            "sift",
            "fast",
        ]);
        expect(ids(sortPaperRows(rows, { key: "title", direction: "ascending" }))).toEqual([
            "vit",
            "resnet",
            "sift",
            "fast",
        ]);
    });

    it("sorts by primary page title with page-less papers last in both directions", () => {
        expect(ids(sortPaperRows(rows, { key: "page", direction: "ascending" }))).toEqual([
            "resnet",
            "vit",
            "fast",
            "sift",
        ]);
        expect(ids(sortPaperRows(rows, { key: "page", direction: "descending" }))).toEqual([
            "vit",
            "resnet",
            "fast",
            "sift",
        ]);
    });

    it("never mutates the input", () => {
        const copy = [...rows];
        sortPaperRows(rows, { key: "year", direction: "ascending" });
        expect(rows).toEqual(copy);
    });
});

describe("search", () => {
    const rows = buildPaperRows(PAPERS, SCHOLARLY);
    const search = (query: string, from = rows) => filterPaperRows(from, { ...NO_FILTER, query }).map((r) => r.id);

    it("matches title, venue and author names, case- and diacritic-insensitively", () => {
        expect(search("RESIDUAL")).toEqual(["resnet"]);
        expect(search("iclr")).toEqual(["vit"]);
        expect(search("zhang")).toEqual(["resnet"]);
        expect(search("Lowé")).toEqual(["sift"]);
    });

    it("an empty or blank query matches everything; no match gives nothing", () => {
        expect(search("  ")).toHaveLength(4);
        expect(search("nonexistent")).toEqual([]);
    });

    it("does not match across two fields", () => {
        // title "...Recognition" + venue "CVPR"
        expect(search("recognition cvpr")).toEqual([]);
    });

    it("matches a paper by its id's colloquial nickname, even absent from title/venue/authors", () => {
        // The fixture ids above are bare test ids, not the registry's `<surname><year>-<nickname>` form.
        const registry = buildPaperRows(
            { "he2016-resnet": { ...PAPERS.resnet!, id: "he2016-resnet", title: "Deep Residual Learning" } },
            undefined,
        );
        expect(search("resnet", registry)).toEqual(["he2016-resnet"]);
    });
});

describe("papersDefaultOrder", () => {
    it("is Year desc, and (Pages + Papers) desc under 'Without page'", () => {
        expect(papersDefaultOrder("all")).toEqual({ key: "year", direction: "descending" });
        expect(papersDefaultOrder("has-page")).toEqual({ key: "year", direction: "descending" });
        expect(papersDefaultOrder("no-page")).toEqual({ key: "cited", direction: "descending" });
    });

    it("sorts by the cited sum like the 'Without page' default", () => {
        const rows = buildPaperRows(PAPERS, SCHOLARLY);
        const ids = (r: PaperRow[]) => r.map((x) => x.id);
        expect(ids(sortPaperRows(rows, papersDefaultOrder("no-page"), "no-page"))).toEqual(
            ids(sortPaperRows(rows, null, "no-page")),
        );
        expect(ids(sortPaperRows(rows, { key: "cited", direction: "ascending" }))).toEqual([
            "fast",
            "vit",
            "sift",
            "resnet",
        ]);
    });
});
