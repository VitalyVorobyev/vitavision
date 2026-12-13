---
paper_id: espiau1992-visual-servoing
title: "A new approach to visual servoing in robotics"
authors: ["B. Espiau", "F. Chaumette", "P. Rives"]
year: 1992
url: https://inria.hal.science/hal-05850710v1/file/1992_itra_espiau.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, homography, camera-distortion-models]
---

# Setting

Closed-loop control of a camera-carrying robot from image measurements ("visual servoing"). The task treated is the robust positioning of a mobile 6-DOF camera with respect to the environment, expressed as an error with respect to a goal image (§I).

- Inputs: image features `s` (a `p`-vector of differentiable functions of image primitives: point coordinates, line parameters, ellipse coefficients), a desired value `s_d`, and a model `L-hat` of the interaction matrix. The camera is a perspective pinhole with focal length 1 (§II-B-1, eq. 6); the camera-to-end-effector transform and camera model were calibrated beforehand (§IV-C).
- Outputs: a desired camera velocity screw `T_c` (translational and rotational velocity, in the camera frame), converted to joint velocities through the inverse robot Jacobian (§IV-A, eq. 69, 74).
- Hard modelling premise (not photometric): only geometric changes of the environment may change the sensor output; photometric measurements are excluded (§II-B-1 Remark; §V).

# Core idea

A vision sensor is treated as a sensor defined by a differentiable map from camera/scene relative pose (SE3) to R^p (Property 1, §II-A-2). Its differential is an element of the dual Lie algebra, i.e. a screw, the "interaction screw" `H_j`, so that `ṡ_j = H_j • T_SE` (eq. 3). Stacking the screws gives the interaction matrix `L^T` (a `p x 6` Jacobian written `L^T` in the paper; Definition 2, eq. 4), which relates image-feature velocities to the camera velocity screw. The paper derives `L^T` analytically for points, lines, circles/ellipses and spheres (§II-B-3,4).

For image points (focal length 1, `X = x/z`, `Y = y/z`) it is the "optical flow" matrix (eq. 22, 27):

`L_X = [ -1/z, 0, X/z, XY, -(1+X^2), Y ]`, `L_Y = [ 0, -1/z, Y/z, 1+Y^2, -XY, -X ]`.

Control is cast in the task-function framework (Samson et al., cited as [24]): the task `e` is regulated to zero. Sensor signals enter through a "combination matrix" `C` (`m x p`, with `C L^T` of rank `m`), giving a main task `e1 = C (s - s_d)` (eq. 63) with Jacobian `J1 = C L^T` (eq. 64). A secondary cost `h_s` is minimised in the null space of `J1` using a full-rank matrix `W` with `R(W^T) = R(J1^T)` (eq. 57), giving the hybrid task (eq. 65):

`e = W^+ C (s(r,t) - s_d(t)) + β (I_6 - W^+ W) (∂h_s/∂r)^T`.

The simplified motion-rate law imposes `ė = -λ e` (eq. 67) and outputs `T_c = -λ e - β (I_6 - W^+ W) (∂/∂t)(∂h_s/∂r)^T` (eq. 74), with `∂e/∂r` modelled by the identity. Because `L` depends on unknown 3-D information, a model `L-hat` is chosen; the experiments use `L-hat = L|_{s=s_d}` and `C = W L-hat^{T+}`, so that `∂e/∂r` is `I_6` when `m = 6` (§III-A-3-c, §III-B, §IV).

# Claimed contributions

The paper has no numbered contribution list; its stated aims are:

- C1: The first point "will consist of proposing a general methodology for" the design of tasks using a visual sensor in the loop (§I), i.e. the modelling stage built on the interaction screw / interaction matrix (§II).
- C2: An analysis of the robustness properties of a control scheme (§I), through the positivity condition (56) and task-function stability results recalled from [24] (§III-A-2).
- C3: A derivation of interaction matrices for several primitives: the structure and properties of interaction screws are stated as established for several simple scene primitives (point, line, circle, sphere, etc.) (§V; derivations in §II-B-4, eq. 27, 35, 40).
- C4: The hybrid task of sensor-signal regulation plus a secondary task (§III-A-3, eq. 58, 65), applied to visual sensors (§III-B) and demonstrated in simulation and on a six-joint robot (§IV).

# Assumptions

