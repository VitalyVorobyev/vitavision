---
title: "VINS-Mono"
date: 2026-12-13
summary: "Monocular visual-inertial state estimator: KLT tracking and IMU pre-integration feed a vision-only SfM plus visual-inertial alignment initialiser, a tightly coupled sliding-window optimisation with marginalisation, tightly coupled relocalisation, and a 4-DOF pose graph."
tags: ["classical", "optimization", "pose-estimation", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, bundle-adjustment, pose-estimation, epipolar-geometry, ransac, lucas-kanade]
failureModes: []
relations:
  - type: compared_with
    target: orb-slam3
    confidence: high
sources:
  primary: qin2018-vins-mono
  references: [lucas1981-lucas-kanade, shi-tomasi1994-features, nister2004-five-point, lepetit2009-epnp, triggs2000-bundle-adjustment, calonder2010-brief, mourikis2007-msckf, campos2021-orb-slam3]
  notes: |
    Qin, Li and Shen, IEEE T-RO 2018; section and equation numbers follow
    the arXiv v1 text (1708.03852). Measurement preprocessing (Sec. IV,
    Eqs. 1-13); initialisation (Sec. V, Eqs. 14-20, Algorithm 1);
    sliding-window cost (Sec. VI, Eqs. 21-25); relocalisation (Sec. VII,
    Eq. 26); 4-DOF pose graph (Sec. VIII, Eqs. 27-29); experiments
    (Sec. IX, Table I).
---

# Goal

Estimate metric six-degree-of-freedom motion from a monocular camera and a low-cost IMU, the "minimum sensor suite for metric six" degrees of freedom state estimation. The inputs are an image stream from any camera that can be modelled as unit rays (the paper names wide-angle, fisheye and omnidirectional cameras, §VI-C) and gyroscope and accelerometer samples at a much higher rate than the images. Camera intrinsics are known; the camera-IMU extrinsics need only a rough initial value and are refined online. The outputs are pose, velocity, orientation, IMU biases, camera-IMU extrinsics and feature inverse depths in a gravity-aligned world frame with metric scale, plus a pose graph and relocalisation against past keyframes. Metric scale needs acceleration excitation, so the estimator cannot start from a stationary condition but must be able to launch from an unknown moving state (§I).

# Algorithm

**Conventions.** Hamilton quaternions, $\mathbf{q}^w_b$ rotates body to world, written scalar-first; $\mathbf{R}^w_b$ is the corresponding rotation matrix, $\mathbf{p}^w_b$ the body (IMU) position in the world frame, $\mathbf{v}^w_b$ its velocity, and $\mathbf{g}^w$ the gravity vector, added to the accelerometer model below and subtracted in the world-frame propagation. Quaternion kinematics are $\dot{\mathbf{q}} = \tfrac{1}{2}\,\mathbf{q} \otimes [0,\ \boldsymbol{\omega}]^\top$. The gyroscope bias is $\mathbf{b}_g$ and the accelerometer bias $\mathbf{b}_a$ throughout. The camera-IMU extrinsics are $\mathbf{x}^b_c = [\mathbf{p}^b_c, \mathbf{q}^b_c]$ (camera to body). Image points are back-projected by $\pi_c^{-1}$ (camera intrinsics) to unit bearing vectors.

The system has five parts (Fig. 2, §III): measurement preprocessing, initialisation, the tightly coupled sliding-window estimator, relocalisation, and global pose-graph optimisation.

## 1. Measurement preprocessing

**Visual front end (§IV-A).** Corner features are detected and tracked with a KLT sparse optical-flow tracker ([Lucas-Kanade](/atlas/lucas-kanade)); the corner detector is the Shi-Tomasi detector. New corners are detected to keep a minimum number of features (100 to 300) in each image, and the detector enforces a minimum pixel separation between them. Outliers are removed by RANSAC with a fundamental-matrix model. A new image becomes a keyframe by the average parallax of tracked features or by tracking quality.

**IMU model (§IV-B).** The raw measurements are

$$
\hat{\mathbf{a}}_t = \mathbf{a}_t + \mathbf{b}_{a_t} + \mathbf{R}^t_w \mathbf{g}^w + \mathbf{n}_a, \qquad
\hat{\boldsymbol{\omega}}_t = \boldsymbol{\omega}_t + \mathbf{b}_{g_t} + \mathbf{n}_g,
$$

