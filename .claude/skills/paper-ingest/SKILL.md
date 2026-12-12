---
name: paper-ingest
description: Convert a paper, PDF, arxiv ID, DOI, or URL into a private research note at docs/research/notes/<paper-id>.md. Maps the paper to existing Atlas pages and writes an Atlas update plan as bullets. Never touches public Atlas pages.
---

# Paper Ingestion

Paper ingestion turns a paper input into a private research note — a structured reasoning substrate for future page authoring. Public Atlas pages are not modified. The note is the only output.

## Input forms

Accept exactly one of:
- `arxiv:<id>` — bare arxiv identifier (e.g. `arxiv:1301.5491`).
- `doi:<doi>` — bare DOI string (e.g. `doi:10.1007/s00138-009-0202-2`).
- A full URL — publisher page, arxiv abstract, or direct PDF link.
- A local PDF path (absolute or workspace-relative).

**Reject pure free-form descriptions** (e.g. "the Harris corner paper"). Free-form descriptions lead to hallucinated metadata. Ask the user for a specific identifier.

## Source kinds

Despite the historical name `paper-ingest`, this skill handles three source kinds:

| Kind | Cache via | Stub via | Use case |
|---|---|---|---|
| `paper` | `bun papers:fetch <id>` (PDF + pdftotext + ar5iv HTML) | direct ingest from cache | papers, theses, technical reports |
| `repo` | `bun sources:fetch-repo` (README + LICENSE + GitHub API metadata) | stub note from cached repo materials | competing implementations, upstream libraries cited as background |
| `doc` | `bun sources:fetch-doc` (path validation only — file already on disk) | stub note from doc path | design docs, MODEL_CARD files, internal specs cited from Atlas pages |

Source-ref grammar: `paper:<id>`, `repo:<url>@<sha>` (7–40 hex), `doc:<repo-relative-path>`. These map to index keys `paper:<id>`, `repo:<repo-url>@<commit>`, and `doc:<path>` respectively.

The Workflow steps below use `paper` as the running example; adaptations for `repo` and `doc` differ only in:
- the cache directory (`docs/papers/.cache/<id>.{html,txt}` for papers, `docs/sources/.cache/repo/<owner>/<repo>/<commit>/{README,LICENSE,meta.json}` for repos, `<entry.path>` directly for docs)
- the template (`docs/research/templates/source-note.md` vs `source-note-repo.md` vs `source-note-doc.md`)
- the `kind` field in the resulting note's frontmatter

## Workflow

### Step 0 — Preflight: refuse if note exists

Resolve the canonical `source-id` from the input (same logic as Step 1 — for arxiv/DOI/URL inputs, derive the id). If `docs/research/notes/<source-id>.md` already exists:

1. Stop the workflow.
2. Tell the user: *"This paper is already ingested as `<source-id>`. The existing research note will not be overwritten. To deliberately re-author the note, delete `docs/research/notes/<source-id>.md` first, then rerun."*
3. Do not write any files.

Rationale: notes are hand-curated reasoning substrate. Auto-overwriting destroys human edits.

**One exception: ledger-originated correction.** When an `atlas-verify` finding shows a note states something its source does not, the fixer may edit that one wrong statement in place: minimal, no rewrite, no reflow, nothing beyond the finding. The corrected note is then re-verified (Step 7) and `docs/atlas/verification/notes/<source-id>.json` records it; git history preserves the old text.

### Refresh mode (v1 → v2)

Step 0 blocks re-ingestion, not migration. When the user or an approved plan asks to bring an
existing pre-pivot note up to v2 (WS-H; `bun run notes:status` lists v1 notes by page degree),
skip Steps 1–5 and run the **Refresh contract** in `.claude/skills/_shared/subagent-prompts.md`
instead of Extract. The refresh is insert-only (a ledger-originated correction, Step 0, is a separate path and is never part of a refresh):

- `# Claimed contributions` goes directly after `# Core idea`; `# Stated relations` goes directly
  after `# Applicability` — both in the template's format.
- The frontmatter gains `refreshed: <today>`; `created:` is kept.
- Every other line stays byte-identical, including the update plan and any recorded `Relations:`
  lines. Corrections the subagent notices in existing prose go into its reply, not the file.

The orchestrator checks `git diff` for insertions only, then runs the Step 7 note verification over the refreshed note and Step 4b over the new
Stated-relations table against the page's current `relations[]`: each existing edge is
*supported*, *unsupported* (keep with lower confidence + caution, or drop), and each unstated
row is a *new proposal* or *no edge* (Rule B / data-flow). The user confirms every change; only
confirmed rows become `Relations:` lines. A paper with no Related Work / contributions structure
still gets both headings, each holding a one-line reason why it is empty, so the note counts as
migrated.

