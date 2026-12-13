---
paper_id: davison2007-monoslam
title: "MonoSLAM: Real-Time Single Camera SLAM"
authors: ["A. J. Davison", "I. D. Reid", "N. D. Molton", "O. Stasse"]
year: 2007
url: https://www.doc.ic.ac.uk/~ajd/Publications/davison_etal_pami2007.pdf
created: 2026-12-13
relevant_atlas_pages: [shi-tomasi-corner-detector, pose-estimation, bundle-adjustment, feature-matching, epipolar-geometry, camera-distortion-models, homography, lucas-kanade]
---

# Setting

Real-time estimation of the 3D trajectory of a single freely moving, calibrated camera through a previously unknown, rigid, static scene, together with a sparse map of point landmarks (Abstract; §1; §3.1). Inputs: a monochrome image stream at 30 Hz (320 x 240 in the reported calibration; §3.2, §3.5), a pre-calibrated camera model (pinhole plus one-parameter radial distortion, Eqs. 7-10), and a small known target (typically four features of known position and appearance) placed in front of the camera at start-up that fixes the world frame and the metric scale (§3.3). Outputs: at every frame, a Gaussian estimate (mean x-hat and covariance P) of the camera state (position, orientation quaternion, linear and angular velocity; 13 parameters) and of every mapped 3D point (§3.1, Eqs. 1-2). The paper treats localization as the main output and the sparse map as "optimized toward enabling localization" (§1). Targeted at room-sized, extended and looping motion in a restricted environment (§1, §1.1), not at large-scale exploration.

# Core idea

The standard "single, full covariance" EKF SLAM formulation is applied to a single camera (§3.1). The camera state and all landmark positions are stacked in one state vector with one joint covariance (Eq. 1); the off-diagonal blocks of P store the correlations between camera and features, which is what lets a loop closure pull many features into place at once (§3.1, §5.3). Between frames the state is predicted with a constant velocity, constant angular velocity model whose unknown accelerations are zero-mean Gaussian impulses (Eqs. 3-5, §3.4). For each mapped feature the image position is predicted (Eqs. 6-10) together with a 2 x 2 innovation covariance S_i (Eq. 11); an elliptical 3-sigma gate around the prediction defines the only image region searched, using normalized cross-correlation on an 11 x 11 patch warped through the current pose estimate as if it lay on a plane (§3.2, §3.5). "Active" measurement means features with high S_i (high expected information) are measured first, capped at 10 or 12 searches per frame (§3.5). Monocular depth is not observable from one image, so a newly detected feature is inserted as a semi-infinite 3D ray with a set of depth hypotheses spread uniformly along it (0.5 m to 5 m, 100 particles in Fig. 5); the hypotheses are Bayes-reweighted by correlation searches in subsequent frames and the feature is converted to a Gaussian 3D point when sigma_depth / depth drops below 0.3 (§3.6). The map is kept to roughly a fixed number of visible features by adding features (Shi-Tomasi operator, random 80 x 60 search box) only where too few are visible and deleting those that fail more than 50 percent of attempts (§3.7). Patch surface normals can additionally be estimated per feature in a separate two-parameter EKF using a homography-warp alignment step (§3.8, Eq. 12).

Equations (as printed, checked symbol by symbol on the rendered pages):

