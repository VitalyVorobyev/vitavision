---
title: "Image Pyramid"
date: 2026-05-16
updated: 2027-01-02
summary: "A sequence of images at progressively coarser resolution, each smoothed and downsampled from its predecessor, with its invertible band-pass form, the Laplacian pyramid."
tags: ["multi-scale"]
author: "Vitaly Vorobyev"
domain: image-formation
difficulty: intermediate
prerequisites: []
sources:
  primary: burt1983-laplacian-pyramid
  references:
    - lowe2004-sift
    - abeles2021-pyramidal
    - bay2006-surf
    - burt1983-multiresolution-spline
---

# Definition

An image pyramid is a discrete multi-resolution representation of a single image: a finite sequence of images at progressively coarser spatial resolution, each derived from its predecessor by smoothing and downsampling.

:::definition[Gaussian image pyramid]
Level 0 is the input image, $g_0 = I$. Every further level is obtained from the level below by one operation of smoothing and downsampling,

$$
g_l = \mathrm{REDUCE}(g_{l-1}), \qquad 1 \le l \le N.
$$

Input: an image of $C$ columns and $R$ rows. Output: levels $g_0, \dots, g_N$, each with about half the columns and half the rows of the level below.
:::

The difference between a level and the interpolated next level gives the **Laplacian pyramid**, from which $g_0$ is recovered exactly.

Pyramids with several scales per level of resolution group them into **octaves**. Within an octave the resolution is fixed while the smoothing scale doubles. Between octaves the image is downsampled by two. A pyramid built with Gaussian kernels is a sampled and downsampled form of [scale space](/atlas/scale-space), the family $L(x,y;\sigma) = G_\sigma * I$.

# Mathematical Description

## Gaussian pyramid

The reduction with a $5 \times 5$ generating kernel $w$ is

$$
g_l(i,j) = \sum_{m=-2}^{2}\sum_{n=-2}^{2} w(m,n)\, g_{l-1}(2i+m,\, 2j+n),
$$

for $0 \le i < C_l$ and $0 \le j < R_l$, where $i$ counts columns and $j$ rows. One kernel serves all levels.

:::definition[Generating kernel]
The kernel is separable, $w(m,n) = \hat w(m)\,\hat w(n)$. The 1-D weights $\hat w$ of length 5 are normalised, $\sum_m \hat w(m) = 1$, and symmetric, $\hat w(m) = \hat w(-m)$. They satisfy equal contribution: all nodes of a level give the same total weight to the next level. With $\hat w(0) = a$, $\hat w(\pm 1) = b$ and $\hat w(\pm 2) = c$, this requires $a + 2c = 2b$. The three constraints give

$$
\hat w(0) = a, \qquad \hat w(\pm 1) = \tfrac14, \qquad \hat w(\pm 2) = \tfrac14 - \tfrac{a}{2}.
$$
:::

One free parameter $a$ remains.

## Equivalent weighting functions

Iterated reduction equals one weighted sum over the input,

$$
g_l(i,j) = \sum_{m=-M_l}^{M_l}\sum_{n=-M_l}^{M_l} h_l(m,n)\, g_0(i\,2^l + m,\; j\,2^l + n).
$$

The identity holds away from the image borders. For the 5-tap kernel the half-width is $M_l = 2^{l+1} - 2$, that is 2, 6 and 14 pixels for levels 1 to 3. The shape of $h_l$ converges quickly with $l$ and depends on $a$.

| $a$ | shape of $h_l$ as described by Burt and Adelson |
|---|---|
| 0.3 | flatter and broader than a Gaussian |
| 0.4 | Gaussian-like |
| 0.5 | triangular |
| 0.6 | sharply peaked centre with small negative lobes |

## Laplacian pyramid

The operation EXPAND interpolates an array to the size of the next finer level. With $g_{l,0} = g_l$ and $g_{l,k} = \mathrm{EXPAND}(g_{l,k-1})$,

$$
g_{l,k}(i,j) = 4 \sum_{m=-2}^{2}\sum_{n=-2}^{2} w(m,n)\, g_{l,k-1}\!\left(\frac{i-m}{2},\, \frac{j-n}{2}\right),
$$

where only terms with integer $(i-m)/2$ and $(j-n)/2$ enter the sum. The factor 4 gives unit gain.

:::definition[Laplacian pyramid]
$$
L_l = g_l - \mathrm{EXPAND}(g_{l+1}), \quad 0 \le l < N, \qquad L_N = g_N.
$$
:::

Decoding starts from $g_N = L_N$ and reverses the construction,

$$
g_l = L_l + \mathrm{EXPAND}(g_{l+1}), \qquad l = N-1, \dots, 0.
$$

Equivalently, every level is expanded to full size and the results are summed,

$$
g_0 = \sum_{l=0}^{N} L_{l,l},
$$

where $L_{l,l}$ is $L_l$ after $l$ applications of EXPAND. Reconstruction is exact because the decoder adds back the term that the coder subtracted.

## Coding with the Laplacian pyramid

Levels are quantised uniformly with bin size $\Delta$ and integer $q$,

