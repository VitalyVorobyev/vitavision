---
title: "MonoSLAM"
date: 2026-12-13
summary: "Real-time single-camera SLAM as a full-covariance extended Kalman filter: one Gaussian over the camera state and a sparse map of 3D patch landmarks, a constant-velocity motion prior, active gated patch search, and ray-with-depth-hypotheses initialization of new features."
tags: ["classical", "probabilistic", "real-time", "pose-estimation"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, pinhole-camera-model, camera-distortion-models, pose-estimation, feature-matching]
failureModes: []
relations:
  - type: compared_with
    target: ptam
    confidence: medium
    caution: "PTAM's numeric comparison used a SceneLib EKF-SLAM with JCBB on one synthetic exploration sequence, not MonoSLAM itself."
sources:
  primary: davison2007-monoslam
  references: [shi-tomasi1994-features, klein2007-ptam]
  notes: |
    Davison, Reid, Molton and Stasse, IEEE TPAMI 29(6), 2007. State and
    covariance (Sec. 3.1, Eqs. 1-2); motion model (Sec. 3.4, Eqs. 3-5);
    measurement model and innovation covariance (Sec. 3.5, Eqs. 6-11);
    feature initialization (Sec. 3.6); map management (Sec. 3.7); patch
    normal estimation (Sec. 3.8, Eq. 12); experiments (Sec. 4-6); limits
    (Sec. 3.1, 3.5-3.8, 4, 7).
---

# Goal

Recover, in real time, the 3D trajectory of a single freely moving, calibrated camera through a previously unknown, rigid, static scene, together with a sparse map of point landmarks. The input is a monochrome image stream at 30 Hz (320 x 240 in the reported calibration), a pre-calibrated camera model (pinhole plus one-parameter radial distortion) and a small known target, typically four features of known position and appearance, placed in front of the camera at start-up; the target fixes the world frame and the metric scale. The output at every frame is a Gaussian estimate (mean $\hat{\mathbf{x}}$, covariance $P$) of the camera state and of every mapped 3D point. The paper treats localization as the main output and the sparse map as "optimized toward enabling localization". The method is aimed at room-sized, extended and looping motion in a restricted environment, not at large-scale exploration.

# Algorithm

The standard "single, full covariance" EKF-SLAM formulation is applied to one camera. The camera state and all landmark positions are stacked in one state vector with one joint covariance; the off-diagonal blocks of $P$ store the correlations between camera and features, which is what lets a loop closure pull many features into place at once.

## State and map

Let $W$ be the world frame (fixed by the start-up target) and $R$ the frame carried by the camera. The stacked state and covariance are

$$
\hat{\mathbf{x}} = \begin{pmatrix} \hat{\mathbf{x}}_v \\ \hat{\mathbf{y}}_1 \\ \hat{\mathbf{y}}_2 \\ \vdots \end{pmatrix}, \qquad
P = \begin{bmatrix} P_{xx} & P_{xy_1} & P_{xy_2} & \cdots \\ P_{y_1x} & P_{y_1y_1} & P_{y_1y_2} & \cdots \\ P_{y_2x} & P_{y_2y_1} & P_{y_2y_2} & \cdots \\ \vdots & \vdots & \vdots & \ddots \end{bmatrix},
$$

where $\mathbf{x}_v$ is the camera state and $\mathbf{y}_i$ the position of mapped feature $i$ in $W$. The camera state has 13 parameters:

$$
\mathbf{x}_v = \begin{pmatrix} \mathbf{r}^W \\ \mathbf{q}^{WR} \\ \mathbf{v}^W \\ \boldsymbol{\omega}^R \end{pmatrix},
$$

with $\mathbf{r}^W$ the metric camera position in $W$, $\mathbf{q}^{WR}$ the orientation quaternion relating $R$ to $W$, $\mathbf{v}^W$ the linear velocity in $W$ and $\boldsymbol{\omega}^R$ the angular velocity in $R$. The covariance is $O(N^2)$ in memory and the update $O(N^2)$ in computation for $N$ features; real-time operation at 30 Hz is bounded to around 100 features. The map is kept to roughly 12 visible reliable features with a wide-angle camera.

## Motion model

