import { describe, expect, it } from "vitest";
import { relatedNarratives } from "./relatedNarratives.ts";

const trail = (title: string, slugs: string) => ({
    title,
    pages: [...slugs].map((slug) => ({ slug, title: slug.toUpperCase(), step: null })),
});

describe("relatedNarratives", () => {
    const trails = {
        here: trail("Here", "abcd"),
        two: trail("Two of many", "baxyz"),
        close: trail("Two of three", "cdx"),
        one: trail("One", "a"),
        none: trail("None", "xyz"),
    };

    it("orders by shared pages, then by the share of the other narrative", () => {
        expect(relatedNarratives("here", trails).map((n) => [n.slug, n.shared.map((p) => p.slug).join("")])).toEqual([
            ["close", "cd"],
            ["two", "ab"],
            ["one", "a"],
        ]);
    });

    it("keeps to the limit, and is empty for an unknown narrative", () => {
        expect(relatedNarratives("here", trails, 1)).toHaveLength(1);
        expect(relatedNarratives("toString", trails)).toEqual([]);
    });
});
