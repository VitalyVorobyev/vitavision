---
title: "Homography"
date: 2026-04-30
summary: "An invertible projective transformation of the plane, represented by a 3×3 matrix defined up to a non-zero scalar, mapping points between two images of a planar surface or capturing a pure camera rotation."
tags: ["two-view-geometry"]
author: "Vitaly Vorobyev"
domain: geometry
difficulty: intermediate
prerequisites: [ransac, svd-null-space]
sources:
  references:
    - hartley1997-eight-point
    - zhang2000-flexible
    - hartley1999-projective-rectification
    - loop1999-rectifying-homographies
    - fusiello2000-compact-rectification
    - zaragoza2013-apap
---

# Definition

A homography is an invertible map between two projective planes $\mathbb{P}^2$. In the context of image formation, a homography maps every point in one image of a planar scene to the corresponding point in another image of the same scene, under the projective camera model. It is the unique map that is consistent with perspective projection from two camera centers onto a common world plane.

A homography is represented by a non-singular $3 \times 3$ matrix $H$ acting on homogeneous coordinates: if $\mathbf{x} = (x, y, 1)^T$ is a point in image 1, its image in image 2 is

$$
\mathbf{x}' \sim H\,\mathbf{x},
$$

where $\sim$ denotes equality up to a non-zero scalar (projective equivalence). Because $\lambda H$ and $H$ represent the same map for any $\lambda \neq 0$, a homography has $9 - 1 = 8$ degrees of freedom.

# Mathematical Description

## Projective geometry of the homography

A homography maps:
- **Points** $\mathbf{x} \mapsto H\mathbf{x}$ (projective equivalence).
- **Lines** $\mathbf{l} \mapsto H^{-T}\mathbf{l}$ (covariant under the dual transformation).
- **Conics** $C \mapsto H^{-T}CH^{-1}$.

Homographies preserve **collinearity** (points on a line map to points on a line) and the **cross-ratio** of four collinear points. They do not in general preserve angles, distances, or parallelism.

## Special cases

:::definition[Affine homography]
Last row is $(0, 0, 1)$; the map is an affinity. Has 6 degrees of freedom.

$$
H_A = \begin{bmatrix} a_{11} & a_{12} & t_x \\ a_{21} & a_{22} & t_y \\ 0 & 0 & 1 \end{bmatrix}.
$$
:::

:::definition[Similarity homography]
Affinity with $A = s R(\theta)$ for rotation $R(\theta)$ and scale $s > 0$. Has 4 degrees of freedom: $s$, $\theta$, $t_x$, $t_y$.
:::

:::definition[Euclidean homography]
$s = 1$; the map is a rigid transform (rotation + translation). Has 3 degrees of freedom.
:::

The hierarchy is: projective $\supset$ affinity $\supset$ similarity $\supset$ Euclidean.

## Physical correspondences

A homography arises in three distinct physical situations:

1. **Planar scene**: two cameras view the same planar surface; the projection onto each image is a homography of the plane.
2. **Pure rotation**: a camera rotates about its optical center with no translation; all depth levels map consistently, giving a homography $H = K' R K^{-1}$ between the two image planes (with $K$, $K'$ the intrinsic matrices of the two views and $R$ the relative rotation).
3. **Projective texture-mapping**: the mapping from a planar textured surface (or each planar facet) to a rendered image is a homography of that plane.

## Applying a homography: warping and resampling

Producing a warped output image from $H$ and a source image can proceed in two directions. **Forward mapping** iterates over source pixels and pushes each through $H$ to a destination location; because those locations are generally non-integer and do not cover every destination pixel, forward mapping leaves holes. **Inverse mapping** iterates over destination pixels instead: for each destination pixel $\mathbf{x}'$, apply $H^{-1}$ to find the source location $\mathbf{x} = H^{-1}\mathbf{x}'$ and sample the source there. This guarantees full coverage of the destination and is the standard approach. Because $H^{-1}\mathbf{x}'$ almost never lands on an integer source coordinate, the sample is typically taken by bilinear interpolation over the four surrounding source pixels.

