import { useEffect, useReducer } from "react";

import { getLoadedAlgorithm, loadAlgorithm } from "./registry";
import type { AlgorithmDefinition } from "./types";

/**
 * The definition of an algorithm, or `null` while its chunk is loading. Read from the registry's
 * cache on every render, so it always belongs to `id` and never to an earlier selection.
 */
export function useLoadedAlgorithm(id: string): AlgorithmDefinition | null {
    const [, bumpLoadTick] = useReducer((tick: number) => tick + 1, 0);
    useEffect(() => {
        let cancelled = false;
        void loadAlgorithm(id).then(() => {
            if (!cancelled) bumpLoadTick();
        });
        return () => {
            cancelled = true;
        };
    }, [id]);
    return getLoadedAlgorithm(id);
}
