---
paper_id: chaumette2007-visual-servo-control-2
title: "Visual servo control. II. Advanced approaches [Tutorial]"
authors: ["F. Chaumette", "S. Hutchinson"]
year: 2007
url: https://hal.inria.fr/inria-00350638/document
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, homography, epipolar-geometry, tsai-lenz-handeye]
---

# Setting

Second half of a two-part tutorial on visual servo control (IEEE RAM, vol. 14 no. 1, pp. 109-118; Provenance: title page, p. 109). Part I (the sibling note chaumette2006-visual-servo-control-1) introduced the basic schemes; Part II covers (a) estimating the 3-D parameters or the interaction matrix numerically, (b) hybrid, partitioned and "advanced" IBVS schemes, (c) optimisation, redundancy, switching and trajectory planning, (d) moving targets, (e) joint-space control with eye-in-hand and eye-to-hand cameras.

Inputs: image feature vector $\mathbf s$ (points, lines, moments, ...) and a desired value $\mathbf s^*$; a known or estimated interaction matrix. Output: a camera velocity $\mathbf v_c$ (6-vector), or joint velocities $\dot{\mathbf q}$ in the joint-space section. Only velocity controllers and geometric features of a classical perspective camera are considered (Conclusion, p. 117: "In this tutorial, we have only considered velocity controllers.").

# Core idea

Everything is organised around the basic relation $\dot{\mathbf s} = \mathbf L_s \mathbf v_c$ (Eq. 1, p. 109) and the proportional law $\mathbf v_c = -\lambda \widehat{\mathbf L_e^+}\, \mathbf e$ with $\mathbf e = \mathbf s - \mathbf s^*$ (Eq. 2, p. 109), where $\dot{\mathbf e} = \mathbf L_e \mathbf v_c$ (Eq. 3). An approximation $\widehat{\mathbf L_e^+}$ is needed because the 3-D parameters (notably point depth) are not measured directly (p. 109). Part II then varies one ingredient at a time.

1. Obtaining the missing 3-D parameters: from the essential/fundamental matrix, or preferably from a homography $\mathbf H = \mathbf R + \frac{\mathbf t}{d^*}\mathbf n^{*\top}$ (Eq. 4, p. 110), whose decomposition yields $\mathbf R$, $\mathbf t/d^*$ and $\mathbf n^*$ (two solutions; the correct one selected with knowledge of the desired pose). Alternatively skip modelling and estimate $\mathbf L_s$ or $\mathbf L_s^+$ numerically from observed feature changes under known camera motions, by least squares (Eqs. 5-6) or the Broyden rule (unnumbered, p. 111).
2. Hybrid schemes: split $\mathbf s$ into $\mathbf s_t$ (translation) and a rotation part $\theta\mathbf u$, so that $\dot{\mathbf s}_t = \mathbf L_v \mathbf v_c + \mathbf L_\omega \boldsymbol\omega_c$; with $\boldsymbol\omega_c = -\lambda\theta\mathbf u$ (Eq. 7) one gets $\mathbf v_c = -\mathbf L_v^+(\lambda\mathbf e_t + \mathbf L_\omega\boldsymbol\omega_c)$ (Eq. 8). For 2 1/2-D, $\mathbf s_t=(\mathbf x,\log Z)$ and $\mathbf L_v$ is triangular and always invertible (p. 111).
3. Partitioned schemes: isolate the optic-axis DOF, $\mathbf v_{xy} = -\mathbf L_{xy}^+(\lambda\mathbf e(t)+\mathbf L_z\mathbf v_z)$ with $\mathbf v_z$ driven by $\alpha$ (in-image angle) and $\sigma^2$ (polygon area) (p. 112-113); or use cylindrical coordinates $(\rho,\theta)$ of image points (Eq. 9).
4. Performance: LQG optimal control, resolvability / motion perceptibility, gradient projection onto the null space of the main task, IBVS/PBVS switching on Lyapunov thresholds, feature-trajectory planning with a feedforward term (pp. 114-115).
5. Moving targets: $\dot{\mathbf e} = \mathbf L_e\mathbf v_c + \partial\mathbf e/\partial t$ (Eq. 10), compensated by an estimate of $\partial\mathbf e/\partial t$ (Eq. 11), integral term or feedforward + filtering (p. 115).
6. Joint space: $\dot{\mathbf s} = \mathbf J_s\dot{\mathbf q} + \partial\mathbf s/\partial t$ (Eq. 13), with $\mathbf J_s = \mathbf L_s\,{}^c\mathbf V_N\,\mathbf J(q)$ (eye-in-hand, Eq. 14) or $-\mathbf L_s\,{}^c\mathbf V_N\,{}^N\mathbf J(q)$ (eye-to-hand, Eq. 15) and the control law $\dot{\mathbf q} = -\lambda\widehat{\mathbf J_e^+}\mathbf e - \widehat{\mathbf J_e^+}\widehat{\partial\mathbf e/\partial t}$ (Eq. 17), p. 116.

