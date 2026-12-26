---
title: "Orthogonal Iteration: Globally Convergent PnP"
date: 2026-12-13
summary: "Iterative solver for calibrated Perspective-n-Point pose from n ≥ 3 correspondences: minimise an object-space collinearity error by alternating a closed-form translation with an SVD absolute-orientation update that keeps the rotation exactly orthogonal."
tags: ["pose-estimation", "classical", "optimization"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pinhole-camera-model, pose-estimation, svd-null-space]
failureModes: []
relations:
  - type: compared_with
    target: epnp
    confidence: high
    caution: "Evidence is EPnP's own MATLAB tests: EPnP is about 10–30× faster; this method beats unrefined EPnP on well-spread points but fails more often off-centre, from its weak-perspective start."
  - type: feeds_into
    target: schweighofer-pinz-planar-pose
    confidence: medium
    caution: "The planar method runs an iterative solver, in its experiments this one, for the first pose and to refine each candidate; it reuses the object-space error and closed-form translation."
sources:
  primary: lu2000-orthogonal-iteration
  references:
    - lepetit2009-epnp
  notes: |
    Lu, Hager, Mjolsness, TPAMI 22(6), 2000. Object-space collinearity
    error E(R,t) = sum ||(I - V_i)(R p_i + t)||^2 (Eqs. 17-19), closed-form
    t(R) (Eq. 20), iteration R(k+1) = argmax tr(R^t M) with
    M = sum q'_i p'_i^t, targets V_i(R(k) p_i + t(R(k))) (Eqs. 24-27); SVD
    step read as R = U V^t for M = U Sigma V^t (checked algebraically and
    numerically). Convergence: strict decrease of E to a fixed point
    (Eq. 33). Weak-perspective initialisation (Eqs. 34-40). Experiments
    are synthetic (Sec. 4.1, 4.2); figure-read values are approximate.
---

# Goal

Recover the pose of a calibrated camera from $n \geq 3$ noncollinear 3-D reference points $\mathbf{p}_i = (x_i, y_i, z_i)^\top$ given in an object frame and their observed image points $\hat{\mathbf{v}}_i = (\hat u_i, \hat v_i, 1)^\top$, written as homogeneous normalised coordinates on the plane $z' = 1$ of the camera frame (centre of projection at the origin, optical axis along $+z$). Output: a rotation $R \in SO(3)$ and a translation $\mathbf{t} \in \mathbb{R}^3$ that map object coordinates to camera coordinates, $\mathbf{q}_i = R\mathbf{p}_i + \mathbf{t}$. The defining property is the error that is minimised: the squared distance between each camera-frame point and the line of sight of its image point (an object-space collinearity error), which turns every iteration into an absolute-orientation problem solved by SVD, so the rotation is exactly orthogonal at every step and needs no Euler-angle parameterisation.

# Algorithm

Let $\mathbf{p}_i \in \mathbb{R}^3$, $i = 1, \ldots, n$, denote the reference points in the object frame.
Let $\hat{\mathbf{v}}_i = (\hat u_i, \hat v_i, 1)^\top$ denote the observed image point of $\mathbf{p}_i$ in normalised camera coordinates; the internal calibration (lens distortion and metric-to-pixel mapping) is known and removed beforehand.
Let $R \in SO(3)$ and $\mathbf{t} \in \mathbb{R}^3$ denote the rotation and translation mapping object coordinates to camera coordinates.
Let $\mathbf{q}_i = R\mathbf{p}_i + \mathbf{t}$ denote the reference point in camera coordinates.
Let $\hat V_i$ denote the line-of-sight projection matrix of the observation $\hat{\mathbf{v}}_i$.
Let $k$ index iterations, so $R^{(k)}$, $\mathbf{t}^{(k)}$ and $\mathbf{q}_i^{(k)} = R^{(k)}\mathbf{p}_i + \mathbf{t}^{(k)}$ are the current estimates.

:::definition[Line-of-sight projection matrix]
The orthogonal projector onto the ray through the origin and the observed image point; it is symmetric and idempotent.

$$
\hat V_i = \frac{\hat{\mathbf{v}}_i \hat{\mathbf{v}}_i^\top}{\hat{\mathbf{v}}_i^\top \hat{\mathbf{v}}_i}.
$$
:::

A camera-frame point lies on its line of sight exactly when $\mathbf{q}_i = \hat V_i \mathbf{q}_i$. The residual is the component of $\mathbf{q}_i$ orthogonal to the line of sight.

