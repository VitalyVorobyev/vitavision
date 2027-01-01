---
title: "Local Feature Detection"
date: 2027-01-01
summary: "Finding points and regions that can be found again in another view: response functions, scale and affine shape, repeatability as a measure, and nine detectors in one table."
tags: ["survey", "keypoint-detection", "blob-detection", "multi-scale"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-gradient, scale-space, non-maximum-suppression]
sources:
  primary: mikolajczyk2005-affine-regions
  references:
    - mikolajczyk2005-descriptors
    - harris1988-corner
    - shi-tomasi1994-features
    - rosten2006-fast
    - lowe2004-sift
    - bay2006-surf
    - matas2002-mser
    - leutenegger2011-brisk
    - alcantarilla2012-kaze
    - detone2018-superpoint
    - bennett2013-chess
---

# Definition

Local feature detection selects a sparse set of places in an image that can be found again in another image of the same scene. The detector takes a grayscale image $I$ and returns points or regions. Each one carries a position $\mathbf{x}_i$ and, depending on the detector, a scale $\sigma_i$, an orientation $\theta_i$ or an ellipse matrix $\mu_i$:

$$
\mathcal{D} : I \;\mapsto\; \{(\mathbf{x}_i,\, \sigma_i,\, \theta_i,\, \mu_i)\}_{i=1}^{N}.
$$

The central requirement is repeatability. Detections made independently in two views should cover the same surface patch. A region that follows the image transformation in this way is called covariant with it. The normalised patch and the descriptor computed from the region are then typically invariant.

What a detector has to deliver depends on how the two images differ:

- a position, in every case;
- a scale, when the images differ in zoom or distance;
- an orientation, when they differ by an in-plane rotation;
- an affine shape, when a surface is seen from clearly different directions.

Description is a separate question. The detector says where to look and how large the region is. A [feature descriptor](/atlas/feature-descriptors) says what the region looks like, and [feature matching](/atlas/feature-matching) compares the descriptors. The two parts can be exchanged. The BRISK authors state that their detector and descriptor can each be combined with other methods. The SURF paper compares descriptors on the points of its own detector. Harris, Shi-Tomasi, FAST and MSER are detectors. SIFT, SURF, BRISK, KAZE and SuperPoint come with a descriptor.

## Decision table

| Method | What is detected | Response or criterion | Scale handling | Affine shape | Learned |
|---|---|---|---|---|---|
| [Harris](/atlas/harris-corner-detector) (1988) | corner pixels | $\det M - k(\operatorname{tr}M)^2$ | not addressed in the paper | not addressed in the paper | no |
| [Shi-Tomasi](/atlas/shi-tomasi-corner-detector) (1994) | windows that can be tracked | smaller eigenvalue of $M$ above a threshold | none at selection; the affine model used in tracking covers a change of size | none at detection; an affine model checks features during tracking | no |
| [FAST](/atlas/fast-corner-detector) (2006) | corner pixels | segment test on a ring of 16 pixels | none; the test images include changes of scale | none; the test images include strong perspective change | the test is hand-set; a decision tree is learned to evaluate it |
| [SIFT](/atlas/sift) (2004) | blob-like extrema in position and scale | difference of Gaussians, with contrast and edge tests | Gaussian pyramid, sub-sample fit in scale | none; stated as not fully affine invariant | no |
| [SURF](/atlas/surf) (2006) | blobs in position and scale | Hessian determinant from box filters | box filters of growing size, sub-sample fit | none; treated as a second-order effect left to the descriptor | no |
| [MSER](/atlas/mser) (2002) | regions darker or brighter than their whole boundary | area stable over a range of thresholds | no smoothing; regions of all sizes from one image | regions follow affine maps; replaced by ellipses in the 2005 comparison | no |
| [BRISK](/atlas/brisk) (2011) | corners across image layers | FAST 9-16 score | octaves and intra-octaves, continuous scale by a fit | none: scale and rotation only | no |
| [KAZE](/atlas/kaze) (2012) | blob-like maxima | Hessian determinant | nonlinear diffusion scale space | none: scale and rotation only | no |
| [SuperPoint](/atlas/superpoint) (2018) | pixels with a high network score | learned heat map | no scale estimate; training uses homographies that include scale | none estimated; trained on random homographies | yes |

