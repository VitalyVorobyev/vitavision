# Atlas roadmap

> **Status document.** Living state of the Atlas initiative. It deliberately overrides the repo's
> default "work is driven from plan files, not a tracked backlog" rule for this initiative only
> (user decision, 2026-08-23). Page-quality and tech-debt rows live in `docs/atlas/backlog.md`;
> field coverage and the ingestion order live in `docs/atlas/coverage.md`.
>
> Last refreshed 2026-12-13, after wave 9 (SLAM).

## Session protocol

1. At session start: read this file top to bottom; pick up the first `next` row unless directed.
2. Content goes through skills: `paper-ingest` → research note → `algo-page` / `deep-model-page` /
   `concept-page` / `narrative-page`. Comparison prose only when both research notes exist. After each
   ingest: `bun run papers:backfill-authors --only <id>`.
3. **Verification before merge (standing rule, 2026-12-12):** every new or edited research note and
   every new or edited page gets an `atlas-verify` pass (Opus verifier) before its PR merges. Notes are
   verified at ingestion (`paper-ingest` Step 7); pages after the page skill runs. Findings are fixed
   through the page skills, note first; verifier-backed relation changes are applied without a
   per-batch confirmation. `bun run atlas:verify-status` must show the touched pages as `verified` or
   with only documented `unverifiable` findings.
4. Build checks after every phase: `bun run build` (runs the Atlas graph validator, drafts included) ·
   `bun run lint` · `npx vitest run` · `bun run content:validate` (published-only, as CI) ·
   `bun run narratives:debt` (narrative PRs) · `bun run ds:validate` (if DS-exported components
   touched) · devtools touch emulation for interactive-canvas changes.
5. At session end: update Workstream status and, for lasting decisions, the Decisions log.

**PR policy (user mandate, 2026-08-23):** Claude opens and merges PRs itself, no codex review;
strictly one PR at a time; PRs must be substantial — every main commit triggers a production deploy.

## Current state (2026-12-13)

209 published pages (89 algorithms · 83 models · 37 concepts) · 13 narratives · 248 registered
sources (246 papers, 2 repos) · 223 research notes (112 v2, 111 v1) · 44 notes with no page of their
own. Per-field coverage: `docs/atlas/coverage.md`.

## Workstream status

| WS | Goal | State | Next action |
|---|---|---|---|
| V — Verification | Every page and note checked claim-by-claim against its sources | **pages done** for 141 of 143; residuals open | reference debt (wave 0); 2 blocked pages; 2 open mismatches; note ledgers |
| I — Coverage waves | Systematic field coverage per `coverage.md` | **paused after wave 9** (owner decision, 2026-12-13) | resume with wave 0 (reference debt) when ingestion restarts |
| H — Note v2 migration | Every relation rests on a note with `# Stated relations` | in progress — 46 of 157 notes v2 | batch 2 (status to confirm) |
| U — Atlas UI/UX | One page shell, ui controls, narrative and graph navigation | **next** (waves paused) | page shell, People and Papers views; owner review of the items below |
| J — Quality tiers | Canonical rollout per domain; second audit pass | planned | `atlas-audit` batch 2 over BL-001's remainder |
| K — Citation & influence graph | Surface `cites` as paper→paper and author→author influence | long-term | — |

### V — Verification residuals

Ledgers: `docs/atlas/verification/<slug>.json`; status: `bun run atlas:verify-status`. At 2026-12-12:
36 pages `verified`, 105 `open-findings`, 2 `unverified`. The 311 open findings are 178
`unverifiable`, 131 `not-in-source`, 2 `mismatch`.

- **Blocked pages** (PDF not fetchable): `mate-checkerboard-detector` (`donne2016-mate`, also still a
  stub, BL-002), `daniilidis-dual-quaternion-handeye` (`daniilidis1999-hand-eye`). Obtain the PDFs,
  then verify.
- **Reference debt:** ~65 `not-in-source` statements rest on unregistered textbooks and classics;
  three concept pages (`scale-space`, `image-gradient`, `structure-tensor`) have no `sources:`;
  five cached sources are the wrong edition. Full list and actions: `coverage.md` § Reference debt.
  Becomes coverage wave 0.
