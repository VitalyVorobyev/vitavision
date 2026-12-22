---
title: "Daniilidis Dual-Quaternion Hand-Eye Calibration"
date: 2026-04-20
summary: "Solve the hand-eye equation AX=XB jointly for rotation and translation by parametrising rigid motions as unit dual quaternions and extracting X from the right null space of a single linear system."
tags: ["linear-algebra"]
domain: calibration
tasks: [hand-eye-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [hand-eye-calibration]
failureModes: []
sources:
  primary: daniilidis1999-hand-eye
  references:
    - tsai1989-handeye
    - shiu1989-calibration
  notes: |
    Page tracks Daniilidis 1999 §3–§6. Rigid motion encoded as unit dual
    quaternion q̂ = q + εq′ with q = (cos θ/2, sin(θ/2) n) and
    q′ = (1/2) t ⊗ q (screw form q̂ = cos(θ̂/2) + sin(θ̂/2) l̂ with
    θ̂ = θ + εd, l̂ = l + εm). Screw congruence: corresponding hand and
    eye motions share (θ, d); the scalar parts of â and b̂ coincide and
    cancel from the constraint â x̂ = x̂ b̂. The screw-axis line
    equations (Eq. 30) stack into the 6×8 system (Eq. 31)
        | a − b   [a+b]_×    0   0_{3×3} |
        | a′ − b′ [a′+b′]_×  a−b [a+b]_× |
    per motion pair. SVD of the stacked ≥6M×8 matrix T yields a
    two-dim null space span{v₇, v₈}; the physical x̂ = λ₁ v₇ + λ₂ v₈
    is fixed by |q|² = 1 and q·q′ = 0 (a quadratic in s = λ₁/λ₂).
    Recover R from q and t = 2 q′ q*.
---

# Goal

Given $N \geq 2$ motion pairs $(A_i, B_i)$ of rigid transforms — $A_i \in SE(3)$ the gripper-to-gripper displacement between two robot stations and $B_i \in SE(3)$ the camera-to-camera displacement observed at the same pair of stations — compute the constant camera-to-gripper transform $X \in SE(3)$ that satisfies $A_i X = X B_i$ for every $i$. Rotation and translation are solved jointly in a single SVD, without the two-stage decoupling used by Tsai-Lenz. Daniilidis assigns the letters the other way round, $A$ to the camera motion and $B$ to the hand motion, so his $X$ is the inverse of the one computed here.

# Algorithm

Write a rigid transform $H = \begin{bmatrix} R & t \\ 0 & 1 \end{bmatrix} \in SE(3)$ with rotation $R \in SO(3)$ and translation $t \in \mathbb{R}^3$. For a vector $v \in \mathbb{R}^3$ let $[v]_\times$ denote the skew-symmetric matrix such that $[v]_\times w = v \times w$. Let $\otimes$ denote the Hamilton product of quaternions.

Every rigid motion admits a **screw decomposition**: there exists an axis line $\ell$ in space, a rotation angle $\theta$ about that axis, and a translation distance $d$ along it (the pitch) such that $H$ is the composition of a rotation by $\theta$ around $\ell$ and a translation by $d$ along $\ell$. The line $\ell$ is specified by a unit direction $n \in S^2$ and its moment $m = p \times n$ for any point $p$ on the line.

:::definition[Unit dual quaternion $\hat q$]
A dual quaternion is a pair $\hat q = q + \varepsilon q'$ of ordinary quaternions, with $\varepsilon^2 = 0$. It is a unit dual quaternion when $|q|^2 = 1$ and $q \cdot q' = 0$. Rigid motions are in one-to-one correspondence with unit dual quaternions up to sign.

$$
q = \cos\tfrac{\theta}{2} + \sin\tfrac{\theta}{2}\,n, \qquad
q' = \tfrac{1}{2}\,t \otimes q,
$$

where $t = (0, t_x, t_y, t_z)$ is the translation as a pure quaternion.
:::

:::definition[Screw form]
A compact equivalent representation in which the dual angle $\hat\theta$ and dual axis $\hat\ell$ are dual-number extensions of the real angle and axis.

$$
\hat q = \cos\tfrac{\hat\theta}{2} + \sin\tfrac{\hat\theta}{2}\,\hat\ell,
\qquad
\hat\theta = \theta + \varepsilon d, \qquad
\hat\ell = n + \varepsilon m.
$$
:::

Write $\hat a$, $\hat b$, $\hat x$ for the unit dual quaternions of $A$, $B$, $X$. The hand-eye equation $A X = X B$ lifts to

$$
\hat a\,\hat x \;=\; \hat x\,\hat b.
$$

:::definition[Screw congruence]
Corresponding hand and eye motions share the same screw angle and pitch; $X$ rotates the eye screw axis into the hand screw axis and offsets its moment.

$$
\theta_a = \theta_b, \qquad d_a = d_b.
$$
:::

The scalar parts of $\hat a$ and $\hat b$ coincide because they encode $\cos(\hat\theta/2)$. If $\theta \neq 0$, the common factor $\sin(\hat\theta/2)$ divides out of the vector parts and only the screw-axis lines remain. Let $\mathbf a$ and $\mathbf a'$ be the direction and moment of the screw axis of $A$, and $\mathbf b$, $\mathbf b'$ those of $B$. For a motion with rotation angle $\theta$, unit axis $\mathbf a$ and translation $t$, the moment is $\mathbf a' = \tfrac{1}{2}\bigl(t \times \mathbf a + \cot\tfrac{\theta}{2}\;\mathbf a \times (t \times \mathbf a)\bigr)$. Then $(0, \mathbf a + \varepsilon \mathbf a')\,\hat x = \hat x\,(0, \mathbf b + \varepsilon \mathbf b')$, and the rotation angle and pitch play no further part. Split $q = (q_0, \mathbf q)$ and $q' = (q'_0, \mathbf q')$. The scalar equations are redundant, and the vector parts yield six scalar equations per motion pair, linear in the eight unknowns $(q_0, \mathbf q, q_0', \mathbf q')$.

:::definition[Hand-eye constraint matrix]
For each motion pair $(A_i, B_i)$, the 6 × 8 matrix below annihilates the unknown dual quaternion of $X$.

$$
S_i \;=\;
\begin{bmatrix}
\mathbf a_i - \mathbf b_i & [\mathbf a_i + \mathbf b_i]_\times & \mathbf 0 & 0_{3 \times 3} \\
\mathbf a'_i - \mathbf b'_i & [\mathbf a'_i + \mathbf b'_i]_\times & \mathbf a_i - \mathbf b_i & [\mathbf a_i + \mathbf b_i]_\times
\end{bmatrix}.
$$

$$
S_i \begin{pmatrix} q_0 \\ \mathbf q \\ q'_0 \\ \mathbf q' \end{pmatrix} = \mathbf 0_6.
$$
:::

Stacking $M$ motion pairs gives a $6M \times 8$ system $T = [S_1^\top \ldots S_M^\top]^\top$ with $T\,\hat x = 0$. Without noise each pair contributes a block of rank 4, since two of its six equations are redundant; two pairs with non-parallel screw axes raise the rank of $T$ to its maximum of 6 and leave a two-dimensional null space. The two vectors $v_7, v_8$ spanning that null space are the right singular vectors of $T$ associated with the two zero singular values.

The physical solution is a linear combination $\hat x = \lambda_1 v_7 + \lambda_2 v_8$ subject to the two dual-quaternion unit constraints:

$$
|q|^2 = 1, \qquad q \cdot q' = 0.
$$

Split each $v_k$ into its $q$-half $u_k \in \mathbb{R}^4$ (rows 1–4) and its $q'$-half $w_k \in \mathbb{R}^4$ (rows 5–8). The second constraint is quadratic in $s = \lambda_1 / \lambda_2$:

$$
(u_1 \cdot w_1)\,s^2 + (u_1 \cdot w_2 + u_2 \cdot w_1)\,s + (u_2 \cdot w_2) = 0.
$$

This assumes $u_1 \cdot w_1 \neq 0$, so that $\lambda_2 \neq 0$. Of its two real roots, pick the one that maximises $s^2\,|u_1|^2 + 2s\,u_1 \cdot u_2 + |u_2|^2$; the reciprocal square root of that value fixes $\lambda_2$, and $\lambda_1 = s\,\lambda_2$ follows.

:::algorithm[Daniilidis dual-quaternion hand-eye]
::input[Motion pairs $\{(A_i, B_i)\}_{i=1}^{M}$ with $M \geq 2$ and non-parallel screw axes across pairs.]
::output[Camera-to-gripper transform $X = \begin{bmatrix} R_X & t_X \\ 0 & 1 \end{bmatrix}$.]

1. Convert each $A_i$, $B_i$ to its unit dual quaternion $\hat a_i$, $\hat b_i$, check that the two scalar parts are equal, and extract the direction and moment of each screw axis.
2. Assemble $S_i$ from the axis directions $\mathbf a_i, \mathbf b_i$ and moments $\mathbf a'_i, \mathbf b'_i$ and stack into $T \in \mathbb{R}^{6M \times 8}$.
3. Compute the SVD $T = U \Sigma V^\top$; check that only two singular values are close to zero and take $v_7, v_8$ as the last two columns of $V$.
4. Split each $v_k$ into $u_k, w_k \in \mathbb{R}^4$. Solve the quadratic $(u_1 \cdot w_1) s^2 + (u_1 \cdot w_2 + u_2 \cdot w_1) s + (u_2 \cdot w_2) = 0$ for $s$.
5. Choose the root maximising $s^2 |u_1|^2 + 2 s\,u_1 \cdot u_2 + |u_2|^2$; set $\lambda_2 = (s^2 |u_1|^2 + 2 s\,u_1 \cdot u_2 + |u_2|^2)^{-1/2}$, $\lambda_1 = s\,\lambda_2$.
6. Assemble $q = \lambda_1 u_1 + \lambda_2 u_2$ and $q' = \lambda_1 w_1 + \lambda_2 w_2$; recover $R_X = R(q)$ and $t_X = 2\,(q' \otimes q^*)_{\text{vec}}$.
:::

