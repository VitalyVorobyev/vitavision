---
title: "Image Stitching"
date: 2027-01-02
summary: "Composing overlapping photographs into one image: when one motion model is valid, how pairs and sets are aligned, what to do about parallax, moving objects and exposure, which method covers each stage, and when a mosaic may be measured in."
tags: ["two-view-geometry", "survey"]
author: "Vitaly Vorobyev"
domain: stitching
difficulty: intermediate
prerequisites:
  - homography
  - ransac
failureModes: []
sources:
  primary: szeliski2006-stitching-tutorial
  references:
    - shum1997-panoramic-mosaics
    - brown2007-panoramic-stitching
    - burt1983-multiresolution-spline
    - perez2003-poisson-image-editing
    - kwatra2003-graphcut-textures
    - boykov2001-fast-energy-minimization
    - gao2011-dual-homography
    - lin2011-svastitching
    - zaragoza2013-apap
    - chang2014-half-projective-warps
    - zhang2014-parallax-tolerant-stitching
    - lin2015-aanap
    - nie2023-udis-plus-plus
  notes: |
    Survey of image stitching. The order of stages, the motion models, the
    global objectives, the surfaces and the seam energy follow Szeliski's
    tutorial, technical report MSR-TR-2004-92, version of December 2006.
    Method facts come from the cited papers. The camera and scene table,
    the stretch of a flat view, the remarks on measurement, the parallax
    formula and the remark on the expansion bound are derived for this page.
---

# Definition

Image stitching composes overlapping images into one image on a common surface. The input is a set of images $I_k$. The output is a composite $C$ and, for each image, a warp $W_k$ from the composite into that image. Each output pixel takes its value from the images that cover it.

:::definition[Weighted composite]
$x$ is a position on the compositing surface. $w_k(x) \ge 0$ is the weight of image $k$. It is zero where $W_k(x)$ falls outside the image.

$$
C(x) = \frac{\sum_k w_k(x)\, I_k\big(W_k(x)\big)}{\sum_k w_k(x)}
$$
:::

A hard seam is the case in which one weight is 1 and the others are 0 at every pixel. Multi-band blending applies weights separately to each frequency band. Gradient-domain blending prescribes gradients instead of values.

What the camera did and what the scene looks like decide which motion model can work at all.

| Camera | Scene | Relation between two images |
|---|---|---|
| turns about its centre of projection | any | one [homography](/atlas/homography), exact |
| moves | one plane | one homography, exact |
| moves little compared with the distance | far away | one homography, approximately |
| moves | several depths | no single 2D transform; the offset of a point depends on its depth (parallax) |
| any | moving objects | the camera model does not explain the moving part |

"Exact" assumes pinhole images, because a homography does not contain lens distortion. Distortion is calibrated beforehand or estimated from the overlaps; see [camera distortion models](/atlas/camera-distortion-models).

## Decision table

| Situation | Starting point | Condition | Left open |
|---|---|---|---|
| Rotation only, ordered sequence | [Shum–Szeliski mosaics](/atlas/shum-szeliski-panoramic-mosaics) | a close initial alignment; focal length known or estimated; small parallax | no outlier rejection, no exposure model |
| Rotation only, unordered photos, unrelated images mixed in | [Brown–Lowe stitching](/atlas/brown-lowe-panorama-stitching) | one viewpoint, zoom allowed | a moving viewpoint, large moving objects, lens distortion |
| A plane, camera moves | a [homography](/atlas/homography) per pair with [RANSAC](/atlas/ransac), then joint alignment | the surface is flat, distortion removed | the rotation models of the two rows above do not describe this motion |
| Offsets of a few pixels left after joint alignment | the deghosting step of [Shum–Szeliski](/atlas/shum-szeliski-panoramic-mosaics) | patches that can be matched in the overlap | depth is corrected in 2D, not modelled |
| Moderate departure from one homography | [APAP](/atlas/apap-image-stitching) | enough matches in the overlap | stretching outside the overlap; moving objects |
| Overlap aligned, the rest stretched | [half-projective warp](/atlas/half-projective-warps) or [AANAP](/atlas/aanap-image-stitching) | a homography, or local homographies, that already align the overlap | the change is one of appearance; neither paper gives an accuracy figure |
| Large parallax, two images | [parallax-tolerant stitching](/atlas/parallax-tolerant-stitching) | some local region of the overlap can be aligned | very large parallax with salient structure everywhere can leave no good seam |
| Parallax with low texture or low light, two images | [UDIS++](/atlas/udis-plus-plus) | no matched keypoints needed; data unlike its training set may need per-pair adaptation | no joint alignment of many images |
| Moving objects | a seam that takes each object from one image; for several images, [alpha-expansion](/atlas/alpha-expansion-graph-cuts) | the images agree along some path | a seam has to cross the difference otherwise |
| Exposure difference, moderate | [gain compensation](/atlas/brown-lowe-panorama-stitching), then [multiband blending](/atlas/multiband-blending) | one gain per image describes most of the difference | vignetting can remain |
| Exposure difference, large | block-wise transfer functions or a high-dynamic-range radiance map, as in Szeliski's tutorial | blending alone leaves a visible difference | large panning with exposure changes and scene motion, which the tutorial calls challenging |
| Insert a region into a fixed image | [Poisson image editing](/atlas/poisson-image-editing) | the destination stays unchanged | the colours of the insert shift |

