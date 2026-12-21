import { describe, expect, it } from "vitest";
import {
    atlasPathInNarrative,
    buildTrail,
    linkPagesToNarrative,
    trailPosition,
    type NarrativeTrail,
} from "./narrativeTrail.ts";

const nodes = [
    { id: "a", kind: "page" as const, slug: "alpha", title: "Alpha" },
    { id: "p", kind: "paper" as const, title: "A paper" },
    { id: "b", kind: "page" as const, slug: "beta", title: "Beta" },
    { id: "q", kind: "question" as const, title: "Why?" },
    { id: "c", kind: "page" as const, slug: "gamma", title: "Gamma" },
    { id: "a2", kind: "page" as const, slug: "alpha", title: "Alpha" },
    { id: "d", kind: "page" as const, slug: "delta", title: "Delta" },
];

describe("buildTrail", () => {
    it("orders page nodes by first focusing step, skips papers and questions, dedupes slugs", () => {
        const trail = buildTrail("T", nodes, [
            { focus: ["b", "p"] },
            { focus: ["a", "q", "b"] },
            { focus: ["c", "a2"] },
        ]);
        expect(trail.pages).toEqual([
            { slug: "beta", title: "Beta", step: 1 },
            { slug: "alpha", title: "Alpha", step: 2 },
            { slug: "gamma", title: "Gamma", step: 3 },
            { slug: "delta", title: "Delta", step: null },
        ]);
    });
});

describe("trailPosition", () => {
    const trails: Record<string, NarrativeTrail> = {
        story: buildTrail("The Story", nodes, [{ focus: ["a"] }, { focus: ["b", "c"] }]),
    };

    it("places a middle page between its neighbours and links back at its step", () => {
        expect(trailPosition(trails, "story", "beta")).toEqual({
            narrative: { slug: "story", title: "The Story" },
            backTo: "/atlas/narratives/story?step=2",
            prev: { slug: "alpha", title: "Alpha", step: 1 },
            next: { slug: "gamma", title: "Gamma", step: 2 },
        });
    });

    it("has no prev on the first page and no next on the last", () => {
        expect(trailPosition(trails, "story", "alpha")?.prev).toBeNull();
        const last = trailPosition(trails, "story", "delta");
        expect(last?.next).toBeNull();
        expect(last?.backTo).toBe("/atlas/narratives/story");
    });

    it("returns null for a missing, unknown or foreign narrative", () => {
        expect(trailPosition(trails, null, "alpha")).toBeNull();
        expect(trailPosition(trails, "nope", "alpha")).toBeNull();
        expect(trailPosition(trails, "toString", "alpha")).toBeNull();
        expect(trailPosition(trails, "story", "not-on-it")).toBeNull();
    });
});

describe("atlasPathInNarrative", () => {
    it("carries the narrative slug as a query parameter", () => {
        expect(atlasPathInNarrative("alpha", "story")).toBe("/atlas/alpha?narrative=story");
    });
});

describe("linkPagesToNarrative", () => {
    it("adds the narrative to links to pages on the trail only, keeping anchors", () => {
        const html =
            '<p><a href="/atlas/alpha">A</a> <a href="/atlas/beta#math">B</a> <a href="/atlas/other">O</a> ' +
            '<a href="/atlas/alpha?view=graph">G</a> <a href="/blog/alpha">P</a></p>';
        expect(linkPagesToNarrative(html, "story", new Set(["alpha", "beta"]))).toBe(
            '<p><a href="/atlas/alpha?narrative=story">A</a> <a href="/atlas/beta?narrative=story#math">B</a> ' +
                '<a href="/atlas/other">O</a> <a href="/atlas/alpha?view=graph">G</a> <a href="/blog/alpha">P</a></p>',
        );
    });
});
