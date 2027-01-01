---
title: "Subpixel calipers and how to benchmark them"
date: 2027-02-23
summary: "Where a caliper's subpixel bias hides, what the locking index measures, and the protocol a benchmark needs to compare edge locators fairly."
tags: ["metrology", "subpixel", "benchmarks"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/vision-metrology", "https://github.com/VitalyVorobyev/CaliperBench"]
demoLinks: ["https://vitalyvorobyev.github.io/vision-metrology/playbook/"]
relatedAlgorithms: ["canny-edge-detector", "image-gradient", "pinhole-camera-model"]
difficulty: advanced
draft: true
stage: outline
---

**Target length.** 1700 to 1900 words.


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
