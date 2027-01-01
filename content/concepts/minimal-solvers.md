---
title: "Minimal Solvers"
date: 2027-01-01
summary: "Solving a geometry problem from the smallest number of correspondences that leaves finitely many solutions, by elimination, action matrices or problem-specific structure, mainly to generate RANSAC hypotheses."
tags: ["robust-estimation", "pose-estimation", "two-view-geometry", "linear-algebra"]
author: "Vitaly Vorobyev"
domain: geometry
difficulty: advanced
prerequisites: [ransac, epipolar-geometry, pose-estimation, svd-null-space]
failureModes: []
sources:
  primary: kukelova2008-minimal-solvers
  references:
    - stewenius2006-relative-orientation
    - nister2004-five-point
    - kneip2011-p3p
    - persson2018-lambda-twist
---

# Definition

A minimal problem asks for a geometric model from the smallest number of correspondences that leaves finitely many solutions. A minimal solver turns those correspondences into the coefficients of a polynomial system and returns its solutions. With $d$ degrees of freedom in the model and $c$ independent equations per correspondence, the sample size $s$ is the smallest integer with

$$
s\,c \geq d
$$

Equality holds for every problem in the table below. When $c$ does not divide $d$, the smallest sample carries surplus equations.

Calibrated relative pose has $d = 5$: three for rotation and two for the direction of translation. Each correspondence gives one epipolar equation, so $s = 5$. Five points admit up to ten essential matrices. Each matrix splits into four rotation and translation candidates, and a positive-depth test on one triangulated point selects among them. The choice between essential matrices needs more points or a third view. Five points seen in three views in general give a unique solution.

Calibrated absolute pose has $d = 6$. Each 2D-3D correspondence gives two equations, so $s = 3$. This is the perspective-three-point (P3P) problem, with up to four solutions. A fourth correspondence selects one.

| Problem | Points | Maximum solutions | Approach | Atlas page |
|---|---|---|---|---|
| Relative pose, calibrated | 5 | 10 | degree-ten polynomial, or $10 \times 10$ action matrix | [Nistér five-point](/atlas/nister-five-point) |
| Absolute pose, calibrated (P3P) | 3 | 4 | quartic in one cosine | [Kneip P3P](/atlas/kneip-p3p) |
| Absolute pose, calibrated (P3P) | 3 | 4 | one cubic root and a $3 \times 3$ eigendecomposition | [Lambda Twist](/atlas/lambda-twist-p3p) |
| Fundamental matrix | 7 | 3 | cubic from $\det F = 0$ | none |
| Relative pose, common unknown focal length | 6 | 15 | Gröbner basis and action matrix | none |
| Fundamental matrix and two radial distortions | 9 | 24 | Gröbner basis and action matrix | none |

# Mathematical Description

## Why the smallest sample

[RANSAC](/atlas/ransac) draws samples until, with probability $p$, at least one contains no outlier. With inlier ratio $w$, one sample is outlier-free with probability $w^s$. The required number of samples is

$$
N = \frac{\log(1-p)}{\log(1-w^s)}
$$

As an arithmetic example, take $p = 0.99$ and $w = 0.5$. For five points, $w^5 = 1/32$ and $N = \log 0.01 / \log(31/32) \approx 145.1$, so 146 samples are needed. The same formula gives the other two-view sample sizes:

| Sample size $s$ | 5 | 7 | 8 |
|---|---|---|---|
| Samples $N$ (example: $p = 0.99$, $w = 0.5$) | 146 | 588 | 1177 |

$N$ counts samples, not candidate models. A minimal sample can yield several models, and each must be scored. In synthetic trials the five-point solver left 2.74 hypotheses per sample on average after the positive-depth test.

## Minimal hypothesis and final estimate

A minimal solution satisfies its own sample, noise included, and serves as a hypothesis. Nistér's five-point pipeline polishes the best hypothesis by iterative refinement. Kneip et al. describe the standard absolute-pose pipeline as P3P inside RANSAC, then a Perspective-n-Point method on the inliers, optionally followed by nonlinear refinement. For relative pose, Stewénius et al. recommend [bundle adjustment](/atlas/bundle-adjustment) as the final stage, unless run-time limits forbid it. In synthetic tests, the five-point method also gains accuracy when it is given more than five points.

## Elimination to one polynomial

Elimination removes unknowns until one equation in one unknown remains.

For five points, the epipolar equations leave a four-dimensional null space, $E = xX + yY + zZ + W$. An essential matrix also satisfies

$$
E E^\top E - \tfrac{1}{2}\,\mathrm{tr}(E E^\top)\,E = 0, \qquad \det E = 0
$$

These are ten cubic equations in $(x, y, z)$ over twenty monomials. Gauss-Jordan elimination of the $10 \times 20$ coefficient matrix and three row combinations give a $3 \times 3$ matrix $B(z)$ with null vector $(x, y, 1)^\top$. The equation $\det B(z) = 0$ has degree ten. Each real root $z$ fixes $x$, $y$ and $E$.

