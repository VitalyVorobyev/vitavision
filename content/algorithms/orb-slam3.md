---
title: "ORB-SLAM3"
date: 2026-12-13
summary: "Feature-based visual, visual-inertial and multi-map SLAM for pin-hole and fisheye cameras: adds a MAP-based IMU initialisation, a higher-recall place recognition and the Atlas of disconnected maps merged by welding bundle adjustment to the ORB-SLAM2 pipeline."
tags: ["classical", "optimization", "graph-based", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, orb-slam, orb-slam2, bundle-adjustment, pose-estimation, feature-matching, orb, kannala-brandt-model, pinhole-camera-model]
failureModes: []
sources:
  primary: campos2021-orb-slam3
  references: [murartal2015-orb-slam, murartal2017-orb-slam2, kannala2006-generic, qin2018-vins-mono]
  notes: |
    Campos, Elvira, Gomez Rodriguez, Montiel and Tardos, IEEE T-RO 2021.
    Visual-inertial state and residuals (Sec. V-A, Eqs. 1-4); MAP IMU
    initialisation (Sec. V-B, Eqs. 5-10); tracking loss (Sec. V-D);
    place recognition and map merging (Sec. VI-A to VI-D); camera
    abstraction (Sec. IV); experiments on EuRoC and TUM-VI (Sec. VII,
    Tables II-VII).
---

# Goal

Estimate, in real time, the pose of a camera or camera-IMU rig and a sparse map of ORB landmarks from monocular, stereo or RGB-D images, with pin-hole or fisheye lenses, optionally fused with inertial measurements, over long sessions in which tracking may be lost and places may be revisited much later or in a different session (Abstract; §I, §III). The paper describes itself as essentially a system paper (§I). It is built on ORB-SLAM2 and on a visual-inertial predecessor, ORB-SLAM-VI (§III), and keeps their thread structure; this page covers what ORB-SLAM3 adds. The inherited visual pipeline (tracking, local mapping, covisibility graph, keyframe policy, loop closing) is described in [ORB-SLAM](/atlas/orb-slam) and [ORB-SLAM2](/atlas/orb-slam2).

The additions are: visual-inertial operation with a MAP initialisation, a place-recognition method with higher recall, the Atlas multi-map system with map merging, and an abstract camera model with a Kannala–Brandt fisheye implementation (§I).

# Algorithm

Symbols: $T_i=[R_i,\,p_i]\in SE(3)$ is the body pose of keyframe $i$ ($R_i$ maps body to world coordinates, $p_i$ is the body position in the world frame); $v_i$ the body velocity in the world frame; $b^g_i, b^a_i$ the gyroscope and accelerometer biases; $g$ the gravity vector in the world frame; $\Delta t_{i,i+1}$ the time between keyframes $i$ and $i+1$; $\Delta R_{i,i+1}, \Delta v_{i,i+1}, \Delta p_{i,i+1}$ the IMU pre-integrated rotation, velocity and position increments; $T_{CB}\in SE(3)$ the body-to-camera extrinsic, known from calibration (§V-A).

## Thread structure

The system keeps three threads (§III, Fig. 1):

1. Tracking: matches each frame to the active map, minimises the reprojection error of the matched features and, in visual-inertial mode, adds inertial residuals; decides whether the frame becomes a keyframe. In visual-inertial mode the tracking optimisation involves only the states of the last two frames, with map points held fixed (§V-C).
2. Local mapping: adds and removes keyframes and points, runs local visual or visual-inertial bundle adjustment on a sliding window of keyframes and their points, also including the observations of those points from covisible keyframes, whose poses are held fixed (§V-C), and performs the IMU initialisation and refinement.
3. Loop and map merging: runs place recognition on every new keyframe against a single DBoW2 database shared by all maps, then closes loops (same map) or merges maps (different maps) (§III, §VI).

The paper classifies data association as short-term (last few seconds), mid-term (map elements close to the camera with small accumulated drift, used in bundle adjustment like short-term ones) and long-term (place recognition: loop detection, map merging, relocalisation) (§I). It states that mid-term association is the key to the better accuracy of the system compared with visual odometry systems with loop detection (§I).

## Visual-inertial state and cost

The state of keyframe $i$ is

$$
S_i = \{T_i,\ v_i,\ b^g_i,\ b^a_i\}, \tag{1}
$$

with the biases assumed to evolve as a Brownian motion (§V-A). Between consecutive keyframes the IMU measurements are pre-integrated; the inertial residual $r_{\mathcal{I}_{i,i+1}}=[r_{\Delta R},r_{\Delta v},r_{\Delta p}]$ adopted from the manifold pre-integration formulation is

