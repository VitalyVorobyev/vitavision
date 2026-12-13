import { useMemo, useState } from "react";
import type { Column } from "@vitavision/ui";
import AtlasTable, { Count, RowLink, SubLine, type AtlasTableLayout } from "../algorithms/AtlasTable.tsx";
import { PageBadge } from "../scholarly/Register.tsx";
import {
    AUTHOR_PAPER_DEFAULT_ORDER,
    AUTHOR_PAPER_SORT_KEYS,
    sortAuthorPaperRows,
    type AuthorPaperOrder,
    type AuthorPaperRow,
} from "../../lib/atlas/authorView.ts";
import { orderOf } from "../../lib/atlas/tableOrder.ts";

/** "1st" after the title of a paper the author is listed first on. */
function FirstMark({ row }: { row: AuthorPaperRow }) {
    if (!row.firstAuthor) return null;
    return (
        <span className="ml-1.5 font-mono text-xs text-fg-muted">
            1st<span className="sr-only"> author</span>
        </span>
    );
}

function Pages({ row }: { row: AuthorPaperRow }) {
    if (row.pages.length === 0) return <span className="text-fg-subtle">—</span>;
    return (
        <span className="relative z-10 flex flex-wrap gap-1.5">
            {row.pages.map((p) => (
                <PageBadge key={p.slug} page={{ ...p, isPrimary: true }} />
            ))}
        </span>
    );
}

const YEAR: Column<AuthorPaperRow> = {
    key: "year",
    header: "Year",
    width: "4.5rem",
    sortable: true,
    firstSort: "descending",
    cell: (r) => <span className="font-mono text-fg-muted">{r.year}</span>,
};

const PAGES: Column<AuthorPaperRow> = {
    key: "pages",
    header: <span title="Atlas pages citing the paper">Pages</span>,
    numeric: true,
    width: "5.5rem",
    sortable: true,
    firstSort: "descending",
    cell: (r) => <Count value={r.pageCount} />,
};

const PAPER: Column<AuthorPaperRow> = {
    key: "title",
    header: "Paper",
    sortable: true,
    cell: (r) => (
        <>
            <RowLink to={`/papers/${r.id}`}>{r.title}</RowLink>
            <FirstMark row={r} />
            <SubLine>{r.byline}</SubLine>
        </>
    ),
};

const PAGE: Column<AuthorPaperRow> = { key: "page", header: "Page", width: "16rem", cell: (r) => <Pages row={r} /> };

/** Narrow layouts: title, byline and page badges stacked; the title link covers the cell. */
const STACKED: Column<AuthorPaperRow> = {
    key: "title",
    header: "Paper",
    sortable: true,
    cell: (r) => (
        <span className="relative flex flex-col items-start gap-1">
            <span>
                <RowLink to={`/papers/${r.id}`} stretched>
                    {r.title}
                </RowLink>
                <FirstMark row={r} />
                <SubLine>{r.byline}</SubLine>
            </span>
            {r.pages.length > 0 && <Pages row={r} />}
        </span>
    ),
};

const COLUMNS: Record<AtlasTableLayout, Column<AuthorPaperRow>[]> = {
    desktop: [YEAR, PAPER, PAGE, PAGES],
    tablet: [YEAR, STACKED, PAGES],
    phone: [{ ...YEAR, width: "3.5rem" }, STACKED, { ...PAGES, width: "4rem" }],
};

/** Every registry paper of the author: Year · Paper · Page · Pages, sortable. */
export default function AuthorPapersTable({ rows, layout }: { rows: AuthorPaperRow[]; layout: AtlasTableLayout }) {
    const [order, setOrder] = useState<AuthorPaperOrder>(AUTHOR_PAPER_DEFAULT_ORDER);
    const sorted = useMemo(() => sortAuthorPaperRows(rows, order), [rows, order]);
    return (
        <AtlasTable
            columns={COLUMNS[layout]}
            rows={sorted}
            rowKey={(r) => r.id}
            caption="Papers"
            sort={order}
            onSortChange={(sort) => setOrder(orderOf(sort, AUTHOR_PAPER_SORT_KEYS) ?? AUTHOR_PAPER_DEFAULT_ORDER)}
            empty={null}
        />
    );
}
