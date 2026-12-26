import { describe, expect, it } from "vitest";
import { absoluteUrl, buildAlgorithmJsonLd, canonicalPath, shareImagePath } from "./publication.ts";
import type { AlgorithmFrontmatterSerialized } from "./schema.ts";

describe("page addresses", () => {
    it("builds absolute URLs on the production origin", () => {
        expect(absoluteUrl("/")).toBe("https://vitavision.dev/");
        expect(absoluteUrl("/atlas")).toBe("https://vitavision.dev/atlas");
        expect(absoluteUrl("https://example.com/x.png")).toBe("https://example.com/x.png");
    });

    it("has one form for a path", () => {
        expect(canonicalPath("/")).toBe("/");
        expect(canonicalPath("/atlas/")).toBe("/atlas");
    });

    it("gives Atlas pages, labs and posts their own share image", () => {
        expect(shareImagePath("/atlas/harris")).toBe("/og/atlas/harris.png");
        expect(shareImagePath("/atlas/narratives/n")).toBe("/og/atlas/narratives/n.png");
        expect(shareImagePath("/labs/radsym")).toBe("/og/labs/radsym.png");
        for (const path of ["/", "/atlas", "/labs", "/papers/x", "/demos/y"]) {
            expect(shareImagePath(path)).toBe("/og/default.png");
        }
    });

    it("identifies a page in JSON-LD by its absolute URL", () => {
        const frontmatter = { title: "T", summary: "S", date: "2026-01-01", tags: [] };
        const jsonLd = buildAlgorithmJsonLd(frontmatter as unknown as AlgorithmFrontmatterSerialized, "t");
        expect(jsonLd.mainEntityOfPage).toEqual({ "@type": "WebPage", "@id": "https://vitavision.dev/atlas/t" });
        expect(jsonLd.image).toBe("https://vitavision.dev/og/atlas/t.png");
    });
});
