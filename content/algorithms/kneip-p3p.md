---
title: "Kneip P3P: Direct Perspective-Three-Point Solver"
date: 2026-12-13
summary: "Closed-form minimal solver for absolute camera pose from three 2D-3D correspondences: two intermediate frames reduce the relative pose to two angles, which are found from a quartic in cos θ and back-substituted directly into the camera centre and rotation."
tags: ["pose-estimation", "classical", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pinhole-camera-model, pose-estimation, minimal-solvers]
failureModes: []
relations:
  - type: compared_with
    target: lambda-twist-p3p
    confidence: medium
    caution: "Evidence is Persson & Nordberg's own benchmark on 10^7 noise-free samples: Lambda Twist is faster with fewer failures; no comparison under image noise is reported."
sources:
  primary: kneip2011-p3p
  references:
    - persson2018-lambda-twist
  notes: |
    Kneip, Scaramuzza, Siegwart, CVPR 2011. Intermediate camera frame tau
    (Eq. 1) and world frame eta (Eq. 2); two free parameters alpha, theta;
    b = cot(beta) (Eq. 3); C^Pi, C^eta, Q (Eqs. 4-6); P3 in tau (Eq. 7);
    phi1, phi2 (Eq. 8); cot(alpha) (Eq. 9); phi2 form of Eq. 10 checked by
    substitution into the printed quartic coefficients a4..a0 (Eq. 11);
    C and R (Eqs. 12-13). Experiments: 4x4x4 point cloud, C = (0,0,6),
    640x480, f = 800 px, noise 0-5 px (Sec. 3).
---

# Goal

Recover the absolute pose of a calibrated camera from the minimal number of correspondences: three world points $\mathbf{P}_1, \mathbf{P}_2, \mathbf{P}_3$ in the world frame and the three unit bearing vectors $\mathbf{f}_1, \mathbf{f}_2, \mathbf{f}_3$ in the camera frame that point from the camera towards them. Output: the camera centre $\mathbf{C}$ expressed in the world frame and the rotation $\mathbf{R}$ that maps camera-frame vectors to the world frame, so that $\mathbf{f}_i \propto \mathbf{R}^\top(\mathbf{P}_i - \mathbf{C})$. Up to four solutions are returned; a fourth correspondence is needed to select among them. The defining property is that $[\mathbf{R}\mid\mathbf{C}]$ is computed directly, without first recovering the distances $\|\mathbf{C}\mathbf{P}_i\|$ and then aligning two point sets by a quaternion or SVD step.

# Algorithm

Let $\mathbf{P}_i \in \mathbb{R}^3$, $i = 1, 2, 3$, denote the three world points, assumed not collinear.
Let $\mathbf{f}_i \in \mathbb{R}^3$, $\|\mathbf{f}_i\| = 1$, denote the unit bearing vectors in the camera frame; the intrinsics are known, so each $\mathbf{f}_i$ follows from its pixel.
Let $\mathbf{C}$ denote the camera centre in the world frame and $\mathbf{R}$ the camera-to-world rotation.
Let $d_{12} = \|\mathbf{P}_1\mathbf{P}_2\|$ and let $\beta$ denote the angle at $\mathbf{C}$ between $\mathbf{f}_1$ and $\mathbf{f}_2$, so that $\cos\beta = \mathbf{f}_1\cdot\mathbf{f}_2$.
Let $\alpha \in [0, \pi]$ denote the angle $\angle \mathbf{P}_2\mathbf{P}_1\mathbf{C}$.
Let $\Pi$ denote the half-plane containing $\mathbf{P}_1$, $\mathbf{P}_2$ and $\mathbf{C}$, and let $\theta$ denote its rotation about $\mathbf{n}_x$ (defined below).

The two angles $\alpha$ and $\theta$ are the only free parameters of the relative pose between two intermediate frames.

:::definition[Intermediate camera frame $\tau$]
The frame $\tau = (\mathbf{C}, \mathbf{t}_x, \mathbf{t}_y, \mathbf{t}_z)$ is built from $\mathbf{f}_1, \mathbf{f}_2$:

$$
\mathbf{t}_x = \mathbf{f}_1, \qquad \mathbf{t}_z = \frac{\mathbf{f}_1 \times \mathbf{f}_2}{\|\mathbf{f}_1 \times \mathbf{f}_2\|}, \qquad \mathbf{t}_y = \mathbf{t}_z \times \mathbf{t}_x .
$$

With $\mathbf{T} = [\mathbf{t}_x, \mathbf{t}_y, \mathbf{t}_z]^\top$, a vector is expressed in $\tau$ by

