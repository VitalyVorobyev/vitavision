---
paper_id: weng1992-camera
title: "Camera calibration with distortion models and accuracy evaluation"
authors: ["J. Weng", "P. Cohen", "M. Herniou"]
year: 1992
url: https://www.cs.auckland.ac.nz/courses/compsci773s1c/lectures/camera%20distortion.pdf
created: 2026-05-02
refreshed: 2026-12-12
relevant_atlas_pages: [zhang-planar-calibration, kumar-generalized-rac]
---

# Setting

**Problem class.** Stereo camera calibration: recovery of intrinsic parameters (principal point, row and column focal lengths, distortion coefficients) and extrinsic parameters (rotation $R$, translation $T$) for each camera of a stereo pair, from a set of known 3-D control points and their observed pixel positions. The paper addresses two related goals: (1) introducing a camera model that accounts for radial, decentering (tangential), and thin-prism distortions in off-the-shelf nonmetric cameras, and (2) providing a resolution-normalised accuracy measure that allows comparing calibrations across systems with different field-of-view, baseline, and depth ranges.

**Inputs.**
- $n$ visible 3-D control points with known world coordinates $(x_i, y_i, z_i)$ measured at sub-pixel-equivalent precision.
- Corresponding pixel positions $(r'_i, c'_i)$ in the digital image, ideally extracted with sub-pixel accuracy by fitting polynomial curves to the edge profiles of a calibration pattern (§V-B-2).
- Image dimensions (to select the central points). The scale factors $s_u, s_v$ of eq. 3 need not be known: they are absorbed into the estimated $f_u = s_u f$, $f_v = s_v f$.

**Outputs.** Per-camera vector of external and non-distortion internal parameters $m = (r_0, c_0, f_u, f_v, T, \alpha, \beta, \gamma)$ (principal point, row and column focal lengths, translation, three rotation parameters of $R$) and distortion parameter vector $d = (k_1, g_1, g_2, g_3, g_4)$, where $k_1$ is radial, $g_1$–$g_4$ are the combined decentering-plus-thin-prism tangential coefficients (see Core idea). Per stereo pair: the combined calibration enables 3-D triangulation of test points.

**Accuracy reported.** Telelens ($f = 25$ mm, FOV $\approx 23°$): NSCE $\approx 1.06$ after complete distortion model (§V-B-3, Table III). Wide-angle ($f = 8.5$ mm, FOV $\approx 64°$): NSCE $\approx 1.41$ with radial-only model vs. $\approx 1.16$ with complete model (§V-B-4, Table V) — a significant residual improvement from adding tangential correction.

# Core idea

The paper's central contribution is the joint treatment of three distortion types and the two-step estimation procedure that makes their simultaneous recovery tractable.

**Distortion model.** The distortion-free normalised image coordinates $(u, v)$ satisfy the pinhole projection; the observed coordinates $(u', v')$ deviate by a sum of three contributions (§II-B-4, eq. 15; eq. 14 is the same sum in $p_1, p_2, s_1, s_2$):

$$
\delta_u(u, v) = k_1 u(u^2 + v^2) + (g_1 + g_3)u^2 + g_4 uv + g_1 v^2
$$

$$
\delta_v(u, v) = k_1 v(u^2 + v^2) + g_2 u^2 + g_3 uv + (g_2 + g_4)v^2
$$

where:
- $k_1$ — first-order **radial distortion** coefficient (from $\delta_{\rho r} = k_1 \rho^3 + k_2 \rho^5 + k_3 \rho^7 + \cdots$, eq. 6; the paper retains only $k_1$, eqs. 8 and 14);
- $g_1, g_2, g_3, g_4$ — **combined decentering and thin-prism** tangential coefficients. These arise from merging the decentering distortion parameters $p_1, p_2$ (eq. 11) and thin-prism parameters $s_1, s_2$ (eq. 13): $g_1 = s_1 + p_1$, $g_2 = s_2 + p_2$, $g_3 = 2p_1$, $g_4 = 2p_2$ (eq. 15). Note that while the paper's notation combines decentering and thin-prism into four $g$ coefficients, the photogrammetry convention labels the decentering coefficients $p_1, p_2$ and the net tangential distortion in $(u, v)$ corresponds to the well-known Brown-Conrady terms.