:::definition[Object-space collinearity error]
The error vector of point $i$ is $\mathbf{e}_i = (I - \hat V_i)(R\mathbf{p}_i + \mathbf{t})$, and the objective is its summed squared norm.

$$
E(R, \mathbf{t}) = \sum_{i=1}^{n} \bigl\| (I - \hat V_i)(R\mathbf{p}_i + \mathbf{t}) \bigr\|^2 .
$$
:::

For fixed $R$, $E$ is quadratic in $\mathbf{t}$, and setting $\partial E / \partial \mathbf{t} = 0$ gives the optimal translation in closed form.

:::definition[Optimal translation]
$$
\mathbf{t}(R) = \frac{1}{n}\Bigl(I - \frac{1}{n}\sum_{j=1}^{n} \hat V_j\Bigr)^{-1} \sum_{j=1}^{n} (\hat V_j - I)\, R\mathbf{p}_j .
$$

The matrix $I - \frac1n\sum_j \hat V_j$ is positive definite unless all scene points project to the same image point, so the inverse exists in every non-degenerate configuration.
:::

Substituting $\mathbf{t}(R)$ and defining the targets $\mathbf{q}_i(R) = \hat V_i\,(R\mathbf{p}_i + \mathbf{t}(R))$ gives $E(R) = \sum_i \|R\mathbf{p}_i + \mathbf{t}(R) - \mathbf{q}_i(R)\|^2$. This has the form of an absolute-orientation problem between the $\mathbf{p}_i$ and the points $\mathbf{q}_i(R)$, except that the targets depend on $R$, so $R$ has no closed-form minimiser. The iteration freezes the targets at the current estimate.

## Absolute-orientation step

For two point sets $\{\mathbf{p}_i\}$ and $\{\mathbf{y}_i\}$, let $\bar{\mathbf{p}}$ and $\bar{\mathbf{y}}$ denote the centroids and $\mathbf{p}_i' = \mathbf{p}_i - \bar{\mathbf{p}}$, $\mathbf{y}_i' = \mathbf{y}_i - \bar{\mathbf{y}}$ the centred points. The rotation minimising $\sum_i \|R\mathbf{p}_i + \mathbf{t} - \mathbf{y}_i\|^2$ maximises $\operatorname{tr}(R^\top M)$ with the cross-covariance matrix

$$
M = \sum_{i=1}^{n} \mathbf{y}_i'\, \mathbf{p}_i'^{\,\top}.
$$

With the SVD $M = U \Sigma V^\top$ the maximiser is

$$
R^\ast = U V^\top .
$$

The matching translation is $\mathbf{t}^\ast = \bar{\mathbf{y}} - R^\ast \bar{\mathbf{p}}$. The paper argues that $R^\ast$ is unique despite the non-uniqueness of the SVD. The paper defines $SO(3)$ as the set of $3\times 3$ orthogonal matrices and gives no determinant guard; as an implementation convention (not part of the paper), a reflection is avoided by replacing $R^\ast$ with $U\,\mathrm{diag}(1, 1, \det(UV^\top))\,V^\top$.

## Iteration

With $\mathbf{y}_i = \hat V_i\,\mathbf{q}_i^{(k)}$ as targets, the update is

$$
R^{(k+1)} = \arg\min_{R} \sum_i \bigl\| R\mathbf{p}_i + \mathbf{t} - \hat V_i \mathbf{q}_i^{(k)} \bigr\|^2 = \arg\max_{R} \operatorname{tr}\bigl(R^\top M(R^{(k)})\bigr), \qquad \mathbf{t}^{(k+1)} = \mathbf{t}(R^{(k+1)}),
$$

where $M(R^{(k)})$ is the cross-covariance matrix of the centred points $\mathbf{p}_i'$ and the centred targets $\hat V_i\mathbf{q}_i^{(k)}$. A solution is a fixed point $R^\ast$ of this map.

## Initialisation by weak perspective

The image points themselves are taken as the first hypothesised scene points, which poses an absolute-orientation problem between $\mathbf{p}_i$ and $\hat{\mathbf{v}}_i$. Under weak perspective the observations satisfy $\hat u_i \approx \frac1s(\mathbf{r}_1^\top\mathbf{p}_i + t_x)$ and $\hat v_i \approx \frac1s(\mathbf{r}_2^\top\mathbf{p}_i + t_y)$, where $\mathbf{r}_1^\top, \mathbf{r}_2^\top$ are the first two rows of $R$ and the scale $s$ is decoupled from $t_z$. The objective is $\sum_i \|R\mathbf{p}_i + \mathbf{t} - s\,\hat{\mathbf{v}}_i\|^2$. Writing $\hat{\mathbf{v}}_i'$ for the centred image points, the scale and translation are

