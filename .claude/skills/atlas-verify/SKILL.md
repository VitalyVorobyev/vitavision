---
name: atlas-verify
description: Verify published Atlas pages (algorithm/model/concept) against their cited primary sources - every equation, constant, attribution, definition, relation and code snippet - using an independent verifier subagent, and record the result in the committed ledger docs/atlas/verification/<slug>.json. Opus verifies every page; a per-page Sonnet fixer applies only the ledger's findings (note first, then page) and Opus re-verifies the changed page, one PR per batch of ~15 pages. The orchestrator sanity-checks quotes and writes the ledger.
---

# Vitavision Atlas Source Verification

`atlas-verify` checks a page against the papers it cites. It is the only audit that
goes back to the source text: `atlas-audit` checks a page against the research note,
and the note was never checked against the paper. Results live in a ledger
(`docs/atlas/verification/`), not in frontmatter and not in the UI: **no frontmatter
field, no reader-visible badge.** The verifier never edits anything; fixes are made only by the
per-page fixer subagents of Step 4.

## Inputs

One of:
- An explicit list of page slugs.
- `--domain <d>`: every published page with that `domain`.
- `--stale`: every page `bun run atlas:verify-status` reports as `stale` or `unverified` with a readable primary cache, highest graph degree first (`bun run notes:status` shows how to rank by degree).

Cap one run (one batch, one PR) at ~15 pages so triage stays reviewable. Batches go by domain in
this order: calibration, targets, geometry, features, then the rest; the 8 pilot pages are the
first batch. Historical pages (`quality: "historical"`) and `blocked` pages are handled as
this skill already says (historical: trimmed body, verify what is there; blocked: report, never
verified around). The verifier model is recorded in every ledger entry.

## Tools

- `bun run atlas:verify-status` - the state of every published page (`unverified`, `stale`, `blocked`, `open-findings`, `unknown-source`, `verified`); `--json`, `--state <s>`.
- `bun run atlas:verify resolve <slug>...` - prints a page's sources, the real cache files, which exist, and the fetch command for a missing one; then a **related sources** group (the primary source of every page this page points to via `relations[].target`, `prerequisites`, and inline `/atlas/<slug>` links); and `FLAG` lines from the cache quality gate (`text-empty`: the `.txt` is effectively empty, read the PDF pages; an index-title hint when the cached text does not start with the indexed title, i.e. a possible version mismatch).
- `bun run atlas:verify write <verifier.json> --verifier <model-id> [--note] [--extra-sources a,b] [--derived-from s1,s2] [--run-note "..."]` - sanity-checks the verifier's quotes against the cache, computes every hash, validates and writes the ledger. Hashes and counts are never typed by hand (counts the verifier sends are ignored). Source ids cited by items or omissions that are not among the page's own sources (related sources) are added to the ledger's `sources[]` automatically, with hashes; `--extra-sources` remains for sources no item cites. A non-Opus `--verifier` prints a warning.
- `bun run atlas:verify resolve-finding <slug> <finding-id> --status fixed|accepted|wontfix --ref <commit|PR> [--note]`
- `bun run atlas:verify check` - schema-validate every ledger file.

## Step 1 - Resolve sources to cache files (orchestrator)

Run `bun run atlas:verify resolve <slugs...>`. Source refs in frontmatter
(`sources.primary`, `sources.references[]`) resolve through `docs/papers/index.yaml`
as follows. Cache directories are gitignored, so a fresh clone has none of them.

| Source ref | Cache (repo-relative) | Populated by |
|---|---|---|
| `<bare-id>` / `paper:<id>` | `docs/papers/.cache/<id>.txt` (pdftotext -layout), `<id>.pdf` (index `pdf:` name if set), and `<id>.html` (ar5iv, only entries with an `arxiv:` field; fetch is non-fatal, so absent for some) | `bun run papers:fetch <id>` (no id = every entry; all-cache-hit runs touch no network) |
| `repo:<url>@<sha>` | `docs/sources/.cache/repo/<owner>/<repo>/<sha>/{README.md,LICENSE,meta.json}` - README and metadata only, **not the code** | `bun run sources:fetch-repo <id>` |
| `doc:<path>` | the committed file `<path>` itself (under `docs/` or `content/`) | nothing to fetch |

