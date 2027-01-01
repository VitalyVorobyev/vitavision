import { describe, expect, it } from "vitest";
import { parse } from "yaml";

import {
    corroborates,
    editCites,
    matchReferences,
    pdfHasTitle,
    referenceSection,
    titleKey,
    yearAllows,
} from "./cites.ts";
import type { CitePaper, CitesEdit } from "./cites.ts";

const paper = (id: string, title: string, year: number, author: string, arxiv?: string): CitePaper => ({
    id,
    title,
    year,
    authors: [author],
    ...(arxiv ? { arxiv } : {}),
});

const papers = [
    paper("kirillov2023-sam", "Segment Anything", 2023, "A. Kirillov"),
    paper("wu2018-groupnorm", "Group Normalization", 2018, "Y. Wu"),
    paper(
        "rufli2008-blurred",
        "Automatic detection of checkerboards on blurred and distorted images",
        2008,
        "M. Rufli",
    ),
    paper("touvron2020-deit", "Training data-efficient image transformers & distillation", 2020, "H. Touvron"),
    paper("report1996", "An unbiased detector of curvilinear structures", 1996, "C. Steger"),
    paper("journal1998", "An unbiased detector of curvilinear structures", 1998, "C. Steger"),
];

const full = (section: string, self = "none") => [...matchReferences(section, papers, self).full].sort();

describe("matchReferences", () => {
    it("matches a full title in the common citation styles, across line breaks and accents", () => {
        expect(
            full("[1] M. Rufli, “Automatic detection of checker-\nboards on blurred and dis-\ntorted images,” 2008."),
        ).toEqual(["rufli2008-blurred"]);
        expect(full("Kirillov, A., et al.: Segment anything. In: ICCV (2023)")).toEqual(["kirillov2023-sam"]);
        expect(full("Wu, Y., and He, K. (2018). Group normalization. In ECCV.")).toEqual(["wu2018-groupnorm"]);
        expect(full("H. Touvron. Training data-efficient image transformers and distillation. ICML, 2021.")).toEqual([
            "touvron2020-deit",
        ]);
    });

    it("rejects a title that is only part of another title", () => {
        const section =
            "J. Ma et al. Segment anything in medical images. 2024. B. Kirillov. Let us segment anything. 2023.";
        const result = matchReferences(section, papers, "none");
        expect([...result.full]).toEqual([]);
        expect(matchReferences("Y. Wu. Rethinking group normalization. 2020.", papers, "none").full.size).toBe(0);
    });

    it("asks for the first author next to a short title", () => {
        expect(full("A. Nobody. Group normalization. 2021.")).toEqual([]);
    });

    it("tells two papers with one title apart by year, and drops the match when it cannot", () => {
        expect(full("C. Steger. An unbiased detector of curvilinear structures. TPAMI, 1998.")).toEqual([
            "journal1998",
        ]);
        expect(full("C. Steger. An unbiased detector of curvilinear structures. Report, 1996.")).toEqual([
            "report1996",
        ]);
        expect(full("C. Steger. An unbiased detector of curvilinear structures.")).toEqual([]);
    });

    it("never returns the paper itself and reports a partial title as near", () => {
        expect(full("A. Kirillov. Segment anything. 2023.", "kirillov2023-sam")).toEqual([]);
        const near = matchReferences(
            "M. Rufli. Automatic detection of checkerboards on blurred and distorted pictures. 2008.",
            papers,
            "none",
        );
        expect([...near.full]).toEqual([]);
        expect([...near.near]).toEqual(["rufli2008-blurred"]);
    });
});

describe("corroborates", () => {
    const hough = paper(
        "duda",
        "Use of the Hough transformation to detect lines and curves in pictures",
        1972,
        "R. Duda",
    );

    it("accepts a variant of the title next to the first author", () => {
        expect(
            corroborates("Duda, R. and Hart, P., Use of the Hough transform to detect lines and curves.", hough),
        ).toBe(true);
    });

    it("rejects the title without the author, or the author without the title", () => {
        expect(corroborates("Hart, P., Use of the Hough transform to detect lines and curves.", hough)).toBe(false);
        expect(corroborates("Duda, R. Pattern classification and scene analysis. 1973.", hough)).toBe(false);
    });
});

