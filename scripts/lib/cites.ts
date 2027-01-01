/**
 * Pure logic behind `papers:backfill-cites` (scripts/papers-backfill-cites.ts):
 * finding registered papers in a PDF's reference section, the year guard, and
 * the edit of the `cites:` lines of docs/papers/index.yaml.
 */

export interface CitePaper {
    id: string;
    title: string;
    year: number;
    authors: string[];
    arxiv?: string;
}

// ── Text folding ─────────────────────────────────────────────────────────────

/** Lowercase, without accents or ligatures. `pdftotext` often emits an accent as
 *  a separate spacing mark ("F¨ursattel"), so those are dropped too. */
export function foldText(s: string): string {
    return s
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]|[\u00a8\u00af\u00b4\u00b8\u02c6-\u02dd]/g, "")
        .replace(/\u00d7/g, "x")
        .replace(/&(?:amp;)?/g, " and ")
        .toLowerCase();
}

function tokens(s: string): string[] {
    return foldText(s.replace(/<[^>]+>/g, "")).match(/[a-z0-9]+/g) ?? [];
}

/** Title reduced to its letters and digits, for equality across sources. */
export function titleKey(title: string): string {
    return tokens(title).join("");
}

export function surname(author: string | undefined): string {
    return tokens(author ?? "").at(-1) ?? "";
}

// ── Reference section ───────────────────────────────────────────────────────

const HEADING =
    /^[ \t\f]*(?:\d{1,2}\.?[ \t]*|[ivx]{1,5}\.[ \t]*)?(?:r ?eferences(?: and notes| cited)?|bibliography|literature cited)[ \t]*[:.]?[ \t]*$/gim;
/** A heading sharing its line with text, e.g. "References [1] A. Author". */
const INLINE_HEADING = /\b(?:References|REFERENCES|R EFERENCES|Bibliography)\b/g;

const looksLikeReferences = (s: string): boolean => (s.match(/\b(?:19|20)\d\d[a-z]?\b/g)?.length ?? 0) >= 3;

/** The text from the reference heading to the end, or `null` when there is no
 *  heading or what follows does not look like a reference list. */
export function referenceSection(text: string): string | null {
    // A table of contents also has the heading, early and with no list under it.
    // Appendices can be long, so the real one may come well before the middle.
    let start = [...text.matchAll(HEADING)].find(
        (m) => m.index > text.length * 0.1 && looksLikeReferences(text.slice(m.index, m.index + 6000)),
    )?.index;
    start ??= [...text.matchAll(INLINE_HEADING)].findLast((m) => m.index > text.length * 0.5)?.index;
    if (start === undefined) return null;
    const section = text.slice(start);
    return looksLikeReferences(section) ? section : null;
}

/** True when the start of the document carries the registered title, i.e. the
 *  cached PDF is the paper it is filed as. */
export function pdfHasTitle(text: string, title: string): boolean {
    const head = text.slice(0, 8000);
    if (tokens(head).join("").includes(titleKey(title))) return true;
    const words = new Set(tokens(head));
    const wanted = tokens(title);
    return wanted.filter((w) => words.has(w)).length >= wanted.length * 0.8;
}

// ── Matching registered titles ──────────────────────────────────────────────

export interface ReferenceMatches {
    /** Registered papers whose full title stands as a title in the section. */
    full: Set<string>;
    /** Partial or unbounded title matches: for a person to check, never written on their own. */
    near: Set<string>;
}

/** Short titles ("Layer normalization") also need the first author next to them. */
const SHORT_TITLE_TOKENS = 4;

function flatten(section: string): string {
    return foldText(section)
        .replace(/([a-z])[-\u00ad\u2010]\s*\n\s*(?=[a-z])/g, "$1")
        .replace(/\s+/g, " ");
}

/** A title follows the author list or the year, never a running word. A colon
 *  counts only after an initial ("He, K.: Title"), so that a subtitle does not. */