The rows are starting points, read from the stated scope of each method. They are not a ranking, and the sources contain no benchmark that covers all of them.

# Mathematical Description

## Motion models

The 2D transforms form a nested hierarchy. Each model preserves the property of its row and of the rows below it.

| Model | Parameters | Preserves |
|---|---|---|
| translation | 2 | orientation |
| rigid | 3 | lengths |
| similarity | 4 | angles |
| affine | 6 | parallelism |
| projective (homography) | 8 | straight lines |

A camera that only turns gives a homography with fewer free parameters. Let $\mathbf R_i$ map the common frame to camera $i$. Take pixel coordinates from the principal point, and $\mathbf K_i = \mathrm{diag}(f_i, f_i, 1)$.

:::definition[Rotational homography]
The map from image $j$ to image $i$.

$$
\mathbf H_{ij} = \mathbf K_i\, \mathbf R_i \mathbf R_j^{\top}\, \mathbf K_j^{-1}
$$
:::

A pair then has 3 parameters for a known focal length, 4 for a common unknown one and 5 for two unknown ones. Szeliski's tutorial calls this form intrinsically more stable than an 8-parameter homography, and the method of choice for large-scale stitching. A first focal length can be read from a fitted homography; see [Shum–Szeliski mosaics](/atlas/shum-szeliski-panoramic-mosaics).

A restricted variant warps every image to a cylinder first and then aligns by translation. According to the tutorial, it works only with a level camera or a known tilt angle.

## Aligning a pair

**From pixels.** Direct alignment minimises a difference of intensities over the overlap. With a template $I_0$, a second image $I_1$ and a warp $W(x; p)$, the basic criterion is the sum of squared differences.

$$
E(p) = \sum_i \big( I_1(W(x_i; p)) - I_0(x_i) \big)^2
$$

Exposure differences enter as a gain and a bias, or through normalised cross-correlation. The minimum is found by Gauss–Newton steps, coarse to fine on an [image pyramid](/atlas/image-pyramid). See [Lucas–Kanade](/atlas/lucas-kanade) and [inverse compositional alignment](/atlas/inverse-compositional-alignment).

**From features.** Keypoints such as [SIFT](/atlas/sift) are detected, described and matched. [RANSAC](/atlas/ransac) finds the matches that agree with one model, and the model is refitted to them by least squares. The tutorial gives 1 to 3 pixels as a frequent inlier tolerance.

**Which one.** The tutorial's judgement is that direct alignment usually works for sequential video frames. For partly overlapping photographs it "fails too often to be useful", because its range of convergence is limited. Features cover changes of scale and orientation, and they can also find which images overlap. A patch-based direct refinement after feature alignment remains useful. Outliers from parallax and moving objects still have to be handled in that step.

## Finding which images belong together

An unordered set can hold several panoramas and unrelated images. [Brown–Lowe stitching](/atlas/brown-lowe-panorama-stitching) matches SIFT features, fits a homography with RANSAC to each candidate pair and tests the inlier count. With $n_i$ inliers and $n_f$ features in the area of overlap, the pair is accepted if

$$
n_i > 8.0 + 0.3\, n_f .
$$

The connected components of the accepted pairs are the panoramas. The tutorial names repeated structure, such as rows of windows, as a source of false matches, and reports no general solution.

## Global alignment

