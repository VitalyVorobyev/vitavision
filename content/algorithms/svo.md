---
title: "SVO (Semi-Direct Visual Odometry)"
date: 2026-12-13
summary: "Monocular visual odometry that estimates frame-to-frame pose by sparse photometric alignment of small patches, refines each feature position by patch alignment against a keyframe, then minimises reprojection error; a mapping thread keeps a depth filter per candidate point whose measurement model is a Gaussian plus uniform mixture."
tags: ["classical", "optimization", "pose-estimation", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, lucas-kanade, bundle-adjustment, pose-estimation, epipolar-geometry, homography, image-pyramid, pinhole-camera-model]
failureModes: []
sources:
  primary: forster2014-svo
  references:
    - klein2007-ptam
    - baker2004-lucas-kanade-20
---

# Goal

Recover, from a single calibrated camera, the 6-DoF pose of every frame and a sparse map of 3D points, for micro aerial vehicles (MAVs) in GPS-denied environments. The paper's motivating configuration is a downward-looking camera; earlier MAV work it cites combined such a camera with an IMU, whereas SVO itself uses the camera only. Scale is not observable from one camera, so the evaluation aligns scale on the first 10 measurements and reports the residual scale drift.

The input is a stream of intensity images $I_k : \Omega \subset \mathbb{R}^2 \to \mathbb{R}$ with known intrinsics. The output is the world-to-camera pose $\mathbf{T}_{k,w} \in SE(3)$ per frame together with the 3D points. The paper contrasts feature-based methods (detect, match descriptors, estimate robustly with epipolar geometry, refine by reprojection error) with direct methods (estimate structure and motion from intensities by minimising photometric error) and positions SVO as combining the two: correspondence is an implicit result of direct motion estimation rather than of explicit feature extraction and matching, so features are extracted only when a keyframe is selected.

# Algorithm

**Notation.** The camera projection is $\mathbf{u} = \pi({}_k\mathbf{p})$ and back-projection with depth is ${}_k\mathbf{p} = \pi^{-1}(\mathbf{u}, d_\mathbf{u})$, where $d_\mathbf{u}$ is the depth and $\mathcal{R} \subseteq \Omega$ is the domain where depth is known. A world point maps to the camera frame $k$ by ${}_k\mathbf{p} = \mathbf{T}_{k,w}\,{}_w\mathbf{p}$, and the relative transform is $\mathbf{T}_{k,k-1} = \mathbf{T}_{k,w}\,\mathbf{T}_{k-1,w}^{-1}$. Increments use twists $\mathbf{T}(\xi) = \exp(\hat\xi)$ with $\xi = (\omega, \nu)^\top \in \mathbb{R}^6$, $\omega$ the angular and $\nu$ the linear velocity; $\mathfrak{se}(3)$ is the tangent space of $SE(3)$ at the identity.

SVO runs two parallel threads, as in [PTAM](/atlas/ptam).

## Motion-estimation thread (three steps per frame)

