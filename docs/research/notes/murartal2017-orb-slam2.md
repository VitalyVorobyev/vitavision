---
paper_id: murartal2017-orb-slam2
title: "ORB-SLAM2: An Open-Source SLAM System for Monocular, Stereo, and RGB-D Cameras"
authors: ["R. Mur-Artal", "J. D. Tardós"]
year: 2017
url: https://arxiv.org/pdf/1610.06475
created: 2026-12-13
relevant_atlas_pages: [orb, bundle-adjustment, pose-estimation, feature-matching, feature-descriptors, icp-registration, epipolar-geometry]
---

# Setting

Feature-based visual SLAM for three sensor types: monocular, rectified stereo, and RGB-D (§I, §III). Inputs: image stream(s) plus calibration (focal lengths, principal point, stereo baseline $b$); for RGB-D, a depth map, with the projector-to-IR-camera baseline approximated as 8 cm for Kinect and Asus Xtion (§III-A, after Eq. 1). Stereo images are assumed rectified so epipolar lines are horizontal (§III-A). Outputs: camera trajectory, a sparse globally consistent map, loop closure, relocalization and map reuse; stereo/RGB-D give metric scale, monocular does not (§I, §III-D). Runs in real time on a CPU (abstract; Table IV). Tested on KITTI, EuRoC and TUM RGB-D (§IV).

# Core idea

ORB-SLAM2 extends the authors' monocular ORB-SLAM (paper id `murartal2015-orb-slam`, ref [1]) so that stereo and RGB-D input is reduced to a common feature representation; after pre-processing "The input images are then discarded" (§III-A). Three parallel threads: tracking (motion-only BA against the local map), local mapping (local BA), loop closing (pose-graph optimisation, then a fourth thread for full BA) (§III, Fig. 2). Monocular input is handled as in ORB-SLAM (Fig. 2 caption), and the paper refers to [1] for the detailed description of each system block (§III). Features are ORB used for tracking, mapping and place recognition; place recognition is DBoW2 (ref [16]); a covisibility graph and minimum spanning tree structure the keyframes (§III). Keypoints are of three kinds: monocular $\mathbf{x}_m=(u_L,v_L)$, stereo $\mathbf{x}_s=(u_L,v_L,u_R)$, the latter split into close/far at depth 40 baselines (§III-A). Close points are triangulated from one frame and give scale, translation and rotation; monocular keypoints (no stereo match or invalid depth) are triangulated only from multiple views and give no scale (§III-A). For stereo, ORB is extracted in both images, each left ORB is matched in the right image along the row, and $u_R$ is subpixel refined by patch correlation (§III-A). RGB-D depth is converted to a virtual right coordinate

$$u_R = u_L - \frac{f_x b}{d} \tag{1}$$

so stereo and RGB-D features are handled identically downstream (§III-A, Eq. 1). Bundle adjustment uses Levenberg–Marquardt in g2o (ref [19]) with a Huber robust cost in three forms: motion-only, local, full (§III-C):

$$\{\mathbf{R},\mathbf{t}\}=\operatorname*{argmin}_{\mathbf{R},\mathbf{t}}\sum_{i\in\mathcal{X}}\rho\left(\left\|\mathbf{x}^{i}_{(\cdot)}-\pi_{(\cdot)}(\mathbf{R}\mathbf{X}^{i}+\mathbf{t})\right\|^{2}_{\Sigma}\right)\tag{2}$$

with $\pi_m([X,Y,Z]^\top)=[f_x X/Z+c_x,\ f_y Y/Z+c_y]^\top$ and $\pi_s([X,Y,Z]^\top)=[f_x X/Z+c_x,\ f_y Y/Z+c_y,\ f_x (X-b)/Z+c_x]^\top$ (Eq. 3). Local BA optimises covisible keyframes $\mathcal{K}_L$ and the points $\mathcal{P}_L$ they see; other keyframes $\mathcal{K}_F$ observing $\mathcal{P}_L$ contribute to the cost but are held fixed:

$$\{\mathbf{X}^i,\mathbf{R}_l,\mathbf{t}_l\mid i\in\mathcal{P}_L,l\in\mathcal{K}_L\}=\operatorname*{argmin}\sum_{k\in\mathcal{K}_L\cup\mathcal{K}_F}\sum_{j\in\mathcal{X}_k}\rho(E_{kj}),\quad E_{kj}=\left\|\mathbf{x}^j_{(\cdot)}-\pi_{(\cdot)}(\mathbf{R}_k\mathbf{X}^j+\mathbf{t}_k)\right\|^2_\Sigma\tag{4}$$