In the calibrated model the distortion terms are evaluated at the observed normalised coordinates $\hat u = (r - r_0)/f_u$, $\hat v = (c - c_0)/f_v$ rather than at the ideal $(u, v)$ (eqs. 17–19), so eq. 20 maps a sensed pixel directly to its distortion-corrected normalised projection and back-projection line, without iteration (§II-C).

The key structural observation (§II-C): the combined distortion model (eq. 14 / eq. 20) is linear in the distortion coefficients $(k_1, g_1, g_2, g_3, g_4)$ when the non-distortion parameters $m$ are fixed. This linearity is what enables the two-step estimation.

**Two-step calibration procedure** (§III-A, Fig. 5):

1. **Step 1 (closed-form linear solve for $m$, assuming $d = 0$):** Using only the central image points (within radius $\approx$ one-quarter of the image side), where distortion is small, set up a homogeneous linear system $AW = 0$ with 12 unknowns encoding the extrinsic and non-distortion intrinsic parameters (eqs. 24–26). Solve by constrained least squares (normalising $t_3 = 1$, eq. 29–30), compute first estimates $r_0, c_0, f_u, f_v, T, R$ (eq. 32), orthonormalise $R$ by the unit-eigenvector method (eq. 33, Appendix eqs. 51–54), and recompute $r_0, c_0, f_u, f_v, T$ from it (eq. 34). Because the image centre has little distortion, this initialisation "is not affected very much by distortion" (§I).

2. **Step 2 (alternating nonlinear refinement of $m$ and $d$ jointly):** With $m$ from Step 1 as initial guess, minimise the total pixel reprojection error (eq. 41) $\sum_i [(r'_i - r_i(m, d))^2 + (c'_i - c_i(m, d))^2]$ by alternating between (a) nonlinear optimisation over $m$ with $d$ fixed, and (b) closed-form linear solution for $d$ with $m$ fixed (eq. 43, a $2n \times 5$ linear least-squares in $(k_1, g_1, g_2, g_3, g_4)$). The loop stops after a preset number of iterations (§III-A step 4); "a few repeated iterations" suffice. The alternating decoupling suppresses harmful interactions between $m$ and $d$ that cause divergence in a direct joint nonlinear search (§III-A rationale). On the first pass the nonlinear optimisation over $m$ still uses only the central points $\Omega_1$; all points enter from the first $d$ solve onward (§III-A, Fig. 5).

**Accuracy evaluation** (§IV): The paper introduces the **Normalised Stereo Calibration Error** (NSCE, eq. 46 / eq. 47), defined as the mean over test points of the ratio of the lateral triangulation error to the lateral standard deviation of the pixel digitisation noise at that depth, $\hat z_i^2(f_u^{-2}+f_v^{-2})/12$ being the variance (eq. 46; eq. 47 is the root-mean-squared-ratio variant). NSCE $< 1$: sub-pixel-level accuracy; NSCE $\approx 1$: calibration residual equals digitisation noise (good calibration); NSCE $\gg 1$: poor calibration. This measure is insensitive to baseline, image resolution, FOV and object distance (§IV) — enabling calibration comparison across systems. The single-camera variant is the **Normalised Calibration Error** (NCE), using ground-truth depth instead of stereo triangulation.

# Claimed contributions

*(Quotes from the scanned-OCR .txt cache, two-column layout rejoined by column; no ligatures restored.)*

- C1: "we derive a model that takes into account major distortions and investigate the amount of penalty caused by less general camera models" (§I, item 1)
- C2: "We adopt a two-step approach to the calibration of our stereo camera system." (§I, item 2), with the stated difference from Tsai-style methods: "our second step is an optimization that computes and improves all the parameters" (§I)
- C3: "We introduce a new measure to assess the accuracy of camera calibration with digital images." (§I, item 3); "The measure introduced in this paper is called normalized stereo camera error" (§I)
- C4: "Correcting tangential distortion also leads to a considerable improvement over just correcting radial distortion." (§VI)

# Assumptions

