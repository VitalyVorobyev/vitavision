---
title: "Hartley–Sturm Optimal Two-View Triangulation"
date: 2026-12-13
summary: "Triangulate a point from one noisy correspondence in two views with a known fundamental matrix: find the globally optimal corrected image points by minimising a one-variable rational function whose stationary points are the roots of a degree-6 polynomial."
tags: ["two-view-geometry", "optimization", "classical"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [epipolar-geometry, pinhole-camera-model, svd-null-space]
failureModes: []
sources:
  primary: hartley1997-triangulation
  notes: |
    Hartley and Sturm, CVIU 1997. Cost = sum of squared image distances
    to the corrected points (Eq. 2), rewritten as a sum of squared
    point-to-line distances over corresponding epipolar lines (Eq. 3).
    Canonical frame: u = u' = (0,0,1), epipoles (1,0,f) and (1,0,f'),
    F with entries f, f', a, b, c, d (§4.2). s(t) (Eq. 4), s'(t)
    (Eq. 5), degree-6 numerator (Eq. 6); evaluate s at the real part of
    every root and at t = infinity. Baselines in §5: Linear-Eigen,
    Linear-LS (Eq. 7), Iterative-Eigen/LS, Mid-point, Poly-Abs.
---

# Goal

Given two camera matrices $P$, $P'$ (hence a fundamental matrix $F$) and one matched pair of noisy image points $\mathbf{u} \leftrightarrow \mathbf{u}'$, estimate the space point $\mathbf{x}$ that projects to them. The method returns the corrected image points $\hat{\mathbf{u}} \leftrightarrow \hat{\mathbf{u}}'$ that satisfy the epipolar constraint exactly and minimise the sum of squared image distances to the measurements; $\mathbf{x}$ follows from any triangulation of the corrected pair, because the two rays meet. The solution is non-iterative and global: the cost reduces to one variable, and its minimum is found by evaluating a rational function at the roots of a degree-6 polynomial. No camera calibration is needed, only $P$ and $P'$ in some affine or projective frame, and the result is invariant to projective transformations of space.

# Algorithm

## Setting and cost

Image points are homogeneous 3-vectors $\mathbf{u} = (u_1, u_2, 1)^\top$ in the measurement (pixel) coordinates. $P$ and $P'$ are $3 \times 4$ camera matrices acting on homogeneous space points $\mathbf{x} \in \mathbb{R}^4$. $F$ is the fundamental matrix of the pair, with $\hat{\mathbf{u}}'^\top F \hat{\mathbf{u}} = 0$ for corresponding points. From the cameras, $F = [P'\mathbf{c}]_\times P' P^{+}$, where $\mathbf{c}$ is the centre of the first camera ($P\mathbf{c} = \mathbf{0}$) and $P^{+}$ the pseudo-inverse of $P$ (the paper cites a formula of this kind). $F$ (equivalently $P$, $P'$) is assumed known exactly, or with great accuracy compared with the point pair. $d(\cdot,\cdot)$ is Euclidean image distance.

:::definition[Optimal triangulation cost]
Image-space squared error subject to the epipolar constraint:

$$
\min_{\hat{\mathbf{u}},\,\hat{\mathbf{u}}'} \; d(\mathbf{u},\hat{\mathbf{u}})^2 + d(\mathbf{u}',\hat{\mathbf{u}}')^2 \quad \text{subject to} \quad \hat{\mathbf{u}}'^\top F \hat{\mathbf{u}} = 0.
$$
:::

Its minimiser is optimal when the image noise is isotropic Gaussian with equal variance in both images, because the sum is unweighted. Any pair satisfying the constraint lies on a pair of corresponding epipolar lines $\boldsymbol{\lambda}$, $\boldsymbol{\lambda}'$. For fixed lines the best points are the feet of the perpendiculars from $\mathbf{u}$ and $\mathbf{u}'$, so the problem becomes

$$
\min_{\boldsymbol{\lambda},\,\boldsymbol{\lambda}'} \; d(\mathbf{u},\boldsymbol{\lambda})^2 + d(\mathbf{u}',\boldsymbol{\lambda}')^2 \quad \text{over corresponding epipolar-line pairs.}
$$

## Canonical frame

Only rigid transformations of each image plane leave the cost unchanged. The following construction is standard; the paper states that such rigid transformations exist and what form $F$ then takes, but does not write out the transforms or the recovery of $\hat{\mathbf{u}}$, $\hat{\mathbf{u}}'$.

1. Translate $\mathbf{u}$ and $\mathbf{u}'$ to the origin with the translations $T$, $T'$.
2. Compute the epipoles $\mathbf{e}$ (with $F\mathbf{e} = \mathbf{0}$) and $\mathbf{e}'$ (with $\mathbf{e}'^\top F = \mathbf{0}^\top$), transform them by $T$, $T'$, and scale each so that its first two components have unit norm.
3. Rotate each image about the origin with $R$, $R'$ so that the epipoles become $(1,0,f)^\top$ and $(1,0,f')^\top$. With the scaled epipole $(e_1, e_2, e_3)^\top$, $R = \begin{pmatrix} e_1 & e_2 & 0 \\ -e_2 & e_1 & 0 \\ 0 & 0 & 1 \end{pmatrix}$ and $f = e_3$. The value $f = 0$ means the epipole is at infinity.
4. Replace $F$ by $R' T'^{-\top} F\, T^{-1} R^\top$. It then has the form

$$
F = \begin{pmatrix} ff'd & -f'c & -f'd \\ -fb & a & b \\ -fd & c & d \end{pmatrix},
$$

and $a, b, c, d$ are read from its lower-right $2 \times 2$ block. In this frame the measured points are $\mathbf{u} = \mathbf{u}' = (0,0,1)^\top$.

## One-variable cost

The epipolar line in image 1 through $(0,t,1)^\top$ and the epipole $(1,0,f)^\top$, and the corresponding line in image 2, are

$$
\boldsymbol{\lambda}(t) = (tf,\; 1,\; -t)^\top, \qquad \boldsymbol{\lambda}'(t) = F(0,t,1)^\top = \bigl(-f'(ct+d),\; at+b,\; ct+d\bigr)^\top .
$$

:::definition[Cost along the pencil, s(t)]
The sum of squared distances from the origin to $\boldsymbol{\lambda}(t)$ and $\boldsymbol{\lambda}'(t)$:

$$
s(t) = \frac{t^2}{1+f^2t^2} + \frac{(ct+d)^2}{(at+b)^2 + f'^2(ct+d)^2}.
$$
:::

Its derivative is

$$
s'(t) = \frac{2t}{(1+f^2t^2)^2} - \frac{2(ad-bc)(at+b)(ct+d)}{\bigl((at+b)^2+f'^2(ct+d)^2\bigr)^2}.
$$

