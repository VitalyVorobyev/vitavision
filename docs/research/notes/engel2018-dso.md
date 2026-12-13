---
paper_id: engel2018-dso
title: "Direct Sparse Odometry"
authors: ["J. Engel", "V. Koltun", "D. Cremers"]
year: 2018
url: https://arxiv.org/pdf/1607.02565
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, bundle-adjustment, feature-matching, epipolar-geometry, image-pyramid, fast-corner-detector, ransac, optical-flow]
---

# Setting

Monocular visual odometry (VO): a single camera image stream in, camera trajectory plus a sparse 3D point cloud out. The method is direct (it minimises a photometric error on pixel intensities, not a geometric error on keypoints) and sparse (a few thousand independent points, no geometry prior). Provenance: Abstract, §1, §1.2.

Preconditions the paper states:
- Pinhole camera model; radial distortion is removed in a preprocessing step (§2.1.1, p. 4). Other invertible camera models are said to be possible at higher cost.
- Photometric calibration is used when available: response function G : R -> [0, 255], vignetting V : Omega -> [0, 1], per-frame exposure time t_i (§2.1.2, Eq. 2, p. 4). When none is available, t_i = 1 and lambda_a = lambda_b = 0 (§2.2, after Eq. 9, p. 5). On EuRoC MAV and ICL-NUIM no photometric calibration is applied (§4, p. 10).
- Output: camera poses T_i in SE(3), per-frame affine brightness parameters (a_i, b_i), global intrinsics c, and one inverse depth d_p per point in its host frame (§2, §2.2).
- It is a pure visual odometry (§4.1, p. 12): no loop closure, no relocalisation.

# Core idea

The model (§2): a point p in a host frame I_i has inverse depth d_p. Its photometric error against a target frame I_j is a weighted, Huber-robustified SSD over an 8-pixel pattern N_p (Eq. 4, Fig. 4), after an affine brightness transfer (Eq. 4: exposure ratio t_j e^{a_j} / (t_i e^{a_i}) and offsets b_i, b_j). The total energy E_photo (Eq. 8) sums that error over all active keyframes, all points hosted in each, and all frames observing each point. Camera intrinsics, extrinsics, affine brightness parameters and all inverse depths are optimised jointly: the photometric equivalent of windowed sparse bundle adjustment (§2, p. 3). There is no smoothness prior; omitting it keeps the geometry-geometry Hessian diagonal, so a Schur complement still applies (§1.1 item 2, Fig. 2; §2.2 after Eq. 8).

Equations and definitions, with locators (checked on the ar5iv LaTeX source and the rendered PDF pages in the cache):