$$
C_l(i,j) = q\Delta \quad \text{if } (q - \tfrac12)\Delta < L_l(i,j) \le (q + \tfrac12)\Delta.
$$

The entropy of a level with observed value frequencies $f(v)$ is $H = -\sum_v f(v) \log_2 f(v)$. Burt and Adelson measure the 8-bit, $257 \times 257$ "Lady" image:

| array, $a = 0.6$ | variance | entropy, bits per sample | entropy after quantisation |
|---|---|---|---|
| input image | 2736 | 7.57 | |
| $L_0$ | 71 | 4.48 | 0.77 |
| $L_1$ | 133 | 5.01 | 1.99 |
| $L_2$ | 255 | 5.63 | 3.36 |
| $L_3$ | 439 | 6.21 | 4.71 |

The paper reports a total of 1.58 bits/pixel for this image and 0.73 bits/pixel for a second one, "Walter". These rates are entropy estimates weighted by the sample density of each level, not sizes of coded files. The bin size of each level was raised until the degradation was just perceptible at a viewing distance of about five image widths. The authors find the decoded images almost indistinguishable from the originals at that distance. In their examples, $a = 0.6$ gave the lowest variance and entropy.

## Octaves with several scales

SIFT starts from the octave base $B_0$, the input blurred to the base scale $\sigma_0$. Each further octave base is $B_{o+1} = \mathrm{down}(G_{\sqrt3 \sigma_0} * B_o)$. The Gaussian raises the blur from $\sigma_0$ to $2\sigma_0$, and $\mathrm{down}(\cdot)$ takes every second pixel in each row and column.

Within an octave the images are obtained by successive blurring at scale ratios $k^j$ with

$$
k = 2^{1/s},
$$

and the blur at sub-level $j$ of octave $o$ is $\sigma_{o,j} = \sigma_0 \cdot 2^{o + j/s}$. The image starting octave $o+1$ is the sub-level $j = s$ of octave $o$ (blur $2\sigma_0$, two images from the top of the $s+3$ stack), downsampled by two. SIFT uses $s = 3$ sub-levels per octave, so $k = 2^{1/3} \approx 1.26$, and holds $s + 3 = 6$ Gaussian-blurred images per octave so that Difference-of-Gaussian extrema can be bracketed over a full octave without boundary gaps. The base scale is $\sigma_0 = 1.6$, and the input is upsampled by two before the first octave to recover fine structure.

## Difference-of-Gaussian pyramid

The Difference-of-Gaussian (DoG) pyramid subtracts adjacent Gaussian levels within an octave,

$$
D(x, y; \sigma) = L(x, y;\, k\sigma) - L(x, y;\, \sigma),
$$

an efficient approximation to the scale-normalised Laplacian: by the heat equation $L(\cdot; k\sigma) - L(\cdot; \sigma) \approx (k-1)\,\sigma^2\,\nabla^2 G * I$. The DoG achieves Laplacian-based extrema detection by image subtraction rather than explicit second-derivative convolution. SIFT detects keypoints at 3-D local extrema of $D$ in a $3 \times 3 \times 3$ neighbourhood spanning the scale above and below.

The DoG pyramid is not the Laplacian pyramid:

| | Laplacian pyramid | DoG pyramid of SIFT |
|---|---|---|
| subtracted images | a level and the expanded next level, of different resolution before EXPAND | two Gaussian-blurred images of one resolution |
| difference images per octave | 1 | $s + 2$ |
| use | image coding with reconstruction of $g_0$ | keypoint detection |

## Fixed-image, growing-filter alternative

SURF inverts the construction: instead of downsampling the image, it keeps the image at full resolution and enlarges the filter. The Hessian entries are approximated by box filters evaluated on an integral image in $O(1)$ per pixel; the first octave uses filter sizes $9 \times 9$, $15 \times 15$, $21 \times 21$, $27 \times 27$ (steps of 6 pixels, doubling per octave). Filters are applied directly to the full-resolution image with no iterative resampling, but SURF doubles the sampling interval for interest-point extraction in each octave. Coarse-scale responses are therefore still sampled sparsely, and an integral image of the full input must be precomputed.

# Numerical Concerns

**Image sizes.** Burt and Adelson assume $C = M_C 2^N + 1$ and $R = M_R 2^N + 1$ for integers $M_C$, $M_R$, so that level $l$ has $M_C 2^{N-l} + 1$ columns. A convention for any size gives level $l+1$ the size $\lceil C_l / 2 \rceil \times \lceil R_l / 2 \rceil$, which agrees with the paper on its sizes. EXPAND then needs the size of the finer level as an argument, since $\lceil C/2 \rceil$ does not determine $C$.

**Borders.** The paper does not say which values REDUCE and EXPAND read outside an array. One convention mirrors an outside index about the first or last sample of the finer array, repeatedly if needed: $2i+m$ in REDUCE, and $i-m$ in EXPAND before halving. The mirroring keeps the parity of an index, so $(i-m)/2$ stays an integer. EXPAND then keeps unit gain at the borders, and a constant image gives $L_l = 0$ for all $l < N$. Reconstruction stays exact under any border rule that coder and decoder share. The same authors' paper on image mosaics states a rule of its own: reflection and inversion about the edge sample, two samples per side, $g_l(-1,j) = 2g_l(0,j) - g_l(1,j)$ and $g_l(-2,j) = 2g_l(0,j) - g_l(2,j)$, and likewise at the other edges. It also keeps a linear ramp exact: $L_l = 0$ for all $l < N$ up to the border.

