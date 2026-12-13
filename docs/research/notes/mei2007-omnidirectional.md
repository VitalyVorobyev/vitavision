---
paper_id: mei2007-omnidirectional
title: "Single view point omnidirectional camera calibration from planar grids"
authors: ["C. Mei", "P. Rives"]
year: 2007
url: https://inria.hal.science/hal-00767674v1/file/omni_calib.pdf
created: 2026-12-13
relevant_atlas_pages: [scaramuzza-omni-calibration, kannala-brandt-model, zhang-planar-calibration, camera-distortion-models, pinhole-camera-model, bundle-adjustment]
---

# Setting

Calibration of single-viewpoint (central) omnidirectional sensors from images of planar grids: parabolic, hyperbolic, wide-angle (~70 deg) and spherical-mirror sensors (Abstract; §VI). Inputs: several images of a standard planar grid (chessboard-like; sizes 5 x 7, 7 x 9) with known square size; the user clicks four grid corners per image plus, optionally, a mirror centre and border point, and at least four points on a line image (§V steps 1-3). Outputs: an 18-parameter vector V = [V1 V2 V3 V4] (§III.E): extrinsics V1 (quaternion + translation, 7), mirror parameter xi (1), distortion V3 = [k1 k2 k3 k4 k5] (5), generalised camera V4 = [alpha gamma1 gamma2 u0 v0] (5). The mirror parameters need not be known ("simple without the need to know the mirror parameters", Conclusion). The paper is a 6-page ICRA paper (HAL copy: cover page + pp. 3945-3950).

# Core idea

The model is an exact theoretical projection (the Geyer-Barreto unified model, "slightly modified", §II) to which a small set of well-identified error parameters is added (§III; Abstract). Projection chain (§II, steps 1-4): world point X in the mirror frame is normalised onto the unit sphere, X_s = X/||X|| = (Xs, Ys, Zs); shifted to a frame centred at C_p = (0, 0, xi), (Xs, Ys, Zs + xi); projected onto the normalised plane, m = (Xs/(Zs+xi), Ys/(Zs+xi), 1) = h(X_s); then mapped by a generalised camera matrix K = [[f1 eta, f1 eta alpha, u0],[0, f2 eta, v0],[0, 0, 1]] (Eq. 1). Because the matrix is a "generalised camera projection matrix", "f and eta cannot be estimated independently"; the paper writes gamma_i = f_i eta (§II). The inverse ("lifting") is Eq. (2): h^-1(m) = [ (xi + sqrt(1+(1-xi^2)(x^2+y^2)))/(x^2+y^2+1) * x, same * y, (xi + sqrt(...))/(x^2+y^2+1) - xi ]^T.

In the implemented pipeline a distortion function D is inserted between the mirror transformation H and the camera P: G = P o D o H o W (§III.E). Distortion is applied after the mirror map, in the normalised plane; the paper notes that applying it before the collineation induced by eta (separate mirror + camera) would be equivalent, 'as it consists only in a change of variable' (§III). Radial distortion L(rho) = 1 + k1 rho^2 + k2 rho^4 + k5 rho^6 (Eq. 4); tangential distortion dx = [2 k3 xy + k4 (rho^2 + 2x^2); k3 (rho^2 + 2y^2) + 2 k4 xy] (Eq. 5); camera P(X, V4) = [gamma1 (x + alpha y) + u0; gamma2 y + v0] (Eq. 6). Calibration minimises F(x) = 1/2 sum_i [G(V, g_i) - e_i]^2 (Eq. 7) by non-linear minimisation, "for example a Levenberg-Marquardt approach" (§IV), with the Jacobian chain of Eq. (8) (blocks 2x2, 2x2, 2x2, 2x7, 2x1, 2x5, 2x5 for a total 2x18).

Initialisation (§IV-V): assume small errors, k1..k5 ~ alpha ~ 0, gamma1 ~ gamma2; take xi = 1; principal point from the mirror border (circle fit by random sampling and medians, §IV.A) or the image centre; estimate gamma linearly from >= 4 points on a non-radial line image (Eqs. 9-10, SVD of an n x 4 matrix); estimate each grid's extrinsics from four user-selected grid corners; reproject the grid and refine corners at subpixel level with a saddle-point (hyperbolic paraboloid) fit (Eqs. 11-12); then run the global minimisation (§V steps 1-5).

# Claimed contributions

