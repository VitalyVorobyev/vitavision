---
title: "Harris Corner Detector"
date: 2026-04-15
summary: "Scores each pixel by the Harris response R = det(M) − k·tr(M)², where M is the gradient covariance matrix summed over a Gaussian window; returns integer pixel locations where R is positive (in practice above a threshold) and an 8-way local maximum."
tags: ["keypoint-detection"]
domain: features
tasks: [corner-detection]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [local-feature-detection, image-gradient, structure-tensor, non-maximum-suppression]
failureModes: []
relations:
  - type: compared_with
    target: shi-tomasi-corner-detector
    confidence: high
  - type: compared_with
    target: fast-corner-detector
    confidence: high
  - type: compared_with
    target: chess-corners
    confidence: high
    caution: "Peer choice only for chessboard vertex detection; ChESS responds exclusively to X-junctions and is not a general corner detector."
  - type: feeds_into
    target: orb
    confidence: medium
    caution: "Used only as a corner-strength filter to rank FAST keypoints, not as a detector."
  - type: feeds_into
    target: nister-visual-odometry
    confidence: medium
    caution: "Front end with its own filters and bucketed saturation, without a global threshold."
sources:
  primary: harris1988-corner
  references: [shi-tomasi1994-features]
  notes: |
    Structure tensor M = sum_w [Ix^2, IxIy; IxIy, Iy^2] over a Gaussian-weighted
    window w. Response R = det(M) - k * tr(M)^2 with empirical constant k (no value given in the paper).
---

# Goal

Detect corners in a grayscale image $I: \Omega \to \mathbb{R}$ on pixel domain $\Omega \subset \mathbb{Z}^2$. Output: a set of integer pixel locations $\{(x_i, y_i)\} \subset \Omega$ at which intensity varies strongly in two independent directions. The detector responds to local image structure where both principal curvatures of the local autocorrelation function are large — flat regions and edges are suppressed.

# Algorithm

Let $I_x, I_y: \Omega \to \mathbb{R}$ denote the image derivatives in the horizontal and vertical directions. The original kernel is the central difference $I_x = I \otimes (-1, 0, 1)$ and $I_y = I \otimes (-1, 0, 1)^\top$; Sobel kernels are a common alternative. Let $w(u, v)$ denote a Gaussian window with standard deviation $\sigma$:

$$
w(u, v) = \exp\!\left(-\frac{u^2 + v^2}{2\sigma^2}\right).
$$

Let $\alpha, \beta$ denote the eigenvalues of $M$ at a given pixel.

:::definition[Structure tensor (M)]
The $2 \times 2$ symmetric matrix summarising gradient covariance in a local neighbourhood.

$$
M = \sum_{(u,v)} w(u,v)
\begin{bmatrix}
I_x^2 & I_x I_y \\
I_x I_y & I_y^2
\end{bmatrix},
$$

with entries $A = I_x^2 \otimes w$, $B = I_y^2 \otimes w$, $C = (I_x I_y) \otimes w$, so that $\operatorname{tr}(M) = A + B = \alpha + \beta$ and $\det(M) = AB - C^2 = \alpha\beta$.
:::

:::definition[Harris response (R)]
A rotation-invariant corner score expressed in terms of $\operatorname{tr}(M)$ and $\det(M)$ to avoid explicit eigendecomposition.

$$
R = \det(M) - k \cdot \operatorname{tr}(M)^2,
$$

where $k$ is an empirical sensitivity constant; the paper specifies no value ($k = 0.04$ is used for the Harris baseline in Bennett & Lasenby, 2013). $R > 0$ in corner regions, $R < 0$ on edges, and $|R|$ small in flat regions.
:::

![Harris response regions in the (λ₁, λ₂) plane: flat near the origin, edge along each axis (R < 0), corner along the diagonal (R > 0).](./images/harris-corner-detector/eigenvalue-classification.svg)

## Procedure

:::algorithm[Harris corner detection]
::input[Grayscale image $I$ on domain $\Omega$; Gaussian window parameter $\sigma$; sensitivity constant $k$; threshold $\tau$.]
::output[Set of integer pixel locations $\{(x_i, y_i)\}$ marking detected corners.]

1. Compute $I_x$ and $I_y$ across the image via central differences or Sobel operators.
2. Form the per-pixel products $I_x^2$, $I_y^2$, and $I_x I_y$.
3. Convolve each product with the Gaussian window $w$ to obtain the entries $A$, $B$, $C$ of $M$ at every pixel.
4. Compute $R(x, y) = (A \cdot B - C^2) - k \cdot (A + B)^2$ at every pixel.
5. Keep only corner-region pixels ($R > 0$); the paper removes flat regions by a threshold on $\operatorname{tr}(M)$. A threshold $\tau$ on $R$ (discard $R \leq \tau$) is a common implementation convention, not the paper's rule.
6. Apply non-maximum suppression: retain only pixels whose $R$ value is an 8-way local maximum.
:::

