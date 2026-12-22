import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";

import { useEditorStore } from "../../../store/editor/useEditorStore";
import { resolveRegion, type ResolvedRegion } from "./region";
import type { AlgorithmDefinition, RegionSpec } from "./types";

/** The drawn region `algorithm` would run on now; `null` when it reads none or nothing drawn will do. */
export function useRunRegion(
    algorithm: AlgorithmDefinition | null,
): { spec: RegionSpec; resolved: ResolvedRegion | null } | null {
    const { features, selectedFeatureId, imageWidth, imageHeight } = useEditorStore(
        useShallow((s) => ({
            features: s.features,
            selectedFeatureId: s.selectedFeatureId,
            imageWidth: s.imageWidth,
            imageHeight: s.imageHeight,
        })),
    );
    const spec = algorithm?.region;
    return useMemo(
        () =>
            spec
                ? {
                      spec,
                      resolved: resolveRegion(spec, features, selectedFeatureId, {
                          width: imageWidth,
                          height: imageHeight,
                      }),
                  }
                : null,
        [spec, features, selectedFeatureId, imageWidth, imageHeight],
    );
}
