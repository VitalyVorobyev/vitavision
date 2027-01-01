import { describe, it, expect } from "vitest";
import {
    buildPeopleRows,
    domainBadges,
    filterPeopleRows,
    formatYears,
    peopleDomainOptions,
    sortPeopleRows,
    PEOPLE_DEFAULT_ORDER,
} from "./peopleDirectory.ts";
import type { ScholarlyIndex } from "./scholarlyTypes.ts";
import type { AuthorsIndex } from "../../generated/authors-index.ts";
import type { PapersById } from "./paperRefTypes.ts";

function scholarly(authors: ScholarlyIndex["authors"]): ScholarlyIndex {
    return {
        pages: {},
        papers: {},
        authors,
        coauthorPapers: {},
        network: { nodes: [], edges: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } },
    };
}

function authorsIndex(authors: AuthorsIndex["authors"]): AuthorsIndex {
    return { authors, paperAuthors: {}, pagesByPaper: {}, aliases: {}, coauthors: {} };
}

const SCHOLARLY = scholarly({
    kaiming: {
        firstYear: 2015,
        lastYear: 2021,
        pageCount: 22,
        primaryPages: ["page-a", "page-b"],
        domains: [
            { domain: "segmentation", count: 9 },
            { domain: "features", count: 2 },
        ],
        group: "recognition",
    },
    ross: {
        firstYear: 2010,
        lastYear: 2024,
        pageCount: 14,
        primaryPages: ["page-c"],
        domains: [{ domain: "detection", count: 5 }],
        group: "recognition",
    },
    dana: {
        firstYear: 1995,
        lastYear: 2003,
        pageCount: 20,
        primaryPages: ["page-d"],
        domains: [
            { domain: "geometry", count: 8 },
            { domain: "features", count: 6 },
            { domain: "robot-guidance", count: 3 },
        ],
        group: "geometry",
    },
    ghost: {
        // Reaches no Atlas page at all.
        firstYear: 2020,
        lastYear: 2020,
        pageCount: 0,
        primaryPages: [],
        domains: [],
        group: "other",
    },
});

const AUTHORS = authorsIndex({
    kaiming: { name: "Kaiming He", orcid: "0000-0001", papers: ["p1", "p2"] },
    ross: { name: "Ross Girshick", papers: ["p3"] },
    ghost: { name: "Ghost Author", papers: ["p4"] },
    dana: { name: "Dana Épée", papers: ["p5"] },
});

const PAPERS: PapersById = {
    p1: {
        id: "p1",
        title: "Deep Residual Learning for Image Recognition",
        authors: ["Kaiming He"],
        year: 2016,
        venue: "CVPR",
        url: "",
    },
    p2: { id: "p2", title: "Mask R-CNN", authors: ["Kaiming He"], year: 2017, venue: "ICCV", url: "" },
    p3: { id: "p3", title: "Fast R-CNN", authors: ["Ross Girshick"], year: 2015, venue: "ICCV", url: "" },
    p4: { id: "p4", title: "An Unrelated Paper", authors: ["Ghost Author"], year: 2020, venue: "Workshop", url: "" },
    p5: { id: "p5", title: "Visual Servoing Revisited", authors: ["Dana Épée"], year: 1999, venue: "ICRA", url: "" },
};

const ROWS = buildPeopleRows(SCHOLARLY, AUTHORS, PAPERS);
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
const NO_FILTER = { query: "", domain: "", family: "", era: "all" } as const;

describe("buildPeopleRows", () => {
    it("joins scholarly domain/page stats with author display fields", () => {
        const kaiming = ROWS.find((r) => r.id === "kaiming")!;
        expect(kaiming.name).toBe("Kaiming He");
        expect(kaiming.papers).toBe(2);
        expect(kaiming.pages).toBe(22);
        expect(kaiming.primary).toBe(2);
        expect(kaiming.domains).toEqual(["segmentation", "features"]);
    });

    it("gives a person who reaches no page an empty domain list", () => {
        expect(ROWS.find((r) => r.id === "ghost")!.domains).toEqual([]);
    });
});

