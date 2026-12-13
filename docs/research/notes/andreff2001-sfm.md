---
paper_id: andreff2001-sfm
title: "Robot Hand-Eye Calibration Using Structure-from-Motion"
authors: ["N. Andreff", "R. Horaud", "B. Espiau"]
year: 2001
url: https://arxiv.org/pdf/2311.11808
created: 2026-12-13
relevant_atlas_pages: [tsai-lenz-handeye, daniilidis-dual-quaternion-handeye, pose-estimation, visual-servoing]
---

# Setting

Hand-eye calibration: find the fixed rigid transformation $X=(R_x,t_x)$ between a camera mounted on a robot end-effector and the end-effector frame. Camera motion $A=(R_a,t_a)$ and the corresponding end-effector motion $B=(R_b,t_b)$ are conjugated by $X$, so $AX=XB$ (Eq. 2; §2.2). $A$ is estimated from images, $B$ is assumed known (from the encoders) (§2.2, §1).

The paper's design goal is calibration "in the working site" with (i) no calibration rig and (ii) no special or large motions, because on-site workspace is limited (§1). Its answer:

- **Input**: end-effector motions $(R_{b_i},t_{b_i})$ from the robot, and camera motions from a multi-frame Euclidean structure-from-motion (SfM) algorithm run on tracked image points of an *unknown* rigid scene. The camera intrinsics must be known, because Euclidean reconstruction "assumes that the camera is calibrated" (§2.3). The paper uses the iterative affine-approximation method of Christy and Horaud 1996 (§2.3, §5.3.1).
- **Unknowns**: $R_x$, $t_x$ and one global scale factor $\lambda$ (§3.1).
- **Output**: the hand-eye transformation and $\lambda$ in the general case; a *partial* calibration for singular motion classes (§4, Table 1).

The scale ambiguity: SfM recovers camera rotations completely but translations only up to one scale factor shared by all motions in the sequence; the estimated motions are $A_i(\lambda)=\begin{pmatrix}R_{a_i}&\lambda u_{a_i}\\0&1\end{pmatrix}$ (Eq. 5), $t_{a_i}=\lambda u_{a_i}$ (Eq. 6). Taking the first motion as one with non-zero translation lets $u_{a_1}$ be a unit vector, so $\lambda=\|t_{a_1}\|$ (§2.3, after Eq. 6).

# Core idea

Two ideas (§1). First, use SfM instead of per-image pose estimation to obtain camera motions, and put the unknown scale $\lambda$ into the hand-eye equations (Eq. 7):

$$A_i(\lambda)X = XB_i \;\Longleftrightarrow\; R_{a_i}R_x = R_xR_{b_i}\ (8),\qquad R_{a_i}t_x+\lambda u_{a_i}=R_xt_{b_i}+t_x\ (9).$$

Second, represent rotation by the full orthogonal matrix $R_x$ (9 unknowns) rather than a minimal parameterization, so that the problem becomes linear and the orthogonality constraint is applied afterwards (§3.2: embed the rotation part of the problem, intrinsically lying in SO(3), in a larger space; the constraint reduces to a linear norm constraint).

Using the row-wise $\mathrm{vec}$ operator and the Kronecker product $\otimes$ (Eq. 1) and the identity $\mathrm{vec}(CDE)=(C\otimes E^T)\,\mathrm{vec}(D)$ (Eq. 11), Eq. 8 becomes $(R_{a_i}\otimes R_{b_i})\,\mathrm{vec}(R_x)=\mathrm{vec}(R_x)$ (Eq. 12) and Eq. 9 becomes $(I_3\otimes t_{b_i}^T)\,\mathrm{vec}(R_x)+(I_3-R_{a_i})t_x-\lambda u_{a_i}=0$ (Eq. 13). Stacked over motions $i$, one homogeneous linear system in the 13-vector $(\mathrm{vec}(R_x),t_x,\lambda)$ (Eq. 14):