with Gaussian noises $\mathbf{n}_a$, $\mathbf{n}_g$ and random-walk biases, $\dot{\mathbf{b}}_{a_t} = \mathbf{n}_{b_a}$, $\dot{\mathbf{b}}_{g_t} = \mathbf{n}_{b_g}$.

**Pre-integration.** Between two image times $t_k$ and $t_{k+1}$ with $\Delta t_k = t_{k+1} - t_k$, re-expressing the world-frame propagation of position, velocity and orientation in the body frame $b_k$ gives three terms that depend only on the IMU samples and on the biases:

$$
\boldsymbol{\alpha}^{b_k}_{b_{k+1}} = \iint_{t \in [t_k, t_{k+1}]} \mathbf{R}^{b_k}_t (\hat{\mathbf{a}}_t - \mathbf{b}_{a_t})\, dt^2, \quad
\boldsymbol{\beta}^{b_k}_{b_{k+1}} = \int_{t \in [t_k, t_{k+1}]} \mathbf{R}^{b_k}_t (\hat{\mathbf{a}}_t - \mathbf{b}_{a_t})\, dt, \quad
\dot{\boldsymbol{\gamma}}^{b_k}_t = \tfrac{1}{2}\, \boldsymbol{\gamma}^{b_k}_t \otimes [0,\ \hat{\boldsymbol{\omega}}_t - \mathbf{b}_{g_t}]^\top,
$$

with $\boldsymbol{\gamma}^{b_k}_{b_{k+1}}$ the value of $\boldsymbol{\gamma}$ at $t_{k+1}$ (the noise terms are set to zero in the propagated means). Written with the states they relate:

$$
\boldsymbol{\alpha}^{b_k}_{b_{k+1}} = \mathbf{R}^{b_k}_w\!\left(\mathbf{p}^w_{b_{k+1}} - \mathbf{p}^w_{b_k} - \mathbf{v}^w_{b_k}\Delta t_k + \tfrac{1}{2}\mathbf{g}^w \Delta t_k^2\right), \quad
\boldsymbol{\beta}^{b_k}_{b_{k+1}} = \mathbf{R}^{b_k}_w\!\left(\mathbf{v}^w_{b_{k+1}} - \mathbf{v}^w_{b_k} + \mathbf{g}^w \Delta t_k\right), \quad
\boldsymbol{\gamma}^{b_k}_{b_{k+1}} = {\mathbf{q}^w_{b_k}}^{-1} \otimes \mathbf{q}^w_{b_{k+1}}.
$$

The paper shows Euler propagation of the means (Eq. 7) for exposition: with $\delta t$ the IMU sample interval,

$$
\hat{\boldsymbol{\alpha}}_{i+1} = \hat{\boldsymbol{\alpha}}_i + \hat{\boldsymbol{\beta}}_i \delta t + \tfrac{1}{2}\mathbf{R}(\hat{\boldsymbol{\gamma}}_i)(\hat{\mathbf{a}}_i - \mathbf{b}_{a_i})\delta t^2, \quad
\hat{\boldsymbol{\beta}}_{i+1} = \hat{\boldsymbol{\beta}}_i + \mathbf{R}(\hat{\boldsymbol{\gamma}}_i)(\hat{\mathbf{a}}_i - \mathbf{b}_{a_i})\delta t, \quad
\hat{\boldsymbol{\gamma}}_{i+1} = \hat{\boldsymbol{\gamma}}_i \otimes \begin{bmatrix} 1 \\ \tfrac{1}{2}(\hat{\boldsymbol{\omega}}_i - \mathbf{b}_{g_i})\delta t \end{bmatrix},
$$

