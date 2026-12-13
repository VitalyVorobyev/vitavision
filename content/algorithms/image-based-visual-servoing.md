---
title: "Image-Based Visual Servoing"
date: 2026-12-13
summary: "Closed-loop camera control that regulates the error between current and desired image features to zero, using the pseudoinverse of the interaction matrix (which maps the 6-DOF camera velocity screw to feature velocities) to compute the camera velocity."
tags: ["classical", "optimization"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pinhole-camera-model, visual-servoing]
failureModes: []
relations:
  - type: compared_with
    target: hybrid-2-5d-visual-servoing
    confidence: medium
    caution: "2 1/2 D needs a homography estimate each iteration (8+ points if the target is not planar); image-based servoing needs only depths."
sources:
  primary: espiau1992-visual-servoing
  references:
    - chaumette2006-visual-servo-control-1
    - chaumette1998-potential-problems
  notes: |
    Espiau, Chaumette, Rives, IEEE T-RA 8(3), 1992. Sensor output is a
    differentiable map of camera/scene pose; its differential is the
    interaction screw, stacked into the interaction matrix (Eqs. 3-4).
    Point matrix for focal length 1, X = x/z, Y = y/z (Eqs. 22, 27).
    Task e1 = C (s - s_d) (Eq. 63); motion-rate law e_dot = -lambda e
    (Eq. 67), T_c = -lambda e (Eq. 74); experiments use L_hat = L at
    s = s_d and C = W L_hat^{T+} (Section IV). Ellipse matrix rank 5,
    rank 3 for a centred circle (Eq. 41). Positivity condition Eq. 56.
    Choices of the interaction-matrix estimate and the Lyapunov condition
    L_e L_e_hat^+ > 0: Chaumette-Hutchinson 2006, Eqs. 5, 19. Rotation about
    the optical axis and local minima: Chaumette 1998, Sections 2.1-2.2.
    Sign convention follows the primary note: error s - s_d, camera-frame
    velocity screw T_c = (v, omega).
---

# Goal

Drive a camera mounted on a robot to a pose defined by a goal image, using only image measurements. Input: a vector $\mathbf{s}$ of image features (point coordinates, line parameters, ellipse coefficients) measured in the current image, the desired value $\mathbf{s}_d$ taken from the goal image, and a model of the interaction matrix. Output: a camera velocity screw $\mathbf{T}_c$ (translational and rotational velocity in the camera frame), converted to joint velocities by the inverse robot Jacobian. The defining property is that the control error is defined in the image, $\mathbf{s} - \mathbf{s}_d$, and the feature-to-motion relation is the interaction matrix, so no explicit 3-D pose is reconstructed.

# Algorithm

Let $\mathbf{s} \in \mathbb{R}^{p}$ denote the vector of image features and $\mathbf{s}_d$ its desired value.
Let $\mathbf{T}_c = (\mathbf{v}, \boldsymbol{\omega}) \in \mathbb{R}^6$ denote the camera velocity screw in the camera frame, with $\mathbf{v}$ translational and $\boldsymbol{\omega}$ rotational.
Let $\mathbf{L} \in \mathbb{R}^{p \times 6}$ denote the interaction matrix, and $\widehat{\mathbf{L}}$ the model of it used in the controller.
Let $(x, y, z)$ denote a scene point in the camera frame, and $X = x/z$, $Y = y/z$ its image coordinates for focal length 1. Obtaining $X, Y$ from pixel measurements requires the camera intrinsic parameters, and mapping $\mathbf{T}_c$ to the robot requires the camera-to-effector transform.
Let $\lambda > 0$ denote the control gain.
Let $\mathbf{e}$ denote the task function, and $\mathbf{C}$ the combination matrix with $\mathbf{C}\mathbf{L}$ of rank equal to the number of task components.

The sensor output is a differentiable function of the camera pose, so its time derivative is linear in the velocity screw:

:::definition[Interaction matrix]
The matrix relating the feature velocity to the camera velocity screw,

$$
\dot{\mathbf{s}} = \mathbf{L}\,\mathbf{T}_c .
$$
:::

For an image point the matrix has two rows, one per coordinate, with columns ordered $(v_x, v_y, v_z, \omega_x, \omega_y, \omega_z)$:

:::definition[Point interaction matrix]

$$
\mathbf{L}_{\text{pt}} =
\begin{bmatrix}
-\tfrac{1}{z} & 0 & \tfrac{X}{z} & XY & -(1+X^2) & Y \\
0 & -\tfrac{1}{z} & \tfrac{Y}{z} & 1+Y^2 & -XY & -X
\end{bmatrix}.
$$

