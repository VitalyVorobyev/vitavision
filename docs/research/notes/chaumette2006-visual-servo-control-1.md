---
paper_id: chaumette2006-visual-servo-control-1
title: "Visual servo control. I. Basic approaches"
authors: ["F. Chaumette", "S. Hutchinson"]
year: 2006
url: https://hal.inria.fr/inria-00350283/file/2006_ieee_ram_chaumette.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, pinhole-camera-model, epipolar-geometry]
---

# Setting

A tutorial (IEEE Robotics & Automation Magazine, Dec. 2006, pp. 82-90) on the two archetypal visual servo schemes: image-based (IBVS) and position-based (PBVS). Its scope is stated as follows.

- **Task.** A 6-DOF camera is moved so that a vector of visual features reaches a constant desired value. The paper considers a fixed goal pose and a motionless target, so the desired features are constant and changes in s depend only on camera motion (p. 82; paraphrase). The camera is eye-in-hand; the tutorial focuses on the "so-called eye-in-hand, case" (p. 82).
- **Inputs.** Image measurements m(t) (e.g. image point coordinates) and extra parameters a, "coarse camera intrinsic parameters or 3-D models of objects" (p. 82). The desired features s* are given.
- **Output.** The camera spatial velocity $\mathbf v_c=(v_c,\omega_c)$, a 6-vector, sent to the robot controller (p. 82).
- **Out of scope.** The paper says it will "not specifically address issues related to feature tracking or" 3-D pose estimation (p. 82). More general cases are deferred to Part II (chaumette2007-visual-servo-control-2).
- **Figures.** All simulation figures use four coplanar points forming a square, with "no noise or modeling errors" (p. 84).

# Core idea

The control law is built from an error $e(t)=s(m(t),a)-s^*$ (Eq. 1) and the interaction matrix $L_s\in\mathbb R^{k\times 6}$, defined by $\dot s=L_s v_c$ (Eq. 2). With $L_e=L_s$, $\dot e=L_e v_c$ (Eq. 3). Imposing the exponential decay $\dot e=-\lambda e$ gives

$$v_c=-\lambda L_e^{+} e,\quad L_e^{+}=(L_e^\top L_e)^{-1}L_e^\top \text{ for full rank 6}\qquad(4)$$

and in practice $v_c=-\lambda\widehat{L_e^{+}}\,e$ (Eq. 5), because $L_e$ cannot be known exactly.

- **IBVS.** The features are the normalised image coordinates $x=X/Z=(u-c_u)/f\alpha$, $y=Y/Z=(v-c_v)/f$ (Eq. 6). Differentiating the projection (Eq. 7) and using $\dot{\mathbf X}=-v_c-\omega_c\times\mathbf X$ (Eq. 8) gives the point interaction matrix

$$L_{\mathbf x}=\begin{bmatrix}-1/Z&0&x/Z&xy&-(1+x^2)&y\\0&-1/Z&y/Z&1+y^2&-xy&-x\end{bmatrix}\qquad(11)$$

  It depends on the unknown depth $Z$ and on the intrinsics. Three ways to choose $\widehat{L_e^{+}}$ are compared: $L_e^{+}$ (current), $L_{e^*}^{+}$ (constant, desired pose), and $(\tfrac12(L_e+L_{e^*}))^{+}$. $L_{e^*}^{+}$ needs only the desired depth of each point and no 3-D estimation during the servo [8]; $L_e^{+}$ and the mean, proposed in [9] (Malis 2004), need the current depth of each point at every iteration (pp. 83-84).
