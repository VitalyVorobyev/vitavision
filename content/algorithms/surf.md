---
title: "SURF: Speeded Up Robust Features"
date: 2026-05-09
summary: "Detects scale- and rotation-invariant blob keypoints as scale-space maxima of the Hessian determinant, approximated with box filters on an integral image, and emits a 64-D Haar-wavelet response descriptor matched by Euclidean distance with a Laplacian-sign pre-filter."
tags: ["local-descriptors", "multi-scale", "blob-detection"]
domain: features
tasks: [feature-detection, local-feature-matching]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [local-feature-detection, scale-space, image-gradient, integral-image, image-pyramid]
failureModes: []
relations:
  - type: compared_with
    target: sift
    confidence: high
  - type: compared_with
    target: harris-corner-detector
    confidence: medium
  - type: compared_with
    target: orb
    confidence: high
  - type: compared_with
    target: brisk
    confidence: high
    caution: "Measured with the original SURF library; the order changes with the sequence."
sources:
  primary: bay2006-surf
  references: [lowe2004-sift, harris1988-corner, viola2001-detector, leutenegger2011-brisk]
  notes: |
    Three pillars (Bay et al. 2006). Pillar 1 — Fast-Hessian detector (§3):
    integral image $I_\Sigma(x,y) = \sum_{i \le x, j \le y} I(i, j)$ enables
    constant-time rectangular sums; box filters $D_{xx}, D_{yy}, D_{xy}$
    approximate Gaussian second derivatives with balancing factor 0.9
    $\det(\mathcal{H}_\text{approx}) = D_{xx} D_{yy} - (0.9\, D_{xy})^2$
    (Eq. 2). The factor 0.9 ≈ $|L_{xy}(1.2)|_F |D_{xx}(9)|_F / (|L_{xx}(1.2)|_F |D_{xy}(9)|_F) = 0.912$,
    a ratio of Frobenius norms of the Gaussian and box-filter kernels;
    squared as 0.81 in the cross-term. Scale-space upscales filters
    instead of downsampling: octave 1 uses 9×9, 15×15, 21×21, 27×27
    (σ = 1.2 at 9×9, σ = 3.6 at 27×27); octave step doubles per octave
    (6, 12, 24). NMS in 3×3×3 (image+scale); sub-pixel/sub-scale via
    quadratic fit (Brown). Pillar 2 — Orientation (§4.1): Haar-wavelet
    responses $d_x, d_y$ at sample step $s$ in a $6s$-radius circular
    neighbourhood (wavelet side $4s$), Gaussian-weighted with σ = 2.5s,
    sliding 60° (π/3) angular window picks the longest summed vector.
    U-SURF skips this step (~28% speed gain). Pillar 3 — Descriptor
    (§4.2): aligned 20s × 20s window, 4×4 sub-region grid, 5×5 sample
    points per sub-region, Haar size 2s, Gaussian σ = 3.3s; per
    sub-region $v = (\sum d_x, \sum d_y, \sum |d_x|, \sum |d_y|)$ ⇒ 64-D
    vector; L2-normalized to unit length. Laplacian-sign of the keypoint
    indexes matching for early reject. SURF-128 splits sums by sign of
    the orthogonal axis. Matching: nearest-neighbour-ratio at 0.7.
---

# Goal

Detect scale- and rotation-invariant blob keypoints in a greyscale image and emit a 64-D descriptor robust to moderate illumination and geometric change. Input: a single-channel image $I: \Omega \to \mathbb{R}$ on pixel domain $\Omega$. Output: a set of keypoints $\{(x_i, y_i, s_i, \theta_i)\}$, each paired with a unit-norm descriptor $\mathbf{f}_i \in \mathbb{R}^{64}$ and a Laplacian sign for matching pre-filter. The algorithm is specific to the use of an **integral image** to evaluate **box-filter approximations** of the Hessian determinant in $O(1)$ per pixel regardless of scale, making detection cost independent of the filter size.

# Algorithm

Let $I: \Omega \to \mathbb{R}$ denote the greyscale image and let $I_\Sigma$ denote its integral image. Let $\mathcal{H}(\mathbf{x}, \sigma)$ denote the Hessian matrix of the Gaussian-smoothed image $L(\mathbf{x}, \sigma)$ at point $\mathbf{x} = (x, y)$ and scale $\sigma$. Let $D_{xx}, D_{yy}, D_{xy}$ denote the box-filter approximations of $L_{xx}, L_{yy}, L_{xy}$. Let $s$ denote the keypoint scale parameter. Let $d_x, d_y$ denote Haar-wavelet responses in $x$ and $y$.

