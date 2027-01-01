---
title: "Choosing a visual servoing law when the calibration is wrong"
date: 2027-04-20
summary: "Look-then-move, PBVS, IBVS and a hybrid 2.5D law, compared by Monte Carlo on one pose-reach task under noise, a wrong hand-eye transform, large start rotations and delay."
tags: ["robotics", "visual-servoing", "benchmarks"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/vision-guidance"]
demoLinks: ["https://vitalyvorobyev.github.io/vision-guidance/"]
relatedAlgorithms: ["homography", "pose-estimation", "pinhole-camera-model", "tsai-lenz-handeye", "daniilidis-dual-quaternion-handeye"]
difficulty: advanced
draft: true
stage: outline
---

**Target length.** 1800 to 2000 words.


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