1. **Sparse model-based image alignment.** The relative pose to the previous frame minimises the photometric error of small patches around the projections of known 3D points. The dense formulation is the negative log-likelihood of intensity residuals,
$$
\mathbf{T}_{k,k-1} = \arg\min_{\mathbf{T}} \iint_{\bar{\mathcal R}} \rho\big[\delta I(\mathbf{T},\mathbf{u})\big]\,d\mathbf{u},
\qquad
\delta I(\mathbf{T},\mathbf{u}) = I_k\big(\pi(\mathbf{T}\cdot\pi^{-1}(\mathbf{u}, d_\mathbf{u}))\big) - I_{k-1}(\mathbf{u}),
$$
over the visible domain $\bar{\mathcal R} = \{\mathbf{u} \mid \mathbf{u}\in\mathcal R_{k-1} \wedge \pi(\mathbf{T}\cdot\pi^{-1}(\mathbf{u}, d_\mathbf{u}))\in\Omega_k\}$. With unit-variance normal residuals $\rho[\cdot] \doteq \tfrac12\|\cdot\|^2$; the paper remarks that in practice a robust cost must be applied. The sparse version uses $4\times4$ patches $\mathbf{I}(\mathbf{u}_i)$ at feature locations with known depth $d_{\mathbf{u}_i}$:
$$
\mathbf{T}_{k,k-1} = \arg\min_{\mathbf{T}} \tfrac12 \sum_{i\in\bar{\mathcal R}} \big\|\delta\mathbf{I}(\mathbf{T}_{k,k-1},\mathbf{u}_i)\big\|^2 .
$$
It is solved with the [inverse compositional formulation](/atlas/inverse-compositional-alignment) of [Lucas-Kanade](/atlas/lucas-kanade) (Baker and Matthews [27] in the paper). With $\mathbf{p}_i = \pi^{-1}(\mathbf{u}_i, d_{\mathbf{u}_i})$ and the current estimate $\hat{\mathbf{T}}_{k,k-1}$,
$$
\delta\mathbf{I}(\xi,\mathbf{u}_i) = \mathbf{I}_k\big(\pi(\hat{\mathbf{T}}_{k,k-1}\,\mathbf{p}_i)\big) - \mathbf{I}_{k-1}\big(\pi(\mathbf{T}(\xi)\,\mathbf{p}_i)\big),
\qquad
\hat{\mathbf{T}}_{k,k-1} \leftarrow \hat{\mathbf{T}}_{k,k-1}\,\mathbf{T}(\xi)^{-1}.
$$
Linearising, $\delta\mathbf{I}(\xi,\mathbf{u}_i)\approx\delta\mathbf{I}(0,\mathbf{u}_i)+\nabla\delta\mathbf{I}(0,\mathbf{u}_i)\,\xi$, gives the Gauss-Newton normal equations
$$
\mathbf{J}^\top\mathbf{J}\,\xi = -\mathbf{J}^\top\delta\mathbf{I}(0),
\qquad
\mathbf{J}_i = \nabla\delta\mathbf{I}(0,\mathbf{u}_i)\in\mathbb{R}^{16\times6},
$$
with the chain rule, in which the minus sign comes from the reference patch being subtracted in the residual,
$$
\frac{\partial\delta\mathbf{I}}{\partial\xi} = -\frac{\partial \mathbf{I}_{k-1}(\mathbf{a})}{\partial\mathbf{a}}\bigg|_{\mathbf{a}=\mathbf{u}_i}
\frac{\partial \pi(\mathbf{b})}{\partial\mathbf{b}}\bigg|_{\mathbf{b}=\mathbf{p}_i}
\frac{\partial \mathbf{T}(\xi)}{\partial\xi}\bigg|_{\xi=0}\mathbf{p}_i .
$$
The Jacobian stays constant over all iterations (reference patch and $\mathbf{p}_i$ are fixed), so it is precomputed. Patches are not warped, for computing-speed reasons, which is valid for small frame-to-frame motions and small patches.

