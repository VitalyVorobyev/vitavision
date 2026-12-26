/**
 * atlas-reachability.ts: list published Atlas pages that no curated text leads
 * a reader to.
 *
 * The rule. A published (not `draft`, not `dev`) algorithm, model or concept
 * page is reachable when at least one of these holds:
 *   - narrative: it is a node of a published narrative, or a published
 *     narrative's body links it (`/atlas/<slug>`);
 *   - concept: another published concept page's body links it, or the page
 *     lists a survey concept (a published concept tagged `survey`) in its own
 *     `prerequisites`.
 * Links inside code and HTML comments do not count.
 *
 * Naming any other concept as a prerequisite does not count. Concept pages do
 * render the derived reverse list as visible links ("Used by":
 * RelationshipBlock.tsx in full below `lg`; RelationshipSidebar.tsx shows the
 * first 4 and a "+N more" button), but the page puts itself on that list; the
 * concept's text never leads to it. The summary also gives the count under the
 * looser rule that accepts the list.
 *
 * Exceptions: docs/atlas/reachability-exceptions.yaml (`slug: reason`).
 *
 * A report, not a gate: exit code is 0 (a malformed exceptions file throws).
 *
 * Run: bun run atlas:reachability [--json]
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

import { narrativeFrontmatterSchema } from "../src/lib/content/schema.ts";
import { inlineAtlasLinks, loadPublishedPages } from "./lib/atlas-verify-fs.ts";
import type { AtlasPage } from "./lib/atlas-verify-fs.ts";
import { conceptSlug, loadMarkdownDir, narrativeSlug } from "./lib/content-kinds.ts";
import { CONTENT_DIR, DOCS_DIR } from "./lib/paths.ts";

const EXCEPTIONS_PATH = join(DOCS_DIR, "atlas", "reachability-exceptions.yaml");

export type ReachPage = Pick<AtlasPage, "slug" | "kind" | "domain" | "pointsTo">;

export interface NarrativeInput {
    /** Atlas slugs of the narrative's `page` nodes. */
    nodes: string[];
    body: string;
}

export interface ConceptInput {
    slug: string;
    tags: string[];
    body: string;
}

export interface UnreachedPage {
    slug: string;
    kind: ReachPage["kind"];
    domain: string;
    /** Published concepts that show this page under "Used by". */
    usedByOn: string[];
}

export interface Report {
    total: number;
    unreached: UnreachedPage[];
    excepted: (UnreachedPage & { reason: string })[];
    stale: { slug: string; why: "reachable" | "no published page" }[];
}

/** `/atlas/<slug>` links a reader can see: code and HTML comments are dropped first. */
export function bodyLinks(body: string): string[] {
    return inlineAtlasLinks(body.replace(/```[\s\S]*?```|<!--[\s\S]*?-->|`[^`\n]*`/g, " "));
}

export function buildReport(
    pages: ReachPage[],
    narratives: NarrativeInput[],
    concepts: ConceptInput[],
    exceptions: Record<string, string>,
): Report {
    const reached = new Set<string>();
    for (const n of narratives) for (const s of [...n.nodes, ...bodyLinks(n.body)]) reached.add(s);
    for (const c of concepts) for (const s of bodyLinks(c.body)) if (s !== c.slug) reached.add(s);

    const conceptSlugs = new Set(concepts.map((c) => c.slug));
    const surveys = new Set(concepts.filter((c) => c.tags.includes("survey")).map((c) => c.slug));

    const report: Report = { total: pages.length, unreached: [], excepted: [], stale: [] };
    const missed = new Set<string>();
    for (const p of pages) {
        const prerequisites = p.pointsTo.filter((t) => t.via.includes("prerequisite")).map((t) => t.slug);
        if (reached.has(p.slug) || prerequisites.some((s) => surveys.has(s))) continue;
        missed.add(p.slug);
        const row: UnreachedPage = {
            slug: p.slug,
            kind: p.kind,
            domain: p.domain,
            usedByOn: prerequisites.filter((s) => conceptSlugs.has(s)),
        };
        const reason = exceptions[p.slug];
        if (reason === undefined) report.unreached.push(row);
        else report.excepted.push({ ...row, reason });
    }

    const published = new Set(pages.map((p) => p.slug));
    for (const slug of Object.keys(exceptions).sort()) {
        if (!published.has(slug)) report.stale.push({ slug, why: "no published page" });
        else if (!missed.has(slug)) report.stale.push({ slug, why: "reachable" });
    }
    return report;
}

/** Parses the exceptions file: empty, or a mapping of slug to a non-empty reason. */
export function parseExceptions(text: string): Record<string, string> {
    const data: unknown = parseYaml(text) ?? {};
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
        throw new Error("reachability exceptions: expected a `slug: reason` mapping");
    }
    const out: Record<string, string> = {};
    for (const [slug, reason] of Object.entries(data)) {
        if (typeof reason !== "string" || reason.trim() === "") {
            throw new Error(`reachability exceptions: \`${slug}\` needs a reason`);
        }
        out[slug] = reason.trim();
    }
    return out;
}