The stages up to here work on pairs. Chaining pairwise results accumulates error. Gap closing registers the first image again after the last and spreads the remaining gap over the sequence. It works only for a panorama that turns in one direction. The tutorial calls a joint least-squares fit over all images a better alternative; see [bundle adjustment](/atlas/bundle-adjustment). Two forms for rotating cameras follow. Both sum over matched features $k$ of overlapping image pairs $(i,j)$.

:::definition[Image-plane error]
$u_i^k$ is the position of feature $k$ in image $i$, and $u_j^k$ its match in image $j$; the sum takes both orders of a pair. $\pi$ divides by the third coordinate, and $\rho$ is a robust cost. [Brown and Lowe](/atlas/brown-lowe-panorama-stitching) use the Huber function.

$$
E_{\mathrm{img}} = \sum_{(i,j)} \sum_k \rho\Big( \big\| u_i^k - \pi\big(\mathbf H_{ij}\, \tilde u_j^k\big) \big\| \Big)
$$
:::

:::definition[Ray error]
$r_i^k$ is the unit vector along $\mathbf R_i^{\top}\mathbf K_i^{-1}\tilde u_i^k$, the ray of the pixel in the common frame. [Shum and Szeliski](/atlas/shum-szeliski-panoramic-mosaics) use this form.

$$
E_{\mathrm{ray}} = \sum_{(i,j)} \sum_k \big\| r_i^k - r_j^k \big\|^2
$$
:::

Forms with an unknown 3D point per feature also exist.

Rotating all cameras together changes neither error, so one rotation is fixed or damping is used. The common frame is then chosen. For a level panorama, as in [Brown–Lowe stitching](/atlas/brown-lowe-panorama-stitching), the up direction $u$ is the eigenvector of the smallest eigenvalue of $\sum_i X_i X_i^{\top}$, where $X_i$ is the first row of $\mathbf R_i$, the horizontal axis of camera $i$. This assumes that the camera was usually held with a level horizontal edge.

## Spatially varying warps

When parallax remains, one transform per pair is not enough. The [spatially varying warps](/atlas/spatially-varying-image-stitching) let the transform change across the image: two blended homographies, a smooth affine field, a grid of homographies or a spline. That page compares them. Two separate questions are involved. One is the alignment inside the overlap. The other is the shape of the parts outside it, where a homography stretches the image and no correspondences exist.

## Compositing surface

A flat surface keeps straight lines straight. The tutorial states that a flat view starts to look severely distorted beyond a field of view of about 90 degrees, and that a cylinder or sphere is the usual choice for larger panoramas. The stretch at the edge of a flat view, per unit of viewing angle and relative to the image centre, follows from the projection: $1/\cos^2\theta$ along the radius and $1/\cos\theta$ across it, for a half field of view $\theta$ (derived). These are 1.33 and 1.15 for a field of 60 degrees, 2 and 1.41 for 90 degrees, and 4 and 2 for 120 degrees.

For a level camera and a scale $s$, a pixel $(x, y)$ with focal length $f$ maps to the cylinder as follows.

$$
x' = s \arctan\frac{x}{f}, \qquad y' = s\, \frac{y}{\sqrt{x^2 + f^2}}
$$

On the sphere, $x'$ is the same and $y'$ becomes an angle.

$$
y' = s \arctan\frac{y}{\sqrt{x^2 + f^2}}
$$

A rotated camera rotates the ray $(x, y, f)$ first. The surface is chosen from the field of view of the whole result, not pair by pair.

## Seams

Averaging all images that cover a pixel "usually does not work very well", in the tutorial's words: misalignment blurs and moving objects leave ghosts. The alternative takes each pixel from one image, and places the boundaries where the images agree. A labelling $l(x)$ names the source of each pixel.

:::definition[Seam energy]
$D$ is the cost of taking pixel $x$ from an image, large where that image has no data. $\mathcal N$ holds the 4-neighbour pairs, and $\tilde I_k$ is warped image $k$.

$$
E(l) = \sum_x D_{l(x)}(x) + \sum_{(x,y) \in \mathcal N} S_{l(x), l(y)}(x, y)
$$

$$
S_{a,b}(x,y) = \big\|\tilde I_a(x) - \tilde I_b(x)\big\| + \big\|\tilde I_a(y) - \tilde I_b(y)\big\|
$$
:::

For a single pair, dynamic programming finds a seam from one end of the overlap to the other. It does not extend readily to many images. For several images the energy is minimised approximately; Agarwala et al., as the tutorial reports, cycle [alpha-expansion moves](/atlas/alpha-expansion-graph-cuts) of graph cuts.