$$
s = \sqrt{\frac{\sum_i \|\mathbf{p}_i'\|^2}{\sum_i \|\hat{\mathbf{v}}_i'\|^2}}, \qquad \mathbf{t} = s\,\bar{\hat{\mathbf{v}}} - R\bar{\mathbf{p}},
$$

and the rotation is independent of $s$. The translation used by the iteration, $\mathbf{t}(R)$, agrees approximately with this one when the scene points lie close to the optical axis and are distributed like a plane parallel to the image plane. A random rotation may be used instead; the only constraint on $R^{(0)}$ observed in the paper is that it does not produce a translation with negative $z$ component, that is, it must not place the object behind the camera.

## Convergence

The paper applies Luenberger's Global Convergence Theorem: the iteration map on the compact set $SO(3)$ is closed, and the object-space error decreases strictly at every iteration until a fixed point is reached. Convergence is global in the paper's sense: from an arbitrary admissible starting rotation the iteration reaches a solution, that is, a fixed point. The paper states explicitly that a fixed point need not be the true pose.

## Depth-dependent weighting

Because the error is measured in object space, points far from the camera carry more weight under homogeneous image noise, and the paper states that the global convergence is attained at the expense of a biased estimate. A scalar-weighted variant is described: with depths $d_i^{(k)}$ of the current camera-frame points, the sub-problem becomes $\sum_i (d_i^{(k)})^{-2}\,\|R\mathbf{p}_i + \mathbf{t} - \hat V_i\mathbf{q}_i^{(k)}\|^2$, solved by the same SVD step, under the assumption that the image error is identical for each coordinate. The paper reports no experiment with this variant.

## Procedure

:::algorithm[Orthogonal iteration]
::input[Reference points $\mathbf{p}_i$ ($i = 1, \ldots, n$, $n \geq 3$, noncollinear); normalised image points $\hat{\mathbf{v}}_i$; initial rotation $R^{(0)}$.]
::output[Rotation $R \in SO(3)$ and translation $\mathbf{t}$ with $\mathbf{q}_i = R\mathbf{p}_i + \mathbf{t}$.]

1. Compute $\hat V_i = \hat{\mathbf{v}}_i\hat{\mathbf{v}}_i^\top / (\hat{\mathbf{v}}_i^\top\hat{\mathbf{v}}_i)$ for every point.
2. Compute $\bar{\mathbf{p}}$ and $\mathbf{p}_i' = \mathbf{p}_i - \bar{\mathbf{p}}$ once; they do not change.
3. Initialise $R^{(0)}$ by weak perspective, that is, by steps 5 and 6 applied to $\mathbf{y}_i = \hat{\mathbf{v}}_i$ (so $M_0 = \sum_i \hat{\mathbf{v}}_i'\mathbf{p}_i'^{\,\top}$), or by any rotation that keeps the object in front of the camera, and set $\mathbf{t}^{(0)} = \mathbf{t}(R^{(0)})$. The centred image points have zero third coordinate, so $M_0$ has rank at most 2 and $UV^\top$ is not unique; use $U\,\mathrm{diag}(1, 1, \det(UV^\top))\,V^\top$ here so that $R^{(0)}$ is a rotation.
4. Form the targets $\mathbf{y}_i = \hat V_i(R^{(k)}\mathbf{p}_i + \mathbf{t}^{(k)})$, their centroid $\bar{\mathbf{y}}$ and the centred targets $\mathbf{y}_i'$.
5. Form $M = \sum_i \mathbf{y}_i'\mathbf{p}_i'^{\,\top}$ and its SVD $M = U\Sigma V^\top$.
6. Set $R^{(k+1)} = UV^\top$; when $M$ is rank-deficient (coplanar reference points, always for $n = 3$) use the guarded form $U\,\mathrm{diag}(1, 1, \det(UV^\top))\,V^\top$ as in step 3 (an implementation convention, not from the paper).
7. Set $\mathbf{t}^{(k+1)} = \mathbf{t}(R^{(k+1)})$ from the closed-form translation.
8. Repeat steps 4 to 7 until $R^{(k)}$ stops changing; evaluate $E$ to monitor the strict decrease.
:::

# Implementation

