import { describe, expect, it } from "vitest";
import type { LabIndexEntry } from "./schema.ts";
import { buildAtlasLabIndex } from "./atlasLabs.ts";

function lab(slug: string, relatedAtlas: string[]): LabIndexEntry {
    return {
        slug,
        frontmatter: {
            title: `Lab ${slug}`,
            summary: "s",
            group: "calibration",
            order: 1,
            languages: ["rust"],
            mode: "external",
            links: { repo: `https://github.com/example/${slug}`, docs: "https://example.org/" },
            relatedAtlas,
        },
    };
}

describe("buildAtlasLabIndex", () => {
    it("maps each Atlas slug to the labs that list it", () => {
        const index = buildAtlasLabIndex([lab("a", ["zhang", "bundle"]), lab("b", ["zhang"])]);
        expect(index.get("zhang")).toEqual([
            { slug: "a", title: "Lab a", href: "/labs/a" },
            { slug: "b", title: "Lab b", href: "/labs/b" },
        ]);
        expect(index.get("bundle")?.map((l) => l.slug)).toEqual(["a"]);
        expect(index.get("unlisted")).toBeUndefined();
    });

    it("skips repeated slugs", () => {
        const index = buildAtlasLabIndex([lab("a", ["zhang", "zhang"])]);
        expect(index.get("zhang")?.map((l) => l.slug)).toEqual(["a"]);
    });
});
