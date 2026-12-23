---
title: "Tsai-Lenz Hand-Eye Calibration"
date: 2026-04-20
summary: "Recover the constant rigid transform from a rigidly mounted camera to the robot gripper (camera-to-gripper) by solving the AX=XB equation in two stages — modified Rodrigues rotation, then translation."
tags: ["linear-algebra"]
domain: calibration
tasks: [hand-eye-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
quality: canonical
prerequisites: [hand-eye-calibration]

failureModes: []
relations:
  - type: alternative_formulation_of
    target: daniilidis-dual-quaternion-handeye
    confidence: high
    caution: "Daniilidis's dual-quaternion solver estimates rotation and translation simultaneously."
  - type: compared_with
    target: horaud-dornaika-handeye
    confidence: medium
    caution: "Horaud and Dornaika's own simulation and 3-data-set comparison; their non-linear method was not always better in rotation on real data."
sources:
  primary: tsai1989-handeye
  references:
    - shiu1989-calibration
    - tsai1987-versatile
  notes: |
    Page tracks Tsai & Lenz 1989 §II.B and §II.D (lemmas). Rotation parametrised by the
    modified Rodrigues vector P_r = 2 sin(θ/2) n (Eq. 9), with recovery
    R = (1 - |P_r|²/2) I + ½(P_r P_r^T + α [P_r]_×), α = √(4 - |P_r|²)
    (Eq. 10). Two-stage solver: (a) rotation — Lemma VI gives
    [P_g_ij + P_c_ij]_× P_cg' = P_c_ij - P_g_ij (Eq. 12); recover
    P_cg = 2 P_cg' / √(1 + |P_cg'|²) (Eq. 14). (b) translation —
    Lemma VIII gives (R_g_ij - I) T_cg = R_cg T_c_ij - T_g_ij (Eq. 15).
    Uniqueness: rotation axes of station pairs must be non-collinear
    (Lemmas X, XI). Special case: when P_g_ij + P_c_ij is collinear
    across pairs, θ_Rcg = π and the axis is taken as P_g_ij + P_c_ij.
---

# Goal

Given $N \geq 3$ stations at which a robot pauses with a rigidly mounted camera and observes a fixed calibration target, compute the constant homogeneous transform $H_{cg} \in SE(3)$ from the camera frame $C$ to the gripper frame $G$. The inputs at each station $i$ are the gripper-to-base pose $H_{g_i}$ from robot kinematics and the target-to-camera pose $H_{c_i}$ from extrinsic camera calibration. The algorithm reduces the problem to the homogeneous matrix equation $A X = X B$ on station-pair motions, splits it into a rotation block and a translation block, and solves each by linear least squares.

# Algorithm

Let $H = \begin{bmatrix} R & T \\ 0 & 1 \end{bmatrix} \in SE(3)$ denote a homogeneous transform with rotation $R \in SO(3)$ and translation $T \in \mathbb{R}^3$. Write $[v]_\times$ for the skew-symmetric matrix associated with $v \in \mathbb{R}^3$, so that $[v]_\times w = v \times w$.

For station $i \in \{1, \ldots, N\}$:

- $H_{g_i} = \begin{bmatrix} R_{g_i} & T_{g_i} \\ 0 & 1 \end{bmatrix}$ — gripper-to-base, from robot encoders.
- $H_{c_i} = \begin{bmatrix} R_{c_i} & T_{c_i} \\ 0 & 1 \end{bmatrix}$ — target-to-camera, from extrinsic calibration of the image taken at station $i$.
- $H_{cg} = \begin{bmatrix} R_{cg} & T_{cg} \\ 0 & 1 \end{bmatrix}$ — camera-to-gripper, the unknown.

For each pair $(i, j)$ define the inter-station gripper motion $H_{g_{ij}} = H_{g_j}^{-1} H_{g_i}$ and the inter-station camera motion $H_{c_{ij}} = H_{c_j} H_{c_i}^{-1}$ (the inverse positions reflect the directions of $H_{g}$ and $H_{c}$). Closing the loop $G_i \to C_i \to C_j \to G_j$ yields the underlying constraint

$$
H_{g_{ij}} \, H_{cg} \;=\; H_{cg} \, H_{c_{ij}},
$$

which decomposes into

$$
R_{g_{ij}} R_{cg} = R_{cg} R_{c_{ij}}, \qquad
R_{g_{ij}} T_{cg} + T_{g_{ij}} = R_{cg} T_{c_{ij}} + T_{cg}.
$$