1. (hard) **3-D control target with known sub-pixel-equivalent coordinates.** The calibration error from target positional uncertainty propagates directly into calibration residuals. The paper requires the target accuracy to be "several orders [of magnitude] higher" than the pixel rectangle at the test depth (§IV, last paragraph). A poorly made or poorly positioned target cannot be compensated by distortion modelling. The estimator (eq. 41) treats control-point 3-D coordinates as exact; their error is assumed negligible (§IV).

2. (hard) **Only first-order radial distortion $k_1$ is included.** The model supports higher-order $k_2, k_3, \ldots$ but the paper retains only $k_1$ in all experiments. The paper justifies this explicitly by assuming terms of order higher than 3 are negligible (§II-B-4); the five parameters "accommodate up to third-order terms" (§VI). (Inference, not in the paper: fisheye lenses would need $k_2$ and beyond.)

3. (soft) **Central-point constraint during linear estimation.** Points within radius $\approx \tfrac{1}{4}$ of the image side are used for the closed-form Step 1 solve. The tradeoff is between low distortion bias (favours small radius) and good estimation of external parameters (favours large spatial spread). Too small a subset degrades translation and rotation accuracy; the quarter-image-side heuristic is not theoretically optimal (§III-A).

4. (soft) **Image noise is i.i.d. zero-mean with noise proportional to the row/column pixel spacing.** The objective function (eq. 41) is the unweighted sum of squared pixel residuals, which is the MLE criterion when noise in $r$ and $c$ is i.i.d. Gaussian with equal variance. Eq. 41 follows from the minimum-variance criterion (eq. 40) with a diagonal noise covariance and noise in $u, v$ proportional to the row/column spacing (§III-B-2). The "overtrust the less reliable components" critique (§III-B-1) applies to the linear closed-form step, whose equation residuals are not equal-variance because $A$ depends on pixel coordinates; it is why the nonlinear step follows.

5. (soft) **Distortion is small enough at the image centre that $d = 0$ is a valid initialisation assumption.** If a camera has extreme distortion even at the centre (fisheye, super-wide-angle), the Step 1 linear solution may be sufficiently corrupted to prevent convergence of Step 2.

6. (hard) **Tangential distortion is the sum of decentering and thin-prism effects.** The model assumes no other sources of tangential distortion. The paper notes the model is "far from exhausting all possible distortions"; read as a polynomial fit, it also absorbs other distortion types, but less effectively than the three it models (§II-C).

# Failure regime

- **Neglecting tangential distortion under wide-angle lenses.** The paper demonstrates this quantitatively (§V-B-4, Tables IV and V): with a $f = 8.5$ mm lens (FOV $64°$), the radial-only model yields NSCE = 1.41 (41% above digitisation noise). Adding tangential correction reduces NSCE to 1.16. Applying the distortion-free model ($d = 0$) fails completely: NSCE = 3.98 and the nonlinear search diverges to a worse solution than the linear initialisation because the nondistortion parameter $m$ absorbs the unmodelled distortion.

- **All control points used in the linear step (not just central).** Table II shows that using all points for the Step 1 linear solve when distortion is present increases the linear-step residual positional error by a factor of about 10 and the final nonlinear residual by a factor of about 2, and in a substantial number of simulations made the nonlinear step diverge (§V-A). In the real f = 25 mm experiment, all-points initialisation reached similar triangulation accuracy but took 130% more CPU time to converge (§V-B-3). The near-centre constraint is critical for a good initial $m$.

- **Poor control point quality.** An inadequate calibration target (positional error comparable to or larger than the pixel rectangle at the test depth) biases the calibration. The paper states that it is "not a reasonable practice" to use a poorly made or poorly positioned calibration pattern in an attempt to correct lens distortion (§IV).

- **Distortion parameters $g_3$, $g_4$ identified to poor relative accuracy in the presence of noise.** Table II (central points for the linear part, nonlinear result) gives relative errors of 0.61 for $g_3$ and 0.46 for $g_4$, while $k_1$ achieves 0.047 and $g_1, g_2$ achieve 0.013 and 0.021. This is attributed to a compensating polynomial effect: different tangential coefficients can trade off to maintain the same net distortion shape (§V-A). The consequence is that individual $g_i$ values are not reliable in isolation; only the combined tangential correction matters.

