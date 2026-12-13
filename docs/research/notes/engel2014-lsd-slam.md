---
paper_id: engel2014-lsd-slam
title: "LSD-SLAM: Large-Scale Direct Monocular SLAM"
authors: ["J. Engel", "T. Schöps", "D. Cremers"]
year: 2014
url: https://vision.in.tum.de/_media/spezial/bib/engel14eccv.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, bundle-adjustment, epipolar-geometry, feature-matching, optical-flow, lucas-kanade, image-pyramid, monocular-depth-estimation, orb, icp-registration]
---

# Setting

Monocular (single RGB camera) SLAM that is direct, i.e. feature-less: it works on image intensities, not keypoints ("a direct (feature-less) monocular SLAM algo-" (line-broken in the source), Abstract). Input: a live image stream (the overview figure labels the input "640 x 480 at 30Hz", Fig. 3); images are in normalised pixel coordinates, i.e. intrinsic calibration is folded in (§2 Notation). Output: a global map that is a pose graph of keyframes, each with a semi-dense inverse depth map and its variance, and similarity-transform (sim(3)) edges between keyframes (§3.2). Scale is unobservable for a monocular camera and drifts; the method represents it explicitly (§1, §3.5). The paper says it runs in real time on a CPU (Abstract).

Notation (§2): images I : Ω → R, inverse depth map D : Ω → R+, inverse-depth variance map V : Ω → R+; d = z^-1 is inverse depth.

# Core idea

Three components (§3.1, Fig. 3): tracking, depth map estimation, map optimization.

1. Tracking: each new image is aligned to the current keyframe by minimising a variance-normalised photometric error over se(3) (Eq. 12–14), with Huber robustification (Eq. 15), solved by iteratively re-weighted Gauss-Newton with a left-multiplied increment (Eq. 5–9). The residual variance comes from propagating the keyframe's inverse-depth variance V_i through the residual (Eq. 14, using Eq. 11). Frame tracking is on se(3) because a new frame has no depth map, so its scale is undefined (§3.3). The variance weighting matters because monocular inverse-depth noise varies strongly between pixels, depending on how long they were visible, whereas for RGB-D it is roughly constant (§3.3).
2. Depth map estimation: tracked frames either refine the current keyframe's depth map by "filtering over a large number of pixelwise small-baseline stereo" comparisons (Abstract) with interleaved spatial regularisation (as proposed in the authors' earlier work, reference [9]), or, if the camera has moved too far (Eq. 16), a new keyframe is created by projecting the previous keyframe's points into it, regularising, and rescaling to mean inverse depth 1 (§3.4).
3. Map optimization: when a keyframe stops being the tracking reference it is added to the map; sim(3) constraints to close-by keyframes (ten closest plus one appearance-based loop-closure candidate) are estimated by direct sim(3) alignment, with an added depth residual (Eq. 17–19) and a reciprocal tracking check (Eq. 20); the pose graph is optimised in the background (Eq. 21) (§3.5–3.6).

Equations (all located by number in the paper; checked against the rendered PDF pages 4, 5, 7, 8, 10, 11):

