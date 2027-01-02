---
title: "Adaptive As-Natural-As-Possible Stitching"
date: 2027-01-02
summary: "Stitch two images with local homographies in the overlap, linearised homographies outside it and a blend towards a global similarity that limits perspective distortion."
tags: ["two-view-geometry", "linear-algebra", "robust-estimation"]
domain: stitching
tasks: [image-stitching]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [homography, ransac, image-stitching, spatially-varying-image-stitching]
failureModes: []
sources:
  primary: lin2015-aanap
  references:
    - zaragoza2013-apap
    - chang2014-half-projective-warps
  notes: |
    Lin, Pankanti, Natesan Ramamurthy, Aravkin, CVPR 2015. Local homography
    and moving DLT without floor (Eqs. 1-7), linearised extrapolation with
    Student's t weights, normalised over the anchors (Eqs. 8-9), similarity
    from plane groups (Sec. 3.3), blend of target and reference (Eqs. 10-13)
    with the ramp assigned to the similarity and each homography divided by
    its denominator at its location, parameters and timing (Sec. 4).
---

# Goal

Warp a target image $I$ and a reference image $I'$ into one mosaic from point correspondences between them. Output: a warp for each image that keeps local alignment in the overlap and tends to a global similarity towards the far end of the target. Local homographies give the alignment, their linearisations extend it beyond the overlap, and the similarity limits the perspective distortion of projective extrapolation.

# Algorithm

