# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

## Working Principles

**Never guess — verify.** Every conclusion about external interfaces, config schemas, API contracts, or runtime behavior must be backed by reproducible evidence: read the source, call the function, run a test, or inspect actual output. When a WASM package or library expects a certain JSON shape, call its default/example functions and read the result — do not infer the schema from variable names or documentation that may be outdated.

**Write tests that prove correctness.** For any integration with external packages (WASM, npm, APIs), write executable tests that call the real code with the real config shapes. Mock-only tests do not catch schema mismatches. Use `bun run scripts/test-wasm-schemas.ts` to validate WASM config schemas end-to-end.

**When uncertain, stop and ask.** If the correct approach is ambiguous, the requirements are unclear, or you are about to make an assumption that could be wrong — ask the user before proceeding. A question costs seconds; a wrong assumption costs hours of debugging. This applies especially to: external API/package contracts, UI/UX design choices, architectural trade-offs, and anything where multiple valid approaches exist.

## Development Workflow

Work is driven from approved plan files (typically under `~/.claude/plans/`). Atlas work also keeps living state in `docs/atlas/roadmap.md` and `docs/atlas/backlog.md`; edit them only when the task asks.

The main agent (Opus) acts as architect + reviewer. Implementation is delegated to one subagent per discrete task: **Opus** for UI/UX work (layout, visual design, component composition), **Sonnet** for everything else.

For any substantive change:
1. **Scope** a discrete task — one focused change, verifiable in isolation, with clear file targets.
2. **Delegate** implementation to a subagent via the Agent tool (`subagent_type: "general-purpose"`, `model: "opus"` or `"sonnet"` as above). The prompt must be self-contained and include: goal, files to touch, reused utilities in the codebase, verification steps, explicit don'ts.
3. **Review** the returned diff: run the verification checklist below; inspect for quality issues (dead code, scope creep, missing edge cases, missed reuse). Fix small issues directly; delegate a second pass for larger ones.
4. **Commit** only after review passes.

See the `impl` skill (`.claude/skills/impl/SKILL.md`) for the delegation template.

Trivial edits (typos, one-line fixes, single-file renames) may be done directly by the main agent without delegation.

For local dev setup see `README.dev.md`.

## Commands

```bash
bun run dev       # Dev server at http://localhost:5173
bun run build     # Type-check + Vite production build
bun run lint      # Oxlint
bun run format    # oxfmt (write); format:check in CI
```

### Verification Checklist
After any code change, run **all** of the following before committing:
1. `bun run build` — type-check + production build
2. `bun run lint` — Oxlint; `bun run format:check` — oxfmt (run `bun run format` to fix)
3. `npx vitest run` — unit tests
4. `bun run scripts/test-wasm-schemas.ts` — WASM integration tests (when touching algorithm configs)
5. `bun run ds:validate` — design-system boundary (when touching a component exported from `.design-sync/ds-entry.tsx` or a `.design-sync/previews/` file; it also checks that the entry, `config.json` and the previews agree)
6. `bun run test:e2e` — Playwright against the production build, after `bun run build` (when touching the lab run pages, the target generator, the calibration page, the Atlas graph or narratives, the private drafts, or routing)

CI requires `validate-content`, `build-frontend` and `e2e` on every pull request.

### Secrets & Credentials

`.env.local` holds runtime secrets. It is gitignored (`*.local` in `.gitignore`) and **must never be committed**. Bun auto-loads it for scripts; Vite exposes only `VITE_*` vars to the browser bundle.

Currently present:

- `OPENALEX_EMAIL` — contact email for the OpenAlex polite pool; used by `bun papers:fetch-meta` (`scripts/papers-fetch-meta.ts`) to raise rate limits.
- `OPENALEX_API_KEY` — OpenAlex premium API key; appended as `?api_key=…` by `withAuth()` in `scripts/papers-fetch-meta.ts` when set. Leave unset on the free tier.

`.env.example` holds the shape and short explanations — keep it in sync when a new variable is introduced, but never paste a real secret there.

## Atlas authoring policy

The site's algorithm/model/concept pages form a connected practical CV atlas. When authoring or editing content, follow these rules:

### Single global slug namespace
All relationship fields (`prerequisites`, `failureModes`, `relations[].target`) use a single slug namespace covering algorithms (`content/algorithms/`), models (`content/models/`), and concepts (`content/concepts/`). Unknown slugs are hard build errors. Verify slugs exist on disk before adding them.

### Authored vs derived edges
Authors write only forward edges. The build emits `src/generated/content-graph.ts` with derived reverse edges (`usedBy`, `affects`, `generalises`, `extending`, `fedBy`, `hasLearnedAlternative`). **Never** add a reverse field manually — the build computes them from forward `relations[]`.

For symmetric relation types (`compared_with`, `alternative_formulation_of`, `parallel_foundation_with`), author on one side only. The build mirrors them onto the target's forward edges so both pages render the same relation.

### When a topic deserves its own page
- **Concept page**: when the topic is a genuinely fundamental, cross-cutting CV concept that can support ≥500 words of substantive standalone content (definition, math, numerical concerns, implementation implications). The number of pages referencing the concept is **not** a gate — fundamental concepts get a page even before their dependents are written. Source-diversity still applies: a concept must synthesise ≥3 distinct sources (see the `concept-page` skill).
- **Failure-mode page**: only when referenced by 3+ algorithm/model pages AND can support ≥500 words. Failure-mode authoring is deferred until natural candidates accumulate.
- **Pairwise comparison page**: prohibited. Use `relations[type=compared_with]` + an inline `## When to choose X over Y` section inside the more authoritative page. The non-host page carries a single Remarks bullet linking to the comparison anchor — never duplicate the prose. When the relationship is supersession, alternative formulation, parallel foundation, extension, pipeline, or cross-paradigm rather than peer practitioner-choice, pick the appropriate `type` from the Relations field vocabulary below.
- **Survey concept page** (3+ methods): a concept page (`content/concepts/<survey-slug>.md`), not an algorithm page. Required: ≥3 surveyed methods, ≥800 words, decision table near the top, every surveyed algorithm page lists the survey concept in its `prerequisites`. Author only when ≥3 of the surveyed papers have research notes.

### Method families
Every published algorithm, model and concept page belongs to exactly one family in `content/families.yaml`; the validator enforces it, so add a new page there in the same change.

### Comparison authoring discipline
- **More-authoritative tiebreaker** for which page hosts the `## When to choose X over Y` section: (1) older paper hosts; (2) same year → more general scope hosts; (3) tied → author judgment with reason recorded in the commit message. No "more cited" rule. The tiebreaker applies only to **peer** comparisons; it does not apply when one method supersedes the other (see Rule A).
- **Both research notes required.** Comparison content can be written agentically only when `docs/research/notes/<both-paper-ids>.md` both exist. If either is missing, the page-authoring skill must refuse and request `paper-ingest` first. This is enforceable via filesystem check; without it, comparison prose is hallucination.
- **Rule A — supersession is not comparison.** When method B is a same-domain generalisation of method A (B recovers everything A recovers, plus strictly more, in the same problem class), do not use `compared_with`. Use `generalized_by` instead. The strong form — A is preserved only for citation lineage and B is the practical replacement — sets `quality: "historical"` on A AND adds `{ type: generalized_by, target: B, confidence: high }`. The weaker form (B generalises A but A retains practical relevance, e.g. as a faster baseline) keeps `quality:` omitted and uses `confidence: medium` plus a `caution:` note. Worked example: Tsai 1987 → Zhang 2000 — Zhang's planar method recovers everything Tsai recovers from a precision 3D fixture, plus the image-scale factor $s_x$ from $\geq 3$ planar views; Tsai is preserved as `quality: "historical"` with `generalized_by`/high to `zhang-planar-calibration`.
- **Rule B — cross-domain methods are not comparable.** If methods A and B address different problem classes, do not link them. The reader interprets a `relations[]` entry as a meaningful relationship within a shared problem; cross-domain pairings are misleading. Omit the link entirely. Worked example: PoseCNN (pose of known object instances) vs NOCS (pose and size of unseen instances of a category) — both estimate object pose, but for different problems; no relation type applies. A shared problem with a wider model is not cross-domain: Kumar's gRAC adds sensor tilt to Tsai's RAC and is linked with `generalized_by`/medium.
- **Rule C — pick the right `relations[].type`.** When two methods are both alive but differ in formulation, use `alternative_formulation_of` (Daniilidis dual-quaternion ↔ Tsai-Lenz hand-eye). When two methods are concurrent peers, use `parallel_foundation_with` (Sturm-Maybank ↔ Zhang). When the target paper extends this one without replacing it, use `extended_by` (FRST → RSD). When method B was conceived building on method A — incorporating A as a named internal component while remaining a distinct method — use `feeds_into` (VGG → fcn-semantic-segmentation; FAST → orb); it is intellectual lineage and must respect chronology (A's paper ≤ B's). Do not use `feeds_into` for "A's output can be fed to B" data-flow when B was not built on A's idea — omit the edge and let a shared concept page carry the pipeline relationship. When a deep-learning model replaces a classical algorithm, use `learned_alternative_of` on the model side (MATE → chess-corners). Reach for `caution:` on any entry where the relationship is nuanced and a casual reader might misinterpret it.
- See `docs/README.md` §4 for the full convention with worked examples.

