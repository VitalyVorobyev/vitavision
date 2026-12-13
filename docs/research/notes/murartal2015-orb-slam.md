---
paper_id: murartal2015-orb-slam
title: "ORB-SLAM: A Versatile and Accurate Monocular SLAM System"
authors: ["R. Mur-Artal", "J. M. M. Montiel", "J. D. Tardós"]
year: 2015
url: https://arxiv.org/pdf/1502.00956
created: 2026-12-13
relevant_atlas_pages: [bundle-adjustment, pose-estimation, feature-matching, epipolar-geometry, feature-descriptors, homography, ransac, orb, brief, fast-corner-detector, epnp, fundamental-matrix-eight-point, longuet-higgins-eight-point, lucas-kanade, optical-flow]
---

# Setting

Monocular visual SLAM: a single calibrated camera (intrinsics $f_u, f_v, c_u, c_v$ stored per keyframe; ORB coordinates undistorted if a distortion model is provided, §III-C) moves through an unknown scene; the system outputs a camera trajectory (keyframe poses $T_{iw}\in SE(3)$) and a sparse 3D map of points $X_{w,j}\in\mathbb{R}^3$ (App.). Monocular scale is unobservable, so trajectories are compared to ground truth after a similarity (7DoF) alignment (§VIII-B, §VIII-E). Tested at 512x384 to 752x480 and 1241x376 (KITTI) pixels (§V-A), at the native frame rate of each dataset, on an Intel Core i7-4700MQ (4 cores, 2.40 GHz), 8 GB RAM, no GPU (§VIII).

# Core idea

One feature type (ORB: oriented multi-scale FAST corners with a 256-bit descriptor) serves every task: tracking, mapping, relocalization and loop closing (§III-A). Three parallel threads (Fig. 1): tracking (per-frame pose via motion-only BA against a local map retrieved through the covisibility graph), local mapping (keyframe insertion, triangulation, local BA, culling), and loop closing (bag-of-words detection, Sim(3) validation, pose-graph optimization over a sparse "Essential Graph").

Map initialization computes a homography $H_{cr}$ and a fundamental matrix $F_{cr}$ in parallel inside RANSAC and chooses by a score ratio (Eq. 1–3), then recovers motion from the selected model and refuses to initialize unless one solution is clearly best (§IV).

Each model $M\in\{H,F\}$ is scored per RANSAC iteration with a symmetric transfer error truncated at the $\chi^2$ threshold (Eq. 2):

$$S_M=\sum_i\Big(\rho_M\big(d^2_{cr}(x^i_c,x^i_r,M)\big)+\rho_M\big(d^2_{rc}(x^i_c,x^i_r,M)\big)\Big),\quad \rho_M(d^2)=\begin{cases}\Gamma-d^2 & d^2<T_M\\ 0 & d^2\ge T_M\end{cases}$$

with $T_H=5.99$, $T_F=3.84$ and $\Gamma=T_H$. The homography is selected if $R_H = S_H/(S_H+S_F) > 0.45$ (Eq. 3), otherwise the fundamental matrix, converted to an essential matrix $E_{rc}=K^TF_{rc}K$ (Eq. 4).

Covisibility graph: undirected weighted graph over keyframes; an edge exists when two keyframes share at least 15 map points, with weight $\theta$ = number of shared points (§III-D). Essential Graph: spanning tree + covisibility edges with $\theta_{min}=100$ + loop-closure edges (§III-D). The "survival of the fittest" policy inserts keyframes generously and culls redundant keyframes and map points strictly (§III-C, §V-E, §VI-B, §VI-E).

Optimizations (all Levenberg-Marquardt in g2o, §III-B; App.):

