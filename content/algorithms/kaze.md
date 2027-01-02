---
title: "KAZE Features"
date: 2027-01-01
summary: "Detects keypoints as Hessian-determinant maxima in a scale space built by nonlinear diffusion, which smooths less across strong edges than a Gaussian, and describes them with a 64-D M-SURF vector."
tags: ["keypoint-detection", "local-descriptors", "multi-scale", "blob-detection"]
domain: features
tasks: [feature-detection, local-feature-matching]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [local-feature-detection, scale-space, feature-descriptors]
failureModes: []
sources:
  primary: alcantarilla2012-kaze
  references: [lowe2004-sift, bay2006-surf]
  impl:
    repo: https://github.com/pablofdezalc/kaze
    commit: 93f358f5807d1f7eb32a871918aa424babc898b5
    files: [src/lib/KAZE.cpp, src/lib/nldiffusion_functions.cpp]
  notes: |
    Variable-conductance diffusion dL/dt = div(c grad L), c = g(|grad L_sigma|)
    (Eqs. 1-4), k = 70th percentile of the gradient histogram. Levels
    sigma_i = sigma_0 2^(o+s/S), t_i = sigma_i^2 / 2 (Eqs. 7-8), O = 4, S = 3,
    all at full resolution. One AOS step per level, written as the mean of
    one-dimensional implicit solves with step m*tau. Hessian determinant
    maxima (Eq. 10), SURF-style orientation, M-SURF 64-D descriptor.
    The official code has other defaults (FED, 4 sub-levels).
---

# Goal

Detect keypoints in a grey-scale image and describe each by position, scale, dominant orientation and a unit 64-vector. The scale space is built by nonlinear diffusion instead of Gaussian convolution. The diffusion is weak where the gradient of the smoothed image is large, so that noise is smoothed while object boundaries are kept. All levels have the input resolution, and keypoints are maxima of the scale-normalised Hessian determinant.

# Algorithm

Let $L(x, y, t)$ denote the evolving grey image, with $L(x, y, 0)$ the input.
Let $t$ denote the evolution time and $\nabla L_\sigma$ the gradient of a Gaussian-smoothed copy of $L$.
Let $c$ denote the conductivity and $k > 0$ the contrast parameter.
Let $O$ denote the number of octaves, $S$ the number of sub-levels per octave and $\sigma_0$ the base scale.
Let $\sigma_i$ and $t_i$ denote the scale and evolution time of level $i$, and $L^i$ its image.
Let $m = 2$ denote the number of image dimensions and $A_l$ the diffusion matrix along dimension $l$.

## Why the diffusion is nonlinear

The authors argue that Gaussian blurring does not respect the natural boundaries of objects. A Gaussian acts the same way at every pixel, so it blurs edges together with noise. Gaussian smoothing is diffusion with constant conductivity. A conductivity that falls where the gradient is large smooths noise and keeps boundaries.

:::definition[Nonlinear diffusion]
The image evolves under a conductivity that depends on the gradient of its smoothed copy.

$$
\frac{\partial L}{\partial t} = \operatorname{div}\big(c(x, y, t)\,\nabla L\big), \qquad c(x, y, t) = g\big(|\nabla L_\sigma(x, y, t)|\big).
$$
:::

:::definition[Conductivity functions]
Each of three choices of $g$ equals 1 on flat regions and falls as the gradient grows. The first two are the conductances of [Perona and Malik](/atlas/perona-malik-diffusion), evaluated here on the smoothed gradient.

$$
\begin{aligned}
g_1 &= \exp\!\left(-\frac{|\nabla L_\sigma|^2}{k^2}\right), \qquad g_2 = \frac{1}{1 + |\nabla L_\sigma|^2 / k^2}, \\
g_3 &= \begin{cases} 1, & |\nabla L_\sigma| = 0, \\ 1 - \exp\!\left(-\dfrac{3.315}{(|\nabla L_\sigma| / k)^8}\right), & |\nabla L_\sigma| > 0. \end{cases}
\end{aligned}
$$
:::

At $|\nabla L_\sigma| = k$ the three values are 0.368, 0.5 and 0.964. According to the paper, $g_1$ promotes high-contrast edges and $g_2$ wide regions over smaller ones. With $g_3$, smoothing on both sides of an edge is much stronger than across it.

