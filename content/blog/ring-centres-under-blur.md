---
title: "Ring centres under blur"
date: 2027-01-26
summary: "Why the centre of an ellipse fitted to a ring's edges drifts when the image is defocused, and how fitting the blurred print itself removes the drift."
tags: ["feature-detection", "calibration-targets", "subpixel"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/ringgrid"]
demoLinks: ["https://vitalyvorobyev.github.io/ringgrid/demo/"]
relatedAlgorithms: ["chessboard-x-corner-detection", "pyramidal-blur-aware-xcorner", "zhang-planar-calibration", "camera-distortion-models"]
difficulty: advanced
draft: true
stage: outline
---

**Target length.** 1800 to 2000 words (the source material is dense; keep the error model to one section).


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
7. **Where the model stops.** The fit is rejected when the blur sigma exceeds a quarter of the outer radius. Near sigma over radius of 0.2 to 0.25 the real blur-gradient bias is larger than the bound. A richer blur model was tried on a tilted-sensor capture and not adopted, because the centre shift stays partly unexplained. Deferral with a promise: the tilted-sensor shift belongs to [post 11](/private/blog/tilted-sensor-calibration). Takeaway: state the validity limit next to the number.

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
