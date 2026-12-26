---
title: "Shape-Based Matching"
date: 2026-12-26
summary: "Locates a 2-D model under translation and rotation by averaging the cosine between model and image gradient directions, searched coarse-to-fine with an early-termination bound."
tags: ["classical", "multi-scale", "subpixel"]
domain: detection
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-gradient, image-pyramid, non-maximum-suppression]
failureModes: []
editorAlgorithmId: shape-match
sources:
  primary: steger2001-similarity
  references: [lewis1995-fast-ncc]
  notes: |
    Edition: the author's version of the DAGM 2001 paper. Representation and Eqs. 1-2 (Sec. 2);
    contrast-reversal variants Eqs. 3-4, noise threshold, score interpretation and the
    early-termination bound Eq. 5 (Sec. 2); model pyramid, search, tracking and quadratic pose
    refinement (Sec. 3); accuracy figures (Sec. 5), reported without protocol.
---

# Goal

Given a model built from one image of an object, find the poses (translation and rotation) at which the object appears in a search image, under partial occlusion, clutter and nonlinear illumination change. The model is a set of points with direction vectors and the search image a dense field of direction vectors, which is not thresholded or segmented into edges. The score of a pose is the mean cosine between the model directions and the image directions found under them, and a threshold $s_{\min}$ on the score selects the instances.

# Algorithm

Let $p_i = (x_i, y_i)^\top$, $i = 1, \ldots, n$, denote the model points, relative to the centre of gravity of the model region or of the points.
Let $d_i = (t_i, u_i)^\top$ denote the direction vector at $p_i$, for example the image gradient.
Let $e_{x,y} = (v_{x,y}, w_{x,y})^\top$ denote the direction vector of the search image at pixel $(x, y)$, produced by the same feature extractor.
Let $R_\phi$ denote the rotation by $\phi$, and $p'_i = R_\phi\, p_i$, $d'_i = R_\phi\, d_i$ the rotated model.
Let $q = (x, y)^\top$ denote the image position at which the rotated model is evaluated.

## Similarity measures

:::definition[Unnormalised score (Eq. 1)]
Mean dot product of model and image vectors. Its value depends on the vector lengths and therefore on the brightness of the image.

$$
s = \frac{1}{n} \sum_{i=1}^{n} \bigl\langle d'_i,\, e_{q+p'_i} \bigr\rangle .
$$
:::

:::definition[Normalised score (Eq. 2)]
Mean cosine of the angle between model and image directions. All vectors are reduced to unit length. A score of 1 requires every edge to keep its contrast direction.

$$
s = \frac{1}{n} \sum_{i=1}^{n}
\frac{\langle d'_i,\, e_{q+p'_i} \rangle}{\lVert d'_i \rVert \, \lVert e_{q+p'_i} \rVert} .
$$
:::

:::definition[Global contrast reversal (Eq. 3)]
The absolute value of the sum accepts the object with all of its contrast directions reversed.

$$
s = \left| \frac{1}{n} \sum_{i=1}^{n}
\frac{\langle d'_i,\, e_{q+p'_i} \rangle}{\lVert d'_i \rVert \, \lVert e_{q+p'_i} \rVert} \right| .
$$
:::

:::definition[Local contrast reversal (Eq. 4)]
The absolute value of each term ignores the contrast direction of every point separately. The paper reserves this measure for rare circumstances.

$$
s = \frac{1}{n} \sum_{i=1}^{n}
\frac{\bigl| \langle d'_i,\, e_{q+p'_i} \rangle \bigr|}{\lVert d'_i \rVert \, \lVert e_{q+p'_i} \rVert} .
$$
:::

:::definition[Noise threshold]
An image vector shorter than a threshold $\tau$ contributes zero: $1 / \lVert e_{q+p'_i} \rVert$ is set to 0 when $\lVert e_{q+p'_i} \rVert < \tau$. The value of $\tau$ depends on the image noise and the filter. Without it, random directions at occluded points add different amounts in every frame, and the found pose of a static, partly occluded object jitters.
:::

## Early termination

:::definition[Partial score and bound (Eq. 5)]
The partial score after $j$ model points, written for Eq. (2), is

$$
s_j = \frac{1}{n} \sum_{i=1}^{j}
\frac{\langle d'_i,\, e_{q+p'_i} \rangle}{\lVert d'_i \rVert \, \lVert e_{q+p'_i} \rVert} .
$$

Every remaining term is at most 1, so the final score cannot reach $s_{\min}$ once

$$
s_j < s_{\min} - 1 + \frac{j}{n} .
$$
:::

The paper states that Eqs. (3) and (4) can be stopped early too, but writes the bound only for Eq. (2). Derivation for the other two: $\lvert s \rvert \le \lvert s_j \rvert + (n - j)/n$, so the test holds for Eq. (3) with $\lvert s_j \rvert$; the terms of Eq. (4) lie in $[0, 1]$, so it holds with the partial sum of the absolute values.

## Procedure

:::algorithm[Shape-based matching]
::input[Model image with a region of interest; search image; number of pyramid levels; angle range $[\phi_{\min}, \phi_{\max}]$ and optionally the angle step; score threshold $s_{\min}$; optionally a noise threshold $\tau$.]
::output[Poses $(x, y, \phi)$ with score above $s_{\min}$, finer than the pixel grid and the angle step.]