![Closed loop $G_i \to C_i \to C_j \to G_j$ that yields the AX=XB constraint $H_{g_{ij}} H_{cg} = H_{cg} H_{c_{ij}}$.](./images/tsai-lenz-handeye/closed-loop.svg)

:::definition[Modified Rodrigues vector $P_r$]
A 3-vector that encodes a rotation by angle $\theta$ around unit axis $n$, used in place of $R$ to keep the unknown count fixed at three.

$$
P_r = 2 \sin\!\tfrac{\theta}{2}\,n, \qquad 0 \leq \theta \leq \pi.
$$
:::

:::definition[Rotation matrix from $P_r$]
Reconstructs $R \in SO(3)$ from $P_r$ without trigonometric calls.

$$
R = \Bigl(1 - \tfrac{|P_r|^2}{2}\Bigr) I + \tfrac{1}{2}\Bigl(P_r P_r^T + \alpha \, [P_r]_\times\Bigr),
\qquad
\alpha = \sqrt{4 - |P_r|^2}.
$$

Taking the trace and the skew part of this formula gives the inverse, valid for $\theta < \pi$, with $\mathrm{vee}([v]_\times) = v$:

$$
P_r = \frac{\mathrm{vee}(R - R^T)}{\sqrt{1 + \operatorname{tr} R}}.
$$
:::

Write $P_{g_{ij}}$, $P_{c_{ij}}$, $P_{cg}$ for the modified Rodrigues vectors of $R_{g_{ij}}$, $R_{c_{ij}}$, $R_{cg}$. The rotation block of $AX=XB$ admits a linear constraint on an unscaled axis $P_{cg}'$ that is parallel to $P_{cg}$ and grows as $\tan(\theta_{cg}/2)\,n_{cg}$:

:::definition[Rotation constraint]
For each station pair $(i, j)$, $P_{cg}'$ satisfies a linear equation in which only the inter-station Rodrigues vectors appear.

$$
[\,P_{g_{ij}} + P_{c_{ij}}\,]_\times \; P_{cg}' \;=\; P_{c_{ij}} - P_{g_{ij}}.
$$
:::

:::definition[Translation constraint]
Once $R_{cg}$ is known, $T_{cg}$ satisfies one linear equation per station pair.

$$
\bigl(R_{g_{ij}} - I\bigr)\,T_{cg} \;=\; R_{cg} T_{c_{ij}} - T_{g_{ij}}.
$$
:::

The skew matrix $[P_{g_{ij}} + P_{c_{ij}}]_\times$ has rank 2, and so does $R_{g_{ij}} - I$. Each station pair contributes only two independent rows; at least two pairs (i.e. three stations) are required to determine a unique solution.

:::algorithm[Tsai-Lenz hand-eye calibration]
::input[Station observations $\{(H_{g_i}, H_{c_i})\}_{i=1}^{N}$ with $N \geq 3$.]
::output[Camera-to-gripper transform $H_{cg} = \begin{bmatrix} R_{cg} & T_{cg} \\ 0 & 1 \end{bmatrix}$.]

1. Choose $M \geq 2$ station pairs $(i, j)$. Prefer pairs with large rotation angles, kept below $\pi$ because the sign of $P_r$ is ambiguous there, and with pairwise non-parallel axes.
2. For each pair, compute $H_{g_{ij}} = H_{g_j}^{-1} H_{g_i}$ and $H_{c_{ij}} = H_{c_j} H_{c_i}^{-1}$. Convert $R_{g_{ij}}$ and $R_{c_{ij}}$ to modified Rodrigues vectors $P_{g_{ij}}$ and $P_{c_{ij}}$.
3. Stack the rotation constraint over all pairs into a $3M \times 3$ system $A_R\,P_{cg}' = b_R$ and solve by linear least squares.
4. Recover the modified Rodrigues vector and rotation matrix:

   $$
   P_{cg} = \frac{2\,P_{cg}'}{\sqrt{1 + |P_{cg}'|^2}}, \qquad R_{cg} = R(P_{cg}).
   $$
5. Stack the translation constraint over all pairs into a $3M \times 3$ system $A_T\,T_{cg} = b_T$ and solve by linear least squares.
6. Special case: if $P_{g_{ij}} + P_{c_{ij}}$ is collinear across pairs while the $P_{g_{ij}}$ themselves are not collinear across pairs, then $\theta_{cg} = \pi$ and $n_{cg}$ is parallel to $P_{g_{ij}} + P_{c_{ij}}$; assemble $P_{cg} = 2 \sin(\pi/2)\,n_{cg} = 2 n_{cg}$ directly, then proceed to step 5.
:::

