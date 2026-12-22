---
paper_id: daniilidis1999-hand-eye
title: "Hand-Eye Calibration Using Dual Quaternions"
authors: ["K. Daniilidis"]
year: 1999
url: https://doi.org/10.1177/02783649922066213
created: 2026-05-01
refreshed: 2026-12-22
relevant_atlas_pages: [daniilidis-dual-quaternion-handeye, tsai-lenz-handeye, hand-eye-calibration]
---

# Setting

**Problem.** Find the constant rigid transform $X$ between a robot gripper and a camera mounted rigidly on it. The paper notes that the same problem covers any sensor mounted rigidly on a mechanical link, such as a camera on a binocular head or on a vehicle (§1).

**Constraint.** One motion (two poses) gives $AX = XB$ (Eq. 1), with $A = A_2 A_1^{-1}$ the camera motion, from extrinsic calibration, and $B = B_2^{-1} B_1$ the hand motion, from the joint-angle readings. It splits into $R_A R_X = R_X R_B$ (Eq. 2) and $(R_A - I)\,t_X = R_X t_B - t_A$ (Eq. 3).

**Convention.** This note uses the paper's letters: $A$ is the camera motion and $B$ the hand motion. The Atlas page `daniilidis-dual-quaternion-handeye` uses the opposite: $A$ is the gripper motion and $B$ the camera motion. The page's $X$ is therefore the inverse of the paper's $X$. In coordinates, the paper's $X$ maps gripper to camera coordinates (note's inference, from $M_i = C A_i$ in Eq. 4, "from world to pixel coordinates"; the paper words $X$ as the transformation "from camera to gripper", §1).

**Inputs.** $n \geq 2$ corresponding camera and hand motions, at least two of them with nonparallel rotation axes (§5, §6).

**Output.** The unit dual quaternion $\check q = q + \epsilon q'$ of $X$, from which $R_X$ follows from $q$ and the translation from $t = 2 q' \bar q$ (Eq. 22).

# Core idea

A line with direction $\vec l$ and moment $\vec m = \vec p \times \vec l$ transforms under a rigid motion $(R, \vec t)$ by a single dual-quaternion product, $\check l_a = \check q\,\check l_b\,\bar{\check q}$, with $\check q = q + \epsilon q'$, $\epsilon^2 = 0$ and $q' = \tfrac12 t q$ (§3, Eq. 17-21). The motion itself is a screw: rotation angle $\theta$, translation $d$ along the axis (the pitch), and an axis line $(\vec l, \vec m)$. In these terms (§4, Eq. 27)

$$
\check q = \begin{pmatrix} \cos\frac{\theta + \epsilon d}{2} \\ \sin\frac{\theta + \epsilon d}{2}\,(\vec l + \epsilon \vec m) \end{pmatrix},
$$

which separates angle and pitch from the line. For a motion $(R, \vec t)$, $d = \vec l^T \vec t$ and $\vec m = \tfrac12\bigl(\vec t \times \vec l + \vec l \times (\vec t \times \vec l)\cot\tfrac{\theta}{2}\bigr)$ (Eq. 24).

The hand-eye equation becomes $\check a = \check q\,\check b\,\bar{\check q}$ (§5, Eq. 28), with $\check a$ the camera screw and $\check b$ the motor screw. Its scalar parts are equal, so $\theta_a = \theta_b$ and $d_a = d_b$ (Eq. 29): the screw congruence theorem of Chen (1991), here with a one-line proof. The factor $\sin(\check\theta/2)$ then divides out of the vector parts when the angles are not 0 or 360 degrees, leaving $(0, \check{\vec a}) = \check q\,(0, \check{\vec b})\,\bar{\check q}$ (Eq. 30). Two consequences follow (§5): the hand-eye transform does not depend on the angle and pitch of the motions, and hand-eye calibration is equivalent to 3-D motion estimation from 3-D line correspondences, the lines being the screw axes.

Write $\vec a, \vec a'$ for the direction and moment of the camera screw axis and $\vec b, \vec b'$ for those of the motor screw axis. Each motion gives six equations in eight unknowns (§6, Eq. 31):

$$
S \begin{pmatrix} q \\ q' \end{pmatrix} =
\begin{pmatrix}
\vec a - \vec b & [\vec a + \vec b]_\times & 0_{3\times1} & 0_{3\times3} \\
\vec a' - \vec b' & [\vec a' + \vec b']_\times & \vec a - \vec b & [\vec a + \vec b]_\times
\end{pmatrix}
\begin{pmatrix} q \\ q' \end{pmatrix} = 0 .
$$

Two of the six equations are redundant, because $\vec a, \vec b$ are unit vectors and $\vec a', \vec b'$ are perpendicular to them. Stacking $n$ motions gives the $6n \times 8$ matrix $T$ (Eq. 33), of rank 6 without noise: its null space contains $(q, q')$ and also $(0_{4\times1}, q)$. With $\vec v_7 = (\vec u_1, \vec v_1)$ and $\vec v_8 = (\vec u_2, \vec v_2)$ the last two right-singular vectors, the solution is $\lambda_1 \vec v_7 + \lambda_2 \vec v_8$, fixed by $q^T q = 1$ and $q^T q' = 0$ (Eq. 32):

$$
\lambda_1^2\,\vec u_1^T \vec u_1 + 2\lambda_1\lambda_2\,\vec u_1^T \vec u_2 + \lambda_2^2\,\vec u_2^T \vec u_2 = 1 \quad (34), \qquad
\lambda_1^2\,\vec u_1^T \vec v_1 + \lambda_1\lambda_2(\vec u_1^T \vec v_2 + \vec u_2^T \vec v_1) + \lambda_2^2\,\vec u_2^T \vec v_2 = 0 \quad (35).
$$

With $s = \lambda_1/\lambda_2$, Eq. 35 gives two values of $s$. Without noise, one of them makes $s^2 \vec u_1^T \vec u_1 + 2s\,\vec u_1^T \vec u_2 + \vec u_2^T \vec u_2$ vanish and leads to $(0_{4\times1}, q)$. The method therefore always takes the $s$ with the larger value, and Eq. 36 then gives $\lambda_2$.

The algorithm as listed in §6:

1. Check that the scalar parts of each pair are equal, extract the line directions and moments, and build $T$.
2. Compute the SVD of $T$ and check that only two singular values are almost zero, using a threshold because of noise; take $\vec v_7, \vec v_8$.
3. Solve Eq. 35 for $s$.
4. Choose the $s$ with the largest trinomial; compute $\lambda_2$, then $\lambda_1$.
5. The result is $\lambda_1 \vec v_7 + \lambda_2 \vec v_8$.

# Claimed contributions

- C1: The hand-eye transformation is shown algebraically to be "independent of the angle" and the pitch of the camera and hand motions and to depend only on the line parameters of their screw axes; the paper credits the earlier geometric proof to Chen (1991) (§1, item 1; §5).
- C2: The unknown screw parameters, "including both rotation" and translation, are recovered simultaneously with the SVD (§1, item 2; §6).
- C3: "This is the first algorithm in the literature simultaneously" solving for rotation and translation "without nonlinear" minimization (§1).
- C4: Real and synthetic experiments "show the superiority" of the approach over two other methods (Abstract; §7).

# Assumptions

1. (hard) At least two motions with nonparallel rotation axes (§5, §6). The axes need not all differ from one another: one nonparallel pair is enough (note's inference from the rank argument in §6).
2. (hard) Each motion has a screw axis. The paper states that the axis is not defined for an angle of 0 or 180 degrees (§4, after Eq. 23) and divides by the sine for angles other than 0 or 360 degrees (§5, before Eq. 30). Note's inference: $\cot(\theta/2)$ is zero at 180 degrees, so Eq. 23-24 stay finite there, and the case to exclude in practice is a motion without rotation.
3. (hard) The scalar parts of corresponding dual quaternions are equal; the algorithm checks this in step 1 (§6). Note's inference: since $\check q$ and $-\check q$ describe the same motion, the check also catches a pair whose signs were chosen inconsistently.
4. (without loss of generality in the paper) $\vec u_1^T \vec v_1 \neq 0$, so that $\lambda_2 \neq 0$ (§6). Note's inference: an implementation that divides by $\vec u_1^T \vec v_1$ needs a guard.
5. (soft) Noise raises the two vanishing singular values; the paper handles this with a threshold and gives no value for it (§6, step 2).

# Failure regime

- **All rotation axes parallel.** The rank of $T$ falls to 5, and the two unit constraints cannot fix the remaining three-parameter family; the paper calls this plausible and omits the lengthy rank proof (§6). Chen (1991) is cited for the geometry: with two parallel axes all parameters can be computed up to the pitch (§6), and a unique rotation exists while the translation keeps one degree of freedom (§7.1). Note's inference: the free component of the translation is the one along the common axis direction. Planar motion is the practical example.
- **Little variation of the axis directions.** The translation error grows for all three methods tested (§7.1, Fig. 5, right). In the real setup this variation was limited because the target had to stay in the field of view (§7.2).
- **Only two motions.** The paper reports the same behaviour for the simultaneous and the separate solutions, since the pure rotation equations then have as many independent constraints as unknowns (§7.1).
- **Pure rotations about nonparallel axes are not a failure case**, because the pitch plays no part in Eq. 30 (note's inference; a noise-free numerical check of Eq. 31-36 recovers $X$).

# Numerical sensitivity

- The rank condition of the noise-free case (rank 6) is checked through the number of near-zero singular values (§6). The paper gives no condition-number analysis.
- The trinomial in Eq. 36 is always positive or zero, by the Schwarz inequality, so $\lambda_2$ is real; its two signs are the sign invariance of $(q, q')$ (§6). A positive scalar part $q_0$ removes this ambiguity (§3).
- $\vec a', \vec b'$ are moments and scale with the unit of length, while $\vec a, \vec b$ are unit vectors. The unit therefore changes the relative weight of the rows of $T$ under noise (note's inference; the paper does not discuss scaling).
- The equations are homogeneous and solved by SVD over all motions, with no weighting and no rejection of bad motions (note's inference from §6; outliers from motor-encoding errors are reported in §7.2 but not handled by the solver).

# Experiments

**Methods compared (§7).** DUAL is the proposed method. NLIN minimises $\|aq - qb\|^2 + \|((R_A - I)t_X + t_A)q - q t_B\|^2$ subject to $\|q\|^2 = 1$ with Levenberg-Marquardt (Eq. 37), similar to Horaud and Dornaika (1995). SEPA is the two-step method of Chou and Kamel (1991): the rotation from an eigenvector problem, then the translation from Eq. 3. Tsai-Lenz (1989) itself is not among the methods run.

**Synthetic (§7.1).** Hand motions carry Gaussian noise of 1% relative standard deviation; camera motions carry noise of varying level. Each setting is run 1,000 times. Errors are the RMS of $\|q - \hat q\|$ and of $\|t - \hat t\| / \|t\|$.

- *Noise level, 20 motions (Fig. 3).* DUAL has the lowest error in rotation and translation, followed by NLIN. The paper attributes the gap to NLIN reaching local minima in part of the runs and to its use of angles and pitches.
- *Number of motions, 1% noise (Fig. 4).* The text gives a range of 2 to 20 motions; the plotted axis starts at 4. DUAL is reported as superior with multiple motions, and NLIN does not converge properly with few.
- *Variation of the rotation axes, 20 motions, 1% noise (Fig. 5).* The rotation error of DUAL and NLIN does not change as the axes become less varied, while that of SEPA grows. The paper calls this "a main advantage of" simultaneous solutions. Read from the plot, the translation error grows for all three; DUAL goes from about 0.016 to about 0.028.

**Real (§7.2).** A pan-tilt unit on a slider, moved to 25 locations, with 50 to 900 mm of slider translation and the calibration object at about 1,000 mm.

- *Predicting the camera pose from the motor motion (Fig. 7).* DUAL "was slightly superior". Both simultaneous methods did better in translation, where every method had an error under 2%.
- *Motion stereo (Fig. 9).* Points of the calibration pattern are reconstructed from a second projection matrix computed through the hand-eye transform. In the extrinsic mode (Eq. 38) the intrinsic matrix must be known; the projective mode uses the substitution $X = A_1 Y$ of Horaud and Dornaika (Eq. 5, 39) and needs no decomposition. Its results are "about 25% better" in most cases. The simultaneous methods are reported as superior in both modes, and calibrating the camera at every position remains better than all three.

# Applicability

- Use when: several motions with varied rotation axes are available and a solution without an initial value or iteration is wanted. The paper presents the method as a "simple algorithm avoiding nonlinear steps" (§8).
- Don't use when: all motions share one axis direction, as on a planar vehicle. The paper names cameras mounted on vehicles as a singular configuration to be treated in further work (§8).
- Compared against: Chou and Kamel 1991 (`chou1991-finding`) and a method similar to Horaud and Dornaika 1995 (`horaud1995-hand-eye`), both by experiment. Tsai and Lenz 1989 and Shiu and Ahmad 1989 are discussed, not run.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| tsai-lenz-handeye (`tsai1989-handeye`) | "The majority of the approaches regards the rotation estimation" in Eq. 2 as decoupled from the translation estimation; Tsai and Lenz are cited for the rotation axis and angle (§1) | alternative_formulation_of | high | Same problem, different parametrisation. Already authored on the Tsai-Lenz page. |
| horaud-dornaika-handeye (`horaud1995-hand-eye`) | Credited as the first to minimize over the rotation quaternion and the translation simultaneously, by a nonlinear method (§1); a similar method is run as NLIN (§7) | compared_with | medium | Proposal only. The paper runs its own implementation of a similar method. |
| `shiu1989-calibration` (no page) | "equation first formulated by Shiu and Ahmad (1989) and Tsai" and Lenz (1989) (§1) | none | high | No page to link to. |
| `chou1991-finding` (no page) | "method as described by Chou and Kamel (1991). The first" step solves for the rotation (§7) | none | high | No page to link to. |
| Chen 1991 (not registered) | "simultaneous consideration of rotation and translation in a" geometric way was presented by Chen, who first introduced the screw theory in hand-eye calibration (§1) | none | high | Direct antecedent of the screw formulation. |

# Connections

- Builds on: Chen 1991 for the screw formulation and the uniqueness analysis (not registered); Clifford 1873 for dual numbers and Study 1891 for their development (§2.2); `shiu1989-calibration` and `tsai1989-handeye` for $AX = XB$ (§1); `horaud1995-hand-eye` for the formulation that avoids intrinsic parameters (Eq. 4-6).
- Enables (in the Atlas): `daniilidis-dual-quaternion-handeye`, whose primary source this is.
- Refutes / supersedes: none stated. The paper reports better accuracy than the two methods it implements.

# Atlas update plan

## UPDATE: daniilidis-dual-quaternion-handeye
Section: Goal
- State that the page's $A$ and $B$ are swapped with respect to the paper.

Section: Algorithm
- $S_i$ is built from the direction and moment of each screw axis, not from the imaginary parts of the full dual quaternions. The two agree without noise but weight noisy motions differently (note's inference).
- Give the moment formula (Eq. 24), since steps 1-2 need it.
- Rank 4 per noise-free block (note's inference from the two redundant equations), rank 6 for $T$.
- Keep the two input checks of the paper's steps 1 and 2.

Section: Remarks
- Degeneracy: all axes parallel gives rank 5.
- Root selection: the rejected root corresponds to $(0_{4\times1}, q)$.
- The error-propagation remark about Tsai-Lenz rests on Eq. 15 of Tsai and Lenz (1989), not on this paper.

## UPDATE: tsai-lenz-handeye
Section: When to choose Tsai-Lenz over Daniilidis
- Relations: `{ type: alternative_formulation_of, target: daniilidis-dual-quaternion-handeye, confidence: high }`, authored on the Tsai-Lenz page only; that page also hosts the comparison, being the older paper.
- Any accuracy statement must name the two-step method actually tested (Chou and Kamel), and include the two-motion case.

# Provenance

Source: journal article, IJRR 18(3):286-298, March 1999; cached as `docs/papers/.cache/daniilidis1999-hand-eye.{pdf,txt}`. Equations were read from the PDF pages, because the text layer loses superscripts and matrix layout.

- §1, pp. 286-287: problem, Eq. 1-6, contributions, prior work.
- §2, p. 288: quaternions (Eq. 7-9), dual numbers (Eq. 10-11), dual quaternions and the unit condition (Eq. 12-16).
- §3, pp. 288-289: line transformation (Eq. 17-21), $t = 2q'\bar q$ (Eq. 22), sign ambiguity.
- §4, pp. 289-290: screw parameters (Eq. 23-24), dual quaternion of a screw (Eq. 25-27).
- §5, pp. 290-291: Eq. 28, congruence (Eq. 29), line equation (Eq. 30), minimal data.
- §6, pp. 291-292: $S$ (Eq. 31), constraints (Eq. 32), $T$ and its rank (Eq. 33), $\lambda_1, \lambda_2$ (Eq. 34-36), algorithm steps.
- §7, pp. 292-297: objective of the nonlinear method (Eq. 37), simulations (Fig. 3-5), pose prediction (Fig. 6-7), motion stereo (Eq. 38-39, Fig. 8-9).
- §8, p. 297: conclusion.

Statements marked "note's inference" are not in the paper. Plot values are approximate readings. The caption of Fig. 9 gives a point depth of about 100 mm, while §7.2 gives about 1,000 mm for the calibration object; this note uses the latter.
