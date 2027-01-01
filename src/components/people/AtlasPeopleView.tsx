import { lazy, Suspense, use, useMemo } from "react";
import { Button, Empty, SegmentedControl, Select, Skeleton, SkeletonRows } from "@vitavision/ui";
import SeoHead from "../seo/SeoHead.tsx";
import AtlasViewTabs from "../algorithms/AtlasViewTabs.tsx";
import { AtlasSearch, DomainSelect, FamilySelect } from "../algorithms/AtlasTable.tsx";
import PeopleTable from "./directory/PeopleTable.tsx";
import { useScholarlyIndex } from "../../lib/atlas/useScholarlyIndex.ts";
import { useAuthorsIndex } from "../../lib/atlas/useAuthorsIndex.ts";
import { PapersContext } from "../../lib/atlas/papersContext.ts";
import {
    PEOPLE_DEFAULT_ORDER,
    PEOPLE_SORT_KEYS,
    buildPeopleRows,
    filterPeopleRows,
    peopleDomainOptions,
    sortPeopleRows,
} from "../../lib/atlas/peopleDirectory.ts";
import { ERA_OPTIONS, type Era } from "../../lib/atlas/peopleNetwork.ts";
import { familyOptions } from "../../lib/atlas/paperFamilies.ts";
import { formatOrder, parseOrder } from "../../lib/atlas/tableOrder.ts";
import useMediaQuery from "../../hooks/useMediaQuery.ts";
import type { AlgorithmsFilters, AlgorithmsView, PeopleMode } from "../../hooks/useAlgorithmsFilters.ts";

// Code-split: the co-author network (force layout + canvas/SVG rendering) is
// only needed when the reader picks Network mode.
const PeopleNetwork = lazy(() => import("./network/PeopleNetwork.tsx"));

const MODE_OPTIONS: { value: PeopleMode; label: string }[] = [
    { value: "directory", label: "Directory" },
    { value: "network", label: "Network" },
];

interface AtlasPeopleViewProps {
    isDesktop: boolean;
    filters: AlgorithmsFilters;
    setView: (view: AlgorithmsView) => void;
    /** Writes filter changes to the URL (`?q=`, `?domain=`, `?family=`, `?era=`, `?order=`, `?mode=`, `?person=`). */
    patch: (changes: Partial<AlgorithmsFilters>) => void;
}

/** The Atlas People view: one flat, sortable, filterable table — or, in Network mode, the
 *  co-author graph under the same Domain, Family and Era filters. */
export default function AtlasPeopleView({ isDesktop, filters, setView, patch }: AtlasPeopleViewProps) {
    const { index: scholarly, status } = useScholarlyIndex();
    const authorsIndex = useAuthorsIndex();
    const papersById = use(PapersContext);
    const tablet = useMediaQuery("(min-width: 640px)", true);

    const { query, domain, family, era, mode, person } = filters;
    const order = useMemo(() => parseOrder(filters.order, PEOPLE_SORT_KEYS) ?? PEOPLE_DEFAULT_ORDER, [filters.order]);

    const rows = useMemo(
        () => (scholarly ? buildPeopleRows(scholarly, authorsIndex, papersById) : []),
        [scholarly, authorsIndex, papersById],
    );
    const domainOptions = useMemo(() => peopleDomainOptions(rows), [rows]);
    const families = useMemo(() => familyOptions(rows, domain, family), [rows, domain, family]);
    const visible = useMemo(
        () => sortPeopleRows(filterPeopleRows(rows, { query, domain, family, era }), order),
        [rows, query, domain, family, era, order],
    );

    const directory = mode === "directory";
    const containerClass = isDesktop ? "flex-1 px-6 py-5" : "px-4 py-5";

    return (
        <div className="flex flex-1 flex-col">
            <SeoHead
                title="People"
                description="Every researcher behind the papers the VitaVision computer vision atlas is built on."
            />
            <main className={`mx-auto flex w-full min-w-0 max-w-[1180px] flex-col gap-4 ${containerClass}`}>
                <div className={isDesktop ? "flex items-end justify-between gap-4" : "flex flex-col gap-3"}>
                    <h1 className="text-[28px] sm:text-[34px] font-bold -tracking-[0.5px]">Atlas</h1>
                    <AtlasViewTabs view={filters.view} onChange={setView} compact={!isDesktop} />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {directory && (
                        <AtlasSearch
                            label="Search people"
                            value={query}
                            onChange={(q) => patch({ query: q })}
                            className="w-full sm:w-56"
                        />
                    )}
                    <DomainSelect
                        value={domain}
                        options={domainOptions}
                        onChange={(d) => patch({ domain: d })}
                        className="min-w-0 flex-1 sm:w-44 sm:flex-none"
                    />
                    <FamilySelect
                        value={family}
                        options={families}
                        onChange={(f) => patch({ family: f })}
                        className="min-w-0 flex-1 sm:w-52 sm:flex-none"
                    />
                    <Select
                        aria-label="Era"
                        className="w-full sm:w-36 pointer-coarse:h-10"
                        value={era}
                        options={ERA_OPTIONS}
                        onValueChange={(v) => patch({ era: v as Era })}
                    />
                    <SegmentedControl
                        aria-label="People view"
                        size="md"
                        className="w-full sm:ml-auto sm:w-fit pointer-coarse:h-11.5 [&>label]:flex-1 [&>label]:justify-center sm:[&>label]:flex-none"
                        value={mode}
                        options={MODE_OPTIONS}
                        onValueChange={(v) => patch({ mode: v as PeopleMode })}
                    />
                </div>

                {directory ? (
                    status === "error" ? (
                        <Empty>Couldn&apos;t load.</Empty>
                    ) : status !== "ready" ? (
                        <SkeletonRows rows={8} />
                    ) : (
                        <PeopleTable
                            rows={visible}
                            order={order}
                            onOrderChange={(sort) => patch({ order: formatOrder(sort, PEOPLE_DEFAULT_ORDER) })}
                            domain={domain}
                            layout={isDesktop ? "desktop" : tablet ? "tablet" : "phone"}
                            empty={
                                <Empty
                                    action={
                                        <Button
                                            onClick={() => patch({ query: "", domain: "", family: "", era: "all" })}
                                        >
                                            Clear
                                        </Button>
                                    }
                                >
                                    Nobody matches these filters.
                                </Empty>
                            }
                        />
                    )
                ) : (
                    <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
                        <PeopleNetwork
                            focusId={person}
                            onFocusChange={(id) => patch({ person: id })}
                            era={era}
                            domain={domain}
                            family={family}
                        />
                    </Suspense>
                )}
            </main>
        </div>
    );
}