$$
\mathbf{f}_i^\tau = \mathbf{T}\,\mathbf{f}_i .
$$
:::

:::definition[Intermediate world frame $\eta$]
The frame $\eta = (\mathbf{P}_1, \mathbf{n}_x, \mathbf{n}_y, \mathbf{n}_z)$ is built from the three world points:

$$
\mathbf{n}_x = \frac{\overrightarrow{\mathbf{P}_1\mathbf{P}_2}}{\|\overrightarrow{\mathbf{P}_1\mathbf{P}_2}\|}, \qquad \mathbf{n}_z = \frac{\mathbf{n}_x \times \overrightarrow{\mathbf{P}_1\mathbf{P}_3}}{\|\mathbf{n}_x \times \overrightarrow{\mathbf{P}_1\mathbf{P}_3}\|}, \qquad \mathbf{n}_y = \mathbf{n}_z \times \mathbf{n}_x .
$$

With $\mathbf{N} = [\mathbf{n}_x, \mathbf{n}_y, \mathbf{n}_z]^\top$,

$$
\mathbf{P}_i^\eta = \mathbf{N}\,(\mathbf{P}_i - \mathbf{P}_1) .
$$

The frame exists only if $\mathbf{P}_1, \mathbf{P}_2, \mathbf{P}_3$ are not collinear, checked by $\overrightarrow{\mathbf{P}_1\mathbf{P}_2} \times \overrightarrow{\mathbf{P}_1\mathbf{P}_3} \neq \mathbf{0}$. Write $\mathbf{P}_3^\eta = (p_1, p_2, 0)^\top$.
:::

:::definition[Cotangent of the apex angle]
Only $\cot\beta$ enters the solution:

$$
b = \cot\beta = \pm\sqrt{\frac{1}{1 - (\mathbf{f}_1\cdot\mathbf{f}_2)^2} - 1},
$$

with the sign of $b$ equal to the sign of $\cos\beta$.
:::

In the half-plane $\Pi$ the triangle $(\mathbf{P}_1, \mathbf{P}_2, \mathbf{C})$ has known side $d_{12}$ and known apex angle $\beta$. The sine law gives $\|\mathbf{C}\mathbf{P}_1\| / d_{12} = \sin(\pi - \alpha - \beta)/\sin\beta$, hence the camera centre inside $\Pi$ is

$$
\mathbf{C}^\Pi(\alpha) = \begin{pmatrix} d_{12}\cos\alpha\,(\sin\alpha\, b + \cos\alpha) \\ d_{12}\sin\alpha\,(\sin\alpha\, b + \cos\alpha) \\ 0 \end{pmatrix}.
$$

Rotating $\Pi$ by $\theta$ about $\mathbf{n}_x$ gives the centre in $\eta$ and the $\eta \to \tau$ rotation:

:::definition[Camera centre and frame change]

$$
\mathbf{C}^\eta(\alpha, \theta) = \mathbf{R}_\theta\, \mathbf{C}^\Pi, \qquad \mathbf{R}_\theta = \begin{pmatrix} 1 & 0 & 0 \\ 0 & \cos\theta & -\sin\theta \\ 0 & \sin\theta & \cos\theta \end{pmatrix},
$$

$$
\mathbf{Q}(\alpha, \theta) = \bigl[\mathbf{R}_\theta\,(\mathbf{t}_x^\Pi\ \ \mathbf{t}_y^\Pi\ \ \mathbf{t}_z^\Pi)\bigr]^\top,
$$

with $\mathbf{t}_x^\Pi = (-\cos\alpha, -\sin\alpha, 0)^\top$, $\mathbf{t}_y^\Pi = (\sin\alpha, -\cos\alpha, 0)^\top$, $\mathbf{t}_z^\Pi = (0, 0, 1)^\top$.
:::

The point $\mathbf{P}_3$ seen from $\tau$ is $\mathbf{P}_3^\tau = \mathbf{Q}(\alpha,\theta)\,(\mathbf{P}_3^\eta - \mathbf{C}^\eta(\alpha,\theta))$. Its direction must equal $\mathbf{f}_3^\tau$, which gives two conditions in the ratios

$$
\phi_1 = \frac{f^\tau_{3,x}}{f^\tau_{3,z}}, \qquad \phi_2 = \frac{f^\tau_{3,y}}{f^\tau_{3,z}} .
$$

Eliminating between the two conditions yields $\cot\alpha$ as a function of $\cos\theta$:

$$
\cot\alpha = \frac{\dfrac{\phi_1}{\phi_2}\,p_1 + \cos\theta\, p_2 - d_{12}\, b}{\dfrac{\phi_1}{\phi_2}\cos\theta\, p_2 - p_1 + d_{12}} .
$$

