---
title: "Structure Tensor"
date: 2026-04-30
updated: 2027-01-02
summary: "A symmetric 2×2 matrix formed by summing the outer products of the image gradient over a local window, encoding the dominant orientation and anisotropy of local image structure."
tags: ["keypoint-detection", "linear-algebra"]
author: "Vitaly Vorobyev"
domain: features
difficulty: intermediate
prerequisites:
  - image-gradient
sources:
  references:
    - harris1988-corner
    - shi-tomasi1994-features
    - bigun1987-linear-symmetry
    - forstner1987-fast-operator
---

# Definition

The structure tensor at a pixel $(x, y)$ is the $2 \times 2$ symmetric positive-semidefinite matrix

$$
M(x, y) = \sum_{(u,v) \in \mathcal{W}} w(u, v)\,\nabla I(x+u, y+v)\,\nabla I(x+u, y+v)^T,
$$

where $\mathcal{W}$ is a local window, $w$ is a weighting function (typically a Gaussian), and $\nabla I = (I_x, I_y)^T$ is the image gradient. Writing out the components:

$$
M = \begin{bmatrix} \sum_\mathcal{W} w\,I_x^2 & \sum_\mathcal{W} w\,I_x I_y \\ \sum_\mathcal{W} w\,I_x I_y & \sum_\mathcal{W} w\,I_y^2 \end{bmatrix}.
$$

The structure tensor is the second-moment matrix of the gradient distribution in the window. Its eigenvalues and eigenvectors encode the dominant gradient orientations and their strengths: the eigenvectors give the directions of maximum and minimum gradient energy, and the eigenvalues give the corresponding magnitudes.

# Mathematical Description

## Eigenvalue classification

Let $\lambda_1 \geq \lambda_2 \geq 0$ be the eigenvalues of $M$. The gradient distribution in the window is characterized by the magnitudes of $\lambda_1$ and $\lambda_2$ (and their ratio):

:::definition[Structure tensor eigenvalue classification]
Classification of local image structure from $(\lambda_1, \lambda_2)$.

- $\lambda_1 \approx \lambda_2 \approx 0$: flat region — no gradient in any direction.
- $\lambda_1 \gg \lambda_2 \approx 0$: edge — strong gradient in one direction only.
- $\lambda_1 \approx \lambda_2 \gg 0$: strong gradient in two independent directions, as at a corner. Discs, rings and blobs fall in this class too.
:::

In practice $\lambda_2$ is never exactly zero; the boundaries are thresholds set relative to the image noise level (Harris and Stephens 1988, p. 150; Shi and Tomasi 1994, Sec. 4).

## Corner response functions

Three cornerness measures are derived from the eigenvalues of $M$:

:::definition[Harris response]
Avoids explicit eigenvalue computation by expressing the determinant and trace in terms of $M$'s entries.

$$
R_{\text{Harris}} = \det(M) - k\,(\mathrm{tr}\,M)^2 = \lambda_1 \lambda_2 - k(\lambda_1 + \lambda_2)^2,
$$

with empirical constant $k$ (Harris and Stephens give no value; $k \in [0.04, 0.06]$ is common practice in later implementations).
:::

:::definition[Shi-Tomasi response]
The minimum eigenvalue; retains the smaller principal curvature as the cornerness score.

$$
R_{\text{ShiTomasi}} = \min(\lambda_1, \lambda_2) = \lambda_2.
$$
:::

:::definition[Förstner response]
Half the harmonic mean of the eigenvalues, equal to $\det(M)/\mathrm{tr}(M)$; it has the units of an eigenvalue (gradient squared).

$$
R_{\text{Forstner}} = \frac{\lambda_1 \lambda_2}{\lambda_1 + \lambda_2} = \frac{\det(M)}{\mathrm{tr}(M)}.
$$
:::

The [Förstner interest operator](/atlas/forstner-interest-operator) thresholds this weight and also the roundness of the error ellipse, with $C$ the coherence defined below:

$$
q = \frac{4 \det(M)}{\mathrm{tr}^2(M)} = 1 - C.
$$

With unit window weights, $\sigma_n^2 M^{-1}$ is the covariance it gives a corner located in the window, for image noise variance $\sigma_n^2$. The centre of a circular feature uses the same matrix turned by 90°.

All three measures are large where both eigenvalues are large, at corners and also at discs, rings and blobs. They are small at flat regions and edges. Harris is negative at edges; Förstner and Shi-Tomasi are non-negative everywhere.

## Anisotropy and coherence

