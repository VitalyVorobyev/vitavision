---
title: "Strobl–Hirzinger Hand-Eye Calibration"
date: 2027-01-01
summary: "Estimate the hand-eye and robot-world transforms of AX = ZB by a non-linear fit to the measured robot poses, with the weight between rotation and translation errors re-estimated from the residuals."
tags: ["optimization", "classical"]
domain: calibration
tasks: [hand-eye-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pose-estimation, hand-eye-calibration]
failureModes: []
relations:
  - { type: compared_with, target: dornaika-robot-world-handeye, confidence: medium, caution: "Strobl and Hirzinger's own simulation and one real data set." }
sources:
  primary: strobl2006-optimal
  references:
    - dornaika1998-robot-world
    - horaud1995-hand-eye
    - daniilidis1999-hand-eye
  notes: |
    Page tracks Strobl and Hirzinger, IROS 2006. Loop A_i X = Z B_i (Eq. 1); rotation
    angle and two-sided translation distance (Sec. III-A, B); objective for AX = ZB
    (Sec. III-C); re-estimation of sigma_tra / sigma_rot (Sec. III-D). The predicted
    pose Z^-1 A_i X follows from Eq. 1 and is not printed. Optimiser, parameters,
    start and stopping rule are conventions of the page. Simulation values are read
    from Figs. 3 and 4; real-data values from Table I.
---

# Goal

Given $n \ge 3$ robot stations, each with a camera pose $A_i$ relative to a fixed calibration object and a robot pose $B_i$, estimate the hand-eye transform $X$ and the robot-world transform $Z$ of $A_i X = Z B_i$. The camera poses are taken as exact and the robot poses as the noisy measurement. The estimate is an iterative fit of the predicted robot poses to the measured ones, in which the relative weight of rotation and translation errors is estimated from the data instead of being fixed in advance.

# Algorithm

Each transform is a rigid transform with rotation block $R$ and translation block $t$.

- $A_i$: camera pose in the world (calibration object) frame at station $i$, from extrinsic camera calibration; it maps camera coordinates to world coordinates.
- $B_i = (\tilde R_i, \tilde t_i)$: measured pose of the tool-center-point (TCP) in the robot base frame, from forward kinematics or an external tracker.
- $X$: hand-eye transform, from TCP coordinates to camera coordinates.
- $Z$: robot-world transform, from robot base coordinates to world coordinates.
- $n$: number of stations.

:::definition[Predicted robot pose]
Solving the loop $A_i X = Z B_i$ for the robot pose gives the pose that $X$ and $Z$ predict at station $i$.

$$
\hat B_i = (\hat R_i, \hat t_i) = Z^{-1} A_i X .
$$
:::

:::definition[Rotation residual]
The angle of the rotation between the measured and the predicted orientation. Its axis is ignored.

$$
\theta_i = \arccos\!\left( \frac{\operatorname{tr}\bigl(\tilde R_i^T \hat R_i\bigr) - 1}{2} \right).
$$
:::

:::definition[Translation residual]
The mean of the TCP position error in the base frame and the base position error in the TCP frame, where $t' = -R^T t$ is the translation of the inverse pose. A single one of the two distances is not frame invariant when the rotation is wrong.

$$
d_i = \tfrac12 \left( \| \hat t_i - \tilde t_i \| + \| \hat t'_i - \tilde t'_i \| \right).
$$
:::

:::definition[Objective]
Only the ratio $\rho$ of the two standard deviations is needed. With errors modelled as zero-mean Gaussians, independent between rotation and translation, the minimiser is presented as the maximum-likelihood estimate.

$$
(X, Z)^\star = \arg\min_{X,\,Z} \sum_{i=1}^{n} \left[ \theta_i^2 + \frac{d_i^2}{\rho^2} \right], \qquad \rho = \frac{\sigma_{tra}}{\sigma_{rot}} .
$$
:::

:::definition[Residual variances]
Both variances are estimated from the residuals at the current optimum.

$$
\sigma_{rot}^2 = \frac1n \sum_{i=1}^{n} \theta_i^2, \qquad \sigma_{tra}^2 = \frac1n \sum_{i=1}^{n} d_i^2 .
$$
:::

:::algorithm[Iteratively re-weighted AX = ZB fit]
::input[Station pairs $(A_i, B_i)$, at least three, giving two movements with non-parallel rotation axes; an arbitrary starting ratio $\rho$, for example one-to-one.]
::output[Transforms $X$ and $Z$, and the ratio $\rho$.]

1. Choose initial values of $X$ and $Z$.
2. Minimise the objective over $X$ and $Z$ with $\rho$ fixed.
3. Compute $\sigma_{rot}$ and $\sigma_{tra}$ at the optimum and set $\rho = \sigma_{tra}/\sigma_{rot}$.
4. Repeat steps 2 and 3 from the current optimum until $\rho$ settles.
:::

## The AX = XB form

The objective above is for $AX = ZB$. Eliminating $Z$ between stations $i$ and $j$ gives an equation in $X$ alone.

$$
(A_j^{-1} A_i)\, X = X\, (B_j^{-1} B_i).
$$

The paper states that the same error metric applies to such motions. It prints no $AX = XB$ objective and does not say which station pairs form the motions.

## Implementation conventions

The paper names no optimiser, parameterisation, initial value or stopping rule for its method. The choices below are implementation conventions.