### Quality field
- Omitted = normal published page (default).
- `quality: "stub"` = public placeholder; reader-visible warning badge.
- `quality: "canonical"` = flagship reviewed page; reader-visible badge; passes stricter validation (sources, prerequisites, no TODO).
- `quality: "historical"` = preserved for citation/lineage; method is superseded for practical use. Renders a "Historical" badge and a prominent "Superseded by" link derived from the page's `relations[]`. Body is trimmed to `# Goal` + `# Historical context` + `# References` only — no `# Algorithm`, no `# Implementation`, no `# Remarks`. Requires at least one `relations[]` entry of type `generalized_by` with `confidence: high`. Drops `editorAlgorithmId` (no "Try in the lab" button) and any `relations[type=compared_with]` entry.

`draft: true` remains the publication gate: nothing of a draft reaches `src/generated/**` or the public build (`scripts/postbuild.ts` checks). Do not introduce `status:` or `review:` fields. Blog drafts are shown under `/private` (`docs/private-area.md`) and may carry `stage: outline | draft`; `stage` is an error on a published post.

### Relations field

`relations: <TypedRelation>[]` carries every typed inter-page link except `prerequisites` (knowledge dependency) and `failureModes` (placeholder). It replaces the legacy generic catch-alls `related`, `relatedAlgorithms`, and `comparedWith`. Available on algorithms, models, and concepts.

Each entry has:

- `type` — one of a small fixed vocabulary, organised in three categories:

  **Lineage** (theoretical evolution):
  - `generalized_by` — same problem, target strictly more general/robust. Asymmetric (A→B). The historical-supersession case when paired with `confidence: high` and `quality: "historical"`.
  - `alternative_formulation_of` — same problem, different mathematical formulation; both methods coexist (Daniilidis ↔ Tsai-Lenz). Symmetric.
  - `parallel_foundation_with` — concurrent peers that founded the field together; neither supersedes the other (Sturm-Maybank ↔ Zhang). Symmetric.
  - `extended_by` — target builds on this method without replacing it (FRST → RSD fused-radii). Asymmetric (A→B).

  **Practice** (practitioner choice / pipeline):
  - `compared_with` — peer practitioner choice; reader picks between A and B (Harris ↔ Shi-Tomasi ↔ FAST). Symmetric.
  - `feeds_into` — intellectual/compositional lineage: B's method or pipeline was conceived building on A, incorporating A's idea as a named building-block component. **Not** a runtime data-flow edge ("you can chain these tools"). Chronological: A's primary-source year ≤ B's — the build validator enforces this. Asymmetric (A→B). Distinguish from `extended_by`: `extended_by` = B is the *same* method improved; `feeds_into` = B is a *different* method that uses A as one component. When the only link is "A's output can be fed to B" with no genuine build-on (e.g. a modern detector supplying corners to an older calibration algorithm), there is **no** edge — express the shared pipeline via a concept page. Example: VGG → FCN (FCN is VGG convolutionalised for dense prediction).

  **Cross-paradigm**:
  - `learned_alternative_of` — model A is a deep-learning replacement for classical algorithm B (MATE → chess-corners; SuperPoint → harris-corner-detector). Asymmetric (model→algorithm only).

