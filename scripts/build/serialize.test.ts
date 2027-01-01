import { describe, it, expect } from "vitest";
import {
    serializeDate,
    serializeContentEntry,
    serializeNarrativeFrontmatter,
    byTitleAsc,
    byDateAsc,
    byDateDesc,
    byOrderAsc,
    isPublished,
    serializeSort,
} from "./serialize.ts";

describe("serializeDate", () => {
    it("formats a Date as YYYY-MM-DD", () => {
        expect(serializeDate(new Date("2024-03-15T00:00:00.000Z"))).toBe("2024-03-15");
    });

    it("stringifies a non-Date value as-is", () => {
        expect(serializeDate("already-a-string")).toBe("already-a-string");
        expect(serializeDate(undefined)).toBe("undefined");
    });
});

interface Fixture {
    slug: string;
    frontmatter: { title: string; date: string; updated?: string; summary: string };
    html: string;
}

describe("serializeContentEntry", () => {
    it("stringifies date and drops the Date object, keeping other fields and their order", () => {
        const raw = {
            slug: "chess-corners",
            frontmatter: { title: "Chess Corners", summary: "A summary", date: new Date("2024-01-01T00:00:00.000Z") },
            html: "<p>hi</p>",
        };
        const out = serializeContentEntry<Fixture>(raw);
        expect(out).toEqual({
            slug: "chess-corners",
            frontmatter: { title: "Chess Corners", summary: "A summary", date: "2024-01-01" },
            html: "<p>hi</p>",
        });
        expect(Object.keys(out.frontmatter)).toEqual(["title", "summary", "date"]);
    });

    it("serializes `updated` only when present", () => {
        const withUpdated = serializeContentEntry<Fixture>({
            slug: "s",
            frontmatter: { title: "T", summary: "S", date: new Date("2024-01-01"), updated: new Date("2024-02-02") },
            html: "",
        });
        expect(withUpdated.frontmatter.updated).toBe("2024-02-02");

        const withoutUpdated = serializeContentEntry<Fixture>({
            slug: "s",
            frontmatter: { title: "T", summary: "S", date: new Date("2024-01-01") },
            html: "",
        });
        expect(withoutUpdated.frontmatter).not.toHaveProperty("updated");
    });
});

describe("serializeNarrativeFrontmatter", () => {
    it("applies the same date transform without a slug/html wrapper", () => {
        const out = serializeNarrativeFrontmatter<{ title: string; date: string }>({
            title: "A Narrative",
            date: new Date("2025-06-01"),
        });
        expect(out).toEqual({ title: "A Narrative", date: "2025-06-01" });
    });
});

describe("byTitleAsc / byDateDesc", () => {
    it("sorts ascending by title", () => {
        const items = [{ frontmatter: { title: "Zebra" } }, { frontmatter: { title: "Apple" } }];
        expect(items.sort(byTitleAsc).map((i) => i.frontmatter.title)).toEqual(["Apple", "Zebra"]);
    });

    it("sorts descending by ISO date string", () => {
        const items = [{ frontmatter: { date: "2024-01-01" } }, { frontmatter: { date: "2025-01-01" } }];
        expect(items.sort(byDateDesc).map((i) => i.frontmatter.date)).toEqual(["2025-01-01", "2024-01-01"]);
        expect(items.sort(byDateAsc).map((i) => i.frontmatter.date)).toEqual(["2024-01-01", "2025-01-01"]);
    });
});

describe("serializeSort / isPublished", () => {
    const entry = (slug: string, title: string, extra: Record<string, unknown> = {}) => ({
        slug,
        frontmatter: { title, summary: "s", date: new Date("2024-01-01"), ...extra },
        html: "",
    });
    type Out = { slug: string; frontmatter: { title: string; date: string }; html: string };
    const all = serializeSort<Out>(
        [
            entry("b", "Bravo"),
            entry("a", "Alpha", { draft: true }),
            entry("d", "Delta", { dev: true }),
            entry("c", "Charlie", { draft: false }),
        ],
        byTitleAsc,
    );

    it("serializes and sorts, keeping drafts", () => {
        expect(all.map((e) => e.slug)).toEqual(["a", "b", "c", "d"]);
        expect(all[0].frontmatter.date).toBe("2024-01-01");
    });

    it("counts neither draft nor dev entries as published", () => {
        expect(all.filter(isPublished).map((e) => e.slug)).toEqual(["b", "c"]);
    });
});

describe("undated entries", () => {
    it("serializeContentEntry adds no date when the frontmatter has none", () => {
        const out = serializeContentEntry<{ slug: string; frontmatter: { title: string }; html: string }>({
            slug: "lab",
            frontmatter: { title: "Lab" },
            html: "",
        });
        expect(out.frontmatter).toEqual({ title: "Lab" });
    });

    it("byOrderAsc sorts by order, then title", () => {
        const e = (title: string, order: number) => ({ frontmatter: { title, order } });
        const sorted = [e("B", 2), e("C", 1), e("A", 2)].sort(byOrderAsc).map((x) => x.frontmatter.title);
        expect(sorted).toEqual(["C", "A", "B"]);
    });
});
