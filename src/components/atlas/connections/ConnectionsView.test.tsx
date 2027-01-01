import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation, useSearchParams } from "react-router";
import { TooltipProvider } from "@vitavision/ui";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthorsIndex } from "../../../generated/authors-index";
import type { PapersById } from "../../../generated/papers-index";
import type { ScholarlyIndex } from "../../../generated/scholarly-index";
import { AuthorsProvider } from "../../../lib/atlas/authorsIndex";
import { parseConnect } from "../../../lib/atlas/graphLinks";
import { PapersProvider } from "../../../lib/atlas/papersIndex";
import { ScholarlyProvider } from "../../../lib/atlas/scholarlyIndex";
import ConnectionsView from "./ConnectionsView";

const ref = (id: string, title: string, year: number) => ({ id, title, authors: [], year, venue: "", url: "" });
const papers: PapersById = {
    old: ref("old", "Old Paper", 1999),
    new: ref("new", "New Paper", 2010),
    lone: ref("lone", "Lone Paper", 2001),
};
const paperRow = { citesKnown: true, primaryPages: [], citingPages: [], narratives: [], usedIn: [] };
const authorRow = {
    firstYear: 2000,
    lastYear: 2000,
    pageCount: 1,
    primaryPages: [],
    domains: [],
    group: "features" as const,
};
const scholarly: ScholarlyIndex = {
    pages: {},
    papers: {
        old: { ...paperRow, cites: [], citedBy: ["new"] },
        new: { ...paperRow, cites: ["old"], citedBy: [] },
        lone: { ...paperRow, cites: [], citedBy: [] },
    },
    authors: { A1: authorRow, A2: authorRow, A3: authorRow, A4: authorRow },
    coauthorPapers: { A1: { A2: ["old"] }, A2: { A1: ["old"] } },
    network: { nodes: [], edges: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } },
};
const authors: AuthorsIndex = {
    authors: {
        A1: { name: "Ada One", papers: ["old"] },
        A2: { name: "Ben Two", papers: ["old"] },
        A3: { name: "Cy Three", papers: ["lone"] },
        A4: { name: "Di Four", papers: ["new"] },
    },
    paperAuthors: {},
    pagesByPaper: {},
    aliases: { A0: "A1" },
    coauthors: {},
};

function View() {
    const [params] = useSearchParams();
    return (
        <>
            <ConnectionsView params={parseConnect(params)!} />
            <div data-testid="url">{useLocation().search}</div>
        </>
    );
}

function renderAt(query: string, index: ScholarlyIndex | null = scholarly) {
    return render(
        <PapersProvider initial={papers}>
            <AuthorsProvider initial={authors}>
                <ScholarlyProvider {...(index && { initial: index })}>
                    <MemoryRouter initialEntries={[`/atlas?view=graph&${query}`]}>
                        <TooltipProvider>
                            <View />
                        </TooltipProvider>
                    </MemoryRouter>
                </ScholarlyProvider>
            </AuthorsProvider>
        </PapersProvider>,
    );
}
const path = (n: number) => within(screen.getByRole("region", { name: `Path ${n}` }));

describe("ConnectionsView", () => {
    const fetchSpy = vi.fn((_url: string) => new Promise<Response>(() => {}));
    beforeEach(() => {
        fetchSpy.mockClear();
        vi.stubGlobal("fetch", fetchSpy);
    });

    it("joins two pages with each relation read in its true direction", () => {
        renderAt("connect=pages&from=zhang-planar-calibration&to=tsai-versatile-calibration");
        expect(path(1).getByText("generalises")).toBeInTheDocument();
        expect(path(1).getByRole("link", { name: "Zhang's Planar Camera Calibration" })).toHaveAttribute(
            "href",
            "/atlas/zhang-planar-calibration",
        );
        fireEvent.click(screen.getByRole("button", { name: "Swap" }));
        expect(path(1).getByText("is generalised by")).toBeInTheDocument();
    });

    it("asks for the scholarly index only once papers or people are to be joined", () => {
        const asked = () => fetchSpy.mock.calls.flat().filter((u) => String(u).includes("scholarly"));
        renderAt("connect=pages&from=sift", null);
        expect(asked()).toHaveLength(0);
        fireEvent.click(screen.getByRole("radio", { name: "Papers" }));
        expect(asked()).toHaveLength(1);
    });

    it("joins two papers by who cites whom", () => {
        renderAt("connect=papers&from=old&to=new");
        expect(path(1).getByText("is cited by")).toBeInTheDocument();
        expect(screen.queryByRole("region", { name: "Path 2" })).not.toBeInTheDocument();
    });

    it("joins two people by the papers they wrote, an old id of a merged author included", () => {
        renderAt("connect=people&from=A0&to=A2");
        expect(path(1).getByRole("link", { name: "Ada One" })).toHaveAttribute("href", "/authors/A1");
        expect(path(1).getByRole("link", { name: "Old Paper" })).toHaveAttribute("href", "/papers/old");
        expect(path(1).getByRole("link", { name: "Ben Two" })).toBeInTheDocument();
    });

    it("joins two people without a common co-author by a citation between their papers", () => {
        renderAt("connect=people&from=A1&to=A4");
        expect(
            path(1)
                .getAllByRole("link")
                .map((a) => a.textContent),
        ).toEqual(["Ada One", "Old Paper", "New Paper", "Di Four"]);
        expect(path(1).getByText("is cited by")).toBeInTheDocument();
        expect(screen.queryByRole("region", { name: "Path 2" })).not.toBeInTheDocument();
    });

    it("answers in one sentence when there is nothing to draw", () => {
        const answer = (query: string) => {
            const { unmount } = renderAt(query);
            const text = screen.getByRole("status").textContent;
            expect(screen.queryByRole("region", { name: "Path 1" })).not.toBeInTheDocument();
            unmount();
            return text;
        };
        expect(answer("connect=people&from=A1&to=A3")).toBe(
            "No shared papers or citations connect Ada One and Cy Three.",
        );
        expect(answer("connect=papers&from=old&to=lone")).toBe("No citations connect Old Paper and Lone Paper.");
        expect(answer("connect=papers&from=old&to=old")).toBe("Both ends are the same paper.");
        expect(answer("connect=people&from=A1&to=A0")).toBe("Both ends are the same person.");
        expect(answer("connect=papers&from=nope&to=old")).toBe("No paper “nope”.");
        expect(answer("connect=pages&from=constructor")).toBe("No page “constructor”.");
    });

    it("picks an end by search, takes it back, and starts over for another kind", () => {
        renderAt("connect=papers&from=old");
        const to = screen.getByRole("combobox", { name: "To: find a paper…" });
        fireEvent.change(to, { target: { value: "new" } });
        fireEvent.mouseDown(screen.getByRole("option", { name: /New Paper/ }));
        expect(screen.getByTestId("url")).toHaveTextContent("?view=graph&connect=papers&from=old&to=new");

        fireEvent.click(screen.getByRole("button", { name: "Change Old Paper" }));
        expect(screen.getByTestId("url")).toHaveTextContent("?view=graph&connect=papers&to=new");

        fireEvent.click(screen.getByRole("radio", { name: "People" }));
        expect(screen.getByTestId("url")).toHaveTextContent("?view=graph&connect=people");
    });
});