describe("referenceSection", () => {
    const refs = "References\n[1] A. 2001.\n[2] B. 2002.\n[3] C. 2003.\n";

    it("skips a table of contents entry and finds a list ahead of long appendices", () => {
        const text = `Contents\nReferences\n12\n${"body ".repeat(200)}\n${refs}${"appendix ".repeat(500)}`;
        expect(referenceSection(text)?.startsWith("References\n[1]")).toBe(true);
    });

    it("finds nothing in a document without a list", () => {
        expect(referenceSection("A body without a heading. 2001 2002 2003")).toBeNull();
        expect(referenceSection(`${"body ".repeat(50)}\nReferences\nnone`)).toBeNull();
    });
});

describe("pdfHasTitle", () => {
    it("accepts the filed paper and rejects another", () => {
        expect(pdfHasTitle("Segment Any-\nthing\nAlexander Kirillov", "Segment Anything")).toBe(true);
        expect(pdfHasTitle("A different paper entirely", "Segment Anything")).toBe(false);
    });
});

describe("guards", () => {
    it("ignores markup, dashes and case in titles", () => {
        expect(titleKey("ChESS — Quick and <i>Robust</i>")).toBe(titleKey("Chess - quick and robust"));
    });

    it("allows a later year only for a preprint one year ahead", () => {
        const a = paper("a", "A", 2020, "X");
        expect(yearAllows(a, paper("b", "B", 2021, "Y"))).toBe(false);
        expect(yearAllows(a, paper("b", "B", 2021, "Y", "2001.00001"))).toBe(true);
        expect(yearAllows(a, paper("b", "B", 2022, "Y", "2001.00001"))).toBe(false);
    });
});

describe("editCites", () => {
    const raw = `# header
- id: inline
  title: "Inline"
  cites: [a, b]

- id: block
  cites:
  - a # kept
  - b

- id: empty-read
  cites: []

- id: empty-unread
  cites: []

- id: missing
  pdf: missing.pdf
  notes: |
    cites: not a key

# comment before the next entry
- id: last
  pdf: last.pdf
`;
    const edits = new Map<string, CitesEdit>([
        ["inline", { add: ["c"], read: true }],
        ["block", { add: ["c"], read: true }],
        ["empty-read", { add: [], read: true }],
        ["empty-unread", { add: [], read: false }],
        ["missing", { add: ["a"], read: true }],
        ["last", { add: [], read: true }],
    ]);

    it("changes cites lines only, appending ids and keeping comments", () => {
        expect(editCites(raw, edits)).toBe(`# header
- id: inline
  title: "Inline"
  cites: [a, b, c]

- id: block
  cites:
  - a # kept
  - b
  - c

- id: empty-read
  cites: []

- id: empty-unread

- id: missing
  pdf: missing.pdf
  cites: [a]
  notes: |
    cites: not a key

# comment before the next entry
- id: last
  pdf: last.pdf
  cites: []
`);
    });

    it("leaves a missing key missing when nothing was read, and is idempotent", () => {
        expect(editCites("- id: x\n  pdf: x.pdf\n", new Map([["x", { add: [], read: false }]]))).toBe(
            "- id: x\n  pdf: x.pdf\n",
        );
        const once = editCites(raw, edits);
        const again = new Map([...edits].map(([id, e]) => [id, { add: [], read: e.read }]));
        expect(editCites(once, again)).toBe(once);
        expect(parse(once)).toHaveLength(6);
    });

    it("never shortens a list", () => {
        const unread = new Map([["inline", { add: [], read: false }]]);
        expect(editCites(raw, unread)).toBe(raw);
    });
});