The per-iteration building blocks in Rust, the page's own illustration of the equations above: the projector $\hat V_i$, the target $\hat V_i(R\mathbf{p}_i + \mathbf{t})$, and the cross-covariance $M = \sum_i \mathbf{y}_i'\mathbf{p}_i'^{\,\top}$. The $3\times 3$ SVD of $M$ (giving $R = UV^\top$) and the solve for $\mathbf{t}(R)$ are standard dense operations and are not repeated.

```rust
type V3 = [f64; 3];
type M3 = [[f64; 3]; 3];

/// \hat V = v v^T / (v^T v)
fn projector(v: &V3) -> M3 {
    let d = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
    let mut m = [[0.0; 3]; 3];
    for a in 0..3 { for b in 0..3 { m[a][b] = v[a] * v[b] / d; } }
    m
}

fn mul(m: &M3, x: &V3) -> V3 {
    let mut y = [0.0; 3];
    for a in 0..3 { for b in 0..3 { y[a] += m[a][b] * x[b]; } }
    y
}

/// y_i = \hat V_i (R p_i + t): the frozen target of one iteration.
fn target(vh: &M3, r: &M3, p: &V3, t: &V3) -> V3 {
    let rp = mul(r, p);
    mul(vh, &[rp[0] + t[0], rp[1] + t[1], rp[2] + t[2]])
}

/// M = sum_i y'_i p'_i^T with centred points.
fn cross_cov(p: &[V3], y: &[V3]) -> M3 {
    let n = p.len() as f64;
    let c = |s: &[V3], a: usize| s.iter().map(|x| x[a]).sum::<f64>() / n;
    let (pc, yc) = ([c(p, 0), c(p, 1), c(p, 2)], [c(y, 0), c(y, 1), c(y, 2)]);
    let mut m = [[0.0; 3]; 3];
    for (pi, yi) in p.iter().zip(y) {
        for a in 0..3 { for b in 0..3 { m[a][b] += (yi[a] - yc[a]) * (pi[b] - pc[b]); } }
    }
    m
}
```

# Remarks

- Each iteration costs one $3\times 3$ SVD, one $3\times 3$ linear solve and $O(n)$ work to form the targets and $M$; the objective needs no Euler-angle parameterisation, and orthogonality is exact at every step rather than imposed after an unconstrained estimate.
- Convergence is to a fixed point, which need not be the true pose. The paper's experiments suggest few, if any, spurious local minima, and it states that the conditions under which the computed pose is unique are not determined. For uniqueness of the noiseless solution it cites "more than six" point correspondences.
- The object-space error is biased: far points are weighted more heavily under homogeneous image noise. The paper reports that the bias is noticeable only when the ratio of the distance to the camera over the object depth along the optical axis is below 3.5, where it suggests an unbiased method such as Levenberg-Marquardt may be preferable; rotation error is almost unaffected.
- Recovering the true pose, rather than merely reaching a solution, required in the paper's tests only that the starting rotation not place the object behind the camera; this is an empirical observation for the tested configurations, not a proved condition. The paper also notes that global convergence does not guarantee efficient convergence, or convergence at all, to the correct solution.
- The paper does not analyse planar reference sets or pose ambiguity (its tests use a 3-D box), tests no robust wrapper, and lists iteratively reweighted least squares as a possible extension for outliers.
- On planar targets the object-space error often has two local minima. The [Schweighofer–Pinz method](/atlas/schweighofer-pinz-planar-pose) wraps orthogonal iteration to compute both and keep the lower one.
- The paper gives no stopping tolerance, so the reported counts of iterations depend on the authors' unstated criterion.

## Reported experiments

All reported experiments are synthetic (the paper states that its implementations were also tested on real data but reports no such results). Values read from figures are approximate.

