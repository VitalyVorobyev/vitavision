import { describe, expect, it } from "vitest";
import { authorTopics, stackMarks, topicTicks } from "./authorTopics.ts";
import type { PapersById } from "./paperRefTypes.ts";
import type { ScholarlyPaper } from "./scholarlyTypes.ts";

const papers: PapersById = {};
const scholarly: Record<string, ScholarlyPaper> = {};
function add(id: string, year: number, page: string) {
    papers[id] = { id, title: id.toUpperCase(), authors: [], year, venue: "", url: "" };
    scholarly[id] = {
        primaryPages: page ? [page] : [],
        citingPages: [],
        cites: [],
        citesKnown: true,
        citedBy: [],
        narratives: [],
        usedIn: [],
    };
}
add("a", 2004, "sift");
add("b", 1999, "superpoint");
add("c", 1986, "canny-edge-detector");
add("d", 1970, "");

describe("authorTopics", () => {
    it("has one row per family, in the order they were taken up", () => {
        const topics = authorTopics(["a", "b", "c", "d"], papers, scholarly)!;
        expect(topics.rows.map((r) => [r.family, r.papers.map((p) => p.id)])).toEqual([
            ["edges-and-shapes", ["c"]],
            ["local-features", ["b", "a"]],
        ]);
        // A paper without a family is on no row, so it does not stretch the axis.
        expect([topics.firstYear, topics.lastYear]).toEqual([1986, 2004]);
    });

    it("is nothing for fewer than three papers on the chart", () => {
        expect(authorTopics(["a", "b"], papers, scholarly)).toBeNull();
        expect(authorTopics(["a", "b", "d"], papers, scholarly)).toBeNull();
    });
});

describe("stackMarks", () => {
    it("puts marks that would overlap on further lines", () => {
        // 10 px a year, targets of 24 px.
        expect(stackMarks([0, 0, 2, 3, 10], 10, 100, 24)).toEqual([0, 1, 2, 0, 0]);
        expect(stackMarks([0, 0], 0, 100, 24)).toEqual([0, 1]);
    });
});

describe("topicTicks", () => {
    it("has both ends and round years between them", () => {
        expect(topicTicks(1986, 2024, 6)).toEqual([1986, 2000, 2010, 2024]);
        expect(topicTicks(2016, 2016, 6)).toEqual([2016]);
        expect(topicTicks(2015, 2017, 6)).toEqual([2015, 2016, 2017]);
    });
});
