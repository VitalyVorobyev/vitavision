import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { createOpenAlexGet } from "./lib/openalex.ts";
import { parseArgs, planBackfill, workMismatch } from "./papers-backfill-cites.ts";
import type { OAWork, RegistryPaper } from "./papers-backfill-cites.ts";

const entry = (id: string, title: string, year: number, extra: Partial<RegistryPaper> = {}): RegistryPaper => ({
    id,
    title,
    year,
    authors: ["A. Author"],
    cites: undefined,
    ...extra,
});

const work = (id: string, title: string, year: number, extra: Partial<OAWork> = {}): OAWork => ({
    id: `https://openalex.org/${id}`,
    title,
    publication_year: year,
    authorships: [{ author: { display_name: "Ada Author" } }],
    ...extra,
});

const ref = (id: string) => `https://openalex.org/${id}`;

const papers = [
    entry("old2000", "An old method for corner detection", 2000, { doi: "10.1/old" }),
    entry("mid2005", "A middle method for grid detection", 2005, { doi: "10.1/mid" }),
    entry("new2010", "A new method for camera calibration", 2010, { doi: "10.1/new", cites: ["mid2005"] }),
    entry("late2015", "A late method for pose estimation", 2015),
    entry("none2016", "A paper that no source knows about", 2016),
];

/** Answers the DOI batch, the title search and the lookup of unknown references. */
function fakeGet(byDoi: OAWork[], byTitle: OAWork[] = [], byId: OAWork[] = []) {
    return vi.fn((url: string) => {
        if (url.includes("filter=doi:")) return Promise.resolve({ results: byDoi });
        if (url.includes("filter=openalex:")) return Promise.resolve({ results: byId });
        if (url.includes("filter=title.search:")) {
            const query = decodeURIComponent(url.split("title.search:")[1]!.split(",")[0]!);
            return Promise.resolve({ results: byTitle.filter((w) => w.title === query) });
        }
        return Promise.resolve(null);
    });
}

const dois = [
    work("W1", "An old method for corner detection", 2000, { doi: "https://doi.org/10.1/old" }),
    work("W2", "A middle method for grid detection", 2005, { doi: "https://doi.org/10.1/mid" }),
    work("W3", "A new method for camera calibration", 2010, {
        doi: "https://doi.org/10.1/new",
        referenced_works: [ref("W1"), ref("W9")],
    }),
];
const titles = [work("W4", "A late method for pose estimation", 2015, { referenced_works: [ref("W3")] })];

const pdf = (title: string, ...entries: string[]) => [
    `${title}\n${"body ".repeat(100)}\nReferences\n${entries.join("\n")}\n[x] A. 1999. B. 1998. C. 1997.\n`,
];

const decisionsById = async (texts: (id: string) => string[] | null, get = fakeGet(dois, titles)) => {
    const { decisions } = await planBackfill(papers, get, texts);
    return new Map(decisions.map((d) => [d.id, d]));
};

describe("planBackfill", () => {
    it("maps OpenAlex references to registered papers and keeps authored, unconfirmed ones", async () => {
        const d = await decisionsById(() => null);
        expect(d.get("new2010")).toMatchObject({ add: ["old2000"], openalexRead: true, unconfirmed: ["mid2005"] });
        expect(d.get("late2015")).toMatchObject({ add: ["new2010"], openalexRead: true });
        expect(d.get("none2016")).toMatchObject({ add: [], openalexRead: false, pdfRead: false });
    });

    it("adds PDF matches, and drops an OpenAlex edge the PDF's list does not show", async () => {
        const d = await decisionsById((id) =>
            id === "late2015"
                ? pdf("A late method for pose estimation", "[1] A. Author. A middle method for grid detection. 2005.")
                : null,
        );
        const late = d.get("late2015")!;
        expect(late.add).toEqual(["mid2005"]);
        expect(late.from).toEqual({ mid2005: "pdf" });
        expect(late.exceptions).toEqual([expect.stringContaining("new2010: in OpenAlex but not in the PDF")]);
    });

    it("drops a whole OpenAlex list that cites a later paper, which then does not count as read", async () => {
        const wrong = [
            work("W1", "An old method for corner detection", 2000, {
                doi: "https://doi.org/10.1/old",
                referenced_works: [ref("W2")],
            }),
            ...dois.slice(1),
        ];
        const d = await decisionsById(() => null, fakeGet(wrong, titles));
        expect(d.get("old2000")).toMatchObject({ add: [], openalexRead: false });
        expect(d.get("old2000")!.exceptions).toEqual([expect.stringContaining("cites later papers: mid2005")]);
    });
});

describe("workMismatch", () => {
    const p = entry("p", "Layer Normalization", 2016, { arxiv: "1607.06450" });

    it("rejects another title, another year or, for a title search, another author", () => {
        expect(workMismatch(p, work("W", "Group Normalization", 2016), true)).toContain("title");
        expect(workMismatch(p, work("W", "Layer normalization", 2019), true)).toContain("year");
        expect(workMismatch(p, work("W", "Layer normalization", 2017), true)).toBeNull();
        expect(workMismatch(p, work("W", "Layer normalization", 2017), false)).toContain("year");
        const other = { authorships: [{ author: { display_name: "Someone Else" } }] };
        expect(workMismatch(p, work("W", "Layer normalization", 2016, other), false)).toContain("first author");
    });
});

describe("createOpenAlexGet", () => {
    const cacheDir = () => mkdtempSync(join(tmpdir(), "openalex-"));
    const options = { userAgent: "test", sleep: () => Promise.resolve() };

    it("retries 429, then caches the body", async () => {
        const fetchImpl = vi
            .fn()
            .mockResolvedValueOnce(new Response("", { status: 429 }))
            .mockResolvedValue(new Response('{"ok":1}'));
        const get = createOpenAlexGet({ ...options, cacheDir: cacheDir(), fetchImpl });
        expect(await get("https://api.example/x")).toEqual({ ok: 1 });
        expect(await get("https://api.example/x")).toEqual({ ok: 1 });
        expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it("returns null on 404 and throws on a spent budget, without the API key in the message", async () => {
        vi.stubEnv("OPENALEX_API_KEY", "secret");
        const fetchImpl = vi
            .fn()
            .mockResolvedValueOnce(new Response("", { status: 404 }))
            .mockResolvedValue(new Response("", { status: 429, headers: { "retry-after": "3600" } }));
        const get = createOpenAlexGet({ ...options, cacheDir: cacheDir(), fetchImpl });
        expect(await get("https://api.example/missing")).toBeNull();
        const error = await get("https://api.example/y").catch((e: Error) => e.message);
        expect(error).toBe("OpenAlex 429 after 1 attempt(s): https://api.example/y");
        vi.unstubAllEnvs();
    });
});

describe("parseArgs", () => {
    it("is a dry run unless --write is given", () => {
        expect(parseArgs([])).toMatchObject({ write: false });
        expect(parseArgs(["--write", "--only", "a,b"])).toMatchObject({ write: true, only: ["a", "b"] });
        expect(() => parseArgs(["--only"])).toThrow("requires a value");
    });
});