- `target` — slug that must resolve to a non-draft on-disk page; validated.
- `confidence` — `high` | `medium` | `low`. Required, no default — authors must commit. The renderer hides the confidence label only when it's `high`; medium / low surface in the UI to flag editorial uncertainty.
- `caution` — optional one-line note (free text, ≤ 200 chars) rendered next to the relation. Use to encode editorial nuance ("Newer and more coupled, but not a universal replacement"). Don't write paragraphs; use a research note for those.

Symmetric types are mirrored by the build onto the target's `relations[]`. Asymmetric types produce typed reverse buckets on the target (`generalises`, `extending`, `fedBy`, `hasLearnedAlternative`). Author one side only — the renderer composes the reader-visible bidirectional view.

The renderer groups entries into three sidebar sections by category — **Lineage**, **Practice**, **Cross-paradigm** — each entry showing its specific type label, target link, confidence-if-not-high, and optional caution. The legacy fields `related`, `relatedAlgorithms`, and `comparedWith` are removed from algorithm/model/concept frontmatter; do not introduce them there. (`relatedAlgorithms` remains valid on blog and demo frontmatter.)

### Sources

Frontmatter `sources.primary` and `sources.references[]` accept three source kinds, all registered in `docs/papers/index.yaml`:

- `<bare-id>` or `paper:<id>` — a paper. Default kind; most existing entries use this form. Do not invent paper IDs.
- `repo:<https-url>@<sha>` — a GitHub repo pinned at a 7–40-char commit SHA. The index entry must exist with `kind: repo` and matching commit. Use this for repos cited as background or comparison; for the page's own reference implementation use `sources.impl` (algo) or `implementations[]` (model) — those are richer-typed and license-verified.
- `doc:<repo-relative-path>` — a markdown doc inside this repo. The path must exist under `docs/` or `content/`. Index entry has `kind: doc`.

Bare IDs are treated as `paper:<id>` for backward compatibility. New paper IDs must not start with `repo:` or `doc:`.

Each registered source has a corresponding research note at `docs/research/notes/<source-id>.md` — papers via `paper-ingest`, repos via `bun sources:fetch-repo` then stub-fill via `paper-ingest`, docs via `bun sources:fetch-doc` then stub-fill via `paper-ingest`. Notes are the canonical input the page-authoring skills consume; cache files (`docs/papers/.cache/`, `docs/sources/.cache/`) are read only by the Extract subagent (Sonnet) and the Opus Verify subagents (ingestion, `atlas-verify`; Opus verifies every page), never by the orchestrator.

Concept pages may omit `sources:` if no canonical source exists.

### Narratives

`content/narratives/<slug>.md` — a curated argument told by moving through the atlas graph, not
an encyclopedic page. Node kinds are XOR: an atlas slug (published, non-draft), a registered
paper id, or a `question` (free-text, ≤200 chars, no year, no link, not counted as debt). Paper
nodes are tracked page debt — `bun run narratives:debt` lists them; anything contributing to a
narrative should eventually get a page. Edges use their own vocabulary
(`prerequisite | evolution | bridge | contrast`), deliberately distinct from `relations[]` —
narrative edges compress the graph at story altitude and must not contradict the pages' authored
Atlas relations (the validator warns, does not error, on contradiction). Steps carry an optional
`claim` (≤360 chars, the step headline) plus chapter-length prose in the body; `walkthrough:
reveal` (narrative-level, default `focus`) hides not-yet-focused nodes/edges instead of dimming
them. Author or update via the `narrative-page` skill.

### Authors registry

`docs/papers/authors.yaml` holds author identities keyed by OpenAlex id; `docs/papers/index.yaml`
papers carry `authorIds`. Never hand-invent an id — resolve via OpenAlex. Duplicate identities
merge via `mergedInto` (the build resolves aliases; `/authors/<old-id>` redirects); never delete a row
to fix a split identity. Maintain via the `author-identity` skill: `bun run papers:backfill-authors --only <id>`
after each ingest, `bun run authors:dupes` to find candidate splits, OpenAlex evidence before any merge.

