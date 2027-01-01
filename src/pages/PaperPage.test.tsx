import { fireEvent, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeAll, describe, expect, it, vi } from "vitest";
import PaperPage from "./PaperPage.tsx";
import { PapersProvider } from "../lib/atlas/papersIndex.tsx";
import { AuthorsProvider } from "../lib/atlas/authorsIndex.tsx";
import { ScholarlyProvider } from "../lib/atlas/scholarlyIndex.tsx";
import type { PapersById } from "../generated/papers-index.ts";
import type { AuthorsIndex } from "../generated/authors-index.ts";
import type { ScholarlyIndex } from "../generated/scholarly-index.ts";

beforeAll(() => {
    // Desktop layout by default; individual tests override via window.matchMedia stubs where needed.
    vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query.includes("min-width: 1024px"),
        media: query,
        addEventListener() {},
        removeEventListener() {},
    }));
});

const papers: PapersById = {
    "he2016-resnet": {
        id: "he2016-resnet",
        title: "Deep Residual Learning for Image Recognition",
        authors: ["K. He", "X. Zhang"],
        year: 2016,
        venue: "CVPR",
        url: "https://arxiv.org/pdf/1512.03385",
        arxiv: "1512.03385",
    },
    "krizhevsky2012-alexnet": {
        id: "krizhevsky2012-alexnet",
        title: "ImageNet Classification with Deep Convolutional Neural Networks",
        authors: ["A. Krizhevsky", "I. Sutskever", "G. Hinton"],
        year: 2012,
        venue: "NeurIPS",
        url: "https://example.com/alexnet",
    },
    "simonyan2014-vgg": {
        id: "simonyan2014-vgg",
        title: "Very Deep Convolutional Networks",
        authors: ["K. Simonyan", "A. Zisserman"],
        year: 2014,
        venue: "arXiv",
        url: "https://example.com/vgg",
    },
    "he2017-maskrcnn": {
        id: "he2017-maskrcnn",
        title: "Mask R-CNN",
        authors: ["K. He"],
        year: 2017,
        venue: "ICCV",
        url: "https://example.com/maskrcnn",
    },
    ...Object.fromEntries(
        Array.from({ length: 9 }, (_, i) => {
            const id = `citer${2017 + i}-paper${i}`;
            return [
                id,
                {
                    id,
                    title: `A Citing Paper ${i}`,
                    authors: ["B. Author"],
                    year: 2017 + i,
                    venue: "CVPR",
                    url: `https://example.com/${id}`,
                },
            ] as const;
        }),
    ),
};

const citedByIds = Array.from({ length: 9 }, (_, i) => `citer${2017 + i}-paper${i}`);

const authorsIndex: AuthorsIndex = {
    authors: {
        he: { name: "Kaiming He", papers: ["he2016-resnet", "he2017-maskrcnn"] },
        zhang: { name: "Xiangyu Zhang", papers: ["he2016-resnet"] },
    },
    paperAuthors: {
        "he2016-resnet": ["he", "zhang"],
        "he2017-maskrcnn": ["he"],
    },
    pagesByPaper: {},
    aliases: {},
    coauthors: {},
};

