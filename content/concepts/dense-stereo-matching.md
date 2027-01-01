---
title: "Dense Stereo Matching"
date: 2027-01-01
summary: "Finding a disparity or depth for every pixel from two or more calibrated views: matching costs, local, semi-global and learned regularisation, multi-view fusion and error measures, with five methods in one table."
tags: ["stereo", "two-view-geometry", "dense-prediction", "survey"]
domain: depth
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [stereo-rectification, epipolar-geometry, pinhole-camera-model]
failureModes: []
sources:
  primary: scharstein2002-taxonomy
  references:
    - hirschmuller2008-sgm
    - kendall2017-gcnet
    - lipson2021-raft-stereo
    - schonberger2016-mvs
    - yao2018-mvsnet
---

# Definition

Dense stereo matching finds, for every pixel of a reference image, the pixel of a second image that shows the same scene point. In a [rectified](/atlas/stereo-rectification) pair both pixels lie on the same row. With the left image as reference, the shift along that row is the disparity $d$:

$$
x_R = x_L - d(x_L, y), \qquad y_R = y .
$$

The input is a pair with known [epipolar geometry](/atlas/epipolar-geometry), and metric depth also needs calibration. The output is a disparity map with one value per reference pixel. Multi-view stereo uses several calibrated source views and estimates a depth map of the reference view.

:::definition[Depth from disparity]
For a rectified [pinhole](/atlas/pinhole-camera-model) pair with focal length $f$ in pixels, baseline $B$ and equal principal points, the depth $Z$ is

$$
Z = \frac{f B}{d} .
$$
:::

With principal points $c_L \ne c_R$ along the row, $d - (c_L - c_R)$ replaces $d$. A single image leaves this metric scale open, which is the starting point of [monocular depth estimation](/atlas/monocular-depth-estimation). In a stereo pair the baseline fixes it.

The depth error follows from the formula above. This derivation is this page's. The derivative is $\partial Z / \partial d = -Z^2 / (fB)$, so a disparity error $\delta$ gives to first order

$$
\lvert \Delta Z \rvert \approx \frac{Z^2}{f B}\, \delta .
$$

The exact values are $Z^2 \delta / (fB + Z\delta)$ for $d + \delta$ and $Z^2 \delta / (fB - Z\delta)$ for $d - \delta$. The error grows with the square of the distance. The rows below are computed for $f = 1000$ px, $B = 0.12$ m and $\delta = 0.25$ px.

| Depth (m) | Disparity (px) | First-order error (mm) | Exact error for $d + \delta$ and $d - \delta$ (mm) |
|---|---|---|---|
| 2 | 60 | 8.3 | 8.3 and 8.4 |
| 5 | 24 | 52 | 52 and 53 |
| 10 | 12 | 208 | 204 and 213 |
| 20 | 6 | 833 | 800 and 870 |

The 2002 taxonomy of Scharstein and Szeliski states the usual assumptions. Surfaces are Lambertian, so their appearance does not change with viewpoint. The scene consists of piecewise smooth surfaces. One disparity per reference pixel describes it.

## Decision table

| Method | Input | Matching cost | Aggregation or regularisation | Disparity or depth selection | Needs training | Output |
|---|---|---|---|---|---|---|
| [Semi-global matching](/atlas/semi-global-matching) | two views, known epipolar geometry | Birchfield-Tomasi or mutual information, per pixel | sum of path costs from 8 or 16 directions | minimum of the summed cost, sub-pixel fit, left-right check | no | disparity map with invalid pixels unless interpolated |
| [GC-Net](/atlas/gc-net) | rectified pair | learned features of both views, concatenated per disparity | 3D convolutional encoder-decoder | soft argmin | yes | disparity map at input resolution |
| [RAFT-Stereo](/atlas/raft-stereo) | rectified pair | dot products of learned features along a row | recurrent updates at several resolutions, no 3D convolutions | iterative disparity updates from zero, learned upsampling | yes | disparity map at input resolution |
| [Pixelwise view selection MVS](/atlas/pixelwise-view-selection-mvs) | reference and source views with known cameras | bilaterally weighted NCC, plus a reprojection term in a second stage | patch window, per-pixel choice of source views | sampled depth and normal hypotheses propagated between neighbours | no | depth and normal maps, fused point cloud |
| [MVSNet](/atlas/mvsnet) | reference and source views, known cameras and depth range | variance of learned features across views | 3D convolutional encoder-decoder | soft argmin over depth, residual refinement | yes | depth and probability maps at quarter resolution, point cloud after fusion |