**Precision.** In floating point, $g_0$ is recovered up to rounding error. With integer storage, rounding EXPAND identically in coder and decoder and decoding level by level is bit-exact. The sum of separately expanded levels is then not exact, because rounding is not linear. $L_l$ is signed. For 8-bit input, 16-bit signed integers suffice; with $a = 0.6$, values can exceed $\pm 255$.

**Kernel parameter.** The weights are non-negative only for $0 \le a \le 0.5$; at $a = 0.6$ the end weights are $-0.05$. The variance of $\hat w$ is $2.5 - 4a$ pixel$^2$: 0.9 at $a = 0.4$ and 0.1 at $a = 0.6$. It equals 1 at $a = 3/8$, the binomial kernel $(1,4,6,4,1)/16$. Burt and Adelson give no aliasing analysis.

**Aliasing from insufficient pre-smoothing.** Downsampling by two without prior blurring aliases frequencies above the coarser grid's Nyquist limit. Pre-smoothing to at least $\sigma = 1.0$ pixel before halving ($\sigma = 0.5$ on the coarse grid, Lowe's stated minimum) keeps aliasing insignificant; a Gaussian never removes it entirely.

**Assumed input blur.** SIFT assumes the input already carries at least $\sigma = 0.5$ blur (the minimum needed to prevent significant aliasing); reaching the base scale $\sigma_0$ requires a corrective Gaussian $\sigma_\Delta = \sqrt{\sigma_0^2 - \sigma_{\text{assumed}}^2}$. After SIFT's upsampling by two the assumed blur becomes $\sigma_{\text{assumed}} = 1.0$ in the new pixel spacing, so $\sigma_\Delta = \sqrt{1.6^2 - 1.0^2} \approx 1.25$; the corrective computation is undefined when the assumed blur already exceeds $\sigma_0$.

**Level count.** The pyramid terminates when the image is too small to support meaningful detection. A common implementation convention (not from the cited sources) is to stop when the shorter side falls below roughly 8–16 pixels; ORB fixes five scales.

**Fixed-image vs fixed-filter trade-off.** The classical pyramid keeps a quarter of the pixels per octave (halving each dimension). This costs less memory and computation at coarse scales, but requires cross-octave coordinate mapping. The integral-image approach filters every scale on the full-resolution image (sampling interval doubling per octave) at the cost of $O(WH)$ integral-image storage and box-filter-size quantisation to odd integers.

# Where it appears

The image pyramid is the shared multi-resolution data structure behind most algorithms that must detect or describe features across scale change.

- [sift](/atlas/sift): the canonical Gaussian/DoG pyramid, with $s + 3 = 6$ Gaussian images per octave for $s = 3$, differenced to a DoG pyramid whose 26-neighbour extrema are the keypoints; the scale of the extremal response is the keypoint's assigned scale.
- [surf](/atlas/surf): the fixed-image, growing-filter alternative, with Hessian-determinant responses from integral-image box filters at sizes $9 \times 9$ to $27 \times 27$, every level filtered on the input-resolution image, and the sampling interval doubling per octave.
- [orb](/atlas/orb): a scale pyramid for multi-scale FAST detection, applying the FAST detector independently at each level without a Gaussian scale-space (the authors note scale invariance is not fully addressed), with an inter-level ratio of $\sqrt{2}$ over five levels and area-based decimation, so the ratio need not be 2.
- [pyramidal-blur-aware-xcorner](/atlas/pyramidal-blur-aware-xcorner): an image pyramid for chessboard X-corner detection under blur, selecting per corner the level that maximises corner intensity divided by (level + 1), trading response strength against resolution; corners have no unique maximum across scale, so the level is chosen heuristically.
- [multiband-blending](/atlas/multiband-blending): joins two images level by level on their Laplacian pyramids, weighted by a Gaussian pyramid of a mask, so that each octave gets its own transition width.

# References

1. P. J. Burt, E. H. Adelson. *The Laplacian Pyramid as a Compact Image Code.* IEEE Transactions on Communications, 31(4):532–540, 1983. [doi](https://doi.org/10.1109/tcom.1983.1095851)
2. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* International Journal of Computer Vision, 60(2):91–110, 2004.
3. H. Bay, T. Tuytelaars, L. Van Gool. *SURF: Speeded Up Robust Features.* ECCV, 2006.
4. P. Abeles. *Pyramidal Blur Aware X-Corner Chessboard Detector.* arXiv 2110.13793, 2021.
5. P. J. Burt, E. H. Adelson. *A Multiresolution Spline With Application to Image Mosaics.* ACM Transactions on Graphics, 2(4):217–236, 1983. [doi](https://doi.org/10.1145/245.247)
