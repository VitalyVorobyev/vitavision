---
title: "Weighting a calibration by detector covariance does not help"
date: 2027-03-09
summary: "A pre-registered study on real chessboard and ChArUco images, with its decision rule written before the first run, and what the negative result says about where calibration error comes from."
tags: ["calibration", "benchmarks", "uncertainty"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/calibration-rs", "https://github.com/VitalyVorobyev/chess-corners-rs"]
relatedAlgorithms: ["zhang-planar-calibration", "bundle-adjustment", "camera-distortion-models", "pinhole-camera-model", "chess-corners"]
difficulty: intermediate
draft: true
stage: outline
---

**Target length.** 1700 to 1900 words.


**Sources read.** `calibration-rs/docs/notes/feature-covariance-study.md`, `calibration-rs/book/src/uncertainty.md`, `calibration-rs/book/src/uncertainty_limits.md`, `chess-rs/book/src/part-08-uncertainty.md` (section 8.5).

**Opening move.** Proposed: [post 1](/private/blog/chess-corner-refiners) ends with a detector that reports a covariance per corner. The author's situation is the obvious next step: weighted least squares is textbook, the covariance is free, so the calibration should improve. He wrote the decision rule first, then ran it. Author to confirm; the note records the settlement date 2026-10-31.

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

- Rust: set `Uncertainty::Propagated` on the detector ([post 1](/private/blog/chess-corner-refiners)), then supply the covariance on observations; the exact calibration-rs type that carries a per-point covariance is named only as "observations may carry a 2×2 covariance" in the note, and its Rust name was not verified. Read `calibration-rs/book/src/uncertainty_point_covariance.md` and the `vision-calibration-core` source before writing it.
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