# Mathematical Description

## The four building blocks

The taxonomy states that stereo algorithms generally perform (subsets of) four steps. The order depends on the algorithm.

1. Matching cost computation.
2. Cost (support) aggregation.
3. Disparity computation or optimisation.
4. Disparity refinement.

The cost of disparity $d$ at pixel $(x, y)$ forms a volume over $(x, y, d)$, called the disparity space image. Local methods use a finite window and assume smoothness implicitly by aggregating. Global methods state smoothness explicitly and minimise an energy. Iterative and coarse-to-fine methods lie between or beside these two classes.

The taxonomy predates all five methods above. Their placement in the next table is this page's, not the papers'. The taxonomy was written for two frames, so the two multi-view rows are placed by analogy.

| Method | Cost | Aggregation | Computation | Refinement |
|---|---|---|---|---|
| Semi-global matching | pixelwise, hand-designed | path sums, which also carry an explicit smoothness term and so belong partly to computation | winner-take-all on the sum | parabola, median filter, consistency check, interpolation |
| GC-Net | learned features, concatenated | learned, nonlinear support over $(x, y, d)$ | expectation under a softmax | none; sub-pixel values come from computation |
| RAFT-Stereo | learned features, dot product | no filtering of the volume; pooling along the right-image row for lookups | recurrent updates, no argmin | learned convex upsampling |
| Pixelwise view selection MVS | weighted NCC over a warped patch | patch window and averaging over sampled views | best hypothesis per pixel | support filtering and fusion |
| MVSNet | learned features, variance | learned, over $(x, y, \text{depth})$ | expectation under a softmax | residual network, filtering and fusion |

## Matching costs

Pixelwise costs named by the taxonomy include absolute and squared intensity differences, their truncated forms, and the sampling-insensitive cost of Birchfield and Tomasi. Window measures include normalised cross-correlation (NCC). Rank, census and gradient measures are insensitive to gain or bias.

Semi-global matching also offers a mutual information cost. It is read from tables computed from the joint histogram of corresponding intensities:

$$
C_{MI}(p, d) = -\big( h_1(I_{bp}) + h_2(I_{mq}) - h_{12}(I_{bp}, I_{mq}) \big),
$$

where $p$ is a pixel of the base image $I_b$, $q$ is its candidate in the match image $I_m$ at disparity $d$, and $h_1$, $h_2$, $h_{12}$ are smoothed entropy terms. The tables need an initial disparity map. The paper recommends computing it coarse to fine.

Pixelwise view selection uses NCC with a weight per patch pixel $i$:

$$
\rho = \frac{\operatorname{cov}_w(a, b)}{\sqrt{\operatorname{cov}_w(a, a)\,\operatorname{cov}_w(b, b)}}, \qquad w_i = \exp\!\left( -\frac{\Delta g_i^2}{2\sigma_g^2} - \frac{\Delta x_i^2}{2\sigma_x^2} \right),
$$

where $a$ and $b$ are the two patches, $\operatorname{cov}_w(a,b) = E_w[(a - E_w a)(b - E_w b)]$, and $\Delta g_i$, $\Delta x_i$ are the grey-value and image distances to the patch centre. The weights reduce blur at depth discontinuities.

Learned methods replace intensities by network features. GC-Net concatenates the two feature vectors and keeps the feature dimension, giving a 4D volume. RAFT-Stereo correlates left features $\mathbf f$ and right features $\mathbf g$ of the same row $i$:

$$
C_{ijk} = \sum_h f_{ijh}\, g_{ikh} .
$$

MVSNet warps the features of $N$ views to each depth plane. With $V_i$ the warped volume of view $i$ and $\bar V$ their mean, the cost is the element-wise variance:

$$
C = \frac{1}{N} \sum_{i=1}^{N} \big( V_i - \bar V \big)^2 .
$$

## Local, global and semi-global optimisation

A local method aggregates the initial cost $C_0$ over a support $w$ and takes the cheapest disparity at each pixel (winner-take-all):

$$
C = w * C_0, \qquad d(x,y) = \arg\min_{d} C(x,y,d).
$$

A global method minimises a data term plus a smoothness term over neighbouring pixels:

$$
E(d) = \sum_{x,y} C\big(x,y,d(x,y)\big) + \lambda \sum_{x,y} \Big[ \rho\big(\lvert d(x,y) - d(x{+}1,y) \rvert\big) + \rho\big(\lvert d(x,y) - d(x,y{+}1) \rvert\big) \Big].
$$

A robust $\rho$ preserves discontinuities, and a weight that falls with the intensity gradient lets disparity jump at image edges. This is a case of [energy minimisation](/atlas/energy-minimization). The 2D problem is NP-hard for common smoothness functions. Dynamic programming solves independent scanlines exactly in polynomial time, but the result shows horizontal streaks.

Semi-global matching penalises a disparity step of one pixel with $P_1$ and any larger step with $P_2 \ge P_1$. It accumulates costs along straight paths in several directions $r$:

$$
\begin{aligned}
L_r(p,d) = C(p,d) &+ \min\big( L_r(p{-}r,d),\; L_r(p{-}r,d{\pm}1) + P_1,\; \min_i L_r(p{-}r,i) + P_2 \big) \\
&- \min_k L_r(p{-}r,k), \qquad S(p,d) = \sum_r L_r(p,d).
\end{aligned}
$$

The disparity minimises $S$. The paper presents this as an approximation of a global energy and as closer to scanline optimisation than to classical dynamic programming.

## Sub-pixel refinement

A parabola through the costs $C_-$, $C_0$, $C_+$ at $d_0 - \Delta$, $d_0$, $d_0 + \Delta$ gives, by derivation,

$$
\hat d = d_0 + \frac{\Delta}{2}\, \frac{C_- - C_+}{C_- - 2C_0 + C_+} .
$$

The 2002 test bed accepts it only for positive curvature, within half a step of $d_0$ and inside the search range. Other refinement steps are left-right consistency checks, median filtering and hole filling.

## Cost volumes and soft argmin

GC-Net turns the regularised costs $c_d$ of a pixel into a disparity with a softmax $\sigma$ over the disparity axis, where $D_{max}$ is the largest disparity:

$$
\hat d = \sum_{d=0}^{D_{max}} d \cdot \sigma(-c_d).
$$

The result is differentiable and continuous. It is an average, so it cannot leave $[0, D_{max}]$. On a cost curve with two minima it returns a value between them.

The following idealised case is computed for this page. All costs are very high except at $d = 40$ and $d = 120$. The cost curve is multiplied by a scale factor.

| Costs at 40 and 120 | Scale 1 | Scale 2 | Scale 5 | Argmin |
|---|---|---|---|---|
| 0 and 0 | 80.0 | 80.0 | 80.0 | either |
| 0 and 1 | 61.5 | 49.5 | 40.5 | 40 |

Sharpening the costs moves the estimate to the deeper minimum, but never separates two equal ones. The GC-Net authors rely on the network to produce mostly unimodal curves and to set their scale.

MVSNet applies the same expectation to depth hypotheses, $D = \sum_d d\,P(d)$, with $P$ a softmax along depth. It also sums the probability of the four hypotheses nearest to the estimate, and discards pixels below 0.8. An estimate between two separated modes can then have almost no mass around it.

## Recurrent lookups

RAFT-Stereo does not reduce the volume to one cost per disparity. It starts at $d_0 = 0$ and repeats $d_{k+1} = d_k + \Delta_k$, with $\Delta_k$ predicted by a recurrent unit. Each step reads correlation values in a 1D window around the current estimate, at four levels pooled along the right-image row. With disparity $d = x_L - x_R$ in feature pixels, the match of left column $j$ lies at right column $j - d$. The design extends the optical flow network [RAFT](/atlas/raft) to rectified pairs.

