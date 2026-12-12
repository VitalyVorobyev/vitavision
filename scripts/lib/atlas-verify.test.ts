import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
    buildLedger,
    buildSourceIndex,
    classify,
    countVerdicts,
    htmlToText,
    ledgerSchema,
    ledgerSourcesFor,
    nonOpusWarning,
    cacheDiagnostics,
    applySourceIssues,
    normalizeForQuote,
    quoteInTexts,
    resolveSourceRef,
    sha256,
    verifierOutputSchema,
} from "./atlas-verify.ts";
import type { Ledger, VerifierOutput } from "./atlas-verify.ts";
import { summarize } from "../atlas-verify-status.ts";
import { collectPointers, inlineAtlasLinks, relatedSources } from "./atlas-verify-fs.ts";
import type { AtlasPage } from "./atlas-verify-fs.ts";

const H = (c: string): string => c.repeat(64);

function baseLedger(over: Partial<Ledger> = {}): Ledger {
    return ledgerSchema.parse({
        slug: "harris-corner-detector",
        kind: "algorithm",
        verifiedAt: "2026-12-12",
        verifier: "claude-sonnet-5-5",
        pageHash: H("a"),
        sources: [
            { id: "harris1988-corner", cacheFile: "docs/papers/.cache/harris1988-corner.txt", cacheHash: H("b") },
        ],
        status: "verified",
        counts: { match: 1, derived: 0, mismatch: 0, "not-in-source": 0, unverifiable: 0 },
        matches: [{ id: "c1", claim: "k = 0.04", sourceQuote: "k = 0.04", sourceLocator: "p. 7" }],
        findings: [],
        omissions: [],
        ...over,
    });
}

const finding = (id: string, resolved: boolean) => ({
    id,
    claim: "c",
    location: "## Algorithm",
    verdict: "mismatch" as const,
    sourceQuote: "q",
    sourceLocator: "p. 1",
    sourceId: null,
    quoteVerified: true,
    note: "",
    proposedFix: null,
    resolution: resolved ? { status: "fixed" as const, ref: "abc1234", date: "2026-12-13" } : null,
});

describe("ledgerSchema", () => {
    it("accepts a clean ledger", () => {
        expect(baseLedger().status).toBe("verified");
    });

    it("rejects counts that disagree with the entries", () => {
        expect(() =>
            baseLedger({ counts: { match: 5, derived: 0, mismatch: 0, "not-in-source": 0, unverifiable: 0 } }),
        ).toThrow(/counts\.match/);
    });

    it("rejects verified status with findings", () => {
        expect(() =>
            baseLedger({
                findings: [finding("f1", false)],
                counts: { match: 1, derived: 0, mismatch: 1, "not-in-source": 0, unverifiable: 0 },
            }),
        ).toThrow(/verified must have no findings/);
    });

    it("requires blockedReason when blocked", () => {
        expect(() => baseLedger({ status: "blocked" })).toThrow(/blockedReason/);
    });

    it("rejects a bad hash and a bad date", () => {
        expect(() => baseLedger({ pageHash: "xyz" })).toThrow();
        expect(() => baseLedger({ verifiedAt: "12/12/2026" })).toThrow();
    });

    it("rejects duplicate entry ids", () => {
        expect(() =>
            baseLedger({
                findings: [finding("c1", false)],
                counts: { match: 1, derived: 0, mismatch: 1, "not-in-source": 0, unverifiable: 0 },
                status: "verified-with-findings",
            }),
        ).toThrow(/unique/);
    });
});

describe("quote checking", () => {
    it("matches across whitespace and line breaks", () => {
        expect(quoteInTexts("the  response\n R = det(M)", ["x the response R = det(M) - k tr(M)^2"])).toBe(true);
    });
    it("is case sensitive and rejects absent text", () => {
        expect(quoteInTexts("Response", ["response"])).toBe(false);
        expect(quoteInTexts("", ["anything"])).toBe(false);
    });
    it("folds ligatures and curly quotes", () => {
        expect(normalizeForQuote("eﬃcient ’s")).toBe("efficient 's");
    });
    it("strips tags and decodes entities from html", () => {
        expect(quoteInTexts("a < b & c", [htmlToText("<p>a &lt; <b>b</b> &amp; c</p><script>x</script>")])).toBe(true);
    });
});

