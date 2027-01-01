import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import AtlasPeopleView from "./AtlasPeopleView.tsx";
import useAlgorithmsFilters from "../../hooks/useAlgorithmsFilters.ts";
import { AuthorsProvider } from "../../lib/atlas/authorsIndex.tsx";
import { PapersProvider } from "../../lib/atlas/papersIndex.tsx";
import { ScholarlyProvider } from "../../lib/atlas/scholarlyIndex.tsx";
import type { AuthorsIndex } from "../../generated/authors-index.ts";
import type { PapersById } from "../../generated/papers-index.ts";
import type { ScholarlyIndex } from "../../generated/scholarly-index.ts";

/** Renders the phone layout: every media query fails and the view is not desktop. */
let phone = false;
afterEach(() => {
    phone = false;
});

beforeAll(() => {
    vi.stubGlobal(
        "ResizeObserver",
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    vi.stubGlobal("matchMedia", (query: string) => ({
        matches: !phone,
        media: query,
        addEventListener() {},
        removeEventListener() {},
    }));
});

const scholarly: ScholarlyIndex = {
    pages: {},
    papers: {},
    authors: {
        he: {
            firstYear: 2015,
            lastYear: 2021,
            pageCount: 22,
            primaryPages: ["a", "b"],
            domains: [
                { domain: "segmentation", count: 9 },
                { domain: "features", count: 2 },
                { domain: "geometry", count: 1 },
            ],
            group: "recognition",
        },
        girshick: {
            firstYear: 2010,
            lastYear: 2024,
            pageCount: 14,
            primaryPages: ["c"],
            domains: [{ domain: "detection", count: 5 }],
            group: "recognition",
        },
        epee: {
            firstYear: 1995,
            lastYear: 2003,
            pageCount: 3,
            primaryPages: [],
            domains: [{ domain: "robot-guidance", count: 3 }],
            group: "geometry",
        },
    },
    coauthorPapers: {},
    network: { nodes: [], edges: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } },
};

const authors: AuthorsIndex = {
    authors: {
        he: { name: "Kaiming He", orcid: "0000-0001", papers: ["p1"] },
        girshick: { name: "Ross Girshick", papers: ["p2"] },
        epee: { name: "Dana Épée", papers: ["p3"] },
    },
    paperAuthors: {},
    pagesByPaper: {},
    aliases: {},
    coauthors: {},
};

const papers: PapersById = {
    p1: { id: "p1", title: "Mask R-CNN", authors: ["Kaiming He"], year: 2017, venue: "ICCV", url: "" },
    p2: { id: "p2", title: "Fast R-CNN", authors: ["Ross Girshick"], year: 2015, venue: "ICCV", url: "" },
    p3: { id: "p3", title: "Visual Servoing Revisited", authors: ["Dana Épée"], year: 1999, venue: "ICRA", url: "" },
};

function Harness() {
    const { filters, setView, patch } = useAlgorithmsFilters();
    const location = useLocation();
    return (
        <>
            <AtlasPeopleView isDesktop={!phone} filters={filters} setView={setView} patch={patch} />
            <output data-testid="search">{location.search}</output>
        </>
    );
}

function renderView(url = "/atlas?view=people") {
    return render(
        <HelmetProvider>
            <AuthorsProvider initial={authors}>
                <ScholarlyProvider initial={scholarly}>
                    <PapersProvider initial={papers}>
                        <MemoryRouter initialEntries={[url]}>
                            <Harness />
                        </MemoryRouter>
                    </PapersProvider>
                </ScholarlyProvider>
            </AuthorsProvider>
        </HelmetProvider>,
    );
}

const bodyNames = () =>
    within(screen.getByRole("table"))
        .getAllByRole("link")
        .map((a) => a.textContent);

