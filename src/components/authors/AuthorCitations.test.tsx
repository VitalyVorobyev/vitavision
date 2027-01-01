import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import AuthorCitations from "./AuthorCitations.tsx";
import type { CitationRow } from "../../lib/atlas/authorCitations.ts";

const row = (i: number, authors = 1): CitationRow => ({
    authors: Array.from({ length: authors }, (_, k) => ({ id: `A${i}-${k}`, name: `Author ${i}-${k}` })),
    citations: 2,
    papers: [{ id: `p${i}`, title: `Paper ${i}`, year: 2000, citations: 2 }],
});

const renderLists = (props: Partial<Parameters<typeof AuthorCitations>[0]>) =>
    render(
        <MemoryRouter>
            <AuthorCitations buildsOn={[]} builtUponBy={[]} citesKnown {...props} />
        </MemoryRouter>,
    );

describe("AuthorCitations", () => {
    it("shows a short list first and the rest on request", () => {
        renderLists({ buildsOn: [0, 1, 2, 3, 4, 5, 6].map((i) => row(i)) });
        expect(screen.queryByRole("heading", { name: "Built upon by" })).toBeNull();
        expect(screen.queryByRole("link", { name: "Author 6-0" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "All 7" }));
        expect(screen.getByRole("link", { name: "Author 6-0" })).toHaveAttribute("href", "/authors/A6-0");
    });

    it("names three of the authors who share a row, and the paper it is through", () => {
        renderLists({ builtUponBy: [row(0, 30)] });
        expect(screen.getByText("and 27 more", { exact: false })).toBeInTheDocument();
        const through = screen.getByRole("list", { name: "Through" });
        expect(within(through).getByRole("link", { name: /^Paper 0 2000/ })).toHaveAttribute("href", "/papers/p0");
    });

    it("says so when the reference lists were not read, and is nothing without citations", () => {
        renderLists({ citesKnown: false });
        expect(screen.getByText("No citation data")).toBeInTheDocument();
        const { container } = renderLists({});
        expect(container).toBeEmptyDOMElement();
    });
});