# Claimed contributions

Tutorial / survey; no enumerated contributions. The paper states its own scope: "We begin Part II of the tutorial by describing two" (p. 109) approaches to estimating the interaction matrix, then advanced techniques that "relative shortcomings of the PBVS and IBVS methods" (p. 109). No novelty claim is made for the surveyed methods, which are attributed by citation.

# Assumptions

1. (Hard) Perspective-camera geometric features only; no image-motion features or non-perspective sensors (Conclusion, p. 117).
2. (Hard) Velocity-controlled robot; dynamics ignored (Conclusion, p. 117).
3. (Soft) Depth of each point (or of a primitive/object) appears in the translational columns of the interaction matrix and must be estimated unless only the desired depth $Z^*$ is used (p. 109, p. 113).
4. (Soft) Homography estimation needs four matched coplanar points; for non-coplanar points, three points define a plane and five more are needed (p. 110, citing [3]).
5. (Soft) The camera-to-end-effector transform ${}^c\mathbf V_N$ is usually constant for eye-in-hand, and "a coarse approximation of this transform" (p. 116; continues "matrix is sufficient in visual servoing"). For eye-to-hand, cV_N in Eq. 15 changes along the servo and must be re-estimated each iteration (pose estimation); the equivalent Eq. 16, J_s = -L_s cV_0 0J(q), uses a constant cV_0, for which a coarse approximation is usually sufficient (p. 116).
6. Numerical interaction-matrix estimation requires $N>6$ independent camera motions for $\mathbf L_s$ and $N>k$ for $\mathbf L_s^+$ (p. 110, Eqs. 5-6).
7. Switching schemes: thresholds must be "selected appropriately" (p. 114).
8. Numerical (direct) estimation of the interaction matrix is useful only for IBVS; for PBVS all its coefficients are obtained from s (p. 110).

# Failure regime

- Epipolar geometry degenerates near convergence: "when the current and desired images are similar, the epipolar" geometry becomes degenerate (p. 110), so the partial pose cannot be estimated accurately (p. 110); homography is therefore generally preferred.
- Pose estimation from a 3-D model "unstable due to image noise" (p. 109, "such an estimation can be quite").
- Numerically estimated interaction matrices: "no theoretical stability and robustness analysis can be" made (p. 111).
- Optimal-control secondary constraints can be contradictory and cause local minima, e.g. a joint-limit-avoidance motion exactly opposite to the motion toward the goal gives zero global motion (p. 114). Gradient projection fails when $\mathbf L_e$ has full rank 6 because $\mathbf P_e\mathbf e_s = 0$ for all $\mathbf e_s$ (p. 114).
- Closed loop (Eq. 12): even if L_e hat(L_e^+) > 0, e converges to zero only if L_e hat(L_e^+) hat(de/dt) = de/dt (joint space: J_e hat(J_e^+) hat(de/dt) = de/dt, p. 117); otherwise tracking errors remain (p. 115). Tracking error for a moving target: with $\dot e=-\lambda e+b$, $e(t)=e(0)\exp(-\lambda t)+b/\lambda$ converges to $b/\lambda$; high gain reduces it but too high a gain can destabilise (p. 115). Integral compensation cancels tracking error only for constant target velocity (p. 115).
- Redundant feature sets ($k\ge 9$ with three points, Cervera et al.) are stated free of attractive local minima per [19] (p. 112).
- Joint-space: $\mathbf J(q)$ can be singular while $\mathbf J_s$ is not (p. 117).

# Numerical sensitivity