Let $(m_k, m'_k)$, $k = 1, \ldots, N$, denote matched points in $I$ and $I'$.
Let $\hat p = (x, y, 1)^T$ denote a point $p = (x, y)$ in homogeneous coordinates.
Let $h(p)$ denote the map from target to reference coordinates by a homography $H$ with entries $h_1, \ldots, h_9$ row by row.
Let $h = \mathrm{vec}(H)$ denote these entries stacked into a vector.
Let $p_i$ denote a location of the target, or an anchor on the border of the overlap, with homography $H_i$.
Let $h_i(p)$ and $J_i(p)$ denote the map of $H_i$ and its Jacobian.
Let $w_i$ denote the denominator of $H_i$ at $p_i$.

:::definition[DLT rows]
Two linear equations on the row-stacked vector $h$ for a match $(p, p')$ with $p' = (x', y')$.

$$
\begin{bmatrix} 0^T & -\hat p^T & y' \hat p^T \\ \hat p^T & 0^T & -x' \hat p^T \end{bmatrix} h = 0
$$
:::

:::definition[Moving DLT in the overlap]
The homography at $p_j$, with $A$ the stacked rows of all matches and each weight repeated for both rows. No weight floor is used.

$$
\mathrm{vec}(H_j) = \arg\min_{\|h\| = 1} \|W_j A h\|^2, \quad W_j = \operatorname{diag}(\omega_{1j}, \omega_{1j}, \ldots), \quad \omega_{kj} = \exp\!\left( -\frac{\|m_k - p_j\|^2}{\sigma^2} \right)
$$
:::

:::definition[Linearised extrapolation]
Outside the overlap, a weighted mean of first-order expansions at anchors $p_1, \ldots, p_R$ on its border, each with its own homography $h_i$.

$$
h^L(q) = \frac{\sum_{i=1}^{R} \alpha_i \big( h_i(p_i) + J_i(p_i)\,(q - p_i) \big)}{\sum_{i=1}^{R} \alpha_i}, \qquad \alpha_i = \left( 1 + \frac{\|q - p_i\|^2}{\nu} \right)^{-(\nu + 1)/2}
$$
:::

:::definition[Homography Jacobian]
With $(x', y') = h(p)$ and $w = h_7 x + h_8 y + h_9$:

$$
J(p) = \frac{1}{w} \begin{bmatrix} h_1 - x' h_7 & h_2 - x' h_8 \\ h_4 - y' h_7 & h_5 - y' h_8 \end{bmatrix}
$$
:::

:::definition[Global similarity]
A similarity $S$ fitted to the matches of one plane: of all groups of matches that agree with a homography, the group whose similarity has the smallest rotation angle in absolute value.
:::

:::definition[Blend weight]
A ramp along the line from the centre $o_r$ of the reference image to the centre $o_t$ of the warped target. $\kappa_m$ and $\kappa_M$ are the first and last projections of the warped target onto that line in the direction from $o_r$ to $o_t$, and $p$ is a location in the panorama. $\kappa_m$ may lie behind $o_r$.

$$
\mu_s(p) = \operatorname{clamp}\!\left( \frac{\langle p - \kappa_m,\; \kappa_M - \kappa_m \rangle}{\|\kappa_M - \kappa_m\|^2},\; 0,\; 1 \right), \qquad \mu_h = 1 - \mu_s
$$
:::

The weight $\mu_h$ belongs to the homography and is 1 on the reference side.
The weight $\mu_s$ belongs to the similarity and is 1 at the far end of the target.
Positions in the panorama are taken here before the blend, at $h_i(p_i)$ or $h^L(q)$, because the blended positions depend on the weight.

:::definition[Target transform]
The local homography, divided by its denominator at its own location, blended with the similarity. Outside the overlap $H_i$ is the affine map of $h^L$, with $w_i = 1$.

$$
\hat H_i^{(t)} = \mu_h \frac{H_i}{w_i} + \mu_s S
$$
:::

The paper states no scaling of $H_i$; the division fixes it.
At $p_i$ the matrix maps to $\mu_h\, h_i(p_i) + \mu_s\, S p_i$.

:::definition[Reference transform]
The map from reference coordinates to the panorama, applied at $h_i(p_i)$. It sends this point to the place where $\hat H_i^{(t)}$ sends $p_i$, for any weights and any scale of $H_i$.

$$
\hat H_i^{(r)} = \hat H_i^{(t)} H_i^{-1}
$$
:::

## Procedure

:::algorithm[Adaptive as-natural-as-possible stitching]
::input[Target $I$; reference $I'$; bandwidth $\sigma$; Student's t parameter $\nu$; RANSAC thresholds $\varepsilon_l < \varepsilon_g$; minimum group size $\eta$.]
::output[Both images warped into one panorama.]

1. Match SIFT features and remove outliers with RANSAC at threshold $\varepsilon_g$.
2. Fit a homography to the remaining matches with RANSAC at threshold $\varepsilon_l$, and remove its inliers.
3. Repeat step 2 until the number of inliers is smaller than $\eta$.
4. Fit a similarity to each group and keep the one with the smallest rotation angle as $S$.
5. In the overlap, compute local homographies by moving DLT.
6. Outside the overlap, place anchors on its border and evaluate $h^L$.
7. Compute $\mu_s$ over the panorama.
8. Warp the target by $\hat H^{(t)}$ and the reference by $\hat H^{(r)}$, then composite.
:::

# Implementation

The linearised homography at the anchors, the blend weight and the blended target matrix in Rust:

```rust
type H = [f64; 9]; // row by row, target to reference

/// The point h(p), the denominator at p and the Jacobian J(p).
fn linearise(h: &H, p: [f64; 2]) -> ([f64; 2], f64, [[f64; 2]; 2]) {
    let row = |r: usize| h[r] * p[0] + h[r + 1] * p[1] + h[r + 2];
    let w = row(6);
    let q = [row(0) / w, row(3) / w];
    let j = [0, 1].map(|i| [0, 1].map(|k| (h[3 * i + k] - q[i] * h[6 + k]) / w));
    (q, w, j)
}

/// h^L(q) from anchors (p_i, H_i) on the border of the overlap.
fn extrapolate(anchors: &[([f64; 2], H)], q: [f64; 2], nu: f64) -> [f64; 2] {
    assert!(!anchors.is_empty() && nu > 0.0);
    let (mut sum, mut total) = ([0.0; 2], 0.0);
    for (p, h) in anchors {
        let (hp, _, j) = linearise(h, *p);
        let d = [q[0] - p[0], q[1] - p[1]];
        let a = (1.0 + (d[0] * d[0] + d[1] * d[1]) / nu).powf(-0.5 * (nu + 1.0)); // alpha_i
        for k in 0..2 {
            sum[k] += a * (hp[k] + j[k][0] * d[0] + j[k][1] * d[1]);
        }
        total += a;
    }
    sum.map(|s| s / total) // divided by the sum of the weights
}

/// mu_s at the panorama location `at`: 0 at kappa_m (`km`), 1 at kappa_M (`kx`), with km != kx.
fn similarity_weight(at: [f64; 2], km: [f64; 2], kx: [f64; 2]) -> f64 {
    let e = [kx[0] - km[0], kx[1] - km[1]];
    let t = (at[0] - km[0]) * e[0] + (at[1] - km[1]) * e[1];
    (t / (e[0] * e[0] + e[1] * e[1])).clamp(0.0, 1.0)
}

/// Target matrix at p_i: H_i divided by its denominator there, blended with S.
fn blend(h: &H, p_i: [f64; 2], s: &H, mu_s: f64) -> H {
    let w_i = linearise(h, p_i).1;
    std::array::from_fn(|k| (1.0 - mu_s) * h[k] / w_i + mu_s * s[k])
}
```

The last row of $S$ is $(0, 0, 1)$. Outside the overlap the same blend applies to points, $\mu_h\, h^L(q) + \mu_s\, S q$. The division by $w_i$ matters: with every $H_i$ scaled to $h_9 = 1$ instead, the warp jumps at the border of the overlap and depends on the coordinate origin.

# Remarks

- **Both images are warped.** There is no fixed reference image; on the reference side of $\kappa_m$ the reference map is the identity. The paper does not say which $H_i$ applies to reference pixels beyond $\kappa_m$ that no target pixel covers. Panoramas of more than two images are shown, but their procedure is not described.
- **Continuity.** On the border $h^L$ is a mean over all anchors and need not equal the local homography there. The t weight has no length scale, so anchors a few pixels apart keep the jump small. The linear ramp leaves a kink at $\kappa_m$, and at $\kappa_M$ the warp has the value of $S$ but not its Jacobian.
- **No weight floor.** Far from all matches the moving DLT weights underflow and the solve degenerates. A small floor, or the global homography where few matches have weight, and Hartley normalisation of the coordinates guard against this; none of these is part of the method.
- **Choice of the similarity.** The smallest-rotation rule is a heuristic. It is motivated by the scene plane most parallel to the image plane, which is not the same criterion. The method needs at least one group of $\eta$ matches; a similarity fitted to all inliers is a possible fallback.
- **Evaluation.** The paper reports no accuracy figure; comparisons are pictures. It uses $\sigma = 12.5$, $\nu = 5$, $\varepsilon_g = 0.1$, $\varepsilon_l = 0.001$ and $\eta = 50$ without units. A stitch of two $800 \times 600$ images typically takes 20 to 30 s on a 2.7 GHz CPU with 16 GB of RAM. Large motion with parallax is left to future work.
- **Comparison with half-projective warps.** See [When to choose half-projective warps over AANAP](/atlas/half-projective-warps#when-to-choose-half-projective-warps-over-aanap).

# References

1. C.-C. Lin, S. U. Pankanti, K. Natesan Ramamurthy, A. Y. Aravkin. *Adaptive As-Natural-As-Possible Image Stitching.* IEEE CVPR, 2015. DOI: [10.1109/CVPR.2015.7298719](https://doi.org/10.1109/CVPR.2015.7298719)
2. J. Zaragoza, T.-J. Chin, M. S. Brown, D. Suter. *As-Projective-As-Possible Image Stitching with Moving DLT.* IEEE CVPR, 2013. DOI: [10.1109/CVPR.2013.303](https://doi.org/10.1109/CVPR.2013.303)
3. C.-H. Chang, Y. Sato, Y.-Y. Chuang. *Shape-Preserving Half-Projective Warps for Image Stitching.* IEEE CVPR, 2014. DOI: [10.1109/CVPR.2014.422](https://doi.org/10.1109/CVPR.2014.422)