Full BA is a special case of local BA in which all keyframes and points are optimised except the origin keyframe, which is fixed to remove gauge freedom (§III-C). Because depth makes scale observable, loop validation and pose-graph optimisation use rigid-body transformations rather than similarities (§III-D). Full BA after the pose graph runs in a separate thread; if a new loop is detected meanwhile it is aborted, and on completion corrections are propagated to non-updated keyframes through the spanning tree (§III-D). Bootstrapping needs no SfM initialization: the first frame becomes a keyframe at the origin and the initial map is built from all its stereo keypoints (§III-B). A localization mode disables local mapping and loop closing and tracks with visual-odometry matches plus map-point matches (§III-F).

# Claimed contributions

- C1: "The first open-source" SLAM system for monocular, stereo and RGB-D cameras, including loop closing, relocalization and map reuse (§I, contribution list, bullet 1).
- C2: RGB-D results: by using BA "we achieve more accuracy than state-of-" methods based on ICP or photometric and depth error minimisation (paraphrase after the quote fragment) (§I, bullet 2).
- C3: Using close and far stereo points and monocular observations, stereo results are more accurate than the state-of-the-art direct stereo SLAM (§I, bullet 3).
- C4: A lightweight localization mode that reuses the map with mapping disabled (§I, bullet 4).

# Assumptions

1. Stereo input is rectified (horizontal epipolar lines) so right-image matching is a 1-D search (§III-A). Hard.
2. Calibration (f, c, b) known (§III-C, after Eq. 3). Hard.
3. RGB-D depth is converted using $b\approx 8$ cm for Kinect/Xtion (§III-A). Soft (freiburg2 depth maps carry a 4% scale bias that the authors compensated; see Failure regime).
4. Environment is largely static for localization mode: "as long as there are not significant changes in the environment" (§III-F). Soft.
5. Enough textured/salient ORB features exist; the system is feature-based and discards images (§III-A). Hard.
6. Close/far split is a threshold of 40 baselines, adopted from Paz et al. (ref [5], §II, §III-A). Soft.

# Failure regime

- Tracking lost in parts of EuRoC V2_03 difficult "due to severe motion blur"; Table II marks it X. The paper notes this sequence can be processed with IMU information (ref [22]) (§IV-B).
- Highway KITTI 01: translation error slightly worse because very few close points can be tracked because of high speed and low frame-rate (paraphrase); orientation still accurate (§IV-A, Fig. 3).
- Loop in KITTI 09 not detected because the loop happens in very few frames at the end of the sequence (paraphrase) (§IV-A).
- Monocular ORB-SLAM fails on KITTI 01 and suffers scale drift on KITTI 08; stereo does not (§IV-A, Fig. 5).
- TUM freiburg2 depth maps have a 4% scale bias, "probably coming"  miscalibration (paraphrase of the cause), compensated in the authors' runs; they say this could partly explain the better results (§IV-C). Caveat on the RGB-D comparison.
- Far points give weak translation and scale information (§III-A).
- Dense-covisibility scenes make loop fusion, pose-graph and full BA costlier (fr3 office, §IV-D, Table IV).
- Authors say direct methods "performance can be severely degraded by unmodeled effects" (§II-A); this is a claim about others, not tested here.

# Numerical sensitivity

- Robust Huber cost $\rho$ and covariance $\Sigma$ associated to the scale of the keypoint in Eq. 2; the paper gives no numeric Huber threshold or $\Sigma$ values (§III-C).
- Depth uncertainty is represented through the virtual right coordinate $u_R$ (§III-A); from Eq. 1 a depth error $\delta d$ maps to $\delta u_R = f_x b\,\delta d/d^2$ (note's inference).
- Far points (> 40 baselines) triangulated only when supported by multiple views (§III-A).
- Keyframe insertion thresholds $\tau_t=100$, $\tau_c=70$ (§III-E). A keyframe is inserted when tracked close points drop below $\tau_t$ and the frame could create at least $\tau_c$ new close stereo points; this adds to ORB-SLAM's insert-often-then-cull policy (§III-E).
- Non-determinism of multithreading: each sequence run 5 times, median reported (§IV).

# Applicability

- Use when: stereo or RGB-D (or monocular) camera, need global consistency, loop closing and map reuse on a CPU (abstract, §V).
- Don't use when: severe motion blur or very textureless scenes (feature-based, §IV-B; direct methods "the method is expected to be more robust to motion blur or"  poorly-textured environments, §II-A, authors' statement about LSD-SLAM); dense reconstruction is the goal ("long-term and globally"  building the most detailed dense reconstruction, §II-B); dynamic scenes for localization mode (§III-F).
- Compared against: Stereo LSD-SLAM (Tables I, II); ElasticFusion, Kintinuous, DVO-SLAM, RGB-D SLAM (Table III).

