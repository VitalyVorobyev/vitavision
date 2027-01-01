---
title: "Which calibration target, and when to use a screen"
date: 2027-05-18
summary: "Corner identity and blur tolerance decide the choice between chessboard, ChArUco, PuzzleBoard and ring grids, and a grayscale display can serve as a target if the pixel grid is respected."
tags: ["calibration-targets", "feature-detection", "calibration"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/calib-targets-rs", "https://github.com/VitalyVorobyev/ringgrid"]
demoLinks: ["https://vitalyvorobyev.github.io/calib-targets-rs/book/playground.html"]
relatedAlgorithms: ["puzzleboard", "chessboard-x-corner-detection", "zhang-planar-calibration", "pyramidal-blur-aware-xcorner"]
relatedDemos: []
difficulty: beginner
draft: true
stage: outline
---

**Target length.** 1500 to 1700 words.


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
7. **Choosing the size.** Square size is set by camera pixels at your working distance, board extent by the fraction of the frame it must fill across your poses. Deferral: the pixel-level display effects on a tilted rig are left to [post 11](/private/blog/tilted-sensor-calibration).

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
