---
title: "Hand-Eye Calibration from Structure-from-Motion (Andreff)"
date: 2026-12-13
summary: "Calibrate the camera-to-end-effector transform from known robot motions and structure-from-motion camera motions that carry one unknown global scale, by a linear Kronecker-product system whose rotation block is solved by a null space and then orthogonalised."
tags: ["linear-algebra", "classical"]
domain: calibration
tasks: [hand-eye-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [svd-null-space, pose-estimation, hand-eye-calibration]
failureModes: []
relations:
  - { type: alternative_formulation_of, target: tsai-lenz-handeye, confidence: medium, caution: "Same two-step AX=XB solve, rotation as a 9-vector null space; the SfM variant also estimates the unknown translation scale." }
  - { type: compared_with, target: horaud-dornaika-handeye, confidence: low, caution: "Compared only against the 1995 non-linear simultaneous fit, not the closed-form quaternion method." }
sources:
  primary: andreff2001-sfm
  references:
    - tsai1989-handeye
  notes: |
    Page tracks Andreff, Horaud, Espiau 2001 (IJRR 20(3)). SfM motions A_i(lambda) with
    translation lambda*u_a (Eqs. 5-6); hand-eye equations R_a R_x = R_x R_b (Eq. 8) and
    R_a t_x + lambda u_a = R_x t_b + t_x (Eq. 9); row-wise vec and Kronecker identity
    vec(CDE) = (C kron E^T) vec(D) (Eq. 11); stacked 12n x 13 system (Eq. 14). Two-step
    solver: null space of the 9n x 9 rotation system (Eq. 42, with the 9x9 identity I_9 of
    Eq. 26), R_x = sign(det V)/|det V|^(1/3) V (Eq. 30), orthogonalisation, then 3n x 4
    least squares for (t_x, lambda) (Eq. 43). Singular motions: Props. 1-5, Lemmas 1-2,
    Table 1. Experiments: Sec. 5, Tables 2-3.
---

# Goal

Given $n$ motions of a robot end-effector with known rigid displacements $(R_{b_i}, t_{b_i})$ and the corresponding motions of a rigidly mounted camera estimated by multi-frame structure-from-motion (SfM) from tracked points of an unknown rigid scene, compute the fixed hand-eye transform $X = (R_x, t_x)$ and the global scale $\lambda$ of the SfM translations. No calibration rig is used, and the formulation remains usable for small motions and for restricted motion classes, for which it reports which part of $X$ is recoverable.

# Algorithm

Hand-eye calibration solves $A_i X = X B_i$ for $X$, where $A_i = (R_{a_i}, t_{a_i})$ is the camera motion and $B_i = (R_{b_i}, t_{b_i})$ the end-effector motion.

Symbols:

- $R_{b_i}, t_{b_i}$ — end-effector rotation and translation, known from the encoders.
- $R_{a_i}$ — camera rotation from SfM; recovered completely.
- $u_{a_i}$ — camera translation direction from SfM, with $t_{a_i} = \lambda u_{a_i}$.
- $\lambda$ — one scale factor shared by all motions of the sequence; Euclidean SfM with calibrated intrinsics recovers translations only up to it. Taking the first motion as one with non-zero translation, $\lambda = \|t_{a_1}\|$ and $u_{a_1}$ is a unit vector.
- $R_x, t_x$ — hand-eye rotation and translation (unknowns).
- $\mathrm{vec}(\cdot)$ — row-wise stacking of a matrix into a vector; $\otimes$ — Kronecker product; $\mathrm{vec}(CDE) = (C \otimes E^T)\,\mathrm{vec}(D)$.

:::definition[Hand-eye equations with unknown scale]
Substituting $A_i(\lambda) = \begin{pmatrix} R_{a_i} & \lambda u_{a_i} \\ 0 & 1 \end{pmatrix}$ into $A_i(\lambda) X = X B_i$ gives a rotation equation and a translation equation.

$$
R_{a_i} R_x = R_x R_{b_i}, \qquad R_{a_i} t_x + \lambda u_{a_i} = R_x t_{b_i} + t_x .
$$
:::

:::definition[Linear system in the 13-vector]
Treating all nine entries of $R_x$ as unknowns, the two equations become, for each motion, a $12 \times 13$ block acting on $(\mathrm{vec}(R_x), t_x, \lambda)$.

$$
\begin{pmatrix}
I_9 - R_{a_i} \otimes R_{b_i} & 0_{9\times 3} & 0_{9\times 1} \\
I_3 \otimes t_{b_i}^T & I_3 - R_{a_i} & -u_{a_i}
\end{pmatrix}
\begin{pmatrix} \mathrm{vec}(R_x) \\ t_x \\ \lambda \end{pmatrix} = 0 .
$$
:::

Stacking $n$ blocks gives a $12n \times 13$ homogeneous system. The practical solver does not solve it in one step. Solving it jointly may depend on the physical unit of the translations and does not guarantee an orthogonal $R_x$; the rotation is therefore solved first and the translation and scale second.

:::definition[Rotation system]
The first block row of the linear system, stacked over motions, is a $9n \times 9$ system in $\mathrm{vec}(R_x)$ alone.

$$
\begin{pmatrix} I_9 - R_{a_1} \otimes R_{b_1} \\ \vdots \\ I_9 - R_{a_n} \otimes R_{b_n} \end{pmatrix} \mathrm{vec}(R_x) = 0 .
$$

For two or more motions with non-parallel rotation axes its null space is one-dimensional, so any null vector $v$ gives $V = \mathrm{vec}^{-1}(v)$ proportional to $R_x$.
:::

:::definition[Rotation scale correction]
With $V$ a null vector reshaped to $3 \times 3$, the scale and sign are fixed by the determinant.

$$
R_x = \frac{\operatorname{sign}(\det V)}{|\det V|^{1/3}}\, V .
$$
:::

:::definition[Translation and scale system]
With $R_x$ known, the second block row yields a $3n \times 4$ linear least-squares system. It has full rank as soon as two general motions with non-parallel axes are used.

$$
\begin{pmatrix} I_3 - R_{a_1} & -u_{a_1} \\ \vdots & \vdots \\ I_3 - R_{a_n} & -u_{a_n} \end{pmatrix}
\begin{pmatrix} t_x \\ \lambda \end{pmatrix}
=
\begin{pmatrix} -R_x t_{b_1} \\ \vdots \\ -R_x t_{b_n} \end{pmatrix} .
$$
:::

:::algorithm[SfM hand-eye calibration]
::input[Motions $(R_{b_i}, t_{b_i})$, $i = 1..n$, from the robot; camera rotations $R_{a_i}$ and translation directions $u_{a_i}$ from SfM; at least two motions with non-parallel rotation axes for the full solution.]
::output[Hand-eye transform $(R_x, t_x)$ and scale $\lambda$.]

1. Build the $9n \times 9$ rotation system from $I_9 - R_{a_i} \otimes R_{b_i}$.
2. Compute its right null vector $v$ by SVD (smallest singular value) and reshape to $V$.
3. Scale $V$ by $\operatorname{sign}(\det V)/|\det V|^{1/3}$.
4. Orthogonalise the result to the nearest rotation, since noise makes $V$ non-orthogonal; the result is $R_x$.
5. Build the $3n \times 4$ system from $I_3 - R_{a_i}$, $-u_{a_i}$ and $-R_x t_{b_i}$.
6. Solve it by linear least squares for $(t_x, \lambda)$.
:::

## Singular motions

Motion classes that do not satisfy the sufficient condition of the general case still determine part of $X$. $\alpha$ denotes an unknown height along the normal $n_a$ of the camera plane of motion: $t_x(\alpha) = t_\perp + \alpha\, n_a$.

| Motion set | Recovered | Not recovered |
|---|---|---|
| Two independent pure translations ($R_{b_i} = I$) | $R_x$, $\lambda$ | $t_x$ |
| Three independent pure translations | $R_x$, $\lambda$ (linear, closed form) | $t_x$ |
| Two pure rotations ($t_{b_i} = 0$), non-parallel axes | $R_x$, $t_x/\lambda$ (decoupled); $t_x$ fully if $\lambda$ is known | $\lambda$ from these motions alone |
| One planar motion (non-identity rotation) plus one non-zero pure translation not parallel to the rotation axis | $R_x$, $\lambda$, $t_x(\alpha)$ | $t_x$ along $n_a$ |
| Two planar motions with non-identity rotations about a common axis, with $(I_3 - R_{b_2}) t_{b_1} - (I_3 - R_{b_1}) t_{b_2} \neq 0$ | $R_x$, $\lambda$, $t_x(\alpha)$ | $t_x$ along $n_a$ |
| Translation plus general motion | $R_x$, $\lambda$, $t_x(\alpha)$ | $t_x$ along $n_a$ |
| Rotation plus general motion | $R_x$, $t_x$, $\lambda$ | none |
| Two general motions, non-parallel axes | $R_x$, $t_x$, $\lambda$ | none |

Two independent pure translations determine $R_x$ non-linearly, in two steps: $\lambda \|u_{a_i}\| = \|t_{b_i}\|$ first, then a full-rank $9 \times 9$ system using $R_x(t_{b_1} \times t_{b_2}) = (R_x t_{b_1}) \times (R_x t_{b_2})$. Three independent translations make the problem linear.

# Implementation

The snippet maps to steps 1-6. Row-wise $\mathrm{vec}$ is realised by reading and writing $R_x$ in row-major order. The orthogonalisation in step 4 is implemented here as the SVD polar factor of $V$.

```rust
use nalgebra::{DMatrix, DVector, Matrix3, SMatrix, Vector3};

pub struct Motion { pub ra: Matrix3<f64>, pub ua: Vector3<f64>,
                    pub rb: Matrix3<f64>, pub tb: Vector3<f64> }

pub fn calibrate(ms: &[Motion]) -> (Matrix3<f64>, Vector3<f64>, f64) {
    let n = ms.len();
    // Steps 1-2: null vector of the 9n x 9 rotation system.
    let mut a = DMatrix::<f64>::zeros(9 * n, 9);
    for (i, m) in ms.iter().enumerate() {
        let blk = SMatrix::<f64, 9, 9>::identity() - m.ra.kronecker(&m.rb);
        a.view_mut((9 * i, 0), (9, 9)).copy_from(&blk);
    }
    let vt = a.svd(false, true).v_t.unwrap();      // singular values sorted descending
    let v = Matrix3::from_row_slice(vt.row(8).transpose().as_slice());
    // Step 3: scale and sign from the determinant.
    let d = v.determinant();
    let v = v * (d.signum() / d.abs().cbrt());
    // Step 4: nearest orthogonal matrix (SVD polar factor).
    let s = v.svd(true, true);
    let rx = s.u.unwrap() * s.v_t.unwrap();
    // Steps 5-6: 3n x 4 least squares for (t_x, lambda).
    let mut c = DMatrix::<f64>::zeros(3 * n, 4);
    let mut b = DVector::<f64>::zeros(3 * n);
    for (i, m) in ms.iter().enumerate() {
        c.view_mut((3 * i, 0), (3, 3)).copy_from(&(Matrix3::identity() - m.ra));
        c.view_mut((3 * i, 3), (3, 1)).copy_from(&(-m.ua));
        b.rows_mut(3 * i, 3).copy_from(&(-(rx * m.tb)));
    }
    let x = c.svd(true, true).solve(&b, 1e-12).unwrap();
    (rx, Vector3::new(x[0], x[1], x[2]), x[3])
}
```

# Remarks

- Linearity applies to the rotation null-space problem and to the translation-and-scale least squares. The determinant scaling and the orthogonalisation of the rotation are outside the linear solve, and the two-pure-translation case is non-linear.
- The camera must be calibrated for Euclidean SfM, the end-effector motions must be known, and all motions share one scale $\lambda$, which requires one consistent reconstruction over the whole sequence. With the SfM engine used, points must be tracked from the first to the last image of the trajectory; long trajectories make this restrictive.
- A single pure-rotation block $I_9 - R_{a_i} \otimes R_{b_i}$ has rank 6 when the rotation angle is not a multiple of $\pi$. Two pure rotations with parallel axes do not determine the solution. The null space is exactly one-dimensional only for noise-free data.
- Simulations (two motions, noise up to 20 %, motions up to 1 m and 180 degrees, then 2 cm and 10 degrees) evaluate the pose-based variant of the linear method, not the SfM variant. In these simulations the axis-angle method of Tsai and Lenz and the linear method give the highest rotation accuracy; for translation they are accurate at low noise and less accurate than the dual-quaternion and non-linear methods at higher noise. The linear method degrades less with small motions than the compared methods.
- The SfM variant is evaluated only in two real-data experiments, against a reference hand-eye estimate: the mean of 100 estimates, each from 11 of 33 recorded calibration-grid positions (a RANSAC-style procedure). Errors are rotation as quaternion distance and translation as relative error. All figures below are the authors' own results.

| Method | Experiment 1 (rotation, translation) | Experiment 2 (rotation, translation) |
|---|---|---|
| Axis/angle (Tsai and Lenz) | $1.10\cdot10^{-5}$, 0.018 | $2.7\cdot10^{-5}$, 0.18 |
| Dual quaternion (Daniilidis and Bayro-Corrochano, 1996) | $1.61\cdot10^{-5}$, 0.096 | $2.8\cdot10^{-5}$, 0.22 |
| Non-linear minimisation (Horaud and Dornaika) | $9.77\cdot10^{-5}$, 0.149 | 1.82, 1.01 |
| Linear, pose-based | $0.06\cdot10^{-5}$, 0.023 | $2.3\cdot10^{-5}$, 0.17 |
| Linear, SfM (self-calibration) | $1.99\cdot10^{-5}$, 0.322 | $2.8\cdot10^{-4}$, 0.20 |

- The SfM variant gives a rotation error of the same order as the pose-based methods in Experiment 1 and a larger translation error (0.322 against 0.018 to 0.149 for the four pose-based methods). The non-linear minimisation behaves poorly in Experiment 2, which has four positions.
- Choosing between this method and the non-linear fit of Horaud and Dornaika: see [When to choose Horaud-Dornaika over Andreff](/atlas/horaud-dornaika-handeye#when-to-choose-horaud-dornaika-over-andreff).

# References

1. N. Andreff, R. Horaud, B. Espiau. *Robot hand-eye calibration using structure-from-motion.* The International Journal of Robotics Research 20(3), 2001. [doi](https://doi.org/10.1177/02783640122067372)
2. R. Y. Tsai and R. K. Lenz. *A new technique for fully autonomous and efficient 3D robotics hand/eye calibration.* IEEE Transactions on Robotics and Automation 5(3):345–358, 1989. [pdf](https://kmlee.gatech.edu/me6406/handeye.pdf)