Years are those of the cited papers.

## Choosing a detector

No source compares all nine methods under one protocol. The pairing of tasks and methods is this page's own. The conditions hold for the papers and tests named with them.

| What the task needs | Candidates | Condition to keep in mind |
|---|---|---|
| Tracking windows from frame to frame under small motion | Shi-Tomasi, then [KLT tracking](/atlas/klt-tracker) | The criterion follows from the linear tracking system under a translation model. |
| Corners within a tight time budget, at one scale | FAST | Repeatability drops with added noise, and blurred images are a weak case (Rosten and Drummond). |
| A graded corner response at one scale | Harris | Harris corners are not scale invariant, as the SURF authors note. |
| Change of scale and rotation, float descriptor | SIFT, SURF | The SURF paper reports 354 ms against 1036 ms for SIFT, detection and description (2006, Pentium IV 3 GHz, one 800 × 640 image). |
| Change of scale and rotation, binary descriptor, low cost | BRISK | In its own paper, lower repeatability than SURF on the light sequence and on the zoom sequence from a factor of about 1.35. |
| Blur, noise or JPEG compression, cost secondary | KAZE | In its own paper the gains over the compared methods are largest there, at 2.5 and 4.2 times the SURF run time on two images (2012, Core 2 Duo 2.4 GHz). |
| Large viewpoint change on a planar surface | MSER, other affine regions | MSER led both viewpoint sequences of the 2005 comparison. Lowe and the SURF authors expect affine handling to pay off only for large changes. |
| A calibration target | [chessboard X-corner detectors](/atlas/chessboard-x-corner-detection) | A general-purpose corner detector is likely to find many corners off the grid, as Bennett and Lasenby report. |
| Detection and description by one network on a GPU | SuperPoint | It returns integer pixel positions. Extreme in-plane rotation is a reported failure case. |

# Mathematical Description

Notation: $L = G_\sigma * I$ is the image smoothed by a Gaussian of standard deviation $\sigma$, and subscripts denote derivatives. $M$ is the [structure tensor](/atlas/structure-tensor), the weighted sum of $\nabla L\,\nabla L^{\top}$ over a window, with eigenvalues $\lambda_1 \ge \lambda_2$. The derivatives are those of the [image gradient](/atlas/image-gradient). Harris and Stephens differentiate the image without smoothing it first.

## Response functions

:::definition[Corner responses of the structure tensor]
$$
R_{\mathrm{Harris}} = \lambda_1\lambda_2 - k\,(\lambda_1+\lambda_2)^2, \qquad R_{\mathrm{ST}} = \lambda_2 .
$$
:::

Harris keeps 8-way local maxima of a positive response. The paper gives no value of $k$. Shi and Tomasi accept a window when $\lambda_2$ exceeds a threshold.

:::definition[Segment test and its score]
Let $q_0, \dots, q_{15}$ be the pixels of a ring of radius 3 around $p$. The point passes at threshold $t$ if $n$ contiguous ring pixels all satisfy $I(q) \ge I(p) + t$, or all satisfy $I(q) \le I(p) - t$. The largest such $t$ is

$$
s(p) = \max_{A,\; c = \pm 1}\; \min_{q \in A}\; c\,\bigl(I(q) - I(p)\bigr),
$$

where $A$ runs over the 16 arcs of $n$ contiguous ring pixels. A negative $s$ means that the point fails at every threshold.
:::

BRISK uses $s$ with $n = 9$ as its saliency across layers. The FAST paper suppresses non-maxima with another score, built from sums of absolute differences.

:::definition[Difference of Gaussians]
$$
D(\mathbf{x},\sigma) = L(\mathbf{x}, k\sigma) - L(\mathbf{x}, \sigma) \approx (k-1)\,\sigma^2 \nabla^2 L .
$$
:::