Key results (copied from tables):
- Table I (KITTI, ORB-SLAM2 stereo vs Stereo LSD-SLAM, $t_{rel}$ %): 00 0.70 vs 0.63; 01 1.39 vs 2.36; 02 0.76 vs 0.79; 03 0.71 vs 1.01; 04 0.48 vs 0.38; 05 0.40 vs 0.64; 06 0.51 vs 0.71; 07 0.50 vs 0.56; 08 1.05 vs 1.11; 09 0.87 vs 1.14; 10 0.60 vs 0.72. ORB-SLAM2 $r_{rel}$ (deg/100 m) for seq 01 is 0.21.
- Table II (EuRoC, translation RMSE m, ORB-SLAM2 vs Stereo LSD-SLAM): V1_01 0.035/0.066; V1_02 0.020/0.074; V1_03 0.048/0.089; V2_01 0.037; V2_02 0.035; V2_03 X; MH_01 0.035; MH_02 0.018; MH_03 0.028; MH_04 0.119; MH_05 0.060 (LSD-SLAM "-" for V2 and MH).
- Table III (TUM RGB-D, RMSE m, ORB-SLAM2 / ElasticFusion / Kintinuous / DVO-SLAM / RGB-D SLAM): fr1/desk 0.016/0.020/0.037/0.021/0.026; fr1/desk2 0.022/0.048/0.071/0.046/-; fr1/room 0.047/0.068/0.075/0.043/0.087; fr2/desk 0.009/0.071/0.034/0.017/0.057; fr2/xyz 0.004/0.011/0.029/0.018/-; fr3/office 0.010/0.017/0.030/0.035/-; fr3/nst 0.019/0.016/0.031/0.018/-. ORB-SLAM2 is not best on fr1/room (DVO-SLAM 0.043) or fr3/nst (ElasticFusion 0.016), nor on KITTI 00 and 04 in $t_{rel}$, nor on KITTI 00, 01, 02 in $t_{abs}$ (04, 07 tied) vs Stereo LSD-SLAM (Table I).
- Table IV (timing, ms mean ± 2 std; V2_02 EuRoC stereo 752×480 20 Hz 1000 ORB / 07 KITTI stereo 1226×370 10 Hz 2000 ORB / fr3 office RGB-D 640×480 30 Hz 1000 ORB): tracking total 41.66 ± 18.90 / 49.47 ± 12.10 / 25.58 ± 9.76; local BA 137.99 ± 248.18 / 69.29 ± 61.88 / 196.67 ± 213.42; mapping total 174.10 / 129.52 / 267.33; loop total 108.59 / 284.88 / 598.70; full BA 349.25 / 1144.06 / 1640.96; loop sizes 82 / 248 / 225 keyframes.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| murartal2015-orb-slam | "In this paper we build on our monocular ORB-SLAM" (§I); "is built on" our monocular ORB-SLAM (§III) | generalized_by (on the ORB-SLAM side) | medium | ORB-SLAM2 keeps the monocular mode 'as in [1]' (Fig. 2) and adds stereo/RGB-D; weak form (ORB-SLAM stays the reference for system blocks, §III); caution needed |
| orb (rublee2011-orb) | ORB features used same ORB features for tracking, mapping and place recognition (paraphrase, §III) | none | - | component use; a later-than-ORB system using ORB as a named building block could be `feeds_into` ORB -> ORB-SLAM2 (chronology 2011 <= 2017 satisfied), orchestrator decision |
| Stereo LSD-SLAM, Engel et al. IROS 2015 (ref [11]; not registered) | "the method is expected to be more robust to motion blur or" (§II-A) | none (no page) | - | compared on KITTI/EuRoC (Tables I, II) |
| newcombe2011-kinectfusion | "limited to small workspaces due to its volumetric" representation and lacked loop closing (§II-B) | none | - | different map representation; positioning only. Paper says its pose uses "ICP" (KinectFusion tracking), whereas this paper claims BA more accurate (§V) |
| Strasdat et al. 2011 double window (ref [8]; not registered) | "As proposed by Strasdat et al. [8] our ORB-SLAM2 uses" depth to synthesise a stereo coordinate (§II-B) | none (no page) | - | origin of virtual stereo coordinate |
| Paz et al. 2008 stereo SLAM (ref [5]; not registered) | close/far strategy "strategy of treating in a different way close" and far points (§II-A) | none (no page) | - | origin of the 40-baseline rule |
| klein2007-ptam | S-PTAM (ref [10]) "performs local BA, however it lacks large loop" closing (§II-A); PTAM itself is not named | none | - | S-PTAM is stereo PTAM; no direct claim about PTAM here |

