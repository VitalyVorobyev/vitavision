---
paper_id: hutchinson1996-tutorial
title: "A tutorial on visual servo control"
authors: ["S. Hutchinson", "G. D. Hager", "P. Corke"]
year: 1996
url: https://faculty.cc.gatech.edu/~seth/ResPages/pdfs/HutHagCor96.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, homography, epipolar-geometry, lucas-kanade, klt-tracker, camera-distortion-models, tsai-lenz-handeye, daniilidis-dual-quaternion-handeye]
---

# Setting

A tutorial (IEEE Trans. Robotics and Automation, vol. 12, no. 5, Oct. 1996, pp. 651-670) on visual servo control of robotic manipulators: using visual information to control the end-effector pose relative to a target (§I). Scope is deliberately limited to a basic conceptual framework (Abstract). Sections: background (§II), a taxonomy of servoing architectures (§III), position-based control (§IV), image-based control (§V), feature tracking (§VI), discussion (§VII).

- Inputs: images from a camera that is either end-effector mounted ("eye-in-hand") or fixed in the workspace (§II-E, Fig. 2). Perspective projection is assumed throughout (§II-C). Only point features, parameterised by image-plane coordinates, are treated in detail (§II-D). A calibrated camera is required before servoing (§II-E).
- Outputs: a desired end-effector velocity screw u (§IV), sent to a Cartesian-velocity or incremental-position interface of the robot ("look-and-move", §III). Control laws are simple proportional laws (§IV, Eqs. 21, 55).
- Task space T is the configuration space of the tool; for a rigid body in 3D, T = SE3, m = 6 (§II-A).

# Core idea

The paper organises the field along two axes inherited from Sanderson and Weiss (§III): (1) hierarchical "dynamic look-and-move" vs. "direct visual servo" (vision supplies set-points to a joint-level controller vs. computes joint inputs itself), and (2) whether the error is formed in 3D task space (position-based, PBVS) or directly in image feature parameters (image-based, IBVS). The paper then adopts look-and-move exclusively (§III) and develops both PBVS and IBVS under a single notation.