$$
\begin{aligned}
r_{\Delta R} &= \operatorname{Log}\!\bigl(\Delta R_{i,i+1}^{\top} R_i^{\top} R_{i+1}\bigr),\\
r_{\Delta v} &= R_i^{\top}\bigl(v_{i+1}-v_i-g\,\Delta t_{i,i+1}\bigr)-\Delta v_{i,i+1},\\
r_{\Delta p} &= R_i^{\top}\bigl(p_{i+1}-p_i-v_i\,\Delta t_{i,i+1}-\tfrac12\, g\,\Delta t_{i,i+1}^{2}\bigr)-\Delta p_{i,i+1}.
\end{aligned}\tag{2}
$$

The reprojection error of map point $x_j$ in keyframe $i$, with $u_{ij}$ the observed image point (covariance $\Sigma_{ij}$) and $\Pi$ the projection function of the camera model, is

$$
r_{ij}=u_{ij}-\Pi\bigl(T_{CB}\,T_i^{-1}\oplus x_j\bigr), \tag{3}
$$

where $\oplus$ applies the $SE(3)$ transformation to a 3-D point (§V-A). Visual-inertial SLAM is posed as a keyframe-based minimisation over $k+1$ keyframes $S_{0:k}=\{S_0,\dots,S_k\}$ and $l$ points, with $\mathcal{K}^j$ the set of keyframes observing point $j$ (§V-A):

$$
\min_{S_{0:k},\,\mathcal{X}}\ \sum_{i=1}^{k}\bigl\lVert r_{\mathcal{I}_{i-1,i}}\bigr\rVert^{2}_{\Sigma_{\mathcal{I}_{i-1,i}}^{-1}}
+\sum_{j=0}^{l-1}\sum_{i\in\mathcal{K}^j}\rho_{\mathrm{Hub}}\!\bigl(\lVert r_{ij}\rVert_{\Sigma_{ij}^{-1}}\bigr). \tag{4}
$$

The Huber kernel $\rho_{\mathrm{Hub}}$ is applied to the reprojection terms only, because mis-associations do not exist for inertial residuals (§V-A).

## MAP inertial initialisation

Monocular maps are built up to scale, so the metric scale, the gravity direction, the velocities and the IMU biases must be estimated (§V-B). The paper poses this as a maximum-a-posteriori problem in three steps (§V-B):

1. Vision-only MAP estimation: monocular SLAM runs for 2 s with keyframes inserted at 4 Hz, producing an up-to-scale map of $k=10$ camera poses and several hundred points, optimised by visual-only bundle adjustment.
2. Inertial-only MAP estimation: the inertial-only variables are

$$
\mathcal{Y}_k=\{s,\ R_{wg},\ b,\ \bar v_{0:k}\}, \tag{5}
$$

where $s\in\mathbb{R}^+$ is the scale factor of the vision-only solution, $R_{wg}\in SO(3)$ is the gravity rotation with $g=R_{wg}\,g_I$ and $g_I=(0,0,G)^{\top}$, $b=(b^a,b^g)\in\mathbb{R}^6$ are the biases (assumed constant during initialisation), and $\bar v_{0:k}$ are the up-to-scale body velocities. The posterior is proportional to the likelihood times the prior (Eq. 6); with independent inertial measurements,

$$
\mathcal{Y}_k^{*}=\arg\max_{\mathcal{Y}_k}\ p(\mathcal{Y}_k)\prod_{i=1}^{k}p\bigl(\mathcal{I}_{i-1,i}\mid s,R_{wg},b,\bar v_{i-1},\bar v_i\bigr). \tag{7}
$$

With Gaussian errors, taking the negative logarithm gives

$$
\mathcal{Y}_k^{*}=\arg\min_{\mathcal{Y}_k}\ \lVert b\rVert^{2}_{\Sigma_b^{-1}}+\sum_{i=1}^{k}\bigl\lVert r_{\mathcal{I}_{i-1,i}}\bigr\rVert^{2}_{\Sigma_{\mathcal{I}_{i-1,i}}^{-1}}. \tag{8}
$$

There are no visual residuals: the up-to-scale trajectory is held constant. The term in $b$ is a prior residual, with $\Sigma_b$ encoding prior knowledge of the range of values IMU biases may take; it pushes the biases toward zero. The optimisation is on a manifold. Rotation about the gravity direction does not change gravity, so the gravity rotation is updated by two angles only, and the scale is updated multiplicatively so that it stays positive:

$$
R_{wg}^{\mathrm{new}}=R_{wg}^{\mathrm{old}}\,\operatorname{Exp}(\delta\alpha_g,\delta\beta_g,0),\tag{9}
$$