- **Open mismatches (owner decision):** `kumar-generalized-rac` c053 (Rule B vs the source's own
  "gRAC generalises RAC" framing); `longuet-higgins-eight-point` c034 (`generalized_by` the normalised
  eight-point, high).
- **Unverifiable findings** (178): mostly licence, checkpoint size and repo facts that need the
  implementation repo at the pinned commit, and attributions to uncached sources. Triage per domain;
  cache the repos where a page states repo facts.
- **Note ledgers:** 62 of 206 notes have a ledger (`docs/atlas/verification/notes/`). New notes get one
  at ingestion (rule above); whether to backfill existing notes — status to confirm.

### I — Coverage waves

Fed by `docs/atlas/coverage.md` (target map per field, waves of 8–10 sources, one field per wave):
ingest → verify notes → pages → verify pages → one PR.

- **Wave 0 — reference debt:** textbooks and classics behind the low-level concepts (Lindeberg,
  Burt–Adelson, Förstner–Gülch, Bigün–Granlund, Knutsson, Scharr, Prewitt, Szeliski, Hartley–Zisserman,
  Gonzalez–Woods), Nistér five-point, Schweighofer–Pinz, DeepLabV3/V3+, 3D U-Net, nnU-Net; re-fetch the
  five mismatched editions. Closes BL-010 and BL-016 (DeepLabV3/V3+ prose references).
  Done so far: DeepLabV3, DeepLabV3+ and 3D U-Net ingested with verified notes; Lindeberg 1994,
  Burt–Adelson, Nistér and Schweighofer–Pinz registered but not ingested (no open PDF could be fetched).
- **Wave 1 — notes without pages:** done. Pages: retinanet, maskformer, klt-tracker,
  asymmetric-student-teacher, anomalyclip, rufli-blurred-checkerboard-detection,
  wu-deep-checkerboard-detector. Verified notes kept as references: chen2005 X-corner, Weng 1992,
  ViT registers (a registers concept page needs ≥3 sources).
- **Wave 2 — visual servoing & robot guidance:** first pass done. Pages: `visual-servoing` (concept),
  `image-based-visual-servoing`, `hybrid-2-5d-visual-servoing`, `photometric-visual-servoing`. Nine
  verified notes. Open: position-based servoing (Wilson 1996 has no open copy), the learning-based
  and grasping rows, ViSP as a `repo:` source.
- **Wave 3 — hand-eye & robot-camera calibration:** first pass done. Pages: `hand-eye-calibration`
  (survey concept), `horaud-dornaika-handeye`, `dornaika-robot-world-handeye`, `andreff-sfm-handeye`;
  `tsai-lenz-handeye` re-verified. Three verified notes. Open: six papers with no open copy (Shiu–Ahmad
  1989, Chou–Kamel 1991, Park–Martin 1994, Zhuang 1994, Daniilidis 1999, Strobl–Hirzinger 2006).
- **Wave 4 — metrology:** first pass done. Pages: `hough-transform`, `fast-normalized-cross-correlation`,
  `fitzgibbon-direct-ellipse-fit`, `trujillo-partial-area-edge`. Four verified notes. Open: seven
  registered papers with no usable copy (Kåsa, Ballard, Tabatabai–Mitchell, Devernay, Steger 1998 and
  2001, Halíř–Flusser); proposed and not authored: `fast-normalized-cross-correlation` `compared_with`
  `lucas-kanade` (medium; needs a section on the Lucas–Kanade page and its re-verification).
- **Wave 5 — camera calibration & targets:** done. Pages: `heikkila-four-step-calibration`,
  `mei-rives-omni-calibration`, `steger-tilt-lens-camera-model`, `apriltag`, `aruco-fiducial-markers`.
  Six verified notes. Relations: `felzenszwalb-graph-segmentation` `feeds_into` `apriltag` (medium);
  `scaramuzza-omni-calibration` `compared_with` `mei-rives-omni-calibration` (medium, hosted on the
  Scaramuzza page). Rejected on the papers' evidence: any edge between `kumar-generalized-rac` and the
  Steger page; Heikkilä → Steger; AprilTag ↔ ArUco (needs a source that compares them).
