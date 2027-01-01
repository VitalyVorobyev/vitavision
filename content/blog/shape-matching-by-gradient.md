---
title: "Locating a part by gradient orientation"
date: 2027-03-23
summary: "Steger's similarity measure, why dividing by the full model point count gives the score a physical meaning, and what the pose limits do when a part is outside the searched range."
tags: ["metrology", "object-detection", "multi-scale"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/vision-metrology"]
demoLinks: ["https://vitalyvorobyev.github.io/vision-metrology/playbook/"]
relatedAlgorithms: ["image-gradient", "image-pyramid", "canny-edge-detector", "fischler-bolles-ransac"]
difficulty: intermediate
draft: true
stage: outline
---

**Target length.** 1600 to 1800 words.


No Atlas page exists for shape-based matching or Steger's measure. The same suggestion as [post 4](/private/blog/subpixel-calipers) applies.

**Sources read.** `vision-metrology/docs/dev/adr/0001-shape-matching-by-gradient-orientation.md`, `vision-metrology/book/src/matching/shape-matching.md`, `vision-metrology/docs/shape-matching.md`, `vision-metrology/docs/performance.md` (sections PCB examples, Real data: shape matching).

**Opening move.** Proposed: [post 4](/private/blog/subpixel-calipers) ends with "a caliper needs a fixture". Every measurement starts from a part located at subpixel pose under rotation, scale, partial occlusion, clutter and illumination change (ADR-0001, Context), and the locator's pose bias propagates into every measured dimension. Author to confirm which of his inspection tasks motivates it.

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
