// FamilyPagePanel — the page selected in the family view: what it is, how it relates to the other
// pages, and the ways to the page itself and to its neighbourhood.

import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { X } from "lucide-react";
import { ButtonLink, Disclosure, IconButton, cn, focusRing } from "@vitavision/ui";
import { contentGraph } from "../../../generated/content-graph.ts";
import { atlasFamilyMap } from "../../../lib/atlas/atlasFamilies.ts";
import { getNeighbors, groupNeighbors, type Neighbor } from "../../../lib/atlas/graphNeighbors.ts";
import { familyHref, focusHref, keepHidden } from "../../../lib/atlas/graphLinks.ts";
import { FocusedEntryPanel } from "../FocusedEntryPanel.tsx";
import { RelationFacts } from "../graph/RelationFacts.tsx";
import { useHiddenTypes } from "../graph/useHiddenTypes.ts";

interface FamilyPagePanelProps {
    slug: string;
    familyId: string;
    onClose: () => void;
}

export function FamilyPagePanel({ slug, familyId, onClose }: FamilyPagePanelProps) {
    const map = atlasFamilyMap();
    const [params] = useSearchParams();
    const hidden = useHiddenTypes();
    const neighbors = useMemo(
        () => groupNeighbors(getNeighbors(slug) ?? [], hidden).flatMap((group) => group.neighbors),
        [slug, hidden],
    );
    const familyOf = (other: string) => map.familyOf(other)?.id;
    const inside = neighbors.filter((n) => familyOf(n.slug) === familyId);
    const outside = neighbors.filter((n) => familyOf(n.slug) !== familyId);

    const facts = (items: Neighbor[], replace: boolean) => (
        <div className="flex flex-col gap-2">
            {items.map((n) => (
                <div key={n.slug}>
                    <RelationFacts links={n.links}>
                        <Link
                            to={keepHidden(familyHref(familyOf(n.slug) ?? familyId, n.slug), params)}
                            replace={replace}
                            className={cn("rounded-[2px] text-fg no-underline hover:underline", focusRing)}
                        >
                            {contentGraph.nodes[n.slug]?.title ?? n.slug}
                        </Link>
                    </RelationFacts>
                </div>
            ))}
        </div>
    );

    return (
        <div className="relative">
            <IconButton
                label="Close"
                icon={<X />}
                size="sm"
                onClick={onClose}
                className="absolute -right-2 -top-2 z-10"
            />
            <FocusedEntryPanel
                slug={slug}
                actions={
                    <ButtonLink asChild className="flex-1">
                        <Link to={keepHidden(focusHref(slug), params)}>Neighbours</Link>
                    </ButtonLink>
                }
            >
                {inside.length > 0 && facts(inside, true)}
                {outside.length > 0 && (
                    <Disclosure
                        summary={<span className="text-[13px] text-fg">Other families</span>}
                        count={outside.length}
                    >
                        {facts(outside, false)}
                    </Disclosure>
                )}
            </FocusedEntryPanel>
        </div>
    );
}