Between frames, the camera is assumed to move with constant linear and angular velocity, perturbed by zero-mean Gaussian accelerations that act as impulses over the step $\Delta t$:

$$
\mathbf{n} = \begin{pmatrix} \mathbf{V}^W \\ \boldsymbol{\Omega}^R \end{pmatrix} = \begin{pmatrix} \mathbf{a}^W \Delta t \\ \boldsymbol{\alpha}^R \Delta t \end{pmatrix},
$$

where $\mathbf{a}^W$ is the linear acceleration and $\boldsymbol{\alpha}^R$ the angular acceleration. The covariance $P_n$ of $\mathbf{n}$ is taken diagonal (uncorrelated noise in all linear and rotational components), although $\mathbf{V}^W$ and $\boldsymbol{\Omega}^R$ could in principle be coupled. The state update is

$$
\mathbf{f}_v = \begin{pmatrix} \mathbf{r}^W_{\text{new}} \\ \mathbf{q}^{WR}_{\text{new}} \\ \mathbf{v}^W_{\text{new}} \\ \boldsymbol{\omega}^R_{\text{new}} \end{pmatrix} = \begin{pmatrix} \mathbf{r}^W + (\mathbf{v}^W + \mathbf{V}^W)\Delta t \\ \mathbf{q}^{WR} \times \mathbf{q}\big((\boldsymbol{\omega}^R + \boldsymbol{\Omega}^R)\Delta t\big) \\ \mathbf{v}^W + \mathbf{V}^W \\ \boldsymbol{\omega}^R + \boldsymbol{\Omega}^R \end{pmatrix},
$$

where $\mathbf{q}(\mathbf{u})$ is the quaternion defined by the angle-axis rotation vector $\mathbf{u}$ and $\times$ is quaternion multiplication. The process noise added to the camera block of the covariance is

$$
Q_v = \frac{\partial \mathbf{f}_v}{\partial \mathbf{n}}\, P_n\, \frac{\partial \mathbf{f}_v}{\partial \mathbf{n}}^{\!\top},
$$

and the filter also needs $\partial \mathbf{f}_v / \partial \mathbf{x}_v$; the paper describes these Jacobian calculations as complicated but a tractable matter of differentiation and does not give them. The choice of $P_n$ sets the smoothness/agility trade-off: a small $P_n$ suits very smooth motion but cannot cope with sudden movement, while a large $P_n$ copes with rapid acceleration but requires many good measurements at each step to constrain the estimates. The reported setting is a standard deviation of 10 m s$^{-2}$ linear and 6 rad s$^{-2}$ angular acceleration.

## Measurement model

For mapped feature $i$, the position relative to the camera is

$$
\mathbf{h}_L^R = R^{RW}\big(\mathbf{y}_i^W - \mathbf{r}^W\big),
$$

with $R^{RW}$ the rotation matrix taking coordinates in $W$ to coordinates in $R$. The pinhole projection of the camera-frame point $\mathbf{h}_L^R = (h_{Lx}^R, h_{Ly}^R, h_{Lz}^R)^\top$ to pixel coordinates is

$$
\mathbf{h}_i = \begin{pmatrix} u \\ v \end{pmatrix} = \begin{pmatrix} u_0 - f k_u \, h_{Lx}^R / h_{Lz}^R \\ v_0 - f k_v \, h_{Ly}^R / h_{Lz}^R \end{pmatrix},
$$

where $(u_0, v_0)$ is the principal point and $f k_u$, $f k_v$ the focal lengths in pixels. A one-parameter radial distortion model, chosen because to a good approximation it is invertible, maps the undistorted position $(u, v)$ to the distorted position $(u_d, v_d)$:

$$
u_d - u_0 = \frac{u - u_0}{\sqrt{1 + 2 K_1 r^2}}, \quad v_d - v_0 = \frac{v - v_0}{\sqrt{1 + 2 K_1 r^2}}, \quad r = \sqrt{(u - u_0)^2 + (v - v_0)^2}.
$$

The reported calibration for 320 x 240 capture is $K_1 = 6 \times 10^{-6}$, $f k_u = f k_v = 195$ pixels, $(u_0, v_0) = (162, 125)$. Feature matching is performed on the raw, distorted wide-angle images rather than undistorting them first. The 2 x 2 innovation covariance of the predicted image position $\mathbf{u}_{di} = (u_d, v_d)^\top$ is

