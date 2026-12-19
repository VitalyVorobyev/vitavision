import { useMemo, useState } from "react";
import { Button, type Column } from "@vitavision/ui";
import AtlasTable, { Count, InlineLink, RowLink, type AtlasTableLayout } from "../algorithms/AtlasTable.tsx";
import {
    COAUTHOR_DEFAULT_ORDER,
    COAUTHOR_SORT_KEYS,
    sortCoAuthorRows,
    type CoAuthorOrder,
    type CoAuthorRow,
} from "../../lib/atlas/authorView.ts";
import { orderOf } from "../../lib/atlas/tableOrder.ts";

/** Rows shown before "All n", taken from the whole set in the current order. */
const SHOWN = 10;

/** The shared papers, newest first, as one wrapping line of links. */
function SharedPapers({ row }: { row: CoAuthorRow }) {
    return (
        <ul className="m-0 flex list-none flex-wrap gap-x-1.5 p-0">
            {row.sharedPapers.map((p, i) => (
                <li key={p.id} className="inline">
                    <InlineLink to={`/papers/${p.id}`} className="py-0.5 text-fg hover:underline">
                        {p.title}
                    </InlineLink>
                    {i < row.sharedPapers.length - 1 && (
                        <span className="text-fg-subtle" aria-hidden="true">
                            {" "}
                            ·
                        </span>
                    )}
                </li>
            ))}
        </ul>
    );
}

const NAME: Column<CoAuthorRow> = {
    key: "name",
    header: "Name",
    width: "14rem",
    sortable: true,
    cell: (r) => <RowLink to={`/authors/${r.id}`}>{r.name}</RowLink>,
};

const SHARED: Column<CoAuthorRow> = {
    key: "shared",
    header: <span title="Papers written together">Shared</span>,
    numeric: true,
    width: "5.5rem",
    sortable: true,
    firstSort: "descending",
    cell: (r) => <Count value={r.shared} />,
};

const PAPERS: Column<CoAuthorRow> = { key: "papers", header: "Papers", cell: (r) => <SharedPapers row={r} /> };

/** Narrow layouts: the name over the shared papers. */
const STACKED: Column<CoAuthorRow> = {
    key: "name",
    header: "Name",
    sortable: true,
    cell: (r) => (
        <span className="flex min-w-0 flex-col gap-1">
            <RowLink to={`/authors/${r.id}`} className="w-fit py-0.5">
                {r.name}
            </RowLink>
            <SharedPapers row={r} />
        </span>
    ),
};

const COLUMNS: Record<AtlasTableLayout, Column<CoAuthorRow>[]> = {
    desktop: [NAME, SHARED, PAPERS],
    tablet: [STACKED, SHARED],
    // Phone: as the People table's narrow layout — the name and one count; the shared papers
    // are a tap away on the co-author's page.
    phone: [
        {
            key: "name",
            header: "Name",
            sortable: true,
            cell: (r) => (
                <span className="relative block">
                    <RowLink to={`/authors/${r.id}`} stretched className="block">
                        {r.name}
                    </RowLink>
                </span>
            ),
        },
        { ...SHARED, width: "4.5rem" },
    ],
};

/** The author's co-authors: Name · Shared · the shared papers, sortable. */
export default function AuthorCoauthorsTable({ rows, layout }: { rows: CoAuthorRow[]; layout: AtlasTableLayout }) {
    const [order, setOrder] = useState<CoAuthorOrder>(COAUTHOR_DEFAULT_ORDER);
    const [all, setAll] = useState(false);
    const sorted = useMemo(() => sortCoAuthorRows(rows, order), [rows, order]);
    const shown = all ? sorted : sorted.slice(0, SHOWN);
    return (
        <div className="flex flex-col gap-1.5">
            <AtlasTable
                columns={COLUMNS[layout]}
                rows={shown}
                rowKey={(r) => r.id}
                caption="Co-authors"
                sort={order}
                onSortChange={(sort) => setOrder(orderOf(sort, COAUTHOR_SORT_KEYS) ?? COAUTHOR_DEFAULT_ORDER)}
                empty={null}
            />
            {shown.length < sorted.length && (
                <Button variant="ghost" size="sm" className="self-start" onClick={() => setAll(true)}>
                    All {sorted.length}
                </Button>
            )}
        </div>
    );
}
