---
title: "Lambda Twist: Cubic-Based Perspective-Three-Point Solver"
date: 2026-12-13
summary: "Minimal solver for absolute camera pose from three 2D-3D correspondences: eliminate the pose to leave the three ray distances, diagonalise a pencil of two quadratic forms through one real root of a cubic, and recover up to four geometrically feasible poses without ever solving a quartic."
tags: ["pose-estimation", "classical", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pinhole-camera-model, pose-estimation, minimal-solvers]
failureModes: []
sources:
  primary: persson2018-lambda-twist
  notes: |
    Persson, Nordberg, ECCV 2018. Distance constraints (Eqs. 2-4, M_ij),
    homogeneous pair D1, D2 (Eqs. 5-7), cubic det(D1 + gamma D2) = 0
    (Eqs. 8-10), eigendecomposition with a known zero eigenvalue
    (Eqs. 11-12, Alg. 2), linear relation lambda1 = w0 lambda2 + w1 lambda3
    (Eq. 13), quadratic in tau (Eqs. 14-15), lambda2 (Eq. 16), pose from
    Y = R X (Eqs. 17-22), Gauss-Newton refinement (Sec. 3.8). Experiments:
    Tables 1-2, 10^7 noise-free synthetic samples (Sec. 4).
---

# Goal

Recover the absolute pose of a calibrated camera from the minimal number of correspondences: three non-collinear world points $\mathbf{x}_1, \mathbf{x}_2, \mathbf{x}_3 \in \mathbb{R}^3$ and, for each, the unit bearing vector $\mathbf{y}_i$ of its image ($\mathbf{y}_i \sim (u_i, v_i, 1)^\top$ scaled to $\|\mathbf{y}_i\| = 1$, with the image points non-collinear as well). Output: up to four poses $(\mathbf{R}_k, \mathbf{t}_k)$ with $\mathbf{R}_k \in SO(3)$ mapping world coordinates to camera coordinates, $\mathbf{t}_k$ the world origin expressed in the camera frame, and all three signed distances $\lambda_i$ positive and real:

$$
\lambda_i\,\mathbf{y}_i = \mathbf{R}\,\mathbf{x}_i + \mathbf{t}, \qquad i \in \{1, 2, 3\}.
$$

The defining property is that the method never finds the roots of a quartic. It needs one real root of a cubic, diagonalises a pencil of two quadratic forms with it, and discards geometrically invalid solutions before they are fully computed, so it does not produce duplicate or infeasible solutions. The paper targets latency- and accuracy-critical use (odometry, AR/VR on low-power hardware), where the 3D points are often close together and near-degenerate configurations are common. The sibling page [Kneip P3P](/atlas/kneip-p3p) describes a direct quartic-based solver for the same problem.

# Algorithm

Let $\mathbf{x}_i \in \mathbb{R}^3$ denote the world points and $\mathbf{y}_i \in \mathbb{R}^3$, $\|\mathbf{y}_i\| = 1$, the unit bearing vectors in the camera frame.
Let $\boldsymbol\Lambda = (\lambda_1, \lambda_2, \lambda_3)^\top$ denote the signed distances along the rays.
Let $a_{ij} = \|\mathbf{x}_i - \mathbf{x}_j\|^2$ and $b_{ij} = \mathbf{y}_i^\top \mathbf{y}_j$.

The first step eliminates $\mathbf{t}$ by taking pairwise differences of the pose equations and uses $\mathbf{R} \in SO(3)$ and $\|\mathbf{y}_i\| = 1$:

:::definition[Distance constraints]

$$
\lambda_i^2 + \lambda_j^2 - 2\, b_{ij}\,\lambda_i\lambda_j = a_{ij}, \qquad (i,j) \in \{(1,2), (1,3), (2,3)\}.
$$

In matrix form $\boldsymbol\Lambda^\top \mathbf{M}_{ij}\boldsymbol\Lambda = a_{ij}$ with

$$
\mathbf{M}_{12}=\begin{pmatrix}1&-b_{12}&0\\-b_{12}&1&0\\0&0&0\end{pmatrix},\quad
\mathbf{M}_{13}=\begin{pmatrix}1&0&-b_{13}\\0&0&0\\-b_{13}&0&1\end{pmatrix},\quad
\mathbf{M}_{23}=\begin{pmatrix}0&0&0\\0&1&-b_{23}\\0&-b_{23}&1\end{pmatrix}.
$$