describe("resolveSourceRef", () => {
    const index = buildSourceIndex([
        { id: "harris1988-corner", pdf: "harris1988-corner.pdf" },
        { id: "bennett2013-chess", arxiv: "1301.5491" },
        { id: "repo-foo-bar", kind: "repo", repo: "https://github.com/foo/bar", commit: "abcdef1" },
        { id: "my-doc", kind: "doc", path: "docs/x.md" },
    ]);
    it("maps a bare paper id to txt + pdf, adds html only with arxiv", () => {
        const r = resolveSourceRef("harris1988-corner", index, (p) => p.endsWith(".txt"));
        expect(r.files.map((f) => f.path)).toEqual([
            "docs/papers/.cache/harris1988-corner.txt",
            "docs/papers/.cache/harris1988-corner.pdf",
        ]);
        expect(r.readable).toBe(true);
        const a = resolveSourceRef("paper:bennett2013-chess", index, () => false);
        expect(a.files.map((f) => f.path)).toContain("docs/papers/.cache/bennett2013-chess.html");
        expect(a.readable).toBe(false);
        expect(a.fetchCommand).toBe("bun run papers:fetch bennett2013-chess");
    });
    it("maps repo and doc refs", () => {
        const r = resolveSourceRef("repo:https://github.com/foo/bar@abcdef1", index, () => true);
        expect(r.files[0]?.path).toBe("docs/sources/.cache/repo/foo/bar/abcdef1/README.md");
        const d = resolveSourceRef("doc:docs/x.md", index, () => true);
        expect(d.files.map((f) => f.path)).toEqual(["docs/x.md"]);
        expect(d.fetchCommand).toBeNull();
    });
    it("reports an unregistered ref", () => {
        expect(resolveSourceRef("nope", index, () => true).problem).toMatch(/not registered/);
    });
});

describe("ledgerSourcesFor", () => {
    it("hashes present files and records absent ones with a reason", () => {
        const root = mkdtempSync(join(tmpdir(), "verify-"));
        mkdirSync(join(root, "docs/papers/.cache"), { recursive: true });
        writeFileSync(join(root, "docs/papers/.cache/p.txt"), "hello");
        const rows = ledgerSourcesFor(
            [
                {
                    ref: "p",
                    kind: "paper",
                    id: "p",
                    readable: true,
                    fetchCommand: null,
                    files: [{ path: "docs/papers/.cache/p.txt", exists: true, searchable: true }],
                },
                {
                    ref: "q",
                    kind: "paper",
                    id: "q",
                    readable: false,
                    fetchCommand: null,
                    files: [{ path: "docs/papers/.cache/q.txt", exists: false, searchable: true }],
                },
            ],
            root,
        );
        expect(rows[0]).toEqual({ id: "p", cacheFile: "docs/papers/.cache/p.txt", cacheHash: sha256("hello") });
        expect(rows[1]?.cacheFile).toBeNull();
        expect(rows[1]?.reason).toMatch(/no cache file/);
    });
});

