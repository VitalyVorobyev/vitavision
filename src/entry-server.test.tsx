import { describe, expect, it } from "vitest";
import { algorithmHtmlLoaders } from "./generated/algorithm-loaders.ts";
import { blogHtmlLoaders } from "./generated/blog-loaders.ts";
import { render } from "./entry-server";

describe("entry-server blog prerender", () => {
    it("renders blog post HTML instead of the loading spinner", async () => {
        const loadPost = blogHtmlLoaders["00-intro"];
        if (!loadPost) throw new Error('No blog HTML loader for "00-intro"');
        const post = await loadPost();
        const { head, html } = render("/blog/00-intro", {
            blogHtmlBySlug: { "00-intro": post.html },
            algorithmHtmlBySlug: {},
        });

        expect(html).toContain("Introducing Vitavision");
        expect(html).not.toContain("<title>");
        expect(head).toContain('<link rel="canonical" href="https://vitavision.dev/blog/00-intro"/>');
        expect(html).toContain("Vitavision is a place for practical computer vision");
        expect(html).not.toContain("animate-spin");
    });
});

describe("entry-server algorithm prerender", () => {
    it("renders algorithm page HTML instead of the loading spinner", async () => {
        const loadPage = algorithmHtmlLoaders["harris-corner-detector"];
        if (!loadPage) throw new Error('No algorithm HTML loader for "harris-corner-detector"');
        const page = await loadPage();
        const { head, html } = render("/atlas/harris-corner-detector", {
            blogHtmlBySlug: {},
            algorithmHtmlBySlug: { "harris-corner-detector": page.html },
        });

        expect(html).toContain("Harris Corner Detector");
        expect(head.filter((tag) => tag.startsWith("<title>"))).toEqual([
            "<title>Harris Corner Detector | VitaVision</title>",
        ]);
        expect(head).toContain('<link rel="canonical" href="https://vitavision.dev/atlas/harris-corner-detector"/>');
        expect(head).toContain(
            '<meta property="og:image" content="https://vitavision.dev/og/atlas/harris-corner-detector.png"/>',
        );
        expect(html.match(/application\/ld\+json/g)).toHaveLength(1);
        expect(html).toContain("intensity varies strongly in two independent directions");
        expect(html).not.toContain("animate-spin");
    });
});
