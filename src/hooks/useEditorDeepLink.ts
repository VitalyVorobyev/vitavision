import { useCallback } from "react";
import { migrateLegacyConfig } from "../components/editor/algorithms/legacyConfig";
import { ALGORITHM_MANIFEST, DEFAULT_ALGORITHM_ID } from "../components/editor/algorithms/registry";
import { toBase64Url } from "../lib/labRunLink";
import type { SampleId } from "../store/editor/useEditorStore";
import type { RunLab } from "./useRunLab";

/* ── base64url helpers ───────────────────────────────────────── */

function fromBase64Url(b64: string): string {
    const padded = b64.replace(/-/g, "+").replace(/_/g, "/");
    return atob(padded);
}

const VALID_SAMPLE_IDS = new Set<SampleId>([
    "chessboard",
    "charuco",
    "markerboard",
    "ringgrid",
    "ringgrid-plain",
    "puzzleboard",
    "puzzlepole",
    "parts",
    "plate",
    "laser",
    "upload",
]);

function parseSampleId(value: string | null): SampleId | null {
    if (value === null) {
        return null;
    }

    return VALID_SAMPLE_IDS.has(value as SampleId) ? (value as SampleId) : null;
}

/* ── public interface ────────────────────────────────────────── */

export interface DeepLinkState {
    algorithmId: string;
    config: unknown;
    sampleId: SampleId | null;
}

/**
 * Reads initial deep-link state from URL search params, for the run page of `lab`: an `algo` the lab
 * does not have falls back to its first algorithm, without the config written for the other one.
 */
export function readDeepLink(searchParams: URLSearchParams, lab: RunLab | null): DeepLinkState {
    const algoParam = searchParams.get("algo");
    const configParam = searchParams.get("config");
    const sampleParam = parseSampleId(searchParams.get("sample"));

    const algorithms = lab?.algorithms ?? ALGORITHM_MANIFEST.map((entry) => entry.id);
    const known = algoParam !== null && algorithms.includes(algoParam);
    const algorithmId = known ? algoParam : (lab?.algorithms[0] ?? DEFAULT_ALGORITHM_ID);

    let config: unknown = null;
    if (configParam && (known || algoParam === null)) {
        try {
            // A link saved before the config forms were generated from the WASM schemas carries
            // the old flat camelCase config; it is rebuilt into the current document here, and
            // anywhere else the config is only ever the current shape.
            config = migrateLegacyConfig(algorithmId, JSON.parse(fromBase64Url(configParam)));
        } catch {
            // invalid config param — ignore
        }
    }

    return { algorithmId, config, sampleId: sampleParam };
}

/** Structural equality of two JSON values; object key order does not matter. */
function sameJson(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (Array.isArray(a) || Array.isArray(b)) {
        return (
            Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((item, i) => sameJson(item, b[i]))
        );
    }
    if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
    const aKeys = Object.keys(a);
    const bRecord = b as Record<string, unknown>;
    return (
        aKeys.length === Object.keys(bRecord).length &&
        aKeys.every((key) => key in bRecord && sameJson((a as Record<string, unknown>)[key], bRecord[key]))
    );
}

/**
 * The run page's query string for an algorithm and its config.
 *
 * A config equal to `defaultConfig` (what the page would open with anyway) is left out of
 * the URL: the configs are whole WASM documents now, a few kilobytes for ring grids, so only a
 * config someone actually changed is worth carrying.
 */
export function buildDeepLinkSearch(
    currentSearch: string,
    algorithmId: string,
    config: unknown,
    defaultConfig?: unknown,
): string {
    const params = new URLSearchParams(currentSearch);
    params.set("algo", algorithmId);

    if (defaultConfig !== undefined && sameJson(config, defaultConfig)) {
        params.delete("config");
    } else {
        try {
            params.set("config", toBase64Url(JSON.stringify(config)));
        } catch {
            params.delete("config");
        }
    }

    const query = params.toString();
    return query.length > 0 ? `?${query}` : "";
}

/**
 * The function that writes the run page's state into the address, via history.replaceState. React
 * Router does not see the change: its params stay those of the last navigation.
 */
export function useDeepLinkSync() {
    const syncToUrl = useCallback((algorithmId: string, config: unknown, defaultConfig?: unknown) => {
        const search = buildDeepLinkSearch(window.location.search, algorithmId, config, defaultConfig);
        const url = `${window.location.pathname}${search}${window.location.hash}`;
        window.history.replaceState(null, "", url);
    }, []);

    return { syncToUrl };
}