describe("AtlasPeopleView", () => {
    it("renders one linked row per person in the default order, with domain badges and +n", () => {
        renderView();
        expect(bodyNames()).toEqual(["Kaiming He", "Ross Girshick", "Dana Épée"]);
        expect(screen.getByRole("link", { name: "Kaiming He" })).toHaveAttribute("href", "/authors/he");
        expect(screen.getByText("Segmentation")).toBeInTheDocument();
        expect(screen.getByText("+1")).toBeInTheDocument();
    });

    it("carries no subtitle or caption text", () => {
        renderView();
        expect(screen.queryByText(/researchers behind/i)).toBeNull();
        expect(screen.queryByText(/Active 1980/)).toBeNull();
        expect(screen.queryByText(/Whole network/)).toBeNull();
        expect(screen.getByRole("searchbox", { name: "Search people" })).toHaveAttribute("placeholder", "Search");
    });

    it("filters by search (name or paper title) and writes ?q=", () => {
        renderView();
        fireEvent.change(screen.getByRole("searchbox", { name: "Search people" }), { target: { value: "servoing" } });
        expect(bodyNames()).toEqual(["Dana Épée"]);
        expect(screen.getByTestId("search")).toHaveTextContent("q=servoing");
    });

    it("matches any of a person's domains, robot guidance included, from the URL", () => {
        renderView("/atlas?view=people&domain=robot-guidance");
        expect(bodyNames()).toEqual(["Dana Épée"]);
        expect(screen.getByRole("combobox", { name: "Domain" })).toHaveTextContent("Robot guidance");
        cleanup();
        renderView("/atlas?view=people&domain=geometry");
        expect(bodyNames()).toEqual(["Kaiming He"]);
    });

    it("applies an era from the URL", () => {
        renderView("/atlas?view=people&era=2012plus");
        expect(bodyNames()).toEqual(["Kaiming He", "Ross Girshick"]);
    });

    it("sorts by a header and writes ?order=", () => {
        renderView();
        fireEvent.click(screen.getByRole("button", { name: /^Name/ }));
        expect(bodyNames()).toEqual(["Dana Épée", "Ross Girshick", "Kaiming He"]);
        expect(screen.getByTestId("search")).toHaveTextContent("order=name%3Aasc");
        expect(screen.getByRole("columnheader", { name: /^Name/ })).toHaveAttribute("aria-sort", "ascending");
    });

    it("shows the default order on the Primary header and keeps it out of the URL", () => {
        renderView();
        expect(screen.getByRole("columnheader", { name: /^Primary/ })).toHaveAttribute("aria-sort", "descending");
        fireEvent.click(screen.getByRole("button", { name: /^Primary/ }));
        expect(screen.getByTestId("search")).toHaveTextContent("order=primary%3Aasc");
        expect(screen.getByRole("columnheader", { name: /^Primary/ })).toHaveAttribute("aria-sort", "ascending");
        fireEvent.click(screen.getByRole("button", { name: /^Primary/ }));
        expect(screen.getByTestId("search")).not.toHaveTextContent("order=");
        expect(screen.getByRole("columnheader", { name: /^Primary/ })).toHaveAttribute("aria-sort", "descending");
    });

    it("restores every filter and the sort from the URL", () => {
        renderView("/atlas?view=people&q=r&era=2012plus&order=pages%3Aasc");
        expect(bodyNames()).toEqual(["Ross Girshick", "Kaiming He"]);
        expect(screen.getByRole("searchbox", { name: "Search people" })).toHaveValue("r");
        expect(screen.getByRole("combobox", { name: "Era" })).toHaveTextContent("2012 onward");
        expect(screen.getByRole("columnheader", { name: /^Pages/ })).toHaveAttribute("aria-sort", "ascending");
    });

    it("on phone shows the one count column the table is sorted by", () => {
        phone = true;
        const countHeaders = () =>
            screen
                .getAllByRole("columnheader")
                .map((th) => th.textContent)
                .filter((t) => t !== "Name");
        renderView();
        expect(countHeaders()).toEqual(["Primary"]);
        expect(screen.getByRole("columnheader", { name: /^Primary/ })).toHaveAttribute("aria-sort", "descending");
        cleanup();
        renderView("/atlas?view=people&order=papers%3Adesc");
        expect(countHeaders()).toEqual(["Papers"]);
        cleanup();
        renderView("/atlas?view=people&order=name%3Aasc");
        expect(countHeaders()).toEqual(["Pages"]);
    });

    it("shows an empty state whose Clear button resets the filters", () => {
        renderView("/atlas?view=people&q=zzzz");
        expect(screen.getByText("Nobody matches these filters.")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Clear" }));
        expect(bodyNames()).toHaveLength(3);
        expect(screen.getByTestId("search")).not.toHaveTextContent("q=");
    });
});