:::definition[Integral image]
Cumulative pixel sum that lets any rectangular sum be computed with four lookups regardless of size.

$$
I_\Sigma(x, y) = \sum_{i \le x,\, j \le y} I(i, j).
$$
:::

:::definition[Approximated Hessian determinant]
Detector response combining box-filtered second-derivative approximations with a balancing factor $0.9 \approx |L_{xy}(1.2)|_F |D_{xx}(9)|_F / (|L_{xx}(1.2)|_F |D_{xy}(9)|_F) = 0.912$, a ratio of Frobenius norms of the Gaussian and box-filter kernels (Bay et al. §3).

$$
\det(\mathcal{H}_\text{approx}) = D_{xx}\, D_{yy} - (0.9\, D_{xy})^2.
$$
:::

:::definition[Sub-region descriptor vector]
Per-sub-region Haar-wavelet response statistics.

$$
\mathbf{v} = \left(\sum d_x,\; \sum d_y,\; \sum |d_x|,\; \sum |d_y|\right).
$$
:::

The first-octave box-filter sizes are $9, 15, 21, 27$ pixels with the $9 \times 9$ filter corresponding to $\sigma = 1.2$. Subsequent octaves double the inter-filter step (octave step sizes $6, 12, 24, \ldots$). Filter responses are area-normalized so that the Frobenius norm is constant across scales.

:::algorithm[SURF detect-and-describe]
::input[Greyscale image $I$; number of octaves and intervals; Hessian threshold $t$.]
::output[Keypoints $\{(x_i, y_i, s_i, \theta_i)\}$ with 64-D descriptors $\mathbf{f}_i$ and Laplacian signs.]

1. Build the integral image $I_\Sigma$ in a single pass.
2. For each scale layer in each octave, evaluate $\det(\mathcal{H}_\text{approx})$ at every pixel using box filters $D_{xx}, D_{yy}, D_{xy}$ via $I_\Sigma$.
3. Threshold the response at $t$ and apply non-maximum suppression in the $3 \times 3 \times 3$ image-and-scale neighbourhood.
4. Refine each surviving extremum to sub-pixel and sub-scale accuracy by fitting a 3D quadratic to $\det(\mathcal{H}_\text{approx})$ around the discrete maximum.
5. Compute $d_x, d_y$ Haar responses (wavelet side $4s$) at sample step $s$ over a circular neighbourhood of radius $6s$; weight with Gaussian $\sigma = 2.5s$.
6. Slide a $\pi/3$ angular window over the response vectors; assign the dominant orientation $\theta$ as the direction of the longest summed response. (Skip this step for U-SURF.)
7. Build a $20s \times 20s$ window aligned to $\theta$ around the keypoint; split into a $4 \times 4$ grid of sub-regions with $5 \times 5$ sample points each.
8. At each sample point, compute Haar responses $d_x, d_y$ with wavelet side $2s$, Gaussian-weighted with $\sigma = 3.3s$, expressed in the keypoint's rotated frame.
9. For each sub-region, accumulate $\mathbf{v} = (\sum d_x, \sum d_y, \sum |d_x|, \sum |d_y|)$ and concatenate the sixteen 4-vectors into a 64-D descriptor.
10. L2-normalize the descriptor to a unit vector; record the sign of the Hessian trace (Laplacian sign) for matching pre-filter.
:::

![SURF detect-and-describe pipeline: integral image → box-filter Hessian-determinant evaluation → threshold + 3×3×3 NMS → sub-pixel quadratic refinement → Haar-wavelet orientation assignment → 64-D descriptor extraction over 4×4 sub-regions → L2 normalisation with Laplacian-sign indexing.](./images/surf/pipeline.svg)

# Implementation

The Hessian-determinant evaluation is the per-pixel kernel; the integral image makes each box-filter response a constant-time sum. The per-pixel detector response in Rust:

```rust
fn integral_at(ii: &[u32], w: usize, x: i32, y: i32) -> u32 {
    if x < 0 || y < 0 { return 0; }
    ii[(y as usize) * w + (x as usize)]
}

fn box_sum(ii: &[u32], w: usize, x0: i32, y0: i32, x1: i32, y1: i32) -> i32 {
    let a = integral_at(ii, w, x1, y1) as i32;
    let b = integral_at(ii, w, x0 - 1, y1) as i32;
    let c = integral_at(ii, w, x1, y0 - 1) as i32;
    let d = integral_at(ii, w, x0 - 1, y0 - 1) as i32;
    a - b - c + d
}

// Box-filter approximations D_xx, D_yy, D_xy at scale `l` (filter side in pixels),
// evaluated at pixel (x, y) on the integral image `ii` of width `w`.
// Returns det(H_approx) = D_xx * D_yy - (0.9 * D_xy)^2, area-normalised.
fn fast_hessian(ii: &[u32], w: usize, x: i32, y: i32, l: i32) -> f32 {
    let lobe = l / 3;
    let half = l / 2;
    let dxx = box_sum(ii, w, x - half, y - lobe + 1, x + half, y + lobe - 1)
            - 3 * box_sum(ii, w, x - lobe / 2, y - lobe + 1, x + lobe / 2, y + lobe - 1);
    let dyy = box_sum(ii, w, x - lobe + 1, y - half, x + lobe - 1, y + half)
            - 3 * box_sum(ii, w, x - lobe + 1, y - lobe / 2, x + lobe - 1, y + lobe / 2);
    let dxy = box_sum(ii, w, x - lobe, y - lobe, x - 1, y - 1)
            + box_sum(ii, w, x + 1, y + 1, x + lobe, y + lobe)
            - box_sum(ii, w, x + 1, y - lobe, x + lobe, y - 1)
            - box_sum(ii, w, x - lobe, y + 1, x - 1, y + lobe);
    let inv_area = 1.0 / ((l * l) as f32);
    let dxx = dxx as f32 * inv_area;
    let dyy = dyy as f32 * inv_area;
    let dxy = dxy as f32 * inv_area;
    dxx * dyy - (0.9 * dxy).powi(2)
}
```

# Remarks