- Bundle adjustment: $e_{i,j}=x_{i,j}-\pi_i(T_{iw},X_{w,j})$ (Eq. 5), $\pi_i=[f_{i,u}\,x/z+c_{i,u},\ f_{i,v}\,y/z+c_{i,v}]^T$ with $[x\ y\ z]^T=R_{iw}X_{w,j}+t_{iw}$ (Eq. 6), cost $C=\sum_{i,j}\rho_h(e_{i,j}^T\Omega^{-1}_{i,j}e_{i,j})$ (Eq. 7), $\rho_h$ Huber, $\Omega_{i,j}=\sigma^2_{i,j}I_{2\times2}$ the covariance associated to the scale at which the keypoint was detected. Three variants: full BA (all points and keyframes, first keyframe fixed), local BA (points in the local area optimized, a subset of keyframes fixed), motion-only BA (points fixed, only the pose).
- Sim(3) pose graph: $e_{i,j}=\log_{Sim(3)}(S_{ij}S_{jw}S_{iw}^{-1})$ (Eq. 8). $S_{ij}$ is computed from the SE(3) poses just before the optimization, with scale set to 1; for the loop-closure edge it comes from Horn's method [42]. $C=\sum_{i,j}e_{i,j}^T\Lambda_{i,j}e_{i,j}$ (Eq. 9), $\Lambda_{i,j}$ set to identity, loop keyframe fixed (7 DoF gauge).
- Relative Sim(3): $e_1=x_{1,i}-\pi_1(S_{12},X_{2,j})$, $e_2=x_{2,j}-\pi_2(S_{12}^{-1},X_{1,i})$ (Eq. 10), $C=\sum_n\rho_h(e_1^T\Omega^{-1}_{1,i}e_1)+\rho_h(e_2^T\Omega^{-1}_{2,j}e_2)$ (Eq. 11), points fixed.

# Claimed contributions

The paper lists six contributions (§I, bullets):

- C1: "Use of the same features for all tasks: tracking, mapping," relocalization and loop closing, with ORB, "real-time performance without GPUs" (§I, bullet 1).
- C2: "Real time operation in large environments." via a covisibility graph so that tracking and mapping are "focused in a local covisible area, independent of global" map size (§I, bullet 2).
- C3: Real-time loop closing by pose-graph optimization over the Essential Graph, built from a spanning tree, loop closure links and strong covisibility edges (§I, bullet 3).
- C4: Real-time relocalization "with significant invari" ance to viewpoint and illumination (§I, bullet 4).
- C5: "A new automatic and robust initialization procedure based" on model selection for planar and non-planar scenes (§I, bullet 5).
- C6: "A survival of the fittest approach to map point and" keyframe selection, "generous in the spawning but very restrictive in the culling" (§I, bullet 6).
- Stated outcome claim: "To the best of our knowledge, this is the most complete and" reliable solution to monocular SLAM (§I); better localization accuracy than the state of the art in direct methods (LSD-SLAM) (§I, §VIII-B). Source code released.
- Caveat (§VIII-B, Table III, Fig. 3): ORB-SLAM and PTAM are similar in accuracy on open trajectories (PTAM better on fr2 xyz, fr2 360 kidnap, fr3 str tex near); ORB-SLAM is more accurate when it closes large loops; PTAM was run from two manually selected initialization frames and lost track in 8 of 16 sequences (LSD-SLAM in 3).

# Assumptions

1. Static scene dominates; dynamic objects are tolerated only moderately (relocalization and lifelong runs in TUM walking sequences, §VIII-C/D). Soft.
2. Calibrated camera with known intrinsics; lens distortion removed if a model is supplied (§III-C; Eq. 4 uses $K$). Hard.
3. Sufficient texture to yield ORB features: initialization needs enough matches (§IV step 1), tracking needs at least 50 tracked points to insert a keyframe (§V-E condition 3). Hard.
4. Enough parallax: initialization is delayed until the two-view configuration is safe (§IV). The paper omits "points at infinity" (not seen with sufficient parallax) from the map (§IX-C). Soft.
5. Visual vocabulary trained offline on a large generic set of images and reused across environments (§III-E, citing [11] for general performance). Soft.
6. Constant velocity motion model for the initial pose prediction, with a wider search fallback (§V-B). Soft.
7. Measurement noise: standard deviation of 1 pixel assumed for the $\chi^2$ thresholds in initialization (§IV step 2); BA uses scale-dependent $\sigma_{i,j}^2$ (App.). Soft.

# Failure regime

Stated by the paper:

- Pure planar scenes with the twofold ambiguity: initialization refuses (fr3 nstr tex far, "ambiguity detected" in Table III) (§VIII-B).
- KITTI 01 (highway with few trackable close objects) is not processed (Table V "X"; §VIII-E).
- Sequences with strong rotations, no texture or no motion were excluded from the TUM comparison as not suitable for pure monocular SLAM (§VIII-B).
- KITTI 08 has no loops so scale drift is not corrected; RMSE 46.58 m, "5%" error relative to dimensions (Table V; §VIII-E). KITTI 09 loop is detectable in only a few frames and "our system not always detects it" (§VIII-E).
- NewCollege: the large loop on the right is traversed in opposite directions and the place recognizer finds no closure (§VIII-A, Fig. 6).
- Before loop closure, "the solution is so far from the optimal, that BA has" convergence problems: 100 BA iterations on KITTI 09 still give 18.82 m RMSE vs 8.36 m for Essential Graph with $\theta_{min}=100$ (Table VI, §VIII-E).
- Discussion of direct-method advantages the paper concedes: robustness to blur, low texture and high-frequency texture such as asphalt; denser maps (§IX-B).

# Numerical sensitivity

- Initialization uses normalized DLT (4 points per RANSAC iteration) and normalized 8-point (8 points) with the same prefixed iteration count for both models (§IV step 2); the iteration count value is not given in the text (?).
- The threshold $T_M$ depends on the assumed 1 px std. dev. (§IV step 2).
- BA error is weighted by the pyramid scale of the detected keypoint ($\sigma^2_{i,j}$) and passed through a Huber cost (App., Eq. 7).
- Sim(3) pose-graph information matrix is set to the identity (Eq. 9, App.), described as "a rough approximation of a full BA" (App.).
- The choice of $\theta_{min}$ does not significantly affect accuracy but reduces time: edges 890 ($\theta_{min}=200$) to 6663 ($\theta_{min}=15$) at 8.36–8.95 m RMSE, 0.38–0.94 s (Table VI).
- Tracking thresholds: map point accepted in search if $v\cdot n\ge\cos 60^\circ$ and $d\in[d_{min},d_{max}]$ (§V-D).

# Applicability

