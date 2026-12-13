---
paper_id: qin2018-vins-mono
title: "VINS-Mono: A Robust and Versatile Monocular Visual-Inertial State Estimator"
authors: ["T. Qin", "P. Li", "S. Shen"]
year: 2018
url: https://arxiv.org/pdf/1708.03852
created: 2026-12-13
relevant_atlas_pages: [bundle-adjustment, pose-estimation, feature-matching, epipolar-geometry, optical-flow, lucas-kanade, shi-tomasi-corner-detector, fischler-bolles-ransac, ransac, epnp, brief, orb]
---

Cache edition note: the cached PDF/ar5iv/txt are arXiv 1708.03852v1 (13 Aug 2017). The metadata year (2018) and venue are the IEEE T-RO publication. Section, equation and table numbers below refer to the cached v1 text; the published version may differ.

# Setting

State estimation for a monocular camera plus a low-cost IMU (the "monocular VINS"), a "minimum sensor suite for metric six" ... "degrees-of-freedom (DOF)" ... "state estimation" (Abstract). Inputs: a monocular image stream (any camera that can be modelled as unit rays, "including wide-angle, fisheye" ... "or omnidirectional cameras", §VI-C) and IMU gyroscope and accelerometer samples at a much higher rate than the images (§II, §IV-B). Camera intrinsics are assumed known (the back-projection pi_c^-1 uses "camera intrinsic parameters", §VI-C); the camera-IMU extrinsics need only a rough initial value (§V-A) and are refined online (§III, §VI). Outputs: pose, velocity, orientation, IMU biases, camera-IMU extrinsics and feature inverse depths in a gravity-aligned world frame with metric scale (§V-B.4, §VI-A, Eq. 21), a pose graph and relocalisation against past keyframes (§VII, §VIII). The paper states that "acceleration excitation" ... "is needed to make metric scale observable", so the estimator "cannot start from a stationary" ... "condition, but rather launch from an unknown moving state" (§I).

# Core idea

A complete system in five parts (Fig. 2, §III): (1) preprocessing: KLT feature tracking and IMU pre-integration with first-order bias correction (§IV); (2) a loosely-coupled initialiser that runs a vision-only SfM on a sliding window, then aligns it with IMU pre-integration to recover gyroscope bias, velocities, gravity direction and metric scale (§V); (3) a tightly-coupled sliding-window nonlinear optimisation (a visual-inertial bundle adjustment with a marginalisation prior) that also refines extrinsics and biases (§VI, Eq. 21-25); (4) relocalisation that adds feature correspondences from a loop-closure keyframe, with that keyframe's pose held constant, to the same window optimisation (§VII, Eq. 26); (5) a 4-DOF (x, y, z, yaw) pose graph, because roll and pitch are observable (§VIII, Eq. 27-29); Eq. 28 holds each keyframe's roll and pitch fixed at the VIO estimates and optimises only position and yaw; keyframes enter the graph when marginalised from the window, and only loop edges get a Huber norm (§VIII-A, §VIII-B). The same initialisation module is "also used for failure recovery" (§I; §VI-G).

IMU pre-integration (§IV-B). Raw measurements follow Eq. 1: a^ = a + b_a + R_w^t g^w + n_a, w^ = w + b_w + n_w, with random-walk biases (Eq. 2). Re-expressing the world-frame propagation (Eq. 3) in the body frame b_k gives the terms alpha, beta, gamma (Eq. 5-6) that depend only on the IMU samples and on the biases. Euler propagation of the means is given in Eq. 7 (the implementation uses mid-point integration, §IV-B). The error state perturbs the quaternion as gamma ~ gamma^ (x) [1, delta-theta/2] (Eq. 8); the linearised error dynamics are Eq. 9 with covariance recursion Eq. 10 and Jacobian recursion Eq. 11. When the bias estimate changes slightly, the pre-integrated terms are corrected by their first-order expansion (Eq. 12); otherwise the measurements are re-propagated (§IV-B). Eq. 13 is the resulting IMU measurement model.

