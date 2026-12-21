---
title: "MSCKF (Multi-State Constraint Kalman Filter)"
date: 2026-12-13
summary: "Extended Kalman filter for vision-aided inertial navigation that keeps a sliding window of camera poses, never the 3D feature positions, and turns each lost feature track into a state-only constraint by projecting its residual onto the left nullspace of the feature Jacobian."
tags: ["classical", "probabilistic", "pose-estimation", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, pose-estimation, pinhole-camera-model, epipolar-geometry, bundle-adjustment, svd-null-space]
failureModes: []
relations:
  - type: alternative_formulation_of
    target: vins-mono
    confidence: medium
    caution: "VINS-Mono's paper positions filter-based and optimisation-based tightly coupled VIO as alternatives; it reports no head-to-head comparison with MSCKF."
sources:
  primary: mourikis2007-msckf
  references: [triggs2000-bundle-adjustment, lowe2004-sift]
  notes: |
    Mourikis and Roumeliotis, ICRA 2007. State and error state (Eq. 1-5),
    IMU propagation (Eq. 6-13), state augmentation (Eq. 14-16),
    measurement model and nullspace projection (Eq. 18-24), stacked
    update with QR reduction (Eq. 25-31), feature intersection with
    inverse depth (Eq. 32-38). Experiment (Sec. IV): 3.2 km, N_max = 30.
---

# Goal

Estimate the pose, velocity and sensor biases of a body carrying an IMU and a calibrated camera, using the IMU measurements and image feature tracks, in a single extended Kalman filter whose state never contains the 3D positions of the observed features. The inputs are gyroscope and accelerometer readings at high rate and feature tracks from a monocular camera whose rotation and origin relative to the IMU are known; the features are assumed static. The output is the EKF estimate of IMU attitude, position, velocity and the two bias vectors, with their covariance. The defining step is a measurement model that expresses the constraint a static feature imposes on all camera poses that observed it, without estimating the feature, so that the cost is linear in the number of features.

# Algorithm

## Conventions and state

The global frame $\{G\}$ is Earth-centred, Earth-fixed, so the Earth rotation rate $\boldsymbol\omega_G$ enters the IMU model. $\{I\}$ is the IMU frame and $\{C\}$ the camera frame. The unit quaternion ${}^{I}_{G}\bar q$ (vector part first, scalar part last) describes the rotation from $\{G\}$ to $\{I\}$, and $C(\bar q)$ is the corresponding rotation matrix, so $C({}^{I}_{G}\bar q)$ maps coordinates in $\{G\}$ to coordinates in $\{I\}$. Positions ${}^{G}\mathbf p_I$, ${}^{G}\mathbf p_{C_i}$ and velocity ${}^{G}\mathbf v_I$ are expressed in $\{G\}$. The camera pose relative to the IMU, ${}^{C}_{I}\bar q$ and ${}^{I}\mathbf p_C$, is known. Image measurements are the normalised-plane coordinates $(X/Z,\,Y/Z)$ of the feature in the camera frame.

The IMU state is

$$
\mathbf X_{\mathrm{IMU}} = \big[\,{}^{I}_{G}\bar q^\top,\ \mathbf b_g^\top,\ {}^{G}\mathbf v_I^\top,\ \mathbf b_a^\top,\ {}^{G}\mathbf p_I^\top\,\big]^\top,
$$

with gyroscope and accelerometer biases $\mathbf b_g, \mathbf b_a$ modelled as random walks driven by white Gaussian noises $\mathbf n_{wg}, \mathbf n_{wa}$. Errors are additive, $\tilde x = x - \hat x$, for position, velocity and biases. The quaternion error is multiplicative:

:::definition[Quaternion error convention]
The true and estimated attitude quaternions are related by $\bar q = \delta\bar q \otimes \hat{\bar q}$, with the small-angle form
$$
\delta\bar q \simeq \big[\ \tfrac12\,\delta\boldsymbol\theta^\top\ \ 1\ \big]^\top,
\qquad
C(\delta\bar q) \simeq I_3 - \lfloor \delta\boldsymbol\theta \times \rfloor ,
$$
where $\otimes$ is quaternion multiplication and $\lfloor\cdot\times\rfloor$ the skew-symmetric matrix. All error-state Jacobians below follow this convention, for the IMU attitude and for every camera attitude alike.
:::