$$
s^{\mathrm{new}}=s^{\mathrm{old}}\exp(\delta s).\tag{10}
$$

After this step the poses, velocities and points are scaled by $s$ and rotated so that the $z$ axis is aligned with gravity; the biases are updated and the pre-integration is repeated to reduce future linearisation error.
3. Visual-inertial joint optimisation: a joint optimisation (Eq. 4 form) with common biases for all keyframes and the same bias prior.

For stereo-inertial initialisation the scale is fixed to $s=1$ and removed from the variables (§V-B). After initialisation, bundle adjustments at 5 s and 15 s refine the estimate (the paper reports about 5% scale error within 2 s and 1% scale error in 15 s, §II-B, §V-B), and scale refinement is run every 10 s until the map has more than 100 keyframes or more than 75 s have passed (§V-B).

## Tracking loss

The visual-inertial system is visually lost when fewer than 15 map points are tracked; in short-term loss it uses IMU prediction with a wide search window for up to 5 s, after which a new map is started. A map is discarded if the system is lost within 15 s after IMU initialisation (§V-D).

## Place recognition

For a new keyframe $K_a$ (§VI-A):

1. Query the DBoW2 database for the three most similar keyframes, excluding those covisible with $K_a$.
2. Build a local window around each candidate $K_m$.
3. Run RANSAC with Horn's algorithm on minimal sets of three 3-D–3-D map-point matches to estimate $T_{am}$: a Sim(3) for pure monocular or not-yet-mature monocular-inertial maps, otherwise an SE(3).
4. Guided matching, then non-linear refinement of $T_{am}$ with bidirectional reprojection error and a Huber kernel.
5. Verify the candidate on covisible keyframes; stop on three verifying keyframes or two consecutive failures.
6. In the visual-inertial case, additionally check the pitch and roll against a threshold.

Compared with DBoW2's temporal consistency over three consecutive keyframes, the candidate is checked geometrically first and then for local consistency with three covisible keyframes that are in most cases already in the map (§I). The paper quotes DBoW2 raw queries at 50–80% precision and recall, and the added checks at 100% precision with 30–40% recall (§VI).

## Atlas and map merging

The Atlas is a set of disconnected maps. When tracking is lost, the system tries to relocalise the frame in all maps of the Atlas; if that fails, after a certain time the active map is stored as non-active and a new active map is started (§III); when place recognition finds a match between the active map and another map, the maps are merged (§III, §VI-B). The merge:

1. computes the transformation $T_{am}$ from place recognition (above);
2. builds a welding window of keyframes around the two matched places and runs a welding bundle adjustment; keyframes of the older map $M_m$ outside the welding window that observe local points are included with fixed poses to fix the gauge (§VI-B step 3);
3. finishes with an optimisation of the essential graph (§VI-B step 4, §VI-C).

Loop closure within a map follows the same detection and ends in a full bundle adjustment; in the visual-inertial case the full bundle adjustment is skipped if the number of keyframes is above a threshold, to avoid a very large computational cost (§VI-D).

## Camera model abstraction

All geometry that depends on the lens (projection, unprojection and their Jacobians) is placed in separate camera modules, so the pipeline works with any camera model that provides them (§IV). Pin-hole and Kannala–Brandt fisheye modules are provided; see the [Kannala–Brandt model](/atlas/kannala-brandt-model) and the [pin-hole camera model](/atlas/pinhole-camera-model). The paper regards rectifying fisheye images or coordinates onto an ideal planar retina as problematic for SLAM (§IV). A stereo rig is two monocular cameras with a constant relative SE(3) transformation and optionally a common observed region; rectification is not required, and features seen in only one camera are used as monocular observations (§IV-B). For relocalisation the ePnP solver of ORB-SLAM is replaced by MLPnP, because MLPnP uses projective rays as input and is therefore independent of the camera model (§IV-A).

# Implementation

The following Rust function is the page's own illustration of the position residual in Eq. 2, not the paper's code. Rotations map body to world; `r_i` is the row-major matrix $R_i$.

```rust
/// r_dp = R_i^T (p_{i+1} - p_i - v_i dt - 0.5 g dt^2) - dp   (Eq. 2)
fn position_residual(
    r_i: &[[f64; 3]; 3], p_i: [f64; 3], p_next: [f64; 3], v_i: [f64; 3],
    g: [f64; 3], dt: f64, dp: [f64; 3],
) -> [f64; 3] {
    let w: [f64; 3] = std::array::from_fn(|k| {
        p_next[k] - p_i[k] - v_i[k] * dt - 0.5 * g[k] * dt * dt
    });
    // R_i^T w: column k of R_i dotted with w
    std::array::from_fn(|k| {
        r_i[0][k] * w[0] + r_i[1][k] * w[1] + r_i[2][k] * w[2] - dp[k]
    })
}
```