/** Unreached pages that the looser rule (accepting "Used by") would still list. */
export function looserCount(report: Report): number {
    return report.unreached.filter((r) => r.usedByOn.length === 0).length;
}

export function formatReport(report: Report): string {
    const lines: string[] = [];
    const byDomain = new Map<string, UnreachedPage[]>();
    for (const r of report.unreached) byDomain.set(r.domain, [...(byDomain.get(r.domain) ?? []), r]);
    for (const domain of [...byDomain.keys()].sort()) {
        const rows = byDomain.get(domain) ?? [];
        lines.push(`${domain} (${rows.length})`);
        for (const r of rows) lines.push(`  ${r.slug} [${r.kind}]`);
        lines.push("");
    }
    if (report.excepted.length > 0) {
        lines.push(`excepted (${report.excepted.length})`);
        for (const r of report.excepted) lines.push(`  ${r.slug}: ${r.reason}`);
        lines.push("");
    }
    if (report.stale.length > 0) {
        lines.push(`stale exceptions (${report.stale.length})`);
        for (const s of report.stale) lines.push(`  ${s.slug}: ${s.why}`);
        lines.push("");
    }
    lines.push(
        `atlas:reachability: ${report.unreached.length} of ${report.total} published pages have no narrative or concept leading to them` +
            ` (${looserCount(report)} if a concept's "Used by" list counted); ${report.excepted.length} excepted, ${report.stale.length} stale.`,
    );
    return lines.join("\n");
}

const isPublished = (data: Record<string, unknown>): boolean => data.draft !== true && data.dev !== true;

function loadNarratives(): NarrativeInput[] {
    const out: NarrativeInput[] = [];
    for (const { file, data, content } of loadMarkdownDir(join(CONTENT_DIR, "narratives"), narrativeSlug)) {
        if (!isPublished(data)) continue;
        const parsed = narrativeFrontmatterSchema.safeParse(data);
        if (!parsed.success) {
            console.error(`atlas:reachability: skipping ${file}: frontmatter parse error: ${parsed.error.message}`);
            continue;
        }
        const nodes = parsed.data.nodes.flatMap((n) => (n.page === undefined ? [] : [n.page]));
        out.push({ nodes, body: content });
    }
    return out;
}

function loadConcepts(): ConceptInput[] {
    return loadMarkdownDir(join(CONTENT_DIR, "concepts"), conceptSlug)
        .filter((e) => isPublished(e.data))
        .map((e) => ({
            slug: e.slug,
            tags: Array.isArray(e.data.tags) ? e.data.tags.filter((t): t is string => typeof t === "string") : [],
            body: e.content,
        }));
}

function main(): void {
    const exceptions = existsSync(EXCEPTIONS_PATH) ? parseExceptions(readFileSync(EXCEPTIONS_PATH, "utf-8")) : {};
    const report = buildReport(loadPublishedPages(), loadNarratives(), loadConcepts(), exceptions);
    if (process.argv.includes("--json")) {
        const looser = looserCount(report);
        process.stdout.write(`${JSON.stringify({ ...report, unreachedIfUsedByCounts: looser }, null, 2)}\n`);
        return;
    }
    console.log(formatReport(report));
}

if (import.meta.main) main();
