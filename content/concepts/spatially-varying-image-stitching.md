---
title: "Spatially Varying Image Stitching"
date: 2026-05-02
summary: "Stitching warps that change across the image in place of one global homography: two blended homographies (Gao 2011), a smooth affine field (Lin 2011), a grid of weighted-DLT homographies (APAP 2013), and later methods that reshape the area outside the overlap, align for a seam or predict a spline."
tags: ["two-view-geometry", "survey"]
author: "Vitaly Vorobyev"
domain: stitching
difficulty: advanced
prerequisites: [image-stitching, homography, ransac]
sources:
  references:
    - gao2011-dual-homography
    - lin2011-svastitching
    - zaragoza2013-apap
    - hartley1997-eight-point
    - chang2014-half-projective-warps
    - zhang2014-parallax-tolerant-stitching
    - lin2015-aanap
    - nie2023-udis-plus-plus
---

# Definition

Two-view [image stitching](/atlas/image-stitching) estimates a warp $W: I \to I'$ that maps every pixel of a source image into a target image so the pair can be composited into a seamless mosaic. For a pair of views the textbook tool is a single global $3 \times 3$ projective homography $H$ — exact when the scene is planar or the camera rotates about its optical centre, approximate otherwise. Real photographs taken with hand-held cameras of three-dimensional scenes routinely violate both assumptions, leaving visible *tears* (mis-registration along an edge) and *ghosts* (double-imaged content) in the global-$H$ stitch.

**Spatially varying image stitching** is the family of methods that replace the global homography with a warp $W$ that *changes across the image* — a different transformation per region, per cell, or per pixel — so the warp can absorb local model inadequacy. Three methods of 2011 to 2013 are compared first:

- [Gao Dual-Homography Stitching](/atlas/gao-dual-homography-stitching) (Gao, Kim, Brown, *CVPR 2011*) — fit **two** homographies (one per dominant plane: ground and distant) and blend them per pixel by inverse-distance weights.
- [Lin Smoothly Varying Affine Stitching](/atlas/lin-sva-stitching) (Lin, Liu, Matsushita, Ng, Cheong, *CVPR 2011*) — fit a **per-feature affine deviation field** regularised to be smooth, recovered jointly with correspondence by a CPD-style EM loop.
- [APAP / As-Projective-As-Possible](/atlas/apap-image-stitching) (Zaragoza, Chin, Brown, Suter, *CVPR 2013*) — fit a **per-cell projective field** by Moving DLT: weight every correspondence by proximity to the query, solve a weighted SVD per cell of a uniform grid.

# Decision table

The table covers the three methods of 2011 to 2013. Later methods follow below.

| | Gao DHW (2011) | SVA (Lin 2011) | APAP (Zaragoza 2013) |
|---|---|---|---|
| **Local model** | 2 homographies, spatial blend | continuous affine field | continuous projective field |
| **Field DOF** | 2 × 8 + per-pixel scalar weight | 6 × M (M = feature count), smoothed | 8 × per cell, $C_1 \times C_2$ grid |
| **Estimator** | K-means cluster → 2 × RANSAC + DLT | EM (CPD-style) with annealed bandwidth | weighted SVD per cell with rank-1 update |
| **Closed form per query?** | No (two SVDs once, blend per pixel) | No (M × 6 linear system per outer iter) | Yes per cell (one weighted SVD per cell) |
| **Scene assumption** | exactly two dominant depth planes, top/bottom separable | smooth depth variation, no abrupt protrusions | locally projective; degrades gracefully with growing parallax (most accurate of those compared), but not designed for arbitrary camera motion |
| **Extrapolation outside overlap** | inverse-distance from the two RANSAC inlier sets | extrapolates as global affine, which cannot follow a perspective warp | reduces to global homography via $\gamma$-floor weight, and keeps its stretching |
| **Runtime (1024 × 768 pair)** | seconds (APAP §4: "DHW runs in the order of seconds"; Gao reports 5–10 s per stage for five images) | ~15 minutes (APAP timing; SVA reports ~8 min for 1200 features) | typically tens of seconds (APAP §4) |
| **Hartley DLT normalisation?** | not stated | N/A (affine, not DLT) | optional normalisation as in Hartley (APAP ref. [7]) (§2.1) |
| **Multi-image panorama** | concatenation by inverse-distance boundary blend (Eq. 4) | panoramas from a series of images (§5.2, App. 8.1); no explicit concatenation scheme given | incremental composition |
| **Reported failure mode** | mid-ground structure breaks two-plane assumption (Fig. 7) | abrupt depth protrusion breaks affine smoothness (§6) | projective shape and area distortion outside the overlap (reported by Chang 2014, Lin 2015); bent line and distorted pillar on large parallax (pictures of Zhang 2014) |

