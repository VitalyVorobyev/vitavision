---
title: "Where a ChESS corner really lands"
date: 2027-01-12
summary: "Why a detector's own subpixel step is biased, how an image refiner removes the bias, and what a per-corner covariance can and cannot tell you."
tags: ["feature-detection", "calibration-targets", "subpixel"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/chess-corners-rs"]
demoLinks: ["https://vitalyvorobyev.github.io/chess-corners-rs/demo/"]
relatedAlgorithms: ["chess-corners", "yang-sub-pixel-corner-fit", "hessian-saddle-response", "chessboard-x-corner-detection", "duda-radon-corners"]
relatedDemos: ["chess-response"]
difficulty: intermediate
draft: true
stage: outline
---

**Target length.** 1700 to 1900 words.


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
7. **The CNN refiner I promised, and why it is gone.** One short section: the ML refiner was removed in 2.0 because the saddle-point refiner is more accurate in 15 of 16 synthetic conditions and on rotated boards, at about 800 times less cost per corner. Deferral with a promise: whether to weight a calibration by this covariance is answered in [post 5](/private/blog/covariance-weighting-negative-result) (Mar 1). Takeaway: a refiner that is cheaper and more accurate than a learned one is the better default, and the removal is documented.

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