The 15-dimensional IMU error state is $\tilde{\mathbf X}_{\mathrm{IMU}} = [\delta\boldsymbol\theta_I^\top, \tilde{\mathbf b}_g^\top, {}^{G}\tilde{\mathbf v}_I^\top, \tilde{\mathbf b}_a^\top, {}^{G}\tilde{\mathbf p}_I^\top]^\top$. With $N$ camera poses in the window the full state and error state are

$$
\begin{aligned}
\hat{\mathbf X} &= \big[\hat{\mathbf X}_{\mathrm{IMU}}^\top,\ {}^{C_1}_{G}\hat{\bar q}^\top,\ {}^{G}\hat{\mathbf p}_{C_1}^\top,\ \dots,\ {}^{C_N}_{G}\hat{\bar q}^\top,\ {}^{G}\hat{\mathbf p}_{C_N}^\top\big]^\top,\\
\tilde{\mathbf X} &= \big[\tilde{\mathbf X}_{\mathrm{IMU}}^\top,\ \delta\boldsymbol\theta_{C_1}^\top,\ {}^{G}\tilde{\mathbf p}_{C_1}^\top,\ \dots,\ \delta\boldsymbol\theta_{C_N}^\top,\ {}^{G}\tilde{\mathbf p}_{C_N}^\top\big]^\top,
\end{aligned}
$$

of dimension $\xi = 6N + 15$. The covariance is partitioned as $P = \begin{bmatrix} P_{II} & P_{IC} \\ P_{IC}^\top & P_{CC} \end{bmatrix}$ with $P_{II}$ of size $15\times15$ and $P_{CC}$ of size $6N\times6N$.

## Propagation

The continuous IMU model is

$$
\begin{aligned}
{}^{I}_{G}\dot{\bar q} &= \tfrac12\,\Omega(\boldsymbol\omega)\,{}^{I}_{G}\bar q, & \dot{\mathbf b}_g &= \mathbf n_{wg}, & {}^{G}\dot{\mathbf v}_I &= {}^{G}\mathbf a,\\
\dot{\mathbf b}_a &= \mathbf n_{wa}, & {}^{G}\dot{\mathbf p}_I &= {}^{G}\mathbf v_I, & \Omega(\boldsymbol\omega) &= \begin{bmatrix} -\lfloor\boldsymbol\omega\times\rfloor & \boldsymbol\omega \\ -\boldsymbol\omega^\top & 0 \end{bmatrix}.
\end{aligned}
$$

The gyroscope and accelerometer measure

$$
\begin{aligned}
\boldsymbol\omega_m &= \boldsymbol\omega + C({}^{I}_{G}\bar q)\,\boldsymbol\omega_G + \mathbf b_g + \mathbf n_g,\\
\mathbf a_m &= C({}^{I}_{G}\bar q)\big({}^{G}\mathbf a - {}^{G}\mathbf g + 2\lfloor\boldsymbol\omega_G\times\rfloor\,{}^{G}\mathbf v_I + \lfloor\boldsymbol\omega_G\times\rfloor^2\,{}^{G}\mathbf p_I\big) + \mathbf b_a + \mathbf n_a .
\end{aligned}
$$

With $C_{\hat q} = C({}^{I}_{G}\hat{\bar q})$, $\hat{\mathbf a} = \mathbf a_m - \hat{\mathbf b}_a$ and $\hat{\boldsymbol\omega} = \boldsymbol\omega_m - \hat{\mathbf b}_g - C_{\hat q}\boldsymbol\omega_G$, the estimate is propagated by

$$
{}^{I}_{G}\dot{\hat{\bar q}} = \tfrac12\,\Omega(\hat{\boldsymbol\omega})\,{}^{I}_{G}\hat{\bar q},\quad
\dot{\hat{\mathbf b}}_g = 0,\quad
{}^{G}\dot{\hat{\mathbf v}}_I = C_{\hat q}^\top\hat{\mathbf a} - 2\lfloor\boldsymbol\omega_G\times\rfloor\,{}^{G}\hat{\mathbf v}_I - \lfloor\boldsymbol\omega_G\times\rfloor^2\,{}^{G}\hat{\mathbf p}_I + {}^{G}\mathbf g,\quad
\dot{\hat{\mathbf b}}_a = 0,\quad
{}^{G}\dot{\hat{\mathbf p}}_I = {}^{G}\hat{\mathbf v}_I .
$$

