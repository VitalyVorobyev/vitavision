---
title: "Visual SLAM and Visual Odometry"
date: 2026-12-21
summary: "Estimating camera poses and a map from images: reprojection, photometric and depth error models, filtering, sliding-window and keyframe optimisation, pose graphs, scale and sensor handling, with twelve methods from MonoSLAM to DROID-SLAM in one table."
tags: ["optimization", "real-time", "survey"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites:
  - pose-estimation
  - bundle-adjustment
  - feature-matching
  - epipolar-geometry
  - optical-flow
  - image-pyramid
  - pinhole-camera-model
  - ransac
failureModes: []
sources:
  primary: campos2021-orb-slam3
  references:
    - davison2007-monoslam
    - klein2007-ptam
    - mourikis2007-msckf
    - newcombe2011-kinectfusion
    - engel2014-lsd-slam
    - forster2014-svo
    - murartal2015-orb-slam
    - murartal2017-orb-slam2
    - engel2018-dso
    - qin2018-vins-mono
    - teed2021-droid-slam
    - nister2004-visual-odometry
  notes: |
    Survey of twelve SLAM and visual-odometry methods, drafted from the verified research
    notes of their papers. Each equation is in its own paper's notation; each statement
    about a method is that method's own paper's.
---

# Definition

Visual simultaneous localization and mapping (visual SLAM) estimates the pose of a moving camera and a map of its surroundings from an image stream. The ORB-SLAM3 paper states the goal as using on-board sensors to build a map of the environment and compute in real time the pose of the agent in that map, and distinguishes it from visual odometry, which focuses on ego-motion and does not build a map. An earlier system outside this survey, [Nistér visual odometry](/atlas/nister-visual-odometry) (2004), uses the term visual odometry for motion estimates from visual input alone. The DSO paper describes its own method as pure visual odometry, with no loop closure and no relocalisation.

The estimated state consists of camera poses and map elements. The ORB-SLAM and DROID-SLAM papers write a camera pose as an element of $SE(3)$; the MonoSLAM paper stores position, an orientation quaternion, and linear and angular velocity. Map elements differ by method: sparse 3D points (MonoSLAM, PTAM, the ORB-SLAM family, SVO, DSO), semi-dense inverse depth maps attached to keyframes (LSD-SLAM), a dense per-pixel inverse depth for each frame (DROID-SLAM) and a truncated signed distance volume (KinectFusion). MSCKF keeps no feature positions in its state.

The surveyed methods differ along five axes: the sensors used, the map representation, the error term (reprojection error on features, photometric error on intensities, or geometric error on depth), the estimation back-end (filter, sliding-window optimisation, keyframe bundle adjustment, pose graph, learned update), and the mechanism for global consistency (loop closure, relocalisation, or none).

# Decision table

| Method | Input | Map | Error term | Back-end | Loop closure and relocalisation |
|---|---|---|---|---|---|
| [MonoSLAM](/atlas/monoslam) | monocular, calibrated; small known target at start-up | sparse 3D points in one Gaussian state with a joint covariance | innovation between predicted and measured feature position | EKF with a single full covariance | correlations in the covariance carry loop closure; relocalisation needs a different process |
| [PTAM](/atlas/ptam) | monocular, calibrated; user-assisted stereo initialisation | keyframes and textured point patches | reprojection error with Tukey estimator | tracker and mapper in two threads; global and local bundle adjustment | relocalisation method of Williams, Klein and Reid implemented; not designed to close large loops |
| [MSCKF](/atlas/msckf) | IMU and a calibrated camera with known extrinsics | no feature positions in the state; sliding window of camera poses | reprojection residual projected onto the left nullspace of the feature Jacobian | EKF | none; drift accumulates without loop closure |
| [KinectFusion](/atlas/kinectfusion) | depth stream of a Kinect; no colour | truncated signed distance volume | point-to-plane residual against a raycast model | multi-scale ICP on a $6 \times 6$ normal system; no global optimisation | no explicit loop-closure detection or global optimisation (local loops close implicitly through frame-to-model tracking); interactive relocalisation |
| [LSD-SLAM](/atlas/lsd-slam) | monocular | keyframe pose graph, semi-dense inverse depth map and variance per keyframe | variance-normalised photometric error; plus an inverse-depth residual for sim(3) keyframe alignment | se(3) tracking, depth map filtering, sim(3) pose-graph optimisation | appearance-based loop-closure candidate; sim(3) edges represent scale drift |
| [SVO](/atlas/svo) | monocular, calibrated; intended for micro aerial vehicles | sparse points seeded by probabilistic depth filters | photometric error in sparse alignment, then reprojection error | two threads; motion-only, structure-only and optional local bundle adjustment | not described; the paper presents a visual odometry pipeline |
| [ORB-SLAM](/atlas/orb-slam) | monocular, calibrated | sparse ORB map points, keyframes, covisibility graph | reprojection error with Huber cost | three threads; motion-only, local and full bundle adjustment; Sim(3) pose graph | bag-of-words loop detection with Sim(3) validation; relocalisation |
| [ORB-SLAM2](/atlas/orb-slam2) | monocular, rectified stereo or RGB-D | sparse map; monocular, close stereo and far stereo keypoints | reprojection error with a stereo coordinate | three threads and a fourth for full bundle adjustment; pose graph with rigid-body transforms | loop closing, relocalisation, map reuse, localization mode |
| [ORB-SLAM3](/atlas/orb-slam3) | monocular, stereo or RGB-D; pin-hole or fisheye; optional IMU | Atlas: a set of disconnected maps | reprojection error; inertial residual in visual-inertial mode | MAP-estimation initialisation; local bundle adjustment; welding-window bundle adjustment | place recognition with geometric check; map merging; relocalisation |
| [DSO](/atlas/dso) | monocular; photometric calibration used when available | sparse points with inverse depth in a host keyframe, window of active keyframes | photometric error over an 8-pixel pattern | Gauss-Newton sliding window with Schur-complement marginalisation | none |
| [VINS-Mono](/atlas/vins-mono) | monocular camera and IMU | sparse features with inverse depth in a window; keyframe pose graph | visual residual on the unit sphere; IMU pre-integration residual | tightly coupled sliding window; 4-DOF pose graph | loop detection with relocalisation; failure returns to initialisation |
| [DROID-SLAM](/atlas/droid-slam) | monocular, stereo or RGB-D; trained with monocular input | per-frame dense inverse depth and pose; frame graph | flow-revision residual weighted by a learned confidence | recurrent update operator with a differentiable dense bundle adjustment layer; frontend and backend | backend global bundle adjustment and loop closure |

# Mathematical Description

Each subsection uses the notation of the paper it cites. No unified symbol set is imposed.

## Architecture: tracking and mapping

The PTAM paper separates tracking and mapping into two parallel threads: the tracker estimates the camera pose against the current map at frame rate, and the mapper works on keyframes and refines the map with batch bundle adjustment. ORB-SLAM uses three threads (tracking, local mapping, loop closing). SVO uses two threads, motion estimation and mapping. DROID-SLAM runs a frontend (tracking, keyframe selection, local bundle adjustment) and a backend (global bundle adjustment). MonoSLAM and MSCKF are single filters in which prediction and update are sequential steps on one state.

## Indirect formulation: reprojection error

The ORB-SLAM convention defines the residual of map point $X_{w,j}$ in keyframe $i$ as

$$
e_{i,j}=x_{i,j}-\pi_i(T_{iw},X_{w,j})
$$

and the cost as

$$
C=\sum_{i,j}\rho_h(e_{i,j}^T\Omega^{-1}_{i,j}e_{i,j}),
$$

where $\rho_h$ is the Huber cost and $\Omega_{i,j}=\sigma^2_{i,j}I_{2\times2}$ is the covariance associated with the scale at which the keypoint was detected. The same paper uses three variants of this problem: full bundle adjustment, local bundle adjustment, and motion-only bundle adjustment with points held fixed.

The PTAM paper writes the residual as

$$
e_j = (\hat u_j, \hat v_j)^T - \mathrm{CamProj}(\exp(\mu) E_{CW} p_j)
$$

with a Tukey biweight in place of the Huber cost. Its local bundle adjustment covers the newest keyframe and the four keyframes nearest to it, with the other keyframes that observe the affected points held fixed. The ORB-SLAM2 paper extends the projection with a third coordinate for stereo and RGB-D keypoints:

$$
\pi_s([X,Y,Z]^\top)=[f_x X/Z+c_x,\ f_y Y/Z+c_y,\ f_x (X-b)/Z+c_x]^\top .
$$

For RGB-D input the same paper converts depth $d$ to a virtual right-image coordinate, so that stereo and RGB-D keypoints are handled identically:

$$
u_R = u_L - \frac{f_x b}{d} .
$$

## Direct formulation: photometric error

The DSO paper defines the residual of point $p$, hosted in frame $i$ and observed in frame $j$, as

$$
E_{pj} = \sum_{p \in N_p} w_p \left\| (I_j[p'] - b_j) - \frac{t_j e^{a_j}}{t_i e^{a_i}} (I_i[p] - b_i) \right\|_\gamma ,
$$

where $N_p$ is a residual pattern of 8 pixels, $\|\cdot\|_\gamma$ is the Huber norm, $t_i$ are exposure times, and $a_i, b_i$ are per-frame affine brightness parameters. Camera intrinsics, poses, brightness parameters and all inverse depths are optimised jointly.

The LSD-SLAM paper uses the residual

$$
r_p(p, \xi_{ji}) := I_i(p) - I_j( \omega(p, D_i(p), \xi_{ji}) )
$$

and normalises it by a variance that propagates the keyframe's inverse-depth variance $V_i$ through the residual. The SVO paper splits the work: sparse model-based image alignment minimises photometric error over $4 \times 4$ patches to obtain the relative pose, feature alignment refines each feature position against a reference patch, and the remaining reprojection error is minimised by motion-only and structure-only bundle adjustment.

KinectFusion replaces both error types with a geometric residual on depth. The paper aligns the live vertex map to a model prediction with the point-to-plane energy

$$
E(T_{g,k}) = \sum_{u\in U,\ \Omega_k(u)\neq \mathrm{null}} \left\| \left(T_{g,k} \dot V_k(u) - \hat V^g_{k-1}(\hat u)\right)^T \hat N^g_{k-1}(\hat u) \right\|_2 ,
$$

and solves a linearised small-angle problem as one $6 \times 6$ system per iteration.

DROID-SLAM defines the cost over revised correspondences:

$$
E(\mathbf G',\mathbf d')=\sum_{(i,j)\in\mathcal E}\big\|\mathbf p^*_{ij}-\Pi_c(\mathbf G'_{ij}\circ\Pi_c^{-1}(\mathbf p_i,\mathbf d'_i))\big\|^2_{\Sigma_{ij}},
$$

where $\mathbf p^*_{ij}$ is the correspondence field corrected by a recurrent network and $\Sigma_{ij}=\mathrm{diag}\,\mathbf w_{ij}$ holds the learned confidence. The paper solves it by Gauss-Newton with a Schur complement over the per-pixel depth variables.

## Filtering and windowed estimation

MonoSLAM stacks the camera state and all landmark positions in one state vector with one joint covariance. The camera state has 13 parameters. The paper reports that cost is $O(N^2)$ in the number of features and bounds real-time operation to around 100 features at 30 Hz.

MSCKF keeps the current IMU state and up to $N_{max}$ past camera poses in the state, with error-state dimension $\xi = 6N + 15$. A feature observed from $M_j$ poses gives the stacked residual

$$
r^{(j)} \simeq H_X^{(j)} \tilde X + H_f^{(j)}\, {}^G\tilde p_{f_j} + n^{(j)} .
$$

Projection onto the left nullspace of $H_f^{(j)}$ with a matrix $A$ removes the feature-position error:

$$
r_o^{(j)} = A^T (z^{(j)} - \hat z^{(j)}) \simeq A^T H_X^{(j)} \tilde X + A^T n^{(j)} .
$$

The projected residual has dimension $2M_j - 3$ and is used in a standard EKF update. The paper states that the computational complexity is only linear in the number of features.

DSO and VINS-Mono instead optimise a sliding window. DSO marginalises by Schur complement,

$$
\hat H_{\alpha\alpha} = H_{\alpha\alpha} - H_{\alpha\beta} H_{\beta\beta}^{-1} H_{\beta\alpha} ,
$$

with a window of up to $N_f$ active keyframes. The VINS-Mono cost combines a marginalisation prior, Mahalanobis-weighted IMU pre-integration residuals and Huber-robustified visual residuals. The ORB-SLAM3 paper writes the visual-inertial problem as

$$
\min_{\{S_0..S_k\}, X} \left[ \sum_{i=1}^{k} \|r_I(i-1,i)\|^2_{\Sigma_I^{-1}} + \sum_{j=0}^{l-1} \sum_{i \in K^j} \rho_{Hub}(\|r_{ij}\|_{\Sigma_{ij}^{-1}}) \right] ,
$$

with the Huber kernel on reprojection residuals only. The ORB-SLAM3 paper also cites the statement that keyframe-based techniques are more accurate than filtering for the same cost. The PTAM paper reports one synthetic comparison: on a 600-frame sequence with an 18.2 m camera path, its standard deviation from ground truth is 6 mm against 135 mm for the EKF-SLAM implementation of Williams, Klein and Reid, built on Davison's SceneLib library with JCBB; the sequence includes that system's initialisation target.

## Pose graph and global consistency

ORB-SLAM closes loops with a pose graph over Sim(3) with edge residual

$$
e_{i,j}=\log_{Sim(3)}(S_{ij}S_{jw}S_{iw}^{-1}),
$$

where the loop edge is computed with Horn's method. LSD-SLAM uses a pose graph of keyframes with sim(3) similarity transforms as edges, which represents changing scale. VINS-Mono optimises a 4-DOF graph (position and yaw) because roll and pitch are observable with an IMU. The ORB-SLAM2 paper uses rigid-body transformations rather than similarities in loop validation and pose-graph optimisation, because depth makes scale observable.

## Scale and sensors

A monocular camera leaves scale unobservable. The sources resolve it differently: a known target of typically four features fixes metric scale in MonoSLAM; PTAM assumes a 10 cm translation between the initialisation views; LSD-SLAM rescales each keyframe depth map to mean inverse depth 1 and carries the factor in its sim(3) pose; ORB-SLAM compares trajectories after a similarity (7DoF) alignment. Stereo or RGB-D input (ORB-SLAM2) gives metric scale, and ORB-SLAM3 recovers metric scale from the IMU or from stereo or RGB-D input. VINS-Mono recovers it from the IMU. The VINS-Mono paper states that acceleration excitation is needed to make metric scale observable, so the estimator cannot start from a stationary condition.

# Numerical Concerns

- **Filter size.** The MonoSLAM covariance grows as $O(N^2)$ with the number of features. MSCKF avoids this by excluding feature positions from the state; its Kalman update cost is $\max(O(r^2 d), O(\xi^3))$ in the paper's notation, and neither $A$ nor $Q_1$ is formed explicitly (Givens rotations are used).
- **Depth initialisation.** MonoSLAM inserts a new feature as a ray with depth hypotheses and converts it to a Gaussian point when $\sigma_{depth}/depth$ drops below 0.3. The paper reports that inverse-depth reparametrisation was later shown to permit more straightforward and efficient initialisation. MSCKF and DSO both parametrise features by inverse depth.
- **Linearisation range.** The DSO paper states that a linearisation of the image is valid only in a 1-2 pixel radius, so all parameters entering the projection must be initialised to within that error. LSD-SLAM reports a limited convergence radius of direct alignment and uses a coarsest pyramid level of $20 \times 15$ pixels. The DSO paper calls its energy highly non-convex, and the LSD-SLAM paper attributes the limited convergence radius to the inherent non-convexity of direct alignment.
- **First-estimate Jacobians.** The DSO paper requires them to keep the non-linear null-spaces (absolute pose and scale) uncorrupted when linearising around different evaluation points.
- **Geometric versus photometric noise.** The DSO paper reports, in its noise study, that the indirect model is much more robust to geometric noise and the direct model to photometric noise, and that rolling shutter and inaccurate intrinsics are the cases in which the direct method deteriorates.
- **Degenerate geometry.** KinectFusion reports that a planar scene leaves three of the six degrees of freedom unconstrained and causes drift or failure. The ORB-SLAM paper refuses to initialise when the planar twofold ambiguity is detected, choosing between a homography and a fundamental matrix by a score ratio. The ORB-SLAM paper also reports bundle adjustment convergence problems before loop closure, and sets the Sim(3) edge information matrix to the identity, and describes the pose-graph optimisation as a rough approximation of full bundle adjustment that converges faster and better than it.
- **Scale and bias parametrisation.** ORB-SLAM3 updates scale as $s^{new} = s^{old}\exp(\delta s)$ to keep it positive and updates the gravity rotation by two angles, since rotation about gravity does not change gravity. VINS-Mono refines gravity on a 2-DOF tangent plane because its norm is known, and ignores accelerometer bias in initialisation.
- **Robust cost choice.** PTAM and ORB-SLAM differ in the estimator (Tukey and Huber, respectively); both weight residuals by the pyramid level of the measurement.
- **Learned damping.** DROID-SLAM adds a learned, softplus-positive damping to the diagonal depth block of the Schur system. Memory is the paper's stated main limitation, and the paper reports that training without the dense bundle adjustment layer yields an unstable and failure-prone system.
- **Association errors.** The MonoSLAM paper states that clutter-induced mismatches can potentially lead to catastrophic failure. The PTAM paper states that repeated structure produces outliers in the map and that a keyframe inserted after tracking falls into a local minimum could corrupt the whole map.
- **Map and window size.** The PTAM paper gives a practical limit around 6000 points and 150 keyframes, and reports that global bundle adjustment cannot keep up beyond about 100 keyframes. KinectFusion's volume is fixed in size and its paper states that building-scale scenes would require too much memory.

# Where it appears

- [`monoslam`](/atlas/monoslam): EKF with a single joint state of camera and point landmarks, gated active search, ray-based depth initialisation.
- [`ptam`](/atlas/ptam): two-thread tracking and mapping; keyframe bundle adjustment with a Tukey estimator, instantiating the indirect formulation.
- [`msckf`](/atlas/msckf): filtering with a window of camera poses and feature constraints projected onto a nullspace; no feature positions in the state.
- [`kinectfusion`](/atlas/kinectfusion): depth-only tracking by point-to-plane ICP against a fused volumetric model.
- [`lsd-slam`](/atlas/lsd-slam): direct photometric tracking, semi-dense depth, sim(3) pose graph.
- [`svo`](/atlas/svo): semi-direct pipeline combining photometric alignment with reprojection-error refinement and depth filters.
- [`orb-slam`](/atlas/orb-slam): indirect keyframe SLAM with covisibility graph, Essential Graph and Sim(3) loop closure.
- [`orb-slam2`](/atlas/orb-slam2): the same system for stereo and RGB-D input through a virtual right-image coordinate.
- [`orb-slam3`](/atlas/orb-slam3): visual-inertial MAP initialisation, multi-map Atlas, improved place recognition.
- [`dso`](/atlas/dso): joint photometric optimisation over poses, intrinsics, brightness and inverse depths in a sliding window.
- [`vins-mono`](/atlas/vins-mono): tightly coupled monocular visual-inertial window with a 4-DOF pose graph.
- [`droid-slam`](/atlas/droid-slam): learned recurrent update with a differentiable dense bundle adjustment layer.

Prerequisite concepts:

- [Pose estimation](/atlas/pose-estimation): absolute and relative pose; PnP and five-point solvers appear in relocalisation and initialisation (ORB-SLAM, PTAM, VINS-Mono).
- [Bundle adjustment](/atlas/bundle-adjustment): the joint optimisation of poses and map used in full, local and motion-only forms.
- [Feature matching](/atlas/feature-matching): descriptor and patch matching for data association.
- [Epipolar geometry](/atlas/epipolar-geometry): epipolar-line search for new points (PTAM, DSO) and two-view initialisation.
- [Optical flow](/atlas/optical-flow): the correspondence field that DROID-SLAM revises.
- [Image pyramid](/atlas/image-pyramid): coarse-to-fine alignment and multi-scale features.
- [Pinhole camera model](/atlas/pinhole-camera-model): the projection $\pi$ in all residuals.
- [RANSAC](/atlas/ransac): model selection and outlier rejection in initialisation and loop validation.

# References

1. A. J. Davison, I. D. Reid, N. D. Molton, O. Stasse. *MonoSLAM: Real-Time Single Camera SLAM.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 2007. [doi](https://doi.org/10.1109/tpami.2007.1049)
2. G. Klein, D. W. Murray. *Parallel Tracking and Mapping for Small AR Workspaces.* IEEE and ACM International Symposium on Mixed and Augmented Reality, 2007. [doi](https://doi.org/10.1109/ismar.2007.4538852)
3. A. I. Mourikis, S. I. Roumeliotis. *A Multi-State Constraint Kalman Filter for Vision-aided Inertial Navigation.* IEEE International Conference on Robotics and Automation, 2007. [doi](https://doi.org/10.1109/robot.2007.364024)
4. R. A. Newcombe, S. Izadi, O. Hilliges, D. Molyneaux, D. Kim, A. J. Davison, P. Kohli, J. Shotton, S. Hodges, A. Fitzgibbon. *KinectFusion: Real-Time Dense Surface Mapping and Tracking.* IEEE International Symposium on Mixed and Augmented Reality, 2011. [doi](https://doi.org/10.1109/ismar.2011.6092378)
5. J. Engel, T. Schöps, D. Cremers. *LSD-SLAM: Large-Scale Direct Monocular SLAM.* European Conference on Computer Vision, 2014. [doi](https://doi.org/10.1007/978-3-319-10605-2_54)
6. C. Forster, M. Pizzoli, D. Scaramuzza. *SVO: Fast Semi-Direct Monocular Visual Odometry.* IEEE International Conference on Robotics and Automation, 2014. [doi](https://doi.org/10.1109/icra.2014.6906584)
7. R. Mur-Artal, J. M. M. Montiel, J. D. Tardós. *ORB-SLAM: A Versatile and Accurate Monocular SLAM System.* IEEE Transactions on Robotics, 2015. [doi](https://doi.org/10.1109/tro.2015.2463671)
8. R. Mur-Artal, J. D. Tardós. *ORB-SLAM2: An Open-Source SLAM System for Monocular, Stereo, and RGB-D Cameras.* IEEE Transactions on Robotics, 2017. [doi](https://doi.org/10.1109/tro.2017.2705103)
9. J. Engel, V. Koltun, D. Cremers. *Direct Sparse Odometry.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 2018. [doi](https://doi.org/10.1109/tpami.2017.2658577)
10. T. Qin, P. Li, S. Shen. *VINS-Mono: A Robust and Versatile Monocular Visual-Inertial State Estimator.* IEEE Transactions on Robotics, 2018. [doi](https://doi.org/10.1109/tro.2018.2853729)
11. C. Campos, R. Elvira, J. J. G. Rodríguez, J. M. M. Montiel, J. D. Tardós. *ORB-SLAM3: An Accurate Open-Source Library for Visual, Visual-Inertial, and Multimap SLAM.* IEEE Transactions on Robotics, 2021. [doi](https://doi.org/10.1109/tro.2021.3075644)
12. Z. Teed, J. Deng. *DROID-SLAM: Deep Visual SLAM for Monocular, Stereo, and RGB-D Cameras.* Advances in Neural Information Processing Systems, 2021. [arXiv](https://arxiv.org/pdf/2108.10869)
13. D. Nistér, O. Naroditsky, J. Bergen. *Visual odometry.* IEEE Conference on Computer Vision and Pattern Recognition, 2004. [doi](https://doi.org/10.1109/CVPR.2004.1315094)