### Step 1 — Identify the paper

Parse the input to canonical form (`arxiv:<id>` or `doi:<doi>`). For URLs, extract the arxiv id or DOI first. For local PDFs, extract what metadata is available from the PDF header; if the title or DOI is visible, resolve it.

### Step 2 — Add to `docs/papers/index.yaml` if missing

Check whether the paper's id already exists in `docs/papers/index.yaml`. If not, use the same metadata-fetching pattern as `algo-page`: run `bun papers:fetch-meta <arg>` and capture the stdout YAML. Review two fields:

- **`id`**: The script emits `firstauthor<year>-keyword` from the title. If the keyword is awkward, rename it now. The id is a hard identifier — rename before writing, not after.
- **`url`**: OpenAlex's best open-access link. If it looks fragile, run `curl -fLsI <url> | head -3` to confirm 200; replace with a stabler mirror if it 404s.

Append the stanza to the end of `docs/papers/index.yaml`. Preserve inline `# <title>` comments on existing `<name><year>-???` lines. Show the user the diff.

Then link the paper's authors: `bun run papers:backfill-authors --dry-run --only <id>`, review, `--write --only <id>`, and run `bun run authors:dupes` — if a new id collides with an existing identity, hand off to the `author-identity` skill (Workflow B/C) before continuing.

### Step 3 — Choose the `paper-id`

Use the `id` from Step 2 (or the existing id if the paper was already registered). The convention is `firstauthor<year>-shortname`. The file will be written to `docs/research/notes/<paper-id>.md`.

### Step 4 — Discover affected Atlas pages

The cross-link scan is delegated to a Sonnet subagent so the main agent's context stays lean. The orchestrator passes:

- `source_id` — the canonical paper id from Step 3.
- Title and abstract from Step 2 metadata — used for heuristic title-matching.
- The three content directories to walk: `content/algorithms/`, `content/models/`, `content/concepts/`.

The subagent returns a JSON list of candidates:

```json
[{"slug": "...", "match_kind": "primary|reference|title-heuristic", "evidence": "..."}, ...]
```

capped at ~30 entries. `match_kind` values: `primary` (`sources.primary == source_id`), `reference` (`source_id` in `sources.references[]`), `title-heuristic` (words from paper title appear in page summary/title).

See `.claude/skills/_shared/subagent-prompts.md` for the contract template and context on why heavy reads are delegated.

The orchestrator confirms the candidate list with the user before proceeding: "I found these Atlas pages that may relate to this paper: [list]. I plan to write update-plan bullets for: [list]. Does this look right?"

### Step 4b — Typed-relations check

Typed relations are never auto-committed. How the question is grounded depends on the paper:

**Modern papers with an explicit Related Work / contributions structure (the common case for deep-learning papers):** defer this step until after Step 6. The Extract subagent fills the note's `# Claimed contributions` and `# Stated relations` sections (see `docs/research/templates/source-note.md`) — the paper's own positioning statements, each with a quote + location and a *proposed* `relations[].type` mapped through the CLAUDE.md rules (Rule A supersession≠comparison, Rule B cross-domain→no edge, `feeds_into`≠data-flow). The orchestrator then presents that table to the user for confirmation, row by row, instead of the abstract vocabulary question below. Papers position themselves promotionally — "unlike X, we…" claims may be unfair to X — so a row is confirmed only against the counterpart's note (when it exists) and the user's or the approved plan's decision. Rows the user rejects or defers are left in the table unconfirmed; only confirmed rows become `Relations:` lines (recording format below).

**Papers without such structure (most classical papers), or when the Stated-relations table came back empty:** surface the typed-relations question to the user **verbatim** (no auto-detection from title heuristics or year delta):

> "For each candidate slug above, is there a typed relationship between **this** paper and that page? The vocabulary is fixed — see CLAUDE.md → 'Relations field' for the full list of types (`generalized_by`, `alternative_formulation_of`, `parallel_foundation_with`, `extended_by`, `compared_with`, `feeds_into`, `learned_alternative_of`) and → 'Comparison authoring discipline' Rules A–C for how to pick one (Rule A: supersession is not `compared_with`; Rule B: cross-domain pairs get no edge; Rule C: don't use `feeds_into` for a data-flow-only pipeline).
>
> For each relation, give: `(type, target-slug, confidence: high|medium|low, optional caution: <one line>)`. If any relation is `generalized_by` with `confidence: high` AND you intend the older page to render as preserved-for-lineage-only, also flag it as `quality: historical`. If unsure on any of these, answer 'no relation' — we can revisit at page-authoring time."

In both flows, the confirmed decisions are recorded in the note's update plan:

- In an existing-page `## UPDATE: <slug>` block: append a `Relations:` block listing each relation as one line — `{ type: <type>, target: <slug>, confidence: <high|medium|low>, caution: <text or omit> }`. If the user also flagged the page historical, append `Quality: historical` on its own line.
- In a `## NEW: <suggested-slug>` block: same shape, applied to the new page being authored.

The orchestrator does not edit any `content/**` file — `algo-page` reads the recorded `Relations:` block at draft time and writes them into the page frontmatter (see `algo-page/SKILL.md` Bootstrap B8).

### Step 5 — Determine the paper's role

**Primary update** — `sources.primary` of an existing page → the paper primarily deepens or corrects that page. Write bullets under `## UPDATE: <existing-slug>`.

**Supplementary update** — `sources.references[]` of one or more existing pages → the paper enriches multiple pages. Write bullets under `## UPDATE: <slug>` for each affected page.

**New page candidate** — neither of the above applies. Evaluate against the page-creation criterion:
- Algorithm page: clear novel method with at least one substantive technical contribution not already described on an existing page.
- Concept page: a genuinely fundamental, cross-cutting CV concept that can support ≥500 words of substantive standalone content, synthesised from ≥3 distinct sources — referencing-page count is not a gate (see `docs/README.md` §2).

If the criterion is met, write bullets under `## NEW: <suggested-slug>`. If not, still create the research note (preserves provenance), but leave the Atlas update plan section empty with a one-sentence explanation of why no page is warranted.

**Unanchored** — the paper is not directly relevant to any existing or planned Atlas page. Still create the note; leave Atlas update plan empty with a note explaining why.

### Step 6 — Extract content into the template fields

The extraction is delegated to a Sonnet subagent via the Extract contract in `.claude/skills/_shared/subagent-prompts.md`. The orchestrator passes:

- `cache_path` — prefer `docs/papers/.cache/<source-id>.html` (ar5iv rendering, LaTeX preserved) for arxiv papers; fall back to `<source-id>.txt` (pdftotext). For non-arxiv papers, use `.txt` or the local PDF path.
- `source_id` — from Step 3.
- `kind: "paper"`.
- Path to `docs/research/templates/source-note.md` — the template to populate.
- Candidate slug list from Step 4 — for the `relevant_atlas_pages` frontmatter and the Connections / Atlas update plan sections.

The subagent writes `docs/research/notes/<source-id>.md` (only if it does not already exist — Step 0 enforced this; the subagent is a second guard) and returns a short status report (source-id, atlas role, equations count, constants count) for the orchestrator to use in Step 8.

Hard rule: every numerical constant / equation / symbol that appears in the note prose MUST be traceable to a `# Provenance` citation pointing to a specific paper section, equation number, or table. Mark uncertain claims with `?` inline. Do not invent or hallucinate content; if a field is unclear from the paper, write a `?` placeholder.

The orchestrator does NOT read the cache `.txt` / `.html` directly in this step; only the Sonnet subagent does.

### Step 7 — Confirm note is on disk, then verify it against the source

The Sonnet Extract subagent wrote the note during Step 6. The orchestrator confirms `docs/research/notes/<source-id>.md` exists, and that its frontmatter parses (lightweight sanity check). The expected frontmatter shape is:

```yaml
---
paper_id: <from Step 3>
title: <from metadata>
authors: [<from metadata>]
year: <from metadata>
url: <from metadata>
created: <today>
relevant_atlas_pages: [<slugs from Step 4>]
---
```

**Verify the note (mandatory; the note is not accepted until this passes).** The Extract subagent is the same kind of reader that produced the note, so its output is checked by a different one:

1. Confirm the cache is readable: `bun run atlas:verify resolve --note <source-id>`. A missing cache is fetched with the command it prints (`bun papers:fetch <id>` for papers; repo and doc sources per the Source kinds table).
2. Spawn a fresh verifier subagent per the **Verify contract** in `.claude/skills/_shared/subagent-prompts.md` with `kind: note`, `subject_path` the note, and the cache files as `sources`. It must be a different subagent from the Extract run and must not be shown the Extract reply. It checks every equation, constant and claim in the note (including `# Claimed contributions` and `# Stated relations` quotes) against the cached source. The orchestrator still does not read the cache itself; only the verifier does.
3. Write the result: save the verifier's JSON reply to a scratch file and run `bun run atlas:verify write <file> --verifier <model-id> --note`. That command greps every `match` quote in the cache (downgrading unfound ones to `unverifiable`), computes the hashes, and writes `docs/atlas/verification/notes/<source-id>.json`. Use an Opus verifier; a non-Opus `--verifier` prints a warning and the note should be re-verified with Opus.
4. For every `mismatch` / `not-in-source` / `unverifiable` item and every omission: correct the note in place (it was created in this run, so editing it is not the overwrite Step 0 forbids). When a fix changes an explanation rather than a token, have a second verifier subagent examine the cited passage and confirm before editing; the orchestrator itself still does not read the cache. Re-run steps 2-3 on the corrected note. Record each fix with `bun run atlas:verify resolve-finding <source-id> <id> --status fixed --ref <note path or commit> --note`. A finding left open must be explicitly `accepted`/`wontfix` and be reported in Step 8.
5. Proceed to Step 8 only when the note's ledger has no unresolved item. A source whose cache cannot be read yields a `blocked` ledger entry: report it and do not hand the note to page skills as verified.

