---
title: "ORB-SLAM"
date: 2026-12-13
summary: "Monocular feature-based SLAM that uses one feature, ORB, for tracking, mapping, relocalization and loop closing: three parallel threads, a covisibility graph that keeps work local, automatic homography-or-fundamental initialization, and Sim(3) pose-graph loop closing over a sparse Essential Graph."
tags: ["classical", "optimization", "pose-estimation", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, orb, bundle-adjustment, pose-estimation, epipolar-geometry, homography, feature-matching, ransac]
failureModes: []
relations:
  - type: extended_by
    target: orb-slam2
    confidence: high
  - type: compared_with
    target: dso
    confidence: medium
    caution: "DSO is visual odometry; its comparison disabled ORB-SLAM's explicit loop closure and relocalisation, keeping local and global BA."
sources:
  primary: murartal2015-orb-slam
  references: [klein2007-ptam, engel2014-lsd-slam, rublee2011-orb, triggs2000-bundle-adjustment, engel2018-dso]
  notes: |
    Mur-Artal, Montiel and Tardos, IEEE T-RO 2015. Feature choice and
    graphs (Sec. III), automatic initialization (Sec. IV, Eq. 1-4),
    tracking (Sec. V), local mapping (Sec. VI), loop closing (Sec. VII),
    experiments (Sec. VIII, Tables I-VI), discussion (Sec. IX), and the
    optimization appendix (Eq. 5-11).
---

# Goal

Estimate, from a single calibrated camera, a trajectory and a sparse 3D map of points in an unknown scene, in real time on a CPU, with relocalization after tracking loss and loop closing when a place is revisited. The output is a set of keyframe poses $T_{iw}\in SE(3)$ and map points $\mathbf{X}_{w,j}\in\mathbb{R}^3$. Monocular scale is unobservable, so a trajectory is compared with ground truth only after a similarity (7 DoF) alignment (§VIII-B, §VIII-E). The paper's defining choice is to use one feature type, ORB (oriented multi-scale FAST corners with a 256-bit descriptor), for every task: tracking, mapping, relocalization and loop closing (§III-A). The system builds on the main ideas of [PTAM](/atlas/ptam) but was redesigned from scratch (§I, §IX-A).

# Algorithm

Conventions. $T_{iw}=(R_{iw},\mathbf{t}_{iw})$ maps a world point into the frame of camera $i$, $\mathbf{X}_{i}=R_{iw}\mathbf{X}_{w}+\mathbf{t}_{iw}$. The intrinsics $f_u,f_v,c_u,c_v$ are stored per keyframe; ORB coordinates are undistorted when a distortion model is given (§III-C). Pixel coordinates $\mathbf{x}$ are in pixels.

## Three threads

The system runs three parallel threads (Fig. 1, §III-B), with all optimization by Levenberg–Marquardt in g2o:

1. **Tracking** estimates the camera pose at every frame by motion-only bundle adjustment against a local map retrieved through the covisibility graph, and decides when to insert a keyframe.
2. **Local mapping** inserts keyframes, triangulates new points, runs local bundle adjustment and culls redundant keyframes and points.
3. **Loop closing** detects loops with a bag-of-words place recognizer, validates them with a Sim(3) transformation and corrects the map by pose-graph optimization over the Essential Graph.

The policy for map growth is "survival of the fittest": keyframes and points are inserted generously and culled strictly (§III-C, §V-E, §VI-B, §VI-E).

## Features and map

ORB is extracted on an 8-level pyramid with scale factor 1.2; 1000 corners per frame are used for 512x384 to 752x480 images and 2000 for KITTI 1241x376, aiming for at least 5 corners per grid cell, with the detector threshold adapted per cell (§V-A). The map stores 3D points and keyframes. Each keyframe stores its pose and its camera intrinsics (§III-C).

## Covisibility graph, spanning tree and Essential Graph

The **covisibility graph** is an undirected weighted graph whose nodes are keyframes. Two keyframes are joined by an edge if they observe at least 15 common map points; the weight $\theta$ is the number of shared points (§III-D). Tracking and local mapping use only the local covisible area, so their cost does not depend on the global map size (§I, contribution 2).

The **Essential Graph** is a sparse subgraph used for loop correction. It contains the spanning tree of keyframes, the covisibility edges with $\theta\ge\theta_{min}=100$, and the loop-closure edges (§III-D). Its edge count falls from 6663 ($\theta_{min}=15$) to 890 ($\theta_{min}=200$) on KITTI 09 at 8.36–8.95 m RMSE and 0.38–0.94 s optimization time, so $\theta_{min}$ does not significantly affect accuracy but reduces time (Table VI).