Each equation is an elliptic cylinder centred on a coordinate axis of the $\lambda$-space, and $\boldsymbol\Lambda$ and $-\boldsymbol\Lambda$ both satisfy all three.
:::

Linear combinations remove the right-hand sides and give two homogeneous quadratic forms:

:::definition[Pencil of two quadratic forms]

$$
\mathbf{D}_1 = \mathbf{M}_{12}\,a_{23} - \mathbf{M}_{23}\,a_{12}, \qquad
\mathbf{D}_2 = \mathbf{M}_{13}\,a_{23} - \mathbf{M}_{23}\,a_{13}, \qquad
\boldsymbol\Lambda^\top \mathbf{D}_i \boldsymbol\Lambda = 0,\ i \in \{1, 2\}.
$$

These are two elliptic double cones that intersect in at most four lines through the origin. Once a direction $\boldsymbol\Lambda$ is found, its scale is restored by substituting back into one of the distance constraints.
:::

A member $\mathbf{D}_0 = \mathbf{D}_1 + \gamma\mathbf{D}_2$ of the pencil that is rank 2 is a pair of planes, each containing two of the four lines. It is found from $\det(\mathbf{D}_1 + \gamma\mathbf{D}_2) = 0$, a cubic in $\gamma$:

:::definition[Cubic for the degenerate cone]
Write $\mathbf{d}_{ij}$ for column $j$ of $\mathbf{D}_i$. Then $c_3\gamma^3 + c_2\gamma^2 + c_1\gamma + c_0 = 0$ with

$$
\begin{aligned}
c_3 &= \det\mathbf{D}_2, \\
c_2 &= \mathbf{d}_{11}^\top(\mathbf{d}_{22}\times\mathbf{d}_{23}) + \mathbf{d}_{12}^\top(\mathbf{d}_{23}\times\mathbf{d}_{21}) + \mathbf{d}_{13}^\top(\mathbf{d}_{21}\times\mathbf{d}_{22}), \\
c_1 &= \mathbf{d}_{21}^\top(\mathbf{d}_{12}\times\mathbf{d}_{13}) + \mathbf{d}_{22}^\top(\mathbf{d}_{13}\times\mathbf{d}_{11}) + \mathbf{d}_{23}^\top(\mathbf{d}_{11}\times\mathbf{d}_{12}), \\
c_0 &= \det\mathbf{D}_1 .
\end{aligned}
$$
:::

Only one real root $\gamma_0$ is needed. The paper states that the other roots correspond to the other ways of splitting the four lines into two planes and give additional constraints, but that one degenerate member is sufficient to find all P3P solutions (Sec. 3.4). When $c_3 \approx 0$ the cubic is numerically unstable; the paper then solves for the root of the inverse polynomial in $\mu = 1/\gamma$, and calls such cases near non-existent. If either $\mathbf{D}_1$ or $\mathbf{D}_2$ is semi-definite, or indefinite with a zero eigenvalue, then $c_0 = 0$ or $c_3 = 0$ and $\mathbf{D}_0$ is simply taken as that matrix. A numerical check (not a claim of the paper) running the full method from every real root of the cubic gave the same set of unique solutions as using one root.

## Diagonalising the degenerate cone

$\mathbf{D}_0$ is symmetric, rank 2 and indefinite, so it has one zero eigenvalue and two nonzero eigenvalues of opposite sign. Write $\mathbf{D}_0 = \mathbf{E}\,\mathbf{S}\,\mathbf{E}^\top$ with $\mathbf{E} = (e_0,\dots,e_8)$ the orthogonal matrix of eigenvectors (entries in row-major order, columns $\mathbf{e}_1 = (e_0, e_3, e_6)^\top$, $\mathbf{e}_2 = (e_1, e_4, e_7)^\top$) and $\mathbf{S} = \mathrm{diag}(\sigma_1, \sigma_2, 0)$, where $\sigma_1, \sigma_2$ are the signed nonzero eigenvalues and $\mathbf{e}_1, \mathbf{e}_2$ their eigenvectors; Algorithm 2 lists the eigenvalue of larger magnitude first, and the solution set does not depend on the order as long as each eigenvector stays paired with its eigenvalue. Algorithm 2 is a closed-form $3\times3$ eigendecomposition that uses the known zero eigenvalue: with $\mathbf{m}$ the column-major entries $m_1, \dots, m_9$ of $\mathbf{D}_0$, $\sigma_1, \sigma_2$ are the two roots of $\sigma^2 + q_1\sigma + q_0 = 0$ with

