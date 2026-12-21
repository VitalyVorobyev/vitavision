---
title: "Iterative Closest Point (ICP) Registration"
date: 2026-12-13
summary: "Register a 3-D data shape to a model shape by alternating closest-point matching with a closed-form least-squares rigid motion (unit-quaternion eigenproblem), with a monotone-convergence guarantee to a local minimum, a line-search acceleration, and global matching by multiple initial rotations."
tags: ["classical", "optimization", "linear-algebra"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [object-pose-estimation]
failureModes: []
relations:
  - type: feeds_into
    target: kinectfusion
    confidence: medium
    caution: "KinectFusion tracks with a point-to-plane, projective-association ICP variant against the fused model, not Besl–McKay point-to-point."
sources:
  primary: besl1992-icp
  notes: |
    Besl and McKay, IEEE TPAMI 14(2), 1992. Closest-point operator per
    representation (eqs. 1-20); quaternion registration via the 4x4
    matrix Q(Sigma_px) (eqs. 21-27); ICP loop and termination d_k - d_{k+1}
    < tau (eqs. 28-30); convergence theorem (eqs. 31-35); accelerated ICP
    with angle test delta-theta = 10 degrees and line/parabola extrapolation
    (eqs. 36-41); initial-state sets and occlusion factor 1/sqrt(2)
    (eqs. 42-47); experiments in Sec. VI (Table I).
---

# Goal

Estimate the rigid motion (rotation $\mathbf{R}$, translation $\mathbf{t}$, six degrees of freedom) that registers a data shape $P$ to a model shape $X$ without known point correspondences. The data shape is reduced to a point set; the model may be a point set, a set of line segments, a set of triangles, or an implicit or parametric curve or surface, since the method requires only a procedure that returns the closest model point to a given point. The criterion is the mean-square distance from the transformed data points to the model. The defining property is that each iteration pairs two steps, closest-point matching and a closed-form least-squares motion, each of which cannot increase the error, so the error sequence converges monotonically to a local minimum.

# Algorithm

Let $P = \{\mathbf{p}_i\}_{i=1}^{N_p}$ denote the data points and $P_0$ the original, untransformed data.
Let $X$ denote the model shape, with $N_x$ primitives (points, segments or triangles) when it is a simplex set.
Let $\mathbf{q} = [\mathbf{q}_R \mid \mathbf{q}_T]^\top$ denote the 7-vector registration state: $\mathbf{q}_R = [q_0\ q_1\ q_2\ q_3]^\top$ is a unit quaternion with $q_0 \ge 0$, $\mathbf{q}_T = [q_4\ q_5\ q_6]^\top$ is the translation, and $R(\mathbf{q}_R)$ is the rotation matrix.
Let $\mathbf{y}_i$ denote the model point matched to $\mathbf{p}_i$, $Y = C(P, X)$ the set of matches, $d_k$ the mean-square error after the least-squares step of iteration $k$, and $\tau > 0$ the termination threshold.

## Closest point

:::definition[Point-to-model distance]
The distance from a point $\mathbf{p}$ to a shape $X$ is the minimum over its members, and the closest-point operator returns the minimising point:

$$
d(\mathbf{p}, X) = \min_{\mathbf{x} \in X} \lVert \mathbf{x} - \mathbf{p} \rVert, \qquad Y = C(P, X).
$$
:::

For a point set $A = \{\mathbf{a}_i\}$, $d(\mathbf{p}, A) = \min_i d(\mathbf{p}, \mathbf{a}_i)$. For a line segment $l$ with end points $\mathbf{r}_1, \mathbf{r}_2$, and for a triangle $t$ with vertices $\mathbf{r}_1, \mathbf{r}_2, \mathbf{r}_3$:

$$
\begin{aligned}
d(\mathbf{p}, l) &= \min_{u + v = 1,\ u, v \in [0,1]} \lVert u\,\mathbf{r}_1 + v\,\mathbf{r}_2 - \mathbf{p} \rVert, \\
d(\mathbf{p}, t) &= \min_{u + v + w = 1,\ u, v, w \in [0,1]} \lVert u\,\mathbf{r}_1 + v\,\mathbf{r}_2 + w\,\mathbf{r}_3 - \mathbf{p} \rVert.
\end{aligned}
$$

Both have closed-form solutions; for a set of segments or triangles the distance is the minimum over members. For a parametric entity $\mathbf{r}(\mathbf{u})$ (curve: $\mathbf{u} \in \mathbb{R}$; surface: $\mathbf{u} \in \mathbb{R}^2$) there is no closed form: a polyline or triangle approximation, deviating from the entity by at most a prescribed $\delta$ and tagged with parameter values at its vertices, supplies a starting parameter $\mathbf{u}_0$, and Newton's method minimises $f(\mathbf{u}) = \lVert \mathbf{r}(\mathbf{u}) - \mathbf{p} \rVert^2$ with $\mathbf{u}_{k+1} = \mathbf{u}_k - [\nabla\nabla^\top f(\mathbf{u}_k)]^{-1} \nabla f(\mathbf{u}_k)$. The paper reports one to five Newton iterations, typically three, for a reasonably small $\delta$. For an implicit entity $g(\mathbf{r}) = 0$ the problem is $\min \lVert \mathbf{r} - \mathbf{p} \rVert^2$ subject to $g(\mathbf{r}) = 0$, solved through the Lagrange system $\nabla f + \lambda^\top \nabla g = 0$, $g = 0$.

## Least-squares registration step

For corresponding sets ($\mathbf{p}_i \leftrightarrow \mathbf{x}_i$, $N_x = N_p$) the objective is

$$
f(\mathbf{q}) = \frac{1}{N_p} \sum_{i=1}^{N_p} \lVert \mathbf{x}_i - R(\mathbf{q}_R)\,\mathbf{p}_i - \mathbf{q}_T \rVert^2 .
$$

The quaternion solution follows Horn, as cited in the paper. With centres of mass $\boldsymbol{\mu}_p = \frac{1}{N_p}\sum_i \mathbf{p}_i$ and $\boldsymbol{\mu}_x = \frac{1}{N_x}\sum_i \mathbf{x}_i$:

:::definition[Cross-covariance]
$$
\Sigma_{px} = \frac{1}{N_p} \sum_i (\mathbf{p}_i - \boldsymbol{\mu}_p)(\mathbf{x}_i - \boldsymbol{\mu}_x)^\top = \frac{1}{N_p} \sum_i \mathbf{p}_i \mathbf{x}_i^\top - \boldsymbol{\mu}_p \boldsymbol{\mu}_x^\top .
$$
:::

Let $A_{ij} = (\Sigma_{px} - \Sigma_{px}^\top)_{ij}$ and $\Delta = [A_{23}\ A_{31}\ A_{12}]^\top$.

:::definition[Symmetric matrix $Q(\Sigma_{px})$]
$$
Q(\Sigma_{px}) =
\begin{bmatrix}
\operatorname{tr}\Sigma_{px} & \Delta^\top \\
\Delta & \Sigma_{px} + \Sigma_{px}^\top - \operatorname{tr}(\Sigma_{px})\, I_3
\end{bmatrix}.
$$
:::

The rotation quaternion $\mathbf{q}_R$ is the unit eigenvector of the maximum eigenvalue of $Q(\Sigma_{px})$, and the translation follows from the centroids:

$$
R(\mathbf{q}_R) =
\begin{bmatrix}
q_0^2 + q_1^2 - q_2^2 - q_3^2 & 2(q_1 q_2 - q_0 q_3) & 2(q_1 q_3 + q_0 q_2) \\
2(q_1 q_2 + q_0 q_3) & q_0^2 + q_2^2 - q_1^2 - q_3^2 & 2(q_2 q_3 - q_0 q_1) \\
2(q_1 q_3 - q_0 q_2) & 2(q_2 q_3 + q_0 q_1) & q_0^2 + q_3^2 - q_1^2 - q_2^2
\end{bmatrix},
\qquad
\mathbf{q}_T = \boldsymbol{\mu}_x - R(\mathbf{q}_R)\,\boldsymbol{\mu}_p .
$$

The step costs $O(N_p)$ and is written $(\mathbf{q}, d_{ms}) = Q(P, X)$ with $d_{ms}$ the mean-square matching error. The paper prefers the quaternion form to an SVD of the cross-covariance matrix in two and three dimensions because it excludes reflections; the SVD form generalises to $n > 3$.

## Procedure

:::algorithm[Iterative closest point]
::input[Data points $P$; model $X$ with a closest-point procedure; threshold $\tau > 0$.]
::output[Registration state $\mathbf{q}$ and final mean-square error $d$.]

1. Set $P_0 = P$, $\mathbf{q}_0 = [1,0,0,0,0,0,0]^\top$, $k = 0$. Registration vectors are defined relative to $P_0$, so the last one is the complete transformation.
2. Compute the closest points $Y_k = C(P_k, X)$.
3. Compute $(\mathbf{q}_k, d_k) = Q(P_0, Y_k)$.
4. Apply the motion to the original data: $P_{k+1} = \mathbf{q}_k(P_0)$.
5. If $d_k - d_{k+1} < \tau$, stop; otherwise set $k \leftarrow k + 1$ and go to step 2.
:::

A dimensionless threshold is obtained by replacing $\tau$ with $\tau\sqrt{\operatorname{tr}\Sigma_x}$, where $\Sigma_x$ is the covariance of the model.

## Convergence

:::theorem[Monotone convergence]
The ICP algorithm always converges monotonically to a local minimum of the mean-square distance objective.
:::

Proof idea. Let $e_k = \frac{1}{N_p}\sum_i \lVert \mathbf{y}_{ik} - \mathbf{p}_{ik} \rVert^2$ be the error of the closest-point matches for $P_k = \mathbf{q}_k(P_0)$, and $d_k = \frac{1}{N_p}\sum_i \lVert \mathbf{y}_{ik} - R(\mathbf{q}_{kR})\,\mathbf{p}_{i0} - \mathbf{q}_{kT} \rVert^2$ the error after the least-squares step with the same matches. Then $d_k \le e_k$, since the identity would otherwise beat the least-squares motion. Applying $\mathbf{q}_k$ with the matches kept leaves the error at $d_k$. Recomputing the closest points cannot lengthen any match, $\lVert \mathbf{y}_{i,k+1} - \mathbf{p}_{i,k+1} \rVert \le \lVert \mathbf{y}_{ik} - \mathbf{p}_{i,k+1} \rVert$, so

$$
0 \le d_{k+1} \le e_{k+1} \le d_k \le e_k \quad \text{for all } k .
$$

A non-increasing sequence bounded below converges. The step $e_{k+1} \le d_k$ (the per-point inequality above) relies on $C$ returning the exact closest point, and $d_{k+1} \le e_{k+1}$ on the least-squares step being exact; it follows from the proof (the paper does not discuss it) that approximate closest points are not covered by the guarantee. The guarantee is convergence of the error to a local minimum, not to the global one. Experimentally the paper finds fast convergence during the first iterations and slow convergence near the minimum, with 30 to 50 iterations reaching an error of about 0.1% of the model size.

## Accelerated ICP

Let $\Delta\mathbf{q}_k = \mathbf{q}_k - \mathbf{q}_{k-1}$ be the difference vector in the 7-D state space and

$$
\theta_k = \arccos \frac{\Delta\mathbf{q}_k^\top \Delta\mathbf{q}_{k-1}}{\lVert \Delta\mathbf{q}_k \rVert\, \lVert \Delta\mathbf{q}_{k-1} \rVert} .
$$

When $\theta_k < \delta\theta$ and $\theta_{k-1} < \delta\theta$ (the paper suggests $\delta\theta = 10^\circ$), the last three states are well aligned and an extrapolation along $\Delta\mathbf{q}_k$ is tried. With errors $d_k, d_{k-1}, d_{k-2}$ at arc-length arguments $v_k = 0$, $v_{k-1} = -\lVert\Delta\mathbf{q}_k\rVert$, $v_{k-2} = -\lVert\Delta\mathbf{q}_{k-1}\rVert + v_{k-1}$, fit a line and a parabola

$$
d_1(v) = c_1 v + b_1, \qquad d_2(v) = a_2 v^2 + b_2 v + c_2 ,
$$

with candidate steps given by the zero of the line and the extremum of the parabola:

$$
v_1 = -\frac{b_1}{c_1} > 0, \qquad v_2 = -\frac{b_2}{2 a_2}.
$$

With a cap $v_{\max}$, the update $\mathbf{q}'_k = \mathbf{q}_k + v\,\Delta\mathbf{q}_k / \lVert\Delta\mathbf{q}_k\rVert$ uses

- $v = v_2$ if $0 < v_2 < v_1 < v_{\max}$ or $0 < v_2 < v_{\max} < v_1$ (parabola);
- $v = v_1$ if $0 < v_1 < v_2 < v_{\max}$, or $0 < v_1 < v_{\max} < v_2$, or ($v_2 < 0$ and $0 < v_1 < v_{\max}$) (line);
- $v = v_{\max}$ if $v_1 > v_{\max}$ and $v_2 > v_{\max}$,

and then $P_{k+1} = \mathbf{q}'_k(P_0)$. The paper sets $v_{\max} = 25\,\lVert\Delta\mathbf{q}_k\rVert$ (found experimentally) and reports that a run of more than 50 basic iterations is typically reduced to 15 or 20. An update that worsens the error can be ignored to be rigorous; the authors did not need to handle overshoot in their experience.

## Global matching

Convergence is to the local minimum of the starting basin. The state space $\Omega$ (six-dimensional, with $q_0 = \sqrt{1 - q_1^2 - q_2^2 - q_3^2}$) is partitioned into disjoint equivalence classes, one per element of a finite set $\Psi(X,P) = \{\psi_n\}_{n=1}^{N_m}$ of local minima. The global minimum is reached only if at least one initial state lies in the correct class. A guarantee would need exhaustive sampling; a $20^6$ hypervoxel grid requires an 8-Mbyte array for a single object. In practice the paper runs ICP from a set of initial rotations and keeps the best result.

- **Initial translation.** If $\alpha_1\sqrt{\operatorname{tr}\Sigma_x} \le \sqrt{\operatorname{tr}\Sigma_p} \le \sqrt{\operatorname{tr}\Sigma_x}$ with occlusion factor $\alpha_1 = 1/\sqrt{2} \approx 0.71$, multiple initial translations are generally unnecessary, as long as enough initial rotations are used. Translation may be omitted (rotations about $\boldsymbol{\mu}_p$) or the two centres of mass may be made to coincide first; the paper found no difference with, for example, 24 rotations, and pre-translation saves 2 to 4 iterations of about 20.
- **Few states.** Let $p_x \ge p_y \ge p_z$ and $r_x \ge r_y \ge r_z$ be the square roots of the eigenvalues of $\Sigma_p$ and $\Sigma_x$. If $p_y \le \alpha_2 p_x$, $p_z \le \alpha_2 p_y$, $r_y \le \alpha_2 r_x$, $r_z \le \alpha_2 r_y$ with $\alpha_2 = 1/\sqrt{2}$, the identity and the three $180^\circ$ rotations about the eigenvector axes (four rotations) suffice for a wide class of models. If two eigenvalues are nearly equal only rotations about the unambiguous axis need be expanded; if all three are similar, the northern hemisphere of the unit 4-sphere is sampled uniformly.
- **Rotation sets.** 12 (tetrahedral), 24 (octahedral) or 60 (icosahedral) group rotations; 40 states from nested loops with $q_0 \in \{1, 0\}$ and $q_1, q_2, q_3 \in \{+1, 0, -1\}$ (first nonzero component positive); 312 states with $q_0 \in \{1, 0.5, 0\}$ and $q_1, q_2, q_3 \in \{1, 0.5, 0, -0.5, -1\}$; or the 60 icosahedral states refined by a 1-to-4 triangle split. The more complicated the object, the more initial states are needed. For any fixed rotation set a shape can be constructed (a sphere with thin spikes) that ICP with that set fails to register.

# Implementation

One registration step for given correspondences, in Rust with a Jacobi eigen-decomposition of the symmetric $4 \times 4$ matrix $Q(\Sigma_{px})$:

```rust
/// One registration step: rotation R and translation t minimising
/// (1/N) Σ ||x_i − R p_i − t||² for fixed correspondences p[i] ↔ x[i] (N ≥ 3, not collinear).
fn register_step(p: &[[f64; 3]], x: &[[f64; 3]]) -> ([[f64; 3]; 3], [f64; 3]) {
    let n = p.len() as f64;
    let mean = |v: &[[f64; 3]]| [0, 1, 2].map(|a| v.iter().map(|w| w[a]).sum::<f64>() / n);
    let (mp, mx) = (mean(p), mean(x));
    // Σ_px = (1/N) Σ (p_i − μ_p)(x_i − μ_x)ᵀ, accumulated centred (no cancellation far from the origin)
    let mut s = [[0.0; 3]; 3];
    for (pi, xi) in p.iter().zip(x) {
        for a in 0..3 { for b in 0..3 { s[a][b] += (pi[a] - mp[a]) * (xi[b] - mx[b]) / n; } }
    }
    // Q(Σ_px) = [[tr Σ, Δᵀ], [Δ, Σ + Σᵀ − tr Σ·I]], Δ = [A23 A31 A12]ᵀ, A = Σ − Σᵀ
    let tr = s[0][0] + s[1][1] + s[2][2];
    let d = [s[1][2] - s[2][1], s[2][0] - s[0][2], s[0][1] - s[1][0]];
    let mut q = [[0.0; 4]; 4];
    q[0][0] = tr;
    for a in 0..3 {
        q[0][a + 1] = d[a]; q[a + 1][0] = d[a];
        for b in 0..3 { q[a + 1][b + 1] = s[a][b] + s[b][a] - if a == b { tr } else { 0.0 }; }
    }
    // Jacobi eigen-decomposition of the symmetric 4×4 matrix; v accumulates eigenvectors (columns).
    let mut v = [[0.0; 4]; 4]; for i in 0..4 { v[i][i] = 1.0; }
    for _ in 0..50 { for i in 0..3 { for j in i + 1..4 {
        if q[i][j].abs() < 1e-300 { continue; }
        let th = (q[j][j] - q[i][i]) / (2.0 * q[i][j]);
        let t = th.signum() / (th.abs() + (th * th + 1.0).sqrt());
        let (c, sn) = (1.0 / (t * t + 1.0).sqrt(), t / (t * t + 1.0).sqrt());
        for m in [&mut q, &mut v] { for k in 0..4 { let (a, b) = (m[k][i], m[k][j]); m[k][i] = c * a - sn * b; m[k][j] = sn * a + c * b; } }
        for k in 0..4 { let (a, b) = (q[i][k], q[j][k]); q[i][k] = c * a - sn * b; q[j][k] = sn * a + c * b; }
    } } }
    let m = (0..4).max_by(|&a, &b| q[a][a].partial_cmp(&q[b][b]).unwrap()).unwrap();
    let (q0, q1, q2, q3) = (v[0][m], v[1][m], v[2][m], v[3][m]); // unit quaternion, max eigenvalue
    let r = [
        [q0*q0+q1*q1-q2*q2-q3*q3, 2.0*(q1*q2-q0*q3), 2.0*(q1*q3+q0*q2)],
        [2.0*(q1*q2+q0*q3), q0*q0+q2*q2-q1*q1-q3*q3, 2.0*(q2*q3-q0*q1)],
        [2.0*(q1*q3-q0*q2), 2.0*(q2*q3+q0*q1), q0*q0+q3*q3-q1*q1-q2*q2],
    ];
    let t = [0, 1, 2].map(|a| mx[a] - (0..3).map(|b| r[a][b] * mp[b]).sum::<f64>());
    (r, t)
}
```

The ICP loop calls this with $\mathbf{x}_i = \mathbf{y}_i$, the closest model points to the current $P_k$, and applies the result to $P_0$. With fewer than three points or collinear points the largest eigenvalue of $Q(\Sigma_{px})$ is repeated and the rotation about the line is undetermined; the snippet then returns one of the equally good rotations, not necessarily the one closest to the identity.

# Remarks

- Cost: the closest point is $O(N_x)$ in the worst case and expected $O(\log N_x)$ with a suitable search structure; for all of $P$ one iteration is $O(N_p N_x)$ worst case and $O(N_p \log N_x)$ on average; the quaternion step is $O(N_p)$. Global matching with $N_q$ initial rotations costs $O(N_q N_x N_p)$; local matching with $N_t$ initial translations adds a factor $N_t$.
- Local minimum only: with several initial states the result is the best of the converged runs, and the paper states ICP "may or may not converge" to the desired global minimum. A complicated shape such as a very fine-featured one, or very localised matching (1% of the shape or less), degrades toward brute-force template matching.
- The data shape must match a subset of the model: the method is not useful when the data include a significant number of points that do not correspond to the model, and if data points from two shapes are intermixed the registrations are wrong, although a minor misgrouping of nearby points usually has a minor effect. Gross statistical outliers are not handled, and outlier removal is a preprocessing step. Local matching with a small allowable occlusion (10% or less) needs many more initial translations.
- Equal measurement uncertainty is assumed; weighted least squares is not directly supported by the quaternion or SVD solution. The motion is rigid with a proper rotation only.
- Model-representation independence is the main strength: any shape with an exact closest-point routine is admissible, with no feature extraction and no derivatives of the shape.
- Reported experiments (single-processor 1.6 Mflops machine, 1992; counts of iterations and errors only, not performance claims):
  - Table I point sets: 8 data points registered to an 11-point model set (the first a rigidly moved subset of the second). One initial rotation and one initial translation, six iterations: translation $(-48.078, 6.65685, 119.479)$, rotation axis $(0.0321865, 0.998188, -0.0508331)$, angle $55.7188^\circ$, RMS error $0.437608$ mm. Brute-force enumeration of correspondences needs $11!/3! = 6\,652\,800$ registrations, against $14\,400$ operations for 24 translations by 60 rotations by 10 iterations (ratio $462{:}1$; 1440 initial states).
  - B-spline space curve ($2.3 \times 2 \times 1$ units) as a 64-point polyline, Gaussian noise $\sigma = 0.1$ per coordinate, more than half cut off, 12 rotations by 6 translations (72 states): residual translation $(0.023540, 0.006925, -0.015471)$.
  - Bezier patch ($3 \times 3 \times 1$ box, 450 triangles), 250 random points with $\sigma = 0.1$ per direction, 24 initial rotations: residual translation $(-0.057329, 0.013923, 0.018430)$. A 138-point subset, 24 rotations by 6 translations: $(-0.166476, 0.159480, 0.128289)$, less precise.
  - Laser-scanned mask (90 mm object): 8442 triangles (4221 quadrilaterals) as model, 2546 thinned data points, six iterations on each of 24 initial states and full iteration on the best; all trial positionings converged, to 0.59 mm RMS. Against a parametric model of 97 cubic Bezier patches the expected error was about 1.2 mm but 3.4 mm resulted, until points whose point-to-surface vector was not within a few degrees of the surface normal were ignored. In a final test with about 30% of the points deleted (1781 remaining), the registration still locked in, with a slightly improved RMS distance in less time than the full set.
  - Terrain model (45 900 triangles; 13 655 points from 56 planar cuts, about 60% of the surface area), 24 initial rotations and one translation: residual translation $(-11.330336, 1.404177, 0.934043)$.

# References

1. P. J. Besl, N. D. McKay. *A method for registration of 3-D shapes.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 14(2):239-256, 1992. [doi:10.1109/34.121791](https://doi.org/10.1109/34.121791)