:::definition[Contrast parameter]
$k$ is the 70th percentile of the gradient histogram of the input smoothed with a Gaussian of standard deviation $\sigma_0$. It is computed once and serves all levels. It can also be set by hand.
:::

## Levels and evolution times

:::definition[Evolution times]
Level $i = oS + s$, with $o = 0, \dots, O-1$ and $s = 0, \dots, S-1$, has a scale in pixels and a time.

$$
\sigma_i = \sigma_0\, 2^{\,o + s/S}, \qquad t_i = \tfrac{1}{2}\sigma_i^2.
$$
:::

The relation $t = \sigma^2/2$ is that of Gaussian smoothing and only supplies the times. The nonlinearly diffused image at $t_i$ is not the Gaussian convolution with $\sigma_i$.

The experiments use $O = 4$ and $S = 3$. The paper's text gives no $\sigma_0$. The times printed in its Fig. 2 fit $\sigma_0 = 1.6$, which is also the value in the official code. The 12 levels are then:

| $i$ | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| $\sigma_i$ | 1.60 | 2.02 | 2.54 | 3.20 | 4.03 | 5.08 | 6.40 | 8.06 | 10.16 | 12.80 | 16.13 | 20.32 |
| $t_i$ | 1.28 | 2.03 | 3.23 | 5.12 | 8.13 | 12.90 | 20.48 | 32.51 | 51.61 | 81.92 | 130.04 | 206.43 |

The steps $\tau = t_{i+1} - t_i$ grow from 0.75 to 76.4.

## Diffusion step

:::definition[AOS step]
One step per level takes $L^i$ to $L^{i+1}$ as the mean of one-dimensional implicit solves, with $\tau = t_{i+1} - t_i$.

$$
L^{i+1} = \frac{1}{m}\sum_{l=1}^{m}\big(I - m\tau A_l(L^i)\big)^{-1} L^i.
$$
:::

The paper names additive operator splitting (AOS) and describes one-dimensional tridiagonal solves, but prints the unsplit system $(I - \tau\sum_l A_l)^{-1}$. The authors' code computes the mean of a row solve and a column solve. The two agree to first order in $\tau$. The factor $m$ inside the inverse is needed, because without it the image evolves at half speed in two dimensions.

The paper does not define $A_l$. In the official code, neighbours $p$ and $q$ along axis $l$ are coupled by the off-diagonal entry $(g_p + g_q)/2$. The diagonal is minus the row sum, no flux crosses the border, and the grid spacing is 1. The conductivity is computed from $L^i$ and held fixed during the step.

Properties of this step, from the formula and from tests, not from the paper:

- Each matrix $I - m\tau A_l$ is symmetric and strictly diagonally dominant, with unit row sums and non-positive off-diagonal entries. Its inverse has non-negative entries and unit row and column sums.
- The step is therefore stable for every $\tau > 0$, as the paper states. It keeps the mean grey value, and no output value leaves the input range.
- It does not rule out new local extrema in two dimensions: on small random images, some steps leave more interior extrema than before.
- Stability does not bound the error of one large step. On a $16 \times 16$ step edge of 140 grey levels with Gaussian noise of 5 to 20 grey levels, $g_2$ frozen and $\tau = 76.4$, the rms error against the exact evolution was 30 to 45 % of the rms change. The unsplit system gave 9 to 18 %. Several sub-steps per level are an implementer's option.
- An explicit step is guaranteed to stay in range only for $\tau \le 0.25$ on this grid with $g \le 1$. Every KAZE step is longer.
- With $g \equiv 1$, one step per level gives the variance $\sigma_i^2$ of the target Gaussian but not its shape. At level 9, starting from a Gaussian of 1.6 px, the largest difference is about two thirds of the peak.

## Detector

:::definition[Hessian response]
The response at level $i$ is the determinant of the Hessian of $L^i$, normalised by scale, with derivatives in grey levels per pixel.

$$
R_i = \sigma_i^4\,\big(L_{xx} L_{yy} - L_{xy}^2\big).
$$
:::