### Validation
There is one validator: `scripts/validate-content.ts` (implementation in `scripts/validate/**` —
a `ValidationContext` builder in `context.ts` plus one pure `(ctx) => Diagnostic[]` rule module
per check under `rules/*.ts`, each with its own vitest fixtures). `bun run content:validate` runs
it on published pages only; `INCLUDE_DRAFTS=true bun run content:validate` includes drafts. Run
it (or `bun run build`, below) before opening a PR.

It checks, across all content kinds it applies to: slug resolution (`prerequisites`,
`failureModes`, `relations[].target`, including `relatedAlgorithms`'s legacy global-namespace
form), prerequisite cycles, source-id existence, canonical-quality gates, typed-relation/historical
gates, feeds_into chronology, model implementations requirements, domain/tag drift, prose
references (warning only), narrative rules (node XOR, page/paper resolution, lens/step
completeness, edge-vs-Atlas-relations warnings), blog/demo frontmatter schemas, `stage` only on blog
drafts, image references (existence + empty-alt warning, all kinds), internal links (`/atlas/...`,
`/blog/...`, `/private/blog/...` from draft to draft, `/demos/...`, `/authors/...`, `/papers/...`, static routes, legacy-redirect warnings, unresolved-anchor
warnings), cross-content references (`relatedPosts`, `relatedDemos`, legacy
`relatedAlgorithms`), and author registry integrity (`authorIds` resolve against
`docs/papers/authors.yaml`, a paper missing `authorIds` warns, an `authorIds`/`authors`
length mismatch warns, and a `mergedInto` target must exist and be acyclic).

`bun run build` (`bun run content:build && tsc -b && vite build`)
already runs this same validator with drafts included, via `scripts/content-build.ts`, and
throws on any validation error — a local build succeeding on its own IS proof the graph
validates with drafts.

CI's `validate-content` job runs `bun run content:validate` on published pages only
(no `INCLUDE_DRAFTS`) — the one case `bun run build` doesn't cover.

### Verification ledger

`docs/atlas/verification/<slug>.json` records which pages were checked against their cited sources (every equation, constant, attribution, relation), by which model, with findings and their resolutions; `notes/<source-id>.json` does the same for research notes at ingestion (`paper-ingest` Step 7). `bun run atlas:verify-status` reports `unverified | stale | blocked | open-findings | unknown-source | verified` per page (a report, exit 0); `bun run atlas:verify` (`resolve | write | resolve-finding | check`) is the helper. Run it through the `atlas-verify` skill; fixes go through the page skills, note first. The ledger is committed, never deployed or imported from `src/**`: **no frontmatter field, no reader-visible badge.**

### Research notes (unpublished reasoning substrate)

Notes live at `docs/research/notes/<paper-id>.md`, where `<paper-id>`
matches an entry in `docs/papers/index.yaml`. They are reasoning material for
Claude — committed to the public GitHub repo for reproducibility, but never
deployed to the site, never indexed, never imported from `src/**`.

**Authoring rule:** write every research note as if a peer reviewer or paper
author might read it tomorrow. No surprise-attributable critical takes, no
sensitive third-party material. Personal opinion lives in `content/blog/`.

Discovery: any public page's frontmatter `sources.primary` and
`sources.references` are paper IDs; the corresponding research note (if
written) is at the matching path. When reasoning about an algorithm, model,
or concept, read both the public page and any research notes for its cited
papers.

A note is never overwritten, with one exception: a correction that originates from an `atlas-verify` ledger finding may minimally edit the wrong statement in place (nothing beyond the finding), after which the note is re-verified; git history keeps the old text.

Use `paper-ingest` to create a research note from a paper. Use `algo-page`,
`deep-model-page`, or `concept-page` to apply a note's "Atlas update plan"
section to public pages — never publish from a raw LLM summary.

## Architecture Overview

Static computer vision web app: writing, the Atlas, and tools that run WASM algorithms on images. **No backend** — all processing is client-side.

