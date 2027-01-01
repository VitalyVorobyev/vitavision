// FamilyPagesByYear — a family on narrow screens: its pages under their year, foundations first.
// Each edge is told once, at the page that comes later in the list.

import { Fragment } from "react";
import { Link, useSearchParams } from "react-router";
import { Network } from "lucide-react";
import { ButtonLink, cn, focusRing } from "@vitavision/ui";
import type { AtlasEdge } from "../../../lib/atlas/atlasEdges.ts";
import { edgeDirection } from "../../../lib/atlas/edgeTypes.ts";
import type { FamilyViewNode } from "../../../lib/atlas/familyView.ts";
import { KIND_ACCENT } from "../../../lib/atlas/graphLayout.ts";
import { focusHref, keepHidden } from "../../../lib/atlas/graphLinks.ts";
import { RelationFacts } from "../graph/RelationFacts.tsx";

interface FamilyPagesByYearProps {
    /** Undated first, then by year. */
    nodes: FamilyViewNode[];
    edges: AtlasEdge[];
}

export function FamilyPagesByYear({ nodes, edges }: FamilyPagesByYearProps) {
    const [params] = useSearchParams();
    const isFoundation = (n: FamilyViewNode) => n.kind === "concept" || n.year === undefined;
    const ordered = [...nodes.filter(isFoundation), ...nodes.filter((n) => !isFoundation(n))];
    const rank = new Map(ordered.map((n, i) => [n.id, i]));
    const titles = new Map(nodes.map((n) => [n.id, n.title]));
    const heading = (n: FamilyViewNode) => (isFoundation(n) ? "Foundations" : String(n.year));

    return (
        <ol aria-label="Pages by year" className="m-0 flex list-none flex-col gap-2 p-0">
            {ordered.map((node, i) => {
                const back = edges.filter(({ from, to }) => {
                    const other = from === node.id ? to : to === node.id ? from : null;
                    return other !== null && rank.get(other)! < i;
                });
                const previous = ordered[i - 1];
                return (
                    <Fragment key={node.id}>
                        {(!previous || heading(previous) !== heading(node)) && (
                            <li className={cn("font-mono text-[13px] font-medium text-fg-muted", i > 0 && "mt-2")}>
                                {heading(node)}
                            </li>
                        )}
                        <li className="relative overflow-hidden rounded-panel border border-line bg-surface py-1 pl-4 pr-1">
                            <span
                                aria-hidden="true"
                                className="absolute inset-y-0 left-0 w-[3px]"
                                style={{ background: KIND_ACCENT[node.kind] }}
                            />
                            <div className="flex items-center gap-1">
                                <Link
                                    to={`/atlas/${node.id}`}
                                    className={cn(
                                        "flex min-h-11 min-w-0 flex-1 items-center rounded-[2px] text-[14px] font-medium leading-snug text-fg no-underline",
                                        focusRing,
                                    )}
                                >
                                    {node.title}
                                </Link>
                                <ButtonLink
                                    asChild
                                    variant="ghost"
                                    icon={<Network />}
                                    className="size-11 shrink-0 justify-center px-0"
                                >
                                    <Link
                                        to={keepHidden(focusHref(node.id), params)}
                                        aria-label={`Neighbours of ${node.title}`}
                                    />
                                </ButtonLink>
                            </div>
                            {back.length > 0 && (
                                <div className="flex flex-col gap-1 pb-2 pr-2">
                                    {back.map((edge) => {
                                        const direction = edgeDirection(edge, node.id);
                                        const other = direction === "out" ? edge.to : edge.from;
                                        return (
                                            <div key={`${edge.type} ${other}`}>
                                                <RelationFacts links={[{ ...edge, direction }]}>
                                                    <span className="text-fg">{titles.get(other)}</span>
                                                </RelationFacts>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </li>
                    </Fragment>
                );
            })}
        </ol>
    );
}