SIFT takes extrema of $D$ against 26 neighbours in position and scale. Here $k$ is the ratio of adjacent scales. Candidates of low contrast are rejected, and so are candidates whose spatial Hessian shows an edge.

:::definition[Hessian determinant]
$$
\det H = L_{xx}L_{yy} - L_{xy}^2 .
$$
:::

The determinant responds to blobs and, unlike the Laplacian $L_{xx}+L_{yy}$, penalises very long structures. SURF approximates the derivatives by box filters and uses $D_{xx}D_{yy} - (0.9\,D_{xy})^2$. KAZE takes the determinant on images from nonlinear diffusion. Scale normalisation multiplies each second derivative per pixel by $\sigma^2$, so the determinant takes a factor $\sigma^4$. SURF normalises its filters by the mask size instead. The KAZE paper writes $\sigma^2$ without defining the normalisation of its derivative filters, and the authors' code multiplies the determinant of per-pixel derivatives by $\sigma^4$ (commit 93f358f). Hessian-Affine starts from maxima of the same determinant on Gaussian derivatives.

:::definition[Area stability]
Let $Q_t$ be a nested sequence of connected components of the thresholded image $\{I < t\}$, and $\Delta$ a number of grey levels. A component is maximally stable where

$$
q(t) = \frac{\lvert Q_{t+\Delta}\rvert - \lvert Q_{t-\Delta}\rvert}{\lvert Q_t\rvert}
$$

has a local minimum.
:::

The same construction on the inverted image gives the bright regions. The MSER paper gives no value of $\Delta$. The 2005 comparison words the criterion differently, as a relative change of area per relative change of threshold.

:::definition[Learned heat map]
SuperPoint predicts, for each $8 \times 8$ cell, a softmax over 65 classes: the 64 pixel positions and one class for no point. The 64 position scores of all cells form a heat map of the image size, from which points are taken by threshold and suppression.
:::

Most methods then apply [non-maximum suppression](/atlas/non-maximum-suppression): in the image plane for Harris and FAST, and across position and scale for SIFT, SURF, BRISK and KAZE. MSER takes its minimum over the threshold instead.

## Scale selection

A window of fixed size sees one scale. Harris, Shi-Tomasi and FAST have no scale of their own and can be run on an [image pyramid](/atlas/image-pyramid). The other methods obtain scale in different ways. See [scale space](/atlas/scale-space) for the normalisation of derivatives.

- **Gaussian pyramid (SIFT).** Each octave holds 3 intervals and starts from $\sigma_0 = 1.6$. A quadratic fit refines position and scale.
- **Box filters (SURF).** The image stays and the filter grows: 9, 15, 21 and 27 pixels in the first octave, the smallest standing for $\sigma = 1.2$. With an [integral image](/atlas/integral-image) the cost does not depend on the filter size.
- **Octaves and intra-octaves (BRISK).** Layers have scales $2^i$ and $1.5 \cdot 2^i$, typically 1, 1.5, 2, 3, 4, 6, 8 and 12. A parabola through the scores of three layers gives a continuous scale.
- **Nonlinear scale space (KAZE).** Gaussian smoothing is replaced by diffusion, $\partial L / \partial t = \operatorname{div}(c\,\nabla L)$, with a small conductivity $c$ where the gradient is large. The levels are $\sigma_i = \sigma_0 2^{o+s/S}$, reached at $t_i = \sigma_i^2/2$, with 4 octaves of 3 levels in the experiments, all at full resolution.
- **Laplacian selection (Harris-Affine, Hessian-Affine).** The scale of a point is an extremum over scales of the Laplacian.
- **No smoothing (MSER).** Small and large regions come from the same image.

## From a point to a region

Matching compares regions, not points. A detector with scale and orientation defines a circle, with a radius proportional to $\sigma$ and a direction $\theta$. SIFT takes $\theta$ from a histogram of gradient directions, SURF and KAZE from summed responses in a sliding sector, and BRISK from pairs of distant samples.

