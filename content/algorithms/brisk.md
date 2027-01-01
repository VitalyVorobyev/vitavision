---
title: "BRISK"
date: 2027-01-01
summary: "Keypoints as maxima of the FAST score across an image pyramid, refined in position and scale, each described by 512 brightness comparisons on a rotated and scaled ring pattern and matched by Hamming distance."
tags: ["keypoint-detection", "local-descriptors", "binary-descriptor", "multi-scale", "real-time"]
domain: features
tasks: [feature-detection, local-feature-matching]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [local-feature-detection, feature-descriptors, image-pyramid, integral-image]
failureModes: []
sources:
  primary: leutenegger2011-brisk
  references: [rosten2006-fast, calonder2010-brief, bay2006-surf, lowe2004-sift]
  impl:
    repo: https://github.com/ethz-mrl/brisk
    commit: fc746314179ca916357fa40151a8cda989944251
    files:
      - src/brisk-descriptor-extractor.cc
      - src/brisk-scale-space.cc
      - src/brisk-layer.cc
  notes: |
    Leutenegger, Chli, Siegwart, ICCV 2011. Layers and FAST score, suppression
    and refinement (Sec. 3.1); pattern, pair sets, Eqs. 1-5 (Sec. 3.2);
    Hamming matching (Sec. 3.3); box smoothing and look-up table (Sec. 3.4);
    results (Sec. 4, Figs. 5-7, Tables 1-2). The radii of the pattern are not in
    the text; they come from the authors' release at the commit in sources.impl,
    BSD 3-clause. No code is taken from it.
---

# Goal

Detect keypoints with a position and a continuous scale in a greyscale image, and describe each by a string of 512 bits. Keypoints are places where the [FAST segment test](/atlas/fast-corner-detector) fires and its score is a maximum across image position and pyramid layers. Each bit is one brightness comparison between two smoothed samples of a fixed ring pattern, which is scaled to the keypoint and rotated by an orientation estimated from the same pattern. Descriptors are compared by Hamming distance.

# Algorithm

- $I$: greyscale image.
- $T$: threshold of the segment test, the same on every layer.
- $c_i$, $d_i$: octaves and intra-octaves, $i = 0, \dots, n-1$, typically $n = 4$.
- $s$: corner score of a pixel in one layer.
- $t$: scale of a keypoint.
- $p_i$, $i < N$: sampling points of the pattern; $\sigma_i$: smoothing of point $p_i$.
- $I(p_i, \sigma_i)$: smoothed intensity at $p_i$.
- $\alpha$: orientation of a keypoint.

## Pyramid layers

$c_0$ is the image, and each further octave halves the previous one. $d_0$ is $c_0$ down-sampled by 1.5, and each further intra-octave halves the previous one. The [scales](/atlas/scale-space) of the layers are

$$
t(c_i) = 2^i, \qquad t(d_i) = 1.5 \cdot 2^i .
$$

For $n = 4$ they are 1, 1.5, 2, 3, 4, 6, 8, 12 in order.

## Score

The 9-16 segment test fires where at least 9 consecutive pixels of a circle of 16 are all sufficiently brighter, or all darker, than the centre. The paper uses this mask for most of the detector.

:::definition[FAST score]
The largest threshold at which the pixel $\mathbf{p}$ is still a corner. With circle offsets $\Delta_k$ and $A_a$ the 16 arcs of 9 consecutive offsets, an equivalent form is

$$
s(\mathbf{p}) = \max_{a} \, \max_{\kappa = \pm 1} \, \min_{k \in A_a} \, \kappa \bigl( I(\mathbf{p} + \Delta_k) - I(\mathbf{p}) \bigr).
$$
:::

This value is the largest threshold of a non-strict test. For a strict test on integers, the largest threshold that still fires is one less.

## Suppression and refinement

A pixel of a layer becomes a keypoint when:

- $s$ is a maximum against its 8 neighbours in the layer;
- $s$ exceeds the scores in the layer above and in the layer below, inside square patches with a side of 2 pixels of the layer of the point, interpolated at the patch borders.

Below $c_0$, the scores of a 5-8 segment test on $c_0$ itself stand in for a virtual intra-octave. They are not required to be lower.

The refinement then has three stages:

1. Fit a 2D quadratic by least squares to the $3 \times 3$ score patch in each of the three layers, which gives three refined maxima.
2. Fit a 1D parabola through the three refined scores along scale; its maximum gives the final score and the scale $t$.
3. Interpolate the image position between the patch maxima of the two layers next to that scale.

