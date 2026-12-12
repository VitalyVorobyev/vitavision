/**
 * Verification-ledger core: zod schemas, hashing, source-cache resolution,
 * quote checking and status classification. Pure (no network); the only disk
 * access is in the small `*FromDisk` helpers, which take the repo root as a
 * parameter so tests can point them at a fixture directory.
 *
 * The ledger lives at docs/atlas/verification/<slug>.json (pages) and
 * docs/atlas/verification/notes/<source-id>.json (research notes). It is never
 * deployed and never imported from src/**. See docs/atlas/verification/README.md.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

import type { RawIndexEntry } from "./papers-index.ts";
import { sourceKeyMap } from "./papers-index.ts";
import { parseSourceRef } from "./source-ref.ts";

// ── Schemas ──────────────────────────────────────────────────────────────────

/**
 * `match` and `derived` are verified entries (no finding). `derived` is a
 * statement the page computes or deduces itself from quantities that are in a
 * source; the verifier checks the derivation and quotes the source inputs.
 * An incorrect derivation is a `mismatch`.
 */
export const verdictSchema = z.enum(["match", "derived", "mismatch", "not-in-source", "unverifiable"]);
export type Verdict = z.infer<typeof verdictSchema>;

export const itemCategorySchema = z.enum([
    "equation",
    "constant",
    "figure",
    "attribution",
    "definition",
    "relation",
    "code",
    "derivation",
    /** An implementation choice (offset table, border margin, ...) presented as the paper's. */
    "implementation-detail",
    "other",
]);
export type ItemCategory = z.infer<typeof itemCategorySchema>;

export const resolutionSchema = z.object({
    status: z.enum(["fixed", "accepted", "wontfix"]),
    /** Commit sha, PR reference or note path that resolved the finding. */
    ref: z.string().min(1),
    date: z.iso.date(),
});
export type Resolution = z.infer<typeof resolutionSchema>;

/** A non-match claim verdict. Full detail. */
export const findingSchema = z.object({
    id: z.string().min(1),
    /** The claim, quoted from the page (or note). */
    claim: z.string().min(1),
    /** Heading and/or line the claim sits under. */
    location: z.string().min(1),
    verdict: verdictSchema.exclude(["match", "derived"]),
    /** Claim category; optional so ledgers written before it existed stay valid. */
    category: itemCategorySchema.optional(),
    /** Verbatim source text; null when the source has nothing relevant. */
    sourceQuote: z.string().nullable(),
    sourceLocator: z.string().nullable(),
    /** Source id the quote was taken from. */
    sourceId: z.string().nullable().default(null),
    /** true: quote found in the cache; false: NOT found; null: no quote given. */
    quoteVerified: z.boolean().nullable().default(null),
    note: z.string(),
    proposedFix: z.string().nullable(),
    resolution: resolutionSchema.nullable(),
});
export type Finding = z.infer<typeof findingSchema>;

/** A `match` verdict, stored compactly. */
export const matchSchema = z.object({
    id: z.string().min(1),
    claim: z.string().min(1),
    sourceQuote: z.string().min(1),
    sourceLocator: z.string().min(1),
    sourceId: z.string().nullable().default(null),
    quoteVerified: z.boolean().default(true),
});
export type Match = z.infer<typeof matchSchema>;

/** A `derived` verdict: the page's own computation from quoted source inputs. */
export const derivedSchema = matchSchema.extend({
    /** The verifier's check of the derivation (inputs, arithmetic, conclusion). */
    note: z.string().default(""),
});
export type Derived = z.infer<typeof derivedSchema>;

/** A stated assumption/failure condition the source insists on and the page omits. */
export const omissionSchema = z.object({
    id: z.string().min(1),
    description: z.string().min(1),
    location: z.string().nullable(),
    sourceQuote: z.string().nullable(),
    sourceLocator: z.string().nullable(),
    sourceId: z.string().nullable().default(null),
    proposedFix: z.string().nullable(),
    resolution: resolutionSchema.nullable(),
});
export type Omission = z.infer<typeof omissionSchema>;