The paper prints the factor $\sigma^2$ and does not state how its derivatives are normalised. The official code divides the Scharr differences by the step and uses $\sigma^4$. For exact derivatives in the linear scale space, on a Gaussian blob of width $s$, $\sigma^4 \det H$ peaks at $\sigma = s$ and $\sigma^2 \det H$ at $\sigma = s/\sqrt{3}$.

The derivatives are $3 \times 3$ Scharr filters with step $\sigma_i$. Second derivatives apply the filters twice.

Maxima are sought in position and scale, on all levels except the first and the last. The window is $\sigma_i \times \sigma_i$ pixels on levels $i-1$, $i$ and $i+1$, and a $3 \times 3$ window is tested first. A quadratic fit refines the position to sub-pixel accuracy.

## Orientation and descriptor

The orientation uses $L_x$ and $L_y$ sampled with spacing $\sigma_i$ inside a circle of radius $6\sigma_i$. The samples are weighted by a Gaussian centred on the keypoint. A sector of angle $\pi/3$ slides over the response vectors, and the longest sum gives the orientation.

:::definition[M-SURF descriptor]
A $24\sigma_i \times 24\sigma_i$ grid, turned to the orientation together with the derivative directions, is covered by $4 \times 4$ subregions of $9\sigma_i \times 9\sigma_i$. Each subregion sums its derivative responses into four numbers.

$$
d_v = \Big(\sum L_x,\ \sum L_y,\ \sum |L_x|,\ \sum |L_y|\Big).
$$
:::

- Subregion centres are $5\sigma_i$ apart, and neighbouring subregions share 4 samples. This is the layout of the official code.
- Inside a subregion the responses are weighted by a Gaussian of standard deviation $2.5\sigma_i$ at its centre.
- Each $d_v$ gets a second Gaussian weight over the $4 \times 4$ array, with $\sigma_2 = 1.5$ in units of subregions (centres at $\pm 0.5$ and $\pm 1.5$). The unit is that of the official code. A corner subregion has 0.41 of the weight of a central one.
- The 64 values are normalised to unit length. An upright variant skips the orientation.

## Procedure

:::algorithm[KAZE detection and description]
::input[Grey-scale image $I$; octaves $O$, sub-levels $S$, base scale $\sigma_0$; conductivity $g$.]
::output[Keypoints $(x, y, \sigma, \theta)$, each with a unit vector in $\mathbb{R}^{64}$.]

1. Smooth $I$ with a Gaussian of standard deviation $\sigma_0$ to obtain $L^0$.
2. Compute the contrast parameter $k$ from the gradient histogram of $L^0$.
3. Compute $\sigma_i$ and $t_i$ for the $OS$ levels.
4. For each level, compute $g$ from the smoothed gradient of $L^i$ and take one AOS step to $L^{i+1}$.
5. Compute the Scharr derivatives and $R_i$ on every level.
6. Keep the maxima of $R_i$ over position and level, and refine their positions.
7. Assign the dominant orientation of each keypoint.
8. Build the M-SURF vector and normalise it.
:::

The paper leaves the following to the implementer. These are conventions, not part of the method:

- a response threshold;
- a small positive $k$ for an image without gradients;
- $g_3 = 1$ where the exponent overflows;
- rejection of sub-pixel offsets above 1 and of keypoints whose grid leaves the image;
- no division when the descriptor norm is zero.

# Implementation

The evolution times in Rust:

```rust
/// Evolution times t_i = sigma_i^2 / 2 of the O*S levels, i = o*S + s.
fn evolution_times(sigma0: f64, octaves: usize, sublevels: usize) -> Vec<f64> {
    (0..octaves * sublevels)
        .map(|i| {
            let sigma = sigma0 * (i as f64 / sublevels as f64).exp2();
            0.5 * sigma * sigma
        })
        .collect()
}
```

One AOS step in Rust, with a Thomas solve for every row and column:

