# Blog plan, January to June 2027

## What this file is

This file proposes twelve posts for vitavision.dev, two per month from January to June 2027, with an outline for each. It is a menu. The author picks the posts he wants to write, in the order he wants, and only then does a full draft get produced. Nothing here is a draft of prose.

How to use it:

1. Read the schedule table and the series arcs to see how the posts connect.
2. Read the outline of any post that looks interesting. Each outline ends with "Only you can supply" and "Risks", which say what blocks the post and what could make it wrong.
3. Pick posts. A post whose "Readiness" is high can go to a full draft with little new work from the author. A post whose readiness is low needs the author's measurements or decisions first.

Conventions used in this file:

- Paths that start with `content/`, `docs/`, `src/` or `scripts/` are in the site repository. Every other path is relative to `/Users/vitalyvorobyev/vision/`, where the library repositories sit side by side. Every path was checked to exist when the file was written.
- Numbers are copied from the cited source with the conditions the source states. Where a source does not state the conditions, the entry says "conditions not recorded, needs author". No number in this file is rounded, extrapolated or re-derived.
- "Atlas slugs" are existing pages under `content/algorithms`, `content/models` and `content/concepts`. Blog tags are free-form in `blogFrontmatterSchema`, so the tags proposed here follow the style of the existing posts and are not validated against a closed list.
- Frontmatter dates are placeholders. The target length of every post is 1500 to 1800 words unless an entry says otherwise, which is the range of posts 01 and 02 (1765 and 1412 words including frontmatter).
- Interactive elements: `scripts/remark-vv-embeds.ts` supports only two `:::illustration[...]` demos, `chess-response` and `delaunay-voronoi`. Any other interactive element is either a link to a library's deployed demo (frontmatter `demoLinks`) or a proposed new illustration that needs a React component and an entry in that script.

### Standing issues that affect several posts

- **Post 01 promised a CNN refiner post.** The ML refiner was removed in chess-corners 2.0 (`chess-rs/book/src/part-12-migrating-to-2.0.md`, section 12.5). Post 01 (`content/blog/01-chesscorners.md`, line 134) still says "I will return to it in another post". Post 1 below (the chess-corners refiner post) pays that promise by explaining the removal. The author should also decide whether to add a one-line correction to post 01 itself.
- **Performance numbers differ by configuration.** Post 01 quotes about 1.2 ms for a 1024 by 576 image with rayon and SIMD on an M4. The chess-corners README quotes 4.3 ms for `DetectorConfig::chess()` and 0.8 ms for `DetectorConfig::chess_multiscale()` on the same image, single-thread. These are different configurations, not a contradiction, but a new post must state which configuration it means.
- **Private datasets appear in the calibration-rs notes by registry id and as aggregates only.** The notes say so explicitly. Posts 3, 4, 8 and 9 must keep that rule: aggregates only, no per-image numbers, no identifying detail about the six-camera tilted rig or the six-sensor GigE device.
- **Public datasets with unclear licences.** The calibration-rs README says the `kuka_1` data and the stereo pair "state no licence". Do not reproduce those images in a post without the author's decision.
- **The PuzzleBoard post** is a draft on another branch and is not planned here. Posts 4 and 8 mention PuzzleBoard only as a row in a comparison and link to "the PuzzleBoard post" once it exists.

## Schedule

Order of publication. Readiness is how much of the post is already written down in repo documents: high means the argument, the numbers and the figures exist; medium means the numbers exist but the narrative or figures do not; low means the repo material is a reference or a log rather than an argument.

| Month | Working title | Repo | Difficulty | Readiness | Depends on |
|---|---|---|---|---|---|
| Jan 2027 (1) | Where a ChESS corner really lands: subpixel refiners and per-corner uncertainty | chess-corners-rs | intermediate | high | existing posts 01 and 02 |
| Jan 2027 (2) | Ring centres under blur: why edge fits fail and a photometric fit does not | ringgrid | advanced | high | post 1 (shares the bias and precision vocabulary) |
| Feb 2027 (1) | When the ChESS ring has nothing to sample: the Radon detector | chess-corners-rs | intermediate | high | post 1 |
| Feb 2027 (2) | Subpixel calipers, and how to benchmark them without fooling yourself | vision-metrology, CaliperBench | advanced | high for the calipers, medium for the benchmark | none |
| Mar 2027 (1) | A pre-registered negative result: weighting a calibration by detector covariance | calibration-rs | intermediate | high | post 1 |
| Mar 2027 (2) | Locating a part by gradient orientation | vision-metrology | intermediate | medium | post 4 |
| Apr 2027 (1) | What a calibration library should return besides the numbers | calibration-rs | intermediate | medium | posts 1 and 5 |
| Apr 2027 (2) | Choosing a visual servoing law when the calibration is wrong | vision-guidance | advanced | high | posts 4 and 6 (softly) |
| May 2027 (1) | Finding rings by voting: FRST, RSD and making them fast | radsym | intermediate | medium | posts 2 and 8 (softly) |
| May 2027 (2) | Which target to print, and what to show on a screen instead | calib-targets-rs, ringgrid | beginner | medium | posts 1, 2, 3 and the PuzzleBoard post |
| Jun 2027 (1) | What a tilted sensor does to a calibration | calibration-rs | advanced | medium to low | posts 2 and 7 |
| Jun 2027 (2) | From UDP packets to frames: GigE Vision in pure Rust | viva-genicam | intermediate | low | none |

Posts are numbered 1 to 12 in publication order (the table rows from top to bottom). Post numbers in the outlines and in "Depends on" use that order. The short titles are:

| No. | Short title |
|---|---|
| 1 | chess-corners refiners and uncertainty |
| 2 | ringgrid photometric centres |
| 3 | Radon detector |
| 4 | calipers and CaliperBench |
| 5 | pre-registered negative result on covariance weighting |
| 6 | shape matching |
| 7 | calibration-rs 1.0 |
| 8 | visual servoing laws |
| 9 | radsym voting |
| 10 | choosing a target, screen targets |
| 11 | Scheimpflug tilt |
| 12 | viva-genicam |

## Series arcs

Three arcs, plus one standalone post.

### Arc A: subpixel accuracy, from target to solver (posts 1, 2, 3, 5, 7, 10, 11)

Publication order: 1 (Jan 1), 2 (Jan 2), 3 (Feb 1), 5 (Mar 1), 7 (Apr 1), 10 (May 2), 11 (Jun 1). The thread is one question asked at successive levels: how well is a feature located, how does the pipeline know, and what does that knowledge buy a calibration.

- Post 1 continues the existing ChESS and topological grid posts (01 and 02). It ends by pointing at post 2: "the same question for ring markers".
- Post 2 opens with "post 1 refined the corner with a model of the corner; ringgrid refines the ring centre with a model of the blurred print". It ends by pointing at post 3: "when a corner detector has nothing clean to sample, which detector then".
- Post 3 opens from post 1's blur results and ends by pointing at post 5: "what does a calibration do with the covariance the detector reports".
- Post 5 opens from posts 1 and 2's covariance sections. It ends by pointing at post 7: "the library this study was run in".
- Post 7 opens from post 5's result and ends by pointing at post 10: "choosing the target is the other half of the accuracy budget".
- Post 10 opens from post 7's quality verdicts and from blur results in posts 1 to 3. It ends by pointing at post 11: "a tilted sensor adds a distortion-centre problem that no target choice removes".
- Post 11 opens from post 7's `rank_deficient` result and from post 2's blur measurements.

### Arc B: locate, measure, guide (posts 4, 6, 8, 9)

Publication order: 4 (Feb 2), 6 (Mar 2), 8 (Apr 2), 9 (May 1). Arc B reads in the reverse of the processing order on purpose: first what a measurement is (4), then where to put it (6), then what closes the loop around it (8), then how to find candidates when no model exists (9). If the author prefers the processing order, swap posts 6 and 9; both are medium readiness and nothing else changes.

- Post 4 ends by pointing at post 6: "a caliper needs a fixture; the fixture is the pose of the part".
- Post 6 opens from post 4's closing line and ends by pointing at post 8: "a located part is what the guidance loop servos on".
- Post 8 uses posts 4 and 6 as the perception layer and post 7's hand-eye idea in its calibration-mismatch result. It ends by pointing at post 9: "all of this assumed the part could be found; radsym finds candidates without a model".
- Post 9 opens from post 8 and from ringgrid (post 2), which uses radsym's voting for its proposal stage.

### Arc C (standalone): post 12, viva-genicam

Post 12 is not connected to the calibration thread by any dependency. It links to post 8 once, as "the frames the guidance loop assumes", and to nothing else. It sits last because its repository material is the thinnest. If the author wants the sensor-to-robot story, move post 12 to Apr 2 and post 8 to Jun 2, and rewrite the two linking sentences.

## Outlines

---

## Post 1. Where a ChESS corner really lands: subpixel refiners and per-corner uncertainty

**Target length.** 1700 to 1900 words.

**Proposed frontmatter.**

```yaml
title: "Where a ChESS corner really lands"
date: 2027-01-12   # placeholder
summary: "Why a detector's own subpixel step is biased, how an image refiner removes the bias, and what a per-corner covariance can and cannot tell you."
tags: ["feature-detection", "calibration-targets", "subpixel"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/chess-corners-rs"]
demoLinks: ["https://vitalyvorobyev.github.io/chess-corners-rs/demo/"]
relatedAlgorithms: ["chess-corners", "yang-sub-pixel-corner-fit", "hessian-saddle-response", "chessboard-x-corner-detection", "duda-radon-corners"]
relatedDemos: ["chess-response"]
difficulty: intermediate
```

**Sources read.** `chess-rs/book/src/part-05-refiners.md`, `chess-rs/book/src/part-08-uncertainty.md`, `chess-rs/book/src/part-09-benchmarks.md`, `chess-rs/book/src/part-12-migrating-to-2.0.md`, `chess-rs/README.md`.

**Opening move.** Proposed, grounded in the first paragraph of post 01: the author calibrates multi-camera rigs with strong distortion and tilted optics, and post 01 ended with a centre-of-mass refinement that "works well" and a promise of a CNN refiner. The situation: a calibration residual that does not shrink below a floor, and the question of whether the corner detector or the lens model owns it. Author to confirm the personal framing.

**Framing question.** "How close to the true junction does a refined ChESS corner land, and can the detector say how far off it is?"

**Sections.**

1. **The response peak is not the corner.** A response map is a smoothed picture of corner-ness, and its peak position depends on blur, rotation and the corner's offset from the pixel grid. Introduces the named quantity *localizer bias* as distinct from scatter. Takeaway: a localizer that only reads the response map inherits the response's shape.
2. **Two layers: response-map localizers and an image refiner.** Part V §5.1 splits the step: the detector's own localizer (ChESS centre of mass, Radon peak fit) and an optional image refiner set once on `DetectorConfig`. Introduces the centre-of-mass formula already shown in post 01 (do not repeat it, link to it). Takeaway: the refiner is a one-line switch, so the comparison is cheap to repeat on your own images.
3. **SaddlePoint: fit a quadratic, re-centre, repeat.** The refiner fits $f(x,y)=ax^2+bxy+cy^2+dx+ey+g$ to a $(2r+1)^2$ patch and returns the critical point where $\nabla f=0$. A quadratic fitted off-centre pulls the saddle towards the window centre, so the window moves by Newton steps until the saddle is within 0.001 px of the window centre. The rejection test is the Hessian determinant $4ac-b^2$, which must be negative for an X-junction. Introduces *re-centred window* and *Hessian determinant*. Takeaway: re-centring is what removes the pull toward the seed pixel.
4. **Measuring it: a fixture you can rerun.** The fixture is a 45 by 45 image of a periodic checkerboard rendered with 8 by 8 sub-pixel samples per pixel, Gaussian blur, Gaussian noise, and the true corner placed on a 6 by 6 grid of sub-pixel offsets (36 offsets). Results: clean, versus blur, and on real calibration images. Introduces the named quantity *corner-local error*. Takeaway: the ordering of localizers holds on synthetic and real data, the sizes are indicative.
5. **Two kinds of error, shown on one corner.** The figure of 600 noise draws shows centre-of-mass scatter 0.017 px landing 0.10 px off, SaddlePoint landing on the truth with scatter 0.020 px. Introduces *precision* (scatter) and *bias* (distance of the cloud centre from truth). Takeaway: bias does not average out over frames or corners.
6. **A covariance per corner.** `Uncertainty::Propagated` reports a 2 by 2 position covariance in px²: image noise propagated through the localizer plus a systematic term. Introduces the *variance factor* $\hat\sigma_0^2 = \frac{1}{2N}\sum_i e_i^\top \Sigma_i^{-1} e_i$, which is 1 when the covariances are right, above 1 when overconfident. Interpretation sentence after the formula: it is the number a weighted calibration would see in its own residuals. Takeaway: the covariance ranks blurred corners worse than sharp ones, and that is the signal it carries best.
7. **The CNN refiner I promised, and why it is gone.** One short section: the ML refiner was removed in 2.0 because the saddle-point refiner is more accurate in 15 of 16 synthetic conditions and on rotated boards, at about 800 times less cost per corner. Deferral with a promise: whether to weight a calibration by this covariance is answered in post 5 (Mar 1). Takeaway: a refiner that is cheaper and more accurate than a learned one is the better default, and the removal is documented.

**Figures.**

- Refined positions of one corner over 600 noise draws, three localizers, with their predicted ellipses. Exists: `chess-rs/book/src/img/uncertainty_bias_precision.png`.
- Predicted against measured error per localizer, two generators. Exists: `chess-rs/book/src/img/uncertainty_calibration.png`.
- Real-data residual decomposition and corner-local error. Exists: `chess-rs/book/src/img/uncertainty_real_data.png`.
- Accuracy against blur, noise and cell size. Exist: `chess-rs/book/src/img/bench/accuracy_vs_blur.png`, `accuracy_vs_noise.png`, `accuracy_vs_cell.png`, `throughput_vs_accuracy.png`.
- Fixture panels. Exist: `chess-rs/book/src/img/bench/synth_grid.png`.
- The quadratic fit and re-centring: must be generated (a three-panel sketch of the window moving toward the corner). Optional.

**Interactive element.** Link to the library's deployed demo, `https://vitalyvorobyev.github.io/chess-corners-rs/demo/` (the URL is the "Live demo" badge in `chess-rs/README.md`; the demo source under `chess-rs/demo/src` references refiner and Radon settings, so it can switch refiner). The existing `chess-response` illustration can be reused for a one-line reminder of the response, with `pattern="corner"`. Proposed new illustration `refiner-bias`: the reader drags the sub-pixel offset and sets blur and board rotation, and sees the centre-of-mass and SaddlePoint estimates as two markers with error vectors, using a small JavaScript port of the two estimators. Needs a component and an entry in `scripts/remark-vv-embeds.ts`.

**Numbers.** All from `chess-rs/book/src/`.