- Distance sweep (Sec. 4.1): the 8 corners of the box $[-5,5]^3$, Gaussian noise at SNR = 70 dB, 1,000 random rotations per point. Rotation error stays roughly 3 degrees at all distance-to-size ratios (Fig. 4, approximate). With random initialisation the rotation error is almost unchanged, the average translation error varies within 2 percent of the true translation (Figs. 5, 8), and about 10 iterations are needed against about 3 to 8 for the weak-perspective start (Fig. 3, approximate).
- Random-pose tests (Sec. 4.2): $N$ points uniform in $[-5,5]^3$, $t_x, t_y \in [5,15]$, $t_z \in [20,50]$, 1,000 trials per setting; outliers replace a fraction PO of the 3-D reference points by random 3-D points in the same box. There are three labelled tests (C1 to C3) plus timing runs at SNR = 60 dB, PO = 0 (Figs. 9 and 10). The comparators are a linear full-perspective method (Abdel-Aziz and Karara) and Levenberg-Marquardt (MINPACK-2 LMDIF).
- C1 ($N = 20$, PO = 0, SNR 30 to 70 dB; Figs. 11, 12): OI and LM coincide and the linear method is worse; at 30 dB the rotation error is about 2.5 degrees for OI against about 14 degrees for the linear method (Fig. 11, approximate).
- C2 ($N = 20$, SNR = 60 dB, PO 5 to 25 percent; Figs. 13, 14): OI, LM and the initial guess are plotted. Both OI and LM degrade as PO grows, OI stays below LM, and from PO = 10 percent upward the initial guess has a lower translation error than OI (Fig. 14, approximate). The initial guess also has a lower translation error than LM at every PO and a lower rotation error than LM at PO = 25 percent (Figs. 13, 14, approximate; rotation is plotted as a quaternion error). The linear method is not plotted in C2.
- C3 (PO = 0, SNR = 50 dB, $N$ 10 to 50; Figs. 15, 16): OI and LM are close and the linear method is much worse at small $N$ (about 26 degrees at $N = 10$, Fig. 15, approximate).
- Speed (Sec. 4.2.2, Figs. 9, 10): OI needs about 10 to 14 iterations over $N = 10$ to $50$ against about 15 to 55 for LM (approximate), and runs in about 0.02 to 0.05 s against about 0.4 to 0.9 s for LM on an SGI IRIS Indigo (MIPS R4400; approximate). The paper qualifies the speed gap: LM starts from OI's own initial solutions, the configurations are chosen so that weak perspective is poor (LM then behaves like steepest descent), and "the proposed method is as fast as LM when both are initialized with appropriate values". The paper reports typically five to ten iterations from general configurations and infers, without proof, quadratic-like local convergence.

## When to choose Orthogonal Iteration over EPnP

The only head-to-head evidence is Lepetit, Moreno-Noguer and Fua's, who call this method "LHM", always start it from weak perspective, and ran MATLAB on synthetic data; numbers are approximate.

**Where Orthogonal Iteration is ahead.** On points spread around the image centre, unrefined [EPnP](/atlas/epnp) is less accurate: mean rotation error is about 6 against about 15 percent at $n = 6$ and 15 pixels of noise (Fig. 5a), and about 4.7 against about 10 percent at $n = 5$ and 5 pixels (Fig. 5c). In the tilted planar case ($n = 10$, tilt 30°, noise 0 to 15 pixels, Fig. 7) about 2 to 9 percent of LHM solutions count as outliers (3-D error above an unstated threshold, attributed to pose ambiguity) against 15 to 27 percent for EPnP; accuracy on the rest is similar.

**Where EPnP is ahead.** It is about 10 times faster at $n = 6$ (Sec. 5.1.1, Fig. 2), and with Gauss-Newton reaches similar accuracy in about a twentieth of LHM's time (Fig. 6). In the planar case the paper's example is about 30 times faster at $n = 10$, tilt 30°, noting its LHM MATLAB code is not optimised (Sec. 5.1.2). When points project to a small region at the side of the image, the weak-perspective start can be unstable and EPnP is more robust (Sec. 1; Fig. 5b at $n = 6$; Figs. 5d and 5e up to $n = 50$ and with 25 percent outliers, where LHM's mean error stays well above EPnP's although its median is lower). Started from EPnP's output, LHM was accurate wherever the weak-perspective start failed, like EPnP with Gauss-Newton, and converged faster (Secs. 1, 5.1.1; Figs. 2, 5).

This page's inference: OI beat unrefined EPnP on well-spread points and had fewer gross failures on a tilted plane, while EPnP + Gauss-Newton matched its non-planar accuracy in a fraction of the time and EPnP was more stable off-centre. Starting OI from EPnP's output removed OI's failures in every reported case. Prefer OI, ideally initialised by EPnP, when its planar or well-centred accuracy is worth the extra time; otherwise EPnP, optionally refined, is the safer default.

# References

1. C. Lu, G. D. Hager, E. Mjolsness. *Fast and Globally Convergent Pose Estimation from Video Images.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 22(6):610–622, 2000. [doi:10.1109/34.862199](https://doi.org/10.1109/34.862199)
2. V. Lepetit, F. Moreno-Noguer, P. Fua. *EPnP: An Accurate O(n) Solution to the PnP Problem.* International Journal of Computer Vision, 2009. [hdl/2117/10327](http://hdl.handle.net/2117/10327)