# Remarks

- Inputs and assumptions: calibrated cameras (intrinsics, and Kannala–Brandt parameters for fisheye) and a known camera–IMU extrinsic $T_{CB}$; IMU noise statistics are needed for the pre-integration covariances $\Sigma_{\mathcal{I}}$ (§IV, §V-A). The monocular map is up to scale and metric scale comes only from the IMU, stereo or RGB-D (§V-B).
- Failure cases reported by the authors: the main failure case is low-texture environments, where direct methods are said to be more robust, although limited to short- and mid-term association; descriptor matching seems less robust for tracking than Lucas–Kanade (§VIII). With slow motion or no roll and pitch rotation (a car on flat ground) the IMU parameters are hard to initialise, and the initialisation may fail to converge to accurate solutions in 15 s (§V-B, §VIII). Pure rotations during exploration do not allow depth estimation in monocular-inertial operation (§VIII). In long outdoor TUM-VI sequences, scarcity of close features lets scale and accelerometer bias drift, with errors of 10 to 70 m (outdoors1 about 60 m in the single-session run); points beyond 20 m are discarded on the outdoor sequences only (§VII-B, §VII-C). Scale and bias estimation are better when the tracked points are within about 5 m (§VII-B).
- On the TUM-VI slides sequences (dark tube, almost no features), ORB-SLAM3 processes them but [VINS-Mono](/atlas/vins-mono) and BASALT, which track features with Lucas–Kanade, sometimes obtain better results (§VII-B, Table III).
- The paper states that the stereo-inertial configuration is the most robust and accurate; monocular-inertial loses little and is preferable when stereo is undesirable (§VIII).
- Evaluation protocol (§VII): RMS absolute trajectory error (ATE) after alignment with a Sim(3) transformation in the pure monocular case and an SE(3) transformation otherwise; the scale error is computed from the Sim(3) alignment as $\lvert 1-s\rvert$. ORB-SLAM3 values are the median of 10 runs (Table II), 3 runs (Tables III, IV) or 5 runs (Table V), on a CPU only (Intel Core i7-7700, 3.6 GHz, 32 GB).
- EuRoC, Table II (average ATE over the Machine Hall and Vicon room sequences). A star marks a system that did not complete all sequences; its average covers the successful sequences only, so averages with and without a star are not like-for-like. Results of other systems are those reported by the authors of each system except where footnoted: the VINS-Mono and stereo-inertial VINS-Fusion values were obtained by the paper's authors with the default configuration, and the MSCKF, OKVIS and ROVIO values are taken from another paper (footnote 5, [78]); some entries use raw ground truth or the keyframe trajectory (footnotes 2, 3).
  - Monocular: ORB-SLAM3 0.041 m* (V203 not solved); ORB-SLAM 0.047 m*; DSO 0.601 m; SVO 0.294 m*; DSM 0.126 m.
  - Stereo: ORB-SLAM3 0.084 m (all 11 sequences, V203 = 0.521 m); ORB-SLAM2 0.044 m* (V203 missing); VINS-Fusion 0.424 m*; SVO 0.159 m. On the ten sequences both systems solve, the per-sequence results are mixed (ORB-SLAM2 lower on MH02, V102, V103, V201; tie on V101; ORB-SLAM3 lower on the other five) and the ten-sequence means are 0.040 m (ORB-SLAM3) and 0.044 m (ORB-SLAM2).
  - Monocular-inertial: ORB-SLAM3 0.043 m (scale error 0.9%); VINS-Mono 0.110 m; VI-DSO 0.089 m (0.7%); ORB-SLAM-VI 0.075 m*; OKVIS 0.231 m; ROVIO 0.224 m; MSCKF 0.414 m.
  - Stereo-inertial: ORB-SLAM3 0.035 m (scale error 0.6%); BASALT 0.051 m*; Kimera 0.119 m; VINS-Fusion 0.138 m. The paper notes stereo-inertial is less accurate than monocular-inertial on two Machine Hall sequences and hypothesises that the greater scene depth makes stereo triangulation less accurate (§VII-A); in Table II the ATE is worse only on MH05 (0.082 m against 0.057 m).