```rust
/// Thomas solve of (I - h A) x = b on one row or column.
/// A couples samples p and p+1 with weight (g_p + g_{p+1}) / 2; no flux at the ends.
fn solve_line(b: &[f64], g: &[f64], h: f64) -> Vec<f64> {
    let n = b.len();
    let (mut c, mut x) = (vec![0.0; n], vec![0.0; n]);
    let (mut lower, mut c_prev, mut x_prev) = (0.0, 0.0, 0.0);
    for p in 0..n {
        let upper = if p + 1 < n { -0.5 * h * (g[p] + g[p + 1]) } else { 0.0 };
        let pivot = 1.0 - lower - upper - lower * c_prev;
        c_prev = upper / pivot;
        x_prev = (b[p] - lower * x_prev) / pivot;
        (c[p], x[p], lower) = (c_prev, x_prev, upper);
    }
    for p in (0..n.saturating_sub(1)).rev() {
        x[p] -= c[p] * x[p + 1];
    }
    x
}

/// One AOS step, tau = t_{i+1} - t_i: mean of the row and column solves, each with 2*tau.
/// `l` and `g` are row-major; `g` >= 0 is computed from `l` and stays fixed.
fn aos_step(l: &[f64], g: &[f64], width: usize, tau: f64) -> Vec<f64> {
    assert!(width > 0 && l.len() % width == 0 && g.len() == l.len());
    let height = l.len() / width;
    let mut out = vec![0.0; l.len()];
    // (start of line k, stride inside a line, samples per line, lines)
    for (start, stride, n, lines) in [(width, 1, width, height), (1, width, height, width)] {
        for k in 0..lines {
            let at = |p: usize| k * start + p * stride;
            let b: Vec<f64> = (0..n).map(|p| l[at(p)]).collect();
            let c: Vec<f64> = (0..n).map(|p| g[at(p)]).collect();
            for (p, v) in solve_line(&b, &c, 2.0 * tau).into_iter().enumerate() {
                out[at(p)] += 0.5 * v;
            }
        }
    }
    out
}
```

## Defaults of the official code

The paper names a project page that links to the first author's repository (BSD-3-Clause). At commit `93f358f` (2016-01-09, version 1.8.0) the code is newer than the paper and differs from it.

| Item | Paper | Official code |
|---|---|---|
| Time stepping | AOS | Fast Explicit Diffusion by default; AOS available. The README points to papers of 2010 and 2013 for the former |
| Sub-levels $S$ | 3 | 4 |
| $\sigma_0$ | not in the text | 1.6 |
| Conductivity | no default stated; timings use $g_2$ | $g_2$ |
| Gradient for $g$ | Gaussian of unstated width | previous level smoothed with 1 px |
| $k$ | 70th percentile, image smoothed with $\sigma_0$ | 70th percentile of non-zero gradients, 300 bins, image smoothed with 1 px |
| Response | $\sigma^2 \det H$ | $\sigma_i^4 \det H$, with $\sigma_i$ rounded to an integer and derivatives of level $i-1$ smoothed with 1 px |
| Maxima | $\sigma_i \times \sigma_i$ window | response threshold, $3 \times 3$ windows, then the weaker of two points closer than $\sigma_i$ on the same or a neighbouring level is removed |
| Refinement | position | position and scale together; offsets above 1 are dropped |
| Orientation | weight width and sector step not stated | weight $2.5\sigma_i$, 109 samples, sector step 0.15 rad |

## Reported results

All figures are the authors' own. The baselines are SURF (the original closed-source library), SIFT (VLFeat) and STAR (OpenCV's CenSurE detector with an M-SURF descriptor). Thresholds were set for about the same number of features per image. $O = 4$ for all methods and $S = 3$ for SIFT and KAZE.

Time in seconds for detection, orientation and description, on a Core 2 Duo 2.4 GHz laptop, with $g_2$ and AOS parallelised over the image dimensions (Table 1):

| | UBC 1, $800 \times 640$ | Trees 6, $1000 \times 700$ |
|---|---|---|
| KAZE scale space | 1.14 | 1.53 |
| KAZE detection | 0.68 | 0.93 |
| KAZE description | 0.38 | 0.20 |
| KAZE total | 2.20 | 2.66 |
| SURF | 0.89 | 0.63 |
| SIFT | 2.66 | 2.77 |
| STAR | 0.25 | 0.32 |
| KAZE keypoints | 1463 | 765 |

KAZE takes 2.5 and 4.2 times the SURF time, and 0.83 and 0.96 times the SIFT time. The keypoint counts of the other methods are not given.

