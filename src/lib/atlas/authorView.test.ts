import { describe, expect, it } from "vitest";
import {
    AUTHOR_PAPER_DEFAULT_ORDER,
    COAUTHOR_DEFAULT_ORDER,
    authorNarrativesUnion,
    authorReadout,
    authorSeoDescription,
    buildAuthorPaperRows,
    buildCoAuthorRows,
    groupContributionByDomain,
    sortAuthorPaperRows,
    sortCoAuthorRows,
} from "./authorView.ts";
import type { ScholarlyAuthor, ScholarlyPageMeta, ScholarlyPaper } from "./scholarlyTypes.ts";
import type { PapersById } from "../../generated/papers-index.ts";

const author: ScholarlyAuthor = {
    firstYear: 2015,
    lastYear: 2021,
    pageCount: 3,
    primaryPages: ["resnet", "mask-rcnn"],
    domains: [
        { domain: "features", count: 2 },
        { domain: "segmentation", count: 1 },
    ],
    group: "representation",
};

const papers: PapersById = {
    p1: {
        id: "p1",
        title: "Deep Residual Learning for Image Recognition",
        authors: ["He", "Zhang"],
        year: 2016,
        venue: "CVPR",
        url: "https://x",
    },
    p2: { id: "p2", title: "Mask R-CNN", authors: ["He", "Gkioxari"], year: 2017, venue: "ICCV", url: "https://x" },
    p3: { id: "p3", title: "Group Normalization", authors: ["Wu", "He"], year: 2018, venue: "ECCV", url: "https://x" },
    p4: {
        id: "p4",
        title: "Focal Loss: for Dense Object Detection",
        authors: ["Lin"],
        year: 2017,
        venue: "ICCV",
        url: "https://x",
    },
};

const scholarlyPapers: Record<string, ScholarlyPaper> = {
    p1: {
        primaryPages: ["resnet"],
        citingPages: ["fpn"],
        cites: [],
        citesKnown: true,
        citedBy: [],
        narratives: [{ slug: "n1", title: "Narrative One", via: "page" }],
        usedIn: [],
    },
    p2: {
        primaryPages: ["mask-rcnn"],
        citingPages: [],
        cites: [],
        citesKnown: true,
        citedBy: [],
        narratives: [{ slug: "n2", title: "Narrative Two", via: "page" }],
        usedIn: [],
    },
    p3: {
        primaryPages: [],
        citingPages: ["fpn"],
        cites: [],
        citesKnown: true,
        citedBy: [],
        narratives: [],
        usedIn: [],
    },
    p4: { primaryPages: [], citingPages: [], cites: [], citesKnown: true, citedBy: [], narratives: [], usedIn: [] },
};

const authorsIndex = {
    authors: {
        he: { name: "Kaiming He", papers: ["p1", "p2", "p3"] },
        wu: { name: "Yuxin Wu", papers: ["p3"] },
    },
    paperAuthors: { p1: ["he"], p2: ["he"], p3: ["wu", "he"] },
};

const pages: Record<string, ScholarlyPageMeta> = {
    resnet: { title: "ResNet", kind: "model", domain: "features" },
    "mask-rcnn": { title: "Mask R-CNN", kind: "model", domain: "segmentation" },
    fpn: { title: "Feature Pyramid Network (FPN)", kind: "model", domain: "detection" },
};

describe("authorReadout", () => {
    it("states papers, primary pages, pages, domains and the year span", () => {
        expect(authorReadout(4, author)).toEqual([
            { label: "Papers", value: 4 },
            { label: "Primary", value: 2 },
            { label: "Pages", value: 3 },
            { label: "Domains", value: 2 },
            { label: "Years", value: "2015–2021" },
        ]);
    });

    it("skips zero counts and the years when the author is not in the scholarly index", () => {
        expect(authorReadout(1, undefined).map((f) => f.value)).toEqual([
            1,
            undefined,
            undefined,
            undefined,
            undefined,
        ]);
    });
});

