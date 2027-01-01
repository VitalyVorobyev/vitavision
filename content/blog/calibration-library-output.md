---
title: "What a calibration library should return besides the numbers"
date: 2027-04-06
summary: "Covariance, per-feature residuals, a verdict and a resumable session: the output side of calibration-rs 1.x, and what changed from 0.18."
tags: ["calibration", "software-design", "uncertainty"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/calibration-rs"]
relatedAlgorithms: ["zhang-planar-calibration", "bundle-adjustment", "pinhole-camera-model", "camera-distortion-models", "tsai-lenz-handeye", "homography"]
difficulty: intermediate
draft: true
stage: outline
---

**Target length.** 1600 to 1800 words.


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
7. **What 1.0 froze, and what the study of covariance taught.** SemVer from 1.0.0 on covers the facade, the JSON schemas and the meaning of results. The default for detector-covariance weighting is off because of [post 5](/private/blog/covariance-weighting-negative-result). Takeaway: a stable meaning of results is the contract that matters.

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
- The statement "every result carries its covariance, checked by Monte-Carlo and real split-half scatter" is in `calibration-rs/docs/ROADMAP.md` as an exit criterion; the study in [post 5](/private/blog/covariance-weighting-negative-result) found real-data honesty `r` 4.9 to 26. The post must reconcile the two (the covariance is honest for noise; real error is not only noise).