The second condition, derived from $\phi_2 = P^\tau_{3,y}/P^\tau_{3,z}$, reads

$$
\sin^2\theta\;\phi_2^2\, p_2^2 = \sin^2\alpha\,\bigl(p_1 - \cot\alpha\cos\theta\, p_2\bigr)^2,
$$

or equivalently

$$
(1 - \cos^2\theta)(1 + \cot^2\alpha)\,\phi_2^2\, p_2^2 = p_1^2 - 2\cot\alpha\cos\theta\, p_1 p_2 + \cot^2\alpha\cos^2\theta\, p_2^2 .
$$

Substituting the expression for $\cot\alpha$ and expanding gives a quartic in $\cos\theta$:

:::definition[Quartic in $\cos\theta$]

$$
a_4\cos^4\theta + a_3\cos^3\theta + a_2\cos^2\theta + a_1\cos\theta + a_0 = 0,
$$

$$
\begin{aligned}
a_4 &= -\phi_2^2 p_2^4 - \phi_1^2 p_2^4 - p_2^4, \\
a_3 &= 2 p_2^3 d_{12} b + 2\phi_2^2 p_2^3 d_{12} b - 2\phi_1\phi_2 p_2^3 d_{12}, \\
a_2 &= -\phi_2^2 p_1^2 p_2^2 - \phi_2^2 p_2^2 d_{12}^2 b^2 - \phi_2^2 p_2^2 d_{12}^2 + \phi_2^2 p_2^4 + \phi_1^2 p_2^4 \\
&\quad + 2 p_1 p_2^2 d_{12} + 2\phi_1\phi_2 p_1 p_2^2 d_{12} b - \phi_1^2 p_1^2 p_2^2 + 2\phi_2^2 p_1 p_2^2 d_{12} \\
&\quad - p_2^2 d_{12}^2 b^2 - 2 p_1^2 p_2^2, \\
a_1 &= 2 p_1^2 p_2 d_{12} b + 2\phi_1\phi_2 p_2^3 d_{12} - 2\phi_2^2 p_2^3 d_{12} b - 2 p_1 p_2 d_{12}^2 b, \\
a_0 &= -2\phi_1\phi_2 p_1 p_2^2 d_{12} b + \phi_2^2 p_2^2 d_{12}^2 + 2 p_1^3 d_{12} - p_1^2 d_{12}^2 + \phi_2^2 p_1^2 p_2^2 \\
&\quad - p_1^4 - 2\phi_2^2 p_1 p_2^2 d_{12} + \phi_1^2 p_1^2 p_2^2 + \phi_2^2 p_2^2 d_{12}^2 b^2 .
\end{aligned}
$$

In $a_0$ both $\phi_2^2 p_2^2 d_{12}^2$ and $\phi_2^2 p_2^2 d_{12}^2 b^2$ appear.
:::

The sign of $\sin\theta$ follows from the position of $\mathbf{f}_3$: $\theta \in [0, \pi]$ if $f^\tau_{3,z} < 0$, and $\theta \in [-\pi, 0]$ if $f^\tau_{3,z} > 0$, because $\mathbf{f}_3$ and $\mathbf{P}_3$ must lie on the same side of $\Pi$. Together with $\alpha \in [0, \pi]$ these restricted domains let every trigonometric form of $\alpha$ and $\theta$ be derived from $\cot\alpha$ and $\cos\theta$ without evaluating trigonometric functions. With noise, a root of the quartic can be complex with a small imaginary part; the real part is retained.

## Procedure

:::algorithm[Kneip P3P]
::input[World points $\mathbf{P}_1, \mathbf{P}_2, \mathbf{P}_3$ (not collinear); unit bearing vectors $\mathbf{f}_1, \mathbf{f}_2, \mathbf{f}_3$.]
::output[Up to four poses $(\mathbf{C}, \mathbf{R})$ with $\mathbf{C}$ the camera centre in the world frame and $\mathbf{R}$ mapping camera-frame vectors to the world frame.]