### Tech Stack
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + react-router
- **UI system**: `@vitavision/ui` — design tokens (`@vitavision/ui/styles.css`: `ground` / `surface` / `raised` / `overlay` / `line` / `fg*` / `signal` + verdicts `normal` / `defect` / `warn`), the theme controller, IBM Plex fonts, and every interactive control (`Button`, `Field` + `NumberInput`, `Select`, `SegmentedControl`, `Checkbox`, `Switch`, `Dialog`, `Callout`, `Tooltip` / `InfoHint`, `toast()` …). It is built in the separate **lab-ui** monorepo (`~/vision/lab-ui`; `docs/plan/PLAN.md` and `docs/visual-language.md` are the source of truth for UI, and its Storybook specifies each component). Use the ui component rather than hand-rolling a control; editorial pages keep their own markup (Source Serif 4, `src/styles/editorial-tokens.css`).
- **Toolchain**: `@vitavision/config-ts` (strict compiler options, incl. `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`) and `@vitavision/config-oxlint` (type-aware Oxlint via `oxlint-tsgolint` plus the `vitavision/tokens-only` rule on `src/**`, gate G5.1: no raw Tailwind palette classes or hex literals in `src/`; colour data lives in the modules allowlisted with a reason in `.oxlintrc.json`)
- **State**: Zustand (`src/store/editor/useEditorStore.ts`)
- **Canvas**: `@vitavision/stage2d` (image stage, overlay layers, shape tools) with `@vitavision/overlays` (detection overlays); `@vitavision/workbench` is the run page's shell. A `<canvas>` cannot resolve `var(--x)`: own canvas code reads token colours through `getComputedStyle` on an element with a token class (`src/components/targetgen/preview/PixelOverlay.tsx`)
- **CV Processing**: WASM npm packages executed in Web Workers
- **Private area**: blog drafts as static JSON under `/private`, guarded by Cloudflare Access at the edge; no auth code in the app (`docs/private-area.md`)
- **Design sync**: `.design-sync/` curates the components synced to claude.ai/design (`NOTES.md` first)
- **Hosting**: Cloudflare Pages (static)

### Frontend Routes (`src/App.tsx`)
- `/` — Home
- `/blog`, `/blog/:slug` — Blog
- `/atlas` — the Atlas (views via `?view=`: catalog grid/list, graph, narratives, people, papers; `?kind=` filters); `/atlas/:slug` — algorithm/model/concept page; `/atlas/narratives/:slug` — narrative
- `/authors/:id`, `/papers/:id` — author and paper pages (unlisted registers; `/authors` redirects to the People view)
- `/labs`, `/labs/:slug` — Labs hub and one page per library; `/labs/:slug/run` — run page of a lab with algorithms (noindex, not in the sitemap)
- `/demos/:slug` — Demos (`/demos` redirects to `/labs`)
- `/tools/target-generator` — calibration target generator; `/tools/calibrate` — camera calibration
- `/editor` — redirects to the run page of the lab that owns `?algo=` (`src/lib/editorRedirect.ts`)
- `/about`
- `/private`, `/private/blog/:slug` — blog drafts behind Cloudflare Access (noindex; `/admin*` redirects there)
- `/algorithms/*`, `/concepts/*` — legacy redirects into `/atlas`

### Run Page Layout (`src/pages/LabRun.tsx`)
`useRunLab()` gives the lab of the route; the picker and gallery show only its algorithms and samples. The labs are listed in `RUN_LABS` (`src/lib/labRunLink.ts`), which `content:validate` compares with `content/labs/*.md`; every link to a run page goes through `buildLabRunLink`. The code keeps the name `editor` in its folders. Two modes via `galleryMode` in the Zustand store:
1. **Gallery mode** — `EditorGallery` for browsing/uploading images
2. **Image mode** — the image and one panel:
   - `CanvasWorkspace` (stage2d: pan, zoom, result overlays, heatmap), with `CanvasTools` on it (select, draw a box or a line) only when the algorithm runs on a region
   - `EditorRightPanel` — Configure (algorithm → presets → config → run) and Results (summary, overlay switches, features, export)

Touch tablets put the panel beside or below the image; phones get a notice. `enterLab` / `leaveLab` in the store keep one lab's image and results out of another.

