---
title: "Dornaika-Horaud Simultaneous Robot-World and Hand-Eye Calibration"
date: 2026-12-13
summary: "Solve AX = ZB for the hand-eye transform X and the robot-world transform Z together, either in closed form with unit quaternions (two rotations from one 4x4 eigenproblem, then linear translations) or by non-linear constrained minimisation."
tags: ["linear-algebra", "optimization"]
domain: calibration
tasks: [hand-eye-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pose-estimation, hand-eye-calibration]
failureModes: []
sources:
  primary: dornaika1998-robot-world
  references:
    - zhuang1994-axyb
    - tsai1989-handeye
    - strobl2006-optimal
  notes: |
    Page tracks Dornaika & Horaud 1998 §II-§VI. Problem AX = ZB (Eq. 1) split into
    R_A R_X = R_Z R_B and R_A t_X + t_A = R_Z t_B + t_Z (Eq. 2, 3). Closed form:
    q_A * q_X = q_Z * q_B (Eq. 4), S_i = [[I, C_i],[C_i^T, I]] (Eq. 9), C = sum C_i,
    C^T C q_Z = (l - n)^2 q_Z (Eq. 15), l = n +/- sqrt(alpha_i) smallest positive.
    Non-linear: 24 parameters, weights mu = (1, 1, 1e6, 1e6), Levenberg-Marquardt.
    Sufficient condition: two motions with distinct rotation axes. Real-data results
    from Tables I and II.
---

# Goal

Given $n$ robot stations, each supplying a camera pose $A_i$ relative to a fixed calibration object and a gripper pose $B_i$ from the manipulator's kinematics, recover two constant rigid transforms at once: the hand-eye transform $X$ and the robot-world transform $Z$, which satisfy the homogeneous matrix equation $A_i X = Z B_i$ at every station. Unlike an $AX = XB$ hand-eye method such as [Tsai-Lenz](/atlas/tsai-lenz-handeye) or [Daniilidis](/atlas/daniilidis-dual-quaternion-handeye), which solves for $X$ alone from the robot's motions and the resulting sensor motions, so that the robot-world transform never enters, both $X$ and $Z$ are unknowns here. The paper gives two solutions: a closed-form method that obtains both rotations together from unit quaternions, and a non-linear method that estimates rotations and translations together.

# Algorithm

Each transform is a $4 \times 4$ homogeneous matrix with rotation block $R$ and translation block $t$. The problem has two configurations: a camera mounted on the gripper observing a calibration pattern whose frame is the world frame, or a tool mounted on the gripper observed by a fixed camera, where the world frame is the camera frame.

Symbols:

- $A_i = (R_{A_i}, t_{A_i})$: obtained by calibrating the camera against the fixed calibration object and its associated frame (the calibration frame). The paper does not state its direction in words; Eq. 1 and Fig. 1 (arrow from the camera to the world frame) imply that $A_i$ takes camera coordinates to calibration-frame coordinates, i.e. it is the camera's pose in the calibration frame.
- $B_i = (R_{B_i}, t_{B_i})$: computed from the manipulator's kinematics, with the kinematic parameters supposed known; Fig. 1 draws it from the hand to the robot base, so $B_i$ takes gripper coordinates to base coordinates (the gripper's pose in the base frame).
- $X = (R_X, t_X)$: hand-eye transform, gripper to camera.
- $Z = (R_Z, t_Z)$: robot-world transform. The paper names it two ways: "from world frame to robot base frame" (Abstract and the opening of §I) and "the robot-to-world rigid transformation" (§I). The equations settle it: Eq. 1 is written with column-vector homogeneous matrices, and Fig. 1 draws $X$ from the hand to the camera, $A$ from the camera to the world frame, $B$ from the hand to the robot base and $Z$ from the base to the world frame. $A_i X$ and $Z B_i$ then both take gripper coordinates to world coordinates, which holds only if $Z$ takes robot-base coordinates to world coordinates (the pose of the base in the world frame). This page uses $Z$ in that direction throughout.
- $q_A, q_B, q_X, q_Z$: unit quaternions of the rotations; $n$: number of stations.