1. Property 1 (hard): the sensor output depends only on the relative pose in SE3, so lighting changes must not affect it; photometric features are excluded (§II-A-2, §II-B-1 Remark).
2. Assumptions 1-3 (§II-B-2): no degenerate configurations in the displacement set (e.g. a line projecting to a point), the scene-feature and image-feature sets are differentiable manifolds, and `σ` is differentiable.
3. The robot is controlled by joint velocities, with `q̇_c ≃ q̇` (large-gain low-level loop or modest accelerations), so `T_c` can be treated as a pseudo-control (§IV-A, after eq. 69). The robot Jacobian `∂r/∂q` is assumed known and non-singular (§III-A-2).
4. Perspective projection with focal length 1 and a prior camera calibration, including camera-to-effector frame (§II-B-1; §IV-C).
5. 3-D information needed by `L` (depth `z`, primitive parameters `p_d`) is a priori unknown; a model `L-hat` is required (§III-B). The experiments assume the target's shape and geometry are known: shape and geometrical assumptions on the targets are made, hence `L-hat = L|_{s=s_d}` (§IV, opening).
6. Experiments regulate `s` around a constant `s_d` only, which permits constant `W` and `C` (§IV-A); `∂s/∂t` is set to zero (§IV-A).
7. Positivity condition (56) is sufficient, not necessary, for convergence, and with `L-hat = L|_{s=s_d}` it often holds only near the goal (§III-B).
8. The eq. 74 form assumes that the chosen interaction model satisfies condition (59) around the goal configuration and that β is small enough, so that the model of ∂e/∂r can be I_6 (§IV-A, before eq. 74; §III-A-3-b, eq. 60-62).
9. The hybrid task needs the sensor task e1 and the secondary goal to be compatible and independent: the secondary goal must be reachable using only the motions left free by the virtual linkage, so that ∂e/∂q stays non-singular along the ideal trajectory (§III-A-3-a).

# Failure regime

- Loss of rank of `L^T`: for ellipses/circles the matrix is of rank 5, dropping to rank 3 when the projection is a centred circle (eq. 41, "isolated" singularity; §II-B-4); for the sphere the rank is 3 for any configuration, and the parametrisation `(A3, A4, A5)` gives a full-rank matrix, unlike A1 or A2 (§II-B-4-d). Crossing such a singularity reduces the dimension of `e1` (§III-B).
- If the target moves and `∂s/∂t` is set to zero, a tracking error appears whose size decreases with λ (§IV-A, after eq. 72; §IV-C last paragraph).
- Large gains are limited by sampling rates (§V).
- When no scene knowledge exists, ensuring the positivity condition is stated to be difficult, even at `s = s_d`, since `L|_{s=s_d}` remains unknown (§III-B).
- The paper reports no failures from experiment; it gives simulated and one experimental positioning case only (§IV).
- Open point stated by the authors: choice among the "infinite number of possibilities" of image features relating to a linkage depends on extraction robustness and control requirements (sensitivity, decoupling); "Much work remains to be done" (§V).

# Numerical sensitivity

- The interaction-matrix entries for points scale with `1/z` in the translational columns (eq. 22, 27), so depth error enters through the model `L-hat`; the paper handles this by fixing `z = z_d` from the goal configuration (eq. 75).
- Pseudoinverses (`W^+`, `L-hat^{T+}`) cost computing time if recomputed at the control rate (§III-B); in the experiments `W` and `C` are constant (§IV).
- Line parametrisation `(ρ, θ)` has an angle ambiguity, overcome by modulating the error `θ - θ_d` to 2π (§IV-B-2). The `(a, b)` line parametrisation is rejected because two non-compatible charts are needed (§II-B-4-b).
- No 32-bit versus 64-bit discussion is given.

# Applicability

- Use when: the task is the geometric positioning of a sensor frame relative to a known target (positioning, line following), with features whose interaction matrices are known and a goal image to define `s_d` (§I, §V).
- Don't use when: features are photometric (§II-B-1 Remark); the target geometry is wholly unknown and positivity cannot be arranged (§III-B).
- Compared against (by the paper): no quantitative comparison. Prior work is positioned qualitatively in §I (see Stated relations).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Weiss/Sanderson CMU work (refs [26], [29], [30]; no registered id) | "It appears that these referenced works do not, in general," "investigate in depth the choice of the visual features to be used" (§I) | none (no registered target) | n/a | Prior work named in prose only. The paper says that, except for [13], the prior results concerned simplified cases of pure translational camera motion (§I). |
| Feddema et al. [13] (no registered id) | "Excepted for [13], the results concerned simplified cases: pure" (§I) | none (no registered target) | n/a | Positioning of prior feature-sensitivity work; no relation to an Atlas page. |
| pose-estimation | none stated | none (Rule B: different problem class; the paper never relates itself to pose recovery) | n/a | Visual servoing regulates feature error directly; the paper does not frame it as pose estimation. |
| other wave-2 notes | none stated (1992 paper precedes them) | none | n/a | Later papers cite this one; this paper makes no statements about them. |

# Connections

- Builds on: none registered in `docs/papers/index.yaml`. Prose-cited: Samson, Espiau, Le Borgne, "Robot Control: the Task Function Approach" [24]; Weiss and Sanderson [30]; Feddema et al. [13] (§I).
- Enables: [hutchinson1996-tutorial, chaumette1998-potential-problems, malis1999-2-5d-visual-servoing, flandin2000-eye-in-hand-eye-to-hand, corke2001-partitioned, chaumette2006-visual-servo-control-1, chaumette2007-visual-servo-control-2, collewet2011-photometric]  # (note's inference: these are sibling wave-2 sources; this paper makes no statements about them)
- Refutes / supersedes: none.