$$
q_1 = -(m_1 + m_5 + m_9), \qquad q_0 = m_1 m_5 + m_1 m_9 + m_5 m_9 - m_2^2 - m_3^2 - m_6^2 .
$$

(The nonzero eigenvalues of a symmetric matrix with a zero eigenvalue solve $\sigma^2 - \mathrm{tr}(\mathbf{D}_0)\,\sigma + E_2 = 0$, where $E_2$ is the sum of the principal $2\times2$ minors.) The eigenvectors follow from the first two rows of $(\mathbf{D}_0 - \sigma\mathbf{I})\mathbf{v} = \mathbf{0}$ with $v_3 = 1$, normalised to unit length (the normalisation is essential: $s$ below assumes orthonormal $\mathbf{e}_1, \mathbf{e}_2$), and the third from the cross product of two columns of $\mathbf{D}_0$ (Algorithm 2).

With $\mathbf{p} = \mathbf{E}^\top\boldsymbol\Lambda$, the condition $\mathbf{p}^\top\mathbf{S}\,\mathbf{p} = \sigma_1 p_1^2 + \sigma_2 p_2^2 = 0$ gives

$$
p_1 = s\,p_2, \qquad s = \pm\sqrt{-\sigma_2/\sigma_1},
$$

which is real because $\sigma_1$ and $\sigma_2$ have opposite signs. Substituting the definitions of $p_1$ and $p_2$ gives, for each sign of $s$, a linear relation between the distances:

$$
\lambda_1 = w_0\lambda_2 + w_1\lambda_3, \qquad
w_0 = \frac{e_3 - s\,e_4}{s\,e_1 - e_0}, \quad
w_1 = \frac{e_6 - s\,e_7}{s\,e_1 - e_0}.
$$

## From the linear relation to the distances

Set $\lambda_3 = \tau\lambda_2$ with $\tau > 0$. Inserting $\lambda_1 = (w_0 + w_1\tau)\lambda_2$ into the quadratic constraints gives a quadratic in $\tau$, $a\tau^2 + b\tau + c = 0$, with

:::definition[Quadratic in $\tau$]

$$
\begin{aligned}
a &= (a_{13} - a_{12})\,w_1^2 + 2 a_{12} b_{13}\, w_1 - a_{12}, \\
b &= 2 a_{12} b_{13}\, w_0 - 2 a_{13} b_{12}\, w_1 - 2 w_0 w_1 (a_{12} - a_{13}), \\
c &= (a_{13} - a_{12})\,w_0^2 - 2 a_{13} b_{12}\, w_0 + a_{13}.
\end{aligned}
$$

The same roots $\tau$ result from restricting $\mathbf{D}_1$ (or any member of the pencil other than $\mathbf{D}_0$, which vanishes identically on that plane) to the plane $p_1 = s\,p_2$.
:::

Each sign of $s$ gives up to two roots, hence up to four candidates $\boldsymbol\Lambda_k$. Complex and negative $\tau$ are discarded. For each remaining root, $\lambda_{2k}$ follows from $\boldsymbol\Lambda^\top\mathbf{M}_{23}\boldsymbol\Lambda = a_{23}$ with $\lambda_3 = \tau_k\lambda_2$:

$$
\lambda_{2k} = \sqrt{\frac{a_{23}}{\tau_k^2 - 2 b_{23}\,\tau_k + 1}}, \qquad \lambda_{3k} = \tau_k\,\lambda_{2k},
$$

and $\lambda_{1k}$ from the linear relation. The denominator is positive for $|b_{23}| < 1$. Any $\boldsymbol\Lambda_k$ with $\lambda_{1k} < 0$ is discarded, which leaves only geometrically feasible candidates.

Each remaining $\boldsymbol\Lambda_k$ is refined by a few verified Gauss–Newton steps on the sum of squares of the three distance constraints (the paper does not spell out the verification); the paper reports that accuracy rarely improves after 2 iterations (Sec. 3.8).

## Recovering the pose

Taking the cross product of the two difference correspondences lifts the rank-2 system to rank 3. With $\mathbf{z}_1 = \lambda_1\mathbf{y}_1 - \lambda_2\mathbf{y}_2$ and $\mathbf{z}_2 = \lambda_2\mathbf{y}_2 - \lambda_3\mathbf{y}_3$,