Never modify any file under `content/**`. The note and its ledger entry are the only outputs of this skill.

### Step 8 — Report

Report to the user:

1. `paper-id` chosen.
2. Files touched: the note path + `docs/papers/index.yaml` if modified.
3. Equations / constants extracted (counts) — sanity check that the note is non-trivial. Plus the Step 7 verification result: ledger status, counts per verdict, any accepted findings.
4. Atlas role: primary update / supplementary update / new page candidate / unanchored.
5. Affected page slugs (if any).
6. Suggested next step — typically: `Use algo-page on <slug>. Apply the bullets from docs/research/notes/<paper-id>.md.`

## Determining the paper's role

| Condition | Role | Update plan section |
|---|---|---|
| `sources.primary` of existing page | Primary update | `## UPDATE: <slug>` |
| In `sources.references[]` of existing page(s) | Supplementary update | `## UPDATE: <slug>` per page |
| No existing reference; new page criterion met | New page candidate | `## NEW: <suggested-slug>` |
| No existing reference; criterion not met | Unanchored | Empty (with reason) |

The distinction matters because primary-update notes are applied to a single page by `/algo-page <slug>` or `/deep-model-page <slug>`. Supplementary-update notes fan out across multiple pages and may require multiple skill invocations. New-page-candidate notes are applied to create a new page from scratch.

## Don'ts

- **Never modify `content/**`.** The note is the only output of this skill.
- **Never publish raw LLM summaries.** The note's sections are structured reasoning, not summarised output. Each claim must be traceable to a specific paper section, equation, or table.
- **Never invent paper IDs not in `docs/papers/index.yaml`.** If the ID is unknown, run `bun papers:fetch-meta` first.
- **Never reference unresolved Atlas slugs in the update plan.** Verify a slug exists in `content/algorithms/`, `content/models/`, or `content/concepts/` before writing it under `## NEW:` or `## UPDATE:`.
- **Never write `usedBy:` (or any reverse edge) anywhere.** Reverse edges are computed by the build and emitted to `src/generated/content-graph.ts`.
- **Never overwrite an existing research note.** Step 0 enforces this. To re-author, delete the note first. Exceptions: the v1 → v2 Refresh mode (only inserts) and a ledger-originated correction (Step 0: minimal in-place edit of the wrong statement, then re-verify).
- **Never read the cache `.txt` / `.html` directly in the orchestrator.** Cache reads happen inside the delegated Extract and Verify contracts; the orchestrator only sees the subagents' replies.
- **Never accept a note without the Step 7 verification.** An unverified note is not a trust boundary; the page skills draft from notes, so an uncorrected extraction error is published.
- **Never auto-commit typed relations or historical status.** The Extract subagent may *propose* relations in the note's `# Stated relations` table — but only from the paper's own positioning statements, each anchored to a quote + location, never from title heuristics or year delta. Committing any relation (recording a `Relations:` line, marking a page historical) always requires the user's or the approved plan's explicit confirmation (Step 4b). Even when the answer seems obvious, the orchestrator surfaces the proposal and records the confirmed answer, including confidence and any caution. The cost of one short question is far smaller than the cost of silently mislabelling a relation type or marking a page historical.

## References

- `docs/research/templates/source-note.md` — canonical template for note structure.
- `docs/papers/index.yaml` — single source of truth for paper IDs and metadata.
- `scripts/papers-fetch-meta.ts` / `bun papers:fetch-meta <arg>` — fetches arxiv/DOI metadata; reuse this; do not reimplement.
- `bun papers:fetch [id]` — downloads PDFs, runs pdftotext, fetches ar5iv HTML.
- `.claude/skills/algo-page/SKILL.md` — the skill invoked to apply `## UPDATE:` or `## NEW:` bullets to algorithm pages.
- `.claude/skills/deep-model-page/SKILL.md` — same for model pages.
- `.claude/skills/concept-page/SKILL.md` — same for concept pages.
- `.claude/skills/_shared/subagent-prompts.md` — Extract and Verify contract templates (delegation pattern, hard rules).
- `docs/atlas/verification/README.md` — the ledger; `bun run atlas:verify` helper commands.