describe("buildLedger", () => {
    const texts = new Map([
        ["p", ["R = det(M) - k tr(M)^2 with k = 0.04"]],
        ["", ["R = det(M) - k tr(M)^2 with k = 0.04"]],
    ]);
    const item = (over: Record<string, unknown>) => ({
        id: "c1",
        claim: "k=0.04",
        location: "## Algorithm",
        verdict: "match",
        source_id: "p",
        source_quote: "k = 0.04",
        source_locator: "Eq. 4",
        ...over,
    });
    const run = (items: unknown[], extra: Record<string, unknown> = {}) =>
        buildLedger({
            slug: "s",
            kind: "algorithm",
            verifier: "claude-sonnet-5-5",
            verifiedAt: "2026-12-12",
            pageHash: H("a"),
            sources: [],
            output: verifierOutputSchema.parse({ slug: "s", items, ...extra }) as VerifierOutput,
            textsBySource: texts,
        });

    it("keeps a match whose quote is found", () => {
        const r = run([item({})]);
        expect(r.ledger.status).toBe("verified");
        expect(r.ledger.counts.match).toBe(1);
    });
    it("downgrades a match whose quote is absent, or missing", () => {
        const r = run([item({ source_quote: "k = 0.05" }), item({ id: "c2", source_quote: null })]);
        expect(r.downgraded).toHaveLength(2);
        expect(r.ledger.counts).toEqual({ match: 0, derived: 0, mismatch: 0, "not-in-source": 0, unverifiable: 2 });
        expect(r.ledger.status).toBe("verified-with-findings");
    });
    it("keeps a mismatch but flags an unfound quote", () => {
        const r = run([item({ verdict: "mismatch", source_quote: "k = 0.06" })]);
        expect(r.ledger.findings[0]?.verdict).toBe("mismatch");
        expect(r.ledger.findings[0]?.quoteVerified).toBe(false);
        expect(r.unconfirmedQuotes).toHaveLength(1);
    });
    it("an omission alone makes the ledger verified-with-findings", () => {
        const r = run([item({})], { omissions: [{ id: "o1", description: "needs planar scene" }] });
        expect(r.ledger.status).toBe("verified-with-findings");
    });
    it("blocked", () => {
        const r = buildLedger({
            ...{
                slug: "s",
                kind: "concept" as const,
                verifier: "m",
                verifiedAt: "2026-12-12",
                pageHash: H("a"),
                sources: [],
                textsBySource: new Map(),
            },
            output: verifierOutputSchema.parse({ slug: "s", items: [] }),
            blockedReason: "no source",
        });
        expect(r.ledger.status).toBe("blocked");
    });
    it("countVerdicts", () => {
        expect(countVerdicts([], [])).toEqual({
            match: 0,
            derived: 0,
            mismatch: 0,
            "not-in-source": 0,
            unverifiable: 0,
        });
    });
    it("warns, never fails, for a non-Opus verifier", () => {
        const l = run([item({})]).ledger;
        expect(nonOpusWarning(l)).toMatch(/not an Opus model/);
        expect(nonOpusWarning({ ...l, verifier: "claude-opus-5" })).toBeNull();
    });
    it("derived with a found quote is verified, not a finding", () => {
        const r = run([item({ id: "d1", verdict: "derived", note: "k = log(0.01)/log(1-0.5^4) = 72: correct" })]);
        expect(r.ledger.status).toBe("verified");
        expect(r.ledger.counts).toEqual({ match: 0, derived: 1, mismatch: 0, "not-in-source": 0, unverifiable: 0 });
        expect(r.ledger.derived[0]?.note).toMatch(/correct/);
        expect(r.ledger.findings).toHaveLength(0);
    });
    it("derived without a found quote is downgraded", () => {
        const r = run([item({ verdict: "derived", source_quote: "nope" })]);
        expect(r.downgraded).toHaveLength(1);
        expect(r.ledger.counts.unverifiable).toBe(1);
        expect(r.ledger.counts.derived).toBe(0);
    });
    it("an incorrect derivation is a mismatch finding", () => {
        const r = run([item({ verdict: "mismatch", note: "page says k=70, inputs give 72" })]);
        expect(r.ledger.counts.mismatch).toBe(1);
    });
    it("keeps the category on findings and records the supporting source_id", () => {
        const r = run([item({ verdict: "not-in-source", category: "implementation-detail", source_quote: null })]);
        expect(r.ledger.findings[0]?.category).toBe("implementation-detail");
        expect(r.ledger.findings[0]?.sourceId).toBe("p");
    });
    it("recomputes counts and ignores counts/status sent by the verifier", () => {
        const r = run([item({})], { counts: { match: 99, mismatch: 7 }, status: "blocked" });
        expect(r.ledger.counts.match).toBe(1);
        expect(r.ledger.status).toBe("verified");
    });
    it("tolerates a null note and string omissions", () => {
        const out = verifierOutputSchema.parse({
            slug: "s",
            items: [item({ note: null })],
            omissions: ["needs a planar scene"],
        });
        expect(out.items[0]?.note).toBe("");
        expect(out.omissions[0]).toMatchObject({ id: "o001", description: "needs a planar scene" });
    });
    it("stores source issues in the source row reason", () => {
        const sources = [{ id: "p", cacheFile: "x", cacheHash: H("b") }];
        const rows = applySourceIssues(sources, [
            { source_id: "p", issue: "source_version_mismatch", reason: "conference version" },
        ]);
        expect(rows[0]?.reason).toBe("source_version_mismatch: conference version");
        const r = run([item({})], {
            source_issues: [{ source_id: "p", issue: "text-empty", reason: null }],
        });
        expect(r.ledger.sources).toEqual([]);
    });
});

describe("cacheDiagnostics", () => {
    it("flags an effectively empty text layer", () => {
        expect(cacheDiagnostics("\n".repeat(22), "a.txt", "Title")[0]).toMatch(/^text-empty/);
    });
    it("hints when the index title is absent from the start of the text", () => {
        const body = `${"lorem ipsum ".repeat(50)}`;
        expect(cacheDiagnostics(`A fast radial symmetry transform ${body}`, "a.txt", "Fast radial symmetry")).toEqual(
            [],
        );
        expect(cacheDiagnostics(body, "a.txt", "Fast radial symmetry")[0]).toMatch(/different version/);
        expect(cacheDiagnostics(body, "a.html", "Fast radial symmetry")).toEqual([]);
    });
});