starting from $\hat{\boldsymbol{\alpha}} = \hat{\boldsymbol{\beta}} = \mathbf{0}$, $\hat{\boldsymbol{\gamma}} = [1, \mathbf{0}]$; the implementation uses mid-point integration. The orientation error is a three-vector perturbation, $\boldsymbol{\gamma} \approx \hat{\boldsymbol{\gamma}} \otimes [1,\ \tfrac{1}{2}\delta\boldsymbol{\theta}]$, because the four-dimensional quaternion is over-parameterised. The error state $[\delta\boldsymbol{\alpha}, \delta\boldsymbol{\beta}, \delta\boldsymbol{\theta}, \delta\mathbf{b}_a, \delta\mathbf{b}_g]$ obeys linearised dynamics, from which the covariance $\mathbf{P}^{b_k}_{b_{k+1}}$ is propagated by the first-order discrete recursion $\mathbf{P} \leftarrow (\mathbf{I} + \mathbf{F}\,\delta t)\mathbf{P}(\mathbf{I} + \mathbf{F}\,\delta t)^\top + (\mathbf{G}\,\delta t)\mathbf{Q}(\mathbf{G}\,\delta t)^\top$ from $\mathbf{P}_{b_k} = \mathbf{0}$, and the Jacobian by $\mathbf{J} \leftarrow (\mathbf{I} + \mathbf{F}\,\delta t)\mathbf{J}$ from $\mathbf{J}_{b_k} = \mathbf{I}$.

**First-order bias correction.** When the bias estimate changes slightly, the pre-integrated terms are corrected rather than re-propagated:

$$
\boldsymbol{\alpha} \approx \hat{\boldsymbol{\alpha}} + \mathbf{J}^{\alpha}_{b_a}\delta\mathbf{b}_a + \mathbf{J}^{\alpha}_{b_g}\delta\mathbf{b}_g, \quad
\boldsymbol{\beta} \approx \hat{\boldsymbol{\beta}} + \mathbf{J}^{\beta}_{b_a}\delta\mathbf{b}_a + \mathbf{J}^{\beta}_{b_g}\delta\mathbf{b}_g, \quad
\boldsymbol{\gamma} \approx \hat{\boldsymbol{\gamma}} \otimes \begin{bmatrix} 1 \\ \tfrac{1}{2}\mathbf{J}^{\gamma}_{b_g}\delta\mathbf{b}_g \end{bmatrix}.
$$

If the bias change is large, the measurements are re-propagated. The orientation term has no accelerometer-bias dependence.

## 2. Initialisation (§V)

The paper uses a loosely coupled procedure, started only when the window shows stable feature tracking (more than 30 tracked features) and sufficient parallax (more than 20 rotation-compensated pixels, §V-A).

**Vision-only structure from motion.** Within a sliding window the relative pose of the latest frame against any window frame is recovered by the five-point algorithm; features are triangulated, the remaining frames are registered by PnP, and a full bundle adjustment follows. Everything is expressed in the first camera frame $c_0$.

**Gyroscope bias.** With the SfM rotations $\mathbf{q}^{c_0}_{b_k}$ (the camera-to-body extrinsic rotation is used to move between camera and body frames), the gyroscope bias correction solves

$$
\min_{\delta \mathbf{b}_g} \sum_{k \in \mathcal{B}} \left\| 2\left[ {\mathbf{q}^{c_0}_{b_{k+1}}}^{-1} \otimes \mathbf{q}^{c_0}_{b_k} \otimes \boldsymbol{\gamma}^{b_k}_{b_{k+1}} \right]_{xyz} \right\|^2, \qquad
\boldsymbol{\gamma}^{b_k}_{b_{k+1}} \approx \hat{\boldsymbol{\gamma}}^{b_k}_{b_{k+1}} \otimes \begin{bmatrix} 1 \\ \tfrac{1}{2}\mathbf{J}^{\gamma}_{b_g}\delta\mathbf{b}_g \end{bmatrix},
$$

over the window frames $\mathcal{B}$, where $[\cdot]_{xyz}$ is the vector part of the quaternion; the pre-integration is then repeated with the new bias.

**Velocities, gravity and scale.** A linear least-squares problem is solved for $\mathcal{X}_I = [\mathbf{v}^{b_0}_{b_0}, \dots, \mathbf{v}^{b_n}_{b_n}, \mathbf{g}^{c_0}, s]$ (body-frame velocities, gravity in $c_0$, scale), by writing $\hat{\mathbf{z}}^{b_k}_{b_{k+1}} = [\hat{\boldsymbol{\alpha}} - \mathbf{p}^b_c + \mathbf{R}^{b_k}_{c_0}\mathbf{R}^{c_0}_{b_{k+1}}\mathbf{p}^b_c,\ \hat{\boldsymbol{\beta}}] = \mathbf{H}^{b_k}_{b_{k+1}}\mathcal{X}_I + \mathbf{n}$ and minimising $\sum_{k \in \mathcal{B}} \| \hat{\mathbf{z}}^{b_k}_{b_{k+1}} - \mathbf{H}^{b_k}_{b_{k+1}}\mathcal{X}_I \|^2$ (Eqs. 16-20). The accelerometer bias is deliberately ignored in this step: it is coupled with gravity, and because gravity is large relative to platform dynamics and the initialisation phase is short, it is hard to observe (§V).

