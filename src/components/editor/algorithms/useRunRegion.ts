import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import type { RunRegion } from "../../../lib/types";
import { useEditorStore } from "../../../store/editor/useEditorStore";
import { resolveRegion } from "./region";
import type { AlgorithmDefinition, RegionSpec } from "./types";

/** What `algorithm` would run on now (`null` while nothing drawn will do); `null` when it reads no region. */
export function useRunRegion(
    algorithm: AlgorithmDefinition | null,
): { spec: RegionSpec; resolved: RunRegion | null } | null {
    const spec = algorithm?.region;
    const { drawn, width, height } = useEditorStore(
        useShallow((s) => ({
            drawn: algorithm ? (s.regions[algorithm.id] ?? null) : null,
            width: s.imageWidth,
            height: s.imageHeight,
        })),
    );
    return useMemo(
        () => (spec ? { spec, resolved: drawn && resolveRegion(drawn, { width, height }) } : null),
        [spec, drawn, width, height],
    );
}
