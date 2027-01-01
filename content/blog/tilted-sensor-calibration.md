---
title: "What a tilted sensor does to a calibration"
date: 2027-06-01
summary: "Why the Scheimpflug tilt is invisible without lens distortion, how it appears as a decentring of the distortion, and what blur can add as an independent check."
tags: ["calibration", "camera-model", "tilted-optics"]
author: "Vitaly Vorobyev"
repoLinks: ["https://github.com/VitalyVorobyev/calibration-rs"]
relatedAlgorithms: ["kumar-generalized-rac", "camera-distortion-models", "pinhole-camera-model", "zhang-planar-calibration", "kannala-brandt-model"]
difficulty: advanced
draft: true
stage: outline
---

**Target length.** 1700 to 1900 words.


**Sources read.** `calibration-rs/docs/notes/scheimpflug.md`, `calibration-rs/docs/notes/tilt-from-focus.md`, `calibration-rs/docs/notes/scheimpflug-literature.md` (headings only), `calibration-rs/book/src/uncertainty_limits.md`, `calibration-rs/crates/vision-calibration-py/README.md`.

**Opening move.** Proposed: post 01 says the author works with "tilted optics". The situation is a rig of tilted-sensor cameras whose calibration returns a tilt that moves with the distortion model chosen. The note's central statement turns that experience into an argument: the tilt is the offset between two centres that a calibration can only separate through the distortion. Author to confirm.

**Framing question.** "What does the sensor tilt of a Scheimpflug camera do to the image that a calibration can actually observe?"

**Sections.**

1. **The model.** $\text{pixel}=K(\text{sensor}(\text{distortion}(\text{projection}(\text{dir}))))$, with an OpenCV-compatible tilt homography $H(\tau)=P_z(R)\,R(\tau)$ and $R=R_y(\tau_y)R_x(\tau_x)$. Multiplying out gives $K\,H(\tau)=K'(\tau)\,R(\tau)$. Introduces *the plain pinhole $K'$*. Interpretation: a tilted pinhole is a rotated plain pinhole. Takeaway: the tilt alone changes nothing a pinhole can see.
2. **Without distortion the tilt is a gauge.** With no distortion $R$ commutes into every view pose, so a tilt is undone by a common pose rotation and a change of $K$. The Fisher information is singular. Takeaway: the library refuses such a configuration before solving.
3. **With distortion, the tilt is a decentring.** In the sensor frame the distortion is centred at $a=(-\tan\tau_y,\tan\tau_x)$. To first order a radial distortion decentred by $a$ adds Brown's tangential term, so $p_1\approx -k_1\tan\tau_x$ and $p_2\approx k_1\tan\tau_y$. Interpretation: the tilt is the offset between the distortion centre $c$ and the projective principal point $c'$, divided by $f$. Takeaway: a tangential term absorbs 90 to 98 percent of the tilt's signal at a 30 degree field.
4. **What the numbers say.** A table of noise-free fits with the tilt held at zero shows the residual RMS with $p$ held, $p$ free and the thin-prism terms free. Interpretation: when the field is narrow or the distortion weak, $\sigma$ of the tilt grows as $1/(f\,|k_1|\,r^2)$. Takeaway: you need distortion and field to see the tilt.
5. **Identifiability shows in the covariance.** `rank_deficient` names `tilt_y`, `cx` and the board translations as unobservable together when the views do not separate them. Takeaway: the covariance of [post 7](/private/blog/calibration-library-output) tells you this before you trust the number.
6. **Blur as an independent check.** Blur is tied to the lens axis, not the sensor. With plane of sharp focus $\pi\cdot X=1$ the blur follows $\sigma^2=\sigma_0^2+\kappa^2\,(1/z-\pi\cdot(x,y,1))^2$, $\kappa=D f'/4$. On exact synthetic thick-lens optics the tilt returns within a few hundredths of a degree. On two real six-camera rigs the tilt direction differs per unit by up to 14 degrees from the distortion route. Takeaway: use blur as a check, not a prior and not a replacement.
7. **What stays open.** The tilt bias on real data is unresolved: refitting with a defocus law closes only 13 to 51 percent of the gap. Deferral with a promise: a later post on the displayed-target centre shift ([post 2](/private/blog/ring-centres-under-blur)'s last section). Takeaway: state the unsolved part next to the derived part.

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