function opensTitle(before: string): boolean {
    const b = before.trimEnd();
    return b === "" || /(?:["“”‘’'`)\].?!,]|\.\s?:)$/.test(b);
}

function closesTitle(after: string): boolean {
    return /^\s?(?:$|["“”’'.,;?!([])/.test(after);
}

function yearNear(text: string, start: number, end: number): number | undefined {
    const after = /\b(19|20)\d\d(?=[a-z]?\b)/.exec(text.slice(end, end + 200));
    if (after) return Number(after[0]);
    const before = text.slice(Math.max(0, start - 100), start).match(/\b(?:19|20)\d\d(?=[a-z]?\b)/g);
    return before ? Number(before.at(-1)) : undefined;
}

export function matchReferences(section: string, papers: CitePaper[], selfId: string): ReferenceMatches {
    const text = flatten(section);
    const alnum = text.replace(/[^a-z0-9]/g, "");
    const full = new Set<string>();
    const near = new Set<string>();

    // Entries sharing a title (a report and its journal version) are told apart by year.
    const byTitle = new Map<string, CitePaper[]>();
    for (const p of papers) {
        const key = titleKey(p.title);
        byTitle.set(key, [...(byTitle.get(key) ?? []), p]);
    }

    for (const [key, group] of byTitle) {
        const first = group[0]!;
        const words = tokens(first.title);
        if (words.length === 0) continue;
        const candidates = group.filter((p) => p.id !== selfId);
        // The paper's own title in running heads is not a citation.
        if (candidates.length === 0) continue;

        const re = new RegExp(`(?<![a-z0-9])${words.join("[^a-z0-9]{0,4}")}(?![a-z0-9])`, "g");
        let bounded = false;
        for (const m of text.matchAll(re)) {
            const end = m.index + m[0].length;
            if (!opensTitle(text.slice(Math.max(0, m.index - 6), m.index))) continue;
            if (!closesTitle(text.slice(end, end + 4))) continue;
            const context = text.slice(Math.max(0, m.index - 900), end + 100);
            const authored = candidates.filter(
                (p) => words.length > SHORT_TITLE_TOKENS || context.includes(surname(p.authors[0])),
            );
            if (authored.length === 0) continue;
            const year = yearNear(text, m.index, end);
            const matching = group.length === 1 ? authored : authored.filter((p) => p.year === year);
            if (matching.length !== 1) continue;
            full.add(matching[0]!.id);
            bounded = true;
        }
        if (bounded) continue;

        // Near: the title is there without its boundaries, or most of it is. One-word
        // titles ("Triangulation") turn up in any text, so they are not reported.
        if (words.length === 1) continue;
        const prefix = words.slice(0, Math.ceil(words.length * 0.7)).join("");
        const loose = (key.length >= 12 && alnum.includes(key)) || (prefix.length >= 20 && alnum.includes(prefix));
        if (loose) for (const p of candidates) near.add(p.id);
    }
    for (const id of full) near.delete(id);
    return { full, near };
}

/**
 * A weaker test, only to back a citation another source already states: the
 * first author stands as a word with, next to it, the start of the title or
 * most of its words. It passes spelling variants ("analysing"), shortened
 * titles and typos that a full match rejects.
 */
export function corroborates(section: string, paper: CitePaper): boolean {
    const words = tokens(paper.title);
    const name = surname(paper.authors[0]);
    if (words.length === 0 || !name) return false;
    const text = flatten(section);
    const lead = new RegExp(`(?<![a-z0-9])${words.slice(0, 3).join("[^a-z0-9]{0,4}")}`);
    for (const m of text.matchAll(new RegExp(`(?<![a-z0-9])${name}(?![a-z0-9])`, "g"))) {
        const window = text.slice(Math.max(0, m.index - 100), m.index + 600);
        if (words.length === 1) {
            if (lead.test(window)) return true;
            continue;
        }
        if (words.slice(0, 3).join("").length >= 12 && lead.test(window)) return true;
        const seen = new Set(tokens(window));
        if (words.length >= 5 && words.filter((w) => seen.has(w)).length >= words.length * 0.7) return true;
    }
    return false;
}

// ── Guards and ordering ─────────────────────────────────────────────────────

/** A paper cites nothing younger than itself, except a preprint one year ahead
 *  of its registered publication year (or of the citing preprint). */
export function yearAllows(citing: CitePaper, cited: CitePaper): boolean {
    if (cited.year <= citing.year) return true;
    return cited.year === citing.year + 1 && !!(cited.arxiv || citing.arxiv);
}

export function byYearThenId(papers: Map<string, CitePaper>): (a: string, b: string) => number {
    return (a, b) => (papers.get(a)?.year ?? 0) - (papers.get(b)?.year ?? 0) || a.localeCompare(b);
}

// ── index.yaml surgery ──────────────────────────────────────────────────────

export interface CitesEdit {
    /** Ids to append to the list. */
    add: string[];
    /** Whether references were read. With nothing to list, `true` leaves
     *  `cites: []` and `false` leaves no key at all. */
    read: boolean;
}

/**
 * Applies the edits, touching `cites` lines only. Existing items and comments
 * stay where they are; new ids go after them. An entry that already lists
 * citations is never shortened.
 */
export function editCites(raw: string, edits: Map<string, CitesEdit>): string {
    const lines = raw.split("\n");
    const starts: { id: string; line: number }[] = [];
    lines.forEach((l, i) => {
        const m = /^- id:\s+(\S+)/.exec(l);
        if (m) starts.push({ id: m[1]!, line: i });
    });

    // Bottom up, so that earlier line numbers stay valid.
    for (let s = starts.length - 1; s >= 0; s--) {
        const { id, line: start } = starts[s]!;
        const edit = edits.get(id);
        if (!edit) continue;
        const { add, read } = edit;
        let end = starts[s + 1]?.line ?? lines.length;
        while (end > start + 1 && /^\s*(?:#.*)?$/.test(lines[end - 1]!)) end--;

        const at = lines.findIndex((l, i) => i > start && i < end && /^ {2}cites:/.test(l));
        if (at === -1) {
            if (add.length === 0 && !read) continue;
            const notes = lines.findIndex((l, i) => i > start && i < end && /^ {2}notes:/.test(l));
            lines.splice(notes === -1 ? end : notes, 0, `  cites: [${add.join(", ")}]`);
            continue;
        }

        const inline = /^( {2}cites:\s*)\[([^\]]*)\](.*)$/.exec(lines[at]!);
        if (inline) {
            const [, head, items, tail] = inline;
            const existing = items!.trim();
            if (add.length > 0) {
                lines[at] = `${head}[${[existing, ...add].filter(Boolean).join(", ")}]${tail}`;
            } else if (!existing && !read) {
                lines.splice(at, 1);
            }
            continue;
        }

        if (add.length === 0) continue;
        let last = at;
        let indent = "  ";
        for (let i = at + 1; i < end; i++) {
            const item = /^(\s*)- /.exec(lines[i]!);
            if (item) {
                last = i;
                indent = item[1]!;
            } else if (!/^\s*(?:#.*)?$/.test(lines[i]!)) break;
        }
        if (last === at) throw new Error(`editCites: cannot read the cites list of ${id}`);
        lines.splice(last + 1, 0, ...add.map((c) => `${indent}- ${c}`));
    }
    return lines.join("\n");
}