describe("filterPeopleRows", () => {
    it("returns everyone with no filter", () => {
        expect(ids(filterPeopleRows(ROWS, NO_FILTER))).toHaveLength(4);
    });

    it("searches by name, diacritic-insensitively", () => {
        expect(ids(filterPeopleRows(ROWS, { ...NO_FILTER, query: "girshick" }))).toEqual(["ross"]);
        expect(ids(filterPeopleRows(ROWS, { ...NO_FILTER, query: "epee" }))).toEqual(["dana"]);
    });

    it("searches by the title of one of the person's papers", () => {
        expect(ids(filterPeopleRows(ROWS, { ...NO_FILTER, query: "mask r-cnn" }))).toEqual(["kaiming"]);
        expect(ids(filterPeopleRows(ROWS, { ...NO_FILTER, query: "servoing" }))).toEqual(["dana"]);
        expect(ids(filterPeopleRows(ROWS, { ...NO_FILTER, query: "no such thing" }))).toEqual([]);
    });

    it("matches a domain filter against ANY of the person's domains", () => {
        expect(ids(filterPeopleRows(ROWS, { ...NO_FILTER, domain: "features" })).sort()).toEqual(["dana", "kaiming"]);
        // robot-guidance is only dana's third domain.
        expect(ids(filterPeopleRows(ROWS, { ...NO_FILTER, domain: "robot-guidance" }))).toEqual(["dana"]);
    });

    it("filters by era overlap", () => {
        expect(ids(filterPeopleRows(ROWS, { ...NO_FILTER, era: "pre2000" }))).toEqual(["dana"]);
        expect(ids(filterPeopleRows(ROWS, { ...NO_FILTER, era: "2012plus" })).sort()).toEqual([
            "ghost",
            "kaiming",
            "ross",
        ]);
    });

    it("matches a family filter against ANY of the families of the person's papers", () => {
        const rows = ROWS.map((r) => (r.id === "ross" ? { ...r, families: ["local-features", "depth"] } : r));
        expect(ids(filterPeopleRows(rows, { ...NO_FILTER, family: "depth" }))).toEqual(["ross"]);
    });

    it("ANDs search, domain and era", () => {
        expect(
            ids(filterPeopleRows(ROWS, { ...NO_FILTER, query: "r-cnn", domain: "detection", era: "2012plus" })),
        ).toEqual(["ross"]);
        expect(
            ids(filterPeopleRows(ROWS, { ...NO_FILTER, query: "r-cnn", domain: "detection", era: "pre2000" })),
        ).toEqual([]);
    });
});

describe("peopleDomainOptions", () => {
    it("lists every domain any person reaches, labelled, in canonical order", () => {
        expect(peopleDomainOptions(ROWS)).toEqual([
            { value: "features", label: "Features" },
            { value: "geometry", label: "Geometry" },
            { value: "robot-guidance", label: "Robot guidance" },
            { value: "detection", label: "Detection" },
            { value: "segmentation", label: "Segmentation" },
        ]);
    });
});

describe("sortPeopleRows", () => {
    it("defaults to Primary desc, then Pages desc, then name", () => {
        expect(ids(sortPeopleRows(ROWS, PEOPLE_DEFAULT_ORDER))).toEqual(["kaiming", "dana", "ross", "ghost"]);
    });

    it("sorts by a header in either direction, falling back to the default order on ties", () => {
        expect(ids(sortPeopleRows(ROWS, { key: "pages", direction: "descending" }))).toEqual([
            "kaiming",
            "dana",
            "ross",
            "ghost",
        ]);
        expect(ids(sortPeopleRows(ROWS, { key: "pages", direction: "ascending" }))).toEqual([
            "ghost",
            "ross",
            "dana",
            "kaiming",
        ]);
        expect(ids(sortPeopleRows(ROWS, { key: "papers", direction: "descending" }))).toEqual([
            "kaiming",
            "dana",
            "ross",
            "ghost",
        ]);
        expect(ids(sortPeopleRows(ROWS, { key: "years", direction: "ascending" }))).toEqual([
            "dana",
            "ross",
            "kaiming",
            "ghost",
        ]);
    });

    it("sorts by name using the surname-first key", () => {
        // keys: "author ghost" < "epee dana" < "girshick ross" < "he kaiming"
        expect(ids(sortPeopleRows(ROWS, { key: "name", direction: "ascending" }))).toEqual([
            "ghost",
            "dana",
            "ross",
            "kaiming",
        ]);
        expect(ids(sortPeopleRows(ROWS, { key: "name", direction: "descending" }))).toEqual([
            "kaiming",
            "ross",
            "dana",
            "ghost",
        ]);
    });

    it("never mutates the input array", () => {
        const copy = [...ROWS];
        sortPeopleRows(ROWS, { key: "name", direction: "ascending" });
        expect(ROWS).toEqual(copy);
    });
});

describe("domainBadges", () => {
    it("shows two domains and counts the rest as +n", () => {
        expect(domainBadges(["a", "b", "c", "d"])).toEqual({ shown: ["a", "b"], more: 2 });
        expect(domainBadges(["a", "b"])).toEqual({ shown: ["a", "b"], more: 0 });
        expect(domainBadges(["a"])).toEqual({ shown: ["a"], more: 0 });
        expect(domainBadges([])).toEqual({ shown: [], more: 0 });
    });

    it("puts the filtered domain first so the row shows why it matched", () => {
        expect(domainBadges(["a", "b", "c"], "c")).toEqual({ shown: ["c", "a"], more: 1 });
        expect(domainBadges(["a", "b", "c"], "zzz")).toEqual({ shown: ["a", "b"], more: 1 });
    });
});

describe("formatYears", () => {
    it("collapses a single year", () => {
        expect(formatYears(2015, 2021)).toBe("2015–2021");
        expect(formatYears(2020, 2020)).toBe("2020");
    });
});