1. Build $\tau$ from $\mathbf{f}_1, \mathbf{f}_2$ and compute $\mathbf{T}$ and $\mathbf{f}_3^\tau = \mathbf{T}\mathbf{f}_3$.
2. Build $\eta$ from $\mathbf{P}_1, \mathbf{P}_2, \mathbf{P}_3$ and compute $\mathbf{N}$, $\mathbf{P}_3^\eta = (p_1, p_2, 0)^\top$ and $d_{12}$.
3. Compute $b = \cot\beta$ with the sign of $\mathbf{f}_1\cdot\mathbf{f}_2$.
4. Compute $\phi_1 = f^\tau_{3,x}/f^\tau_{3,z}$ and $\phi_2 = f^\tau_{3,y}/f^\tau_{3,z}$.
5. Compute $a_4, \ldots, a_0$ and solve the quartic for $\cos\theta$ in closed form (Ferrari); keep the real roots, and the real parts of complex roots whose imaginary part is small (the paper gives no threshold); as an implementation safeguard not stated in the paper, clamp each kept value to $[-1, 1]$, since the real part of a complex root can lie outside that interval and $\sin\theta$ would then be undefined.
6. For each root, compute $\cot\alpha$ from the $\cot\alpha$ expression above, then $\sin\alpha = 1/\sqrt{1+\cot^2\alpha}$ (non-negative because $\alpha \in [0, \pi]$), $\cos\alpha = \cot\alpha\,\sin\alpha$, and $\sin\theta = \pm\sqrt{1-\cos^2\theta}$ with the sign rule above.
7. Compute $\mathbf{C}^\eta(\alpha,\theta)$ and $\mathbf{Q}(\alpha,\theta)$, then
$$
\mathbf{C} = \mathbf{P}_1 + \mathbf{N}^\top \mathbf{C}^\eta, \qquad \mathbf{R} = \mathbf{N}^\top \mathbf{Q}^\top \mathbf{T} .
$$
8. Disambiguate the up to four candidates by back-projecting a fourth point.
:::

# Implementation

The coefficients of the quartic, as the page's own illustration of the five expressions above ($\phi_1, \phi_2, p_1, p_2, d_{12}, b$ as defined in `# Algorithm`):

```rust
/// Quartic coefficients [a4, a3, a2, a1, a0] in cos(theta).
fn quartic_coeffs(phi1: f64, phi2: f64, p1: f64, p2: f64, d12: f64, b: f64) -> [f64; 5] {
    let (p1_2, p2_2) = (p1 * p1, p2 * p2);
    let (phi1_2, phi2_2) = (phi1 * phi1, phi2 * phi2);
    let (d2, b2) = (d12 * d12, b * b);
    let a4 = -phi2_2 * p2_2 * p2_2 - phi1_2 * p2_2 * p2_2 - p2_2 * p2_2;
    let a3 = 2.0 * p2_2 * p2 * d12 * b + 2.0 * phi2_2 * p2_2 * p2 * d12 * b
        - 2.0 * phi1 * phi2 * p2_2 * p2 * d12;
    let a2 = -phi2_2 * p1_2 * p2_2 - phi2_2 * p2_2 * d2 * b2 - phi2_2 * p2_2 * d2
        + phi2_2 * p2_2 * p2_2 + phi1_2 * p2_2 * p2_2 + 2.0 * p1 * p2_2 * d12
        + 2.0 * phi1 * phi2 * p1 * p2_2 * d12 * b - phi1_2 * p1_2 * p2_2
        + 2.0 * phi2_2 * p1 * p2_2 * d12 - p2_2 * d2 * b2 - 2.0 * p1_2 * p2_2;
    let a1 = 2.0 * p1_2 * p2 * d12 * b + 2.0 * phi1 * phi2 * p2_2 * p2 * d12
        - 2.0 * phi2_2 * p2_2 * p2 * d12 * b - 2.0 * p1 * p2 * d2 * b;
    let a0 = -2.0 * phi1 * phi2 * p1 * p2_2 * d12 * b + phi2_2 * p2_2 * d2
        + 2.0 * p1_2 * p1 * d12 - p1_2 * d2 + phi2_2 * p1_2 * p2_2 - p1_2 * p1_2
        - 2.0 * phi2_2 * p1 * p2_2 * d12 + phi1_2 * p1_2 * p2_2
        + phi2_2 * p2_2 * d2 * b2;
    [a4, a3, a2, a1, a0]
}
```

The remaining steps are closed-form: a quartic root finder (Ferrari), $\cot\alpha$ from the root, and the matrix products $\mathbf{C} = \mathbf{P}_1 + \mathbf{N}^\top\mathbf{C}^\eta$ and $\mathbf{R} = \mathbf{N}^\top\mathbf{Q}^\top\mathbf{T}$.

# Remarks