const scholarly: ScholarlyIndex = {
    pages: {
        resnet: { title: "ResNet", kind: "model", domain: "features" },
        "alpha-model": { title: "Alpha Model", kind: "model", domain: "detection" },
        "beta-concept": { title: "Beta Concept", kind: "concept", domain: "features" },
    },
    papers: {
        "he2016-resnet": {
            primaryPages: ["resnet"],
            citingPages: ["alpha-model", "beta-concept"],
            cites: ["krizhevsky2012-alexnet", "simonyan2014-vgg"],
            citesKnown: true,
            citedBy: citedByIds,
            narratives: [{ slug: "n1", title: "Where Did the Inductive Bias Go?", via: "page" }],
            usedIn: [
                { kind: "lab", slug: "calib-lab", title: "calib-lab" },
                { kind: "post", slug: "a-post", title: "A Post" },
            ],
        },
        "krizhevsky2012-alexnet": {
            primaryPages: [],
            citingPages: [],
            cites: [],
            citesKnown: true,
            citedBy: ["he2016-resnet"],
            narratives: [],
            usedIn: [],
        },
        "simonyan2014-vgg": {
            primaryPages: [],
            citingPages: [],
            cites: [],
            citesKnown: true,
            citedBy: ["he2016-resnet"],
            narratives: [],
            usedIn: [],
        },
        "he2017-maskrcnn": {
            primaryPages: [],
            citingPages: [],
            cites: [],
            citesKnown: true,
            citedBy: [],
            narratives: [],
            usedIn: [],
        },
        ...Object.fromEntries(
            citedByIds.map((id) => [
                id,
                {
                    primaryPages: [],
                    citingPages: [],
                    cites: ["he2016-resnet"],
                    citesKnown: true,
                    citedBy: [],
                    narratives: [],
                    usedIn: [],
                },
            ]),
        ),
    },
    authors: {
        he: {
            firstYear: 2016,
            lastYear: 2017,
            pageCount: 1,
            primaryPages: ["resnet"],
            domains: [{ domain: "features", count: 1 }],
            group: "features",
        },
        zhang: {
            firstYear: 2016,
            lastYear: 2016,
            pageCount: 1,
            primaryPages: ["resnet"],
            domains: [{ domain: "features", count: 1 }],
            group: "features",
        },
    },
    coauthorPapers: {},
    network: { nodes: [], edges: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } },
};

function renderAt(url: string) {
    return render(
        <HelmetProvider>
            <PapersProvider initial={papers}>
                <AuthorsProvider initial={authorsIndex}>
                    <ScholarlyProvider initial={scholarly}>
                        <MemoryRouter initialEntries={[url]}>
                            <Routes>
                                <Route path="/papers/:id" element={<PaperPage />} />
                            </Routes>
                        </MemoryRouter>
                    </ScholarlyProvider>
                </AuthorsProvider>
            </PapersProvider>
        </HelmetProvider>,
    );
}