Initialisation (§V). Vision-only SfM on a window: relative pose of the latest frame against any window frame by the five-point algorithm, triangulation, PnP for the other frames, then full bundle adjustment, all in the first camera frame c0 (§V-A). Gyroscope bias: minimise the squared rotation mismatch between SfM relative rotations and the pre-integrated gamma, linearised in delta b_w (Eq. 15). Then a linear least-squares for X_I = [velocities, g^{c0}, s] (Eq. 16-20), a gravity refinement on a 2-DOF tangent-plane parameterisation g·ĝ + w1 b1 + w2 b2 (g the known magnitude, ĝ the unit gravity direction) (§V-B.3, Algorithm 1), and a rotation of everything into the gravity-aligned world frame (§V-B.4). Accelerometer bias is deliberately ignored in this step (§V).

Tightly-coupled VIO (§VI). State vector X (Eq. 21) holds n+1 IMU states, extrinsics x_c^b and m inverse depths. The cost (Eq. 22) is a marginalisation prior plus Mahalanobis-weighted IMU residuals (Eq. 24) plus Huber-robustified visual residuals (Eq. 23, 25). The visual residual is defined on the unit sphere and projected on a 2-D tangent plane with an arbitrary orthonormal basis b1, b2 (Eq. 25, Fig. 6, Algorithm 1). Marginalisation is by Schur complement; if the second-latest frame is a keyframe, the oldest frame is marginalised, otherwise the second-latest frame's visual measurements are dropped and its IMU measurements are kept (§VI-D, Fig. 7). Two extra output modes: a motion-only visual-inertial BA for camera-rate output (§VI-E) (only poses and velocities of a fixed number of latest IMU states are optimised; feature depths, extrinsics, biases and older states are held constant) and forward IMU propagation for IMU-rate output (§VI-F).

# Claimed contributions

The paper's own list (§I, bullet list after "we summarize our contributions"):

- C1: "A robust initialization procedure that is able to bootstrap" ... "the system from unknown initial states." (§I; §V)
- C2: "A tightly-coupled, optimization-based monocular" ... "visual-inertial odometry" ... "with camera-IMU extrinsic calibration" ... "and IMU bias estimation." (§I; §VI)
- C3: "Online loop detection and tightly-coupled relocalization." (§I; §VII)
- C4: "Four DOF global pose graph optimization." (§I; §VIII)
- C5: "Real-time performance demonstration for drone" ... "navigation," ... "large-scale localization, and mobile AR applications." (§I; §IX)
- C6: "Open-source release for both the PC version that is fully" ... "integrated with ROS, as well as the iOS version that runs" ... "on iPhone6s or above." (§I)

The paper also lists improvements relative to the authors' earlier works [7]-[10]: "improved IMU pre-integration with bias correction," ... "tightly-coupled relocalization, global pose graph optimization," ... "extensive experimental evaluation, and a robust and versatile" ... "open source implementation" (§I, paragraph before the contribution list). The Conclusion (§X) restates "and novel solutions to IMU pre-integration, estimator" ... "initialization and failure recovery, online extrinsic calibration," ... "tightly-coupled visual-inertial odometry, relocalization, and" ... "efficient global optimization".

# Assumptions

1. Hard: metric scale, gravity direction and velocities are recoverable only with enough acceleration excitation; the paper states that excitation is needed for scale (§I). The initialiser also requires a window with "stable feature tracking (more than 30 tracked features)" ... "and sufficient parallax (more than 20 rotation-compensated" ... "pixels)" (§V-A).
2. Hard (note's inference, not stated in the paper): static scene; features are tracked by KLT and outliers removed by a fundamental-matrix RANSAC (§IV-A). Dynamic-object handling is not discussed (note's inference: no section addresses moving objects, apart from the pedestrian indoor test in §IX-B, Fig. 16).
3. Soft: camera intrinsics known, extrinsics roughly known ("Suppose we have a rough" ... "measure extrinsic parameters", §V-A); extrinsics are then refined in the window (Eq. 21).
4. Soft: IMU noise is Gaussian and biases are random walks (Eq. 1-2); noise terms are set to zero in the propagated means (§IV-B).
5. Soft: the magnitude of gravity is known (g approx 9.81 m/s^2, Fig. 5, §V-B.3).
6. Soft: bias changes inside the window are small enough for the first-order correction (Eq. 12); otherwise re-propagation is used (§IV-B).
7. Soft: the roll and pitch angles are observable, so drift is only in 4 DOF and 4-DOF pose graph optimisation is sufficient (§II, §VIII). The paper uses this to justify BRIEF over rotation-invariant features: "we do not need to rely on" ... "rotation-invariant features, such as the ORB feature used in" ... "ORB SLAM" (§VII-A).
8. Soft: a minimum number of features (100-300) is maintained per image by the detector (§IV-A).