For P3P, two intermediate frames leave two unknown angles, $\alpha$ and $\theta$. Expressing $\cot\alpha$ through $\cos\theta$ and substituting gives a quartic, solved in closed form:

$$
a_4\cos^4\theta + a_3\cos^3\theta + a_2\cos^2\theta + a_1\cos\theta + a_0 = 0
$$

## Gröbner basis and action matrix

The input polynomials $f_1, \ldots, f_m$ generate an ideal $I$. Division by a Gröbner basis of $I$ has a unique remainder. The remainders form the quotient ring $\mathbb{C}[x_1, \ldots, x_n]/I$. When $I$ is radical and has finitely many solutions, the dimension of this ring equals the number of solutions.

:::definition[Action matrix]
Let $\mathbf{u}(\mathbf{x})$ collect the monomials that form a basis of the quotient ring. The action matrix $M_f$ represents multiplication by a polynomial $f$. At every solution $\mathbf{x}$,

$$
f(\mathbf{x})\,\mathbf{u}(\mathbf{x})^\top = \mathbf{u}(\mathbf{x})^\top M_f
$$
:::

The eigenvalues of $M_f$ are the values of $f$ at the solutions. For a general $f$, the eigenvectors of $M_f^\top$ are the vectors $\mathbf{u}(\mathbf{x})$, up to scale.

As a worked example, take

$$
x^2 + y^2 - 5 = 0, \qquad xy - 2 = 0
$$

The solutions are $(1,2)$, $(2,1)$, $(-1,-2)$ and $(-2,-1)$. In graded reverse lexicographic order, the four basis monomials are $\mathbf{u} = (1, x, y, y^2)^\top$. Take $f = x$. The product $x \cdot 1$ is already in the basis. The products $x \cdot x$, $x \cdot y$ and $x \cdot y^2$ are not. Their reductions come from the first equation, the second equation, and the second equation multiplied by $y$:

$$
\begin{pmatrix} 1 & 0 & 0 & -5 & 0 & 0 & 1 \\ 0 & 1 & 0 & -2 & 0 & 0 & 0 \\ 0 & 0 & 1 & 0 & 0 & -2 & 0 \end{pmatrix}
\left(x^2,\; xy,\; xy^2,\; 1,\; x,\; y,\; y^2\right)^\top = 0
$$

The rows state $x^2 = 5 - y^2$, $xy = 2$ and $xy^2 = 2y$. Writing each product in the basis, one column per monomial, gives

$$
M_x = \begin{pmatrix} 0 & 5 & 2 & 0 \\ 1 & 0 & 0 & 0 \\ 0 & 0 & 0 & 2 \\ 0 & -1 & 0 & 0 \end{pmatrix}
$$

The eigenvalues are $1, 2, -1, -2$, the four values of $x$. For eigenvalue 1, the eigenvector of $M_x^\top$ scaled to a leading 1 is $(1, 1, 2, 4)^\top$, so $y = 2$.

In the five-point problem with monomials ordered by degree, the ten rows left by Gauss-Jordan elimination already form a Gröbner basis. The $10 \times 10$ action matrix of multiplication by $x$ is read from them, and the eigenvectors of its transpose give all $(x, y, z)$ at once.

## Elimination templates and automatic generation

A complete Gröbner basis is not needed. With basis monomials $\mathbf{x}^{\alpha(1)}, \ldots, \mathbf{x}^{\alpha(N)}$, where $N$ is now the number of solutions, the action matrix needs one polynomial for each product that leaves the basis:

$$
q_i = f\,\mathbf{x}^{\alpha(i)} + \sum_{j=1}^{N} c_{ji}\,\mathbf{x}^{\alpha(j)} \in I
$$

Column $i$ of $M_f$ then holds the values $-c_{ji}$. An elimination template is a matrix of monomial multiples of the input equations whose single Gauss-Jordan elimination produces every $q_i$.

Kukelova et al. observe that, for many vision problems, the monomials of the basis are the same for all non-degenerate data. The template can therefore be built once. Their automatic generator does this offline:

1. Replace the measured coefficients by random values in a finite prime field.
2. Count the solutions and compute a Gröbner basis and the basis monomials.
3. Add monomial multiples of the equations up to a degree bound, and raise the bound until elimination yields every $q_i$.
4. Remove rows that are not needed.
5. Record where the action matrix appears, and write the solver code.

The generated solver fills the template with measured coefficients, eliminates once, and takes eigenvectors. The template sizes against earlier hand-made solvers are:

| Problem | Earlier solver | Generated solver |
|---|---|---|
| Five-point relative pose | $10 \times 20$ | $10 \times 20$ |
| Six-point, unknown focal length | $34 \times 50$, or three eliminations ($12 \times 33$, $16 \times 33$, $18 \times 33$) | $31 \times 46$ |
| Six-point, radial distortion, calibrated | $320 \times 363$ | $238 \times 290$ |
| Eight-point, radial distortion, uncalibrated | three eliminations ($8 \times 22$, $11 \times 30$, $36 \times 50$) | one, $32 \times 48$ |
| Nine-point, two radial distortions | $393 \times 390$ | $179 \times 203$ |

