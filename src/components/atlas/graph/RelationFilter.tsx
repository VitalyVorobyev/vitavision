// RelationFilter — the legend of a graph view that is also its filter: one chip per edge type in
// the view, with its line. The types switched off are in the URL (`?hide=`).

import { useSearchParams } from "react-router";
import { ToggleChip, cn } from "@vitavision/ui";
import { EDGE_TYPES, EDGE_TYPE_ORDER, type EdgeType } from "../../../lib/atlas/edgeTypes.ts";
import { withHidden } from "../../../lib/atlas/graphLinks.ts";
import { RelationSample } from "./RelationLine.tsx";
import { useHiddenTypes } from "./useHiddenTypes.ts";

export interface RelationFilterProps {
    /** Types with at least one edge in the view, hidden ones included. */
    types: ReadonlySet<EdgeType>;
    className?: string;
}

export function RelationFilter({ types, className }: RelationFilterProps) {
    const [, setParams] = useSearchParams();
    const hidden = useHiddenTypes();
    const present = EDGE_TYPE_ORDER.filter((type) => types.has(type));
    if (present.length === 0) return null;

    const toggle = (type: EdgeType, shown: boolean) => {
        const next = new Set(hidden);
        if (shown) next.delete(type);
        else next.add(type);
        setParams((params) => withHidden(params, next), { replace: true });
    };

    return (
        <div role="group" aria-label="Relations" className={cn("flex flex-wrap gap-1.5", className)}>
            {present.map((type) => {
                const shown = !hidden.has(type);
                return (
                    <ToggleChip
                        key={type}
                        checked={shown}
                        onCheckedChange={(checked) => toggle(type, checked)}
                        className="pointer-coarse:h-10"
                    >
                        <span className={shown ? undefined : "opacity-40"}>
                            <RelationSample type={type} flipped={EDGE_TYPES[type].line.headAt === "from"} />
                        </span>
                        {EDGE_TYPES[type].label}
                    </ToggleChip>
                );
            })}
        </div>
    );
}