# How the three methods differ

## Gao DHW — discrete two-plane decomposition

Gao 2011 makes a **scene-structural** assumption: outdoor panoramas typically contain a *distant background plane* (sky, horizon, far buildings) and a *ground plane* (asphalt, lawn) sweeping out from the camera. K-means clusters SIFT correspondences by image position alone — seeds at the top and bottom of the image — and fits one homography per cluster via RANSAC at 95 % consensus. The composite warp at pixel $(i, j)$ is the linear interpolation $H_{ij} = \omega_{ij} H_g + (1 - \omega_{ij}) H_d$, with $\omega_{ij} = d_g / (d_g + d_d)$ a reciprocal-distance weight. Each blended $H_{ij}$ is a valid $3 \times 3$ matrix, but because it varies with position the overall mapping is not a homography (Gao: the images warp "in a quadratic fashion"); the paper accepts this as a relaxation of the imaging model and adds a content-aware straightening step (§4.2) to counter the curved effect, alongside MRF seam cutting and seam blending (§4.1) to hide seams.

The structural risk: a third dominant plane in the scene — a tree at medium distance, a vehicle, a person — belongs to neither cluster, and no $H_g$ / $H_d$ blend can absorb it. Section 5 of Gao 2011 illustrates this failure on the paper's own test data.

## SVA — continuous affine deviation field

Lin 2011 makes a **regularity** assumption: depth varies smoothly across the scene and so does the warp. Every feature $i$ in the base image carries its own affine vector $a_i = a_\text{global} + \Delta a_i$; the deviation field $\Delta A$ is regularised by a Gaussian-Fourier penalty equivalent to $\lambda \, \mathrm{tr}(\Delta A^\top G^{-1} \Delta A)$ where $G$ is a Gaussian feature-affinity matrix. Correspondence and warp are estimated jointly by an EM loop adapted from Coherent Point Drift, with the Gaussian bandwidth $\sigma_t$ annealed from 1.0 to 0.1 over ~75 outer iterations.

The structural risk: affine maps preserve collinearity and the ratios of distances along a line, but do not have the degrees of freedom of a perspective warp. Outside the overlap region, an affine-regularised warp extrapolates as an affine map, which is wrong if the true motion is projective; APAP argues this in §1.1 and draws a 1D analogy in Fig. 1(b). Lin 2011 also reports a mean error of 1.92 px on a synthetic V-shaped scene (mean flow 26.9 px) and 4.57 px on one with significant depth discontinuities (mean flow 70.87 px).

## APAP — continuous projective field via Moving DLT

Zaragoza 2013 makes the **most general** assumption: the warp should remain projective everywhere but is allowed to deviate smoothly per cell. For each cell of a $C_1 \times C_2$ grid over the source image (defaults: 50–100 cells per axis), solve a weighted DLT homography $h_* = \arg\min_{\|h\|=1} \|W_* A h\|$ where the diagonal weights $w_*^i = \max(\exp(-\|x_* - x_i\|^2/\sigma^2), \gamma)$ down-weight correspondences far from the cell centre. The $\gamma$-floor (typical values $0.0025$ to $0.025$) prevents degeneracy in data-sparse cells and forces the warp to revert smoothly to the global DLT solution as the cell moves into extrapolation territory.