![tsai-lenz-handeye pipeline: 7-stage flow from station observations through pair motion computation, modified Rodrigues vector encoding, rotation linear least squares, rotation recovery, translation linear least squares, to the final hand-eye transform.](./images/tsai-lenz-handeye/pipeline.svg)

# Implementation

Two-stage solver in Rust. The same matrix is filled twice — once for the rotation system, once for the translation system — and solved with a least-squares pseudoinverse. The lines map directly to steps 3–5 of the procedure; the $\theta_{cg} = \pi$ branch of step 6 is not included. Each input tuple is $(R_{g_{ij}}, T_{g_{ij}}, R_{c_{ij}}, T_{c_{ij}})$.

```rust
use nalgebra::{DMatrix, DVector, Matrix3, Vector3};

fn skew(v: &Vector3<f64>) -> Matrix3<f64> {
    Matrix3::new(
        0.0,  -v.z,  v.y,
        v.z,   0.0, -v.x,
       -v.y,   v.x,  0.0,
    )
}

// vee(R - R^T) / sqrt(1 + tr R). Precondition: theta < pi; ill-conditioned near pi.
fn rodrigues_of(r: &Matrix3<f64>) -> Vector3<f64> {
    Vector3::new(r[(2,1)] - r[(1,2)],
                 r[(0,2)] - r[(2,0)],
                 r[(1,0)] - r[(0,1)]) / (1.0 + r.trace()).sqrt()
}

fn rot_from_rodrigues(p: &Vector3<f64>) -> Matrix3<f64> {
    let n2 = p.norm_squared();
    let alpha = (4.0 - n2).max(0.0).sqrt();
    (1.0 - 0.5 * n2) * Matrix3::identity()
        + 0.5 * (p * p.transpose() + alpha * skew(p))
}

fn solve_handeye(pairs: &[(Matrix3<f64>, Vector3<f64>,
                          Matrix3<f64>, Vector3<f64>)])
    -> (Matrix3<f64>, Vector3<f64>)
{
    let m = pairs.len();
    let mut a = DMatrix::<f64>::zeros(3 * m, 3);
    let mut b = DVector::<f64>::zeros(3 * m);
    for (k, (rg, _tg, rc, _tc)) in pairs.iter().enumerate() {
        let pg = rodrigues_of(rg);
        let pc = rodrigues_of(rc);
        a.fixed_view_mut::<3, 3>(3 * k, 0).copy_from(&skew(&(pg + pc)));
        b.fixed_rows_mut::<3>(3 * k).copy_from(&(pc - pg));
    }
    let p_prime = a.clone().svd(true, true).solve(&b, 1e-9).unwrap();
    let p_prime = Vector3::new(p_prime[0], p_prime[1], p_prime[2]);
    let p_cg = (2.0 / (1.0 + p_prime.norm_squared()).sqrt()) * p_prime;
    let r_cg = rot_from_rodrigues(&p_cg);

    for (k, (rg, tg, _rc, tc)) in pairs.iter().enumerate() {
        a.fixed_view_mut::<3, 3>(3 * k, 0).copy_from(&(rg - Matrix3::identity()));
        b.fixed_rows_mut::<3>(3 * k).copy_from(&(r_cg * tc - tg));
    }
    let t_cg = a.svd(true, true).solve(&b, 1e-9).unwrap();
    (r_cg, Vector3::new(t_cg[0], t_cg[1], t_cg[2]))
}
```

# Remarks

- Two-stage decoupling makes the rotation independent of the translation but couples the translation error to the rotation error: the residual on $T_{cg}$ inherits any bias in $R_{cg}$ through the $R_{cg} T_{c_{ij}}$ term in step 5.
- Minimum three stations (two motion pairs); uniqueness requires the inter-station rotation axes to be non-collinear across pairs. Pairs with rotation angles close to zero contribute almost no information — both $[P_g + P_c]_\times$ and $R_g - I$ vanish in that limit.
- $P_r$ is defined for $0 \leq \theta \leq \pi$. When the hand-eye rotation angle $\theta_{cg} = \pi$, $P_{cg}' = \tan(\theta_{cg}/2)\,n$ is unbounded and the rotation constraint cannot be used; steps 3–4 are replaced by the explicit branch in step 6.
- Computational cost is dominated by the two $3M \times 3$ least-squares solves and is $O(M)$ in the number of station pairs.
- Translation error is dominated by the camera-to-target distance $|T_{c_i}|$ times the rotation error and by the gripper translation between stations; the paper reports that distances between camera stations are not important. To improve accuracy, keep the target close, keep gripper translation between stations small, maximise inter-station rotation angles and the angle between rotation axes, and use redundant stations (error falls as $1/\sqrt{N}$). The robot's own translational positioning error can also be very large and dominate, so the robot may need precalibration.