- Hybrid 2 1/2-D: $\mathbf L_v$ is triangular and always invertible; $\rho_Z = Z/Z^*$ is obtained from the partial pose estimate (p. 111). Globally asymptotically stable in perfect conditions (k = 6); stability under calibration errors analysed in [14]; the single unknown Z* can be estimated online by adaptive techniques [15] (pp. 111-112).
- Cylindrical coordinates: $\theta$ is undefined at $\rho=0$ (Eq. 9, p. 113).
- Pseudo-inverse choice matters: using Eq. 2 then robot inverse Jacobian differs from Eq. 17; with (2) $\mathbf v_c$ is minimal, with (17) $\dot{\mathbf q}$ is minimal (p. 117).
- Finite-difference estimate $\widehat{\dot{\mathbf e}}(t)=(\mathbf e(t)-\mathbf e(t-\Delta t))/\Delta t$, giving $\widehat{\partial \mathbf e/\partial t}=\widehat{\dot{\mathbf e}}-\mathbf L_e\widehat{\mathbf v}_c$; Kalman or other filtering can improve it (p. 115).
- Stability conditions: $\mathbf J_e\widehat{\mathbf J_e^+}>0$ for $k=n$ (Eq. 18); $\widehat{\mathbf J_e^+}\mathbf J_e>0$ for $k>n$ (local, Eq. 19), p. 116. Actual extrinsics appear in $\mathbf J_e$, estimated ones in $\widehat{\mathbf J_e^+}$ (p. 116).

# Applicability

- Use when (as stated): a basic IBVS/PBVS scheme has the shortcomings that hybrid, partitioned or switching schemes address (p. 109); the target moves (p. 115); the robot cannot realise the 6-D camera velocity (e.g. fewer than six DOF) so control must be in joint space; the same joint-space formulation covers eye-to-hand cameras (p. 116).
- Don't use numerically estimated $\mathbf L$ when a stability/robustness analysis is needed (p. 111).
- Compared against (within the paper): basic IBVS and PBVS of Part I; Fig. 1-3 compare the hybrid and cylindrical schemes on the Part I example.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| chaumette2006-visual-servo-control-1 | "In Part I (IEEE Robotics and" (p. 109; continues "fundamental concepts and descr") | none (companion part; no relation type fits) | high | Two-part tutorial; no atlas edge unless both get pages. |
| malis1999-2-5d-visual-servoing | "D) Visual Servo [13] was the first to exploit such a partitioning in" (p. 111; "combining IBVS and PBVS") | none (no page yet) | medium | Priority claim as stated by the tutorial; [13] is Malis, Chaumette, Boudet 1999. |
| corke2001-partitioned | "The first work in this area partitioned the interaction" (p. 112; "matrix so as to isolate motion related to the optic axis [20]") | none (no page yet) | medium | Ref [20] is Corke and Hutchinson 2001; this paper says the 2 1/2-D work "This work has inspired some" (p. 112), an inspiration statement only: Corke-Hutchinson does not use 2 1/2-D as a component, so no feeds_into edge is supported (Rule C). |
| espiau1992-visual-servoing | cites [25] for interaction matrices of "geometrical primitives, such as segments, straight lines," (p. 113) and for gradient projection applied to visual servoing "has been proposed in [25] and" (p. 114) | none (no page yet) | low | Citation only, no positioning claim. |
| tsai-lenz-handeye | "eye calibration methods [46]." (p. 116; ref [46] is Tsai and Lenz 1989) | none (data-flow / cited tool, Rule C) | low | Use of hand-eye calibration to obtain the camera-to-effector transform; not an intellectual build-on. |

# Connections

- Builds on: [chaumette2006-visual-servo-control-1, espiau1992-visual-servoing, malis1999-2-5d-visual-servoing, corke2001-partitioned] (all cited or referred to in the text; Part I by explicit reference)
- Enables: [collewet2011-photometric]? (not stated by this paper, which predates it; the Conclusion only says features from other sensors "necessitate to revisit the", p. 117)
- Refutes / supersedes: none.
- Atlas concepts touched: homography (Eq. 4 decomposition), epipolar-geometry (essential/fundamental matrix use), pose-estimation (3-D parameters from model-based pose), tsai-lenz-handeye (camera-to-effector calibration).

# Atlas update plan

