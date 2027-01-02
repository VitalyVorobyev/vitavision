# Roadmap

Living status of the whole site. It overrides the repo's "work is driven from plan files" default (user decision,
2026-08-23). Page-quality rows are in `backlog.md`, field coverage and ingestion order in `coverage.md` (both in
`docs/atlas/`). Last refreshed 2027-01-02.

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

## Current state (2027-01-02)

- **Site** (static, Cloudflare): home, blog (3 posts), Atlas, labs (13), demos (2), 12 WASM algorithms on the run pages of six
  labs (`/labs/<slug>/run`), target generator, camera calibration.
- **2026-12-27:** `/editor` was retired into the labs. Its old links go to the run page of the algorithm's lab; the
  manual annotation tools and the import of drawn shapes were removed.
- **Atlas:** 278 pages (123 algorithms, 106 models, 49 concepts; 13 canonical, 3 historical), 26 narratives, 318 sources
  (316 papers, 2 repos), 302 research notes (193 v2, 109 v1).
- **Verification:** all 278 pages `verified`, no open finding; 168 note ledgers.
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
| M7 Camera calibration in the browser | Target to intrinsics with an error report | done (#308) |
| M8 Atlas gaps | Every page reachable, including the laser field | done |
| M9 Private drafts | Blog ideas on the site behind Cloudflare Access, Clerk removed | done |
| M10 Softer dark theme | Neutral grey instead of near-black, in `@vitavision/ui` 0.14.5 | done |
| M11 Families and connections | Method families as clusters, a timeline, paths between two items | done |
| M12 People, papers, narrative links | Filters by family and years, citations between authors, shared stops, readable narrative maps | done |
| M13 Blog drafts | Six full drafts under `/private` | done, the owner reviews and publishes |
| M14 Two narratives | Subpixel accuracy; locate, measure, guide | done |
| M15 Coverage waves | Cached classics, then waves 10 to 15 | done |

### M6: front door and safe deploys

Done. `bun run scripts/seo/check-site.ts <url>` checks every sitemap URL; CI runs a short form of it against the live
site after each push to `main`. Pull requests need the CI jobs `validate-content`, `build-frontend` and `e2e`.
`/assets/*` is deliberately not `immutable`: the rule also covers 404s, and a file missing during a deploy would stay
missing in that browser.

### M7: camera calibration in the browser

Done. `/tools/calibrate`: photos of a printed target to intrinsics, distortion, their σ and the error of every photo;
downloads for OpenCV, ROS, Kalibr and JSON. The solver is `@vitavision/calibration` (calibration-rs 1.7.0, 1.5 MB
packed, without its detectors: the site has its own). `bun run calibration:test`, also in CI, requires every parameter
within 3σ of the truth on simulated photos run through real detection; do not loosen a failed limit. On three public
photo sets the parameters agree with OpenCV on the same points within 0.001σ.

### M8: Atlas gaps

Done. New pages: `shape-based-matching`, `nister-five-point`, `schweighofer-pinz-planar-pose` and the concept
`laser-triangulation`. New narratives: `camera-pose-propose-then-choose`, `measuring-with-a-camera`;
`calibration-changed-the-target` extended with the wave 5 pages. `bun run atlas:reachability` lists pages that no
narrative and no concept leads to: none (26 before). A new page ships with a way to reach it, or with a reason in
`reachability-exceptions.yaml`. `aruco-fiducial-markers` has no lab link: the site's ChArUco detector reads
markers inside chessboard cells, not by the page's contour method.

### M9 to M15

- **M9:** drafts are static JSON under `/private`, guarded by Cloudflare Access (`docs/private-area.md`). The build fails
  when text of a draft reaches a public file.
- **M11:** every page belongs to exactly one family (`content/families.yaml`, a validator rule). The Graph view opens on
  the families; a family opens on a time axis; `?from=&to=` shows how two pages, papers or people are connected.
- **M12:** `cites` filled from OpenAlex for registered papers only; a paper without data says so.
- **M13:** ChESS refiners, ring centres, calipers, covariance weighting, shape matching, visual servoing laws. Outlines and
  schedule: `docs/blog/plan.md`. The owner reviews and publishes.
- **M15:** the cached classics are in: pages `park-martin-handeye`, `strobl-hirzinger-handeye`, `nister-visual-odometry`
  and the concept `minimal-solvers`; notes for Lindeberg 1994, Burt–Adelson 1983 and Stewénius 2006. Wave 10
  (stereo, MVS, NeRF, 3D Gaussian splatting) followed, then waves 11 (features, matching, tracking), 12
  (optical flow), 13 (smoothing, denoising, edges), 14 (stitching) and 15 (anomaly detection) on the owner's go. Wave 16 waits
  for the owner.

## Open items

- vision-metrology stays pinned at 0.4.2 until its false laser stripes are fixed (vision-metrology#261).
- radsym on blurred coded rings (0.7.1, ring-grid sample against a plane plus distortion fit): centre error 95th
  percentile 1.49 px (0.86 before), median 0.52 (0.48); ringgrid 0.15 and 0.40. The reported σ (median 0.2 px) is too
  small. Radii improved; clean synthetic discs are within 0.04 px.
- PuzzlePole has no real photo (arXiv:2511.19448 publishes none that decodes) and, not being planar, no camera view.
- Calibration, detection: ring grid takes about half a minute for a 12 MP photo and loses markers above
  16 MP. Chessboard corners scatter more than OpenCV's `cornerSubPix` on one real set (RMS 0.151 px
  against 0.112): the saddle-point refiner helps on two other sets but moved the image centre by half
  a pixel here. Both are questions for the libraries.
- Calibration, input: a photo turned by a program that left no orientation tag is not recognised. No
  test yet in Safari, Firefox or on a phone.
- Lab run pages for phones. Faster first paint through hydration.
- More canonical pages (`pinhole-camera-model`, `homography`, `ransac` first); a second `atlas-audit` pass over BL-001.
- Page candidates: RSD (Barnes 2008) and position-based visual servoing (ecosystem-map gaps); absolute orientation
  (Horn 1987), which would support a link to `icp-registration`.
- Proposed, not authored: `fast-normalized-cross-correlation` `compared_with` `lucas-kanade` (medium; needs a section
  on the Lucas–Kanade page).
- Unregistered sources cited in prose: Knutsson 1989, Weickert 1998 (`structure-tensor`), Prewitt 1970, Scharr 2000 (`image-gradient`),
  Lindeberg 1998 (`scale-space`). Register them when the pages are next revised.
- State a model's weights licence only if the repository or model card gives one; else write "not stated separately".

## Coverage waves

Resumed by the owner on 2027-01-01, one wave at a time on their go. Each wave ships its survey concept and narrative update in the same PR.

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
- **10:** `semi-global-matching`, `gc-net`, `raft-stereo`, `pixelwise-view-selection-mvs`, `mvsnet`, `nerf`, `instant-ngp`, `gaussian-splatting`; surveys `dense-stereo-matching`, `radiance-fields`.
- **11:** `mser`, `brisk`, `kaze`, `roma`, `tapir`, `cotracker`; surveys `local-feature-detection`, `point-tracking`.
- **12:** `farneback-optical-flow`, `inverse-compositional-alignment`, `brox-warping-flow`, `tv-l1-optical-flow`,
  `classic-nl-flow`, `flownet`, `pwc-net`, `gmflow`; survey `optical-flow`; narrative `local-versus-global-motion` extended.
- **13:** `marr-hildreth-edge-detector`, `forstner-interest-operator`, `perona-malik-diffusion`,
  `rof-total-variation-denoising`, `bilateral-filter`, `non-local-means`, `bm3d`, `guided-filter`, `dncnn`; survey
  `image-denoising`; `scale-space`, `image-pyramid`, `structure-tensor` and `image-gradient` revised from their original
  papers; narrative `smoothing-without-losing-the-edge`.
- **14:** `multiband-blending`, `shum-szeliski-panoramic-mosaics`, `alpha-expansion-graph-cuts`, `graphcut-textures`,
  `poisson-image-editing`, `brown-lowe-panorama-stitching`, `half-projective-warps`, `parallax-tolerant-stitching`,
  `aanap-image-stitching`, `udis-plus-plus`; survey `image-stitching`; `spatially-varying-image-stitching` revised;
  narrative `where-two-photographs-meet`, and `one-homography-is-not-enough` extended to 2023.
- **15:** `spade`, `padim`, `cutpaste`, `draem`, `fastflow`, `reverse-distillation`, `uniad`, `winclip`, `simplenet`,
  `dinomaly`; survey `visual-anomaly-detection` rewritten, with the eight notes of 2024–26 checked and cited; narrative
  `learning-only-what-is-normal`, and the anomaly chapters of `foundation-models-for-vision` corrected.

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
- `vgg` → `roma` (fine encoder only, no gain claimed); `orb` ↔ `brisk` (neither paper names the other); `mser` ↔ `sift`,
  `harris-corner-detector`, `surf`, `brisk`; `kaze` ↔ `brisk`; `tapir` or `cotracker` ↔ `klt-tracker`.
- `lucas-kanade` → `svo` (SVO cites Baker and Matthews; the edge now starts at `inverse-compositional-alignment`);
  `lucas-kanade` or `black-anandan-robust-flow` ↔ `farneback-optical-flow` (table rows only); `black-anandan-robust-flow` →
  `brox-warping-flow`; `brox-warping-flow` or `tv-l1-optical-flow` → `classic-nl-flow`; `brox-warping-flow` → `flownet` (the
  refinement step is Brox and Malik 2011); `unet-segmentation` → `flownet`; `pwc-net` → `raft` as lineage.
- `bilateral-filter` → `kinectfusion` (preprocessing of the depth map); `bilateral-filter` ↔
  `pixelwise-view-selection-mvs`, `semi-global-matching`, `deeplab-semantic-segmentation` (they do not cite it);
  `perona-malik-diffusion` ↔ `canny-edge-detector` (compared by pictures only); `rof-total-variation-denoising` ↔
  `non-local-means` (one table without noise levels) and → `classic-nl-flow` (preprocessing);
  `forstner-interest-operator` ↔ `duda-radon-corners` (that paper tests OpenCV's iterative refinement), ↔
  `geiger-chessboard-detector` (same equation, no citation); `marr-hildreth-edge-detector` → `sift`.
- `alpha-expansion-graph-cuts` ↔ `graph-cut-segmentation`, `semi-global-matching`; → `gao-dual-homography-stitching` (solver
  only, through Agarwala 2004); `brown-lowe-panorama-stitching` ↔ `half-projective-warps`, `parallax-tolerant-stitching`
  (a different motion model, pictures only); `shum-szeliski-panoramic-mosaics` → `brown-lowe-panorama-stitching` (it cites
  the journal paper, not the report); `sift`, `canny-edge-detector`, `multiband-blending` → `parallax-tolerant-stitching`
  (used unchanged); `udis-plus-plus` ↔ `parallax-tolerant-stitching`, `half-projective-warps`, `aanap-image-stitching`.
  Kept at medium although compared by pictures only, because both solve the same problem and a reader has to choose:
  `apap-image-stitching` ↔ `half-projective-warps`, `parallax-tolerant-stitching`; `half-projective-warps` ↔
  `aanap-image-stitching`.
- Lab links with no support in the library repositories (owner, 2026-12-21): `calib-targets` →
  `geiger-chessboard-detector`; `ringgrid` → `loy-fast-radial-symmetry`.
- Wave 15: `fastflow` → `asymmetric-student-teacher` (the AST paper never cites FastFlow); `cutpaste` ↔ `draem` (neither
  names the other), `cutpaste` ↔ `uninformed-students`, `simplenet` (table rows only); `reverse-distillation` →
  `dinomaly` (the paper claims similarity, not derivation; `compared_with` is used); `patchcore` → `winclip` (not stated),
  `patchcore` ↔ `dinomaly` (one table row); `resnet` → `cutpaste`, `simplenet` (exchangeable backbone). Possible, needs a
  section on the host page: `patchcore` ↔ `winclip` (1 to 4 images), `efficientad` ↔ `simplenet`, `padim` ↔ `draem`.

## Page-debt from narratives

Maintained with `bun run narratives:debt` after narrative changes. Paper-only nodes are debt.

| paper | node | narrative | note | wave |
|---|---|---|---|---|
| `darcet2023-registers` (ViT registers) | registers | foundation-models-for-vision | yes | concept needs ≥3 sources |

## Decisions log

- 2027-01-02: the author row A5100749028 "Yang Zou" points to A5102871171 in this register: WinCLIP and VisA share three
  co-authors. OpenAlex mixes several people under the first id.
- 2027-01-02: `cutpaste` has `noPublicImpl`: the one licensed repository found does not implement the paper's score.
- 2027-01-02: author record "Rick Szeliski" (A5069325434) merged into Richard Szeliski (A5077002817): the same person,
  Google affiliation and topics. Matthew Brown of Brown and Lowe is A5110256719 (University of British Columbia,
  co-author of Lowe); OpenAlex gives no author id on the 2007 record.
- 2027-01-01: author record "C. Schmid" (A5110279104) merged into Cordelia Schmid (A5109890544): same Inria Grenoble
  affiliation and co-authors on its 12 works.
- 2027-01-02: author record "Jian Zhong Sun" (A5037419606) on the guided filter is Jian Sun of Microsoft Research
  (A5101425421), co-author of ResNet and Faster R-CNN with Kaiming He: merged.
- 2027-01-01: second author record "Michael J. Black" (A5105696049) merged into A5065396778: same institute and research
  area. Philipp Fischer of FlowNet is the Philipp Fischer of U-Net (A5041583196): OpenAlex gives both works to one record.
- 2027-01-01 (owner): drafts stay in the public repository, so Access hides them on the site only. All blog ideas are
  pages under `/private`; six of them get full drafts. The dark theme is a softer neutral grey for all apps.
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