- Use when (paper's claims): monocular camera, indoor hand-held, car and robot trajectories, small and large environments, operation needing relocalization and loop closing (§I, §IX-A).
- Don't use when: scale-metric output is required without extra information (monocular, 7DoF drift, §VII-B); pure rotation / low parallax, or a planar scene in the twofold-ambiguity configuration, at start (initialization waits, §IV); dense reconstruction needed (sparse map; §IX-C).
- Compared against (paper): PTAM, LSD-SLAM, RGBD-SLAM (TUM, §VIII-B/C); Lim et al. [25] qualitatively on KITTI (§VIII-E).

Key numbers (Provenance in the table locators):

| Quantity | Value | Where |
|---|---|---|
| ORB pyramid | 8 levels, scale factor 1.2 | §V-A |
| Corners per frame | 1000 (512x384 to 752x480), 2000 (KITTI 1241x376); at least 5 per grid cell | §V-A |
| $T_H$, $T_F$, $\Gamma$ | 5.99, 3.84, $=T_H$ | §IV step 2 |
| Homography threshold | $R_H>0.45$ | Eq. 3, §IV step 3 |
| Homography motion hypotheses | 8 (Faugeras et al.); fundamental: 4 (SVD) | §IV step 4 |
| Covisibility edge | at least 15 shared points | §III-D |
| Essential Graph $\theta_{min}$ | 100 | §III-D |
| Loop-candidate covisibility $\theta_{min}$ | 30 | §VII-A |
| Loop candidate consistency | 3 consecutive consistent candidates | §VII-A |
| Place recognition returns | keyframes scoring higher than 75% of the best | §III-E |
| BoW vocabulary tree level used for matching constraint | second of six | §III-E |
| Keyframe insertion | more than 20 frames since relocalization; local mapping idle or more than 20 frames since last keyframe; at least 50 tracked points; fewer than 90% of $K_{ref}$ points | §V-E |
| Map point test | found in more than 25% of predicted frames; if more than one keyframe since creation, seen from at least three keyframes | §VI-B |
| Viewing-angle gate | $v\cdot n < \cos 60^\circ$ rejected | §V-D |
| Keyframe culling | 90% of its map points seen in at least three other keyframes at same or finer scale | §VI-E |
| Pose graph LM iterations | 10 | Table VI footnote |
| NewCollege tracking median times | ORB 11.10 ms; initial pose 3.38 ms; local map 14.84 ms; total 30.57 ms | Table I |
| NewCollege local mapping medians | map point creation 66.79 ms; local BA 296.08 ms; total 383.59 ms | Table I |
| NewCollege loop 6 | 4496 keyframes, 21797 edges, total 4.69 s | Table II |
| TUM keyframe RMSE (cm), ORB-SLAM / PTAM / LSD-SLAM | fr1 xyz 0.90 / 1.15 / 9.00; fr2 xyz 0.30 / 0.20 / 2.15; fr1 desk 1.69 / X / 10.65; fr3 long office 3.45 / X / 38.53 | Table III |
| Relocalization recall (fr2 xyz) | PTAM 34.9%, ORB-SLAM 78.4% | Table IV |
| Relocalization recall (fr3 walking xyz) | PTAM 0.0%, ORB-SLAM 77.9% | Table IV |
| KITTI RMSE (m) | 00: 6.68; 02: 21.75; 05: 8.23; 06: 14.68; 07: 3.36; 08: 46.58; 09: 7.62; 10: 8.68; 01 failed | Table V |
| KITTI 09 loop strategies RMSE (m) | none 48.77; BA(100) 18.82; EG(100) 8.36; EG(100)+BA(20) 7.22 | Table VI |
| Text claims | tracking about 25–30 Hz (§VIII-A); abstract "27 sequences" | §VIII-A, abstract |

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| klein2007-ptam | "In this work we build on the main ideas of PTAM, the" (§I); PTAM "does not detect large loops, and the relocalization" is based on thumbnails with low viewpoint invariance (§II-C); "The main contribution of our work is to expand the versatility" of PTAM (§IX-A) | feeds_into (PTAM -> ORB-SLAM) — or `extended_by` from PTAM; Rule A does not apply (PTAM not a strict subset: ORB-SLAM redesigned "from scratch") | medium | Paper says "design from scratch"; do not use `generalized_by`/historical without the user's call. PTAM has a note, no atlas page yet. |
| engel2014-lsd-slam | "localization accuracy is significantly lower than in our system" (§II-C, with the quote's continuation on the next line); evidence in Table III | compared_with | medium | Feature-based vs direct monocular SLAM; peer practitioner choice. The paper itself says future SLAM "should incorporate the best of both approaches" (§IX-B). First 10 LSD-SLAM keyframes discarded; Engel et al. reported the opposite PTAM-vs-LSD-SLAM ordering on fr2 xyz (24.28 cm), not reproduced here (§VIII-B). |
| forster2014-svo | "However no loop detection is performed and" the implementation is mainly for downward looking cameras (§II-C) | compared_with (weak) | low | Only a positioning remark, no experiments. Probably no edge. |
| rublee2011-orb | "We chose ORB [9], which are oriented multi-scale FAST" corners with a 256 bits descriptor (§III-A) | none (the paper uses ORB as a component); an ORB-to-ORB-SLAM `feeds_into` is plausible (ORB incorporated as a named building block) | medium | Chronology holds (2011 <= 2015). |
| triggs2000-bundle-adjustment | BA [1] (Triggs et al.) used as full, local and motion-only BA (App.); the "gold standard" remark (§VIII-B) cites [2] (Hartley–Zisserman), not [1] | none (usage) | low | Concept page `bundle-adjustment` carries this. |
| Strasdat 2010 "Scale drift-aware large scale monocular SLAM" [6] (no registered paper id found) | "the idea of loop closing with 7DoF pose graph optimization" is taken from this work and applied to the Essential Graph (§II-C) | none (no page) | -- | Paper id absent from index.yaml. |
| Gálvez-López and Tardós DBoW2 [5] (no registered paper id found) | DBoW2 used BRIEF, which is neither rotation nor scale invariant, "limited the system to in-plane" trajectories (§II-A) | none (no page) | -- | |
| Lim et al. [25] (no id) | "the choice of BRIEF limits the system to in-plane trajectories." (§II-C) | none | -- | Qualitative KITTI comparison only (§VIII-E). |

# Connections

- Builds on: [klein2007-ptam, rublee2011-orb, engel2014-lsd-slam (compared, not built upon), triggs2000-bundle-adjustment, nister2004-five-point (cited as an alternative initialization, not used)]
- Enables: [murartal2017-orb-slam2, campos2021-orb-slam3] (note's inference from sibling wave papers; this paper does not cite them)
- Refutes / supersedes: none stated.

# Atlas update plan

Role: new page candidate and supplementary update to several concept pages.

## NEW: orb-slam
Type: algorithm
Category: SLAM / visual odometry (? — confirm against the schema's category list)
Primary source: this paper
Criterion: a clear, named system with several substantive contributions not described elsewhere in the Atlas (covisibility graph, Essential Graph, H/F model-selection initialization, survival-of-the-fittest keyframe policy). Note: a page that spans ORB-SLAM, ORB-SLAM2 and ORB-SLAM3 may be preferred by the orchestrator; sibling notes decide.
- Goal: sparse real-time monocular SLAM with relocalization and loop closing.
- Algorithm: three threads; Eq. 1–4 initialization; Eq. 5–11 optimizations; covisibility vs Essential Graph; keyframe insertion and culling conditions.
- Implementation: key thresholds from the table above; BoW place recognition (DBoW2, vocabulary trained offline).
- Remarks: failure regime as listed above; paper's direct-vs-feature discussion (§IX-B) only as the paper's argument, not as settled fact.
- Relations (proposals, unconfirmed): see Stated relations table; nothing confirmed.
- References: this paper; rublee2011-orb; klein2007-ptam; triggs2000-bundle-adjustment.

## UPDATE: orb
Section: Remarks (or Related). One bullet: ORB used as the single feature for tracking, mapping, relocalization and place recognition in ORB-SLAM, with 8 pyramid levels at scale 1.2 (§V-A). Only if the orchestrator wants a downstream pointer; the page itself describes the descriptor (Rublee 2011).

## UPDATE: bundle-adjustment
Section: Where it appears / Remarks. Full, local and motion-only BA variants with Huber cost and scale-dependent covariance (App., Eq. 5–7); BA convergence problems before loop closure and Essential Graph as alternative (Table VI).

## UPDATE: pose-estimation
Section: Where it appears. Relocalization by RANSAC with PnP (EPnP cited [41]) over BoW keyframe candidates (§V-C); Sim(3) from 3D–3D matches with Horn's method inside RANSAC (§VII-B).

## UPDATE: epipolar-geometry / homography / fundamental-matrix-eight-point
Section: Applications. Parallel H and F estimation with model selection $R_H>0.45$ and the symmetric-transfer score (Eq. 1–4, §IV); notes the twofold planar ambiguity (Longuet-Higgins [27]).

## UPDATE: feature-matching
Section: Applications. BoW-node-constrained matching (second of six tree levels) and orientation consistency test (§III-E).

No updates proposed for lucas-kanade / optical-flow: the paper does not use them (it does cite optical flow only in describing Strasdat et al. [6], §II-C).

# Provenance

All from `docs/papers/.cache/murartal2015-orb-slam.txt` (pdftotext) cross-checked against `murartal2015-orb-slam.html` (ar5iv LaTeX) for equations; tables from the `.txt` and checked against the PDF.

- Contributions: §I, bullet list. Related work: §II-A (place recognition), §II-B (initialization), §II-C (monocular SLAM).
- Architecture: §III-A feature choice, §III-B threads and g2o, §III-C map points/keyframes, §III-D graphs, §III-E BoW.
- Initialization: §IV, Eq. 1–4; steps 1–5.
- Tracking: §V-A..E; Local mapping: §VI-A..E; Loop closing: §VII-A..D.
- Experiments: §VIII-A (Tables I, II), §VIII-B (Table III), §VIII-C (Table IV, Fig. 7), §VIII-D (Figs. 9, 10), §VIII-E (Table V, Table VI, Figs. 11–13).
- Discussion: §IX-A..C. Appendix: Eq. 5–11.
- Not verified: the number of RANSAC iterations in initialization (not stated in text); Table III RGBD-SLAM column and the contents of Figs 3, 5, 8 (images).