$$
\mathbf{Y} = (\mathbf{z}_1,\ \mathbf{z}_2,\ \mathbf{z}_1\times\mathbf{z}_2), \qquad
\mathbf{X} = (\mathbf{x}_1 - \mathbf{x}_2,\ \mathbf{x}_2 - \mathbf{x}_3,\ (\mathbf{x}_1 - \mathbf{x}_2)\times(\mathbf{x}_2 - \mathbf{x}_3)),
$$

$$
\mathbf{R} = \mathbf{Y}\mathbf{X}^{-1}, \qquad \mathbf{t} = \lambda_i\mathbf{y}_i - \mathbf{R}\,\mathbf{x}_i .
$$

Here $\mathbf{R}$ maps world coordinates to camera coordinates and $\mathbf{t}$ is the world origin in the camera frame. The same $\mathbf{R}$ results from any two independent difference vectors with their cross product on both sides, for example $(\mathbf{x}_1 - \mathbf{x}_2, \mathbf{x}_1 - \mathbf{x}_3)$ paired with $(\lambda_1\mathbf{y}_1 - \lambda_2\mathbf{y}_2, \lambda_1\mathbf{y}_1 - \lambda_3\mathbf{y}_3)$, as in the paper's Algorithm 1. The closed form $\mathbf{R} = \mathbf{Y}\mathbf{X}^{-1}$ yields a rotation only for exact correspondences, which is the setting of the minimal problem. The paper also gives a variant that extracts a unit quaternion directly from the two difference correspondences (Appendix A.2).

## Procedure

:::algorithm[Lambda Twist P3P]
::input[World points $\mathbf{x}_1, \mathbf{x}_2, \mathbf{x}_3$ (not collinear); unit bearing vectors $\mathbf{y}_1, \mathbf{y}_2, \mathbf{y}_3$ (not collinear).]
::output[Up to four poses $(\mathbf{R}_k, \mathbf{t}_k)$ with $\lambda_i\mathbf{y}_i = \mathbf{R}_k\mathbf{x}_i + \mathbf{t}_k$ and all $\lambda_i > 0$.]

1. Compute $a_{ij}$, $b_{ij}$, $\mathbf{M}_{ij}$, then $\mathbf{D}_1$ and $\mathbf{D}_2$.
2. Compute $c_3, \dots, c_0$ and find one real root $\gamma_0$ of the cubic (Newton–Raphson from a simple heuristic initialisation, which the paper does not specify). Set $\mathbf{D}_0 = \mathbf{D}_1 + \gamma_0\mathbf{D}_2$.
3. Eigendecompose $\mathbf{D}_0 = \mathbf{E}\,\mathrm{diag}(\sigma_1, \sigma_2, 0)\,\mathbf{E}^\top$ with Algorithm 2.
4. For each sign of $s = \pm\sqrt{-\sigma_2/\sigma_1}$, compute $w_0, w_1$ and solve the quadratic in $\tau$.
5. For each real $\tau > 0$, compute $\lambda_{2}$, $\lambda_3 = \tau\lambda_2$, $\lambda_1$; discard the candidate if $\lambda_1 < 0$.
6. Refine each surviving $\boldsymbol\Lambda_k$ by Gauss–Newton on the three distance constraints.
7. Compute $\mathbf{R}_k = \mathbf{Y}\mathbf{X}^{-1}$ and $\mathbf{t}_k = \lambda_1\mathbf{y}_1 - \mathbf{R}_k\mathbf{x}_1$.
:::

# Implementation

The coefficients of the quadratic in $\tau$, as the page's own illustration of the three expressions above ($a_{ij}$, $b_{ij}$, $w_0$, $w_1$ as defined in `# Algorithm`):

```rust
/// Coefficients [a, b, c] of a*tau^2 + b*tau + c = 0.
fn tau_quadratic(a12: f64, a13: f64, b12: f64, b13: f64, w0: f64, w1: f64) -> [f64; 3] {
    let a = (a13 - a12) * w1 * w1 + 2.0 * a12 * b13 * w1 - a12;
    let b = 2.0 * a12 * b13 * w0 - 2.0 * a13 * b12 * w1 - 2.0 * w0 * w1 * (a12 - a13);
    let c = (a13 - a12) * w0 * w0 - 2.0 * a13 * b12 * w0 + a13;
    [a, b, c]
}
```