- C1: A calibration "based on an exact theoretical projection function to which we add well identified parameters to model real-world errors", giving "a full methodology from the initialisation of the intrinsic parameters to the general calibration" (Abstract).
- C2: Only four points need to be selected for each calibration grid ("only four points need to be selected for each calibration grid", §I; steps in §V).
- C3: The unified model's validity for fisheye (via the division model, Eq. 3 and the following relation) and for spherical sensors is discussed (§II a, b; Abstract: "We also discuss the validity of the approach for fish-eye and spherical models").
- C4: Validation on parabolic, hyperbolic, wide-angle and spherical sensors (Abstract; §VI).
- C5: An open-source implementation "available ... on the author's Web page" (Abstract; the URL is not given in the paper).
- C6: An initialisation of the generalised focal length from line-image points that can in principle be run on randomly chosen points "in a RANSAC fashion", giving "an auto-calibration approach" (§IV.B, closing parenthesis).

# Assumptions

1. Single effective viewpoint (central sensor) (title; §II). Hard for the model; the spherical mirror violates it and is handled by approximation (§II b: "A spherical sensor does not have a single viewpoint").
2. Assembly errors are small, so the 18-parameter reduced model (Fig. 2) suffices: "We decided to reduce the number of parameters by making the assumption that the errors due to the assembly of the system are small" (§I). Initialisation uses k1 ~ ... ~ k5 ~ alpha ~ 0, gamma1 ~ gamma2 (§IV).
3. The grid is planar with known size; four of its corners are identifiable (user-selected) in each image (§IV, §V step 3).
4. Image of a grid corner is locally a saddle point of a hyperbolic paraboloid; "This assumption stays locally valid for catadioptric sensors" (§V.A).
5. For the linear focal-length step, xi = 1 is assumed and at least four points lie on a non-radial line image (§IV; step 3 of the procedure checks n_x^2 + n_y^2 > threshold, "for example threshold = 0.95"). As printed this test is inverted — n_x^2 + n_y^2 = 1 - n_z^2 is largest for a radial line (n_z = 0), for which the focal length cannot be computed; the page verifier's reading is that lines with n_z near zero are to be rejected (page ledger mei-rives-omni-calibration, c041).
6. Soft: errors in (xi, gamma) initial values are tolerated by the point-extraction step (Table III).

# Failure regime