The coherence of the gradient field in the window is measured by the normalised eigenvalue difference:

$$
C = \left(\frac{\lambda_1 - \lambda_2}{\lambda_1 + \lambda_2}\right)^2 \in [0, 1].
$$

$C = 1$ at perfect edges (one nonzero eigenvalue); $C = 0$ at isotropic junctions. This is the relative certainty of Bigün and Granlund 1987, $\big((\lambda_1 - \lambda_2)/(\lambda_1 + \lambda_2)\big)^c$, with $c = 2$. In the paper $c > 0$ is a free constant, and its experiments show $c = 1$ and $c = 6$.

In flat regions the ratio is $0/0$, and the paper defines the certainty as $0$ there. As an implementation convention, $C$ is also set to $0$ when $\mathrm{tr}\,M$ is below a noise floor, or a small $\epsilon$ is added to the denominator. $C$ does not depend on contrast, so weak texture can score high.

The paper's second measure, the absolute certainty $\lambda_1 - \lambda_2$, keeps the contrast. Coherence-enhancing anisotropic diffusion uses its square, $(\lambda_1 - \lambda_2)^2$: it smooths along the eigenvector of $\lambda_2$, with a diffusivity that increases with that value (Weickert 1998, Sec. 5.2).

## Double-angle form

Each gradient is read as the complex number $I_x + j I_y$, with $j$ the imaginary unit. Squaring doubles its angle, so opposite gradients add instead of cancelling:

$$
z = \sum_\mathcal{W} w\,(I_x + j I_y)^2 = (M_{11} - M_{22}) + 2 j M_{12}.
$$

The argument of $z$ is $2\varphi$, with $\varphi$ the dominant gradient direction, normal to an edge. The modulus is $|z| = \lambda_1 - \lambda_2$, so $C = \big(|z| / \mathrm{tr}\,M\big)^2$.

Bigün and Granlund 1987 derive this orientation in the Fourier domain. They fit a line through the origin to the energy of the window's transform in the least-squares sense. By Parseval's relation the fit needs only products of spatial derivatives, and its axis is the eigenvector of the largest eigenvalue of $M$.

## Two-scale construction

The structure tensor involves two distinct smoothing scales (Weickert 1998, Sec. 2.2):

1. **Gradient scale $\sigma_d$**: the standard deviation of the Gaussian applied before computing $I_x$ and $I_y$ (equivalently, the scale of the derivative-of-Gaussian kernels). Controls which frequency band is differentiated.
2. **Integration scale $\sigma_i$**: the standard deviation of the Gaussian window $w$ that weights the outer-product sum. Controls the size of the neighbourhood over which gradient statistics are accumulated.

The gradient scale suppresses noise and details smaller than about $\sigma_d$; the integration scale should reflect the window size over which the orientation is analysed.

## Relation to the autocorrelation surface

$M$ is half the Hessian of the local autocorrelation function $E(\Delta x, \Delta y)$ at the origin (the quadratic form of its Taylor expansion):

$$
E(\Delta x, \Delta y) = \sum_\mathcal{W} w(u, v)\,[I(x+u+\Delta x, y+v+\Delta y) - I(x+u, y+v)]^2
\approx [\Delta x, \Delta y]\,M\,[\Delta x, \Delta y]^T.
$$

The eigenvalues of $M$ are proportional to the principal curvatures of $E$ at zero shift (Harris and Stephens 1988, p. 149). Harris's original motivation was to find pixels where $E$ has large curvature in all directions, justifying the trace and determinant formulation.

# Numerical Concerns

**Floating-point accumulation.** Each entry of $M$ is a sum of squared or cross-multiplied gradient values. The range of $I_x^2$ for 8-bit images depends on the derivative kernel: an unnormalized central difference gives $I_x^2 \le 255^2$ per pixel, and window sums grow with the window area, so integer implementations must use wide accumulators. Floating-point implementations with 32-bit floats can accumulate rounding error across large windows.

**Sampling of the products.** Squaring a derivative image doubles its bandwidth. Bigün and Granlund 1987 ask for derivatives oversampled by at least a factor of 2 in every dimension before they are squared (Eq. 21).

**Ill-conditioning.** When $\lambda_1 \gg \lambda_2 \approx 0$ (an edge), the Förstner and Shi-Tomasi responses are near zero and the Harris response is strongly negative ($R \approx -k\lambda_1^2$); $M$ is (nearly) rank-1. The determinant is computed from the windowed sums as $\det(M) = \langle I_x^2\rangle\langle I_y^2\rangle - \langle I_x I_y\rangle^2$, where $\langle\cdot\rangle = \sum_\mathcal{W} w\,(\cdot)$; near rank 1 this is a difference of two nearly equal products and loses precision to cancellation. Computing it via eigendecomposition and multiplying is equivalent but adds work.