- TUM-VI room sequences (Tables III, IV; ORB-SLAM3 median of 3 runs). Competitor values in Table III are taken from another paper ([82]); in Table III a star means that one of the three ORB-SLAM3 runs failed, a different meaning from Table II. Stereo-inertial ORB-SLAM3 reaches 0.01 m on the room sequences against 0.02–0.13 m for BASALT, 0.03–0.11 m for OKVIS and 0.05–0.33 m for ROVIO. Table IV room averages: monocular 0.039 m, stereo 0.068 m, monocular-inertial 0.011 m, stereo-inertial 0.009 m. The paper warns that the monocular advantage over stereo is only apparent, since the monocular solution is up to scale and aligned with 7 degrees of freedom, whereas stereo is aligned with 6. Outside the room sequences, ground truth covers only the start and end of each sequence, so these errors measure accumulated drift (§VII-B). On the Magistrale sequences (up to about 900 m) errors are around 1 m except one near 5 m; on the outdoor sequences errors are 10 to 70 m, and ORB-SLAM3 is the best of the compared systems there (§VII-B).
- Multi-session EuRoC (Table V, median of 5 runs; CCM-SLAM and VINS-Mono values are those reported by their authors): monocular ORB-SLAM3 0.030 m (MH01–03), 0.058 m (MH01–05), 0.058 m (V101–103), 0.284 m (V201–203); CCM-SLAM monocular on MH01–03 0.077 m. Monocular-inertial on MH01–05: ORB-SLAM3 0.065 m against VINS-Mono 0.210 m. Stereo-inertial ORB-SLAM3: 0.041, 0.047, 0.031 and 0.046 m for the four groups (on MH01–03 higher than monocular-inertial, 0.037 m). The paper reports ORB-SLAM3 as 2.6 times more accurate than VINS-Mono in the single-session monocular-inertial case and 3.2 times in the multi-session case (§VII-C; ratios of Table II 0.110/0.043 and Table V 0.210/0.065).
- Timing (§VII-D; CPU only; the authors do not compare running time with other systems). Table VI, EuRoC V202, 752×480 at 20 Hz, mean ± std in ms: tracking total 21.52 ± 6.45 (monocular), 31.48 ± 5.80 (stereo), 23.22 ± 14.98 (monocular-inertial), 33.05 ± 9.29 (stereo-inertial), against 37.87 ± 7.49 for ORB-SLAM2 stereo; mapping total 266.61 ± 207.80, 158.84 ± 147.84, 191.50 ± 80.54 and 196.61 ± 54.52 for the same configurations (ORB-SLAM2 stereo 173.81 ± 139.07); IMU integration 0.18 ± 0.11 and 0.22 ± 0.20. The paper states real-time operation at 30–40 frames and 3–6 keyframes per second. Table VII (multi-session run on EuRoC V201, V202, V203): place-recognition totals 3.92 ± 3.28, 5.26 ± 4.39, 3.45 ± 2.81 and 5.89 ± 4.29 ms (monocular, stereo, monocular-inertial, stereo-inertial), although the text quotes about 10 ms per keyframe; merge totals 221.90, 120.63, 287.33 and 187.82 ms; loop-closing totals without full bundle adjustment 570.39, 118.62, – and 124.77 ms; full bundle adjustment 4010 ms (monocular), 1118 ms (stereo) and 1367 ms (stereo-inertial).
- The authors attribute the better accuracy over ORB-SLAM2 to the new place recognition and the use of mid-term matching in the local window (§VI).
- For the choice between VINS-Mono and ORB-SLAM3 see [When to choose VINS-Mono over ORB-SLAM3](/atlas/vins-mono#when-to-choose-vins-mono-over-orb-slam3).

# References

1. C. Campos, R. Elvira, J. J. G. Rodríguez, J. M. M. Montiel, J. D. Tardós. *ORB-SLAM3: An Accurate Open-Source Library for Visual, Visual-Inertial, and Multimap SLAM.* IEEE Transactions on Robotics, 2021. [arXiv:2007.11898](https://arxiv.org/pdf/2007.11898)
2. R. Mur-Artal, J. M. M. Montiel, J. D. Tardós. *ORB-SLAM: A Versatile and Accurate Monocular SLAM System.* IEEE Transactions on Robotics, 2015.
3. R. Mur-Artal, J. D. Tardós. *ORB-SLAM2: An Open-Source SLAM System for Monocular, Stereo, and RGB-D Cameras.* IEEE Transactions on Robotics, 2017.
4. J. Kannala, S. S. Brandt. *A Generic Camera Model and Calibration Method for Conventional, Wide-Angle, and Fish-Eye Lenses.* IEEE TPAMI, 2006.
5. T. Qin, P. Li, S. Shen. *VINS-Mono: A Robust and Versatile Monocular Visual-Inertial State Estimator.* IEEE Transactions on Robotics, 2018.
