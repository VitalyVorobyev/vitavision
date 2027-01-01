// scripts/papers-backfill-cites.ts
//
// Fills the `cites:` lists of docs/papers/index.yaml with citations between
// registered papers. Two sources: the `referenced_works` of the paper's
// OpenAlex work, and the reference section of its cached PDF (pdftotext).
//
// Usage:
//   bun run papers:backfill-cites                      # dry run
//   bun run papers:backfill-cites --write              # apply changes
//   bun run papers:backfill-cites --only <id,id,...>   # restrict the edits
//   --pdf-dir <dir>   PDF cache (default docs/papers/.cache)
//   --refresh         ignore cached OpenAlex responses
//
// Afterwards a missing `cites` key means that neither source had a reference
// list, and `cites: []` that one was read and held no registered paper.
// Authored citations are never removed; the unconfirmed ones are listed.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { parse as parseYaml } from "yaml";

import {
    byYearThenId,
    corroborates,
    editCites,
    matchReferences,
    pdfHasTitle,
    referenceSection,
    surname,
    titleKey,
    yearAllows,
} from "./lib/cites.ts";
import type { CitePaper, CitesEdit, ReferenceMatches } from "./lib/cites.ts";
import { createOpenAlexGet, userAgent } from "./lib/openalex.ts";
import { loadIndexEntries } from "./lib/papers-index.ts";
import { PAPERS_CACHE_DIR, PAPERS_INDEX_PATH } from "./lib/paths.ts";
import { normalizeDoiUrl } from "./lib/text.ts";

const OPENALEX_BASE = "https://api.openalex.org";
const BATCH = 50;
const FIELDS = "id,doi,title,publication_year,authorships,referenced_works";
const REF_FIELDS = "id,doi,title,publication_year,authorships";

export interface RegistryPaper extends CitePaper {
    doi?: string;
    /** `undefined` when the entry has no `cites` key. */
    cites: string[] | undefined;
}

export interface OAWork {
    id: string;
    doi?: string | null;
    title?: string | null;
    publication_year?: number | null;
    authorships?: { author: { display_name: string } }[];
    referenced_works?: string[];
}

export type OpenAlexGet = (url: string) => Promise<unknown>;

// ── OpenAlex ────────────────────────────────────────────────────────────────

function identifiers(p: RegistryPaper): string[] {
    const out: string[] = [];
    if (p.doi) out.push(normalizeDoiUrl(p.doi));
    if (p.arxiv) out.push(`10.48550/arxiv.${p.arxiv.replace(/v\d+$/, "").toLowerCase()}`);
    // Some entries carry a non-DOI placeholder, which the filter rejects.
    return [...new Set(out)].filter((d) => d.startsWith("10."));
}

/** Why a work found for an entry cannot stand for it, or `null` when it can. */
export function workMismatch(p: RegistryPaper, w: OAWork, byIdentifier: boolean): string | null {
    if (titleKey(w.title ?? "") !== titleKey(p.title)) return `title "${w.title}"`;
    const year = w.publication_year ?? 0;
    // A preprint and its publication may fall a year apart.
    const tolerance = byIdentifier && p.arxiv ? 1 : 0;
    if (Math.abs(year - p.year) > tolerance) return `year ${year}, registered ${p.year}`;
    if (!byIdentifier) {
        const first = w.authorships?.[0]?.author.display_name ?? "";
        const wanted = surname(p.authors[0]);
        if (!titleKey(first).includes(wanted)) return `first author "${first}"`;
    }
    return null;
}

interface FoundWork {
    work: OAWork;
    byIdentifier: boolean;
}

interface Resolution {
    /** Verified works per paper id. */
    works: Map<string, FoundWork[]>;
    notes: string[];
}

