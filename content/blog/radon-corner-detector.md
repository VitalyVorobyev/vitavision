---
title: "When the ChESS ring has nothing to sample"
date: 2027-02-09
summary: "The Radon response detector of Duda and Frese, computed in constant time per pixel with summed-area tables, and when it beats ChESS on blurred or small chessboards."
tags: ["feature-detection", "calibration-targets", "subpixel"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/chess-corners-rs"]
demoLinks: ["https://vitalyvorobyev.github.io/chess-corners-rs/demo/"]
relatedAlgorithms: ["duda-radon-corners", "chess-corners", "integral-image", "non-maximum-suppression", "hessian-saddle-response", "chessboard-x-corner-detection"]
relatedDemos: ["chess-response"]
difficulty: intermediate
draft: true
stage: outline
---

**Target length.** 1500 to 1700 words.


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
- Refiner comparison: `chess-rs/book/src/img/uncertainty_bias_precision.png` (shared with [post 1](/private/blog/chess-corner-refiners)).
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
- Real calibration set (section 4.5; also [post 1](/private/blog/chess-corner-refiners)): "0.038 px per axis at each corner against 0.056 px for the peak fit". On that set the Radon detector "found about 70% of the corners, missing the most blurred ones that ChESS found".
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
