import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router";
import SeoHead from "../seo/SeoHead.tsx";
import AtlasViewTabs from "./AtlasViewTabs.tsx";
import type { AlgorithmsView } from "../../hooks/useAlgorithmsFilters.ts";
import { parseConnect } from "../../lib/atlas/graphLinks.ts";

// Code-split: each graph view ships as its own chunk, loaded when the reader opens it.
const GraphExplorer = lazy(() => import("../atlas/GraphExplorer.tsx"));
const FamilyMap = lazy(() => import("../atlas/family/FamilyMap.tsx"));
const FamilyView = lazy(() => import("../atlas/family/FamilyView.tsx"));
const ConnectionsView = lazy(() => import("../atlas/connections/ConnectionsView.tsx"));

/**
 * The view the URL asks for: the connections, one page with its neighbours (a focus that does not
 * resolve included), one family, or the map of all families.
 */
function GraphBody({ isDesktop }: { isDesktop: boolean }) {
    const [params] = useSearchParams();
    const connect = parseConnect(params);
    const focus = params.get("focus");
    const family = params.get("family");
    if (connect) return <ConnectionsView params={connect} />;
    // key remounts on external ?focus= change so the graph re-centers; internal trail nav never
    // touches ?focus=, so it does not trigger a remount.
    if (focus !== null) return <GraphExplorer key={focus} focusSlug={focus} />;
    if (family !== null) return <FamilyView key={family} familyId={family} wide={isDesktop} />;
    return <FamilyMap wide={isDesktop} />;
}

// Same box as the graph views' own root container, so the Suspense fallback
// doesn't cause a layout jump while the chunk loads.
const GRAPH_BOX_CLASS = "flex flex-col h-[calc(100vh-11rem)] min-h-[460px]";

function GraphFallback() {
    return (
        <div className={`${GRAPH_BOX_CLASS} items-center justify-center text-[13px] text-fg-muted`}>Loading graph…</div>
    );
}

interface AtlasGraphViewProps {
    isDesktop: boolean;
    view: AlgorithmsView;
    setView: (view: AlgorithmsView) => void;
}

/** The Atlas graph-explorer view — full-width, no sidebar/facets. */
export default function AtlasGraphView({ isDesktop, view, setView }: AtlasGraphViewProps) {
    if (isDesktop) {
        return (
            <div className="flex flex-1 flex-col">
                <SeoHead
                    title="Atlas"
                    description="Practical computer vision atlas — algorithms, models, and concepts."
                />
                <main className="flex flex-1 flex-col min-w-0 px-6 py-5">
                    <div className="flex items-baseline justify-between mb-3">
                        <h1 className="text-[22px] font-bold -tracking-[0.4px]">Atlas</h1>
                        <AtlasViewTabs view={view} onChange={setView} />
                    </div>
                    <Suspense fallback={<GraphFallback />}>
                        <GraphBody isDesktop={isDesktop} />
                    </Suspense>
                </main>
            </div>
        );
    }

    // Mobile graph view — render lists in place of the charts
    return (
        <div className="w-full min-w-0 max-w-[640px] mx-auto px-4 py-5">
            <SeoHead title="Atlas" description="Practical computer vision atlas — algorithms, models, and concepts." />

            {/* Title row */}
            <div className="mb-4 flex flex-col gap-3">
                <h1 className="text-[22px] font-bold -tracking-[0.5px]">Atlas</h1>
                <AtlasViewTabs view={view} onChange={setView} compact />
            </div>

            <Suspense fallback={<GraphFallback />}>
                <GraphBody isDesktop={isDesktop} />
            </Suspense>
        </div>
    );
}