- Noise-free RMS error (px) of each refiner on synthetic 8 px cells aligned with the pixel grid, by lens-blur sigma (part-08, section 8.1): CenterOfMass 0.085, 0.057, 0.061, 0.063 and SaddlePoint 0.000, 0.002, 0.006, 0.007, at blur sigma 0, 0.8, 1.5, 2.5.
- 600-draw figure (part-08, section 8.1): "CenterOfMass scatters by 0.017 px and lands 0.10 px off", "SaddlePoint lands on the truth of this symmetric corner and scatters by 0.020 px", "The Radon peak fit scatters more (0.072 px)". Conditions: one synthetic corner under 600 draws of white noise; the noise sigma is not stated in that passage, so "conditions not recorded, needs author" for the noise level.
- Clean-fixture accuracy (part-09, section 9.2): SaddlePoint "0.045 px mean, 0.06 px worst"; `cv2.cornerSubPix` "mean around 0.06 px and p95 around 0.12–0.13 px"; CenterOfMass "around 0.08 px mean / 0.12 px p95". Conditions: cell 8 px, no blur, no noise, 36 offsets.
- Source inconsistency to resolve before quoting: the throughput table in part-09 section 9.7 lists `cv2.cornerSubPix` clean-data mean error as 0.07 px, while section 9.2 says "around 0.06 px". Rerun `tools/book/opencv_subpix_sweep.py` and quote one value.
- Real calibration images (part-09, section 9.6; part-08, section 8.4.2): corner-local error, RMS per axis, Radon + SaddlePoint 0.038 px, SaddlePoint 0.040 px, `cv2.cornerSubPix` with an 11 by 11 window 0.045 px, Radon peak fit 0.056 px, CenterOfMass 0.103 px. Conditions: real stereo calibration set on an accurate ChArUco target, about 9 500 corner observations that every localizer finds, in well-exposed views, "one dataset, one camera type and one target".
- Lens-model and target terms: "0.23 px per axis" and a per-view common error of "about 0.06 px per axis" (part-08, section 8.4.2).
- Variance factor medians (part-08, section 8.4.1): "0.14 for SaddlePoint, 0.37 for CenterOfMass and 0.64 for the Radon peak fit". Conditions: synthetic conditions from two generators, white noise sigma 1, 2 or 8 grey levels.
- Rank correlation between reported sigma and corner-local error: "0.13–0.19" for SaddlePoint, CenterOfMass and the Radon peak fit, "0.23–0.36" with blurred corners included (part-08, section 8.4.2).
- Cost of the covariance (part-08, section 8.2.1): ChESS single scale "+6.9 / +2.1 / +1.5%" on the small, mid and large test images, "default build, median". Hardware not stated in that section; part-09 opens with "All absolute numbers are measured on a MacBook Pro M4 with a release build of the current tree", so state that as the source's scope.
- ML refiner removal (part-12, section 12.5): "more accurate in 15 of the 16 synthetic conditions of the refiner benchmark (the exception is the heaviest noise row, 0.100 against 0.093 px)", the ML model "0.64–0.90 px RMS against at most 0.057 px" on rotated boards, "about 800× less per corner". Conditions of the ML numbers are not recorded in this chapter.

**Code.** Verified against `chess-rs/README.md`, `chess-rs/crates/chess-corners/src/config/detection.rs` and `chess-rs/crates/chess-corners-py/python/chess_corners/__init__.pyi`.

- Rust: `DetectorConfig::chess_multiscale()`, `.with_refiner(ImageRefiner::saddle_point())`, `.with_uncertainty(Uncertainty::Propagated { noise: NoiseLevel::Estimate })`, `Detector::new(cfg)?`, `detector.detect(&img)?`, reading `c.x`, `c.y`, `c.position_covariance`.
- Python: `chess_corners.DetectorConfig.chess_multiscale()`, `cfg.refiner = chess_corners.ImageRefiner.saddle_point()`, `cfg.with_uncertainty(chess_corners.Uncertainty.propagated())`, `chess_corners.Detector(cfg)`, `det.xy`, `det.position_covariance` (shape `(N, 2, 2)`, `NaN` rows when absent).
- Not verified: the exact Rust path that constructs `NoiseLevel`; confirm the import before writing the snippet.

**Only you can supply.**

- A decision: whether to correct post 01's CNN promise in place or only in this post.
- A fresh run of the `cornerSubPix` sweep to settle 0.06 against 0.07 px.
- A real photograph of a board where the response peak and the refined corner visibly differ, with a crop at high zoom. The repo has synthetic fixtures only.
- The noise sigma used in the 600-draw figure.
- Your opinion on how much of Part VIII's systematic-floor construction belongs in a 1800-word post (a decision between two framings: "covariance as a tool" versus "covariance as a caution").

**Risks.**

- The covariance includes "a per-localizer floor measured on real images that usually dominates it there" (README, Python section). A reader who skips that sentence will read the covariance as pure noise propagation. The post must say it plainly.
- The floors were fitted on one stereo rig, so agreement of 0.5 to 1.0 on that set "is by construction, not a test" (part-08, section 8.4.2). Do not present it as validation.
- chess-corners is at 2.1.1; a 2.2 release that changes defaults would stale the code blocks.

---

## Post 2. Ring centres under blur: why edge fits fail and a photometric fit does not

**Target length.** 1800 to 2000 words (the source material is dense; keep the error model to one section).

**Proposed frontmatter.**

```yaml
title: "Ring centres under blur"
date: 2027-01-26   # placeholder
summary: "Why the centre of an ellipse fitted to a ring's edges drifts when the image is defocused, and how fitting the blurred print itself removes the drift."
tags: ["feature-detection", "calibration-targets", "subpixel"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/ringgrid"]
demoLinks: ["https://vitalyvorobyev.github.io/ringgrid/demo/"]
relatedAlgorithms: ["chessboard-x-corner-detection", "pyramidal-blur-aware-xcorner", "zhang-planar-calibration", "camera-distortion-models"]
difficulty: advanced
```

There is no Atlas page for ring-grid markers; the list above uses the nearest existing pages. Do not add a slug that does not exist.

**Sources read.** `ringgrid/book/src/photometric.md`, `ringgrid/docs/studies/center-precision.md`, `ringgrid/docs/studies/negative-results.md`, `ringgrid/book/src/marker-design.md`, `ringgrid/README.md`.

**Opening move.** Proposed: the author calibrates tilted-optics cameras where the depth of field is a band across the image, so some target markers are always out of focus. A calibration target whose detected centres are biased exactly where the image is blurred feeds that bias into the lens model. Author to confirm; the repository material places the motivating case in a six-camera tilted-sensor capture of a displayed ring target (`ringgrid/docs/studies/negative-results.md`, first section), which is private data.

**Framing question.** "Why does the centre of an ellipse fitted to a ring's edges drift under defocus, and what should replace it?"

**Sections.**

1. **A ring marker, and why it is not a corner.** A coded marker is two dark rings with a 16-sector code band between them. Default geometry: outer ring centre line radius 4.8 mm, inner 3.2 mm, stroke 1.152 mm, giving a code band 0.448 mm wide. A ring offers many edge points, where a chessboard corner offers one. Introduces *code band* and *projective centre* (the centre recovered from two fitted ellipses). Takeaway: more edge points do not help if the edges move.
2. **Why edge-based centres fail under blur.** Every edge point is the peak of a radial intensity derivative. Once the blur is comparable to the ring and code-band widths, the blurred code sectors pull each edge point in or out depending on whether the neighbouring sector is paper or ink. Introduces the named quantity *code-dependent edge offset*. Interpretation: the offset depends on the marker's code and the blur, so it does not average out across the board, and the projective centre inherits it from both ellipses. Takeaway: the error is systematic, so more markers do not fix it.
3. **Fit the print, not the edges.** The model is $I(x) = B(x) - A(x)\,P(u(x);\sigma)$: $B$ is the affine paper level, $A$ the affine contrast, $P$ the ink the target prints blurred by a Gaussian PSF of width $\sigma$ with fitted anisotropy, and $u(x)$ the board point a pixel sees through the board homography corrected by a free translation $p$. The reported centre is $p$, so no ellipse centre is involved. Takeaway: because the centre is a parameter of the model and not a property of an edge, perspective causes no bias.
4. **What the fit reports about itself.** Each accepted marker carries a 2 by 2 statistical covariance, a predicted systematic displacement $b = \kappa\,\sigma\,\nabla\sigma$ from a blur gradient across the marker, and a fitted blur sigma. The total error covariance is $\mathrm{cov} + b b^\top$. Introduces *blur-gradient bias*. Interpretation: $b$ bounds the bias's size; it is an uncertainty to add, not a correction to apply. Takeaway: weight a calibration by the total, not by the statistical covariance alone.
5. **Accuracy on synthetic blur, and on a real plate.** The benchmark table, then the real precision plate result as a consistency measure and not an error against truth. Takeaway: photometric RMS stays between 0.008 and 0.040 px while the projective centre stays between 0.449 and 0.736 px.
6. **What it costs, and when to turn it on.** Per marker the fit takes milliseconds, so it is opt-in. Use it when centre accuracy matters more than milliseconds, such as calibration and metrology, and especially when the images are not sharp. Takeaway: on sharp images it still removes the code-dependent bias of edge fits.
7. **Where the model stops.** The fit is rejected when the blur sigma exceeds a quarter of the outer radius. Near sigma over radius of 0.2 to 0.25 the real blur-gradient bias is larger than the bound. A richer blur model was tried on a tilted-sensor capture and not adopted, because the centre shift stays partly unexplained. Deferral with a promise: the tilted-sensor shift belongs to post 11. Takeaway: state the validity limit next to the number.

**Figures.**

- Ring structure with radii. Exists: `ringgrid/book/src/assets/ring-structure.svg`.
- Code band with sector indices. Exists: `ringgrid/book/src/assets/coding-scheme.svg`.
- Coded and plain marker from a blurred synthetic view with fitted ellipses and both centres against truth. Exists: `ringgrid/book/src/assets/marker-zoom.png`.
- Why rings: `ringgrid/book/src/assets/why-rings.svg`. Hero image: `ringgrid/book/src/assets/hero.png`. Target families: `ringgrid/book/src/assets/targets.png`.
- A one-dimensional sketch of a blurred code band and the radial derivative argmax moving in or out depending on the neighbouring sector's bit: must be generated. This is the figure the argument rests on and it does not exist in the repo.
- Centre RMS against blur, projective against photometric, from the six-row table: must be generated.

**Interactive element.** The deployed demo `https://vitalyvorobyev.github.io/ringgrid/demo/` runs detection in the browser. The strings "photometric" and "refine" do not occur in `ringgrid/book/src/demo/app.js` or `ringgrid/book/src/demo/index.html`, so the demo probably does not expose the photometric stage; verify before promising a reader they can toggle it. Proposed new illustration `ring-blur`: the reader sets blur sigma and the code word of one marker, and sees a radial intensity profile, the argmax edge points for the outer ring, the resulting ellipse centre offset in pixels, and the photometric centre (zero offset by construction in the noise-free case). Needs a component and an entry in `scripts/remark-vv-embeds.ts`.

**Numbers.**

- Synthetic blur benchmark (`ringgrid/book/src/photometric.md`, section Accuracy; same table in `ringgrid/docs/studies/center-precision.md`). Conditions as stated: "720 × 540 views of the default hex board printed with 0.84 mm strokes, markers about 33 px across, tilts 0/20/30°, an illumination gradient, a saturated glare blob, noise σ 2 grey levels, adaptive detection. Centre RMS / p95 over decoded markers, px". Columns are blur sigma, contrast, projective centre, photometric:

| Blur sigma | Contrast | Projective centre | Photometric |
|---:|---:|---:|---:|
| 0.8 | 40 | 0.485 / 0.559 | 0.013 / 0.023 |
| 1.5 | 40 | 0.449 / 0.693 | 0.022 / 0.038 |
| 0.8 | 80 | 0.614 / 0.924 | 0.008 / 0.014 |
| 1.5 | 80 | 0.715 / 1.095 | 0.013 / 0.022 |
| 2.5 | 80 | 0.600 / 1.118 | 0.028 / 0.052 |
| 3.0 | 80 | 0.736 / 1.387 | 0.040 / 0.073 |

  The source adds: "The decoded markers are the same for both methods; at contrast 40 with blur ≥ 2.5, and at blur 4, the decoder loses most markers for either." Quote that sentence with the table.
- Real plate (`photometric.md`): "A precision plate (58 × 58 rings, rect 2 mm pitch, origin dots), 2 cameras × 28 views at 2048 × 1536, rings 80–120 px across, fitted blur σ 0.8–6 px: all 6356 reported markers got a photometric centre, and the leave-one-out residual against a smooth degree-4 board-to-image polynomial is 0.0163 px over the 6210 accepted ones (a consistency measure, not an error against ground truth)."
- Error model (`photometric.md`): on synthetic scenes the statistical covariance matches the error against truth with "χ²/dof 1.06–1.46 for every target kind, outer radius 8.5–33 px, blur up to a fifth of the radius"; the total covariance gives "χ²/dof ≤ 1.8 in every cell, where `cov` alone reaches 9.5" on scenes with a blur gradient. Without the sandwich correction the scatter would be understated "about threefold".
- Blur-gradient coefficient $\kappa$ by sigma over outer radius (`photometric.md`): −3.0 at 0.025, −2.0 at 0.075, −1.5 at 0.15, −1.4 at 0.19, −1.85 at 0.25; linear between the points.
- Cost per marker fit (`photometric.md`): coded 20 px, blur sigma 1: 3.7–4.4 ms; blur sigma 3: 5.4–5.9 ms; plain 20 px: 2.4–2.6 ms and 3.2–3.4 ms; coded 45 px: 14.8–15.1 ms and 15.6–25.6 ms; plain 45 px: 10.2–10.4 ms and 14.8–16.1 ms. Conditions: "release build" only; hardware and thread count are "conditions not recorded, needs author". The page also says the stage runs "5–8 × faster" with the `parallel` feature "on a multi-core machine", with the core count not recorded.
- Validity limit (`center-precision.md`, Limits): "Near the validity limit (σ/R 0.2–0.25) the real blur-gradient bias is 1.3–5× the bound and the synthetic covariance on coded markers is 1.6–2.25× short".
- Optional, from `center-precision.md`: calibration with a patch fit, "held-out geometric RMS 0.1804 px with ringgrid-initialized centres against 0.0550 px (constant width) and 0.0573 px (varying width)", four synthetic views, 36 spatially held-out markers; the source itself says it "gives no basis for a free blur slope or for a focal-accuracy claim". Quote only with that caveat.

**Code.** Verified against `ringgrid/README.md`, `ringgrid/crates/ringgrid/examples/book_modes.rs` (anchor `photometric`) and `ringgrid/crates/ringgrid-py/python/ringgrid/__init__.pyi`.

- Rust: `TargetLayout::from_json_file`, `DetectConfig::from_target(target)`, `config.circle_refinement = CircleRefinementMethod::Photometric`, `Detector::with_config(config).detect(&image)?`, then per marker `m.photometric()` and `m.center_error_cov()`.
- Python: `ringgrid.TargetLayout.from_json(...)`, `cfg = ringgrid.DetectConfig(target)`, `cfg.circle_refinement = ringgrid.CircleRefinementMethod.PHOTOMETRIC`, `ringgrid.Detector(cfg)` or `ringgrid.Detector.from_target(target)`, and `m.center_error_cov()`.
- Not verified: the Python call that takes a `DetectConfig` into a detector. The README shows `ringgrid.Detector.from_target(target).detect("photo.png")`; the constructor taking a config must be read from `ringgrid/crates/ringgrid-py/python/ringgrid/_api.py` before writing the snippet.
- CLI alternative: `ringgrid detect --image photo.png --target target_spec.json --out result.json --refine photometric`.

