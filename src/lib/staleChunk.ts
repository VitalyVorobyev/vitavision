/**
 * Tabs that stay open across a deploy. The new build has new chunk names, so a lazy import from an
 * old tab answers 404 and Vite dispatches `vite:preloadError`. A reload picks up the new build; it
 * happens by itself at most once per window, and never over work it would discard. When it does not
 * happen, the import fails as usual and `RouteErrorBoundary` offers the reload as a button.
 */

const RELOADED_AT_KEY = "vitavision-chunk-reload";
/** A chunk that still fails this soon after a reload is broken, not stale. */
const RELOAD_WINDOW_MS = 5 * 60_000;

const unsavedWorkChecks = new Set<() => boolean>();
let reloading = false;

/** Register a check for work that lives only in memory; returns the function that removes it. */
export function registerUnsavedWork(check: () => boolean): () => void {
    unsavedWorkChecks.add(check);
    return () => {
        unsavedWorkChecks.delete(check);
    };
}

/** True once a reload has been requested: the page is about to go, so show no error. */
export const isReloading = (): boolean => reloading;

/** Record this reload; false when one was already made in the window, or when it cannot be recorded. */
function claimReload(now: number): boolean {
    try {
        const last = Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0);
        if (now - last < RELOAD_WINDOW_MS) return false;
        sessionStorage.setItem(RELOADED_AT_KEY, String(now));
        return true;
    } catch {
        // Without storage a reload could not be told from the first one, and could loop.
        return false;
    }
}

/** Handle one failed import. */
function onPreloadError(reload: () => void): void {
    // Offline, a reload would replace the page with the browser's own error.
    if (reloading || !navigator.onLine) return;
    if ([...unsavedWorkChecks].some((check) => check())) return;
    if (!claimReload(Date.now())) return;
    reloading = true;
    reload();
}

/** Start listening; returns the function that stops. Call once, before the app renders. */
export function installStaleChunkReload(reload: () => void = () => window.location.reload()): () => void {
    const listener = () => onPreloadError(reload);
    window.addEventListener("vite:preloadError", listener);
    return () => {
        window.removeEventListener("vite:preloadError", listener);
        reloading = false;
    };
}