![daniilidis-dual-quaternion-handeye pipeline: 7-stage flow from motion pairs through unit dual quaternion conversion, stacking into the 6M×8 system T, SVD null-space extraction, quadratic root selection, and dual-quaternion assembly to the final hand-eye transform.](./images/daniilidis-dual-quaternion-handeye/pipeline.svg)

# Implementation

The per-pair block $S_i$ of Eq. 31 in Rust. A stacked $T \in \mathbb{R}^{6M \times 8}$ is filled by calling `fill_block` for every motion pair, with the axis directions `a`, `b` and moments `ap`, `bp`.

```rust
use nalgebra::{DMatrix, Matrix3, Vector3};

fn skew(v: &Vector3<f64>) -> Matrix3<f64> {
    Matrix3::new(0.0, -v.z,  v.y,
                 v.z,  0.0, -v.x,
                -v.y,  v.x,  0.0)
}

fn fill_block(t_mat: &mut DMatrix<f64>, k: usize,
              a: Vector3<f64>, ap: Vector3<f64>,
              b: Vector3<f64>, bp: Vector3<f64>)
{
    let (d, dp) = (a - b, ap - bp);
    let (sx, spx) = (skew(&(a + b)), skew(&(ap + bp)));
    t_mat.fixed_view_mut::<3, 1>(6 * k,     0).copy_from(&d);
    t_mat.fixed_view_mut::<3, 3>(6 * k,     1).copy_from(&sx);
    t_mat.fixed_view_mut::<3, 1>(6 * k + 3, 0).copy_from(&dp);
    t_mat.fixed_view_mut::<3, 3>(6 * k + 3, 1).copy_from(&spx);
    t_mat.fixed_view_mut::<3, 1>(6 * k + 3, 4).copy_from(&d);
    t_mat.fixed_view_mut::<3, 3>(6 * k + 3, 5).copy_from(&sx);
}
```