describe("PaperPage", () => {
    it("renders the title, linked authors, venue and year, the readout and the link to the paper", () => {
        renderAt("/papers/he2016-resnet");

        expect(
            screen.getByRole("heading", { level: 1, name: "Deep Residual Learning for Image Recognition" }),
        ).toBeInTheDocument();
        const header = within(screen.getByRole("banner"));
        expect(header.getByRole("link", { name: "Kaiming He" })).toHaveAttribute("href", "/authors/he");
        expect(header.getByRole("link", { name: "Xiangyu Zhang" })).toHaveAttribute("href", "/authors/zhang");
        expect(header.getByText("CVPR · 2016")).toBeInTheDocument();
        expect(header.getByText("Cited by")).toBeInTheDocument();
        expect(header.getByRole("link", { name: "arxiv.org" })).toHaveAttribute(
            "href",
            "https://arxiv.org/pdf/1512.03385",
        );
    });

    it("lists the primary page as a card and the citing pages under their domain", () => {
        renderAt("/papers/he2016-resnet");
        const pages = within(screen.getByRole("region", { name: /^Pages/ }));
        expect(pages.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
            "/atlas/resnet",
            "/atlas/alpha-model",
            "/atlas/beta-concept",
        ]);
        expect(pages.getByText("Detection")).toBeInTheDocument();
    });

    it("draws the papers before and after it, each a link, within the steps asked for", () => {
        renderAt("/papers/he2016-resnet?steps=1");
        const chart = within(screen.getByRole("group", { name: "Citations by year" }));
        expect(chart.getAllByRole("link")).toHaveLength(12);
        expect(screen.getByText("12 papers")).toBeInTheDocument();
        expect(
            chart.getByRole("link", { name: /^ImageNet Classification .*, 2012, cited by this paper$/ }),
        ).toHaveAttribute("href", "/papers/krizhevsky2012-alexnet");
        expect(chart.getByRole("link", { name: /^Deep Residual Learning/ })).toHaveAttribute("aria-current", "page");
        expect(
            screen.getByText("A Citing Paper 0 cites Deep Residual Learning for Image Recognition"),
        ).toBeInTheDocument();
        // Nothing is two steps away, so there is nothing to choose.
        expect(screen.queryByRole("radiogroup", { name: "Citation steps" })).not.toBeInTheDocument();
    });

    it("follows more citation steps on request", () => {
        renderAt("/papers/krizhevsky2012-alexnet?steps=1");
        const papersShown = () =>
            within(screen.getByRole("group", { name: "Citations by year" })).getAllByRole("link").length;
        expect(papersShown()).toBe(2);
        fireEvent.click(screen.getByRole("radio", { name: "2" }));
        expect(papersShown()).toBe(11);
    });

    it("lists the lineage on narrow screens: the newest 8 and the rest on 'All'", () => {
        const wide = window.matchMedia;
        vi.stubGlobal("matchMedia", (query: string) => ({ ...wide(query), matches: false }));
        renderAt("/papers/he2016-resnet");
        vi.stubGlobal("matchMedia", wide);
        const lineage = within(screen.getByRole("region", { name: "Lineage" }));
        expect(lineage.queryByRole("group", { name: "Citations by year" })).not.toBeInTheDocument();
        expect(
            lineage.getByRole("link", { name: "ImageNet Classification with Deep Convolutional Neural Networks" }),
        ).toHaveAttribute("href", "/papers/krizhevsky2012-alexnet");
        expect(lineage.getByText("A Citing Paper 7")).toBeInTheDocument();
        expect(lineage.queryByText("A Citing Paper 0")).not.toBeInTheDocument();
        fireEvent.click(lineage.getByRole("button", { name: "All 9" }));
        expect(lineage.getByText("A Citing Paper 0")).toBeInTheDocument();
    });

    it("says so when no reference list of the paper was read", () => {
        const row = scholarly.papers["he2017-maskrcnn"]!;
        row.citesKnown = false;
        renderAt("/papers/he2017-maskrcnn");
        row.citesKnown = true;
        const lineage = within(screen.getByRole("region", { name: "Lineage" }));
        expect(lineage.getByRole("heading", { name: "Builds on" })).toBeInTheDocument();
        expect(lineage.getByText("No citation data")).toBeInTheDocument();
    });

    it("lists the labs, posts and demos using it, with their kind", () => {
        renderAt("/papers/he2016-resnet");
        const usedIn = within(screen.getByRole("region", { name: /^Used in/ }));
        expect(usedIn.getByRole("link", { name: "calib-lab" })).toHaveAttribute("href", "/labs/calib-lab");
        expect(usedIn.getByRole("link", { name: "A Post" })).toHaveAttribute("href", "/blog/a-post");
        expect(usedIn.getByText("Lab")).toBeInTheDocument();
    });

    it("renders the narratives, the authors, 'Also by' and the citation in the rail", () => {
        renderAt("/papers/he2016-resnet");
        expect(screen.getByRole("link", { name: "Where Did the Inductive Bias Go?" })).toHaveAttribute(
            "href",
            "/atlas/narratives/n1",
        );
        const rail = within(screen.getByRole("complementary"));
        expect(rail.getByRole("link", { name: "Mask R-CNN" })).toHaveAttribute("href", "/papers/he2017-maskrcnn");
        expect(
            rail.getByText("K. He, X. Zhang. Deep Residual Learning for Image Recognition. CVPR 2016."),
        ).toBeInTheDocument();
        expect(rail.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    });

    it("omits every empty section for a paper with no page, no lineage and no narrative", () => {
        renderAt("/papers/he2017-maskrcnn");
        expect(screen.getByRole("heading", { level: 1, name: "Mask R-CNN" })).toBeInTheDocument();
        for (const name of ["Pages", "Lineage", "Used in", "Narratives"]) {
            expect(screen.queryByRole("heading", { name: new RegExp(`^${name}`) })).not.toBeInTheDocument();
        }
        expect(screen.getByRole("heading", { name: "Cite" })).toBeInTheDocument();
        // No readout strip when every count is zero, and no "0 pages" beside an author.
        expect(screen.queryByText("Primary")).not.toBeInTheDocument();
        expect(screen.queryByText(/0 pages/)).not.toBeInTheDocument();
    });

    it("renders NotFound for an unknown paper id", () => {
        renderAt("/papers/does-not-exist");
        expect(screen.getByText("404")).toBeInTheDocument();
    });
});
