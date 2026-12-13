import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import AuthorCoauthorsTable from "./AuthorCoauthorsTable.tsx";
import type { CoAuthorRow } from "../../lib/atlas/authorView.ts";

// 12 co-authors: "Author 01" shares 12 papers … "Author 12" shares 1.
const rows: CoAuthorRow[] = Array.from({ length: 12 }, (_, i) => ({
    id: `a${i}`,
    name: `Author ${String(i + 1).padStart(2, "0")}`,
    shared: 12 - i,
    sharedPapers: [],
}));

function names() {
    const table = within(screen.getByRole("table", { name: "Co-authors" }));
    return table.getAllByRole("link").map((a) => a.textContent);
}

describe("AuthorCoauthorsTable", () => {
    it("shows the 10 closest co-authors, then all of them on 'All n'", () => {
        render(
            <MemoryRouter>
                <AuthorCoauthorsTable rows={rows} layout="desktop" />
            </MemoryRouter>,
        );
        expect(names()).toHaveLength(10);
        expect(names()[0]).toBe("Author 01");
        fireEvent.click(screen.getByRole("button", { name: "All 12" }));
        expect(names()).toHaveLength(12);
        expect(screen.queryByRole("button", { name: /^All/ })).not.toBeInTheDocument();
    });

    it("sorts the whole set before taking the first 10", () => {
        render(
            <MemoryRouter>
                <AuthorCoauthorsTable rows={rows} layout="desktop" />
            </MemoryRouter>,
        );
        // Shared ascending: the two least-shared co-authors, hidden at first, come first.
        fireEvent.click(screen.getByRole("button", { name: /Shared/ }));
        expect(names().slice(0, 2)).toEqual(["Author 12", "Author 11"]);
    });
});