- **NSCE not applicable for single-camera calibration without ground-truth depth.** The NCE variant requires knowing the test-point depths from a separate source; in many practical setups, this is unavailable. The NSCE requires a calibrated stereo pair.

# Numerical sensitivity

- **Central-point radius choice.** The paper sets the radius at one-quarter of the image side length as a fixed heuristic. Too small: poor constraint on external parameters (translation, rotation errors grow). Too large: distortion bias corrupts the linear initialisation. No sensitivity analysis for this parameter is provided; it is presented as a practical recommendation.

- **Linear Step 1 system conditioning.** The coefficient matrix $A$ (2$n \times 12$) has columns mixing pixel coordinates ($r'_i, c'_i$) with world coordinates ($x_i, y_i, z_i$). The paper does not mention Hartley normalisation; data normalisation (centering pixel coordinates, scaling world coordinates) is not prescribed. For cameras with short focal lengths or calibration objects at very different scales, unnormalised systems can be poorly conditioned.

- **Alternating convergence.** The alternating scheme (minimise over $m$, then solve for $d$ linearly, repeat) is not analysed for convergence in the paper; it terminates after a preset number of iterations (§III-A step 4), and "a few repeated iterations lead to improved m and d" (§III-A).

- **Single $k_1$ vs. two terms.** The paper uses only $k_1$; for wide-angle lenses with significant distortion beyond the image centre, $k_2$ would improve the model at the cost of increased correlation between $k_1$ and $k_2$ (similar to the $g_3$/$g_4$ compensation noted above). (Inference; the paper does not discuss $k_2$.)

- **Rotation recovery from a $4 \times 4$ eigenvalue problem.** The Appendix (eqs. 51–54) recovers the rotation matrix as a function of the unit eigenvector of a $4 \times 4$ matrix $B = \sum_i B_i^T B_i$, with $B_i = \begin{bmatrix} 0 & (C_i - D_i)^T \\ D_i - C_i & [D_i + C_i]_\times \end{bmatrix}$ (eqs. 52–53) associated with the smallest eigenvalue. For well-separated control points, this is numerically stable. Near-degenerate configurations (all points nearly coplanar, all at nearly the same depth) produce a poorly-conditioned $B$ (degeneracy remark is an inference, not in the paper).

# Applicability