A circle is not enough when a surface is seen from another direction. For a locally planar surface, and without perspective effects, the local change is an affinity, which maps circles to ellipses. Two routes lead to regions that follow it.

**Affine adaptation** starts from a point and estimates an ellipse:

1. Detect the point and select its scale.
2. Estimate the shape from the second moment matrix $M$.
3. Normalise the ellipse to a circle with $M^{1/2}$.
4. Repeat from step 2 until the two eigenvalues of $M$ in the normalised region are equal.

Two normalised regions of the same patch then differ by a rotation $R$:

$$
\mathbf{x}'_L = R\,\mathbf{x}'_R, \qquad \mathbf{x}'_L = M_L^{1/2}\mathbf{x}_L, \quad \mathbf{x}'_R = M_R^{1/2}\mathbf{x}_R .
$$

Harris-Affine takes Harris points in scale space, selects the scale with the Laplacian and adapts an ellipse with the second moment matrix. It usually ranked behind Hessian-Affine in the 2005 comparison. Hessian-Affine starts from maxima of the determinant of the Hessian, with the same scale and shape steps. It had the highest repeatability in both scale-change sequences of that comparison.

**Regions covariant by construction** need no iteration. The connected components of thresholded images do not change as a set under a strictly increasing intensity map. In the continuous case an affine map of the plane multiplies all areas by one factor, so $q(t)$ is unchanged. The selection with a fixed $\Delta$ does change with contrast. The invariance to affine intensity changes claimed in the MSER paper therefore needs a $\Delta$ that is scaled with the contrast. To compare such a region with others, it is replaced by the ellipse with the same first and second moments.

Affine handling has a price. Lowe reports, from earlier work of Mikolajczyk, that affine frames repeat less than scale-invariant ones until the tilt of a planar surface exceeds about 40°. In the 2005 descriptor study, the GLOH descriptor computed on regions that are only scale invariant performed worse under viewpoint change than many other descriptors computed on affine regions.

The detected region is often not the described one. Both 2005 studies compute the descriptor on a measurement region three times larger than the detected one.

## How detectors are compared

:::definition[Overlap error]
Let $R_\mu$ be the ellipse with matrix $\mu$, and $H$ the [homography](/atlas/homography) from the reference image to the second image. Two regions correspond if

$$
1 - \frac{\lvert R_{\mu_a} \cap R_{H^{\top}\mu_b H}\rvert}{\lvert R_{\mu_a} \cup R_{H^{\top}\mu_b H}\rvert} < \epsilon_O .
$$
:::

The formula describes the shapes. In an implementation the centre has to be mapped separately and the homography linearised at the region. The 2005 comparison uses $\epsilon_O = 40\,\%$. Before the test it rescales both regions by the factor that gives the reference region a radius of 30 pixels. The evaluation program published with the paper scales each region about its own centre and leaves the distance between the centres as it is.

:::definition[Repeatability and matching score]
With $n_1$ and $n_2$ regions in the part of the scene that both images show,