async function resolveWorks(papers: RegistryPaper[], get: OpenAlexGet): Promise<Resolution> {
    const works = new Map<string, FoundWork[]>(papers.map((p) => [p.id, []]));
    const notes: string[] = [];
    const accept = (p: RegistryPaper, work: OAWork, byIdentifier: boolean) => {
        const why = workMismatch(p, work, byIdentifier);
        if (why) {
            if (byIdentifier) notes.push(`${p.id}: ${work.id} found by DOI/arXiv id but not used, ${why}`);
            return;
        }
        const list = works.get(p.id)!;
        if (!list.some((f) => f.work.id === work.id)) list.push({ work, byIdentifier });
    };

    const byDoi = new Map<string, RegistryPaper>();
    for (const p of papers) for (const doi of identifiers(p)) byDoi.set(doi, p);
    const dois = [...byDoi.keys()];
    const seen = new Set<string>();
    for (let i = 0; i < dois.length; i += BATCH) {
        const filter = dois
            .slice(i, i + BATCH)
            .map(encodeURIComponent)
            .join("|");
        const url = `${OPENALEX_BASE}/works?filter=doi:${filter}&per-page=200&select=${FIELDS}`;
        const data = (await get(url)) as { results?: OAWork[] } | null;
        for (const w of data?.results ?? []) {
            const doi = w.doi ? normalizeDoiUrl(w.doi) : "";
            const p = byDoi.get(doi);
            if (!p) continue;
            seen.add(doi);
            accept(p, w, true);
        }
    }
    // A work filed under another of its DOIs does not say which one matched it.
    for (const doi of dois.filter((d) => !seen.has(d))) {
        const url = `${OPENALEX_BASE}/works/doi:${encodeURIComponent(doi)}?select=${FIELDS}`;
        const w = (await get(url)) as OAWork | null;
        if (w) accept(byDoi.get(doi)!, w, true);
    }

    // Title search for papers without a verified work that has references.
    for (const p of papers) {
        if (works.get(p.id)!.some((f) => f.work.referenced_works?.length)) continue;
        const query = p.title
            .replace(/<[^>]+>/g, " ")
            .replace(/[^\p{L}\p{N}]+/gu, " ")
            .trim();
        const url =
            `${OPENALEX_BASE}/works?filter=title.search:${encodeURIComponent(query)}` +
            `,publication_year:${p.year}&per-page=10&select=${FIELDS}`;
        const data = (await get(url)) as { results?: OAWork[] } | null;
        for (const w of data?.results ?? []) accept(p, w, false);
    }

    // Two entries on one work: the one matched by identifier keeps it, else neither.
    const owners = new Map<string, { id: string; byIdentifier: boolean }[]>();
    for (const [id, list] of works) {
        for (const f of list) {
            owners.set(f.work.id, [...(owners.get(f.work.id) ?? []), { id, byIdentifier: f.byIdentifier }]);
        }
    }
    for (const [workId, list] of owners) {
        if (list.length < 2) continue;
        const identified = list.filter((o) => o.byIdentifier);
        const keep = identified.length === 1 ? identified[0]!.id : undefined;
        notes.push(
            `${list.map((o) => o.id).join(" + ")}: same OpenAlex work ${workId}, ` +
                (keep ? `used for ${keep} only` : "used for neither"),
        );
        for (const o of list) {
            if (o.id === keep) continue;
            works.set(
                o.id,
                works.get(o.id)!.filter((f) => f.work.id !== workId),
            );
        }
    }
    return { works, notes };
}

/** Maps referenced work ids to registered papers, looking up the ids not among our own works. */
async function mapReferences(
    papers: RegistryPaper[],
    works: Map<string, FoundWork[]>,
    get: OpenAlexGet,
): Promise<Map<string, string>> {
    const registered = new Map<string, string>();
    for (const [id, list] of works) for (const f of list) registered.set(f.work.id, id);

    const unknown = new Set<string>();
    for (const list of works.values()) {
        for (const f of list) {
            for (const ref of f.work.referenced_works ?? []) if (!registered.has(ref)) unknown.add(ref);
        }
    }

    const byDoi = new Map<string, string>();
    const byTitle = new Map<string, RegistryPaper[]>();
    for (const p of papers) {
        for (const doi of identifiers(p)) byDoi.set(doi, p.id);
        byTitle.set(titleKey(p.title), [...(byTitle.get(titleKey(p.title)) ?? []), p]);
    }

    const ids = [...unknown].sort();
    for (let i = 0; i < ids.length; i += BATCH) {
        const filter = ids
            .slice(i, i + BATCH)
            .map((u) => u.replace("https://openalex.org/", ""))
            .join("|");
        const url = `${OPENALEX_BASE}/works?filter=openalex:${filter}&per-page=${BATCH}&select=${REF_FIELDS}`;
        const data = (await get(url)) as { results?: OAWork[] } | null;
        for (const w of data?.results ?? []) {
            let id = w.doi ? byDoi.get(normalizeDoiUrl(w.doi)) : undefined;
            if (!id) {
                const first = titleKey(w.authorships?.[0]?.author.display_name ?? "");
                const same = (byTitle.get(titleKey(w.title ?? "")) ?? []).filter(
                    (p) => Math.abs((w.publication_year ?? 0) - p.year) <= 1 && first.includes(surname(p.authors[0])),
                );
                if (same.length === 1) id = same[0]!.id;
            }
            if (id) registered.set(w.id, id);
        }
    }
    return registered;
}

