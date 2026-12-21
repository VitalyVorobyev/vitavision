import { Link } from "react-router";
import type { RelationDisplayResult } from "../../../lib/atlas/relationDisplay.ts";
import { SECTION_ORDER } from "../../../lib/atlas/relationDisplay.ts";
import BlockSection from "./BlockSection.tsx";
import TypedBucket from "./TypedBucket.tsx";
import SupersededBy from "./SupersededBy.tsx";
import type { ResolvedLink } from "./RelationshipSidebar.tsx";

interface RelationshipBlockProps {
    result: RelationDisplayResult;
    supersededBy?: string | undefined;
    libraries: ResolvedLink[];
}

export default function RelationshipBlock({ result, supersededBy, libraries }: RelationshipBlockProps) {
    if (!result.hasGraphContent && !result.hasSuccessor && libraries.length === 0) return null;

    return (
        <section className="mt-12 pt-6 border-t border-line space-y-5">
            {result.hasSuccessor && <SupersededBy successor={supersededBy!} variant="block" />}
            <BlockSection heading="Prerequisites" slugs={result.prerequisites} />
            {SECTION_ORDER.map((label) => {
                const items = result.grouped.get(label) ?? [];
                if (items.length === 0) return null;
                return <TypedBucket key={label} heading={label} items={items} />;
            })}
            <BlockSection heading="Used by" slugs={result.usedBy} />
            <BlockSection heading="Failure modes" slugs={result.failureModes} />
            <BlockSection heading="Affects" slugs={result.affects} />
            {libraries.length > 0 && (
                <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-muted mb-2">Libraries</h3>
                    <div className="flex flex-wrap gap-2">
                        {libraries.map((lab) => (
                            <Link
                                key={lab.slug}
                                to={lab.href}
                                className="inline-flex items-center rounded border border-line bg-raised px-2.5 py-1 text-xs font-medium text-fg transition-colors hover:border-fg/30"
                            >
                                {lab.title}
                            </Link>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
