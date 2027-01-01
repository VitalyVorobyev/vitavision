import { useMemo } from "react";
import { useSearchParams } from "react-router";
import type { EdgeType } from "../../../lib/atlas/edgeTypes.ts";
import { parseHidden } from "../../../lib/atlas/graphLinks.ts";

/** The edge types switched off in the URL (`?hide=`). */
export function useHiddenTypes(): ReadonlySet<EdgeType> {
    const [params] = useSearchParams();
    return useMemo(() => parseHidden(params), [params]);
}
