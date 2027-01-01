import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import AtlasPapersView from "./AtlasPapersView.tsx";
import useAlgorithmsFilters from "../../hooks/useAlgorithmsFilters.ts";
import { PapersProvider } from "../../lib/atlas/papersIndex.tsx";
import { ScholarlyProvider } from "../../lib/atlas/scholarlyIndex.tsx";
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

const papers: PapersById = {
    resnet: {
        id: "resnet",
        title: "Deep Residual Learning",
        authors: ["Kaiming He", "Jian Sun"],
        year: 2016,
        venue: "CVPR",
        url: "",
    },
    sift: {
        id: "sift",
        title: "Distinctive Image Features",
        authors: ["David Lowe"],
        year: 2004,
        venue: "IJCV",
        url: "",
    },
    orphan: { id: "orphan", title: "Orphan Method", authors: ["Ann Other"], year: 2010, venue: "BMVC", url: "" },
};

const scholarly: ScholarlyIndex = {
    pages: {
        "resnet-page": { title: "ResNet", kind: "model", domain: "representation-learning" },
        "other-page": { title: "Other", kind: "algorithm", domain: "features" },
        cited: { title: "Cited", kind: "concept", domain: "features" },
    },
    papers: {
        resnet: {
            primaryPages: ["resnet-page", "other-page"],
            citingPages: ["cited"],
            cites: [],
            citesKnown: true,
            citedBy: ["sift", "orphan"],
            narratives: [],
            usedIn: [],
        },
        sift: {
            primaryPages: [],
            citingPages: ["cited"],
            cites: [],
            citesKnown: true,
            citedBy: [],
            narratives: [],
            usedIn: [],
        },
        // Its reference list was not read.
        orphan: {
            primaryPages: [],
            citingPages: [],
            cites: [],
            citesKnown: false,
            citedBy: [],
            narratives: [],
            usedIn: [],
        },
    },
    authors: {},
    coauthorPapers: {},
    network: { nodes: [], edges: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } },
};

function Harness() {
    const { filters, setView, patch } = useAlgorithmsFilters();
    const location = useLocation();
    return (
        <>
            <AtlasPapersView isDesktop={!phone} filters={filters} setView={setView} patch={patch} />
            <output data-testid="search">{location.search}</output>
        </>
    );
}

function renderView(url = "/atlas?view=papers") {
    return render(
        <HelmetProvider>
            <PapersProvider initial={papers}>
                <ScholarlyProvider initial={scholarly}>
                    <MemoryRouter initialEntries={[url]}>
                        <Harness />
                    </MemoryRouter>
                </ScholarlyProvider>
            </PapersProvider>
        </HelmetProvider>,
    );
}

const titles = () =>
    within(screen.getByRole("table"))
        .getAllByRole("link")
        .map((a) => a.getAttribute("href"))
        .filter((h) => h?.startsWith("/papers/"));