The output bounding box is usually computed by mapping the four corners of the source image through $H$ and taking the axis-aligned rectangle enclosing the four dehomogenized corner locations. This shortcut is valid **only** when $H$ is quasi-affine over the whole source rectangle — that is, when the line $\bar{\mathbf{h}}_3^\top \mathbf{x} = 0$ (where $\bar{\mathbf{h}}_3^\top$ is the third row of $H$), the preimage of the line at infinity, does not cross it. Otherwise all four corners can map to finite locations while interior points diverge, and the corner rule silently returns a finite canvas that omits an unbounded part of the warp. Check the sign of $\bar{\mathbf{h}}_3^\top \mathbf{x}$ at the four corners first: if it is not constant, the zero line crosses the rectangle and the source region must be clipped against it before any bounding box is meaningful.

**Unbounded output near the line at infinity.** When a source point maps to a destination point whose homogeneous third coordinate approaches zero, the dehomogenized destination coordinate diverges. This is exactly the effect to control whenever a homography is used to warp an image, for example in [stereo rectification](/atlas/stereo-rectification).

## Estimation: DLT and normalized DLT

Given $n \geq 4$ point correspondences $\{(\mathbf{x}_i, \mathbf{x}'_i)\}$, each correspondence yields two linear constraints on the $9$-vector $\mathbf{h} = (h_{11}, h_{12}, h_{13}, h_{21}, \dots, h_{33})^T$ (row-major stacking of $H$):

$$
\begin{bmatrix}
-x_i & -y_i & -1 & 0 & 0 & 0 & x'_i x_i & x'_i y_i & x'_i \\
0 & 0 & 0 & -x_i & -y_i & -1 & y'_i x_i & y'_i y_i & y'_i
\end{bmatrix}
\mathbf{h} = \mathbf{0}.
$$

Stacking $n$ correspondences gives the $2n \times 9$ design matrix $A$; the solution is the right singular vector of $A$ corresponding to the smallest singular value (Direct Linear Transform, DLT). The Hartley normalization conditions the design matrix before DLT: translate each point set to zero mean and scale isotropically so the mean distance from the origin is $\sqrt{2}$, reducing the condition number of $A$ by orders of magnitude.

A homography can also be constructed without point correspondences: for a scene with a dominant flat ground plane, [geometric bird's-eye-view rectification](/atlas/geometric-bev) builds the rectifying $H$ in closed form from a CNN-regressed vertical vanishing point and horizon line, assuming square pixels and a principal point at the image centre; the ground-plane geometry is metric only up to an overall scale.

## Decomposition for calibration

When the camera intrinsic matrix $K$ is known, a homography between a world plane and the image can be decomposed into extrinsic parameters. Write $H = \lambda K [r_1 \; r_2 \; t]$ where $r_1$, $r_2$ are the first two columns of the rotation matrix $R$ and $t$ is the translation. From the columns $h_1 = \lambda K r_1$ and $h_2 = \lambda K r_2$:

$$
r_1 = \lambda K^{-1} h_1, \quad r_2 = \lambda K^{-1} h_2, \quad r_3 = r_1 \times r_2, \quad t = \lambda K^{-1} h_3,
$$

with $\lambda = 1/\|K^{-1} h_1\|$ (Zhang Sect. 3.1; this $\lambda$ is the reciprocal of the scale in $H = \lambda K [r_1 \; r_2 \; t]$). With noisy data the matrix $[r_1\; r_2\; r_3]$ is not exactly a rotation; it is replaced by the nearest rotation matrix (Zhang Appendix C). This decomposition is the core of Zhang's planar calibration method: observing the same planar target from $n$ views yields $n$ homographies, and the constraints $r_1^T r_2 = 0$ and $\|r_1\| = \|r_2\| = 1$ give two linear equations per homography in the entries of $K^{-T}K^{-1}$. At least three views are needed in general (two if zero skew is assumed), and the plane orientation must change between views: parallel planes, including pure translation, add no constraints (Zhang Sect. 4).

# Numerical Concerns

**Data normalization (Hartley normalization) is mandatory.** Without normalizing the coordinate systems of both point sets before DLT, the design matrix is badly conditioned, leading to large numerical errors in the recovered $H$. Hartley measured the condition number of the linear system dropping by about $10^8$ with normalization (in the fundamental-matrix case). The normalized DLT applies the similarity transforms $T$ and $T'$ and recovers $H = T'^{-1} \hat{H} T$.

**Minimal configuration and degeneracy.** Four point correspondences are the minimum for DLT; fewer than four yield an underdetermined system. A 4-point sample is degenerate if three of its points are collinear; in general $H$ is determined only if the set contains four points with no three collinear. RANSAC sampling should avoid or detect collinear triplets.

**Gauge fixing for nonlinear refinement.** $H$ is defined only up to scale; fixing $\|H\|_F = 1$ or $H_{33} = 1$ removes the scale ambiguity. The first normalization is better behaved for iterative nonlinear least squares because it avoids the singularity when $H_{33} \to 0$ (which occurs when the coordinate origin maps near the line at infinity). As an implementation convention (not from a cited source), LM refinement can parameterize $H$ as a unit-norm 9-vector with the scale fixed at initialization.

**Transfer error metric.** The algebraic error $\|A\mathbf{h}\|^2$ is minimized by DLT but does not correspond to a geometric distance. When one point set is exact (e.g. a calibration target), the geometrically meaningful cost for nonlinear refinement is the one-image error $\sum_i d(\mathbf{x}'_i, H\mathbf{x}_i)^2$ (Zhang, Appendix A); the symmetric transfer error $\sum_i (d(\mathbf{x}_i, H^{-1}\mathbf{x}'_i)^2 + d(\mathbf{x}'_i, H\mathbf{x}_i)^2)$ is an option when both sets are noisy. Zhang Sect. 3.2 refines all intrinsic and extrinsic parameters jointly by reprojection error.

**RANSAC sample size.** A minimal sample of 4 correspondences determines $H$ uniquely (generically). RANSAC draws 4-point minimal samples and fits DLT to each; the inlier threshold is typically (a common practice value, not from a cited source) 1–3 pixels in transfer error. The number of RANSAC iterations required for 99% success probability with 50% inliers is approximately $1 - (1 - 0.5^4)^N \geq 0.99$, giving $N \geq 72$.

# Where it appears

The homography is the geometric primitive underlying planar calibration, marker board detection, and image stitching. Every time a calibration target is a flat object, the mapping from its surface to the image is a homography — exactly for a distortion-free pinhole camera; real lenses add radial distortion, which must be modelled or removed first (Zhang Sect. 3.3).

- **zhang-planar-calibration** — estimates one homography per view of a planar calibration target; stacks the two linear constraints per view to solve for the intrinsic matrix $K$; decomposes each homography into the extrinsic rotation and translation for that view.
- **apap-image-stitching** — the global DLT homography between two images is the baseline warp; APAP replaces it with a spatially-varying field of per-cell (or per-pixel) homographies estimated by Moving DLT, each weighted by proximity to matched feature points.
- **stereo-rectification** — the rectification survey; most of its surveyed methods represent the rectifying map as a homography (or homography pair), fixed by different optimization criteria.
- **hartley-projective-rectification** — computes a rectifying homography pair from the fundamental matrix and the point matches, without camera matrices, fixed by linear least-squares disparity minimization.
- **loop-zhang-rectification** — computes a rectifying homography pair factored as projective × similarity × shear, chosen to minimize rectification distortion.
- **fusiello-compact-rectification** — derives a per-image rectifying homography from calibrated projection matrices sharing a common orientation, yielding a Euclidean rectification.

# References

1. R. Hartley, A. Zisserman. *Multiple View Geometry in Computer Vision.* 2nd ed. Cambridge University Press, 2004.
2. R. Hartley. "In Defense of the Eight-Point Algorithm." *IEEE TPAMI* 19(6), 1997. Establishes the Hartley normalization procedure as essential for numerically stable DLT.
3. Z. Zhang. "A Flexible New Technique for Camera Calibration." *IEEE TPAMI* 22(11), 2000. §§2–3 derive the two linear constraints per homography on the image of the absolute conic.
4. O. Faugeras. *Three-Dimensional Computer Vision.* MIT Press, 1993.
5. R. Hartley. "Theory and Practice of Projective Rectification." *International Journal of Computer Vision* 35(2), 1999. §6.2 resamples by inverse mapping with interpolation.
6. C. Loop, Z. Zhang. "Computing Rectifying Homographies for Stereo Vision." *IEEE CVPR*, 1999.
7. A. Fusiello, E. Trucco, A. Verri. "A Compact Algorithm for Rectification of Stereo Pairs." *Machine Vision and Applications* 12(1), 2000.
8. J. Zaragoza, T.-J. Chin, M. S. Brown, D. Suter. "As-Projective-As-Possible Image Stitching with Moving DLT." *IEEE CVPR*, 2013.