$$
S_i = \frac{\partial \mathbf{u}_{di}}{\partial \mathbf{x}_v} P_{xx} \frac{\partial \mathbf{u}_{di}}{\partial \mathbf{x}_v}^{\!\top} + \frac{\partial \mathbf{u}_{di}}{\partial \mathbf{x}_v} P_{xy_i} \frac{\partial \mathbf{u}_{di}}{\partial \mathbf{y}_i}^{\!\top} + \frac{\partial \mathbf{u}_{di}}{\partial \mathbf{y}_i} P_{y_ix} \frac{\partial \mathbf{u}_{di}}{\partial \mathbf{x}_v}^{\!\top} + \frac{\partial \mathbf{u}_{di}}{\partial \mathbf{y}_i} P_{y_iy_i} \frac{\partial \mathbf{u}_{di}}{\partial \mathbf{y}_i}^{\!\top} + R,
$$

where $R$ is the diagonal measurement-noise covariance, its magnitude set by the image resolution.

## Pipeline

:::algorithm[MonoSLAM, one frame]
::input[Image at time $t$; state $\hat{\mathbf{x}}$, covariance $P$; map of patch features (saved 11 x 11 templates) and partially initialized features.]
::output[Updated $\hat{\mathbf{x}}$ and $P$; camera pose; updated map.]

1. **Predict.** Propagate the camera state with $\mathbf{f}_v$ and add $Q_v$ to the camera block of $P$.
2. **Select and predict measurements.** For each visible mapped feature, compute $\mathbf{h}_i$, its distorted position $\mathbf{u}_{di}$ and $S_i$. Features with high $S_i$ (high expected information) are measured first; at most 10 or 12 searches are made per frame.
3. **Active search.** For each selected feature, warp the saved 11 x 11 patch through the current pose estimate as if it lay on a plane, and run normalized cross-correlation only inside the elliptical $3\sigma$ gate of $S_i$ around the prediction. The search regions are typically 15 to 20 pixels across.
4. **Update.** Apply the EKF update with the matched measurements; the cross-covariances in $P$ propagate the correction to all features.
5. **Initialize.** Advance the depth hypotheses of partially initialized features by correlation searches; convert converged ones to Gaussian 3D points.
6. **Map management.** Add new features where too few are visible, delete features that repeatedly fail.
:::

## Feature initialization

A single image does not observe depth. A newly detected feature is inserted as a semi-infinite ray, represented by the partially initialized vector

$$
\mathbf{y}_{pi} = \begin{pmatrix} \mathbf{r}_i^W \\ \hat{\mathbf{h}}_i^W \end{pmatrix},
$$

the ray origin $\mathbf{r}_i^W$ (the camera position at detection) and a unit direction $\hat{\mathbf{h}}_i^W$, both in $W$. A depth hypothesis $\lambda$ along the ray is the world point

$$
\mathbf{y}_{\lambda,i} = \mathbf{r}_i^W + \lambda\, \hat{\mathbf{h}}_i^W.
$$