The linearised error model is $\dot{\tilde{\mathbf X}}_{\mathrm{IMU}} = F\,\tilde{\mathbf X}_{\mathrm{IMU}} + G\,\mathbf n_{\mathrm{IMU}}$ with $\mathbf n_{\mathrm{IMU}} = [\mathbf n_g^\top\ \mathbf n_{wg}^\top\ \mathbf n_a^\top\ \mathbf n_{wa}^\top]^\top$ (12-dimensional) and covariance $Q_{\mathrm{IMU}}$ obtained off-line during sensor calibration. In block rows and columns ordered as the IMU error state, with $I_3$ the identity,

$$
F = \begin{bmatrix}
-\lfloor\hat{\boldsymbol\omega}\times\rfloor & -I_3 & 0 & 0 & 0\\
0 & 0 & 0 & 0 & 0\\
-C_{\hat q}^\top\lfloor\hat{\mathbf a}\times\rfloor & 0 & -2\lfloor\boldsymbol\omega_G\times\rfloor & -C_{\hat q}^\top & -\lfloor\boldsymbol\omega_G\times\rfloor^2\\
0 & 0 & 0 & 0 & 0\\
0 & 0 & I_3 & 0 & 0
\end{bmatrix},\qquad
G = \begin{bmatrix}
-I_3 & 0 & 0 & 0\\
0 & I_3 & 0 & 0\\
0 & 0 & -C_{\hat q}^\top & 0\\
0 & 0 & 0 & I_3\\
0 & 0 & 0 & 0
\end{bmatrix}.
$$

Over one IMU period $T$ the state estimate is integrated with fifth-order Runge-Kutta. $P_{II}$ is obtained by numerically integrating $\dot P_{II} = F P_{II} + P_{II}F^\top + G Q_{\mathrm{IMU}} G^\top$ over $(t_k, t_k+T)$, and the state-transition matrix $\Phi$ from $\dot\Phi(t_k+\tau, t_k) = F\,\Phi(t_k+\tau, t_k)$ with $\Phi(t_k,t_k) = I_{15}$. The camera-pose block is static, so

$$
P_{k+1|k} = \begin{bmatrix} P_{II,k+1|k} & \Phi\,P_{IC,k|k} \\ P_{IC,k|k}^\top\Phi^\top & P_{CC,k|k} \end{bmatrix}.
$$

## State augmentation

When an image is recorded, the camera pose is computed from the current IMU estimate and appended to the state:

$$
{}^{C}_{G}\hat{\bar q} = {}^{C}_{I}\bar q \otimes {}^{I}_{G}\hat{\bar q},\qquad
{}^{G}\hat{\mathbf p}_C = {}^{G}\hat{\mathbf p}_I + C_{\hat q}^\top\,{}^{I}\mathbf p_C .
$$

The covariance is augmented as $P \leftarrow \begin{bmatrix} I_{6N+15} \\ J \end{bmatrix} P \begin{bmatrix} I_{6N+15} \\ J \end{bmatrix}^\top$. Under the error convention above, perturbing the two equations gives the $6\times(6N+15)$ Jacobian

$$
J = \begin{bmatrix}
C({}^{C}_{I}\bar q) & 0_{3\times9} & 0_{3\times3} & 0_{3\times6N}\\
-C_{\hat q}^\top\lfloor{}^{I}\mathbf p_C\times\rfloor & 0_{3\times9} & I_3 & 0_{3\times6N}
\end{bmatrix},
$$

whose column blocks correspond to $(\delta\boldsymbol\theta_I\,|\,\tilde{\mathbf b}_g,{}^{G}\tilde{\mathbf v}_I,\tilde{\mathbf b}_a\,|\,{}^{G}\tilde{\mathbf p}_I\,|\,\text{old camera poses})$. The first block row is the attitude of the new camera pose and the second its position.

## Measurement model

Feature $f_j$ is observed from camera poses $({}^{C_i}_{G}\bar q, {}^{G}\mathbf p_{C_i})$, $i \in S_j$, with $M_j = |S_j|$ observations. In the camera frame the feature is

$$
{}^{C_i}\mathbf p_{f_j} = \begin{bmatrix} {}^{C_i}X_j\\ {}^{C_i}Y_j\\ {}^{C_i}Z_j \end{bmatrix} = C({}^{C_i}_{G}\bar q)\big({}^{G}\mathbf p_{f_j} - {}^{G}\mathbf p_{C_i}\big),
$$

