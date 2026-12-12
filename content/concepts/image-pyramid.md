---
title: "Image Pyramid"
date: 2026-05-16
summary: "A discrete multi-resolution representation — a sequence of images at progressively coarser resolution, each smoothed and downsampled from its predecessor."
tags: ["multi-scale"]
author: "Vitaly Vorobyev"
domain: image-formation
difficulty: intermediate
prerequisites: []
sources:
  primary: lowe2004-sift
  references:
    - abeles2021-pyramidal
    - bay2006-surf
---

# Definition

An image pyramid is a discrete multi-resolution representation of a single image: a finite sequence of images at progressively coarser spatial resolution, each derived from its predecessor by smoothing and downsampling.

:::definition[Gaussian image pyramid]
Given an input image $L_0 = I$, each successive pyramid level is formed by convolving with a Gaussian kernel $G_\sigma$ and then halving the spatial resolution. Each successive octave base is $L_{o+1}=\mathrm{down}(G_{\sqrt3\sigma_0}*L_o)$, the Gaussian raising the blur from $\sigma_0$ to $2\sigma_0$; $\mathrm{down}(\cdot)$ takes every second pixel in each row and column. Input: a 2-D image $I$ of size $W \times H$. Output: a stack of $K+1$ images at resolutions $W/2^k \times H/2^k$.
:::

The pyramid groups levels into **octaves**: within an octave the resolution is fixed while the effective smoothing scale doubles; between octaves the image is downsampled by two. Each octave is divided into $s$ intra-octave sub-levels, giving a geometric progression of effective scales $\sigma_{o,j} = \sigma_0 \cdot 2^{o + j/s}$. The continuous object the pyramid samples is the [scale space](/atlas/scale-space) — the one-parameter family $L(x,y;\sigma) = G_\sigma * I$; the pyramid is its sampled, downsampled realisation.

# Mathematical Description

## Gaussian pyramid

Within a single octave the images are obtained by successive blurring at scale ratios $k^j$ with

$$k = 2^{1/s},$$

and the blur at sub-level $j$ of octave $o$ is $\sigma_{o,j} = \sigma_0 \cdot 2^{o + j/s}$. The image starting octave $o+1$ is the sub-level $j = s$ of octave $o$ (blur $2\sigma_0$, two images from the top of the $s+3$ stack), downsampled by two. SIFT uses $s = 3$ sub-levels per octave, so $k = 2^{1/3} \approx 1.26$, and holds $s + 3 = 6$ Gaussian-blurred images per octave so that Difference-of-Gaussian extrema can be bracketed over a full octave without boundary gaps. The base scale is $\sigma_0 = 1.6$, and the input is upsampled by two before the first octave to recover fine structure.

## Difference-of-Gaussian pyramid

The Difference-of-Gaussian (DoG) pyramid subtracts adjacent Gaussian levels within an octave,

$$D(x, y; \sigma) = L(x, y;\, k\sigma) - L(x, y;\, \sigma),$$

an efficient approximation to the scale-normalised Laplacian: by the heat equation $L(\cdot; k\sigma) - L(\cdot; \sigma) \approx (k-1)\,\sigma^2\,\nabla^2 G * I$. The DoG achieves Laplacian-based extrema detection by image subtraction rather than explicit second-derivative convolution. SIFT detects keypoints at 3-D local extrema of $D$ in a $3 \times 3 \times 3$ neighbourhood spanning the scale above and below.

## Fixed-image, growing-filter alternative

SURF inverts the construction: instead of downsampling the image, it keeps the image at full resolution and enlarges the filter. The Hessian entries are approximated by box filters evaluated on an integral image in $O(1)$ per pixel; the first octave uses filter sizes $9 \times 9$, $15 \times 15$, $21 \times 21$, $27 \times 27$ (steps of 6 pixels, doubling per octave). Filters are applied directly to the full-resolution image with no iterative resampling, but SURF doubles the sampling interval for interest-point extraction in each octave, so coarse-scale responses are still sampled sparsely — at the cost of an integral image precomputed over the full input.

# Numerical Concerns

**Aliasing from insufficient pre-smoothing.** Downsampling by two without prior blurring aliases frequencies above the coarser grid's Nyquist limit; pre-smoothing to at least $\sigma = 1.0$ pixel before halving ($\sigma = 0.5$ on the coarse grid, Lowe's stated minimum) keeps aliasing insignificant; a Gaussian never removes it entirely.

**Assumed input blur.** SIFT assumes the input already carries at least $\sigma = 0.5$ blur (the minimum needed to prevent significant aliasing); reaching the base scale $\sigma_0$ requires a corrective Gaussian $\sigma_\Delta = \sqrt{\sigma_0^2 - \sigma_{\text{assumed}}^2}$. After SIFT's upsampling by two the assumed blur becomes $\sigma_{\text{assumed}} = 1.0$ in the new pixel spacing, so $\sigma_\Delta = \sqrt{1.6^2 - 1.0^2} \approx 1.25$; the corrective computation is undefined when the assumed blur already exceeds $\sigma_0$.

**Level count.** The pyramid terminates when the image is too small to support meaningful detection — a common implementation convention (not from the cited sources) is to stop when the shorter side falls below roughly 8–16 pixels; ORB fixes five scales.

**Fixed-image vs fixed-filter trade-off.** The classical pyramid keeps a quarter of the pixels per octave (halving each dimension) — less memory and computation at coarse scales, but cross-octave coordinate mapping is required. The integral-image approach filters every scale on the full-resolution image (sampling interval doubling per octave) at the cost of $O(WH)$ integral-image storage and box-filter-size quantisation to odd integers.

# Where it appears

The image pyramid is the shared multi-resolution data structure behind most algorithms that must detect or describe features across scale change.

- [sift](/atlas/sift) — the canonical Gaussian/DoG pyramid: $s + 3 = 6$ Gaussian images per octave with $s = 3$, differenced to a DoG pyramid whose 26-neighbour extrema are the keypoints; the scale of the extremal response is the keypoint's assigned scale.
- [surf](/atlas/surf) — the fixed-image, growing-filter alternative: Hessian-determinant responses from integral-image box filters at sizes $9 \times 9$ to $27 \times 27$, every level filtered on the input-resolution image, with the sampling interval doubling per octave.
- [orb](/atlas/orb) — a scale pyramid for multi-scale FAST detection, applying the FAST detector independently at each level for multi-scale detection without a Gaussian scale-space (the authors note scale invariance is not fully addressed), with an inter-level ratio of $\sqrt{2}$ over five levels and area-based decimation, so the ratio need not be 2.
- [pyramidal-blur-aware-xcorner](/atlas/pyramidal-blur-aware-xcorner) — an image pyramid for chessboard X-corner detection under blur, selecting per corner the level that maximises corner intensity divided by (level + 1), trading response strength against resolution; corners have no unique maximum across scale, so the level is chosen heuristically.

The continuous object the pyramid discretises is the [scale-space](/atlas/scale-space) concept.

# References

1. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* International Journal of Computer Vision, 60(2):91–110, 2004.
2. H. Bay, T. Tuytelaars, L. Van Gool. *SURF: Speeded Up Robust Features.* ECCV, 2006.
3. P. Abeles. *Pyramidal Blur Aware X-Corner Chessboard Detector.* arXiv 2110.13793, 2021.