Rules:
- A missing paper cache is fetched with `bun run papers:fetch <id>` before verifying. If the fetch fails or the paper has no downloadable PDF, the page is **`blocked`** with that reason - never verified.
- The **primary** source must be readable (`.txt` or `.html`; a PDF alone is readable only through the Read tool, so treat it as readable but expect slower, page-by-page verification). If it is not, record `blocked` and stop for that page. Unreadable *reference* sources only limit the claims attributable to them: those claims come back `unverifiable`.
- Repo sources can only support README-level claims; a claim about code behaviour against a repo source is `unverifiable` ("needs the code at <sha>").
- A ref missing from `docs/papers/index.yaml` is a validator error; report it, do not verify around it.
- **Concept pages without `sources`:** gather the `sources.primary` of the pages the concept cites (its `prerequisites` and the `/atlas/<slug>` links in its body that carry the concept's claims), pass them with `--extra-sources` and `--derived-from <those slugs>` to the write step, and have the verifier check claim by claim against them. If no cited page has a readable source, record `blocked: no source`.
- **Related sources.** `resolve` also lists the primary source of every page this page points to. Pass the whole `resolve` output to the verifier; related sources are read-only support for claims about *other* methods (see the contract). They are never the page's own provenance, so they never make a blocked page unblocked.
- **Cache quality gate.** A `FLAG text-empty` source cannot be read as text: the verifier reads its PDF pages (Read tool, `pages:`), or the page is `blocked` if even that is unreadable. An index-title FLAG is a hint only; if the verifier confirms the cached paper is a different version than the index cites (e.g. conference vs journal), it reports `source_version_mismatch` in `source_issues`, which `write` stores in that source's ledger `reason`.
- `sources.impl` (algorithm repos) is an implementation pointer, not a verification source; code snippets are checked against the *stated algorithm*, not the repo.

## Step 2 - Independent verifier subagent (one per page)

Delegate via the **Verify contract** in `.claude/skills/_shared/subagent-prompts.md`.
Hard requirements:
- A fresh subagent that did not draft the page and is **not shown the research note first** (nor the `atlas-audit` backlog, nor an earlier verifier's reply). It extracts the claims from the page itself: the contract lists what counts, and coverage of *every* checkable claim is the point.
- Inputs: the page path, the cache files from Step 1 (primary first), the page kind. Pass paths, not content.
- It returns the contract's JSON object and nothing else. It must resolve pdftotext ambiguity (dropped super/subscripts, mangled fractions) via the `.html` or the PDF page before concluding `mismatch`.
- Pages are independent: run up to ~4 verifiers in parallel; each owns only its reply (no file writes).

**Model: Opus verifies every page** (owner decision; recorded in the ledger). There is no
Sonnet first pass and no escalation step. `write` prints a plain `WARNING` if a ledger is
written by a non-Opus verifier; re-run that page with Opus. Reason, from the pilot: on
chess-corners Sonnet reported 0 mismatches and Opus 3, and on zhang-planar-calibration 3 vs 5.
The quote check downgraded 10 Sonnet "match" quotes and 0 Opus ones.

## Step 3 - Orchestrator sanity check and ledger write

Save each reply to a scratch file (not under the repo) and run
`bun run atlas:verify write <file> --verifier <model-id> [flags]`. It:
1. Validates the JSON against the contract schema.
2. Greps every `source_quote` in the cached text (`grep -F` semantics after whitespace/ligature/quote normalisation; `.html` is tag-stripped first).
3. **Downgrades any `match` or `derived` whose quote is not found, or that has no quote or locator, to `unverifiable`** and prints it. A `mismatch`/`not-in-source` quote that is not found keeps its verdict but is flagged `quoteVerified: false`: read that passage before acting on it.
4. Computes `pageHash` and each `cacheHash`, adds cited related sources to `sources[]`, derives `counts` and `status` (`match` and `derived` are verified entries; `mismatch`, `not-in-source`, `unverifiable` and omissions are findings; `verified` = no findings and no omissions; `verified-with-findings`; `blocked`), validates against `scripts/lib/atlas-verify.ts`, and writes `docs/atlas/verification/<slug>.json`.

Report downgrades in the batch report: a verifier that fabricates quotes is a finding about the verifier, and a reason to re-run the batch.

## Step 4 - Fix and re-verify, per batch

Each batch (~15 pages) is verified and fixed before the next starts. One PR per batch.

(a) **Verify.** An Opus verifier per page (Steps 2-3) writes the ledgers.

(b) **Fix.** One fixer subagent (Sonnet, `general-purpose`) per page, given the page path, its
ledger, and the cache paths. It applies *only* the ledger's open findings and omissions, as
minimal edits, each traceable to a finding id and its `sourceQuote`:
- **Note first.** If the page's research note (`docs/research/notes/<primary>.md`) carries the
  same wrong statement, correct the note first (minimal in-place edit of that statement, nothing
  else: see `paper-ingest` Step 0), then the page. A corrected note is re-verified and recorded
  with `bun run atlas:verify write <file> --verifier <opus> --note`; git history keeps the old text.
- **Then align the whole note.** After the page is fixed, the fixer reads the note end to end and
  corrects every statement that contradicts a ledger quote or the corrected page (same minimal,
  in-place rule; statements the ledger does not bear on stay). Notes carried more errors than
  pages in batches 1-2, and fixing them only where a finding pointed took three rounds.
- **No new claims.** An edit may only introduce a statement quoted from a source. Never invent
  or paraphrase a citation.
- `mismatch`: change the page to what `sourceQuote` says. An edit that changes an *explanation*
  (derivation, mechanism, assumption, relation type) needs `quoteVerified: true`; otherwise leave it open.
- `not-in-source`: (i) add support from a source the verifier identified (`sourceId`, a related
  source), (ii) reword to what the source supports, or (iii) remove the claim. For an
  `implementation-detail`: attribute it explicitly as an implementation convention or remove it;
  register pages stay about the algorithm, not a personal implementation.
- `unverifiable`: resolve only if the source passage can be read; else leave open.
- Anything it cannot resolve safely stays open, with a reason in its reply.
The fixer touches nothing else (no rewording for style, no reflow, no other pages), runs no git, and
returns, per finding id, `fixed` / `left-open` with the reason.

(c) **Re-verify, targeted.** The page hash changed. An Opus verifier checks every hunk of the
fix diff (page and note) against the sources under the contract, and edits the previous verifier
JSON into one that describes the page as it now is: changed claims get new text and verdict,
removed claims are dropped, statements the fixer introduced get new items, untouched items are
carried over. `atlas:verify write` re-greps every quote, and the new ledger replaces the old one.
Fixers do introduce new errors (batch 1: 3 of 8 pages), so this pass is not optional; if it finds
anything, run a second short fix round from its explicit list and resume the same verifier
(SendMessage) to check that diff. For each finding the fixer resolved that is no longer
reported, record it: `bun run atlas:verify resolve-finding <slug> <id> --status fixed --ref <PR or commit>`
on the *new* ledger where the id still exists; otherwise note the old finding in `--run-note`. Use
`accepted` (claim is correct; page keeps it, with a note) or `wontfix` only with a stated reason in the ref.

(d) **Validate.** `bun run build` and `bun run content:validate`.

(e) **PR.** One PR per batch. Its description lists per-page finding counts before / after
(non-match entries and omissions) and the 2-3 pages for owner sampling (Step 5).

## Step 5 - Human sampling

After each batch, give the owner 2-3 pages to spot-check: the pages with the most non-`match` findings, plus one clean (`verified`) page. For each: slug, ledger path, the count line, and 3 `match` entries (claim + quote + locator) chosen at random so the owner can judge whether `match` really means match. This is the standing defence against a verifier that agrees with everything.

## Step 6 - Report

Report: pages run, verifier model, per-page counts before and after the fixes, downgrades, `blocked` pages with reasons, findings left open and why, the spot-check list, and the new `bun run atlas:verify-status` summary.

## Don'ts

- Never let the verifier edit anything; only the Step 4 fixer edits `content/**` and, for a ledger-originated correction, the one wrong statement in a note.
- Never let a fixer add a claim, number or citation that is not quoted from a source.
- Never record `verified` for a page whose primary source could not be read; that is `blocked`.
- Never let the verifier see the research note, a previous verification, or the drafting session's context.
- Never accept a `match` without a quote that the check found in the cache.
- Never hand-type a hash or hand-edit counts/status in a ledger file; use `atlas:verify write` and `resolve-finding`.
- Never import the ledger from `src/**` or surface it in the UI.
- Never verify from memory of the paper; if the cache is the problem, fetch it or block.

## Resources

- `.claude/skills/_shared/subagent-prompts.md` - Verify contract (inputs, verdicts, hazards, strict JSON).
- `docs/atlas/verification/README.md` - ledger layout and staleness rules.
- `scripts/lib/atlas-verify.ts` (schema, hashing, source resolution, quote check, classification), `scripts/atlas-verify.ts`, `scripts/atlas-verify-status.ts`.
- `scripts/papers-fetch.ts`, `scripts/sources-fetch-repo.ts`, `scripts/sources-fetch-doc.ts` - cache population.
- `.claude/skills/atlas-audit/SKILL.md` - the note-fidelity and voice audit; complementary, cheaper, and blind to note errors.
- `.claude/skills/paper-ingest/SKILL.md` Step 7 - the same contract applied to a note at ingestion.