// ── PDF ─────────────────────────────────────────────────────────────────────

export interface PdfEvidence extends ReferenceMatches {
    section: string;
}

/** `null` when there is no reference list to read; `note` says why for a cached PDF. */
export function readPdfEvidence(
    paper: RegistryPaper,
    papers: CitePaper[],
    texts: string[],
): { evidence: PdfEvidence | null; note?: string } {
    if (!texts.some((t) => pdfHasTitle(t, paper.title))) {
        return { evidence: null, note: "title not found at the start of the PDF, PDF not used" };
    }
    const sections = texts.map(referenceSection).filter((s): s is string => s !== null);
    if (sections.length === 0) return { evidence: null, note: "no reference section found in the PDF" };

    const full = new Set<string>();
    const near = new Set<string>();
    for (const section of sections) {
        const m = matchReferences(section, papers, paper.id);
        for (const id of m.full) full.add(id);
        for (const id of m.near) near.add(id);
    }
    for (const id of full) near.delete(id);
    return { evidence: { full, near, section: sections.join("\n") } };
}

/** Both reading orders: each keeps some two-column entries the other splits. */
function pdfTexts(path: string): string[] {
    return [[], ["-raw"]].map((flags) =>
        execFileSync("pdftotext", [...flags, "-q", path, "-"], { encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 }),
    );
}

// ── Decision ────────────────────────────────────────────────────────────────

export interface Decision {
    id: string;
    add: string[];
    /** Added ids by the source that shows them. */
    from: Record<string, "openalex" | "pdf" | "both">;
    openalexRead: boolean;
    pdfRead: boolean;
    exceptions: string[];
    /** Authored citations that neither source confirms. */
    unconfirmed: string[];
    /** Near title matches in the PDF that were not written. */
    near: string[];
}

export function decide(
    paper: RegistryPaper,
    papers: Map<string, RegistryPaper>,
    openalexLists: string[][],
    pdf: PdfEvidence | null,
): Decision {
    const exceptions: string[] = [];
    const existing = paper.cites ?? [];

    const openalex = new Set<string>();
    let openalexRead = false;
    for (const list of openalexLists) {
        const ids = list.filter((id) => id !== paper.id);
        const late = ids.filter((id) => !yearAllows(paper, papers.get(id)!));
        // A list with a reference from the future belongs to another work.
        if (late.length > 0) exceptions.push(`OpenAlex list dropped, it cites later papers: ${late.join(", ")}`);
        else {
            openalexRead = true;
            for (const id of ids) openalex.add(id);
        }
    }

    const add: string[] = [];
    const from: Decision["from"] = {};
    for (const id of [...new Set([...openalex, ...(pdf?.full ?? [])])].sort(byYearThenId(papers))) {
        if (id === paper.id || existing.includes(id)) continue;
        const inPdf = pdf?.full.has(id) ?? false;
        if (!yearAllows(paper, papers.get(id)!)) {
            exceptions.push(`${id} (${papers.get(id)!.year}) is later than ${paper.year}, not written`);
        } else if (pdf && !inPdf && !corroborates(pdf.section, papers.get(id)!)) {
            exceptions.push(`${id}: in OpenAlex but not in the PDF's references, not written`);
        } else {
            add.push(id);
            from[id] = openalex.has(id) ? (inPdf ? "both" : "openalex") : "pdf";
        }
    }
    for (const id of existing) {
        const cited = papers.get(id);
        if (cited && !yearAllows(paper, cited)) {
            exceptions.push(`authored ${id} (${cited.year}) is later than ${paper.year}, kept`);
        }
    }

    return {
        id: paper.id,
        add,
        from,
        openalexRead,
        pdfRead: pdf !== null,
        exceptions,
        unconfirmed: existing.filter((id) => {
            const cited = papers.get(id);
            return !openalex.has(id) && !pdf?.full.has(id) && !(pdf && cited && corroborates(pdf.section, cited));
        }),
        near: [...(pdf?.near ?? [])].filter((id) => !existing.includes(id) && !add.includes(id)),
    };
}

