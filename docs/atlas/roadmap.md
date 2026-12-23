# Atlas roadmap

> **Status document.** Living state of the Atlas initiative. It deliberately overrides the repo's
> default "work is driven from plan files, not a tracked backlog" rule for this initiative only
> (user decision, 2026-08-23). Page-quality and tech-debt rows live in `docs/atlas/backlog.md`;
> field coverage and the ingestion order live in `docs/atlas/coverage.md`.
>
> Last refreshed 2026-12-22 (M3 done).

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
5. At session end: update the Milestones table and, for lasting decisions, the Decisions log.

**PR policy (user mandate, 2026-08-23):** Claude opens and merges PRs itself, no codex review;
strictly one PR at a time; PRs must be substantial — every main commit triggers a production deploy.

## Current state (2026-12-23)

213 published pages (89 algorithms · 83 models · 41 concepts) · 17 narratives · 248 registered
sources (246 papers, 2 repos) · 223 research notes (112 v2, 111 v1). Verification: all 213 pages
`verified` with no open finding; 81 note ledgers.
Per-field coverage: `docs/atlas/coverage.md`.

Review of 2026-12-21: the nine waves added 68 verified pages, none of which is in a narrative and
most of which have no survey concept; the older pages carried the open findings (resolved 2026-12-22); `/labs` lists the
ecosystem but does not show how the libraries fit together, and only four libraries run on the site.

## Milestones

M1–M5 are done. Next is the owner's choice: resume the paused coverage waves, or the open items below.
Coverage waves stay paused until the owner resumes them; each future wave ships with its survey concept
and narrative update in the same pull request.

| M | Goal | State | Next action |
|---|---|---|---|
| M1 — Integrate the waves | Every wave page reachable from a survey concept and a narrative | **done** (#279, narratives PR) | follow-up: wave 4, 5 and 8 pages into narratives (below) |
| M2 — Ecosystem map | One view of how the libraries form a pipeline, linked to Atlas pages, labs and posts | **done** (#286) | — |
| M3 — Portal hosts the demos | vitavision.dev is the one demo site for the libraries | **done** | — |
| M4 — Verification debt | Open findings resolved, blocked pages verified, canonical rollout | **done** | — |
| M5 — Atlas UI | One page shell, narrative strip, ui controls, graph overview | done | — |
| K — Citation & influence graph | Surface `cites` as paper→paper and author→author influence | long-term | — |

### M1 — Integrate the waves

- **PR 1 — survey concepts:** done. `visual-slam` (12 methods), `object-pose-estimation` (11),
  `vision-language-models` (9), `vision-language-action-models` (7). Each was drafted from the
  verified notes and verified claim by claim against the papers (495 claims, 19 corrections on the
  first pass, none open). Every surveyed page lists its concept in `prerequisites`. `pose-estimation`
  stays the camera-pose concept and is a prerequisite of the object-pose survey.
- **Narratives:** done, four in one pull request. `slam-from-filters-to-learned-bundle-adjustment`
  (19 nodes), `object-pose-from-registration-to-novel-objects` (15), `from-seeing-to-acting` (16),
  `closing-the-loop-with-a-camera` (11). Every edge rests on an authored relation or prerequisite (two
  bridges on a note or page line); each essay passed the quote audit and an independent Opus fact-check
  against the pages (10, 11, 19 and 14 corrections, mostly overstated causation and dropped
  conditions). The survey concepts are linked in prose, not as nodes, where their primary source is
  newer than the methods.
- **Still outside every narrative:** the wave 4 metrology pages (`hough-transform`,
  `fast-normalized-cross-correlation`, `fitzgibbon-direct-ellipse-fit`, `trujillo-partial-area-edge`), the
  wave 5 pages (`apriltag`, `aruco-fiducial-markers`, `heikkila-four-step-calibration`,
  `mei-rives-omni-calibration`, `steger-tilt-lens-camera-model`), the wave 8 solvers (`kneip-p3p`,
  `lambda-twist-p3p`, `lu-orthogonal-iteration`, `hartley-sturm-triangulation`) and the wave 1 pages.
  Candidates: extend `calibration-changed-the-target` with the wave 5 pages; a pose-solver narrative
  once the Gao and Nistér PDFs are ingested; a metrology narrative after the metrology PDFs.

### M2 — Ecosystem map

Done. Lab frontmatter carries `builtOn` (code dependencies read from the libraries' manifests; a
validator rule rejects unknown slugs, self-reference and cycles). `/labs` opens with the dependency
map (ten libraries in five layers; stacked chips below 1024 px); a lab page lists "Built on" and
"Used by"; an Atlas page named in a lab's `relatedAtlas` shows the library under "Libraries".
`relatedAtlas` was filled from evidence in each library's repository (five labs had none; viva-genicam
keeps none). A `stage` field was dropped: the dependency layers already give the order.

The owner removed two links with no support in the library repositories (2026-12-21):
`calib-targets → geiger-chessboard-detector` and `ringgrid → loy-fast-radial-symmetry`. An RSD page (Barnes 2008) and a position-based servoing page would close two gaps the map
exposed.

### M3 — Portal hosts the demos

- **M3a** — deepen the four native labs. Done first (editor reports PR): ringgrid reads the diagnostics
  call (decoded count, RANSAC inliers, mean reprojection error, board-complete flag, per-marker
  rotation — the fields were empty before); board detectors show residual RMS and cell size. Remaining,
  from the package audit of 2026-12-21: radsym circles with radius (`detect_circles_detailed_with`;
  held back — most radii were unrefined on the sample and three algorithms take the radius from the
  hidden `radius_hint`), chess-corners covariance and response / Radon heatmaps, ringgrid proposal
  heatmap, `detect_*_best` sweeps, a PuzzlePole detector (the generator prints a target the editor
  cannot detect), and the generator → editor round trip (no channel for the image today).
  Done second (Radon and PuzzlePole PR): a ChESS | Radon switch on chess-corners that loads each
  strategy's library defaults; `puzzlepole` as the eighth editor algorithm, sampled on the rendered
  cylinder view from the calib-targets test data (no real pole photo exists yet).
  Done third (radsym circles PR): radsym draws circles at their detected radius
  (`detect_circles_detailed_with`, `radius_hint` derived from the radius range). Its workaround
  for the radsym 0.5 refinement defect is gone since radsym 0.7.1.
  Done fourth (camera view PR): the target generator opens a generated planar target in the editor as
  a simulated camera image (`src/lib/camsim/`: pinhole pose, optional blur, noise and k1), and the run
  summary reports detection error against the known truth. The same PR removed a stale +0.5 px shift
  from the PuzzleBoard worker (every detector returns pixel-centre coordinates, which the canvas
  expects); feature files are version 3 and state `frame: image_px_center`. PuzzlePole has no camera
  view (not planar) and still no real photo: the PuzzlePoles paper (arXiv:2511.19448) publishes none
  that decodes.
  Done fifth (overlays PR), which closes M3a: chess-corners position uncertainty (σ per corner, 1σ
  ellipses drawn ×50); one heatmap mechanism for chess-corners (ChESS response, Radon map), ringgrid
  (proposal map) and radsym. radsym runs the library's own refinement since 0.7.1; with it switched off the library now returns no circles. On the ring-grid sample radii improved (median 0.13 px from the ringgrid detector's, 1.25 px before), but the worst centres did not: against a plane plus lens-distortion fit of the board the 95th percentile is 1.49 px, 0.86 px before (median 0.52 and 0.48 px; ringgrid 0.15 and 0.40 px), and the reported σ (median 0.2 px) is too small for them. Clean synthetic discs are within 0.04 px. Open for radsym: refinement on blurred coded rings.
  `detect_*_best` sweeps were measured and not shipped: over ~1,300 simulated views and
  degraded samples only ChArUco ever changed, gaining one steep view and losing corners in others.
