import { useSyncExternalStore } from "react";
import { fullscreenSizeNote, fullscreenWarning } from "../screenTarget";

/** `devicePixelRatio:screen.width:screen.height` — a string so the store snapshot is stable between reads. */
function readDisplay(): string {
    return `${window.devicePixelRatio}:${window.screen.width}:${window.screen.height}`;
}

function subscribe(onChange: () => void): () => void {
    // Browser zoom and moving the window to another display both fire `resize`.
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
}

interface FullscreenNotes {
    /** Why the pattern would be resampled. */
    warning?: string | undefined;
    /** What happens when the target and this display differ in size. */
    sizeNote?: string | undefined;
}

/** What to know before showing a `widthPx` x `heightPx` image on this display; empty before the browser is known. */
export function useFullscreenWarnings(widthPx: number, heightPx: number): FullscreenNotes {
    const [devicePixelRatio, screenWidth, screenHeight] = useSyncExternalStore(subscribe, readDisplay, () => "")
        .split(":")
        .map(Number);
    if (devicePixelRatio === undefined || screenWidth === undefined || screenHeight === undefined) return {};
    const image = { widthPx, heightPx };
    const display = { screenWidth, screenHeight, devicePixelRatio };
    const warning = fullscreenWarning(image, display);
    // Under browser zoom the display's size is not known, and the warning says what to do first.
    return warning ? { warning } : { sizeNote: fullscreenSizeNote(image, display) };
}