export interface BackfillResult {
    decisions: Decision[];
    notes: string[];
}

export async function planBackfill(
    papers: RegistryPaper[],
    get: OpenAlexGet,
    texts: (id: string) => string[] | null,
): Promise<BackfillResult> {
    const byId = new Map(papers.map((p) => [p.id, p]));
    const { works, notes } = await resolveWorks(papers, get);
    const registered = await mapReferences(papers, works, get);

    const decisions = papers.map((paper) => {
        const lists = (works.get(paper.id) ?? [])
            .map((f) => f.work.referenced_works ?? [])
            .filter((refs) => refs.length > 0)
            .map((refs) => [...new Set(refs.flatMap((r) => registered.get(r) ?? []))]);
        const found = texts(paper.id);
        const { evidence, note } = found ? readPdfEvidence(paper, papers, found) : { evidence: null, note: undefined };
        if (note) notes.push(`${paper.id}: ${note}`);
        return decide(paper, byId, lists, evidence);
    });
    return { decisions, notes };
}

// ── CLI ─────────────────────────────────────────────────────────────────────

export interface ParsedArgs {
    write: boolean;
    only?: string[];
    pdfDir: string;
    refresh: boolean;
}

export function parseArgs(argv: string[]): ParsedArgs {
    const args: ParsedArgs = { write: false, pdfDir: PAPERS_CACHE_DIR, refresh: false };
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i]!;
        const value = () => {
            const v = argv[++i];
            if (!v || v.startsWith("--")) throw new Error(`${arg} requires a value`);
            return v;
        };
        if (arg === "--write") args.write = true;
        else if (arg === "--dry-run") args.write = false;
        else if (arg === "--refresh") args.refresh = true;
        else if (arg === "--only") args.only = value().split(",");
        else if (arg === "--pdf-dir") args.pdfDir = value();
        else throw new Error(`unknown argument ${arg}`);
    }
    return args;
}

function registryPapers(): RegistryPaper[] {
    return loadIndexEntries(PAPERS_INDEX_PATH)
        .filter((e) => (e.kind ?? "paper") === "paper")
        .map((e) => ({
            id: e.id,
            title: e.title ?? e.id,
            year: e.year ?? 0,
            authors: e.authors ?? [],
            doi: e.doi,
            arxiv: e.arxiv,
            cites: e.cites,
        }));
}

/** Everything but the `cites` keys, to check that an edit changed nothing else. */
function withoutCites(raw: string): unknown {
    return (parseYaml(raw) as Record<string, unknown>[]).map(({ cites: _, ...rest }) => rest);
}

