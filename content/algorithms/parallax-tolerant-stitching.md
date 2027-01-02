---
title: "Parallax-Tolerant Image Stitching"
date: 2027-01-02
summary: "Stitching of two images with large parallax: a homography is chosen by the cost of the seam it admits in one local region, refined by a content-preserving mesh warp, and the images are joined along a seam."
tags: ["classical", "optimization", "graph-based", "two-view-geometry"]
domain: stitching
tasks: [image-stitching]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [homography, sift, spatially-varying-image-stitching, image-stitching]
failureModes: []
sources:
  primary: zhang2014-parallax-tolerant-stitching
  references:
    - kwatra2003-graphcut-textures
    - burt1983-multiresolution-spline
    - igarashi2005-arap
    - zaragoza2013-apap
  notes: |
    Zhang and Liu, CVPR 2014 (open access version). Seam score (Eqs. 1-2),
    homography screening (Eq. 3), seed-and-grow search (Sec. 3.3),
    content-preserving warp (Eqs. 4-8), experiments and corner distances
    (Sec. 4).
---

# Goal

Stitch an input image $I$ onto a reference image when parallax is large, including cases where the left-to-right order of objects differs between the views. Input: the two images. Output: a composite in which the images are aligned well in one local region of the overlap and joined along a seam there. Candidate homographies are ranked by the predicted quality of that seam, not by how many correspondences or how much of the overlap they align.

# Algorithm

Let $I$ denote the input image, which is warped, and $I'$ the reference image, which stays fixed.
Let $\mathbf H$ denote a candidate homography from $I$ to $I'$.
Let $E_d$ denote the difference between the warped edge map of $I$ and the edge map of $I'$, both low-pass filtered.
Let $P_i$ denote the positions of SIFT feature points and $P_s$ the position of pixel $s$.
Let $g$ denote a Gaussian function of distance.

## Seam score

Every pixel of the overlap is a graph node, and neighbouring nodes $s, t$ are connected. Edge maps come from the Canny detector on down-sampled images.

:::definition[Feature discount]
Small where features are dense, because the later mesh warp can probably remove misalignment there.

$$
f_c(s) = \frac{1}{\sum_i g(\|P_s - P_i\|) + \delta}, \qquad \delta = 0.01
$$
:::

:::definition[Seam edge weight]
The cost of cutting between two neighbouring pixels.

$$
e(s,t) = f_c(s)\,|E_d(s)| + f_c(t)\,|E_d(t)|
$$
:::

The seam score of $\mathbf H$ is the cost of the minimum cut that separates the two images.

## Homography screening

Homographies with severe distortion are discarded before the seam score. Let $C_k$ denote the four corners of $I$.

:::definition[Similarity deviation]
The distance of the warped corners from the best similarity fit, relative to the image size $L$.

$$
\hat{\mathbf H}_s = \arg\min_{\mathbf H_s} \sum_{k=1}^{4} \|\mathbf H_s C_k - \mathbf H C_k\|^2, \qquad \mathbf H_s = \begin{bmatrix} a & -b & c \\ b & a & d \end{bmatrix}
$$

$$
\rho = \frac{1}{L} \sum_{k=1}^{4} \|\mathbf H C_k - \hat{\mathbf H}_s C_k\|
$$
:::

The homography is discarded if $\rho > 0.01$. The paper does not define the image size; the width or the diagonal is a workable convention.

## Search

A random seed feature is chosen, and its nearest neighbours are added one by one until one homography no longer fits the set within a threshold. This loose homography is screened and scored. Each feature carries a penalty, the number of times it has been selected. A new seed must not have been a seed before and must have a penalty below the average. The search stops at a score that meets the quality threshold. Otherwise it stops when the average penalty is no longer low and returns the best homography found.

At the start all penalties are zero and none is below the average. The first seed is therefore taken without the penalty test, and the search also ends when no valid seed is left. Both are implementation conventions.

## Content-preserving warp

The chosen homography pre-warps $I$. A grid mesh on $I$ then moves from the pre-warped vertices $\bar V_i$ to unknown positions $\hat V_i$. Let $P_j$ denote the features of the selected set, $\bar P_j = \mathbf H P_j$ and $\tilde P_j$ their correspondences in $I'$. The cell of $P_j$ is fixed once, and $\alpha_{jk}$ are the inverse bilinear coordinates of $\bar P_j$ in the pre-warped cell with vertices $\bar V_{jk}$.

:::definition[Alignment term]
Pulls each selected feature onto its correspondence.

$$
E_p = \sum_j \Big\| \sum_{k=1}^{4} \alpha_{jk} \hat V_{jk} - \tilde P_j \Big\|^2
$$
:::

:::definition[Global term]
Holds feature-free regions at the pre-warp.

$$
E_g = \sum_i \tau_i \|\hat V_i - \bar V_i\|^2
$$
:::

The binary weight is $\tau_i = 0$ if a selected feature lies near $V_i$, and $\tau_i = 1$ otherwise. This follows the stated purpose of the term; the paper's definition of $\tau_i$ lists the two values the other way round.

:::definition[Smoothness term]
Each mesh triangle is pushed towards a similarity transform of its pre-warped shape. $w_s$ is the saliency of the triangle.

$$
E_s = \sum_{\triangle} w_s \big\| \hat V_1 - \big( \hat V_2 + u (\hat V_3 - \hat V_2) + v\, R\, (\hat V_3 - \hat V_2) \big) \big\|^2, \qquad R = \begin{bmatrix} 0 & 1 \\ -1 & 0 \end{bmatrix}
$$
:::