**Only you can supply.**

- A real photograph pair: one sharp and one defocused view of the same board, with the two centre estimates drawn, at a zoom that shows the drift. The repo has a synthetic zoom only.
- Which real calibration you want to cite. The tilted-sensor and displayed-target captures are private; the published plate result is "a consistency measure".
- A decision: lead with the failure mechanism (section 2) or with the fix (section 3). The material supports both; the first is closer to the voice of post 01.
- Hardware and thread count for the cost table.

**Risks.**

- ringgrid is at 0.20.0 and the studies cite ADR-022, -029 and -030; the error model has changed across those ADRs. Re-run the benchmark tests listed in `center-precision.md` (section Reproduce) before quoting and check the numbers still match.
- The page states that synthetic scenes "are optimistic for real images" (Limits). The post must carry that sentence.
- The floor `center_floor_rel` of 0.0015 times the outer radius is "an empirical constant from one displayed-target capture; its cause is unknown". Do not present it as derived.

---

## Post 3. When the ChESS ring has nothing to sample: the Radon detector

**Target length.** 1500 to 1700 words.

**Proposed frontmatter.**

```yaml
title: "When the ChESS ring has nothing to sample"
date: 2027-02-09   # placeholder
summary: "The Radon response detector of Duda and Frese, computed in constant time per pixel with summed-area tables, and when it beats ChESS on blurred or small chessboards."
tags: ["feature-detection", "calibration-targets", "subpixel"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/chess-corners-rs"]
demoLinks: ["https://vitalyvorobyev.github.io/chess-corners-rs/demo/"]
relatedAlgorithms: ["duda-radon-corners", "chess-corners", "integral-image", "non-maximum-suppression", "hessian-saddle-response", "chessboard-x-corner-detection"]
relatedDemos: ["chess-response"]
difficulty: intermediate
```

**Sources read.** `chess-rs/book/src/part-04-radon-detector.md`, `part-05-refiners.md`, `part-09-benchmarks.md`, `chess-rs/README.md`.

**Opening move.** Proposed: post 01 framed ChESS as the detector for corners under strong lens distortion. The situation here is the other end: images where the 16-sample ring of radius 5 does not fit inside a cell, either because the cells are 4 to 5 px or because the blur has erased the contrast. Author to confirm which of his own captures shows this.

**Framing question.** "What should one use when the ChESS ring has no clean cell to sample?"

**Sections.**

1. **Where the ring breaks.** The ChESS ring needs support. Under strong blur, severe defocus, low contrast, or cells smaller than about twice the ring radius, the response stops being selective. Takeaway: the failure is geometric, a ring bigger than a cell, and not a tuning problem.
2. **Four rays instead of a ring.** For a candidate pixel, sum intensities along four rays at angles 0, $\pi/4$, $\pi/2$, $3\pi/4$: $S_\alpha(x,y)=\sum_{k=-r}^{r} I(x+k\cos\alpha,\,y+k\sin\alpha)$. The response is $R=(\max_\alpha S_\alpha-\min_\alpha S_\alpha)^2$. Introduces *ray sum* and *Radon response*. Interpretation: at an X-junction two rays run along the dark and bright axes and two cross the junction, so the gap between the extremes is large; on flat regions, edges and blobs all four sums are close. Takeaway: squaring makes the response scale with contrast squared and removes polarity.
3. **Constant time per pixel.** Four summed-area tables (row, column and two diagonal cumulative sums) make each ray sum two table lookups, so the cost is independent of the ray length $r$. Introduces *summed-area table*. Takeaway: ray length is a free parameter for blur tolerance; it does not change cost.
4. **Rejecting the edge ridges.** A straight edge along a ray direction produces a ridge at about a third of a corner's response, and on a sharp board rotated 45 degrees the ridge ripples give more peaks than corners. The fix is a saddle test on a fitted quadratic: keep a peak only if the two principal curvatures have opposite signs and the smaller is at least 0.2 of the larger. Introduces *saddle ratio*. Takeaway: the response finds candidates and the image decides which are saddles.
5. **From peaks to positions.** Box blur, a relative threshold of 0.28 times the per-frame maximum, non-maximum suppression, cluster filter, saddle test, 3-point Gaussian peak fit. Interpretation of the relative threshold: the Radon score scales with ray length and image scale, so a fixed value would not transfer. Takeaway: the peak fit is closed-form and its accuracy drops with blur and rotation, which is why the next section exists.
6. **Refine the peaks with SaddlePoint.** The table of RMS error shows the peak fit against the saddle-point refinement on grid-aligned, rotated and sheared boards. Takeaway: use the SaddlePoint refiner for calibration on Radon corners, except on 4 px cells and under strong shading.
7. **Cost, and the multiscale trade.** Radon is several times slower than ChESS. `radon_multiscale()` seeds on a coarser level, with two levels, not three. Takeaway: choose ChESS when the cells are large and the image is clean, and Radon when seeds are missing.

**Figures.**

- Saddle test on a sharp board rotated 45 degrees: response, circled corners and crossed edge peaks, with the saddle ratio histogram. Exists: `chess-rs/book/src/img/radon_saddle_test.png`.
- Refiner comparison: `chess-rs/book/src/img/uncertainty_bias_precision.png` (shared with post 1).
- The four rays at one candidate pixel on a corner and on an edge: must be generated.
- Wall-time bar chart for the four presets from the README snapshot table: must be generated (the README table has numbers only).

**Interactive element.** Link to the deployed chess-corners demo (above); its source references Radon configuration. Proposed new illustration `radon-response`, a sibling of `chess-response`: the reader places a corner, an edge or a stripe, sets rotation, blur and contrast, and sees the four ray sums $S_\alpha$ and the resulting $R$, plus the ChESS $R$ alongside for comparison. The existing `chess-response` component could be extended with a second panel rather than written from scratch; this is a decision for the author.

**Numbers.**

- Preset wall times (`chess-rs/README.md`, Performance Snapshot): `DetectorConfig::chess()` 77 corners, 4.3 ms; `chess_multiscale()` 77, 0.8 ms; `radon()` 77, 32 ms; `radon_multiscale()` 77, 9.9 ms. Conditions: "Wall time for `Detector::detect()` on `testimages/mid.png` (1024×576), single-thread release build on an M-class CPU. Each config uses a threshold tuned to emit the same 77 true X-junctions with zero false positives on this image. The median over 50 runs after a 5-run warmup". The exact chip is "conditions not recorded, needs author"; the README says "This table is a narrow snapshot, not a cross-dataset ranking".
- Whole-image Radon pipeline (`part-09-benchmarks.md`, section 9.8.1): full pipeline, no features 28.6, 31.3, 298, 162 ms; rayon+simd 28.8, 19.6, 188, 162 ms, on small 720×540, mid 1024×576, large 2048×1536 and a 1920×1080 synthetic image; response only on the synthetic image 130.6 ms (none), 27.9 ms (rayon), 28.0 ms (simd+rayon). Conditions: "release build, averaged over 10 runs (milliseconds), 8-core M-class CPU".
- Peak fit against SaddlePoint refinement (`part-04-radon-detector.md`, section 4.5), RMS error per axis in px, "Gaussian lens blur, pixel integration, exact truth; corners matched within 0.5 px", cell 8 px, columns blur 1.5 noise 0, blur 2.5 noise 0, blur 1.5 noise 2, blur 2.5 noise 2:
  - grid-aligned: 0.007 → 0.002, 0.024 → 0.005, 0.056 → 0.021, 0.179 → 0.042
  - rotated 45°: 0.097 → 0.006, 0.168 → 0.007, 0.130 → 0.019, 0.233 → 0.040 (only 58% of corners within 0.5 px with the peak fit)
  - sheared 60°: 0.058 → 0.005, 0.051 → 0.009, 0.117 → 0.023, 0.208 → 0.059
- Small cells: "on **4 px cells** the refinement window spans the neighbouring corners and is no better — with a 60° shear it is worse (blur 1.5, noise 2: 0.12 px with the peak fit, 0.17 px refined, and 19% of the refined corners move more than 0.5 px off)".
- Real calibration set (section 4.5; also post 1): "0.038 px per axis at each corner against 0.056 px for the peak fit". On that set the Radon detector "found about 70% of the corners, missing the most blurred ones that ChESS found".
- Coarse-to-fine caveat (section 4.7): on `testimages/small.png`, a ChArUco board, "three levels recover 4 of the 72 single-scale corners, two levels every board corner among them".
- Refiner cost (section 4.5): "about 0.5 µs per corner (≤ 3% of a Radon frame on the test images)".

**Code.** Verified against `part-04-radon-detector.md` section 4.6 and `chess-rs/README.md`.

- Rust: `DetectorConfig::radon()`, `DetectorConfig::radon().with_refiner(ImageRefiner::saddle_point())`, `DetectorConfig::radon_multiscale()`, `Detector::new(cfg)?`, `detector.detect(&gray_image)?`. Low-level: `RadonBuffers::new()`, `RadonDetectorParams::default()`, `radon_response_u8(...)`, `detect_peaks_from_radon(...)` from `chess_corners_core`.
- Python: `chess_corners.DetectorConfig.radon()`, `.radon_multiscale()`, `cfg.refiner = chess_corners.ImageRefiner.saddle_point()`.

**Only you can supply.**

- A real image where ChESS misses corners and Radon finds them. The repo benchmarks are synthetic or the three test images; the post is much stronger with one of your own captures.
- The exact CPU for the README snapshot.
- A decision: present Radon as a separate detector or as "ChESS's fallback". The chapter says "The two detectors are not meant to be stacked. They are peers".

**Risks.**

- Duda and Frese's method is the origin; the post must credit them (BMVC 2018) and link `content/algorithms/duda-radon-corners.md`. Read that page first to avoid contradicting it.
- The chapter's own caution: "validate on your own image distribution when the tradeoff matters". Radon was tested on synthetic boards and one real set where it found about 70% of corners.
- `image_upsample` is clamped to 2; if that changes in a later release the "paper default" language in the post will stale.

---

## Post 4. Subpixel calipers, and how to benchmark them without fooling yourself

**Target length.** 1700 to 1900 words.

**Proposed frontmatter.**

```yaml
title: "Subpixel calipers and how to benchmark them"
date: 2027-02-23   # placeholder
summary: "Where a caliper's subpixel bias hides, what the locking index measures, and the protocol a benchmark needs to compare edge locators fairly."
tags: ["metrology", "subpixel", "benchmarks"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/vision-metrology", "https://github.com/VitalyVorobyev/CaliperBench"]
demoLinks: ["https://vitalyvorobyev.github.io/vision-metrology/playbook/"]
relatedAlgorithms: ["canny-edge-detector", "image-gradient", "pinhole-camera-model"]
difficulty: advanced
```

No Atlas page exists for calipers or subpixel edge location. Ask the author whether to create a concept page first; this post would be its natural source.

