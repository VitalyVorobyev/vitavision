---
title: "Direct Least-Squares Ellipse Fitting"
date: 2026-12-13
summary: "Fit an ellipse to scattered 2D points by minimising the algebraic distance of a general conic under the quadratic constraint 4ac − b² = 1, which reduces to a generalised eigenproblem Sa = λCa with exactly one positive eigenvalue; its eigenvector is the unique solution and is always an ellipse, in one closed-form step without iteration or initial estimate."
tags: ["classical", "linear-algebra", "optimization"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [svd-null-space]
failureModes: []
sources:
  primary: fitzgibbon1999-ellipse
  notes: |
    Conic a·x = 0 with x = [x² xy y² x y 1]ᵀ (Eq. 1); algebraic distance Σ F(x_i)² (Eq. 2).
    Constraint 4ac − b² = 1 as aᵀCa = 1, C(1,3) = C(3,1) = 2, C(2,2) = −1 (Eq. 4).
    Problem min ‖Da‖² s.t. aᵀCa = 1 (Eq. 5); Lagrange system (Eq. 6); Sa = λCa (Eq. 7)
    with S = DᵀD and aᵀCa = 1 (Eq. 8). Eigenvalues of C are {−2, −1, 2, 0, 0, 0}.
    Lemma 1 / Theorem 1: exactly one positive generalised eigenvalue; its eigenvector is the
    unique elliptical solution. Scale μ_i = sqrt(λ_i / (u_iᵀ S u_i)) = sqrt(1 / (u_iᵀ C u_i)),
    derived from u_iᵀ S u_i = λ_i u_iᵀ C u_i (Eq. 7).
    Experiments (§4): semi-axes 1 and 0.5 rotated 40°, 100 runs, 90th percentile of centre error;
    Fig. 1b noise σ = 7% of data spread; arcs 3% to 20% of data spread; Fig. 3 σ = 0.10, five runs.
---

# Goal

Fit an ellipse to $N$ scattered 2D points $\mathbf{x}_i = (x_i, y_i)$ by least squares on the algebraic distance of a general conic, subject to a normalisation that admits only ellipses. Input: the point set. Output: the six coefficients $\mathbf{a} = [a\ b\ c\ d\ e\ f]^\top$ of the conic $ax^2 + bxy + cy^2 + dx + ey + f = 0$ in the input coordinate frame, determined up to the sign left by the normalisation. The solution is a single closed-form eigensolve, always an ellipse, and requires no initial estimate or iteration.

# Algorithm

Let $\mathbf{x} = [x^2\ \ xy\ \ y^2\ \ x\ \ y\ \ 1]^\top$ denote the monomial vector of a point. Let $\mathbf{a}$ denote the conic coefficient vector. Let $D$ denote the $N \times 6$ design matrix whose $i$-th row is $\mathbf{x}_i^\top$. Let $S = D^\top D$ denote the $6 \times 6$ scatter matrix. Let $C$ denote the $6 \times 6$ constraint matrix defined below.

:::definition[Conic and algebraic distance]
The conic is the zero set of $F(\mathbf{a}; \mathbf{x}) = \mathbf{a} \cdot \mathbf{x}$, and the cost is the sum of squared residuals over the data:

$$
F(\mathbf{a}; \mathbf{x}) = ax^2 + bxy + cy^2 + dx + ey + f, \qquad D_A(\mathbf{a}) = \sum_{i=1}^{N} F(\mathbf{a}; \mathbf{x}_i)^2 = \|D\mathbf{a}\|^2.
$$

Any nonzero multiple of $\mathbf{a}$ represents the same conic, so $D_A$ is minimised only under a normalisation.
:::

The conic is an ellipse exactly when $b^2 - 4ac < 0$. The cited account of earlier work is that several quadratic normalisations, solvable as rank-deficient generalised eigenproblems (Bookstein), and other general-conic fits (Sampson, Taubin, Gander et al.) do not enforce this inequality, so they often return hyperbolae for noisy, occluded or non-strictly-elliptical data. The inequality itself is hard to impose directly because Kuhn–Tucker conditions do not guarantee a solution. Because the conic scale is free, the inequality is replaced by the equality $4ac - b^2 = 1$.

:::definition[Ellipse-specific constraint]
The equality constraint is a quadratic form in $\mathbf{a}$:

$$
\mathbf{a}^\top C\, \mathbf{a} = 4ac - b^2 = 1, \qquad
C = \begin{bmatrix}
0 & 0 & 2 & 0 & 0 & 0 \\
0 & -1 & 0 & 0 & 0 & 0 \\
2 & 0 & 0 & 0 & 0 & 0 \\
0 & 0 & 0 & 0 & 0 & 0 \\
0 & 0 & 0 & 0 & 0 & 0 \\
0 & 0 & 0 & 0 & 0 & 0
\end{bmatrix}.
$$

Only three entries are nonzero: $C_{13} = C_{31} = 2$ and $C_{22} = -1$. The eigenvalues of $C$ are $\{-2, -1, 2, 0, 0, 0\}$.
:::

:::definition[Constrained problem and generalised eigensystem]
The fit minimises the algebraic distance under the constraint:

$$
\min_{\mathbf{a}} \|D\mathbf{a}\|^2 \quad \text{subject to} \quad \mathbf{a}^\top C\, \mathbf{a} = 1.
$$

The Lagrange conditions $2D^\top D\,\mathbf{a} - 2\lambda C\,\mathbf{a} = 0$ and $\mathbf{a}^\top C\,\mathbf{a} = 1$ give the generalised eigenproblem

$$
S\,\mathbf{a} = \lambda\, C\,\mathbf{a}, \qquad \mathbf{a}^\top C\,\mathbf{a} = 1.
$$
:::

:::theorem[Unique elliptical solution]
For positive-definite $S$, the system $S\mathbf{a} = \lambda C\mathbf{a}$ has exactly one positive generalised eigenvalue. The corresponding eigenvector, scaled to satisfy $\mathbf{a}^\top C\mathbf{a} = 1$, is the unique solution of the constrained problem, and it is an ellipse.
:::

:::definition[Scaling of an eigenvector]
For an eigenpair $(\lambda_i, \mathbf{u}_i)$, the candidate $\hat{\mathbf{a}}_i = \mu_i \mathbf{u}_i$ satisfies $\hat{\mathbf{a}}_i^\top C \hat{\mathbf{a}}_i = 1$ when

$$
\mu_i = \sqrt{\frac{1}{\mathbf{u}_i^\top C\, \mathbf{u}_i}} = \sqrt{\frac{\lambda_i}{\mathbf{u}_i^\top S\, \mathbf{u}_i}},
$$

using $\mathbf{u}_i^\top S\, \mathbf{u}_i = \lambda_i\, \mathbf{u}_i^\top C\, \mathbf{u}_i$ from $S\mathbf{a} = \lambda C\mathbf{a}$. The square root is real only for $\lambda_i > 0$, which singles out the elliptical eigenvector.
:::

**Affine invariance.** Under an affine map $H$ of the data, the conic matrix transforms as $A' = H^\top A H$. The new error measure is a scalar multiple of the original, so the minimiser transforms with $H$ and the fit commutes with affine changes of coordinates.

## Procedure

:::algorithm[Direct ellipse-specific fit]
::input[Points $\mathbf{x}_i = (x_i, y_i)$, $i = 1, \dots, N$.]
::output[Conic coefficients $\mathbf{a}$ with $4ac - b^2 = 1$; the conic is an ellipse.]

1. Build the design matrix $D$ with rows $[x_i^2\ \ x_iy_i\ \ y_i^2\ \ x_i\ \ y_i\ \ 1]$.
2. Form the scatter matrix $S = D^\top D$ and the constraint matrix $C$ with $C_{13} = C_{31} = 2$, $C_{22} = -1$.
3. Solve $S\mathbf{a} = \lambda C\mathbf{a}$ and select the eigenvector $\mathbf{u}$ of the single positive generalised eigenvalue $\lambda$.
4. Scale $\mathbf{a} = \mu\,\mathbf{u}$ with $\mu = \sqrt{1/(\mathbf{u}^\top C\,\mathbf{u})}$.
:::

# Implementation

The fit in Rust. Two implementation choices are not in the paper: the points are first centred and scaled to unit RMS radius, which conditions $S$ and changes nothing else because the fit is affine-invariant (the conic is mapped back exactly); and $S\mathbf{a} = \lambda C\mathbf{a}$ is reduced to a symmetric eigenproblem with the Cholesky factor $S = LL^\top$ (the proof of Lemma 1 makes the same reduction with the symmetric square root $S = Q^2$): $L^{-1}CL^{-\top}$ has the eigenvalues $1/\lambda$, exactly one of them positive, and its eigenvector $\mathbf{w}$ gives $\mathbf{a} = L^{-\top}\mathbf{w}$. Points lying exactly on a conic make $S$ singular ($\lambda = 0$); the code then takes the null vector of $S$ and accepts it only if it is an ellipse.

```rust
use nalgebra::{SMatrix, SVector};
type M6 = SMatrix<f64, 6, 6>;

fn fit_ellipse(pts: &[(f64, f64)]) -> Option<SVector<f64, 6>> {
    // condition S: centre the points and scale them to unit RMS radius (the fit is affine-invariant)
    let n = pts.len() as f64;
    let (mx, my) = pts.iter().fold((0.0, 0.0), |(sx, sy), &(x, y)| (sx + x / n, sy + y / n));
    let rms = (pts.iter().map(|&(x, y)| (x - mx).powi(2) + (y - my).powi(2)).sum::<f64>() / n).sqrt();
    if !(rms > 0.0) { return None; }
    let k = 1.0 / rms;
    // S = DᵀD, rows of D are [x², xy, y², x, y, 1] in the normalised frame
    let mut s = M6::zeros();
    for &(x, y) in pts {
        let (x, y) = ((x - mx) * k, (y - my) * k);
        let d = SVector::<f64, 6>::new(x * x, x * y, y * y, x, y, 1.0);
        s += d * d.transpose();
    }
    // constraint matrix C: C13 = C31 = 2, C22 = -1
    let mut c = M6::zeros();
    c[(0, 2)] = 2.0;
    c[(2, 0)] = 2.0;
    c[(1, 1)] = -1.0;
    let u: SVector<f64, 6> = match s.cholesky() {
        // S = LLᵀ: Sa = λCa  <=>  (L⁻¹CL⁻ᵀ) w = (1/λ) w, w = Lᵀa — a symmetric matrix
        // with exactly one positive eigenvalue (Lemma 1); its eigenvector gives the ellipse
        Some(ch) => {
            let li = ch.l().try_inverse()?;
            let eig = (li * c * li.transpose()).symmetric_eigen();
            let j = eig.eigenvalues.imax();
            li.transpose() * eig.eigenvectors.column(j)
        }
        // S singular: the points lie exactly on a conic (λ = 0); take S's null vector
        None => {
            let eig = s.symmetric_eigen();
            eig.eigenvectors.column(eig.eigenvalues.imin()).into()
        }
    };
    if !(u.dot(&(c * u)) > 0.0) { return None; } // not an ellipse: S was not positive definite
    // undo the normalisation: substitute x' = k(x − mx), y' = k(y − my)
    let (a, b, cc) = (u[0] * k * k, u[1] * k * k, u[2] * k * k);
    let (d, e) = (u[3] * k - 2.0 * a * mx - b * my, u[4] * k - b * mx - 2.0 * cc * my);
    let f = u[5] - u[3] * k * mx - u[4] * k * my + a * mx * mx + b * mx * my + cc * my * my;
    let out = SVector::<f64, 6>::new(a, b, cc, d, e, f);
    // scale so that aᵀCa = 4ac − b² = 1
    Some(out / (4.0 * a * cc - b * b).sqrt())
}
```

# Remarks

- Ellipse-specificity: Theorem 1 guarantees an elliptical result for any input with positive-definite $S$, including noisy, occluded or non-elliptical data, where general-conic fits may return hyperbolae. The paper does not discuss $S$ that is only semidefinite (for example degenerate point sets), where the proof as written does not apply.
- The cost is the algebraic distance, not the geometric (orthogonal) distance; the result is the minimiser of $\|D\mathbf{a}\|^2$ under $4ac - b^2 = 1$. Where more accurate results are required, the paper recommends the fit as an initial estimate for a better algorithm, and describes it as the best trade-off between speed and accuracy.
- Experiments (§4) compare against a linear method (LIN), Bookstein (BOOK), Taubin (TAUB), Gander et al. (GAND) and a Kanatani bias corrector (BIAS). In the centre-error test the true ellipse has semi-axes 1 and 0.5 and is rotated by 40°; noise ranges over $2^{-3}$ to $2^{3}$, the test uses 100 runs, and the 90th percentile of the centre error is reported. On precise elliptical data at low noise all methods perform similarly; hyperbolae returned by the other methods are included in their statistics. Noise is stated as isotropic Gaussian for the noisy parabolic data (standard deviation 7% of the data spread) and for the elliptical-arc experiment (3% to 20% of the data spread, standard deviation 0.03 to 0.13 in the figure); the noise distribution of the remaining experiments is not specified. The stability experiment shows five runs with different noise realisations at the same level, $\sigma = 0.10$ (10% of the data spread).
- Low-eccentricity bias: on noisy parabolic data the unique elliptical solution tends to be biased towards low eccentricity (three noise realisations); Sampson's iterative fit gave a qualitatively similar low-eccentricity ellipse. The paper presents this as a property of the method, not a defect.
- Shrinkage: on elliptical arcs at high noise the fitted ellipses shrink with increasing noise. The paper reports that the shrinkage is smooth with the noise level, whereas it appears more erratically for the other methods.
- The paper reports no conditioning or data-normalisation analysis for the scatter matrix $S = D^\top D$, and it does not discuss collinear or fewer-than-five-point inputs. A published six-line Matlab listing uses the negated constraint matrix and selects the single negative generalised eigenvalue, discarding infinite eigenvalues (they arise because $C$ is singular); this is equivalent to the convention above. The paper mentions the algorithm can be converted to a hyperbola-specific fitter and plans to combine it with a Kanatani bias correction.

# References

1. A. W. Fitzgibbon, M. Pilu, R. B. Fisher. *Direct least square fitting of ellipses.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 21(5):476–480, 1999. [PDF](https://microsoft.com/en-us/research/wp-content/uploads/2016/02/ellipse-pami.pdf)
