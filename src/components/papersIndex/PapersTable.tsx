import type { ReactNode } from "react";
import { Badge, type Column, type TableSort } from "@vitavision/ui";
import AtlasTable, { Count, InlineLink, RowLink, SubLine, type AtlasTableLayout } from "../algorithms/AtlasTable.tsx";
import type { PapersOrder, PaperRow } from "../../lib/atlas/papersDirectory.ts";

const ROW_HEIGHT = 56;

/** The paper's primary Atlas page as a linked badge, "+n" for more; `null` when it has none. */
function PageBadge({ row }: { row: PaperRow }) {
    const [first, ...rest] = row.primaryPages;
    if (!first) return null;
    return (
        <span className="inline-flex max-w-full items-center gap-1.5 align-middle">
            <InlineLink to={`/atlas/${first.slug}`} title={first.title} className="min-w-0 max-w-full">
                <Badge className="max-w-full text-fg transition-colors hover:ring-fg-subtle">
                    <span className="truncate">{first.title}</span>
                </Badge>
            </InlineLink>
            {rest.length > 0 && (
                <span className="shrink-0 font-mono text-xs text-fg-muted" title={rest.map((p) => p.title).join(", ")}>
                    +{rest.length}
                </span>
            )}
        </span>
    );
}

const byline = (r: PaperRow) =>
    [r.authorsShort, r.venue, r.citesKnown ? "" : "No citation data"].filter(Boolean).join(" · ");

/** Desktop: title over byline, each one line (the windowed row is fixed-height). */
function PaperCell({ row }: { row: PaperRow }) {
    return (
        <>
            <RowLink to={`/papers/${row.id}`} title={row.title} className="block truncate">
                {row.title}
            </RowLink>
            <span className="block truncate text-xs text-fg-muted">{byline(row)}</span>
        </>
    );
}

/** Narrow layouts: title, byline and page badge stacked and wrapping; the title link covers the cell. */
function PaperStack({ row }: { row: PaperRow }) {
    return (
        <span className="relative flex flex-col items-start gap-1">
            <span>
                <RowLink to={`/papers/${row.id}`} stretched>
                    {row.title}
                </RowLink>
                <SubLine>{byline(row)}</SubLine>
            </span>
            <PageBadge row={row} />
        </span>
    );
}

const YEAR: Column<PaperRow> = {
    key: "year",
    header: "Year",
    width: "4.5rem",
    sortable: true,
    firstSort: "descending",
    cell: (r) => <span className="font-mono text-fg-muted">{r.year}</span>,
};

const PAGES: Column<PaperRow> = {
    key: "pages",
    header: <span title="Atlas pages citing the paper">Pages</span>,
    numeric: true,
    width: "5.5rem",
    sortable: true,
    firstSort: "descending",
    cell: (r) => <Count value={r.pageCount} />,
};

const PAPERS: Column<PaperRow> = {
    key: "papers",
    header: <span title="Registry papers citing the paper">Papers</span>,
    numeric: true,
    width: "5.5rem",
    sortable: true,
    firstSort: "descending",
    cell: (r) =>
        r.citedByCount === 0 && !r.citesKnown ? (
            <span className="text-fg-subtle">—</span>
        ) : (
            <Count value={r.citedByCount} />
        ),
};

const TITLE: Column<PaperRow> = { key: "title", header: "Paper", sortable: true, cell: (r) => <PaperCell row={r} /> };

const PAGE: Column<PaperRow> = {
    key: "page",
    header: "Page",
    width: "14rem",
    sortable: true,
    cell: (r) => (r.hasPage ? <PageBadge row={r} /> : <span className="text-fg-subtle">—</span>),
};

const DESKTOP: Column<PaperRow>[] = [YEAR, TITLE, PAGE, PAGES, PAPERS];
/** Under "Without page" the Page column would be a column of dashes. */
const DESKTOP_WITHOUT_PAGE: Column<PaperRow>[] = [YEAR, TITLE, PAGES, PAPERS];

const STACKED_TITLE: Column<PaperRow> = {
    key: "title",
    header: "Paper",
    sortable: true,
    cell: (r) => <PaperStack row={r} />,
};

const CITED: Column<PaperRow> = {
    key: "cited",
    header: <span title="Atlas pages and registry papers citing the paper">Cited</span>,
    numeric: true,
    sortable: true,
    firstSort: "descending",
    cell: (r) => <Count value={r.pageCount + r.citedByCount} />,
};

const TABLET: Column<PaperRow>[] = [YEAR, STACKED_TITLE, PAGES, PAPERS];
const PHONE: Column<PaperRow>[] = [{ ...YEAR, width: "3.5rem" }, STACKED_TITLE];
/** Phone: one count column, the one the table is sorted by — so the order on screen is legible. */
const PHONE_BY_COUNT: Record<"pages" | "papers" | "cited", Column<PaperRow>[]> = {
    pages: [...PHONE, { ...PAGES, width: "4rem" }],
    papers: [...PHONE, { ...PAPERS, width: "4rem" }],
    cited: [...PHONE, { ...CITED, width: "4rem" }],
};

interface PapersTableProps {
    rows: PaperRow[];
    /** The order the headers show (the rows arrive in it). */
    order: PapersOrder;
    onOrderChange: (order: TableSort | null) => void;
    layout: AtlasTableLayout;
    /** Only papers without a page are listed (the "Without page" filter). */
    withoutPage: boolean;
    empty: ReactNode;
}

/** The Papers table over already filtered and sorted rows. */
export default function PapersTable({ rows, order, onOrderChange, layout, withoutPage, empty }: PapersTableProps) {
    const byCount = order.key === "pages" || order.key === "papers" || order.key === "cited" ? order.key : null;
    const columns =
        layout === "desktop"
            ? withoutPage
                ? DESKTOP_WITHOUT_PAGE
                : DESKTOP
            : layout === "tablet"
              ? TABLET
              : byCount
                ? PHONE_BY_COUNT[byCount]
                : PHONE;
    return (
        <AtlasTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            caption="Papers"
            sort={order}
            onSortChange={onOrderChange}
            rowHeight={layout === "desktop" ? ROW_HEIGHT : undefined}
            empty={empty}
        />
    );
}