Null-space resolution after $V = \mathrm{svd}(T).V$. Let $v_7, v_8$ be the right singular vectors at the two smallest singular values; split each into an upper $q$-half and lower $q'$-half of length 4.

```rust
use nalgebra::{SVector, Vector4};

fn resolve(v7: &SVector<f64, 8>, v8: &SVector<f64, 8>)
    -> (Vector4<f64>, Vector4<f64>)
{
    let uq:  Vector4<f64> = v7.fixed_rows::<4>(0).into_owned();
    let uqp: Vector4<f64> = v7.fixed_rows::<4>(4).into_owned();
    let wq:  Vector4<f64> = v8.fixed_rows::<4>(0).into_owned();
    let wqp: Vector4<f64> = v8.fixed_rows::<4>(4).into_owned();

    let (a, b, c) = (uq.dot(&uqp),
                     uq.dot(&wqp) + wq.dot(&uqp),
                     wq.dot(&wqp));
    let disc = (b * b - 4.0 * a * c).max(0.0).sqrt();
    let norm = |s: f64| s * s * uq.dot(&uq)
                        + 2.0 * s * uq.dot(&wq)
                        + wq.dot(&wq);
    let s = [(-b + disc) / (2.0 * a), (-b - disc) / (2.0 * a)]
        .into_iter()
        .max_by(|x, y| norm(*x).partial_cmp(&norm(*y)).unwrap())
        .unwrap();
    let lam2 = norm(s).sqrt().recip();
    let lam1 = s * lam2;
    (lam1 * uq + lam2 * wq, lam1 * uqp + lam2 * wqp)
}
```

