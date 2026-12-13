import { type ReactNode, useMemo } from "react";
import { Badge, type Column, type TableSort } from "@vitavision/ui";
import AtlasTable, { Count, RowLink, SubLine, type AtlasTableLayout } from "../../algorithms/AtlasTable.tsx";
import { domainBadges, formatYears, type PeopleOrder, type PeopleRow } from "../../../lib/atlas/peopleDirectory.ts";
import { domainLabel } from "../../../lib/atlas/domainOptions.ts";

const ROW_HEIGHT = 40;

function Domains({ row, domain }: { row: PeopleRow; domain: string }) {
    const { shown, more } = domainBadges(row.domains, domain);
    if (shown.length === 0) return <span className="text-fg-subtle">—</span>;
    return (
        <span className="inline-flex items-center gap-1.5">
            {shown.map((d) => (
                <Badge key={d}>{domainLabel(d)}</Badge>
            ))}
            {more > 0 && (
                <span
                    className="font-mono text-xs text-fg-muted"
                    title={row.domains
                        .filter((d) => !shown.includes(d))
                        .map(domainLabel)
                        .join(", ")}
                >
                    +{more}
                </span>
            )}
        </span>
    );
}

/** Narrow layouts: the name over its domains, one tap target. */
function NameStack({ row, domain }: { row: PeopleRow; domain: string }) {
    const { shown, more } = domainBadges(row.domains, domain);
    return (
        <span className="relative block">
            <RowLink to={`/authors/${row.id}`} stretched className="block">
                {row.name}
            </RowLink>
            {shown.length > 0 && (
                <SubLine>
                    {shown.map(domainLabel).join(" · ")}
                    {more > 0 && ` +${more}`}
                </SubLine>
            )}
        </span>
    );
}

const count = (key: "papers" | "primary" | "pages", header: string, title: string): Column<PeopleRow> => ({
    key,
    header: <span title={title}>{header}</span>,
    numeric: true,
    width: "5.5rem",
    sortable: true,
    firstSort: "descending",
    cell: (r) => <Count value={r[key]} />,
});

const PAPERS = count("papers", "Papers", "Papers in the registry");
const PRIMARY = count("primary", "Primary", "Atlas pages built on one of their papers");
const PAGES = count("pages", "Pages", "Atlas pages citing their papers");

const YEARS: Column<PeopleRow> = {
    key: "years",
    header: "Years",
    width: "7rem",
    sortable: true,
    cell: (r) => <span className="font-mono text-fg-muted">{formatYears(r.firstYear, r.lastYear)}</span>,
};

/** Phone: one count column, the one the table is sorted by (Pages when the sort is on another column). */
const PHONE_COUNT: Record<"papers" | "primary" | "pages", Column<PeopleRow>> = {
    papers: { ...PAPERS, width: "4rem" },
    primary: { ...PRIMARY, width: "4.5rem" },
    pages: { ...PAGES, width: "4rem" },
};

function columnsFor(layout: AtlasTableLayout, domain: string, sortKey: PeopleOrder["key"]): Column<PeopleRow>[] {
    if (layout === "desktop") {
        return [
            {
                key: "name",
                header: "Name",
                sortable: true,
                cell: (r) => <RowLink to={`/authors/${r.id}`}>{r.name}</RowLink>,
            },
            { key: "domains", header: "Domains", width: "22rem", cell: (r) => <Domains row={r} domain={domain} /> },
            YEARS,
            PAPERS,
            PRIMARY,
            PAGES,
        ];
    }
    const name: Column<PeopleRow> = {
        key: "name",
        header: "Name",
        sortable: true,
        cell: (r) => <NameStack row={r} domain={domain} />,
    };
    if (layout === "tablet") return [name, YEARS, PAPERS, PRIMARY, PAGES];
    const count = sortKey === "papers" || sortKey === "primary" ? sortKey : "pages";
    return [name, PHONE_COUNT[count]];
}

interface PeopleTableProps {
    rows: PeopleRow[];
    order: PeopleOrder;
    onOrderChange: (order: TableSort | null) => void;
    /** The Domain filter: a row lists that domain first. */
    domain: string;
    layout: AtlasTableLayout;
    empty: ReactNode;
}

/** The People table over already filtered and sorted rows. */
export default function PeopleTable({ rows, order, onOrderChange, domain, layout, empty }: PeopleTableProps) {
    const columns = useMemo(() => columnsFor(layout, domain, order.key), [layout, domain, order.key]);
    return (
        <AtlasTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            caption="People"
            sort={order}
            onSortChange={onOrderChange}
            rowHeight={layout === "desktop" ? ROW_HEIGHT : undefined}
            empty={empty}
        />
    );
}