The cost $S$ satisfies the triangle inequality, which an expansion move needs. A squared colour difference does not. With two images, one minimum cut gives the exact minimum. With three or more, the expansion result has a bound of $2c$ times the minimum, where $c$ is the largest ratio of the highest to the lowest seam cost at one pixel pair. Where two images agree at a pixel pair and a third one differs, the lowest cost is zero, so $c$ has no finite value and the bound gives no guarantee (derived).

[Graphcut Textures](/atlas/graphcut-textures) uses the same pairwise cost for patches and keeps the earlier seams in the graph. It is a texture synthesis method and registers nothing. [Parallax-tolerant stitching](/atlas/parallax-tolerant-stitching) turns the seam into a criterion for alignment: it chooses the homography by the cost of the seam that the homography admits.

## Exposure and blending

**Gains.** [Brown–Lowe stitching](/atlas/brown-lowe-panorama-stitching) solves for one gain per image from the mean intensities in the overlaps, with a prior that keeps the gains near 1.

**Feathering.** The weight $w_k$ in the composite is the distance to the nearest invalid pixel. It smooths exposure steps. One transition width has to serve all frequencies, so a narrow one leaves a visible step and a wide one doubles misaligned detail.

**Multi-band.** [Multiband blending](/atlas/multiband-blending) splits the images into octave bands and gives each band a transition width proportional to its wavelengths. $L_l$ is the Laplacian pyramid level of an image, and $g^R_l$ the Gaussian pyramid level of the mask of image $A$.

$$
L^S_l = g^R_l\, L^A_l + (1 - g^R_l)\, L^B_l
$$

**Gradient domain.** [Poisson image editing](/atlas/poisson-image-editing) keeps a fixed destination $f^*$ and finds values $f$ inside a region $\Omega$ whose gradients follow a field $\mathbf v$ taken from a source.

$$
\min_f \int_\Omega \|\nabla f - \mathbf v\|^2 \quad \text{with} \quad f = f^* \text{ on } \partial\Omega
$$

A variant for many sources, reported by the tutorial from Agarwala et al., takes the gradients of the selected image at every pixel and fixes no destination. Its solution is defined up to a constant. Large gradients copied close to a seam can produce a double edge there.