The rigid transform is then $R_X = R(q)$ and $t_X = 2\,(q' \otimes q^*)_{\text{vec}}$ by standard quaternion-to-matrix and quaternion multiplication.

# Remarks

- Joint rotation-and-translation solution avoids the error propagation of two-stage decoupled solvers: any bias in the rotation estimate of Tsai-Lenz feeds directly into the translation residual through the $R_X T_{c_{ij}}$ term, while here rotation and translation are co-estimated from the same null space.
- Minimum two motion pairs; uniqueness requires the screw axes of the two (or more) pairs to be non-parallel. Degenerates when all screw axes are mutually parallel, as in planar motion: the rank of $T$ falls to 5 and the unit constraints no longer fix the solution. A motion without rotation has no screw axis and must be excluded.
- Computational cost is dominated by one SVD of a $6M \times 8$ matrix, $O(M)$ in the number of motion pairs.
- Without noise, one of the two roots makes the expression maximised in step 5 vanish: it belongs to the kernel vector $(0, q)$, which is not a rigid motion. Taking the root with the larger value of that expression avoids it.
- Unit dual quaternions are a double cover of $SE(3)$: $\hat x$ and $-\hat x$ represent the same rigid transform. The solver returns whichever sign the SVD produces; downstream code should canonicalise by requiring $q_0 \geq 0$.
- Compared with Tsai-Lenz: see [When to choose Tsai-Lenz over Daniilidis](/atlas/tsai-lenz-handeye#when-to-choose-tsai-lenz-over-daniilidis) on the Tsai-Lenz page, which hosts the comparison per the older-paper-hosts rule.

# References

1. K. Daniilidis. *Hand-Eye Calibration Using Dual Quaternions.* International Journal of Robotics Research 18(3):286–298, 1999. [doi](https://doi.org/10.1177/02783649922066213)
2. R. Y. Tsai and R. K. Lenz. *A new technique for fully autonomous and efficient 3D robotics hand/eye calibration.* IEEE Transactions on Robotics and Automation 5(3):345–358, 1989. [pdf](https://kmlee.gatech.edu/me6406/handeye.pdf)
3. Y. C. Shiu and S. Ahmad. *Calibration of wrist-mounted robotic sensors by solving homogeneous transform equations of the form AX=XB.* IEEE Transactions on Robotics and Automation 5(1):16–29, 1989. [doi](https://doi.org/10.1109/70.88014)