- Use when: calibrating off-the-shelf video cameras (moderate to significant lens distortion, non-metric lenses) where tangential distortion is known to be present or suspected. The paper's $f = 8.5$ mm results show the tangential correction reduces the residual error from 41% to 16% above the digitisation noise floor.
- Use when: a 3-D calibration target (non-coplanar points at known depths) is available. The linear Stage 1 requires known $z$ coordinates; unlike Zhang 2000, this method cannot use a flat planar pattern with multiple views.
- Use when: comparing calibration quality across different camera systems or setups. The NSCE/NCE measure is insensitive to baseline, image resolution, FOV and object distance (§IV).
- Don't use when: only a planar target is available — use Zhang 2000's planar calibration, which adopts a two-term radial model $(k_1, k_2)$ and refers readers to other work (including Weng 1992) for more elaborate models.
- Don't use when: extreme fisheye or omnidirectional lenses are involved — the $k_1$-only radial term is insufficient; use Kannala-Brandt or Scaramuzza omnidirectional models.
- Compared against:
  - **Tsai 1987 (tsai1987-versatile):** Tsai uses only one radial term $\kappa_1$ and explicitly excludes tangential distortion ("only radial distortion needs to be considered," §II-B of Tsai). Weng 1992 is the direct extension that adds decentering and thin-prism terms, demonstrating experimentally that tangential correction matters for wide-angle lenses. Tsai's RAC-based Stage 1 derives a linear system for five or seven unknowns; Weng's linear Stage 1 derives a $2n \times 12$ system for all non-distortion parameters simultaneously. Tsai's Stage 2 fixes $R$, $T_x$, $T_y$ and refines only $f$, $T_z$, $\kappa_1$ nonlinearly; Weng's Stage 2 refines all parameters jointly.
  - **Zhang 2000 (zhang2000-flexible):** Zhang adopts a planar target (no 3-D rig), uses the homography + IAC framework for linear initialisation, and takes its two-term radial model $(k_1, k_2)$ from Brown and Wei-Ma ([2, 25] in Zhang); §3.3 cites Weng 1992 ([26]) only among references for "more elaborated models". In OpenCV's `calibrateCamera`, tangential distortion is the two-parameter Brown-Conrady extension $(p_1, p_2)$ of the radial model — the same decentering form that Weng takes from Brown 1966 ([3] in Weng). (OpenCV details are outside the cited sources.)

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| tsai-versatile-calibration (paper id tsai1987-versatile) | "Their method can only handle radial distortion and cannot be extended to other types of distortion" (§I, on [13] and Lenz-Tsai); "the second step iteratively computes only a few parameters that cannot be provided by the first step" (§I) | generalized_by (Tsai to Weng; authored on the Tsai page, weaker form) | medium | Same problem, same closed-form-plus-nonlinear structure; Weng adds decentering and thin-prism terms and refines all parameters. The paper also credits Tsai's closed form with being "immune to lens radial distortion" (§I, listed as an advantage), so Tsai keeps practical relevance: keep quality unset, add a caution. No Weng page exists, so there is no authoring side yet. |
| Lenz and Tsai 1987 (not registered) | "two additional parameters (the image coordinates of the principal point, which were considered to be known in [13]) have been included into the set of iteratively determined parameters" (§I, on [10]) | generalized_by (weaker form) | low | Same critique as for Tsai. No page and no registered id. |
| Faig 1975 (not registered) | "In Faig’s very elaborate model [4], four types of distortion were considered for high-accuracy photogrammetric applications" (§I) | none (no page, not registered) | high | Prior-art distortion model. The paper's model shares two of Faig's four effects (radial, decentering), drops affinity and axis non-perpendicularity, and adds thin prism. |
| Abdel-Aziz and Karara 1971 DLT (not registered) | "the corresponding formulation is not exact" (§I, on the DLT extended with distortion parameters) | none (no page, not registered) | medium | Positioned as a closed-form method that cannot handle distortion exactly. |
| camera-distortion-models | "we present a camera model that accounts for major sources of camera distortion, namely, radial, decentering, and thin prism distortions" (Abstract) | none (concept page covers it) | high | Source relation for the concept page, not an inter-page edge. |

# Connections

- Builds on:
  - **Brown 1966 (not in index)** — the decentering distortion model (eq. 9/10 in the paper) traces to D. C. Brown, "Decentering distortion of lenses," Photogrammetric Eng., 1966 (reference [3] in Weng 1992). The thin-prism model is attributed to Brown 1966 and Faig 1975 ([3], [4]); the decentering expressions cite Brown and the Manual of Photogrammetry ([3], [11]).
  - **Faig 1975 (not in index)** — four-type distortion model used as prior art; Weng 1992 retains two of the four types (radial, decentering), drops affinity and axis non-perpendicularity, and adds thin-prism distortion.
  - **tsai1987-versatile** — explicit predecessor for the "two-step" approach; Weng 1992 is a direct extension, cited as reference [13] in Weng's text as "a simple one-parameter radial distortion model."
  - Ganapathy 1984 (ref [8] in Weng) — closed-form linear decomposition of the camera matrix that forms the basis of Weng's Stage 1 linear solve.

- Enables (in the atlas and in practice):
  - **zhang-planar-calibration** — Zhang 2000 §3.3 cites Weng et al. 1992 among references for "more elaborated models" than its two-term radial model; the `zhang-planar-calibration` page's Remarks note "tangential (decentering) and thin-prism terms belong to the Brown-Conrady / Weng model."
  - **kumar-generalized-rac** — Kumar 2014 inherits the Tsai-RAC framework; the Weng 1992 distortion model is the standard post-Tsai extension that the gRAC page cites for completeness.
  - **OpenCV distortion model** — OpenCV's 5-parameter model (`k1, k2, p1, p2, k3`) is the direct descendant: radial $k_1, k_2, k_3$ from the standard expansion, tangential $p_1, p_2$ corresponding to Weng's decentering $p_1, p_2$. The thin-prism terms $s_1, s_2$ are available as optional parameters in recent OpenCV versions. (OpenCV details are outside the cited sources.)