- **Stereo IBVS.** Stack left and right image points, transform the camera-frame matrices to a sensor frame with the spatial motion transform $V$ (Eq. 12), and obtain $L_{x_s}\in\mathbb R^{4\times 6}$ of rank 3.
- **PBVS.** The features are a pose, $s=(t,\theta u)$. Choosing $t={}^{c}t_o$ gives $L_e$ in Eq. 13 with $L_{\theta u}$ from Eq. 14. The control law is Eq. 16. Choosing $t={}^{c^*}t_c$ gives a block-diagonal $L_e$ (Eq. 17) and the control law of Eq. 18.
- **Stability.** A Lyapunov argument with $\mathcal L=\tfrac12\|e\|^2$ gives the sufficient condition $L_e\widehat{L_e^{+}}>0$ (Eq. 19), and Eq. 20 for the $k>6$ local case. IBVS with $k>6$ gets local asymptotic stability only and can sit in local minima ($e\in\ker\widehat{L_e^{+}}$). PBVS gets global asymptotic stability only if the pose estimate is perfect, and Eq. 21 states the true condition.

# Claimed contributions

The paper is a tutorial and has no enumerated contribution list (the abstract-style opening sentence is a scope statement). The claims below are the paper's own stated aims and conclusions, not novelty claims.

- C1: Gives a general overview of the formulation of the visual servo control problem (opening paragraph, p. 82), centred on the error $e=s-s^*$ (Eq. 1) and the interaction matrix (Eq. 2).
- C2: Describes the two archetypal schemes, image-based and position-based visual servo control (opening paragraph, p. 82; the text names them IBVS and PBVS).
- C3: Discusses performance and stability issues of the two schemes, motivating the second article in the series (opening paragraph, p. 82).
- C4: Frames the choice between the two as a trade-off: "there is no definitive answer—only a set of performance" tradeoffs (Conclusions, p. 90).

# Assumptions