The translational columns scale with $1/z$, so the matrix depends on the unknown depth.
:::

:::definition[Task function]
With constant $\mathbf{s}_d$, the main task regulates the feature error to zero:

$$
\mathbf{e} = \mathbf{C}\,(\mathbf{s} - \mathbf{s}_d).
$$
:::

Imposing the exponential decay $\dot{\mathbf{e}} = -\lambda \mathbf{e}$ with $\partial\mathbf{e}/\partial\mathbf{r}$ modelled by the identity gives $\mathbf{T}_c = -\lambda\,\mathbf{e}$. For six task components, $\mathbf{C} = \mathbf{W}\widehat{\mathbf{L}}^{+}$ with constant full-rank $\mathbf{W}$ yields $\mathbf{e} = \widehat{\mathbf{L}}^{+}(\mathbf{s} - \mathbf{s}_d)$, hence

$$
\mathbf{T}_c = -\lambda\, \widehat{\mathbf{L}}^{+}\,(\mathbf{s} - \mathbf{s}_d).
$$

The model is $\widehat{\mathbf{L}} = \mathbf{L}\big|_{\mathbf{s} = \mathbf{s}_d}$, which needs only the depth $z_d$ of each point in the goal configuration. Stacking the matrices of $n$ points gives $2n \times 6$.

