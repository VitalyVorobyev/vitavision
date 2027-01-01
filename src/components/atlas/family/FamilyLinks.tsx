// FamilyLinks — the edges that leave a family, by the family they lead to. Each line names the two
// pages it joins.

import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Button, cn, focusRing } from "@vitavision/ui";
import { contentGraph } from "../../../generated/content-graph.ts";
import { edgePhrase } from "../../../lib/atlas/edgeTypes.ts";
import type { FamilyExternalGroup } from "../../../lib/atlas/familyView.ts";
import { familyHref, keepHidden } from "../../../lib/atlas/graphLinks.ts";

/** Lines shown before "All n". */
const SHOWN = 2;

const LINK = cn("rounded-[2px] text-fg no-underline hover:underline", focusRing);

const title = (slug: string) => contentGraph.nodes[slug]?.title ?? slug;

function Group({ group }: { group: FamilyExternalGroup }) {
    const [params] = useSearchParams();
    const [all, setAll] = useState(false);
    const shown = all ? group.links : group.links.slice(0, SHOWN);
    return (
        <li>
            <div className="flex items-baseline gap-2">
                <Link
                    to={keepHidden(familyHref(group.familyId), params)}
                    className={cn(LINK, "min-w-0 flex-1 py-1 text-[14px] font-medium pointer-coarse:py-2.5")}
                >
                    {group.label}
                </Link>
                <span className="font-mono text-[12px] tabular-nums text-fg-muted">{group.count}</span>
            </div>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {shown.map((link) => (
                    <li
                        key={`${link.from} ${link.type} ${link.to}`}
                        className="text-[12.5px] leading-snug text-fg-muted"
                    >
                        <span className="text-fg">{title(link.page)}</span> {edgePhrase(link, link.page)}{" "}
                        <Link to={keepHidden(familyHref(group.familyId, link.other), params)} className={LINK}>
                            {title(link.other)}
                        </Link>
                    </li>
                ))}
            </ul>
            {group.links.length > SHOWN && (
                <Button
                    variant="ghost"
                    size="sm"
                    aria-expanded={all}
                    className="-ml-2.5 mt-0.5 pointer-coarse:h-10"
                    onClick={() => setAll(!all)}
                >
                    {all ? "Fewer" : `All ${group.links.length}`}
                </Button>
            )}
        </li>
    );
}

export function FamilyLinks({ groups }: { groups: FamilyExternalGroup[] }) {
    return (
        <section aria-label="Links to other families">
            <h3 className="mb-2 text-[13px] font-semibold text-fg-muted">Linked families</h3>
            {groups.length === 0 ? (
                <p className="m-0 text-[13px] text-fg-muted">None.</p>
            ) : (
                <ul className="m-0 flex list-none flex-col gap-4 p-0">
                    {groups.map((group) => (
                        <Group key={group.familyId} group={group} />
                    ))}
                </ul>
            )}
        </section>
    );
}