describe("related sources", () => {
    it("collects relation, prerequisite and inline links, excluding self and narratives", () => {
        expect(inlineAtlasLinks("see [a](/atlas/foo) and /atlas/narratives/x and (/atlas/bar-baz)")).toEqual([
            "foo",
            "bar-baz",
        ]);
        const p = collectPointers(
            "me",
            { relations: [{ target: "foo" }, { target: "me" }], prerequisites: ["foo", "pre"] },
            "[x](/atlas/foo) /atlas/zed",
        );
        expect(p).toEqual([
            { slug: "foo", via: ["relation", "prerequisite", "link"] },
            { slug: "pre", via: ["prerequisite"] },
            { slug: "zed", via: ["link"] },
        ]);
    });
    it("maps pointers to the target's primary source, skipping refs the page already lists", () => {
        const mk = (slug: string, primary: string | null, sourceRefs: string[], pointsTo: AtlasPage["pointsTo"]) =>
            ({ slug, primary, sourceRefs, pointsTo }) as AtlasPage;
        const a = mk(
            "a",
            "pa",
            ["pa", "pb"],
            [
                { slug: "b", via: ["relation"] },
                { slug: "c", via: ["link"] },
                { slug: "d", via: ["prerequisite"] },
            ],
        );
        const bySlug = new Map([
            ["b", mk("b", "pb", ["pb"], [])],
            ["c", mk("c", "pc", ["pc"], [])],
            ["d", mk("d", null, [], [])],
        ]);
        expect(relatedSources(a, bySlug).map((r) => [r.slug, r.primary])).toEqual([
            ["c", "pc"],
            ["d", null],
        ]);
    });
});

describe("classify", () => {
    const hashes: Record<string, string | null> = { "docs/papers/.cache/harris1988-corner.txt": H("b") };
    const cur = (p: string) => hashes[p] ?? null;

    it("unverified without a ledger", () => {
        expect(classify(H("a"), null, cur).state).toBe("unverified");
    });
    it("verified when hashes agree", () => {
        expect(classify(H("a"), baseLedger(), cur).state).toBe("verified");
    });
    it("stale when the page changed", () => {
        const c = classify(H("z"), baseLedger(), cur);
        expect(c.state).toBe("stale");
        expect(c.detail[0]).toMatch(/page file changed/);
    });
    it("stale when a present source cache changed", () => {
        expect(classify(H("a"), baseLedger(), () => H("c")).state).toBe("stale");
    });
    it("unknown-source, not stale, when the cache is absent", () => {
        const c = classify(H("a"), baseLedger(), () => null);
        expect(c.state).toBe("unknown-source");
    });
    it("page change wins over absent cache", () => {
        expect(classify(H("z"), baseLedger(), () => null).state).toBe("stale");
    });
    it("open-findings counts unresolved, resolved ones drop out", () => {
        const withOpen = baseLedger({
            status: "verified-with-findings",
            findings: [finding("f1", false), finding("f2", true)],
            counts: { match: 1, derived: 0, mismatch: 2, "not-in-source": 0, unverifiable: 0 },
        });
        const c = classify(H("a"), withOpen, cur);
        expect(c).toMatchObject({ state: "open-findings", open: 1 });
        const allResolved = baseLedger({
            status: "verified-with-findings",
            findings: [finding("f2", true)],
            counts: { match: 1, derived: 0, mismatch: 1, "not-in-source": 0, unverifiable: 0 },
        });
        expect(classify(H("a"), allResolved, cur).state).toBe("verified");
    });
    it("open findings outrank an absent cache", () => {
        const l = baseLedger({
            status: "verified-with-findings",
            findings: [finding("f1", false)],
            counts: { match: 1, derived: 0, mismatch: 1, "not-in-source": 0, unverifiable: 0 },
        });
        expect(classify(H("a"), l, () => null).state).toBe("open-findings");
    });
    it("blocked", () => {
        const l = baseLedger({
            status: "blocked",
            blockedReason: "no source",
            sources: [],
            matches: [],
            counts: { match: 0, derived: 0, mismatch: 0, "not-in-source": 0, unverifiable: 0 },
        });
        expect(classify(H("a"), l, cur).state).toBe("blocked");
    });
});

describe("summarize", () => {
    it("counts per state and domain", () => {
        const s = summarize([
            { state: "unverified", domain: "features" },
            { state: "verified", domain: "features" },
            { state: "stale", domain: "geometry" },
        ]);
        expect(s.total).toBe(3);
        expect(s.byState.verified).toBe(1);
        expect(s.byDomain.features?.unverified).toBe(1);
        expect(s.byDomain.geometry?.stale).toBe(1);
    });
});