- **Wave 6 — object pose (6-DoF), part 1:** done. Pages: `icp-registration`, `fpfh-sac-ia`,
  `point-pair-feature-matching`, `posecnn`, `pvnet`, `densefusion`. Seven verified notes (the BOP
  benchmark note is a reference, no page). Relations: `vgg` and `fcn-semantic-segmentation`
  `feeds_into` `posecnn` (medium); `epnp` and `resnet` `feeds_into` `pvnet` (medium); `posecnn`
  `compared_with` `densefusion` and `pvnet` (medium, both hosted on the PoseCNN page). Rejected on the
  papers' evidence: `resnet` → `densefusion`; `posecnn` → `pvnet` or `densefusion` as lineage; any edge
  from `hough-transform` or `icp-registration` to these pages; FPFH ↔ point-pair features. A link
  Horn 1987 → ICP would be supported once an absolute-orientation page exists. LINEMOD needs a PDF.
- **Wave 6 — object pose (6-DoF), part 2:** done. Pages: `dope`, `nocs`, `cosypose`, `megapose`,
  `foundationpose`. Five verified notes. Relations: `vgg` and `epnp` `feeds_into` `dope` (medium);
  `mask-rcnn` `feeds_into` `nocs` (high); `cosypose` `extended_by` `megapose` (medium);
  `compared_with` (medium, hosted on the older page): `posecnn` ↔ `dope`, `posecnn` ↔ `cosypose`,
  `pvnet` ↔ `cosypose`, `megapose` ↔ `foundationpose`. Rejected on the papers' evidence: `nocs` ↔
  `posecnn` (category-level vs instance-level, Rule B); any edge from `icp-registration`; CosyPose →
  MegaPose as `feeds_into` or `generalized_by`. Next for the field: an object-pose survey concept.
- **Wave 7 — vision-language models, part 1:** done. Pages: `blip`, `blip-2`, `flamingo`, `owl-vit`,
  `siglip`, `siglip-2`, `llava`, `grounding-dino`. Eight verified notes. Relations: `vit`
  `feeds_into` `blip`, `siglip`, `owl-vit` (high); `clip` `feeds_into` `llava` (high), `blip-2`,
  `flamingo`, `owl-vit` (medium); `detr` `feeds_into` `owl-vit` (high), `grounding-dino` (medium);
  `dino` `feeds_into` `siglip-2` (low); `blip` `feeds_into` `blip-2` (medium); `siglip`
  `alternative_formulation_of` `clip` (high) and `generalized_by` `siglip-2` (medium);
  `compared_with`, hosted on the older page: `flamingo` ↔ `blip-2` (medium), `blip-2` ↔ `llava`
  (low), `owl-vit` ↔ `grounding-dino` (medium). Not authored on the papers' evidence: `clip` ↔
  `blip`; `clip` ↔ `siglip-2` (reachable through `siglip`); `flamingo` ↔ `llava`; any edge from the
  self-supervised `dino*` pages to `grounding-dino`.
- **Wave 7 — vision-language-action models, part 2:** done. Pages: `rt-1`, `palm-e`, `rt-2`,
  `diffusion-policy`, `octo`, `openvla`, `pi0`. Seven verified notes. Relations: `vit` `feeds_into`
  `palm-e` (medium); `palm-e` and `rt-1` `feeds_into` `rt-2` (high); `siglip` and `dinov2`
  `feeds_into` `openvla` (high); `rt-2` `extended_by` `openvla` (medium); `diffusion-policy`
  `feeds_into` `octo` (medium); `compared_with` (medium, hosted on the older page): `rt-1` ↔ `octo`,
  `diffusion-policy` ↔ `openvla`, `octo` ↔ `openvla`, `octo` ↔ `pi0`, `openvla` ↔ `pi0`. Not authored
  on the papers' evidence: `rt-2` ↔ `octo` and `diffusion-policy` ↔ `pi0` (too thin for a hosted
  section); `siglip` → `pi0` (enters only through PaliGemma); any edge from `resnet`, `clip` or
  `unet-segmentation` to `diffusion-policy`. Done since: the pages moved to the `robot-guidance` domain.
- Later waves by field, in the order listed in `coverage.md`.
- Carried over from the previous plan and folded into the waves: survey concept
  `multi-scale-feature-fusion` (FPN, U-Net, HRNet, DeepLab/ASPP, SegFormer, DPT) — segmentation wave;
  P3P page (unblocks BL-026) — multi-view wave; a peer edge-detector page (unblocks BL-027) — wave 0
  (Prewitt) or metrology wave.