## Using the structure of the problem

Lambda Twist solves P3P without a Gröbner basis or a quartic. The unknowns are the distances $\lambda_i$ along the three viewing rays. With $a_{ij}$ the squared distance between two world points and $b_{ij}$ the cosine between two rays,

$$
\lambda_i^2 + \lambda_j^2 - 2\,b_{ij}\,\lambda_i\lambda_j = a_{ij}
$$

Two linear combinations of the three equations cancel the right-hand sides and leave two homogeneous quadratic forms with matrices $D_1$ and $D_2$. One real root of the cubic

$$
\det(D_1 + \gamma D_2) = 0
$$

selects a rank-two combination, which is a pair of planes. A $3 \times 3$ eigendecomposition separates the planes. Each plane gives a linear relation between the distances. Substituted into one of the quadratic forms, it leaves a quadratic in the ratio $\lambda_3/\lambda_2$. One of the original equations then fixes the scale. Complex and negative solutions are discarded, and rotation and translation follow in closed form from the remaining distances.

# Numerical Concerns

- **Root extraction.** In noise-free, double-precision five-point tests, the median error of the essential matrix is near $10^{-10}$ with 30 bisection iterations. It is near $10^{-14}$ with companion-matrix eigenvalues.
- **Action matrix against univariate polynomial.** On 50000 noise-free five-point sets in double precision (sideways motion, non-planar scene), the median error is $1.95 \cdot 10^{-14}$ for the companion-matrix form and $1.64 \cdot 10^{-14}$ for the action matrix. The larger difference is in the tail: reported mean errors are about $10^{-5}$ and below $10^{-10}$, respectively. The test case behind the means is not stated.
- **Building the template.** Arithmetic in a finite prime field avoids coefficient growth and floating-point zero tests during generation. The generator eliminates one matrix, following an earlier observation that this is more stable than alternating multiplication and elimination.
- **Accuracy of generated solvers.** Accuracy is compared for two of the five problems, on synthetic noise-free data. The six-point focal-length solver is slightly more accurate than the original one (10000 runs). The nine-point solver is less accurate than the original solver with basis selection and similar to the one without it (1000 runs).
- **Speed of generated solvers.** Smaller templates are claimed to give faster solvers, but no timing comparison is reported. Online run times are given only as milliseconds, without hardware.
- **Degenerate data.** A template is planned for non-degenerate data, and degenerate configurations can need a different elimination path. P3P needs world points and image points that are not collinear to guarantee a finite solution set. The five-point parameterisation fails when the solution has no component along $W$.
- **Noise and complex roots.** Noise can turn real quartic roots into complex roots with small imaginary parts. Kneip et al. recommend keeping their real parts.
- **Near-degenerate geometry.** On $10^7$ noise-free P3P samples, the Lambda Twist authors report 32 failures for their solver and 5027 for the Kneip implementation. A failure is a pose error above $10^{-6}$.

# Where it appears

- [nister-five-point](/atlas/nister-five-point) is the minimal solver for calibrated relative pose.
- [kneip-p3p](/atlas/kneip-p3p) and [lambda-twist-p3p](/atlas/lambda-twist-p3p) are two minimal solvers for calibrated absolute pose.
- [ransac](/atlas/ransac) uses the minimal sample size $s$ to set the number of trials.
- [epipolar-geometry](/atlas/epipolar-geometry) states the constraints behind the five-point solver.
- [pose-estimation](/atlas/pose-estimation) separates minimal solvers from overdetermined ones such as [epnp](/atlas/epnp).
- [fundamental-matrix-eight-point](/atlas/fundamental-matrix-eight-point) is linear but not minimal, since the fundamental matrix has seven degrees of freedom.

# References

1. Z. Kukelova, M. Bujnak, T. Pajdla. *Automatic Generator of Minimal Problem Solvers.* ECCV, 2008. [doi.org](https://doi.org/10.1007/978-3-540-88690-7_23)
2. H. Stewénius, C. Engels, D. Nistér. *Recent developments on direct relative orientation.* ISPRS Journal of Photogrammetry and Remote Sensing, 60(4):284–294, 2006. [doi.org](https://doi.org/10.1016/j.isprsjprs.2006.03.005)
3. D. Nistér. *An efficient solution to the five-point relative pose problem.* IEEE TPAMI, 2004. [doi.org](https://doi.org/10.1109/tpami.2004.17)
4. L. Kneip, D. Scaramuzza, R. Siegwart. *A Novel Parametrization of the Perspective-Three-Point Problem for a Direct Computation of Absolute Camera Position and Orientation.* CVPR, 2011. [PDF](https://rpg.ifi.uzh.ch/docs/CVPR11_kneip.pdf)
5. M. Persson, K. Nordberg. *Lambda Twist: An Accurate Fast Robust Perspective Three Point (P3P) Solver.* ECCV, 2018. [openaccess.thecvf.com](https://openaccess.thecvf.com/content_ECCV_2018/papers/Mikael_Persson_Lambda_Twist_An_ECCV_2018_paper.pdf)