- Eq. 1 (§2 Notation, p. 4): left-multiplicative update x_i ⊞ T_i := e^{x_i^} · T_i, with x_i in se(3), written as a vector in R^6.
- Eq. 2 (§2.1.2, p. 4): I_i(x) = G( t_i V(x) B_i(x) ), B_i irradiance, I_i observed intensity, t_i exposure time.
- Eq. 3 (§2.1.2, p. 4): I'_i(x) := t_i B_i(x) = G^{-1}( I_i(x) ) / V(x); applied "as very first step" to every frame; afterwards I_i denotes the corrected image.
- Eq. 4 (§2.2, pp. 4–5): E_pj := Σ_{p in N_p} w_p || (I_j[p'] − b_j) − (t_j e^{a_j} / (t_i e^{a_i})) (I_i[p] − b_i) ||_γ, with ||·||_γ the Huber norm, N_p the residual pattern, p' the projection of p with inverse depth d_p.
- Eq. 5 (§2.2, p. 5): p' = Π_c( R Π_c^{-1}(p, d_p) + t ).
- Eq. 6 (§2.2, p. 5): [R t; 0 1] := T_j T_i^{-1}.
- Eq. 7 (§2.2, p. 5): w_p := c² / ( c² + ||∇I_i(p)||²_2 ), a gradient-dependent weight that down-weights high-gradient pixels.
- Eq. 8 (§2.2, p. 5): E_photo := Σ_{i in F} Σ_{p in P_i} Σ_{j in obs(p)} E_pj.
- Eq. 9 (§2.2, p. 5): E_prior := Σ_{i in F} ( λ_a a_i² + λ_b b_i² ), added when exposure times are known.
- Eq. 10 (§2.3, p. 6): Gauss-Newton system H = J^T W J, b = −J^T W r, W diagonal weights.
- Eq. 11 (§2.3, p. 6): r_k = r_k(x ⊞ ζ_0) = ( I_j[p'(T_i, T_j, d, c)] − b_j ) − (t_j e^{a_j}/(t_i e^{a_i})) ( I_i[p] − b_i ), evaluated at the current state ζ = x ⊞ ζ_0.
- Eq. 12 (§2.3, p. 6): J_k = ∂r_k((δ + x) ⊞ ζ_0) / ∂δ.
- Eq. 13 (§2.3, p. 6): J_k = [ J_I J_geo , J_photo ] with J_I = ∂I_j/∂p', J_geo = ∂p'/∂δ_geo, J_photo = ∂r_k/∂δ_photo; δ_geo = (T_i, T_j, d, c), δ_photo = (a_i, a_j, b_i, b_j).
- Eq. 14 (§2.3, p. 6): x_new ← δ + x, with δ = H^{-1} b.
- Eq. 15 (§2.3, p. 7): E'(x ⊞ ζ_0) ≈ 2(x − x_0)^T b + (x − x_0)^T H (x − x_0) + c = 2 x^T (b − H x_0) + x^T H x + (c + x_0^T H x_0 − x_0^T b); b' := b − H x_0, c' := c + x_0^T H x_0 − x_0^T b.
- Eq. 16 (§2.3, p. 7): block system [H_αα H_αβ; H_βα H_ββ] [x_α; x_β] = [b'_α; b'_β], β the variables to marginalise, α those kept.
- Eq. 17 (§2.3, p. 7): Ĥ_αα = H_αα − H_αβ H_ββ^{-1} H_βα.
- Eq. 18 (§2.3, p. 7): b̂'_α = b'_α − H_αβ H_ββ^{-1} b'_β.
- Eq. 19 (§2.3, p. 7): E'(x_α ⊞ (ζ_0)_α) = 2 x_α^T b̂'_α + x_α^T Ĥ_αα x_α, a quadratic added to E_photo in later optimisations.
- Eq. 20 (§3.1 Step 3, p. 8): keyframe distance score s(I_i) = sqrt(d(i,1)) Σ_{j in [3,n]\{i}} ( d(i,j) + ε )^{-1}, d Euclidean distance between keyframes, ε a small constant.
- Eq. 21 (§4.3, p. 14): I'_g(x) := I(x + N_g(x)), geometric-noise test image.
- Eq. 22 (§4.3, p. 15): I'_p(x) := ∫ φ(δ; N_p(x)²) I(x + δ) dδ, photometric-noise (anisotropic Gaussian blur) test image.

Un-numbered definitions in §3.1 (p. 8): new-keyframe criterion w_f f + w_{f_t} f_t + w_a a > T_kf with f := ( (1/n) Σ_i ||p − p'||² )^{1/2} (mean-square optical flow from last keyframe to latest frame), f_t the same with the warped point p_t computed with R = I_{3x3}, and a := | log( e^{a_j − a_i} t_j t_i^{-1} ) | (relative brightness factor). The paper does not state numeric values for w_f, w_{f_t}, w_a (§3.1 Step 2, p. 8).

Mechanism of the front end (§3):
1. Frame management (§3.1): a window of up to N_f active keyframes. A new frame is tracked by two-frame direct image alignment against the latest keyframe, using a multi-scale image pyramid and a constant-motion model. The depth map used is built by projecting all active points into the new keyframe and slightly dilating them (Fig. 7). A keyframe is created by the weighted three-term criterion above; marginalisation drops a keyframe with fewer than 5% of its points visible in the newest keyframe, otherwise removes the keyframe maximising Eq. 20 when more than N_f are active. The two newest keyframes are always kept.
2. Point management (§3.2): N_p candidates per new keyframe chosen by a region-adaptive gradient threshold (see Constants); candidates are tracked by a discrete search along the epipolar line, minimizing the photometric error (4), giving depth and variance that only initialise the point once activated; candidate selection uses the raw images prior to photometric correction (§3.2 Step 1, p. 9); activated points are chosen to maximise distance to existing projected points. Outliers are removed when the epipolar-search minimum "is not sufficiently distinct" or when the photometric error (4) exceeds a threshold that adapts to the frame's median residual.
3. Optimisation (§2.3): Gauss-Newton on E_photo in the sliding window, with First Estimate Jacobians (J_photo and J_geo evaluated at x = 0, J_I at the current x) and a second approximation that J_geo is the same for all residuals of one point and evaluated only for the centre pixel. No Levenberg-Marquardt damping, justified in the text by we never start far-away from the minimum (§2.3, p. 7). Up to 6 Gauss-Newton iterations per new keyframe, breaking early if δ is small. After each update, ζ_0 ← x ⊞ ζ_0 and x ← 0 for all variables not in the marginalisation term (in practice all depths and the newest keyframe pose); variables in E' keep a fixed tangent space for all later steps (§2.3, pp. 6-7).
4. Marginalisation (§2.3, Eqs. 15–19): by Schur complement; residual terms that would change the sparsity of H are dropped (in practice about half of all residuals are dropped for this reason, §3.1 Step 3, p. 8). When frame i is marginalised, all points in P_i and points not observed in the last two keyframes are marginalised first; remaining observations of active points in frame i are dropped (§2.3, p. 7).

# Claimed contributions

The paper has no numbered contribution list; §1.2 and the Abstract state them in prose. Each bullet below is anchored to a quote or tight paraphrase.

- C1: A sparse, direct formulation with joint optimisation of all parameters. "To our knowledge, it is the only" (§1.2, p. 3) "fully direct method that jointly optimizes the full likelihood" for camera poses, intrinsics and inverse depths; contrasted with hybrid approaches such as SVO "which revert to an indirect formulation for joint" optimisation (§1.2, p. 3).
- C2: Real-time operation by omitting the geometry prior and sampling pixels evenly: Abstract, "This is achieved in real time by omitting" the smoothness prior "used in other direct methods", instead "sampling pixels evenly throughout the images".
- C3: Sliding-window optimisation in which old poses and points leaving the field of view are marginalised "in a manner inspired" by Leutenegger et al. (§1.2, p. 3; §2.3, "We follow the approach by Leutenegger et al. [17]").
- C4: A fully integrated photometric calibration model (exposure time, vignetting, non-linear response) in the error model (Abstract; §2.1.2; §2.2 Eq. 4).
- C5: Empirical claim: the approach significantly outperforms state-of-the-art direct and indirect methods in accuracy and robustness on three datasets (Abstract; §4.1: "direct, sparse approach clearly outperforms ORB-SLAM" on TUM-monoVO and ICL-NUIM, with ORB-SLAM better in accuracy on EuRoC MAV, §4.1 p. 11). Most comparisons are non-real-time (ORB-SLAM at 20% speed, DSO single-threaded about 4x slower than real time, same parameters); hard real-time results are shown separately (§4 Methodology, p. 10).
- C6: Parameter-study findings (Conclusion, §5, p. 16): (1) using more data does not increase tracking accuracy, "using all points instead of only corners does provide a real" gain, and (3) photometric calibration "does increase performance" relative to brightness constancy.
- C7: A geometric-vs-photometric-noise study (§4.3) concluding the indirect model is "much more robust" to geometric noise and the direct model to photometric noise (§5, p. 16).
- C8: Scalability claim: with reduced settings it runs at 5x real-time speed while still outperforming state-of-the-art indirect methods (§1.2, p. 3, paraphrase of the sentence beginning "With reduced settings").

# Assumptions

1. Photometric consistency after correction: the model assumes a pixel's corrected intensity is explained by Eq. 4 (affine brightness transfer plus noise). Hard when the camera is not photometrically calibrated and exposure varies; the "brightness constancy" ablation performs worst (§4.2, Fig. 15). Soft for known exposure, which seem[s] to have little effect on the accuracy once vignetting and response are handled (§4.2).
2. Linearisation of I is valid only in a small radius: a linearization of the image I is only valid in a 1-2 pixel radius; hence all parameters involved in computing p' should be initialized sufficiently accurately for p' to be off by no more than 1-2 pixels (§3, p. 7). Hard: fails silently if initialisation is worse. The energy is "highly non-convex" (§3).
3. Geometric camera model is accurate and rolling shutter is absent or removed: the model does not model geometric noise (§4.3). Hard: for δ_g > 1.5 there likely exists no state for which all residuals are within the validity radius of the linearization of I, so optimization fails entirely (§4.3, p. 15). The paper notes this can be alleviated by a coarser pyramid level, and that the direct model is more susceptible to inaccurate intrinsic calibration (§4.3, p. 15).
4. Each point's neighbourhood pattern has more than one pixel: |N_p| > 1 is required to constrain the single inverse-depth unknown without a regulariser (Fig. 4 caption, p. 4).
5. Observations are treated as independent although they may overlap: the proposed direct sparse model does allow to use some observations (pixel values) multiple times, while others are not used at all (§2.2 "Consistency", p. 6). The authors argue the effect is negligible, with removal of overlap left as an option.
6. Monocular front-end specifics (initialisation, depth from epipolar search) are described as monocular-only; using a stereo camera makes obtaining initial depth values more straightforward and an IMU "can significantly robustify" initialisation (§3, p. 7).
7. Radial distortion removed beforehand (§2.1.1); wide-angle cameras lose field of view as a result.

# Failure regime

- Geometric noise (rolling shutter, inaccurate intrinsic calibration): Fig. 20 (§4.3). DSO quickly deteriorates with added geometric noise, whereas ORB-SLAM is much less affected; the paper notes that the distortion caused by a standard rolling shutter camera easily surpasses δ_g = 3 (Fig. 20 caption, p. 14). Remedy named by the paper: integrate the rolling shutter into the model (§4.3, p. 15, citing [19, 18, 15]).
- Fast or shaky motion: initial alignment can fail; the recovery attempts up to 27 different small rotations on the coarsest pyramid level (~0.5 ms per try) and is "only rarely invoked" (§3.1 Step 1, p. 8). The paper says tightly integrating an IMU "would likely render this unnecessary".
- Strong exposure change under real-time parallelised execution: new frames are tracked against the second-latest keyframe and In some rare cases – in particular during strong exposure changes – this causes initial image alignment to fail (§4.1, p. 12).
- Too few keyframes: fewer than 4 per second reduces the robustness, mainly in situations with strong occlusions / dis-occlusions, e.g., when walking through doors; more than 15 per second "decreases accuracy" because keyframes are marginalised earlier at less accurate linearisation points (§4.2, Fig. 18, p. 14).
- Drift without loop closure: Fig. 1 shows drift accumulated over a 1:40 min trajectory; the paper states the visual-odometry formulation permanently marginalizes all points and frames that leave the field of view, which is why ORB-SLAM wins on the EuRoC MAV sequences with many small loops (§4.1, p. 11).
- No photometric calibration: accuracy lower on EuRoC MAV, named as one of two reasons ORB-SLAM is more accurate there (§4.1, p. 11).
- Strongly non-convex energy: this is likely to restrict the use of our model to video processing (§5, p. 16) (not applicable to unordered image sets).
- Other direct methods fail on the benchmarks: LSD-SLAM and SVO "consistently" fail on most sequences (§4, p. 11) because they assume brightness constancy; this is a statement about those open-source implementations on these datasets.

# Numerical sensitivity

- Photometric correction (Eq. 3) divides by V(x) and inverts G; Fig. 3 shows the camera used has exposure varying by a factor of more than 500, 0.018 to 10.5 ms (Fig. 3 caption, p. 4). Not stated: the numeric precision used.
- Brightness-scale parametrisation: e^{−a_i} is parametrised logarithmically, prevents it from becoming negative, and avoids numerical issues arising from multiplicative (i.e., exponentially increasing) drift (§2.2, p. 5).
- Unconstrained affine parameters: the ML estimator for a multiplicative factor is biased when both variables are noisy; causing a to drift in the unconstrained case λ_a = 0 and may introduce a bias if the scene contains only few, weak intensity variations (§2.2, p. 5).
- First Estimate Jacobians are required to maintain consistency of the system and prevent the accumulation of spurious information; non-linear null-spaces (absolute pose and scale) are otherwise corrupted by linearising around different evaluation points (§2.3, p. 6).
- Image derivatives: "centred differences" at integer positions, bilinearly interpolated (§2.3, p. 6).
- Inverse depth parametrisation is said to be better suited to represent uncertainty from stereo-based depth estimation, particularly for far-away points (§2.2, "Point Dimensionality", p. 5).
- Gauss-Newton without damping; increments are small (§2.3).
- Multiplicative vs additive update: with First Estimate Jacobians both give the same Jacobian, so x_new ← log(δ ⊞ e^x) is equally valid (§2.3, p. 6).
- Scale dependence: the weight w_p (Eq. 7) and the Huber threshold γ depend on image intensity scale; numeric values of c and γ are not stated anywhere in the paper.
- Computational cost: increasing N_f increas[es] the runtime quadratically (§4.2, p. 13).

# Applicability

- Use when (as stated or directly implied by the paper's results): monocular video from a global-shutter, geometrically well-calibrated camera, ideally with photometric calibration; scenes with little texture, because points are taken from edges or smooth intensity variations on mostly white walls (Abstract); the paper recommends direct methods for "data captured with dedicated cameras for machine-vision" (§4.3, p. 15).
- Don't use when: strong rolling shutter or inaccurate intrinsic calibration (§4.3, §5); the application needs loop closure, relocalisation or a reusable map (not provided, §4.1); frames are unordered (§5).
- Compared against (in the paper): ORB-SLAM (the evaluation baseline); LSD-SLAM and SVO (attempted, failed on most sequences, §4, p. 11); in prose, MonoSLAM, PTAM, DTAM, REMODE (§1, §1.1).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| murartal2015-orb-slam | "direct, sparse approach clearly outperforms ORB-SLAM" in accuracy and robustness on TUM-monoVO and ICL-NUIM; ORB-SLAM better in accuracy (lower robustness) on EuRoC MAV (§4.1, pp. 10–11) | compared_with | medium | Peer practitioner choice on the same problem (monocular tracking); the paper's central baseline, run forwards and backwards, 500 + 220 + 80 runs (§4 Methodology). The paper itself qualifies: "DSO is designed as a pure visual adometry" [sic] while ORB-SLAM "constitutes a full SLAM system" (§4.1, p. 12), and loop closure/relocalisation were disabled for ORB-SLAM. Comparison prose must be confirmed against the ORB-SLAM note; host page by older-paper tiebreaker would be ORB-SLAM (note's inference). Keyframe policy (many keyframes, then early marginalisation) is stated as similar to ORB-SLAM (§3.1 Step 2, p. 8). |
| engel2014-lsd-slam | "This tracking strategy is inspired by" LSD-SLAM (§3.2 Step 2, p. 9, quote ends at the line break; next line is "LSD-SLAM."); also listed under Dense + Direct (§1, p. 2) | feeds_into (candidate) | low | The only build-on statement is the candidate-point depth search along the epipolar line. The paper's own contrast is positioning, not supersession (dense with geometry prior vs sparse without). LSD-SLAM predates this paper (chronology ok). Not proposed as extended_by or generalized_by: the paper does not claim DSO recovers everything LSD-SLAM recovers (Rule A). |
| forster2014-svo | "SVO [9], which revert to an indirect formulation for joint" optimisation (§1.2, p. 3); "assume brightness constancy (ignoring exposure" changes) (§4, p. 11) | none (positioning only; at most compared_with, low) | low | SVO is named as the hybrid counterpart; in experiments it consistently fail[s] on most sequences, which the paper attributes to brightness constancy. Failure of an open-source implementation on these datasets is not a statement about the method, so no edge proposed from this paper alone. |
| klein2007-ptam | PTAM [16] listed under Sparse + Indirect: ... Examples include the work of Jin et al. [12], monoSLAM [4], PTAM [16], and ORB-SLAM [20] (§1, p. 2) | none (taxonomy only) | n/a | Classification statement, not a comparison. |
| davison2007-monoslam | same list as above (§1, p. 2); footnote 1: early filtering-based methods [12, 4] kept point-point correlations that originated from marginalized camera poses, not from the model itself (§1, p. 2) | none (taxonomy only) | n/a | Classification only. |
| (prose) Jin, Favaro, Soatto, A semi-direct approach to structure from motion, 2003 (ref. [13]; no registered id) | "a sparse and direct formulation" was already proposed by Jin et al. in 2003 [13]. In contrast to their work however, which is based on an extended Kalman filter, our method uses a non-linear optimisation framework (§1, p. 2) | none (no registered id) | n/a | Prior art on the same formulation class, named by the paper. |
| (prose) Leutenegger et al., keyframe-based visual-inertial odometry (ref. [17]; no registered id) | "We follow the approach by Leutenegger et al. [17] and" optimise in a sliding window with Gauss-Newton (§2.3, p. 6); fixed-lag marginalisation of the oldest keyframe "performs significantly worse" than the distance score (§4.2, p. 13) | none (no registered id) | n/a | Source of the marginalisation and First-Estimate-Jacobian machinery. |
| (prose) DTAM [21], REMODE [22], Stühmer et al. [26] | DTAM [21] and [26] listed under "Dense + Direct" (§1, p. 2); [26, 21, 22] cited as dense methods that add a geometry prior (§1, §1.1); existing dense or semi-dense approaches (a) neglect or coarsely approximate correlations between geometry parameters (§1.1, p. 2) | none (no registered id; Rule B / taxonomy) | n/a | Positioning only. newcombe2011-kinectfusion is a different paper from DTAM and is not cited here. |

# Connections

- Builds on (stated by the paper): Leutenegger et al. (sliding-window marginalisation, First Estimate Jacobians; ref. [17]), Huang et al. (First Estimate Jacobians; ref. [11]), LSD-SLAM (candidate point tracking; engel2014-lsd-slam), Engel, Usenko, Cremers photometric-calibration benchmark (image formation model of [8], and the TUM monoVO dataset), Jin et al. 2003 (sparse direct formulation, [13]). Only engel2014-lsd-slam is a registered paper id; the others are named in prose.
- Enables: no statement in this paper. The Conclusion states only that the energy can be integrated with other optimization frameworks like (double-windowed) bundle adjustment [25] or incremental smoothing and mapping [14] (§5, p. 16).
- Refutes / supersedes: none stated. The paper claims better results than ORB-SLAM on two of three datasets but not supersession.

# Atlas update plan

Role: new page candidate. No existing page lists this paper as `sources.primary`; verified candidate slugs on disk: `pose-estimation`, `bundle-adjustment`, `feature-matching`, `epipolar-geometry`, `image-pyramid`, `fast-corner-detector`, `ransac`, `optical-flow`.

## NEW: direct-sparse-odometry
Type: algorithm
Category: geometry (SLAM / visual odometry; confirm against the algorithm schema's category enum)
Primary source: this paper
- Goal: monocular visual odometry that minimises a photometric error jointly over poses, intrinsics, affine brightness parameters and per-point inverse depths, with no geometry prior and no keypoint detector.
- Algorithm: image formation and photometric correction (Eqs. 2–3); per-point residual over the 8-pixel pattern with Huber norm and gradient weighting (Eqs. 4–7); total energy and optional brightness prior (Eqs. 8–9); sliding-window Gauss-Newton with First Estimate Jacobians (Eqs. 10–14); Schur-complement marginalisation (Eqs. 15–19); keyframe and point management (§3, Eq. 20).
- Implementation: constants in Provenance below; candidate selection by 32 x 32 block median gradient plus g_th; the monocular-only front-end pieces.
- Remarks: direct-vs-indirect and dense-vs-sparse taxonomy of §1 (four combinations); geometric-vs-photometric noise study (§4.3); parameter studies (§4.2) including the FAST-corners-only result (Fig. 17); what the paper does not provide (loop closure, relocalisation).
- References: this paper; engel2014-lsd-slam; murartal2015-orb-slam; forster2014-svo.
- Prerequisite candidates (all exist): `bundle-adjustment`, `pose-estimation`, `image-pyramid`, `epipolar-geometry`.
- Relations: none confirmed. Candidate rows in "Stated relations" (compared_with murartal2015-orb-slam; feeds_into engel2014-lsd-slam, low) need user confirmation against the sibling notes.
- Page criterion: clear novel method with substantive technical contributions (joint photometric optimisation without prior, photometric calibration inside the model, point and frame management) not described on any existing page. Met.

## UPDATE: bundle-adjustment (optional)
Section: Where it appears / Remarks
- DSO minimises photometric rather than reprojection error; each residual depends on two frames (host and target) instead of one, adding off-diagonal entries to the pose-pose block, but it does not affect the sparsity pattern after application of the Schur complement (§2.2, p. 5). One line plus a link once the DSO page exists.

## UPDATE: fast-corner-detector (optional, low priority)
- §4.2 Fig. 17: restricting DSO candidates to FAST corners "significantly reduces accuracy and robustness" compared with gradient-based selection. Cross-reference only.

No new concept page is proposed from this paper alone: a direct-vs-indirect survey concept would need at least 3 surveyed methods with notes (engel2014-lsd-slam, forster2014-svo, murartal2015-orb-slam, this paper qualify numerically; defer to the orchestrator's survey-page decision).

# Provenance

- Metadata: docs/papers/index.yaml stanza `engel2018-dso` (IEEE TPAMI, DOI 10.1109/tpami.2017.2658577).
- Edition caveat: the cache (`engel2018-dso.{txt,html,pdf}`) is arXiv v2 dated 7 Oct 2016 (17 PDF pages), not the TPAMI 2018 camera-ready; page and section locators refer to this cache copy. Figure and equation numbers could differ in the published version (?).
- Equations 1–22 read from the ar5iv LaTeX (`.html` alttext) and cross-checked by number against the PDF text per page: Eq. 1 p. 4; Eqs. 2–4 p. 4; Eqs. 5–9 p. 5; Eqs. 10–14 p. 6; Eqs. 15–19 p. 7; Eq. 20 p. 8; Eq. 21 p. 14; Eq. 22 p. 15. The paper contains no numeric tables; results are cumulative-error figures (Figs. 10, 12, 13, 14, 15–21), so no table values are quoted.
- Constants and settings (value; locator):
  - |N_p| = 8 residuals per point; pattern in Fig. 4 (p. 4); §2.2 and §2.3 (each point contributes |N_p| = 8 residuals).
  - N_f = 7 active keyframes; N_p = 2000 active points (§3.1 p. 7, §3.2, Fig. 16 caption p. 13).
  - 2000 candidate points per frame (Fig. 9 caption, p. 9).
  - Region-adaptive gradient threshold: image split into 32 x 32 blocks, threshold = median absolute gradient of the block + g_th, g_th = 7; ICL-NUIM uses g_th = 3 (§3.2 Step 1, §4 p. 11). Second and third passes use block size 2d and 4d and a decreased threshold.
  - Keyframe criterion threshold T_kf = 1, giving 8 keyframes per second; initially around 5–10 keyframes per second (§3.1 Step 2, §4.2).
  - Marginalise frames with less than 5% of their points visible in the newest keyframe (§3.1 Step 3).
  - Up to 6 Gauss-Newton iterations per new keyframe (§2.3, p. 6).
  - Recovery: up to 27 small rotations, about 0.5 ms per try, triggered when the final RMSE is more than twice that of the previous frame (§3.1 Step 1, p. 8).
  - Reduced 5x real-time settings: N_p = 800, N_f = 6, 424 x 320 resolution, at most 4 Gauss-Newton iterations after a keyframe is created (§4.1, p. 12).
  - Benefit of more points flattens after N_p = 500; active frames have little influence after N_f = 7 (§4.2, Fig. 16, p. 13).
  - Datasets: TUM monoVO 50 sequences, 105 minutes, 190'000 frames (§4, Fig. 11); EuRoC MAV 11 sequences, 19 minutes; ICL-NUIM 8 sequences, 4.5 minutes (§4, p. 10). Runs: 500, 220, 80 (§4 Methodology, p. 10). Hardware for real-time test: Intel i7-4910MQ (§4.1, p. 11).
  - Fig. 3 exposure range 0.018 to 10.5 ms, factor of more than 500 (caption, p. 4).
  - Noise studies: geometric noise from a 3 x 3 grid of uniform values in [−δ_g, δ_g]² upsampled bicubically; photometric noise from a 300 x 300 grid in [−δ_p, δ_p]² (§4.3, Eqs. 21–22).
- Counts: 22 numbered equations (plus the un-numbered keyframe criterion); about 30 distinct constants and settings as listed above.
- Quotes: each quoted fragment was chosen to sit on a single line of `docs/papers/.cache/engel2018-dso.txt`; the two-column layout means some lines carry text from the neighbouring column, so quotes are short fragments from one column only.