- **N1 extension** ("what is normal" lens on `foundation-models-for-vision`): status to confirm — the
  narrative already has an `anomaly` area; the debt pages below remain.

- **Wave 8 — multi-view geometry and pose:** done for the sources with an open copy. Pages: `kneip-p3p`,
  `lambda-twist-p3p`, `lu-orthogonal-iteration`, `hartley-sturm-triangulation`; `bundle-adjustment`
  revised from Triggs et al. 2000 (now a reference; the primary source is unchanged and remains an
  owner decision). Five verified notes. Every page's method was implemented from the page text and
  checked numerically by the verifier; equations that the papers misprint are given in the verified
  form. Relations: `lu-orthogonal-iteration` `compared_with` `epnp` (high), `kneip-p3p`
  `compared_with` `lambda-twist-p3p` (medium), each with a `## When to choose` section on the older
  page. Not ingested for lack of an open copy: Gao 2003, Nistér 2004, Schweighofer–Pinz 2006,
  Kukelova 2008, Stewénius 2006.
- **Wave 9 — SLAM and visual odometry:** done. Pages: `monoslam`, `ptam`, `msckf`, `kinectfusion`,
  `lsd-slam`, `svo`, `orb-slam`, `orb-slam2`, `orb-slam3`, `dso`, `vins-mono`, `droid-slam`. Twelve
  verified notes (ORB-SLAM2 added to the original list). Relations: `monoslam` `compared_with` `ptam`
  (medium); `ptam` `generalized_by` `orb-slam` (medium); `ptam` `feeds_into` `svo` (medium);
  `fast-corner-detector` `feeds_into` `ptam` (medium); `lucas-kanade` `feeds_into` `svo` and
  `vins-mono` (medium); `icp-registration` `feeds_into` `kinectfusion` (medium); `orb` `feeds_into`
  `orb-slam` (high); `orb-slam` `extended_by` `orb-slam2` (high); `orb-slam2` `generalized_by`
  `orb-slam3` (medium); `lsd-slam` `compared_with` `orb-slam` (high); `orb-slam` `compared_with` `dso`
  (medium); `lsd-slam` `feeds_into` `dso` (low); `vins-mono` `compared_with` `orb-slam3` (high);
  `msckf` `alternative_formulation_of` `vins-mono` (medium); `raft` `feeds_into` `droid-slam` (high).
  Not authored on the papers' evidence: `ptam` ↔ `lsd-slam` (one figure on two sequences);
  `droid-slam` ↔ `orb-slam3`; `ptam` → `kinectfusion`; `shi-tomasi-corner-detector` → `monoslam` /
  `vins-mono`. The seven VLA pages moved to the new `robot-guidance` domain; `bundle-adjustment` now has
  `triggs2000-bundle-adjustment` as primary source. Not ingested for lack of an open copy: Nistér 2004
  visual odometry. Ingestion waves are paused; Atlas UI/UX work (WS-U: page shell, People and Papers
  views) is next.

### H — Note v2 migration

111 of 206 notes predate the structured-ingestion pivot (no `# Claimed contributions` /
`# Stated relations`), so relations on most pages cannot be confirmed against the counterpart's note.
Method: paper-ingest **Refresh mode** (insert-only sections, one Sonnet agent per note, `git diff` shows
insertions only), then a per-page relation audit — each edge *supported* / *unsupported* / *new
proposal* / *no edge*. Progress: `bun run notes:status`.

- **Batch 2 (status to confirm):** vit, resnet, dinov2, then the top of `notes:status`
  (zhang2000-flexible, lowe2004-sift, vaswani2017-attention, krizhevsky2012-alexnet, wang2023-dust3r) —
  mostly classical papers: expect empty Stated-relations sections with a one-line reason. The v2 count
  rose from 24 to 34 since batch 1, largely through the #180 anomaly-detection ingest; whether any of
  batch 2 is done is not evident from the repo.
- The verification programme has since checked page relations against sources directly; decide whether
  WS-H stays a separate workstream or folds into wave work (new notes are v2 by construction).

### U — Atlas UI/UX (proposal pending owner review)

Nothing here is approved; each item needs an owner decision before planning.

1. **One page shell:** merge `AlgorithmPost` / `ModelPost` / `ConceptPost` (`src/pages/`, dispatched
   by `AtlasPost`) into one Atlas page shell with kind-specific sections.