describe("AtlasPapersView", () => {
    it("renders every paper newest first, each title linking to its paper page", () => {
        renderView();
        expect(titles()).toEqual(["/papers/resnet", "/papers/orphan", "/papers/sift"]);
    });

    it("links the page badge on its own, shows +n for several pages and a dash for none", () => {
        renderView();
        expect(screen.getByRole("link", { name: "ResNet" })).toHaveAttribute("href", "/atlas/resnet-page");
        expect(screen.getByText("+1")).toBeInTheDocument();
        // Two papers without a page, one of them without citation data.
        expect(screen.getAllByText("—")).toHaveLength(3);
        // No anchor nests another anchor.
        expect(document.querySelectorAll("a a")).toHaveLength(0);
    });

    it("carries no subtitle, legend or 'No page yet' pill", () => {
        renderView();
        expect(screen.queryByText(/papers the Atlas is built on/i)).toBeNull();
        expect(screen.queryByText(/No page yet/)).toBeNull();
        expect(screen.queryByText(/cited by/i)).toBeNull();
        expect(screen.getByRole("searchbox", { name: "Search papers" })).toHaveAttribute("placeholder", "Search");
    });

    it("filters by search and writes ?q=", () => {
        renderView();
        fireEvent.change(screen.getByRole("searchbox", { name: "Search papers" }), { target: { value: "lowe" } });
        expect(titles()).toEqual(["/papers/sift"]);
        expect(screen.getByTestId("search")).toHaveTextContent("q=lowe");
    });

    it("applies ?page=without and defaults to Pages + Papers descending", () => {
        renderView("/atlas?view=papers&page=without");
        // sift: 1 citing page; orphan: nothing.
        expect(titles()).toEqual(["/papers/sift", "/papers/orphan"]);
    });

    it("switches the page filter through the segmented control", () => {
        renderView();
        fireEvent.click(screen.getByRole("radio", { name: "With page" }));
        expect(titles()).toEqual(["/papers/resnet"]);
        expect(screen.getByTestId("search")).toHaveTextContent("page=with");
    });

    it("applies ?domain= to the domains of the citing pages", () => {
        renderView("/atlas?view=papers&domain=features");
        expect(titles()).toEqual(["/papers/resnet", "/papers/sift"]);
    });

    it("shows the default Year desc on its header; a click flips it, a second restores the default", () => {
        renderView();
        const yearHeader = () => screen.getByRole("columnheader", { name: /^Year/ });
        expect(yearHeader()).toHaveAttribute("aria-sort", "descending");
        fireEvent.click(screen.getByRole("button", { name: /^Year/ }));
        expect(titles()).toEqual(["/papers/sift", "/papers/orphan", "/papers/resnet"]);
        expect(yearHeader()).toHaveAttribute("aria-sort", "ascending");
        expect(screen.getByTestId("search")).toHaveTextContent("order=year%3Aasc");
        fireEvent.click(screen.getByRole("button", { name: /^Year/ }));
        expect(titles()).toEqual(["/papers/resnet", "/papers/orphan", "/papers/sift"]);
        expect(screen.getByTestId("search")).not.toHaveTextContent("order=");
    });

    it("sorts by a count header, most first", () => {
        renderView();
        fireEvent.click(screen.getByRole("button", { name: /^Papers/ }));
        expect(titles()[0]).toBe("/papers/resnet");
        expect(screen.getByRole("columnheader", { name: /^Papers/ })).toHaveAttribute("aria-sort", "descending");
    });

    it("marks no desktop header under 'Without page', whose default (Pages + Papers) has no column there", () => {
        renderView("/atlas?view=papers&page=without");
        expect(document.querySelectorAll("th[aria-sort]")).toHaveLength(0);
    });

    it("on phone adds the count column the table is sorted by, Cited under 'Without page'", () => {
        phone = true;
        const headers = () => screen.getAllByRole("columnheader").map((th) => th.textContent);
        renderView();
        expect(headers()).toEqual(["Year", "Paper"]);
        cleanup();
        renderView("/atlas?view=papers&page=without");
        expect(headers()).toEqual(["Year", "Paper", "Cited"]);
        expect(screen.getByRole("columnheader", { name: /^Cited/ })).toHaveAttribute("aria-sort", "descending");
        fireEvent.click(screen.getByRole("button", { name: /^Cited/ }));
        expect(screen.getByTestId("search")).toHaveTextContent("order=cited%3Aasc");
        cleanup();
        renderView("/atlas?view=papers&order=papers%3Adesc");
        expect(headers()).toEqual(["Year", "Paper", "Papers"]);
    });

    it("restores search, domain, page filter and sort from the URL", () => {
        renderView("/atlas?view=papers&q=r&domain=features&page=with&order=pages%3Aasc");
        expect(titles()).toEqual(["/papers/resnet"]);
        expect(screen.getByRole("searchbox", { name: "Search papers" })).toHaveValue("r");
        expect(screen.getByRole("combobox", { name: "Domain" })).toHaveTextContent("Features");
        expect(screen.getByRole("radio", { name: "With page" })).toBeChecked();
        expect(screen.getByRole("columnheader", { name: /^Pages/ })).toHaveAttribute("aria-sort", "ascending");
    });

    it("filters by years from the URL, and says when a paper's references were not read", () => {
        renderView("/atlas?view=papers&years=2005-2012");
        expect(titles()).toEqual(["/papers/orphan"]);
        expect(screen.getByRole("combobox", { name: "From year" })).toHaveTextContent("2005");
        expect(screen.getByText(/· No citation data$/)).toBeInTheDocument();
    });

    it("shows an empty state whose Clear button resets the filters", () => {
        renderView("/atlas?view=papers&q=zzzz");
        expect(screen.getByText("No paper matches these filters.")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Clear" }));
        expect(titles()).toHaveLength(3);
    });
});
