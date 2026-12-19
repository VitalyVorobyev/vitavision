import { describe, expect, it } from "vitest";
import { groupPagesByDomain } from "./pageGroups.ts";
import type { ScholarlyPageMeta } from "./scholarlyTypes.ts";

const pages: Record<string, ScholarlyPageMeta> = {
    a: { title: "Alpha", kind: "algorithm", domain: "features" },
    b: { title: "Beta", kind: "model", domain: "features" },
    c: { title: "Gamma", kind: "concept", domain: "geometry" },
    d: { title: "Delta", kind: "concept" },
};

describe("groupPagesByDomain", () => {
    it("puts the largest group first, primary pages first within a group, then by title", () => {
        const groups = groupPagesByDomain(
            [
                { slug: "a", title: "Alpha", isPrimary: false },
                { slug: "c", title: "Gamma", isPrimary: true },
                { slug: "b", title: "Beta", isPrimary: true },
            ],
            pages,
        );
        expect(groups.map((g) => [g.label, g.entries.map((e) => e.slug)])).toEqual([
            ["Features", ["b", "a"]],
            ["Geometry", ["c"]],
        ]);
    });

    it("buckets domain-less pages under Other and skips unknown slugs", () => {
        const groups = groupPagesByDomain(
            [
                { slug: "d", title: "Delta", isPrimary: false },
                { slug: "ghost", title: "Ghost", isPrimary: false },
            ],
            pages,
        );
        expect(groups).toEqual([
            { domain: "other", label: "Other", entries: [{ slug: "d", title: "Delta", isPrimary: false }] },
        ]);
    });
});