describe("groupContributionByDomain", () => {
    it("groups every touched page by domain, largest group first", () => {
        const groups = groupContributionByDomain(["p1", "p3"], scholarlyPapers, pages);
        // p1 -> resnet (primary, features), fpn (reference, detection); p3 -> fpn again.
        expect(groups.map((g) => g.domain)).toEqual(["detection", "features"]);
        expect(groups.find((g) => g.domain === "features")?.entries).toEqual([
            { slug: "resnet", title: "ResNet", isPrimary: true },
        ]);
    });

    it("promotes a page to primary if any paper makes it primary, even if seen as reference-only first", () => {
        const both: Record<string, ScholarlyPaper> = {
            a: {
                primaryPages: [],
                citingPages: ["resnet"],
                cites: [],
                citesKnown: true,
                citedBy: [],
                narratives: [],
                usedIn: [],
            },
            b: {
                primaryPages: ["resnet"],
                citingPages: [],
                cites: [],
                citesKnown: true,
                citedBy: [],
                narratives: [],
                usedIn: [],
            },
        };
        expect(groupContributionByDomain(["a", "b"], both, pages)[0]?.entries[0]?.isPrimary).toBe(true);
    });
});

describe("authorNarrativesUnion", () => {
    it("dedupes narratives across papers and sorts by title", () => {
        const union = authorNarrativesUnion(["p1", "p2"], scholarlyPapers);
        expect(union.map((n) => n.title)).toEqual(["Narrative One", "Narrative Two"]);
    });

    it("returns an empty array when no paper reaches a narrative", () => {
        expect(authorNarrativesUnion(["p3", "p4"], scholarlyPapers)).toEqual([]);
    });
});

describe("buildAuthorPaperRows", () => {
    const rows = buildAuthorPaperRows(
        "he",
        ["p1", "p2", "p3", "p4", "unknown"],
        papers,
        authorsIndex,
        scholarlyPapers,
        pages,
    );

    it("lists each resolvable paper with its primary pages and its page count", () => {
        expect(rows.map((r) => r.id)).toEqual(["p1", "p2", "p3", "p4"]);
        expect(rows[0]).toMatchObject({
            pages: [{ slug: "resnet", title: "ResNet" }],
            pageCount: 2,
            byline: "He, Zhang · CVPR",
        });
        expect(rows[2]).toMatchObject({ pages: [], pageCount: 1 });
        expect(rows[3]).toMatchObject({ pages: [], pageCount: 0 });
    });

    it("marks the papers the author is listed first on", () => {
        expect(rows.map((r) => r.firstAuthor)).toEqual([true, true, false, false]);
    });

    it("sorts newest first by default, ties by title; by pages on request", () => {
        // p2 and p4 are both 2017: "Focal Loss…" (p4) before "Mask R-CNN" (p2).
        expect(sortAuthorPaperRows(rows, AUTHOR_PAPER_DEFAULT_ORDER).map((r) => r.id)).toEqual([
            "p3",
            "p4",
            "p2",
            "p1",
        ]);
        expect(sortAuthorPaperRows(rows, { key: "pages", direction: "descending" }).map((r) => r.id)).toEqual([
            "p1",
            "p3",
            "p2",
            "p4",
        ]);
    });
});

describe("co-author rows", () => {
    const rows = buildCoAuthorRows(
        [
            { id: "A2", name: "Jian Sun", shared: 2, sharedPaperIds: ["p1", "p2", "unknown"] },
            { id: "A3", name: "Ross Girshick", shared: 1, sharedPaperIds: ["p2"] },
            { id: "A4", name: "Piotr Dollar", shared: 1, sharedPaperIds: ["p2"] },
        ],
        papers,
    );

    it("resolves shared paper ids to titles and years, newest first, dropping unknown ids", () => {
        expect(rows[0]?.sharedPapers.map((p) => p.id)).toEqual(["p2", "p1"]);
    });

    it("sorts by shared count, then surname; or by surname", () => {
        expect(sortCoAuthorRows(rows, COAUTHOR_DEFAULT_ORDER).map((r) => r.id)).toEqual(["A2", "A4", "A3"]);
        expect(sortCoAuthorRows(rows, { key: "name", direction: "ascending" }).map((r) => r.name)).toEqual([
            "Piotr Dollar",
            "Ross Girshick",
            "Jian Sun",
        ]);
    });
});

describe("authorSeoDescription", () => {
    it("pluralizes papers and pages independently", () => {
        expect(authorSeoDescription("Kaiming He", 9, 22)).toBe(
            "Kaiming He — 9 papers underpinning 22 pages of the VitaVision computer vision atlas.",
        );
        expect(authorSeoDescription("Chris Harris", 1, 1)).toBe(
            "Chris Harris — 1 paper underpinning 1 page of the VitaVision computer vision atlas.",
        );
    });
});
