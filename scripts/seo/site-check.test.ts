import { describe, expect, it } from "vitest";
import { onBase, pageProblems, readHead, sample, sitemapUrls, smokeUrls } from "./site-check.ts";

const URL_A = "https://vitavision.dev/atlas/a";
const PAGE = `<!doctype html><html><head>
<title data-prerendered>A &amp; B | VitaVision</title>
<meta data-prerendered name="description" content="It&#x27;s &quot;A&quot;"/>
<link data-prerendered rel="canonical" href="${URL_A}"/>
<meta data-prerendered property="og:image" content="https://vitavision.dev/og/atlas/a.png"/>
<meta data-prerendered property="og:image:alt" content="A"/>
</head><body><svg><title>Figure</title></svg><script type="application/ld+json">{}</script></body></html>`;

describe("readHead", () => {
    it("reads the tags and decodes their text", () => {
        expect(readHead(PAGE)).toEqual({
            titles: ["A & B | VitaVision"],
            descriptions: [`It's "A"`],
            canonicals: [URL_A],
            ogImages: ["https://vitavision.dev/og/atlas/a.png"],
            jsonLdCount: 1,
            noindex: false,
        });
    });
});

describe("pageProblems", () => {
    it("accepts a complete page", () => {
        expect(pageProblems(URL_A, readHead(PAGE))).toEqual([]);
    });

    it("reports a canonical link of another URL", () => {
        expect(pageProblems(`${URL_A}/`, readHead(PAGE))).toEqual([`canonical is ${URL_A}`]);
    });

    it("reports missing tags", () => {
        expect(pageProblems(URL_A, readHead("<head><title></title></head>"))).toEqual([
            "no title",
            "no description",
            "no canonical",
            "no og:image",
        ]);
    });

    it("reports repeated tags, also when the second one is in the body", () => {
        const twice = PAGE.replace(
            "<body>",
            '<body><meta name="description" content="again"/><script type="application/ld+json">{}</script>',
        ).replace("</head>", "<title>Again</title></head>");
        expect(pageProblems(URL_A, readHead(twice))).toEqual([
            "2 title tags",
            "2 description tags",
            "2 JSON-LD blocks",
        ]);
    });
});

describe("URL selection", () => {
    const site = "https://vitavision.dev";
    const paths = ["/", "/blog", "/blog/x", "/blog/y", "/atlas/a", "/atlas/narratives/n", "/papers/p"];
    const urls = paths.map((path) => site + path);

    it("reads the sitemap", () => {
        expect(sitemapUrls(`<url><loc>${site}/</loc></url><url><loc>${site}/a&amp;b</loc></url>`)).toEqual([
            `${site}/`,
            `${site}/a&b`,
        ]);
    });

    it("samples evenly and never more than there are", () => {
        expect(sample([1, 2, 3, 4, 5, 6], 3)).toEqual([1, 3, 5]);
        expect(sample([1, 2], Infinity)).toEqual([1, 2]);
    });

    it("takes one page of each kind for the smoke test", () => {
        expect(smokeUrls(urls)).toEqual(
            ["/", "/blog/x", "/atlas/a", "/atlas/narratives/n", "/papers/p"].map((path) => site + path),
        );
    });

    it("moves production URLs to the base, and only those", () => {
        expect(onBase(`${site}/blog`, site, "http://localhost:8787")).toBe("http://localhost:8787/blog");
        expect(onBase("https://vitavision.development/x", site, "http://localhost:8787")).toBe(
            "https://vitavision.development/x",
        );
    });
});