$$
\text{repeatability} = \frac{\#\,\text{correspondences}}{\min(n_1, n_2)}, \qquad \text{matching score} = \frac{\#\,\text{correct matches}}{\min(n_1, n_2)} .
$$
:::

In that comparison a match is the nearest neighbour of a SIFT descriptor computed on the region enlarged three times. It is correct when the overlap error is the smallest for the region and below 40 %. The matching score therefore rates detector and descriptor together.

Other papers count differently. Rosten and Drummond project features with a 3-D surface model and count a feature as repeated if one is detected nearby. SuperPoint compares point distances within $\varepsilon = 3$ pixels and counts both images:

$$
\mathrm{Rep} = \frac{1}{N_1 + N_2}\left(\sum_{i=1}^{N_1} \Bigl[\min_j \lVert x_i - \hat{x}_j\rVert \le \varepsilon\Bigr] + \sum_{j=1}^{N_2} \Bigl[\min_i \lVert x_j - \hat{x}_i\rVert \le \varepsilon\Bigr]\right).
$$

Here $\hat{x}$ is a point of the other image carried over by the known transformation.

## Why a repeatability value needs its conditions

A value depends on the size of the regions. Large regions overlap more easily, which is the reason for the 30 pixel normalisation. The BRISK authors note that their score depends largely on the factor between keypoint scale and region radius.

A value also depends on the number of regions. Dense detections coincide by chance, and if every pixel is detected, point repeatability is 100 %. On one viewpoint pair of the 2005 comparison, MSER fell from 92 % with 70 regions to 68 % with 350. Harris-Affine, Hessian-Affine and salient regions scored low with few regions and higher with many. A percentage should be reported with the number of regions or correspondences.

The overlap error itself can be checked on circles. For concentric circles with radii $r_1 \le r_2$ it equals $1 - (r_1/r_2)^2$:

| Overlap error | Radius ratio, concentric | Centre distance, two circles of radius 30 px |
|---|---|---|
| 20 % | 1.12 | 5.2 px |
| 40 % | 1.29 | 11.9 px |
| 50 % | 1.41 | 15.9 px |

Circles of radius 30 and 36 have an error of 31 % when concentric, 33 % with centres 8 pixels apart, and 40 % at 11.5 pixels. The size normalisation also changes the tolerance in position. Two circles of radius 5 with centres 2 pixels apart have an error of 40 % as they are and 8 % after normalisation.

## What the 2005 comparison found

Six affine region detectors ran with their authors' programs and default parameters: Harris-Affine, Hessian-Affine, MSER, edge-based regions, intensity-extrema regions and salient regions. The authors of the compared detectors are among the authors of the study, J. Matas for MSER and K. Mikolajczyk for the two affine detectors among them. The data were 8 sequences of 6 images of about 800 × 640 pixels, of planar scenes or taken from a fixed camera position. The threshold was 40 % with the 30 pixel normalisation.

| Sequence | Change | Highest repeatability | Further observation |
|---|---|---|---|
| Graffiti | viewpoint, 20 to 60°, structured | MSER at every angle | |
| Wall | viewpoint, 20 to 60°, textured | MSER at every angle | |
| Leuven | illumination | MSER at every level | the authors call all curves nearly horizontal |
| Boat | zoom and rotation, structured | Hessian-Affine at every step | |
| Bark | zoom and rotation, textured | Hessian-Affine at every step | |
| Bikes | blur, structured | Hessian-Affine at every level | MSER lost repeatability faster than the other five |
| Trees | blur, textured | Hessian-Affine at levels 2 to 5, Harris-Affine at 6 | |
| UBC | JPEG compression | Hessian-Affine at every level | |

The general conclusions carry the same conditions:

- No detector was best for all scenes and all changes.
- Viewpoint change was the hardest of the tested changes, and scale change came next.
- The order can change with the threshold. On one viewpoint pair MSER led up to 40 %, tied with Hessian-Affine at 50 % and was below it at 60 %.
- The authors advise combining detectors, at the cost of time.
- The results say nothing about depth discontinuities or non-planar scenes.

## Comparisons in later papers

The numbers above must not be set next to those of the BRISK or KAZE papers. Both use sequences of the same kind, but accept an overlap error below 50 % instead of 40 %. Detection thresholds, region conventions and feature counts differ as well. The 2005 comparison tests none of the detectors of SIFT, SURF, BRISK or KAZE, and the BRISK and KAZE papers test none of its detectors.

Within each paper the results depend on the sequence:

- **BRISK against SURF** (BRISK Fig. 5, read from the bars). BRISK is higher on Graffiti at 40 and 50° (59 against 56 %, 29 against 22 %) and on Wall at 20 and 30°. SURF is higher at the other angles shown. BRISK is also lower on Boat at every scale change from about 1.35 up, and by 5 to 10 points on all five pairs of Leuven.
- **KAZE against SURF, SIFT and STAR, a form of CenSurE** (KAZE Fig. 4). Averaged over each sequence, the gain is largest under blur, noise and compression. On Graffiti from the third image on it is 1 to 4 points over the best other method.
- **SURF against DoG, Harris-Laplace and Hessian-Laplace** (SURF paper, which does not restate the threshold). The authors call their detector comparable on Graffiti, Leuven and Boat, and better on Wall. In their plot it is the lowest of the four on Graffiti at 30 and 40°.

SuperPoint reports point repeatability on HPatches at 240 × 320 pixels, 300 points, $\varepsilon = 3$ pixels and suppression radius 4. The other three detectors are the OpenCV versions:

| Change | SuperPoint | Harris | Shi-Tomasi | FAST |
|---|---|---|---|---|
| Illumination | 0.652 | 0.620 | 0.606 | 0.575 |
| Viewpoint | 0.503 | 0.556 | 0.552 | 0.503 |

## Cost

Each row is one paper's measurement on its own hardware and implementations. Rows from different papers do not compare.

| Source | Hardware and image | Measured | Times |
|---|---|---|---|
| Rosten and Drummond, 2006 | 2.6 GHz Opteron, 768 × 288 video field, about 500 features | detection | FAST-9 with non-maximum suppression 1.33 ms, Harris 24.0 ms, DoG 60.1 ms |
| SURF, 2006 | Pentium IV 3 GHz, 800 × 640 | detection | Fast-Hessian 120 ms (1418 points), DoG 400 ms (1520 points) |
| SURF, 2006 | same, thresholds set for equal numbers of points | detection and description | SURF 354 ms, SIFT 1036 ms |
| MSER, 2002 | Athlon XP 1600+, 530 × 350 | detection | MSER 0.14 s |
| Affine comparison, 2005 | Pentium 4 2 GHz, 800 × 640, code not heavily optimised | detection | MSER 0.66 s, Harris-Affine 1.43 s, Hessian-Affine 2.73 s |
| BRISK, 2011 | one core of an i7 2.67 GHz, 800 × 640 | detection and description | BRISK 39.3 ms (1051 points), SURF 667 ms (1557), SIFT 11395 ms (1851) |
| KAZE, 2012 | Core 2 Duo 2.4 GHz, 800 × 640, 1463 KAZE points | detection and description | KAZE 2.20 s, SURF 0.89 s, SIFT 2.66 s |
| SuperPoint, 2018 | Titan X GPU, 480 × 640 | network forward pass | about 11 ms |

# Numerical Concerns

- **Threshold units.** Under a contrast change $I \to \rho I$ the Harris response scales with $\rho^4$ and the Shi-Tomasi response with $\rho^2$. The FAST threshold is in grey levels. The SIFT contrast threshold of 0.03 assumes intensities in $[0,1]$. A fixed threshold changes the number of detections with exposure, and with it any repeatability figure.
- **Contrast and MSER.** The set of extremal regions survives a strictly increasing intensity map. The choice with a fixed $\Delta$ does not survive a change of contrast.
- **Localisation.** FAST and SuperPoint return integer pixels. SIFT, SURF, BRISK and KAZE refine the position by a fit. On HPatches the mean localisation error is 1.158 pixels for SuperPoint and 0.833 for SIFT, counted over correct detections within 3 pixels (480 × 640 images, at most 1000 points).
- **Scale sampling.** A scale between two sampled levels has to be interpolated. Lowe found the highest repeatability with 3 sampled scales per octave.
- **Blur and noise.** The segment test reads single pixels, so noise disturbs it and blur weakens it. The BRISK authors attribute their lower results on the blur sequences to this. MSER boundaries become inexact under blur.
- **Ties.** Integer responses and areas give plateaus. A rule for equal values has to be fixed, or results differ between implementations.
- **Evaluation code.** Overlap areas are computed numerically. The mapping of the centre, the linearisation of the homography, the size normalisation and the treatment of regions outside the common view all change the score.

# Where it appears

- [harris-corner-detector](/atlas/harris-corner-detector) and [shi-tomasi-corner-detector](/atlas/shi-tomasi-corner-detector) score each pixel from the structure tensor.
- [fast-corner-detector](/atlas/fast-corner-detector) replaces the gradient response by the segment test.
- [sift](/atlas/sift), [surf](/atlas/surf) and [kaze](/atlas/kaze) detect blob-like extrema in a scale space and describe the region around them.
- [brisk](/atlas/brisk) runs the segment test score across layers and adds a binary descriptor.
- [mser](/atlas/mser) selects stable regions over thresholds.
- [superpoint](/atlas/superpoint) learns the detector and the descriptor together.
- [klt-tracker](/atlas/klt-tracker) selects windows by the smaller eigenvalue and then tracks them.
- [feature-descriptors](/atlas/feature-descriptors) and [feature-matching](/atlas/feature-matching) take the detected regions as input.
- [chessboard-x-corner-detection](/atlas/chessboard-x-corner-detection) treats the special case of a known junction type.

# References

1. K. Mikolajczyk, T. Tuytelaars, C. Schmid, A. Zisserman, J. Matas, F. Schaffalitzky, T. Kadir, L. Van Gool. *A Comparison of Affine Region Detectors.* International Journal of Computer Vision, 2005. [PDF](https://www.robots.ox.ac.uk/~vgg/research/affine/det_eval_files/vibes_ijcv2004.pdf)
2. K. Mikolajczyk, C. Schmid. *A Performance Evaluation of Local Descriptors.* IEEE TPAMI, 2005. [PDF](https://www.robots.ox.ac.uk/~vgg/research/affine/det_eval_files/mikolajczyk_pami2004.pdf)
3. C. Harris, M. Stephens. *A Combined Corner and Edge Detector.* Alvey Vision Conference, 1988. [PDF](https://bmva-archive.org.uk/bmvc/1988/avc-88-023.pdf)
4. J. Shi, C. Tomasi. *Good Features to Track.* IEEE CVPR, 1994. [PDF](https://www.ces.clemson.edu/~stb/klt/shi-tomasi-good-features-cvpr1994.pdf)
5. E. Rosten, T. Drummond. *Machine Learning for High-Speed Corner Detection.* ECCV, 2006. [PDF](https://www.edwardrosten.com/work/rosten_2006_machine.pdf)
6. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* International Journal of Computer Vision, 2004. [PDF](https://www.cs.ubc.ca/~lowe/papers/ijcv04.pdf)
7. H. Bay, T. Tuytelaars, L. Van Gool. *SURF: Speeded Up Robust Features.* ECCV, 2006. [PDF](https://link.springer.com/content/pdf/10.1007/11744023_32.pdf)
8. J. Matas, O. Chum, M. Urban, T. Pajdla. *Robust Wide Baseline Stereo from Maximally Stable Extremal Regions.* BMVC, 2002. [PDF](https://bmva-archive.org.uk/bmvc/2002/papers/113/full_113.pdf)
9. S. Leutenegger, M. Chli, R. Siegwart. *BRISK: Binary Robust Invariant Scalable Keypoints.* ICCV, 2011. [PDF](https://www.research-collection.ethz.ch/server/api/core/bitstreams/d66fc09b-57a1-40ec-b38c-28239a91c785/content)
10. P. F. Alcantarilla, A. Bartoli, A. J. Davison. *KAZE Features.* ECCV, 2012. [PDF](https://www.doc.ic.ac.uk/~ajd/Publications/alcantarilla_etal_eccv2012.pdf)
11. D. DeTone, T. Malisiewicz, A. Rabinovich. *SuperPoint: Self-Supervised Interest Point Detection and Description.* CVPR Workshops, 2018. [arXiv](https://arxiv.org/abs/1712.07629)
12. S. Bennett, J. Lasenby. *ChESS: Quick and Robust Detection of Chess-board Features.* arXiv, 2013. [arXiv](https://arxiv.org/abs/1301.5491)