# Atlas update plan

No existing page is the natural home. Candidates checked on disk: `pose-estimation`, `homography`, `camera-distortion-models`, `epipolar-geometry` exist; `epnp`, `tsai-lenz-handeye`, `daniilidis-dual-quaternion-handeye`, `lucas-kanade`, `klt-tracker` exist. This paper cites none of them and does not discuss pose estimation, homography, distortion or hand-eye calibration (only that a camera calibration and a camera-to-effector transform were identified beforehand, §IV-C), so no `## UPDATE:` is proposed.

## NEW: visual-servoing
Type: concept
Category: robotics / control (category to be chosen against the schema at drafting time)
Primary source: this paper (espiau1992-visual-servoing); the concept page must synthesise at least 3 sources, which the sibling wave-2 notes (hutchinson1996-tutorial, chaumette2006-visual-servo-control-1, chaumette2007-visual-servo-control-2) would supply.
- Definition: closed-loop control of camera motion by regulating image-feature error `s - s_d` (eq. 63, 67).
- Mathematical Description: interaction matrix (eq. 3, 4, 22, 27), point and line matrices (eq. 27, 35), task function and hybrid task (eq. 58, 65), control law `T_c` (eq. 74), positivity condition (eq. 56, 66), choice of `L-hat` (§III-B).
- Numerical Concerns: depth `1/z` dependence, singularities of ellipse interaction matrix (eq. 41), pseudoinverse cost, `(ρ, θ)` ambiguity.
- Where it appears: positioning with four points (eq. 75, Fig. 3), road following with three lines (eq. 81, Fig. 4), experiment with a CCD camera on a six-joint robot (§IV-C).
- Slug criterion: does not rely on referencing pages; depends on the ≥3-source gate, which the sibling notes can meet.
- No Relations lines proposed (none confirmed).

# Provenance

- Property 1, Definitions 1-5, Assumptions 1-3: §II-A-2,3, §II-B-2 (pp. 314-316).
- Eq. 3-4 (interaction screw and matrix): §II-A-2 (p. 314). Eq. 6 (projection, focal length 1): §II-B-1 (p. 315). Eq. 22 and 27 (point interaction matrix): §II-B-3-4-a (pp. 316-317).
- Eq. 30, 35 (line, `(ρ, θ)`): §II-B-4-b (p. 317). Eq. 38-41 (ellipse/circle, rank-5, rank-3 case): §II-B-4-c (p. 318). Eq. 43-47 (sphere): p. 318-319.
- Eq. 48-56 (task function, stability, positivity condition): §III-A-1,2 (pp. 319-320). Eq. 57-62 (redundancy and hybrid task): §III-A-3 (p. 320). Eq. 63-66 (`e1`, `J1`, `e`, positivity `C L^T W^T > 0`): §III-A-3-c (p. 321, PDF p. 10 read directly). Choices of `L-hat`: p. 321.
- Eq. 67-74 (motion-rate control, `T_c`): §IV-A (p. 322, PDF p. 11 read directly).
- Eq. 75 (`L^T|_{s=s_d}` for four points, `a = l/2z_d`), eq. 76 (`c1 = -1/4`, `c2 = (1+a^2)/4a^2`, `c3 = 1/8a`, `c4 = 1/4a^2`), eq. 77 (`e = L^{T+}|_{s=s_d}(s - s_d)`): §IV-B-1 (pp. 322-323). Simulation `λ = 0.1` (p. 323).
- Eq. 78-81 (road lines, `θ_1d = arctan(-l/4y_d)`, `θ_2d = arctan(l/4y_d)`, `θ_3d = arctan(3l/4y_d)`), eq. 82-85 (`W`, secondary cost `h_s = ½(z(t) - z0 - Vt)^2`): §IV-B-2 (pp. 323-324). Road parameters `λ = 0.1`, `β = 1`, `V = 1.25 cm/s` (p. 324).
- Experiment: CCD camera on six-jointed robot, 68020-based board, sampling rate 5 ms, four white disks, features computed in less than 20 ms, odd frames used, `λ = 0.1`: §IV-C (p. 324-325).
- Quotes (verbatim, single line): "Much work remains to be done" (§V, p. 325); "The objective of this paper was to show that technical" (§V, p. 325).
- Equation count: about 85 numbered equations in the paper (1-85); this note reproduces or refers to 20-odd of them (3, 4, 6, 22, 27, 30, 35, 41, 56, 57, 58, 63, 64, 65, 66, 67, 74, 75, 76, 77, 78-81, 82-85). Constants: `λ = 0.1`, `β = 1`, `V = 1.25 cm/s`, 5 ms, 20 ms, `c1..c4`.
