---
title: "Image Gradient"
date: 2026-04-30
summary: "The 2-vector of partial derivatives of image intensity with respect to spatial coordinates, measuring the rate and direction of brightness change at each pixel."
tags: ["keypoint-detection"]
author: "Vitaly Vorobyev"
domain: features
difficulty: intermediate
prerequisites: [convolution]
sources:
  references:
    - harris1988-corner
    - canny1986-edge
    - lowe2004-sift
    - placht2014-rochade
    - dalal2005-hog
    - farid2004-differentiation
    - alcantarilla2012-kaze
---

# Definition

The image gradient at a pixel $(x, y)$ is the 2-vector of partial derivatives of the image intensity function $I(x, y)$:

$$
\nabla I(x, y) = \begin{bmatrix} I_x \\ I_y \end{bmatrix} = \begin{bmatrix} \partial I / \partial x \\ \partial I / \partial y \end{bmatrix}.
$$

It points in the direction of steepest ascent of $I$ and has magnitude equal to the rate of change in that direction. Because $I$ is defined on a discrete pixel grid, $\nabla I$ is computed by applying a discrete derivative kernel to $I$ rather than by analytic differentiation.

The gradient is the foundational quantity in image analysis: many edge, corner, descriptor, and optical-flow methods are built on $I_x$ and $I_y$. It is not itself a feature; it is the raw material from which features are constructed.

# Mathematical Description

## Discrete derivative kernels

On a discrete image $I: \mathbb{Z}^2 \to \mathbb{R}$, differentiation in the $x$-direction is approximated by a finite-difference kernel $d_x$ applied row-wise. The kernels below are written for application by correlation, $(I \star d)(x) = \sum_k d(k)\,I(x+k)$, with $y$ pointing down the image; true convolution flips the kernel, which for the antisymmetric central-difference and Sobel kernels negates the result. Three common choices are:

:::definition[Forward difference]
The simplest approximation; a two-tap stencil with one-pixel spacing, giving $I(x+1) - I(x)$.

$$
d_x = \begin{bmatrix} 0 & -1 & 1 \end{bmatrix}, \quad
d_y = \begin{bmatrix} 0 \\ -1 \\ 1 \end{bmatrix}.
$$
:::

:::definition[Central difference]
Symmetric; better approximation of the derivative at the sample point. A 1-D kernel, applied along rows for $I_x$ and along columns for $I_y$.

$$
d_x = \begin{bmatrix} -\tfrac{1}{2} & 0 & \tfrac{1}{2} \end{bmatrix}.
$$
:::

:::definition[Sobel kernel]
Combines differentiation in one axis with smoothing in the perpendicular axis. Separable: $k_x = [1, 2, 1]^T \otimes [-1, 0, 1]$, where $[1, 2, 1]^T$ is a binomial smoother and $[-1, 0, 1]$ is twice the central difference; likewise $k_y = [-1, 0, 1]^T \otimes [1, 2, 1]$.

$$
k_x = \begin{bmatrix} -1 & 0 & 1 \\ -2 & 0 & 2 \\ -1 & 0 & 1 \end{bmatrix}, \quad
k_y = \begin{bmatrix} -1 & -2 & -1 \\ 0 & 0 & 0 \\ 1 & 2 & 1 \end{bmatrix}.
$$

With these weights the output is 8 times the derivative; divide by 8 for intensity per pixel.
:::

The 3×3 Scharr kernel has better rotational symmetry than Sobel (Placht et al. 2014, Sec. 2.1; Alcantarilla et al. 2012). It uses the smoothing weights $[3, 10, 3]$ in place of $[1, 2, 1]$. These weights are the convention of libraries such as scikit-image (v0.24.0, `SCHARR_SMOOTH = [3, 10, 3] / 16`). The Prewitt kernel is the same structure with uniform row weights $[1, 1, 1]$ instead of $[1, 2, 1]$. With the derivative $[-1, 0, 1]$, divide the Scharr output by 32 and the Prewitt output by 6 for intensity per pixel.

## Matched derivative and prefilter pairs

Farid and Simoncelli (2004) design the prefilter $p$ and the derivative filter $d$ together. $I_x$ applies $d$ along $x$ and $p$ along $y$; $I_y$ swaps the two. The goal is that the derivative along any unit vector $u$ equals $u_x I_x + u_y I_y$. Integrated over all directions, the violation of this identity reduces to a one-dimensional criterion.

:::definition[Matched-pair criterion]
$P(\omega) = \sum_k p(k)\, e^{-j\omega k}$ is the transform of the prefilter, and $D_1(\omega) = \sum_k d(k)\, e^{j\omega k}$ that of the derivative filter, with $d$ in correlation order:

$$
E\{P, D_1\} = \frac{\int_{-\pi}^{\pi} \left| j\omega P(\omega) - D_1(\omega) \right|^2 d\omega}{\int_{-\pi}^{\pi} P^2(\omega)\, d\omega}.
$$
:::

The minimiser is the generalised eigenvector of the smallest eigenvalue, scaled so that $p$ sums to one. The first-order filters of three and five taps, in correlation order, are:

| Taps | $p$ | $d$ |
|---|---|---|
| 3 | 0.229879, 0.540242, 0.229879 | −0.425287, 0, 0.425287 |
| 5 | 0.037659, 0.249153, 0.426375, 0.249153, 0.037659 | −0.109604, −0.276691, 0, 0.276691, 0.109604 |

These filters do not have unit gain. On a ramp of slope 1 the 3-tap pair returns 0.85 and the 5-tap pair 0.99. Dividing $d$ by $\sum_k k\, d(k)$ is a convention that fixes the gain and leaves the gradient direction unchanged. The 3-tap $d$ then becomes $(-0.5, 0, 0.5)$, so that pair differs from Sobel and Scharr only in the prefilter. The rescaled 5-tap $d$ is $(-0.110510, -0.278979, 0, 0.278979, 0.110510)$.

## Gradient of a Gaussian

Smoothing before differentiation is the standard practice for noisy images. Let $G_\sigma$ denote the Gaussian with standard deviation $\sigma$. By the associativity of convolution (Canny 1986, §VII), differentiating the smoothed image is the same as convolving with the derivative of the Gaussian:

$$
I_x^{(\sigma)} = I * \partial_x G_\sigma = \partial_x (G_\sigma * I) \approx (I * G_\sigma) \star d_x,
$$

so the smoothed gradient is obtained by convolving with the derivative of a Gaussian, or approximately by smoothing and then applying the discrete $d_x$. The parameter $\sigma$ sets the spatial scale at which structure is detected: small $\sigma$ resolves fine structure but amplifies noise; large $\sigma$ suppresses noise but smears thin edges.

## Gradient magnitude and direction

:::definition[Gradient magnitude]
The Euclidean norm of the gradient vector; measures edge strength.

$$
|\nabla I|(x, y) = \sqrt{I_x^2 + I_y^2}.
$$
:::

:::definition[Gradient direction]
The angle of steepest ascent, measured from the positive $x$-axis.

$$
\theta(x, y) = \operatorname{atan2}(I_y, I_x) \in (-\pi, \pi].
$$
:::

An edge gradient points perpendicular to the edge, and its sign depends on which side is brighter, so some methods (e.g. HOG; Dalal and Triggs 2005, Sec. 6.3) take the direction modulo $\pi$ (unsigned orientation); others keep the signed direction, e.g. SIFT uses an orientation histogram covering the full 360° (Lowe 2004, §5).

## Separability and the structure tensor

The outer product $\nabla I \, (\nabla I)^T$ is a $2\times 2$ rank-1 matrix whose entries are $I_x^2$, $I_x I_y$, and $I_y^2$. Summing this outer product over a local window produces the structure tensor, which encodes the dominant gradient orientations in the neighbourhood. Every corner detector based on the structure tensor — Harris, Shi-Tomasi — is directly built from $I_x$ and $I_y$.

# Numerical Concerns

**Discretization error.** No 3×3 kernel exactly recovers the continuous derivative of the underlying scene radiance. Sobel's $[1, 2, 1]$ smoothing factor is flat at low frequency and rolls off at high frequency; its derivative factor approximates $i\omega$ only at low frequency. Scharr's filters are optimised in the frequency domain, for criteria such as isotropy and rotation invariance (Scharr 2000). The Farid–Simoncelli filters differentiate a low-pass version of the signal, and their design ignores noise. The central difference is more accurate than the forward difference ($O(h^2)$ versus $O(h)$); it is the same derivative stencil as Sobel's but without the perpendicular smoothing.

**Orientation error.** Farid and Simoncelli measure it on noise-free sinusoidal gratings of $32 \times 32$ pixels, with horizontal and vertical frequencies from 0.0078 to 0.4062 cycles/px, by a least-squares estimate over the image. Along the radial slice that the paper plots, its Sobel pair errs by about 10° at 0.4 cycles/px, its 3-tap pair by about 5° and its 5-tap pair by about 0.4° (read from Figs. 5 and 6). Its 2-tap, binomial 3-tap and Sobel pairs have the same error, because each has a derivative-to-prefilter ratio proportional to $\tan(\omega/2)$.