- Eq. 1: x-hat = (x-hat_v, y-hat_1, y-hat_2, ...)^T stacked, P = block matrix with blocks P_xx, P_xy1, P_xy2, ...; P_y1x, P_y1y1, P_y1y2, ...; etc. (p. 4).
- Eq. 2: camera state x_v = (r^W, q^WR, v^W, omega^R)^T: metric position in world frame W, orientation quaternion, velocity in W, angular velocity in the robot frame R carried by the camera; 13 parameters (p. 4).
- Eq. 3: n = (V^W, Omega^R)^T = (a^W Delta t, alpha^R Delta t)^T, impulses of velocity and angular velocity from zero-mean Gaussian acceleration a^W and angular acceleration alpha^W (p. 6). (The equation prints alpha^R Delta t in the second component; the prose above it names the angular acceleration alpha^W. Printed as such.) The covariance P_n of n is taken diagonal (uncorrelated noise in all linear and rotational components), although V^W and Omega^R could in principle be coupled (§3.4).
- Eq. 4: f_v = (r_new^W, q_new^WR, v_new^W, omega_new^R) = (r^W + (v^W + V^W) Delta t; q^WR x q((omega^R + Omega^R) Delta t); v^W + V^W; omega^R + Omega^R), where q(.) is the quaternion defined by the angle-axis vector (omega^R + Omega^R) Delta t (p. 6).
- Eq. 5: Q_v = (df_v/dn) P_n (df_v/dn)^T; the paper also states the Jacobian df_v/dx_v is needed and that these Jacobians are not presented (p. 6).
- Eq. 6: h_L^R = R^RW (y_i^W - r^W), feature position relative to the camera (p. 6).
- Eq. 7: h_i = (u, v)^T = (u0 - f k_u h_Lx^R / h_Lz^R, v0 - f k_v h_Ly^R / h_Lz^R)^T, pinhole projection (p. 6).
- Eqs. 8-10: u_d - u0 = (u - u0) / sqrt(1 + 2 K1 r^2); v_d - v0 = (v - v0) / sqrt(1 + 2 K1 r^2); r = sqrt((u - u0)^2 + (v - v0)^2); one-parameter radial model chosen, per the paper, because to a good approximation it is invertible [44] (p. 7).
- Eq. 11: S_i = (du_di/dx_v) P_xx (du_di/dx_v)^T + (du_di/dx_v) P_xyi (du_di/dy_i)^T + (du_di/dy_i) P_yix (du_di/dx_v)^T + (du_di/dy_i) P_yiyi (du_di/dy_i)^T + R; R diagonal, magnitude set by image resolution (p. 7).
- Unnumbered (§3.6, p. 7): partially initialized feature y_pi = (r_i^W, h-hat_i^W)^T, ray origin and unit direction; depth hypothesis lambda gives y_lambda,i = r_i^W + lambda h-hat_i^W (p. 8).
- Eq. 12: H = C R [n^T x_p I - t n^T] C^-1, the homography between the patch appearance in two views; C calibration matrix, R and t camera motion, n surface normal, x_p image projection of the patch centre (p. 10).

# Claimed contributions

- C1: first successful application of the robotics SLAM methodology to the pure-vision domain of a single uncontrolled camera, "achieving real time but drift-free performance inaccessible" to Structure from Motion approaches (Abstract); §1.1: "Our key contribution is to show that it is indeed possible to" achieve real-time localization and mapping with a single freely moving camera as the only data source.
- C2: Active approach to mapping and measurement: "an active, guided approach to" feature mapping and measurement giving real-time efficiency (Abstract; §1.1; §3.5).
- C3: A general motion model for smooth camera movement, capturing the dynamical prior information inherent in a continuous video stream (Abstract; §1.1; §3.4).
- C4: A top-down solution to monocular feature initialization (the depth-hypothesis ray, §3.6) and an estimator of feature orientation (§3.8) (Abstract: solutions for monocular feature initialization and feature orientation estimation; §1.1).
- C5: Runs at 30 Hz on standard PC and camera hardware (Abstract; §6.2, 19 ms of the 33 ms frame budget).
- C6: New demonstrations: live augmented reality with a hand-held camera (§4) and on-board SLAM for the HRP-2 humanoid (§5); §4 states "Our approach here is the first which can" achieve "convincing real time and drift-free AR" as the camera moves through a scene it observes for the first time.

# Assumptions

1. Rigid, static scene; each landmark is a stationary, well-localized 3D point (§3.1). Hard; moving or non-point structures are handled only by feature deletion (§3.7).
2. Calibrated camera with a known radial distortion model (Eqs. 7-10, §3.5). Hard.
3. A known initialization target (typically four features with known 3D positions, measured appearance, and zero uncertainty) in view at start-up, with the initial camera pose known to within a few degrees and centimeters (§3.3). Hard for start-up; it fixes metric scale. For HRP-2 a mixture of natural and artificial features at measured positions on a far wall replaced the target (§5.1).
4. Smooth motion: the constant-velocity / constant-angular-velocity model with zero-mean Gaussian acceleration noise; the paper says the algorithm cannot cope with very sudden, jerky movement (§4). Soft up to the chosen P_n, then degrades.
5. Each landmark lies on a locally planar surface; the normal is initially assumed parallel to the feature-to-camera vector at initialization (§3.2). Soft (the paper says it is a great deal better than assuming the patch appearance does not change at all).
6. Probability distribution over all map parameters is a single multivariate Gaussian (§3.1); linearization via Jacobians (Eqs. 5, 11). Soft but unquantified in the paper.
7. During the few frames of feature initialization, measurements inform only the depth coordinate and not the ray parameters (§3.6). Soft; stated to be a good approximation because depth uncertainty is much larger than direction uncertainty.
8. Features are not re-templated: saved patches are never updated, because updated templates tend to drift gradually from their initial positions (§3.2). Hard design choice for repeatability.
9. Monochrome images, wide-angle camera (fov near 100 degrees; about 90 degrees for HRP-2) with shutter/gain set to suppress motion blur (§3.2, §3.5, §4, §5.1).
10. Feature-normal estimates are assumed only weakly correlated with camera and feature positions, so they are kept out of the main state in a separate two-parameter EKF per feature (§3.8). Soft simplifying approximation.