A rank-one update scheme amortises the per-cell SVD cost across the grid — paper reports $> 40 \%$ of cells need fewer than 20 weight updates from the base $W = \gamma I$ solution. APAP notes that the data can be normalised as in Hartley (APAP ref. [7]) before DLT (§2.1); unnormalised linear systems are badly conditioned (Hartley reports a $\sim 10^8$ improvement for the 8-point equations). APAP first removes mismatches with a global-homography RANSAC, which relies on outlier errors being orders of magnitude larger than inlier deviations from the projective model (§3). APAP's aim is not stitching under arbitrary camera motion but tweaking the projective model to fit the data; its error, like that of every compared method, grows with inter-camera translation (§4.2, Fig. 6).

# Later methods

Alignment inside the overlap and shape outside it are separate questions. Correspondences constrain a warp only inside the overlap. Outside it, the shape follows from how the warp is extended. A warp can align well and still stretch the outer parts, and a change of the outer shape need not improve alignment.

## Shape outside the overlap

[Half-projective warps](/atlas/half-projective-warps) (Chang, Sato, Chuang, 2014) keep the homography on one side of a line, pass to a similarity far on the other, and join them with a continuously differentiable band. Two parameters beyond the homography place the band. The warp is not a field over cells, and it does not improve the alignment of the homography: points that the homography misses stay apart. It can follow APAP. The authors state that APAP alone has the shape and area distortion of a projective warp. Their comparisons are pictures.

[AANAP](/atlas/aanap-image-stitching) (Lin, Pankanti, Natesan Ramamurthy, Aravkin, 2015) keeps moving DLT in the overlap, without a weight floor. Outside it, the local homographies are linearised at the overlap border. The result is then blended towards a global similarity fitted to the matches of one plane. Both images are warped. The outer extension is built from affine terms on purpose. Unlike the affine field of SVA, they are taken from local homographies at the border and serve appearance, not accuracy. The paper reports no accuracy figure.

## Alignment under large parallax

[Parallax-tolerant stitching](/atlas/parallax-tolerant-stitching) (Zhang, Liu, 2014) gives up alignment over the whole overlap. It picks a homography by the cost of the seam that it admits in one local region, refines it with a content-preserving mesh warp and joins the two images along a seam. By pictures, the authors show APAP bending a straight line in one large-parallax scene and distorting a pillar in another. The method can fail with very large parallax and salient structure everywhere.

[UDIS++](/atlas/udis-plus-plus) (Nie and co-authors, 2023) predicts a homography and a thin-plate spline with a network, without matched keypoints, and a second network predicts a soft composition mask. On the authors' UDIS-D test set of 1106 pairs, with average fusion, the warp reaches 25.43 dB PSNR and 0.838 SSIM. The same table gives 24.01 dB and 0.808 for ELA and 23.79 dB and 0.794 for APAP. The paper does not state the region over which the values are taken. They cannot be compared with the pixel errors of 2013.

# When to choose what

- **Gao DHW** is appropriate only when the two-plane assumption holds: typical tourist outdoor panoramas with a clear horizon and ground. It is the cheapest of the three, and its warp is simple to implement (two RANSAC homographies plus a per-pixel weight). Outside its assumed scene class it produces visible artefacts (Gao Fig. 7). In APAP Table 1 its test RMSE is above that of one global homography on all five pairs, by 0.2 to 4.4 px.
- **SVA** is appropriate for smooth scenes without abrupt protrusions; its affine regularisation leaves residual error even at small translation (APAP Fig. 6). Against Gao DHW the results are mixed (APAP Table 1: SVA better on 3 of 5 pairs, worse on temple and chess/girl), and it is dominated by APAP on every reported test pair (APAP Table 1, e.g. SVA test RMSE 12.2 px vs APAP 2.0 px on the temple pair). Its EM loop also costs an order of magnitude more runtime.
- **APAP** is the starting point among these three. In its authors' test it has the lowest RMSE of the five compared methods on all five pairs (APAP Table 1). It needs neither the two planes of Gao DHW nor the affine model of SVA, and the Moving-DLT formulation degrades gracefully toward the global homography in data-poor regions. The grid discretises the warp; finer cells cost more SVDs. Outside the overlap APAP keeps the stretching of the global homography, and later work shows artefacts on large-parallax examples.
- **Later methods** are for those two limits: a half-projective warp or AANAP when the outer shape matters, parallax-tolerant stitching or UDIS++ when one warp cannot align the whole overlap of two images.

