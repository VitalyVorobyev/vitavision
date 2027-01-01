import { useMemo } from "react";
import { Button, Empty } from "@vitavision/ui";
import { narrativePages } from "../../generated/content-index.ts";
import SeoHead from "../seo/SeoHead.tsx";
import NarrativeCard from "../narratives/NarrativeCard.tsx";
import AtlasViewTabs from "./AtlasViewTabs.tsx";
import { DomainSelect } from "./AtlasTable.tsx";
import { domainOptions } from "../../lib/atlas/domainOptions.ts";
import type { AlgorithmsFilters, AlgorithmsView } from "../../hooks/useAlgorithmsFilters.ts";

interface NarrativesListProps {
    /** A domain key, or `""` for any. */
    domain: string;
    onClear: () => void;
}

/** The published narratives of a domain, newest first. */
function NarrativesList({ domain, onClear }: NarrativesListProps) {
    const entries = useMemo(
        () =>
            narrativePages
                .filter((n) => !domain || n.domains.includes(domain))
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
        [domain],
    );

    if (entries.length === 0) {
        return (
            <Empty action={domain ? <Button onClick={onClear}>Clear</Button> : undefined}>
                {domain ? "No narrative is about this domain." : "No narratives yet."}
            </Empty>
        );
    }

    return (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {entries.map((entry) => (
                <NarrativeCard key={entry.slug} entry={entry} />
            ))}
        </div>
    );
}

const DOMAINS = domainOptions(narrativePages.flatMap((n) => n.domains));

interface AtlasNarrativesViewProps {
    isDesktop: boolean;
    filters: AlgorithmsFilters;
    setView: (view: AlgorithmsView) => void;
    /** Writes filter changes to the URL (`?domain=`). */
    patch: (changes: Partial<AlgorithmsFilters>) => void;
}

/** The Atlas narratives view: the published narratives, by domain. */
export default function AtlasNarrativesView({ isDesktop, filters, setView, patch }: AtlasNarrativesViewProps) {
    const { view, domain } = filters;
    // A domain carried over from another view may have no narrative: it stays in the list all the same.
    const options =
        DOMAINS.some((d) => d.value === domain) || !domain
            ? DOMAINS
            : domainOptions([...DOMAINS.map((d) => d.value), domain]);
    return (
        <div className="flex flex-1 flex-col">
            <SeoHead
                title="Atlas narratives"
                description="Guided walks through the computer vision atlas — long-form essays over a curated constellation of pages and papers."
            />
            <main
                className={`mx-auto flex w-full min-w-0 flex-col gap-4 py-5 ${isDesktop ? "max-w-[1000px] flex-1 px-6" : "max-w-[640px] px-4"}`}
            >
                <div className={isDesktop ? "flex items-baseline justify-between" : "flex flex-col gap-3"}>
                    <h1 className="text-[22px] font-bold -tracking-[0.4px]">Narratives</h1>
                    <AtlasViewTabs view={view} onChange={setView} compact={!isDesktop} />
                </div>
                <DomainSelect
                    value={domain}
                    options={options}
                    onChange={(d) => patch({ domain: d })}
                    className="w-full sm:w-52"
                />
                <NarrativesList domain={domain} onClear={() => patch({ domain: "" })} />
            </main>
        </div>
    );
}
