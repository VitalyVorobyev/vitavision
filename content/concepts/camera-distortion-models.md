---
title: "Camera Distortion Models"
date: 2026-05-02
summary: "Mathematical models for departures from the ideal pinhole projection — radial barrel/pincushion, tangential decentering, thin-prism — and the historical lineage from Brown's photogrammetric polynomial through Tsai's one-term radial, Weng's radial + decentering + thin-prism model, and Zhang's two-term planar formulation."
tags: ["camera-model"]
author: "Vitaly Vorobyev"
domain: image-formation
difficulty: intermediate
prerequisites: [pinhole-camera-model]
sources:
  references:
    - tsai1987-versatile
    - weng1992-camera
    - zhang2000-flexible
    - kumar2014-grac
    - zhang2022-learning-based
    - kannala2006-generic
    - heikkila1997-four-step
---

# Definition

A **camera distortion model** describes the systematic deviation of an observed image point from where the ideal pinhole projection would place it. Lens elements introduce three independent classes of distortion that any practical calibration must model:

1. **Radial distortion** — points are displaced toward or away from the image centre as a function of their radial distance. "Barrel" distortion (negative coefficient — straight lines bow outward) and "pincushion" distortion (positive coefficient — straight lines bow inward) are its two signs; wide-angle lenses show more distortion than telephoto lenses (Weng, Sec. VI).
2. **Tangential (decentering) distortion** — caused by the lens elements being non-coaxial; the displacement has a non-zero component perpendicular to the radial direction.
3. **Thin-prism distortion** — caused by tilt or wedge between optical elements; produces both radial and tangential components, with the same functional form as decentering but its own axis of maximum tangential distortion and a different radial-to-tangential ratio (Weng, Sec. II-B).

In the conventional (OpenCV-style) notation, undistorted normalised image coordinates $(x, y)$ map to distorted normalised coordinates $(x_d, y_d)$ via

$$
\begin{aligned}
x_d &= x\,(1 + k_1 r^2 + k_2 r^4 + k_3 r^6 + \dots) + 2 p_1 x y + p_2 (r^2 + 2 x^2) + s_1 r^2 + \dots, \\
y_d &= y\,(1 + k_1 r^2 + k_2 r^4 + k_3 r^6 + \dots) + p_1 (r^2 + 2 y^2) + 2 p_2 x y + s_2 r^2 + \dots,
\end{aligned}
$$

with $r^2 = x^2 + y^2$. The radial polynomial has coefficients $(k_1, k_2, k_3, \dots)$; the tangential terms use $(p_1, p_2)$; the thin-prism terms use $(s_1, s_2)$ (OpenCV names the $y$ coefficient $s_3$). Heikkilä & Silvén (1997, eq. 4–6) write the radial and tangential terms in the same form, on metric image-plane coordinates. Each calibration paper picks a subset of these — there is no universal "correct" set. Note that Weng (1992, eq. 14) swaps the roles of $p_1$ and $p_2$ relative to this form, and that Tsai's and Weng's fitted models are written as corrections from observed (distorted) to ideal coordinates (Tsai eq. 5; Weng eq. 19–20), whereas Zhang's and the form above are forward distortions, so coefficient values do not transfer between them. The polynomial models also assume the centre of distortion is the principal point (Zhang, Sec. 3.3); gRAC estimates a separate centre of distortion under sensor tilt.

# Mathematical Description

## The Brown polynomial (1966)

D. C. Brown's photogrammetric distortion model (1966, 1971) is the source of the decentering expressions (Weng, eq. 9, cites Brown) and of the radial form Zhang cites (Brown 1971). Brown's decentering profile is itself a series in $\rho$, of which the $(p_1, p_2)$ terms are the leading (quadratic, $j_1\rho^2$) truncation used by Weng. OpenCV orders the five-coefficient form $(k_1, k_2, p_1, p_2, k_3)$; the librealsense documentation calls the same set "Brown-Conrady".

## Tsai 1987 — one term, radial only

