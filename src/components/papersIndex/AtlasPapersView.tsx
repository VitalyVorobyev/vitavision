import { use, useMemo } from "react";
import { Button, Empty, SegmentedControl, SkeletonRows } from "@vitavision/ui";
import SeoHead from "../seo/SeoHead.tsx";
import AtlasViewTabs from "../algorithms/AtlasViewTabs.tsx";
import { AtlasSearch, DomainSelect } from "../algorithms/AtlasTable.tsx";
import PapersTable from "./PapersTable.tsx";
import { PapersContext } from "../../lib/atlas/papersContext.ts";
import { useScholarlyIndex } from "../../lib/atlas/useScholarlyIndex.ts";
import {
    PAPER_SORT_KEYS,
    buildPaperRows,
    filterPaperRows,
    paperDomainOptions,
    papersDefaultOrder,
    sortPaperRows,
    type PapersFilter,
} from "../../lib/atlas/papersDirectory.ts";
import { formatOrder, parseOrder } from "../../lib/atlas/tableOrder.ts";
import useMediaQuery from "../../hooks/useMediaQuery.ts";
import type { AlgorithmsFilters, AlgorithmsView } from "../../hooks/useAlgorithmsFilters.ts";

const PAGE_OPTIONS: { value: PapersFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "has-page", label: "With page" },
    { value: "no-page", label: "Without page" },
];

interface AtlasPapersViewProps {
    isDesktop: boolean;
    filters: AlgorithmsFilters;
    setView: (view: AlgorithmsView) => void;
    /** Writes filter changes to the URL (`?q=`, `?domain=`, `?page=`, `?order=`). */
    patch: (changes: Partial<AlgorithmsFilters>) => void;
}

/** The Atlas Papers view: one flat, sortable, filterable table of every registry paper. */
export default function AtlasPapersView({ isDesktop, filters, setView, patch }: AtlasPapersViewProps) {
    const papersById = use(PapersContext);
    const { index: scholarly, status } = useScholarlyIndex();
    const tablet = useMediaQuery("(min-width: 640px)", true);

    const { query, domain, pageFilter } = filters;
    const defaultOrder = papersDefaultOrder(pageFilter);
    const order = useMemo(() => parseOrder(filters.order, PAPER_SORT_KEYS), [filters.order]);

    const rows = useMemo(() => buildPaperRows(papersById, scholarly ?? undefined), [papersById, scholarly]);
    const domainOptions = useMemo(() => paperDomainOptions(rows), [rows]);
    const visible = useMemo(
        () => sortPaperRows(filterPaperRows(rows, { query, domain, page: pageFilter }), order, pageFilter),
        [rows, query, domain, pageFilter, order],
    );

    const containerClass = isDesktop ? "flex-1 px-6 py-5" : "px-4 py-5";

    return (
        <div className="flex flex-1 flex-col">
            <SeoHead title="Papers" description="Every paper the VitaVision computer vision atlas is built on." />
            <main className={`mx-auto flex w-full min-w-0 max-w-[1180px] flex-col gap-4 ${containerClass}`}>
                <div className={isDesktop ? "flex items-end justify-between gap-4" : "flex flex-col gap-3"}>
                    <h1 className="text-[28px] sm:text-[34px] font-bold -tracking-[0.5px]">Atlas</h1>
                    <AtlasViewTabs view={filters.view} onChange={setView} compact={!isDesktop} />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <AtlasSearch
                        label="Search papers"
                        value={query}
                        onChange={(q) => patch({ query: q })}
                        className="w-full sm:w-64"
                    />
                    <DomainSelect
                        value={domain}
                        options={domainOptions}
                        onChange={(d) => patch({ domain: d })}
                        className="min-w-0 flex-1 sm:w-44 sm:flex-none"
                    />
                    <SegmentedControl
                        aria-label="Atlas page"
                        size="md"
                        className="w-full sm:w-fit [&>label]:flex-1 [&>label]:justify-center sm:[&>label]:flex-none"
                        value={pageFilter}
                        options={PAGE_OPTIONS}
                        onValueChange={(v) => patch({ pageFilter: v as PapersFilter })}
                    />
                </div>

                {status === "error" ? (
                    <Empty>Couldn&apos;t load.</Empty>
                ) : status !== "ready" ? (
                    <SkeletonRows rows={8} />
                ) : (
                    <PapersTable
                        rows={visible}
                        order={order ?? defaultOrder}
                        onOrderChange={(sort) => patch({ order: formatOrder(sort, defaultOrder) })}
                        layout={isDesktop ? "desktop" : tablet ? "tablet" : "phone"}
                        withoutPage={pageFilter === "no-page"}
                        empty={
                            <Empty
                                action={
                                    <Button onClick={() => patch({ query: "", domain: "", pageFilter: "all" })}>
                                        Clear
                                    </Button>
                                }
                            >
                                No matches
                            </Empty>
                        }
                    />
                )}
            </main>
        </div>
    );
}