:::definition[Rotation and translation equations]
The matrix equation $A X = Z B$ splits into a rotation part and a translation part. The translation part is linear in $t_X, t_Z$ once $R_Z$ is known.

$$
R_A R_X = R_Z R_B, \qquad R_A t_X + t_A = R_Z t_B + t_Z.
$$
:::

For unit quaternions the rotation part reads $q_A * q_X = q_Z * q_B$. Writing the quaternion products as $q_{A_i} * q_X = Q(q_{A_i})\, q_X$ and $q_Z * q_{B_i} = W(q_{B_i})\, q_Z$ with $4 \times 4$ matrices $Q(\cdot)$ and $W(\cdot)$, both orthogonal for unit quaternions, gives a squared error that is a quadratic form in the stacked vector $v = [q_X^T, q_Z^T]^T$.

:::definition[Closed-form rotation cost]
With $C_i = -Q(q_{A_i})^T W(q_{B_i})$ (an orthogonal matrix) and $C = \sum_i C_i$:

$$
\sum_i \bigl\| Q(q_{A_i})\, q_X - W(q_{B_i})\, q_Z \bigr\|^2 = v^T S\, v, \qquad
S = \begin{bmatrix} n I & C \\ C^T & n I \end{bmatrix}.
$$
:::

Minimising $v^T S v$ subject to $\|q_X\| = \|q_Z\| = 1$ with two Lagrange multipliers $l_1, l_2$ gives $(n - l_1) q_X + C q_Z = 0$ and $(n - l_2) q_Z + C^T q_X = 0$. Hence $q_X = C q_Z / (l_1 - n)$ and

$$
C^T C\, q_Z = (l_1 - n)(l_2 - n)\, q_Z ,
$$

so $q_Z$ is an eigenvector of the symmetric positive semi-definite $4 \times 4$ matrix $C^T C$, with four real positive eigenvalues $\alpha_i$ and eigenvectors $e_i$. The error at the stationary point is $l_1 + l_2$. The unit-norm condition on $q_X$ forces $l_1 = l_2 = l$ with $(l - n)^2 = \alpha_i$, that is $l = n \pm \sqrt{\alpha_i}$. The minimiser corresponds to the $\alpha_i$ and sign for which $l$ is the smallest positive value. Because $C$ is a sum of $n$ orthogonal matrices, $\sqrt{\alpha_i} \le n$, so this is always $l = n - \sqrt{\alpha_{\max}}$ with $q_Z$ the eigenvector of the largest eigenvalue; for noise-free data $l = 0$ (zero error), so 'positive' must be read as non-negative. The method assumes $C$ has full rank, which the paper describes as true in general; rank-deficient configurations are described as very rare in practice.

:::definition[Special configuration]
If a measured quaternion $q_A$ has $a_0 = 0$ (purely imaginary), then $[0, a^T]^T$ and $[0, -a^T]^T$ describe the same rotation. This yields two candidate matrices

$$
S_i^{+} = \begin{bmatrix} I & C_i \\ C_i^T & I \end{bmatrix}, \qquad
S_i^{-} = \begin{bmatrix} I & -C_i \\ -C_i^T & I \end{bmatrix},
$$

and so two distinct solutions; the one with the smallest minimum is kept. The rank of $S_i$ is unaffected.
:::

The closed-form method needs no case split when $z_0 = 0$. The baseline linear method of Zhuang et al., as this paper describes it (eliminating $x_0$ and solving a $3 \times 6$ linear system per measurement for the vector parts of $q_X$ and $q_Z$, then recovering the quaternions from their unit-norm constraints), requires $a_0 \neq 0$ and $z_0 \neq 0$ and fails when either vanishes.

:::definition[Non-linear cost]
All unknowns are estimated together: 24 parameters (two rotation matrices, 18; two translation vectors, 6). The cost is

$$
\begin{aligned}
f(R_X, R_Z, t_X, t_Z) ={}& \mu_1 \sum_i \| R_{A_i} R_X - R_Z R_{B_i} \|^2
 + \mu_2 \sum_i \| R_{A_i} t_X + t_{A_i} - R_Z t_{B_i} - t_Z \|^2 \\
 &+ \mu_3 \| R_X R_X^T - I \|^2 + \mu_4 \| R_Z R_Z^T - I \|^2 ,