export const ledgerSourceSchema = z.object({
    /** Source id (paper id, `repo:<url>@<sha>`, `doc:<path>`) or "" when unresolved. */
    id: z.string(),
    /** Repo-relative cache path, or null when no cache file was readable. */
    cacheFile: z.string().nullable(),
    /** sha256 of that file's bytes, or null alongside a null cacheFile. */
    cacheHash: z.string().nullable(),
    /** Present when the ref could not be read (blocked / unresolved). */
    reason: z.string().optional(),
});
export type LedgerSource = z.infer<typeof ledgerSourceSchema>;

export const countsSchema = z.object({
    match: z.number().int().nonnegative(),
    /** Defaults to 0 so ledgers written before `derived` existed stay valid. */
    derived: z.number().int().nonnegative().default(0),
    mismatch: z.number().int().nonnegative(),
    "not-in-source": z.number().int().nonnegative(),
    unverifiable: z.number().int().nonnegative(),
});
export type Counts = z.infer<typeof countsSchema>;

export const ledgerStatusSchema = z.enum(["verified", "verified-with-findings", "blocked"]);
export type LedgerStatus = z.infer<typeof ledgerStatusSchema>;

export const ledgerSchema = z
    .object({
        slug: z.string().min(1),
        kind: z.enum(["algorithm", "model", "concept", "note"]),
        verifiedAt: z.iso.date(),
        /** Model id of the verifier subagent (e.g. "claude-sonnet-5-5"). */
        verifier: z.string().min(1),
        /** sha256 of the verified file (the page, or the note for kind "note"). */
        pageHash: z.string().regex(/^[0-9a-f]{64}$/),
        sources: z.array(ledgerSourceSchema),
        status: ledgerStatusSchema,
        /** Why the entry is blocked; required iff status is "blocked". */
        blockedReason: z.string().optional(),
        counts: countsSchema,
        matches: z.array(matchSchema),
        derived: z.array(derivedSchema).default([]),
        findings: z.array(findingSchema),
        omissions: z.array(omissionSchema),
        /** Slugs whose sources were borrowed (source-less concept pages). */
        sourcesDerivedFrom: z.array(z.string()).optional(),
        /** Free text, e.g. "re-verified after fixes". */
        runNote: z.string().optional(),
    })
    .superRefine((l, ctx) => {
        const expected = countVerdicts(l.matches, l.findings, l.derived);
        for (const k of Object.keys(expected) as (keyof Counts)[]) {
            if (l.counts[k] !== expected[k]) {
                ctx.addIssue({
                    code: "custom",
                    message: `counts.${k} is ${l.counts[k]} but the entries sum to ${expected[k]}`,
                    path: ["counts", k],
                });
            }
        }
        if (l.status === "blocked" && !l.blockedReason) {
            ctx.addIssue({ code: "custom", message: "blocked status requires blockedReason", path: ["blockedReason"] });
        }
        if (l.status === "verified" && (l.findings.length > 0 || l.omissions.length > 0)) {
            ctx.addIssue({
                code: "custom",
                message: "status verified must have no findings or omissions",
                path: ["status"],
            });
        }
        if (l.status === "verified-with-findings" && l.findings.length === 0 && l.omissions.length === 0) {
            ctx.addIssue({
                code: "custom",
                message: "verified-with-findings needs a finding or omission",
                path: ["status"],
            });
        }
        const ids = [...l.matches, ...l.derived, ...l.findings, ...l.omissions].map((e) => e.id);
        if (new Set(ids).size !== ids.length) {
            ctx.addIssue({
                code: "custom",
                message: "entry ids must be unique within a ledger file",
                path: ["findings"],
            });
        }
    });
export type Ledger = z.infer<typeof ledgerSchema>;

export function countVerdicts(matches: Match[], findings: Finding[], derived: Derived[] = []): Counts {
    const c: Counts = {
        match: matches.length,
        derived: derived.length,
        mismatch: 0,
        "not-in-source": 0,
        unverifiable: 0,
    };
    for (const f of findings) c[f.verdict]++;
    return c;
}