**Gravity refinement.** Because the gravity magnitude $g$ is known, the unit direction $\hat{\mathbf{g}}$ has two degrees of freedom. The estimate is refined with the parameterisation $g\,\hat{\mathbf{g}} + w_1 \mathbf{b}_1 + w_2 \mathbf{b}_2$, where $g$ is the known magnitude, $\mathbf{b}_1, \mathbf{b}_2$ span the tangent plane at the current direction (Algorithm 1), and $(w_1, w_2)$ are solved for iteratively in the linear model above (§V-B.3, Fig. 5).

**Alignment.** All poses, velocities and feature positions are rotated into the world frame whose $z$ axis is the refined gravity direction, and scaled to metric units (§V-B.4). The same initialisation module is used for failure recovery.

## 3. Tightly coupled sliding-window estimation (§VI)

The state in the window is

$$
\mathcal{X} = [\mathbf{x}_0, \dots, \mathbf{x}_n,\ \mathbf{x}^b_c,\ \lambda_0, \dots, \lambda_m], \qquad
\mathbf{x}_k = [\mathbf{p}^w_{b_k}, \mathbf{v}^w_{b_k}, \mathbf{q}^w_{b_k}, \mathbf{b}_a, \mathbf{b}_g],
$$

where $\lambda_l$ is the inverse depth of the $l$-th feature along its first observing frame. The optimisation is a visual-inertial bundle adjustment, solved with Ceres:

$$
\min_{\mathcal{X}} \left\{ \| \mathbf{r}_p - \mathbf{H}_p \mathcal{X} \|^2 + \sum_{k \in \mathcal{B}} \left\| \mathbf{r}_{\mathcal{B}}(\hat{\mathbf{z}}^{b_k}_{b_{k+1}}, \mathcal{X}) \right\|^2_{\mathbf{P}^{b_k}_{b_{k+1}}} + \sum_{(l,j) \in \mathcal{C}} \rho\!\left( \left\| \mathbf{r}_{\mathcal{C}}(\hat{\mathbf{z}}^{c_j}_l, \mathcal{X}) \right\|^2_{\mathbf{P}^{c_j}_l} \right) \right\}.
$$

The first term is the marginalisation prior $\{\mathbf{r}_p, \mathbf{H}_p\}$, the second sums Mahalanobis-weighted IMU residuals over consecutive frames, and the third sums robustified visual residuals over feature observations $(l, j)$. The Huber function is

$$
\rho(s) = \begin{cases} s & s \le 1, \\ 2\sqrt{s} - 1 & s > 1. \end{cases}
$$

**IMU residual.** The residual is defined as

$$
\mathbf{r}_{\mathcal{B}} = \begin{bmatrix} \delta\boldsymbol{\alpha}^{b_k}_{b_{k+1}} \\ \delta\boldsymbol{\beta}^{b_k}_{b_{k+1}} \\ \delta\boldsymbol{\theta}^{b_k}_{b_{k+1}} \\ \delta\mathbf{b}_a \\ \delta\mathbf{b}_g \end{bmatrix}
= \begin{bmatrix}
\mathbf{R}^{b_k}_w\!\left(\mathbf{p}^w_{b_{k+1}} - \mathbf{p}^w_{b_k} + \tfrac{1}{2}\mathbf{g}^w\Delta t_k^2 - \mathbf{v}^w_{b_k}\Delta t_k\right) - \hat{\boldsymbol{\alpha}}^{b_k}_{b_{k+1}} \\
\mathbf{R}^{b_k}_w\!\left(\mathbf{v}^w_{b_{k+1}} + \mathbf{g}^w\Delta t_k - \mathbf{v}^w_{b_k}\right) - \hat{\boldsymbol{\beta}}^{b_k}_{b_{k+1}} \\
2\left[\, \left(\hat{\boldsymbol{\gamma}}^{b_k}_{b_{k+1}}\right)^{-1} \otimes {\mathbf{q}^w_{b_k}}^{-1} \otimes \mathbf{q}^w_{b_{k+1}} \right]_{xyz} \\
\mathbf{b}_{a, b_{k+1}} - \mathbf{b}_{a, b_k} \\
\mathbf{b}_{g, b_{k+1}} - \mathbf{b}_{g, b_k}
\end{bmatrix},
$$