# Numerical concerns shared across the family

- **DLT normalisation is recommended (Hartley shows it for the 8-point algorithm).** APAP §2.1 notes the data can be normalised before DLT; Gao does not discuss it. SVA solves an affine system that does not use Hartley conditioning but normalises coordinates to zero mean and unit variance so that parameter settings are invariant to image size (Lin §3).
- **A position-dependent blend of homographies is not a single homography.** Gao's warp is quadratic and needs a straightening post-process; APAP instead solves one projective DLT per cell. AANAP also blends matrices by position, so the scale given to each homography matrix changes the result.
- **Extrapolation requires a regulariser.** APAP uses the $\gamma$-floor; AANAP drops the floor and linearises at the overlap border; SVA uses the smoothness penalty; Gao's $\omega$ has no tunable strength (Eq. 3) and tends to 0.5 only far from both inlier sets. For APAP and SVA the regulariser has tunable strength; over-regularising flattens the field toward the global warp, under-regularising lets noise dominate.
- **Hand-held capture often does not satisfy the rotational-camera assumption.** All three methods are motivated by this fact. The fix is the spatially varying warp; the cost is more parameters and longer runtime than a single global $H$.

# Where this concept appears

- [APAP](/atlas/apap-image-stitching): the per-cell projective field. It subsumes Gao's piece-wise projective DHW and replaces SVA's affine regularisation with projective regularisation.
- [Gao DHW](/atlas/gao-dual-homography-stitching): the discrete two-plane predecessor.
- [Lin SVA](/atlas/lin-sva-stitching): the continuous-affine sibling that establishes the joint correspondence-and-warp EM framework.
- [Half-projective warps](/atlas/half-projective-warps) and [AANAP](/atlas/aanap-image-stitching): shape outside the overlap.
- [Parallax-tolerant stitching](/atlas/parallax-tolerant-stitching) and [UDIS++](/atlas/udis-plus-plus): two images under large parallax.
- [Image stitching](/atlas/image-stitching): the whole pipeline, of which the warp is one stage.
- [DLT normalisation](/atlas/dlt-normalisation): recommended pre-conditioning for DLT solves; APAP §2.1 mentions it as an option.

# References

1. J. Gao, S. J. Kim, M. S. Brown. *Constructing Image Panoramas Using Dual-Homography Warping.* IEEE CVPR, 2011.
2. W.-Y. Lin, S. Liu, Y. Matsushita, T.-T. Ng, L.-F. Cheong. *Smoothly Varying Affine Stitching.* IEEE CVPR, 2011.
3. J. Zaragoza, T.-J. Chin, M. S. Brown, D. Suter. *As-Projective-As-Possible Image Stitching with Moving DLT.* IEEE CVPR, 2013.
4. R. Hartley. *In Defense of the Eight-Point Algorithm.* IEEE TPAMI 19(6):580–593, 1997. (DLT normalisation.)
5. C.-H. Chang, Y. Sato, Y.-Y. Chuang. *Shape-Preserving Half-Projective Warps for Image Stitching.* IEEE CVPR, 2014. [DOI](https://doi.org/10.1109/cvpr.2014.422)
6. F. Zhang, F. Liu. *Parallax-tolerant Image Stitching.* IEEE CVPR, 2014. [DOI](https://doi.org/10.1109/cvpr.2014.423)
7. C.-C. Lin, S. U. Pankanti, K. Natesan Ramamurthy, A. Y. Aravkin. *Adaptive As-Natural-As-Possible Image Stitching.* IEEE CVPR, 2015. [DOI](https://doi.org/10.1109/cvpr.2015.7298719)
8. L. Nie, C. Lin, K. Liao, S. Liu, Y. Zhao. *Parallax-Tolerant Unsupervised Deep Image Stitching.* IEEE/CVF ICCV, 2023. [arXiv 2302.08207](https://arxiv.org/abs/2302.08207)