and the observation is $\mathbf z_i^{(j)} = \frac{1}{{}^{C_i}Z_j}\begin{bmatrix}{}^{C_i}X_j\\ {}^{C_i}Y_j\end{bmatrix} + \mathbf n_i^{(j)}$, with image noise covariance $R_i^{(j)} = \sigma_{im}^2 I_2$, independent across images. The residual is $\mathbf r_i^{(j)} = \mathbf z_i^{(j)} - \hat{\mathbf z}_i^{(j)}$, where $\hat{\mathbf z}_i^{(j)}$ is computed from the estimated poses and the estimated feature position ${}^{G}\hat{\mathbf p}_{f_j}$ (see feature position estimate below). Linearising and stacking the $M_j$ residuals gives

$$
\mathbf r^{(j)} \simeq H_X^{(j)}\tilde{\mathbf X} + H_f^{(j)}\,{}^{G}\tilde{\mathbf p}_{f_j} + \mathbf n^{(j)},\qquad R^{(j)} = \sigma_{im}^2 I_{2M_j}.
$$

The feature error ${}^{G}\tilde{\mathbf p}_{f_j}$ is correlated with $\tilde{\mathbf X}$, so this residual cannot enter a standard EKF update directly. The remedy is to remove the feature term:

:::definition[Nullspace-projected residual]
Let $A$ be a unitary matrix whose columns form a basis of the left nullspace of $H_f^{(j)}$ (size $2M_j\times3$, full column rank, so the nullspace has dimension $2M_j-3$). Then
$$
\mathbf r_o^{(j)} = A^\top\big(\mathbf z^{(j)} - \hat{\mathbf z}^{(j)}\big) \simeq A^\top H_X^{(j)}\tilde{\mathbf X} + A^\top\mathbf n^{(j)} = H_o^{(j)}\tilde{\mathbf X} + \mathbf n_o^{(j)},
$$
with $E\{\mathbf n_o\mathbf n_o^\top\} = \sigma_{im}^2 A^\top A = \sigma_{im}^2 I_{2M_j-3}$.
:::

The residual $\mathbf r_o^{(j)}$ depends only on state errors and expresses the constraint among all poses that saw the feature. $A$ is never formed: the projection of $\mathbf r^{(j)}$ and $H_X^{(j)}$ onto the nullspace is computed with Givens rotations in $O(M_j^2)$ operations. A feature needs $M_j \ge 2$ to give any constraint, since $2M_j - 3 > 0$.

## Feature position estimate

The linearisation point ${}^{G}\hat{\mathbf p}_{f_j}$ is obtained by least-squares intersection of the observations, with the camera poses held fixed as known constants and their covariance ignored. Let $\{C_n\}$ be the camera frame at the first observation. In an inverse-depth parametrisation

$$
\alpha_j = \frac{{}^{C_n}X_j}{{}^{C_n}Z_j},\qquad \beta_j = \frac{{}^{C_n}Y_j}{{}^{C_n}Z_j},\qquad \rho_j = \frac{1}{{}^{C_n}Z_j},
$$

the transformation ${}^{C_i}\mathbf p_{f_j} = C({}^{C_i}_{C_n}\bar q)\,{}^{C_n}\mathbf p_{f_j} + {}^{C_i}\mathbf p_{C_n}$ becomes

$$
\mathbf h_i(\alpha_j,\beta_j,\rho_j) = \begin{bmatrix} h_{i1}\\ h_{i2}\\ h_{i3} \end{bmatrix} = C({}^{C_i}_{C_n}\bar q)\begin{bmatrix}\alpha_j\\ \beta_j\\ 1\end{bmatrix} + \rho_j\,{}^{C_i}\mathbf p_{C_n},
$$

so that ${}^{C_i}\mathbf p_{f_j} = {}^{C_n}Z_j\,\mathbf h_i$ and $\mathbf z_i^{(j)} = \frac{1}{h_{i3}}\begin{bmatrix}h_{i1}\\ h_{i2}\end{bmatrix} + \mathbf n_i^{(j)}$. Gauss-Newton minimisation over $(\alpha_j,\beta_j,\rho_j)$ gives $(\hat\alpha_j,\hat\beta_j,\hat\rho_j)$ and the global position

