# Roadmap

Living status of the whole site. It overrides the repo's "work is driven from plan files" default (user decision,
2026-08-23). Page-quality rows are in `backlog.md`, field coverage and ingestion order in `coverage.md` (both in
`docs/atlas/`). Last refreshed 2026-12-26.

## Session protocol

1. Read this file first. Take the milestone in progress, else the first `next` one.
2. Content goes through the skills (`paper-ingest` → note → page or narrative skill). Comparison prose needs both
   research notes. After each ingest: `bun run papers:backfill-authors --only <id>`.
3. **Verify before merge:** every new or edited note and page gets an `atlas-verify` pass by an independent Opus
   verifier. Fix findings note first. Verifier-backed relation changes need no per-batch confirmation.
4. Before a PR: build, lint, `format:check`, `vitest`, `content:validate`; plus `test-wasm-schemas`, `ds:validate`,
   `narratives:debt` or touch emulation where the change needs them.
5. **PRs:** Claude opens and merges them, no codex review; one at a time, substantial (every `main` commit deploys).
6. At the end, update the milestones table and record lasting decisions.

## Current state (2026-12-26)

- **Site** (static, Cloudflare): home, blog (3 posts), Atlas, labs (13), demos (2), image editor (12 WASM algorithms),
  target generator.
- **Atlas:** 217 pages (92 algorithms, 83 models, 42 concepts; 13 canonical, 3 historical), 19 narratives, 253 sources
  (251 papers, 2 repos), 231 research notes (122 v2, 109 v1).
- **Verification:** all 217 pages `verified`, no open finding; 89 note ledgers.
- **Reachability:** every page is reached from a narrative or a concept (`bun run atlas:reachability`).

## Milestones