## From two views to many

More views need a warp from the reference view into each source view. Let $\mathbf X_m = R\,\mathbf X + \mathbf t$ map reference camera coordinates to those of source $m$. Let the plane be $\mathbf n^\top \mathbf X = \delta$ in the reference frame, with unit normal $\mathbf n$. The plane induces the [homography](/atlas/homography)

$$
\mathbf x_m \sim K_m \left( R + \frac{\mathbf t\, \mathbf n^\top}{\delta} \right) K^{-1} \mathbf x .
$$

Here $K$ and $K_m$ are the intrinsic matrices at the resolution of the warped data. $\delta$ is signed: reversing $\mathbf n$ also reverses $\delta$, so the matrix is unchanged. Writing the plane as $\mathbf n^\top \mathbf X + \delta = 0$ turns the plus into a minus.

MVSNet sweeps fronto-parallel planes, $\mathbf n = (0,0,1)^\top$ with $\delta$ the depth hypothesis. Pixelwise view selection estimates a depth and a normal at each pixel, so the patch warp follows slanted surfaces.

View selection differs between the two. MVSNet scores source views by the triangulation angles of shared sparse points, and every chosen view then counts equally in the variance. Pixelwise view selection estimates per pixel whether each source is occluded. It weights that estimate with priors on triangulation angle, incident angle and image resolution, then samples source views from the result. It builds on the joint view selection framework of Zheng et al.

Per-view depth maps are then checked against each other and fused. MVSNet requires at least three consistent views, with a reprojection error below 1 px and a relative depth error below 0.01. Pixelwise view selection adds a forward-backward reprojection error to its cost. It fuses clusters of at least three consistent observations into one point with a normal.

Both methods need camera poses from elsewhere, typically structure from motion such as [COLMAP](/atlas/colmap). MVSNet predicts each depth map in one network pass. Unlike the methods of [feed-forward 3D reconstruction](/atlas/feed-forward-3d-reconstruction), it needs known cameras and a depth range.

## Quality measures

The 2002 evaluation defines the RMS disparity error and the share of bad matching pixels:

$$
B = \frac{1}{N} \sum_{x,y} \big[\, \lvert d_C(x,y) - d_T(x,y) \rvert > \delta_d \,\big], \qquad \delta_d = 1 \text{ px},
$$

where $d_C$ is the computed map and $d_T$ the ground truth. It reports $B$ by region. A border of 10 px is excluded, and 18 px on the Tsukuba pair.

| Region | Definition in the 2002 evaluation |
|---|---|
| Textureless | squared horizontal intensity gradient, averaged over a window of width 3, below 4.0 |
| Occluded | the pixel maps onto a position holding a larger (nearer) disparity |
| Near discontinuities | neighbouring disparities differ by more than 2.0, dilated with a window of width 9 |

Occluded pixels are left out of the textureless, textured and discontinuity statistics. Later benchmarks use other measures.