## Automatic initialization

Initialization computes, in parallel inside RANSAC, a homography $H_{cr}$ and a fundamental matrix $F_{cr}$ between the current frame $c$ and the reference frame $r$ (normalized DLT from 4 points and normalized 8-point from 8 points, with the same number of RANSAC iterations for both; the count is not stated, §IV). Each model $M\in\{H,F\}$ is scored by a symmetric transfer error truncated at the $\chi^2$ threshold (Eq. 2):

$$
S_M=\sum_i\Big(\rho_M\big(d^2_{cr}(\mathbf{x}^i_c,\mathbf{x}^i_r,M)\big)+\rho_M\big(d^2_{rc}(\mathbf{x}^i_c,\mathbf{x}^i_r,M)\big)\Big),\quad
\rho_M(d^2)=\begin{cases}\Gamma-d^2 & d^2<T_M\\ 0 & d^2\ge T_M\end{cases}
$$

where $\mathbf{x}^i_c,\mathbf{x}^i_r$ are the $i$-th matched points in the two frames, $d^2_{cr}$ and $d^2_{rc}$ are the squared symmetric-transfer distances under model $M$, $T_H=5.99$, $T_F=3.84$ (a 1 pixel standard deviation is assumed) and $\Gamma=T_H$. The homography is selected if

$$
R_H=\frac{S_H}{S_H+S_F}>0.45 \tag{3}
$$

and the fundamental matrix otherwise, which is converted to an essential matrix with the intrinsics $K$ (Eq. 4):

$$
E_{rc}=K^{T}F_{rc}K .
$$

Motion is then recovered from the selected model: 8 hypotheses from the homography (Faugeras et al.) or 4 from the essential matrix by SVD (§IV step 4). The system refuses to initialize unless one solution is clearly best, so low parallax or the planar twofold-ambiguity configuration delays initialization instead of producing a corrupted map (§IV). Pure planar scenes of that kind were refused on fr3 nstr tex far (Table III, "ambiguity detected").

## Tracking

