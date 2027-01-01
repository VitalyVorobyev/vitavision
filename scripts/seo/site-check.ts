/** Pure parts of check-site.ts: reading a page's head, and the rules it has to meet. */

export interface PageHead {
    titles: string[];
    descriptions: string[];
    canonicals: string[];
    ogImages: string[];
    jsonLdCount: number;
    noindex: boolean;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'" };

function decode(text: string): string {
    return text.replace(/&(amp|lt|gt|quot|#x27|#39);/g, (_, name: string) => ENTITIES[name]!);
}

function attributes(tag: string): Record<string, string> {
    return Object.fromEntries(
        [...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name!, decode(value!)]),
    );
}

/**
 * Titles are counted in <head> only, because an SVG figure has its own <title>; the other
 * tags are counted in the whole document, where none may be repeated.
 */
export function readHead(html: string): PageHead {
    const head = html.slice(0, html.indexOf("</head>"));
    const metas = [...html.matchAll(/<meta\b[^>]*>/g)].map(([tag]) => attributes(tag));
    const links = [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => attributes(tag));
    return {
        titles: [...head.matchAll(/<title[^>]*>([^<]*)<\/title>/g)].map(([, text]) => decode(text!)),
        descriptions: metas.filter((m) => m.name === "description").map((m) => m.content ?? ""),
        canonicals: links.filter((l) => l.rel === "canonical").map((l) => l.href ?? ""),
        ogImages: metas.filter((m) => m.property === "og:image").map((m) => m.content ?? ""),
        jsonLdCount: html.match(/<script[^>]*type="application\/ld\+json"/g)?.length ?? 0,
        noindex: metas.some((m) => m.name === "robots" && m.content === "noindex"),
    };
}

function single(name: string, values: string[]): string[] {
    if (values.length > 1) return [`${values.length} ${name} tags`];
    return values[0]?.trim() ? [] : [`no ${name}`];
}

/** What is wrong with the page served for the sitemap URL `url`. */
export function pageProblems(url: string, head: PageHead): string[] {
    const problems = [
        ...single("title", head.titles),
        ...single("description", head.descriptions),
        ...single("canonical", head.canonicals),
        ...single("og:image", head.ogImages),
    ];
    const [canonical] = head.canonicals;
    if (canonical && canonical !== url) problems.push(`canonical is ${canonical}`);
    if (head.jsonLdCount > 1) problems.push(`${head.jsonLdCount} JSON-LD blocks`);
    return problems;
}

export function sitemapUrls(xml: string): string[] {
    return [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, loc]) => decode(loc!));
}

/** `count` items spread evenly over the list, the first one included. */
export function sample<T>(items: T[], count: number): T[] {
    if (count >= items.length) return items;
    return Array.from({ length: count }, (_, i) => items[Math.floor((i * items.length) / count)]!);
}

/** One URL of each kind of page: the first with each path up to its last segment ("/", "/atlas/", "/papers/"…). */
export function smokeUrls(urls: string[]): string[] {
    const byKind = new Map<string, string>();
    for (const url of urls) {
        const { pathname } = new URL(url);
        const kind = pathname.slice(0, pathname.lastIndexOf("/") + 1);
        if (!byKind.has(kind)) byKind.set(kind, url);
    }
    return [...byKind.values()];
}

/** What is wrong with the answer to a request without a session for a path that Cloudflare Access guards. */
export function accessProblems(status: number, location: string | null): string[] {
    const host = location && URL.canParse(location) ? new URL(location).hostname : "";
    if (status >= 300 && status < 400 && host.endsWith(".cloudflareaccess.com")) return [];
    return [`status ${status} ${location ?? ""}`.trimEnd() + ", expected a redirect to the Access login"];
}

/** The address to request for a production URL when the site is served from `baseUrl`. */
export function onBase(url: string, siteUrl: string, baseUrl: string): string {
    return url === siteUrl || url.startsWith(`${siteUrl}/`) ? baseUrl + url.slice(siteUrl.length) : url;
}