:::definition[Rank conditions]
A point supplies two independent rows, so at least three points are needed to control six degrees of freedom. For ellipse features the matrix has rank 5, dropping to rank 3 when the projection is a centred circle. A sufficient condition for convergence is positivity of the product of the true interaction matrix and the pseudoinverse of the model, $\widehat{\mathbf{L}}^{+}\mathbf{L} > 0$ (the paper's positivity condition, Eq. 56, written for sensor tasks as Eq. 66), which with $\widehat{\mathbf{L}} = \mathbf{L}|_{\mathbf{s}=\mathbf{s}_d}$ often holds only near the goal.
:::

:::algorithm[Image-based visual servoing step]
::input[Measured features $\mathbf{s}$; desired features $\mathbf{s}_d$; goal depths $z_d$; gain $\lambda$.]
::output[Camera velocity screw $\mathbf{T}_c \in \mathbb{R}^6$.]

1. Build $\widehat{\mathbf{L}}$ by stacking $\mathbf{L}_{\text{pt}}$ evaluated at the goal coordinates $(X_d, Y_d)$ and depths $z_d$ (computed once).
2. Form the error $\mathbf{s} - \mathbf{s}_d$.
3. Compute $\mathbf{T}_c = -\lambda\,\widehat{\mathbf{L}}^{+}(\mathbf{s} - \mathbf{s}_d)$.
4. Convert $\mathbf{T}_c$ to joint velocities through the inverse robot Jacobian and send them to the robot.
5. Repeat at the sampling rate.
:::

# Implementation

The point interaction matrix and one control step in Rust, with the pseudoinverse taken through the normal equations $\widehat{\mathbf{L}}^{\top}\widehat{\mathbf{L}}\,\mathbf{T}_c = -\lambda\,\widehat{\mathbf{L}}^{\top}(\mathbf{s}-\mathbf{s}_d)$ (full column rank 6 assumed):

```rust
/// Two rows of the point interaction matrix; columns (vx, vy, vz, wx, wy, wz).
fn point_rows(x: f64, y: f64, z: f64) -> [[f64; 6]; 2] {
    [
        [-1.0 / z, 0.0, x / z, x * y, -(1.0 + x * x), y],
        [0.0, -1.0 / z, y / z, 1.0 + y * y, -x * y, -x],
    ]
}

/// T_c = -lambda * pinv(L_hat) * (s - s_d); `goal` holds (X_d, Y_d, z_d).
fn control_step(s: &[(f64, f64)], goal: &[(f64, f64, f64)], lambda: f64) -> [f64; 6] {
    let mut a = [[0.0f64; 7]; 6]; // augmented [L^T L | -lambda L^T e]
    for (&(x, y), &(xd, yd, zd)) in s.iter().zip(goal) {
        let rows = point_rows(xd, yd, zd);
        let err = [x - xd, y - yd];
        for (row, ei) in rows.iter().zip(err) {
            for i in 0..6 {
                for j in 0..6 {
                    a[i][j] += row[i] * row[j];
                }
                a[i][6] -= lambda * row[i] * ei;
            }
        }
    }
    for c in 0..6 { // Gaussian elimination with partial pivoting
        let p = (c..6).max_by(|&i, &j| a[i][c].abs().total_cmp(&a[j][c].abs())).unwrap();
        a.swap(c, p);
        for r in c + 1..6 {
            let f = a[r][c] / a[c][c];
            for k in c..7 {
                a[r][k] -= f * a[c][k];
            }
        }
    }
    let mut t = [0.0; 6];
    for i in (0..6).rev() {
        let tail: f64 = (i + 1..6).map(|j| a[i][j] * t[j]).sum();
        t[i] = (a[i][6] - tail) / a[i][i];
    }
    t
}
```

# Remarks

- The interaction matrix depends on 3-D information (the depth $z$ of each point), which is unknown during servoing; the controller therefore uses a model $\widehat{\mathbf{L}}$, here the constant matrix at the goal. Pseudoinverses cost computing time when recomputed at the control rate, and are constant here.
- Convergence is local. The positivity condition is sufficient, not necessary, and with $\widehat{\mathbf{L}} = \mathbf{L}|_{\mathbf{s}=\mathbf{s}_d}$ it often holds only near the goal. With the constant goal matrix the image trajectory can be unpredictable far from the goal, and features may leave the field of view, which makes the servo fail. With more than six feature rows, the product of the true matrix and the pseudoinverse of the model cannot be positive definite, so configurations with the error in the kernel of $\widehat{\mathbf{L}}^{+}$ are local minima.
- Three points can give a singular matrix, and the same three image points can be produced by four camera poses; more than three points are therefore used. For a rotation of $180^\circ$ about the optical axis, no rotation is commanded at all: with the current matrix every point moves along a straight line to the principal point and the camera retreats along the optical axis to infinity, where the matrix has rank 2 instead of 6; with the constant goal matrix used here the camera instead moves forward toward the target, approaching a singularity of the true matrix.
- The method assumes only geometric changes alter the features; photometric changes are excluded. Targets of known shape are assumed in the experiments, so that $\widehat{\mathbf{L}}$ can be built at the goal.
- If the target moves and $\partial\mathbf{s}/\partial t$ is set to zero, a tracking error appears whose size decreases as $\lambda$ grows; large gains are limited by the sampling rate.
- The paper demonstrates positioning with four points (gain $\lambda = 0.1$ in simulation), road following with three lines, and one experiment with a CCD camera on a six-joint robot (four white disks; features and velocity screw computed in under 20 ms, every odd video frame used; inverse robot Jacobian computed at a 5 ms sampling rate). The paper also combines the visual task with a secondary task projected onto the null space of the main task (hybrid task, Eqs. 58, 65, 74), used in the road-following simulation for a constant-velocity motion along the optical axis; position-based schemes are treated in later work (Chaumette-Hutchinson 2006). For the wider [visual servoing](/atlas/visual-servoing) field, see the concept page.

## When to choose image-based over 2 1/2 D servoing

[2 1/2 D visual servoing](/atlas/hybrid-2-5d-visual-servoing) (Malis et al., 1999) differs from the scheme above mainly in what must be estimated at each iteration.

- Estimation: image-based servoing with the constant goal matrix needs only the desired depth of each point and no 3-D estimation during the servo (Chaumette and Hutchinson, 2006). 2 1/2 D servoing needs a homography estimate each iteration, with at least 8 points when the target is not planar.
- Noise: Malis et al. report 2 1/2 D as more sensitive to image noise, because it adds an estimation step.
- Large motions: image-based servoing can reach a local minimum from a distant start, and can approach a singularity for large rotations about the optical axis (Chaumette, 1998). 2 1/2 D decouples rotation from translation using a partial pose and needs no 3-D model.
- Malis et al. state, from their experiments, that 2 1/2 D has the larger convergence domain. Its stability results do not guarantee that all target points stay in view. Malis et al. add an adaptive-gain law for that purpose.

# References

1. B. Espiau, F. Chaumette, P. Rives. *A new approach to visual servoing in robotics.* IEEE Transactions on Robotics and Automation, 1992. [doi:10.1109/70.143350](https://doi.org/10.1109/70.143350)
2. F. Chaumette, S. Hutchinson. *Visual servo control. I. Basic approaches.* IEEE Robotics & Automation Magazine, 2006. [doi:10.1109/mra.2006.250573](https://doi.org/10.1109/mra.2006.250573)
3. F. Chaumette. *Potential problems of stability and convergence in image-based and position-based visual servoing.* In The Confluence of Vision and Control, 1998.