## When to choose Tsai-Lenz over Daniilidis

[Daniilidis dual-quaternion hand-eye](/atlas/daniilidis-dual-quaternion-handeye) (1999) solves AX = XB for the rigid hand-eye transform in a single stage by parametrising the rigid motion as a unit dual quaternion and solving an SVD on the resulting linear constraint. Tsai-Lenz solves the same problem in two decoupled stages — modified Rodrigues for rotation, then linear least squares for translation.

| | Tsai-Lenz (1989) | Daniilidis (1999) |
|---|---|---|
| Stages | two (rotation, then translation) | one (rotation + translation jointly via dual quaternions) |
| Rotation parametrisation | modified Rodrigues vector | dual quaternion (unit norm + perpendicularity constraint) |
| Translation handling | second linear solve, biased by Stage 1 rotation error | solved together with the rotation from the same SVD null space |
| Min stations | 3 (two motion pairs) | 3 (two motion pairs) |
| Singular configurations | hand-eye rotation $\theta_{cg} = \pi$ requires explicit branch handling | no special case for $\theta_{cg} = \pi$; a motion without rotation has no screw axis |
| All rotation axes parallel | not solvable | not solvable: the rank of the system falls from 6 to 5 and one translation parameter stays free |

Editorial judgement, not from the Tsai-Lenz paper: choose Tsai-Lenz when (1) you want a clean two-stage decomposition where rotation and translation can be inspected separately — useful for diagnosing which component is the dominant error source; (2) the implementation simplicity of the modified Rodrigues parametrisation matters more than singularity safety; (3) the hand-eye rotation angle $\theta_{cg}$ is not near $\pi$. Choose Daniilidis when (1) $\theta_{cg}$ can reach $\pi$; (2) more than two motions are available, especially if their rotation axes vary little without being parallel. In Daniilidis's simulations the dual-quaternion solver had lower error than a two-step solver (Chou and Kamel's, not Tsai-Lenz). As the axes became less varied its rotation error did not grow, although its translation error did. With only two motions he reports the same behaviour for both.

## When to choose Tsai-Lenz over Horaud-Dornaika

[Horaud-Dornaika hand-eye](/atlas/horaud-dornaika-handeye) (1995) compares Tsai-Lenz against its own closed-form and non-linear solvers. What Horaud and Dornaika report:

- They apply Tsai-Lenz both to the classical $AX = XB$ and to their $MY = M'YB$ formulation, which uses the perspective matrices directly and needs no intrinsic/extrinsic decomposition.
- In their simulations Tsai-Lenz and their closed-form method behave almost identically; their simultaneous non-linear method is more accurate in all situations, which they attribute to a bias from decoupling rotation and translation.
- On their real data the non-linear method is not uniformly better: in data sets 2 and 3 (classical form) the decoupled methods have the smaller rotation measure, the non-linear one the smaller translation measure (Tables 2-3).
- The formulation comparison rests on two data sets of 7 and 6 positions.
- They state a preference for the non-linear technique.

Notation: this page defines the hand-eye transform $H_{cg}$ from camera to gripper, whereas their $X$ maps the hand frame to the camera frame, the inverse.

# References

1. R. Y. Tsai and R. K. Lenz. *A new technique for fully autonomous and efficient 3D robotics hand/eye calibration.* IEEE Transactions on Robotics and Automation 5(3):345–358, 1989. [pdf](https://kmlee.gatech.edu/me6406/handeye.pdf)
2. Y. C. Shiu and S. Ahmad. *Calibration of wrist-mounted robotic sensors by solving homogeneous transform equations of the form AX=XB.* IEEE Transactions on Robotics and Automation 5(1):16–29, 1989. [doi](https://doi.org/10.1109/70.88014)
3. R. Y. Tsai. *A versatile camera calibration technique for high-accuracy 3D machine vision metrology using off-the-shelf TV cameras and lenses.* IEEE Journal on Robotics and Automation 3(4):323–344, 1987. [pdf](https://cecas.clemson.edu/~stb/ece847/internal/classic_vision_papers/tsai_calibration1987.pdf)