- **M3b** — done: native labs for corrmatch (`template-match`) and vision-metrology (`shape-match`,
  `caliper`, `laser-stripe`), on one new editor feature: an algorithm that reads the box or line the
  user drew (`algorithms/region.ts`). The samples are rendered with known truth
  (`scripts/generate-lab-samples.ts`): matches within 0.027 px and 0.008° (corrmatch 0.3.0) and 0.003 px and
  0.006° (vision-metrology), the slot width within 0.02 px, the stripe rms 0.014 px. The
  editor uses the corrmatch 0.3 config document and offers its scale search; 0.2 links are migrated.
- **calibration-rs in the browser** — feasible, not packaged (checked 2026-12-22 on a patched copy).
  Planar intrinsics on 10 synthetic views (9×6 points, 0.1 px noise) agree with the native build to
  4e-13 and take about 27 ms in Node. Needed upstream: `faer` without default features on wasm32, the same
  split plus `web-time` in the third-party `tiny-solver`, `web-time` for `SystemTime` in the pipeline
  crate, and `getrandom` with `wasm_js`. The module is 2.1 MB gzipped after a size build, because the
  facade links every detector and workflow, so feature gates come before a package. Not tried: a browser.
- **M3c** — done: the chess-corners, ringgrid and calib-targets demos redirect to their lab pages (checked
  2026-12-22). radsym's demo stays online as a teaching page (owner's decision, 2026-12-22), and
  vision-metrology keeps its playbook.

### M4 — Verification debt

The 294 open findings of 2026-12-22 are resolved and the two blocked pages (MATE, Daniilidis) are
rewritten or corrected against their papers, which turned out to have open copies. Each decision has
its evidence in the ledger; edits were checked by a second, independent verifier. A v1 note is
refreshed to v2 when its page is next revised.