| M | Goal | State |
|---|---|---|
| M1 Integrate the waves | Survey concepts and narratives for the coverage waves | done; reachability of the wave 1, 4, 5 and 8 pages moved to M8 |
| M2 Ecosystem map | How the libraries form a pipeline, on `/labs`, linked to Atlas pages | done |
| M3 Portal hosts the demos | vitavision.dev is the demo site for the libraries, with native labs | done |
| M4 Verification debt | Open findings resolved, blocked pages checked, first canonical rollout | done |
| M5 Atlas UI | One page shell, narrative strip, People and Papers views, graph overview | done |
| M6 Front door and safe deploys | The site is findable and safe to deploy | done (#306) |
| M7 Camera calibration in the browser | Target to intrinsics with an error report | page done; waits for the first npm release of `@vitavision/calibration` |
| M8 Atlas gaps | Every page reachable, including the laser field | done |

### M6: front door and safe deploys

Done. `bun run scripts/seo/check-site.ts <url>` checks every sitemap URL; CI runs a short form of it against the live
site after each push to `main`. Pull requests need the CI jobs `validate-content`, `build-frontend` and `e2e`.
`/assets/*` is deliberately not `immutable`: the rule also covers 404s, and a file missing during a deploy would stay
missing in that browser.

### M7: camera calibration in the browser

The four upstream blockers were solved on 2026-12-23 (calibration-rs #558, ADR 0040).
`crates/vision-calibration-wasm` exposes `detectTarget` and `calibratePlanarIntrinsics`; it is unpublished, 2.0 MB gzipped.

- **M7a, `@vitavision/calibration`** (calibration-rs, one PR and a release): the sibling libraries' npm workflow; bind
  `interchange::export_calibration` (OpenCV, ROS, Kalibr); drop the detectors only if that shrinks the module clearly.
  The owner does the first publish. Check with other sessions before touching calibration-rs.
- **M7b, `/tools/calibrate`** (one PR): target → photos (they stay in the browser) → detect → review views → solve →
  export. Logic in `src/lib/calibration/` with its own store, a lazy solver worker, reuse of the board adapters,
  generator config and `src/lib/camsim/`. Report σ, per-view error, residuals, coverage; exclude views; explain unusable
  ones. Links from the generator, calibration-rs lab, `/labs`, Zhang and distortion pages.

**Done when:** on about 12 noisy simulated views run through real detection every parameter is within 3σ of truth; one
real photo set agrees with OpenCV `calibrateCamera` (differences reported, no private image committed); Playwright
covers sample set to export. Do not loosen a failed limit.

### M8: Atlas gaps

Done. New pages: `shape-based-matching`, `nister-five-point`, `schweighofer-pinz-planar-pose` and the concept
`laser-triangulation`. New narratives: `camera-pose-propose-then-choose`, `measuring-with-a-camera`;
`calibration-changed-the-target` extended with the wave 5 pages. `bun run atlas:reachability` lists pages that no
narrative and no concept leads to: none (26 before). A new page ships with a way to reach it, or with a reason in
`reachability-exceptions.yaml`. `aruco-fiducial-markers` has no editor link: the editor's ChArUco detector reads
markers inside chessboard cells, not by the page's contour method.

## Open items

- Owner: turn on HSTS for the Cloudflare zone (live header `max-age=0`; `public/_headers` sets a year).
- vision-metrology stays pinned at 0.4.2 until its false laser stripes are fixed (vision-metrology#261).
- radsym on blurred coded rings (0.7.1, ring-grid sample against a plane plus distortion fit): centre error 95th
  percentile 1.49 px (0.86 before), median 0.52 (0.48); ringgrid 0.15 and 0.40. The reported σ (median 0.2 px) is too
  small. Radii improved; clean synthetic discs are within 0.04 px.
- PuzzlePole has no real photo (arXiv:2511.19448 publishes none that decodes) and, not being planar, no camera view.
- Narrative maps with 15 or more nodes are too small to read when they open fitted (`slam-from-filters-to-learned-bundle-adjustment`,
  `calibration-changed-the-target`). Repacking the coordinates into about five columns fixed it for
  `camera-pose-propose-then-choose`.
- Calibration, detection: ring grid takes about half a minute for a 12 MP photo and loses markers above
  16 MP. Chessboard corners scatter more than OpenCV's `cornerSubPix` on one real set (RMS 0.151 px
  against 0.112): the saddle-point refiner helps on two other sets but moved the image centre by half
  a pixel here. Both are questions for the libraries.
- Calibration, input: a photo turned by a program that left no orientation tag is not recognised. No
  test yet in Safari, Firefox or on a phone.
- An editor for phones. Faster first paint through hydration.
- More canonical pages (`pinhole-camera-model`, `homography`, `ransac` first); a second `atlas-audit` pass over BL-001.
- Page candidates: RSD (Barnes 2008) and position-based visual servoing (ecosystem-map gaps); absolute orientation
  (Horn 1987), which would support a link to `icp-registration`.
- Proposed, not authored: `fast-normalized-cross-correlation` `compared_with` `lucas-kanade` (medium; needs a section
  on the Lucas–Kanade page).
- Unregistered sources cited in prose: Förstner–Gülch 1987, Bigün–Granlund 1987, Weickert 1998 (`structure-tensor`),
  Lindeberg 1998 (`scale-space`). Register them when the pages are next revised.
- State a model's weights licence only if the repository or model card gives one; else write "not stated separately".

## Coverage waves (paused)

Paused until the owner resumes them. Each future wave ships its survey concept and narrative update in the same PR.

- **0, reference debt (partial):** notes for DeepLabV3, DeepLabV3+ and 3D U-Net; textbooks and classics open.
- **1:** `retinanet`, `maskformer`, `klt-tracker`, `asymmetric-student-teacher`, `anomalyclip`, `rufli-blurred-checkerboard-detection`, `wu-deep-checkerboard-detector`.
- **2, first pass:** `visual-servoing`, `image-based-visual-servoing`, `hybrid-2-5d-visual-servoing`, `photometric-visual-servoing`.
- **3, first pass:** `hand-eye-calibration`, `horaud-dornaika-handeye`, `dornaika-robot-world-handeye`, `andreff-sfm-handeye`.
- **4, first pass:** `hough-transform`, `fast-normalized-cross-correlation`, `fitzgibbon-direct-ellipse-fit`, `trujillo-partial-area-edge`.
- **5:** `heikkila-four-step-calibration`, `mei-rives-omni-calibration`, `steger-tilt-lens-camera-model`, `apriltag`, `aruco-fiducial-markers`.
- **6:** `icp-registration`, `fpfh-sac-ia`, `point-pair-feature-matching`, `posecnn`, `pvnet`, `densefusion`, `dope`, `nocs`, `cosypose`, `megapose`, `foundationpose`.
- **7:** `blip`, `blip-2`, `flamingo`, `owl-vit`, `siglip`, `siglip-2`, `llava`, `grounding-dino`, `rt-1`, `palm-e`, `rt-2`, `diffusion-policy`, `octo`, `openvla`, `pi0`.
- **8, open-access sources:** `kneip-p3p`, `lambda-twist-p3p`, `lu-orthogonal-iteration`, `hartley-sturm-triangulation`.
- **9:** `monoslam`, `ptam`, `msckf`, `kinectfusion`, `lsd-slam`, `svo`, `orb-slam`, `orb-slam2`, `orb-slam3`, `dso`, `vins-mono`, `droid-slam`.

## Rejected relations

Checked against the papers and not authored. Do not propose them again without a new source.

- `kumar-generalized-rac` ↔ `steger-tilt-lens-camera-model`; `heikkila-four-step-calibration` →
  `steger-tilt-lens-camera-model`; `apriltag` ↔ `aruco-fiducial-markers` (needs a source that compares them).
- `resnet` → `densefusion`; `posecnn` → `pvnet` or `densefusion` as lineage; `fpfh-sac-ia` ↔
  `point-pair-feature-matching`; `nocs` ↔ `posecnn` (category-level vs instance-level, Rule B); `cosypose` → `megapose`
  as `feeds_into` or `generalized_by`.
- `hough-transform` or `icp-registration` → `posecnn`, `pvnet`, `densefusion`, `fpfh-sac-ia`,
  `point-pair-feature-matching`; `icp-registration` → `dope`, `nocs`, `cosypose`, `megapose`, `foundationpose`.
- `clip` ↔ `blip`; `clip` ↔ `siglip-2` (reachable through `siglip`); `flamingo` ↔ `llava`; `dino`, `dinov2`, `dinov3` →
  `grounding-dino`.
- `rt-2` ↔ `octo`; `diffusion-policy` ↔ `pi0` (too thin for a hosted section); `siglip` → `pi0` (enters only through
  PaliGemma); `resnet`, `clip`, `unet-segmentation` → `diffusion-policy`.
- `ptam` ↔ `lsd-slam` (one figure on two sequences); `droid-slam` ↔ `orb-slam3`; `ptam` → `kinectfusion`;
  `shi-tomasi-corner-detector` → `monoslam` or `vins-mono`.
- Lab links with no support in the library repositories (owner, 2026-12-21): `calib-targets` →
  `geiger-chessboard-detector`; `ringgrid` → `loy-fast-radial-symmetry`.

## Page-debt from narratives

Maintained with `bun run narratives:debt` after narrative changes. Paper-only nodes are debt.

| paper | node | narrative | note | wave |
|---|---|---|---|---|
| `darcet2023-registers` (ViT registers) | registers | foundation-models-for-vision | yes | concept needs ≥3 sources |
| `jeong2023-winclip` (WinCLIP) | winclip | foundation-models-for-vision | no | anomaly |
| `liu2023-simplenet` (SimpleNet) | simplenet | foundation-models-for-vision | no | anomaly |

## Decisions log

- 2026-12-26 (owner): M6, M7, M8 are the next run, without blog drafts. Calibration gets its own page,
  `/tools/calibrate`. CI checks become required on `main`. The merge and tag mandate covers calibration-rs; the owner
  does the first npm publish.
- 2026-12-22 (owner): Claude merges PRs on green CI and pushes release tags in radsym, corrmatch-rs and
  vision-metrology; the owner does the first publish of a new npm package. The radsym demo stays online as a teaching
  page; vision-metrology keeps its playbook.
- 2026-12-21 (owner): the portal is the one demo site for the libraries; the owner supplies PDFs for papers with no
  open copy; the blog-plan draft (#237) stays open. One PR per milestone step.
- 2026-12-12: a statement resting on an unregistered reference is reference debt: register the source (books included,
  as `rasmussen2006-gpml`) or reword. No uncited "general knowledge".
- 2026-12-12: coverage is planned per field from `coverage.md`; order weighs fit with the owner's libraries first, then
  the number of existing pages that gain links.
- 2026-09-24: `learned_alternative_of` edges whose classical target the paper never discusses stay as editorial.
  2026-09-23: reusing another method's loss or data as a component is `feeds_into` (`midas` → `dpt`); interchangeable
  base architectures are data flow, so no edge.
- Narratives link a survey concept in prose, not as a node, when its primary source is newer than the methods.
- Lessons: pdftotext drops superscripts (PointRend "142" was 14²). OpenAlex 404s on arXiv DOIs for papers indexed
  under a conference DOI: search by title, verify authors. Take a drafter's reply from its transcript by script.

## Deferred and parked

Citation and influence graph from `cites`; author affiliations; concept pages for foundation models, frozen backbones
and multi-scale feature fusion; dataset pages (no page kind exists, so datasets stay references).