- Detector cost is $O(N)$ pixels per scale layer, independent of filter size, because each box-filter response is a fixed number of rectangle sums (two for $D_{xx}$/$D_{yy}$, four for $D_{xy}$), each four integral-image lookups regardless of $l$.
- The descriptor is half the dimension of SIFT's 128-D vector; the Laplacian-sign index restricts matching to features of the same contrast polarity, which speeds matching (Bay et al. §4.2).
- Adjacent filter sizes are far apart in scale ($\sigma = 1.2 \to 2.0$ in the first octave), which is why sub-scale interpolation matters (Bay et al. §3); the smallest detectable structures are bounded by the $9 \times 9$ filter ($\sigma = 1.2$).
- Implementation note (not from the paper): at 8-bit input a 32-bit unsigned cumulative sum overflows beyond approximately $4100 \times 4100$ pixels, so use 64-bit or wrapping arithmetic.
- Affine and large out-of-plane viewpoint changes are out of scope — the detector is scale- and rotation-invariant only.
- U-SURF drops the orientation-assignment step for additional speed at the cost of in-plane rotation invariance; valid only when the camera stays approximately upright.
- Rotation invariance is approximate: matching peaks at multiples of 90° and drops in between, lowest near 45°, 135°, … — a quantisation effect Rublee et al. attribute to SURF's Haar-wavelet composition (Rublee et al. 2011, Fig. 7).
- ORB (2011) replaces SURF's box-filter Hessian detector and 64-D Haar-wavelet descriptor with a FAST-9 + Harris-ranked detector and a 256-bit rBRIEF binary descriptor, yielding an order-of-magnitude speedup at comparable inlier rates on textured indoor scenes and higher ones on the outdoor set (Rublee et al. 2011) — at the cost of SURF's continuous scale estimate. See [§When to choose SURF over ORB](#when-to-choose-surf-over-orb).
- The practitioner comparison of SURF against SIFT is hosted on the SIFT page (Lowe 2004 is the older paper). See [When to choose SIFT over SURF](/atlas/sift#when-to-choose-sift-over-surf).

## When to choose SURF over ORB

SURF (2006) is the older method; this page hosts the comparison.

**Subpixel scale.** SURF carries a continuous scale $\sigma$ per keypoint via quadratic interpolation in $(x, y, \sigma)$ across the box-filter response stack. ORB's scale is the discrete pyramid level on which the keypoint survived; there is no sub-level interpolation. Use SURF when downstream geometry needs a continuous per-keypoint scale (editorial guidance; ORB also assigns a discrete scale).

**Blob versus corner detection.** SURF's $\det(\mathcal{H}^\sigma)$ response detects blob-like structures: spots, junctions, and rounded features. ORB detects FAST-9 corners. On graffiti-style monochromatic regions with sparse corners but visible blobs (illumination gradients, painted shapes), SURF localises keypoints where ORB does not. Use SURF when the scene's salient structure is blob-like rather than corner-like.

**Descriptor capacity.** SURF emits a 64-D float descriptor; ORB emits a 256-bit binary descriptor. Rublee et al. report that ORB's descriptor performs as well as SIFT's and better than SURF's on their tasks, so a larger float descriptor is not borne out as an advantage in their tests.

**Compute and storage.** ORB is roughly an order of magnitude faster than SURF on the same CPU at $640 \times 480$, with 32-byte binary descriptors against SURF's 256-byte float descriptors and Hamming-distance matching that reduces to bitwise XOR + popcount. Use ORB when frame budget, descriptor storage, or matching throughput dominates the decision.

## When to choose SURF over BRISK

SURF (2006) is the older method; this page hosts the comparison. The measured values come from the BRISK paper (Leutenegger et al. 2011). It runs the original SURF library and states neither the SURF variant nor the descriptor length. Repeatability uses an overlap error of 50 % at a similar number of correspondences. Repeatability and recall are approximate values read from the figures. Recall is one point of each curve, at $1 - \text{precision} = 0.4$, with threshold matching.

**Brightness change.** On the Leuven sequence, SURF's repeatability is higher on all five image pairs, by 5 to 10 points. For the whole pipeline on Leuven 1-4, recall is 0.33 for SURF and 0.44 for BRISK. The curves cross: SURF is higher between $1 - \text{precision}$ of about 0.48 and 0.85. Use SURF when the detector must find the same points again under changing brightness; test both when matching quality decides.

**Scale and viewpoint.** On Boat (zoom and rotation), the two repeatabilities are within one point at a scale change of about 1.1. SURF's is higher from 1.4 up, 73 against 61 % at about 2.4, and recall on Boat 1-4 is 0.38 against 0.27. Viewpoint change has no single order. SURF is higher on Wall at 40 to 60° (43 against 33 % at 60°). BRISK is higher on Wall at 20 and 30° and on Graffiti at 40 and 50° (59 against 56 % and 29 against 22 %). Recall of the whole pipeline is 0.53 for SURF and 0.35 for BRISK on Wall 1-4, and near 0 against 0.22 on Graffiti 1-3. Use SURF when scale changes are large.

**Blur.** Recall is 0.64 for SURF and 0.42 for BRISK on Bikes 1-4, and 0.29 against 0.14 on Trees 1-4. The BRISK authors attribute this to the sensitivity of the FAST score to blur, compared with blob-like detectors such as SURF's Hessian determinant. Use SURF for blurred images.

**In-plane rotation.** With image 1 of Wall rotated by 60°, recall is 0.63 for BRISK and 0.53 for SURF. Use BRISK when in-plane rotation is the main change.

**Compute and storage.** On one core of a 2.67 GHz i7 laptop, detection and description of the first Graffiti image (800 × 640) take 667 ms for 1557 SURF keypoints and 39.3 ms for 1051 BRISK keypoints (mean of 100 runs). That is 0.43 against 0.037 ms per keypoint. The total differs by a factor of 17, and detection alone by 6.3. Brute-force matching costs 66.2 ns per comparison for SURF and 20.6 ns for BRISK. The standard SURF descriptor is 64 real numbers, compared by Euclidean distance; BRISK's is 64 bytes, compared by Hamming distance. Use BRISK when computation time or matching throughput decides.

# References

1. H. Bay, T. Tuytelaars, L. Van Gool. *SURF: Speeded Up Robust Features.* Lecture Notes in Computer Science, 2006. [link.springer.com](https://link.springer.com/content/pdf/10.1007/11744023_32.pdf)
2. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* International Journal of Computer Vision, 2004. [cs.ubc.ca](https://www.cs.ubc.ca/~lowe/papers/ijcv04.pdf)
3. C. Harris, M. Stephens. *A Combined Corner and Edge Detector.* Alvey Vision Conference, 1988.
4. S. Leutenegger, M. Chli, R. Siegwart. *BRISK: Binary Robust Invariant Scalable Keypoints.* IEEE International Conference on Computer Vision (ICCV), 2011. [doi.org](https://doi.org/10.1109/ICCV.2011.6126542)