- Spherical mirror: not truly single viewpoint (§II b); "The border extraction process did not prove very efficient in this case" so the image centre was used for the principal point (§VI.E).
- Wide-angle sensor: "The value of xi does not have a simple interpretation for wide-angle sensors"; gamma changed strongly (448 initial to 635.91 / 641.02 final), "probably due to the radial distortion and the change in xi" (§VI.D). There is no mirror border, so the principal point was initialised at the image centre (160, 120) (§VI.D).
- Parabolic with telecentric lens: ignoring distortion leaves mean absolute error [0.74, 0.82] px against [0.18, 0.31] px with distortion, so distortion "should thus be taken into account" (§VI.B). For the hyperbolic sensor, ignoring distortion raised error only to [0.31, 0.31] px (§VI.C).
- Extraction with wrong mirror parameters: percentage of correctly extracted points drops from 99.7 (0 % error in (xi, eta)) to 76 (40 %) (Table III), yet "We still managed to calibrate the sensor with an error of 40 %" (§VI.A, quoted from "the sensor with an error of 40 %").
- Wide-angle result "[k1, k2] = [-0.882.76] +- [0.087, 1.28]" is printed this way in the PDF (§VI.D); the decimal point or sign is missing in the source, value not recoverable (note's inference: probably -0.88 and 2.76, unconfirmed).

# Numerical sensitivity

- Gamma estimation: SVD of the n x 4 matrix P, least-squares solution from the last right singular vector (§IV.B); t = c1^2 + c2^2 + c3 c4 must be > 0; d = sqrt(1/t); n_x = c1 d, n_y = c2 d; n_z = sqrt(1 - n_x^2 - n_y^2); gamma = c3 d / n_z (§IV.B steps 1-5).
- The paper claims f and eta are not separately identifiable, which motivates estimating gamma_i = f_i eta (§II).
- The paper notes a Gaussian convolution is "generally employed" to improve robustness of the saddle-point extraction (§V.A).
- The cost (Eq. 7) is minimised in pixel space; the paper remarks that polynomial approximations "are often valid only locally and badly approximate the projection around the edges", biasing e.g. maximum-likelihood motion estimation under Gaussian errors (§VI, before §VI.A).
- Rotation parametrised by quaternion (7 extrinsic unknowns: 4 + 3) citing Salamin [9] (§III.A).
- Error reporting: intervals are three times the standard deviation (§VI.B).

# Applicability

- Use when (as stated): a central catadioptric (parabolic / hyperbolic) or fisheye-like camera must be calibrated from planar grids without known mirror parameters (§I, Conclusion).
- Don't use when: the sensor is far from single-viewpoint (the spherical case is validated only on a low-quality webcam setup, §VI); the paper gives no other negative guidance.
- Compared against (what this paper says about the polynomial approach of Scaramuzza et al. [10], in its own words): "In [10], the authors propose a method relying on a polynomial approximation of the projection function. With this model, initial values of the projection function are difficult to obtain so the user has to select each point of the calibration grid independently for the calibration." The Abstract says "Recent techniques based on polynomial approximations lead to impractical calibration methods" (impractical claim; the quote anchor is "approximations lead to impractical calibration methods"). In §VI the paper adds that "polynomial approximations are often valid only locally and badly approximate the projection around the edges." No experimental comparison with [10] is reported (note's inference from reading all of §VI: only the paper's own four sensors are evaluated).
- What this paper says about the Geyer-Barreto model it builds on: "we present here a slightly modified version of the projection model of Geyer and Barreto [4], [1]" (§II; refs [4] Geyer and Daniilidis, ECCV 2000; [1] Barreto and Araujo, CVPR 2001). The modification, as far as the paper describes: eta absorbed into the generalised camera matrix K and an extra distortion stage added (§II, §III). Table I gives (xi, eta) per mirror type; Table II the mirror equations.
- What it says about Zhang: "In the specific case of perspective cameras, methods using planar grids [14] are popular because of the simplicity of use and the precise results they procure. This article aims at generalising this type of approach to central catadioptric sensors." ([14] is Zhang, ICCV 1999; the registered edition in the index is zhang2000-flexible, a different venue/year.)

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| scaramuzza-omni-calibration | "initial values of the projection function are difficult to obtain" ... "so the user has to select each point of the calibration grid" (§I); "approximations lead to impractical calibration methods" (Abstract) | compared_with | medium | Same problem class (central omnidirectional calibration from planar grids), different projection model (polynomial vs exact unified model plus distortion). Not supersession: no claim of strictly more general; the paper does not compare experimentally. Concurrent-ish (2006 vs 2007) but the paper positions itself against [10] only. Peer practitioner choice argued in §I/Abstract/§VI without measurement; Scaramuzza page (older) hosts the comparison once a Mei page exists. |
| zhang2000-flexible | "This article aims at generalising this type of approach to central catadioptric sensors" (§I) | none (verifier: reuses no part of Zhang's method) | low | Cites Zhang ICCV 1999 [14], not the 2000 TPAMI edition; chronology OK (1999/2000 <= 2007). "Generalising this type of approach" is an intellectual-lineage statement; whether it meets `feeds_into` ("incorporating A as a named internal component") is doubtful because no Zhang component is reused as stated. Treat as no edge unless the user decides otherwise. |
| kannala-brandt-model | not mentioned in the paper (the 2006 Kannala-Brandt paper is not cited) | none | n/a | No positioning statement. Do not infer. |
| camera-distortion-models | "we have k1 ~ k2 ~ k3 ~ k4 ~ k5 ~ alpha ~ 0" (§IV); radial + tangential model citing Weng et al. [12] and Heikkila-Silven [6] (§III.C) | none | n/a | A usage/citation of standard distortion terms; also cites the division model ([2], [3] in §I; [2] for fisheye in §II a). Concept-page candidate only (see update plan). |

# Connections

- Builds on: Geyer-Daniilidis unified theory (ref [4], not registered), Barreto-Araujo (ref [1], not registered), Zhang planar calibration (zhang2000-flexible; paper cites the ICCV 1999 version), Heikkila-Silven four-step (heikkila1997-four-step; distortion model, ref [6]), Lucchese-Mitra saddle points (ref [7] = lucchese2003-saddle: same title, APCCAS, DOI 10.1109/apccas.2002.1115151; index year 2003 vs the paper's 'Dec 2002'), Ying-Hu (ref [13], unregistered), Brauer-Burchardt-Voss and Fitzgibbon division model (refs [2], [3]; fitzgibbon1999-ellipse in the index is a different paper), Weng et al. (ref [12], weng1992-camera), Salamin quaternions (ref [9]).
- Positions against: scaramuzza2006-omni (ref [10]); Gonzalez-Barbosa full-parameter model (ref [5], over-parametrised: "too many parameters make the equations difficult to minimise because of the numerous local minima, the need for a lot of data and the numerical instability introduced into the Jacobian", §I); Sturm-Ramalingam non-parametric (ref [11], only mentioned: "Non-parametric [11] approaches have also been studied", §I).
- Enables: not stated in the paper.
- Refutes / supersedes: none stated.

# Atlas update plan

Role: supplementary update (not the primary source of any existing page). Slugs verified on disk under content/.

## UPDATE: scaramuzza-omni-calibration
Section: Remarks (and References if the page wishes to cite an alternative model).
- This paper's own characterisation of the polynomial approach: initial values hard to obtain, user clicks every grid point; polynomials valid only locally and poor near the edges (quotes above; §I, §VI). Attribute to Mei-Rives 2007 as their stated view, not as a finding of this page.
- Do not add a `compared_with` edge without the user's decision (see Stated relations).
- Page currently has `sources.references` [zhang2000-flexible, rufli2008-blurred]; a `mei2007-omnidirectional` reference would be needed only if the page cites the claim.

## UPDATE: kannala-brandt-model
Section: none required. The paper does not mention Kannala-Brandt.

## UPDATE: camera-distortion-models
Section: possible mention of the unified (Geyer-Barreto / Mei) projection model and the radial + tangential distortion form of Eqs. (4)-(5); source diversity: needs >= 2 further sources already cited there (check page before adding). Low priority.

## NEW: mei-unified-omnidirectional-calibration (suggested slug; conditional)
Type: algorithm
Category: calibration (camera-model)
Primary source: this paper (mei2007-omnidirectional)
Criterion: it is a distinct method with a substantive technical contribution (unified-model-based calibration with 18-parameter V and the four-click initialisation, Eqs. 1-12) not described on any existing page, so the algorithm-page criterion appears met; it also cleanly pairs with scaramuzza-omni-calibration. Caveat: the paper is a six-page conference paper whose unified-model theory is attributed to refs [4], [1]; no research note exists for those, so the page should stay scoped to this paper's calibration procedure. Suggested bullets:
- Goal: calibrate central catadioptric / fisheye / spherical sensors from planar grids, mirror parameters unknown (Abstract, Conclusion).
- Algorithm: unified projection steps 1-4 and Eq. (1)-(2), Tables I-II (xi, eta values); distortion Eqs. (4)-(5); camera Eq. (6); cost Eq. (7); initialisation (Eqs. 9-10, §IV.B steps 1-5); calibration steps §V 1-5; subpixel saddle point Eqs. (11)-(12).
- Remarks: fisheye via division-model equivalence at xi = 1 (§II a, Eq. 3); spherical approximation (§II b); f and eta not separately estimable (§II); results §VI.B-E with the failure notes above; Table III robustness.
- No relation edges are committed here; see Stated relations.

# Provenance

All locators refer to the HAL PDF (page 1 is the HAL cover; paper pages follow). Equations and numbers were read from the rendered PDF pages, not from the garbled .txt.

- Abstract, §I (PDF p. 2): quotes on exact-model + error parameters, polynomial impracticality, four points per grid, Gonzalez-Barbosa over-parametrisation, Zhang generalisation, unified model choice.
- §II (PDF p. 2-3): projection steps 1-4; Eq. (1) K matrix; Eq. (2) lifting; Table I (xi, eta: parabola 1, -2p; hyperbola d/sqrt(d^2+4p^2), -2p/sqrt(d^2+4p^2); ellipse d/sqrt(d^2+4p^2), 2p/sqrt(d^2+4p^2); planar 0, -1); Table II mirror equations with a = 1/2 (sqrt(d^2+4p^2) +- 2p), b = sqrt(p (sqrt(d^2+4p^2) +- 2p)) (the +- is '-' for a hyperbola and '+' for an ellipse); §II a Eq. (3) m_d = (X/(Z+||X||), Y/(Z+||X||), 1) and rho_u = 2 rho_d / (1 - rho_d^2) ("the division model"); §II b spherical.
- §III (PDF p. 3-4): A-E; Eq. (4)-(6); G = P o D o H o W; V has 18 parameters; Eq. (7) cost; Eq. (8) Jacobian dimensions.
- §IV (PDF p. 4-5): small-error assumptions; §IV.A mirror border (3 steps); §IV.B Eq. (9) f(m) = 1/2 - 1/2 (x^2+y^2) at xi = 1; Eq. (10) g(m) = gamma/2 - (u_c^2 + v_c^2)/(2 gamma) (the extracted .txt and the PDF print "y_c^2" in one place, a typo in the source); line-image constraint n_x u_c + n_y v_c + a/2 - b (u_c^2+v_c^2)/2 = 0 with a = gamma n_z, b = n_z/gamma; P matrix rows [u_ci, v_ci, 1/2, -(u_ci^2+v_ci^2)/2]; steps 1-5.
- §V (PDF p. 5-6): calibration steps 1-5; §V.A Eq. (11) F(x,y) = a x^2 + b xy + c y^2 + d x + e y + f; Eq. (12) 2ax + by + d = 0, bx + 2cy + e = 0; Figs. 5-10.
- §VI (PDF p. 6-7): setups - parabolic: S80 mirror (RemoteReality), p = 16.7 mm, r = 40 mm, telecentric lens, 2048 x 1016, 8 images of a 5 x 7 grid with 42 mm squares (7 images used in the reported calibration step); hyperbolic: Accowle HM-N15, a = 37.67 mm, b = 24.62 mm, r ~ 30 mm, 800 x 600, 6 images of 7 x 9 grid with 30 mm squares; wide-angle (~70 deg), 320 x 240, 21 images, same grid as hyperbolic; spherical: webcam in front of a ball, 352 x 264, 7 images, grid same as parabolic. Table III: % error in (xi, eta) 0/10/20/30/40 -> % correct points 99.7/88/81/83/76.
- §VI.B parabolic: (u0, v0) from border (983.65, 545.17); gamma = 569; initial mean abs error [1.92, 2.02] px; result [gamma1, gamma2] = [598.66, 597.69] +- [6.52, 7.75]; [u0, v0] = [980.87, 545.02] +- [3.73, 4.11]; [k1, k2] = [-0.088, 0.017] +- [0.007, 0.004]; final error [0.18, 0.31] +- [0.16, 0.28]; without distortion [0.74, 0.82], 3 sigma = [0.59, 0.71].
- §VI.C hyperbolic: (u0, v0) = (390.67, 317.69), gamma = 270; initial error [1.02, 1.24]; result [gamma1, gamma2] = [242.11, 241.05] +- [9.54, 9.32]; [u0, v0] = [386.54, 321.69] +- [1.70, 1.61]; xi = 0.780; [k1, k2] = [-0.101, 0.013] +- [0.0120, 0.0013]; error [0.29, 0.30] +- [0.27, 0.26]; without distortion [0.31, 0.31] +- [0.29, 0.27].
- §VI.D wide-angle: (u0, v0) initial (160, 120), gamma = 448; initial error [0.73, 0.69] px; after minimisation [0.13, 0.14] +- [0.12, 0.14]; [gamma1, gamma2] = [635.91, 641.02] +- [0.38, 0.38]; [u0, v0] = [166.40, 110.23] +- [1.65, 1.19]; xi = 1.40; [k1, k2] printed "[-0.882.76] +- [0.087, 1.28]".
- §VI.E spherical: initial (u0, v0) = (184, 127), gamma = 137.7, initial error [0.65, 0.62] px; final error [0.16, 0.15] +- [0.12, 0.11]; [gamma1, gamma2] = [164.79, 162.84] +- [9.36, 9.31]; [u0, v0] = [183.10, 126.31] +- [1.33, 0.30]; xi = 0.945; [k1, k2, k4] = [-0.322, 0.067, 0.0043] +- [7.6, 6.3, 2.0] x 1e-3; Fig. 11 radial error: "The error is distributed uniformly in the image."
- Conclusion (PDF p. 7): "In this article, we presented a general calibration approach"; "We showed theoretically that the method can be used to model central catadioptric, fisheye and spherical sensors."

Counts: 12 numbered equations (Eqs. 1-12) plus ~5 unnumbered relations (projection steps 1-4, rho_u division-model relation, line-image constraint, a/b definitions, the 5 steps for gamma) and 2 tables of equations/parameters (Tables I-II).

Cache notes: the .txt interleaves the two columns and garbles all math, so every equation above was taken from the PDF images. Typo-level oddities in the source itself: Eq. (10) prints y_c^2 for v_c^2 in its g(m) line; Eq. (8) labels the V1-V3 bracket 2x12 though its blocks sum to 2x13, and prints dH/dW, dW/dV1 as 2x2, 2x7 although W yields a 3-D point; the overall 2x18 is right; "[-0.882.76]" in §VI.D; §VI.B says 8 images were taken but "7 images" in the calibration step. The cache is a complete 7-page HAL copy (cover + 6 pages), no missing pages. Not ingested: refs [1], [4], [13] (unified model theory).
