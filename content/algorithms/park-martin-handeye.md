---
title: "Park–Martin Hand-Eye Calibration"
date: 2027-01-01
summary: "Recover the camera pose in the robot hand frame from AX=XB in closed form: rotation from an orthogonal fit of rotation logarithms, then translation by linear least squares."
tags: ["classical", "linear-algebra"]
domain: calibration
tasks: [hand-eye-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [hand-eye-calibration, svd-null-space]
failureModes: []
relations:
  - type: alternative_formulation_of
    target: tsai-lenz-handeye
    confidence: medium
    caution: "Same rotation-first scheme and translation system. Tsai-Lenz solves in modified Rodrigues vectors; Park fits rotation logarithms by an orthogonal matrix."
  - type: alternative_formulation_of
    target: horaud-dornaika-handeye
    confidence: medium
    caution: "Same axis-fitting problem; Park scales each axis by its rotation angle."
sources:
  primary: park1994-axxb
  notes: |
    Page tracks Park & Martin 1994. A = hand (wrist) motion, B = camera motion, X = camera
    frame relative to wrist frame (section I). SO(3) logarithm (Lemma 2), existence
    (Lemma 5), one-parameter family (Theorem 1), two-motion uniqueness (Theorem 2) and
    exact formula (Eq. 4), translation (Eq. 5, 6), R_X = (M^T M)^(-1/2) M^T with
    M = sum beta_i alpha_i^T (section IV), simulation (section V). The SVD form with the
    determinant factor, the rank test and the logarithm safeguards are implementation
    conventions that the paper does not contain.
---

# Goal

Given $k$ motions of a robot hand that carries a camera, with the hand motion $A_i$ and the camera motion $B_i$ of each, compute the constant rigid transform $X$ that maps camera coordinates to hand coordinates. The unknown satisfies $A_i X = X B_i$. The solution is closed-form. Rotation logarithms turn the rotation equation into a vector equation, which an orthogonal matrix fit solves. The translation then follows from a linear system.

# Algorithm

Symbols:

- $A_i = (R_{A_i}, t_{A_i})$: motion of the hand (wrist) frame between two robot positions, $i = 1, \ldots, k$.
- $B_i = (R_{B_i}, t_{B_i})$: motion of the camera frame between the same two positions.
- $X = (R_X, t_X)$: pose of the camera frame in the hand frame, the unknown.
- $\alpha_i$, $\beta_i$: rotation vectors of $R_{A_i}$ and $R_{B_i}$.
- $M$: $3 \times 3$ correlation matrix of the rotation vectors.

The letter order is that of [Tsai-Lenz](/atlas/tsai-lenz-handeye), where $A_i$, $B_i$ and $X$ are written $H_{g_{ij}}$, $H_{c_{ij}}$ and $H_{cg}$. The [Horaud-Dornaika](/atlas/horaud-dornaika-handeye) page uses $A$ for the camera motion and $B$ for the hand motion, and its $X$ is the inverse of this one.

:::definition[Motion equations]
Each pair $A_i X = X B_i$ splits into a rotation equation and a translation equation.

$$
R_{A_i} R_X = R_X R_{B_i}, \qquad R_{A_i} t_X + t_{A_i} = R_X t_{B_i} + t_X .
$$
:::

:::definition[Rotation logarithm]
For a rotation $R$ with angle $\varphi < \pi$, the logarithm is the skew-symmetric matrix below. Its rotation vector lies along the axis and has length $\varphi$ in radians.

$$
\varphi = \arccos\frac{\operatorname{tr} R - 1}{2}, \qquad \log R = \frac{\varphi}{2 \sin\varphi}\,\bigl(R - R^\top\bigr).
$$
:::

:::definition[Axis constraint]
The rotation vectors of one pair are related by the unknown rotation.

$$
R_X\, \beta_i = \alpha_i .
$$
:::

The rotation equation of a single pair has a solution exactly when $\lVert\alpha_i\rVert = \lVert\beta_i\rVert$. For a non-zero angle it then has a one-parameter family of them.

## Two motions

Two motions with non-parallel rotation axes determine $X$, for rotation angles below $\pi$ and data that admit a solution.

:::definition[Exact two-motion rotation]
The two rotation vectors and their cross product give a basis on each side.

$$
R_X = \begin{bmatrix} \alpha_1 & \alpha_2 & \alpha_1 \times \alpha_2 \end{bmatrix}
\begin{bmatrix} \beta_1 & \beta_2 & \beta_1 \times \beta_2 \end{bmatrix}^{-1} .
$$
:::

With noisy data this product is not in general a rotation matrix.

## Several motions

:::definition[Orthogonal fit]
The rotation minimises $\sum_i \lVert R_X \beta_i - \alpha_i \rVert^2$ over orthogonal matrices. The square root is the symmetric positive-definite one.

$$
M = \sum_{i=1}^{k} \beta_i \alpha_i^\top, \qquad R_X = \bigl(M^\top M\bigr)^{-1/2} M^\top .
$$
:::

:::definition[Translation system]
With $R_X$ fixed, $t_X$ is the linear least-squares solution of the stacked equations.

$$
\bigl(I - R_{A_i}\bigr)\, t_X = t_{A_i} - R_X\, t_{B_i}, \qquad i = 1, \ldots, k .
$$
:::

## When the square-root formula applies

With the singular value decomposition $M = U \Sigma V^\top$, the square-root formula equals $V U^\top$. Its determinant is the sign of $\det M$.

| Data | Square-root formula |
|---|---|
| Exact, three linearly independent axes | proper rotation |
| Noisy, $\det M > 0$ | proper rotation |
| Noisy, $\det M < 0$ | reflection |
| Two motions, or exactly coplanar axes | fails: $M$ has rank 2, although $R_X$ is still determined |
| All axes parallel | fails: $M$ has rank 1 and $X$ is not unique |

:::warning
The formula is safe only when at least three pairs have linearly independent rotation axes and $\det M > 0$. Noise on nearly coplanar axes can make $\det M$ negative, and the result is then a reflection.
:::

The general form below is an implementation convention and is not part of the published method.

:::definition[SVD form with determinant factor]
This form always returns a proper rotation. It covers rank 2 and does not square the condition number of $M$.

$$
M = U \Sigma V^\top, \qquad R_X = V\, \operatorname{diag}\bigl(1,\, 1,\, \det(V U^\top)\bigr)\, U^\top .
$$
:::

## Procedure

:::algorithm[Park-Martin hand-eye calibration]
::input[Motion pairs $(A_i, B_i)$, $i = 1, \ldots, k$, with $k \geq 2$, at least two non-parallel rotation axes and rotation angles below $\pi$.]
::output[Transform $X = (R_X, t_X)$ from camera coordinates to hand coordinates.]

1. Compute $\alpha_i$ and $\beta_i$ from the rotation logarithms of $R_{A_i}$ and $R_{B_i}$.
2. Accumulate $M = \sum_i \beta_i \alpha_i^\top$.
3. Decompose $M = U \Sigma V^\top$ and reject the data if the second singular value is near zero.
4. Set $R_X$ by the SVD form with the determinant factor.
5. Stack the translation system over all pairs and solve it for $t_X$ by least squares.
:::

Further implementation conventions guard the numerics:

- Clamp the argument of $\arccos$ to $[-1, 1]$.
- Near $\varphi = 0$, use the series limit of the logarithm or drop the pair.
- Near $\varphi = \pi$ the sign of the rotation vector is ambiguous. Avoid such pairs: the symmetric part of $R$ still gives the axis there, but not its sign.
- Solve the translation system by QR or SVD, not by the normal equations.

# Implementation

Rotation by the SVD form and translation by least squares in Rust. Each tuple is $(R_{A_i}, t_{A_i}, R_{B_i}, t_{B_i})$. Rotation angles near $\pi$ are not handled.

```rust
use nalgebra::{DMatrix, DVector, Matrix3, Vector3};

type Pair = (Matrix3<f64>, Vector3<f64>, Matrix3<f64>, Vector3<f64>);

// Rotation vector of length phi, for phi < pi.
fn log_rot(r: &Matrix3<f64>) -> Vector3<f64> {
    let phi = (0.5 * (r.trace() - 1.0)).clamp(-1.0, 1.0).acos();
    // Series limit of phi / (2 sin phi) at small angles.
    let s = if phi < 1e-6 { 0.5 } else { 0.5 * phi / phi.sin() };
    s * Vector3::new(r[(2,1)] - r[(1,2)], r[(0,2)] - r[(2,0)], r[(1,0)] - r[(0,1)])
}

// None when the second singular value of M is at most min_ratio times the first.
fn solve_handeye(pairs: &[Pair], min_ratio: f64) -> Option<(Matrix3<f64>, Vector3<f64>)> {
    let mut m = Matrix3::zeros();
    for (ra, _, rb, _) in pairs {
        m += log_rot(rb) * log_rot(ra).transpose();
    }
    let svd = m.svd(true, true); // singular values in descending order
    let (u, v) = (svd.u?, svd.v_t?.transpose());
    if svd.singular_values[1] <= min_ratio * svd.singular_values[0] {
        return None;
    }
    let det = (v * u.transpose()).determinant().signum();
    let r_x = v * Matrix3::from_diagonal(&Vector3::new(1.0, 1.0, det)) * u.transpose();

    let mut c = DMatrix::zeros(3 * pairs.len(), 3);
    let mut d = DVector::zeros(3 * pairs.len());
    for (i, (ra, ta, _, tb)) in pairs.iter().enumerate() {
        c.fixed_view_mut::<3, 3>(3 * i, 0).copy_from(&(Matrix3::identity() - ra));
        d.fixed_rows_mut::<3>(3 * i).copy_from(&(ta - r_x * tb));
    }
    let t = c.svd(true, true).solve(&d, 1e-9).ok()?;
    Some((r_x, Vector3::new(t[0], t[1], t[2])))
}
```

A very small `min_ratio` detects parallel axes in exact data. With noisy data, parallel axes leave the second singular value small but not zero, so the threshold has to follow the noise level.

# Remarks

- Rotation and translation are solved separately. The rotation does not depend on the unit of length, and the translation rescales with it. An error in $R_X$ enters $t_X$ through $R_X t_{B_i}$.
- The square-root formula needs at least three motion pairs with linearly independent rotation axes. The paper states the count, and the independence follows from the rank of $M$. For two noisy pairs the paper points to the exact formula, but the SVD form is the one that still returns a rotation.
- Since $\lVert\beta_i\rVert$ is the rotation angle, each pair enters the sum of squares with its angle squared as weight. Small rotations contribute little to $R_X$ and, through $I - R_{A_i}$, little to $t_X$.
- [Tsai-Lenz](/atlas/tsai-lenz-handeye) also solves rotation first and then the same linear translation system, with modified Rodrigues vectors and a linear solve. The closed-form rotation of [Horaud-Dornaika](/atlas/horaud-dornaika-handeye) fits the same axes at unit length.
- The evidence is simulation only. Uniform noise of $\pm\pi/100$ rad was added to each logarithm component and $\pm 5$ length units to each translation component ($\pm\pi/20$ and $\pm 10$ in the second case); no unit of length is given. The error, averaged over ten simulations, falls fast up to about ten pairs.
- In one simulated run with 100 pairs at the smaller noise, the estimated translation was $(11.07, 49.52, 100.26)$ against the true $(10, 50, 100)$.

# References

1. F. C. Park and B. Martin. *Robot sensor calibration: solving AX=XB on the Euclidean group.* IEEE Transactions on Robotics and Automation, 1994, pp. 717–721. [doi](https://doi.org/10.1109/70.326576)
