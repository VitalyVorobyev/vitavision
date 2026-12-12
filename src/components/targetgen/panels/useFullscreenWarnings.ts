import { useMemo, useSyncExternalStore } from "react";
import { fullscreenWarnings } from "../screenTarget";

/** `devicePixelRatio:screen.width:screen.height` — a string so the store snapshot is stable between reads. */
function readDisplay(): string {
    return `${window.devicePixelRatio}:${window.screen.width}:${window.screen.height}`;
}

function subscribe(onChange: () => void): () => void {
    // Browser zoom and moving the window to another display both fire `resize`.
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
}

/** Why a `widthPx` x `heightPx` image cannot be shown 1:1 on this display; empty when it can, or before the browser is known. */
export function useFullscreenWarnings(widthPx: number, heightPx: number): string[] {
    const display = useSyncExternalStore(subscribe, readDisplay, () => "");
    return useMemo(() => {
        const [devicePixelRatio, screenWidth, screenHeight] = display.split(":").map(Number);
        if (devicePixelRatio === undefined || screenWidth === undefined || screenHeight === undefined) return [];
        return fullscreenWarnings({ widthPx, heightPx }, { screenWidth, screenHeight, devicePixelRatio });
    }, [display, widthPx, heightPx]);
}
