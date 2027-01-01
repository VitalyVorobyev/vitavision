import { useMemo } from "react";
import { useSearchParams } from "react-router";
import type { EdgeType } from "../../../lib/atlas/edgeTypes.ts";
import { parseHidden, withHidden } from "../../../lib/atlas/graphLinks.ts";

const NO_TYPES: ReadonlySet<EdgeType> = new Set();

/**
 * The edge types switched off in a graph view. They are in the URL (`?hide=`); `defaults` are off
 * when it does not say.
 */
export function useRelationFilter(defaults: ReadonlySet<EdgeType> = NO_TYPES) {
    const [params, setParams] = useSearchParams();
    const hidden = useMemo(() => parseHidden(params, defaults), [params, defaults]);
    const toggle = (type: EdgeType, shown: boolean) => {
        const next = new Set(hidden);
        if (shown) next.delete(type);
        else next.add(type);
        setParams((current) => withHidden(current, next, defaults), { replace: true });
    };
    return { hidden, toggle };
}

export type RelationFilterState = ReturnType<typeof useRelationFilter>;