1. Build an image pyramid of the model image.
2. On every level, rotate the level image to each angle of the discretised range and extract the model points and direction vectors in the region of interest; for an extractor known to be isotropic, extract once per level and rotate the points and vectors.
3. Double the angle step from each level to the next coarser level.
4. Build the pyramid of the search image and apply the same filter on every level, without thresholding or segmentation.
5. On the top level, evaluate the score at every pose, stopping each evaluation by the bound of Eq. (5).
6. Keep the poses whose score exceeds $s_{\min}$ and is a local maximum among the neighbouring scores.
7. Track the candidates breadth-first down to the lowest level.
8. Fit a second-order polynomial in $(x, y, \phi)$ to the $3 \times 3 \times 3$ scores around each maximum, with 3-D facet-model masks, and report the pose at its maximum.
:::

```mermaid
flowchart TB
    M["Model image:<br/>rotated models per level"] --> T["Top level:<br/>exhaustive search"]
    S["Search image:<br/>direction vectors per level"] --> T
    T --> D["Breadth-first tracking,<br/>pose fit"]
```

The paper's system uses the Sobel filter as feature extractor; Canny edges, line detectors and corner detectors that return a direction are named as alternatives.

# Implementation

The score of one translation in Rust for a rotated model, with the three normalised measures, the noise threshold and the bound of Eq. (5). Rounding the offsets to whole pixels and giving zero to model points outside the image are choices of this sketch, not statements of the paper.

```rust
/// Model point of one rotated model: rounded offset p'_i and direction d'_i.
struct ModelPoint { dx: i32, dy: i32, t: f32, u: f32 }

#[derive(Clone, Copy, PartialEq)]
enum Polarity { Keep, Global, Local } // Eq. 2, Eq. 3, Eq. 4

/// Score at q = (qx, qy), or None once s_min is out of reach.
/// v and w are the row-major components of the image direction vectors.
fn score(
    model: &[ModelPoint], v: &[f32], w: &[f32], (width, height): (usize, usize),
    (qx, qy): (i32, i32), polarity: Polarity, tau: f32, s_min: f32,
) -> Option<f32> {
    let n = model.len() as f32;
    let mut sum = 0.0_f32; // n * s_j
    for (i, m) in model.iter().enumerate() {
        let (x, y) = (qx + m.dx, qy + m.dy);
        if x >= 0 && y >= 0 && (x as usize) < width && (y as usize) < height {
            let k = y as usize * width + x as usize;
            let len_e = v[k].hypot(w[k]);
            let len_d = m.t.hypot(m.u);
            if len_e >= tau && len_e > 0.0 && len_d > 0.0 {
                let c = (m.t * v[k] + m.u * w[k]) / (len_d * len_e);
                sum += if polarity == Polarity::Local { c.abs() } else { c };
            }
        }
        // s_j < s_min - 1 + j/n, multiplied by n, with j = i + 1.
        let partial = if polarity == Polarity::Global { sum.abs() } else { sum };
        if partial < (s_min - 1.0) * n + (i + 1) as f32 {
            return None;
        }
    }
    let total = if polarity == Polarity::Global { sum.abs() } else { sum };
    Some(total / n)
}
```

# Remarks

- The paper states for Eqs. (2)-(4) that the score roughly equals the visible fraction of the model, because the direction vectors at missing points are random and contribute nothing on average: at 50 % occlusion the score on average cannot exceed 0.5. It follows that an instance hidden by much more than $1 - s_{\min}$ is missed. For Eq. (4) the argument does not hold as written (derivation, not in the paper): for a uniformly random angle the mean of $\lvert \cos \theta \rvert$ is $2/\pi \approx 0.64$, so missing points raise the score unless the noise threshold zeroes them.
- The paper calls the normalised measure invariant to arbitrary illumination changes because all vectors are scaled to unit length. Scaling removes only the length, so the argument covers changes that keep the directions; a shadow edge that changes them is outside it (a deduction, not tested in the paper).
- The bound of Eq. (5) rejects no pose whose full score would reach $s_{\min}$. The search of the top level is still exhaustive, with up to $n$ terms for every position and angle.
- The paper reports an accuracy of 1/22 pixel and 1/12 degree on real images and recognition at video frame rate. It states no object, image size, noise level, error statistic, hardware or timing for these figures.
- The paper's system handles translation and rotation; similarity and affine transformations are future work there. The paper writes the measures for a general matrix with $d'_i = A d_i$. Derivation for gradient vectors: $I'(x) = I(A^{-1}x)$ gives $\nabla I' = A^{-\top} \nabla I$, which has the direction of $A \nabla I$ for rotation and uniform scaling, but in general not for anisotropic scaling or shear.
- Compared with normalised cross-correlation: see [When to choose NCC over shape-based matching](/atlas/fast-normalized-cross-correlation#when-to-choose-ncc-over-shape-based-matching) on the NCC page, which hosts the comparison per the older-paper-hosts rule.

# References

1. C. Steger. *Similarity Measures for Occlusion, Clutter, and Illumination Invariant Object Recognition.* Pattern Recognition (DAGM 2001), LNCS 2191, 2001. [link](https://doi.org/10.1007/3-540-45404-7_20)
2. J. P. Lewis. *Fast Normalized Cross-Correlation.* Industrial Light & Magic, 1995; the author's expanded version of "Fast Template Matching", Vision Interface 1995, pp. 120-123. [link](http://scribblethink.org/Work/nvisionInterface/nip.pdf)