- Refutes / supersedes:
  - **Tsai 1987's exclusion of tangential distortion.** Tsai's claim that "for industrial machine vision application, only radial distortion needs to be considered" (§II-B of Tsai 1987) is directly contradicted by Weng's Table V, which shows a 17% NSCE reduction (1.41 to 1.16) from adding tangential correction for a $64°$-FOV wide-angle lens.

# Atlas update plan

## UPDATE: zhang-planar-calibration

Section: Remarks
- **Add bullet — Weng 1992 as the computer-vision calibration that combined radial, decentering and thin-prism distortion.** The page's existing Remarks bullet "Distortion scope is two-term radial only; tangential (decentering) and thin-prism terms belong to the Brown-Conrady / Weng model and are a drop-in extension of the projection function $\breve m$" correctly names Weng 1992. A supplementary bullet could make explicit that Weng 1992 combined radial ($k_1$ only) + decentering $(p_1, p_2)$ + thin-prism $(s_1, s_2)$, taken from Brown 1966 and Faig 1975, in a two-step computer-vision calibration; that Zhang §3.3 cites Weng among references for more elaborate distortion models; and that Weng's experimental result with a 64° FOV wide-angle lens demonstrates why the tangential terms matter beyond telelens applications.
- **Strengthen the Tsai comparison context.** The tsai1987-versatile research note records Tsai's explicit exclusion of tangential distortion ("any more elaborate modeling would cause numerical instability," §II-B of Tsai). The zhang-planar-calibration page can note this in the Remarks predecessor bullet: Tsai 1987 excludes tangential distortion on stability grounds; Weng 1992 reports that decoupling distortion and non-distortion parameters makes the nonlinear optimisation more stable (§VI) and that tangential correction is measurably beneficial for wide-angle cameras.

Section: References
- Reference 4 already correctly cites Weng 1992 in the page's reference list. No change needed.

## UPDATE: kumar-generalized-rac

Section: Remarks (supplementary — distortion model context)
- The kumar-generalized-rac page cites weng1992-camera in `sources.references`. No content currently discusses the distortion model's origin. A single Remarks bullet noting that the distortion model inherited through Tsai 1987 → Weng 1992 → standard calibration practice is the Brown-Conrady model (radial $k_1, k_2$ + tangential $p_1, p_2$), and that Weng 1992 demonstrated experimentally why tangential terms are important for wide-angle lenses, would provide useful context for readers. Defer to a future revision pass unless the page is being updated for other reasons.

# Provenance