# Failure regime

- Number of features: the covariance is O(N^2) in memory and the algorithm O(N^2) in compute; real-time operation is bounded to around 100 features in the 30 Hz implementation (§3.1). The paper says it is unproven whether FastSLAM-type methods coping with many more features could give such good repeatable localization results (§3.1).
- Motion along the optic axis: most experiments involved mostly sideways camera motion, and the initialization approach "would perform more poorly with motions along the optic" axis "where little parallax is measured" (§3.6).
- No features in view: situations where no useful features are found in the field of view (camera facing a blank wall or ceiling) "cannot be coped with", although tracking survives periods with as few as two or three visible features, with growing uncertainty (§4).
- Lost camera: the paper does not claim active search is sensible if the camera were to become lost; "a different process would be needed to" relocalize under very high uncertainty (§3.5).
- Mismatches: clutter-induced mismatches due to appearance similarity "can potentially lead to catastrophic failure"; the paper says they are extremely rare during periods of good tracking, owing to large templates and tiny search regions (typically 15-20 pixels across) (§3.7).
- Very sudden, jerky motion (§4); fast motion handled only up to what P_n (10 m s^-2 linear, 6 rad s^-2 angular sd) and 30 Hz capture allow (§4; §7 suggests faster cameras as future work).
- Normal estimation works only for large, well-textured patches; simple corner-like patches constrain the warp badly (§3.8).
- Viewpoint change: a feature is only predicted measurable if the camera has not translated too far from the viewpoint where it was initialized, since correlation would be expected to fail; a full range of rotation can be handled (§3.7).
- Scale of environment: demonstrated indoors in room-sized domains (§1.1); large environments are listed as future work needing a submapping strategy (§7).
- Residual bias after loops: in the ground-truth experiment some coordinates (the 0.93 mean x at the second way-point) display consistent errors larger than the jitter level, which persist during loops although reducing by around 1 cm per loop (paraphrase, §6.1).

# Numerical sensitivity

