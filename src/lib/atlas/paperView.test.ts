import { describe, expect, it } from "vitest";
import {
    citeLine,
    firstSentence,
    groupCitingPagesByDomain,
    paperNicknameTags,
    paperReadout,
    paperUrlHost,
    venueYear,
    sameAuthorsPapers,
    shortAuthorList,
    usedInLink,
} from "./paperView.ts";
import type { ScholarlyPageMeta, ScholarlyPaper } from "./scholarlyTypes.ts";
import type { PapersById } from "../../generated/papers-index.ts";

function paper(overrides: Partial<ScholarlyPaper> = {}): ScholarlyPaper {
    return {
        primaryPages: [],
        citingPages: [],
        cites: [],
        citesKnown: true,
        citedBy: [],
        narratives: [],
        usedIn: [],
        ...overrides,
    };
}

describe("paperReadout", () => {
    it("counts primary pages, citing pages, narratives and citing registry papers", () => {
        const readout = paperReadout(
            paper({
                primaryPages: ["resnet"],
                citingPages: ["fpn", "fcn"],
                narratives: [{ slug: "n1", title: "N1", via: "page" }],
                citedBy: ["a", "b", "c"],
            }),
        );
        expect(readout).toEqual([
            { label: "Primary", value: 1 },
            { label: "Citing", value: 2 },
            { label: "Narratives", value: 1 },
            { label: "Cited by", value: 3 },
        ]);
    });

    it("skips zero counts, and every count when the scholarly index carries nothing for the paper", () => {
        expect(paperReadout(paper({ citedBy: ["a"] })).map((f) => f.value)).toEqual([
            undefined,
            undefined,
            undefined,
            1,
        ]);
        expect(paperReadout(undefined).map((f) => f.value)).toEqual([undefined, undefined, undefined, undefined]);
    });
});

describe("usedInLink", () => {
    it("routes labs, posts and demos and names their kind", () => {
        expect(usedInLink({ kind: "lab", slug: "radsym", title: "radsym" })).toEqual({
            href: "/labs/radsym",
            kindLabel: "Lab",
        });
        expect(usedInLink({ kind: "post", slug: "01-x", title: "X" })).toEqual({
            href: "/blog/01-x",
            kindLabel: "Post",
        });
        expect(usedInLink({ kind: "demo", slug: "d", title: "D" })).toEqual({ href: "/demos/d", kindLabel: "Demo" });
    });
});

describe("paperUrlHost", () => {
    it("returns the host without www., or undefined for a URL that does not parse", () => {
        expect(paperUrlHost("https://arxiv.org/pdf/1512.03385")).toBe("arxiv.org");
        expect(paperUrlHost("https://www.cv-foundation.org/x.pdf")).toBe("cv-foundation.org");
        expect(paperUrlHost("not a url")).toBeUndefined();
    });
});

describe("venueYear", () => {
    it("joins venue and year, or keeps a venue that already names the year", () => {
        expect(venueYear({ venue: "CVPR", year: 2016 }, " · ")).toBe("CVPR · 2016");
        expect(venueYear({ venue: "BMVC 2024", year: 2024 }, " · ")).toBe("BMVC 2024");
        expect(venueYear({ venue: "", year: 2024 })).toBe("2024");
    });
});

describe("citeLine", () => {
    it("joins authors, title, venue and year; the venue alone when it names the year", () => {
        const base = { authors: ["K. He", "J. Sun"], title: "Deep Residual Learning", year: 2016 };
        expect(citeLine({ ...base, venue: "CVPR" })).toBe("K. He, J. Sun. Deep Residual Learning. CVPR 2016.");
        expect(citeLine({ ...base, venue: "CVPR 2016" })).toBe("K. He, J. Sun. Deep Residual Learning. CVPR 2016.");
    });
});

describe("groupCitingPagesByDomain", () => {
    const pages: Record<string, ScholarlyPageMeta> = {
        bisenet: { title: "BiSeNet", kind: "model", domain: "segmentation" },
        fcn: { title: "FCN: Fully Convolutional Networks", kind: "model", domain: "segmentation" },
        deeplab: { title: "DeepLab", kind: "model", domain: "segmentation" },
        fpn: { title: "Feature Pyramid Network (FPN)", kind: "model", domain: "detection" },
        cnn: { title: "Convolutional Neural Network", kind: "concept", domain: "features" },
        noDomain: { title: "No Domain Page", kind: "concept" },
    };

    it("sorts groups by size descending, then label A–Z, and entries by title", () => {
        const groups = groupCitingPagesByDomain(["fpn", "deeplab", "bisenet", "fcn", "cnn"], pages);
        expect(groups.map((g) => g.domain)).toEqual(["segmentation", "detection", "features"]);
        expect(groups[0]?.label).toBe("Segmentation");
        expect(groups[0]?.entries.map((e) => e.title)).toEqual([
            "BiSeNet",
            "DeepLab",
            "FCN: Fully Convolutional Networks",
        ]);
    });

    it("buckets domain-less pages under an 'Other' group and skips unknown slugs", () => {
        const groups = groupCitingPagesByDomain(["noDomain", "ghost-slug"], pages);
        expect(groups).toEqual([
            {
                domain: "other",
                label: "Other",
                entries: [{ slug: "noDomain", title: "No Domain Page", isPrimary: false }],
            },
        ]);
    });

    it("returns [] for an empty citing list", () => {
        expect(groupCitingPagesByDomain([], pages)).toEqual([]);
    });
});

