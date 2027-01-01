// FamilyView — one method family (`?family=`): its pages on a time axis with the typed edges
// between them, and its links to other families. Narrow screens get the pages listed by year.

import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { Empty } from "@vitavision/ui";
import { atlasFamilyMap } from "../../../lib/atlas/atlasFamilies.ts";
import type { EdgeType } from "../../../lib/atlas/edgeTypes.ts";
import type { FamilyView as FamilyData } from "../../../lib/atlas/familyView.ts";
import { ConnectLink } from "../graph/ConnectLink.tsx";
import { GraphBar, MapLink } from "../graph/GraphBar.tsx";
import { RelationFilter } from "../graph/RelationFilter.tsx";
import { useRelationFilter } from "../graph/useRelationFilter.ts";
import { FamilyLinks } from "./FamilyLinks.tsx";
import { FamilyPagePanel } from "./FamilyPagePanel.tsx";
import { FamilyPagesByYear } from "./FamilyPagesByYear.tsx";
import { FamilyTimeline } from "./FamilyTimeline.tsx";
import { countLabel } from "./counts.ts";

const PREREQUISITES: ReadonlySet<EdgeType> = new Set(["prerequisite"]);

/**
 * The view tells how the methods followed from each other, which prerequisites do not; they are off
 * at the start unless the family has nothing else.
 */
const hiddenAtStart = (view: FamilyData | null) =>
    view?.edges.some((edge) => edge.type !== "prerequisite") ? PREREQUISITES : undefined;

export default function FamilyView({ familyId, wide }: { familyId: string; wide: boolean }) {
    const map = atlasFamilyMap();
    const view = useMemo(() => map.view(familyId), [map, familyId]);
    const filter = useRelationFilter(hiddenAtStart(view));
    const [params, setParams] = useSearchParams();

    if (!view) {
        return (
            <div className="flex flex-col items-start gap-3">
                <MapLink />
                <Empty>No family “{familyId}”.</Empty>
            </div>
        );
    }

    const types = new Set(view.edges.map((edge) => edge.type));
    const shown = view.edges.filter((edge) => !filter.hidden.has(edge.type));
    const asked = params.get("select");
    const selected = view.nodes.some((n) => n.id === asked) ? asked : null;
    const select = (slug: string | null) =>
        setParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                if (slug === null) next.delete("select");
                else next.set("select", slug);
                return next;
            },
            { replace: true },
        );

    const title = (
        <>
            <h2 className="m-0 text-[16px] font-semibold leading-tight text-fg">{view.label}</h2>
            <span className="shrink-0 font-mono text-[12px] text-fg-muted">
                {countLabel(view.nodes.length, "page")}
            </span>
        </>
    );

    if (!wide) {
        return (
            <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                    <MapLink />
                    <ConnectLink kind="pages" size="sm" />
                </div>
                <div className="flex items-baseline gap-3">{title}</div>
                <RelationFilter filter={filter} types={types} />
                <FamilyPagesByYear nodes={view.nodes} edges={shown} />
                <FamilyLinks groups={view.external} />
            </div>
        );
    }

    return (
        <div className="flex h-[calc(100vh-11rem)] min-h-[460px] flex-col">
            <GraphBar connectFrom={selected ?? undefined}>
                <MapLink />
                <span aria-hidden="true" className="h-4 w-px shrink-0 bg-line" />
                {title}
            </GraphBar>
            <div className="flex min-h-0 flex-1">
                <div className="flex min-w-0 flex-1 flex-col">
                    <FamilyTimeline
                        label={`${view.label} by year`}
                        nodes={view.nodes}
                        edges={shown}
                        hiddenEdges={view.edges.filter((edge) => filter.hidden.has(edge.type))}
                        selected={selected}
                        onSelect={select}
                    />
                    <RelationFilter
                        filter={filter}
                        types={types}
                        className="border-t border-line bg-surface px-4 py-2.5"
                    />
                </div>
                <aside
                    aria-label={selected === null ? "Linked families" : "Selected page"}
                    className="w-[300px] shrink-0 overflow-y-auto border-l border-line bg-surface p-5"
                >
                    {selected === null ? (
                        <FamilyLinks groups={view.external} />
                    ) : (
                        <FamilyPagePanel slug={selected} familyId={view.id} onClose={() => select(null)} />
                    )}
                </aside>
            </div>
        </div>
    );
}