- The EKF needs the Jacobians df_v/dx_v, df_v/dn (Eq. 5) and the projection Jacobians (Eq. 11); the paper states "Jacobian calculations are complicated but a tractable matter of" differentiation and does not give them (§3.4, §3.5).
- Noise settings set the smoothness/agility trade-off: small P_n suits very smooth motion but cannot cope with sudden movement; large P_n copes with rapid acceleration but "a lot of good measurements must be" made at each time step to constrain estimates (§3.4).
- Gate size: elliptical search window at 3 sigma of S_i (§3.5).
- Depth hypotheses are uniform in depth over 0.5 m to 5 m; the paper (§3.6) reports that Sola et al. distribute Gaussians uniform in inverse depth, which "appears to be a more efficient use of multiple samples" (the line reads "a more efficient use of multiple samples"), and that Montiel et al. showed an inverse-depth reparametrization "permits even more straightforward and efficient" initialization within the standard EKF framework. Measurements of a partially initialized feature do not refine the camera estimate until the feature is fully initialized; the paper notes Sola et al.'s technique lets new features affect camera localization immediately (§3.6).
- Features that have just crossed the 0.3 depth-ratio threshold "typically retain large depth" uncertainty (§3.6).
- Quaternion update uses the angle-axis vector (omega^R + Omega^R) Delta t (Eq. 4); the paper does not discuss quaternion normalization or filter consistency (note's inference: nothing is stated either way, so no claim is made).
- Radial model parameter K1 = 6 x 10^-6 for 320 x 240 capture, f k_u = f k_v = 195 pixels, (u0, v0) = (162, 125) (§3.5, text following Eq. 10); feature matching is performed on the raw, distorted wide-angle images rather than undistorting them first (§3.5).
- Preference for wide field of view over angular resolution: accuracy is significantly improved by trading per-pixel angular resolution for increased field of view (§3.5, citing [6]).

# Applicability

- Use when (as stated by the paper): a single camera, hard real-time at high frame rate, repeatable drift-free localization in a restricted volume with looping motion, e.g. hand-held AR, a humanoid robot working in one room (§1, §4, §5).
- Don't use when: the camera may become lost with no relocalization (§3.5); large-scale maps (O(N^2), about 100 features; §3.1, §7); motion primarily along the optic axis for initialization (§3.6); featureless views (§4); highly dynamic or jerky motion (§4).
- Compared against (paper's own discussion): offline Structure from Motion with bundle adjustment (§1); frame-to-frame matching/tracking systems (Nistér et al. [39], and tracking approaches such as [4]) (§1, §2.1); SIFT-based SLAM (Sim et al. [34]; vSLAM [36]) (§2.1); invariant-feature bottom-up detection versus active search (§3.5); FastSLAM-type particle filters ([22], [42]) (§3.1). No quantitative head-to-head benchmark against any of these is reported; the only quantitative evidence is the ground-truth table (§6.1) and timing table (§6.2).

Ground-truth experiment, camera path over a marked rectangular track (§6.1, table p. 13, copied from the rendered page; units metres; estimates are means over several looped revisits, +/- is the sample standard deviation):

| Ground truth x | y | z | Estimated x | y | z |
|---|---|---|---|---|---|
| 0.00 | 0.00 | -0.62 | 0.00 +/- 0.01 | 0.01 +/- 0.01 | 0.64 +/- 0.01 |
| -1.00 | 0.00 | -0.62 | -0.93 +/- 0.03 | 0.06 +/- 0.02 | 0.63 +/- 0.02 |
| -1.00 | 0.50 | -0.62 | -0.98 +/- 0.03 | 0.46 +/- 0.02 | 0.66 +/- 0.02 |
| 0.00 | 0.50 | -0.62 | 0.01 +/- 0.01 | 0.47 +/- 0.02 | 0.64 +/- 0.02 |

Printed-table oddity: ground-truth z is printed as -0.62 while the estimated z entries are printed without a minus sign (0.63 to 0.66). The paper's prose reads 0.93 mean x-value for the second way-point, whereas the table prints -0.93 and -1.00 there, so the minus signs appear to be a sign-convention matter, but the paper does not say so (note's inference; flagged with ?). The text concludes that MonoSLAM typically gives localization results "accurate to a few centimeters, with" jitter levels on the order of 1-2 cm (§6.1). Ground truth is stated accurate to "an assessed 1 cm precision" (§6.1).

Timing on a 1.6 GHz Pentium M, per frame at 30 Hz (33 ms available) (§6.2): image loading and administration 2 ms; image correlation searches 3 ms; Kalman filter update 5 ms; feature initialization search 4 ms; graphical rendering 5 ms; total 19 ms. The paper adds that doubling to 60 Hz should be possible in the very near future if the graphical rendering were simplified (§6.2).

Other reported constants: gyro (HRP-2) 3-axis at 200 Hz sampled at 30 Hz with per-element sd 0.01 rad s^-1, included as an "internal measurement" Kalman update before visual processing (§5.2); circle of radius 0.75 m, about 30 s walking time (§5.3); map management target about 12 visible reliable features with a wide-angle camera (§3.7).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| shi-tomasi-corner-detector (paper id shi-tomasi1994-features) | "using the detection operator of Shi and Tomasi" (§3.2); ""image interest operator of Shi and" Tomasi (§3.7) | feeds_into (shi-tomasi-corner-detector -> a future MonoSLAM page) | low | Used as a named internal component for finding salient patches, so Rule C's named-internal-component shape fits, chronology 1994 <= 2007 holds; but MonoSLAM is not conceived building on Shi-Tomasi's idea beyond using the operator. Orchestrator to decide; omit if judged mere use. Authored on the Shi-Tomasi page (forward edge) only. |
| Harris and Pike DROID [8] (no paper id in index.yaml) | "is perhaps the grandfather of our research and was far" ahead of its time; criticised for "treatment of the locations of each of" the mapped features as uncoupled estimation problems, "neglecting the strong correlations introduced by" common camera motion (§2) | none (no page, no paper id) | n/a | Cite by reference number only. |
| Smith et al. [11]; Moutarlier and Chatila [12] (no ids) | "proposed taking account of all correlations" in a single state vector and covariance matrix updated by the EKF (§2); §3.1: "as in [11]" the key concept is a probabilistic feature-based map | none (no page, no paper id) | n/a | Intellectual foundation of the filter formulation; stated as the source of the probabilistic map concept. |
| Davison and Murray [18], [27], [28] (no ids) | "the direct ancestor of the approach in the current" paper (§2.1) | none (no page) | n/a | Earlier active-stereo SLAM by overlapping authors. |
| Structure from Motion with bundle adjustment (concept bundle-adjustment) | SFM systems are fundamentally offline and do not scale to consistent localization over arbitrarily long sequences in real time (paraphrase, §1) | none (Rule B: positioning against a method class, not a peer of a distinct page) | n/a | The paper does not cite Triggs et al.; do not add an edge from this paper alone. |
| Nistér et al. [39] (no id) | a real-time system based on standard SFM frame-to-frame matching, with no ability to "rerecognize features after periods of neglect" (§2.1) | none (no page / id) | n/a | Paper-stated limitation of a competing real-time system. |
| Sola et al. [46]; Montiel et al. [47]; Eade and Drummond [42] (no ids) | Sola: overlapping 3D Gaussians distributed "uniform in inverse" depth; Montiel: inverse-depth reparametrization "permits even more straightforward and efficient" initialization (§3.6) | none (no id; follow-up work noted by the paper) | n/a | Paper's own acknowledgement that the initialization idea (published first in [5]) was subsequently improved. |
| Molton et al. [49] and Baker-Matthews [50] inverse-compositional alignment (no ids); lucas-kanade | a probabilistic inverse-compositional gradient-descent image alignment step, citing [49], [50] (paraphrase, §3.8) | none | n/a | Cites the inverse-compositional variant, not the Lucas-Kanade paper itself; no stated link to the lucas-kanade page. |

# Connections

- Builds on: [shi-tomasi1994-features] (feature detection operator, §3.2, §3.7); non-indexed references Smith et al. [11] (EKF SLAM), Davison and Murray [5], [27] (active-search SLAM with 11 x 11 patch landmarks, §3.2), Harris and Pike [8] (DROID).
- Enables: none stated by the paper.
- Refutes / supersedes: none. The paper positions MonoSLAM against offline SFM and other real-time systems of its time (§1, §2.1) but supersedes no indexed paper.

# Atlas update plan

## NEW: monoslam
Type: algorithm
Category: geometry (domain), tasks: SLAM / visual odometry (note's inference: no existing page covers an online probabilistic camera-and-map estimator)
Primary source: this paper
Criterion: a clear novel method with several substantive contributions not described on any existing page (EKF full-covariance monocular SLAM, active gated search, ray-with-depth-hypotheses initialization, planar patch warping with orientation estimation). No existing page covers EKF state estimation.
- Goal: real-time recovery of a single camera's 6-DoF trajectory plus a sparse persistent point map, probabilistic and drift-free over restricted loops (Abstract; §1).
- Algorithm: state vector and covariance (Eqs. 1-2); constant-velocity motion model (Eqs. 3-5); measurement prediction and innovation covariance (Eqs. 6-11); ray initialization with depth hypotheses and 0.3 ratio switch (§3.6); map management (§3.7); optional patch normal estimation with Eq. 12 (§3.8). Keep to one compact algorithm declaration.
- Implementation: the open-source SceneLib C++ library is named in §6.3 (LGPL); per the project memory rule, algorithm pages stay about the algorithm, so cite only as the paper's own source statement if at all.
- Remarks: O(N^2) in features with about 100 features at 30 Hz; sideways-motion initialization caveat; no relocalization; the paper's own note that inverse-depth parametrization later improved initialization (§3.6); timing table (§6.2) and ground-truth table (§6.1) as the only quantitative evidence.
- Relations: no confirmed relations. Candidate (unconfirmed, low): feeds_into from shi-tomasi-corner-detector (see Stated relations).
- Prerequisites to propose: pinhole-camera-model, camera-distortion-models, pose-estimation, feature-matching (note's inference).
- Sources: primary davison2007-monoslam; references shi-tomasi1994-features.
- Sibling-note coordination: PTAM, MSCKF, LSD-SLAM, ORB-SLAM etc. are not cited by this 2007 paper (the reference list contains no such entry that the note identified), so cross-links belong in those pages, not here.

## UPDATE: shi-tomasi-corner-detector
Section: Remarks
- One bullet noting that MonoSLAM uses the Shi-Tomasi operator to pick the best candidate within an 80 x 60 pixel search box when adding landmarks (§3.7) and as the detector for salient regions (§3.2). Only if the orchestrator confirms the relation above; otherwise skip.

## UPDATE: pose-estimation
Section: Where it appears
- Optional one-line mention that MonoSLAM estimates camera pose recursively in an EKF from known-3D-point image measurements (Eqs. 6-7, 11) rather than by a single-frame PnP solve (note's inference from the paper's measurement model; the paper never mentions PnP). Low priority.

## UPDATE: bundle-adjustment
Section: Where it appears
- Optional: the paper contrasts its filter-based approach with SFM refined in a global optimization moving backward and forward through the whole sequence, called bundle adjustment (paraphrase, §1), as offline and not scaling to arbitrarily long sequences in real time. Quote and location only; no edge.

## UPDATE: camera-distortion-models
Section: Mathematical Description
- Candidate: the one-parameter, approximately invertible radial model of Eqs. 8-10 (u_d - u0 = (u - u0)/sqrt(1 + 2 K1 r^2)) as a further variant, with typical K1 = 6 x 10^-6 at 320 x 240 and f k = 195 px (§3.5). Verify against the page's existing list before adding; the paper only cites [44] for its invertibility.

# Provenance

All locators refer to the IEEE TPAMI 29(6), June 2007 author copy; equation printings were read on rendered pages 4, 6, 7, 8, 10, 13 (16 pages total); prose from docs/papers/.cache/davison2007-monoslam.txt.

- Setting: Abstract (p. 1); §1 (pp. 1-2); §3.1 Eq. 1, Eq. 2 (p. 4); §3.3 (pp. 5-6).
- Eqs. 1-2: §3.1, p. 4. Eqs. 3-5: §3.4, p. 6. Eqs. 6-7: §3.5, p. 6. Eqs. 8-10 and calibration values f k_u = f k_v = 195 px, (u0, v0) = (162, 125), K1 = 6 x 10^-6 at 320 x 240: §3.5, p. 7. Eq. 11 and gating at 3 sigma, 10-12 searches per frame: §3.5, p. 7. Eq. 12: §3.8, p. 10. y_pi ray representation: §3.6, p. 7; y_lambda,i: p. 8.
- Initialization: Fig. 4, Fig. 5 (0.5 m to 5.0 m, 100 particles), 0.3 threshold, 2-4 frames: §3.6, p. 8. Sola, Montiel, Eade and Drummond comments: §3.6, p. 8.
- Map management: 12 features, 80 x 60 box, 50 percent deletion, 15-20 pixel search regions: §3.7, p. 9. Normal estimation: §3.8, pp. 9-10 (two-parameter EKF per feature, p. 10).
- Process noise 10 m s^-2 and 6 rad s^-2: §4, p. 11. Gyro 200 Hz, sd 0.01 rad s^-1: §5.2, p. 12. Humanoid circle radius 0.75 m, about 30 seconds: §5.3, p. 12; Fig. 10, p. 13.
- Ground-truth table: §6.1, p. 13 (checked on the rendered page at 220 dpi). Timing table: §6.2, pp. 13-14. SceneLib and LGPL: §6.3, p. 14.
- Complexity O(N^2) and around 100 features: §3.1, p. 4. Failure statements: §3.5 (p. 7), §3.6 (p. 8), §3.7 (p. 9), §3.8 (p. 10), §4 (pp. 11-12).
- Short quotes (each located on a single line of the .txt): "the direct ancestor of the approach in the current" (§2.1); "is perhaps the grandfather of our research and was far" (§2); "neglecting the strong correlations introduced by" (§2); "uniform in inverse" (§3.6).

Counts: 12 numbered equations plus 2 unnumbered (ray y_pi and y_lambda,i); about 30 constants (section Applicability and Numerical sensitivity); 1 ground-truth table (12 values x 2) and 1 timing table.
