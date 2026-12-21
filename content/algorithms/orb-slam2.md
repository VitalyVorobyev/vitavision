---
title: "ORB-SLAM2"
date: 2026-12-13
summary: "Feature-based visual SLAM for monocular, rectified-stereo and RGB-D cameras: stereo and depth input are reduced to close, far and monocular ORB keypoints, tracked, mapped and loop-closed with motion-only, local and full bundle adjustment on a CPU."
tags: ["classical", "optimization", "stereo", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, orb, bundle-adjustment, stereo-rectification, pose-estimation]
failureModes: []
relations:
  - type: generalized_by
    target: orb-slam3
    confidence: medium
    caution: "Same pipeline plus IMU, fisheye and multi-map; per-sequence EuRoC stereo results vs ORB-SLAM2 are mixed."
sources:
  primary: murartal2017-orb-slam2
  references: [murartal2015-orb-slam, rublee2011-orb]
  notes: |
    Mur-Artal and Tardos, IEEE T-RO 2017. Keypoint kinds and the virtual
    right coordinate (Sec. III-A, Eq. 1); bundle adjustment variants
    (Sec. III-C, Eqs. 2-4); keyframe insertion tau_t = 100, tau_c = 70
    (Sec. III-E); full BA after loop closing (Sec. III-D); localization
    mode (Sec. III-F); experiments on KITTI, EuRoC and TUM RGB-D
    (Sec. IV, Tables I-IV).
---

# Goal

Estimate a camera trajectory and a sparse, globally consistent map of ORB keypoints from a monocular, rectified-stereo or RGB-D image stream with known calibration, with loop closing, relocalization and map reuse, in real time on a CPU. Stereo and RGB-D input make metric scale observable; monocular input does not. ORB-SLAM2 builds on the monocular ORB-SLAM system (Mur-Artal et al., 2015), keeps its monocular mode, and adds the stereo and RGB-D front end and the bundle-adjustment and loop-closing changes that follow from observable scale. This page covers only those additions; the monocular system blocks are described in the [ORB-SLAM](/atlas/orb-slam) page, and the paper itself refers to [1] for the detailed description of each block (§III).

# Algorithm

Symbols: $(f_x, f_y)$ focal lengths, $(c_x, c_y)$ principal point, $b$ stereo baseline (all known from calibration, §III-C); $d$ depth; $(u_L, v_L)$ keypoint in the left (reference) image; $u_R$ its horizontal coordinate in the right image; $\mathbf{R}, \mathbf{t}$ a camera pose, with $\mathbf{R}\mathbf{X} + \mathbf{t}$ a world point $\mathbf{X}$ expressed in the camera frame.

## Keypoints

After pre-processing the input images are discarded (§III-A); every later stage works on three kinds of keypoint:

- a monocular keypoint $\mathbf{x}_m = (u_L, v_L)$ (no stereo match, or invalid depth);
- a stereo keypoint $\mathbf{x}_s = (u_L, v_L, u_R)$, called close if its depth is below 40 baselines and far otherwise.

For stereo input, ORB is extracted in both images, each left ORB is matched in the right image along the (horizontal) row, and $u_R$ is subpixel refined by patch correlation (§III-A). Stereo images are assumed rectified, so the match is a one-dimensional search. For RGB-D input an ORB is extracted in the colour image and its depth $d$ is converted to a virtual right coordinate (Eq. 1), so stereo and RGB-D keypoints are handled identically downstream. The projector-to-IR-camera baseline is approximated as 8 cm for Kinect and Asus Xtion (§III-A).

:::definition[Virtual right coordinate]
For an RGB-D keypoint with depth $d$:

$$
u_R = u_L - \frac{f_x\, b}{d}. \tag{1}
$$
:::

Close points are triangulated from a single frame and give scale, translation and rotation; far points and monocular keypoints are triangulated only from multiple views; far points give accurate rotation but only weak scale and translation information, and monocular keypoints give no scale but contribute to rotation and translation (§III-A). The 40-baseline close/far split is the strategy of Paz et al., adopted by the paper (§II-A, §III-A).

## Bundle adjustment

Optimisation uses Levenberg–Marquardt in g2o with a Huber robust cost $\rho$ and a covariance $\Sigma$ associated to the scale of the keypoint (§III-C). The projections are

$$
\pi_m\!\begin{pmatrix}X\\Y\\Z\end{pmatrix}=\begin{pmatrix} f_x X/Z + c_x\\ f_y Y/Z + c_y\end{pmatrix},\qquad
\pi_s\!\begin{pmatrix}X\\Y\\Z\end{pmatrix}=\begin{pmatrix} f_x X/Z + c_x\\ f_y Y/Z + c_y\\ f_x (X-b)/Z + c_x\end{pmatrix}. \tag{3}
$$