\end{aligned}
$$

where the last two terms are penalties that force $R_X$ and $R_Z$ to be rotations. This is a non-linear least-squares problem $\min_x \tfrac12 \sum_j \Phi_j(x)^2$ over $x \in \mathbb{R}^{24}$.
:::

:::algorithm[Closed-form AX = ZB solution, with optional non-linear refinement]
::input[Station pairs $\{(A_i, B_i)\}_{i=1}^{n}$.]
::output[Hand-eye transform $X = (R_X, t_X)$ and robot-world transform $Z = (R_Z, t_Z)$.]

1. Convert $R_{A_i}$ and $R_{B_i}$ to unit quaternions and form $C_i = -Q(q_{A_i})^T W(q_{B_i})$; sum to $C$.
2. Compute the eigenvalues $\alpha_i$ and eigenvectors $e_i$ of $C^T C$.
3. Among $l = n \pm \sqrt{\alpha_i}$ choose the smallest non-negative $l$ (always $l = n - \sqrt{\alpha_{\max}}$); set $q_Z = e_i$ for its eigenvalue and $q_X = C q_Z / (l - n)$.
4. If some $a_0 = 0$, form both $S_i^{\pm}$ choices and keep the solution with the smaller minimum.
5. Convert $q_X, q_Z$ to $R_X, R_Z$.
6. Solve the linear least-squares system stacking $R_{A_i} t_X - t_Z = R_Z t_{B_i} - t_{A_i}$ over all $i$ for $(t_X, t_Z)$.
7. Optionally, refine all 24 parameters by Levenberg-Marquardt on $f$, initialised from this solution, with $\mu_1 = \mu_2 = 1$ and $\mu_3 = \mu_4 = 10^6$ (the values used in all the paper's experiments).
:::

The paper states that the closed-form and non-linear methods yield a unique solution provided the robot performs two motions with distinct rotation axes. This is a sufficient condition as stated; the paper gives no necessary condition.

# Implementation

The eigen-selection step (steps 2-3) in Rust, given $C$; it assumes $C$ has full rank, so every $\alpha_i > 0$. Because $\sqrt{\alpha_i} \le n$, the paper's smallest admissible $l$ is always $n - \sqrt{\alpha_{\max}}$, which is $0$ for noise-free data:

```rust
use nalgebra::{Matrix4, SymmetricEigen, Vector4};

fn closed_form_quaternions(c: &Matrix4<f64>) -> (Vector4<f64>, Vector4<f64>) {
    let eig = SymmetricEigen::new(c.transpose() * c);
    // C is a sum of n orthogonal matrices, so sqrt(alpha_i) <= n and the smallest
    // admissible l = n - sqrt(alpha) is reached at the largest alpha
    // (l = 0 for noise-free data, which a strict l > 0 test would reject).
    let (i, alpha) = eig.eigenvalues.iter().copied().enumerate()
        .max_by(|a, b| a.1.total_cmp(&b.1))
        .expect("four eigenvalues");
    let d = -alpha.sqrt(); // l - n = -sqrt(alpha_max) < 0 when C has full rank
    let q_z = eig.eigenvectors.column(i).into_owned();
    let q_x = (c * q_z) / d; // q_X = C q_Z / (l - n)
    (q_x, q_z)
}
```

# Remarks

- The closed-form step is a single eigen-decomposition of a $4 \times 4$ symmetric matrix and a selection rule; no iteration is used. The paper does not discuss the conditioning of $C$ beyond the full-rank assumption.
- Rotations are solved first and translations second, so rotation errors propagate into the translation estimate; the paper lists this as a drawback of the linear and closed-form methods that the non-linear method avoids. Closed-form and linear solutions also give no characterisation of solution quality, unlike non-linear minimisation.
- The paper initialises the non-linear method from the linear or closed-form solution. The paper does not state whether arbitrary initialisation works, and does not analyse the effect of the penalty-to-data weight ratio ($10^6$ versus $1$).
- Simulation (500 trials per setting, $\|t_X\| = 229$ mm, $\|t_Z\| = 768$ mm, noise 1% to 6%) shows errors growing with noise and broadly falling as the number of positions goes from 3 to 8. One of the simulation figures that the text describes as comparing all three methods plots only the linear and non-linear curves, and the same holds for the figure varying the number of positions; the closed-form method appears only in the Gaussian-noise figure at three positions.
- Real-data results (camera calibrated by the Faugeras-Toscani method; $E_R$ and $E_t$ as defined in the paper):

| Data set | Method | $E_R$ | $E_t$ |
|---|---|---|---|
| 17 positions, PPPRRR robot | Linear | 0.00031 | 0.00068 |
| 17 positions | Closed-form | 0.00026 | 0.00075 |
| 17 positions | Non-linear | 0.00071 | 0.00021 |
| 7 positions, RRRRRR robot | Linear | 0.12174 | 0.00738 |
| 7 positions | Closed-form | 0.00068 | 0.00515 |
| 7 positions | Non-linear | 0.00109 | 0.00451 |

- In both tables the non-linear method has the smallest translation error $E_t$ and a larger rotation error $E_R$ than the closed-form method. The paper attributes the non-linear method's slightly larger rotation errors to an imperfectly calibrated robot kinematic chain (errors in the robot's translation parameters that the simulated noise models do not represent) and concludes that the non-linear method is the most accurate, while noting that the real data do not show the closed-form method outperforming the linear one (the linear method has the smaller $E_t$ on the 17-position set).
- Scope: kinematic parameters must be known; the paper reports that kinematic errors degrade real-data results.