# Failure regime

- Observability: the Conclusion states "Monocular VINS may" ... "reach weakly observable or even degenerate conditions" depending "on the motion and the environment" and names online observability evaluation and motion planning to restore observability as future work (§X).
- Violent illumination change or severely aggressive motion: failure is stated to be unavoidable under violent illumination change or severely aggressive motions (§VI-G). Detection criteria (§VI-G): few tracked features in the latest frame; "Large discontinuity in position or rotation between last" ... "two estimator outputs"; large change in bias or extrinsic estimates. On failure the system returns to initialisation and a new, separate pose-graph segment is created once re-initialised (§VI-G).
- Marginalisation fixes linearisation points early, "which may result in suboptimal estimation" ... "results"; the authors argue "small drifting is acceptable for VIO" (§VI-D).
- Pre-integration is a first-order approximation; the paper offers it as a possible reason why OKVIS is better in roll and pitch (§IX-A, text near Fig. 14).
- Tracking loss in texture-less regions: OKVIS "shows unstable" ... "feature tracking" on stairs in the indoor-outdoor test while VINS-Mono is reported to cope (§IX-C.1, Fig. 19).
- Local accuracy vs a commercial device: "Tango is more accurate than our" ... "implementation" ... "especially for local state estimates" (§IX-E).
- Wrong loop closures: mitigated by the two-step geometric check (2D-2D fundamental-matrix RANSAC, 3D-2D PnP RANSAC, §VII-B) and a Huber norm on loop edges in the pose graph (Eq. 29, §VIII-B).
- Pose-graph size grows with distance; keyframes are down-sampled, keeping all keyframes with loop constraints (§VIII-C).

# Numerical sensitivity