# Connections

- Builds on: [murartal2015-orb-slam, rublee2011-orb, DBoW2, Gálvez-López and Tardós 2012 (ref [16]; not registered)]
- Enables: [campos2021-orb-slam3] (stated in that paper: 'ORB-SLAM3 is built on ORB-SLAM2')
- Refutes / supersedes: none stated. It claims higher accuracy than Stereo LSD-SLAM and RGB-D methods in most sequences (abstract), not supersession.

# Atlas update plan

## NEW: orb-slam2
Type: algorithm
Category: SLAM / visual odometry (check schema)
Primary source: this paper (plus `murartal2015-orb-slam` as reference)
- Goal: complete SLAM for mono/stereo/RGB-D with loop closing, relocalization, map reuse.
- Algorithm: three-thread architecture; keypoint types (mono / close stereo / far stereo, 40-baseline rule); Eq. 1 virtual right coordinate; Eqs. 2-4 motion-only, local, full BA with Huber; keyframe insertion with $\tau_t=100$, $\tau_c=70$; localization mode.
- Implementation: g2o Levenberg-Marquardt, DBoW2 place recognition; Table IV timings.
- Remarks: failure regime above; RGB-D comparison caveat (4% bias, §IV-C); direct-vs-feature caveat (§II-A is the authors' claim).
- Relations: extends `murartal2015-orb-slam` (if paged); `orb` via possible feeds_into; `bundle-adjustment`, `pose-estimation` as prerequisites.
- Page criterion: algorithm with its own source and equations; met. A combined page with `murartal2015-orb-slam` is an alternative the orchestrator should decide.

## UPDATE: bundle-adjustment
Section: Where it appears / Remarks. Add: motion-only / local (with fixed outer keyframes) / full BA with stereo residual $\pi_s$ (Eqs. 2-4), gauge fixed by freezing the origin keyframe (§III-C), LM in g2o.

## UPDATE: orb
Section: Remarks. Optional pointer: ORB used for tracking, mapping and place recognition in ORB-SLAM2 (§III). Mind the memory rule: algorithm pages stay about the algorithm; likely skip.

## UPDATE: icp-registration
Section: Remarks (optional). Paper claims BA more accurate than ICP-based RGB-D methods on TUM (Table III, §V), with the scale-bias caveat.

# Provenance

- Contributions: §I list (txt lines 85-102).
- Eq. 1: §III-A (ar5iv html alttext `u_{R}=u_{L}-\frac{f_{x}b}{d}`); 8 cm baseline §III-A.
- Eq. 2, Eq. 3: §III-C, checked symbol by symbol against the html LaTeX. Eq. 4 and $E_{kj}$: §III-C, html LaTeX.
- 40 baselines: §II-A and §III-A. $\tau_t=100$, $\tau_c=70$: §III-E.
- Tables I-IV: §IV, copied from the txt table text (clean, matches html cell values for Table IV; Tables I-III read from txt layout; not re-checked against the rendered PDF page images).
- Datasets: KITTI ~54 cm baseline, 10 Hz, 1240 × 376 after rectification (§IV-A; Table IV lists 1226 × 370 for seq 07, a discrepancy in the paper); EuRoC ~11 cm baseline, WVGA, 20 Hz (§IV-B). Machine: Intel Core i7-4790, 16 GB; 5 runs, median (§IV).
- Quoted fragments were re-checked as substrings of single lines of `docs/papers/.cache/murartal2017-orb-slam2.txt`; text outside quote marks is paraphrase. The txt is two-column, so a few longer quotes were truncated to their single-line part.