## When to choose Dornaika-Horaud over Strobl-Hirzinger

[Strobl-Hirzinger](/atlas/strobl-hirzinger-handeye) (2006) solves the same $AX = ZB$ problem by a non-linear fit of another cost: the rotation angle and translation distance between measured and predicted robot poses, with their relative weight re-estimated from the residuals. Choose the method of this page when a closed-form solution without iteration or starting value is needed, or when fixed weights are acceptable. Choose Strobl-Hirzinger when the robot pose is the dominant error, the errors are independent between stations and an iterative fit is acceptable.

Strobl and Hirzinger compare their fit with the Frobenius-norm fit of this page, in their own simulation and on one real data set. They also run a linear $AX = ZB$ method, but cite no source for it, so it cannot be identified with the closed form of this page. Simulation values are standard deviations of the parameter errors, read from their plots, with the weighting of the Frobenius-norm fit varied and taken near its best.

- With independent pose errors in simulation, the translation error of the hand-eye transform is about 0.24 mm for this fit against 0.22 mm for theirs; the rotation errors are about equal.
- With independent motion errors, this fit is slightly better: about 0.42 against 0.45 mm and $0.051^\circ$ against $0.056^\circ$. Methods for $AX = XB$ were better than both for the hand-eye transform.
- On real data calibrated from 10 stations and evaluated at 27 others, the residuals are $0.213^\circ$ and 1.388 mm for this fit against $0.210^\circ$ and 1.343 mm for theirs; the paper does not state the weighting of this fit there. These are prediction residuals of the robot pose, which their method minimises, not errors against a ground truth.

# References

1. F. Dornaika and R. Horaud. *Simultaneous robot-world and hand-eye calibration.* IEEE Transactions on Robotics and Automation 14(4), 1998. [doi](https://doi.org/10.1109/70.704233)
2. H. Zhuang, Z. S. Roth and R. Sudhakar. *Simultaneous robot/world and tool/flange calibration by solving homogeneous transformation equations of the form AX=YB.* IEEE Transactions on Robotics and Automation, 1994. [doi](https://doi.org/10.1109/70.313105)
3. R. Y. Tsai and R. K. Lenz. *A new technique for fully autonomous and efficient 3D robotics hand/eye calibration.* IEEE Transactions on Robotics and Automation 5(3):345-358, 1989.
4. K. H. Strobl and G. Hirzinger. *Optimal Hand-Eye Calibration.* IEEE/RSJ International Conference on Intelligent Robots and Systems (IROS), 2006. [doi](https://doi.org/10.1109/iros.2006.282250)