The remaining steps are one real root of the cubic (Newton–Raphson in the paper), the closed-form eigendecomposition of Algorithm 2, the two roots of the quadratic, a few Gauss–Newton steps on $\boldsymbol\Lambda$, and the matrix products for $\mathbf{R}$ and $\mathbf{t}$.

# Remarks

- The nondegenerate-input requirement is that neither the 3D points nor the image points are collinear. Degeneracy of the two homogeneous equations (the case $\mathbf{D}_1 = \mathbf{D}_2$) requires $b_{12} = b_{13} = b_{23} = 0$ and $a_{23} = 0$, and the paper notes that $a_{23} = 0$ implies the 3D points are collinear (Appendix A.1).
- The paper reports that the solver never computes geometrically invalid or duplicate solutions, in contrast to direct quartic solvers, where the accuracy of quartic roots degrades with multiplicity and duplicate solutions are common (Sec. 1, Sec. 4.4).
- Experiments (Sec. 4; Intel Core i7-6700 3.40 GHz, gcc 4.4, Ubuntu 14.04, -O3 -march=native). Synthetic data (Sec. 4.1): rotation from a normalised isotropic Gaussian 4-vector (uniform in $SO(3)$), $\mathbf{t}$ Gaussian with $\sigma = 1$, normalised image coordinates uniform in $[-1, 1]$, depth uniform in $[0.1, 10]$, $\mathbf{x}_i = \mathbf{R}^\top(\mathbf{y}_i z - \mathbf{t})$; exactly collinear samples removed, near-degenerate samples kept; $10^7$ noise-free samples. The compared solvers are Lambda Twist, the solver of Ke and Roumeliotis (the OpenCV implementation, with 2 and with 10 refinement iterations), and Kneip, Scaramuzza and Siegwart (the public C++ implementation; see [Kneip P3P](/atlas/kneip-p3p)). A failure is a total pose error $\|\mathbf{t}_{gen} - \mathbf{t}_k\|_{L1} + \|\mathbf{R}_{gen} - \mathbf{R}_k\|_{L1}$ above $10^{-6}$ for the solution closest to the generating pose; NaN outputs are scored as error 1. Because the Ke and Kneip implementations always output four solutions, the authors added post-processing that discards $\lambda_i \le 0$, NaN, and non-rotation outputs; its cost, 40 ns per sample, is included in their timings.

  | Method | Mean time [ns] | Successes | Failures | Unique solutions |
  |---|---|---|---|---|
  | Lambda Twist | 278 | 9 999 968 | 32 | 16 934 510 |
  | Ke et al., 2 iterations | 342 | 9 995 790 | 4 210 | 16 924 141 |
  | Ke et al., 10 iterations | 435 | 9 996 105 | 3 895 | 16 925 025 |
  | Kneip et al. | 1 042 | 9 994 973 | 5 027 | 16 909 306 |

  Table 1 (paper, $10^7$ noise-free synthetic samples). Repeating the timing 1 000 times (Table 2): Lambda Twist median 277 ns (min 271, max 289); Ke et al., 2 iterations, median 341 ns (min 335, max 353); Kneip et al. is not in Table 2.
- The paper reads Table 1 as fewer than one hundredth the failures of the other solvers, and states that every sample on which Lambda Twist fails is also a failure for both other methods. Its failures, like those of the Ke solver, lie near known degenerate configurations, whereas a failure of Kneip's solver can arise in a nondegenerate case through a cancellation that causes a division by zero. The Kneip implementation occasionally returns NaN. On average there are about 1.7 unique valid solutions per sample. The duplicate statistics reported (Sec. 4.4) concern the Ke solver only: about 0.3 % duplicates and 36 % incorrect solutions at two iterations.
- All reported numbers come from the authors' own benchmark on one machine and compiler.
- For the choice between this solver and Kneip's, see [When to choose Kneip P3P over Lambda Twist](/atlas/kneip-p3p#when-to-choose-kneip-p3p-over-lambda-twist).

# References

1. M. Persson, K. Nordberg. *Lambda Twist: An Accurate Fast Robust Perspective Three Point (P3P) Solver.* European Conference on Computer Vision (ECCV), 2018. [CVF open access](https://openaccess.thecvf.com/content_ECCV_2018/papers/Mikael_Persson_Lambda_Twist_An_ECCV_2018_paper.pdf)