A set of such hypotheses is spread uniformly in depth along the ray (0.5 m to 5 m, 100 particles in the paper's Fig. 5). Subsequent frames project the hypotheses into the image as elliptical search regions, and the correlation outcome reweights the hypotheses by Bayes' rule. Measurements during these few frames inform only the depth, not the ray parameters, a good approximation because depth uncertainty is much larger than direction uncertainty. When the ratio $\sigma_{\text{depth}} / \text{depth}$ of the depth distribution drops below 0.3, the feature is converted to a Gaussian 3D point and added to the main state; the paper reports that 2 to 4 frames are sufficient.

## Map management and patch normals

New features are found with the Shi and Tomasi interest operator, taking the best candidate inside a box of around 80 x 60 pixels. New features are added only when fewer than the target number are visible; the box is then placed at a random image position that does not overlap existing features and where, given the current velocity estimates, new features are not expected to leave the view immediately. A feature is deleted if more than 50 percent of its measurement attempts fail, which also removes features on moving structures. A feature is predicted measurable only if the camera has not translated too far from the viewpoint where it was initialized, since correlation would then be expected to fail; a full range of rotation can be handled. Saved patches are never updated, because updated templates tend to drift from their initial positions. The normal of each locally planar patch is initially assumed parallel to the feature-to-camera vector at initialization. Optionally, the normal can be estimated per feature in a separate two-parameter EKF, using a probabilistic inverse-compositional image alignment step whose warp is the plane-induced homography

$$
H = C\,R\,\big[\mathbf{n}^\top \mathbf{x}_p\, I - \mathbf{t}\,\mathbf{n}^\top\big]\,C^{-1},
$$

with $C$ the camera calibration matrix, $R$ and $\mathbf{t}$ the camera motion between the two views, $\mathbf{n}$ the surface normal, $\mathbf{x}_p$ the image projection of the patch centre and $I$ the identity. Normal estimation works only for large, well-textured patches; simple corner-like patches constrain the warp badly. Normal estimates are assumed only weakly correlated with camera and feature positions, so they stay out of the main state.

# Implementation

The paper reports a 30 Hz implementation on standard PC and camera hardware. On a 1.6 GHz Pentium M, the per-frame cost within the 33 ms budget is (Sec. 6.2):

| Stage | Time |
|---|---|
| Image loading and administration | 2 ms |
| Image correlation searches | 3 ms |
| Kalman filter update | 5 ms |
| Feature initialization search | 4 ms |
| Graphical rendering | 5 ms |
| Total | 19 ms |

The paper adds that doubling the rate to 60 Hz should be possible if the graphical rendering were simplified. In the ground-truth experiment (Sec. 6.1) a hand-held camera with a hanging plumb-line followed a precisely measured rectangular track, so that its ground-truth position at the four corner way-points was known to an assessed 1 cm; the paper concludes that localization is accurate to a few centimetres, with jitter on the order of 1 to 2 cm. Some coordinates show consistent errors larger than the jitter that persist during loops while reducing by around 1 cm per loop. The paper reports no quantitative head-to-head comparison with other systems. The same filter was run on the HRP-2 humanoid with a 3-axis gyro (200 Hz, sampled at 30 Hz, standard deviation 0.01 rad s$^{-1}$ per element) fused as an internal measurement update before visual processing, and walking a circle of radius 0.75 m in about 30 s (Sec. 5).

# Remarks

- Assumptions: rigid, static scene; calibrated camera with the radial model above; known initialization target with zero uncertainty and initial pose known to a few degrees and centimetres; smooth motion; locally planar patches; a single multivariate Gaussian over all map parameters.
- Scale: the $O(N^2)$ covariance bounds the map to about 100 features at 30 Hz. The paper calls it unproven whether FastSLAM-type methods coping with many more features could give such good repeatable localization, and lists large environments as future work needing a submapping strategy.
- Motion: initialization performs more poorly with motion along the optic axis, where little parallax is measured. Very sudden, jerky movement cannot be coped with, and fast motion is handled only within what $P_n$ and 30 Hz capture allow.
- Loss of tracking: views with no useful features (a blank wall or ceiling) cannot be coped with, although tracking survives periods with as few as two or three visible features, with growing uncertainty. The paper does not claim active search is sensible when the camera is lost; a different process would be needed to relocalize under very high uncertainty.
- Mismatches caused by similar appearance can potentially lead to catastrophic failure; they are extremely rare during good tracking because of the large templates and tiny search regions.
- Initialization: features that have just crossed the 0.3 threshold typically retain large depth uncertainty. Measurements of a partially initialized feature do not refine the camera estimate until the feature is fully initialized; the paper notes that the inverse-depth techniques of Sola et al. and Montiel et al. (uniform-in-inverse-depth Gaussians, and an inverse-depth reparametrization permitting more straightforward and efficient initialization within the standard EKF) improve on this.
- Accuracy is significantly improved by trading per-pixel angular resolution for field of view, so wide-angle cameras (field of view near 100 degrees) are used with shutter and gain set to suppress motion blur.

## When to choose MonoSLAM over PTAM

[PTAM](/atlas/ptam) keeps tracking and mapping in two threads and refines a keyframe map with bundle adjustment; MonoSLAM keeps one filter over the camera and the map. The only head-to-head numbers come from the PTAM paper (Sec. 7.3), and its comparator was an EKF-SLAM system built on the SceneLib library with JCBB data association. They come from one synthetic sequence of continual exploration with a 18.2 m trajectory, after alignment to ground truth by a 6-DOF rigid transform plus scale: PTAM built a map of 6600 features with a 6 mm standard deviation from ground truth, the EKF system 114 features and 135 mm; per-frame time was about 20 ms for PTAM and grew from 3 ms to 40 ms for the EKF system as its map grew. Caveats recorded there: the EKF timings include mapping, while PTAM's 20 ms is tracking only, with mapping on a second core; PTAM's map contains clear outliers, while all 114 EKF features appear to be inliers; and, by the PTAM authors' own account, continual exploration is neither system's strong point and not typical use in an augmented-reality setting (PTAM Sec. 7.3).

- Choose MonoSLAM when an explicit, accessible uncertainty estimate matters: the filter carries an explicit joint covariance over camera and features (Davison et al. Sec. 3.1, Eq. 1), whereas PTAM's covariance is implicit and not trivial to access (PTAM Sec. 7.3).
- Choose MonoSLAM when metric scale and a fixed world frame are wanted from the start: a known target of typically four features defines both (Davison et al. Sec. 3.3), while PTAM's map has arbitrary scale, set by assuming a 10 cm stereo baseline (PTAM Sec. 6.1).
- Choose MonoSLAM when loops must be closed in the SLAM sense: the off-diagonal covariance blocks let a loop closure pull many features into place at once (Davison et al. Sec. 3.1, Sec. 5.3), while PTAM is not designed to close large loops because its tracker's M-estimator is not informed of feature-map uncertainties; its authors add that loops can be closed by careful camera placement and that this is not an issue in practical AR use (PTAM Sec. 8.2).
- Choose MonoSLAM when computing hardware is modest: active search measures at most 10 or 12 features per frame, each only inside its gated region (Davison et al. Sec. 3.5), and a whole frame takes 19 ms on a single 1.6 GHz Pentium M (Davison et al. Sec. 6.2), while PTAM searches 50 coarse and up to 1000 fine patches per frame on a dual-core desktop and its authors note that it requires fairly powerful computing hardware (PTAM Sec. 5.5, Sec. 6.5, Sec. 8).
- Choose PTAM when the map should be larger or denser: the EKF covariance is $O(N^2)$ and bounds real-time operation to about 100 features at 30 Hz (Davison et al. Sec. 3.1), while PTAM runs with 2000 to 6000 points and 40 to 120 keyframes (PTAM Sec. 4), with a practical limit of about 6000 points and 150 keyframes (PTAM Sec. 7.2).
- Choose PTAM when the map will keep growing: its tracking time stays near 20 ms per frame, while the EKF frame rate drops as the map grows (PTAM Sec. 7.3, Sec. 7.4); the cost is that exploring new areas slows down (PTAM Sec. 7.4).
- Choose PTAM when a refined map matters more than a filtered one: mapping is based on keyframes processed with bundle adjustment (PTAM Sec. 2).
- Choose PTAM when the user should not have to keep the camera moving smoothly: its authors report that no "SLAM wiggle" (continual smooth motion to initialise new features at the correct depth) is needed, and that it works best when the user pauses at a point of interest and then moves on, not necessarily smoothly (PTAM Sec. 7.4); new map points still need a keyframe a minimum distance from existing ones (PTAM Sec. 6.2). Its start-up does need the user to translate smoothly between two key presses (PTAM Sec. 6.1), where MonoSLAM needs the known target in view (Davison et al. Sec. 3.3).

# References

1. A. J. Davison, I. D. Reid, N. D. Molton, O. Stasse. *MonoSLAM: Real-Time Single Camera SLAM.* IEEE Transactions on Pattern Analysis and Machine Intelligence 29(6), 2007. [doi:10.1109/tpami.2007.1049](https://doi.org/10.1109/tpami.2007.1049)
2. J. Shi, C. Tomasi. *Good Features to Track.* IEEE CVPR, 1994.
3. G. Klein, D. W. Murray. *Parallel Tracking and Mapping for Small AR Workspaces.* IEEE and ACM International Symposium on Mixed and Augmented Reality (ISMAR), 2007. [doi:10.1109/ismar.2007.4538852](https://doi.org/10.1109/ismar.2007.4538852)