- Eq. 1: G = [[R, t],[0, 1]], R in SO(3), t in R^3 (§2.1).
- Eq. 2: pose concatenation ξ_ki := ξ_kj ∘ ξ_ji := log_SE(3)( exp_se(3)(ξ_kj) · exp_se(3)(ξ_ji) ) (§2.1).
- Eq. 3: projective warp ω(p, d, ξ) := (x'/z', y'/z', 1/z')^T with (x', y', z', 1)^T := exp_se(3)(ξ) · (p_x/d, p_y/d, 1/d, 1)^T (§2.1).
- Eq. 4: S = [[sR, t],[0, 1]], R in SO(3), t in R^3, s in R+; ξ in sim(3) is in R^7 (§2.1). The exp/log, concatenation and a warp ω_s are defined analogously to the se(3) case, with details deferred to [23] (Strasdat et al. 2010, RSS) — the paper does not write them out.
- Eq. 5: E(ξ) = Σ_i ( I_ref(p_i) − I(ω(p_i, D_ref(p_i), ξ)) )², with r_i²(ξ) := the squared summand (§2.2).
- Eq. 6: δξ^(n) = −(J^T J)^-1 J^T r(ξ^(n)), J = ∂r(ε ∘ ξ^(n))/∂ε at ε = 0 (left-multiplied increment) (§2.2).
- Eq. 7: ξ^(n+1) = δξ^(n) ∘ ξ^(n) (§2.2).
- Eq. 8: E(ξ) = Σ_i w_i(ξ) r_i²(ξ); Eq. 9: δξ^(n) = −(J^T W J)^-1 J^T W r(ξ^(n)) (§2.2).
- Eq. 10: ξ^(n) = ε ∘ ξ_true with ε ~ N(0, Σ_ξ); (J^T W J)^-1 from the last iteration is taken as the covariance estimate (§2.2).
- Eq. 11: Σ_f ≈ J_f Σ_X J_f^T (§2.3).
- Eq. 12: E_p(ξ_ji) = Σ_{p in Ω_Di} || r_p²(p, ξ_ji) / σ²_{r_p(p, ξ_ji)} ||_δ (§3.3).
- Eq. 13: r_p(p, ξ_ji) := I_i(p) − I_j( ω(p, D_i(p), ξ_ji) ) (§3.3).
- Eq. 14: σ²_{r_p(p, ξ_ji)} := 2σ_I² + ( ∂r_p(p, ξ_ji)/∂D_i(p) )² V_i(p) (§3.3).
- Eq. 15: Huber norm ||r²||_δ := r²/(2δ) if |r| ≤ δ, |r| − δ/2 otherwise, "applied to the normalized residual" (§3.3).
- Eq. 16: dist(ξ_ji) := ξ_ji^T W ξ_ji, W diagonal weight matrix; keyframe selection threshold (§3.4).
- Eq. 17: E(ξ_ji) := Σ_{p in Ω_Di} || r_p²/σ²_{r_p} + r_d²/σ²_{r_d} ||_δ (§3.5).
- Eq. 18: r_d(p, ξ_ji) := [p']_3 − D_j([p']_{1,2}), where p' := ω_s(p, D_i(p), ξ_ji) (§3.5).
- Eq. 19: σ²_{r_d} := V_j([p']_{1,2}) (∂r_d/∂D_j([p']_{1,2}))² + V_i(p) (∂r_d/∂D_i(p))² (§3.5).
- Eq. 20: e(ξ_{jk i}, ξ_{i jk}) := (ξ_{jk i} ∘ ξ_{i jk})^T ( Σ_{jk i} + Adj_{jk i} Σ_{i jk} Adj_{jk i}^T )^-1 (ξ_{jk i} ∘ ξ_{i jk}) (§3.5, reciprocal tracking check; the adjoint Adj is used to transform Σ_{i jk} into the correct tangent space).
- Eq. 21: E(ξ_W1 … ξ_Wn) := Σ_{(ξ_ji, Σ_ji) in E} (ξ_ji ∘ ξ_Wi^-1 ∘ ξ_Wj)^T Σ_ji^-1 (ξ_ji ∘ ξ_Wi^-1 ∘ ξ_Wj) — the pose-graph error, W is the world frame (§3.6). (PDF p. 11 prints the residual as ξ_ji ∘ ξ_Wi^-1 ∘ ξ_Wj in both factors; the .txt garbles the inverse placement.)

Other mechanism details stated in the paper:

- The tracking Huber weighting is applied to the sum of the normalised photometric and depth residuals "which accounts for the fact that if one is an outlier, the other typically is as well" (§3.5, after Eq. 19).
- Scale handling: each keyframe's depth map is scaled to mean inverse depth one, and "this scaling factor is directly incorporated into the sim(3) camera pose" (§3.4). Rationale for the depth residual: the inclusion of the depth error is required because "photometric error alone does not constrain the scale" (§3.5).
- Footnote 1 (§3.5): the gradient of the depth map is approximated as zero in the sim(3) computation, "which significantly speeds" up the computation.
- Initialisation: "a first keyframe with a random depth map and large variance"; the algorithm "locks" to a configuration given enough translation; a thorough evaluation is deferred to future work (§3.1).
- Left- vs right-multiplication: the covariance Σ_ξ depends on multiplication order; the paper uses left multiplication (consistent with [23]) while "the default type-implementation in g2o [18] assumes" right-multiplication (§2.2).

# Claimed contributions

From §1.2 and the Abstract:

