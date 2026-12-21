// Measures network labels in the font they render in, so the label solver works with the real
// text widths (BL-038). Until the webfont has loaded — and where there is no canvas (tests) —
// it returns the solver's conservative estimate.

import { useEffect, useState, type RefObject } from "react";
import { estimateTextWidth, labelWeight, type MeasureText } from "../../../lib/atlas/peopleNetwork.ts";

export function useLabelMeasure(fontSource: RefObject<HTMLElement | null>): MeasureText {
    const [measure, setMeasure] = useState<MeasureText>(() => estimateTextWidth);

    useEffect(() => {
        const ctx = typeof document.fonts === "undefined" ? null : document.createElement("canvas").getContext("2d");
        if (!ctx) return;
        const family = getComputedStyle(fontSource.current ?? document.body).fontFamily;
        let cancelled = false;
        // Load both label weights first: a weight nothing on the page has used yet is not
        // loaded, and measuring it would measure the fallback font.
        void Promise.all([
            document.fonts.load(`${labelWeight(true)} 14px ${family}`),
            document.fonts.load(`${labelWeight(false)} 12px ${family}`),
        ])
            .catch(() => undefined)
            .then(() => {
                if (cancelled) return;
                const cache = new Map<string, number>();
                setMeasure(() => (text: string, fontSize: number, weight: number) => {
                    const key = `${weight} ${fontSize} ${text}`;
                    let width = cache.get(key);
                    if (width === undefined) {
                        ctx.font = `${weight} ${fontSize}px ${family}`;
                        width = ctx.measureText(text).width;
                        cache.set(key, width);
                    }
                    return width;
                });
            });
        return () => {
            cancelled = true;
        };
    }, [fontSource]);

    return measure;
}