- Optimiser: Levenberg-Marquardt on four residuals per station, the rotation-vector logarithm of $\tilde R_i^T \hat R_i$ and $d_i/\rho$. The logarithm has norm $\theta_i$ and is smooth at zero, unlike the $\arccos$ form.
- Parameters: a local rotation-vector update and a translation update, six per transform.
- Start: a closed-form $AX = XB$ solution for $X$ from the station motions, then $Z^{-1}$ as the average of $B_i X^{-1} A_i^{-1}$.
- Stopping: a relative change of $\rho$ below $10^{-3}$. A floor keeps $\rho$ positive when the residuals vanish.
- Tolerances: $d_i$ has a kink at zero, so exact data need a tolerance on the step size.
- Units: $\rho$ is a length per angle, and its value must be quoted with both units, for example mm/rad.

# Implementation

The residuals of one station and the update of $\rho$ in Rust:

```rust
use nalgebra::{Isometry3, Vector3};

/// a: camera -> world, b: measured TCP -> base, x: TCP -> camera, z: base -> world.
/// Returns the rotation residual (its norm is theta) and the translation residual d.
pub fn station_residuals(a: &Isometry3<f64>, b: &Isometry3<f64>,
                         x: &Isometry3<f64>, z: &Isometry3<f64>) -> (Vector3<f64>, f64) {
    let pred = z.inverse() * a * x; // predicted TCP -> base
    // Rotation-vector logarithm of R_meas^T R_pred.
    let rot = (b.rotation.inverse() * pred.rotation).scaled_axis();
    // TCP origin in base coordinates: t.
    let d_tcp = (pred.translation.vector - b.translation.vector).norm();
    // Base origin in TCP coordinates: t' = -R^T t.
    let d_base = (pred.inverse().translation.vector - b.inverse().translation.vector).norm();
    (rot, 0.5 * (d_tcp + d_base))
}

/// rho = sigma_tra / sigma_rot from the residuals at the current optimum.
pub fn reweight(res: &[(Vector3<f64>, f64)], floor: f64) -> f64 {
    let n = res.len() as f64;
    let var_rot = res.iter().map(|(r, _)| r.norm_squared()).sum::<f64>() / n;
    let var_tra = res.iter().map(|(_, d)| d * d).sum::<f64>() / n;
    // The floor keeps rho positive and finite when the residuals vanish.
    (var_tra / var_rot.max(1e-24)).sqrt().max(floor)
}
```

# Remarks

- The camera pose error is neglected by assumption, and outliers are not handled. Where camera motions are the noisier data, as with poses from structure from motion, the paper proposes the $AX = XB$ form and leaves it to future work.
- The choice of formulation follows the error type in the paper's simulations: $AX = ZB$ for independent pose errors, $AX = XB$ for independent motion errors, such as accumulating drift.
- The simulation errors below are standard deviations over 100 repetitions, read from the paper's plots, with each weighted method at or near its best weighting.
- Simulation with independent pose errors (18 stations, rotation noise $0.15^\circ$, offsets 0.35 mm): the $AX = ZB$ fit had the smallest translation error of the hand-eye transform, about 0.22 mm against 0.24 mm for the Frobenius-norm fit of Dornaika and Horaud and 0.32 mm for the $AX = XB$ variant.
- Simulation with independent motion errors: the $AX = XB$ methods were better for the hand-eye transform. The proposed $AX = XB$ fit and the re-weighted non-linear fit of Horaud and Dornaika reached about 0.09 mm, against 0.45 mm for the proposed $AX = ZB$ fit, which was also behind the Frobenius-norm fit (about 0.42 mm). The linear and dual-quaternion methods had a smaller rotation error (about $0.021^\circ$) than the proposed $AX = XB$ fit (about $0.029^\circ$).
- Real data, calibration from 10 stations, evaluated at 27 further stations: $0.210^\circ$ and 1.343 mm, against $0.213^\circ$ and 1.388 mm for the Frobenius-norm fit. These are prediction residuals of the robot pose, the quantity the method minimises, not errors against a ground truth.
- The authors report that the weights settle after about three rounds in their experiments and simulations; they give no proof of convergence.
- The base-position term of $d_i$ contains the rotation error multiplied by the distance between base and TCP. The translation residual and $\rho$ therefore depend on where those two origins are placed.
- Choosing between this method and the fit of Dornaika and Horaud: see [When to choose Dornaika-Horaud over Strobl-Hirzinger](/atlas/dornaika-robot-world-handeye#when-to-choose-dornaika-horaud-over-strobl-hirzinger).

# References

1. K. H. Strobl and G. Hirzinger. *Optimal Hand-Eye Calibration.* IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS), 2006. [doi](https://doi.org/10.1109/iros.2006.282250)
2. F. Dornaika and R. Horaud. *Simultaneous robot-world and hand-eye calibration.* IEEE Transactions on Robotics and Automation 14(4), 1998. [doi](https://doi.org/10.1109/70.704233)
3. R. Horaud and F. Dornaika. *Hand-Eye Calibration.* The International Journal of Robotics Research 14(3), 1995. [doi](https://doi.org/10.1177/027836499501400301)
4. K. Daniilidis. *Hand-Eye Calibration Using Dual Quaternions.* The International Journal of Robotics Research 18(3):286-298, 1999.