$$
{}^{G}\hat{\mathbf p}_{f_j} = \frac{1}{\hat\rho_j}\,C^\top({}^{C_n}_{G}\hat{\bar q})\begin{bmatrix}\hat\alpha_j\\ \hat\beta_j\\ 1\end{bmatrix} + {}^{G}\hat{\mathbf p}_{C_n}.
$$

To first order, ignoring the pose uncertainty here does not affect the residual of the nullspace projection.

## Procedure

:::algorithm[MSCKF filter]
::input[IMU measurements $(\boldsymbol\omega_m, \mathbf a_m)$; feature tracks; camera-to-IMU transform $({}^{C}_{I}\bar q, {}^{I}\mathbf p_C)$; $Q_{\mathrm{IMU}}$; $\sigma_{im}$; window size $N_{\max}$.]
::output[Estimate $\hat{\mathbf X}_{\mathrm{IMU}}$ and covariance $P$ at every update.]

1. **Propagation.** For every IMU measurement, integrate the state estimate and the covariance blocks $P_{II}$, $\Phi P_{IC}$ over one period.
2. **Image registration.** When an image is recorded, append the camera pose to the state and augment $P$ with $J$.
3. **Collect constraints.** Trigger an update when a tracked feature is no longer detected (use all its observations), or when a new image arrives with $N_{\max}$ poses already in the state (see window policy below).
4. **Per feature.** Estimate ${}^{G}\hat{\mathbf p}_{f_j}$ by intersection, form $\mathbf r^{(j)}$, $H_X^{(j)}$, $H_f^{(j)}$, and project onto the left nullspace of $H_f^{(j)}$ to obtain $\mathbf r_o^{(j)}$, $H_o^{(j)}$.
5. **Stack.** Concatenate over $L$ features into $\mathbf r_o = H_X\tilde{\mathbf X} + \mathbf n_o$, with $R_o = \sigma_{im}^2 I_d$ and $d = \sum_{j=1}^{L}(2M_j - 3)$.
6. **Reduce.** Take the QR decomposition $H_X = [Q_1\ Q_2]\begin{bmatrix}T_H\\ 0\end{bmatrix}$ with $T_H$ upper triangular, and form $\mathbf r_n = Q_1^\top\mathbf r_o = T_H\tilde{\mathbf X} + \mathbf n_n$ with $R_n = \sigma_{im}^2 I_r$, where $r$ is the number of columns of $Q_1$. $Q_2^\top\mathbf r_o$ is pure noise and is discarded.
7. **Update.** Compute $K$, $\Delta\mathbf X$ and $P_{k+1|k+1}$ from the equations below.
8. **Marginalise.** If the update was triggered by a full window, remove the $N_{\max}/3$ selected camera poses from the state; lost-feature updates remove no poses.
:::

The update equations are

$$
K = P\,T_H^\top\big(T_H P\,T_H^\top + R_n\big)^{-1},\qquad
\Delta\mathbf X = K\,\mathbf r_n,\qquad
P_{k+1|k+1} = (I_\xi - K T_H)\,P_{k+1|k}\,(I_\xi - K T_H)^\top + K R_n K^\top,
$$

with $\xi = 6N + 15$.

## Window policy

When the window is full, $N_{\max}/3$ poses evenly spaced in time, starting from the second-oldest, are chosen; all feature observations at those poses are used in one EKF update and the poses are then discarded. The oldest pose is always kept, because constraints from poses further back correspond to a larger baseline.

# Implementation

The measurement prediction of the feature estimate in Rust, as the page's own illustration of the equations above (not the authors' code). The first function is the camera-frame projection $\hat{\mathbf z}$; the second evaluates $\mathbf h_i(\alpha,\beta,\rho)$ and its projection.