The local coordinates $(u, v)$ express $\bar V_1$ in the frame of the edge from $\bar V_2$ to $\bar V_3$. The total energy is quadratic in the vertex positions and is minimised by sparse linear least squares.

$$
E = E_p + 0.01\, E_g + 0.001\, E_s
$$

The paper does not say which triangles are used. Four per cell, one at each corner, is a workable convention, and $w_s = 1$ drops the saliency.

## Procedure

:::algorithm[Parallax-tolerant image stitching]
::input[Input image $I$; reference image $I'$.]
::output[Composite of the two images.]

1. Detect and match SIFT features, and compute the edge maps.
2. Pick a seed feature and grow a group of neighbours that one homography fits loosely.
3. Screen the homography, and discard it if $\rho > 0.01$.
4. Compute the seam score of the homography on the edge difference.
5. Repeat steps 2 to 4 until the quality threshold is met or the search ends, and keep the best homography.
6. Pre-warp $I$ and refine the mesh with the selected features.
7. Cut a seam between the aligned images and apply multi-band blending.
:::

The seam cut of step 7 follows [graph-cut texture synthesis](/atlas/graphcut-textures), and the blend is [multi-band blending](/atlas/multiband-blending).

# Implementation

The edge weights of the seam score in Rust:

```rust
/// Graph of the seam score on a `w` x `h` overlap: an edge `(s, t, e(s, t))` for every
/// pair of 4-neighbours (Eqs. 1-2). `e_d` holds E_d per pixel, `feats` SIFT positions.
fn seam_graph(
    e_d: &[f64],
    w: usize,
    h: usize,
    feats: &[[f64; 2]],
    sigma: f64,
    delta: f64,
) -> Vec<(usize, usize, f64)> {
    assert!(e_d.len() == w * h && sigma > 0.0 && delta > 0.0);
    // q(s) = f_c(s) |E_d(s)|, with a Gaussian g of peak value 1.
    let q: Vec<f64> = (0..w * h)
        .map(|s| {
            let (x, y) = ((s % w) as f64, (s / w) as f64);
            let d2 = |p: &[f64; 2]| (x - p[0]).powi(2) + (y - p[1]).powi(2);
            let near: f64 = feats
                .iter()
                .map(|p| (-d2(p) / (2.0 * sigma * sigma)).exp())
                .sum();
            e_d[s].abs() / (near + delta)
        })
        .collect();
    let mut edges = Vec::new();
    for s in 0..w * h {
        if s % w + 1 < w {
            edges.push((s, s + 1, q[s] + q[s + 1])); // right neighbour
        }
        if s + w < w * h {
            edges.push((s, s + w, q[s] + q[s + w])); // lower neighbour
        }
    }
    edges
}
```

The score is the maximum flow through this graph between the pixels fixed to $I'$ and the pixels fixed to $I$, which equals the cost of the minimum cut. The 4-neighbourhood and fixing the two opposite sides of the overlap are implementation conventions. The peak value 1 of the Gaussian is also a convention, and it fixes the scale against which $\delta$ acts.

# Remarks

- **Choices left to the implementer.** Fitting and quality thresholds, iteration limit, grid size, Gaussian width and edge thresholds are not given. The seam cost as a plain sum depends on seam length and overlap size, so normalising it by length and requiring a minimum overlap are sensible additions. Ties between zero scores need a rule, and the output mesh needs a check for folded cells.
- **Evidence.** The comparison with Photoshop, AutoStitch, seam-driven stitching and APAP is visual, with no quality measure, no count of test pairs and no ablation. Over 75 % of the examples on the project website have an average corner distance above 36 px between the chosen and the best-fitting homography, with a median near 60 px, for images 1000 px wide. This shows that the choice differs, not that it is better.
- **Cost.** The alignment step typically takes 20 to 40 s for two images 1000 px wide on an Intel i7 with 8 GB of memory.
- **Failure cases.** The authors report that the method sometimes fails when parallax is very large and the images are full of salient structures, because no inconspicuous region is left to take the error. The failed examples are on their website, not in the paper. In one example in the paper the homography leaves visible perspective distortion and a similarity reduces it; no rule for the choice is given.
- **Scope.** The method is described for two images with one taken as reference. It does not cover exposure compensation or the joint alignment of many images.
- **Comparison with APAP.** See [When to choose APAP over parallax-tolerant stitching](/atlas/apap-image-stitching#when-to-choose-apap-over-parallax-tolerant-stitching).

# References

1. F. Zhang, F. Liu. *Parallax-tolerant Image Stitching.* IEEE CVPR, 2014. DOI: [10.1109/CVPR.2014.423](https://doi.org/10.1109/CVPR.2014.423)
2. V. Kwatra, A. Schödl, I. Essa, G. Turk, A. Bobick. *Graphcut Textures: Image and Video Synthesis Using Graph Cuts.* ACM SIGGRAPH, 2003. DOI: [10.1145/882262.882264](https://doi.org/10.1145/882262.882264)
3. P. J. Burt, E. H. Adelson. *A Multiresolution Spline With Application to Image Mosaics.* ACM Transactions on Graphics, 1983. DOI: [10.1145/245.247](https://doi.org/10.1145/245.247)
4. T. Igarashi, T. Moscovich, J. F. Hughes. *As-Rigid-As-Possible Shape Manipulation.* ACM SIGGRAPH, 2005. DOI: [10.1145/1186822.1073323](https://doi.org/10.1145/1186822.1073323)
5. J. Zaragoza, T.-J. Chin, M. S. Brown, D. Suter. *As-Projective-As-Possible Image Stitching with Moving DLT.* IEEE CVPR, 2013. DOI: [10.1109/CVPR.2013.303](https://doi.org/10.1109/CVPR.2013.303)