Blending hides differences that remain after alignment. It does not align anything. The choice between the last two is discussed under [when to choose multiband blending over Poisson image editing](/atlas/multiband-blending#when-to-choose-multiband-blending-over-poisson-image-editing).

## Measuring quality

Several papers report no error at all.

| Source | Accuracy or quality measure | Basis |
|---|---|---|
| Shum and Szeliski (1997) | none | pictures |
| Brown and Lowe (2007) | none | pictures |
| Burt and Adelson (1983), Pérez et al. (2003), Kwatra et al. (2003) | none | pictures |
| Boykov et al. (2001) | disparity errors and energies | stereo, not stitching |
| Szeliski's tutorial (2006) | none of its own | not applicable |
| Gao et al. (2011) | none | pictures |
| Lin et al., smoothly varying affine (2011) | mean error 1.92 and 4.57 pixels | two synthetic scenes of 500 × 500 pixels |
| Zaragoza et al., APAP (2013) | root mean square error in pixels, five image pairs | at keypoint matches, split at random into training and test sets, 20 repetitions |
| Chang et al., half-projective (2014) | none | pictures |
| Zhang and Liu (2014) | none for the result; only corner distances between the chosen and the best-fitting homography | pictures |
| Lin et al., AANAP (2015) | none | pictures |
| Nie et al., UDIS++ (2023) | PSNR and SSIM of the warp with average fusion; a user study | UDIS-D, 1106 test pairs, the authors' own data set; the paper states no region |

The values of different rows cannot be compared, and no ranking of the methods follows from them. An error at matched keypoints does not measure places without matches, including everything outside the overlap (derived). The official UDIS++ script scores the whole reference frame, with zeros outside the overlap; see [UDIS++](/atlas/udis-plus-plus).

## Measuring in a stitched image

Whether lengths or angles can be read from a stitch depends on the geometry. The statements in this section are derived.

**Rotation only.** With a fixed centre of projection, no distortion and correct focal lengths, principal points and rotations, the composite is a record of ray directions from that centre. It supports angles between rays. It holds no depth, so a length in the scene needs the distance to the surface from elsewhere. On the sphere, $x'/s$ is the azimuth and $y'/s$ the elevation. On the cylinder, $y'/s$ is the tangent of the elevation. A pixel distance on either surface is not in general an angle.

**A plane.** Images of one plane, free of distortion and aligned by homographies and drawn on a flat surface, give a composite that is itself related to the plane by a homography. Four or more points with known plane coordinates, no three on a line, rectify it, and lengths in the plane can then be measured. The alignment residual belongs to the uncertainty. It should be checked at points that did not enter the fit, in the region where the measurement is made.

**Parallax.** Off the plane, or with a moving centre and a 3D scene, there is an offset that no homography removes.

:::definition[Offset against a reference plane]
Two pinhole cameras with focal length $f$ in pixels have the same orientation, and their centres are a distance $b$ apart, parallel to the image plane. $Z$ is measured along the optical axis. The homography of a fronto-parallel plane at depth $Z_0$ misplaces a point at depth $Z$ in the second image, in pixels, by

$$
\Delta = f\, b\, \Big| \frac{1}{Z} - \frac{1}{Z_0} \Big| .
$$
:::

For $f = 2000$ px, $b = 50$ mm and $Z_0 = 1$ m, a point 10 mm in front of the plane is misplaced by 1.0 px. A camera that turns about an axis at a distance $d$ from its centre of projection moves that centre by $2d\sin(\theta/2)$ for an angle $\theta$. For $d = 100$ mm and $\theta = 30$ degrees this is 52 mm.

A seam or a local warp hides such a misalignment. It does not recover the geometry.

- **Seam.** The two sides keep their own geometry. A distance measured across the seam carries the offset between the images there. A seam is placed where pixel values agree, which includes areas without texture, where an offset cannot be seen.
- **Blend band.** Two displaced copies are averaged. An edge becomes a mixture of two edges, and a subpixel locator returns a position that depends on the weights. The band can be wide. For the straight-seam rule of [multiband blending](/atlas/multiband-blending#width-per-level) on images of side $2^n + 1$, the weight of level $l$ lies strictly between 0 and 1 on $2^{l+2} - 3$ pixels of each row, for $1 \le l \le n-2$ and a kernel parameter $0 \le a < \tfrac12$. That is 125 pixels at level 5, with level 0 the finest. With a mask pyramid the band is wider.
- **Local warp.** APAP, a mesh or a spline moves image content until matched points agree. The result is not the image of one camera, and one rectifying homography no longer applies to it. Between matches, the shape is set by the weights or the regulariser of the method.
- **Shape correction.** Half-projective warps and AANAP change the shape towards a similarity for the sake of appearance. Lengths there follow that choice.
- **Intensities.** Gains, blending and gradient-domain solutions change pixel values. A composite is then not a radiometric record.

The safe procedure is to locate features in the source images and to map their coordinates into the common frame with the fitted model. A label map records which image each composite pixel came from. A mosaic for measurement keeps one source per pixel and reports the residual of the alignment.

# Numerical Concerns

- **Coordinates.** The rotational form needs the origin at the principal point. The tutorial scales the longer image side to $[-1, 1]$. Tolerances quoted in pixels, such as 1 to 3 pixels, then have to be converted. Linear homography estimation needs [DLT normalisation](/atlas/dlt-normalisation).
- **Focal length bias.** The ray error tends to zero as all focal lengths grow and the rotations shrink (derived). With noisy matches the wanted solution is then only a local minimum. The tutorial multiplies each residual by $\sqrt{f_i f_j}$.
- **Gauge.** A common rotation leaves the normal matrix with a three-dimensional null space.
- **Overlap size.** With a large search range, a plain sum of squared differences can favour small overlaps. Dividing by the overlap area counteracts the bias.
- **Textureless areas.** Direct alignment has an ill-conditioned normal matrix where gradients point one way or vanish.
- **Invalid pixels.** Warped images have undefined areas. Error sums, blurs and pyramids have to mask or fill them, or the border enters the result.
- **Surfaces.** A full turn wraps around, and spherical coordinates are singular at the poles.
- **Resampling.** Downsampling needs prefiltering. Composing the maps and resampling each source once avoids repeated smoothing.
- **Value range.** Gradient-domain solutions can leave the intensity range of the inputs.

# Where it appears

- [Shum–Szeliski mosaics](/atlas/shum-szeliski-panoramic-mosaics): rotation and focal length per image, direct alignment, a joint ray adjustment and deghosting.
- [Brown–Lowe stitching](/atlas/brown-lowe-panorama-stitching): feature matching, recognition of panoramas, robust joint adjustment, straightening, gains and multi-band blending.
- [Spatially varying image stitching](/atlas/spatially-varying-image-stitching): the warps for parallax, with [Gao dual homography](/atlas/gao-dual-homography-stitching), [Lin smoothly varying affine](/atlas/lin-sva-stitching) and [APAP](/atlas/apap-image-stitching).
- [Half-projective warps](/atlas/half-projective-warps) and [AANAP](/atlas/aanap-image-stitching): shape outside the overlap.
- [Parallax-tolerant stitching](/atlas/parallax-tolerant-stitching) and [UDIS++](/atlas/udis-plus-plus): alignment and composition of two images with large parallax.
- [Graphcut Textures](/atlas/graphcut-textures) and [alpha-expansion](/atlas/alpha-expansion-graph-cuts): the minimum cuts behind seams.
- [Multiband blending](/atlas/multiband-blending) and [Poisson image editing](/atlas/poisson-image-editing): the transition between images.

# References

1. R. Szeliski. *Image Alignment and Stitching: A Tutorial.* Microsoft Research Technical Report MSR-TR-2004-92, 2006. [PDF](https://people.cs.umass.edu/~elm/Teaching/Docs/Image%20Align%20Szel.pdf)
2. H.-Y. Shum, R. Szeliski. *Panoramic Image Mosaics.* Microsoft Research Technical Report MSR-TR-97-23, 1997. [PDF](https://pages.cs.wisc.edu/~dyer/cs766/readings/shum97.pdf)
3. M. Brown, D. G. Lowe. *Automatic Panoramic Image Stitching using Invariant Features.* International Journal of Computer Vision, 2007. [DOI](https://doi.org/10.1007/s11263-006-0002-3)
4. P. J. Burt, E. H. Adelson. *A Multiresolution Spline With Application to Image Mosaics.* ACM Transactions on Graphics, 1983. [DOI](https://doi.org/10.1145/245.247)
5. P. Pérez, M. Gangnet, A. Blake. *Poisson Image Editing.* ACM SIGGRAPH, 2003. [DOI](https://doi.org/10.1145/882262.882269)
6. V. Kwatra, A. Schödl, I. Essa, G. Turk, A. Bobick. *Graphcut Textures: Image and Video Synthesis Using Graph Cuts.* ACM SIGGRAPH, 2003. [DOI](https://doi.org/10.1145/882262.882264)
7. Y. Boykov, O. Veksler, R. Zabih. *Fast Approximate Energy Minimization via Graph Cuts.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 2001. [DOI](https://doi.org/10.1109/34.969114)
8. J. Gao, S. J. Kim, M. S. Brown. *Constructing Image Panoramas Using Dual-Homography Warping.* IEEE CVPR, 2011. [DOI](https://doi.org/10.1109/cvpr.2011.5995433)
9. W.-Y. Lin, S. Liu, Y. Matsushita, T.-T. Ng, L.-F. Cheong. *Smoothly Varying Affine Stitching.* IEEE CVPR, 2011. [DOI](https://doi.org/10.1109/cvpr.2011.5995314)
10. J. Zaragoza, T.-J. Chin, M. S. Brown, D. Suter. *As-Projective-As-Possible Image Stitching with Moving DLT.* IEEE CVPR, 2013. [DOI](https://doi.org/10.1109/cvpr.2013.303)
11. C.-H. Chang, Y. Sato, Y.-Y. Chuang. *Shape-Preserving Half-Projective Warps for Image Stitching.* IEEE CVPR, 2014. [DOI](https://doi.org/10.1109/cvpr.2014.422)
12. F. Zhang, F. Liu. *Parallax-tolerant Image Stitching.* IEEE CVPR, 2014. [DOI](https://doi.org/10.1109/cvpr.2014.423)
13. C.-C. Lin, S. U. Pankanti, K. Natesan Ramamurthy, A. Y. Aravkin. *Adaptive As-Natural-As-Possible Image Stitching.* IEEE CVPR, 2015. [DOI](https://doi.org/10.1109/cvpr.2015.7298719)
14. L. Nie, C. Lin, K. Liao, S. Liu, Y. Zhao. *Parallax-Tolerant Unsupervised Deep Image Stitching.* IEEE/CVF ICCV, 2023. [arXiv 2302.08207](https://arxiv.org/abs/2302.08207)