async function main(): Promise<void> {
    const args = parseArgs(process.argv.slice(2));
    const pdfs = existsSync(args.pdfDir) ? readdirSync(args.pdfDir).filter((f) => f.endsWith(".pdf")) : [];
    let pdftotext = true;
    try {
        execFileSync("pdftotext", ["-v"], { stdio: "ignore" });
    } catch {
        pdftotext = false;
    }
    if (!pdftotext || pdfs.length === 0) {
        const why = pdftotext ? `no PDFs in ${args.pdfDir}` : "pdftotext is not installed";
        // Without the PDFs a `cites: []` read from one would be taken away.
        if (args.write) throw new Error(`refusing to write: ${why}`);
        process.stderr.write(`papers:backfill-cites — ${why}; PDF references are not read\n`);
    }

    const papers = registryPapers();
    const unknown = (args.only ?? []).filter((id) => !papers.some((p) => p.id === id));
    if (unknown.length > 0) throw new Error(`--only: not a registered paper: ${unknown.join(", ")}`);

    // A paper whose PDF is missing takes its OpenAlex references unchecked, so a partial cache adds wrong ones.
    const edited = args.only ?? papers.map((p) => p.id);
    const cached = new Set(pdfs);
    const withoutPdf = edited.filter((id) => !cached.has(`${id}.pdf`)).length;
    if (args.write && withoutPdf > edited.length / 2) {
        throw new Error(
            `refusing to write: ${withoutPdf} of ${edited.length} papers have no PDF in ${args.pdfDir}; pass --pdf-dir`,
        );
    }

    const get = createOpenAlexGet({
        cacheDir: join(PAPERS_CACHE_DIR, "openalex"),
        userAgent: userAgent("papers:backfill-cites"),
        refresh: args.refresh,
    });
    const texts = (id: string): string[] | null => {
        const path = join(args.pdfDir, `${id}.pdf`);
        if (!pdftotext || !existsSync(path)) return null;
        try {
            return pdfTexts(path);
        } catch {
            process.stderr.write(`papers:backfill-cites — pdftotext failed on ${id}.pdf\n`);
            return null;
        }
    };

    const { decisions, notes } = await planBackfill(papers, get, texts);
    const selected = decisions.filter((d) => !args.only || args.only.includes(d.id));

    const edits = new Map<string, CitesEdit>(
        selected.map((d) => [d.id, { add: d.add, read: d.openalexRead || d.pdfRead }]),
    );
    const raw = readFileSync(PAPERS_INDEX_PATH, "utf-8");
    const next = editCites(raw, edits);
    if (!isDeepStrictEqual(withoutCites(raw), withoutCites(next))) {
        throw new Error("the edit changed more than cites; index.yaml left unchanged");
    }

    const before = new Map(papers.map((p) => [p.id, p.cites]));
    const after = new Map((parseYaml(next) as { id: string; cites?: string[] }[]).map((e) => [e.id, e.cites] as const));
    const stats = (m: Map<string, string[] | undefined>) => {
        const lists = papers.map((p) => m.get(p.id));
        return (
            `${lists.filter(Boolean).length}/${papers.length} papers with citation data ` +
            `(${lists.filter((l) => l?.length === 0).length} empty), ${lists.reduce((n, l) => n + (l?.length ?? 0), 0)} edges`
        );
    };

    const final = new Set(papers.flatMap((p) => (after.get(p.id) ?? []).map((c) => `${p.id} ${c}`)));
    const mutual = [...final].filter((e) => {
        const [a, b] = e.split(" ") as [string, string];
        return a < b && final.has(`${b} ${a}`);
    });

    const sources = { openalex: 0, pdf: 0, both: 0 };
    for (const d of selected) for (const s of Object.values(d.from)) sources[s]++;

    const section = (title: string, rows: string[]) => `\n## ${title} (${rows.length})\n${rows.join("\n")}\n`;
    process.stdout.write(
        `before: ${stats(before)}\nafter:  ${stats(after)}\n` +
            `added by source: both ${sources.both}, OpenAlex only ${sources.openalex}, PDF only ${sources.pdf}\n` +
            `reference lists read: OpenAlex ${selected.filter((d) => d.openalexRead).length}, ` +
            `PDF ${selected.filter((d) => d.pdfRead).length}\n` +
            section(
                "Added",
                selected
                    .filter((d) => d.add.length)
                    .map((d) => `${d.id}: ${d.add.map((c) => `${c}[${d.from[c]}]`).join(" ")}`),
            ) +
            section(
                "No reference list from either source",
                selected.filter((d) => !d.openalexRead && !d.pdfRead).map((d) => d.id),
            ) +
            section(
                "Not written",
                selected.flatMap((d) => d.exceptions.map((e) => `${d.id}: ${e}`)),
            ) +
            section(
                "Authored, unconfirmed (kept)",
                selected.filter((d) => d.unconfirmed.length).map((d) => `${d.id}: ${d.unconfirmed.join(" ")}`),
            ) +
            section(
                "Near title matches (not written, check by hand)",
                selected.filter((d) => d.near.length).map((d) => `${d.id}: ${d.near.join(" ")}`),
            ) +
            section("Papers citing each other", mutual) +
            section("OpenAlex and PDF notes", notes),
    );

    if (args.write) {
        writeFileSync(PAPERS_INDEX_PATH, next, "utf-8");
        process.stderr.write(`Wrote ${PAPERS_INDEX_PATH}\n`);
    } else {
        process.stderr.write("Dry run: index.yaml unchanged. Pass --write to apply.\n");
    }
}

if (import.meta.main) {
    main().catch((err) => {
        process.stderr.write(`papers:backfill-cites error: ${err instanceof Error ? err.message : err}\n`);
        process.exit(1);
    });
}
