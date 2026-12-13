import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Column } from "@vitavision/ui";
import AtlasTable from "./AtlasTable.tsx";

interface Row {
    id: string;
}

const COLUMNS: Column<Row>[] = [{ key: "id", header: "Id", sortable: true, cell: (r) => r.id }];
const rowsOf = (n: number, prefix = "r") => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}` }));
const bodyRows = () => screen.getAllByRole("row").length - 1;

function renderTable(rows: Row[], rowHeight?: number) {
    return render(
        <AtlasTable
            columns={COLUMNS}
            rows={rows}
            rowKey={(r) => r.id}
            caption="Things"
            sort={null}
            onSortChange={vi.fn()}
            rowHeight={rowHeight}
            empty={<div>No matches</div>}
        />,
    );
}

describe("AtlasTable (narrow layout)", () => {
    it("shows 50 rows at a time behind a More button", () => {
        renderTable(rowsOf(120));
        expect(bodyRows()).toBe(50);
        fireEvent.click(screen.getByRole("button", { name: "More" }));
        expect(bodyRows()).toBe(100);
        fireEvent.click(screen.getByRole("button", { name: "More" }));
        expect(bodyRows()).toBe(120);
        expect(screen.queryByRole("button", { name: "More" })).toBeNull();
    });

    it("starts over at 50 when the rows change", () => {
        const { rerender } = renderTable(rowsOf(120));
        fireEvent.click(screen.getByRole("button", { name: "More" }));
        rerender(
            <AtlasTable
                columns={COLUMNS}
                rows={rowsOf(80, "s")}
                rowKey={(r) => r.id}
                caption="Things"
                sort={null}
                onSortChange={vi.fn()}
                empty={null}
            />,
        );
        expect(bodyRows()).toBe(50);
    });

    it("renders the empty node in place of the table", () => {
        renderTable([]);
        expect(screen.queryByRole("table")).toBeNull();
        expect(screen.getByText("No matches").parentElement?.tagName).not.toBe("P");
    });
});