## Sampling pattern

The pattern has $N = 60$ points on circles concentric with the keypoint. $\sigma_i$ is proportional to the distance between neighbouring points on the circle. The figure of the pattern in the paper is drawn at $t = 1$, and the text gives no radii. The [authors' release at commit fc74631](https://github.com/ethz-mrl/brisk/tree/fc746314179ca916357fa40151a8cda989944251) uses these constants, expressed here at $t = 1$:

| Circle | Points | Radius |
|---|---|---|
| centre | 1 | 0 |
| 1 | 10 | 4.11 |
| 2 | 14 | 6.94 |
| 3 | 15 | 10.48 |
| 4 | 20 | 15.30 |

In the release, $\sigma = r \sin(\pi / m)$ on a circle of radius $r$ with $m$ points, which is half the spacing of neighbours. The centre point has $\sigma = 0.83$. All lengths scale with $t$.

## Short and long pairs

:::definition[Pair sets]
Of all point pairs $\mathcal{A} = \{(p_i, p_j) : j < i < N\}$, the short pairs $\mathcal{S}$ give the bits and the long pairs $\mathcal{L}$ give the orientation.

$$
\begin{aligned}
\mathcal{S} &= \{ (p_i, p_j) \in \mathcal{A} : \lVert p_j - p_i \rVert < \delta_{\max} = 9.75\,t \}, \\
\mathcal{L} &= \{ (p_i, p_j) \in \mathcal{A} : \lVert p_j - p_i \rVert > \delta_{\min} = 13.67\,t \}.
\end{aligned}
$$
:::

Pairs with a length between the two thresholds are in neither set. On the constants above, 512 of the 1770 pairs are short, the number of bits that the paper states, and 870 are long. The 512th and 513th shortest distances at $t = 1$ are 9.64 and 9.76, so the radii and the threshold belong together.

## Orientation

:::definition[Local gradient of a pair]
The intensity difference of two smoothed samples, directed along the line between them.

$$
\mathbf{g}(p_i, p_j) = (p_j - p_i) \, \frac{I(p_j, \sigma_j) - I(p_i, \sigma_i)}{\lVert p_j - p_i \rVert^2} .
$$
:::

:::definition[Keypoint orientation]
The direction of the mean local gradient over the $L = |\mathcal{L}|$ long pairs of the unrotated pattern.

$$
\begin{pmatrix} g_x \\ g_y \end{pmatrix} = \frac{1}{L} \sum_{(p_i, p_j) \in \mathcal{L}} \mathbf{g}(p_i, p_j), \qquad \alpha = \operatorname{arctan2}(g_y, g_x).
$$
:::

The authors assume that local variations cancel over the long pairs and are not needed for the global gradient. On a linear intensity ramp and the constants above, the mean has the direction of the gradient to within 0.2° and about half its length, so only the angle is used.

## Descriptor and matching

:::definition[Descriptor bit]
One comparison per short pair, on the pattern rotated by $\alpha$ around the keypoint.

$$
b = \begin{cases} 1 & \text{if } I(p_j^{\alpha}, \sigma_j) > I(p_i^{\alpha}, \sigma_i), \\ 0 & \text{otherwise,} \end{cases} \qquad (p_i^{\alpha}, p_j^{\alpha}) \in \mathcal{S}.
$$
:::

The 512 bits take 64 bytes. The dissimilarity of two strings is their Hamming distance, computed by XOR and a bit count. The evaluation in the paper accepts every pair below a distance threshold, not only the nearest neighbour.

## Procedure

:::algorithm[BRISK detection and description]
::input[Greyscale image $I$; segment-test threshold $T$; number of octaves $n$.]
::output[Keypoints with position, scale $t$, orientation $\alpha$ and 512-bit descriptor.]

1. Build the $n$ octaves and $n$ intra-octaves.
2. Run the 9-16 segment test with threshold $T$ on every layer, with the AGAST implementation in the paper.
3. Keep the points whose score is a maximum in the layer and against the layers above and below.
4. Refine score, scale and position by the quadratic and parabola fits.
5. Sample the pattern, scaled by $t$, with Gaussian smoothing or its box approximation.
6. Compute $\alpha$ from the long pairs.
7. Sample the pattern again, rotated by $\alpha$, and write one bit per short pair.
:::

# Implementation

The implementation replaces the Gaussian of each sample by the mean over a square of side $2.6\,\sigma$ with fractional borders, read from an integral image. The code below covers the descriptor only. The pattern and the smoothed sample in Rust:

```rust
use std::f64::consts::TAU;

/// Points per circle and radius, from the constants of the authors' release.
const CIRCLES: [(usize, f64); 5] = [(1, 0.0), (10, 2.9), (14, 4.9), (15, 7.4), (20, 10.8)];

/// Offset at t = 1 and half-side of the smoothing box (side 2.6 sigma).
pub struct Point { pub x: f64, pub y: f64, pub half: f64 }

pub fn pattern() -> Vec<Point> {
    let mut points = Vec::with_capacity(60);
    for (n, radius) in CIRCLES {
        let r = radius * 0.85 / 0.6;
        // Half the spacing of neighbours on the circle; the centre has its own value.
        let sigma = if n == 1 { 0.5 / 0.6 } else { r * (TAU / (2.0 * n as f64)).sin() };
        for k in 0..n {
            let (sin, cos) = (TAU * k as f64 / n as f64).sin_cos();
            points.push(Point { x: r * cos, y: r * sin, half: 1.3 * sigma });
        }
    }
    points
}

/// s[y * (w + 1) + x] = sum of the pixels above row y and left of column x.
pub fn integral(img: &[u8], w: usize, h: usize) -> Vec<i64> {
    let mut s = vec![0i64; (w + 1) * (h + 1)];
    for y in 0..h {
        for x in 0..w {
            let i = (y + 1) * (w + 1) + x + 1;
            s[i] = i64::from(img[y * w + x]) + s[i - 1] + s[i - w - 1] - s[i - w - 2];
        }
    }
    s
}

/// Mean over a square with fractional borders. Pixel centres are integers, and
/// the square must lie between the centres of the outermost pixels.
fn box_mean(s: &[i64], w: usize, x: f64, y: f64, half: f64) -> f64 {
    // Borders in 1/256 pixel from the image corner, so all sums are exact.
    let q = |v: f64| ((v + 0.5) * 256.0).round() as usize;
    let cum = |u: usize, v: usize| {
        let (i, a, b) = (v / 256 * (w + 1) + u / 256, (u % 256) as i64, (v % 256) as i64);
        (256 - b) * ((256 - a) * s[i] + a * s[i + 1])
            + b * ((256 - a) * s[i + w + 1] + a * s[i + w + 2])
    };
    let (x0, x1, y0, y1) = (q(x - half), q(x + half), q(y - half), q(y + half));
    let sum = cum(x1, y1) - cum(x0, y1) - cum(x1, y0) + cum(x0, y0);
    sum as f64 / ((x1 - x0) * (y1 - y0)) as f64
}
```

Orientation, bits and Hamming distance, for a keypoint that a detector has already found:

```rust
/// Orientation and 512 bits of a keypoint at (kx, ky) with scale t, in a w x h image.
/// `None` if the pattern can leave the image at some rotation, if t < 0.5, or for NaN.
pub fn describe(
    s: &[i64], w: usize, h: usize, pat: &[Point], kx: f64, ky: f64, t: f64,
) -> Option<(f64, [u64; 8])> {
    let reach = t * pat.iter().map(|p| p.x.hypot(p.y) + p.half).fold(0.0, f64::max);
    let inside = |k: f64, n: usize| k >= reach && k + reach <= n as f64 - 1.0;
    if !(t >= 0.5 && inside(kx, w) && inside(ky, h)) {
        return None;
    }
    let sample = |alpha: f64| -> Vec<f64> {
        let (sin, cos) = alpha.sin_cos();
        pat.iter().map(|p| {
            let (x, y) = (cos * p.x - sin * p.y, sin * p.x + cos * p.y);
            box_mean(s, w, kx + t * x, ky + t * y, t * p.half)
        }).collect()
    };
    // Offset and length of a pair at t = 1. Scaling by t keeps the two pair sets.
    let pair = |i: usize, j: usize| {
        let (dx, dy) = (pat[j].x - pat[i].x, pat[j].y - pat[i].y);
        (dx, dy, dx.hypot(dy))
    };
    // Eqs. 1 and 4 over the long pairs. The factor 1/L does not change the angle.
    let (v, mut gx, mut gy) = (sample(0.0), 0.0, 0.0);
    for (i, j) in (0..pat.len()).flat_map(|i| (0..i).map(move |j| (i, j))) {
        let (dx, dy, d) = pair(i, j);
        if d > 13.67 {
            gx += dx * (v[j] - v[i]) / (d * d);
            gy += dy * (v[j] - v[i]) / (d * d);
        }
    }
    let alpha = f64::atan2(gy, gx); // 0 for a flat patch
    // Eq. 5 over the short pairs of the rotated pattern.
    let (v, mut bits, mut k) = (sample(alpha), [0u64; 8], 0);
    for (i, j) in (0..pat.len()).flat_map(|i| (0..i).map(move |j| (i, j))) {
        if pair(i, j).2 < 9.75 {
            bits[k / 64] |= u64::from(v[j] > v[i]) << (k % 64);
            k += 1;
        }
    }
    Some((alpha, bits))
}

pub fn hamming(a: &[u64; 8], b: &[u64; 8]) -> u32 {
    a.iter().zip(b).map(|(x, y)| (x ^ y).count_ones()).sum()
}
```

The exact integer sums give equal samples for equal intensities, so a flat patch gives $\alpha = 0$ and zero bits. Pixel-centre coordinates, the bit order, $\alpha = 0$ for a zero gradient, the lower limit of $t$ and the border rule are choices of this code; the paper fixes none of them. The border rule needs 18.41 $t$ pixels between the keypoint and the outermost pixel centres.

## What the authors' release does

The release differs from the equations of the paper, and fills points that the paper leaves open. The middle column is the paper, the right column the repository at commit fc74631 (BSD 3-clause).

| Item | Paper | Release |
|---|---|---|
| Default pattern | 60 points, 512 bits | `briskV2`: another pattern of 66 points with 384 short pairs. The paper's pattern is `briskV1` |
| Pair gradient, numerator | $(p_j - p_i)(I_j - I_i)$ | $(p_j - p_i)(I_i - I_j)$, so the angle differs by 180° |
| Bit is 1 when | $I(p_j) > I(p_i)$ | $I(p_i) > I(p_j)$ |
| Parabola along scale | variable not stated; the figure draws $\log_2 t$ | in relative scale: 0.75, 1, 1.5 on octaves; 2/3, 1, 4/3 on intra-octaves; 0.7, 1, 1.5 on $c_0$; result clamped to that interval |
| Layer coordinates | not stated | pixel $x$ of a layer maps to $t x + (t-1)/2$ in $c_0$ |
| Top layer | not stated | compared with the layer below only; keeps the scale of the layer |
| Pattern outside the image | not stated | keypoint removed |
| Look-up table of rotated and scaled patterns | about 40 MB | 64 scales, 1024 rotations |

The choice of variable changes the scale: for scores 60, 80, 70 around a point on an octave, the fit gives a factor of 1.18 in relative scale and 1.12 in $\log_2 t$. Strings computed with the equations as printed do not match those of the release. The OpenCV version, in [opencv_contrib at commit b0b0465](https://github.com/opencv/opencv_contrib/blob/b0b0465381d21c685d26b32c85cece92b59ad8a6/modules/xfeatures2d/src/brisk.cpp), uses the paper's pattern and the signs of the release.

## Reported results

The data are the sequences of Mikolajczyk and Schmid, six images each, all compared with image 1. SURF is the original implementation and SIFT that of OpenCV 2.2.

**Repeatability** is the number of corresponding keypoints over the smaller number of keypoints visible in both images, with an overlap error of 50 %. The BRISK threshold is constant over a sequence, and the SURF threshold is adapted to give about the same number of correspondences. Values are in percent, approximate, read from the bars of the paper.

| Sequence (change) | Images compared with image 1 | BRISK | SURF |
|---|---|---|---|
| Graffiti (viewpoint) | 20, 30, 40, 50° | 68, 61, 59, 29 | 71, 66, 56, 22 |
| Wall (viewpoint) | 20, 30, 40, 50, 60° | 81, 77, 67, 53, 33 | 77, 74, 69, 58, 43 |
| Boat (zoom and rotation) | scale about 1.1, 1.4, 1.9, 2.4, 2.8 | 75, 72, 65, 61, 44 | 76, 77, 74, 73, 51 |
| Leuven (brightness) | images 2 to 6 | 74, 72, 73, 69, 71 | 80, 82, 81, 78, 76 |

BRISK is higher on Graffiti at 40 and 50° and on Wall at 20 and 30°. SURF is higher on all other pairs: by less than one point on Boat at a scale change of 1.1, and by 5 to 10 points on all five pairs of Leuven.

**Whole pipeline**, each method with its own detector and descriptor, matching by a distance threshold. The authors set the detection thresholds for about equal numbers of correspondences; on Bikes, SIFT has 660 against 465 for SURF and 476 for BRISK. The table gives approximate recall at $1 - \text{precision} = 0.4$, read from one point of each curve.

| Images (change) | BRISK | SURF | SIFT |
|---|---|---|---|
| Graffiti 1-3 (viewpoint) | 0.22 | near 0 | near 0 |
| Wall 1-4 (viewpoint) | 0.35 | 0.53 | 0.43 |
| Wall, image 1 rotated by 60° | 0.63 | 0.53 | 0.72 |
| Boat 1-4 (zoom and rotation) | 0.27 | 0.38 | 0.19 |
| Bikes 1-4 (blur) | 0.42 | 0.64 | 0.33 |
| Trees 1-4 (blur) | 0.14 | 0.29 | 0.06 |
| Leuven 1-4 (brightness) | 0.44 | 0.33 | 0.46 |
| Ubc 1-4 (JPEG) | 0.56 | 0.59 | 0.23 |

No method leads on all pairs, and some curves of BRISK and SURF cross. On Leuven 1-4 SURF is above BRISK between $1 - \text{precision}$ of about 0.48 and 0.85. On Graffiti 1-3 SURF reaches BRISK at about 0.78, and on Ubc 1-4 BRISK passes SURF at about 0.63.

The authors attribute the lower BRISK result on Trees and Bikes to the sensitivity of the FAST score to blur: BRISK finds 5949 regions in image 1 of Trees and 2004 in image 4.

**Cost of invariance.** Wall 1-2 has no rotation or scale change. There the unrotated single-scale version of BRISK and [BRIEF](/atlas/brief) with 64 bytes, on the same keypoints, reach about 0.83 to 0.85 recall at $1 - \text{precision} = 0.4$. The full BRISK, with its own multi-scale keypoints, reaches about 0.54.

**Time.** One core of a 2.67 GHz i7 laptop, first Graffiti image (800 × 640), mean of 100 runs:

| | BRISK | SURF | SIFT |
|---|---|---|---|
| Keypoints | 1051 | 1557 | 1851 |
| Detection (ms) | 17.2 | 107.9 | 1611 |
| Description (ms) | 22.1 | 559.1 | 9784 |
| Total (ms) | 39.3 | 667 | 11395 |
| Per keypoint (ms) | 0.037 | 0.43 | 6.2 |

BRISK takes 17 times less time than SURF in total on that image, and 6.3 times less for detection alone. Brute-force matching of Graffiti images 1 and 3 takes 20.6 ns per comparison for BRISK, 66.2 ns for SURF and 67.1 ns for SIFT.

# Remarks

- Per keypoint, the descriptor needs two passes of 60 smoothed samples, each a constant-time read of the integral image, 870 pair gradients and 512 comparisons. A comparison of two descriptors is an XOR and a bit count over 64 bytes.
- Only image structure that passes the segment test produces keypoints. The authors state that the FAST score is more sensitive to blur than blob-like detectors.
- A keypoint has one scale and one orientation. Affine shape and viewpoint change are not modelled.
- The paper states that detector and descriptor can each be combined with other methods.
- Where rotation and scale change are known to be absent, invariance costs recall, as the Wall 1-2 result shows.
- For the choice between this method and SURF, see [When to choose SURF over BRISK](/atlas/surf#when-to-choose-surf-over-brisk).

# References

1. S. Leutenegger, M. Chli, R. Siegwart. *BRISK: Binary Robust Invariant Scalable Keypoints.* IEEE International Conference on Computer Vision (ICCV), 2011. [doi:10.1109/ICCV.2011.6126542](https://doi.org/10.1109/ICCV.2011.6126542)
2. E. Rosten, T. Drummond. *Machine Learning for High-Speed Corner Detection.* European Conference on Computer Vision (ECCV), 2006. [edwardrosten.com](https://www.edwardrosten.com/work/rosten_2006_machine.pdf)
3. M. Calonder, V. Lepetit, C. Strecha, P. Fua. *BRIEF: Binary Robust Independent Elementary Features.* European Conference on Computer Vision (ECCV), 2010. [doi:10.1007/978-3-642-15561-1_56](https://doi.org/10.1007/978-3-642-15561-1_56)
4. H. Bay, T. Tuytelaars, L. Van Gool. *SURF: Speeded Up Robust Features.* European Conference on Computer Vision (ECCV), 2006. [doi:10.1007/11744023_32](https://doi.org/10.1007/11744023_32)
5. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* International Journal of Computer Vision, 60(2), 2004. [cs.ubc.ca](https://www.cs.ubc.ca/~lowe/papers/ijcv04.pdf)
