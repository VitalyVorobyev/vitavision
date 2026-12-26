import { describe, expect, it } from "vitest";

import { bodyLinks, buildReport, formatReport, looserCount, parseExceptions } from "./atlas-reachability.ts";
import type { ConceptInput, ReachPage } from "./atlas-reachability.ts";

const page = (slug: string, prerequisites: string[] = [], domain = "geometry"): ReachPage => ({
    slug,
    kind: "algorithm",
    domain,
    pointsTo: prerequisites.map((p) => ({ slug: p, via: ["prerequisite"] })),
});
const concept = (slug: string, body = "", tags: string[] = []): ConceptInput => ({ slug, tags, body });
const slugs = (rows: { slug: string }[]): string[] => rows.map((r) => r.slug);

describe("bodyLinks", () => {
    it("ignores links in code and HTML comments, and narrative routes", () => {
        const body = [
            "[a](/atlas/a#x) <!-- [b](/atlas/b) --> `[c](/atlas/c)`",
            "```md\n[d](/atlas/d)\n```",
            "[n](/atlas/narratives/e)",
        ].join("\n");
        expect(bodyLinks(body)).toEqual(["a"]);
    });
});

describe("buildReport", () => {
    it("reaches pages through narrative nodes, narrative prose and concept bodies", () => {
        const report = buildReport(
            [page("node"), page("prose"), page("linked"), page("orphan")],
            [{ nodes: ["node"], body: "[p](/atlas/prose)" }],
            [concept("c", "[l](/atlas/linked)")],
            {},
        );
        expect(slugs(report.unreached)).toEqual(["orphan"]);
    });

    it("counts a survey prerequisite, but not a general concept prerequisite", () => {
        const report = buildReport(
            [page("surveyed", ["survey"]), page("general", ["plain"])],
            [],
            [concept("survey", "", ["survey"]), concept("plain")],
            {},
        );
        expect(report.unreached).toEqual([
            { slug: "general", kind: "algorithm", domain: "geometry", usedByOn: ["plain"] },
        ]);
        expect(looserCount(report)).toBe(0);
    });

    it("does not let a concept reach itself", () => {
        const self: ReachPage = { slug: "c", kind: "concept", domain: "geometry", pointsTo: [] };
        expect(slugs(buildReport([self], [], [concept("c", "[c](/atlas/c#top)")], {}).unreached)).toEqual(["c"]);
    });

    it("separates excepted pages and reports stale entries", () => {
        const report = buildReport([page("orphan"), page("node")], [{ nodes: ["node"], body: "" }], [], {
            orphan: "standalone",
            node: "old",
            gone: "removed",
        });
        expect(report.unreached).toEqual([]);
        expect(report.excepted.map((r) => [r.slug, r.reason])).toEqual([["orphan", "standalone"]]);
        expect(report.stale).toEqual([
            { slug: "gone", why: "no published page" },
            { slug: "node", why: "reachable" },
        ]);
    });
});

describe("formatReport", () => {
    it("groups by domain and ends with the summary", () => {
        const out = formatReport(buildReport([page("b", [], "pose"), page("a")], [], [], {}));
        expect(out.indexOf("geometry (1)")).toBeLessThan(out.indexOf("pose (1)"));
        expect(out.split("\n").at(-1)).toContain("2 of 2 published pages");
    });
});

describe("parseExceptions", () => {
    it("accepts a comment-only file and a slug: reason mapping", () => {
        expect(parseExceptions("# none\n")).toEqual({});
        expect(parseExceptions("a: because\n")).toEqual({ a: "because" });
    });

    it("rejects a missing reason and a list", () => {
        expect(() => parseExceptions("a:\n")).toThrow(/needs a reason/);
        expect(() => parseExceptions("- a\n")).toThrow(/mapping/);
    });
});