2. **Feature alignment.** Each projected 2D feature position is refined individually by aligning its patch with a reference patch from the keyframe $r$ "that observes the point with the closest observation angle":
$$
\mathbf{u}_i' = \arg\min_{\mathbf{u}_i'} \tfrac12 \big\|\mathbf{I}_k(\mathbf{u}_i') - \mathbf{A}_i\,\mathbf{I}_r(\mathbf{u}_i)\big\|^2 \quad \forall i,
$$
with $\mathbf{A}_i$ an affine warp of the reference patch and $8\times8$ patches, again solved by the inverse compositional Lucas-Kanade algorithm. This gives subpixel correspondences at the cost of violating the epipolar constraint (average residual around 0.3 pixels, Fig. 11). The sparse alignment of step 1 implicitly satisfies the epipolar constraint and ensures that there are no outliers, so feature alignment needs no separate outlier detection.

3. **Pose and structure refinement.** The reprojection residuals left by step 2 are minimised first as motion-only [bundle adjustment](/atlas/bundle-adjustment),
$$
\mathbf{T}_{k,w} = \arg\min_{\mathbf{T}_{k,w}} \tfrac12 \sum_i \big\|\mathbf{u}_i - \pi(\mathbf{T}_{k,w}\,{}_w\mathbf{p}_i)\big\|^2,
$$
then as structure-only BA over the observed points, and optionally as local BA over close keyframes and points.

A coarse-to-fine scheme over a five-level pyramid (half-sampled) is used for step 1: optimisation runs to convergence at the coarsest level, then at the next finer, and stops after convergence on the third level.

## Mapping thread (depth filter)

Each candidate feature carries a probabilistic depth filter. For a depth measurement $\tilde d_i^k$ the paper models

$$
p(\tilde d_i^k \mid d_i, \rho_i) = \rho_i\,\mathcal N(\tilde d_i^k \mid d_i, \tau_i^2) + (1-\rho_i)\,\mathcal U(\tilde d_i^k \mid d_i^{\min}, d_i^{\max}),
$$

a good measurement (inlier probability $\rho_i$) being Gaussian around the true depth $d_i$ and an outlier being uniform on $[d_i^{\min}, d_i^{\max}]$. The variance $\tau_i^2$ of a good measurement is computed geometrically, assuming a photometric disparity variance of one pixel in the image plane. The paper delegates the recursive Bayesian update for this model to Vogiatzis and Hernandez [28]; its only stated modification is the use of inverse depth coordinates to deal with large scene depths. It gives no update equations, no prior on $\rho_i$ and no convergence threshold: a filter starts with high uncertainty and its mean set to the average scene depth in the reference frame, depth measurements are searched along the epipolar line in the new image over a range corresponding to twice the standard deviation of the current depth estimate, and a 3D point is inserted into the map when the variance of the distribution becomes small enough.

## Keyframes and initialisation

- Feature extraction runs only when a keyframe is selected: FAST corners at every pyramid level, keeping the corner with the highest Shi-Tomasi score in each cell of a grid (cells of e.g. $30\times30$ pixels). A cell is seeded with a new depth filter only if it has no 2D-to-3D correspondence yet; the same grid is used to reproject the map before feature alignment.
- A new keyframe is selected when the distance to all keyframes exceeds 12 % of the average scene depth. A fixed number of keyframes is kept; on inserting one, the keyframe farthest from the current camera position is removed.
- Bootstrapping assumes a locally planar scene and estimates a homography between the first two keyframes, from which the initial map is triangulated. The paper says this is done "like in" PTAM, although the PTAM paper itself describes five-point stereo with an essential matrix.

# Implementation

The following is the page's own illustration of the three motion-estimation steps; it follows the equations above and omits the pyramid, keyframe management and the mapping thread.

```python
def track_frame(frame, prev_frame, map_points, T_hat):
    # Step 1: sparse image alignment (4x4 patches, inverse compositional).
    # J_i = d(deltaI)/d(xi) at xi = 0 is 16x6 and precomputed once.
    J = stack([jacobian_at_zero(prev_frame, p) for p in map_points])
    H = J.T @ J
    while not converged:
        r = stack([residual(frame, prev_frame, T_hat, p) for p in map_points])
        xi = solve(H, -J.T @ r)               # J^T J xi = -J^T deltaI(0)
        T_hat = T_hat @ se3_exp(xi).inverse()  # T <- T T(xi)^-1

    # Step 2: feature alignment (8x8 patches, affine warp, keyframe r).
    u = [align_to_keyframe(frame, p, closest_keyframe(p, T_hat)) for p in map_points]

    # Step 3: reprojection-error refinement.
    T_hat = motion_only_ba(T_hat, map_points, u)
    map_points = structure_only_ba(T_hat, map_points, u)
    return T_hat, map_points
```

# Remarks

- **Claimed contributions.** The paper lists two: a semi-direct VO pipeline claimed faster and more accurate than the state of the art for MAVs, and the integration of a probabilistic mapping method robust to outlier measurements. The same section also argues for many (hundreds) of small patches rather than few (tens) of large planar patches, which the paper says increases robustness and allows neglecting patch normals; and the finding that sparse depth information suffices for a rough motion estimate and for finding feature correspondences.
- **Why three steps.** The paper reports empirically that using only the first step results in significantly more drift than all three. Skipping step 1 and tracking all features directly over large distances (e.g. 30 pixels) would need a larger patch and a pyramidal implementation and may track some features inaccurately, requiring outlier detection; this is an alternative design the paper rejects, not a failure it reports for SVO.
- **Scale.** A camera is only an angle sensor, so the scale of the map cannot be obtained; the paper presents the unknown scale and the scale drift (Fig. 10) as motivating a camera-IMU state estimation system for MAV control.
- **Accuracy experiment.** Dataset also used in Weiss et al. [2]: an 84 m trajectory flown about 1.2 m above flat ground, motion-capture ground truth, first 10 frames aligned with ground truth by Umeyama alignment. The comparison is with PTAM as modified in [2], which the paper calls to its knowledge the best monocular SLAM algorithm for MAVs; original PTAM is not compared because it does not handle large environments and is not robust enough in high-frequency texture. Values in Table II are relative pose and rotation errors per second, following Sturm et al. [32], on this single trajectory (fast / accurate SVO / PTAM):

| Metric | SVO fast | SVO accurate | PTAM |
|---|---|---|---|
| Pos-RMSE [m/s] | 0.0059 | 0.0051 | 0.0164 |
| Pos-Median [m/s] | 0.0047 | 0.0038 | 0.0142 |
| Rot-RMSE [deg/s] | 0.4295 | 0.4519 | 0.4585 |
| Rot-Median [deg/s] | 0.3686 | 0.3858 | 0.3808 |

  The paper concludes that both versions of SVO are more accurate than PTAM, and that the difference between the fast and accurate settings is not significant. It suspects the reason is that PTAM of [2] does not extract features on the highest-resolution pyramid level and does not refine all features to subpixel accuracy.
- **Settings and platforms (Table I, §VII).** Fast: at most 120 features per image, 10 keyframes, no local BA. Accurate: 200 features, 50 keyframes, local BA. At most 2 CPU cores are used. Platforms: a laptop (Intel i7, 8 cores, 2.8 GHz) and an embedded Odroid-U2 (ARM Cortex A-9, 4 cores, 1.6 GHz), the latter with the fast setting only; the camera is a global-shutter Matrix Vision BlueFox at 752x480.
- **Timing.** The per-stage figures below are the labels printed beside box plots in Figs. 13 and 14 for the fast setting; the paper does not say whether they are means or medians, and the stage labels do not sum to the printed totals (2.76 vs 3.04 ms on the laptop, 16.60 vs 18.17 ms embedded).

| Stage | Laptop (ms) | Embedded (ms) |
|---|---|---|
| Pyramid creation | 0.06 | 0.85 |
| Sparse image alignment | 0.81 | 5.53 |
| Feature alignment | 1.73 | 9.37 |
| Refinement | 0.16 | 0.85 |
| Total motion estimation | 3.04 | 18.17 |

  The frame rate is above 300 fps on the laptop and 55 fps on the embedded platform; PTAM runs at 91 fps and 27 fps on the same platforms, with feature extraction (7 ms laptop, 16 ms embedded) constituting the bulk of its time. PTAM tracks 160 to 220 features, against the limit of 120 in SVO's fast setting. In the accurate setting, motion estimation takes 6 ms on the laptop on average, and local BA at every keyframe takes 14 ms; the mapping thread is on average faster than the motion-estimation thread, so it is not limiting.
- **Texture.** The paper demonstrates operation in scenes with little, repetitive or high-frequency texture (e.g. asphalt, grass; §VII-C, Fig. 15).
- **Stated limits and assumptions.** The camera is calibrated; a locally planar scene is assumed for bootstrapping; the sparse alignment relies on small frame-to-frame motion handled by the pyramid; depth must be known at the aligned features through the map. The paper does not state whether a robust cost is applied in the sparse alignment objective. It reports no float-precision or conditioning analysis.

# References

1. C. Forster, M. Pizzoli, D. Scaramuzza. *SVO: Fast Semi-Direct Monocular Visual Odometry.* IEEE International Conference on Robotics and Automation (ICRA), 2014. [rpg.ifi.uzh.ch](https://rpg.ifi.uzh.ch/docs/ICRA14_Forster.pdf)
2. G. Klein, D. W. Murray. *Parallel Tracking and Mapping for Small AR Workspaces.* ISMAR, 2007.
3. S. Baker, I. Matthews. *Lucas-Kanade 20 Years On: A Unifying Framework.* International Journal of Computer Vision, 2004 (printed as 2002 in the SVO paper's reference list). [doi:10.1023/b:visi.0000011205.11775.fd](https://doi.org/10.1023/b:visi.0000011205.11775.fd)
4. G. Vogiatzis, C. Hernandez. *Video-based, Real-Time Multi-View Stereo.* Image and Vision Computing 29(7), 2011.