Canonical rollout for calibration and targets, done: `zhang-planar-calibration`, `tsai-lenz-handeye`,
`kannala-brandt-model`, `apriltag`, `aruco-fiducial-markers`, `puzzleboard`, `hand-eye-calibration` and
`bundle-adjustment` are `quality: canonical`; none of the eight was left out. Each page was corrected
first, its snippets and equations were run on synthetic data, and an independent verifier checked it
against its sources.

### M5 — Atlas UI

Done: People and Papers views as sortable tables (#271); author and paper pages, papers linked to
labs, posts and demos (#272); one page shell (`AtlasPageShell`) for the three page kinds, the
narrative reading strip on pages opened from a narrative (`?narrative=<slug>`), narrative canvases
that open fitted, `@vitavision/ui` buttons across the Atlas, People network labels placed by
measured size (shell PR); a domain map as the Graph view's opening screen (one cluster per domain
sized by page count, the strongest cross-domain links, a page list per domain; `?focus=` still opens
the focused graph). M5 is done.

### Verification residuals (M4)

Ledgers: `docs/atlas/verification/<slug>.json`; status: `bun run atlas:verify-status`.

- **Licences:** a model's weights often have another licence than its code. State the weights licence
  only if the repository or model card gives one; otherwise write "not stated separately".
- **Prose-only sources:** `structure-tensor` cites Förstner–Gülch 1987, Bigün–Granlund 1987 and
  Weickert 1998, and `scale-space` cites Lindeberg 1998, without a registered source. Open copies
  exist; register them when those pages are next revised.
- **Note ledgers:** 81 of 223 notes have a ledger (`docs/atlas/verification/notes/`). New notes get one
  at ingestion (rule above); an older note gets one when it is refreshed to v2 under M4.
- **PDFs:** the papers with no usable open copy are listed in `coverage.md` § PDFs needed from the
  owner; the owner supplies them (decision 2026-12-21).

### Coverage waves (paused)

Fed by `docs/atlas/coverage.md` (target map per field, waves of 8–10 sources, one field per wave):
ingest → verify notes → pages → verify pages → one PR.

- **Wave 0 — reference debt:** textbooks and classics behind the low-level concepts (Lindeberg,
  Burt–Adelson, Förstner–Gülch, Bigün–Granlund, Knutsson, Scharr, Prewitt, Szeliski, Hartley–Zisserman,
  Gonzalez–Woods), Nistér five-point, Schweighofer–Pinz, DeepLabV3/V3+, 3D U-Net, nnU-Net; re-fetch the
  five mismatched editions. Closes BL-010 and BL-016 (DeepLabV3/V3+ prose references).
  Done so far: DeepLabV3, DeepLabV3+ and 3D U-Net ingested with verified notes; Lindeberg 1994,
  Burt–Adelson, Nistér and Schweighofer–Pinz registered but not ingested (open copies found 2026-12-22, `coverage.md`).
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
  Horn 1987 → ICP would be supported once an absolute-orientation page exists. LINEMOD can be ingested (open copy found 2026-12-22).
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
  visual odometry. Ingestion waves are paused (see Milestones).

### Long-term

- Second `atlas-audit` pass over BL-001's remainder, failure-mode pages once
  candidates reach 3+ referrers.
- **K:** paper-level citation lineage overlay in the graph explorer; author→author influence edges
  derived from `cites`.

## Page-debt from narratives

Maintained via `bun run narratives:debt` after narrative changes. Paper-only nodes are debt.

| paper | node | narrative | note | wave |
|---|---|---|---|---|
| `darcet2023-registers` — Vision Transformers Need Registers | registers | foundation-models-for-vision | yes | concept needs ≥3 sources |
| `jeong2023-winclip` — WinCLIP | winclip | foundation-models-for-vision | no | anomaly |
| `liu2023-simplenet` — SimpleNet | simplenet | foundation-models-for-vision | no | anomaly |

## Decisions log

Standing decisions not recorded elsewhere. Rules already in `.claude/CLAUDE.md` or the skills are not
repeated.

- 2026-12-22 — Library repositories (owner): Claude opens and merges pull requests on green CI and
  pushes release tags in radsym, corrmatch-rs and vision-metrology; the owner does the first publish of
  a new npm package. First new labs: corrmatch and vision-metrology.
- 2026-12-22 — `tsai-versatile-calibration` `generalized_by` `kumar-generalized-rac` (medium): the paper
  presents gRAC as the general case of RAC and compares the two on the same data.
  `longuet-higgins-eight-point` stays historical, with a caution that Hartley covers F only.
- 2026-12-21 — Priorities after the state review (owner): integrate the waves first; the portal is
  the one demo site for the libraries (native labs, repository demos become redirects); an ecosystem
  map on `/labs`; the owner supplies PDFs for papers with no open copy; the blog-plan draft (#237)
  stays open. Pull requests are fewer and larger: one per milestone step, not one per day's batch.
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
