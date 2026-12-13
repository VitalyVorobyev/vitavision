---
paper_id: flandin2000-eye-in-hand-eye-to-hand
title: "Eye-in-hand/eye-to-hand cooperation for visual servoing"
authors: ["G. Flandin", "F. Chaumette", "É. Marchand"]
year: 2000
url: https://hal.inria.fr/inria-00352159/document
created: 2026-12-13
relevant_atlas_pages: []
---

# Setting

Image-based visual servoing of a six-degree-of-freedom Cartesian robot with two cameras. The
"global" (eye-to-hand) camera is static and observes a "mobile landmark" mounted at the end of the
translating joints of the robot arm; the "local" (eye-in-hand) camera is mounted on the end effector
(§2, Fig. 1; PDF p.2-3). The eye-to-hand camera controls the three translational degrees of freedom;
the eye-in-hand camera controls the orientation so that a static target is centred in its image
(§2, first paragraph). Inputs: image features from each camera (global image: centre of gravity
(X_G, Y_G) and projected area S of the landmark; local image: point coordinates (X, Y) of the
target, §2.1, §2.2). Outputs: translation velocity V (expressed in the static robot control frame,
§2.1) and rotation velocity Omega (§2.2). The observed global-image target is assumed planar and
parallel to the image plane (§2.1); the local target is treated as a point (§2.2). No radial
distortion and perfectly orthogonal image axes are assumed for the stability analysis (§2.1,
before Eq. 6).

# Core idea

The paper opens with the classical image-based law T = -lambda * Lhat^+ (s - s*) (Eq. 1, §1) and
the eye-to-hand Jacobian relation L_g = -L [[R, -R S(-R^T t)], [0, R]] (Eq. 2, §1), where [R,t]
is the camera-to-robot-control-frame mapping and S(a) is the skew-symmetric matrix of a. It then
splits the six-DOF task into two sub-tasks, one per camera. Translation: s_T' = L_T V = L_0 R V
(Eq. 4), with control V = -lambda_T Lhat_T^+ (s_T - s_T*) (Eq. 5) and a stability analysis
(§2.1). Rotation: Omega = -lambda_R Lhat_R^+ (s_R - s_R*) (Eq. 7) with L_R the rotational Jacobian
(§2.2). The tasks interact because translation moves the point in the eye-in-hand image
through L_RT (§2.3), whereas rotation does not affect the global image (§2, after Fig. 1). The
global estimated Jacobian is block lower-triangular, [[Lhat_T, 0], [Lhat_RT, Lhat_R]] (§3). The
authors keep the tasks independent (Lhat_RT set to 0) for stability and compensate the resulting
"tracking error" in the rotation law either by estimating the perturbation term ∂s_R/∂t
(odometry, integrator, or observation/prediction with simple or Kalman filtering; §3.1, Eqs. 8-11)
or by treating tracking as the main task and positioning as a secondary task through task
redundancy (§3.2).

Key equations (all as typeset on the PDF, PDF pp.2-5):

- Eq. 3: (Xdot_G, Ydot_G, Sdot)^T = L_0 (xdot_G, ydot_G, zdot_G)^T with
  L_0 = [[1/z_G, 0, -X_G/z_G], [0, 1/z_G, -Y_G/z_G], [0, 0, -2S/z_G]] (§2.1).
- Eq. 4-5: s_T' = L_T V = L_0 R V; V = -lambda_T Lhat_T^+ (s_T - s_T*) (§2.1).
- Eq. 6: pixel/metre relation with A = diag(f/l_x, f/l_x, f^2/(l_x l_y)) as typeset (the second entry is evidently a typo for f/l_y); consequently
  L_T = A L_0 R (§2.1, "Stability proof").
- Eq. 7: Omega = -lambda_R Lhat_R^+ (s_R - s_R*), with
  L_R = [[XY, -(1+X^2), Y], [1+Y^2, -XY, -X]] (§2.2).