**Scale sensitivity.** With an unnormalized Gaussian window, entries of $M$ grow with $\sigma_i^2$ on uniform texture, so eigenvalue-type responses (Shi-Tomasi, Förstner) scale as $\sigma_i^2$ and the Harris response as $\sigma_i^4$; with a unit-sum window there is no such growth. Comparing responses across scales requires a scale normalization.

**Window boundary effects.** Near image borders, the Gaussian window is truncated. As an implementation convention (not from the cited papers), implementations often zero-pad the gradient maps before convolving, which introduces a gradient-free border that suppresses corners near the image edge.

**[Non-maximum suppression](/atlas/non-maximum-suppression) threshold units.** Corner detection thresholds applied to $R_{\text{Harris}}$ or $R_{\text{ShiTomasi}}$ have different units: $R_{\text{ShiTomasi}}$ is gradient-squared and $R_{\text{Harris}}$ is gradient to the fourth (Harris and Stephens, p. 150: scaling contrast by $p$ scales the eigenvalues by $p^2$). They do not transfer between images of different exposure, resolution, or preprocessing. Normalizing the response by the maximum value in the image is a common implementation practice (not from the cited papers) to make thresholds more portable.

**Noise at edges.** With noise, $\lambda_2$ is small but positive at edges (Harris and Stephens, p. 150); $R_{\text{Harris}}$ is negative there and Shi-Tomasi rejects the pixel unless $\lambda_2$ exceeds its noise-level threshold (Shi and Tomasi, Sec. 4).

# Where it appears

The structure tensor is the shared algebraic core of the Harris, Shi-Tomasi, and Förstner detectors. These three cornerness measures build $M$ from the same windowed gradient products and differ mainly in the scalar function of its eigenvalues used as the response.

- **forstner-interest-operator** sums the gradient products over a window, thresholds $\det M / \mathrm{tr}\,M$ and $q$, and solves one $2 \times 2$ system with $M$, or with $M$ turned by 90°, for the point.
- **harris-corner-detector** — computes $M$ as described above; the Harris response $R = \det(M) - k\,\mathrm{tr}(M)^2$ is the standard cornerness score.
- **shi-tomasi-corner-detector** — identical structure tensor construction; the response is replaced by $\min(\lambda_1, \lambda_2)$, motivating the "Good Features to Track" name.
- **lucas-kanade** — the iterative image registration update uses $M$ as the coefficient matrix of the per-iteration normal equation; the invertibility of $M$ is the precondition under which the gradient-based displacement estimate is well-defined.

The structure tensor also appears in coherence-enhancing anisotropic diffusion, where the diffusion tensor takes its eigenvectors from $M$ and its diffusivity along the coherence direction from $(\lambda_1 - \lambda_2)^2$ (Weickert 1998).

# References

- W. Förstner, E. Gülch. "A Fast Operator for Detection and Precise Location of Distinct Points, Corners and Centres of Circular Features." *ISPRS Intercommission Workshop*, 1987. Selects windows by the weight $1/\mathrm{tr}(M^{-1}) = \det(M)/\mathrm{tr}(M)$ and the roundness $4\det(M)/\mathrm{tr}^2(M)$, then locates a corner or a circle centre.
- C. Harris, M. Stephens. *A Combined Corner and Edge Detector.* Alvey Vision Conference, 1988. Original motivation via the autocorrelation surface and the trace-determinant response.
- J. Shi, C. Tomasi. "Good Features to Track." *IEEE CVPR*, 1994. Derives $\min(\lambda_1, \lambda_2)$ as the theoretically correct tracking-quality measure.
- H. Knutsson. "Representing Local Structure Using Tensors." *Scandinavian Conference on Image Analysis*, 1989. Tensor representation of local structure for signals of arbitrary dimensionality.
- J. Weickert. *Anisotropic Diffusion in Image Processing.* B. G. Teubner, Stuttgart, 1998. Structure tensor with separate local and integration scales; coherence-enhancing diffusion.
- J. Bigün, G. H. Granlund. "Optimal Orientation Detection of Linear Symmetry." *IEEE ICCV*, 1987. Least-squares orientation estimation as an eigenvalue problem, in double-angle form, with certainty measures from the difference of the two eigenvalues.