/** Verifier subagent output (Verify contract in _shared/subagent-prompts.md). */
export const verifierItemSchema = z.object({
    id: z.string().min(1),
    claim: z.string().min(1),
    location: z.string().min(1),
    category: itemCategorySchema.default("other"),
    verdict: verdictSchema,
    source_id: z.string().nullable().default(null),
    source_quote: z.string().nullable().default(null),
    source_locator: z.string().nullable().default(null),
    // Verifiers often send `null` for an empty note; treat it as empty.
    note: z
        .string()
        .nullish()
        .transform((v) => v ?? ""),
    proposed_fix: z.string().nullable().default(null),
});
export type VerifierItem = z.infer<typeof verifierItemSchema>;

const verifierOmissionObjectSchema = z.object({
    id: z.string().min(1),
    description: z.string().min(1),
    location: z.string().nullable().default(null),
    source_id: z.string().nullable().default(null),
    source_quote: z.string().nullable().default(null),
    source_locator: z.string().nullable().default(null),
    proposed_fix: z.string().nullable().default(null),
});

/** A verifier may send an omission as a bare sentence; it gets a positional id. */
export const verifierOmissionsSchema = z
    .array(z.union([z.string().min(1), verifierOmissionObjectSchema]))
    .transform((list) =>
        list.map((o, i) =>
            typeof o === "string"
                ? verifierOmissionObjectSchema.parse({ id: `o${String(i + 1).padStart(3, "0")}`, description: o })
                : o,
        ),
    );

/** A problem with a source itself (e.g. `source_version_mismatch`, `text-empty`); stored in the source row's `reason`. */
export const verifierSourceIssueSchema = z.object({
    source_id: z.string().min(1),
    issue: z.string().min(1),
    reason: z
        .string()
        .nullish()
        .transform((v) => v ?? ""),
});
export type VerifierSourceIssue = z.infer<typeof verifierSourceIssueSchema>;

/**
 * Tolerant input, strict output: unknown keys are dropped (verifiers also send
 * `counts`/`status`, which are ignored; the helper always recomputes both).
 */
export const verifierOutputSchema = z.object({
    slug: z.string().min(1),
    items: z.array(verifierItemSchema),
    omissions: verifierOmissionsSchema.default([]),
    source_issues: z.array(verifierSourceIssueSchema).default([]),
    /** Reason string when the subagent could read no source at all. */
    blocked: z.string().nullable().default(null),
});
export type VerifierOutput = z.infer<typeof verifierOutputSchema>;

// ── Hashing ──────────────────────────────────────────────────────────────────

export function sha256(data: string | Buffer): string {
    return createHash("sha256").update(data).digest("hex");
}

export function hashFile(absPath: string): string | null {
    return existsSync(absPath) ? sha256(readFileSync(absPath)) : null;
}

// ── Source resolution ────────────────────────────────────────────────────────

export interface ResolvedFile {
    /** Repo-relative POSIX path. */
    path: string;
    exists: boolean;
    /** Text-searchable (txt/html/md); pdf is readable only through the Read tool. */
    searchable: boolean;
}

export interface ResolvedSource {
    /** The ref as written in frontmatter. */
    ref: string;
    kind: "paper" | "repo" | "doc";
    /** Index entry id, or "" when the ref is not registered. */
    id: string;
    files: ResolvedFile[];
    /** True when at least one cache file exists. */
    readable: boolean;
    /** Command that populates a missing cache; null when nothing can help. */
    fetchCommand: string | null;
    /** Set when the ref cannot be resolved at all. */
    problem?: string;
    /** Index title (papers), used for the cache/index version hint. */
    title?: string;
}

export function repoCacheDir(entry: RawIndexEntry): string | null {
    const m = /github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(entry.repo ?? "");
    if (!m || !entry.commit) return null;
    return `docs/sources/.cache/repo/${m[1]}/${m[2]}/${entry.commit}`;
}

/**
 * Maps one frontmatter source ref to its cache files. `exists` is injected so
 * the function is pure.
 */