The next table is a separate calculation for a noise-free grating, not a result of that paper. It gives the largest direction error in degrees. The first three columns cover all directions and radial frequencies up to 0.1, 0.25 and 0.4 cycles/px. The last column covers the square of horizontal and vertical frequencies up to 0.4062 cycles/px, which also contains diagonal frequencies up to a radius of 0.57.

| Pair | Radius ≤ 0.1 | Radius ≤ 0.25 | Radius ≤ 0.4 | Square ≤ 0.4062 |
|---|---|---|---|---|
| Central difference, no smoothing | 0.97 | 7.2 | 27.9 | 35.2 |
| Prewitt | 0.98 | 7.6 | 35.8 | 90 |
| Sobel | 0.48 | 3.2 | 9.9 | 14.7 |
| Scharr 3×3, $(3, 10, 3)/16$ | 0.11 | 0.32 | 4.0 | 10.5 |
| Farid–Simoncelli 3-tap | 0.36 | 2.3 | 5.0 | 5.1 |
| Farid–Simoncelli 5-tap | 0.06 | 0.18 | 0.40 | 0.56 |

By this largest error, Scharr is the best of the 3×3 pairs in the table for radial frequencies up to 0.4 cycles/px, and the Farid–Simoncelli 3-tap pair is the best of them over the square.

At low frequency the direction error on such a grating has a simple approximation, also derived here. For a central difference with the smoother $(b, 1 - 2b, b)$ it is about $\tfrac14 \left| b - \tfrac16 \right| \omega^2 \left| \sin 4\theta \right|$ radians, where $\omega$ is the radial frequency in radians per pixel and $\theta$ the gradient direction. Sobel has $b = 1/4$, Scharr $3/16$ and Prewitt $1/3$. Hence Scharr's error is a quarter of Sobel's, and Prewitt's is twice Sobel's. The Prewitt smoother also vanishes at 1/3 cycles/px and is negative above it.

**Pre-smoothing is recommended before differentiation.** Differentiating a raw image amplifies high-frequency noise quadratically in the derivative power spectrum. For noisy images, computing $\nabla(G_\sigma * I)$ is the usual preprocessing. Skipping pre-smoothing produces gradient maps dominated by sensor noise rather than scene structure.

**Scale selection.** The choice of $\sigma$ is a free parameter. Gradient-based detectors are only consistent across images if the same $\sigma$ is used. Multi-scale detectors compute $\nabla I$ at several values of $\sigma$ and combine or select among the responses; the strategies differ between methods.

**Border handling.** Convolution is undefined at pixel locations within $\lfloor k/2 \rfloor$ of the image boundary (for a kernel of width $k$). Common strategies are: replicate the border pixel (constant extrapolation), reflect the image (symmetric extension), or zero-pad. Each choice affects the gradient values in a border strip of width equal to the kernel radius.

**Sub-pixel interpretation.** Even though $I_x$ and $I_y$ are computed at integer pixel positions, they are used in downstream algorithms (e.g., Lucas-Kanade optical flow, subpixel corner refinement) as if they represent the derivative of a continuous function interpolated from the discrete values. The interpolation model is implicit and depends on the kernel used.

**Dynamic range and normalization.** The Sobel kernel output for an 8-bit image spans $[-4 \times 255, +4 \times 255]$ before any normalization. Implementations that accumulate $I_x^2 + I_y^2$ in integer arithmetic must use 32-bit accumulators to avoid overflow when forming the structure tensor.

**Numerical accuracy of `atan2`.** Computing the gradient direction via `atan2(Iy, Ix)` is well-defined except at $(0, 0)$, where the gradient direction is undefined (the gradient is the zero vector). Downstream algorithms that bin gradient orientations (e.g., SIFT descriptor histograms) must guard against the zero-magnitude case.

# Where it appears

The image gradient is the lowest-level quantity on which feature detection and image analysis are built. Many algorithms on this site compute $\nabla I$ as their first step; some corner detectors deliberately avoid it.