:::definition[Motion-only BA]
Tracking optimises only the camera pose against the matched map points $\mathcal{X}$, with $\pi_{(\cdot)}$ and $\mathbf{x}^i_{(\cdot)}$ taking the monocular or stereo form of keypoint $i$:

$$
\{\mathbf{R},\mathbf{t}\}=\operatorname*{argmin}_{\mathbf{R},\mathbf{t}}\sum_{i\in\mathcal{X}}\rho\Bigl(\bigl\|\mathbf{x}^{i}_{(\cdot)}-\pi_{(\cdot)}(\mathbf{R}\mathbf{X}^{i}+\mathbf{t})\bigr\|^{2}_{\Sigma}\Bigr). \tag{2}
$$
:::

:::definition[Local BA]
Let $\mathcal{K}_L$ be the covisible keyframes being optimised and $\mathcal{P}_L$ the points they see. Other keyframes $\mathcal{K}_F$ that observe $\mathcal{P}_L$ contribute to the cost but are held fixed; $\mathcal{X}_k$ is the set of matches between points in $\mathcal{P}_L$ and keypoints in keyframe $k$:

$$
\{\mathbf{X}^i,\mathbf{R}_l,\mathbf{t}_l\mid i\in\mathcal{P}_L,\,l\in\mathcal{K}_L\}=\operatorname*{argmin}\sum_{k\in\mathcal{K}_L\cup\mathcal{K}_F}\ \sum_{j\in\mathcal{X}_k}\rho(E_{kj}),\quad
E_{kj}=\bigl\|\mathbf{x}^j_{(\cdot)}-\pi_{(\cdot)}(\mathbf{R}_k\mathbf{X}^j+\mathbf{t}_k)\bigr\|^2_\Sigma. \tag{4}
$$
:::

Full BA is the special case of local BA in which all keyframes and points are optimised, except the origin keyframe, which is fixed to remove gauge freedom (§III-C).

## System

:::algorithm[ORB-SLAM2 pipeline]
::input[Monocular, rectified stereo or RGB-D stream; calibration $f_x, f_y, c_x, c_y$ (and $b$).]
::output[Keyframe trajectory and sparse map of ORB points; metric for stereo and RGB-D.]

1. Pre-process each frame into monocular, close and far stereo keypoints (above) and discard the images.
2. Initialise (stereo/RGB-D): the first frame becomes a keyframe at the origin and the initial map is built from all its stereo keypoints. No structure-from-motion initialisation is needed (§III-B).
3. Tracking thread: match the frame to the local map and refine its pose by motion-only BA (Eq. 2).
4. Keyframe decision: insert a keyframe when tracked close points drop below $\tau_t = 100$ and the frame could create at least $\tau_c = 70$ new close stereo points. This adds to ORB-SLAM's insert-often-then-cull policy (§III-E).
5. Local mapping thread: triangulate new points and run local BA (Eq. 4) over $\mathcal{K}_L$, $\mathcal{P}_L$.
6. Loop closing thread: detect loops with DBoW2 place recognition, validate and correct them by pose-graph optimisation. Because depth makes scale observable, validation and the pose graph use rigid-body transformations rather than similarities (§III-D).
7. Full BA thread: after the pose graph, run full BA in a separate thread. It is aborted if a new loop is detected meanwhile; on completion the corrections are propagated to the keyframes not updated by it through the spanning tree (§III-D).
:::

Steps 2, 4 and 6 describe stereo and RGB-D input. Monocular input runs as in ORB-SLAM: the initial map comes from multi-view initialisation, and loops are validated and corrected with similarities, because scale can drift (Fig. 2, §III-B, §III-D).

The covisibility graph and minimum spanning tree structure the keyframes, and ORB is used for tracking, mapping and place recognition (§III). Relocalization uses place recognition when tracking is lost.

## Localization mode

A lightweight mode disables local mapping and loop closing and tracks the camera against the existing map using visual-odometry matches together with map-point matches (§III-F). It works as long as there are not significant changes in the environment.

# Implementation

The residual of Eqs. 2–4 for one stereo observation in Rust, as the page's own illustration of Eqs. 1 and 3 (not the paper's code); `pose_world_to_cam` is $(\mathbf{R}, \mathbf{t})$:

```rust
/// Stereo reprojection residual: observed (u_L, v_L, u_R) minus pi_s(R X + t), Eq. 3.
fn residual_stereo(
    r: &[[f64; 3]; 3], t: &[f64; 3], x_world: &[f64; 3],
    obs: &[f64; 3], fx: f64, fy: f64, cx: f64, cy: f64, b: f64,
) -> [f64; 3] {
    let p: [f64; 3] = std::array::from_fn(|i| {
        r[i][0] * x_world[0] + r[i][1] * x_world[1] + r[i][2] * x_world[2] + t[i]
    });
    [
        obs[0] - (fx * p[0] / p[2] + cx),
        obs[1] - (fy * p[1] / p[2] + cy),
        obs[2] - (fx * (p[0] - b) / p[2] + cx),
    ]
}

/// RGB-D keypoint to stereo form, Eq. 1: u_R = u_L - fx * b / d.
fn virtual_right(u_l: f64, d: f64, fx: f64, b: f64) -> f64 {
    u_l - fx * b / d
}
```

# Remarks

- Failure modes reported: tracking is lost in parts of EuRoC V2_03 (difficult) due to severe motion blur (Table II marks it X; the paper notes the sequence can be processed with IMU information). On highway KITTI 01 few close points can be tracked because of high speed and low frame rate, so translation error is slightly worse while orientation stays accurate (§IV-A). The loop in KITTI 09 is not detected because it happens in very few frames at the end of the sequence (§IV-A).
- Monocular ORB-SLAM fails on KITTI 01 and suffers scale drift on KITTI 08; the stereo system does not (§IV-A).
- Far points give weak translation and scale information (§III-A). Scenes with dense covisibility make loop fusion, the pose graph and full BA costlier (fr3 office, Table IV, §IV-D).
- The method is feature-based; the authors say direct methods are expected to be more robust to motion blur and poorly textured environments (§II-A), and that dense reconstruction is outside its scope (§II-B). Localization mode assumes a largely static environment (§III-F).
- The paper gives no numeric Huber threshold or $\Sigma$ values (§III-C). Each sequence is run five times and the median reported because of multithreading non-determinism (§IV; Intel Core i7-4790, 16 GB).
- Reported results. KITTI stereo (Table I), $t_{rel}$ in % against Stereo LSD-SLAM, ORB-SLAM2 first: 00 0.70/0.63; 01 1.39/2.36; 02 0.76/0.79; 03 0.71/1.01; 04 0.48/0.38; 05 0.40/0.64; 06 0.51/0.71; 07 0.50/0.56; 08 1.05/1.11; 09 0.87/1.14; 10 0.60/0.72; ORB-SLAM2 is not better on 00 and 04 in $t_{rel}$ nor on 00, 01, 02 in $t_{abs}$ (04, 07 tied). EuRoC translation RMSE in m (Table II), ORB-SLAM2/Stereo LSD-SLAM: V1_01 0.035/0.066; V1_02 0.020/0.074; V1_03 0.048/0.089. TUM RGB-D RMSE in m (Table III), ORB-SLAM2/ElasticFusion/Kintinuous/DVO-SLAM/RGB-D SLAM: fr1/desk 0.016/0.020/0.037/0.021/0.026; fr2/xyz 0.004/0.011/0.029/0.018/-; fr3/office 0.010/0.017/0.030/0.035/-. It is not best on fr1/room (DVO-SLAM 0.043 against 0.047) or fr3/nst (ElasticFusion 0.016 against 0.019). The authors compensated a 4% depth scale bias in the freiburg2 depth maps and say this could partly explain their better results there (§IV-C).
- Timing (Table IV, mean ± 2 std in ms; EuRoC V2_02 stereo 752×480, 20 Hz, 1000 ORB / KITTI 07 stereo 1226×370, 10 Hz, 2000 ORB / TUM fr3 office RGB-D 640×480, 30 Hz, 1000 ORB): tracking 41.66 ± 18.90 / 49.47 ± 12.10 / 25.58 ± 9.76; local BA 137.99 ± 248.18 / 69.29 ± 61.88 / 196.67 ± 213.42; full BA 349.25 / 1144.06 / 1640.96, with loop sizes of 82 / 248 / 225 keyframes.

# References

1. R. Mur-Artal, J. D. Tardós. *ORB-SLAM2: An Open-Source SLAM System for Monocular, Stereo, and RGB-D Cameras.* IEEE Transactions on Robotics, 2017. [arXiv:1610.06475](https://arxiv.org/pdf/1610.06475)
2. R. Mur-Artal, J. M. M. Montiel, J. D. Tardós. *ORB-SLAM: A Versatile and Accurate Monocular SLAM System.* IEEE Transactions on Robotics, 2015.
3. E. Rublee, V. Rabaud, K. Konolige, G. Bradski. *ORB: An efficient alternative to SIFT or SURF.* ICCV, 2011.