export function resolveSourceRef(
    ref: string,
    index: Map<string, RawIndexEntry>,
    exists: (repoRelPath: string) => boolean,
): ResolvedSource {
    const { kind, key } = parseSourceRef(ref);
    const entry = index.get(key);
    if (!entry) {
        return {
            ref,
            kind,
            id: "",
            files: [],
            readable: false,
            fetchCommand: null,
            problem: `not registered in docs/papers/index.yaml (looked up ${key})`,
        };
    }
    const mk = (path: string, searchable: boolean): ResolvedFile => ({ path, exists: exists(path), searchable });
    let files: ResolvedFile[];
    let fetchCommand: string | null;
    if (kind === "paper") {
        files = [
            mk(`docs/papers/.cache/${entry.id}.txt`, true),
            ...(entry.arxiv ? [mk(`docs/papers/.cache/${entry.id}.html`, true)] : []),
            mk(`docs/papers/.cache/${entry.pdf ?? `${entry.id}.pdf`}`, false),
        ];
        fetchCommand = `bun run papers:fetch ${entry.id}`;
    } else if (kind === "repo") {
        const dir = repoCacheDir(entry);
        files = dir ? [mk(`${dir}/README.md`, true), mk(`${dir}/meta.json`, true)] : [];
        fetchCommand = `bun run sources:fetch-repo ${entry.id}`;
    } else {
        // doc: the file itself is the source; it is committed, so never absent in a clean clone.
        files = entry.path ? [mk(entry.path, true)] : [];
        fetchCommand = null;
    }
    return {
        ref,
        kind,
        id: kind === "paper" ? entry.id : ref,
        files,
        readable: files.some((f) => f.exists),
        fetchCommand,
        ...(entry.title ? { title: entry.title } : {}),
    };
}

// ── Cache quality gate ───────────────────────────────────────────────────────

/** Fewer non-whitespace characters than this means the text layer is effectively empty (scanned PDF). */
export const TEXT_EMPTY_THRESHOLD = 200;

const alnum = (s: string): string =>
    s
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Diagnostics for one searchable cache file's text. `text-empty` means the
 * verifier must read the PDF pages. `title-not-found` is a hint only: the
 * index title does not appear in the first part of the text, so the cache may
 * be a different version (preprint vs journal) than the index cites; the
 * verifier reports `source_version_mismatch` when the content differs.
 */
export function cacheDiagnostics(text: string, filePath: string, title?: string): string[] {
    const out: string[] = [];
    const chars = text.replace(/\s+/g, "").length;
    if (chars < TEXT_EMPTY_THRESHOLD) {
        out.push(`text-empty (${chars} non-space chars): scanned PDF? read the PDF pages with the Read tool`);
        return out;
    }
    if (title && filePath.endsWith(".txt") && !alnum(text.slice(0, 6000)).includes(alnum(title))) {
        out.push(
            `index title not found in the first 6000 chars: cache may be a different version than the index cites (report source_version_mismatch if the content differs)`,
        );
    }
    return out;
}

export function buildSourceIndex(entries: RawIndexEntry[]): Map<string, RawIndexEntry> {
    return sourceKeyMap(entries, []);
}

/** Ledger `sources` rows for a set of resolved sources (hashes computed here, never typed). */
export function ledgerSourcesFor(resolved: ResolvedSource[], repoRoot: string): LedgerSource[] {
    const rows: LedgerSource[] = [];
    for (const r of resolved) {
        const present = r.files.filter((f) => f.exists);
        if (present.length === 0) {
            rows.push({
                id: r.id || r.ref,
                cacheFile: null,
                cacheHash: null,
                reason:
                    r.problem ?? `no cache file present (expected ${r.files.map((f) => f.path).join(", ") || "none"})`,
            });
            continue;
        }
        for (const f of present) {
            rows.push({ id: r.id, cacheFile: f.path, cacheHash: hashFile(join(repoRoot, f.path)) });
        }
    }
    return rows;
}

// ── Quote checking ───────────────────────────────────────────────────────────

