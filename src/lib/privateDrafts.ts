/**
 * Blog drafts live as static JSON under `/private/`, which Cloudflare Access guards at the edge
 * (docs/private-area.md). Without Access (local dev, preview) the same files are served plainly.
 */
import { useEffect, useState, useSyncExternalStore } from "react";

export const PRIVATE_PATH = "/private";
export const DRAFTS_URL = "/private/drafts.json";
export const draftUrl = (slug: string): string => `/private/drafts/${encodeURIComponent(slug)}.json`;

export type PrivateResult<T> =
    | { status: "ok"; data: T }
    /** Also while the page reloads for the Access login. */
    | { status: "loading" }
    | { status: "not-found" }
    | { status: "failed" };

const RELOADED_KEY = "vitavision-private-reload";

/** Record the reload; false when one was already made without a successful load since, or when it cannot be recorded. */
function claimReload(): boolean {
    try {
        if (sessionStorage.getItem(RELOADED_KEY) !== null) return false;
        sessionStorage.setItem(RELOADED_KEY, "1");
        return true;
    } catch {
        return false;
    }
}

function clearReload(): void {
    try {
        sessionStorage.removeItem(RELOADED_KEY);
    } catch {
        // Nothing was recorded either.
    }
}

export async function fetchPrivate<T>(
    url: string,
    reload: () => void = () => window.location.reload(),
): Promise<PrivateResult<T>> {
    try {
        const response = await fetch(url, { redirect: "manual" });
        // Access answers an expired session with a redirect to its login, which only a navigation can follow.
        if (response.type === "opaqueredirect") {
            if (!claimReload()) return { status: "failed" };
            reload();
            return { status: "loading" };
        }
        const isJson = response.headers.get("content-type")?.includes("json") ?? false;
        // A missing file is an HTML page: with status 404 on the host, 200 in Vite's dev server and preview.
        if (response.status === 404 || (response.ok && !isJson)) return { status: "not-found" };
        if (!response.ok) return { status: "failed" };
        const data = (await response.json()) as T;
        clearReload();
        if (url === DRAFTS_URL) setDraftsLink(true);
        return { status: "ok", data };
    } catch {
        return { status: "failed" };
    }
}

/** The JSON at `url`, loaded when the component mounts and again when `url` changes. */
export function usePrivate<T>(url: string): PrivateResult<T> {
    const [loaded, setLoaded] = useState<{ url: string; result: PrivateResult<T> } | null>(null);

    useEffect(() => {
        let cancelled = false;
        void fetchPrivate<T>(url).then((result) => {
            if (!cancelled) setLoaded({ url, result });
        });
        return () => {
            cancelled = true;
        };
    }, [url]);

    return loaded?.url === url ? loaded.result : { status: "loading" };
}

// ── The navbar's "Drafts" link ───────────────────────────────────────────────
// Shown in a browser that has loaded the drafts list once. It only saves typing the address:
// Access decides who gets in.

const LINK_KEY = "vitavision-drafts-link";
const listeners = new Set<() => void>();

function readDraftsLink(): boolean {
    try {
        return localStorage.getItem(LINK_KEY) !== null;
    } catch {
        return false;
    }
}

export function setDraftsLink(shown: boolean): void {
    try {
        if (shown) localStorage.setItem(LINK_KEY, "1");
        else localStorage.removeItem(LINK_KEY);
    } catch {
        // Without storage there is no link.
    }
    for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
    };
}

/** False in the prerendered pages and for everyone who never opened the drafts. */
export function useDraftsLink(): boolean {
    return useSyncExternalStore(subscribe, readDraftsLink, () => false);
}