- Interaction: s_R' = L_RT R' V with L_RT = [[-1/z, 0, X/z], [0, -1/z, Y/z]] (§2.3).
- Perturbation model (unnumbered, §3.1): s_R dot = (∂s_R/∂r)(dr/dt) + ∂s_R/∂t = L_R Omega + ∂s_R/∂t, r the effector position; odometry estimate (∂s_R/∂t)hat = L_RT V.
- Eq. 8: Omega = -lambda_R Lhat_R^+ (s_R - s_R*) - Lhat_R^+ (∂s_R/∂t)hat (classical law plus
  tracking-error compensation, §3.1). The law is taken from [2] (Chaumette and Santos 1993, IFAC;
  not registered), as is the Kalman-filter option (§3.1).
- Eq. 9 (integrator): (∂s_R/∂t)hat_{k+1} = (∂s_R/∂t)hat_k + mu (s_Rk - s_R*) (§3.1).
- Eq. 10 (observation/prediction): (∂s_R/∂t)hat_k = (s_Rk - s_R{k-1})/Dt - L_R Omega_{k-1}
  (§3.1).
- Eq. 11 (simple filter): (∂s_R/∂t)hat_k = alpha ((s_Rk - s_R{k-1})/Dt - L_R Omega_{k-1})
  + (1-alpha) (∂s_R/∂t)hat_{k-1} (§3.1).
- Task redundancy (unnumbered, §3.2): e = W^+ (s_R - s_R*) + (I - W^+ W) alpha_2 g_s^T with
  W = Lhat_e = [Lhat_RT, Lhat_R]; secondary task g_s = C (s_T - s_T*); final task function
  e = Lhat_e^+ (s_R - s_R*) + (I - Lhat_e^+ Lhat_e) (Lhat_d (I - Lhat_e^+ Lhat_e))^+ alpha_2 (s_T - s_T*)
  (end of §3.2).

# Claimed contributions

The paper has no enumerated contribution list; the following are the claims stated in the
Abstract, Overview and Conclusion.

- C1: A two-camera cooperation scheme in which a global (eye-to-hand) camera performs positioning
  and a local (eye-in-hand) camera performs tracking: "The work that we describe in this paper is a
  first step towards such" a cooperation (§1, p.1 right column; PDF p.2).
- C2: Keeping the tasks independent permits a stability proof: "be ensured as long as each task is
  stable." (§3); Conclusion: "Keeping indepen-" dence between the tasks "allowed us to prove
  stability of the control law" (§5, rendered across a hyphenated line break).
