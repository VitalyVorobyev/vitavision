/**
 * atlas-verify-status.ts: report the verification state of every published
 * Atlas page against the ledger at docs/atlas/verification/.
 *
 * States: unverified | stale | blocked | open-findings | unknown-source | verified
 * (precedence documented on `classify`). A report, not a gate: exit code is
 * always 0.
 *
 * Run: bun run atlas:verify-status [--json] [--state <state>]
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { classify, hashFile } from "./lib/atlas-verify.ts";
import type { Classification, PageState } from "./lib/atlas-verify.ts";
import { ledgerDir, ledgerPath, listLedgerSlugs, loadPublishedPages, readLedger } from "./lib/atlas-verify-fs.ts";
import type { AtlasPage } from "./lib/atlas-verify-fs.ts";
import { REPO_ROOT, RESEARCH_NOTES_DIR } from "./lib/paths.ts";

export const STATES: PageState[] = ["unverified", "stale", "blocked", "open-findings", "unknown-source", "verified"];

export interface StatusRow extends Classification {
    slug: string;
    kind: AtlasPage["kind"];
    domain: string;
    ledgerError: string | null;
}

export interface Summary {
    total: number;
    byState: Record<PageState, number>;
    byDomain: Record<string, Record<PageState, number>>;
}

const emptyCounts = (): Record<PageState, number> => ({
    unverified: 0,
    stale: 0,
    blocked: 0,
    "open-findings": 0,
    "unknown-source": 0,
    verified: 0,
});

export function summarize(rows: Pick<StatusRow, "state" | "domain">[]): Summary {
    const byState = emptyCounts();
    const byDomain: Record<string, Record<PageState, number>> = {};
    for (const r of rows) {
        byState[r.state]++;
        (byDomain[r.domain] ??= emptyCounts())[r.state]++;
    }
    return { total: rows.length, byState, byDomain };
}

function currentHash(repoRelPath: string): string | null {
    return hashFile(join(REPO_ROOT, repoRelPath));
}

export function buildRows(pages: AtlasPage[]): StatusRow[] {
    return pages.map((p) => {
        const { ledger, error } = readLedger(ledgerPath(p.slug, false));
        const c = error
            ? ({ state: "unverified", open: 0, detail: [] } satisfies Classification)
            : classify(p.pageHash, ledger, currentHash);
        return { slug: p.slug, kind: p.kind, domain: p.domain, ledgerError: error, ...c };
    });
}

function noteSummary(): { total: number; withLedger: number; stale: number; openFindings: number } {
    const notes = existsSync(RESEARCH_NOTES_DIR)
        ? readdirSync(RESEARCH_NOTES_DIR)
              .filter((f) => f.endsWith(".md"))
              .map((f) => f.slice(0, -3))
        : [];
    const have = new Set(listLedgerSlugs(join(ledgerDir(), "notes")));
    let stale = 0;
    let openFindings = 0;
    for (const id of notes) {
        if (!have.has(id)) continue;
        const { ledger } = readLedger(ledgerPath(id, true));
        const noteHash = hashFile(join(RESEARCH_NOTES_DIR, `${id}.md`));
        if (!ledger || !noteHash) continue;
        const c = classify(noteHash, ledger, currentHash);
        if (c.state === "stale") stale++;
        if (c.state === "open-findings") openFindings++;
    }
    return { total: notes.length, withLedger: notes.filter((n) => have.has(n)).length, stale, openFindings };
}

function main(): void {
    const args = process.argv.slice(2);
    const json = args.includes("--json");
    const stateIdx = args.indexOf("--state");
    const only = stateIdx >= 0 ? args[stateIdx + 1] : undefined;

    const pages = loadPublishedPages();
    const rows = buildRows(pages);
    const summary = summarize(rows);
    const pageSlugs = new Set(pages.map((p) => p.slug));
    const orphans = listLedgerSlugs(ledgerDir()).filter((s) => !pageSlugs.has(s));
    const notes = noteSummary();

    if (json) {
        process.stdout.write(`${JSON.stringify({ summary, orphanLedgers: orphans, notes, pages: rows }, null, 2)}\n`);
        return;
    }

    const shown = only
        ? rows.filter((r) => r.state === only)
        : rows.filter((r) => r.state !== "unverified" && r.state !== "verified");
    for (const r of shown) {
        const extra =
            r.state === "open-findings" ? ` (${r.open} unresolved)` : r.detail.length ? ` (${r.detail[0]})` : "";
        console.log(
            `${r.state.padEnd(15)} ${r.slug}${extra}${r.ledgerError ? ` [ledger invalid: ${r.ledgerError}]` : ""}`,
        );
    }
    if (shown.length > 0) console.log("");

    console.log("Atlas verification status");
    console.log(`  published pages: ${summary.total}`);
    for (const s of STATES) console.log(`  ${s.padEnd(15)} ${summary.byState[s]}`);
    console.log("  by domain (unverified / stale / blocked / open / unknown-src / verified):");
    for (const d of Object.keys(summary.byDomain).sort()) {
        const c = summary.byDomain[d] ?? emptyCounts();
        console.log(
            `    ${d.padEnd(18)} ${STATES.map((s) => String(c[s]).padStart(3)).join(" ")}  (${STATES.reduce((n, s) => n + c[s], 0)})`,
        );
    }
    console.log(
        `  notes: ${notes.total} total, ${notes.withLedger} with ledger, ${notes.stale} stale, ${notes.openFindings} with open findings`,
    );
    if (orphans.length > 0) console.log(`  orphan ledgers (no published page): ${orphans.join(", ")}`);
}

if (import.meta.main) main();
