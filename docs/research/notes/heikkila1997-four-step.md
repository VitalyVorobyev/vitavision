---
paper_id: heikkila1997-four-step
title: "A four-step camera calibration procedure with implicit image correction"
authors: ["J. Heikkilä", "O. Silvén"]
year: 1997
url: http://robots.stanford.edu/cs223b04/JeanYvesCalib/papers/heikkila97.pdf
created: 2026-12-13
relevant_atlas_pages: [camera-distortion-models, tsai-versatile-calibration, zhang-planar-calibration, pinhole-camera-model, kannala-brandt-model]
---

# Setting

Geometric camera calibration with a **known** 3-D target (the paper states that the procedure "is performed with a known target"; self-calibration is mentioned only as a contrast). Input: observed image coordinates $(U_i, V_i)$ of $N$ control points with known object coordinates $(X_i, Y_i, Z_i)$; the control points can be circular dots whose projections are "larger than one pixel in size" (Sec. 1). Output: physical camera parameters (focal length $f$, scale factor $s_u$, principal point $(u_0, v_0)$, radial coefficients $k_1, k_2, \dots$, tangential coefficients $p_1, p_2$, per-view extrinsics) and, in step four, an empirical inverse (image-correction) model with eight coefficients $a_1 \dots a_8$. Image units are pixels, camera-plane units are mm (Table 1). The paper concentrates its experiments on step four only; explicit-calibration experiments are deferred to the authors' earlier ICPR 1996 paper [4] (Sec. 4).

# Core idea

The paper extends the "two-step" calibration scheme (linear initial values, then nonlinear minimisation) with two additional steps, giving four (Sec. 1):

1. **Linear estimation (Sec. 2.1)** — DLT from the 3x4 matrix (Eq. 7-8), with the physical parameters extracted by decomposition $A = \lambda V^{-1} B^{-1} F M T$ (Eq. 9). For a coplanar target the 3x4 DLT matrix is singular and a 3x3 matrix with nine unknowns must be used, from which "only a subset of physical camera parameters can be estimated" (Sec. 2.1). The decomposition is Melen's RQ-based method, which extracts eleven physical parameters; its five-step algorithm is given in Melen 1994 [5] and is not reproduced in the paper (Sec. 2.1).
2. **Nonlinear estimation (Sec. 2.2)** — minimise the sum of squared pixel residuals $F$ (Eq. 10) over the pinhole + radial + tangential model (Eq. 1-6) with Levenberg-Marquardt, initialised from the DLT solution.
3. **Correction for asymmetric projection (Sec. 2.3)** — the centre of the projected ellipse of a circular feature differs from the projection of the circle centre (Eq. 11-16); observed centres are corrected (Eq. 17) with the step-2 parameters and the parameters are recomputed.
4. **Image correction (Sec. 3)** — the forward model (Eq. 6) has no analytic inverse; the paper fits an implicit inverse model (Eq. 21-22) with eight parameters by linear least squares (Eq. 23-24) on a dense grid of tie-points generated from the already-known physical parameters, then interpolates.

The forward model combines the pinhole projection with radial and tangential distortion (Eq. 6):
$$
\begin{bmatrix} u_i \\ v_i \end{bmatrix} =
\begin{bmatrix} D_u s_u(\tilde u_i + \delta u_i^{(r)} + \delta u_i^{(t)}) \\ D_v(\tilde v_i + \delta v_i^{(r)} + \delta v_i^{(t)}) \end{bmatrix} +
\begin{bmatrix} u_0 \\ v_0 \end{bmatrix},
$$
with $(\tilde u_i, \tilde v_i) = (f/z_i)(x_i, y_i)$ (Eq. 2), radial term $\delta^{(r)} = (\tilde u_i, \tilde v_i)(k_1 r_i^2 + k_2 r_i^4 + \dots)$ (Eq. 4) and tangential term
$$
\begin{bmatrix} \delta u_i^{(t)} \\ \delta v_i^{(t)} \end{bmatrix} =
\begin{bmatrix} 2 p_1 \tilde u_i \tilde v_i + p_2 (r_i^2 + 2 \tilde u_i^2) \\ p_1 (r_i^2 + 2 \tilde v_i^2) + 2 p_2 \tilde u_i \tilde v_i \end{bmatrix}
$$
(Eq. 5), $r_i^2 = \tilde u_i^2 + \tilde v_i^2$.

