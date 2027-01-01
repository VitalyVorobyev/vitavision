---
title: "Scale Space"
date: 2026-04-30
summary: "A one-parameter family of images obtained by progressively blurring an input image with Gaussians of increasing standard deviation, providing a principled multi-scale representation for detecting and describing image features."
tags: ["multi-scale"]
author: "Vitaly Vorobyev"
domain: image-formation
difficulty: intermediate
prerequisites: [convolution]
sources:
  primary: lindeberg1994-scale-space
  references:
    - lowe2004-sift
    - abeles2021-pyramidal
---

# Definition

The (linear) scale space of an image $I(x, y)$ is the family of images

$$
L(x, y;\, \sigma) = G_\sigma(x, y) * I(x, y),
$$

indexed by the scale parameter $\sigma \geq 0$, where $G_\sigma$ is the isotropic Gaussian kernel with standard deviation $\sigma$:

$$
G_\sigma(x, y) = \frac{1}{2\pi\sigma^2}\exp\!\left(-\frac{x^2+y^2}{2\sigma^2}\right).
$$

At $\sigma = 0$, $L = I$ (the original image). As $\sigma$ increases, fine structure is progressively suppressed and only coarser structure survives. The scale parameter $\sigma$ sets the spatial resolution at which the image is examined: structure at spatial frequency $f$ is attenuated by the factor $\exp(-2\pi^2 \sigma^2 f^2)$.

Scale space is not an algorithm; it is a representation. Algorithms that detect or describe image features at multiple scales operate by applying their feature operators to $L(\cdot;\,\sigma)$ for a discrete set of $\sigma$ values, then selecting the scale at which each feature has the strongest or most stable response.

# Mathematical Description

## Axiomatic characterization

Beyond linearity and shift invariance, several separate axiom sets each single out the Gaussian kernel (reviewed in Lindeberg 1994): causality, equivalently non-enhancement of local extrema, with isotropy and homogeneity (Koenderink 1984); in 1-D, non-creation of extrema with a symmetric, normalized semigroup; scale invariance with a semigroup and rotational symmetry.

## Heat equation connection

The scale-space family satisfies the linear diffusion (heat) equation:

$$
\frac{\partial L}{\partial t} = \nabla^2 L = L_{xx} + L_{yy}, \quad t = \tfrac{1}{2}\sigma^2.
$$

This identifies scale-space generation with isotropic heat diffusion, and makes the non-enhancement property transparent: the maximum principle for the heat equation means local extrema of $L$ are not enhanced as $t$ increases (maxima do not increase, minima do not decrease). In 1-D no new extrema are created, but in 2-D they can be.

## Scale-normalized derivatives

Comparing derivative magnitudes across scales requires normalization to compensate for the factor by which Gaussian smoothing reduces derivative amplitudes. The $\gamma$-normalized $n$-th order derivative is (general form after Lindeberg 1998, Eq. 9, whose scale parameter is $\sigma^2$, not the $t$ above; Lowe 2004 uses only the $n = 2$, $\gamma = 1$ case, $\sigma^2 \nabla^2 G$):

$$
L_{\sigma\text{-norm}} = \sigma^{n\gamma}\, \partial^n L / \partial x^n.
$$

With $\gamma = 1$ the normalized response is invariant under image rescaling: the extremum over $\sigma$ for a blob of size $s_0$ occurs at $\sigma \propto s_0$ and moves proportionally when the image is rescaled, which enables automatic scale selection by finding extrema of the normalized response over $\sigma$. This is a notion for blob-like operators; corner responses are roughly constant across scale with no unique maximum (Abeles 2021, Sec. III-B), so corner detectors choose the level by other criteria.

## Difference of Gaussians (DoG)

The Laplacian of Gaussian $\nabla^2 G_\sigma$ is approximated efficiently by the difference of two Gaussians at adjacent scales:

$$
\mathrm{DoG}(x, y; \sigma, k) = L(x, y;\, k\sigma) - L(x, y;\, \sigma) \approx (k-1)\,\sigma^2\,\nabla^2 L.
$$

Lowe's SIFT keypoint detector finds 3-D extrema (over $x$, $y$, and $\sigma$) in the DoG pyramid. The DoG is preferred over the Laplacian because it is computed by subtraction rather than second-derivative convolution.

## Discrete scale-space pyramids

The continuous scale space is discretized by sampling $\sigma$ at a geometric progression $\sigma_s = \sigma_0 \cdot k^s$ for integer $s$. An **octave** groups scales by a factor-of-2 range: within an octave, the image is at the same resolution; between octaves, the image is downsampled by 2 and the Gaussian kernel is reset.

:::definition[Octave structure]
An octave at resolution level $o$ contains $S+3$ Gaussian images ($S+1$ spanning the octave plus one extra at each end), giving $S+2$ DoG images of which the inner $S$ are searched for extrema.

$$
\sigma_{o,s} = \sigma_0 \cdot 2^{o + s/S}.
$$
:::

By Lowe's minimum against significant aliasing, before downsampling from octave $o$ to $o+1$ the image is blurred to $\sigma \geq 0.5$ pixel at the new resolution ($\sigma \geq 1.0$ at the current resolution). In practice, the image at $\sigma = 2\sigma_0$ (index $S$, two below the top of the stack) is downsampled and used as the input to octave $o+1$.

