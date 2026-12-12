/**
 * atlas-verify.ts: helper commands for the `atlas-verify` skill.
 *
 *   resolve <slug>... [--note <source-id>...]   print each page's sources, the real cache
 *                                               files, which exist, and the fetch command
 *   write <verifier.json> --verifier <model-id> [--note] [--extra-sources a,b] [--derived-from s1,s2]
 *                         [--run-note "<text>"] [--date YYYY-MM-DD]
 *                                               sanity-check the verifier output (quotes grep'd
 *                                               in the cache), compute every hash, write the ledger
 *   resolve-finding <slug> <finding-id> --status fixed|accepted|wontfix --ref <ref> [--note]
 *                                               record a resolution on one finding/omission
 *   check                                       schema-validate every ledger file
 *
 * Source ids cited by items are added to the ledger's sources automatically.
 * Hashes are always computed here, never typed by hand. Run via
 * `bun run atlas:verify <command>`.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
    buildLedger,
    buildSourceIndex,
    ledgerSourcesFor,
    loadSearchableTexts,
    cacheDiagnostics,
    htmlToText,
    nonOpusWarning,
    resolveSourceRef,
    sha256,
    verifierOutputSchema,
} from "./lib/atlas-verify.ts";
import type { ResolvedSource } from "./lib/atlas-verify.ts";
import {
    ledgerDir,
    ledgerPath,
    loadPublishedPages,
    readLedger,
    relatedSources,
    writeLedger,
} from "./lib/atlas-verify-fs.ts";
import { loadIndexEntries } from "./lib/papers-index.ts";
import { PAPERS_INDEX_PATH, REPO_ROOT, RESEARCH_NOTES_DIR } from "./lib/paths.ts";

function flag(args: string[], name: string): string | undefined {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
}

const VALUE_FLAGS = ["--verifier", "--extra-sources", "--derived-from", "--run-note", "--date", "--status", "--ref"];

/** Arguments that are neither flags nor the value of a value-taking flag. */
function positional(args: string[]): string[] {
    return args.filter((a, i) => !a.startsWith("--") && !VALUE_FLAGS.includes(args[i - 1] ?? ""));
}

function today(): string {
    return new Date().toISOString().slice(0, 10);
}

const fileExists = (p: string): boolean => existsSync(join(REPO_ROOT, p));

function resolveAll(refs: string[]): ResolvedSource[] {
    const index = buildSourceIndex(loadIndexEntries(PAPERS_INDEX_PATH));
    return refs.map((r) => resolveSourceRef(r, index, fileExists));
}

function printResolved(refs: string[], markPrimary: boolean, indent: string): void {
    for (const r of resolveAll(refs)) {
        console.log(`${indent}${r.ref}${markPrimary && r.ref === refs[0] ? "  [primary]" : ""}`);
        if (r.problem) console.log(`${indent}  PROBLEM: ${r.problem}`);
        for (const f of r.files) {
            console.log(
                `${indent}  ${f.exists ? "present" : "MISSING"} ${f.path}${f.searchable ? "" : "  (pdf: Read tool only)"}`,
            );
            if (!f.exists || !f.searchable) continue;
            const raw = readFileSync(join(REPO_ROOT, f.path), "utf-8");
            const text = f.path.endsWith(".html") ? htmlToText(raw) : raw;
            for (const d of cacheDiagnostics(text, f.path, r.title)) console.log(`${indent}    FLAG ${d}`);
        }
        if (!r.readable && r.fetchCommand) console.log(`${indent}  fetch: ${r.fetchCommand}`);
        else if (!r.readable) console.log(`${indent}  no fetch command applies`);
    }
}

function cmdResolve(args: string[]): void {
    const isNote = args.includes("--note");
    const names = args.filter((a) => !a.startsWith("--"));
    if (names.length === 0) fail("usage: resolve <slug>... | resolve --note <source-id>...");
    const allPages = loadPublishedPages(REPO_ROOT, true);
    const pages = new Map(allPages.map((p) => [p.slug, p]));
    for (const name of names) {
        if (isNote) {
            printResolved([name], false, "  ");
            continue;
        }
        const page = pages.get(name);
        if (!page) {
            console.log(`${name}: no such page`);
            continue;
        }
        const refs = page.sourceRefs;
        console.log(
            `${name} (${page.kind}, ${page.path})${refs.length === 0 ? "  NO sources: block or derive from cited pages" : ""}`,
        );
        printResolved(refs, true, "  ");
        const related = relatedSources(page, pages);
        console.log(`  related sources (pages this page points to; check a claim about method X against X's source):`);
        if (related.length === 0) console.log("    (none)");
        for (const rel of related) {
            if (!rel.primary) {
                console.log(`    ${rel.slug} [${rel.via.join(", ")}]  no primary source`);
                continue;
            }
            console.log(`    ${rel.slug} [${rel.via.join(", ")}]`);
            printResolved([rel.primary], false, "      ");
        }
    }
}