- C3: A comparative treatment of methods to compensate the coupling (tracking error): odometry,
  integrator, observation/prediction with simple filter or Kalman filter, and a task-redundancy
  formulation, compared experimentally (§3.1, §3.2, §4; Conclusion: "Most of the available
  techniques for visual servoing were adapted").
- C4: Experimental result with a six-DOF Cartesian robot (§1 last paragraph; §4).

# Assumptions

1. Global camera static; translation control expressed in the static robot control frame, so the
   transformation [R,t] from the eye-to-hand camera to the control frame is constant (§2.1).
   Hard.
2. Rotations of the end effector do not influence the global image, because the mobile landmark is
   mounted at the end of the translating joints (§2, after Fig. 1). Hard (structural).
3. Global-image target is planar and parallel to the image plane, and three features (c.o.g. and
   projected area) are used (§2.1).
4. No radial distortion and perfectly orthogonal image axes for the Eq. 6 stability analysis
   (§2.1). Soft (affects only the proof).
5. Local target is a point; L_R estimate computed once with X = 0, Y = 0 (§2.2).
6. In L_RT estimation, X and Y are fixed to their desired values (0), z to a constant z*, and R'
   is obtained from odometry (§2.3).
7. Previous rotational command Omega_{k-1} is available, either as the last computed command or
   by measurement; the implemented technique is measurement (§3.1, after Eq. 10).
8. The observation/prediction approach: a constant-velocity state and constant correlation model
   is chosen for the Kalman filter (§3.1).

# Failure regime

- Using the classical law (1) with a coupled Jacobian (L_RT != 0) "will lead to unexpected
  behaviors such" as sweeping movements in the images and loss of feature if the Jacobian is not
  perfectly estimated; "These fears were observed during experiments" (§3, line before Eq. 8
  discussion).
- Fixing Lhat_RT = 0 assumes the tasks are independent; the inaccuracy "leads to tracking error"
  and "about to vanish from the image" (§3, PDF p.4). In the experiments
  with no compensation, "the centering one can not be achieved until the translation one has
  converged" (§4; Fig. 3).
- Odometry compensation depends on odometry quality: "only few robots" afford accurate measures
  of translational motion; mobile robots rarely do (§3.1; §4 "mainly depend on the robot internal
  sensors accuracy").
- Eq. 10 does not filter noise from measurement of s_R and Omega: "Estimating scheme (10) would
  be perfect assuming that da-" ta are not noisy (§3.1). With simple filtering alpha = 0.7, "the
  noise on the control is significant" (§4).
- Integrator: gain mu "is quite difficult to adjust"; performance not optimal due to non-constant
  velocity (§4).
- Redundancy approach: the primary task is disturbed by the secondary one only during the first
  iterations, "due to the inexact estimation of the kernel" (§4, after Fig. 5 intro). The decoupling holds only as long as Lhat_e approximates L_e well; C = (Lhat_d (I - Lhat_e^+ Lhat_e))^+ is stated as a necessary condition for exponential decrease of s_T; the main task's priority delays convergence of the positioning task (§3.2, §4).
- Stability of the translation law in case 2 (A = Ahat, L_0 = Lhat_0) requires rotation error
  angle -pi/2 < theta < pi/2 (§2.1, "Stability proof").

# Numerical sensitivity

Not analysed numerically in the paper beyond the stability conditions. Stability domain statements
(§2.1): case 1 (R = Rhat), eigenvalues of L Lhat^-1 are
f ẑ_G l̂_x / (l_x z_G f̂), f ẑ_G l̂_y / (l_y z_G f̂), and f^2 l̂_y S ẑ_G l̂_x / (l_x z_G Ŝ f̂^2 l_y); positive for positive f, l, z, S estimates, so local
asymptotic stability holds regardless of estimates of X_G, Y_G. Case 2 (A = Ahat, L_0 = Lhat_0):
L Lhat^-1 is similar to dR, whose eigenvalues are (1, e^{i theta}, e^{-i theta}). For the rotation
law, a sufficient stability condition is f, fhat, l_x, lhat_x, l_y, ŷ > 0 (§2.2; the PDF prints ŷ, a hat over a bare y; presumably a typo for l̂_y, note's inference). Constant Jacobian estimates: Lhat_0 fixed with
X̂_G, Ŷ_G, ẑ_G at desired values, ẑ_G coarsely approximated by hand, R estimated by hand
(§2.1 end).

# Applicability

- Use when (as stated): a task needs both a global sight and a precise local sight, positioning
  with a fixed camera while keeping a target visible with an on-board camera ("This system is able
  to ensure positioning while keeping visibility of a target.", §1).
- Don't use when (paper's own limits): odometry-based compensation where the robot lacks accurate
  translational measurement ("only few robots", §3.1).
- The observation/prediction estimators also handle a mobile target: target motion and unknown effector translation enter the same perturbation term (§3.1).
- Compared against (within the paper): integrator, simple filtering, Kalman filtering, odometry
  and task-redundancy variants, in §4 and Figs. 4-5; no comparison against other published
  multi-camera schemes. Paper's verdict: the estimator beats the integrator, and Kalman filtering and odometry proved the most robust (§4, §5).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| espiau1992-visual-servoing | "In [6] the results of [3] are extended to the general case of a cam-" era observing the robot (§1); [3] = Espiau, Chaumette, Rives 1992. The quote is about Horaud et al. [6] extending [3]; this paper itself builds on the image Jacobian / task function framework of [3] (§1 "extensively studied [11, 3, 5, 7]"). | none (no stated position of this paper toward [3] beyond use of its framework) | low | Use as citation only; Rule C bars feeds_into as plain data-flow. The note's inference: the paper applies the framework without altering it. |
| hutchinson1996-tutorial | "eye-in-hand 2D visual servoing has been" extensively studied [11, 3, 5, 7] (§1); [7] = Hutchinson, Hager, Corke 1996. | none (background citation) | high | Citation only; no positioning claim. |
| chaumette1998-potential-problems | "But, for several reasons [1], Lhat is often fixed to a constant matrix" (§1, paraphrase of the line; [1] = Chaumette 1998) | none (cited support for a design choice) | medium | Citation only. |
| Horaud, Dornaika, Espiau 1998 (ref. [6]; not registered in docs/papers/index.yaml) | "In [6] the results of [3] are extended to the general case of a cam-" (§1); "In [6] the control law is identical to (1)" (§1, after Eq. 2) | none (no registered target) | low | Prior eye-to-hand work; named in prose only. |
| Hager 1997 [4], Marchand and Hager 1998 [8] (not registered) | "sometimes for visual servoing with a pair of images" [4, 6] "but rarely making global and local images cooperate [8]." (§1) | none (no registered target) | low | The paper positions its cooperation scheme as rare relative to multi-camera visual servoing. |

# Connections

- Builds on: [espiau1992-visual-servoing, hutchinson1996-tutorial, chaumette1998-potential-problems]
  (cited as [3], [7], [1]; §1, references).
- Enables: [] (the Conclusion lists future work only: "exploration strategies with both global and
  local cameras", §5).
- Refutes / supersedes: [] (none stated).
- Atlas pages: no visual-servoing page exists. Weak background overlaps by note's inference only:
  `camera-distortion-models` (the paper assumes no radial distortion for Eq. 6, §2.1) and
  `pose-estimation` (the paper uses no pose estimation; it servos on 2D image features, §1).
  Neither is a relevant atlas page in the update-plan sense.

# Atlas update plan

No `## NEW:` page is proposed from this paper alone. The paper is a small cooperative
two-camera case study with an experimental demonstration; the concept-page criterion needs
at least 500 words of standalone content synthesised from three or more sources. This paper
could contribute as one source of a future visual-servoing concept (survey-style) page together
with sibling notes espiau1992-visual-servoing, hutchinson1996-tutorial,
chaumette1998-potential-problems, chaumette2006-visual-servo-control-1 and
chaumette2007-visual-servo-control-2 (note's inference). For such a page it would supply: the
eye-to-hand vs eye-in-hand architecture distinction and the Eq. 2 mapping between the two
Jacobians (§1), and the tracking-error compensation methods (Eqs. 8-11, §3.1) and the task-redundancy
formulation (§3.2) as an example of hybrid camera cooperation. No existing page needs an
`## UPDATE:`.

# Provenance

- Paper: ICRA 2000, pp. 2741-2746 (HAL cover page, PDF p.1); paper text on PDF pp.2-7; references
  list on PDF p.7. Section numbering: 1 Overview, 2 Task description and modeling (2.1 Translation
  control, "Stability proof"; 2.2 Rotation control; 2.3 Interaction), 3 Cooperation (3.1
  Estimating the perturbation; 3.2 Task redundancy), 4 Experimental results, 5 Conclusion.
- Equations: Eq. 1-2 (§1, PDF p.2); Eq. 3-6 (§2.1, PDF p.3); Eq. 7-10 (§2.2-3.1, PDF p.4);
  Eq. 11 and the task function e (§3.1-3.2, PDF p.5). Equation count: 11 numbered equations
  plus about 6 unnumbered relations (c.o.g. kinematics, S dot, L_R, L_RT, e, secondary task, the
  s_T' closed-loop relation).
- Constants (§4, PDF p.5): lambda_T = lambda_R = 0.1 (gains); integrator gain mu = 0.01;
  simple-filter forgetting factor alpha = 0.7; stability angle bound -pi/2 < theta < pi/2 (§2.1
  case 2). Symbols alpha_2, C, W, g_s appear in §3.2 without numeric values.
- Cache quality: the `.txt` extraction garbles all mathematics and merges two-column text; all
  equations above were read from the PDF page images.
- Quotes in this note were grepped against the `.txt` file; where the two-column layout splits a
  sentence, only the fragment on one `.txt` line is quoted.
  Exceptions, verbatim on the PDF but crossing a `.txt` line break: the C3 Conclusion quote, the
  Applicability sentence, "These fears were observed during experiments" and "mainly depend on the
  robot internal sensors accuracy".
