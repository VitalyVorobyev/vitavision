// ConnectionsView — how two pages, two papers or two people are connected
// (`?connect=pages|papers|people&from=&to=`): the two ends and up to three chains between them.

import { useMemo } from "react";
import { useNavigate } from "react-router";
import { ArrowUpDown } from "lucide-react";
import { IconButton, SegmentedControl, SkeletonRows } from "@vitavision/ui";
import { connectHref, type ConnectKind, type ConnectParams } from "../../../lib/atlas/graphLinks.ts";
import { MapLink } from "../graph/GraphBar.tsx";
import { EndPicker } from "./EndPicker.tsx";
import { PathChain } from "./PathChain.tsx";
import { pagesSource, usePapersSource, usePeopleSource, type ConnectSource } from "./useConnectSource.tsx";

const KINDS: { value: ConnectKind; label: string }[] = [
    { value: "pages", label: "Pages" },
    { value: "papers", label: "Papers" },
    { value: "people", label: "People" },
];

function Result({ source, from, to }: { source: ConnectSource; from: string; to: string }) {
    const connection = useMemo(() => source.find(from, to), [source, from, to]);
    const a = source.stop(from);
    const b = source.stop(to);
    if (connection.status === "ok") {
        return (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] items-start gap-4">
                {connection.chains.map((chain, i) => (
                    <PathChain key={chain.stops.map((s) => s.id).join(" ")} chain={chain} label={`Path ${i + 1}`} />
                ))}
            </div>
        );
    }
    // An unknown end is named at its own field.
    if (connection.status === "unknown" || !a || !b) return null;
    return (
        <p role="status" className="m-0 text-[14px] text-fg-muted">
            {connection.status === "same"
                ? `Both ends are the same ${source.noun}.`
                : `No ${source.links} connect ${a.title} and ${b.title}.`}
        </p>
    );
}

function Connections({ source, params }: { source: ConnectSource; params: ConnectParams }) {
    const navigate = useNavigate();
    const { kind, from, to } = params;
    const go = (ends: { from: string; to: string }) => void navigate(connectHref({ kind, ...ends }));

    if (source.status === "loading") return <SkeletonRows rows={4} />;
    if (source.status === "error") {
        return <p className="m-0 text-[14px] text-fg-muted">The index did not load.</p>;
    }
    return (
        <>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <div className="col-start-1 row-start-1">
                    <EndPicker label="From" value={from} source={source} onChange={(id) => go({ from: id, to })} />
                </div>
                <IconButton
                    label="Swap"
                    icon={<ArrowUpDown className="lg:rotate-90" />}
                    disabled={!from && !to}
                    className="col-start-2 row-span-2 row-start-1 lg:row-span-1"
                    onClick={() => go({ from: to, to: from })}
                />
                <div className="col-start-1 row-start-2 lg:col-start-3 lg:row-start-1">
                    <EndPicker label="To" value={to} source={source} onChange={(id) => go({ from, to: id })} />
                </div>
            </div>
            {from && to && <Result source={source} from={from} to={to} />}
        </>
    );
}

function PapersConnections({ params }: { params: ConnectParams }) {
    return <Connections source={usePapersSource()} params={params} />;
}

function PeopleConnections({ params }: { params: ConnectParams }) {
    return <Connections source={usePeopleSource()} params={params} />;
}

export default function ConnectionsView({ params }: { params: ConnectParams }) {
    const navigate = useNavigate();
    return (
        <section aria-label="Connections" className="flex flex-col">
            <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 lg:border-y lg:border-line lg:bg-surface lg:px-4 lg:py-1.5">
                <MapLink />
                <h2 className="m-0 mr-auto text-[16px] font-semibold text-fg">Connections</h2>
                <SegmentedControl
                    aria-label="Between"
                    size="md"
                    className="pointer-coarse:h-11.5"
                    value={params.kind}
                    options={KINDS}
                    onValueChange={(kind) => void navigate(connectHref({ kind: kind as ConnectKind }))}
                />
            </div>
            <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-6 py-6">
                {params.kind === "pages" && <Connections source={pagesSource} params={params} />}
                {params.kind === "papers" && <PapersConnections params={params} />}
                {params.kind === "people" && <PeopleConnections params={params} />}
            </div>
        </section>
    );
}