:::definition[Stationarity polynomial, g(t)]
Placing $s'(t)$ over a common denominator and equating the numerator to zero gives a polynomial of degree 6 (written $g$ here to keep the letter $f$ for the epipole parameter):

$$
g(t) = t\bigl((at+b)^2 + f'^2(ct+d)^2\bigr)^2 - (ad-bc)(1+f^2t^2)^2(at+b)(ct+d) = 0.
$$
:::

The degree-6 term comes from the second product, of degree $4+2$, with leading coefficient $-(ad-bc)f^4ac$; the first term has degree $1+4=5$. The degree is lower when $f=0$, $a=0$, $c=0$ or $ad=bc$, so a root finder must handle the reduced degree.

The limit $t \to \infty$ corresponds to the line $f\xi = 1$ in image 1, where $\xi$ is the first image coordinate in the canonical frame. This form is derived here from $\boldsymbol{\lambda}(t)/t \to (f, 0, -1)^\top$ as $t \to \infty$. The paper asks for this asymptotic value without writing it out; from Eq. 4 it is

$$
s(\infty) = \frac{1}{f^2} + \frac{c^2}{a^2 + f'^2c^2},
$$

which is infinite when $f = 0$. The limiting lines, from $\boldsymbol{\lambda}(t)/t$ and $\boldsymbol{\lambda}'(t)/t$, are $(f, 0, -1)^\top$ and $(-f'c,\, a,\, c)^\top$.

## Procedure

:::algorithm[Hartley–Sturm optimal triangulation]
::input[Camera matrices $P$, $P'$ with fundamental matrix $F$; matched points $\mathbf{u}$, $\mathbf{u}'$ in measurement coordinates, neither at an epipole.]
::output[Corrected points $\hat{\mathbf{u}}$, $\hat{\mathbf{u}}'$ and space point $\mathbf{x}$.]

1. Compute $T, R, T', R'$ and the canonical $F$ with parameters $f, f', a, b, c, d$.
2. Form the degree-6 polynomial $g(t)$ and compute all its roots.
3. Evaluate $s(t)$ at the real part of every root (real or complex, which avoids deciding which roots are real) and evaluate $s(\infty)$. As an implementation safeguard (not from the paper), in floating point polish each real part with a Newton step on $g$ before evaluating $s$; clustered roots near a pole of the second term are otherwise located too coarsely.
4. Select $t_{\min}$, the candidate with the smallest value, among the finite roots and $t = \infty$.
5. Form $\boldsymbol{\lambda} = \boldsymbol{\lambda}(t_{\min})$ and $\boldsymbol{\lambda}' = \boldsymbol{\lambda}'(t_{\min})$, using the limiting lines when $t_{\min} = \infty$.
6. Take $\hat{\mathbf{u}} = (-\lambda_1\lambda_3,\; -\lambda_2\lambda_3,\; \lambda_1^2+\lambda_2^2)^\top$, the foot of the perpendicular from the origin to $\boldsymbol{\lambda}$, and likewise $\hat{\mathbf{u}}'$ on $\boldsymbol{\lambda}'$.
7. Map back with $\hat{\mathbf{u}} \leftarrow T^{-1}R^\top \hat{\mathbf{u}}$ and $\hat{\mathbf{u}}' \leftarrow T'^{-1}R'^\top \hat{\mathbf{u}}'$.
8. Triangulate $\mathbf{x}$ from $\hat{\mathbf{u}} \leftrightarrow \hat{\mathbf{u}}'$ with any method, for example Linear-Eigen below.
:::

If both points lie at epipoles, the position along the baseline is undetermined; if only one does, the space point coincides with the other camera centre.

## Invariance

A triangulation method $\mathbf{x} = \tau(\mathbf{u},\mathbf{u}',P,P')$ is invariant under a space transformation $H$ if

$$
\tau(\mathbf{u},\mathbf{u}',P,P') = H^{-1}\,\tau(\mathbf{u},\mathbf{u}',PH^{-1},P'H^{-1}).
$$

The Polynomial method has this property for affine and projective $H$, because the cost depends only on $\mathbf{u}$, $\mathbf{u}'$ and $F$, which do not change when $P, P'$ become $PH^{-1}, P'H^{-1}$. The invariance concerns transformations of space, not of the image plane: the method must run on the measured coordinates, not after an image homography or a normalisation that scales the two images differently.

## Baseline methods

The paper benchmarks six other methods. $A$ below is the $4 \times 4$ matrix of Eq. 7: with $\mathbf{p}_i^\top$ the $i$-th row of $P$ and image point $(u,v)$, each view contributes the equations $u\,\mathbf{p}_3^\top\mathbf{x} = \mathbf{p}_1^\top\mathbf{x}$ and $v\,\mathbf{p}_3^\top\mathbf{x} = \mathbf{p}_2^\top\mathbf{x}$, and two views give $A\mathbf{x} = \mathbf{0}$.

| Method                  | Definition                                                                                                                                        | Invariance and failure modes                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Linear-Eigen            | Minimise $\lVert A\mathbf{x}\rVert$ subject to $\lVert\mathbf{x}\rVert = 1$: the right singular vector of $A$ for its smallest singular value, equivalently the unit eigenvector of $A^\top A$ with the smallest eigenvalue. | Not affine-invariant: $A \to AH^{-1}$ does not preserve $\lVert\mathbf{x}\rVert = 1$.                            |
| Linear-LS               | Set $\mathbf{x} = (x,y,z,1)^\top$, giving 4 non-homogeneous equations in 3 unknowns, solved by least squares.                                      | Affine-invariant; not projective-invariant; fails for points at infinity.                                         |
| Iterative-Eigen / -LS   | Linear-Eigen or Linear-LS repeated with each equation reweighted (below).                                                                         | Iterative-LS is affine-invariant; Iterative-Eigen is not, but almost. May fail to converge.                       |
| Mid-point               | Midpoint of the common perpendicular of the two rays, found by linear least squares.                                                              | By far the worst under affine or projective transformation.                                                       |
| Poly-Abs                | Minimises the sum of absolute (not squared) image distances along the same pencil; stationarity leads to a polynomial of degree 8 in $t$.         | Non-iterative, like the Polynomial method; named with it as a method of choice in the paper's summary (§9).      |

**Iterative reweighting.** For view 1 the algebraic error of the first equation of Eq. 7 is $\epsilon = u\,\mathbf{p}_3^\top\mathbf{x} - \mathbf{p}_1^\top\mathbf{x}$ and the image error is $\epsilon' = \epsilon/\mathbf{p}_3^\top\mathbf{x} = u - \mathbf{p}_1^\top\mathbf{x}/\mathbf{p}_3^\top\mathbf{x}$. The equations of view 1 are divided by $w_i = \mathbf{p}_3^\top\mathbf{x}_{i-1}$ and those of view 2 by $w'_i = \mathbf{p}'^\top_3\mathbf{x}_{i-1}$, starting from $w_0 = w'_0 = 1$, so that the algebraic error approaches the image error.

**Mid-point.** With $P = (M \mid -M\mathbf{c})$, a point on the ray is $\mathbf{c} + \alpha M^{-1}\mathbf{u}$. Solve $\alpha M^{-1}\mathbf{u} - \alpha' M'^{-1}\mathbf{u}' = \mathbf{c}' - \mathbf{c}$ (3 equations, 2 unknowns) by linear least squares; the estimate is $\tfrac12(\mathbf{c} + \alpha M^{-1}\mathbf{u} + \mathbf{c}' + \alpha' M'^{-1}\mathbf{u}')$.

**Poly-Abs.** Replacing squared by absolute distances gives $s_2(t) = |t|/\sqrt{1+f^2t^2} + |ct+d|/\sqrt{(at+b)^2+f'^2(ct+d)^2}$; the stationary condition, after separating and squaring, leads to a polynomial of degree 8 in $t$.

# Implementation

The one-variable cost, the stationarity polynomial and the candidate selection in Rust, as the page's own illustration of Eq. 4, Eq. 6 and $s(\infty)$; root finding of $g$ is left to a polynomial root finder that supplies the real parts of the roots:

```rust
#[derive(Clone, Copy)]
struct Canon { f: f64, fp: f64, a: f64, b: f64, c: f64, d: f64 }

/// s(t), Eq. 4.
fn s(k: Canon, t: f64) -> f64 {
    let Canon { f, fp, a, b, c, d } = k;
    let q2 = (c * t + d).powi(2);
    t * t / (1.0 + f * f * t * t) + q2 / ((a * t + b).powi(2) + fp * fp * q2)
}

/// s(infinity); infinite when f = 0.
fn s_inf(k: Canon) -> f64 {
    let Canon { f, fp, a, c, .. } = k;
    1.0 / (f * f) + c * c / (a * a + fp * fp * c * c)
}

/// g(t), Eq. 6: roots are the stationary points of s.
fn g(k: Canon, t: f64) -> f64 {
    let Canon { f, fp, a, b, c, d } = k;
    let (p, q) = (a * t + b, c * t + d);
    t * (p * p + fp * fp * q * q).powi(2)
        - (a * d - b * c) * (1.0 + f * f * t * t).powi(2) * p * q
}

/// Minimising t over the real parts of the roots and t = infinity (None).
fn best_t(k: Canon, roots_re: &[f64]) -> Option<f64> {
    let mut best = (s_inf(k), None);
    for &t in roots_re {
        let v = s(k, t);
        if v < best.0 { best = (v, Some(t)); }
    }
    best.1
}
```

# Remarks

- Local minima: $s(t)$ can have several, so an iterative search for the minimum of the cost started from an arbitrary point can end in a local minimum. The paper's first example takes $f = f' = 1$ and $F = \begin{pmatrix} 4&-3&-4\\-3&2&3\\-4&3&4\end{pmatrix}$, giving $s(t) = t^2/(1+t^2) + (3t+4)^2/\bigl((2t+3)^2+(3t+4)^2\bigr)$ with three minima (Fig. 1). The second takes $F = \begin{pmatrix} 0&-1&0\\1&2&-1\\0&1&0\end{pmatrix}$ and shows a local minimum at $t=1$ in addition to the exact match at $t=0$, so a local minimum arises even for a perfect point match (Fig. 2). Checking every root of $g$ and $t=\infty$ avoids the problem.
- Iterative non-convergence: the iterative variants may fail to converge, perhaps 5% of the time in unstable situations such as points near the epipoles (§5.2), and, for Iterative-Eigen in the near-point configuration of the paper's Graph 4, in about 1% of trials with noise above 2 pixels. The paper uses the Polynomial method as a back-up after 10 iterations without convergence, and states that the iterative linear methods need such a back-up when used in unstable configurations.
- Scope: exactly two views; the paper calls the method not especially easily generalisable to more. It assumes $F$ is known much more accurately than the points, and that neither image point is at an epipole.
- Cost versus accuracy: Polynomial and Poly-Abs are non-iterative; the linear methods and Mid-point are closed form; the iterative variants repeat linear solves. The paper's timing table and its prose ratios disagree, so no speed ratio is quoted here.
- Recommended use in the paper: the Polynomial method is the method of choice for two images when time is not an issue; the Polynomial or Poly-Abs method is the method of choice for almost all applications. For Euclidean reconstruction the linear methods are a possible alternative as long as 2D error is not important; the linear methods and Mid-point may be orders of magnitude inferior for affine or projective reconstruction (§9). Mid-point is not recommended, and Linear-LS should not be used for projective reconstruction.
- 2D and 3D error are not well correlated (Graph 3). The Polynomial method is optimal in 2D error and was marginally worse in 3D error than the others for Euclidean reconstruction of near points (Graph 1).

# References

1. R. I. Hartley, P. F. Sturm. *Triangulation.* Computer Vision and Image Understanding, 1997. [doi:10.1006/cviu.1997.0547](https://doi.org/10.1006/cviu.1997.0547)
