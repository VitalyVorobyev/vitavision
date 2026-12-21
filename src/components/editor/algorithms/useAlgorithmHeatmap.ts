import { useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";

import { useEditorStore } from "../../../store/editor/useEditorStore";
import { decodeImageUrl } from "../../../lib/wasm/imageDecoder";
import { getLoadedAlgorithm } from "./registry";

/**
 * The heatmap of the last run, for an algorithm that declares one (`AlgorithmDefinition.heatmap`).
 *
 * It is computed on demand: while the heatmap layer is shown, once per run, image and colour map
 * (hiding and showing it again reuses the map). A new run or a new image drops the old map, so the
 * map always matches the run's config and the image on the canvas.
 */
export function useAlgorithmHeatmap() {
    const { lastAlgorithmResult, imageSrc, heatmapColormap, heatmapVisible, setHeatmapData } = useEditorStore(
        useShallow((s) => ({
            lastAlgorithmResult: s.lastAlgorithmResult,
            imageSrc: s.imageSrc,
            heatmapColormap: s.heatmapColormap,
            heatmapVisible: s.heatmapVisible,
            setHeatmapData: s.setHeatmapData,
        })),
    );
    const generate = lastAlgorithmResult
        ? getLoadedAlgorithm(lastAlgorithmResult.algorithmId)?.heatmap?.generate
        : undefined;
    /** What the map in the store was made for. */
    const madeFor = useRef<{ result: unknown; imageSrc: string; colormap: string } | null>(null);

    useEffect(() => {
        madeFor.current = null;
        setHeatmapData(null);
    }, [lastAlgorithmResult, imageSrc, setHeatmapData]);

    useEffect(() => {
        if (!heatmapVisible || !generate || !lastAlgorithmResult || !imageSrc) return;
        const key = { result: lastAlgorithmResult.result, imageSrc, colormap: heatmapColormap };
        const made = madeFor.current;
        if (made && made.result === key.result && made.imageSrc === key.imageSrc && made.colormap === key.colormap) {
            return;
        }

        let cancelled = false;
        void (async () => {
            try {
                const { pixels, width, height } = await decodeImageUrl(imageSrc);
                if (cancelled) return;
                const map = await generate({
                    pixels,
                    width,
                    height,
                    result: lastAlgorithmResult.result,
                    colormap: heatmapColormap,
                });
                if (cancelled) return;
                madeFor.current = key;
                setHeatmapData(map);
            } catch {
                if (!cancelled) setHeatmapData(null);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [heatmapVisible, generate, lastAlgorithmResult, imageSrc, heatmapColormap, setHeatmapData]);
}