1. Eye-in-hand 6-DOF camera control with a constant desired feature vector and a motionless target (p. 82). Hard: stated as the scope of Part I.
2. For point features, the depth $Z$ of each point and the camera intrinsics $a=(c_u,c_v,f,\alpha)$ must be estimated or approximated, because they enter $L_{\mathbf x}$ and the features (p. 83, after Eq. 11). Both are needed to compute the features and L_x, but coarse values are tolerated: IBVS is remarkably robust to calibration errors (p. 90), while a poor depth estimate can make it unstable (see Numerical sensitivity).
3. PBVS needs the camera intrinsics and the 3-D model of the object to be known, because the pose is computed from the image (p. 86). This is a hard requirement.
4. PBVS global stability is claimed "under the strong hypothesis that all" the pose parameters are perfect (p. 89).
5. The controller is a kinematic velocity controller. The paper says only that "Perhaps the most straightforward approach is to" design a velocity controller (p. 82). No robot dynamics are modelled (note's inference: nothing on dynamics appears in Part I).
6. For Eq. 19, k = 6 (as many features as camera DOF), $L_e$ and $\widehat{L_e^{+}}$ of full rank 6, and approximations in $\widehat{L_e^{+}}$ not too coarse (p. 88); for the local condition Eq. 20 (k > 6), full rank 6 and not-too-coarse approximations (p. 89).

# Failure regime

All of the following are stated by the paper.

- **Three points.** Stacking three point matrices gives configurations where $L_{\mathbf x}$ is singular, and "four global minima exist, and it is" impossible to differentiate them (p. 83). Hence more than three points are usually considered (p. 83; paraphrase).
- **Large displacements in IBVS.** The camera may reach a local minimum or cross a singularity of the interaction matrix, and may follow unpredictable, often suboptimal Cartesian trajectories (Conclusions, p. 90; paraphrase).
- **IBVS rotation about the optical axis.** With $s=(x,y)$ coordinates, straight image-plane paths force a rotation about the optical axis combined with a retreating translational motion along the optical axis (p. 85). The paper says the unexpected motion is due to the choice of features and "to the coupling between" the third and sixth columns of the interaction matrix (p. 85). For a rotation of $\pi$ rad, "no rotational motion at all will be induced by" the scheme (p. 85). With $L_{e^*}^{+}$ the rotation is combined with an unexpected forward motion along the optical axis; with $\tfrac12(L_e+L_{e^*})^{+}$ the camera motion is a pure rotation about the optical axis in all cases but a rotation of $\pi$ rad (p. 85).
- **IBVS local minima with $k>6$.** $L_e\widehat{L_e^{+}}\in\mathbb R^{k\times k}$ has rank at most 6, so Eq. 19 cannot hold. Configurations with $e\in\ker\widehat{L_e^{+}}$ are local minima, and Figure 9 shows the system converging to one. "Thus, only local asymptotic stability can be obtained for" IBVS (p. 88-89). The size of the neighborhood where stability and convergence hold is called an open issue, although the neighborhood is said to be quite large in practice (p. 89; paraphrase).
- **IBVS with $L_e^{+}$ (current matrix).** large camera velocities at the beginning of the servo indicate to the authors that the condition number of $\widehat{L_e^{+}}$ is high at the start of the trajectory (p. 84, Fig. 3; paraphrase).
- **PBVS image-space behaviour.** With $s=({}^{c^*}t_c,\theta u)$ and a perfect pose estimate the camera path is straight (with $s=({}^{c}t_o,\theta u)$ it is not), but some configurations can be found where some points leave the camera field of view (p. 87, Fig. 8 discussion; paraphrase).
- **PBVS pose noise.** Even small errors in the image point positions can lead to pose errors that significantly affect accuracy and stability (p. 89-90, Fig. 10; paraphrase).

# Numerical sensitivity

- **Depth and intrinsics.** $L_{\mathbf x}$ needs $Z$, and $x,y$ need the intrinsics (p. 83). The paper's summary (p. 90, paraphrase): a correct estimation of the 3-D parameters matters in IBVS because they appear in $L_e$ and hence in condition (20). "Poor estimation can thus" make the system unstable, while coarse estimations only perturb the trajectory and do not affect the accuracy of the pose reached.
- **Choice of $\widehat{L_e^{+}}$ (simulation, Figs. 2-4).**
  - $L_{e^*}^{+}$: converges despite a large displacement, but neither the image behaviour, the velocity components nor the 3-D trajectory has desirable properties far from convergence (the first 30 or so iterations) (p. 84; paraphrase).
  - $L_e^{+}$: image trajectories are almost straight, but 3-D behaviour is "even less satisfactory".
  - $\tfrac12(L_e+L_{e^*})^{+}$: reported to give good performance in practice (p. 84; paraphrase).
  - All simulations are noise-free (p. 84); these are qualitative figure descriptions, not tables.
- **PBVS pose accuracy.** A correct estimation of the pose is crucial in PBVS, since it appears both in the error $e$ and in $L_e$ (p. 90; paraphrase). Coarse estimates also affect the accuracy of the pose reached after convergence.
- **Rank and conditioning.** The stereo point matrix $L_{x_s}\in\mathbb R^{4\times 6}$ has rank 3, because a 3-D point has three independent parameters (p. 86). Two points give rank 5. To control the 6 DOF it is necessary to consider at least three points (p. 86; paraphrase).
- **Rotation parameterisation.** $L_{\theta u}$ in Eq. 14 uses sinc and is stated non-singular for $\theta\neq 2k\pi$ (p. 89). The text-extracted wording is garbled by OCR; the PDF Eq. 14 and the p. 89 statement are consistent.

# Applicability

- Use when (the paper's description): IBVS when a monocular camera is used and robustness to calibration error and image noise matter. the paper says a monocular camera makes the 2-D view realistic and this "allows IBVS to be remark-" ably robust to errors in calibration and image noise (p. 90). PBVS when a good, stable pose estimate is available and a Cartesian straight-line camera trajectory is wanted (p. 87, 90).
- Don't use when (stated): IBVS for large displacements, because of local minima or interaction-matrix singularities (p. 90). PBVS with a single image and noisy measurements, because pose errors affect accuracy and stability (p. 90).
- Compared against (inside the paper): IBVS vs PBVS (Conclusions, p. 90), and three choices of $\widehat{L_e^{+}}$ (pp. 83-85).

# Stated relations

The paper is a tutorial with no Related Work section. The rows below are its pointers to prior work, with the paper's own attribution. All ids are registered in `docs/papers/index.yaml`.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| hutchinson1996-tutorial | choice $\widehat{L_e^{+}}=L_e^{+}$ when the current depth of each point is available, citing [7] (p. 83; paraphrase) | none (data-flow) | low | A citation for one choice of the interaction-matrix estimate, not a positioning statement. No edge. |
| espiau1992-visual-servoing | choice $\widehat{L_e^{+}}=L_{e^*}^{+}$ cited to [8] (p. 83-84; paraphrase) | none | low | Citation for the constant desired-pose interaction matrix. Reference [8]'s title is A new approach to visual servoing in robotics. No type proposed. |
| chaumette1998-potential-problems | "no rotational motion at all will be induced by" the control scheme, citing [11] (p. 85) | none | low | Cited for the rotation-by-$\pi$ case and again for PBVS pose-error sensitivity (p. 89). Citation only. |
| corke2001-partitioned | retreating translational motion along the optical axis, citing [10] (p. 85; paraphrase) | none | low | Cited for the retreating-motion phenomenon. Reference [10] title: A new partitioned approach to image-based visual servo control. |
| malis1999-2-5d-visual-servoing | $L_{\theta u}$ given by [18] (p. 86-87; paraphrase) | none | low | Cited as the source of Eq. 14. |
| chaumette2007-visual-servo-control-2 | "will form one of the main points presented in" Part II (p. 90); second article motivated (p. 82) | none | low | A companion Part II, not an Atlas relation between pages. |

No `relations[]` edge is proposed. (Note's inference: Part I positions itself as a tutorial over established schemes. It makes no supersession or comparison claim against any single paper, so Rules A-C give no edge.)

# Connections

- Builds on: [hutchinson1996-tutorial, espiau1992-visual-servoing, chaumette1998-potential-problems, corke2001-partitioned, malis1999-2-5d-visual-servoing] (all cited in the text; the paper does not claim derivation from them beyond the citations above).
- Also cited in the text: fischler1981-ransac as ref. [6], for the four distinct camera poses giving $e=0$ for three points (p. 83). The text cites [6] for that sentence; the cited reference is Fischler and Bolles, RANSAC (the stanza's `cites:` lists it).
- Enables: [chaumette2007-visual-servo-control-2] (named by the paper as its sequel, p. 82, 90).
- Refutes / supersedes: none stated.

# Atlas update plan

No visual-servoing page exists yet. The siblings (espiau1992-visual-servoing, hutchinson1996-tutorial, chaumette1998-potential-problems, malis1999-2-5d-visual-servoing, flandin2000-eye-in-hand-eye-to-hand, corke2001-partitioned, chaumette2007-visual-servo-control-2, collewet2011-photometric) are written in parallel. The concept-page criterion (at least 500 words of standalone content and at least 3 distinct sources) is met by the wave as a whole, not by this paper alone.

## NEW: visual-servoing
Type: concept
Category: robotics / control (category name to be checked against the schema at drafting time)
Primary source: this paper (the clearest pedagogical statement of the framework), with the wave siblings as co-sources.
Concept-page bullets drawn from this paper:
- Definition: $e=s-s^*$, $\dot s=L_s v_c$, $v_c=-\lambda\widehat{L_e^{+}}e$ (Eqs. 1-5). Features $s$ define the scheme: IBVS (image features) vs PBVS (3-D pose parameters), p. 82.
- Mathematical description: point interaction matrix Eq. 11 with its 2x6 structure and the $Z$ dependence. Stereo stacking via Eq. 12 and rank 3. PBVS matrices Eqs. 13-18.
- Numerical concerns: choice of $\widehat{L_e^{+}}$, depth and intrinsics sensitivity, rank and local minima for $k>6$, Lyapunov conditions Eqs. 19-21.
- Where it appears / links (slugs verified on disk): pose-estimation (PBVS feeds on 3-D localisation, p. 86), pinhole-camera-model (Eq. 6 projection), epipolar-geometry (stereo rank-3 remark, p. 86).
- References: this paper plus its cited ones (none of them have Atlas pages yet).
Relations: none proposed.

## UPDATE: pose-estimation
Section: Where it appears (optional, low priority)
- Add: PBVS uses an estimated camera pose directly as the feature vector, so pose error enters both $e$ and $L_e$ (p. 90). Link to the new visual-servoing concept once it exists. Do not make claims about specific pose algorithms; the paper only cites two, Dementhon-Davis [16] and Lowe [17] (p. 86), and has no pose-estimation content of its own.

No update for epnp, homography, tsai-lenz-handeye, daniilidis-dual-quaternion-handeye, lucas-kanade, klt-tracker or camera-distortion-models: none is mentioned in the paper. The paper treats tracking and pose estimation as out of scope (p. 82).

# Provenance

All locators are page numbers of the magazine (pp. 82-90) and equation numbers as printed.

- Eqs. 1-5: p. 82-83 (PDF page 2-3). Eq. 4 includes $L_e^{+}=(L_e^\top L_e)^{-1}L_e^\top$ when $L_e$ is of full rank 6.
- Eqs. 6-11: p. 83. Eq. 8 reads $\dot{\mathbf X}=-v_c-\omega_c\times\mathbf X$ with components $\dot X=-v_x-\omega_y Z+\omega_z Y$, $\dot Y=-v_y-\omega_z X+\omega_x Z$, $\dot Z=-v_z-\omega_x Y+\omega_y X$. The matrix in Eq. 11 was checked on the PDF page image, because the `.txt` garbles it.
- Choices of $\widehat{L_e^{+}}$: p. 83-84; Figs. 2-4: pp. 84-85.
- Geometric interpretation, Fig. 5, and the stereo section with Eq. 12: pp. 85-86. $L_{x_s}\in\mathbb R^{4\times 6}$ "is always of rank 3 because of the" epipolar constraint, two-point rank 5, at least three points: p. 86.
- PBVS, Eqs. 13-18, Figs. 7-8: pp. 86-88. Eq. 14: $L_{\theta u}=I_3-\tfrac\theta2[u]_\times+\bigl(1-\tfrac{\mathrm{sinc}\,\theta}{\mathrm{sinc}^2\frac\theta2}\bigr)[u]_\times^2$. Eq. 13 matrix $[-I_3\ \ [{}^c t_o]_\times;\ 0\ \ L_{\theta u}]$. Eq. 15 inverse $[-I_3\ \ [{}^c t_o]_\times L_{\theta u}^{-1};\ 0\ \ L_{\theta u}^{-1}]$.
- Stability: Lyapunov function $\mathcal L=\tfrac12\|e(t)\|^2$ with $\dot{\mathcal L}=-\lambda e^\top L_e\widehat{L_e^{+}}e$ and condition Eq. 19: p. 87-88. Eq. 20 with $e'=\widehat{L_e^{+}}e$ and $\dot e'=(\widehat{L_e^{+}}L_e+O)v_c$ (the $O$ matrix is 0 when $e=0$): p. 89. Eq. 21: p. 89-90. Figure 9, local minimum: p. 88.
- Conclusions: IBVS vs PBVS discussion: p. 90.

## Counts

- Numbered equations: 21 (Eqs. 1-21). Unnumbered displayed equations: about 9 (stacking of three points, the stereo $\dot x_l,\dot x_r$ pair and $\dot x_s=L_{x_s}v_s$, $L_{x_s}$ stack, the $v_c=-\lambda L_{e^*}^{+}(s^*-s)$ reversal, $\dot{\mathcal L}$, the $e'$ equations).
- Constants: about 7. These are the DOF count 6, the minimum $k\ge 6$ (3 points), 4 global minima for 3 points, rank 3 and the $4\times 6$ size for stereo, rank 5 for two points, the "first 30 or so iterations", and the $\tfrac12$ weighting. The paper gives no benchmark tables or numeric gains; all simulation results are qualitative figures (Figs. 2-4, 7-9).

## Cache notes

- The `.txt` interleaves the two magazine columns and garbles all math (superscripts, plus signs, hats). The equations above were read from the PDF page images, pages 3 to 7.
- The cache is the HAL author version, whose first PDF page is the HAL cover sheet. The paper's own page numbers (82-90) are used above.
- Figure 9's caption refers to "(f)" for the velocity plot while the panel is (e); this is a typo in the paper.
