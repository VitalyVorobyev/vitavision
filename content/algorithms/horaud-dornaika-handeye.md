---
title: "Horaud-Dornaika Hand-Eye Calibration"
date: 2026-12-13
summary: "Recover the rigid transform between a hand-mounted sensor and the robot hand from AX=XB or from perspective matrices (MY=M'YB), by a closed-form unit-quaternion rotation step or a simultaneous non-linear fit of rotation and translation."
tags: ["classical", "linear-algebra"]
domain: calibration
tasks: [hand-eye-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pose-estimation, hand-eye-calibration]
failureModes: []
sources:
  primary: horaud1995-hand-eye
  references:
    - tsai1989-handeye
    - andreff2001-sfm
  notes: |
    Page tracks Horaud & Dornaika 1995 (authors' manuscript; locators are
    manuscript section and equation numbers). Classical AX = XB (Eq. 1) with A = A2 A1^-1 (Eq. 3),
    B = B2^-1 B1 (Eq. 4); new MY = M'YB (Eq. 2, 7) with M_i = C A_i (Eq. 5), X = A1 Y (Eq. 6).
    Unified form v' = R v (Eq. 25), (K - I) t = R p - p' (Eq. 26). Closed-form rotation:
    f1(q) = q^T A q, A = sum A_i (Eq. 29), smallest eigenvector. Simultaneous fit:
    min f(q,t) + lambda (1 - q^T q)^2 (Eq. 30), f = lambda1 f1 + lambda2 f2, lambda1 = lambda2 = 1,
    lambda = 2e6, Levenberg-Marquardt (section 5.2). Quaternion rotation v' = q v conj(q) (Eq. 34).
---

# Goal

