import type { MouseEvent, ReactNode, SyntheticEvent } from "react";
import { X } from "lucide-react";
import { Badge, Checkbox, cn, IconButton, Table, type Column } from "@vitavision/ui";

import type { CalibrationReport, ViewReport } from "../../lib/calibration/report";
import { pointsOf, type CalibrationView } from "../../lib/calibration/session";
import Thumbnail from "./Thumbnail";
import { px, reasonText } from "./text";

/** What a photo's row says under its name; nothing for one that is simply in use. */
function StatusLine({ view, result }: { view: CalibrationView; result: ViewReport | undefined }) {
    switch (view.status) {
        case "queued":
            return <span className="text-fg-muted">Queued</span>;
        case "detecting":
            return <span className="text-signal">Detecting…</span>;
        case "excluded":
            return <span className="text-fg-muted">Excluded</span>;
        case "unusable":
            return <span className="text-defect">{view.reason && reasonText(view.reason)}</span>;
        case "detected":
            return result?.outlier ? <Badge tone="warning">Outlier</Badge> : null;
    }
}

const stop = (event: SyntheticEvent) => event.stopPropagation();

/** Holds a control inside a selectable row: its clicks and keys are not the row's. */
function RowControl({ children }: { children: ReactNode }) {
    return (
        <div role="presentation" onClick={stop} onKeyDown={stop}>
            {children}
        </div>
    );
}

interface PhotoTableProps {
    views: CalibrationView[];
    report: CalibrationReport | null;
    selectedId: string | null;
    /** The report's numbers no longer belong to the photos as they are. */
    outdated: boolean;
    /** Arrow keys select the row they reach; otherwise only a click, Enter or Space does. */
    selectionFollowsFocus: boolean;
    onSelect: (id: string) => void;
    onExclude: (id: string, excluded: boolean) => void;
    onRemove: (id: string) => void;
}

/** Remove a photo, and keep the focus in the list: on the row that takes its place, or the one before. */
function removeRow(event: MouseEvent<HTMLButtonElement>, remove: () => void): void {
    const row = event.currentTarget.closest("tr");
    const neighbour = row?.nextElementSibling ?? row?.previousElementSibling;
    remove();
    if (neighbour instanceof HTMLElement) neighbour.focus();
}

const columnsFor = (
    results: ReadonlyMap<string, ViewReport>,
    outdated: boolean,
    onExclude: PhotoTableProps["onExclude"],
    onRemove: PhotoTableProps["onRemove"],
): Column<CalibrationView>[] => [
    {
        key: "include",
        header: <span className="sr-only">Include</span>,
        width: "1.75rem",
        cell: (view) => (
            <RowControl>
                {/* The label widens the box's target to the row's height. */}
                <label className="grid h-11 cursor-pointer place-items-center">
                    <Checkbox
                        aria-label={`Include ${view.name}`}
                        checked={!view.excluded && view.status !== "unusable"}
                        disabled={view.status === "unusable"}
                        onCheckedChange={(included) => onExclude(view.id, !included)}
                    />
                </label>
            </RowControl>
        ),
    },
    {
        key: "photo",
        header: "Photo",
        cell: (view) => (
            <div className="flex items-center gap-2">
                <Thumbnail src={view.src} />
                <div className="min-w-0 flex-1 text-xs leading-snug">
                    <div className="line-clamp-2 wrap-anywhere" title={view.name}>
                        {view.name}
                    </div>
                    <div className="line-clamp-2 break-words">
                        <StatusLine view={view} result={results.get(view.id)} />
                    </div>
                </div>
            </div>
        ),
    },
    {
        key: "points",
        header: "Points",
        numeric: true,
        width: "3rem",
        cell: (view) => (view.detection.state === "done" ? pointsOf(view).length : ""),
    },
    {
        key: "rms",
        header: "RMS",
        numeric: true,
        width: "3.5rem",
        firstSort: "descending",
        sortValue: (view) => view.rmsPx,
        cell: (view) =>
            view.rmsPx === null ? "" : <span className={cn(outdated && "opacity-60")}>{px(view.rmsPx)}</span>,
    },
    {
        key: "remove",
        header: <span className="sr-only">Remove</span>,
        width: "1.75rem",
        cell: (view) => (
            <RowControl>
                <IconButton
                    label={`Remove ${view.name}`}
                    icon={<X />}
                    className="text-fg-subtle pointer-coarse:h-11 [&_svg]:size-3.5"
                    onClick={(event) => removeRow(event, () => onRemove(view.id))}
                />
            </RowControl>
        ),
    },
];

export default function PhotoTable({
    views,
    report,
    selectedId,
    outdated,
    selectionFollowsFocus,
    onSelect,
    onExclude,
    onRemove,
}: PhotoTableProps) {
    const columns = columnsFor(new Map(report?.views.map((v) => [v.id, v])), outdated, onExclude, onRemove);
    return (
        <Table
            caption="Photos"
            className="[&_table]:table-fixed"
            columns={columns}
            rows={views}
            rowKey={(view) => view.id}
            isRowActive={(view) => view.id === selectedId}
            onRowClick={(view) => onSelect(view.id)}
            selectionFollowsFocus={selectionFollowsFocus}
        />
    );
}