2. **`@vitavision/ui` in Atlas components:** adopt ui controls across `src/components/atlas/**`
   (today only a few graph components import them).
3. **Narrative reading strip:** prev/next strip on pages reached via `?narrative=` (BL-024).
4. **Whole-Atlas graph overview** alongside the current ego view.
5. **People / Papers on phones:** label collisions in the People network (BL-038); paper ↔ lab ↔ blog
   links.

### J, K — Long-term

- **J:** canonical rollout per domain (5 canonical pages today), MATE stub (BL-002), second
  `atlas-audit` pass over BL-001's remainder, failure-mode pages once candidates reach 3+ referrers.
- **K:** paper-level citation lineage overlay in the graph explorer; author→author influence edges
  derived from `cites`.

## Page-debt from narratives

Maintained via `bun run narratives:debt` after narrative changes. Paper-only nodes are debt.

| paper | node | narrative | note | wave |
|---|---|---|---|---|
| `darcet2023-registers` — Vision Transformers Need Registers | registers | foundation-models-for-vision | yes | 1 |
| `zhou2023-anomalyclip` — AnomalyCLIP | anomalyclip | foundation-models-for-vision | yes | 1 |
| `jeong2023-winclip` — WinCLIP | winclip | foundation-models-for-vision | no | anomaly |
| `liu2023-simplenet` — SimpleNet | simplenet | foundation-models-for-vision | no | anomaly |
| `tschannen2025-siglip2` — SigLIP 2 | siglip2 | foundation-models-for-vision | no | representation / VLM |

## Decisions log

Standing decisions not recorded elsewhere. Rules already in `.claude/CLAUDE.md` or the skills are not
repeated.

- 2026-12-12 — **Verification before merge** for every new or edited note and page (session protocol
  step 3). Verifier is Opus only, checks against the page's cited and related sources, and derives the
  page verdict from claim verdicts (#242). Ledger is committed, never deployed; no frontmatter field,
  no reader-visible badge.
- 2026-12-12 — Statements resting on unregistered references are reference debt: register the source
  (books included, precedent `rasmussen2006-gpml`) or re-source/reword the statement — never leave an
  uncited claim as "general knowledge".
- 2026-12-12 — Coverage is planned per field from `coverage.md`; ingestion order after the
  visual-servoing and hand-eye waves weighs fit with the owner's open-source ecosystem first, then the
  number of existing pages that gain links.
- 2026-08-23 — **Structured ingestion:** research notes carry `# Claimed contributions`
  (verbatim-anchored) and `# Stated relations` (quote-anchored, *proposed* `relations[].type`);
  paper-ingest Step 4b is proposal-then-confirm.
- 2026-08-23 — Narrative layout is loosely chronological; inversions of ≥2 years draw a validator
  warning. Narrative steps carry chapter-length prose anchored to `##` headings.
- 2026-09-23 — People/papers relationships are derived at build time into one lazy
  `scholarly-index.json` (never loaded by ordinary Atlas pages); citation counts are registry-only and
  labelled as such; the People network layout is precomputed and coloured by five domain communities
  (`src/lib/atlas/scholarlyGroups.ts`).
- 2026-09-23 — `feeds_into` vs `extended_by`: a new architecture reusing another method's loss/data as
  a component is `feeds_into` (midas → dpt). Interchangeable base architectures are data-flow, not
  lineage — no edge.
- 2026-09-24 — `learned_alternative_of` edges whose classical target the paper never discusses are
  kept as editorial (cross-paradigm edges are editorial by nature).
- Lessons: pdftotext drops superscripts (PointRend "142" was 14²) — sanity-check suspicious constants
  against the paper's own arithmetic. OpenAlex 404s on arXiv DOIs for papers indexed under their
  conference DOI — search by title and verify authors before registering. Name + initial similarity
  produces false author merges — check affiliations/topics first. Extract a drafter's reply from its
  transcript by script; the hand-back summary does not carry the body.

## Deferred / parked

- Authors: affiliations (OpenAlex institutions) and disambiguation tooling beyond `authors:dupes`.
- Foundation-models / frozen-backbones concept page.
- Dataset pages (MVTec AD, MVTec LOCO, VisA, COCO): no page kind exists; datasets stay references.