```rust
type V3 = [f64; 3];
type M3 = [[f64; 3]; 3];

fn mat_vec(c: &M3, v: V3) -> V3 {
    let mut o = [0.0; 3];
    for r in 0..3 {
        o[r] = c[r][0] * v[0] + c[r][1] * v[1] + c[r][2] * v[2];
    }
    o
}

/// z = (1/Z) [X, Y], with [X, Y, Z] = C(q_{C_i<-G}) (p_f - p_{C_i}).
fn project(c_ci_g: &M3, p_f_g: V3, p_ci_g: V3) -> [f64; 2] {
    let d = [p_f_g[0] - p_ci_g[0], p_f_g[1] - p_ci_g[1], p_f_g[2] - p_ci_g[2]];
    let p = mat_vec(c_ci_g, d);
    [p[0] / p[2], p[1] / p[2]]
}

/// z_i = (1/h3) [h1, h2], h = C(q_{C_i<-C_n}) [alpha, beta, 1] + rho * p_{C_n in C_i}.
fn project_inverse_depth(c_ci_cn: &M3, p_cn_in_ci: V3, alpha: f64, beta: f64, rho: f64) -> [f64; 2] {
    let r = mat_vec(c_ci_cn, [alpha, beta, 1.0]);
    let h = [
        r[0] + rho * p_cn_in_ci[0],
        r[1] + rho * p_cn_in_ci[1],
        r[2] + rho * p_cn_in_ci[2],
    ];
    [h[0] / h[2], h[1] / h[2]]
}
```

The inverse-depth Gauss-Newton iteration minimises the squared difference between each observed $\mathbf z_i$ and the output of the second function over $(\alpha,\beta,\rho)$; the nullspace projection and QR reduction use Givens rotations and never form $A$ or $Q_1$.

# Remarks

- Complexity: computing $\mathbf r_n$ and $T_H$ by Givens rotations costs $O(r^2 d)$ without forming $Q_1$, and the covariance update is $O(\xi^3)$, so an update costs $\max(O(r^2 d), O(\xi^3))$. Without the QR reduction the gain would cost $O(d^3)$, and typically $d \gg \xi, r$. Overall the cost is linear in the number of features and at most cubic in the number of states; the number of poses in the window is the dominant cost factor.
- Optimality: if all poses from which a feature was seen are still in the state, the resulting update is optimal up to linearisation error. Features whose earlier poses were already discarded do not carry this guarantee.
- Scope: the filter holds no map and performs no loop closure, so error accumulates. Persistent features can be added to the state and used for SLAM, which the paper mentions as a way to gain accuracy in areas with long loops; the base method does not do this. Most features are tracked over only a small number of frames.
- Linearisation: vision-based motion estimation is very sensitive to noise, with false local minima possible for distant features. Inverse-depth parametrisation of the intersection and delayed linearisation (several observations of a feature are collected before it is used in an update) reduce this sensitivity. The paper does not discuss degenerate geometry such as zero parallax, which would violate the full-rank assumption on $H_f$, nor how $\Delta\mathbf X$ is applied to the quaternion components.
- Rejected alternative: the $M_j(M_j-1)/2$ pairwise epipolar constraints of one feature contain only $2M_j-3$ independent constraints and are statistically correlated; the paper reports that linearising them gives a more complex implementation and inferior results.
- Experiment (Sec. IV, one real run, off-line processing): a car trajectory of 3.2 km, 1598 images over about 9 minutes at 3 Hz (640x480) with a 100 Hz IMU, $N_{\max} = 30$ so $\xi = 195$, SIFT features (142903 tracked), outliers rejected by a Mahalanobis-distance test. The final position estimate was $[-7.92,\ 13.14,\ -0.78]^\top$ m against a true final position of about $[0,\ 7,\ 0]^\top$ m relative to the start, an error of about 10 m or 0.31% of the distance, with no GPS and no loop closure; the 3$\sigma$ bounds were better than 1 degree in attitude and 0.35 m/s in velocity. Data were processed off-line at 14 Hz on a single core of an Intel T7200 (2 GHz), above the 3 Hz capture rate. No baseline algorithm was run and simulation results are not given.

# References

1. A. I. Mourikis, S. I. Roumeliotis. *A Multi-State Constraint Kalman Filter for Vision-aided Inertial Navigation.* IEEE International Conference on Robotics and Automation (ICRA), 2007. [doi:10.1109/robot.2007.364024](https://doi.org/10.1109/robot.2007.364024)
2. B. Triggs, P. F. McLauchlan, R. I. Hartley, A. W. Fitzgibbon. *Bundle Adjustment — A Modern Synthesis.* Vision Algorithms: Theory and Practice (LNCS 1883), 2000. [doi:10.1007/3-540-44480-7_21](https://doi.org/10.1007/3-540-44480-7_21)
3. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* International Journal of Computer Vision, 2004. [doi:10.1023/B:VISI.0000029664.99615.94](https://doi.org/10.1023/B:VISI.0000029664.99615.94)
