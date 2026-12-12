---
name: atlas-verify
description: Verify published Atlas pages (algorithm/model/concept) against their cited primary sources - every equation, constant, attribution, definition, relation and code snippet - using an independent verifier subagent, and record the result in the committed ledger docs/atlas/verification/<slug>.json. Never fixes a page itself; corrections go through algo-page, deep-model-page, or concept-page, note first, then page. Sonnet verifies by default and Opus re-verifies pages with findings; the orchestrator sanity-checks quotes and writes the ledger.
---

# Vitavision Atlas Source Verification

`atlas-verify` checks a page against the papers it cites. It is the only audit that
goes back to the source text: `atlas-audit` checks a page against the research note,
and the note was never checked against the paper. Results live in a ledger
(`docs/atlas/verification/`), not in frontmatter and not in the UI: **no frontmatter
field, no reader-visible badge.** The skill never edits `content/**` or
`docs/research/notes/**`.

## Inputs

One of:
- An explicit list of page slugs.
- `--domain <d>`: every published page with that `domain`.
- `--stale`: every page `bun run atlas:verify-status` reports as `stale` or `unverified` with a readable primary cache, highest graph degree first (`bun run notes:status` shows how to rank by degree).

Cap one run at ~15 pages so Step 6 triage stays reviewable. Split larger requests.
State the verifier model for the run up front; it is recorded in every ledger entry.

## Tools

- `bun run atlas:verify-status` - the state of every published page (`unverified`, `stale`, `blocked`, `open-findings`, `unknown-source`, `verified`); `--json`, `--state <s>`.
- `bun run atlas:verify resolve <slug>...` - prints a page's sources, the real cache files, which exist, and the fetch command for a missing one.
- `bun run atlas:verify write <verifier.json> --verifier <model-id> [--note] [--extra-sources a,b] [--derived-from s1,s2] [--run-note "..."]` - sanity-checks the verifier's quotes against the cache, computes every hash, validates and writes the ledger. Hashes are never typed by hand.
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
- `sources.impl` (algorithm repos) is an implementation pointer, not a verification source; code snippets are checked against the *stated algorithm*, not the repo.

## Step 2 - Independent verifier subagent (one per page)

Delegate via the **Verify contract** in `.claude/skills/_shared/subagent-prompts.md`.
Hard requirements:
- A fresh subagent that did not draft the page and is **not shown the research note first** (nor the `atlas-audit` backlog, nor an earlier verifier's reply). It extracts the claims from the page itself: the contract lists what counts, and coverage of *every* checkable claim is the point.
- Inputs: the page path, the cache files from Step 1 (primary first), the page kind. Pass paths, not content.
- It returns the contract's JSON object and nothing else. It must resolve pdftotext ambiguity (dropped super/subscripts, mangled fractions) via the `.html` or the PDF page before concluding `mismatch`.
- Pages are independent: run up to ~4 verifiers in parallel; each owns only its reply (no file writes).

**Model (parameter, recorded in the ledger).** Default: Sonnet for the first pass;
**mandatory escalation to Opus** for any page whose result has any `mismatch` or more than 2 `unverifiable` items (`write` prints an `ESCALATE` line when this applies). The Opus run replaces the Sonnet ledger (`--run-note "escalated from <model>"`). This default is **provisional pending a pilot comparison** of Sonnet and Opus on the same pages (recall of seeded errors, false-mismatch rate); revisit it after the pilot, and record the model chosen for a run regardless.

## Step 3 - Orchestrator sanity check and ledger write

Save each reply to a scratch file (not under the repo) and run
`bun run atlas:verify write <file> --verifier <model-id> [flags]`. It:
1. Validates the JSON against the contract schema.
2. Greps every `source_quote` in the cached text (`grep -F` semantics after whitespace/ligature/quote normalisation; `.html` is tag-stripped first).
3. **Downgrades any `match` whose quote is not found, or that has no quote or locator, to `unverifiable`** and prints it. A `mismatch`/`not-in-source` quote that is not found keeps its verdict but is flagged `quoteVerified: false`: read that passage before acting on it.
4. Computes `pageHash` and each `cacheHash`, derives `counts` and `status` (`verified` = no findings and no omissions; `verified-with-findings`; `blocked`), validates against `scripts/lib/atlas-verify.ts`, and writes `docs/atlas/verification/<slug>.json`.

Report downgrades in the batch report: a verifier that fabricates quotes is a finding about the verifier, and a reason to escalate the whole batch.

## Step 4 - Propose corrections (this skill stops here)

For every `mismatch`, `not-in-source`, `unverifiable` and omission, the ledger already holds the verifier's `proposedFix`. The orchestrator reviews them and groups per page into a fix batch. **Fixes are not made by this skill.** Route them through the existing page skills in a separate pass, **note first, then page**:

1. If the research note carries the same error, correct the note first, then draft the page change from the corrected note with `algo-page` / `deep-model-page` / `concept-page`. Note: `paper-ingest` currently has no sanctioned path for correcting an existing note (Step 0 forbids overwriting; Refresh mode is insert-only), so a note correction is a deliberate, minimal in-place edit of the one erroneous line, made only with the owner's go-ahead, followed by `bun run atlas:verify write <file> --note` (Step 7 of `paper-ingest`) so the note's ledger reflects the corrected text.
2. Low-risk one-token fixes (a wrong exponent, a wrong year, a wrong constant that the source states plainly) may be batched in one pass per skill invocation.
3. Anything that changes an *explanation* (a derivation, a described mechanism, an assumption, a relation type) needs the orchestrator to see the source passage itself via the finding's `sourceQuote`/`sourceLocator`, confirmed by a second verifier subagent if `quoteVerified` is false, before the page skill is invoked. Never accept a verifier's proposed rewording as a fact.
4. `not-in-source`: decide per item - add the missing source (register it, ingest it), cite it, or remove the claim. A claim that is true but unsourced is not left unflagged.
5. After the fix lands, record it: `bun run atlas:verify resolve-finding <slug> <id> --status fixed --ref <commit-or-PR>`; use `accepted` (claim is correct; page keeps it, with a note) or `wontfix` only with a stated reason in the ref. The fix edits the page, so the page now reports `stale`: **re-verify the page** (Steps 2-3) and the new ledger replaces the old one.

Do not open fix PRs from this skill.

## Step 5 - Human sampling

After each batch, give the owner 2-3 pages to spot-check: the pages with the most non-`match` findings, plus one clean (`verified`) page. For each: slug, ledger path, the count line, and 3 `match` entries (claim + quote + locator) chosen at random so the owner can judge whether `match` really means match. This is the standing defence against a verifier that agrees with everything.

## Step 6 - Report

Report: pages run, verifier model(s), per-page status and counts, downgrades, escalations, `blocked` pages with reasons, the proposed fix batches (slug + finding ids + which page skill), the spot-check list, and the new `bun run atlas:verify-status` summary.

## Don'ts

- Never edit `content/**` or `docs/research/notes/**` from this skill.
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