- Full text: `docs/papers/.cache/weng1992-camera.txt` (16 pages, IEEE TPAMI 14(10):965–980, October 1992). Scanned; OCR quality is moderate but all key equations are recoverable.
- Abstract (p. 965): "we present a camera model that accounts for major sources of camera distortion, namely, radial, decentering, and thin prism distortions. The proposed calibration procedure consists of two steps." — verbatim statement of scope; retained because it is the compact authoritative framing.
- §I classification (pp. 966–967): three-category survey of prior calibration techniques; Weng 1992 critiques Tsai's "two-step method" category for (a) handling only radial distortion, and (b) discarding the radial component of observations.
- §II-A (pp. 967–968): distortion-free pinhole model; pixel-to-image-plane mapping eqs. 1–4; row focal length $f_u = s_u f$, column focal length $f_v = s_v f$.
- §II-B-1 (pp. 968–969): Radial distortion: $\delta_{\rho r} = k_1 \rho^3 + k_2 \rho^5 + k_3 \rho^7 + \cdots$ (eq. 6), Cartesian form eq. 8. Barrel (negative $k_1$) vs. pincushion (positive $k_1$) illustrated in Fig. 3.
- §II-B-2 (pp. 969): Decentering distortion: $\delta_{u}^d = p_1(3u^2 + v^2) + 2p_2 uv$, $\delta_v^d = 2p_1 uv + p_2(u^2 + 3v^2)$ (eq. 11). Fig. 4.
- §II-B-3 (pp. 969): Thin prism distortion: $\delta_u^p = s_1(u^2 + v^2)$, $\delta_v^p = s_2(u^2 + v^2)$ (eq. 13); causes both radial and tangential distortion (eq. 12).
- §II-B-4 (pp. 969–970): Total distortion: combined eq. 14 → redefined parameters $g_1 = s_1 + p_1$, $g_2 = s_2 + p_2$, $g_3 = 2p_1$, $g_4 = 2p_2$ → eq. 15. Final camera model eq. 20 (shown at bottom of p. 970).
- §II-C (p. 970): Eq. 19: $u/f = \hat u + \delta'_u(\hat u, \hat v)$, $v/f = \hat v + \delta'_v(\hat u, \hat v)$; with eq. 4 this gives the complete camera model eq. 20 — distortion arguments replaced by pixel-based approximations $(\hat u, \hat v)$ per eq. 17–19, justified by §II-C discussion.
- §I item 2 (pp. 966–967): Two-step procedure motivation (a)–(e): (a) closed-form is non-iterative and, using central points only, not affected very much by distortion; (b) nonlinear step handles all distortion types; (c) nonlinear step corrects even distortion-free cameras; (d) a good initial guess lets the nonlinear search reach the global optimum instead of a local extremum (the $m$–$d$ false-minima rationale for alternation is §III-A a)); (e) real-time operation is unnecessary.
- §III-B (pp. 971–972): Linear closed-form for $m$: homogeneous system $AW = 0$ (eq. 26) with 12-column matrix $A$; normalised to $t_3 = 1$ (eq. 29); least-squares solution $W'$; rotation recovery via Appendix eigenvalue method.
- §III-B-2 (pp. 972–973): Nonlinear optimal estimation: objective function eq. 41; linearisation around $\hat m$ → Jacobian $J$ → linear minimum variance estimator eq. 39–40.
- §III-C (p. 973): Closed-form linear solve for $d$ with $m$ fixed: $\|Qd + C\|^2$ (eq. 43); $Q$ is $2n \times 5$. "The vector $d$ that minimises (43) is computed directly without resorting to iterations."
- §IV (pp. 973–974): Accuracy measure. Pixel rectangle at depth $z$: sides $a = f_u^{-1} z$ and $b = f_v^{-1} z$ (eq. 44); digitisation noise variance $(a^2 + b^2)/12$ (eq. 45). NSCE definition eq. 46/47. NSCE < 1: sub-pixel; NSCE ≈ 1: good; NSCE >> 1: poor (p. 974).
- §V-A (pp. 975–976): Simulation with synthetic distortion data, Table II (ground truth: $k_1 = 0.01$, $g_1 = 0.02$, $g_2 = -0.009$, $g_3 = -0.02$, $g_4 = 0.009$, $n = 64$ points). Central-point linear init reduces residual $p'$ by factor of 10 vs. all-points init. Using all points caused nonlinear divergence in "a substantial number of simulations."
- §V-B-3 (pp. 977–978): Real telelens ($f = 25$ mm) results, Table III. Linear NSCE = 1.748 (distortion-free model); nonlinear with complete distortion NSCE = 1.0598 ($\approx 6$% above digitisation noise floor). Maximum radial distortion $\approx 3$–4 pixels at image border; maximum tangential distortion $5$–7$\times$ smaller.
- §V-B-4 (pp. 978–979): Real wide-angle ($f = 8.5$ mm) results, Tables IV–V. Distortion-free nonlinear NSCE = 3.98 (fails). Radial-only NSCE = 1.41 (41% above noise floor). Complete model NSCE = 1.16 (16% above noise floor). Maximum radial distortion $\approx 23$ pixels; maximum tangential $\approx 3$ pixels. $k_1$ estimate is virtually identical between radial-only and complete model, which the paper says "appears to indicate" little mutual compensation.
- §VI (p. 979): Conclusions: "correcting tangential distortion also leads to a considerable improvement over just correcting radial distortion" — direct quote, the headline applicability claim.
- Appendix (pp. 979–980): Rotation matrix recovery from $4 \times 4$ matrix $B = \sum_i B_i^T B_i$, with $B_i = \begin{bmatrix} 0 & (C_i - D_i)^T \\ D_i - C_i & [D_i + C_i]_\times \end{bmatrix}$ (eqs. 52–53) via unit eigenvector of $B$ associated with smallest eigenvalue (eqs. 51–54). Based on Shuster 1978 and Faugeras-Hebert 1983 ([12] and [5] in the paper's references).