Repeatability is the number of corresponding keypoints over the smaller number of keypoints visible in both images, with overlap error below 50 %. The data are the Mikolajczyk sequences and Iguazu, the authors' set with added Gaussian noise. Values in percent are read from the bars of Fig. 4 and are approximate.

| Image (change) | SURF | SIFT | STAR | KAZE $g_2$ |
|---|---|---|---|---|
| Bikes 6 (blur) | 70 | 30 | 40 | 93 |
| Trees 5 (blur) | 67 | 32 | 57 | 83 |
| Iguazu 6 (noise) | 48 | 21 | 37 | 60 |
| UBC 6 (JPEG) | 58 | 53 | 58 | 78 |
| Boat 4 (zoom and rotation) | 31 | 29 | 33 | 41 |
| Graffiti 2 (viewpoint) | 52 | 49 | 56 | 63 |
| Graffiti 4 (viewpoint) | 31 | 27 | 34 | 37 |
| Graffiti 5 (viewpoint) | 9 | 7 | 9 | 10 |

KAZE's margin is largest under blur, noise and compression. On Graffiti from image 3 on it is 1 to 4 points over the best other method. The authors find $g_2$ slightly more repeatable than $g_1$ and $g_3$.

Matching uses the nearest neighbour. Recall is correct matches over correspondences, with correctness judged by overlap error (Fig. 5). Descriptors are upright for all methods on Bikes, Iguazu, Trees and UBC. Correspondences are printed in the figure; the highest recall of each curve is read from it.

| Pair | Correspondences, SURF / SIFT / STAR / KAZE $g_2$ | Highest recall, SURF / SIFT / STAR / KAZE $g_1$ to $g_3$ |
|---|---|---|
| Bikes 1-6 | 711 / 314 / 486 / 838 | 0.78 / 0.80 / 0.89 / 0.98-0.99 |
| Boat 1-4 | 388 / 372 / 563 / 684 | 0.74 / 0.68 / 0.71 / 0.72-0.74 |
| Graffiti 1-2 | 666 / 646 / 1218 / 1343 | 0.81 / 0.87 / 0.80 / 0.82-0.86 |
| Iguazu 1-6 | 726 / 347 / 606 / 976 | 0.57 / 0.52 / 0.44 / 0.87-0.88 |
| Trees 1-5 | 763 / 330 / 704 / 894 | 0.62 / 0.56 / 0.70 / 0.86-0.88 |
| UBC 1-6 | 846 / 753 / 784 / 1143 | 0.88 / 0.65 / 0.85 / 0.97-0.98 |

On Boat the SURF curve lies above KAZE up to a 1 − precision of about 0.5. On one pair of images of a deforming sheet of paper (frames 262 and 315), KAZE gave more inliers than the others at every distance-ratio threshold from 0.5 to 1.0.

# Remarks

- Cost: each AOS step is linear in the number of pixels. All $OS$ levels are kept at full resolution, so the scale space grows with $OS$ times the pixel count.
- The invariance is to scale and rotation. No affine frame is estimated, and on Graffiti image 5 the repeatability of all four methods is near 10 %.
- One $k$ per image serves every level. The paper notes that a more detailed analysis of $k$ may help some images.
- The paper has no ablation. Its gains cannot be assigned to the nonlinear diffusion alone, since the detector, the derivative filters and the resolution also differ from the baselines, and the descriptor differs from those of SURF and SIFT.
- The comparison of KAZE with SIFT is hosted on the SIFT page. See [When to choose SIFT over KAZE](/atlas/sift#when-to-choose-sift-over-kaze).

# References

1. P. F. Alcantarilla, A. Bartoli, A. J. Davison. *KAZE Features.* European Conference on Computer Vision (ECCV), 2012. [PDF](https://www.doc.ic.ac.uk/~ajd/Publications/alcantarilla_etal_eccv2012.pdf)
2. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* International Journal of Computer Vision, 60(2), 2004. [PDF](https://www.cs.ubc.ca/~lowe/papers/ijcv04.pdf)
3. H. Bay, T. Tuytelaars, L. Van Gool. *SURF: Speeded Up Robust Features.* European Conference on Computer Vision (ECCV), 2006. [link.springer.com](https://link.springer.com/content/pdf/10.1007/11744023_32.pdf)