**Sources read.** `vision-metrology/docs/measure.md`, `vision-metrology/book/src/metrology/calipers-and-models.md`, `vision-metrology/docs/performance.md` (sections Accuracy envelopes, Strips and calipers on CaliperBench's image model, Sub-pixel phase sweep and the locking index, Continuous profiles), `caliperbench/docs/protocol.md`, `caliperbench/docs/design.md`, `caliperbench/docs/synthetic.md`, `caliperbench/README.md`.

**Opening move.** Proposed, grounded in the vision-metrology README ("high-precision image processing for industrial machine-vision metrology"): the author measures widths and radii on machined parts and needs to say, with a number, how far a caliper's reported edge position can be from the true one. Two locators that agree on average can differ by a tenth of a pixel depending on where the edge falls on the pixel grid. Author to confirm the personal framing.

**Framing question.** "How does one benchmark a subpixel edge locator without fooling oneself?"

**Sections.**

1. **What a caliper does.** A caliper averages $n$ samples across a strip to get a one-dimensional profile, so noise falls as $\sigma_\text{profile}=\sigma_\text{pixel}/\sqrt{n}$, then locates an edge in the profile. The trade: widening the strip beats noise only while the edge stays parallel to the averaging axis. Takeaway: strip width is a bias against noise trade, not a free gain.
2. **Where the edge is: gradient peak or half contrast.** The gradient peak locates the maximum slope; the half-contrast crossing tracks the physical edge on asymmetric shadows and bevels. Introduces *locate mode*. Takeaway: on a broad edge the level methods read the profile itself and the gradient peak leaves the position to the noise.
3. **The phase problem and the locking index.** A locator can be unbiased at a few sub-pixel phases and biased between them, so it clusters located positions near pixel centres. The *locking index* is the max to min bin ratio of a 10-bin histogram of the located positions' fractional pixel position over 200 phases; an unbiased locator gives about 1. Interpretation: an index near 1 means no phase preference. Takeaway: report worst bias per phase, because a bias that changes sign between phases averages away.
4. **The fix: a continuous profile.** `Derivative::Continuous` samples a tapered 2-D derivative of Gaussian at each profile point and refines the peak on that continuous response. Result: at sigma 2.5 px the index stays at or under 1.2 over the whole sweep. Takeaway: the bilinear interpolation's knots, not the smoothing width, cause the locking.
5. **The benchmark's side: the contract.** CaliperBench fixes the request and prediction schema, the coordinates (pixel centres, distances along the scan direction), the failure denominator, and the rule that a failed prediction counts against the method. Introduces *edge failure* (missing output, wrong count, out-of-strip, or error above 1 px). Takeaway: do not silently discard difficult samples.
6. **Truth, honestly labelled.** Synthetic tracks give exact truth under a declared image model, and are reported separately from real images; real tracks use high-resolution-derived proxy truth with a stated definition uncertainty. Takeaway: a benchmark number is only as good as its truth label; the repository itself says the real tracks mainly test robustness and the synthetic track measures accuracy.
7. **What the benchmark does not yet have.** No segment on the real tracks is approved, so there are no real-image results. Deferral with a promise: results on the real tracks become a later post once annotations are approved. Takeaway: publish the protocol now and the leaderboard when the labels exist.

**Figures.**

- Anatomy of a caliper: exists as `vision-metrology/docs/assets/caliper-anatomy.png`. Showcase with 104 radial calipers on a bearing: `vision-metrology/docs/assets/showcase-calipers.png`. Bead tracking: `vision-metrology/docs/assets/bead-tracking.png`.
- Located position against sub-pixel phase for gradient-peak and continuous profiles, showing the sawtooth: must be generated (data from the sweep in `vision-metrology/crates/vision-metrology/tests/accuracy/phase.rs`, which the performance page names).
- Histogram of located positions in 10 bins with the locking index: must be generated.
- The benchmark pipeline (requests, black-box executable, predictions, scorer): must be generated. Per the author's rule for pipelines of five or more stages it should be a generated matplotlib SVG and not a mermaid flowchart; here there are four stages, so a small inline diagram is acceptable. Author to decide.

**Interactive element.** Link `https://vitalyvorobyev.github.io/vision-metrology/playbook/` (the README names it "Interactive browser playground"); whether it includes a caliper tool was not checked, so verify before linking. Proposed new illustration `locking-index`: the reader slides an edge's sub-pixel position across one pixel at a chosen blur and noise and sees the located position for gradient peak and for the continuous profile plotted against the true position, with the index updating live.

**Numbers.** All from `vision-metrology/docs/performance.md` unless stated.

- Image model for the strip and caliper rows: "straight edges blurred by a Gaussian PSF of σ 0, 0.6, 1.2 or 2.5 px and integrated exactly over each pixel; edges at 0, 10, 30 and 45° to the pixel grid, at subpixel phases 0, ¼, ½ and ¾; seeded Gaussian noise of 0, 2 or 5 DN on a 160 DN step, quantized to 8 bits"; strips 40 px long with 81 samples. Worst |bias| (px) and worst sigma (px): strip step `GradientPeak` (parabola) 0.176 and 0.805; strip step `MidpointCrossing` 0.032 and 0.175; strip step `HalfContrast` 0.045 and 0.170; `Caliper` (rect), pixel-integrated step, 0.067 and 0.304. The source says "The worst cell is PSF σ 2.5 px with 5 DN noise, in every row".
- Narrow bars read wide: "A bar of 2 or 3 px under a 2.5 px PSF reads up to 3.4 px too wide"; at 10 px "within 0.07 px".
- Locking index table (phase sweep; "20 sub-pixel phases × edges at 0, 15, 30 and 45° × no blur, PSF σ 0.5 and σ 1.0 px; noise-free and under 2 DN of seeded Gaussian noise (6 trials)"; index "over 200 phases × 3 trials under 2 DN"), columns worst |bias| px, worst sigma px, index at no blur / sigma 0.5 / sigma 1.0:
  - strip `GradientPeak` (parabola): 0.101, 0.079, 4.26 / 1.81 / 1.35
  - strip `MidpointCrossing`: 0.054, 0.063, 1.83 / 1.20 / 1.12
  - strip `HalfContrast`: 0.055, 0.060, 1.81 / 1.21 / 1.12
  - `Caliper` (rect), default: 0.070, 0.019, 2.10 / 1.54 / 1.35
  - `Edge1DDetector` `Centroid { radius: 2 }`: 0.181, 0.186, 2.88 / 111 / ∞
- Continuous profiles (same sweep): default derivative sigma 1 px, worst |bias| 0.065, worst sigma 0.064, index 1.79 / 1.48 / 1.37; `Continuous` sigma 2.5 px, 0.012, 0.013, 1.19 / 1.07 / 1.07. "At σ 2.5 px the continuous profile stays at or under 1.2 over the whole sweep, unblurred steps included, and its worst bias is 0.012 px." Also: "A wider σ does not fix the bilinear profile": default derivative at sigma 2.5 px locks at 1.45 unblurred and 1.22 at PSF sigma 1.0 px.
- Accuracy envelope for the rect caliper on an analytic Gaussian-CDF edge profile (Accuracy envelopes table): `Caliper` (rect) position worst |bias| 0.026, worst sigma 0.062 px, envelope 0.05 / 0.12, "anti-aliased edges from an analytic Gaussian-CDF profile, with seeded uniform noise of up to 5 LSB, quantized to `u8`". The source says the envelope "is what `tests/accuracy.rs` enforces, at about 1.5× the measured value".
- Hardware and timing for these tables: the performance page header says "Timings use one thread on an Apple M4 Pro in release mode unless stated otherwise"; the accuracy rows are not timings.
- CaliperBench scope (`caliperbench/README.md`): synthetic scene track "24 images at 640×480" becoming "1,845 scored samples"; tile set "2,988 tiles of 96×96 px"; real tracks "13 admitted images" (printed lines) and "49 VGA photos" (weld profiles); "no segment is approved yet".

**Code.** Verified against `vision-metrology/README.md` and `vision-metrology/crates/vm-python/python/vision_metrology/__init__.pyi`.

- Rust: `MeasureStrip { start, end, half_width, samples, across }`, `Caliper::strip(strip, MeasureConfig::default())`, `cal.measure_pairs(&img)`, `pair.width`. For the continuous profile `Derivative::Continuous` is named in `vision-metrology/book/src/metrology/calipers-and-models.md`; the exact field path on `MeasureConfig` was not verified, read `vision-metrology/crates/vision-metrology/src` before writing.
- Python: `vm.Caliper.strip((5.0, 24.0), (58.0, 24.0), half_width=4.0)`, `cal.measure_pairs(img)`, `bar.width`. The Python stub documents `"continuous"` as the default derivative for profile configs at line 1122 of the `.pyi`; the README example uses the default.
- CaliperBench: `uv run caliperbench export`, `run-external`, `check`, `score`, `compare` (subcommands read from `caliperbench/src/caliperbench/cli.py` and `caliperbench/docs/protocol.md`).

**Only you can supply.**

- A real photograph of a part with a caliper overlay at known width, ideally with a caliper-gauge reference. The CaliperBench real tracks are not labelled, so no real-image accuracy number exists.
- A decision on the dataset boundary: `caliperbench/docs/design.md` says "Do not contribute employer code, advanced caliper designs, private implementations". Confirm what vision-metrology material is publishable alongside the benchmark.
- A rerun of the phase sweep on the current vision-metrology (0.3.0) to confirm the table.

**Risks.**

- The vision-metrology performance page is long and several rows carry dates (2026-10-12, 2026-10-16). Check each cited row still matches `tests/accuracy`.
- The `Continuous` result is for a pixel-integrated step with Gaussian PSF; the source says the unblurred step "is the hard case for any linear locator". Do not generalise to real edges.
- CaliperBench has no real-image results; the post must not imply it ranks real implementations.

---

## Post 5. A pre-registered negative result: weighting a calibration by detector covariance

**Target length.** 1700 to 1900 words.

**Proposed frontmatter.**

```yaml
title: "Weighting a calibration by detector covariance does not help"
date: 2027-03-09   # placeholder
summary: "A pre-registered study on real chessboard and ChArUco images, with its decision rule written before the first run, and what the negative result says about where calibration error comes from."
tags: ["calibration", "benchmarks", "uncertainty"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/calibration-rs", "https://github.com/VitalyVorobyev/chess-corners-rs"]
relatedAlgorithms: ["zhang-planar-calibration", "bundle-adjustment", "camera-distortion-models", "pinhole-camera-model", "chess-corners"]
difficulty: intermediate
```

**Sources read.** `calibration-rs/docs/notes/feature-covariance-study.md`, `calibration-rs/book/src/uncertainty.md`, `calibration-rs/book/src/uncertainty_limits.md`, `chess-rs/book/src/part-08-uncertainty.md` (section 8.5).

**Opening move.** Proposed: post 1 ends with a detector that reports a covariance per corner. The author's situation is the obvious next step: weighted least squares is textbook, the covariance is free, so the calibration should improve. He wrote the decision rule first, then ran it. Author to confirm; the note records the settlement date 2026-10-31.

**Framing question.** "Does weighting a calibration by the corner detector's own covariance make it better, on real images?"

**Sections.**

1. **The textbook argument.** Whiten each residual $r_i$ with the Cholesky factor of $\Sigma_i=L_iL_i^\top$ and minimise $\sum_i \lVert L_i^{-1}r_i\rVert^2$, which equals $\sum_i r_i^\top\Sigma_i^{-1}r_i$. Interpretation: corners with small uncertainty pull harder, and the anisotropy of each ellipse is respected. Takeaway: the weighting is right when the stated covariances are true, and the library's Monte-Carlo test shows that.
2. **Why a pre-registration.** Arms, metrics, datasets and a decision rule were fixed before the first run, with one amendment recorded before the full run. Arms: `uniform`, `known1`, `estimated`, and `uniform_noise`, a power check that adds 0.05 px noise. Takeaway: a power check tells you whether a null result can be seen at all.
3. **Three metrics and a rule.** E1 accuracy on held-out views in raw pixels, never whitened, so an arm cannot grade itself. E2 efficiency by comparing rays from two half-calibrations. E3 honesty $z^2=d^\top(\Sigma_A+\Sigma_B)^{-1}d$ with pooled ratio $r$, equal to 1 when the stated uncertainty is honest. The decision rule: recommend against weighting if any arm is worse on a decisive camera. Takeaway: asymmetric rules fit the question "can this hurt".
4. **The public cameras: every effect is neutral.** E1 effects are at most $2\times10^{-4}$ px against a margin of 0.005 px. Takeaway: on public data the weighting does nothing measurable.
5. **The private cameras: it can hurt.** One decisive camera gets worse on held-out RMS and one on the split-half efficiency measure. Aggregates only. Takeaway: the clause "any arm worse on a decisive camera" decides, and pooling does not enter.
6. **No arm is honest on any real camera.** Split-half projection differences are 2 to 5 times the stated sigma. Interpretation: what dominates real calibrations is error the covariance does not model, namely the lens model, the target and detector bias. Takeaway: weighting corrects random corner noise, and random corner noise is the smaller part.
7. **What changed in the library.** The default stays off, the rustdoc and book recommend against weighting, the detector still reports the covariance. Deferral: the honesty gap is a backlog item; and the ring-grid covariance is parked. Takeaway: a null result changes defaults and documentation, and that is the deliverable.

**Figures.**

- Reuse, with credit to the same author's own chapter: `chess-rs/book/src/img/uncertainty_real_data.png` (the residual decomposition that explains why the covariance cannot help).
- A forest plot of E1 effects with intervals for the public and decisive private cameras: must be generated from the note's tables, aggregates only.
- E3 pooled ratio $r$: synthetic truth gate against real cameras (0.908 against 4.9–26): must be generated, a single bar plot on a log axis.
- The pre-registration timeline (arms and rule written, smoke runs, amendment 1, full run, result): must be generated, small.

**Interactive element.** None justified. State in the post that no interactive element is proposed; the figures carry the argument. If the author wants one, the only candidate is a small widget that adds view-correlated error to a synthetic calibration and shows $r$ moving away from 1; this is a new component and is not recommended for a 1800-word post.

**Numbers.** All from `calibration-rs/docs/notes/feature-covariance-study.md` unless stated. Run date "2026-10-31 at the protocol settings: the even/odd split plus 20 seeded random splits, 10 000 bootstrap resamples, and E5 single-threaded in a release build".

- Synthetic truth gate: "Over 24 scenes and 34 335 (split, node) pairs, `r` = 0.908, with 71.3 % below 2.30 and 96.9 % below 6.18." The gate required `r` within 0.85 to 1.15 and both coverages within plus or minus 5 points of nominal. The test file pins "today `r` 0.886 and 0.937, against 0.908 at the study's run" (`crates/vision-calibration-bench/tests/split_half_honesty.rs`).
- Power check: "9 of 14 cameras are decisive: all 6 public cameras, `stereo_charuco` cameras 1 and 2, and `scheimpflug_rig` tile 5."
- Public cameras: "Both measures are Neutral on every public camera. The effects are at most 2 × 10⁻⁴ px, against a margin of 0.005 px." Held-out RMS of `uniform` on the public cameras: `stereo_left` 0.270 px, `stereo_right` 0.281, `kuka_1` 0.153, `ds8` cameras 0.188, 0.189, 0.256.
- E3 on public cameras: pooled `r`: "`uniform` 7.80 [6.17, 9.44], `known1` 7.81, `estimated` 7.81".
- Private decisive cameras (aggregates the note itself prints): `stereo_charuco` camera 1, E2 with `known1` "+1.67 px [+0.33, +3.13] on a 27.5 px split RMS (margin 0.55)"; `scheimpflug_rig` tile 5, E1 held-out "+0.023 px [+0.017, +0.029] (`known1`) and +0.024 px [+0.018, +0.030] (`estimated`), on a 1.37 px RMS (margin 0.014)". These are the only numbers about the private rigs; do not add more.
- Honesty: "The split-half projection differences are 2–5 times the stated σ: `r` = 4.9–26, against 1 on the synthetic truth." "Only 7–34 % of nodes fall below the 68.3 % contour."
- Cost (E5): public 166 images, `uniform` median 9.59 ms, `known1` +1.3 %, `estimated` +1.6 %; private 174 images, 4.14 ms, +3.2 % and +4.9 %. Conditions: "median over images of a single-threaded release build"; hardware is "conditions not recorded, needs author".
- Cross-check from the detector side (`chess-rs/book/src/part-08-uncertainty.md`, section 8.5): "Weighting the real calibration of §8.4.2 by these covariances did not lower its held-out error (SaddlePoint: unchanged within 0.1%)".

**Code.** This post needs little code. If the author wants a block:

- Rust: set `Uncertainty::Propagated` on the detector (post 1), then supply the covariance on observations; the exact calibration-rs type that carries a per-point covariance is named only as "observations may carry a 2×2 covariance" in the note, and its Rust name was not verified. Read `calibration-rs/book/src/uncertainty_point_covariance.md` and the `vision-calibration-core` source before writing it.
- Python: the same via `vision_calibration`; names not verified.
- The detector setting in the note is `detector.chess_corners.covariance` and the per-feature field is `Feature::cov_px`; these were read from the note, not from source.

**Only you can supply.**

- Permission and wording for the private-rig results: the note keeps them as aggregates and names `stereo_charuco` and `scheimpflug_rig` by registry id. Decide whether those ids appear in a public post.
- Your reading of why the effect is neutral on public cameras and harmful on some private ones; the note says the tiles' tilt sits at its bound and that is "not measurable", which is an open item.
- A decision on tone: this is a result about the library's own default, and a retraction of an expectation. The house voice permits "in my view" here.

**Risks.**

- The study harness (`calib-bench feature-cov`) was removed once the study was settled; it is in history up to commit `160b9afc`. The post cannot promise "run it yourself".
- The honesty gap (`r` 4.9 to 26) is an unresolved backlog item; a later fix could change the conclusion about honesty, though not the E1 result.
- The data on public cameras includes `kuka_1` and the stereo pair with unclear licences; cite results, do not show images.

---

## Post 6. Locating a part by gradient orientation

**Target length.** 1600 to 1800 words.

**Proposed frontmatter.**

```yaml
title: "Locating a part by gradient orientation"
date: 2027-03-23   # placeholder
summary: "Steger's similarity measure, why dividing by the full model point count gives the score a physical meaning, and what the pose limits do when a part is outside the searched range."
tags: ["metrology", "object-detection", "multi-scale"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/vision-metrology"]
demoLinks: ["https://vitalyvorobyev.github.io/vision-metrology/playbook/"]
relatedAlgorithms: ["image-gradient", "image-pyramid", "canny-edge-detector", "fischler-bolles-ransac"]
difficulty: intermediate
```

No Atlas page exists for shape-based matching or Steger's measure. The same suggestion as post 4 applies.

**Sources read.** `vision-metrology/docs/dev/adr/0001-shape-matching-by-gradient-orientation.md`, `vision-metrology/book/src/matching/shape-matching.md`, `vision-metrology/docs/shape-matching.md`, `vision-metrology/docs/performance.md` (sections PCB examples, Real data: shape matching).

**Opening move.** Proposed: post 4 ends with "a caliper needs a fixture". Every measurement starts from a part located at subpixel pose under rotation, scale, partial occlusion, clutter and illumination change (ADR-0001, Context), and the locator's pose bias propagates into every measured dimension. Author to confirm which of his inspection tasks motivates it.

**Framing question.** "How does one locate a part by its edges when its pose, lighting and visibility all change?"

**Sections.**

1. **Why not correlate intensities.** Correlation tracks illumination and surface texture rather than geometry and has no scale search; chamfer distance ignores gradient orientation, so it latches onto any edge of the right shape. Takeaway: orientation is the cue that survives illumination change.
2. **The similarity measure.** Store the unit gradient direction $\mathbf d_i=(\cos\phi_i,\sin\phi_i)$ at each model edge point. Score a pose by $\text{score}=\frac1N\sum_{i=1}^N \mathrm{pol}\big(\langle R(\theta)\mathbf d_i,\mathbf g(\mathbf p'_i)\rangle\big)$ with $\mathbf g$ the scene's normalised gradient. Introduces *direction similarity*. Interpretation: dividing the scene gradient by its magnitude cancels monotonic brightness change. Takeaway: brightness invariance comes from normalisation, not from tuning.
3. **A score that means something.** Low-gradient scene pixels contribute 0, and the denominator stays at the full model point count $N$, so a 25% occluded part scores about 0.75. Introduces *score as visible fraction*. Takeaway: `min_score` has a physical meaning, and `min_contrast` decides the real-world performance because faint surface shading adds model points that never repeat.
4. **Polarity modes.** Match, ignore-global, ignore-local; ignore-local is needed when the model comes from CAD polylines. Takeaway: choose the polarity mode by where the model came from.
5. **Search without paying for all of it.** Coarse-to-fine over a box-mean pyramid with early termination, then least-squares pose refinement with a Cholesky fallback from 4 to 3 to 2 degrees of freedom for symmetric parts. The direction field is built lazily in tiles around visited candidates. Takeaway: search time is dominated by preprocessing, not scoring.
6. **Pose limits: what happens outside the range.** A synthetic bracket tested at poses near, on and beyond the searched grid. Strict rejection loses valid poses; least squares recovers positions to 0.026 px worst. Takeaway: decide the out-of-range policy explicitly; the table shows each policy's cost.
7. **A real check with an independent algorithm.** Poses on beverage-can ends are audited with masked ZNCC against the warped reference, and a second matcher's disagreement is measured. Takeaway: validate a locator with a different algorithm over different data, and say what the check does not cover.

**Figures.**

- Shape matching on a PCB, 43 pads: exists, `vision-metrology/docs/assets/showcase-shape-matching.png`; also `vision-metrology/docs/assets/shape-matching.png`, `vision-metrology/docs/assets/pyramid-levels.png`. Image credits: `vision-metrology/docs/assets/ATTRIBUTION.md` (check the licence of the Pico board photo before publishing).
- A one-dimensional sketch of gradient direction agreement with and without an occluder: must be generated.
- Score against occluded fraction: must be generated; the repo has no such sweep figure.

**Interactive element.** Link to the vision-metrology playbook (verify it contains the shape matcher). Proposed: no new illustration; a figure is enough. If one is wanted, `score-vs-occlusion` lets the reader drag an occluder over a taught outline and watch the score fall to about 1 minus the occluded fraction.

**Numbers.** All from `vision-metrology/docs/performance.md`. Hardware: "Timings use one thread on an Apple M4 Pro in release mode unless stated otherwise."

- PCB pads: "A detection must be within 5 px of a labelled hole centre." At search minimum 0.65 and final cutoff 0.65: 43/43 for grid only, interpolated and least squares. At search minimum 0.70 and final cutoff 0.70: 42/43, 41/43, 39/43. "The threshold was selected on this board. Other boards, lighting and distractors need independent checks." "The same settings found no pads in the bearing or trace photos." The pad labels are "approximate visual labels".
- Timings (Apple M4 Pro, single thread, 20 Criterion samples, "The machine was shared with other workloads"): teach one 25 × 31 pad 44 µs (42–47 µs); search 960 × 720 at score 0.70 74.7 ms (71.6–78.5 ms); at score 0.65 82.0 ms (80.5–83.4 ms).
- Pose limits (synthetic L-shaped bracket, minimum score 0.6, seven poses per grid with and without a nine-column occluder, 28 actual poses): grid-only worst position 0.647 px, worst angle 1.000 degrees; least squares worst position 0.026 px, worst angle 0.0064 degrees; "Strict rejection loses eight valid poses". The source adds: "This comparison uses a single object and does not establish a safe inspection tolerance."
- Accuracy envelope rows (`Accuracy envelopes` table): `ShapeMatcher` translation worst |bias| 0.003 px, worst sigma 0.011 px, envelope 0.02 / 0.03; rotation worst |bias| 0.000 degrees, sigma 0.001, envelope 0.05 / 0.05; scale 0.5 to 2.0 times: 0.0017 and 0.0012 fraction. Conditions: the first table's fixtures, "anti-aliased edges from an analytic Gaussian-CDF profile, with seeded uniform noise of up to 5 LSB, quantized to `u8`" (check that this fixture description covers the matcher rows; it is stated for "the first table's fixtures").
- Real data, can ends (1280×1024; "the model is built from the first frame of each folder, the search is full 360°, and `min_contrast` is tuned per folder"): dome illumination 50 / 50 found, median score 0.998, median ZNCC 0.961, minimum ZNCC 0.916, median time 5.6 ms; bright field 50 / 50, 0.997, 0.915, 0.850, 6.6 ms; dark field 50 / 50, 0.962, 0.953, 0.847, 8.3 ms. Independent cross-check: "|Δpos| p95 0.87–1.31 px and |Δangle| p95 0.35–0.66°. These figures add up both matchers' errors, including corrmatch's rotation-grid quantization."
- The matcher's book page claims pose repeatability "< 0.02 px in translation and < 0.05° in rotation" (`vision-metrology/book/src/matching/shape-matching.md`) with conditions not recorded in that page; prefer the envelope rows above, or mark "conditions not recorded, needs author".

**Code.** Verified against `vision-metrology/docs/shape-matching.md` and the `.pyi`.

- Rust: `ShapeModelBuilder::new().build(&reference.as_view(), roi, &ShapeModelConfig::default())?`, `ShapeSearchConfig { min_score: 0.6, ..Default::default() }`, `ShapeMatcher::new().find(&scene.as_view(), &model, &cfg)`, `m.score`, `m.position`, `m.angle()`.
- Python: `vm.ShapeModel(image, roi, config)`, `vm.ShapeMatcher().find(image, model)`, or the one-call `vm.find_shape_model(model_image, roi, scene_image, ...)`; `model.save(path)` and `ShapeModel.load(path)` exist.
- Unverified: whether `vm.ShapeMatcher` takes a search config in its constructor; read `.pyi` lines 1570 onward.

**Only you can supply.**

- A real image of a part you inspect, with a taught region and the match overlay. The repo's showcase is a Raspberry Pi Pico board photograph.
- A decision on how to describe the can-end data: it is real but named only as "beverage can ends" in the repo.
- Your view on Steger's measure: the post credits it (Steger, DAGM 2001, cited in the book page). Link the primary source; the repo cites it without a URL.

**Risks.**

- Honest limits stated in the source: the PCB threshold was tuned on the board shown, and "the same settings found no pads in the bearing or trace photos". A reader who copies 0.65 will be misled unless the post says so.
- The Steger measure is the algorithm behind HALCON's `find_shape_model` (ADR-0001). Keep the language factual and avoid benchmark claims against HALCON; the repo has none.
- `shape-matching.md` in the book describes the Atlas-free API; if the matcher gets renamed in a 0.4 release, the code blocks stale.

---

## Post 7. What a calibration library should return besides the numbers

**Target length.** 1600 to 1800 words.

**Proposed frontmatter.**

```yaml
title: "What a calibration library should return besides the numbers"
date: 2027-04-06   # placeholder
summary: "Covariance, per-feature residuals, a verdict and a resumable session: the output side of calibration-rs 1.x, and what changed from 0.18."
tags: ["calibration", "software-design", "uncertainty"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/calibration-rs"]
relatedAlgorithms: ["zhang-planar-calibration", "bundle-adjustment", "pinhole-camera-model", "camera-distortion-models", "tsai-lenz-handeye", "homography"]
difficulty: intermediate
```

**Sources read.** `calibration-rs/README.md`, `calibration-rs/CHANGELOG.md`, `calibration-rs/book/src/introduction.md`, `calibration-rs/book/src/getting_started.md`, `calibration-rs/book/src/uncertainty.md`, `calibration-rs/book/src/uncertainty_limits.md`, `calibration-rs/book/src/quality.md`, `calibration-rs/docs/ROADMAP.md`.

**Opening move.** Proposed: post 01 says the OpenCV calibration toolset "was not good enough for my use cases: not only in accuracy, but also in performance, robustness, and control over the full pipeline". This post answers what "control over the full pipeline" turned into. Author to confirm and name the specific OpenCV behaviour that triggered the rewrite; the repo does not.

**Framing question.** "What should a calibration library return besides the numbers?"

**Sections.**

1. **A result that says how well it is determined.** Every result carries the covariance of what it estimates, the noise level the residuals imply, and the reason when no covariance can be given. Example: on the real images of `kuka_1`, the planar example reports $f_x = 2057.8 \pm 0.8$ px. Interpretation: reprojection error alone cannot tell a well-determined focal length from a poorly determined one with the principal point traded against it. Takeaway: report $\sigma$ with every parameter.
2. **What a sigma means, and what it does not.** First order at the solution, noise-driven, includes errors that differ from view to view. The library measures shared per-view error by leaving one view out at a time: `view_scatter`. An error common to every view, such as a wrong board cell size, still leaves $\sigma$ small and the estimate biased. Takeaway: watch the per-feature residuals for structure.
3. **When the answer is "unavailable".** `rank_deficient` is a statement about the data: the tilt, the principal point and a board translation cannot be separated by the given views. Introduces *unobservable parameters*. Takeaway: a refusal with a reason is a result.
4. **From numbers to a verdict.** `assess` reads any result and returns pass, warn or fail with the checks behind it. Takeaway: a calibration can finish without error and still not be fit to use.
5. **A calibration is a folder.** A dataset manifest describes images, target, topology and pairing; `vcal init` drafts it and `vcal run` calibrates; the detection cache makes a rerun with unchanged parameters a filesystem read. Takeaway: reproducibility is a file format decision.
6. **Seven workflows, one session API.** Planar intrinsics, rig extrinsics, hand-eye, laserline and the joint variants share the same steps, JSON checkpoints and exports. The tilted sensor is a value of the camera model, not a separate workflow. Takeaway: composition beats workflow-per-feature.
7. **What 1.0 froze, and what the study of covariance taught.** SemVer from 1.0.0 on covers the facade, the JSON schemas and the meaning of results. The default for detector-covariance weighting is off because of post 5. Takeaway: a stable meaning of results is the contract that matters.

**Figures.**

- Calibration Studio screenshots of the residual overlays, per-pose panel and uncertainty map: must be generated (the repo's app is `calibration-rs/apps/studio`; no committed screenshot was found in `calibration-rs/book/src/img`, which holds only a favicon).
- A projection-uncertainty heat map over the image (16 by 12 grid): must be generated with the `capture_planning` or `planar_real` example.
- A sketch of the crate layering from `calibration-rs/book/src/architecture.md`: check whether a diagram file exists; otherwise generate.

**Interactive element.** Link to the book (`https://vitalyvorobyev.github.io/calibration-rs/book/`, from the README). The Studio runs in a browser through `calibration-studio-server` but there is no hosted instance mentioned in the README, so do not promise one. No new illustration is proposed.

**Numbers.**

- `fx = 2057.8 ± 0.8 px` (`calibration-rs/book/src/uncertainty.md`): "On the real images of `data/kuka_1`, the `planar_real` example reports". Conditions beyond that sentence are not stated.
- Sigma validation (`uncertainty.md`): "a few hundred noise realizations each. The predicted σ matched the empirical scatter within 10 % on clean data, and within 20 % with 5 % of the corners displaced by 10–30 px under Huber or Cauchy." Scenes: single cameras, a stereo rig, an eye-in-hand camera, a laserline device.
- View scatter (`uncertainty.md`): "On the public real-image entries it is 2.8 to 4.9, and 37 for the joint three-camera `ds8` rig."
- Release facts (`CHANGELOG.md`): 1.0.0 on 2026-12-08 "after four release candidates, with no API change from the last of them" (`calibration-rs/docs/ROADMAP.md`); 1.1.0 on 2026-12-10; MSRV 1.93.
- The book states "on real images expect under 2 % error on the intrinsics and under 1 px mean reprojection error" (`getting_started.md`) with no conditions; do not quote it.

**Code.** Verified against `calibration-rs/book/src/getting_started.md` and `calibration-rs/crates/vision-calibration-py/README.md`.

- Rust: `CalibrationSession::<PlanarIntrinsicsProblem>::new()`, `session.set_input(dataset)?`, `step_init(&mut session, None)?`, `step_optimize(&mut session, None)?`, `session.export()?`; for real images `DatasetRun::from_manifest(...)?.cache_dir(".detections").calibrate()?`, `export.parameter_uncertainty()`, `assess(export, &[image_size], &QualityThresholds::default())?`.
- Python: `vc.PlanarIntrinsicsInput(views=views)`, `vc.planar_intrinsics.run_calibration(dataset)`, `result.camera.intrinsics`, `result.mean_reproj_error`, `vc.assess(result, vc.QualityThresholds(expected_feature_noise_px=0.2), image_sizes=[(1280, 1024)])`.

**Only you can supply.**

- The personal story: what in OpenCV's calibration output made you start this library. The repo has no such statement.
- Which workflow you use most (tilted-optics rig, hand-eye, laser head) so the post leads with it. The README lists seven.
- Screenshots of Calibration Studio on a calibration you can show publicly.
- A decision: write this post as a tour of the output side, or as a review of "the first stable release" with a migration angle. The CHANGELOG supports both; the first suits the blog better.

**Risks.**

- The library is at 1.1.0 with an `[Unreleased]` section; the post's date must match a release, and API names must be rechecked.
- The statement "every result carries its covariance, checked by Monte-Carlo and real split-half scatter" is in `calibration-rs/docs/ROADMAP.md` as an exit criterion; the study in post 5 found real-data honesty `r` 4.9 to 26. The post must reconcile the two (the covariance is honest for noise; real error is not only noise).

---

## Post 8. Choosing a visual servoing law when the calibration is wrong

**Target length.** 1800 to 2000 words.

**Proposed frontmatter.**

```yaml
title: "Choosing a visual servoing law when the calibration is wrong"
date: 2027-04-20   # placeholder
summary: "Look-then-move, PBVS, IBVS and a hybrid 2.5D law, compared by Monte Carlo on one pose-reach task under noise, a wrong hand-eye transform, large start rotations and delay."
tags: ["robotics", "visual-servoing", "benchmarks"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/vision-guidance"]
demoLinks: ["https://vitalyvorobyev.github.io/vision-guidance/"]
relatedAlgorithms: ["homography", "pose-estimation", "pinhole-camera-model", "tsai-lenz-handeye", "daniilidis-dual-quaternion-handeye"]
difficulty: advanced
```

There is no Atlas page for visual servoing. The post could be the source for one.

**Sources read.** `vision-guidance/docs/EXPERIMENTS.md`, `vision-guidance/book/src/ch05-visual-servoing.md`, `vision-guidance/docs/OPEN-PROBLEMS.md`, `vision-guidance/README.md`.

**Opening move.** Proposed, grounded in the README ("a simulation-first research platform for industrial visual robot guidance"): a camera on a robot arm must reach a pose relative to a part it has just found, and every guidance law has a failure the others do not. The situation: a hand-eye calibration that is 3 mm off along the optical axis. Author to confirm; vision-guidance is at version 0.1.0 and all measurements are simulation.

**Framing question.** "Which guidance law should drive the robot when the calibration is imperfect?"

**Sections.**

1. **The task and the shape of every law.** Pose reach: bring the camera to a pose relative to a part. Each law defines an error $\mathbf e$ that is zero at the goal and commands a velocity so that $\dot{\mathbf e}=-\lambda\mathbf e$. They differ in what the error is made of. Takeaway: that one choice decides almost everything about behaviour.
2. **Four laws in one table.** Look-then-move (3D, one image), PBVS (3D, every image), IBVS (image), hybrid 2.5D (image plus 3D rotation). A law that works in 3D needs the calibration for reconstruction; a law that works in the image does not, and its path in space is a by-product. Takeaway: the table says what each needs.
3. **The experiment, honestly specified.** Part pose uniform within plus or minus 30 mm and 30 degrees; start pose drawn from a box; success is within 1.0 mm and 0.5 degrees after 5 s; trial $k$ uses seed $1000+k$ for every law. Introduces *evidence tier* (A analytical, B synthetic image). Takeaway: every number states its tier, seed and N.
4. **Noise: image-based laws are noise-limited.** At 0.15 px pixel noise unfiltered IBVS hovers near 0.9 mm and fails the 1 mm tolerance in 88 of 200 trials, because six corners constrain the combination of tilt and compensating translation only through second-order terms. PBVS has three degrees of freedom and is immune. Takeaway: a pose filter gives the image-based laws the same constraint.
5. **A wrong hand-eye transform: the central result.** The true camera is displaced by (2.0, −1.5, 3.0) mm and rotated 1.0 degree about the optical axis from the assumed transform. PBVS ends 3.000 mm from the goal in every trial; IBVS and the hybrid law succeed in every trial; with the filter both fail at 3.000 mm. Interpretation: the lateral error cancels in closed loop, the axial component does not. Takeaway: the pose filter trades noise robustness for calibration robustness.
6. **Large rotations and the camera retreat.** With start rotations up to 170 degrees, IBVS backs the camera away by 135 mm on a 90 degree case and fails beyond about 130 degrees; PBVS loses the part from view; the filtered hybrid law succeeds 200/200. Takeaway: no law wins every row.
7. **Delay, and a limit that is configuration.** At about 118 ms every law succeeds; the failure of IBVS at 240 ms comes from the 0.25 s staleness threshold interacting with the frame period, not from instability. Takeaway: check the safety monitor before blaming the control law. Deferral: learned perception and real hardware are listed as open problems, and none of this is measured on a real robot.

**Figures.**

- Success rate by start rotation (basin): exists, `vision-guidance/book/src/figures/basin.svg`.
- Camera retreat, stand-off error against time: exists, `vision-guidance/book/src/figures/retreat.svg`.
- Interaction matrix and other chapter figures: `vision-guidance/book/src/figures/interaction.svg`, `vision-guidance/book/src/figures/loop.svg`, `vision-guidance/book/src/figures/frames.svg`.
- Studio hero and run clips (`vision-guidance/docs/media/hero.webp`, `e4.webp`, `g1.webp`): check licence and that they are marked as simulated (tier B), as the README does.
- A summary matrix of the four laws against the five conditions: must be generated from the chapter's summary table.

**Interactive element.** The book has a live demo of the four laws on one situation (`vision-guidance/book/src/demos/guidance-laws.js`, built to WebAssembly by `vision-guidance/book/build-demos.sh`), reached through the book chapter 5. Link it via `demoLinks` (`https://vitalyvorobyev.github.io/vision-guidance/`). Embedding it in the post would need a new illustration port, since `scripts/remark-vv-embeds.ts` supports only two. The chapter lists five "things to try" that map one-to-one onto sections 4 to 7.

**Numbers.** All from `vision-guidance/book/src/ch05-visual-servoing.md`. Success: "at the end of the run (5 s) the true camera is within **1.0 mm and 0.5°** of the true goal". "Trial $k$ uses seed $1000 + k$ for every law".

- Result 1, independent pixel noise (tier A, N = 200, "exact projections of the six corners with independent 0.15 px noise on every coordinate; perfect calibration, no delay"): look-then-move 200/200, position error p50 / p95 0.045 / 0.094 mm; PBVS 200/200, 0.009 / 0.018; IBVS 112/200, 0.900 / 1.842; IBVS + filter 200/200, 0.009 / 0.018; hybrid 2.5D 66/200, 1.258 / 2.541; hybrid + filter 200/200, 0.009 / 0.018.
- Result 3, wrong hand-eye (tier B, N = 50, "the true camera is displaced by (2.0, −1.5, 3.0) mm and rotated by 1.0° about the optical axis relative to the assumed hand-eye transform"): look-then-move 0/50, 3.095 / 3.277 mm; PBVS 0/50, 3.000 / 3.001; IBVS 50/50, 0.338 / 0.344; IBVS + filter 0/50, 3.000 / 3.001; hybrid 50/50, 0.338 / 0.344; hybrid + filter 0/50, 3.000 / 3.001.
- Result 4, wide start (tier A, N = 200; "±60 mm lateral, −40 to +120 mm along the axis, ±170° about the optical axis and ±12° tilt; runs last 8 s"): success look-then-move 200/200, PBVS 184/200, PBVS + filter 192/200, IBVS 101/200, IBVS + filter 170/200, hybrid 65/200, hybrid + filter 200/200. Camera retreat, seed 1004: IBVS + filter largest stand-off error "134.8 mm at 0.72 s", path length 258.6 mm, against 43.6 mm for the hybrid law and 30.9 mm for PBVS.
- Result 5, delay (tier B, N = 50, "about 118 ± 20 ms"): every law succeeds 50/50. Probe on one seed (`g1_pose_reach_nominal`, seed 702): 160 ms success with 0.329 mm; 240 ms fails 47.7 mm from the goal; 320 ms latched stop after 0.5 s. "Of 500 steps, 233 are tracking and 267 are holds." The source says "This probe covers one seed and one scenario."
- Tier B clean images (result 2): "Every law succeeds in 50/50 trials" with final errors 0.019–0.027 mm for pose-based laws and 0.333 mm for unfiltered IBVS and hybrid.
- Reproduction command from the chapter: `vg-cli pose-reach-mc g1_pose_reach_reference --trials 200`.

**Code.** The repository has a Rust CLI (`vg-cli`), a Studio and WebAssembly demos, and no Python package was found. Show commands, not library snippets:

- `vg-cli run g1_pose_reach_calib_mismatch --law pbvs` and `--law ibvs`, `vg-cli pose-reach-mc <scenario> --trials 200`, `vg-cli run g1_pose_reach_wide_start --seed 1004 --law ibvs --estimator` (all quoted in the chapter).
- The Rust-then-Python code block of the house style does not fit this post; say so and use shell blocks. Confirm with the author.

**Only you can supply.**

- A decision on whether to publish this at all before any real-robot measurement exists. The README is explicit: "No real image, no closed-loop run on physically rendered images, no hardware and no embedded device yet."
- The reason you built the platform (the repo says "industrial visual robot guidance"; the personal story is yours).
- Whether to name the robot (a simulated UR5e) and the cell; the README names both.
- An opinion on the pose filter result: it exchanges noise robustness for calibration robustness, which is a design position you may want to state.

**Risks.**

- Everything is simulation (tier A and B). A reader may take the 3.000 mm result as a statement about real arms. State the tier in the first paragraph.
- The tier A noise model is "pessimistic about feature noise (independent, unfiltered)" and tier B "optimistic (a single clean outline)", the chapter says so itself. Reproduce that caution.
- The repository is at 0.1.0; scenario names and CLI flags may change.

---

## Post 9. Finding rings by voting: FRST, RSD and making them fast

**Target length.** 1500 to 1700 words.

**Proposed frontmatter.**

```yaml
title: "Finding rings by voting"
date: 2027-05-04   # placeholder
summary: "Fast radial symmetry voting from a gradient field, the cheaper magnitude-only variant, and what actually made the voting fast in radsym 0.5."
tags: ["feature-detection", "voting", "performance"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/radsym", "https://github.com/VitalyVorobyev/ringgrid"]
demoLinks: ["https://vitalyvorobyev.github.io/radsym/demo/"]
relatedAlgorithms: ["loy-fast-radial-symmetry", "ni-generalized-fast-radial-symmetry", "image-gradient", "non-maximum-suppression"]
difficulty: intermediate
```

The demo URL is inferred from `radsym/.github/workflows/docs.yml`, which says it deploys "the WASM demo at /demo/" under the site root, and from `radsym/docs/development/voting-performance.md`, which names the performance page as `https://VitalyVorobyev.github.io/radsym/performance/`. Verify before use. Barnes et al. (RSD) has no Atlas page.

**Sources read.** `radsym/book/src/algorithms/frst.md`, `radsym/book/src/algorithms/rsd.md`, `radsym/docs/development/voting-performance.md`, `radsym/docs/development/performance.md`, `radsym/CHANGELOG.md`, `radsym/README.md`, `radsym/.github/pages/performance/data.json`, `radsym/docs/ringgrid-proposals.md`.

**Opening move.** Proposed: ringgrid (post 2) needs a proposal stage that finds ring centres in an image without knowing the marker's size exactly. radsym is that stage, and ringgrid depends on it (`ringgrid/Cargo.toml` pins `radsym = 0.5`). The situation: adaptive detection runs the voting several times over the same gradient with overlapping radius ranges. Author to confirm.

**Framing question.** "How can a ring's centre be found by voting without a three-dimensional Hough accumulator, and how fast can that voting go?"

**Sections.**

1. **The Hough cost.** A circle Hough transform accumulates in $(x,y,r)$, which scales poorly with image size and radius range. FRST uses gradient orientation so that each pixel votes for one location per radius. Takeaway: the gradient direction removes a dimension.
2. **Affected pixels.** For radius $n$, pixel $p$ votes at $p_{+}=p+\mathrm{round}(\hat{\mathbf g}(p)\,n)$ and $p_{-}=p-\mathrm{round}(\hat{\mathbf g}(p)\,n)$. Introduces *affected pixel* and polarity modes (bright, dark, both). Takeaway: the sign of the gradient says whether the centre is brighter or darker.
3. **Two accumulators and a strictness exponent.** The orientation projection $O_n$ counts votes with sign and the magnitude projection $M_n$ sums gradient magnitude. The contribution is $F_n=|\tilde O_n|^{\alpha}\,\tilde M_n$ after normalisation, with $\alpha=2$ by default. Interpretation: orientation-inconsistent votes are suppressed quadratically, so strong random gradients do not pile up into a false centre. Takeaway: $\alpha$ trades selectivity against response on imperfect targets.
4. **RSD: drop the orientation accumulator.** Barnes and colleagues' variant keeps only $M_n$. It cannot tell coherent convergence from strong random gradients, which is the price of speed. Takeaway: use RSD for a coarse proposal stage that a discriminative refinement will filter anyway.
5. **Where the time goes.** Voting is 67 to 76 percent of end-to-end `detect_circles` time. The voting is bandwidth-bound, not compute-bound; the larger win came from a cache-blocked box blur, about 7 times faster alone, with bit-identical output. Takeaway: count passes over large arrays before counting arithmetic.
6. **Parallel and deterministic.** In 0.5.0 the fused pass votes fixed row partitions that depend only on the largest radius, so output is bit-identical for any thread count, with `rayon` on or off. Several radius bands over one gradient are voted in one call, `rsd_response_fused_bands`, with each distinct radius voted once. Takeaway: determinism is a design constraint that costs about 3.5 percent single-threaded here.
7. **When not to use the fast path.** The fused variant drops the orientation term. On clean synthetic disks peaks agree; on real cluttered images they do not. Takeaway: speed that changes the answer needs a validation on your own imagery.

**Figures.**

- Heatmap and detection overlays on the ringgrid sample: the demo sample `radsym/demo/samples/ringgrid.png` and `radsym/demo/samples/dense-field.png` can be the input; the overlay must be generated with the radsym diagnostics module or by screenshotting the deployed demo.
- Voting geometry (a gradient vector, $p_+$ and $p_-$ at radius $n$): must be generated.
- Stage breakdown bars from the performance page: the page has `radsym/.github/pages/performance/img/ringgrid.png` and others; the chart itself is rendered from `data.json`, so it must be re-rendered if the data are refreshed.

**Interactive element.** Link to radsym's deployed demo (URL inferred, see above): the demo switches between FRST, FRST fused, RSD and RSD fused and exposes the configuration. No new illustration is needed.

**Numbers.**

- Version 0.5.0 performance (`radsym/CHANGELOG.md`). Conditions as stated: "`ringgrid_proposal_bench` / `ringgrid_consumer`, a 720×540 ring-grid capture, Scharr gradient, threshold 5 % of the peak magnitude, both polarities, `unsafe-opt`; 12-core Apple Silicon, other load present (median of criterion runs; 0.4.4 and 0.5.0 interleaved)". Columns 0.4.4, 0.5.0 no `rayon`, 0.5.0 `rayon` 1 thread, 0.5.0 `rayon` 12 threads:
  - `rsd_response_fused`, radii 4..=42: 11.6 ms, 12.0 ms, 11.9 ms, 3.3 ms
  - 16 adaptive bands (1052 radii, 141 distinct), one `rsd_response_fused` each: 282 ms, 287 ms, 285 ms, 78 ms
  - the same 16 bands, `rsd_response_fused_bands`: not available, 74 ms, 74 ms, 14 ms
  - "The source-row partitions cost the sequential fused pass ~3.5 % (11.27 → 11.66 ms in a dedicated interleaved run) for the parallel speedup."
- Where the time goes (`voting-performance.md`; "single-thread on an Apple M4 Pro"): voting is "**67–76 %** of end-to-end `detect_circles` (e.g. synthetic-1024: 25.7 ms of 38.4 ms; surface-hole 2048×1536: 137.3 ms of 180.8 ms)"; the 0.4.1 cache-blocked blur rewrite "cut the dominant per-radius Gaussian blur cost by roughly 7×"; fused voting "~2.4–2.6× faster than serial unfused". The document itself marks its rayon table (serial 13.96 ms, rayon 4.26 ms, 3.3× on a ringgrid 720×540 image; 501 ms and 123 ms, 4.1× on a 2048×1536 image) as predating 0.4.1 and "not re-measured"; do not quote that table as current.
- Fused against unfused disagreement on real images (pre-0.4.1 speedups, "unaffected" by the blur change): "3 / 60 (max displacement 97 px)" of fused proposals land within 2 px of unfused on the ringgrid image; "0 / 10 (max 125 px)" on surf1.
- Cross-check against the published performance data (`radsym/.github/pages/performance/data.json`, `meta`: "Apple M4 Pro", rustc 1.95.0, `git_sha` a2646e4, `git_dirty` true, generated 2026-07-05, 50 repeats, single thread): synthetic disk 1024 end-to-end 63.594 ms, against 38.4 ms in `voting-performance.md` for what the document calls synthetic-1024. The two disagree, probably because the data file predates the 0.4.1 blur rewrite. Re-run `radsym/crates/radsym/examples/perf_export.rs` before quoting any end-to-end number.
- The claim "roughly a **2x wall-clock speedup**" for RSD over FRST in `radsym/book/src/algorithms/rsd.md` is not supported by the same data file: unfused FRST 35.194 ms against unfused RSD 30.672 ms at 1024, and fused FRST 13.857 ms against fused RSD 13.97 ms. The speedup comes from the fused variants, not from dropping the orientation term. Treat the 2x claim as unverified until the benchmark is re-run.

**Code.** Verified against `radsym/README.md`, `radsym/book/src/algorithms/frst.md`, `rsd.md` and `radsym/crates/radsym-py/examples/detect_ringgrid_frst.py`.

- Rust: `ImageView::from_slice(&data, size, size)`, `sobel_gradient(&image)`, `FrstConfig::default()` with `config.radii = vec![9, 10, 11]`, `frst_response(&gradient, &config)`, `NmsConfig::default()`, `extract_proposals(&response, &nms, Polarity::Bright)`; one call `detect_circles(&image, &DetectCirclesConfig::for_radii([9, 10, 11]).polarity(Polarity::Bright).radius_hint(10.0).min_score(0.2))`. Bands: `RsdBand::new((4..=27).collect(), 0.5)`, `RsdBandsConfig::new(bands, gradient_threshold, Polarity::Both)`, `rsd_response_fused_bands(&gradient, &config)`.
- Python: `radsym.sobel_gradient(image)`, `radsym.FrstConfig(...)`, `radsym.frst_response(gradient, config)`, `radsym.extract_proposals(...)`, `radsym.rsd_response_fused(gradient, config)` (from the example scripts); `radsym.detect_circles` is implemented in `radsym/crates/radsym-py/src/lib.rs` but its Python signature was not read.

**Only you can supply.**

- A fresh run of `perf_export` on the 0.5.0 tree, plus the settled number for RSD against FRST. Without it the post cannot say how much speed RSD buys.
- The ring-grid image you want as the hero figure (the repo has `ringgrid.png` as a demo sample).
- A decision on scope: this post stays at proposals and voting, and leaves score, refinement and ellipse fitting to a later post.

**Risks.**

- The unverified RSD 2x claim above. The post should not repeat it.
- `voting-performance.md` was written against 0.4.x and is partly stale; trust the CHANGELOG for 0.5.0 numbers.
- Loy and Zelinsky's paper appears as "2002" in the README module table and "2003, IEEE TPAMI 25(8)" in the book's reference; the reference is the 2003 journal paper. Check the year in `content/algorithms/loy-fast-radial-symmetry.md` and use that one.

---

## Post 10. Which target to print, and what to show on a screen instead

**Target length.** 1500 to 1700 words.

**Proposed frontmatter.**

```yaml
title: "Which calibration target, and when to use a screen"
date: 2027-05-18   # placeholder
summary: "Corner identity and blur tolerance decide the choice between chessboard, ChArUco, PuzzleBoard and ring grids, and a grayscale display can serve as a target if the pixel grid is respected."
tags: ["calibration-targets", "feature-detection", "calibration"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/calib-targets-rs", "https://github.com/VitalyVorobyev/ringgrid"]
demoLinks: ["https://vitalyvorobyev.github.io/calib-targets-rs/book/playground.html"]
relatedAlgorithms: ["puzzleboard", "chessboard-x-corner-detection", "zhang-planar-calibration", "pyramidal-blur-aware-xcorner"]
relatedDemos: []
difficulty: beginner
```

The `demoLinks` URL is built from the book base URL in `calib-targets-rs/README.md` and the page `calib-targets-rs/book/src/playground.md`; verify it resolves. The site also has its own target generator at `/tools/target-generator` with a screen mode (`src/components/targetgen/renderScreenViaWasm.ts`, `screenTarget.test.ts`); link it from the body, not from frontmatter.

**Sources read.** `calib-targets-rs/book/src/howto_choose_target.md`, `calib-targets-rs/book/src/tutorial_screen_target.md`, `calib-targets-rs/crates/calib-targets-print/src/screen.rs`, `ringgrid/book/src/screen-targets.md`, `calibration-rs/docs/notes/display-targets.md`.

**Opening move.** Proposed: the author photographs targets on grayscale e-reader displays so that a tilted-sensor rig can be calibrated with a flat target of exactly known geometry that never needs printing or mounting. The situation is a six-camera rig and a display on a robot (the display-targets note describes "targets drawn on whole display pixels"; private data). Author to confirm and decide how much to say.

**Framing question.** "Which target should one print, and when should a screen be the target?"

**Sections.**

1. **The decision in one paragraph.** One camera, board fully visible, nothing else: a chessboard. Otherwise corner identity decides. Takeaway: identity is what lets a partial view be useful.
2. **What corner identity buys.** Without IDs a detection is a set of corners in some order, so the whole board must be visible. With IDs every corner carries an absolute identity and orientation is never ambiguous. Takeaway: choose the identified family by how the identity is encoded.
3. **How the identity is encoded drives the resolution needed.** ChArUco: one marker per white square, so a marker needs enough pixels to resolve its bit grid. PuzzleBoard: one bit per edge, a dot a third of a square across. Marker board: three circles to break symmetry. Takeaway: a bit that costs a dot, not a marker grid, survives lower resolution; link to the PuzzleBoard post for the decode.
4. **Under blur.** A table of correctly labelled fraction of 63 inner corners against blur sigma as a fraction of the square, from synthetic renders, for four families. Interpretation: the feature carrying the code is small compared with the square, so it is the first thing blur erases. Takeaway: if the board will be out of focus (shallow depth of field, tilted sensor, motion), the family choice changes.
5. **A screen is a pixel grid.** Showing the print PNG at native resolution gives a binary display raster with half a pixel of offset. Two designs exist: align the pattern to whole display pixels with an integer square pitch (calib-targets) or draw grey levels at every edge by area coverage with fractional marker positions (ringgrid). Introduces *realised geometry*. Takeaway: the realised square size is not the requested one, so the detector must be given the realised value; the tutorial's example fits 142 px, or 12.07 mm, against a requested 12 mm.
6. **What the display adds to the error.** In simulation, with area-coverage grey output at 16 or more levels the display adds nothing measurable; a binary display adds 4 to 7 micrometres at an e-reader's pitch. Takeaway: show grey levels 1:1, with no scaling, fit-to-screen, dithering or thresholding, and photograph the screen to check the viewer.
7. **Choosing the size.** Square size is set by camera pixels at your working distance, board extent by the fraction of the frame it must fill across your poses. Deferral: the pixel-level display effects on a tilted rig are left to post 11.

**Figures.**

- Detection overlays per family: exist, `calib-targets-rs/book/src/img/chessboard_detection_mid_overlay.png`, `calib-targets-rs/book/src/img/charuco_detect_report_small2_overlay.png`, `calib-targets-rs/book/src/img/puzzleboard_detect_overlay.png`, `calib-targets-rs/book/src/img/marker_detect_report_crop_overlay.png`.
- The four target families side by side: partly exists as `ringgrid/book/src/assets/targets.png` (ring grids only); the four square-grid families must be generated with `calib-targets gen`.
- Correct-label fraction against blur, four families: must be generated from the howto table.
- A macro photograph of a screen target showing the viewer preserved the grey levels, versus a scaled one: must be shot by the author.

**Interactive element.** Existing: the site's own target generator at `/tools/target-generator` (Screen mode fits a target to a panel and downloads the PNG and calibration JSON; `src/components/targetgen/` implements it), and the calib-targets playground. A new illustration is not proposed; a link to the generator is the interactive element, and it needs no new code.

**Numbers.**

- Blur table (`calib-targets-rs/book/src/howto_choose_target.md`): "fraction of a board's 63 inner corners delivered with the correct label, against the blur σ as a fraction of the square size". Conditions as stated: "synthetic renders (the accuracy suite's renderer): a Gaussian lens blur convolved with the pixel's area (σ is the total), squares of 24 and 32 px, rotated 8° and 30°, with and without a 30° perspective tilt, sensor noise 1 and 4 gray levels, default parameters; each entry pools 8 renders. No render delivered a wrong label." At sigma over cell 0.05, 0.1, 0.15, 0.2, 0.25, 0.3: Chessboard 24 px 1.00, 1.00, 1.00, 1.00, 1.00, 0.99; Chessboard 32 px 1.00, 1.00, 1.00, 1.00, 0.99, 0.75; ChArUco 24 px 0.88, 0, 0, 0, 0, 0; ChArUco 32 px 1.00, 0.52, 0, 0, 0, 0; PuzzleBoard 24 px and 32 px 1.00, 1.00, 1.00, 0.62, 0, 0; Marker board 24 px and 32 px 1.00, 1.00, 0, 0, 0, 0. The text adds: PuzzleBoard "decodes fully up to 0.15 — two to three times the blur ChArUco tolerates at the same square size — partly at 0.2 (where about half of the delivered corners lie more than 1 px from the truth), and not at 0.25."
- Display simulation (`ringgrid/book/src/screen-targets.md`): "a coded hex marker with a 1.15 mm code band at 34 camera px per marker, blur 0.8 camera px, display pitch 0.4 and 0.6 camera px". Rows: print (reference) projective RMS 0.117 px, photometric RMS 0.007 px, per-marker repeatable error 0.003 px; 16 grey levels, area coverage 0.121 / 0.124, 0.007 / 0.007, 0.002 / 0.002 px; binary 0.120 / 0.131, 0.010 / 0.019, 0.008 / 0.018 px (2.5 / 5.7 µm). Also: "marker-to-marker error equals print (0.5–1.3 µm) from about 30 display px per marker up; 4 levels stay within 2.6 µm. A binary display adds 4–7 µm at an e-reader's pitch and needs 140–200 display px per marker to come within 2 µm." "Snapping marker centres to whole display pixels costs 63 µm." The source says: "The simulation does not model e-ink pixel gaps, the panel's grey response, glare or what the reader software does to the image."
- Worked example (`ringgrid/book/src/screen-targets.md`): 825 × 1200 px e-reader at 150 ppi, pixel pitch 0.16933333333333334 mm, marker diameter 10.752 mm: "152 markers (16 rows, up to 10 columns)", "code band 2.65 display px wide".
- calib-targets worked example (`tutorial_screen_target.md`): 1200 × 1600 display, pitch 0.085 mm, 5 by 7 ChArUco, 12 mm squares requested: "fits a 142 px square pitch, or 12.07 mm"; marker occupies 108 px.
- Real-capture behaviour of display targets (`calibration-rs/docs/notes/display-targets.md`): private rigs, aggregate numbers only; this post should not quote them. The note marks earlier captures as "superseded" because the ring-grid target "was declared at the wrong metric scale (its true pitch is 0.57 of the declared one)". That is an instructive failure for a "check the realised geometry" paragraph, and the author decides whether to tell it.

**Code.** Verified against `calib-targets-rs/book/src/tutorial_screen_target.md`, `calib-targets-rs/crates/calib-targets-print/src/screen.rs`, `ringgrid/book/src/screen-targets.md`, `calib-targets-rs/crates/calib-targets-py/python/calib_targets/_core.pyi`.

- Rust (calib-targets): `ScreenTargetOptions::new(width_px, height_px, pixel_pitch_mm).with_margin_px(20)`, `render_screen_target(&target, &screen)?` (from `calib_targets_print`). The chessboard detection snippet from post 02 of the site applies to the detection half.
- CLI: `calib-targets gen-screen charuco --rows 5 --cols 7 --square-size-mm 12 --marker-size-rel 0.75 --dictionary DICT_4X4_50 --width-px 1200 --height-px 1600 --pixel-pitch-mm 0.085 --margin-px 20 --out-stem reader-board`.
- Python: `calib_targets.render_screen_target(target, screen)` exists in the `.pyi`; its argument types are `Any` there, so read `tutorial_screen_target.md` for the call shape.
- Ringgrid: `ringgrid gen-screen hex_coded.toml --width-px 825 --height-px 1200 --pixel-pitch-mm 0.16933333333333334 --marker-diameter-mm 10.752 --out out/inkpad-lite`; Python `ringgrid.TargetLayout.default_hex().render_fitted_screen_target({...})`.

**Only you can supply.**

- A decision between two framings: a decision guide (the howto table plus blur) with the screen as a short coda, or two parts of equal weight. The repo supports the first better; the second needs real display photographs.
- Photographs: a displayed target in the lab, and a viewer scaling failure.
- Whether to mention the superseded capture and its wrong metric scale.
- Which families you recommend, and why; the howto gives a decision, the blog should give the opinion.

**Risks.**

- The blur table is from the accuracy-suite renderer, not real photographs. Say so in the sentence introducing it.
- The howto's PuzzleBoard row overlaps the PuzzleBoard post. Keep the PuzzleBoard discussion to the table and a link, and check the draft on the other branch before finalising, without touching it.
- calib-targets is at 0.18.0 and the screen API is new (the tutorial requires `calib-targets>=0.16.2`); recheck the CLI flags.

---

## Post 11. What a tilted sensor does to a calibration

**Target length.** 1700 to 1900 words.

**Proposed frontmatter.**

```yaml
title: "What a tilted sensor does to a calibration"
date: 2027-06-01   # placeholder
summary: "Why the Scheimpflug tilt is invisible without lens distortion, how it appears as a decentring of the distortion, and what blur can add as an independent check."
tags: ["calibration", "camera-model", "tilted-optics"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/calibration-rs"]
relatedAlgorithms: ["kumar-generalized-rac", "camera-distortion-models", "pinhole-camera-model", "zhang-planar-calibration", "kannala-brandt-model"]
difficulty: advanced
```

**Sources read.** `calibration-rs/docs/notes/scheimpflug.md`, `calibration-rs/docs/notes/tilt-from-focus.md`, `calibration-rs/docs/notes/scheimpflug-literature.md` (headings only), `calibration-rs/book/src/uncertainty_limits.md`, `calibration-rs/crates/vision-calibration-py/README.md`.

**Opening move.** Proposed: post 01 says the author works with "tilted optics". The situation is a rig of tilted-sensor cameras whose calibration returns a tilt that moves with the distortion model chosen. The note's central statement turns that experience into an argument: the tilt is the offset between two centres that a calibration can only separate through the distortion. Author to confirm.

**Framing question.** "What does the sensor tilt of a Scheimpflug camera do to the image that a calibration can actually observe?"

**Sections.**

1. **The model.** $\text{pixel}=K(\text{sensor}(\text{distortion}(\text{projection}(\text{dir}))))$, with an OpenCV-compatible tilt homography $H(\tau)=P_z(R)\,R(\tau)$ and $R=R_y(\tau_y)R_x(\tau_x)$. Multiplying out gives $K\,H(\tau)=K'(\tau)\,R(\tau)$. Introduces *the plain pinhole $K'$*. Interpretation: a tilted pinhole is a rotated plain pinhole. Takeaway: the tilt alone changes nothing a pinhole can see.
2. **Without distortion the tilt is a gauge.** With no distortion $R$ commutes into every view pose, so a tilt is undone by a common pose rotation and a change of $K$. The Fisher information is singular. Takeaway: the library refuses such a configuration before solving.
3. **With distortion, the tilt is a decentring.** In the sensor frame the distortion is centred at $a=(-\tan\tau_y,\tan\tau_x)$. To first order a radial distortion decentred by $a$ adds Brown's tangential term, so $p_1\approx -k_1\tan\tau_x$ and $p_2\approx k_1\tan\tau_y$. Interpretation: the tilt is the offset between the distortion centre $c$ and the projective principal point $c'$, divided by $f$. Takeaway: a tangential term absorbs 90 to 98 percent of the tilt's signal at a 30 degree field.
4. **What the numbers say.** A table of noise-free fits with the tilt held at zero shows the residual RMS with $p$ held, $p$ free and the thin-prism terms free. Interpretation: when the field is narrow or the distortion weak, $\sigma$ of the tilt grows as $1/(f\,|k_1|\,r^2)$. Takeaway: you need distortion and field to see the tilt.
5. **Identifiability shows in the covariance.** `rank_deficient` names `tilt_y`, `cx` and the board translations as unobservable together when the views do not separate them. Takeaway: the covariance of post 7 tells you this before you trust the number.
6. **Blur as an independent check.** Blur is tied to the lens axis, not the sensor. With plane of sharp focus $\pi\cdot X=1$ the blur follows $\sigma^2=\sigma_0^2+\kappa^2\,(1/z-\pi\cdot(x,y,1))^2$, $\kappa=D f'/4$. On exact synthetic thick-lens optics the tilt returns within a few hundredths of a degree. On two real six-camera rigs the tilt direction differs per unit by up to 14 degrees from the distortion route. Takeaway: use blur as a check, not a prior and not a replacement.
7. **What stays open.** The tilt bias on real data is unresolved: refitting with a defocus law closes only 13 to 51 percent of the gap. Deferral with a promise: a later post on the displayed-target centre shift (post 2's last section). Takeaway: state the unsolved part next to the derived part.

**Figures.**

- Tilted-sensor geometry: lens axis, sensor normal, plane of sharp focus: must be generated.
- The distortion centre and principal point offset (a distorted grid with tilt and the same grid with the best fit $p_1$): must be generated.
- Residual RMS against HFOV and distortion from the analytic table: must be generated.
- Synthetic recovery of the tilt against settings: must be generated from the `tilt-from-focus.md` table; do not use private-rig figures.
- Real photographs: none in the repo for this post.

**Interactive element.** Proposed new illustration `tilt-decentring`: sliders for $\tau_x$, $k_1$ and field of view; the reader sees the distorted grid, the fitted tangential term $p_1$ and the remaining RMS, and can verify $p_1\approx -k_1\tan\tau_x$ numerically. It needs a component, an entry in `scripts/remark-vv-embeds.ts`, and a small least-squares fit in the browser. If that cost is too high, the post goes without an interactive element.

**Numbers.** From `calibration-rs/docs/notes/scheimpflug.md` and `tilt-from-focus.md`. The harnesses are "archived at the git tag `archive/studies-2026-12`" and are not on main; every harness number depends on checking that tag out.

- Analytic verification (`scheimpflug.md`, section "First order: the tilt is the offset of the distortion centre"; "noise-free tilted data fitted with the tilt held at zero"; `--parts analytic`). Columns HFOV, corner distortion, tilt, RMS with $p$ held, RMS with $p$ free, RMS with $s$ free, `p1` fitted over predicted:

| HFOV | corner distortion | tilt | RMS, `p` held | RMS, `p` free | RMS, `s` free | `p1` fitted / predicted |
|---|---|---|---:|---:|---:|---:|
| 30° | −0.02 | 1° | 0.062 px | 0.0014 px | 0.0034 px | 1.01 |
| 30° | −0.10 | 5° | 0.45 | 0.049 | 0.16 | 1.04 |
| 60° | −0.10 | 5° | 0.98 | 0.11 | 0.26 | 1.08 |
| 90° | −0.10 | 20° | 1.5 | 0.82 | 0.97 | 1.14 |

  "The tangential term takes 90–98 % of the tilt's signal at a 30° field and 60 % at 90°."
- Synthetic focus route (`tilt-from-focus.md`, baseline cell): exact paraxial thick lens, 720×540, $f'$ = 1145 px, tilt −5.16°, F = 6 mm, f/1.22, focus 0.23 m, 20 views of a 14×15 ring grid at 0.17–0.33 m, ±0.45 rad, base blur 0.72 px, 40 draws per cell. Result: $\tau_x$ error "−0.003 ± 0.013" degrees, stated sigma 0.011 degrees, scatter over stated 1.13. "The tilt is recovered to a few hundredths of a degree wherever the defocus exceeds the base blur." Fails "when the depth of field covers the scene (f/16)".
- Real rigs (`tilt-from-focus.md` Short answers; two six-unit rigs of the same design, private): "the 5-parameter model explains 0.78–0.96 of the blur variance; the plane and the tilt's sign agree with the distortion route on every camera; the **size** matches at `m_p` 2.30 (6 % unit spread); the **direction** differs per unit by −14 … +7° of azimuth". The scale-free aspect law "gives `m_p` 1.67–1.90, a conflict". Verdict in the note: "**independent check** ... **not a prior** ... **not a replacement**".
- Refit with a defocus law "closes only 13–51 % of the τx gap and none of the direction gap".

**Code.** Verified against `calibration-rs/crates/vision-calibration-py/README.md`.

- Python: `vc.CameraConfig(model=vc.CameraModelSpec(sensor="scheimpflug"))`; `vc.CameraFix(sensor=["tilt_x"])` to fix a parameter; `vc.CameraOverride(camera=1, model=vc.CameraModelSpec(sensor="scheimpflug"))` for a rig; `vc.planar_intrinsics.run_calibration(dataset, config)`.
- Rust: the Rust equivalent was not read; the `vision_calibration::planar_intrinsics` module and the camera model types in `vision-calibration-core::models::sensor` carry `ScheimpflugParams { tilt_x, tilt_y }`. Confirm the facade path before writing the snippet.

**Only you can supply.**

- Permission and a decision on the private rig: the six-camera tilted rig and the e-ink display are private datasets referenced by registry id. Decide what to say, if anything, beyond aggregates.
- A real image from a tilted-sensor camera (a board photo showing the focus band).
- A synthetic experiment you can show: the repo's harnesses are archived, so a self-contained script is needed for the interactive element or the figures.
- Whether to publish the derivation in full. The note marks each claim derived, measured or hypothesis; the post should keep that marking.

**Risks.**

- Readiness is medium to low for publication: the repo material is a proof pack for developers, and its harnesses are not on main.
- The `tilt bias` section is open ("Open questions"); a later finding could change section 7.
- Kumar and Ahuja (2014) and Steger (2017, Theorem 2) are cited in the note as publishing the gauge result. Credit them with links; they are not the author's.
- The ADR 0031 (tilt determination) is marked "proposed" in the note; do not describe it as shipped behaviour.

---

## Post 12. From UDP packets to frames: GigE Vision in pure Rust

**Target length.** 1400 to 1600 words. Material is thin for 1500 words; see Risks.

**Proposed frontmatter.**

```yaml
title: "From UDP packets to frames"
date: 2027-06-15   # placeholder
summary: "What happens between a GigE Vision camera's packets and a frame in an application, and what a four-frame queue loses at startup."
tags: ["machine-vision", "rust", "genicam"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/viva-genicam"]
relatedAlgorithms: []
difficulty: intermediate
```

No Atlas page exists for GigE Vision or GenICam, and none is needed for this post.

**Sources read.** `viva-genicam/book/src/primer.md`, `viva-genicam/book/src/architecture.md`, `viva-genicam/book/src/networking.md` (headings), `viva-genicam/docs/performance-2026-10-26.md`, `viva-genicam/docs/hardware-six-sensor-2026-10-26.md`, `viva-genicam/README.md`, `viva-genicam/CLAUDE.md`.

**Opening move.** Proposed: the author's multi-camera rigs get frames from cameras the library has to open, configure and stream, and the six-sensor laser head needed a library that did not drop the first frames. The hardware record names a "private six-sensor GigE Vision 1.2 device" whose maker is "intentionally omitted from this public record", so the post must stay anonymous about it. Author to confirm which system motivated the library.

**Framing question.** "What has to happen between a camera's UDP packets and a frame the application can use?"

**Sections.**

1. **Two paths, one camera.** Control goes over GVCP (UDP registers and memory), data over GVSP (UDP, camera to host). Events and action commands run alongside. Takeaway: control and data are separate protocols with separate failure modes.
2. **The camera describes itself.** The device exposes an XML of its features; the host builds a NodeMap and evaluates nodes on demand, including SwissKnife expressions and selectors. Takeaway: a feature name such as `ExposureTime` becomes register reads and writes only through the camera's own XML.
3. **Opening a camera, step by step.** Discovery by broadcast, control channel and heartbeat, XML fetch, NodeMap build, feature access, streaming. A declaration the library cannot build is listed in `NodeMap::skipped()` instead of failing the camera. Takeaway: tolerate what you cannot parse.
4. **Reassembly.** GVSP packets are reassembled into frames, tolerant of reordering and extended IDs, counting every frame's fate; packet size follows the path MTU and a packet delay avoids NIC overflow. Takeaway: every frame ends as complete, incomplete, missed or evicted, and the counters say which.
5. **A queue that was too short.** On a six-sensor device the four-frame completed-frame queue had already evicted eight frames when `acquisition_start()` returned; a queue of 16 lost none. Interpretation: four frames span about 1.48 ms at 2700 FPS, so scheduling jitter alone overflows it. Takeaway: size a queue in milliseconds of consumer stall, not in frames.
6. **What a socket optimisation did and did not buy.** Using Unix receive timeouts instead of a readiness wait per datagram cut receiver CPU time by 3.4 to 16.3 percent in cases that passed on both sides. Takeaway: the measured gain is small and varies between runs, and the report says no loss-free ceiling was established.
7. **Why pure Rust.** One paragraph: no C toolchain for the wheel, the same code on Linux, macOS and Windows, and a fake camera that runs in-process for tests. Credit aravis: the repo's own rule is to cite it as "aravis does X", not as the correct behaviour. Takeaway: a second implementation is a corroboration and not an authority.

**Figures.**

- Control and data path diagram: an ASCII diagram exists in `viva-genicam/book/src/primer.md` and a layer diagram in `viva-genicam/book/src/architecture.md`; both must be redrawn as SVG.
- Frame fate timeline with the 4-frame and 16-frame queues at startup: must be generated from the table in `hardware-six-sensor-2026-10-26.md`.
- Viva Studio screenshot: `viva-genicam/studio` exists; no committed screenshot was located; must be generated. Logo assets: `viva-genicam/assets/viva-genicam-logo-and-text.svg`.

**Interactive element.** None existing. Proposed: no new illustration. If the author wants a demonstration, the built-in fake camera (`viva-fake-gige`, `cargo run -p viva-genicam --example demo_fake_camera`) runs without hardware; the post can end with that command.

**Numbers.** Conditions from the documents themselves.

- `viva-genicam/docs/performance-2026-10-26.md`: "Apple M4 Pro, macOS 27.0.1, Rust release builds"; "sender and receiver in separate processes"; "These are short measurements on one host, not a statistical confidence interval"; loopback "does not reproduce NIC, wire or switch behaviour". Receiver CPU fell "8.8% at 720 × 540/60 FPS, 3.4% at 720 × 540/300 FPS, 10.5% with paced 720 × 540/280 FPS, 14.1% at 64 × 64/10 kFPS, and 16.3% at 1 × 1/10 kFPS" for cases that passed on both sides, "The burst difference is small and varies between runs." Also "At 300 FPS, 720 × 540 Mono8 is 933.12 Mb/s of image payload alone."
- Manta G-125B over 1 Gb/s Ethernet (same file): "Camera 192.168.2.25 ..., MTU 1500. Each case runs 30 s, Mono8"; 720 × 540 at 48.936 FPS limit: 1,468 complete frames baseline and candidate; "All six unbinned runs reported zero incomplete, missed and backpressure frames". The IP and MAC in the document are in the public file; leave them out of the post.
- Six-sensor queue test (`hardware-six-sensor-2026-10-26.md`, High-rate delivery): aggregate ROI 24 × 16 (six 4 × 16 sensors), "requested 5000 FPS; actual delivery was about **2675 FPS**", each trial about 5.01 s. Capacity 4, no pause: "13,392 / 13,393 / 13,392" complete frames and host drops "8 / 8 / 9"; capacity 16: "13,401 / 13,401 / 13,400" and "0 / 0 / 0". "In both unpaused capacity-4 trials, **eight frames were already evicted at that point**, the first delivered block was 9 ... The whole start call took 31.17–31.40 ms." The source says it "does not establish the maximum steady throughput".
- Production default: commit `d50bce7` raises the queue from 4 to 16; at the full aggregate ROI that is 37,324,800 bytes of pending payloads; "4320 × 540 (six 720 × 540)": 253 frames at 50.57 FPS, 943.72 Mb/s image payload, same counters zero.
- Python cold start: "first conversion took 46.63 / 24.60 / 25.93 ms" and cold runs "lost 40 / 17 / 19 host frames"; importing NumPy before opening the stream gave "3812 / 3812 / 3811 complete frames, zero host drops". Conditions: "fresh Python processes ... the original 1944 × 56 stream at about 762 FPS".

**Code.** Verified against `viva-genicam/README.md`.

- Rust: `gige::discover(Duration::from_secs(1)).await?`, `viva_genicam::connect_gige(&devices[0]).await?`, `camera.get("ExposureTime")?`, `camera.set("ExposureTime", "5000")?`; streaming through a `FrameStream` whose `next_frame` is an `async fn` (from `architecture.md`); the stream construction call was not read.
- Python: `vg.discover(timeout_ms=500)`, `vg.connect_gige(cams[0])`, `cam.set_exposure_time(10_000.0)`, `with cam.stream() as frames:`, `frame.to_numpy()`.
- CLI: `viva-camctl list`, `viva-camctl report --ip 192.168.0.10 --out viva-report.txt`.

**Only you can supply.**

- The motivation: which camera system made you write a GigE Vision stack. The repo gives none.
- Permission to describe the six-sensor laser head at all; the repo keeps the maker anonymous.
- A decision on scope and whether the post should exist: the material is a primer plus a measurement log. If the author prefers, merge sections 5 and 6 into a short engineering note and drop the post.
- A Wireshark capture or diagram of your own, if you want the packet-level figure; the repo has `viva-genicam/tc40.pcap`, but its provenance and licence are not recorded here.

**Risks.**

- Thin material. The primer is generic standards orientation (538 words) and the architecture page is a reference; the narrative is a queue-sizing finding and a small CPU result. It can reach 1500 words only with the author's own account of building and testing against real cameras.
- Pre-1.0: the README says "the API still changes between releases"; the crate is 0.13.1.
- The trademark disclaimer in the README applies: "GigE Vision and USB3 Vision are trademarks of A3" and "No A3 registration or certification is claimed". Carry the disclaimer in a sentence.
- Windows and Linux performance is "unmeasured" in the report.

---

## Other candidates

- **Planning a calibration capture from the covariance.** `calibration-rs/book/src/capture.md` and the `capture_planning` example measure what each capture rule buys (15 to 30 views, 15 to 30 degree board tilt, board a third to half of the image width). It would pair with post 7 and is a practical post with a ready figure source (`calibration-rs/book/src/uncertainty_projection.md`, a projection-uncertainty map).
- **The map of where a camera is precise.** `calibration-rs/book/src/uncertainty_projection.md` defines the projection covariance $J\,\Sigma\,J^\top$ on a 16 by 12 grid; a short post could show it on a distorted wide-angle lens. It overlaps post 7 and should merge there if the author prefers one post.