No visual-servoing page exists yet. This paper is a tutorial with no single novel method, so it is not by itself a new-page candidate; it is best used as a supporting source for a visual-servoing concept page (suggested slug `visual-servoing`, type concept) together with chaumette2006-visual-servo-control-1, espiau1992-visual-servoing, hutchinson1996-tutorial (page criterion: at least 3 distinct sources, 500 words; the sibling notes supply them). Eq. 1-3, 7-8, 10-11, 13-19 and the numerical-estimation section (Eqs. 5-6, Broyden) are the usable material for Definition / Mathematical Description / Numerical Concerns.

## UPDATE: homography
Section: Where it appears
- Add one bullet: in visual servoing, the decomposition $\mathbf H=\mathbf R+\mathbf t\,\mathbf n^{*\top}/d^*$ (Eq. 4) yields rotation, translation up to scale and plane normal, with a two-fold ambiguity resolved from knowledge of the desired pose; four coplanar matches suffice (p. 110).

## UPDATE: epipolar-geometry
Section: Where it appears / Numerical Concerns
- Add: the epipolar geometry degenerates when the two views are nearly identical, which is why visual servoing prefers homography near convergence (p. 110).

## UPDATE: pose-estimation
Section: Where it appears
- Add: model-based pose can be "unstable due to image noise" and PBVS and hybrid schemes can alternatively use the partial pose from epipolar geometry or homography (p. 109-110).

## UPDATE: tsai-lenz-handeye
- No update warranted: cited only as the source of classical hand-eye calibration for the camera-to-effector transform (p. 116).

# Provenance

All locators are to the IEEE RAM pagination (pp. 109-118) of the HAL PDF; equation numbers are the paper's own.
- Eqs. 1-3: p. 109 (left column). Eq. 4: p. 110. Eqs. 5-6 and the $\mathbf L_s\mathbf A=\mathbf B$ system ($\mathbf A\in\mathbb R^{6\times N}$, $\mathbf B\in\mathbb R^{k\times N}$): p. 110. Broyden update with speed $\alpha$: p. 111 (unnumbered).
- Eqs. 7-8, $\mathbf L_v$, $\mathbf L_\omega$ of 2 1/2-D, $\mathbf L_e$ block form: p. 111; $\mathbf s=({}^{c^*}\mathbf t_c,\mathbf x_g,\theta u_z)$ block-triangular $\mathbf L_e$ and $\mathbf s=(u_1Z_1,v_1Z_1,Z_1,\dots)$: p. 112; Figs. 1-3: pp. 111-113.
- Partitioned equations, $\alpha$, $\sigma^2$, $\nu_z=\lambda_{\nu_z}\ln(\sigma^*/\sigma)$, $\omega_z=\lambda_{\omega_z}(\alpha^*-\alpha)$: pp. 112-113. Eq. 9 and $\mathbf L_\rho,\mathbf L_\theta$ (columns 3 and 6 argument): p. 113.
- Gradient projection $\mathbf e_g=\widehat{\mathbf L_e^+}\mathbf e+\mathbf P_e\mathbf e_s$, $\mathbf P_e=\mathbf I_6-\widehat{\mathbf L_e^+}\widehat{\mathbf L_e}$: p. 114. Switching, thresholds $\gamma_P,\gamma_I$, Fig. 4 (160 degree rotation about the optical axis): p. 114.
- Feature trajectory planning law and Eqs. 10-12, integral term $\mu\sum_j \mathbf e(j)$, $\widehat{\partial \mathbf e/\partial t}=\widehat{\dot{\mathbf e}}-\mathbf L_e\widehat{\mathbf v}_c$: p. 115. Eqs. 13-19: p. 116; closing remarks on $\mathbf J(q)$ vs $\mathbf J_s$ and Conclusion: p. 117.
- Constants: $N>6$, $N>k$ (p. 110); 4 points for a planar homography, 3 + 5 points for non-planar (p. 110); $k\ge 9$ for three points in the Cervera scheme (p. 112); rotation of 160 degrees (Fig. 4, p. 114).
- Cache note: the `.txt` is pdftotext output with garbled math; equations here were read from the PDF pages 111-115. Verified quotes: lines of `docs/papers/.cache/chaumette2007-visual-servo-control-2.txt`.