/** Collapse whitespace, fold compatibility forms (ligatures, full-width), drop soft hyphens. */
export function normalizeForQuote(s: string): string {
    return s.normalize("NFKC").replace(/­/g, "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
}

/** Crude HTML to text: drop script/style, strip tags, decode the common entities. */
export function htmlToText(html: string): string {
    return html
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&");
}

/** `grep -F` after whitespace normalisation: is `quote` a contiguous substring of any haystack? */
export function quoteInTexts(quote: string, texts: string[]): boolean {
    const q = normalizeForQuote(quote);
    if (q.length === 0) return false;
    return texts.some((t) => normalizeForQuote(t).includes(q));
}

/** Loads the searchable text of every existing searchable file (html is tag-stripped). */
export function loadSearchableTexts(files: ResolvedFile[], repoRoot: string): string[] {
    const out: string[] = [];
    for (const f of files) {
        if (!f.exists || !f.searchable) continue;
        const raw = readFileSync(join(repoRoot, f.path), "utf-8");
        out.push(f.path.endsWith(".html") ? htmlToText(raw) : raw);
    }
    return out;
}

// ── Verifier output -> ledger ────────────────────────────────────────────────

export interface BuildLedgerInput {
    slug: string;
    kind: Ledger["kind"];
    verifier: string;
    verifiedAt: string;
    pageHash: string;
    sources: LedgerSource[];
    output: VerifierOutput;
    /** source id -> searchable texts. The "" key holds every source's text (fallback). */
    textsBySource: Map<string, string[]>;
    /** Why every source was unreadable; set by the caller to force `blocked`. */
    blockedReason?: string | undefined;
    sourcesDerivedFrom?: string[] | undefined;
    runNote?: string | undefined;
}

export interface BuildLedgerResult {
    ledger: Ledger;
    /** Items whose `match` quote was not found and were downgraded to `unverifiable`. */
    downgraded: string[];
    /** Non-match items whose quote was not found in the cache (verdict kept, flagged). */
    unconfirmedQuotes: string[];
}

export function buildLedger(input: BuildLedgerInput): BuildLedgerResult {
    const { output } = input;
    const downgraded: string[] = [];
    const unconfirmedQuotes: string[] = [];
    const matches: Match[] = [];
    const derived: Derived[] = [];
    const findings: Finding[] = [];

    const textsFor = (sourceId: string | null): string[] => {
        if (sourceId && input.textsBySource.has(sourceId)) return input.textsBySource.get(sourceId) ?? [];
        return input.textsBySource.get("") ?? [];
    };

    for (const it of output.items) {
        const quote = it.source_quote?.trim() ? it.source_quote : null;
        const found = quote ? quoteInTexts(quote, textsFor(it.source_id)) : null;
        const common = {
            id: it.id,
            claim: it.claim,
            sourceId: it.source_id,
            quoteVerified: found,
        };
        if (it.verdict === "match" || it.verdict === "derived") {
            if (quote && it.source_locator && found) {
                const entry = { ...common, sourceQuote: quote, sourceLocator: it.source_locator, quoteVerified: true };
                if (it.verdict === "match") matches.push(entry);
                else derived.push({ ...entry, note: it.note });
                continue;
            }
            // A match/derived without a (locatable, found) quote is invalid: downgrade.
            const what = it.verdict;
            const why = !quote
                ? `${what} verdict carried no quote`
                : !it.source_locator
                  ? `${what} verdict carried no locator`
                  : `${what} quote not found in the cached source text`;
            downgraded.push(`${it.id}: ${why}`);
            findings.push({
                ...common,
                location: it.location,
                verdict: "unverifiable",
                category: it.category,
                sourceQuote: quote,
                sourceLocator: it.source_locator,
                note: `Downgraded from ${what} by the orchestrator check (${why}). ${it.note}`.trim(),
                proposedFix: it.proposed_fix,
                resolution: null,
            });
            continue;
        }
        if (quote && found === false) unconfirmedQuotes.push(`${it.id} (${it.verdict})`);
        findings.push({
            ...common,
            location: it.location,
            verdict: it.verdict,
            category: it.category,
            sourceQuote: quote,
            sourceLocator: it.source_locator,
            note:
                quote && found === false
                    ? `QUOTE NOT FOUND in cache: read the source passage before acting. ${it.note}`.trim()
                    : it.note,
            proposedFix: it.proposed_fix,
            resolution: null,
        });
    }

    const omissions: Omission[] = output.omissions.map((o) => ({
        id: o.id,
        description: o.description,
        location: o.location,
        sourceQuote: o.source_quote,
        sourceLocator: o.source_locator,
        sourceId: o.source_id,
        proposedFix: o.proposed_fix,
        resolution: null,
    }));

    const blockedReason = input.blockedReason ?? output.blocked ?? undefined;
    const status: LedgerStatus = blockedReason
        ? "blocked"
        : findings.length === 0 && omissions.length === 0
          ? "verified"
          : "verified-with-findings";

    const ledger: Ledger = {
        slug: input.slug,
        kind: input.kind,
        verifiedAt: input.verifiedAt,
        verifier: input.verifier,
        pageHash: input.pageHash,
        sources: applySourceIssues(input.sources, output.source_issues),
        status,
        ...(blockedReason ? { blockedReason } : {}),
        counts: countVerdicts(matches, findings, derived),
        matches,
        derived,
        findings,
        omissions,
        ...(input.sourcesDerivedFrom ? { sourcesDerivedFrom: input.sourcesDerivedFrom } : {}),
        ...(input.runNote ? { runNote: input.runNote } : {}),
    };
    return { ledger: ledgerSchema.parse(ledger), downgraded, unconfirmedQuotes };
}

/** Appends each reported source issue to the `reason` of that source's rows. */
export function applySourceIssues(sources: LedgerSource[], issues: VerifierSourceIssue[]): LedgerSource[] {
    if (issues.length === 0) return sources;
    return sources.map((row) => {
        const mine = issues.filter((i) => i.source_id === row.id);
        if (mine.length === 0) return row;
        const text = mine.map((i) => (i.reason ? `${i.issue}: ${i.reason}` : i.issue)).join("; ");
        return { ...row, reason: row.reason ? `${row.reason}; ${text}` : text };
    });
}

/**
 * Owner decision: Opus verifies every page. A ledger written by any other
 * model is allowed (a plain warning, never a failure) but should be re-run.
 */
export function nonOpusWarning(ledger: Ledger): string | null {
    if (/opus/i.test(ledger.verifier)) return null;
    return `verifier ${ledger.verifier} is not an Opus model; Opus verifies every page, so re-run this page with Opus.`;
}

// ── Status classification ────────────────────────────────────────────────────

export type PageState = "unverified" | "stale" | "unknown-source" | "open-findings" | "blocked" | "verified";

export interface Classification {
    state: PageState;
    /** Unresolved findings + omissions (meaningful for open-findings). */
    open: number;
    /** Human-readable reasons for stale / unknown-source. */
    detail: string[];
}

export function openFindingCount(ledger: Ledger): number {
    return (
        ledger.findings.filter((f) => f.resolution === null).length +
        ledger.omissions.filter((o) => o.resolution === null).length
    );
}

/**
 * Precedence: unverified (no ledger) > stale (page or any present source cache
 * changed) > blocked > open-findings > unknown-source (a recorded cache file is
 * absent on this machine, so staleness cannot be judged) > verified.
 *
 * `currentHash(path)` returns the sha256 of a repo-relative file, or null when
 * the file is absent. Cache files are gitignored, so absent is normal.
 */
export function classify(
    currentPageHash: string,
    ledger: Ledger | null,
    currentHash: (repoRelPath: string) => string | null,
): Classification {
    if (!ledger) return { state: "unverified", open: 0, detail: [] };
    const detail: string[] = [];
    if (ledger.pageHash !== currentPageHash) detail.push("page file changed since verification");
    const absent: string[] = [];
    for (const s of ledger.sources) {
        if (!s.cacheFile || !s.cacheHash) continue;
        const now = currentHash(s.cacheFile);
        if (now === null) absent.push(s.cacheFile);
        else if (now !== s.cacheHash) detail.push(`source cache changed: ${s.cacheFile}`);
    }
    const open = openFindingCount(ledger);
    if (detail.length > 0) return { state: "stale", open, detail };
    if (ledger.status === "blocked") return { state: "blocked", open, detail: [ledger.blockedReason ?? ""] };
    if (open > 0) return { state: "open-findings", open, detail: [] };
    if (absent.length > 0) {
        return { state: "unknown-source", open, detail: absent.map((p) => `cache absent on this machine: ${p}`) };
    }
    return { state: "verified", open, detail: [] };
}