- C1: "a framework for large-scale, direct monocular SLAM, in particular" "a novel scale-aware image alignment algorithm to directly estimate the similarity" transform ξ ∈ sim(3) between two keyframes (§1.2).
- C2: "probabilistically consistent" incorporation of uncertainty of the estimated depth into tracking (§1.2); Abstract: "an elegant probabilistic solution to include the effect of noisy depth" values into tracking.
- C3: a global map represented as a pose graph "consisting of keyframes as vertices with 3D similarity transforms as edges", "elegantly incorporating changing scale" of the environment and allowing detection and correction of accumulated drift (§1.2).
- C4: real-time on a CPU, and, as odometry, even on a modern smartphone [22] (§1.2).
- C5 (Conclusion): existing direct approaches are described as "all pure odometries"; this system "maintains and" tracks on a global map of the environment (a pose graph of keyframes with probabilistic semi-dense depth maps) (§5).

Caveat (note's inference): the depth-map filtering and small-baseline stereo machinery is attributed to reference [9] (Engel, Sturm, Cremers, ICCV 2013); this paper's own claimed novelties are C1/C2 and the pose-graph over sim(3) edges.

# Assumptions

1. Hard: sufficiently accurate initialisation for direct alignment, because the problem is "inherent non-convexity" (§3.5 "Convergence Radius"). For frame tracking the previous frame's pose provides it; for loop closures it is not available. The paper reports that in practice the convergence radius, enlarged by ESM and a coarse 20 × 15 pyramid level, was sufficient even for large-scale loop closures; initialising from a few keypoints with Horn's closed-form alignment [13] is mentioned only as an alternative (§3.5).
2. Soft: photometric consistency between frames; outliers from "occlusions or reflections" are down-weighted by the Huber/IRLS scheme (§2.2, §3.3). The paper has no photometric-calibration, exposure or vignetting model.
3. Gaussian image intensity noise σ_I² (§3.3) and independent, Gaussian residuals for the covariance estimate; the paper itself says "In practice, the residuals are highly correlated, such that" Σ_ξ is only a lower bound (§2.2).
4. Semi-dense: depth defined only where there is "sufficiently large intensity gradient" (§3.2).
5. Sufficient translational motion for depth to converge from a random initialisation (§3.1).
6. Depth map gradient approximated as zero in the sim(3) alignment (footnote 1, §3.5).
7. Evaluation on the TUM RGB-D benchmark uses the first depth map to bootstrap scale (§4.2) — the reported ATE numbers are therefore not scale-free from-scratch monocular results (note's inference from the quoted sentence).

# Failure regime

Only stated failure regimes:

- Tracking failure is marked 'x' for keypoint-based mono-SLAM [15] on fr2/desk in Fig. 9; LSD-SLAM itself reports numbers on all four sequences (Fig. 9).
- §4.2: the TUM RGB-D benchmark "is a very challenging" benchmark for monocular SLAM because it contains "fast rotational movement, strong motion blur and rolling shutter artifacts".
- Convergence radius of direct alignment is limited; Fig. 10 shows that without ESM and with fewer pyramid levels tracking succeeds for fewer frames (Fig. 10 caption: "ESM and more pyramid levels clearly increase the").
- The paper does not give a dedicated failure-case section; random-depth initialisation convergence is explicitly left unevaluated (§3.1).

# Numerical sensitivity

- Scale: depth maps are normalised to mean inverse depth one so that the keyframe-selection threshold (Eq. 16) is relative to the current scale of the scene (§3.4). Huber/threshold rules would be "ill-defined" with scale-ambiguous distances (§3.5).
- Covariance convention: left-multiplication vs g2o's default right-multiplication must be reconciled when feeding Σ into pose-graph optimisation (§2.2).
- Σ_ξ from (J^T W J)^-1 is only a lower bound (§2.2).
- Coarse-to-fine pyramid "starting at a very low resolution" of only 20 × 15 pixels (§3.5); ESM slightly increases convergence radius but "does not significantly increase the" precision of dense image alignment (§3.5).
- Huber threshold δ and the noise σ_I² and the keyframe weight matrix W are not given numeric values in this paper (checked: no value appears in §3.3, §3.4 or §4).
- Fig. 4 caption: for pure rotation depth noise has no effect on the residual noise; for z translation no effect at the image centre; for x translation it only affects residuals with x intensity gradient.

# Applicability

- Use when (as stated): monocular hand-held or robot camera, trajectories with large scale variation and loop closures, e.g. "a roughly 500 m long trajectory which takes 6 minutes" (§4.1) and views from average inverse depth below 20 cm to over 10 m (Fig. 8 caption; §5).
- Don't use when (note's inference from stated assumptions): a good initial pose is unavailable for the alignment and no appearance-based candidate is proposed; no calibrated intrinsics (images are assumed in normalised coordinates, §2).
- Compared against in Fig. 9 (§4.2): semi-dense mono-VO [9], keypoint-based mono-SLAM [15] (PTAM), direct RGB-D SLAM [14], keypoint-based RGB-D SLAM [7].

Benchmark (Fig. 9, p. 13; absolute trajectory RMSE in cm; LSD-SLAM column also lists number of keyframes in parentheses; 'x' = tracking failure, '-' = no data; [14] and [7] use sensor depth, the others do not):

| Sequence | LSD-SLAM (#KF) | [9] semi-dense mono-VO | [15] keypoint mono-SLAM | [14] direct RGB-D SLAM | [7] keypoint RGB-D SLAM |
|---|---|---|---|---|---|
| fr2/desk | 4.52 (116) | 13.50 | x | 1.77 | 9.5 |
| fr2/xyz | 1.47 (38) | 3.79 | 24.28 | 1.18 | 2.6 |
| sim/desk | 0.04 (39) | 1.53 | - | 0.27 | - |
| sim/slowmo | 0.35 (12) | 2.21 | - | 0.13 | - |

fr2/* are TUM RGB-D sequences [25]; sim/* are two simulated sequences from [12] (Fig. 9 caption). Fig. 10 (p. 14) plots convergence radius and accuracy of sim(3) alignment with and without ESM for different numbers of pyramid levels on two exemplary sequences, tracking all frames against frame 300 and frame 500 with identity initialisation; it reports no tabulated numbers. Fig. 7 and Fig. 8 are qualitative (no numbers beyond the 500 m / 6 minute and 20 cm / 10 m figures above).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| (prose) Engel, Sturm, Cremers, semi-dense visual odometry, ICCV 2013 (reference [9]; no registered id) | "uses direct image alignment coupled with filtering-based estimation of semi-dense" depth maps as originally proposed in [9]. (§1.2) | none (no registered id) | n/a | Depth estimation inherited from [9]; the paper's added piece is global map + sim(3). |
| forster2014-svo | "By combining direct tracking with keypoints, [10] achieves high frame-" rates even on embedded platforms. (§1.1) | none (Rule B / not positioned as peer by the paper) | low | The paper only classes SVO as a pure visual odometry: "All these approaches however are pure visual". Candidate only if the user wants a compared_with edge; the paper does not frame a choice. |
| klein2007-ptam | PTAM [15] listed under feature-based methods ("both filtering-based [15, 19] and keyframe-based [15]", §1.1) and as the keypoint-based mono-SLAM baseline in Fig. 9 | compared_with (candidate) | low | Fig. 9 gives 'x' (fr2/desk) and 24.28 cm (fr2/xyz) vs 4.52 / 1.47 for LSD-SLAM. Peer comparison only in the experiment, not in prose. Confirm against the PTAM note. |
| (prose) dense variational methods [24, 20, 21] incl. DTAM (no registered id) | "In [24, 20, 21], accurate and fully dense depth maps are computed using a vari-" ational formulation, which is computationally demanding and requires a GPU to run in real time. (§1.1) | none | n/a | Positioning only. |
| (prose) Strasdat, Montiel, Davison, scale drift-aware SLAM, RSS 2010 (reference [23]; no registered id) | "To account for scale-drift arising in monocular SLAM, [23] proposed a keypoint-" based monocular SLAM system that represents camera poses as 3D similarity transforms. (§1.1) | none (no registered id) | n/a | Source of sim(3) exp/log/warp definitions (§2.1). |
| (prose) Kerl, Sturm, Cremers, dense visual SLAM for RGB-D (reference [14]; no registered id) | "In [14], a pose graph based RGB-D SLAM method is proposed, which also" incorporates geometric error to allow tracking through scenes with little texture. (§1.1) | none | n/a | Used for IRLS weighting schemes (§2.2) and as a comparison column in Fig. 9. |

# Connections

- Builds on (by name in prose; no registered paper id; klein2007-ptam is only positioned against, not built on, per §1.1): Engel et al. ICCV 2013 semi-dense VO [9], Strasdat et al. RSS 2010 sim(3) SLAM [23], g2o [18], ESM [3].
- Enables: no statement in this paper. (Sibling notes in this wave: forster2014-svo, murartal2015-orb-slam, engel2018-dso — relationships must be taken from their notes, not from this one.)
- Refutes / supersedes: none stated.

# Atlas update plan

Role: new page candidate (no existing page cites this paper as `sources.primary`; the verified candidate slugs on disk are `pose-estimation`, `bundle-adjustment`, `epipolar-geometry`, `feature-matching`, `optical-flow`, `lucas-kanade`, `image-pyramid`, `monocular-depth-estimation`, `orb`, `icp-registration`, `photometric-visual-servoing`, `raft`).

## NEW: lsd-slam
Type: algorithm
Category: geometry (SLAM / visual odometry; confirm against the algorithm schema's category enum)
Primary source: this paper
- Goal: monocular, feature-less (direct) SLAM with a global keyframe pose graph and scale-drift-aware sim(3) edges.
- Algorithm: the three components (Fig. 3); variance-normalised photometric residual (Eq. 12–14) with Huber norm (Eq. 15); sim(3) alignment with the depth residual (Eq. 17–19); reciprocal tracking check (Eq. 20); pose-graph energy (Eq. 21); keyframe selection (Eq. 16).
- Implementation: left-multiplied Gauss-Newton increment and IRLS (Eq. 5–9), covariance convention vs g2o, 20 × 15 coarsest pyramid level, ESM, depth-gradient-zero approximation (footnote 1).
- Remarks: benchmark table above; scale normalisation to mean inverse depth one; initialisation from random depth.
- Page criterion: a clear novel method with substantive technical contributions (sim(3) direct alignment, depth-uncertainty-aware tracking, direct SLAM pose graph) not described on any existing page — criterion met. Prerequisites candidates: `image-pyramid`, `bundle-adjustment`, `pose-estimation`, `optical-flow` (all exist). Relations: none confirmed; candidate rows are in "Stated relations" above and need user confirmation against sibling notes.

## UPDATE: bundle-adjustment (optional)
Section: Where it appears / Remarks
- LSD-SLAM optimises a pose graph over sim(3) (Eq. 21), not a reprojection-error bundle; mention only as a contrast if the page wants a direct-vs-feature note.

## UPDATE: optical-flow, image-pyramid (optional, low priority)
- Direct alignment minimises per-pixel photometric error with a coarse-to-fine pyramid starting at 20 × 15 pixels (§3.5); a one-line cross-reference only.

# Provenance

- Metadata: docs/papers/index.yaml stanza `engel2014-lsd-slam` (ECCV 2014, DOI 10.1007/978-3-319-10605-2_54).
- Cache: docs/papers/.cache/engel2014-lsd-slam.txt (703 lines, 16 pages; author copy, text extraction clean except for math) and .pdf; equations read on rendered PDF pages 4, 5, 7, 8, 10, 11 and Fig. 9 on page 13.
- Eq. 1–4: §2.1 (pp. 4–5). Eq. 5–10: §2.2 (p. 5). Eq. 11: §2.3 (p. 6). Eq. 12–14: §3.3 (p. 7). Eq. 15: §3.3 (p. 8). Eq. 16: §3.4 (p. 8). Eq. 17–19: §3.5 (p. 10). Eq. 20: §3.5 (p. 11). Eq. 21: §3.6 (p. 11).
- Benchmark table: Fig. 9, p. 13, §4.2. Convergence-radius figure: Fig. 10, p. 14, §4.3.
- Counts: 21 numbered equations; constants: 20 × 15 pixels (coarsest pyramid), ten closest keyframes for loop-closure candidates, mean inverse depth normalised to 1, 640 x 480 at 30 Hz (Fig. 3), 500 m / 6 minutes trajectory, 20 cm to 10 m inverse depth range, and the 20 cells of Fig. 9 (4 sequences × 5 methods: 15 ATE values, one 'x', four '-'; plus 4 keyframe counts).