### Feature Model
Every detected item is a `Feature` (a union type) in the store's `features`, tagged with `algorithmId` + `runId`; `replaceAlgorithmFeatures(algorithmId, features)` swaps a run's results. The hand-drawn region is a `RegionFeature` (`source: 'manual'`) kept apart in `regions`, one per algorithm and image.

### Algorithm Plugin System
All algorithms run client-side via WASM (`executionModes: ["wasm"]`). Add a new CV algorithm by:
1. Creating `src/components/editor/algorithms/<name>/adapter.ts` implementing `AlgorithmDefinition`:
   - `runWasm({ pixels, width, height, config, region })` → calls WASM via `src/lib/wasm/wasmWorkerProxy.ts`
   - `toFeatures(result, runId)` → converts result to `Feature[]`
   - `summary(result)` → label/value pairs for the run summary UI
   - `ConfigComponent` → React form for the algorithm's config
   - `region` (optional) → the algorithm runs on a hand-drawn box or line; `sampleRegions` holds the one a sample starts with (`algorithms/region.ts`)
2. Registering in `src/components/editor/algorithms/registry.ts`, and adding its id to `ALGORITHM_SAMPLES` and its lab in `src/lib/labRunLink.ts` and to the lab's `algorithms` frontmatter
3. Adding the WASM handler in a module under `src/lib/wasm/worker/` and dispatching to it from `src/lib/wasm/wasmWorker.ts` — **always start from WASM module defaults and deep-merge user overrides** to avoid missing required fields.

Currently registered: `chess-corners`, `chessboard`, `charuco`, `markerboard`, `ringgrid`, `radsym`, `puzzleboard`, `puzzlepole`, `template-match`, `shape-match`, `caliper`, `laser-stripe`.

WASM config schema validation: run `bun run scripts/test-wasm-schemas.ts` to verify config shapes are accepted by real WASM modules.

### WASM Execution Architecture
- **Worker proxy** (`src/lib/wasm/wasmWorkerProxy.ts`): Main-thread typed API, lazy Worker spawn, zero-copy pixel transfer via `Transferable`
- **Web Worker** (`src/lib/wasm/wasmWorker.ts`): the entry point only — receives requests, returns results via `postMessage`. The handlers are in `src/lib/wasm/worker/*`; `worker/modules.ts` lazy-loads the WASM modules
- **WASM packages**: `@vitavision/chess-corners`, `@vitavision/calib-targets`, `@vitavision/ringgrid`, `@vitavision/radsym`, `@vitavision/corrmatch`, `@vitavision/vision-metrology`, `@vitavision/calibration`

### Type Definitions
Shared result/config types live in `src/lib/types.ts`. These describe WASM detection result shapes consumed by adapters, overlays, and UI components.

### Security Model

#### Frontend Headers
- **Cloudflare Pages** (`public/_headers`): HSTS, nosniff, DENY, Referrer-Policy, Permissions-Policy, full CSP with script SHA-256 hash, `frame-ancestors 'none'`, `wasm-unsafe-eval`
- **Dev CSP**: the `<meta>` CSP in `index.html` already includes `wasm-unsafe-eval` and `worker-src 'self' blob:`, so no additional dev-only plugin is needed in `vite.config.ts`.

#### Client-Side Safety
- Image pixel-count limit: `WASM_MAX_PIXELS=20_000_000` in `src/lib/wasm/imageDecoder.ts`, enforced in `useAlgorithmRunner.ts`
- WASM runs in Web Workers (off main thread, no DOM access)
- No shared memory — pixel buffers transferred via `Transferable`

### Touch & mobile interaction

Any interactive SVG or canvas surface that handles drag or in-surface gestures **must** set `touch-action: none` on the interactive element. Without it, the browser claims touches as pan/scroll gestures before pointer-capture can win, and drag becomes impossible on touch devices.

Hover-only affordances (highlight-on-mouseover, tooltips that require pointermove) **must** have a tap-equivalent on touch. Detect via `e.pointerType === "touch"` or `"pen"` inside the pointer handler — do not branch on viewport width, since touch laptops exist. Reuse the same hit-test code; do not duplicate it.

Verify in browser devtools touch emulation (Chrome → Device Toolbar → "Responsive" with touch enabled) before declaring an interactive change complete. Type-check and unit tests do not catch this class of bug.
