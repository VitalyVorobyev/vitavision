// The rendered rects of the network's overlays (legend, minimap, zoom controls, details card) —
// every child of the viewport except the pannable plane — in screen px relative to the
// viewport. The label solver keeps labels out from under them (BL-038). Re-read whenever an
// overlay mounts, unmounts or changes size.

import { useEffect, useState, type RefObject } from "react";
import type { Box } from "../../../lib/atlas/peopleNetwork.ts";

function sameBoxes(a: readonly Box[], b: readonly Box[]): boolean {
    return a.length === b.length && a.every((box, i) => box.every((v, k) => v === b[i]?.[k]));
}

export function useOverlayRects(
    viewportRef: RefObject<HTMLElement | null>,
    planeRef: RefObject<HTMLElement | null>,
): Box[] {
    const [rects, setRects] = useState<Box[]>([]);

    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport || typeof ResizeObserver === "undefined") return;
        const overlays = () => [...viewport.children].filter((el) => el !== planeRef.current);

        const read = () => {
            const base = viewport.getBoundingClientRect();
            const next = overlays()
                .map((el) => el.getBoundingClientRect())
                .filter((r) => r.width > 0 && r.height > 0)
                .map((r): Box => [
                    Math.floor(r.left - base.left),
                    Math.floor(r.top - base.top),
                    Math.ceil(r.right - base.left),
                    Math.ceil(r.bottom - base.top),
                ]);
            setRects((prev) => (sameBoxes(prev, next) ? prev : next));
        };

        const resize = new ResizeObserver(read);
        const observe = () => {
            resize.disconnect();
            resize.observe(viewport);
            for (const el of overlays()) resize.observe(el);
        };
        const mutation = new MutationObserver(() => {
            observe();
            read();
        });
        mutation.observe(viewport, { childList: true });
        observe();
        read();
        return () => {
            resize.disconnect();
            mutation.disconnect();
        };
    }, [viewportRef, planeRef]);

    return rects;
}
