/**
 * Disk-facing helpers for the verification ledger CLIs: enumerate published
 * Atlas pages, locate/read ledger files. Kept apart from atlas-verify.ts so
 * that module stays pure.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { algoSlug, conceptSlug, loadMarkdownDir, modelSlug } from "./content-kinds.ts";
import { ledgerSchema, sha256 } from "./atlas-verify.ts";
import type { Ledger } from "./atlas-verify.ts";
import { REPO_ROOT } from "./paths.ts";

export type PageKind = "algorithm" | "model" | "concept";

export interface AtlasPage {
    slug: string;
    kind: PageKind;
    /** Repo-relative path, POSIX. */
    path: string;
    domain: string;
    quality: string | null;
    /** `sources.primary` + `sources.references[]`, as written. */
    sourceRefs: string[];
    primary: string | null;
    pageHash: string;
    /** Slugs this page points to, with how: `relation`, `prerequisite`, `link`. Forward edges only. */
    pointsTo: { slug: string; via: ("relation" | "prerequisite" | "link")[] }[];
}

/** `/atlas/<slug>` links in a page body (narrative routes excluded). */
export function inlineAtlasLinks(body: string): string[] {
    const out = new Set<string>();
    for (const m of body.matchAll(/\/atlas\/([a-z0-9][a-z0-9-]*)/g)) {
        const slug = m[1];
        if (slug && slug !== "narratives") out.add(slug);
    }
    return [...out];
}

/** Merges the three pointer kinds into one ordered, deduplicated list (self excluded). */
export function collectPointers(
    self: string,
    data: { relations?: unknown; prerequisites?: unknown },
    body: string,
): AtlasPage["pointsTo"] {
    const via = new Map<string, Set<"relation" | "prerequisite" | "link">>();
    const add = (slug: unknown, how: "relation" | "prerequisite" | "link"): void => {
        if (typeof slug !== "string" || slug === self) return;
        (via.get(slug) ?? via.set(slug, new Set()).get(slug))?.add(how);
    };
    if (Array.isArray(data.relations)) {
        for (const r of data.relations) add((r as { target?: unknown } | null)?.target, "relation");
    }
    if (Array.isArray(data.prerequisites)) for (const p of data.prerequisites) add(p, "prerequisite");
    for (const l of inlineAtlasLinks(body)) add(l, "link");
    return [...via].map(([slug, v]) => ({ slug, via: [...v] }));
}

export interface RelatedSource {
    slug: string;
    via: string[];
    /** The target page's `sources.primary`; null when it has none or the page is unknown. */
    primary: string | null;
}

/** Primary sources of the pages `page` points to, excluding refs the page already lists. */
export function relatedSources(page: AtlasPage, bySlug: Map<string, AtlasPage>): RelatedSource[] {
    const own = new Set(page.sourceRefs);
    return page.pointsTo
        .map((p) => ({ slug: p.slug, via: p.via, primary: bySlug.get(p.slug)?.primary ?? null }))
        .filter((r) => r.primary === null || !own.has(r.primary));
}

const KIND_DIRS: { kind: PageKind; dir: string; slugFn: (f: string) => string }[] = [
    { kind: "algorithm", dir: "content/algorithms", slugFn: algoSlug },
    { kind: "model", dir: "content/models", slugFn: modelSlug },
    { kind: "concept", dir: "content/concepts", slugFn: conceptSlug },
];

/** Published = not `draft` and not `dev`, the same filter the validator applies. */
export function loadPublishedPages(repoRoot: string = REPO_ROOT, includeDrafts = false): AtlasPage[] {
    const pages: AtlasPage[] = [];
    for (const { kind, dir, slugFn } of KIND_DIRS) {
        for (const e of loadMarkdownDir(join(repoRoot, dir), slugFn)) {
            if (!includeDrafts && (e.data.draft === true || e.data.dev === true)) continue;
            const path = `${dir}/${e.file}`;
            const sources = (e.data.sources ?? {}) as { primary?: unknown; references?: unknown };
            const primary = typeof sources.primary === "string" ? sources.primary : null;
            const refs = Array.isArray(sources.references)
                ? sources.references.filter((r): r is string => typeof r === "string")
                : [];
            pages.push({
                slug: e.slug,
                kind,
                path,
                domain: typeof e.data.domain === "string" ? e.data.domain : "(none)",
                quality: typeof e.data.quality === "string" ? e.data.quality : null,
                sourceRefs: [...(primary ? [primary] : []), ...refs],
                primary,
                pageHash: sha256(readFileSync(join(repoRoot, path))),
                pointsTo: collectPointers(e.slug, e.data, e.content),
            });
        }
    }
    return pages.sort((a, b) => a.slug.localeCompare(b.slug));
}

export function ledgerDir(repoRoot: string = REPO_ROOT): string {
    return join(repoRoot, "docs", "atlas", "verification");
}

export function ledgerPath(slug: string, isNote: boolean, repoRoot: string = REPO_ROOT): string {
    return join(ledgerDir(repoRoot), ...(isNote ? ["notes"] : []), `${slug}.json`);
}

export interface LedgerRead {
    ledger: Ledger | null;
    error: string | null;
}

export function readLedger(path: string): LedgerRead {
    if (!existsSync(path)) return { ledger: null, error: null };
    try {
        const parsed = ledgerSchema.safeParse(JSON.parse(readFileSync(path, "utf-8")));
        if (!parsed.success)
            return {
                ledger: null,
                error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
            };
        return { ledger: parsed.data, error: null };
    } catch (err) {
        return { ledger: null, error: `unreadable JSON: ${String(err)}` };
    }
}

export function writeLedger(path: string, ledger: Ledger): void {
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, `${JSON.stringify(ledger, null, 2)}\n`, "utf-8");
}

/** Slugs that have a ledger file in `dir` (page ledgers: top level; notes: notes/). */
export function listLedgerSlugs(dir: string): string[] {
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
        .filter((f) => f.endsWith(".json"))
        .map((f) => f.slice(0, -".json".length));
}
