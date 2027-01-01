/**
 * OpenAlex API helpers shared between papers-fetch-meta.ts and
 * the papers-backfill-*.ts scripts.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Strips the `https://openalex.org/` prefix from an OpenAlex author URL. */
export function bareAuthorId(authorUrl: string): string {
    return authorUrl.replace(/^https?:\/\/openalex\.org\//i, "");
}

/** Strips the `https://orcid.org/` prefix from an ORCID URL. */
export function bareOrcid(orcidUrl: string): string {
    return orcidUrl.replace(/^https?:\/\/orcid\.org\//i, "");
}

/**
 * Builds the OpenAlex polite-pool User-Agent string. `scriptName` is used
 * only in the stderr warning printed when `OPENALEX_EMAIL` is unset, so each
 * call site keeps its own bespoke message prefix (e.g. "papers:fetch-meta"
 * vs "papers:backfill-authors").
 */
export function userAgent(scriptName: string): string {
    const email = process.env.OPENALEX_EMAIL;
    if (!email) {
        process.stderr.write(
            `${scriptName} — OPENALEX_EMAIL not set; using default address. ` +
                "Set OPENALEX_EMAIL=you@example.com to join the polite pool for higher rate limits.\n",
        );
        return "vitavision/0.1 (mailto:vitavision@example.invalid)";
    }
    return `vitavision/0.1 (mailto:${email})`;
}

/** Appends `?api_key=...` (or `&api_key=...`) when `OPENALEX_API_KEY` is set. */
export function withAuth(url: string): string {
    const apiKey = process.env.OPENALEX_API_KEY;
    if (!apiKey) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}api_key=${encodeURIComponent(apiKey)}`;
}

// ── Cached, rate-limited GET ────────────────────────────────────────────────

export interface OpenAlexGetOptions {
    /** Folder for cached responses (gitignored). Only 200 and 404 are cached. */
    cacheDir: string;
    userAgent: string;
    /** Ignore cached responses and fetch again. */
    refresh?: boolean;
    /** Pause before every request that goes to the network. */
    minIntervalMs?: number;
    maxAttempts?: number;
    fetchImpl?: (url: string, init: { headers: Record<string, string> }) => Promise<Response>;
    sleep?: (ms: number) => Promise<void>;
}

/** A `Retry-After` longer than this means the daily budget is spent: give up. */
const MAX_RETRY_AFTER_S = 120;

/**
 * Returns `get(url)`: the parsed JSON body, or `null` on 404. The URL is given
 * without the API key, which is appended here, so neither cache keys nor error
 * messages ever contain it. 429 and 5xx are retried with exponential backoff;
 * anything else throws, so a failed request is never mistaken for "no data".
 */
export function createOpenAlexGet(opts: OpenAlexGetOptions): (url: string) => Promise<unknown> {
    const { cacheDir, refresh, minIntervalMs = 120, maxAttempts = 6 } = opts;
    const fetchImpl = opts.fetchImpl ?? fetch;
    const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
    mkdirSync(cacheDir, { recursive: true });

    return async (url: string): Promise<unknown> => {
        const file = join(cacheDir, `${createHash("sha256").update(url).digest("hex")}.json`);
        if (!refresh && existsSync(file)) {
            return (JSON.parse(readFileSync(file, "utf-8")) as { body: unknown }).body;
        }
        for (let attempt = 1; ; attempt++) {
            await sleep(minIntervalMs);
            const resp = await fetchImpl(withAuth(url), { headers: { "User-Agent": opts.userAgent } });
            if (resp.ok || resp.status === 404) {
                const body = resp.ok ? ((await resp.json()) as unknown) : null;
                writeFileSync(file, JSON.stringify({ url, body }), "utf-8");
                return body;
            }
            const retryAfter = Number(resp.headers.get("retry-after")) || 0;
            const retriable = resp.status === 429 || resp.status >= 500;
            if (!retriable || attempt >= maxAttempts || retryAfter > MAX_RETRY_AFTER_S) {
                throw new Error(`OpenAlex ${resp.status} after ${attempt} attempt(s): ${url}`);
            }
            await sleep(Math.max(retryAfter * 1000, 1000 * 2 ** (attempt - 1)));
        }
    };
}
