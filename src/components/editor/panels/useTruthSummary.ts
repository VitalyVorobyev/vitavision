import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { useEditorStore } from "../../../store/editor/useEditorStore";
import { truthSummary } from "../../../lib/camsim/truth";
import type { AlgorithmSummaryEntry } from "../algorithms/types";

/** The last run's error against the ground truth of a simulated image; empty for any other image or run. */
export default function useTruthSummary(): AlgorithmSummaryEntry[] {
    const { simulation, lastAlgorithmResult } = useEditorStore(
        useShallow((s) => ({ simulation: s.simulation, lastAlgorithmResult: s.lastAlgorithmResult })),
    );
    return useMemo(
        () =>
            simulation && lastAlgorithmResult
                ? truthSummary(simulation.truth, lastAlgorithmResult.algorithmId, lastAlgorithmResult.result)
                : [],
        [simulation, lastAlgorithmResult],
    );
}