## Characteristic scale

The characteristic scale of a feature is the scale $\hat{\sigma}$ at which the scale-normalized Laplacian $\sigma^2 \nabla^2 L$ achieves a local extremum (maximum of $|\sigma^2 \nabla^2 L|$) over $\sigma$. At the centre of a uniform disc of radius $r$, $\hat{\sigma} = r / \sqrt{2}$. Selecting features at their characteristic scale makes descriptors invariant to scale change between images.

# Numerical Concerns

**Octave structure and anti-aliasing.** Downsampling by 2 without prior blurring introduces aliasing. By Lowe's minimum, each octave is pre-blurred to at least $\sigma = 1.0$ pixel before halving the resolution. SIFT assumes the input already carries $\sigma \geq 0.5$ blur (the minimum to prevent significant aliasing), doubles the image by linear interpolation ($\sigma = 1.0$ at the new spacing), and smooths it to $\sigma_0 = 1.6$ for the first octave.

**Separable implementation.** The 2-D Gaussian $G_\sigma(x, y)$ is separable into $g_\sigma(x) \cdot g_\sigma(y)$. Taking a $(6\sigma+1)$-tap kernel as a convention, convolving with a 2-D kernel of size $(6\sigma+1)^2$ has complexity $O(\sigma^2)$ per pixel; the separable implementation runs two 1-D passes each of length $6\sigma+1$, giving $O(\sigma)$ per pixel. For $\sigma = 4$ (25-tap kernel) this is 625 vs 50 operations per pixel, a $\sim 12\times$ speedup.

**Incremental Gaussian generation.** At each scale step within an octave, the next blurred image is obtained by blurring the previous one (not blurring the original each time). If the current level has $\sigma_1$ and the target has $\sigma_2 > \sigma_1$, the additional blur is $\sigma_\Delta = \sqrt{\sigma_2^2 - \sigma_1^2}$, by the semigroup property $G_a * G_b = G_{\sqrt{a^2+b^2}}$. This avoids re-blurring from the original, at the cost of accumulating quantization errors.

**Integer vs floating-point pixels.** Computing DoG on integer-quantized images introduces quantization noise in the difference. Floating-point intermediate representations are preferred.

**Scale ratio $k$ and detection coverage.** The scale ratio $k = 2^{1/S}$ determines how densely $\sigma$ is sampled. For SIFT, $S = 3$ gives $k = 2^{1/3} \approx 1.26$; between two adjacent DoG levels, the scale changes by 26%. Coarse sampling misses some (mostly unstable) extrema; detected extrema are refined in scale by quadratic interpolation (Lowe 2004, Sec. 3.2 and 4). Smaller $k$ (more samples per octave) improves coverage at the cost of additional convolutions.

**Boundary effects in pyramids.** At coarse scales (large $\sigma$), the Gaussian kernel radius approaches or exceeds the image size. Border handling (replicate, reflect, or zero-pad) is an implementation choice.

# Where it appears

Scale space underlies every algorithm that must detect or describe features consistently across image resolutions or under scale change. Calibration-target corner detectors, in particular, use scale space to handle targets that appear at varying distances from the camera.

- **chess-corners** — ChESS as published (Bennett and Lasenby) is a single-scale detector with a fixed ring of radius 5 px sized to the image blur; multi-scale application over a pyramid is an implementation extension, and because corner responses are roughly constant across scale, the level is chosen by other criteria than a response peak.
- **pyramidal-blur-aware-xcorner** — explicitly constructs an image pyramid and runs its X-corner detector at each pyramid level; the "pyramidal" in the name refers to this multi-scale search; it selects, per corner, the level maximising intensity/(level+1), i.e. the finest level with a strong response; blur awareness enters through level-dependent edge validation.
- **sift** — the canonical worked example of DoG scale-space extrema detection. SIFT uses $s = 3$ intervals per octave ($k = 2^{1/3}$), $\sigma_0 = 1.6$ initial blur, and differences adjacent Gaussian levels within each octave to approximate the scale-normalized Laplacian.

# References

1. T. Lindeberg. "Scale-space theory: A basic tool for analysing structures at different scales." *Journal of Applied Statistics* 21(2):225–270, 1994.
2. D. G. Lowe. "Distinctive Image Features from Scale-Invariant Keypoints." *International Journal of Computer Vision* 60(2), 2004. Uses the DoG pyramid for keypoint detection with automatic scale selection; SIFT descriptors computed at the characteristic scale.
3. R. Szeliski. *Computer Vision: Algorithms and Applications.* 2nd ed. Springer, 2022. Chapter 3 covers image processing.
4. J. Koenderink. "The Structure of Images." *Biological Cybernetics* 50(5), 1984. First proof that Gaussian smoothing is necessary, from causality, isotropy and homogeneity.
5. P. Abeles. "Pyramidal Blur Aware X-Corner Chessboard Detector." arXiv (Cornell University), 2021.
6. T. Lindeberg. "Feature Detection with Automatic Scale Selection." *International Journal of Computer Vision* 30(2):79–116, 1998. Defines the γ-normalized derivatives.
