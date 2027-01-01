---
title: "Hand-Eye Calibration"
date: 2026-12-13
summary: "Estimating the fixed rigid transform between a camera mounted on a robot hand and the hand itself from pairs of robot and camera motions, with the AX = XB, AX = ZB and unknown-scale variants, their solution structure and motion degeneracies."
tags: ["linear-algebra"]
domain: calibration
tasks: [hand-eye-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
quality: canonical
prerequisites:
  - pose-estimation
  - pinhole-camera-model
  - svd-null-space
failureModes: []
sources:
  primary: horaud1995-hand-eye
  references:
    - dornaika1998-robot-world
    - andreff2001-sfm
    - tsai1989-handeye
    - daniilidis1999-hand-eye
    - chaumette2007-visual-servo-control-2
    - park1994-axxb
    - strobl2006-optimal
  notes: |
    Survey of the hand-eye problem family, mainly from three papers
    (Horaud-Dornaika 1995, Dornaika-Horaud 1998, Andreff-Horaud-Espiau 2001)
    and the published pages tsai-lenz-handeye and daniilidis-dual-quaternion-handeye.
    Statements about Tsai-Lenz are those of its own page; those about Daniilidis come
    from his page, except the Frame conventions row and the sentence on his simulations,
    which come from the paper. The visual-servoing bullet follows Chaumette-Hutchinson
    2007. The sign rule for AX = ZB quaternions is derived, not quoted. Locators
    for the three papers are section, equation and table numbers of the authors'
    manuscripts. Statements about Park-Martin and
    Strobl-Hirzinger come from those two papers.
---

# Definition

Hand-eye calibration estimates the fixed rigid transform between a camera (or another sensor) rigidly mounted on a robot hand and the hand's own frame. The data are pairs of motions: the hand motion $B$ is computed from the robot's kinematics, and the camera motion $A$ is obtained either by calibrating the camera against a fixed calibration object at each station or, in the structure-from-motion variant, from images of an unknown scene. Because the camera is rigid with the hand, the two motions are conjugated by the unknown transform $X$:

$$
A X = X B .
$$

The order fixes the direction of $X$. With the camera motion on the left, as here, $X$ maps hand coordinates to camera coordinates; with the hand motion on the left, $X$ maps camera coordinates to hand coordinates, the inverse transform. The sources use both orders (see Frame conventions).

Two extensions share the same structure. When the robot-world transform $Z$ (between the robot base and the frame of the calibration object) is also unknown, the equation becomes $AX = ZB$, where $A$ and $B$ are now the camera and hand poses at a single station rather than motions between stations. When camera translations come from structure from motion, they are known only up to one global scale $\lambda$, which joins the unknowns. The Tsai-Lenz page, the Horaud-Dornaika paper and the Andreff et al. paper all treat $X$ as constant over the whole calibration run.

# Decision table

| Method | Unknowns | Required input | Solution type |
|---|---|---|---|
| [Tsai-Lenz](/atlas/tsai-lenz-handeye) | camera-to-gripper transform $H_{cg}$ | $N \ge 3$ stations with gripper-to-base poses from kinematics and target-to-camera poses from extrinsic calibration | two stages, rotation (modified Rodrigues vector) then translation; linear least squares in each |
| [Daniilidis dual quaternion](/atlas/daniilidis-dual-quaternion-handeye) | camera-to-gripper transform $X$ | $M \ge 2$ motion pairs with non-parallel screw axes | one stage, rotation and translation jointly; SVD null space of a $6M \times 8$ system plus a quadratic for the dual-quaternion constraints |
| [Horaud-Dornaika](/atlas/horaud-dornaika-handeye) | $X$ (hand to sensor) from $AX = XB$, or $Y$ (hand to calibration frame) from $MY = M'YB$ | $n \ge 2$ independent motions (three positions): calibration-frame-to-camera transforms $A_i$, or $3 \times 4$ perspective matrices $M_i$, plus hand motions $B$ | closed-form unit-quaternion rotation then linear translation, or simultaneous non-linear fit (Levenberg-Marquardt) |
| [Dornaika-Horaud robot-world](/atlas/dornaika-robot-world-handeye) | $X$ (hand-eye) and $Z$ (robot-world) from $AX = ZB$ | $n$ stations with $A_i$ from camera calibration and $B_i$ from kinematics; two motions with distinct rotation axes for uniqueness | closed-form two-quaternion eigenproblem then linear translations, or 24-parameter non-linear fit |
| [Park-Martin](/atlas/park-martin-handeye) | camera-to-hand transform $X$ | motion pairs (hand, camera); two motions with non-parallel rotation axes determine $X$, the printed formula needs three with independent axes | two stages, rotation in closed form from the rotation logarithms, then linear least-squares translation |
| [Strobl-Hirzinger](/atlas/strobl-hirzinger-handeye) | $X$ and $Z$ from $AX = ZB$ (an $AX = XB$ variant is also run) | $n \ge 3$ stations giving two movements with non-parallel rotation axes; camera poses taken as exact | iterative non-linear fit of rotation angles and translation distances, with their relative weight re-estimated from the residuals |
| [Andreff et al. SfM](/atlas/andreff-sfm-handeye) | $R_x$, $t_x$ and global scale $\lambda$ | end-effector motions plus camera motions from multi-frame Euclidean SfM on an unknown scene; calibrated intrinsics | linear: null space of a Kronecker-product system for $R_x$, then linear least squares for $(t_x, \lambda)$ |

All seven treat the camera as already calibrated for intrinsics (Park-Martin only implicitly, by taking the camera motions as given), except Horaud-Dornaika's $MY = M'YB$ form, which uses the perspective matrices directly. That form still assumes the intrinsic parameters stay constant during calibration, an assumption the authors call not very realistic.

# Mathematical Description

## Frame conventions

The sources define their transforms differently, and no unified convention is imposed here. Each row states the definition recorded for that source.

| Source | Transforms |
|---|---|
| [Tsai-Lenz](/atlas/tsai-lenz-handeye) (page) | $H_{cg}$ is camera-to-gripper; $H_{g_i}$ is gripper-to-base; $H_{c_i}$ is target-to-camera. The equation is $H_{g_{ij}} H_{cg} = H_{cg} H_{c_{ij}}$, so $A$ is the gripper motion and $B$ the camera motion. |
| Daniilidis (paper) | $A_i$ is the camera-world transform from extrinsic calibration and $B_i$ the transform between robot base and gripper from kinematics; $A = A_2 A_1^{-1}$ is the camera motion and $B = B_2^{-1} B_1$ the hand motion. The paper names $X$ the transformation "from camera to gripper"; in this equation it takes gripper coordinates to camera coordinates. The [published page](/atlas/daniilidis-dual-quaternion-handeye) uses the other order: $A$ is the gripper motion, $B$ the camera motion and $X$ camera-to-gripper. |
| Horaud-Dornaika (paper) | $A_i$ is the transform from the calibration frame to the camera frame, with $A = A_2 A_1^{-1}$; $B = B_2^{-1} B_1$ is the hand motion; $X$ maps the hand frame to the sensor frame. In the new form $Y$ maps the hand frame to the calibration frame at position 1, $X = A_1 Y$, and $M_i = C A_i$ with $C$ the intrinsic matrix. |
| Dornaika-Horaud (paper and page) | $X$ is gripper-to-camera. The paper names $Z$ both "from world frame to robot base frame" (Abstract) and "the robot-to-world rigid transformation" (Section I). The published page reads Fig. 1 (arrows from the hand to the camera, camera to world, hand to base, base to world) as $Z$ taking base coordinates to world coordinates. The paper does not state the direction of $A_i$ in words. |
| Park-Martin (paper) | $A$ is the hand (wrist) motion, $B$ the camera motion and $X$ the camera frame relative to the hand frame, which takes camera coordinates to hand coordinates, in $AX = XB$. |
| Strobl-Hirzinger (paper) | In $A_i X = Z B_i$, $A_i$ is the camera pose in the world frame, $B_i$ the tool-center-point (TCP) pose in the robot base frame, $X$ takes TCP coordinates to camera coordinates and $Z$ base coordinates to world coordinates. The paper also writes $AX = XB$, with either motion on the left. |
| Andreff et al. (paper) | $X = (R_x, t_x)$ is the fixed transform between the camera and the end-effector frame; $A = (R_a, t_a)$ is the camera motion, $B = (R_b, t_b)$ the end-effector motion, $AX = XB$. The paper does not state the direction of $X$ in words; its figures draw $X$ from the camera to the gripper, and in this equation it takes gripper coordinates to camera coordinates. |

The Tsai-Lenz page already notes that its camera-to-gripper $H_{cg}$ is the inverse of Horaud-Dornaika's $X$. The meaning of $A$ and $B$ also differs: camera motion is $A$ in the papers of Horaud-Dornaika, Andreff et al. and Daniilidis, but $B$ in the paper of Park and Martin and in the Tsai-Lenz and Daniilidis pages.

## Problem statements

:::definition[Hand-eye equation $AX = XB$]
With $A = (R_A, t_A)$ and $B = (R_B, t_B)$, the equation splits into a rotation part and a translation part.

$$
R_A R_X = R_X R_B, \qquad (R_A - I)\, t_X = R_X t_B - t_A .
$$
:::

The rotation part says the rotation axes are related by $n_A = R_X n_B$ (Horaud-Dornaika, Eq. 18). It involves only $R_X$, and once $R_X$ is known the translation part is linear in $t_X$. This is the splitting used by Tsai-Lenz (rotation equation, then translation equation) and by Horaud-Dornaika.

:::definition[Perspective-matrix form $MY = M'YB$]
Horaud and Dornaika use the $3 \times 4$ matrices $M_i = C A_i$ directly. With $Y$ the hand-to-calibration-frame transform at position 1, so that $X = A_1 Y$, the classical equation becomes

$$
M_2\, Y = M_1\, Y\, B ,
$$

and no decomposition of $M_i$ into intrinsic and extrinsic parameters is needed. For n positions the equations are $M_i Y = M_1 Y B_{1i}$, $i = 2, \dots, n$, with every hand motion $B_{1i}$ taken from position 1 (Eq. 14), whereas the classical form uses consecutive motions $A_{i-1,i} X = X B_{i-1,i}$ (Eq. 13). With $N = N_1^{-1} N_2$ for the $3 \times 3$ blocks of $M_i = [N_i \; n_i]$, the rotation and translation parts read $n_N = R_Y n_B$ and $(N - I)\, t_Y = R_Y t_B - t_N$ with $t_N = N_1^{-1}(n_2 - n_1)$. Both forms are instances of $v' = R v$ and $(K - I)\, t = R p - p'$, so one solver serves both (Horaud-Dornaika, Eq. 23-26).
:::

:::definition[Robot-world and hand-eye equation $AX = ZB$]
When the transform $Z$ between the robot base and the calibration frame is unknown, each station gives

$$
R_A R_X = R_Z R_B, \qquad R_A t_X + t_A = R_Z t_B + t_Z ,
$$

and both $X$ and $Z$ are estimated (Dornaika-Horaud, Eq. 1-3). The paper notes two ways to proceed: estimate $X$ first with any hand-eye method and then $Z$ from $AX = ZB$, or estimate both simultaneously. In the paper's two configurations, either a camera on the gripper observes a calibration pattern whose frame is the world frame, or a tool on the gripper is observed by a fixed camera, so that the world frame is the camera frame.
:::

:::definition[Unknown scale]
Multi-frame Euclidean structure from motion recovers camera rotations completely but translations only up to one scale $\lambda$ shared by the whole sequence, $t_{a_i} = \lambda u_{a_i}$. The hand-eye equations become (Andreff et al., Eq. 7-9)

$$
R_{a_i} R_x = R_x R_{b_i}, \qquad R_{a_i} t_x + \lambda u_{a_i} = R_x t_{b_i} + t_x ,
$$

with unknowns $R_x$, $t_x$ and $\lambda$. Taking the first motion to have non-zero translation lets $u_{a_1}$ be a unit vector, so $\lambda = \|t_{a_1}\|$.
:::

## Common solution structure

**Rotation first, then translation.** Tsai-Lenz, Park-Martin, the closed-form method of Horaud-Dornaika, the closed-form method of Dornaika-Horaud and the two-step solver of Andreff et al. all estimate rotation from the rotation equation alone and then solve a linear least-squares problem for translation (and, for Andreff et al., the scale). The rotation parameterisations differ: modified Rodrigues vector (Tsai-Lenz page), rotation logarithm (Park-Martin; a vector along the axis with the angle as its length), unit quaternion (Horaud-Dornaika, Dornaika-Horaud), or the full orthogonal matrix $R_x$ (Andreff et al.).

**Simultaneous estimation.** The Daniilidis page solves rotation and translation jointly from one dual-quaternion null space. Horaud and Dornaika minimise $f_1 + f_2$ over a unit quaternion $q$ and the translation $t$ with a penalty on $\|q\|$, which they say they could not solve in closed form and solve by Levenberg-Marquardt. Dornaika and Horaud estimate 24 parameters (two rotation matrices and two translations) with penalty terms forcing the two rotation matrices to be orthogonal, initialised from a closed-form or linear solution. Strobl and Hirzinger fit $X$ and $Z$ to the measured robot poses by iterative minimisation of the rotation angles and translation distances.

**Closed form versus non-linear.** The Horaud-Dornaika closed form minimises $f_1(q) = q^T A q$ with $A = \sum_i A_i$ and takes the eigenvector for the smallest eigenvalue of this $4 \times 4$ matrix. The Dornaika-Horaud closed form builds an $8 \times 8$ quadratic form in the two unit quaternions $(q_X, q_Z)$ and reduces it to an eigenproblem for $C^T C$ with $C = \sum_i C_i$, $C_i = -Q(q_{A_i})^T W(q_{B_i})$.

**Linear null-space form.** Andreff et al. write the rotation equation with the row-wise $\mathrm{vec}$ operator and Kronecker product as $(R_{a_i} \otimes R_{b_i})\,\mathrm{vec}(R_x) = \mathrm{vec}(R_x)$ and stack all unknowns into one homogeneous system in the 13-vector $(\mathrm{vec}(R_x), t_x, \lambda)$. In practice they solve in two steps. First, the null space of $I_9 - R_{a_i} \otimes R_{b_i}$ stacked over motions is one-dimensional when two of the rotations have non-parallel axes and angles that are not multiples of $\pi$ (their Lemma 1); any null vector $v$ gives $V = \mathrm{vec}^{-1}(v)$ proportional to $R_x$, and

$$
R_x = \frac{\operatorname{sign}(\det V)}{|\det V|^{1/3}}\, V ,
$$

followed by an orthogonalisation under noise. Second, $(t_x, \lambda)$ follows from a linear least-squares system. The Daniilidis solver is also an SVD null-space method, in dual-quaternion coordinates (see [`svd-null-space`](/atlas/svd-null-space)).

## Motion requirements and degeneracies

Minimum motion counts as stated by each source:

- Tsai-Lenz page: three stations (two motion pairs), with inter-station rotation axes not collinear across pairs.
- Daniilidis page: two motion pairs with non-parallel screw axes.
- Park-Martin: two motions with non-parallel rotation axes determine $X$ (their Theorem 2), for angles below $\pi$ and data that admit a solution. The printed least-squares formula is a separate matter: the paper asks for at least three motion pairs, and the formula also needs their rotation axes to be linearly independent.
- Strobl-Hirzinger: at least three stations, giving two movements with non-parallel rotation axes.
- Horaud-Dornaika: at least two independent hand-eye motions (three positions); the authors note that previous authors also found at least three positions necessary.
- Dornaika-Horaud: a unique solution provided the robot performs two motions with distinct rotation axes, stated as a sufficient condition.
- Andreff et al.: two general motions with non-parallel axes recover $R_x$, $t_x$ and $\lambda$ (their Proposition 5), the same sufficient condition they attribute to earlier work.

Andreff et al. analyse what remains recoverable when the motion set is singular. Their Table 1 for two independent motions (rotation axes not parallel, and a pure translation not parallel to the rotation axis of the other motion), with "translation" meaning $R_B = I$, $t_B \ne 0$, "rotation" meaning $R_B \ne I$, $t_B = 0$, and "general" meaning $R_B \ne I$, $t_B \ne 0$:

| Motion 2 \ Motion 1 | Translation | Rotation | General |
|---|---|---|---|
| Translation | $R_x, \lambda$ | $R_x, \lambda$; $t_x(\alpha)$ | $R_x, \lambda$; $t_x(\alpha)$ |
| Rotation | $R_x, \lambda$; $t_x(\alpha)$ | $R_x$, $t_x(\lambda)$ (decoupled) | $R_x, t_x, \lambda$ |
| General | $R_x, \lambda$; $t_x(\alpha)$ | $R_x, t_x, \lambda$ | $R_x, t_x, \lambda$ |

Here $t_x(\alpha)$ denotes $t_x$ determined up to an unknown height $\alpha$ along the normal to the plane of motion, and $t_x(\lambda)$ denotes $t_x/\lambda$ obtained in the decoupled pure-rotation case. The individual results are:

- Pure translations: three independent ones give $R_x$ and $\lambda$ linearly, two suffice with a non-linear two-step solution, and $t_x$ is not observable (Propositions 1 and 2).
- Pure rotations: two with non-parallel axes give $R_x$ and $t_x/\lambda$ in decoupled form (Proposition 3); if the camera motion came from pose computation, $\lambda$ is known and $t_x$ is fully recovered.
- Planar motions (a shared rotation axis): two planar motions give $R_x$ and $\lambda$ if they are two linearly independent pure translations, if one of them is a non-zero pure translation, or if both contain a non-identity rotation and $(I - R_{b_2}) t_{b_1} - (I - R_{b_1}) t_{b_2} \ne 0$; in the last two cases $t_x$ is determined only up to a height $\alpha$ along the normal to the plane of motion, and in the first it is not observable (Proposition 4).
- Two pure rotations with parallel axes do not determine the solution.
- The Daniilidis page states that the method degenerates when all screw axes are mutually parallel, as in planar motion, where the rank of the stacked system falls from 6 to 5.

Horaud and Dornaika add a noise-related caution: in the presence of errors the linear problem becomes ill-conditioned, because the geometric properties that allow linearising the rotation equation do not hold under noise.

## What the experiments support

All comparisons below are the authors' own simulations and small real data sets. Daniilidis (1999) also tests, in his own simulations, a non-linear solver similar to that of Horaud and Dornaika and a two-step solver.

- Horaud-Dornaika compare Tsai-Lenz, their closed form and their non-linear method. In simulation, Tsai-Lenz and the closed form behave almost identically and the non-linear method is more accurate in all situations, which the authors attribute to a bias from decoupling rotation and translation. On real data the picture is mixed: the decoupled methods sometimes estimate rotation better, which the authors attribute to an imperfectly calibrated kinematic chain. The $MY = M'YB$ versus $AX = XB$ comparison rests on two data sets of 7 and 6 positions. The authors state a preference for the non-linear technique.
- Dornaika-Horaud compare the linear method of Zhuang et al., their closed form and their non-linear method. In simulation the non-linear method is the most accurate. On the two real data sets (17 and 7 positions) the non-linear method has the smallest translation error, while the closed form has the smaller rotation error (Tables I and II); the authors conclude the real-data results do not show the closed form outperforming the linear method.
- Andreff et al. compare five methods: M1 (Tsai-Lenz), M2 (dual quaternion, Daniilidis and Bayro-Corrochano 1996), M3 (non-linear minimisation, Horaud-Dornaika 1995), M4 (their linear formulation with camera motions from pose computation) and M5 (their SfM self-calibration). The simulations compare M1-M4 only; M5 is evaluated on real data alone. In large-motion simulation M1 and M4 are most accurate in rotation; for translation they are accurate at low noise and less accurate than M2 or M3 at higher noise. With small motions (2 cm, 10 degrees) the linear formulation is less sensitive to the reduction than the other methods. On real data the self-calibration M5 has the largest translation error against the reference estimate in Experiment 1 (0.322, against 0.018 for M1; Table 2), although its rotation error is below that of M3; in Experiment 2 (four positions, Table 3) its translation error, 0.20, lies between M4 (0.17) and M2 (0.22), and M3 is worst. The authors call the lower accuracy of self-calibration acceptable in the context of visual servoing.

# Numerical Concerns

- **Decoupling bias.** Two-stage methods propagate rotation error into translation, since the translation equation uses the estimated $R_X$. The Tsai-Lenz page states this for its solver; Dornaika-Horaud list error propagation from the first stage as a disadvantage of the sequential methods, and Horaud-Dornaika conclude from their simulations that decoupling rotation and translation introduces a bias.
- **Kinematic error in $B$.** Both Horaud-Dornaika and Dornaika-Horaud report that on real data the robot's kinematic chain is not perfectly calibrated, so translation errors do not follow the simulation noise models. The Tsai-Lenz page adds that the robot's own positioning error can dominate and may call for precalibration. Strobl and Hirzinger make that error their noise model: the robot pose is taken as the only noisy measurement.
- **Unit dependence of translation.** Andreff et al. cite the observation that a simultaneous estimate of hand-eye rotation and translation can depend on the physical unit of translation, and argue that solving the full linear system in one step may show the same dependence. This, and the fact that a one-step solution does not guarantee an orthogonal $R_x$ (whose correction is non-linear, so that the authors think it improbable to find the matching correction of $t_x$), are the stated reasons for their two-step solver. Strobl and Hirzinger instead re-estimate the ratio of translation to rotation error from the residuals; it follows from their formulas that this ratio rescales with the unit of length, so that the converged estimate does not depend on the unit.
- **Orthogonality of the rotation estimate.** The null-space vector of Andreff et al. is non-orthogonal under noise and is orthogonalised afterwards. Horaud-Dornaika enforce $\|q\| = 1$ by a penalty weight $\lambda = 2 \times 10^6$ and Dornaika-Horaud enforce orthogonality by weights $\mu_3 = \mu_4 = 10^6$ against $\mu_1 = \mu_2 = 1$; neither paper analyses the conditioning of its penalty.
- **Eigen and SVD steps.** The closed forms reduce to a $4 \times 4$ symmetric eigenproblem (Horaud-Dornaika, Dornaika-Horaud), an SVD null space (Andreff et al., Daniilidis page) or a $3 \times 3$ inverse matrix square root (Park-Martin). Dornaika-Horaud assume $C$ has full rank and describe rank-deficient configurations as very rare. When a camera rotation has angle $\pi$ (purely imaginary quaternion), its sign is ambiguous and Dornaika-Horaud evaluate two error functions and keep the smaller minimum; their closed form stays feasible in the configurations ($a_0 = 0$, $z_0 = 0$) where the linear method of Zhuang et al. fails. For $AX = ZB$ the relation $q_A q_X = q_Z q_B$ holds only up to sign at any angle, because $A$ and $B$ have different angles, so the signs must be made consistent before the $C_i$ are summed: flip $q_{B_i}$ whenever the scalar parts of $\bar q_{A_1} q_{A_i}$ and $\bar q_{B_1} q_{B_i}$, which are equal for consistent signs, have opposite signs. The test is undecided when the rotation between stations $1$ and $i$ is a half-turn; compare such a station with another one whose sign is already fixed.
- **Small or extreme rotation angles.** Andreff et al. motivate the orthogonal-matrix representation by the difficulty of estimating a rotation axis when the angle is small. The Tsai-Lenz page notes that pairs with near-zero rotation contribute almost no information and that $\theta_{cg} = \pi$ needs an explicit branch. The block $I_9 - R_a \otimes R_b$ loses its stated rank-6 property when the angle is a multiple of $\pi$.
- **Scale from SfM.** The single shared $\lambda$ requires one consistent Euclidean reconstruction over the whole sequence; the Euclidean reconstruction they use (Christy and Horaud 1996) needs the same points tracked from the beginning to the end of the trajectory, which they call a hard constraint.
- **Open question.** Andreff et al. state that which motions give the highest numerical accuracy is a pending question.

# Where it appears

- [`tsai-lenz-handeye`](/atlas/tsai-lenz-handeye): two-stage $AX = XB$ solver with a modified Rodrigues rotation, a linear translation solve and a hosted comparison with Daniilidis and Horaud-Dornaika.
- [`daniilidis-dual-quaternion-handeye`](/atlas/daniilidis-dual-quaternion-handeye): joint rotation and translation from a dual-quaternion null space.
- [`horaud-dornaika-handeye`](/atlas/horaud-dornaika-handeye): the $AX = XB$ and $MY = M'YB$ formulations, with closed-form and non-linear unit-quaternion solvers.
- [`dornaika-robot-world-handeye`](/atlas/dornaika-robot-world-handeye): $AX = ZB$ with the robot-world transform as a second unknown.
- [`park-martin-handeye`](/atlas/park-martin-handeye): closed-form rotation from the logarithms of the motion rotations, then linear translation.
- [`strobl-hirzinger-handeye`](/atlas/strobl-hirzinger-handeye): $AX = ZB$ fitted to the measured robot poses with weights estimated from the residuals.
- [`andreff-sfm-handeye`](/atlas/andreff-sfm-handeye): linear Kronecker-product formulation with an unknown SfM scale and an analysis of singular motions.
- [`visual-servoing`](/atlas/visual-servoing): with a robot-mounted camera, hand-eye calibration gives an accurate estimate of the constant camera-to-effector transform in the control law, where a coarse one is often sufficient.

# References

1. R. Horaud, F. Dornaika. *Hand-Eye Calibration.* The International Journal of Robotics Research 14(3), 1995.
2. F. Dornaika, R. Horaud. *Simultaneous robot-world and hand-eye calibration.* IEEE Transactions on Robotics and Automation 14(4), 1998.
3. N. Andreff, R. Horaud, B. Espiau. *Robot Hand-Eye Calibration Using Structure-from-Motion.* The International Journal of Robotics Research 20(3), 2001.
4. R. Y. Tsai, R. K. Lenz. *A new technique for fully autonomous and efficient 3D robotics hand/eye calibration.* IEEE Transactions on Robotics and Automation 5(3):345-358, 1989. [doi](https://doi.org/10.1109/70.34770)
5. K. Daniilidis. *Hand-Eye Calibration Using Dual Quaternions.* The International Journal of Robotics Research 18(3):286-298, 1999.
6. F. Chaumette, S. Hutchinson. *Visual servo control. II. Advanced approaches.* IEEE Robotics & Automation Magazine, 2007.
7. F. C. Park, B. J. Martin. *Robot sensor calibration: solving AX = XB on the Euclidean group.* IEEE Transactions on Robotics and Automation, 1994. [doi](https://doi.org/10.1109/70.326576)
8. K. H. Strobl, G. Hirzinger. *Optimal Hand-Eye Calibration.* IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS), 2006. [doi](https://doi.org/10.1109/iros.2006.282250)