describe("sameAuthorsPapers", () => {
    const authorsIndex = {
        authors: {
            he: { papers: ["he2016-resnet", "he2017-maskrcnn", "lin2017-fpn", "ren2015-faster"] },
            zhang: { papers: ["he2016-resnet"] },
            ren: { papers: ["he2016-resnet", "ren2015-faster"] },
            sun: { papers: ["he2016-resnet", "ren2015-faster"] },
        },
    };
    const papers: PapersById = {
        "he2016-resnet": {
            id: "he2016-resnet",
            title: "Deep Residual Learning",
            authors: [],
            year: 2016,
            venue: "CVPR",
            url: "u",
        },
        "he2017-maskrcnn": {
            id: "he2017-maskrcnn",
            title: "Mask R-CNN",
            authors: [],
            year: 2017,
            venue: "ICCV",
            url: "u",
        },
        "lin2017-fpn": {
            id: "lin2017-fpn",
            title: "Feature Pyramid Networks",
            authors: [],
            year: 2017,
            venue: "CVPR",
            url: "u",
        },
        "ren2015-faster": {
            id: "ren2015-faster",
            title: "Faster R-CNN",
            authors: [],
            year: 2015,
            venue: "NeurIPS",
            url: "u",
        },
    };

    it("unions papers across subject authors, excludes the current paper, sorts newest first", () => {
        const rows = sameAuthorsPapers("he2016-resnet", ["he", "zhang", "ren", "sun"], authorsIndex, papers);
        expect(rows.map((r) => r.id)).toEqual(["lin2017-fpn", "he2017-maskrcnn", "ren2015-faster"]);
    });

    it("lists which subject authors are credited on each row, in subject order", () => {
        const rows = sameAuthorsPapers("he2016-resnet", ["he", "zhang", "ren", "sun"], authorsIndex, papers);
        const faster = rows.find((r) => r.id === "ren2015-faster")!;
        expect(faster.authorIds).toEqual(["he", "ren", "sun"]);
        const maskrcnn = rows.find((r) => r.id === "he2017-maskrcnn")!;
        expect(maskrcnn.authorIds).toEqual(["he"]);
    });

    it("returns [] when no subject author has any other paper", () => {
        const rows = sameAuthorsPapers("he2016-resnet", ["zhang"], authorsIndex, papers);
        expect(rows).toEqual([]);
    });
});

describe("shortAuthorList", () => {
    it("joins up to 3 surnames in full", () => {
        expect(shortAuthorList(["Alex Krizhevsky", "Ilya Sutskever", "Geoffrey Hinton"])).toBe(
            "Krizhevsky, Sutskever, Hinton",
        );
        expect(shortAuthorList(["Karen Simonyan", "Andrew Zisserman"])).toBe("Simonyan, Zisserman");
    });

    it("truncates to the first two surnames plus 'et al.' beyond 3 authors", () => {
        expect(shortAuthorList(["Christian Szegedy", "Wei Liu", "Yangqing Jia", "Pierre Sermanet", "Scott Reed"])).toBe(
            "Szegedy, Liu et al.",
        );
    });

    it("returns '' for an empty author list", () => {
        expect(shortAuthorList([])).toBe("");
    });
});

describe("firstSentence", () => {
    it("returns the plain first sentence when there is no inline math", () => {
        expect(firstSentence("Detects corners. Uses a response function.")).toBe("Detects corners.");
    });

    it("cuts before inline math and appends a period if the cut text lacks one", () => {
        const summary =
            "Family of very deep CNN image classifiers (18 to 152 layers) built from residual blocks $y = \\mathcal{F}(x) + x$ that reformulate each block.";
        expect(firstSentence(summary)).toBe(
            "Family of very deep CNN image classifiers (18 to 152 layers) built from residual blocks.",
        );
    });

    it("does not add a period when the text before $ already ends in one", () => {
        const summary = "Some sentence. $x = 1$ more math text.";
        expect(firstSentence(summary)).toBe("Some sentence.");
    });

    it("falls back to the whole trimmed scope when no sentence punctuation is found", () => {
        expect(firstSentence("no punctuation here")).toBe("no punctuation here");
    });
});

describe("paperNicknameTags", () => {
    it("extracts the nickname after a simple surname+year token", () => {
        expect(paperNicknameTags("he2016-resnet")).toEqual(["resnet"]);
    });

    it("extracts multiple nickname tokens", () => {
        expect(paperNicknameTags("gao2011-dual-homography")).toEqual(["dual", "homography"]);
    });

    it("handles a hyphenated surname by finding the first token with a digit", () => {
        expect(paperNicknameTags("shi-tomasi1994-features")).toEqual(["features"]);
        expect(paperNicknameTags("longuet-higgins1981-eight-point")).toEqual(["eight", "point"]);
    });

    it("returns [] when no token contains a digit, or the digit token is last", () => {
        expect(paperNicknameTags("no-year-here")).toEqual([]);
        expect(paperNicknameTags("smith2020")).toEqual([]);
    });
});