The initial pose is predicted with a constant-velocity model, with a wider search as fallback (§V-B). Local-map points are projected and accepted only if the viewing ray satisfies $\mathbf{v}\cdot\mathbf{n}\ge\cos 60^\circ$ ($\mathbf{v}$ the viewing ray, $\mathbf{n}$ the point's mean viewing direction) and the distance $d\in[d_{min},d_{max}]$ (§V-D). If tracking is lost, relocalization queries the bag-of-words recognizer for candidate keyframes and solves PnP (EPnP) inside RANSAC for each (§V-C).

A new keyframe is inserted when all of the following hold (§V-E): more than 20 frames since the last relocalization; local mapping is idle or more than 20 frames have passed since the last keyframe; at least 50 points are tracked; and fewer than 90% of the reference keyframe's points $K_{ref}$ are tracked.

## Local mapping

Local mapping inserts keyframes, triangulates new points and culls redundant ones (§III-B). A new map point is kept only if it is found in more than 25% of the frames in which it is predicted visible and, when more than one keyframe has passed since its creation, it is observed from at least three keyframes (§VI-B). A keyframe is culled if 90% of its map points are seen in at least three other keyframes at the same or a finer scale (§VI-E). Local bundle adjustment optimizes the points of the local area with a subset of keyframes held fixed.

## Place recognition and loop closing

Place recognition uses a bag-of-words (DBoW2) built from a vocabulary trained offline on a large generic image set and reused across environments (§III-E). A query returns keyframes scoring higher than 75% of the best score; correspondences are constrained to the second of six vocabulary-tree levels and filtered by an orientation consistency test (§III-E).

For loop detection, the lowest bag-of-words similarity $s_{min}$ between the current keyframe and its covisibility neighbours ($\theta_{min}=30$) is used as a threshold: database results scoring below $s_{min}$ are discarded, keyframes directly connected to the current keyframe are excluded, and a loop is accepted only after three consecutive consistent candidates (connected in the covisibility graph) are detected (§VII-A). For each candidate a Sim(3) transformation is computed from 3D–3D matches with Horn's method inside RANSAC (§VII-B). The loop is then corrected by pose-graph optimization over the Essential Graph (§VII); the relative Sim(3) problem of Eq. 10–11 is given below.

## Optimization problems (Appendix)

**Reprojection error and bundle adjustment.** For keyframe $i$ observing point $j$ at pixel $\mathbf{x}_{i,j}$:

$$
\mathbf{e}_{i,j}=\mathbf{x}_{i,j}-\pi_i(T_{iw},\mathbf{X}_{w,j}), \tag{5}
$$

$$
\pi_i(T_{iw},\mathbf{X}_{w,j})=\begin{bmatrix} f_{i,u}\,x/z+c_{i,u}\\ f_{i,v}\,y/z+c_{i,v}\end{bmatrix},\qquad
\begin{bmatrix}x\\y\\z\end{bmatrix}=R_{iw}\mathbf{X}_{w,j}+\mathbf{t}_{iw}, \tag{6}
$$

$$
C=\sum_{i,j}\rho_h\big(\mathbf{e}_{i,j}^{T}\,\Omega^{-1}_{i,j}\,\mathbf{e}_{i,j}\big). \tag{7}
$$

Here $\rho_h$ is the Huber cost and $\Omega_{i,j}=\sigma^2_{i,j}I_{2\times2}$ is the covariance associated to the pyramid scale at which the keypoint was detected. Three variants share this cost: full BA (all points and keyframes, first keyframe fixed), local BA (points of the local area optimized, a subset of keyframes fixed) and motion-only BA (points fixed, only the pose optimized).

**Sim(3) pose graph.** With $S_{iw}$ the Sim(3) of keyframe $i$, the error and cost are

$$
\mathbf{e}_{i,j}=\log_{Sim(3)}\big(S_{ij}\,S_{jw}\,S_{iw}^{-1}\big), \tag{8}
$$

$$
C=\sum_{i,j}\mathbf{e}_{i,j}^{T}\,\Lambda_{i,j}\,\mathbf{e}_{i,j}. \tag{9}
$$

$S_{ij}$ is the relative Sim(3) constraint between keyframes $i$ and $j$. It is computed from the SE(3) poses just before the optimization, with scale set to 1; for the loop-closure edge it comes from Horn's method. $\Lambda_{i,j}$ is set to the identity and the loop keyframe is fixed to remove the 7 DoF gauge. The paper calls this pose-graph optimization a rough approximation of a full BA, but shows that it converges significantly faster and better than BA (§VIII-E). In the KITTI 09 comparison every Essential Graph optimization runs 10 Levenberg–Marquardt iterations (Table VI).

**Relative Sim(3).** For matched points $\mathbf{x}_{1,i}\leftrightarrow\mathbf{x}_{2,j}$ with 3D positions $\mathbf{X}_{1,i},\mathbf{X}_{2,j}$ in the two cameras, the Sim(3) $S_{12}$ is optimized with the points fixed, with errors

$$
\mathbf{e}_1=\mathbf{x}_{1,i}-\pi_1(S_{12},\mathbf{X}_{2,j}),\qquad
\mathbf{e}_2=\mathbf{x}_{2,j}-\pi_2(S_{12}^{-1},\mathbf{X}_{1,i}), \tag{10}
$$

$$
C=\sum_n\Big(\rho_h\big(\mathbf{e}_1^{T}\Omega^{-1}_{1,i}\mathbf{e}_1\big)+\rho_h\big(\mathbf{e}_2^{T}\Omega^{-1}_{2,j}\mathbf{e}_2\big)\Big). \tag{11}
$$

# Implementation

Key thresholds as stated in the paper:

| Quantity | Value | Where |
|---|---|---|
| ORB pyramid | 8 levels, factor 1.2 | §V-A |
| $T_H$, $T_F$, $\Gamma$ | 5.99, 3.84, $=T_H$ | §IV step 2 |
| Homography selection | $R_H>0.45$ | Eq. 3 |
| Covisibility edge | at least 15 shared points | §III-D |
| Essential Graph $\theta_{min}$ | 100 | §III-D |
| Neighbours setting the minimum loop score $s_{min}$ | covisibility $\theta_{min}=30$; 3 consecutive consistent candidates | §VII-A |
| Place recognition | keyframes scoring above 75% of the best | §III-E |
| Keyframe insertion | more than 20 frames since relocalization; at least 50 tracked points; fewer than 90% of $K_{ref}$ points | §V-E |
| Map point test | seen in more than 25% of predicted frames; at least 3 keyframes | §VI-B |
| Keyframe culling | 90% of points seen in at least 3 other keyframes | §VI-E |

The following snippet is this page's own illustration of Eq. 2 and Eq. 3, not code from the paper.

```rust
const T_H: f64 = 5.99;
const T_F: f64 = 3.84;
const GAMMA: f64 = T_H;

/// rho_M(d2) of Eq. 2: truncated score, `t` is T_H or T_F.
fn rho(d2: f64, t: f64) -> f64 {
    if d2 < t { GAMMA - d2 } else { 0.0 }
}

/// S_M of Eq. 2 given the squared transfer errors (d2_cr, d2_rc) per match.
fn score(d2: &[(f64, f64)], t: f64) -> f64 {
    d2.iter().map(|&(a, b)| rho(a, t) + rho(b, t)).sum()
}

/// Eq. 3: true selects the homography, false the fundamental matrix.
fn select_homography(s_h: f64, s_f: f64) -> bool {
    s_h / (s_h + s_f) > 0.45
}
```

# Remarks

- Evaluation conditions: Intel Core i7-4700MQ (4 cores, 2.40 GHz), 8 GB RAM, no GPU, at the native frame rate of each dataset (§VIII). Median NewCollege times (Table I): ORB extraction 11.10 ms, initial pose 3.38 ms, local map tracking 14.84 ms, total tracking 30.57 ms; local mapping 383.59 ms in total, of which local BA 296.08 ms. The text reports tracking at about 25–30 Hz (§VIII-A).
- TUM keyframe trajectory RMSE in cm after 7 DoF alignment (Table III), ORB-SLAM / PTAM / LSD-SLAM: fr1 xyz 0.90 / 1.15 / 9.00; fr2 xyz 0.30 / 0.20 / 2.15; fr1 desk 1.69 / X / 10.65; fr3 long office 3.45 / X / 38.53 (X: tracking lost). The paper's own caveats (§VIII-B, Table III, Fig. 3): accuracy of ORB-SLAM and PTAM is similar on open trajectories and PTAM is better on fr2 xyz, fr2 360 kidnap and fr3 str tex near; ORB-SLAM is more accurate when it closes large loops; PTAM was run from two manually selected initialization frames and lost track in 8 of 16 sequences, LSD-SLAM in 3. The first 10 LSD-SLAM keyframes were discarded, and Engel et al. had reported the opposite PTAM-versus-LSD-SLAM ordering on fr2 xyz (24.28 cm), not reproduced by these authors. The paper describes [PTAM](/atlas/ptam) as not detecting large loops with relocalization based on low-viewpoint-invariance thumbnails (§II-C), and [LSD-SLAM](/atlas/lsd-slam) localization accuracy as significantly lower (§II-C), with Table III as evidence.
- Relocalization recall (Table IV), PTAM / ORB-SLAM: fr2 xyz 34.9% / 78.4%; fr3 walking xyz 0.0% / 77.9%.
- KITTI RMSE in m (Table V): 00 6.68; 02 21.75; 05 8.23; 06 14.68; 07 3.36; 08 46.58; 09 7.62 (only runs in which the loop was detected, §VIII-E); 10 8.68; sequence 01 failed. KITTI 09 loop strategies (Table VI): none 48.77 m; BA with 100 iterations 18.82 m; Essential Graph ($\theta_{min}=100$) 8.36 m; Essential Graph plus 20 BA iterations 7.22 m. Before the loop is closed the solution is so far from the optimum that BA has convergence problems, which motivates the pose graph. The largest NewCollege loop (loop 6) has 4496 keyframes and 21797 Essential Graph edges and takes 4.69 s in total (Table II).
- Failure regime stated by the paper: pure-planar scenes in the twofold ambiguity are refused at initialization; KITTI 01 (highway, few trackable close objects) is not processed; sequences with strong rotation, no texture or no motion were excluded from the TUM comparison as unsuitable for pure monocular SLAM (§VIII-B); KITTI 08 has no loops, so scale drift is not corrected (46.58 m RMSE, about 5% error relative to dimensions); the KITTI 09 loop is visible in few frames and is not always detected (§VIII-E); on NewCollege the large loop traversed in opposite directions yields no closure (§VIII-A, Fig. 6). Scale-metric output requires extra information because of 7 DoF drift (§VII-B), the map is sparse (§IX-C), and points at infinity, not seen with sufficient parallax, are omitted from the map (§IX-C).
- Assumptions: a mostly static scene (dynamic objects tolerated only moderately, §VIII-C/D), a calibrated camera, enough texture for ORB features, and an offline-trained vocabulary.
- The paper concedes that direct methods are more robust to blur, low texture and high-frequency texture such as asphalt and produce denser maps, and argues that future SLAM should incorporate the best of both approaches (§IX-B).
- For the choice between this system and LSD-SLAM, see [When to choose LSD-SLAM over ORB-SLAM](/atlas/lsd-slam#when-to-choose-lsd-slam-over-orb-slam).

## When to choose ORB-SLAM over DSO

[DSO](/atlas/dso) minimises a photometric error over sparse points; ORB-SLAM matches ORB features. The head-to-head numbers come from the DSO authors' evaluation (DSO §4), not from the ORB-SLAM authors.

- Choose ORB-SLAM when loop closing and relocalisation are needed: it is a full SLAM system with wide-baseline loop closing and relocalisation (ORB abstract), while DSO is designed as pure visual odometry (DSO §4.1).
- Choose ORB-SLAM on cameras that are not photometrically calibrated and revisit places. On EuRoC MAV (DSO §4.1, Fig. 10), where images are not photometrically calibrated and paths are revisited, ORB-SLAM achieves better accuracy but lower robustness; when it may only match keypoints seen in the last 10 s, it is similar to DSO in accuracy and less robust.
- Choose ORB-SLAM for rolling shutter or imprecise intrinsics (DSO §4.3, Fig. 20): the indirect approach is significantly more robust to geometric noise. for geometric noise $\delta_g>1.5$ DSO's optimisation likely fails entirely, which the authors say a coarser pyramid level can alleviate, and a standard rolling shutter exceeds $\delta_g=3$; the DSO paper calls indirect methods superior for smartphones and off-the-shelf webcams.
- Choose DSO on geometrically precise machine-vision cameras (global shutter, precise lenses; DSO §4.3, §5), ideally photometrically calibrated (DSO §4.1–4.2), where the direct approach offers superior performance (DSO §4.3); DSO clearly outperforms ORB-SLAM on TUM-monoVO and ICL-NUIM (DSO §4.1), is only slightly more robust to photometric noise (DSO §4.3), and tracks low-texture scenes where indirect approaches fail (DSO §4.4).
- Video only for DSO: its authors expect the greatly increased non-convexity of the direct model to restrict it to video processing (DSO §5). Neither paper evaluates ORB-SLAM on unordered images, which is also a sequential video system (ORB §V-B).
- ORB-SLAM's own case for features, written about DTAM and LSD-SLAM and not about DSO (ORB §IX-B): features match over a wide baseline while photometric consistency limits it, and direct methods not modelled for it are affected by rolling shutter, auto-gain and auto-exposure (DSO's photometric calibration addresses the exposure part, DSO §2). The same section concedes that direct methods are more robust to blur, low texture and high-frequency texture.
- Evaluation caveats (DSO §4): the comparison disabled ORB-SLAM's explicit loop-closure detection and relocalisation while keeping local and global bundle adjustment; it was mostly not real-time, with ORB-SLAM run on video played at 20 % speed; on ICL-NUIM ORB-SLAM's FAST threshold was lowered to 2 and DSO's gradient threshold set to 3.

# References

1. R. Mur-Artal, J. M. M. Montiel, J. D. Tardós. *ORB-SLAM: A Versatile and Accurate Monocular SLAM System.* IEEE Transactions on Robotics, 2015. [arXiv:1502.00956](https://arxiv.org/pdf/1502.00956)
2. G. Klein, D. Murray. *Parallel Tracking and Mapping for Small AR Workspaces.* ISMAR, 2007.
3. J. Engel, T. Schöps, D. Cremers. *LSD-SLAM: Large-Scale Direct Monocular SLAM.* ECCV, 2014.
4. E. Rublee, V. Rabaud, K. Konolige, G. Bradski. *ORB: An efficient alternative to SIFT or SURF.* ICCV, 2011.
5. B. Triggs, P. McLauchlan, R. Hartley, A. Fitzgibbon. *Bundle Adjustment — A Modern Synthesis.* Vision Algorithms: Theory and Practice, 2000.
6. J. Engel, V. Koltun, D. Cremers. *Direct Sparse Odometry.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 2018. [arXiv:1607.02565](https://arxiv.org/abs/1607.02565)