| Data set | Measure |
|---|---|
| Scene Flow | share of pixels above 1, 3 or 5 px; mean absolute error in px |
| KITTI 2012 | share above a pixel threshold, over non-occluded or all pixels |
| KITTI 2015 | D1: share of outliers, above 3 px and also above 5% of the true disparity ([benchmark definition](https://www.cvlibs.net/datasets/kitti/eval_scene_flow.php?benchmark=stereo)) |
| Middlebury, ETH3D | bad $t$: share above $t$ px; average error |
| DTU (multi-view) | mean accuracy and completeness in mm; MVSNet calls their average the overall score |
| Tanks and Temples (multi-view) | f-score |
| Strecha (multi-view) | share of pixels with error below 2 cm or 10 cm |

## Comparing published numbers

Numbers from different papers do not form one ranking.

- Thresholds differ. Semi-global matching reports 3.26% of unoccluded pixels above 1 px on Tsukuba (Middlebury table of October 2006). GC-Net reports 2.30% of all pixels above 3 px on the KITTI 2012 test set. The two values do not order the methods.
- Pixel sets differ. On the KITTI 2015 test set GC-Net has 2.87% D1 over all pixels, 2.61% over non-occluded pixels and 6.16% over all foreground pixels.
- Training differs. Trained on Scene Flow only, RAFT-Stereo has 5.74% of pixels above 3 px on the KITTI 2015 validation set (80 updates, mean of six runs). Fine-tuned on KITTI, it has 1.96% D1 over all test pixels. The first value uses the pixel bound alone.
- Settings differ. Resolution, update count and hardware change errors and run times.
- Evaluated objects differ. The Strecha values of pixelwise view selection score raw depth maps, while several compared results score projections of a fused surface.
- Leaderboards change with time, so a position holds only for its date.

## Conclusions of the 2002 experiments

These results use implementations of 2001 and 2002, four image pairs (Tsukuba, Sawtooth, Venus, Map) and $\delta_d = 1$ px. Each conclusion holds for the stated images and settings.

| Conclusion | Images | Settings |
|---|---|---|
| Absolute and squared differences differ little; truncation values of 5 to 50 work well | Tsukuba, Sawtooth, Venus | 9×9 window, winner-take-all |
| With shiftable windows, no truncation is best | Tsukuba, Sawtooth, Venus | 9×9 window and minimum filter |
| Shiftable windows are the best of five aggregation methods | Tsukuba, Sawtooth, Venus | absolute differences, no truncation, winner-take-all |
| Graph cuts beat dynamic programming, scanline optimisation and simulated annealing | Map, Tsukuba, Venus | absolute differences, no gradient term, $\lambda$ from 5 to 1000 |
| The best $\lambda$ depends on the image: about 500 on Map and 20 to 200 on Tsukuba by the text, but 50 to 100 for graph cuts on Map in the plot | Map, Tsukuba | absolute differences, also dependent on the optimiser |
| 2D global methods generally perform best | all four | 20 algorithms, one parameter set each, no sub-pixel step |

On Tsukuba, non-occluded pixels, the errors were 1.94% for the authors' graph cut, 4.12% for dynamic programming, 5.08% for scanline optimisation and 5.23% for a 21×21 shiftable squared-difference window. On a cropped planar newsprint region, 9×9 squared differences had an RMS error of 0.296 px at integer steps, 0.088 px with a parabola, and 0.051 px with half-pixel steps and a parabola.

## Typical failure cases

| Case | Cause | What the sources report |
|---|---|---|
| Occlusion | a pixel has no visible match | semi-global paths enforce no visibility constraint, and a left-right check follows; MVSNet models no visibility in the network; pixelwise view selection estimates occlusion per source view |
| Textureless areas | the cost curve is flat | local windows need large support; GC-Net relies on 3D context; more views do not remove the photometric ambiguity in pixelwise view selection |
| Repetitive texture | several similar minima | mismatches in semi-global matching; named as a difficulty by GC-Net |
| Reflective surfaces | appearance changes with viewpoint | named by GC-Net and MVSNet; a source of small wrong patches in semi-global matching |
| Depth discontinuities | the support covers two depths | window methods fatten the foreground; plain NCC blurs edges; MVSNet over-smooths boundaries |
| Slanted surfaces | a fronto-parallel support assumes one disparity | 3D supports, a small $P_1$ and per-pixel normals each relax the assumption |
| Exposure and lighting changes | intensities no longer agree | on altered Middlebury pairs, semi-global matching with Birchfield-Tomasi degrades strongly, with mutual information much less |

# Numerical Concerns

- **Cost scale.** Smoothness weights are meaningful only relative to the cost values. This holds for $\lambda$, $P_1$ and $P_2$. The 2002 study advises truncating just above the image noise.
- **Integer accumulation.** In semi-global matching $S \le n\,(C_{max} + P_2)$ for $n$ paths. By derivation, an unsigned 16-bit sum over 16 paths with $C_{max} = 2047$ requires $P_2 \le 2048$.
- **Adaptive penalty.** The paper sets $P_2 = P_2' / \lvert I_{bp} - I_{bq} \rvert$ for neighbouring pixels $p$, $q$, with $P_2 \ge P_1$. Equal intensities need a clamp, an implementation choice.
- **Flat patches.** NCC of a constant patch has zero variance. A variance floor or a worst-case cost is an implementation convention.
- **Image borders.** Candidates outside the other image need a stated policy: worst cost, invalid or masked. The official RAFT-Stereo code (commit `6e93ed2`) reads zeros outside the row.
- **Volume memory.** The counts here are derived. The two 16-bit volumes of semi-global matching take $4WHD$ bytes, about 1.6 GB at one megapixel and 400 disparities. In 32-bit floats, the GC-Net volume of a $256 \times 512$ training crop with 192 disparities takes about 0.8 GB, and the RAFT-Stereo correlation pyramid at quarter resolution about 70 MB for a $1248 \times 384$ input.
- **Hypothesis spacing.** MVSNet samples depth uniformly. In a stereo pair, uniform disparity steps correspond to depth steps that grow with $Z^2$.
- **Small disparities.** Depth diverges as $d$ approaches 0. Disparities at or below a chosen minimum are best marked invalid, an implementation choice.
- **Parabola fit.** The denominator is tested before the division.
- **Invalid pixels.** A bad-pixel share over valid pixels only is reported together with the share of invalid ones. Filling changes the score.

# Where it appears

Method pages:

- [Semi-global matching](/atlas/semi-global-matching): path-wise approximation of a smoothness energy over a pixelwise cost volume.
- [GC-Net](/atlas/gc-net): learned concatenation volume, 3D regularisation and soft argmin.
- [RAFT-Stereo](/atlas/raft-stereo): row-wise correlation volume with recurrent disparity updates.
- [Pixelwise view selection MVS](/atlas/pixelwise-view-selection-mvs): PatchMatch depth and normals with per-pixel view selection. Its dense stage is released as part of [COLMAP](/atlas/colmap).
- [MVSNet](/atlas/mvsnet): plane-sweep variance volume with learned 3D regularisation.

Related concepts:

- [Stereo rectification](/atlas/stereo-rectification): produces the row-aligned pair that two-view matchers search.
- [Epipolar geometry](/atlas/epipolar-geometry): restricts each search to a line. Semi-global matching can follow curved epipolar lines without rectification.
- [Homography](/atlas/homography): the warp behind plane sweeping and slanted patches.
- [Energy minimisation](/atlas/energy-minimization): the framework of the global and semi-global objectives.

# References

1. D. Scharstein, R. Szeliski. *A Taxonomy and Evaluation of Dense Two-Frame Stereo Correspondence Algorithms.* International Journal of Computer Vision, 2002. [doi:10.1023/A:1014573219977](https://doi.org/10.1023/A:1014573219977)
2. H. Hirschmüller. *Stereo Processing by Semiglobal Matching and Mutual Information.* IEEE TPAMI, 2008. [doi:10.1109/TPAMI.2007.1166](https://doi.org/10.1109/TPAMI.2007.1166)
3. A. Kendall, H. Martirosyan, S. Dasgupta, P. Henry, R. Kennedy, A. Bachrach, A. Bry. *End-to-End Learning of Geometry and Context for Deep Stereo Regression.* ICCV, 2017. [arXiv 1703.04309](https://arxiv.org/pdf/1703.04309)
4. L. Lipson, Z. Teed, J. Deng. *RAFT-Stereo: Multilevel Recurrent Field Transforms for Stereo Matching.* 3DV, 2021. [arXiv 2109.07547](https://arxiv.org/pdf/2109.07547)
5. J. L. Schönberger, E. Zheng, J.-M. Frahm, M. Pollefeys. *Pixelwise View Selection for Unstructured Multi-View Stereo.* ECCV, 2016. [doi:10.1007/978-3-319-46487-9_31](https://doi.org/10.1007/978-3-319-46487-9_31)
6. Y. Yao, Z. Luo, S. Li, T. Fang, L. Quan. *MVSNet: Depth Inference for Unstructured Multi-view Stereo.* ECCV, 2018. [arXiv 1804.02505](https://arxiv.org/pdf/1804.02505)