where $[\cdot]_{xyz}$ is the vector part of the quaternion. The pre-integrated terms $\hat{\boldsymbol{\alpha}}, \hat{\boldsymbol{\beta}}, \hat{\boldsymbol{\gamma}}$ carry the first-order bias correction above, and $\mathbf{P}^{b_k}_{b_{k+1}}$ is the propagated covariance.

**Visual residual.** The residual is defined on the unit sphere and projected on a two-dimensional tangent plane:

$$
\mathbf{r}_{\mathcal{C}} = [\mathbf{b}_1\ \mathbf{b}_2]^\top \cdot \left( \hat{\bar{\mathcal{P}}}^{c_j}_l - \frac{\mathcal{P}^{c_j}_l}{\| \mathcal{P}^{c_j}_l \|} \right), \qquad
\hat{\bar{\mathcal{P}}}^{c_j}_l = \pi_c^{-1}\!\left(\begin{bmatrix} \hat{u}^{c_j}_l \\ \hat{v}^{c_j}_l \end{bmatrix}\right),
$$

$$
\mathcal{P}^{c_j}_l = \mathbf{R}^c_b\!\left( \mathbf{R}^{b_j}_w\!\left( \mathbf{R}^w_{b_i}\!\left( \mathbf{R}^b_c \tfrac{1}{\lambda_l}\pi_c^{-1}\!\left(\begin{bmatrix} u^{c_i}_l \\ v^{c_i}_l \end{bmatrix}\right) + \mathbf{p}^b_c \right) + \mathbf{p}^w_{b_i} - \mathbf{p}^w_{b_j} \right) - \mathbf{p}^b_c \right),
$$

where feature $l$ is first observed in frame $i$ and re-observed in frame $j$, $(\hat u, \hat v)$ is the measurement in frame $j$, and $\mathbf{b}_1, \mathbf{b}_2$ is an arbitrarily selected orthonormal basis of the tangent plane (the same Algorithm 1 as in the gravity refinement). The unit-sphere form lets the one residual serve any camera that can be modelled as unit rays.

**Marginalisation (§VI-D).** To bound the window, old states are marginalised by Schur complement into a prior. If the second-latest frame is a keyframe, the oldest frame is marginalised out together with its measurements; otherwise the second-latest frame's visual measurements are dropped and its IMU measurements are kept.

**Output rates (§VI-E, §VI-F).** For camera-rate output a lightweight motion-only visual-inertial bundle adjustment optimises only the poses and velocities of a fixed number of latest IMU states; feature depths, extrinsics, biases and older states are held constant, while all visual and inertial measurements are used. It takes about 5 ms, whereas the full tightly coupled VIO may take more than 50 ms on state-of-the-art embedded computers; its purpose is camera-rate (about 30 Hz) output on low-power devices such as mobile phones (§VI-E). IMU-rate (100 Hz on the on-board experiment, §IX-D) estimates come from forward propagation of the IMU from the latest estimate.

**Failure detection and recovery (§VI-G).** A failure is declared on few tracked features in the latest frame, a large discontinuity in position or rotation between the last two estimator outputs, or a large change in the bias or extrinsic estimates. The system then returns to initialisation, and a new, separate pose-graph segment is created once re-initialised.

## 4. Relocalisation (§VII)

**Loop detection.** In addition to the 100 to 300 tracking features, 500 more corner features per keyframe are described with BRIEF binary descriptors and queried with a bag-of-words database. Because roll and pitch are observable, rotation-invariant features are not needed, which is the paper's reason for BRIEF over ORB features (§VII-A).

**Geometric verification (§VII-B).** Candidate matches are cleaned by a 2D-2D fundamental-matrix RANSAC and then a 3D-2D PnP RANSAC against the stored keyframe, a two-step check against wrong loops.

**Tightly coupled relocalisation (§VII-C).** The loop keyframe's feature correspondences are added as extra visual terms to the same window optimisation, with the loop keyframe's pose held constant:

$$
\min_{\mathcal{X}} \left\{ \| \mathbf{r}_p - \mathbf{H}_p \mathcal{X} \|^2 + \sum_{k \in \mathcal{B}} \left\| \mathbf{r}_{\mathcal{B}} \right\|^2_{\mathbf{P}^{b_k}_{b_{k+1}}} + \sum_{(l,j) \in \mathcal{C}} \rho\!\left( \left\| \mathbf{r}_{\mathcal{C}} \right\|^2_{\mathbf{P}^{c_j}_l} \right) + \sum_{(l,v) \in \mathcal{L}} \rho\!\left( \left\| \mathbf{r}_{\mathcal{C}}(\hat{\mathbf{z}}^v_l, \mathcal{X}, \hat{\mathbf{q}}^w_v, \hat{\mathbf{p}}^w_v) \right\|^2_{\mathbf{P}^{c_v}_l} \right) \right\},
$$

where $\mathcal{L}$ is the set of feature observations in the loop-closure frames $v$ and $(\hat{\mathbf{q}}^w_v, \hat{\mathbf{p}}^w_v)$ is that frame's pose, a constant.

## 5. 4-DOF pose graph (§VIII)

Keyframes enter the graph when they are marginalised out of the window; each vertex is a keyframe pose from the VIO. Roll and pitch are observable from gravity, so drift accumulates only in position and yaw $\psi$, and the graph has four degrees of freedom per vertex. The edge residual holds each keyframe's roll and pitch fixed at the VIO estimates $(\hat\phi_i, \hat\theta_i)$ and optimises only position and yaw:

$$
\mathbf{r}_{i,j} = \begin{bmatrix}
\mathbf{R}(\hat\phi_i, \hat\theta_i, \psi_i)^{-1}(\mathbf{p}^w_j - \mathbf{p}^w_i) - \hat{\mathbf{p}}^i_{ij} \\
\psi_j - \psi_i - \hat\psi_{ij}
\end{bmatrix},
$$

with $\hat{\mathbf{p}}^i_{ij}$ and $\hat\psi_{ij}$ the relative position and yaw, taken from the VIO for sequential edges and from relocalisation for loop edges (Eq. 27). The cost sums sequential edges $\mathcal{S}$ and loop edges $\mathcal{L}$,

$$
\min_{\mathbf{p}, \psi} \left\{ \sum_{(i,j) \in \mathcal{S}} \| \mathbf{r}_{i,j} \|^2 + \sum_{(i,j) \in \mathcal{L}} \rho\!\left( \| \mathbf{r}_{i,j} \|^2 \right) \right\},
$$

with the Huber norm $\rho$ applied to loop edges only. The graph grows with travelled distance, so keyframes are down-sampled to a limited size while all keyframes with loop-closure constraints are kept (§VIII-C).

# Implementation

Reported parameters, each as stated in the paper: a minimum of 100 to 300 features per image with a minimum pixel separation (value not stated, §IV-A); initialiser thresholds of more than 30 tracked features and more than 20 rotation-compensated pixels of parallax (§V-A); 500 extra BRIEF corners per keyframe for the bag-of-words query (§VII-A); a keyframe database size of 2000 in the campus run (§IX-C.2).

Per-module timing (Table I, campus run, Intel i7-4790 at 3.60 GHz, 25 Hz images): thread 1, feature detector 15 ms at 25 Hz and KLT tracker 5 ms at 25 Hz; thread 2, window optimisation 50 ms at 10 Hz; thread 3, loop detection 100 ms and pose-graph optimisation 130 ms (no rate given).

The paper implements the estimator in a multi-threaded system with Ceres as the nonlinear solver (§VI-A), and reports it running on an Intel i7-5500U on a micro aerial vehicle (§IX-D) and on an iPhone 7 Plus (§IX-E).

# Remarks