function cmdWrite(args: string[]): void {
    const file = positional(args)[0];
    const verifier = flag(args, "--verifier");
    if (!file || !verifier) fail("usage: write <verifier.json> --verifier <model-id> [--note] ...");
    const isNote = args.includes("--note");
    const parsed = verifierOutputSchema.safeParse(JSON.parse(readFileSync(file, "utf-8")));
    if (!parsed.success) {
        fail(
            `verifier output invalid:\n${parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")}`,
        );
    }
    const output = parsed.data;
    const slug = output.slug;

    let refs: string[];
    let kind: "algorithm" | "model" | "concept" | "note";
    let subjectPath: string;
    if (isNote) {
        kind = "note";
        // A note's source is the paper/repo/doc it was extracted from; the note id is the source id.
        refs = [slug];
        subjectPath = join(RESEARCH_NOTES_DIR, `${slug}.md`);
    } else {
        const page = loadPublishedPages(REPO_ROOT, true).find((p) => p.slug === slug);
        if (!page) fail(`no page with slug ${slug}`);
        kind = page.kind;
        refs = page.sourceRefs;
        subjectPath = join(REPO_ROOT, page.path);
    }
    const extra = (flag(args, "--extra-sources") ?? "").split(",").filter(Boolean);
    // Related sources the verifier actually cited (items/omissions `source_id`) are
    // recorded automatically, so the ledger hashes exactly the sources it used.
    const index = buildSourceIndex(loadIndexEntries(PAPERS_INDEX_PATH));
    const listed = new Set(resolveAll(refs).flatMap((r) => [r.ref, r.id]));
    const used = [...output.items, ...output.omissions].map((i) => i.source_id).filter((x): x is string => !!x);
    const auto: string[] = [];
    for (const id of new Set(used)) {
        if (listed.has(id) || extra.includes(id)) continue;
        if (resolveSourceRef(id, index, fileExists).problem) {
            console.log(`  WARNING: source_id ${id} is not registered; its quotes are checked against all sources`);
        } else auto.push(id);
    }
    if (auto.length > 0) console.log(`  related sources recorded from item source_ids: ${auto.join(", ")}`);
    refs = [...new Set([...refs, ...extra, ...auto])];
    if (!existsSync(subjectPath)) fail(`subject file missing: ${subjectPath}`);

    const resolved = resolveAll(refs);
    const sources = ledgerSourcesFor(resolved, REPO_ROOT);
    const textsBySource = new Map<string, string[]>();
    const all: string[] = [];
    for (const r of resolved) {
        const t = loadSearchableTexts(r.files, REPO_ROOT);
        if (r.id) textsBySource.set(r.id, t);
        all.push(...t);
    }
    textsBySource.set("", all);

    const primaryReadable = resolved[0]?.readable ?? false;
    const noneReadable = !resolved.some((r) => r.readable);
    const blockedReason =
        refs.length === 0
            ? "no source: page has no sources and none were derived"
            : !primaryReadable && !isNote
              ? `primary source unreadable: ${sources[0]?.reason ?? resolved[0]?.ref}`
              : noneReadable
                ? "no source cache readable"
                : undefined;

    const { ledger, downgraded, unconfirmedQuotes } = buildLedger({
        slug,
        kind,
        verifier,
        verifiedAt: flag(args, "--date") ?? today(),
        pageHash: sha256(readFileSync(subjectPath)),
        sources,
        output,
        textsBySource,
        blockedReason,
        sourcesDerivedFrom: (flag(args, "--derived-from") ?? "").split(",").filter(Boolean).length
            ? (flag(args, "--derived-from") ?? "").split(",").filter(Boolean)
            : undefined,
        runNote: flag(args, "--run-note"),
    });
    const out = ledgerPath(slug, isNote);
    writeLedger(out, ledger);
    console.log(
        `wrote ${out.replace(`${REPO_ROOT}/`, "")}  status=${ledger.status}  counts=${JSON.stringify(ledger.counts)}  omissions=${ledger.omissions.length}`,
    );
    for (const d of downgraded) console.log(`  DOWNGRADED match -> unverifiable: ${d}`);
    for (const u of unconfirmedQuotes) console.log(`  quote not found in cache (verdict kept, read the source): ${u}`);
    const warn = nonOpusWarning(ledger);
    if (warn) console.log(`  WARNING: ${warn}`);
}

function cmdResolveFinding(args: string[]): void {
    const isNote = args.includes("--note");
    const pos = positional(args);
    const [slug, id] = pos;
    const status = flag(args, "--status");
    const ref = flag(args, "--ref");
    if (!slug || !id || !ref || !(status === "fixed" || status === "accepted" || status === "wontfix")) {
        fail(
            "usage: resolve-finding <slug> <finding-id> --status fixed|accepted|wontfix --ref <commit|PR|note> [--note]",
        );
    }
    const path = ledgerPath(slug, isNote);
    const { ledger, error } = readLedger(path);
    if (!ledger) fail(error ?? `no ledger at ${path}`);
    const target = [...ledger.findings, ...ledger.omissions].find((e) => e.id === id);
    if (!target) fail(`no finding or omission ${id} in ${slug}`);
    target.resolution = { status, ref, date: flag(args, "--date") ?? today() };
    writeLedger(path, ledger);
    console.log(`${slug} ${id}: ${status} (${ref})`);
}

function cmdCheck(): void {
    let bad = 0;
    let n = 0;
    for (const dir of [ledgerDir(), join(ledgerDir(), "notes")]) {
        if (!existsSync(dir)) continue;
        for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
            n++;
            const { error } = readLedger(join(dir, f));
            if (error) {
                bad++;
                console.log(`INVALID ${join(dir, f).replace(`${REPO_ROOT}/`, "")}: ${error}`);
            }
        }
    }
    console.log(`checked ${n} ledger file(s), ${bad} invalid`);
}

function fail(msg: string): never {
    console.error(msg);
    process.exit(1);
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "resolve") cmdResolve(rest);
else if (cmd === "write") cmdWrite(rest);
else if (cmd === "resolve-finding") cmdResolveFinding(rest);
else if (cmd === "check") cmdCheck();
else fail("usage: atlas-verify.ts resolve | write | resolve-finding | check");
