// The table and controls shared by the Atlas People and Papers views.

import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { Search } from "lucide-react";
import { Button, Input, Select, Table, type Column, type TableSort } from "@vitavision/ui";

/** Desktop: every column, windowed. Tablet and phone: stacked cells, fewer columns, sliced. */
export type AtlasTableLayout = "desktop" | "tablet" | "phone";

/** Rows per step of the narrow layout's "More" button. */
const SLICE = 50;

/** The windowed header's height in px (its `pt-3` included) plus the panel's two border px. */
const HEADER_HEIGHT = 40;

/** Focus ring for links inside table cells. */
const LINK_FOCUS = "rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal";

interface AtlasTableProps<Row> {
    columns: Column<Row>[];
    rows: Row[];
    rowKey: (row: Row) => string;
    caption: string;
    /** The sort the headers show; the rows arrive already in this order. */
    sort: TableSort | null;
    onSortChange: (sort: TableSort | null) => void;
    /** Desktop: every row this tall, windowed in a panel at most as tall as the viewport allows.
     *  Leave it out for the narrow layout: rows in slices of 50 with a "More" button. */
    rowHeight?: number | undefined;
    /** Shown instead of the table when there are no rows. */
    empty: ReactNode;
}

export default function AtlasTable<Row>({
    columns,
    rows,
    rowKey,
    caption,
    sort,
    onSortChange,
    rowHeight,
    empty,
}: AtlasTableProps<Row>) {
    // The slice starts over whenever the rows (a filter, a sort) change.
    const [slice, setSlice] = useState({ rows, count: SLICE });
    const count = slice.rows === rows ? slice.count : SLICE;

    if (rows.length === 0) return empty;

    const table = (shown: Row[], windowed: boolean) => (
        <Table<Row>
            columns={columns}
            rows={shown}
            rowKey={rowKey}
            caption={caption}
            sort={sort}
            manualSort
            onSortChange={onSortChange}
            windowed={windowed && rowHeight !== undefined ? { rowHeight } : undefined}
            // Windowed: inset from the panel edge, room above the header, and a 4px lead in every
            // cell (which clips its overflow) so a focused link's ring shows whole. Narrow: the same
            // room for the ring at the table's edge, and stacked cells aligned to their first line.
            className={
                windowed
                    ? "pr-4 pl-3 [&_td]:pl-1 [&_th]:pl-1 [&_thead_th]:pt-3"
                    : "-mx-1 w-[calc(100%+0.5rem)] px-1 [&_td]:align-top"
            }
        />
    );

    if (rowHeight !== undefined) {
        // As tall as the rows need, at most the viewport below the controls (never under 20rem).
        const content = HEADER_HEIGHT + rows.length * rowHeight;
        return (
            <div
                className="overflow-hidden rounded-panel border border-line bg-surface"
                style={{ height: `min(max(calc(100dvh - 14rem), 20rem), ${content}px)` }}
            >
                {table(rows, true)}
            </div>
        );
    }

    const shown = rows.slice(0, count);
    return (
        <div className="flex flex-col gap-3">
            {table(shown, false)}
            {shown.length < rows.length && (
                <Button className="self-center" onClick={() => setSlice({ rows, count: count + SLICE })}>
                    More
                </Button>
            )}
        </div>
    );
}

/** A count cell; zero is shown quietly. */
export function Count({ value }: { value: number }) {
    return <span className={value === 0 ? "text-fg-subtle" : undefined}>{value}</span>;
}

/** The row's main link (a name, a title). `stretched` makes it cover its nearest `relative`
 *  ancestor, so a stacked narrow cell is one tap target. */
export function RowLink({
    to,
    title,
    stretched = false,
    className = "",
    children,
}: {
    to: string;
    title?: string | undefined;
    stretched?: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <Link
            to={to}
            title={title}
            className={`font-medium text-fg no-underline hover:underline ${LINK_FOCUS} ${stretched ? "after:absolute after:inset-0" : ""} ${className}`}
        >
            {children}
        </Link>
    );
}

/** A secondary link inside a row (the paper's Atlas page); stays clickable above a stretched `RowLink`. */
export function InlineLink({
    to,
    title,
    className = "",
    children,
}: {
    to: string;
    title?: string | undefined;
    className?: string;
    children: ReactNode;
}) {
    return (
        <Link to={to} title={title} className={`relative z-10 no-underline ${LINK_FOCUS} ${className}`}>
            {children}
        </Link>
    );
}

export function AtlasSearch({
    label,
    value,
    onChange,
    className,
}: {
    /** The input's accessible name. */
    label: string;
    value: string;
    onChange: (value: string) => void;
    className?: string;
}) {
    return (
        <div className={`relative ${className ?? ""}`}>
            <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-fg-subtle"
            />
            <Input
                type="search"
                aria-label={label}
                placeholder="Search"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="pl-8 pointer-coarse:h-10"
            />
        </div>
    );
}

/** The value standing for "any": the Select's `""` would render as an unset placeholder. */
const ANY = "all";

interface FilterSelectProps {
    /** A key of `options`, or `""` for any. */
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    className?: string | undefined;
}

/** A filter with a first entry for "any". */
function FilterSelect({
    label,
    any,
    value,
    options,
    onChange,
    className = "",
}: FilterSelectProps & { label: string; any: string }) {
    return (
        <Select
            aria-label={label}
            className={`pointer-coarse:h-10 [&>span:first-child]:truncate ${className}`}
            value={value || ANY}
            options={[{ value: ANY, label: any }, ...options]}
            onValueChange={(v) => onChange(v === ANY ? "" : v)}
        />
    );
}

export const DomainSelect = (props: FilterSelectProps) => <FilterSelect label="Domain" any="All domains" {...props} />;

export const FamilySelect = (props: FilterSelectProps) => <FilterSelect label="Family" any="All families" {...props} />;

/** One end of a range of years. */
export const YearSelect = ({ end, ...props }: FilterSelectProps & { end: "from" | "to" }) => (
    <FilterSelect
        label={end === "from" ? "From year" : "To year"}
        any={end === "from" ? "From year" : "To year"}
        {...props}
    />
);

/** The narrow-layout byline under a row's main link. */
export function SubLine({ children }: { children: ReactNode }) {
    return <span className="block text-xs text-fg-muted">{children}</span>;
}