- PBVS (§IV): a kinematic error function E: T -> R^m defines a positioning task, fulfilled when E(x_e) = 0 (Definition 4.1). Example: point-to-point error E_pp(x_e; S, ^eP) = x_e(^eP) - S (Eq. 20), proportional law u_3 = -k E_pp (Eq. 21; end-effector-camera form Eq. 23). The 3-DOF law is lifted to a full velocity screw with the matrix right inverse A(P)^+ = A^T (A A^T)^-1 (Eqs. 26-28), where P-dot = A(P) r-dot and A(P) = [I_3 | -sk(P)] (Eq. 14). Point-to-line (Eq. 29) and pose-based errors (Eq. 32; rotation law Eqs. 33-34) follow the same pattern.
- IBVS (§V): the error e(f) = f_d - f (Eq. 55; the stereo example uses e_pp(f) = f - f_d, Eq. 56) lives in the image feature space; the image Jacobian J_v relates feature rates to task-space velocity, f-dot = J_v(r) r-dot (Eqs. 37-38). For one image point (u, v) at depth z with focal length lambda, J_v is the 2 x 6 matrix of Eq. 47 (Eq. 47 is derived for a fixed camera, with (T, Omega) the velocity of the end-effector point relative to the camera frame (§V-B); before stacking, each camera's Jacobian must be composed with a coordinate transformation to the robot reference frame (§V-E-1)); k/2 points are handled by stacking (Eq. 48). The control velocity is obtained by inverting or pseudo-inverting J_v (§V-C, Eqs. 49-52), giving the resolved-rate law u = K J_v^-1(r) e(f) (Eq. 55).
- Tracking (§VI): window-based edge-segment tracking (§VI-A) and SSD-based area tracking by continuous optimisation (§VI-B, Eqs. 60-64), plus feature prediction f_{t+tau} = f_t + tau J_v u_t (§VI-C).
- Endpoint terminology (§III): EOL (endpoint open-loop: only the target is observed) vs. ECL (endpoint closed-loop: target and end-effector both observed). In the paper's analysis ECL point-to-point laws (Eqs. 24-25) are independent of robot kinematics / camera-pose errors in the way stated in §IV-A. ECL must track the end-effector as well as the target, which needs a more demanding vision solution and imposes field-of-view constraints that cannot always be satisfied (§III).

# Claimed contributions

The paper is a tutorial; it states aims, not novel results. The paper's own stated aims:

- C1: a conceptual framework spanning the prerequisites. our goal is limited to providing a basic conceptual framework (Abstract; §I).
- C2: consistent terminology and nomenclature: "Our aim is to assist others in creating visually" servoed systems "by providing a consistent terminology and" nomenclature (§I, last paragraph before the section roadmap); repeated in §VII (establish a consistent nomenclature).
- C3: a taxonomy of visual servo systems, explicitly adapted from Sanderson and Weiss: "(adapted from [5])" (§I roadmap; §III).
- C4: unified presentation of position-based and image-based control with worked examples (§IV-A, IV-B, V-B, V-E).
- C5: a description of simple window-based tracking methods requiring only a framestore, no specialized image processing hardware, incorporated in a publicly available software toolkit [4] (§VI).

No claim of a new algorithm is made. (note's inference: the Eq. 47 example Jacobian is presented with Alternative derivations for this example can be found in a number of references, §V-B, i.e. it is not claimed as new.)

# Assumptions

1. Hard: perspective projection is assumed for everything after §II-C (throughout the remainder of the tutorial we will assume the use of perspective projection, §II-C).
2. Hard: the camera is calibrated (intrinsics, and extrinsics / hand-eye pose) before servoing (§II-E).
3. Hard: the robot accepts Cartesian velocity or incremental position commands; the robot is treated as an "ideal Cartesian motion device" (§III, look-and-move rationale). Dynamics of the visual loop are not modelled in the control laws; §VII only discusses them qualitatively.
4. Hard for the examples: point features, parameterised by image coordinates (§II-D); Jacobian of Eq. 47 is a function of the depth z of each point (§V-B).
5. Soft: proportional control with constant gain k > 0 or constant gain matrix K (Eqs. 21, 55). "outside disturbances, the proportional control law" (absence of disturbances) the proportional law (21) drives the error to zero (§IV-A).
6. Soft: window tracking assumes small inter-frame motion; the continuous (Taylor) SSD solution "is mathematically correct only for a fraction of a pixel" (§VI-B), mitigated with a multi-resolution approach.
7. Pose-based control needs an accurate model of the target: inherently depend on having an accurate model of the target object -- a form of calibration (§IV-D).

# Failure regime

Stated by the paper:

- PBVS: feedback is computed using estimated quantities that are a function of the system calibration parameters, so it can become extremely sensitive to calibration error (§IV-D). EOL systems are exposed to errors in robot kinematics, camera calibration and visual reconstruction (§IV-A, after Eq. 21). ECL systems are less sensitive to calibration, but in stereo systems small errors in camera orientation still produce reconstruction errors that impact positioning accuracy (§IV-D).
- IBVS: singularities in the feature mapping function that appear as unstable points of the inverse-Jacobian law; "position-based methods is the presence of singularities in the" (§V-F). Example: the point-to-line Jacobian is singular when the two stationing points are coplanar with both optical centres (§V-F).
- IBVS with two cameras: stacking (47) for a point seen in left and right images gives a 4 x 6 Jacobian of rank three; it cannot be inverted because the observations satisfy the epipolar constraint (§V-E-1). The simplest workaround proposed is to discard the redundant vertical (y) coordinate when the camera x axes are roughly coplanar.
- Under-constrained case k < m: components of motion in the null space of J_v are unobservable (§V-C); for one point the null space is spanned by four vectors (Eq. 53), two of which have physical interpretations (motion along the projection ray; rotation about the projection ray).
- The image Jacobian depends on depth z, "difficult to compute" in a monocular system (§VII). Constant Jacobian valid "only over a small region of the task space"; footnote 6: recent results indicate that a visual servo system will converge despite quite significant image Jacobian errors (§VII).
- Latency: delays in a visual closed loop destabilise the system as gain increases; many systems are tuned empirically, increasing the loop gain until overshoot or oscillation becomes intolerable (§VII). Example given: Unimate Puma position loops at 14 or 28 ms vs. vision at 33 or 40 ms (§VII).
- Tracking: edge tracker is susceptible to mistracking; "tracking caused by background or foreground occluding edges" (§VI-A); area-based tracking is sensitive to occlusions and background changes (§VI-D); SSD relies on exact gray-value match, so contrast/brightness changes bias results (§VI-B).
- Single-camera geometric reconstruction: the equations governing this process are often ill-conditioned (§IV-C-1).
- Moving targets: IBVS design "has not been fully explored" (§VII).
- Moving targets: simple proportional controllers drive steady-state error to zero but this implies nothing about tracking performance; moving targets typically show pronounced image-plane error and tracking lag, and predictors combined with a low sample rate can give poor disturbance rejection (§VII).

# Numerical sensitivity

- Pose estimation from noisy features: Because of the sensitivity of the reconstruction process to noise, it is often a good idea to incorporate some type of smoothing or averaging of the computed pose parameters, at the cost of some delay; extended Kalman filter cited (§IV-C-1b).
- Right-inverse / pseudoinverse choice depends on the rank regime (§V-C): J^+ = (J^T J)^-1 J^T for k > m (Eq. 50), J^+ = J^T (J J^T)^-1 for k < m (Eq. 52); for k = m with nonsingular J, the plain inverse. For k = m, Feddema's feature selection to minimise the condition number of J_v is cited (§V-C).
- Rotation parameterisation: the kinematic error function requires a parameterisation that is 0 at the desired pose (§IV-B, remark after Eq. 32).
- SSD tracking: the linear system (64) is solvable only for small displacements; halving resolution by summing four pixels doubles the maximum displacement (§VI-B). Images are normalised to zero mean and consistent variance; with this, solving (64) is equivalent to maximizing the correlation between the two windows (§VI-B).
- No 32 vs 64-bit discussion in the paper.

# Applicability

- Use when (paper's guidance): feature-based (EOL/ECL point-feature) methods when there is no prior model of the task geometry, e.g. teleoperation (§IV-D); pose-based when arbitrary relative pose with respect to a known object is needed (§IV-D); moving objects most naturally expressed in a Cartesian reference frame have mostly used position-based methods (§VII); IBVS when positioning accuracy should be less sensitive to camera calibration (§V-F) (this holds provided the feedback system is asymptotically stable: then the image error, and hence the kinematic error, tends to zero, §V-F).
- Area-based tracking: "approximately planar" single pattern at "slow to moderate speeds"; edge-based tracking for occluding contours against a changing background (§VI-D).
- Don't use when: with open-loop looking then moving, accuracy depends directly on the accuracy of the visual sensor and the robot end-effector (§I); direct visual servo is avoided by nearly all implementations (§III).
- Compared against (inside the paper): PBVS vs IBVS (§IV-D, §V-F, §VII), EOL vs ECL (§III), look-and-move vs direct visual servo (§III), edge vs area tracking (§VI-D).

# Stated relations

The tutorial states positioning toward prior frameworks and terms, none of which is an Atlas page; every proposed edge is therefore "no edge" (targets are not slugs). Sibling wave-2 notes are named by paper id.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| (Sanderson and Weiss 1980, ref [5]; not registered here) | "In 1980, Sanderson and Weiss [5] introduced a taxonomy of" (§III); roadmap says "(adapted from [5])" (§I) | none (no page; the paper adopts and adapts the taxonomy) | high | the paper's taxonomy is explicitly derived from [5]. Not an Atlas page. |
| espiau1992-visual-servoing | "interaction matrix [11]" and "As noted by Espiau" "et al. [11], [34]" (§V-A, §IV); the reference list entry beginning "A new approach to visual" (Espiau, Chaumette, Rives) is [11] (confirmed on the PDF reference list, p.668; [34] is Samson, Le Borgne and Espiau, Robot Control: The Task Function Approach, 1992) | none (naming equivalence; no Atlas page yet) | high | the paper equates the image Jacobian with the interaction matrix of [11]; see sibling note espiau1992-visual-servoing for the counterpart. |
| (Weiss et al., ref [21]; not registered here) | "[21], who referred to it as the feature sensitivity matrix. It is" (§V-A) | none | high | "The image Jacobian was first introduced by Weiss" et al. (§V-A): a priority attribution made by the paper. |
| lucas-kanade / klt-tracker | Section VI-B derives a Taylor-expansion SSD displacement solution (Eqs. 62-64) and cites [4], [74]-[76]; the reference list contains Lucas and Kanade 1981 and Shi and Tomasi 1994 | none (the paper does not name Lucas-Kanade in the body text of §VI-B) | low | (note's inference) Eq. 64 has the same normal-equation form as the Lucas-Kanade solution; the paper itself states no equivalence. [74] is Lucas and Kanade 1981 (lucas1981-lucas-kanade), [75] Anandan 1989, [76] Shi and Tomasi 1994 (shi-tomasi1994-features) (PDF reference list, p.670); [74] is also cited for the correlation equivalence of (64). |
| tsai-lenz-handeye | for the eye-in-hand case the relative camera/end-effector pose must be determined, "known as the hand/eye" calibration problem (§II-E); cites calibration solutions "e.g., [26]-[28]" | none (Rule B / data-flow: hand-eye calibration is a prerequisite step, not a lineage edge) | medium | the reference list contains Tsai and Lenz 1989 and Tsai 1987; [26]-[28] are Sutherland 1974, Tsai and Lenz 1989 (tsai1989-handeye) and Tsai 1987 (tsai1987-versatile) (PDF reference list, p.669). |
| (Corke 1993 review, ref [3]) | "by Corke [3] and includes a large bibliography." (§I) | none | high | the paper defers literature coverage to [3]. |

# Connections

- Builds on: [espiau1992-visual-servoing] (interaction matrix, virtual kinematic constraints, §IV and §V-A); Sanderson and Weiss 1980 (taxonomy, §III, not registered); Weiss et al. (feature sensitivity matrix, §V-A, not registered).
- Enables: siblings in this wave that revisit or extend IBVS/PBVS formulations: chaumette1998-potential-problems, malis1999-2-5d-visual-servoing, flandin2000-eye-in-hand-eye-to-hand, corke2001-partitioned, chaumette2006-visual-servo-control-1, chaumette2007-visual-servo-control-2 (these are listed by the brief as wave-2 siblings; this paper itself says nothing about them, as it predates them).
- Refutes / supersedes: none.

# Atlas update plan

No visual-servoing page exists yet. The paper is the standard taxonomy/terminology source for any such page; the sibling notes (especially chaumette2006-visual-servo-control-1 and chaumette2007-visual-servo-control-2) should be consulted before drafting.

## NEW: visual-servoing
Type: concept
Category: robotics / control (category to be chosen from the schema at drafting time)
Primary source: this paper may serve as one of ≥3 sources; the concept-page criterion (≥500 words, ≥3 distinct sources) is met only when combined with the sibling wave-2 notes (e.g. espiau1992-visual-servoing, chaumette2006-visual-servo-control-1, chaumette2007-visual-servo-control-2). On its own this paper does not satisfy the source-diversity gate.
Bullets (Definition / Mathematical description / Numerical concerns / Where it appears):
- Definition: using visual information to control the pose of the robot end-effector relative to a target (§I); configurations eye-in-hand vs fixed camera (§II-E); look-and-move vs direct visual servo (§III); PBVS vs IBVS, EOL vs ECL (§III).
- Mathematics: velocity screw, A(P) = [I_3 | -sk(P)] (Eqs. 13-14); perspective projection (Eq. 16); image Jacobian definition (Eqs. 37-38); single-point Jacobian (Eq. 47) and its stacking (Eq. 48); pseudoinverse cases (Eqs. 49-52); null space (Eq. 53); resolved-rate law (Eq. 55).
- Numerical concerns: depth dependence of J_v; singularities; rank deficiency for stereo (4 x 6 rank 3); latency/gain (§VII).
- Where it appears: link to pose-estimation (PBVS estimation, §IV-C), epipolar-geometry (rank-3 stereo Jacobian, §V-E-1), tsai-lenz-handeye and daniilidis-dual-quaternion-handeye (hand-eye calibration, §II-E; link only as prerequisite, no relation edge), lucas-kanade and klt-tracker (area-based tracking, §VI-B), camera-distortion-models (camera calibration, §II-E).
- Relations: none confirmed (see Stated relations); do not author any edge from the Atlas pages above without a source stating it.

## UPDATE: pose-estimation
Section: Where it appears / Remarks
Bullet: this paper describes pose estimation as the front end of position-based servoing and summarises analytic (3 and 4 points; unique for four coplanar non-collinear points) vs least-squares and iterative methods (§IV-C-1b). Add only if the page needs a robotics-use reference.

# Provenance

Page numbers are journal pages (651-670); the PDF has 20 pages with p.651 = PDF page 1.

Equations (all verified on the PDF page images; the .txt garbles math):
- Eqs. 1-2 coordinate transform ^xP = ^x x_y(^yP) = ^xR_y ^yP + ^xt_y; Eqs. 3-8 composition; p.652. (6 equations incl. rotation/translation composition ^xR_z = ^xR_y ^yR_z, ^xt_z = ^xR_y ^yt_z + ^xt_y)
- Eqs. 9-12 point velocity, Eq. 13 P-dot = -sk(P) Omega + T with sk(P) the 3 x 3 skew matrix, Eq. 14 P-dot = A(P) r-dot, A(P) = [I_3 | -sk(P)], Eq. 15; p.653.
- Eq. 16 perspective projection pi(x, y, z) = (lambda/z)[x, y]^T; Eq. 17 scaled orthographic; Eq. 18 affine (A 2 x 3, c 2-vector); p.654 (PDF p.4).
- Eq. 19 F: T -> F; p.654.
- Eqs. 20-34 PBVS errors and laws: Eq. 20 E_pp, Eq. 21 u_3 = -k E_pp, Eq. 22-25 end-effector-camera and ECL forms, Eqs. 26-28 u = A(P)^+ u_3 with right inverse M^+ = M^T (M M^T)^-1, Eq. 29 point-to-line, Eqs. 30-31 two-point rotation/translation, Eq. 32 pose error, Eqs. 33-34 rotation law Omega = k_1 ^{e*}theta_e ^{e*}k_e, T = k_2 ^{e*}t_e - t_e x Omega (p.659 PDF page 9; exact signs as printed on the PDF page).
- Eqs. 35-36 stereo triangulation of a point from two cameras (A_i(p_i) ^aP = b_i(p_i)), stacked as an over-determined linear system, p.660.
- Eq. 37 f-dot = J_v(r) r-dot; Eq. 38 J_v = [df/dr], k x m; p.661.
- Eq. 39 ^cP-dot = ^cOmega_e x ^cP + ^cT_e; Eqs. 40-42 point velocity; Eqs. 43-46 quotient-rule derivation; Eq. 47: [u-dot; v-dot] = [[lambda/z, 0, -u/z, -uv/lambda, (lambda^2+u^2)/lambda, -v], [0, lambda/z, -v/z, -(lambda^2+v^2)/lambda, uv/lambda, u]] [T_x, T_y, T_z, w_x, w_y, w_z]^T; p.661 (PDF p.11), read from the page image.
- Eq. 48 stacked Jacobian for k/2 points; p.662.
- Eqs. 49-52: r-dot = J^+ f-dot + (I - J^+ J) b; J^+ = (J^T J)^-1 J^T (k > m); J^+ = J^T (J J^T)^-1 (k < m); p.662.
- Eq. 53: four null-space vectors of J_v, read from PDF p.12 (p.662): [u, v, lambda, 0, 0, 0]^T; [0, 0, 0, u, v, lambda]^T; [uvz, -(u^2+lambda^2)z, lambda v z, -lambda^2, 0, u lambda]^T; [lambda(u^2+v^2+lambda^2)z, 0, -u(u^2+v^2+lambda^2)z, uv lambda, -(u^2+lambda^2)z, u lambda^2]^T. (note's inference: the first three vectors were checked to be annihilated by both Eq. 47 rows; the fourth vector as printed is NOT (J_v v_4 != 0 for generic u, v, lambda, z), so it is a misprint and must not be copied without re-derivation.)
- Eqs. 54-55 u = J_v^-1 f-dot; u = K J_v^-1(r) e(f); pp.662-663.
- Eq. 56 e_pp(f) = f - f_d; Eqs. 57-59 point-to-line scalar triple product error and its Jacobian; p.663 (PDF p.13).
- Eq. 60 W(x; c, theta, t) = I(c + R(theta) x, t); p.665. Edge window update (unnumbered): theta+ = theta- + delta-theta; u+ = u- - delta-o sin(theta+); v+ = v- + delta-o cos(theta+); p.665.
- Eq. 61 O(d) = sum_x f(W(x;c,t) - W(x;c+d,t+tau)) w(x); p.665-666. Eqs. 62-64: Taylor expansion giving O(d) ≈ sum (W_x dx + W_y dy + W_t tau)^2 w(x); with g(x) = [W_x, W_y]^T sqrt(w) and h(x) = W_t sqrt(w), (sum g g^T) d = sum h g as printed; p.666 (PDF p.16). (note's observation: setting the derivative of (63) to zero gives (sum g g^T) d = -tau sum h g; the printed (64) drops tau and the sign.)
- Prediction (unnumbered): f_{t+tau} = f_t + tau J_v u_t; p.666.

Constants and numbers (from the PDF pages):
- 1979: "Hill and Park" first used the term visual servoing (§I); 1980: Sanderson and Weiss taxonomy (§III).
- Task-space dimension m = 6 for SE3; m = 3 for pure translation or pure rotation (§II-A).
- Four degrees of constraint for two-point alignment (E_pl for two points, §IV-A); a point-to-line constraint has degree 2 (§IV-A).
- 4 x 6 stereo Jacobian of rank three (§V-E-1).
- Null space of Eq. 47 spanned by four vectors (Eq. 53; §V-C). Six or more points yield unique pose solutions; unique solutions for four coplanar, non-collinear points (§IV-C-1b).
- Ellipse described by five image feature parameters (§IV-C-1a).
- Edge tracking timing (p.665): 20 pixel edge, Prewitt-style mask 15 pixels wide, search +/-10 pixels and +/-15 degrees, 1.5 ms on a Sun Sparc II, 22 edge segments at 30 Hz.
- SSD continuous update less than 5 ms on a Sparc II (p.666).
- Puma position-loop sample interval 14 or 28 ms vs vision 33 or 40 ms (RS 170 or CCIR) (§VII, p.668).

Selected quotes (all single-line in the .txt):
- "use visual information to control the pose of the robot" (§I)
- "In 1980, Sanderson and Weiss [5] introduced a taxonomy of" (§III)
- "In this article, we will utilize the look-and-move" (§III)
- "based control, features are extracted from the image and used" (§III)
- "interaction matrix [11] and the B matrix" (§V-A)
- "of the chief advantages to image-based control over position-" (§V-F)
- "position-based methods is the presence of singularities in the" (§V-F)
- "tion problem which has no known closed-form solution. In-" (§IV-C)
- "image Jacobian, which is computationally efficient, but valid" (§VII)
- "the design of stable, robust image-based servoing systems for" (§VII)
- "However recent results indicate that a visual servo system will converge" (§VII, fn. 6)
- "The principle advantage of position-based control is that" (§IV-D)
- "is mathematically correct only for a fraction of a pixel" (§VI-B)
- "also independent of the accuracy of the robot kinematics" (§IV-A)