Given $n+1$ positions of a hand-mounted sensor (a camera, in the paper's treatment) observing a fixed calibration object, estimate the constant rigid transform between the sensor and the robot hand from the $n$ hand-eye motions between positions. Two formulations are supported. The classical one takes, per position, the calibration-frame-to-camera transform $A_i$ and returns the hand-to-sensor transform $X$ from $AX = XB$. The second takes the full $3 \times 4$ perspective matrix $M_i$ and returns the hand-to-calibration-frame transform $Y$ from $MY = M'YB$, so the camera's intrinsic and extrinsic parameters need not be separated. In both cases rotation is a unit quaternion, and it is estimated either in closed form followed by a linear translation solve, or jointly with translation by non-linear minimisation.

# Algorithm

Symbols:

- $A_i$ — transform that maps coordinates from the calibration frame to the camera frame at position $i$; $C$ — camera intrinsic matrix; $M_i = C A_i$ — the $3 \times 4$ perspective matrix at position $i$, written $M_i = [N_i \;\; n_i]$ with $N_i$ its $3 \times 3$ block.
- $X$ — hand-eye transform that maps coordinates from the hand frame to the sensor frame (classical formulation).
- $Y$ — transform that maps coordinates from the hand frame to the calibration frame at position 1 (new formulation); $X = A_1 Y$.
- $A = A_2 A_1^{-1}$ and $B = B_2^{-1} B_1$ — camera motion and hand motion between two positions; $B$ comes from the robot's kinematic model. $R_\bullet$, $t_\bullet$, $n_\bullet$ denote the rotation, translation and rotation axis of a transform $\bullet$.
- $q$ — unit quaternion for the unknown rotation; $\mathbf{R}(q)$ the rotation it defines; $\lambda_1, \lambda_2, \lambda$ — criterion weights.

:::definition[Classical formulation]
For two positions, the camera motion, the hand motion and $X$ satisfy

$$
A X = X B .
$$

It splits into a rotation-axis equation and a translation equation:

$$
n_A = R_X\, n_B, \qquad (R_A - I)\, t_X = R_X\, t_B - t_A .
$$
:::

:::definition[Perspective-matrix formulation]
Substituting $X = A_1 Y$ and premultiplying by $C$ gives, with the matrices $M_i$ used directly,

$$
M_2\, Y = M_1\, Y B .
$$

With $N = N_1^{-1} N_2$ and $t_N = N_1^{-1}(n_2 - n_1)$ it splits into

$$
n_N = R_Y\, n_B, \qquad (N - I)\, t_Y = R_Y\, t_B - t_N .
$$

With more than two positions every equation is written against position 1, $M_i Y = M_1 Y B_{1i}$, so $N = N_1^{-1} N_i$ and $t_N = N_1^{-1}(n_i - n_1)$; the classical formulation instead uses consecutive motions $A_{i-1,i} X = X B_{i-1,i}$.
:::

:::definition[Common structure]
Both formulations are instances of one pair of equations, one instance per motion $i$:

$$
v'_i = R\, v_i, \qquad (K_i - I)\, t = R\, p_i - p'_i .
$$

Classical: $(v, v', R, K, p, p', t) = (n_B, n_A, R_X, R_A, t_B, t_A, t_X)$. Perspective: $(n_B, n_N, R_Y, N, t_B, t_N, t_Y)$. One solver therefore serves both.
:::

:::definition[Rotation criterion]
With $R$ expressed by a unit quaternion $q$, the rotation error is

$$
f_1(R) = \sum_i \lVert v'_i - R\, v_i \rVert^2 = q^\top \mathcal{A}\, q, \qquad \mathcal{A} = \sum_i \mathcal{A}_i ,
$$

where $\mathcal{A}_i = (Q(v'_i) - W(v_i))^\top (Q(v'_i) - W(v_i))$ and $Q(\cdot)$, $W(\cdot)$ are the $4 \times 4$ matrices of left and right quaternion multiplication, the 3-vectors being pure-imaginary quaternions.
:::

:::definition[Translation criterion]
Given $R$, the translation error is

$$
f_2(R, t) = \sum_i \lVert R\, p_i - (K_i - I)\, t - p'_i \rVert^2 .
$$
:::

:::definition[Joint criterion with unit-norm penalty]
The seven unknowns (four for $q$, three for $t$) are found from

$$
\min_{q,\,t}\; \lambda_1 f_1 + \lambda_2 f_2 + \lambda\,(1 - q^\top q)^2 ,
$$

with $\lambda_1 = \lambda_2 = 1$ and $\lambda = 2 \times 10^6$. The rotation matrix follows from $v' = q\, v\, \bar{q}$ (quaternion product with the conjugate $\bar q$).
:::

:::algorithm[Hand-eye calibration by closed-form rotation or joint refinement]
::input[At least three hand positions (two independent motions), each with $A_i$ or $M_i$, together with the hand motions $B$.]
::output[$X$ (classical) or $Y$ (perspective formulation): rotation $q$ and translation $t$.]

1. For every motion, form $(v_i, v'_i, K_i, p_i, p'_i)$ from the chosen formulation as listed under the common structure.
2. Closed-form variant: build $\mathcal{A} = \sum_i \mathcal{A}_i$ and take $q$ as the eigenvector of $\mathcal{A}$ for its smallest eigenvalue.
3. Closed-form variant: with $R$ fixed, solve the linear least-squares problem $(K_i - I)\, t = R\, p_i - p'_i$ stacked over all motions.
4. Joint variant: minimise the joint criterion over $(q, t)$ with Levenberg-Marquardt. The authors were unable to solve the joint problem in closed form, and the paper does not specify a starting point.
5. Convert $q$ to the rotation matrix (Appendix A); in the joint variant the penalty only keeps $\lVert q \rVert$ close to 1, so normalising $q$ first is an implementation convention.
:::

# Implementation

The criterion of Eq. (30) that Levenberg-Marquardt minimises in the joint variant, in Rust. Quaternions are $(w, x, y, z)$; a 3-vector is embedded as the pure quaternion $(0, x, y, z)$:

```rust
type Q = [f64; 4];

fn qmul(a: Q, b: Q) -> Q {
    [a[0]*b[0] - a[1]*b[1] - a[2]*b[2] - a[3]*b[3],
     a[0]*b[1] + a[1]*b[0] + a[2]*b[3] - a[3]*b[2],
     a[0]*b[2] - a[1]*b[3] + a[2]*b[0] + a[3]*b[1],
     a[0]*b[3] + a[1]*b[2] - a[2]*b[1] + a[3]*b[0]]
}

// v' = q v conj(q), with v embedded as a pure quaternion.
fn rotate(q: Q, v: [f64; 3]) -> [f64; 3] {
    let qc = [q[0], -q[1], -q[2], -q[3]];
    let r = qmul(qmul(q, [0.0, v[0], v[1], v[2]]), qc);
    [r[1], r[2], r[3]]
}

struct Motion { v: [f64; 3], vp: [f64; 3], p: [f64; 3], pp: [f64; 3], k: [[f64; 3]; 3] }

/// f1 + f2 + lambda (1 - q^T q)^2 for x = (q, t); lambda1 = lambda2 = 1 (Eq. 30).
fn criterion(x: &[f64; 7], motions: &[Motion], lambda: f64) -> f64 {
    let q: Q = [x[0], x[1], x[2], x[3]];
    let t = [x[4], x[5], x[6]];
    let (mut f1, mut f2) = (0.0, 0.0);
    for m in motions {
        // f1: |v' - q v conj(q)|^2
        let rv = rotate(q, m.v);
        for r in 0..3 {
            let e = m.vp[r] - rv[r];
            f1 += e * e;
        }
        let rp = rotate(q, m.p);
        for r in 0..3 {
            // ((K - I) t)_r
            let kt: f64 = (0..3).map(|c| m.k[r][c] * t[c]).sum::<f64>() - t[r];
            let e = rp[r] - kt - m.pp[r];
            f2 += e * e;
        }
    }
    let qq: f64 = q.iter().map(|c| c * c).sum();
    f1 + f2 + lambda * (1.0 - qq).powi(2)
}
```

# Remarks

- At least two independent hand-eye motions (three positions) are required, because a single motion leaves the rotation axis equation and the translation equation rank-deficient.
- The perspective formulation assumes the intrinsic parameters are constant during calibration; the paper calls this assumption not very realistic and says it may cause problems in practice.
- Linear, decoupled solutions degrade when errors are present: the geometric properties that justify linearising the rotation equation do not hold under noise. In the paper's simulations the closed-form method behaves almost like the linear Tsai-Lenz method, while the joint non-linear method is more accurate; the paper concludes that decoupling rotation and translation introduces a bias.
- Choosing between this method and Tsai–Lenz: see [When to choose Tsai-Lenz over Horaud-Dornaika](/atlas/tsai-lenz-handeye#when-to-choose-tsai-lenz-over-horaud-dornaika).
- The paper's three real data sets give a mixed picture. In data set 3 (classical formulation) the decoupled methods have a smaller rotation error measure than the non-linear one (0.014 and 0.036 against 0.258), while the non-linear translation measure is smaller (0.058 against 0.23 and 0.223); the authors attribute this to an imperfectly calibrated robot kinematic chain. The paper nonetheless states a preference for the non-linear technique.
- Evidence for the perspective formulation is thin: data set 1 supplied only extrinsic parameters, so the comparison of $MY = M'YB$ with $AX = XB$ rests on data sets 2 and 3 (7 and 6 positions). On those, the paper reports the new formulation as giving a better estimate than the classical one.
- The unit-norm penalty weight and the starting point of the optimiser are not analysed; the paper reports no convergence study. The cost of evaluating the criterion does not grow with the number of motions, since the sums collapse into fixed $4 \times 4$ matrices and vectors.

## When to choose Horaud-Dornaika over Andreff

[Hand-eye calibration from structure-from-motion](/atlas/andreff-sfm-handeye) (Andreff et al., 2001) needs no calibration target, though it does need the camera intrinsics (Euclidean structure-from-motion assumes a calibrated camera): camera motions come from structure-from-motion, known only up to one global scale, which is estimated alongside the hand-eye transform. This method instead needs the calibration frame and per-position camera poses or perspective matrices. It also differs in the solve: the closed-form variant is linear with the rotation fitted first, whereas the non-linear variant fits rotation and translation simultaneously; Andreff et al. solve linearly and orthogonalise the rotation afterwards. Andreff et al. benchmark the 1995 non-linear method as their M3. In their simulation with two large motions it is more accurate in translation than their linear method at higher noise, but with small motions (2 cm, 10 deg) their linear method is the less noise-sensitive one; in their second real experiment (four positions) M3 shows rotation error 1.82 (translation 1.01) against $2.3$–$2.8 \times 10^{-5}$ (translation 0.17–0.22) for the pose-based methods and $2.8 \times 10^{-4}$ (0.20) for their self-calibration, which they attribute to the small amount of data. They tested only the non-linear method, not the closed-form quaternion one. Their paper also analyses which parts of the transform singular motions leave undetermined.

# References

1. R. Horaud and F. Dornaika. *Hand-Eye Calibration.* The International Journal of Robotics Research 14(3), 1995. [doi](https://doi.org/10.1177/027836499501400301)
2. R. Y. Tsai and R. K. Lenz. *A new technique for fully autonomous and efficient 3D robotics hand/eye calibration.* IEEE Transactions on Robotics and Automation 5(3):345–358, 1989.
3. N. Andreff, R. Horaud, B. Espiau. *Robot hand-eye calibration using structure-from-motion.* The International Journal of Robotics Research 20(3), 2001. [doi](https://doi.org/10.1177/02783640122067372)
