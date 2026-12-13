---
paper_id: mourikis2007-msckf
title: "A Multi-State Constraint Kalman Filter for Vision-aided Inertial Navigation"
authors: ["A. I. Mourikis", "S. I. Roumeliotis"]
year: 2007
url: https://www-users.cse.umn.edu/~stergios/papers/ICRA07-MSCKF.pdf
created: 2026-12-13
relevant_atlas_pages: [bundle-adjustment, pose-estimation, epipolar-geometry, feature-matching, sift]
---

# Setting

Real-time vision-aided inertial navigation: track the 3D pose of the IMU-affixed frame {I} with respect to a global frame {G} (the paper chooses an Earth-Centered, Earth-Fixed frame so that the Earth's rotation enters the IMU model) (§III intro). Inputs: IMU gyroscope and accelerometer measurements at high rate, and image feature tracks from a camera whose pose relative to the IMU is known (the rotation ^C_I q̄ and the origin ^I p_C of the camera frame are known (§III-C, paraphrase), §III-C). Output: the EKF estimate of IMU attitude, position, velocity and the two bias vectors, plus a covariance (§III-A, Eq. 1-2). Features are assumed static (§III-D: "a static feature"). The paper presents only a monocular camera (§V). Scope is estimator design, not feature detection: the experiment uses SIFT for extraction and matching (§IV).

# Core idea

The EKF state holds the current IMU state and a sliding history of up to N_max past camera poses (Eq. 4), but never the 3D feature positions. When a tracked feature is lost, all of its observations (one per camera pose in the window) are used at once: the feature position is first estimated by least-squares "intersection" with the camera poses held fixed (Appendix, Eq. 38), the stacked residual is linearised (Eq. 22), and it is projected onto the left nullspace of the feature-position Jacobian H_f (Eq. 23-24). The projected residual depends only on the state errors, so a standard EKF update can use it, and it expresses the constraint among all poses that saw the feature. The per-feature residuals are then stacked and compressed with a QR decomposition of H_X (Eq. 26-28) before the Kalman update (Eq. 29-31). Cost is linear in the number of features and at most cubic in the number of states (§III-F). State augmentation (Eq. 14-16) adds a camera pose to the state at every image.

Algorithm 1 (p.2) has three steps: Propagation (per IMU measurement), Image registration (augment state and covariance; start image processing), Update (when the feature measurements of an image become available, EKF update).

State and error-state definitions (all §III-A):

- IMU state (Eq. 1): X_IMU = [ ^I_G q̄^T, b_g^T, ^G v_I^T, b_a^T, ^G p_I^T ]^T. ^I_G q̄ is the unit quaternion describing rotation from {G} to {I}; ^G p_I, ^G v_I are IMU position and velocity in {G}; b_g, b_a are 3x1 gyroscope and accelerometer biases, modelled as random walks driven by white Gaussian n_wg, n_wa.
- IMU error state (Eq. 2): X~_IMU = [ δθ_I^T, b~_g^T, ^G v~_I^T, b~_a^T, ^G p~_I^T ]^T, 15-dimensional (P_II is the 15 x 15 covariance matrix of the evolving IMU state, §III-B.2 (paraphrase)).
- Additive error x~ = x - x^ for position, velocity and biases; for the quaternion the error is multiplicative: q̄ = δq̄ ⊗ q̂̄ (§III-A), with the small-angle form δq̄ ≃ [ ½ δθ^T  1 ]^T (Eq. 3). The vector part comes first and the scalar part last in Eq. 3 (the paper does not name the quaternion convention beyond citing [19]; note's inference: scalar-last, left-multiplied error).
- Full state with N camera poses (Eq. 4): X^_k = [ X^_IMU_k^T, ^{C_1}_G q̂^T, ^G p̂_{C_1}^T, ..., ^{C_N}_G q̂^T, ^G p̂_{C_N}^T ]^T. Error state (Eq. 5): X~_k = [ X~_IMU_k^T, δθ_{C_1}^T, ^G p~_{C_1}^T, ..., δθ_{C_N}^T, ^G p~_{C_N}^T ]^T. Dimension ξ = 6N + 15 (§III-E, after Eq. 31).

Propagation (§III-B):

- Continuous model (Eq. 6): ^I_G q̄˙ = ½ Ω(ω(t)) ^I_G q̄, b˙_g = n_wg, ^G v˙_I = ^G a, b˙_a = n_wa, ^G p˙_I = ^G v_I; Ω(ω) = [ -⌊ω×⌋  ω ; -ω^T  0 ], ⌊ω×⌋ the skew-symmetric matrix.
- Measurements: ω_m = ω + C(^I_G q̄) ω_G + b_g + n_g (Eq. 7); a_m = C(^I_G q̄)( ^G a - ^G g + 2⌊ω_G×⌋ ^G v_I + ⌊ω_G×⌋² ^G p_I ) + b_a + n_a (Eq. 8). ω_G is the Earth rotation rate; the accelerometer includes gravity ^G g.
- Estimate propagation (Eq. 9): ^I_G q̂˙ = ½ Ω(ω^) ^I_G q̂, b^˙_g = 0, ^G v^˙_I = C_q̂^T â - 2⌊ω_G×⌋ ^G v̂_I - ⌊ω_G×⌋² ^G p̂_I + ^G g, b^˙_a = 0, ^G p^˙_I = ^G v̂_I; with C_q̂ = C(^I_G q̂), â = a_m - b̂_a, ω^ = ω_m - b̂_g - C_q̂ ω_G.
- Linearised error model (Eq. 10): X~˙_IMU = F X~_IMU + G n_IMU, n_IMU = [n_g^T n_wg^T n_a^T n_wa^T]^T (12-dimensional), covariance Q_IMU computed off-line during sensor calibration (paraphrase). F (15x15, block rows/cols ordered as Eq. 2): row 1 = [ -⌊ω^×⌋, -I_3, 0, 0, 0 ]; row 2 = 0; row 3 = [ -C_q̂^T ⌊â×⌋, 0, -2⌊ω_G×⌋, -C_q̂^T, -⌊ω_G×⌋² ]; row 4 = 0; row 5 = [ 0, 0, I_3, 0, 0 ]. G (15x12): row 1 = [ -I_3, 0, 0, 0 ]; row 2 = [ 0, I_3, 0, 0 ]; row 3 = [ 0, 0, -C_q̂^T, 0 ]; row 4 = [ 0, 0, 0, I_3 ]; row 5 = 0. (note's derivation: the δθ entry of row 1 neglects the Earth-rate term from C_q̂ ω_G in ω^; a full linearisation gives -⌊(ω^ + C_q̂ ω_G)×⌋, a difference of Earth-rotation-rate size.)
- Discrete implementation (§III-B.2): the IMU state estimate is propagated with 5th-order Runge-Kutta integration of Eq. 9 for each IMU sample (period T). Covariance partition (Eq. 11): P_{k|k} = [ P_II  P_IC ; P_IC^T  P_CC ] with P_II 15x15, P_CC 6N x 6N, P_IC the correlation. Propagated covariance (Eq. above 12): P_{k+1|k} = [ P_II_{k+1|k}, Φ(t_k+T, t_k) P_IC ; P_IC^T Φ^T, P_CC ]. P_II is obtained by numerical integration of the Lyapunov equation (Eq. 12) P˙_II = F P_II + P_II F^T + G Q_IMU G^T over (t_k, t_k+T); Φ by numerical integration of Φ˙(t_k+τ, t_k) = F Φ(t_k+τ, t_k), τ in [0, T], Φ(t_k, t_k) = I_15 (Eq. 13).

State augmentation (§III-C):

- Camera pose from IMU pose (Eq. 14): ^C_G q̂ = ^C_I q̄ ⊗ ^I_G q̂, ^G p̂_C = ^G p̂_I + C_q̂^T ^I p_C.
- Covariance augmentation (Eq. 15): P_{k|k} <- [ I_{6N+15} ; J ] P_{k|k} [ I_{6N+15} ; J ]^T.
- Jacobian (Eq. 16), 6 x (6N+15): J = [ C(^C_I q̄), 0_{3x9}, 0_{3x3}, 0_{3x6N} ; ⌊C_q̂^T ^I p_C ×⌋, 0_{3x9}, I_3, 0_{3x6N} ]. First block row is the attitude of the new camera pose, second the position; the column blocks are (δθ_I | b~_g, v~, b~_a | p~_I | old camera poses).
- Consistency check (note's derivation): under q̄ = δq̄ ⊗ q̂̄ with C(δq̄) ≃ I - ⌊δθ×⌋ (the convention that reproduces F row 3, -C_q̂^T⌊â×⌋), perturbing Eq. 14 gives ^G p~_C = ^G p~_I - C_q̂^T⌊^I p_C×⌋ δθ_I, so the lower-left block of J should be -C_q̂^T⌊^I p_C×⌋, not the printed ⌊C_q̂^T ^I p_C×⌋; re-derive before reproducing Eq. 16 (the attitude row C(^C_I q̄) is consistent).

Measurement model (§III-D, one feature f_j observed from camera poses (^{C_i}_G q̄, ^G p_{C_i}), i in S_j, M_j observations):

- Observation (Eq. 18): z_i^(j) = (1 / ^{C_i}Z_j) [ ^{C_i}X_j ; ^{C_i}Y_j ] + n_i^(j), n_i^(j) a 2x1 image noise vector with R_i^(j) = σ_im² I_2. The paper writes the observation as a normalised-plane projection and does not mention intrinsics in the text (note's inference: calibrated normalised coordinates).
- Feature in camera frame (Eq. 19): ^{C_i}p_{f_j} = [ ^{C_i}X_j ; ^{C_i}Y_j ; ^{C_i}Z_j ] = C(^{C_i}_G q̄)( ^G p_{f_j} - ^G p_{C_i} ).
- Residual (Eq. 20): r_i^(j) = z_i^(j) - ẑ_i^(j), ẑ_i^(j) = (1 / ^{C_i}Ẑ_j) [ ^{C_i}X̂_j ; ^{C_i}Ŷ_j ], with [ ^{C_i}X̂_j ; ^{C_i}Ŷ_j ; ^{C_i}Ẑ_j ] = C(^{C_i}_G q̂)( ^G p̂_{f_j} - ^G p̂_{C_i} ).
- Linearisation (Eq. 21): r_i^(j) ≃ H_{X_i}^(j) X~ + H_{f_i}^(j) ^G p~_{f_j} + n_i^(j). The Jacobian expressions are not given in the paper: the paper defers the exact Jacobian values to reference [21] (the technical report).
- Stacked (Eq. 22): r^(j) ≃ H_X^(j) X~ + H_f^(j) ^G p~_{f_j} + n^(j), with R^(j) = σ_im² I_{2M_j}.
- Because the feature estimate comes from the state estimate, ^G p~_{f_j} is correlated with X~, so Eq. 22 is not of the form r = H X~ + noise (Eq. 17). Fix: A = unitary matrix whose columns are a basis of the left nullspace of H_f; r_o^(j) = A^T (z^(j) - ẑ^(j)) ≃ A^T H_X^(j) X~ + A^T n^(j) (Eq. 23) = H_o^(j) X~ + n_o^(j) (Eq. 24).
- H_f^(j) is 2M_j x 3 with full column rank, so its left nullspace has dimension 2M_j - 3 and r_o^(j) has dimension 2M_j - 3 (§III-D). Noise: E{n_o n_o^T} = σ_im² A^T A = σ_im² I_{2M_j-3}. A is never formed explicitly; the projection of r and H_X^(j) on the nullspace is computed with Givens rotations in O(M_j²) operations.
- Alternative the paper rejects: the M_j(M_j - 1)/2 pairwise epipolar constraints, which (paraphrase) correspond to only 2M_j - 3 independent constraints and are statistically correlated; the authors report (paraphrase) that linearising the epipolar constraints gives a significantly more complex implementation and inferior results (§III-D, end).

EKF update (§III-E):

- Triggers: (1) a feature tracked over a number of images is no longer detected, so all its measurements are processed; (2) a new image is recorded and the state window is full (N_max reached), so at least one old pose must be removed. Policy: choose N_max/3 poses evenly spaced in time starting from the second-oldest; use all feature observations at those poses in an EKF update, then discard them; the oldest pose is always kept because constraints from poses further back typically correspond to larger baseline.
- Stack r_o^(j), H_o^(j) over L features: r_o = H_X X~ + n_o (Eq. 25), R_o = σ_im² I_d, d = Σ_{j=1}^{L} (2M_j - 3). Example: 10 features each seen in 10 poses give d = 170.
- QR of H_X, attributed by the paper to [9] Bayard and Brugarolas (Eq. 26-27 preamble): H_X = [Q_1 Q_2] [ T_H ; 0 ], Q_1, Q_2 unitary with columns spanning range and nullspace of H_X, T_H upper triangular. Eq. 26: r_o = [Q_1 Q_2][T_H; 0] X~ + n_o; Eq. 27: [Q_1^T r_o ; Q_2^T r_o] = [T_H; 0] X~ + [Q_1^T n_o ; Q_2^T n_o]. Q_2^T r_o is pure noise and is discarded.
- Reduced residual (Eq. 28): r_n = Q_1^T r_o = T_H X~ + n_n, with R_n = Q_1^T R_o Q_1 = σ_im² I_r, r = number of columns of Q_1.
- Gain (Eq. 29): K = P T_H^T ( T_H P T_H^T + R_n )^{-1}. Correction (Eq. 30): ΔX = K r_n. Covariance (Eq. 31): P_{k+1|k+1} = (I_ξ - K T_H) P_{k+1|k} (I_ξ - K T_H)^T + K R_n K^T, ξ = 6N + 15.
- Cost: r_n and T_H via Givens rotations in O(r² d) without forming Q_1; Eq. 31 is O(ξ³); update cost max(O(r² d), O(ξ³)). Without the projection the Kalman gain would cost O(d³); typically d is much larger than ξ and r (§III-E).
- The paper does not describe how the correction ΔX is applied to the quaternion components (e.g. the update of q̂ from δθ); this is `?`, not stated.

Feature position initialisation (Appendix):

- Intersection [28] with an inverse-depth parametrisation [25]. With {C_n} the camera frame at first observation, Eq. 32: ^{C_i}p_{f_j} = C(^{C_i}_{C_n} q̄) ^{C_n}p_{f_j} + ^{C_i}p_{C_n}, i in S_j; rewritten (Eq. 33-35) as ^{C_n}Z_j ( C(^{C_i}_{C_n} q̄) [α_j ; β_j ; 1] + ρ_j ^{C_i}p_{C_n} ) = ^{C_n}Z_j [h_i1 ; h_i2 ; h_i3](α_j, β_j, ρ_j).
- Eq. 36 as printed: α_j = ^{C_n}X_j / ^{C_n}Z_j, β_j = ^{C_1}Y_j / ^{C_n}Z_j, ρ_j = 1 / ^{C_n}Z_j. The printed numerator of β_j carries the frame label C_1 where Eq. 33 and the definition of C_n suggest C_n (note's inference: a typesetting inconsistency in the paper; read on the rendered PDF page 7).
- Measurement as function of (α, β, ρ) (Eq. 37): z_i^(j) = (1 / h_i3) [h_i1 ; h_i2] + n_i^(j). Gauss-Newton least squares gives (α̂_j, β̂_j, ρ̂_j); the global position is (Eq. 38) ^G p̂_{f_j} = (1/ρ̂_j) C^T(^{C_n}_G q̂) [α̂_j ; β̂_j ; 1] + ^G p̂_{C_n}.
- During this minimisation the camera pose estimates are treated as known constants and their covariance is ignored (Appendix, paraphrase); the paper states that to first order this does not affect the measurement residual of Eq. 23, so (paraphrase) no significant degradation of performance results.

# Claimed contributions

The paper has no enumerated contribution list; its claims are in the abstract and introduction.

- C1: A measurement model for the geometric constraints that arise when a static feature is seen from multiple camera poses, without the 3D feature position in the EKF state: "The primary contribution of this work is the" derivation of such a model (abstract; §I, paraphrase of the sentence beginning "contribution of our work is a measurement model that").
- C2: The model is optimal, up to linearization errors (abstract; §III-D, p.4, paraphrase).
- C3: Computational complexity "only linear in the number of features" (abstract, §I, §III-F); cost at most cubic in the number of states (§III-F).
- C4: High-precision real-time pose estimation in large-scale real-world environments (abstract), demonstrated on a 3.2 km car trajectory with a 0.31% final position error and no loop closure (§IV).
- C5: Robustness to linearisation inaccuracies via inverse-depth feature parametrisation and delayed linearisation (§III-F).

# Assumptions

1. The camera-to-IMU transform (^C_I q̄, ^I p_C) is known (hard: it enters J, Eq. 14-16; no online estimate in this paper) (§III-C).
2. Observed features are static (hard: the constraint of Eq. 24 assumes one fixed 3D point) (§III-D). Moving objects are handled by a Mahalanobis-distance outlier test, not by the model (§IV).
3. Image feature noise is white, independent across images, with isotropic variance σ_im² (R = σ_im² I; §III-D: "the feature observations in different images are independent"). The value of σ_im is not given in the text (`?`).
4. IMU noise is zero-mean white Gaussian with covariance Q_IMU known from off-line calibration; biases are random walks (§III-A, §III-B.1).
5. The linearisation point for the feature position is the least-squares estimate computed with camera poses held fixed; the first-order argument that the neglected pose-estimate correlation does not affect Eq. 23 (Appendix) is a soft assumption that holds up to linearisation error.
6. For the update to be optimal, all poses from which the feature was seen must still be in the state vector (§III-F, paraphrase: if all the poses from which a feature was seen are in the state vector, the measurement model is optimal except for linearisation inaccuracies). Features whose early poses were discarded lose that guarantee (note's inference from the quoted condition).
7. H_f^(j) has full column rank 3 (needed for the 2M_j - 3 nullspace dimension; §III-D). The paper does not discuss the rank-deficient case (e.g. pure rotation or zero parallax), `?`.
8. The global frame is ECEF so Earth rotation enters Eq. 7-9 (§III intro).

# Failure regime

- Nonlinearity of vision-based motion estimation: very sensitive to noise, with false local minima possible for distant features (§III-F, paraphrase) (§III-F, citing [23]); mitigated by inverse depth and delayed linearisation, not eliminated.
- Short tracks: most features can only be reliably tracked over a small number of frames, the paper says (§III-F, paraphrase) (§III-F); long-track (persistent) features and revisits are not exploited unless added to the state and used as SLAM (§III-F).
- No loop closure and no map: accumulated drift. In the experiment the final position error was about 10 m over 3.2 km (§IV). The paper notes persistent features could be added to improve accuracy "within areas with lengthy loops" (§III-F).
- Pairwise-epipolar alternative observed to be worse in the authors' experiments (§III-D) (see Core idea).
- Camera motion parallel to the optical axis is described as particularly adverse for image-based motion estimation algorithms [23] (§IV, paraphrase); the experiment had such motion and the filter still worked (§IV).
- Cost scales with the window size N_max (the most significant factor (paraphrase), §III-F); the paper suggests adaptive control of state length if resources are limited.
- Simulation results are not included (§IV, paraphrase: simulation data are left out for space); the evidence in the paper is one real run with no ground truth.

# Numerical sensitivity

- Covariance update uses the Joseph-style form (Eq. 31), which is symmetric positive-semidefinite-preserving (note's inference; the paper does not comment on the choice).
- Q_1 is never formed; T_H and r_n are computed by Givens rotations (§III-E). Likewise A in Eq. 23 is never formed (§III-D).
- The feature estimate uses inverse depth "for better numerical stability" and to avoid local minima (Appendix).
- Propagation uses 5th-order Runge-Kutta for the state and numerical integration for Φ and the Lyapunov equation (§III-B.2); precision of the numerical integration is not discussed.
- Dimensions: ξ = 6N + 15 with N = 30 in the experiment gives ξ = 195 (computed from the two stated values).
- Float width is not mentioned (`?`).

# Applicability

- Use when: a camera and an IMU are rigidly mounted with known extrinsics, features can be tracked over several frames, GPS is unavailable or unreliable (§I), and a bounded-state real-time filter is wanted.
- Don't use when: the scene is mostly dynamic; track lengths are tiny (the nullspace projection needs M_j >= 2 to give anything: 2M_j - 3 > 0 means M_j >= 2, note's inference); or a global map with loop closure is required (the paper contrasts it with SLAM-type approaches that keep 3D features in the state (§II), though persistent features may be added to the state and used for SLAM, §III-F).
- Compared against (in the paper): SLAM-based vision/inertial fusion [1]-[4]; pairwise epipolar/displacement constraint methods [7]-[12]; sliding-window pose-state filters [13], [14]; the VSDF [17]; visual odometry [16] (all by reference number in §II). The only quantitative comparison in the paper is against a map overlay (Fig. 2) and the 3-sigma bounds (Fig. 3); no baseline algorithm is run.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| SLAM-based inertial fusion [1]-[4] (no page; refs: Langelaan, Strelow, Ong, Eade-Drummond) | "The fundamental advantage of SLAM-" "of SLAM is its high computational complexity; properly" (§II, lines split across columns) | none (Rule B / no page) | n/a | The paper contrasts its linear-in-features cost with SLAM; no Atlas page for the SLAM family and no per-method relation stated. |
| epipolar / pairwise-constraint methods [7]-[12] (no page) | "algorithm can express constraints between multiple camera" poses (§II) | none | n/a | Positioning only; the methods are cited, not individually compared. Concept page `epipolar-geometry` is the shared background (note's inference), no edge. |
| [13] Garcia et al. augmented-state KF; [14] Eustice et al. (no page) | "thus resulting in loss of information" (§II, on pairwise relative-pose measurements) | none | n/a | Window-of-poses antecedents; no page to link. |
| [16] Nister et al. visual odometry (no page) | "does not provide any measure of the covariance of the state" (§II) | none | n/a | Closest in spirit (the paper describes it as directly using landmark measurements to constrain multiple camera poses, §II, paraphrase), but the paper stresses no inertial data and no covariance. |
| [17] VSDF (no page) | "computational complexity of the VSDF is at best quadratic" (§II) | none | n/a | Paper claims delayed linearisation together with complexity only linear in the number of features (paraphrase of §II). |
| bundle-adjustment (triggs2000-bundle-adjustment) | uses "intersection [28]" for feature estimation (Appendix); [28] is Triggs et al. | none | n/a | A cited tool inside one step; not an intellectual lineage claim by the paper. Not `feeds_into` (the paper does not say its method was built on bundle adjustment). Note's inference: the multi-pose constraint is related to the reprojection structure of bundle adjustment, but the paper does not state this. |
| sift (lowe2004-sift) | "was performed using the SIFT algorithm [27]" (§IV, split line) | none (data-flow only, Rule C) | n/a | SIFT is only the front end in the experiment; no edge. |

# Connections

- Builds on: [triggs2000-bundle-adjustment (intersection step, ref [28]), lowe2004-sift (experimental front end, ref [27])]; antecedents in the paper's own words are [13] [14] [16] [17] (not registered here).
- Enables: [] (the paper states none; sibling wave-9 notes such as qin2018-vins-mono may cite it, to be checked in their own notes, not asserted here).
- Refutes / supersedes: none.

# Atlas update plan

## NEW: msckf
Type: algorithm
Category: tracking / state estimation (schema category to be chosen by the algo-page skill; `?`)
Primary source: this paper (mourikis2007-msckf)
Page criterion: a clear novel method with a substantive technical contribution (the nullspace-projected multi-pose measurement model, Eq. 22-31) not on any existing page; the Atlas covers SLAM/odometry papers in this wave, so scope is satisfied.
- Goal: pose of IMU in {G} from IMU + monocular feature tracks, EKF, no 3D features in state, complexity linear in features.
- Algorithm: state (Eq. 1-5), propagation (Eq. 6-13), augmentation (Eq. 14-16), measurement model and nullspace projection (Eq. 18-24), stacking, QR reduction and update (Eq. 25-31), feature initialisation (Eq. 32-38). Include the quaternion error convention (Eq. 3) explicitly.
- Implementation: window policy (drop N_max/3 evenly spaced poses, keep oldest); Givens rotations instead of forming A and Q_1; inverse-depth Gauss-Newton intersection.
- Remarks: complexity max(O(r² d), O(ξ³)); experiment numbers below; unsaid by the paper: quaternion correction rule, σ_im value, intrinsics handling. Per project memory, keep the page about the algorithm, no personal benchmarks.
- Relations: none confirmed (see Stated relations; every row is "none"). Needs the user's decision before any `Relations:` line is recorded.
- Prerequisites candidates (slugs on disk): `pose-estimation`, `epipolar-geometry` (mentioned only as the alternative the paper rejects), `bundle-adjustment` (for the intersection step and for the batch-vs-filter contrast, note's inference); `pinhole-camera-model` for the projection in Eq. 18.
- References: this paper; lowe2004-sift; triggs2000-bundle-adjustment.

## UPDATE: none
No existing page cites this paper. The `sift` page need not change (SIFT appears only as the experiment's front end). Not warranted: a concept page on state estimation / Kalman filtering would require >= 3 sources and >= 500 words; one paper does not meet that bar here (decide at the wave level).

# Provenance

All locators refer to the author copy of the ICRA 2007 paper (8 PDF pages; the .txt is two-column pdftotext with garbled math, equations here read from the rendered pages).

- Abstract, §I (p.1): contribution statement, linear complexity, optimality up to linearisation, paper outline.
- §II Related Work (pp.1-2): SLAM-based fusion [1]-[4]; epipolar and pairwise methods [7]-[12]; pose-window methods [13], [14]; [15] statistical dependence; Nister [16]; VSDF [17] ("at best quadratic" on line "computational complexity of the VSDF is at best quadratic").
- §III intro and Algorithm 1 (p.2): ECEF frame, N_max past poses, three-step algorithm.
- §III-A (pp.2-3), Eq. 1-5: state, error state, error quaternion Eq. 3 (p.2 bottom).
- §III-B (p.3), Eq. 6-13: continuous model, measurement equations, estimate propagation, F and G (read from p.3 rendered at 220 dpi), covariance partition and propagation, Lyapunov equation, Φ; 5th-order Runge-Kutta.
- §III-C (pp.3-4), Eq. 14-16: augmentation (J read from p.4 rendered).
- §III-D (pp.4-5), Eq. 17-24: measurement model, nullspace projection; epipolar alternative at p.5 top.
- §III-E (p.5), Eq. 25-31: triggers, window policy, QR, gain, covariance, cost analysis (p.5-6).
- §III-F (p.6): discussion; linear in features, at most cubic in states; opportunistic vs persistent features; inverse-depth and delayed linearisation.
- §IV (pp.6-7), Fig. 1-3: setup and numbers. Camera: Pointgrey FireFly, 640 x 480 pixels at 3 Hz; IMU: Inertial Science ISIS at 100 Hz; 1598 images recorded in about 9 minutes of driving; SIFT features; N_max = 30 ("a maximum of 30 camera poses"); processed at 14 Hz on a single core of an Intel T7200 (2 GHz); all data were stored and processing was done off-line; real-time capability is inferred from the 14 Hz processing rate against 3 Hz image capture; 142903 features tracked; 3.2 km trajectory; X^_final = [-7.92 13.14 -0.78]^T m; true final position approximately [0 7 0]^T m; error about 10 m = 0.31% of distance; 3-sigma bounds better than 1 degree for attitude and better than 0.35 m/s for velocity; no GPS, no loop closure, no prior motion information; outliers rejected with a "simple Mahalanobis distance test". Fig. 3 plots 3-sigma bounds for position, attitude, velocity (expressed in the initial IMU frame; the EKF state is in ECEF). Table: none in the paper.
- Appendix (pp.7-8), Eq. 32-38: feature initialisation; Eq. 36 printed inconsistency noted above.

Cache observations: .txt interleaves the two columns line by line (quotes above are single-line fragments); math is garbled in .txt, so all equations were read on the rendered PDF; the PDF has 8 pages and appears complete; the Eq. 36 label C_1 appears in the PDF itself, not as OCR noise.

Counts: 38 numbered equations (Eq. 1-38), 0 tables, 3 figures; constants: N_max = 30 (experiment), N_max/3 poses discarded, 640 x 480, 3 Hz, 100 Hz, 1598 images, 14 Hz, 142903 features, 3.2 km, 0.31%, 10 m, <1 degree, <0.35 m/s, d = 170 example, ξ = 6N + 15, J 6 x (6N+15), 15 x 15 / 6N x 6N covariance blocks, 12-dim n_IMU, 2M_j - 3 residual dimension, 5th-order Runge-Kutta.
