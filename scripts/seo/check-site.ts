/**
 * Checks a served build of the site against its sitemap.
 *
 *   bun run scripts/seo/check-site.ts <baseUrl> [--sample N] [--smoke]
 *
 * Every sitemap URL must answer 200 without a redirect and carry one title, one
 * description, its own canonical link and a reachable share image; unknown URLs must
 * answer 404, and the lab run pages and /editor 200 with a noindex tag. --sample N checks
 * N pages spread over the sitemap. On the production host, /private must answer with a redirect to
 * the Cloudflare Access login; a local build has no Access in front of it. --smoke checks one page of each kind and retries for up
 * to 5 minutes, for use right after a deployment.
 */
import { parseArgs } from "node:util";
import { SITE_URL } from "../../src/lib/content/publication.ts";
import { labRunPath, RUN_LABS } from "../../src/lib/labRunLink.ts";
import { accessProblems, onBase, pageProblems, readHead, sample, sitemapUrls, smokeUrls } from "./site-check.ts";

const CONCURRENCY = 16;
const REQUEST_TIMEOUT_MS = 20_000;
const SMOKE_DEADLINE_MS = 5 * 60_000;
const SMOKE_INTERVAL_MS = 10_000;
/** Pages outside the sitemap that must answer 200 and stay out of search results. */
const NOINDEX_PATHS = ["/editor", ...Object.keys(RUN_LABS).map(labRunPath)];
const NOT_FOUND_PATHS = ["/nope-xyz", "/assets/nope.js"];
/** Behind Cloudflare Access, which answers before the file is looked up: the draft need not exist. */
const ACCESS_PATHS = ["/private", "/private/drafts.json", "/private/drafts/any.json"];

const { values: options, positionals } = parseArgs({
    allowPositionals: true,
    options: { sample: { type: "string" }, smoke: { type: "boolean", default: false } },
});
const baseUrl = positionals[0]?.replace(/\/+$/, "");
const sampleSize = options.sample === undefined ? Infinity : Number(options.sample);
if (!baseUrl || !(sampleSize >= 1)) {
    console.error("Usage: bun run scripts/seo/check-site.ts <baseUrl> [--sample N] [--smoke]");
    process.exit(1);
}

function get(url: string): Promise<Response> {
    return fetch(onBase(url, SITE_URL, baseUrl!), {
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
}

async function forEachConcurrently<T>(items: Iterable<T>, run: (item: T) => Promise<void>): Promise<void> {
    const queue = [...items];
    const worker = async () => {
        for (let item = queue.shift(); item !== undefined; item = queue.shift()) await run(item);
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
}

async function checkSite(): Promise<{ checked: string; failures: string[] }> {
    const failures: string[] = [];
    /** Runs one check; a network error is a failure of that URL, not of the script. */
    const check = async (url: string, run: () => Promise<string[]>) => {
        const problems = await run().catch((error: unknown) => [String(error)]);
        if (problems.length > 0) failures.push(`${url}: ${problems.join("; ")}`);
    };

    const sitemap = await get(`${SITE_URL}/sitemap.xml`);
    const all = sitemap.status === 200 ? sitemapUrls(await sitemap.text()) : [];
    if (all.length === 0) return { checked: "", failures: [`/sitemap.xml: status ${sitemap.status}, no URLs`] };
    const urls = options.smoke ? smokeUrls(all) : sample(all, sampleSize);

    const images = new Set<string>();
    await forEachConcurrently(urls, (url) =>
        check(url, async () => {
            const response = await get(url);
            if (response.status !== 200) {
                return [`status ${response.status} ${response.headers.get("location") ?? ""}`.trimEnd()];
            }
            const head = readHead(await response.text());
            if (head.ogImages[0]) images.add(head.ogImages[0]);
            return pageProblems(url, head);
        }),
    );
    await forEachConcurrently(images, (image) =>
        check(image, async () => {
            const response = await get(image);
            await response.arrayBuffer();
            const type = response.headers.get("content-type");
            return response.status === 200 && type === "image/png" ? [] : [`status ${response.status}, ${type}`];
        }),
    );
    await forEachConcurrently(NOINDEX_PATHS, (path) =>
        check(path, async () => {
            const response = await get(SITE_URL + path);
            if (response.status !== 200) return [`status ${response.status}, expected 200`];
            return readHead(await response.text()).noindex ? [] : ["no noindex tag"];
        }),
    );
    await forEachConcurrently(NOT_FOUND_PATHS, (path) =>
        check(path, async () => {
            const { status } = await get(SITE_URL + path);
            return status === 404 ? [] : [`status ${status}, expected 404`];
        }),
    );
    const accessPaths = baseUrl === SITE_URL ? ACCESS_PATHS : [];
    await forEachConcurrently(accessPaths, (path) =>
        check(path, async () => {
            const { status, headers } = await get(SITE_URL + path);
            return accessProblems(status, headers.get("location"));
        }),
    );
    return {
        checked: `${urls.length} of ${all.length} pages, ${images.size} share images, ${NOINDEX_PATHS.length} noindex pages, ${NOT_FOUND_PATHS.length} unknown URLs, ${accessPaths.length} private paths`,
        failures,
    };
}

const deadline = Date.now() + (options.smoke ? SMOKE_DEADLINE_MS : 0);
for (;;) {
    const { checked, failures } = await checkSite().catch((error: unknown) => ({
        checked: "",
        failures: [String(error)],
    }));
    if (failures.length === 0) {
        console.log(`check-site: OK, ${checked} at ${baseUrl}`);
        break;
    }
    const retry = Date.now() + SMOKE_INTERVAL_MS < deadline;
    console.error(`check-site: ${failures.length} failure(s) at ${baseUrl}${retry ? ", retrying" : ""}`);
    for (const failure of failures) console.error(`  ${failure}`);
    if (!retry) process.exit(1);
    await new Promise((resolve) => setTimeout(resolve, SMOKE_INTERVAL_MS));
}