[Tsai's versatile calibration](/atlas/tsai-versatile-calibration) uses **only** the first radial term $\kappa_1$. Tsai explicitly excludes tangential and higher-order terms:

> "...my experience shows that for industrial machine vision application, only radial distortion needs to be considered, and only one term is needed. Any more elaborate modeling not only would not help but also would cause numerical instability." (§II-B, Step 3)

This claim is correct for the era's industrial CCD cameras with high-quality lenses, but is not generally true for modern wide-angle, fisheye, or low-cost optics. The exclusion of tangential terms is the structural limitation that [Weng's decentering and thin-prism extension](#weng-1992--radial--decentering--thin-prism) lifts.

## Weng 1992 — radial + decentering + thin prism

J. Weng, P. Cohen, M. Herniou (TPAMI 1992) bring radial, decentering and thin-prism distortion into a two-step computer-vision calibration; the model is linear in the distortion coefficients, so they can be solved by linear least squares with the other parameters fixed (Sec. II-C, III). Weng's total distortion (eq. 14, third-order terms only) is:

$$
\begin{aligned}
\delta_u &= s_1 (u^2 + v^2) + 3 p_1 u^2 + p_1 v^2 + 2 p_2 u v + k_1 u (u^2 + v^2), \\
\delta_v &= s_2 (u^2 + v^2) + 2 p_1 u v + p_2 u^2 + 3 p_2 v^2 + k_1 v (u^2 + v^2),
\end{aligned}
$$

where $(u, v)$ are image-plane coordinates ($u = f x_c/z_c$); the fitted model (eq. 20) redefines $k_1, g_1..g_4$ on normalised coordinates $(\hat u, \hat v)$. In the fitted model (eq. 19–20) the distortion is evaluated at the observed coordinates $(\hat u, \hat v)$ and maps them to the undistorted ones. With $g_1 = s_1 + p_1$, $g_2 = s_2 + p_2$, $g_3 = 2p_1$, $g_4 = 2p_2$ there are five distortion parameters $d = (k_1, g_1, g_2, g_3, g_4)$: one radial term plus combined decentering and thin-prism coefficients, estimated alongside the image-centre offset among the other camera parameters. Weng's experiments compare distortion-free, radial-only ($k_1$) and complete (radial + decentering + thin prism) models on real data (Tables IV–V).

The OpenCV-style form given in the Definition differs from Weng's (one radial term, thin prism included, swapped $p$ convention).

## Zhang 2000 — two-term radial, no tangential

[Zhang's planar calibration](/atlas/zhang-planar-calibration) adopts **two radial terms** $(k_1, k_2)$ and excludes tangential. The MSR-TR-98-71 report cites Brown (1971) for the two-coefficient radial form (Sec. 3.3, "We have [2, 25]").

## Kannala-Brandt 2006 — odd-power polynomial in incidence angle

[Kannala–Brandt](/atlas/kannala-brandt-model) departs from the additive-distortion framing above entirely: instead of a correction added to a pinhole projection, the model is a single odd-power polynomial in the incidence angle $\theta$ (the angle between the principal axis and the incoming ray),

$$
r(\theta) = k_1\theta + k_2\theta^3 + k_3\theta^5 + k_4\theta^7 + k_5\theta^9,
$$

approximating the pinhole projection $r=f\tan\theta$ and the classical fish-eye projections (stereographic, equidistant, equisolid-angle, orthogonal), the equidistance projection $r=f\theta$ exactly (Sec. II-A). This is the structural fix for the divergence that all additive-distortion models above share: the pinhole projection $r=f\tan\theta$ goes to infinity as $\theta \to \pi/2$, so no finite additive correction term can represent a lens whose field of view approaches or exceeds 180°. An optional 14-parameter asymmetric term (separable in $\theta$ and azimuth $\phi$) captures decentering and tilt beyond radial symmetry.

## CCS 2022 — learned correction decoupled from intrinsic estimation

[CCS](/atlas/ccs-camera-calibration) (Zhang et al., RA-L 2022) departs from the simultaneous-estimation tradition: a CNN encoder regresses the parameters of a radial *correction* model (the inverse of the forward distortion) directly from the input chessboard image, the image is warped to remove distortion, and only then are corner detection and intrinsic estimation performed. The forward and correction models are:

$$
r_d = r_c (k_0 + k_1 r_c^2 + \cdots), \qquad r_c = r_d (k_0' + k_1' r_d + k_2' r_d^2 + \cdots)
$$

with 5 parameters in practice (§III-A). The architectural reason for this ordering is that CCS's downstream collineation post-processing — line fitting through sorted inlier corners followed by intersection to recover lost corners — relies on prior distortion removal (§III-B); by inference, residual distortion would bias the fitted lines.

This decoupling avoids the numerical instability that classical simultaneous nonlinear optimisation of distortion and intrinsics exhibits under strong distortion: under CCS's "distortion level 2" (with $k_1 \in [-0.5, -0.35]$), the proposed pipeline still recovers intrinsic parameters with error $E_{IP} = 1.12$ px (Table I), where the Matlab toolbox's joint optimisation degrades to $E_{IP} = 5.35$ px. The acknowledged trade-off is that the CNN correction warp introduces image-interpolation noise — combining a Matlab corner detector with the CCS distortion correction shows limited improvement because "the distortion correction brings into noise caused by image interpolation" (§IV-D, Table IV).

## Kumar gRAC 2014 — radial generalised to non-frontal sensors

[Kumar–Ahuja's generalized RAC](/atlas/kumar-generalized-rac) extends Tsai's RAC to lenses that are not normal to the sensor (tested at 3–4° of sensor tilt). The distortion model is two-term radial $(k_1, k_2)$, applied to the frontal-sensor points, but the radial axis is in the **lens** frame, not the sensor frame — the projection between them is governed by the tilt angles $(\rho, \sigma)$ which the calibration recovers as part of the linear stage. gRAC reduces to Tsai's RAC when $(\rho, \sigma) = 0$.

## Inverse distortion (rectification)

Given the forward distortion $f: (x, y) \to (x_d, y_d)$, the inverse $f^{-1}: (x_d, y_d) \to (x, y)$ has no closed form for the polynomial models above. Practical implementations:

- **Iterative.** A nonlinear search on the residual $f(x, y) - (x_d, y_d)$ (Newton's method or a fixed-point iteration), initialised at $(x_d, y_d)$ itself. Heikkilä & Silvén (1997, Sec. 3) measure a maximum residual of about 0.1 px for a two-iteration scheme with typical lens parameters; better accuracy needs more iterations.
- **Lookup table** (implementation practice). Precompute the inverse on a dense pixel grid; bilinearly interpolate at query time.
- **Approximate inverse model.** Fit a separate function $g(x_d, y_d) \approx (x, y)$ to tie-points generated with the forward model. Heikkilä & Silvén (1997, Sec. 3) fit an eight-parameter rational inverse by least squares on a grid of about $40 \times 40$ points, with a maximum residual below 0.01 px; no iteration is needed at run time.

This use of "rectification" denotes lens **undistortion**, a different sense from [stereo rectification](/atlas/stereo-rectification), which resamples an already-undistorted image pair so that conjugate epipolar lines become collinear rows. In practice the two compose in a fixed order — undistort first, then rectify — and are normally fused into a single per-pixel remap rather than applied as two sequential resampling passes, since two passes compound interpolation blur.

## Coefficient estimation in calibration

The estimation scheme differs by method: Zhang jointly refines by Levenberg-Marquardt, Tsai refines only $f$, $T_z$, $\kappa_1$, and Weng alternates between the distortion and non-distortion parameters:

- **Tsai 1987.** The linear approximation (Eq. 15, $\kappa_1 = 0$) seeds $f$ and $T_z$, $\kappa_1$ starts at zero, and (8b) is solved for $(f, T_z, \kappa_1)$ by a standard nonlinear optimiser (Tsai names steepest descent; Sec. II-F-2e).
- **Zhang 2000.** $(k_1, k_2)$ are initialised to zero or by linear least squares on the residuals between observed and ideally projected points after the linear intrinsic recovery (Sec. 3.3). The full LM step then jointly refines $(A, k_1, k_2, R_i, t_i)$ across all views.
- **Weng 1992.** $d = (k_1, g_1, \dots, g_4)$ is initialised to zero; linear least squares for $d$ alternates with nonlinear optimisation of the other parameters (Sec. III-A).

# Numerical Concerns

**Truncation order.** Adding higher radial terms ($k_3, k_4, \dots$) does not always improve accuracy — the LM optimisation can over-fit to noise on the calibration target, and the recovered coefficients can have large magnitudes that destabilise rectification. Editorial rule of thumb: $(k_1, k_2, p_1, p_2)$ for general use (two radial and two tangential coefficients are "normally enough", Heikkilä & Silvén 1997, Sec. 2.2), adding $k_3$ for wide-angle lenses; use a fisheye-specific model (Kannala-Brandt) for fisheye lenses where the polynomial breaks down.

**Distortion–intrinsic correlation.** Weng notes that the distortion parameters can be coupled with the other parameters (including the image centre) to give false minima (Sec. III-A). Small calibration sets (few views, narrow viewing-angle distribution) yield principal-point estimates with high standard error.

**Numerical instability of higher-order terms.** Tsai warns that more elaborate modelling would cause numerical instability (§II-B, Step 3), and Zhang repeats the warning citing Tsai and Wei & Ma; Weng simply assumes terms above order 3 are negligible (Sec. II-B-4). A plausible reading (the page's own interpretation) is that the higher terms are poorly constrained by noisy target data.

**Inverse-distortion convergence.** The inverse exists only where the forward map is one-to-one. For a single radial term $r_d = r(1 + k_1 r^2)$ with $k_1 < 0$, the map folds at $r = 1/\sqrt{-3k_1}$, where $dr_d/dr = 0$ ($r \approx 0.82$ for $k_1 = -0.5$). Close to that radius, as in the corners of strongly distorted wide-angle images, an iterative inverse converges slowly, and beyond it the iteration can diverge or reach the wrong root. Implementations cap the iteration count: OpenCV's `undistortPoints` runs five fixed-point iterations by default.

**Rectification grid sampling.** As implementation practice, when undistorting an entire image, the standard recipe is: for each output pixel $(x, y)$, compute $(x_d, y_d) = f(x, y)$, sample the input image at $(x_d, y_d)$. This avoids the inverse-distortion problem entirely (the forward map is closed-form) but costs one bilinear sample per output pixel. The lookup-table optimisation precomputes the $(x_d, y_d)$ map and reuses it across frames.

**Coordinate system conventions.** In Zhang and Weng, distortion coefficients act on **normalised image coordinates** (after dividing by focal length, before adding principal point); Tsai's $\kappa_1$ acts on metric image-plane coordinates, so its value depends on sensor units. Implementations that mix pixel-coordinate distortion with normalised-coordinate intrinsics are a perennial source of bugs. Always check whether $(x, y)$ in your distortion equations are pixels or normalised before using a published coefficient.

# Where it appears

- [Tsai's versatile calibration](/atlas/tsai-versatile-calibration) — uses one-term radial; the canonical historical baseline.
- [Zhang's planar calibration](/atlas/zhang-planar-calibration) — uses two-term radial.
- [Kumar gRAC](/atlas/kumar-generalized-rac) — two-term radial $(k_1, k_2)$ in the lens frame; reduces to Tsai when sensor-lens tilt is zero.
- [CCS](/atlas/ccs-camera-calibration) — CNN-regressed radial correction model applied as a preprocessing warp before corner detection; decouples distortion from intrinsic estimation.
- [Kannala–Brandt](/atlas/kannala-brandt-model) — odd-power polynomial in incidence angle, not image radius; the only model here that stays finite for fields of view at and beyond 180°.
- Weng 1992's radial + decentering + thin-prism model is not currently a standalone atlas page but is described here. When a future page needs it (e.g., a fisheye or wide-angle calibration page), this concept is the citation target.

# References

1. R. Y. Tsai. *A versatile camera calibration technique for high-accuracy 3D machine vision metrology using off-the-shelf TV cameras and lenses.* IEEE Journal on Robotics and Automation 3(4):323–344, 1987.
2. J. Weng, P. Cohen, M. Herniou. *Camera calibration with distortion models and accuracy evaluation.* IEEE TPAMI 14(10):965–980, 1992. [pdf](https://www.cs.auckland.ac.nz/courses/compsci773s1c/lectures/camera%20distortion.pdf)
3. Z. Zhang. *A Flexible New Technique for Camera Calibration.* IEEE TPAMI 22(11):1330–1334, 2000.
4. A. Kumar, N. Ahuja. *Generalized Radial Alignment Constraint for Camera Calibration.* IEEE ICPR, 2014.
5. D. C. Brown. *Decentering distortion of lenses.* Photogrammetric Engineering 32(3):444–462, 1966. (Foundational for decentering distortion; the radial form is cited to Brown 1971.)
6. J. Kannala, S. Brandt. *A Generic Camera Model and Calibration Method for Conventional, Wide-Angle, and Fish-Eye Lenses.* IEEE TPAMI 28(8):1335–1340, 2006. (Fisheye-appropriate alternative.)
7. Y. Zhang, X. Zhao, D. Qian. *Learning-Based Distortion Correction and Feature Detection for High Precision and Robust Camera Calibration.* IEEE Robotics and Automation Letters 7(4):10470–10477, 2022. [arXiv](https://arxiv.org/pdf/2202.00158)
8. J. Heikkilä, O. Silvén. *A Four-step Camera Calibration Procedure with Implicit Image Correction.* IEEE CVPR, pp. 1106–1112, 1997.