- Observability: the paper concludes that monocular VINS "may reach weakly observable or even degenerate conditions" depending "on the motion and the environment", and names online observability evaluation and motion planning that restores observability as future work (§X). Metric scale needs acceleration excitation (§I).
- Failure is described as unavoidable under violent illumination change or severely aggressive motion (§VI-G); the recovery path is the re-initialisation and new pose-graph segment above.
- Marginalisation fixes linearisation points early, which "may result in suboptimal estimation"; the authors argue small drifting is acceptable for VIO (§VI-D).
- Pre-integration is a first-order approximation; the paper offers this as a possible reason why OKVIS is better in roll and pitch on the EuRoC comparison (§IX-A).
- The initialisation ignores the accelerometer bias, in contrast to the visual-inertial ORB-SLAM work (the paper's ref. [17]), which simultaneously estimates gyroscope and accelerometer bias during initialisation; for that work the paper writes that it is reported that the time required for scale convergence can be longer than 10 seconds (§II, §V; not measured in this paper).
- Against the EKF formulation: the multi-state constraint Kalman filter (MSCKF) is described in the paper as a popular EKF-based VIO approach that keeps several previous camera poses in its state; the paper sorts tightly coupled VIO into EKF-based and graph-optimisation approaches, and VINS-Mono belongs to the latter (§II). The paper makes no performance claim against it and does not compare against it experimentally.
- Wrong loop closures are mitigated by the two-step geometric check and the Huber norm on loop edges (§VII-B, §VIII-B).
- The paper skips vision-only approaches in its related work (§II) and contrasts its 4-DOF pose graph with the 7-DOF (position, orientation, scale) pose graph of ORB-SLAM, and its use of BRIEF with ORB (§II, §VII-A).
- Against OKVIS, an optimisation-based sliding-window algorithm that the paper says differs from VINS-Mono in many details (§IX-A): for pure VIO the two have similar accuracy, and VINS-Mono is said to outperform OKVIS at the system level (§IX-A). Against Google Tango the paper admits "Tango is more accurate than our implementation especially for local state estimates" (§IX-E).

Reported experiments (conditions as stated):

- EuRoC MH_03_median and MH_05_difficult (20 FPS images, 200 Hz ADIS16448 IMU, §IX-A): compared against OKVIS (mono and stereo); the first 100 outputs are discarded and the following 150 are used for alignment.
- Indoor test (camera 20 Hz, IMU 100 Hz, §IX-B): the sensor suite is hand-held at normal walking pace in the laboratory, with pedestrians, low light, texture-less areas and glass reflections; OKVIS and VIO-only VINS-Mono both drift in x, y, z and yaw, which relocalisation and loop closure remove (Fig. 17).
- Mixed indoor-outdoor run (more than 700 m, about ten minutes, §IX-C.1): OKVIS final drift [13.80, -5.26, 7.23] m (2.36 percent of the trajectory); VINS-Mono without loop closure [-5.47, 2.76, -0.29] m (0.88 percent); with loop correction [-0.032, 0.09, -0.07] m. OKVIS shows unstable feature tracking on the stairs, where VINS-Mono is reported to cope (Fig. 19).
- Campus run (5.62 km, 1 h 34 min, 25 Hz images, 200 Hz IMU, keyframe database 2000, i7-4790 at 3.60 GHz, §IX-C.2).
- MAV figure-eight with loop closure disabled, four laps of 1.0 m radius circles (61.97 m trajectory, 190-degree fisheye camera at 752 x 480, i7-5500U at 3.00 GHz, 100 Hz on-board estimates, §IX-D): final drift [0.08, 0.09, 0.13] m, 0.29 percent of the trajectory.
- iPhone 7 Plus (30 Hz images at 640 x 480, 100 Hz IMU, about 264 m trajectory returning to the start, §IX-E).

## When to choose VINS-Mono over ORB-SLAM3

Facts below come from the VINS-Mono paper (arXiv v1 numbering) and the ORB-SLAM3 paper ("ORB3"); the accuracy figures are those tabulated in the ORB-SLAM3 paper: its authors re-ran VINS-Mono for the Table II row, while the Table III VINS-Mono values come from the TUM-VI benchmark paper and the Table V value from the VINS-Mono authors.

In favour of VINS-Mono:

- Low-texture tracking: its KLT front end (§IV-A) holds up with few features. ORB3 §II-B calls Lucas-Kanade tracking slightly more robust than descriptor matching; on the TUM-VI slides sequences VINS-Mono reaches 0.68 / 0.84 m against ORB-SLAM3's 0.97 / 1.06 m (ORB3 Table III); ORB3 §VIII names low texture as its main failure case.
- Camera-IMU extrinsic calibration is estimated online (abstract, §I, §X); ORB-SLAM3 takes the camera-IMU transform as known from calibration (ORB3 §V-A).
- Demonstrated low-power deployment: a motion-only bundle adjustment of about 5 ms for camera-rate output (§VI-E) and a port to an iPhone 7 Plus (§IX-E); ORB-SLAM3 reports desktop timings only. Neither paper compares the two systems' compute cost, and both give IMU-rate pose output (§VI-F; ORB3 §VIII). Table I lists 5 ms for KLT tracking, 50 ms for window optimisation and 130 ms for pose-graph optimisation. ORB-SLAM3 was timed only on a desktop Intel Core i7-7700 (ORB3 §VII) and compares its running time only with ORB-SLAM2 (ORB3 §VII-D, Table VI).
- Loop correction: a 4-DOF pose graph, since roll and pitch are observable with an IMU (§VIII; ORB3 §II-B); ORB-SLAM3 instead uses a welding bundle adjustment, an essential-graph optimisation and a global bundle adjustment (ORB3 §VI-D). Neither paper compares the two schemes.

In favour of ORB-SLAM3:

- Accuracy, as tabulated by the ORB-SLAM3 authors: EuRoC monocular-inertial ATE 0.043 m vs 0.110 m (ORB3 Table II; the VINS-Mono value was re-run by them with default settings, footnote 4); multi-session 0.065 m vs 0.210 m (ORB3 Table V; VINS-Mono value as reported by its authors); TUM-VI room sequences 0.01-0.04 m vs 0.04-0.20 m (ORB3 Table III, VINS-Mono values taken from another paper's report).
- Mid-term data association and map reuse: ORB-SLAM3 reuses map points in bundle adjustment and describes VINS-Mono as odometry with loop closing that misses mid-term data associations (ORB3 §II-B, §VII-B); VINS-Mono itself notes that marginalisation fixes linearisation points early (§VI-D).
- Sensor configurations: monocular, stereo or RGB-D cameras, with monocular-inertial and stereo-inertial modes (ORB3 abstract, §V); VINS-Mono is monocular plus IMU.
- Multi-session maps: ORB3 credits VINS-Mono with DBoW2-based multi-map capability (ORB3 §II-C) but merges maps with a welding local bundle adjustment, and reports 3.2 times lower multi-session ATE than VINS-Mono on EuRoC (ORB3 §II-C, §VI, Table V); the VINS-Mono arXiv v1 text describes only a new, separate pose-graph segment after a failure (§VI-G).
- Initialisation: ORB-SLAM3's MAP initialiser also estimates the accelerometer bias and reports 5 % scale error after 2 s and 1 % after 15 s on EuRoC (ORB3 §V-B); VINS-Mono's initialiser ignores the accelerometer bias (§V) and reports no convergence time, only that it initialises quickly on V1_03_difficult (§IX-A). Neither paper compares the two initialisers.

# References

1. T. Qin, P. Li, S. Shen. *VINS-Mono: A Robust and Versatile Monocular Visual-Inertial State Estimator.* IEEE Transactions on Robotics, 2018. [arXiv:1708.03852](https://arxiv.org/pdf/1708.03852)
2. B. D. Lucas, T. Kanade. *An Iterative Image Registration Technique with an Application to Stereo Vision.* IJCAI, 1981.
3. J. Shi, C. Tomasi. *Good Features to Track.* CVPR, 1994.
4. D. Nistér. *An efficient solution to the five-point relative pose problem.* IEEE TPAMI, 2004.
5. V. Lepetit, F. Moreno-Noguer, P. Fua. *EPnP: An Accurate O(n) Solution to the PnP Problem.* IJCV, 2009.
6. B. Triggs, P. F. McLauchlan, R. I. Hartley, A. W. Fitzgibbon. *Bundle Adjustment: A Modern Synthesis.* Vision Algorithms: Theory and Practice, 2000.
7. M. Calonder, V. Lepetit, C. Strecha, P. Fua. *BRIEF: Binary Robust Independent Elementary Features.* ECCV, 2010.
8. A. I. Mourikis, S. I. Roumeliotis. *A Multi-State Constraint Kalman Filter for Vision-aided Inertial Navigation.* ICRA, 2007.
9. C. Campos, R. Elvira, J. J. G. Rodríguez, J. M. M. Montiel, J. D. Tardós. *ORB-SLAM3: An Accurate Open-Source Library for Visual, Visual-Inertial, and Multimap SLAM.* IEEE Transactions on Robotics, 2021. [arXiv:2007.11898](https://arxiv.org/pdf/2007.11898)