- **[marr-hildreth-edge-detector](/atlas/marr-hildreth-edge-detector)** takes second derivatives in place of the gradient: its contours are the zero-crossings of the Laplacian of the Gaussian-smoothed image, computed without an estimate of edge orientation.
- **[forstner-interest-operator](/atlas/forstner-interest-operator)** sums $\nabla I\,(\nabla I)^T$ over a window to select it, then locates a corner or a circle centre by least squares on the lines that the gradients define. The paper's implementation of the selection uses the Roberts gradient.
- **harris-corner-detector** — builds the structure tensor from $I_x^2$, $I_x I_y$, $I_y^2$; the Harris response $R = \det(M) - k\,\mathrm{tr}(M)^2$ is a function of these gradient products.
- **shi-tomasi-corner-detector** — uses the identical gradient-based structure tensor; replaces the Harris response with the minimum eigenvalue $\min(\lambda_1, \lambda_2)$.
- **chess-corners** — does not use gradients: the ChESS response combines raw intensities sampled on a 16-point ring (sum, difference and mean responses), and orientation is the ring rotation maximising the sum response (Bennett and Lasenby 2013, §6).
- **fast-corner-detector** — does not use gradients directly; pixel-intensity comparisons on a circle substitute for gradient computation, which is one reason FAST is faster than Harris.
- **pyramidal-blur-aware-xcorner** — not gradient-based: an x-corner score on blurred intensity samples on a ring at each pyramid level, with the level chosen by maximising $\text{intensity}(c, \text{level})/(\text{level}+1)$ (Abeles 2021, Eq. 2).
- **[loy-fast-radial-symmetry](/atlas/loy-fast-radial-symmetry)** — votes along the gradient orientation $\hat{\mathbf{g}}(p) = \mathbf{g}(p)/\|\mathbf{g}(p)\|$ at each pixel; positively- and negatively-affected pixels at distance $n$ accumulate magnitude and orientation contributions, yielding a symmetry-contribution map per radius.
- **[ni-generalized-fast-radial-symmetry](/atlas/ni-generalized-fast-radial-symmetry)** — before voting, corrects the gradient direction for each sampled rotation and anisotropic scaling of a circle, so that, for the matching sample, votes from a circle seen as an ellipse under bounded perspective point at the ellipse centre.
- **sift** — gradient magnitude $m(x,y) = \sqrt{(L_{x+1}-L_{x-1})^2 + (L_{y+1}-L_{y-1})^2}$ and orientation $\theta(x,y) = \arctan\bigl((L_{y+1}-L_{y-1})/(L_{x+1}-L_{x-1})\bigr)$ are the fundamental inputs to both orientation assignment (36-bin histogram, $\sigma_w = 1.5 \times \sigma_\text{keypoint}$) and descriptor construction (4×4 array of 8-bin histograms; 128-D total). One of the most cited downstream consumers of image-gradient computation.
- **lucas-kanade** — enters the registration update in two roles: as the per-pixel rate of intensity change with respect to displacement (linearising the photometric residual) and as the outer-product sum that forms the $n \times n$ coefficient matrix of the per-iteration normal equation.
- **horn-schunck** — extends the gradient to the temporal axis: $(E_x, E_y, E_t)$ is estimated as the average of four first differences taken along parallel edges of a $2 \times 2 \times 2$ spatiotemporal cube, ensuring all three partial derivatives refer to the same cube-centre in $(x, y, t)$. The brightness-constancy equation $E_x u + E_y v + E_t = 0$ links the spatiotemporal gradient to the per-pixel flow velocity.

# References

- C. Harris, M. Stephens. *A Combined Corner and Edge Detector.* Alvey Vision Conference, 1988. Defines the structure tensor directly from image partial derivatives.
- D. Forsyth, J. Ponce. *Computer Vision: A Modern Approach.* 2nd ed. Prentice Hall, 2011. Chapter 4 covers linear filters and convolution; Chapter 5 covers the image gradient and derivative-of-Gaussian filters.
- R. Szeliski. *Computer Vision: Algorithms and Applications.* 2nd ed. Springer, 2022. Chapter 3 covers image processing.
- S. Placht et al. "ROCHADE: Robust Checkerboard Advanced Detection for Camera Calibration." *ECCV*, 2014. Uses the 3×3 Scharr kernel for its rotational symmetry.
- H. Farid, E. P. Simoncelli. "Differentiation of Discrete Multidimensional Signals." *IEEE Transactions on Image Processing*, 2004. Matched prefilter and derivative filters, and their orientation error.
- P. F. Alcantarilla, A. Bartoli, A. J. Davison. "KAZE Features." *ECCV*, 2012. Uses Scharr filters for their approximate rotation invariance.
- N. Dalal, B. Triggs. "Histograms of Oriented Gradients for Human Detection." *IEEE CVPR*, 2005. Compares signed and unsigned gradient orientation.
- J. Prewitt. "Object Enhancement and Extraction." *Picture Processing and Psychopictorics*, 1970. Original Prewitt kernel.
- H. Scharr. *Optimale Operatoren in der Digitalen Bildverarbeitung.* Dissertation, Universität Heidelberg, 2000. Optimal choice of filter operators in the frequency domain, for criteria such as isotropy and rotation invariance.