# Implementation

The per-pixel response computation in Rust:

```rust
fn harris_response(img: &[f32], w: usize, h: usize, sigma: f32, k: f32) -> Vec<f32> {
    // Step 1: gradients via central differences
    let (ix, iy) = gradients(img, w, h);
    // Step 2: per-pixel products
    let ixx: Vec<f32> = ix.iter().zip(&ix).map(|(a, b)| a * b).collect();
    let iyy: Vec<f32> = iy.iter().zip(&iy).map(|(a, b)| a * b).collect();
    let ixy: Vec<f32> = ix.iter().zip(&iy).map(|(a, b)| a * b).collect();
    // Step 3: Gaussian-blur each component to obtain M's entries A, B, C
    let a = gaussian_blur(&ixx, w, h, sigma);
    let b = gaussian_blur(&iyy, w, h, sigma);
    let c = gaussian_blur(&ixy, w, h, sigma);
    // Step 4: R = det(M) - k * tr(M)^2 per pixel
    a.iter().zip(&b).zip(&c)
        .map(|((&aa, &bb), &cc)| (aa * bb - cc * cc) - k * (aa + bb).powi(2))
        .collect()
}
```

`gradients` and `gaussian_blur` are standard helpers; `gradients` returns central-difference derivatives and `gaussian_blur` applies a separable Gaussian kernel. Each line of the kernel corresponds directly to a step in the [Procedure](#procedure) above.

# Remarks

- Complexity: $O(|\Omega|)$ per scale — gradient computation, three convolutions (one per product $I_x^2$, $I_y^2$, $I_x I_y$), and a fixed scalar arithmetic pass per pixel. Separable Gaussian convolutions vectorize over rows.
- The paper specifies no value for the sensitivity constant $k$; Bennett & Lasenby (2013) use $k = 0.04$ for their Harris baseline. The response is a continuous function of $k$; smaller values suppress edge responses less aggressively.
- The response is rotation-invariant by construction: $\operatorname{tr}(M)$ and $\det(M)$ are both rotation-invariant quantities.
- Contrast scaling: under intensity scaling $I \to \rho I$, the eigenvalues $\alpha, \beta$ scale as $\rho^2$ and $R$ scales as $\rho^4$. The threshold $\tau$ must be adapted per-image; a fixed $\tau$ across exposures yields inconsistent detection rates.
- The detector is not scale-invariant. Multi-scale detection requires running the detector on a Gaussian image pyramid.
- The detector responds to general 2D intensity variation; it does not encode X-junction geometry. For chessboard calibration targets, a domain-specific detector yields higher selectivity.
- Scope: this page covers the corner-detection path only. The original paper additionally defines edge pixels as $R < 0$ local minima in the dominant gradient direction, producing a combined edge-vertex map; that path is omitted here.
- ORB uses the Harris response to rank FAST keypoints rather than as a stand-alone detector: at each pyramid level, FAST-9 generates candidates, then $R$ orders them and the top-$N$ survive. Harris is used for ordering because FAST has large responses along edges.

## When to choose Harris over Shi-Tomasi

[Shi-Tomasi](/atlas/shi-tomasi-corner-detector) computes the same structure tensor $M$ but uses $R = \min(\lambda_1, \lambda_2)$ instead of $\det(M) - k\,\mathrm{tr}(M)^2$. The two operators differ in three concrete ways:

| | Harris | Shi-Tomasi |
|---|---|---|
| Response form | $\lambda_1\lambda_2 - k(\lambda_1+\lambda_2)^2$ | $\min(\lambda_1, \lambda_2)$ |
| Eigendecomposition | not required (uses $\det$ and $\mathrm{tr}$) | not required either: the smaller eigenvalue of the $2 \times 2$ matrix has a closed form (no iterative eigendecomposition) |
| Hyperparameter | empirical sensitivity constant $k$ | none beyond the threshold |
| Threshold meaning | algebraic units of gradient-squared-squared | proportional to the smaller principal curvature |

Choose Harris when (1) you want to skip the per-pixel $\sqrt{\,}$ for eigenvalue extraction — this matters in tight per-pixel budgets, e.g. embedded vision; (2) you are happy tuning $k$ once for your imagery and want a smooth response surface (Shi-Tomasi's $\min$ has a non-differentiable ridge at $\lambda_1 = \lambda_2$); (3) you need exactly the operator from the literature, since most reference implementations and many follow-on detectors (FAST, ChESS) use Harris as a comparison baseline.

Choose Shi-Tomasi when the threshold's meaning matters — the $\min$-eigenvalue scales as $\rho^2$ under intensity scaling $I \to \rho I$, whereas Harris's $R$ scales as $\rho^4$, so the Shi-Tomasi threshold is less contrast-sensitive but still needs adaptation across exposures.

## When to choose Harris over FAST

[FAST](/atlas/fast-corner-detector) replaces the gradient-based operator with a binary segment-test on a 16-pixel Bresenham ring around each candidate. The operators detect overlapping but distinct corner sets:

| | Harris | FAST |
|---|---|---|
| Per-pixel cost | 3 convolutions + arithmetic | about 2.3 pixel tests per pixel on average (learned decision tree) |
| Output | continuous response, ranks corners | binary segment test; adds a score $V$ for NMS, but a weak cornerness measure (ORB re-ranks with Harris) |
| Noise robustness | strong (gradient averaging integrates noise) | weak (point intensity comparisons amplify noise) |
| Rotation invariance | yes by construction | not claimed; depends on threshold $t$ and can respond to 1-pixel-wide lines at certain angles |

Choose Harris when (1) you need a continuous ranking — NMS works on Harris responses, while FAST returns a binary mask that downstream code typically re-ranks with Harris anyway; (2) you have a noise budget — Rosten 2006 reports FAST's repeatability collapses faster than Harris under additive noise (Figure 6D); (3) the speed gap doesn't pay for itself in your pipeline.

Choose FAST when detection time is the bottleneck (Rosten reports about 1.33 ms vs 24.0 ms per 768×288 field for FAST-9 vs Harris) and downstream stages tolerate the binary output — typical in real-time visual SLAM front-ends where the detector's recall, not its rank quality, is what matters.

## When to choose Harris over ChESS

[ChESS](/atlas/chess-corners) is X-junction-specific by construction: it computes a continuous response $R = \text{sum response} - \text{diff response} - 16 \times \text{mean response}$ on a 16-sample ring tuned to detect 4-quadrant alternating intensity patterns. Harris responds to any 2D intensity variation — corners, blobs, T-junctions, generic interest points — without target-specific tuning.

| | Harris | ChESS |
|---|---|---|
| Detects | general 2D corners | X-junctions only |
| On a chessboard | fires at X-corners, edge intersections, and texture | fires only at X-corners (rejects edges and blobs) |
| Sub-pixel refinement | not built in | not built in (the authors suggest centre-of-mass refinement) |
| Contrast sensitivity | $R$ scales as $\rho^4$ | $R$ scales linearly with contrast; fixed positive-response threshold plus relative-to-strongest filtering |

Choose Harris when the input is not a chessboard — Harris is the right tool for SfM front-ends, image matching, and tracking where any salient interest point is useful. Choose ChESS when the input is a chessboard calibration target and you need to suppress every false candidate (edge crossings, board borders, background texture) — Harris on a chessboard needs a downstream filter (one scheme: Hough-based line constraints, as in de la Escalera, cited by Bennett & Lasenby) to remove the non-X-corner candidates that ChESS rejects at source.

## When to choose Harris over SIFT

[SIFT](/atlas/sift) is a four-stage cascade — DoG scale-space extrema, sub-pixel refinement, canonical orientation, 128-D descriptor — engineered for scale-invariant matching across images. Harris is a single-scale corner-response operator. The two solve different problems and overlap only at "where to detect" in a fixed-scale image.

| | Harris | SIFT |
|---|---|---|
| Scale handling | single scale of integration window $\sigma$; multi-scale by external pyramid | scale-invariant by construction (DoG pyramid, automatic scale selection) |
| Output | corner-response score per pixel | keypoint $(x, y, \sigma, \theta)$ + 128-D descriptor |
| Per-detection cost | gradient + 3 convolutions + arithmetic | full pyramid, refinement, orientation histogram, descriptor — substantially more |
| Descriptor | none — pair with external descriptor | bundled 128-D L2-normalised vector |
| Repeatability under viewpoint change | falls off with any zoom or scale change | tolerates wide-baseline scale and rotation |

Choose Harris when (1) input scale is controlled — calibration-target detection, real-time tracking with bounded zoom, video stabilisation; (2) you need a per-pixel response surface for downstream filtering or saddle refinement, not a sparse keypoint set; (3) the downstream stage does not need a descriptor.

Choose SIFT when (1) the matching task spans different image resolutions, distances, or focal lengths and the detector must repeat across scale; (2) a self-contained detect-and-describe pipeline is required (matching, recognition, panorama assembly, structure-from-motion); (3) wide-baseline accuracy on textured rigid scenes is the success criterion and Harris+ad-hoc descriptor pairings have proven inadequate.

# References

1. C. Harris, M. J. Stephens. *A Combined Corner and Edge Detector.* Alvey Vision Conference, 1988. DOI: [10.5244/c.2.23](https://doi.org/10.5244/c.2.23)
2. J. Shi, C. Tomasi. *Good Features to Track.* IEEE CVPR, 1994. DOI: [10.1109/CVPR.1994.323794](https://doi.org/10.1109/CVPR.1994.323794)