- Gravity has a large magnitude relative to platform dynamics, which is why accelerometer bias is not observable in the short initialisation phase and is ignored there (§V).
- Gravity is refined on a 2-DOF tangent parameterisation because its norm is known (Fig. 5, §V-B.3); the visual-residual tangent basis (Eq. 25) uses the same Algorithm 1.
- Quaternion error is a 3-vector perturbation around the mean (Eq. 8, Eq. 24 with [.]_xyz) because the 4-D quaternion is over-parameterised (§IV-B).
- Unit-sphere visual residual (Eq. 25) with inverse-depth feature parameter lambda_l (§VI-A).
- The paper does not discuss 32- vs 64-bit precision; "?": no statement found.
- Eq. 23 as printed (rho(s) = 1 for s >= 1, 2 sqrt(s) - 1 for s < 1) is not the Huber function; the Huber loss on a squared norm is rho(s) = s for s <= 1 and 2 sqrt(s) - 1 for s > 1. Do not transcribe Eq. 23 verbatim (source erratum, verifier's reading).
- Conventions (verifier's reading): Hamilton quaternions, q^w_b body-to-world, g^w = [0,0,g]^T entering Eq. 1 with + and Eq. 3 with -. Inconsistencies in the source: Eq. 24's rotation residual composes the error on the left (q_pred (x) gamma^-1) whereas Eq. 8/12 perturb on the right (gamma^ (x) dq); Eq. 4's Omega implies vector-first quaternion storage while Eqs. 7, 8, 12, 15 write scalar-first; the gyro bias is b_w in Eqs. 1-2, 13 and b_g in Eq. 21/24.
- Solver: Ceres Solver (§VI-A, ref [38]). Marginalisation by Schur complement (§VI-D).

# Applicability

- Use when: a camera plus a low-cost IMU is available and metric scale or gravity direction is needed, the platform may start moving, long-term global consistency via loop closure is wanted, and on-board compute is limited (the paper reports runs on an i7-5500U on-board a MAV and on an iPhone 7 Plus, §IX-D, §IX-E).
- Don't use when: the motion has little excitation or the scene is degenerate for monocular VINS (§X); no IMU is available (the system is built on the IMU for scale and 4-DOF drift, §I, §VIII).
- Compared against (in the paper): OKVIS (mono and stereo) on EuRoC MH_03_median and MH_05_difficult, the indoor and mixed indoor-outdoor tests, and Google Tango (§IX). The paper's own summary: "For pure VIO, both VINS-Mono and OKVIS have similar" ... "accuracy", and VINS-Mono is said to outperform OKVIS "at the system level" (§IX-A).

# Stated relations

Only positioning statements from §I and §II. The paper says it skips vision-only approaches (§II: "we skip the discussion on vision-only approaches"); PTAM, SVO, LSD-SLAM, DSO and ORB-SLAM are named there as "Noticeable approaches" without a contrast claim in that sentence (ORB-SLAM is contrasted later in §II and in §VII-A; see its row). No positioning counterpart (MSCKF, OKVIS, ORB-SLAM-VI, ORB-SLAM, SVO) has an Atlas page; the components in the last row do; `target` cells are paper ids where registered in docs/papers/index.yaml, otherwise the work is named in the notes column.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| mourikis2007-msckf | "MSCKF maintains several previous camera poses in the" state vector (§II, EKF-based tightly-coupled VIO) | none (no Atlas page; if a page exists later, compared_with is plausible: both are tightly-coupled VIO, one filter, one optimisation) | low | The paper only describes MSCKF as a "popular EKF based VIO approach"; it makes no performance claim against it and does not compare against it experimentally. |
| OKVIS (Leutenegger et al., ref [16], no registered paper id and no Atlas page) | "Our algorithm is different" ... "with OKVIS in many details" (§IX-A); "OKVIS is another" ... "optimization-based" ... "sliding-window algorithm" (§IX-A); "For pure VIO, both VINS-Mono and OKVIS have similar" ... "accuracy" (§IX-A) | none (target has no page) | low | Only experimental baseline for VIO; the paper's claim is similarity of pure VIO accuracy and a system-level advantage. |
| ORB-SLAM-VI (Mur-Artal and Tardos, ref [17], arXiv 1610.05949; no registered paper id) | "In contrast to [17], which simultaneously estimates" ... "gyroscope and accelerometer" ... "bias during the initialization phase" (§V); "it is reported that the time required for" ... "scale convergence can be longer than 10 seconds" (§II) | none (target has no page; cross-method comparison of initialisers only) | low | The 10 s figure is attributed in the text to a report ("it is reported"); not measured in this paper. |
| murartal2015-orb-slam | "A 7 DOF [28] (position," ... "orientation, and scale) pose graph optimization is followed" ... "loop detection." (§II, paraphrase of the ORB-SLAM description) and "we do not need to rely on" ... "rotation-invariant features, such as the ORB feature used in" ... "ORB SLAM" (§VII-A) | none (no Atlas page; the contrast is about the pose-graph DOF and descriptor choice, not a supersession) | low | VINS-Mono chooses 4-DOF graph and BRIEF; not a generalisation of ORB-SLAM (Rule A does not apply; the problem classes differ by the IMU). Both are monocular systems; if pages exist later, compared_with could be considered with a caution. |
| tightly-coupled earlier works [7]-[10] (Shen et al. ICRA 2015; Yang and Shen T-ASE 2017; Qin and Shen IROS 2017; Li et al. ISMAR 2017, per the cited list) | "VINS-Mono combines and improves the our previous works" ... "on monocular visual-inertial fusion" [7]-[10] (§I) | none (self-citation lineage; targets have no registered ids or pages) | medium | The paper's own authors' lineage: [7],[8] the tightly-coupled optimisation, [9] the initialisation, [10] the mobile port (§I). |
| forster2014-svo | SVO listed as a monocular approach ("include PTAM [1], SVO [2], LSD-SLAM [3], DSO [5], and" ... "ORB-SLAM [4]", §II) and as the base of the re-initialisation method [27] ("a re-initialization and" ... "failure recovery algorithm based on SVO [2] was proposed", §II) | none (Rule B / data-flow: vision-only systems are not compared in the paper) | high | No positioning claim against SVO itself. |
| lucas1981-lucas-kanade, shi-tomasi1994-features, calonder2010-brief, fischler1981-ransac, nister2004-five-point, lepetit2009-epnp, triggs2000-bundle-adjustment | Used as components: KLT tracking [29], corner detection [30], BRIEF [40], RANSAC with a fundamental matrix [31], five-point [33], PnP [35], bundle adjustment [36] (§IV-A, §V-A, §VII) | none (data-flow: components, not conceived-building-on lineage) | high | See Connections. EPnP is not named: the text says "a perspective-n-point (PnP) method [35]" and ref [35] is Lepetit, Moreno-Noguer and Fua, EPnP. |

# Connections

- Builds on: [lucas1981-lucas-kanade (KLT tracker, §IV-A), shi-tomasi1994-features (corner detector, §IV-A), fischler1981-ransac (not cited by the paper; RANSAC with a fundamental-matrix model is cited only to [31], Hartley and Zisserman), nister2004-five-point (initialisation, §V-A), lepetit2009-epnp (PnP, §V-A, §VII-B), triggs2000-bundle-adjustment (full BA in initialisation, ref [36]), calonder2010-brief (loop-detection descriptors, §VII-A)]. Also cited without registered ids: Galvez-Lopez and Tardos DBoW2 [6], Lupton and Sukkarieh [22], Forster et al. on-manifold pre-integration [23], Shen et al. [7], Yang and Shen [8], Qin and Shen [9], Leutenegger et al. OKVIS [16], Mur-Artal and Tardos [17], Sibley et al. sliding window filter [39], Huber [37].
- Enables: ?  The paper states no downstream work (note's inference: none claimed; later systems that build on it are not described here).
- Refutes / supersedes: none stated. The paper does not claim to replace OKVIS or the earlier authors' works; it says it "combines and improves" its own earlier works (§I).

# Atlas update plan

## NEW: vins-mono
Type: algorithm
Category: SLAM / visual-inertial odometry (the wave-9 batch decides the exact domain value; current algorithm domains on disk are calibration, detection, features, geometry, segmentation, stitching, targets)
Primary source: this paper (qin2018-vins-mono)
Page criterion: a method paper with a complete algorithm (initialisation, tightly-coupled sliding-window VIO with marginalisation, relocalisation, 4-DOF pose graph), 29 numbered equations and quantitative results, so an algorithm page is warranted. Whether a visual-inertial / SLAM survey concept page is warranted is a batch-level decision (survey concept requires at least 3 methods with notes).
- Goal: metric 6-DOF pose, velocity, biases, extrinsics and a globally consistent trajectory from a monocular camera and an IMU, with on-the-fly initialisation (§I, §V).
- Algorithm: five modules of Fig. 2 (§III); pre-integration Eq. 5-13; initialisation Eq. 14-20 and Algorithm 1; sliding-window cost Eq. 22-25; marginalisation (§VI-D, Fig. 7); relocalisation cost Eq. 26; 4-DOF graph Eq. 27-29.
- Implementation: parameters (all as stated): 100-300 features per image with minimum pixel separation (§IV-A); keyframe by average parallax or tracking quality (§IV-A); initialiser needs more than 30 tracked features and more than 20 rotation-compensated pixels of parallax (§V-A); 500 extra BRIEF corners for DBoW2 (§VII-A); keyframe database size 2000 for the campus run (§IX-C.2); Table I timings.
- Remarks: failure and recovery (§VI-G), observability warning (§X), the first-order pre-integration trade-off with OKVIS (§IX-A), local accuracy gap to Tango (§IX-E). Keep implementation pointers out of Remarks (project convention).
- Relations (proposals only, not auto-committed): none proposed from this paper; no confirmed counterpart pages. Revisit once pages for msckf, ORB-SLAM and OKVIS-type methods exist.
- References: this paper; lucas1981-lucas-kanade; shi-tomasi1994-features; nister2004-five-point; lepetit2009-epnp; triggs2000-bundle-adjustment; calonder2010-brief; mourikis2007-msckf.

## UPDATE: bundle-adjustment
Section: Where it appears
- Add a bullet: VINS-Mono runs a full visual-inertial BA over a sliding window (state in Eq. 21, cost in Eq. 22) with a marginalisation prior from the Schur complement (§VI-D) and uses a vision-only full BA in initialisation (§V-A). Link only after the `vins-mono` page exists.

## UPDATE: pose-estimation
Section: Where it appears (optional)
- Initialisation uses five-point relative pose, triangulation and PnP (§V-A); relocalisation uses a 3D-2D PnP RANSAC check (§VII-B). Link only after the page exists.

## UPDATE: feature-matching
Section: Where it appears (optional)
- BRIEF descriptor matching between the sliding window and a loop-closure candidate, followed by 2D-2D fundamental-matrix RANSAC and 3D-2D PnP RANSAC outlier rejection (§VII-B, Fig. 10).

## UPDATE: lucas-kanade
Section: Where it appears (optional)
- KLT sparse optical flow is the tracking front-end (§IV-A, ref [29]); no equation from this paper concerns KLT itself.

Not proposed: a separate concept page for IMU pre-integration (only one primary source here, the Forster et al. on-manifold paper [23] has no registered id; source-diversity rule needs 3 sources) and no concept page for 4-DOF pose graphs (single source).

# Provenance

Equation numbers are those of the cached arXiv v1 text and were read from the ar5iv LaTeX (`docs/papers/.cache/qin2018-vins-mono.html`); the PDF page for Eq. 27-29 (p. 11) was checked visually against the ar5iv text.

- Eq. 1-2 (IMU measurement and bias random walk): §IV-B.
- Eq. 3-4 (world-frame propagation, Omega and skew matrix): §IV-B. Eq. 5-6 (pre-integration terms alpha, beta, gamma): §IV-B. Eq. 7 (Euler propagation of means): §IV-B.
- Eq. 8 (quaternion error), Eq. 9 (linearised error dynamics F_t, G_t), Eq. 10 (covariance), Eq. 11 (Jacobian), Eq. 12 (first-order bias correction), Eq. 13 (measurement model): §IV-B.
- Eq. 14 (camera to body pose with scale s): §V-A. Eq. 15 (gyroscope bias): §V-B.1. Eq. 16-20 (X_I, alpha and beta in c0 frame, linear model, H, least squares): §V-B.2. Algorithm 1 and gravity parameterisation: §V-B.3, Fig. 5.
- Eq. 21 (state vector), Eq. 22 (cost), Eq. 23 (Huber rho): §VI-A. Eq. 24 (IMU residual): §VI-B. Eq. 25 (unit-sphere visual residual): §VI-C, Fig. 6.
- Eq. 26 (cost with loop term L): §VII-C. Eq. 27 (sequential edge), Eq. 28 (4-DOF edge residual), Eq. 29 (pose-graph cost): §VIII-A, §VIII-B.
- Constants: 100-300 features, minimum separation in pixels (value not stated), §IV-A; more than 30 tracked features, more than 20 rotation-compensated pixels, §V-A; g approx 9.81 m/s^2, Fig. 5 caption; 500 extra corners, BRIEF, §VII-A; motion-only BA about 5 ms versus "more than 50ms" for the full VIO, §VI-E; about 30 Hz camera-rate, §VI-E; 100 Hz on-board estimates, §IX-D; EuRoC: 20 FPS images, 200 Hz IMU (ADIS16448), §IX-A; first 100 outputs discarded and next 150 used for alignment, §IX-A; indoor camera 20 Hz and IMU 100 Hz, §IX-B; mixed run more than 700 m and about ten minutes, final drift [13.80, -5.26, 7.23] m for OKVIS, [-5.47, 2.76, -0.29] m (0.88 percent of trajectory) for VINS-Mono without loop closure, 2.36 percent for OKVIS, [-0.032, 0.09, -0.07] m with loop correction, §IX-C.1; campus run 5.62 km, 1 h 34 min, 25 Hz images, 200 Hz IMU, keyframe database 2000, i7-4790 at 3.60 GHz, §IX-C.2; MAV figure-eight 61.97 m, final drift [0.08, 0.09, 0.13] m (0.29 percent), 190-degree fisheye, 752 x 480, i7-5500U at 3.00 GHz, §IX-D (the Fig. 22 caption gives the final drift as 0.18 m); iPhone 7 Plus, 30 Hz at 640 x 480, IMU 100 Hz, about 264 m, §IX-E; handheld outdoor trajectory 2.5 km, Fig. 1 caption.
- Table I (timing, campus run, §IX-C.2): thread 1: feature detector 15 ms at 25 Hz; KLT tracker 5 ms at 25 Hz; thread 2: window optimisation 50 ms at 10 Hz; thread 3: loop detection 100 ms and pose graph optimisation 130 ms (no rate given). Read from the PDF table.
- Quotes were taken from the two-column `.txt`; only fragments that sit on one `.txt` line are quoted verbatim.
- Cache check: the PDF (17 pages) and ar5iv HTML are the arXiv v1; no missing pages seen; the `.txt` interleaves the two columns and garbles Eq. 3-13, so equations were read from the ar5iv LaTeX.