- The solver is closed-form: the quartic in $\cos\theta$ is solved by Ferrari's closed form, and each root gives exactly one $\cot\alpha$.
- Up to four solutions arise; the fourth correspondence disambiguates them by back-projection. The three-point problem alone cannot select one.
- The solver fails when $\mathbf{P}_1, \mathbf{P}_2, \mathbf{P}_3$ are collinear, because the frame $\eta$ is undefined, and when $\mathbf{f}_1 \parallel \mathbf{f}_2$, because $\mathbf{t}_z$ and $b$ are undefined. In the benchmark of Persson and Nordberg, the public implementation also failed through a rare cancellation of terms that causes a division by zero in a nondegenerate configuration, and occasionally returned NaN (Lambda Twist paper, Sec. 4.2, 4.4).
- The standard pipeline described by the paper uses P3P inside a RANSAC loop to remove outliers, then a PnP method on the inliers, optionally followed by nonlinear refinement. Being minimal, the solver is a hypothesis generator rather than an estimator for many noisy points.
- Reported comparison with Gao's P3P solver, extended by the authors with an SVD alignment so both return absolute pose, in the paper's own synthetic experiments (virtual calibrated camera, $640 \times 480$, focal length 800 px, principal point $(320, 240)$, random triplets from 1'000 points uniform in a $4\times4\times4$ volume, camera at $(0,0,6)^\top$ looking down; Sec. 3): about 15 times faster, 2 microseconds per solve on a 2.8 GHz dual-core laptop (Sec. 3.2); with 50'000 noise-free runs the error distribution is more concentrated near the smallest errors, on a $10^{-13}$ scale (Sec. 3.1, Fig. 5); with 0 to 5 px pixel noise, 1'000 runs per level, accuracy and precision are comparable, Gao's translation statistics showing occasional single high-error outliers (Sec. 3.3, Fig. 7). The experiments are synthetic only and do not include real images, planar configurations or outlier data.

## When to choose Kneip P3P over Lambda Twist

The only head-to-head evidence is the benchmark of Persson and Nordberg, the authors of [Lambda Twist](/atlas/lambda-twist-p3p) (Table 1): $10^7$ noise-free synthetic samples, a failure being an error above the paper's threshold, one machine and one set of compiler flags, with Kneip's public C++ implementation. Kneip's public implementation always outputs four solutions, not all of them valid, so the benchmark authors added a post-processing step that discards invalid ones; its 40 ns is included in Kneip's time.

| | Kneip P3P | Lambda Twist |
|---|---|---|
| Mean time | 1042 ns | 278 ns |
| Failures | 5027 | 32 |
| Unique solutions | 16,909,306 | 16,934,510 |

On every sample Lambda Twist's error was lower than Kneip's, and every sample on which Lambda Twist failed was also a failure for Kneip's solver (Sec. 4.2, 4.4). The paper attributes the difference in unique solutions largely, but not entirely, to samples on which Kneip's solver finds no accurate solution, and states that excluding the post-processing time does not change the ranking (Sec. 4.3, 4.4).

No comparison on noisy data is reported there. Kneip's own paper evaluates under image noise, but against Gao's solver, as reported above. Structural differences, which the benchmark does not test separately: Kneip's solver solves one quartic in closed form (Ferrari), with no iterative step described in its paper, whereas Lambda Twist finds one real root of a cubic by Newton–Raphson and refines the three depths with a few Gauss–Newton steps; and Kneip's solver computes the pose directly, without first solving for the three depths, whereas Lambda Twist solves for the depths and then obtains the rotation in closed form as $\mathbf{R} = \mathbf{Y}\mathbf{X}^{-1}$, not by an SVD or quaternion alignment. Persson and Nordberg argue that a single iteratively found cubic root is numerically more stable than the roots of a quartic, whose accuracy degrades at the repeated roots that duplicate solutions produce.

This page's inference: prefer Lambda Twist where the benchmark's speed, failure counts and per-sample accuracy matter, and Kneip's solver only where a closed form with no iterative step is wanted for its own sake; no tested benefit of that property is reported, and neither solver has been compared with the other on noisy data.

# References

1. L. Kneip, D. Scaramuzza, R. Siegwart. *A Novel Parametrization of the Perspective-Three-Point Problem for a Direct Computation of Absolute Camera Position and Orientation.* IEEE Conference on Computer Vision and Pattern Recognition (CVPR), 2011. [CVPR11_kneip.pdf](https://rpg.ifi.uzh.ch/docs/CVPR11_kneip.pdf)
2. M. Persson, K. Nordberg. *Lambda Twist: An Accurate Fast Robust Perspective Three Point (P3P) Solver.* European Conference on Computer Vision (ECCV), 2018. [CVF open access](https://openaccess.thecvf.com/content_ECCV_2018/papers/Mikael_Persson_Lambda_Twist_An_ECCV_2018_paper.pdf)