$$\begin{pmatrix} I_9-R_{a_i}\otimes R_{b_i} & 0_{9\times3} & 0_{9\times1}\\ I_3\otimes t_{b_i}^T & I_3-R_{a_i} & -u_{a_i}\end{pmatrix}\begin{pmatrix}\mathrm{vec}(R_x)\\ t_x\\ \lambda\end{pmatrix}=0 .$$

The paper notes the resemblance to the Sylvester equation $UV+VW=T$ (Eq. 10), which it says motivated the formulation (§3.2).

**Practical solver (two steps, §4.4, Eqs. 42-43).**

1. Rotation: find the null space of $\begin{pmatrix}I_3-R_{a_1}\otimes R_{b_1}\\ \vdots\\ I_3-R_{a_n}\otimes R_{b_n}\end{pmatrix}\mathrm{vec}(R_x)=0$ (Eq. 42; printed with $I_3$ where the 9x9 identity of Eq. 26 is meant — note's inference from dimensions). By Lemma 1 (Eq. 30) the null space is 1-dimensional, any null vector $v$ gives $V=\mathrm{vec}^{-1}(v)$ proportional to $R_x$, and
$$R_x=\frac{\operatorname{sign}(\det V)}{|\det V|^{1/3}}\,V .$$
   In practice $v$ is found by SVD; noise makes $V$ non-orthogonal, so an orthogonalization step is applied (citing Horn et al. 1988, §4.2 after Lemma 1; §4.4).
2. Translation and scale: with $R_x$ known, solve the remaining rows by linear least squares (Eq. 43):
$$\begin{pmatrix}I_3-R_{a_1}&-u_{a_1}\\ \vdots&\vdots\\ I_3-R_{a_n}&-u_{a_n}\end{pmatrix}\begin{pmatrix}t_x\\ \lambda\end{pmatrix}=\begin{pmatrix}-R_xt_{b_1}\\ \vdots\\ -R_xt_{b_n}\end{pmatrix}.$$
   As soon as two general motions with non parallel axes are used, this system has full rank (§4.4).

The paper explains why it prefers two steps to solving Eq. 14 in one go: a one-shot solve may depend on the physical unit of the translation (a remark by Wei et al. 1998 about the pose-based case, transferred by analogy), and it does not guarantee that the estimated $R_x$ is an orthogonal matrix, with no evident corresponding correction on $t_x$ (§4.4).

**Algebraic analysis of singular motions (§4, Table 1).**

- *Pure translations* ($R_{b_i}=I$): $t_{a_i}=R_xt_{b_i}$ (Eq. 15). Proposition 1: three independent pure translations give $R_x$ and $\lambda$ linearly; $t_x$ is not observable. Closed form for $\tilde R_x$ via a $9\times9$ system whose inverse is analytic (Eqs. 16-24), with $\Delta=\det(t_{b_1},t_{b_2},t_{b_3})$ and $N=\Delta I_3$. Proposition 2: two independent pure translations suffice (non-linear, two-step: $\lambda\|u_{a_i}\|=\|t_{b_i}\|$, then the full-rank $9\times9$ system of Eq. 25 using $R_x(t_{b_1}\times t_{b_2})=(R_xt_{b_1})\times(R_xt_{b_2})$).
- *Pure rotations* ($t_{b_i}=0$): Eq. 14 decouples into Eq. 26 ($R_x$) and Eq. 27 ($(I_3-R_{a_i})t_x=\lambda u_{a_i}$). Proposition 3: with $n\ge2$ pure rotations, two with non-parallel axes, $R_x$ and $t_x/\lambda$ are obtained linearly and decoupled. If camera motion came from pose computation, $\lambda$ is known and $t_x$ is fully recovered (the paper credits Li 1998 with the same result, §4.2). Lemma 1 (proof in Appendix A): system Eq. 26 then has rank 8 and a 1-dimensional null space.
- *Planar motions* (shared rotation axis $n_b$): Lemma 2: one planar motion with non-identity rotation plus one non-zero pure translation not parallel to $n_b$ give $R_x$ and $\lambda$, and $t_x(\alpha)=t_\perp+\alpha n_a$ (Eq. 36), i.e. $t_x$ up to an unknown height $\alpha$ along the normal to the camera plane of motion. Proposition 4: two planar motions suffice under any of three condition sets (two independent pure translations; one of the two a non-zero pure translation; both with non-identity rotation and $(I_3-R_{b_2})t_{b_1}-(I_3-R_{b_1})t_{b_2}\ne0$).
- *General motions*: Proposition 5: two independent general motions with non-parallel axes recover $(R_x,t_x)$ and $\lambda$. This is the same sufficient condition the paper attributes to earlier work (§1, citing Tsai and Lenz 1989 and Chen 1991, and §4).

Table 1 (p. 6) summarises two-motion outcomes (rows: Motion 2; columns: Motion 1). Transcribed from the PDF:

| Motion 2 \ Motion 1 | Translation ($R_B=I$, $t_B\ne0$) | Rotation ($R_B\ne I$, $t_B=0$) | General ($R_B\ne I$, $t_B\ne0$) |
|---|---|---|---|
| Translation | $R_x,\lambda$ | $R_x,\lambda$; $t_x(\alpha)$ | $R_x,\lambda$; $t_x(\alpha)$ |
| Rotation | $R_x,\lambda$; $t_x(\alpha)$ | $R_x,t_x(\lambda)$ (decoupled solution) | $R_x,t_x,\lambda$ (general solution) |
| General | $R_x,\lambda$; $t_x(\alpha)$ | $R_x,t_x,\lambda$ (general solution) | $R_x,t_x,\lambda$ (general solution) |

# Claimed contributions

The paper's own list follows "Our contributions can be summarized in the following." (§1):

- C1: "Firstly, hand-eye calibration is reformulated in order to" account for camera motions estimated by SfM, which are obtained up to an unknown scale factor, which is introduced in the formulation (§1, contribution 1).
- C2: "Secondly, a linear" formulation, based on orthogonal-matrix representation of rotations, which enables small calibration motions; it gives a common framework for the general case and the singular cases (pure translations, pure rotations, planar motions) (§1, contribution 2).
- C3: Thirdly, an algebraic study of this linear formulation is performed which shows that partial calibration can nevertheless be performed when the sufficient condition for the uniqueness of the solution is not fulfilled (§1, contribution 3; paraphrase of the sentence).
- C4: Fourthly, in-depth experiments are conducted with comparison to other methods, showing that the use of structure-from-motion does not affect the numerical accuracy of our method with respect to existing ones (§1, contribution 4).

Abstract claim, as stated: Instead, we combine structure-from-motion with known robot motions and we show that the solution can be obtained in linear form (Abstract). Overclaim watch for page drafting: the linearity applies to the rotation null-space problem and the translation/scale least squares; the orthogonality correction of Eq. 30 and the orthogonalization step under noise are outside the linear solve, and the paper itself calls the pure-translation, two-motion case (Prop. 2) "not linear any more" (§4.1).

# Assumptions

1. Hard: known robot motions $B_i$ (end-effector motions from the encoders, §1, §2.2) — the method has no way to recover them.
2. Hard: calibrated camera (known intrinsics) for Euclidean SfM (§2.3). The paper links part of the self-calibration accuracy loss to an approximative estimation of the intrinsic parameters (§5.3.1).
3. Hard: a single scale factor $\lambda$ shared by the whole sequence (§2.3), which requires the SfM reconstruction to be one consistent Euclidean reconstruction over all images.
4. Hard: the points must be tracked from the beginning until the end of the robot trajectory for the method of Christy and Horaud; the paper calls this "a hard constraint" because one hardly obtains enough points after a long trajectory (§6).
5. Hard for full calibration: at least two motions with non-parallel rotation axes (Prop. 5, §4.4). The paper states a single pure-rotation block $I_9-R_{a_i}\otimes R_{b_i}$ has rank 6 when $\theta_i$ is not a multiple of $\pi$ (§4.2), but attaches no angle condition to Lemma 1 or Prop. 3.
6. Soft: rigid scene (an "unknown rigid layout", Abstract) and rigid hand-eye link (Appendix A.2 assumes the camera and robot motions are "rigidly linked by a fixed hand-eye transformation").
7. Soft: noise-free statements (null space exactly 1-dimensional, columns exactly orthogonal) hold only for exact measurements (§4.1, §4.2); under noise the extracted $V$ is "non orthogonal" and is corrected by orthogonalization (§4.2).

# Failure regime

- Singular motion sets recover only part of the transformation: see Table 1. Examples stated: pure translations give no $t_x$ (Prop. 1); planar motions leave $t_x$ undetermined along the normal to the plane of motion, "an unknown height" (Prop. 4, Fig. 8); two pure rotations with parallel axes do not determine the solution (the $1$-dimensional solution subspace in Eq. 28-29 needs non-parallel axes, §4.2).
- A rotation angle that is a multiple of $\pi$ breaks the rank-6 claim for $I_9-R_a\otimes R_b$ (§4.2).
- Small rotations make axis-based methods inaccurate: "when the rotation angle is small, it" is hard to estimate the rotation axis, which is the motivation for using orthogonal matrices (§1; the sentence continues on the next line of the source). The paper's simulation and experiments report that the linear method is less sensitive to small-amplitude motions than M1-M3 (§5.2.3, §6).
- The simulations (§5.2, Figs. 9-11) compare only M1-M4; the small-motion and noise robustness is shown for the pose-based linear method M4. The SfM variant M5 is evaluated only on the two real-data experiments (§5.3).
- Real data: the self-calibration variant (M5) is less accurate than methods that use the 3D model: translation error 0.322 vs 0.023 for M4 in Experiment 1 (Table 2), though rotation error is of the same order as M1-M3. In Experiment 2 the non-linear minimization M3 shows an awful behavior, probably due to the small number of data (§5.3.2, Table 3: rotation error 1.82, translation 1.01).
- The noise model used in simulation is multiplicative on the camera translation norm and on roll-pitch-yaw angles (§5.2.2); breakdown beyond $\nu=20\%$ is not examined.

# Numerical sensitivity

- Unit dependence: the paper cites Wei et al. 1998 for the observation that, when camera motions come from pose computation, the accuracy of the simultaneous estimation of hand-eye rotation and translation is not independent of the physical unit used for the translation, and argues that solving Eq. 14 in one step "may yield the same dependence" (§4.4). This is the stated reason for the two-step solver.
- Null-space by SVD: known to accurately estimate the null space of a linear mapping (§4.2). The paper attributes the small rotation error of M4 in Experiment 1 to the numerical efficiency of the SVD (§5.3.1).
- Orthogonality after noise: the extracted matrix is non-orthogonal and needs an orthogonalization (§4.2, citing Horn et al. 1988); the paper adds even though it has not been quantified, the results we obtained before orthogonalization are close to be orthogonal (§4.2).
- Orientation error metric: $\|\hat q-q\|$ between unit quaternions, which the paper says is strictly increasing from 0 to 4 as $\alpha$ goes from 0 to $2\pi$, with $\|\hat q-q\|=2-2\cos(\alpha/2)$ for unit quaternions (§5.1). (note's inference: for unit quaternions $|\hat q-q|^2=2-2\cos(\alpha/2)$, so the printed expression equals the squared norm; the paper prints it as the norm itself.) Translation error is the relative error $\|\hat t-t\|/\|t\|$ (§5.1).
- Open question the paper states (§6): which motions for hand-eye (self-)calibration yield the highest numerical accuracy; it calls this a pending question that was never answered. The paper does not answer it; it designs the method to tolerate small motions (§1).
- Sylvester analogy, a printing detail: with the row-wise $\mathrm{vec}$ of §2.1, $\mathrm{vec}(IVW)=(I\otimes W^T)\mathrm{vec}(V)$, whereas Eq. 10 prints $I\otimes W$ (note's inference; not used elsewhere in the paper).

# Applicability

- Use when (stated): calibrating on site with no calibration rig, a limited workspace, and small motions; mobile robots, space robotics, and remote or unmanned vehicles (§1, Abstract); when accuracy good enough in the context of visual servoing is the target (§6).
- Use when (stated): only a partial motion set is available; Table 1 says which parts are recoverable.
- Don't use when (stated): a long trajectory prevents tracking the same points from first to last image (§6); or when the highest accuracy is needed and a rig is available — the paper's own self-calibration shows "a small degradation of the numerical accuracy" (§6, Table 2: M5 translation error 0.322 vs 0.018 for M1).
- Compared against (experimentally, §5): M1 axis/angle (Tsai and Lenz 1989), M2 dual quaternion (Daniilidis and Bayro-Corrochano 1996), M3 non-linear minimization (Horaud and Dornaika 1995), M4 the paper's linear formulation adapted to camera motions from pose computation, M5 self-calibration (§5, opening).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| tsai-lenz-handeye (paper id tsai1989-handeye) | "In the method proposed in (Tsai and Lenz 1989), the first" ... "equation is solved by least-square minimization of a linear" (§2.2); our new linear solution owns the same sufficient condition but (§4, line split: "new linear solution owns the same sufficient condition but") | compared_with | medium | M1 baseline in §5. The paper's method is not presented as superseding Tsai-Lenz (its M4 is a re-formulation tested on the same pose-based data, and it adds the SfM/scale variant M5), and it reports M1 as highest-accuracy or comparable (§5.2.3, Table 2). Rule A does not apply. If a comparison is authored, the older page (tsai-lenz-handeye) hosts. |
| daniilidis-dual-quaternion-handeye (paper id daniilidis1999-hand-eye) | "dual quaternion representation of Euclidean motions was" "developed in (Daniilidis and Bayro-Corrochano 1996) to" (§2.2) | compared_with | low | CAUTION on identity: the paper cites Daniilidis and Bayro-Corrochano 1996 (ICPR, pp 318-322, reference list), not the 1999 journal article registered as `daniilidis1999-hand-eye`. Same method family, different publication; confirm before committing any edge. |
| horaud1995-hand-eye | "the rotations with unit quaternions was proposed in (Horaud" "and Dornaika 1995)" (§2.2, lines split) | compared_with | low | M3 baseline. Registered as paper id only (note being written in this wave); no Atlas page asserted. Slug does not exist on disk. |
| shiu1989-calibration | "Hand-eye calibration was first studied a decade ago (Tsai" "and Lenz 1989; Shiu and Ahmad 1989)" (§1) | none (background) | high | Paper id only, no readable copy and no note. The paper cites it as the co-originator of $AX=XB$. |
| visual-servoing | "The background of this work is the guidance of a robot" "by visual servoing (Espiau et al 1992; Andreff 1999)" (§1) | none (data-flow) | high | Motivation only. Hand-eye calibration is an input to servoing, not a method built on servoing; no edge. The concept page may mention hand-eye calibration, but that is an edit to `visual-servoing`, not an edge from this paper. |
| Wei et al. 1998 (not registered) | "Another approach is proposed by Wei et al. (Wei et al" ... "this requires a complex non-linear minimization and the use" "of a restrictive class of calibration motions. Moreover, no" "algebraic analysis of the problem is given." (§1) | none | n/a | Positioning claim against a method that has neither a registered id nor an Atlas page; name in prose only. |

# Connections

- Builds on: [shiu1989-calibration, tsai1989-handeye, espiau1992-visual-servoing] (the `cites:` list in `docs/papers/index.yaml`); in the text it also builds on Horaud and Dornaika 1995 (`horaud1995-hand-eye`, a sibling wave-3 note), Daniilidis and Bayro-Corrochano 1996, Chen 1991, Chou and Kamel 1991 (`chou1991-finding`, no note), Christy and Horaud 1996 (SfM engine; not registered).
- Enables: the paper states no downstream work beyond the visual-servoing context (§1, §5.3.1: accuracy acceptable in the context of visual servoing). It proposes stereo-based Euclidean reconstruction as a way to relax the point-tracking constraint (§6, citing Devernay and Faugeras 1996 and Ruf and Horaud 1999).
- Refutes / supersedes: none stated.

# Atlas update plan

## NEW: (none proposed)
The concept-page criterion requires a fundamental, cross-cutting concept supporting at least 500 words and at least 3 distinct sources. Candidates from this paper:

- *Hand-eye self-calibration via SfM with an unknown scale factor*: a single-source method, not yet a concept. Re-evaluate after the sibling wave-3 notes (`horaud1995-hand-eye`, `dornaika1998-robot-world`) are verified; if a hand-eye calibration survey/concept is authored, this paper supplies the singular-motion analysis (Table 1) and the Kronecker/vec linearisation. A survey concept page needs at least 3 surveyed methods with notes: `tsai1989-handeye`, `daniilidis1999-hand-eye`, `horaud1995-hand-eye` and this note would meet that count once verified.
- *Algebraic analysis of degenerate motion classes for AX=XB*: material for a Remarks or Numerical Concerns section of a hand-eye concept/survey page, not a standalone page.
- An algorithm page `andreff-sfm-handeye` is possible (primary source: this paper; a self-contained method with a minimal Algorithm declaration, Eqs. 12-14, 30, 42-43). No implementation is claimed here. The orchestrator decides after the wave-3 verification; the page would carry the caution that M2 in the paper is the 1996 dual-quaternion paper, not `daniilidis1999-hand-eye`.

## UPDATE: tsai-lenz-handeye
Section: Remarks (only if a hand-eye comparison section is authored)
- If `compared_with` is confirmed, `tsai-lenz-handeye` hosts the `## When to choose X over Y` section (older paper). This paper's evidence for it: in simulation with two motions of up to 1 m and 180 deg and noise 0-20%, M1 and M4 obtain the highest accuracy in rotation; for translation they are very powerful as long as the noise level is low but are less accurate than M2 or M3 at higher noise (§5.2.3, Fig. 9). With small motions (2 cm, 10 deg) our linear formulation is less sensitive to this reduction than the other methods (§5.2.3, Fig. 10).
- Page-drafting caution: these are the authors' own simulations (Fig. 9-11) and two real-data experiments (Tables 2-3); no independent replication stated.

## UPDATE: daniilidis-dual-quaternion-handeye
Section: Remarks (only if the identity issue is resolved)
- Reported behaviour of M2 relative to others: for translation under higher noise it is more accurate than M1 and M4 in the large-motion simulation (§5.2.3, Fig. 9). Real data: rotation error $1.61\cdot10^{-5}$ and translation error 0.096 in Experiment 1 (Table 2); $2.8\cdot10^{-5}$ and 0.22 in Experiment 2 (Table 3). Caution: the paper's M2 is Daniilidis and Bayro-Corrochano 1996, not the 1999 journal article this page cites.

## UPDATE: visual-servoing
Section: Where it appears / Remarks (optional)
- One bullet: eye-in-hand servoing needs the camera-to-end-effector transform; this paper's stated motivation is servoing on mobile and remote robots with on-site calibration (§1) and its accuracy criterion is acceptable in the context of visual servoing (§5.3.1, §6). Cite `andreff2001-sfm` only after a page or concept references it.

## UPDATE: pose-estimation
Section: Remarks (optional)
- The paper's position: camera motions from pose algorithms need the 3D coordinates of rig targets; SfM needs only 2D-to-2D correspondences, "does not require any knowledge about the observed" 3D object (§2.3), at the cost of an unknown global scale (§2.3). Low priority.

# Provenance

All locators are to the authors' manuscript of the journal article (arXiv 2311.11808v2, 21 Nov 2023; running head "The International Journal of Robotics Research, 2001, 20(3)"). The cache has no journal pagination, so section and equation numbers are used as locators; the manuscript page numbers (1-14) appear only for tables and figures. The text was read from the `.txt` and the equations, Table 1, Tables 2-3 and Figures 9-15 were checked on PDF pages 2-13 (equations), 6 (Table 1), 10-12 (Figures 9-15, Tables 2-3).

- Setting, $AX=XB$, Eqs. 2-4: §2.2. Notation, vec, Kronecker (Eq. 1): §2.1. SfM scale factor, Eqs. 5-6: §2.3. Eqs. 7-9: §3.1. Sylvester analogy, Eqs. 10-13, system Eq. 14: §3.2.
- Pure translations: Prop. 1, Prop. 2, Eqs. 15-25: §4.1. Pure rotations: Prop. 3, Eqs. 26-29, Lemma 1 (Eq. 30): §4.2. Planar motions: Lemma 2, Eqs. 31-36, Prop. 4, Eqs. 37-41: §4.3. General case: Prop. 5, Eqs. 42-43: §4.4. Table 1: p. 6. Appendix A: preliminary results 1-3, Eqs. 44-46, proof of Lemma 1.
- Experiments: error measures §5.1; simulation procedure and noise §5.2.1-5.2.2; noise robustness and motion number §5.2.3-5.2.4 (Figs. 9-11); real data §5.3 (Experiment 1: Fig. 12-13, Table 2; Experiment 2: Fig. 14-15, Table 3). Conclusion §6.
- Equations counted: 46 numbered equations (Eqs. 1-46), plus the unnumbered closed form for $\mu$ at the end of Appendix A and the cross-product identity $R_x(t_{b_1}\times t_{b_2})=(R_xt_{b_1})\times(R_xt_{b_2})$ (§4.1).
- Constants recorded (experimental): methods M1-M5 (§5); noise level $\nu$ from 0 to 20% (§5.2.3); 100 hand-eye/motion draws per noise level, two motions, maximal amplitude 1 m and 180 deg (§5.2.3), reduced to 2 cm and 10 deg (§5.2.3, small-motion series); $\nu=0.01$, 2 to 15 motions, 1 cm and 10 deg, 100 draws per length (§5.2.4); 33 reference positions, 100 sets of 11 positions (10 motions) for the RANSAC-style reference (§5.3); Experiment 2 uses four positions (§5.3.2) and reports a translation relative error "close to 3%" for M5 (§5.3.2).
- Table 2 (Experiment 1 vs reference; rotation error, translation error): M1 $1.10\cdot10^{-5}$, 0.018; M2 $1.61\cdot10^{-5}$, 0.096; M3 $9.77\cdot10^{-5}$, 0.149; M4 $0.06\cdot10^{-5}$, 0.023; M5 $1.99\cdot10^{-5}$, 0.322 (p. 11).
- Table 3 (Experiment 2 vs reference): M1 $2.7\cdot10^{-5}$, 0.18; M2 $2.8\cdot10^{-5}$, 0.22; M3 1.82, 1.01; M4 $2.3\cdot10^{-5}$, 0.17; M5 $2.8\cdot10^{-4}$, 0.20 (p. 12).
- Roughly 45 numeric constants in total, of which 20 are the table entries.
- Figures 9-11 are curves without numeric labels in the text; only the qualitative statements of §5.2.3-5.2.4 are recorded.
- Quotes were checked as substrings of single lines of `docs/papers/.cache/andreff2001-sfm.txt`. The source is two-column, so a line may carry text from both columns; quotes with a break marker span two consecutive lines of one column. Cache quirks: the PDF is the arXiv resubmission of the authors' manuscript (not the typeset journal page); the `.txt` drops matrix brackets and mangles equations, so equations were read from the PDF and cross-checked with the paper's own derivations (Eq. 13 against Eq. 9; Eq. 12 against Eq. 8 under the row-wise vec of Eq. 1).