The implicit inverse model maps distorted metric image-plane coordinates (mm) $(\tilde u_i', \tilde v_i') = ((u_i - u_0)/(D_u s_u),\ (v_i - v_0)/D_v)$ to undistorted $(\tilde u_i, \tilde v_i)$ (Eq. 21-22, as typeset on p. 6):
$$
\begin{bmatrix} \tilde u_i \\ \tilde v_i \end{bmatrix} = \frac1G
\begin{bmatrix}
\tilde u_i' + \tilde u_i'(a_1 r_i^2 + a_2 r_i^4) + 2 a_3 \tilde u_i' \tilde v_i' + a_4 (r_i^2 + 2 \tilde u_i'^2) \\
\tilde v_i' + \tilde v_i'(a_1 r_i^2 + a_2 r_i^4) + a_3 (r_i^2 + 2 \tilde v_i'^2) + 2 a_4 \tilde u_i' \tilde v_i'
\end{bmatrix},
\quad G = (a_5 r_i^2 + a_6 \tilde u_i' + a_7 \tilde v_i' + a_8) r_i^2 + 1,
$$
with $r_i = \sqrt{\tilde u_i'^2 + \tilde v_i'^2}$. Note $a_3, a_4$ sit in the same positions as $p_1, p_2$ in Eq. 5 (the first row carries $a_3$ in the cross term, $a_4$ in the quadratic term). The paper says only that "the counterparts for the distortion parameters $k_1$, $k_2$, $p_1$, and $p_2$ are the coefficients $a_1,..., a_4$" (Sec. 3).

# Claimed contributions

The paper has no enumerated list; its stated contributions are the abstract/introduction claims:

- C1: a four-step procedure "that is an extension to the two-step method" with "an additional step to compensate for distortion caused by circular features, and a step for correcting the distorted image coordinates" (Abstract; Sec. 1).
- C2: a closed-form-style review and correction of the bias between the projected circle centre and the fitted ellipse centre, Eq. 11-17 (Sec. 2.3).
- C3: an "empirical inverse model that accurately compensates for radial and tangential distortions" (Abstract), Eq. 21-22.
- C4: "a linear method for solving the parameters of the inverse model" (Abstract), Eq. 23-24.
- C5: a Matlab toolbox for the procedure "will be available through the Internet" (Sec. 1, Sec. 5) — stated as a future availability, not delivered in this text.

# Assumptions

1. Known 3-D (or coplanar, multi-view) target coordinates; the paper does not treat self-calibration (Sec. 2). Hard.
2. After systematic errors are compensated, measurement error is white Gaussian noise, so that least squares (Eq. 10) is the best estimate (Sec. 2.2). Soft.
3. Control-point projections are formed by an ideal perspective projection of circles; the step-three correction is derived only for circular features ("we are only concerned with circles", Sec. 2.3). Hard for the Eq. 15-17 formulas.
4. Linear distortion (non-orthogonal image axes, parameters $b_1, b_2$) is dropped: "the linear distortion in modern CCD arrays is typically negligible" (Sec. 2.2); the scale factor $s_u$ is assumed to be 1 in Melen's DLT decomposition (Sec. 2.1). Soft.
5. Two radial and two tangential coefficients are taken as sufficient: "Two coefficients for both radial and tangential distortion is normally enough [4]" (Sec. 2.2).
6. Camera parameters ($D_u, D_v$) are obtained from camera/framegrabber data sheets; "their precise values are not necessary, because they are linearly dependent on the focal length f and the scale factor sx" (Sec. 2) — the paper writes $s_x$ here and $s_u$ elsewhere (note's inference: same quantity).
7. The inverse model of step four is fitted on tie-points that "cover the entire image and a small portion outside the effective area" (Sec. 4); its validity outside that region is not claimed.

# Failure regime

- **Poor initialisation of nonlinear stage.** "without proper initial parameter values the optimization may stick in a local minimum and thereby cause the calibration to fail"; DLT output is the proposed initialiser (Sec. 2.2).
- **Coplanar target, single view.** "In the case of a coplanar target, a singularity is introduced that limits the number of parameters that can be estimated from a single view"; multiple views are needed (Sec. 2.2).
- **Asymmetric-projection bias.** For a cubic target whose two visible faces are perpendicular, "there is no way to select the viewing angle so that the projection asymmetry vanishes"; the bias is about 0.14 pixels peak to peak and is "systematic causing bias to the camera parameters" (Sec. 2.3, Fig. 2b).
- **Direct methods.** DLT-type linear methods cannot incorporate lens distortion and "the accuracy of the final solution is relatively poor" in presence of noise (Sec. 2.2, citing [10] for the latter).
- **Inverse model accuracy for strong distortion.** "For more intensive distortion, the error will be slightly bigger, but under realistic conditions always less than 0.01 pixels" (Sec. 4). Behaviour at very large distortion (e.g. fisheye) is not tested; (note's inference: not evidenced either way in this paper).
- **Wei–Ma third-order implicit polynomial** gives only about 0.1 pixel accuracy because the forward model has fifth-order terms (Sec. 3).
- The step-four accuracies (< 0.0005 px fit residual, ~1e-4 px on 2000 random points, < 0.01 px for strong distortion) measure only how well the inverse model reproduces the forward model on synthetic points generated from the Table 1 parameters; they are not image-based calibration accuracies (Sec. 3-4).

# Numerical sensitivity

- DLT normalisation: $a_{34} = 1$ introduces a singularity if the true $a_{34}$ is close to zero; $a_{31}^2 + a_{32}^2 + a_{33}^2 = 1$ (Faugeras–Toscani) "is singularity free" (Sec. 2.1).
- The forward model with two radial coefficients is a fifth-order polynomial in $(\tilde u_i, \tilde v_i)$ (Eq. 18), so back-projection needs a nonlinear search or an approximate inverse (Sec. 3).
- Melen's two-iteration inverse (Eq. 19) gave "a maximum residual of about 0.1 pixels for typical lens distortion parameters"; more iterations needed for more accuracy (Sec. 3).
- Eq. 24 is the normal-equation form $\hat p = (T^T T)^{-1} T^T e$; no conditioning discussion is given. Magnitudes of the fitted $a_j$ span $\sim 10^{-2}$ to $\sim 10^{-8}$ (Table 2), i.e. the design matrix columns have very different scales (note's inference; the paper does not comment). No 32- vs 64-bit statement.
- Step 3 is not iterated: "The parameters are not optimal in a least squares sense, but the remaining error is so small that no further iterations are needed" (Sec. 2.3).
- Tie-point grid: "about 1000 - 2000 points, e.g. 40 x 40, is enough" (Sec. 3). Feature detection std "was about 0.02 pixels [4]" (Sec. 4).
- Table 2's a3 = 3.269e-06 appears misprinted: at first order a3 ≈ -p1 = 3.275e-05 (as a4 = 1.568e-05 ≈ -p2), and a refit of Eqs. 21-24 from the Table 1 parameters gives a3 ≈ 3.3e-05 (verifier's check, not stated in the paper).

# Applicability

- Use when: a known 3-D or coplanar-multi-view target with circular dots is imaged and accurate undistortion / back-projection (line of sight from pixel) is needed; the paper says the procedure is "most beneficial in camera based 3-D measurements and in robot vision, where high geometrical accuracy is needed" (Sec. 5).
- Don't use when: the target features are not circles (Eq. 15-17 are circle-specific; "similar analysis can be made for arbitrary feature shapes", Sec. 1) or the features are sub-pixel in size (step three is "needed if we use control points whose projections are larger than one pixel in size", Sec. 1).
- Compared against: Wei–Ma implicit two-plane model (Eq. 20; third-order polynomial, ~0.1 px, 63 parameters at fifth order) and Melen's iterative inverse (Eq. 19, ~0.1 px after two iterations) — Sec. 3. No comparison against other explicit calibration methods in this paper (deferred to [4]).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| `tsai1987-versatile` / `tsai-versatile-calibration` | Tsai [8] is cited among "closed-form solutions" that "are based on certain simplifications in the camera model, and therefore, they do not provide as good results as nonlinear minimization" ("simplifications in the camera model, and therefore, they do", Sec. 1; [8] in the list). | none | n/a | The quote is about a class of methods (refs [8],[1],[5]), not a Tsai-specific comparison; the paper gives no Tsai-vs-this-paper experiment. No edge (Rule A: no supersession claim made; Rule B not triggered). |
| `weng1992-camera` | Two-step methods ("the initial parameter values are computed linearly and the final values are obtained with nonlinear minimization", Sec. 1) cite [5],[10]; [10] also cited for thin-prism distortion and for poor accuracy of linear intermediate solutions (Sec. 2.2). | none | n/a | Positioning is a citation, not a claim of extension. Possible shared-concept link via `camera-distortion-models` only. |
| Wei & Ma 1993 (no registered id) | "Based on the implicit camera model proposed by Wei and Ma [9]" — paper adopts the rational-polynomial form (Eq. 20) then replaces it with a 8-parameter model (Sec. 3). | none (no page / id) | n/a | Recorded for lineage only. |
| Melen 1994 (thesis, no registered id) | Uses Melen's DLT decomposition (Eq. 9) and cites his iterative inverse (Eq. 19) as the baseline the new inverse beats: "this model will require less computation than the iterative approach suggested by Melen giving also more accurate results" (Sec. 3). | none (no page / id) | n/a | |
| `heikkila2000-circular` | not stated (this paper predates it; it says only that the other error sources are "discussed in [4]") | none | n/a | Do not infer a relation from this paper's text. |

# Connections

- Builds on: [weng1992-camera] (two-step scheme, Sec. 1; tsai1987-versatile is cited only as a closed-form contrast; the thesis/DLT sources Melen 1994, Abdel-Aziz & Karara 1971, Faugeras & Toscani 1987, Wei & Ma 1993, Slama 1980 are not registered paper ids)
- Enables: [heikkila2000-circular] (note's inference from sibling wave-5 note; this paper does not say so)
- Refutes / supersedes: none stated

# Atlas update plan

## UPDATE: camera-distortion-models
Section: the per-method lineage sections (after "Weng 1992" / before or after "Zhang 2000"), plus References.
- Add a short "Heikkilä–Silvén 1997 — radial + tangential, with an implicit inverse" subsection: forward model Eq. 4-6 (radial $k_1, k_2, \dots$; tangential Eq. 5 with $p_1, p_2$; Sec. 2); the paper's own note that the forward model with two radial coefficients is a fifth-order polynomial with no analytic inverse (Eq. 18, Sec. 3).
- Record the eight-parameter inverse model (Eq. 21-22) and its LS fit (Eq. 23-24) as the paper's answer to the inverse-mapping problem, with the paper's accuracy claims (fit residual < 0.0005 px, Fig. 3 / Sec. 4; random-points error ~1e-4 px magnitude, Fig. 4; "always less than 0.01 pixels" for realistic distortion, Sec. 4) and the baselines (Melen ~0.1 px, Wei-Ma cubic ~0.1 px; Sec. 3).
- Flag the convention difference: the tangential form (Eq. 5) is the forward (ideal-to-distorted) form with $p_1$ on the $2\tilde u\tilde v$ term in the $u$-row; the inverse model places $a_3, a_4$ in the same positions as $p_1, p_2$ (with opposite sign at first order). Coefficient values from Table 1/2 are not interchangeable across conventions.
- Add reference [Heikkilä & Silvén, CVPR 1997].

## UPDATE: tsai-versatile-calibration
Section: Remarks / historical context.
- Optional: Heikkilä–Silvén 1997 cite Tsai [8] among closed-form methods that rely on camera-model simplifications (Sec. 1). No edge.

## NEW: heikkila-four-step-calibration
Type: algorithm
Category: calibration
Primary source: this paper (`heikkila1997-four-step`); companion `heikkila2000-circular` should be consulted jointly.
Criterion assessment: the page criterion (algorithm page) is met only if the sibling note `heikkila2000-circular` is also ingested, because the circular-feature bias correction (Sec. 2.3 here) is developed further there; this 7-page paper alone supplies a complete, self-contained four-step procedure, explicit equations for the correction and an inverse-model fit, so a standalone page is defensible. Recommend the orchestrator decide between one page covering both papers (primary `heikkila2000-circular`, this paper as a reference) and a separate historical page for the 1997 procedure.
- Goal: explicit camera calibration with distortion (radial + tangential) plus implicit back-projection model.
- Algorithm: four steps (DLT Eq. 7-9, LM Eq. 10, circle-centre bias correction Eq. 15-17, inverse model Eq. 21-24).
- Implementation: tie-point grid 40 x 40, solve Eq. 24 for $a_1 \dots a_8$, interpolate for arbitrary $(u, v)$.
- Remarks: eight intrinsic parameters estimated ($f, s_u, u_0, v_0, k_1, k_2, p_1, p_2$; Sec. 2.2); 6 extrinsic per view; $b_1, b_2$ dropped.
- References: Tsai 1987, Weng 1992, Melen 1994 (thesis), Wei & Ma 1993, Abdel-Aziz & Karara 1971, Faugeras & Toscani 1987.

# Provenance

All locators refer to the 7-page CVPR 1997 PDF, read from the rendered pages; equation numbers are as printed.

- Sec. 1 (p. 1): four-step description, "extension to the two-step procedure", step enumeration, Matlab toolbox promise.
- Sec. 2 (pp. 1-2): extrinsics (Eq. 1, Euler angles $\omega, \varphi, \kappa$), pinhole projection Eq. 2-3, radial Eq. 4, tangential Eq. 5, full model Eq. 6; "Typically, one or two coefficients are enough"; thin-prism and linear-distortion remarks.
- Sec. 2.1 (p. 3): DLT Eq. 7-8, matrices $L$, $a$; normalisations $a_{34} = 1$ and $a_{31}^2 + a_{32}^2 + a_{33}^2 = 1$; decomposition Eq. 9 with $V, B, F$ (focal length $f$, principal point $(u_0, v_0)$, linear distortion $b_1, b_2$); coplanar-target singularity.
- Sec. 2.2 (pp. 3-4): Eq. 10 objective; LM; DLT initialisation; "A global minimum of Eq. (10) is then usually achieved after a few iterations"; eight intrinsic parameters; six extrinsic parameters per view.
- Sec. 2.3 (pp. 4-5): Eq. 11-14 (cone, rotation, conic with coefficients $k, l, m, n, p, q, r, s, t$), Eq. 15 ellipse centre (the printed numerator contains an undefined "w" in the factor (wp - qs); it is a misprint for $t$: with w = t, Eq. 15 equals the centre of the conic Eq. 14, checked symbolically), Eq. 16 projected circle centre ($\gamma = 0$), Eq. 17 correction; Fig. 1, Fig. 2 (about 0.14 pixels peak to peak). Eq. 14 is also misprinted: in the coefficient list t and s stand for alpha and beta in k, l, m and n, p, q (compare Eq. 13), and the term 2(lm + pq - st) lacks its factor y.
- Sec. 3 (pp. 5-6): Eq. 18 (fifth-order polynomial), Eq. 19 (Melen), Eq. 20 (Wei–Ma rational polynomial, 21 terms per set at fifth order, 63 parameters total), Eq. 21-22 (inverse model), Eq. 23-24 (LS fit with $u_i, v_i, T, p, e$ as defined on p. 6); "40 x 40", "1000 - 2000 points".
- Sec. 4 (pp. 6-7): Table 1 ($s_u = 1.0039$, $f = 8.3431$ mm, $u_0 = 367.6093$, $v_0 = 305.8503$ px; $k_1 = -3.186\text{e-}03$ mm$^{-2}$, $k_2 = 4.755\text{e-}05$ mm$^{-4}$, $p_1 = -3.275\text{e-}05$ mm$^{-1}$, $p_2 = -1.565\text{e-}05$ mm$^{-1}$); Table 2 ($a_1 = -8.328\text{e-}03$, $a_2 = 1.670\text{e-}04$, $a_3 = 3.269\text{e-}06$, $a_4 = 1.568\text{e-}05$, $a_5 = 2.202\text{e-}04$, $a_6 = -1.518\text{e-}07$, $a_7 = -3.428\text{e-}08$, $a_8 = -1.151\text{e-}02$); Fig. 3 (fitting residual, maximum less than 0.0005 pixels), Fig. 4 (2000 random points, error histograms).
- Sec. 5 (p. 7): conclusion; "the error caused by the inverse model is negligible".

Verbatim quotes used (each present on a single line of the cached `.txt`): "A global minimum of Eq. (10) is then usually"; "that the linear distortion in modern CCD arrays is typically"; "are not the same for circular features with non-zero radius."; "the remaining error is so small that no further iterations are"; "systematic causing bias to the camera parameters."; "was less than 0.01 pixel units, even with a substantial"; "less than 0.0005 pixels."; "1000 - 2000 points, e.g. 40 x 40, is enough."; "this model will require less computation than the iterative"; "approach suggested by Melen giving also more accurate"; "method gave a maximum residual of about 0.1 pixels for"; "simplifications in the camera model, and therefore, they do"; "the calibration procedure presented in this article"; "is performed with a known target."; "the intermediate solution does not satisfy the".

Cache issues: the `.txt` is a two-column pdftotext dump with interleaved columns; Eq. 15, 18, 20-22 are garbled there and were read from the PDF page images. Quotes spanning two lines in the printed text were stitched from adjacent `.txt` fragments in running prose above; the verbatim-quote list above is the single-line-verified set.
