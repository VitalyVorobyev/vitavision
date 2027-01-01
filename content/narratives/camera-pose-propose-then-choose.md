---
title: 'Camera Pose: Solvers Propose, Tests Choose'
summary: 'A camera pose from point correspondences often arrives as several candidates: small solvers feed robust estimation, a test picks among their answers, and refinement starts from the pick.'
tagline: 'Up to four poses, up to ten essential matrices, two minima on a plane: a test has to choose'
tags:
  - geometry
  - pose-estimation
  - classical
date: '2026-12-26'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: robust
    label: Robust estimation
  - id: minimal
    label: Three known points
  - id: many
    label: More points and planes
  - id: two-view
    label: Two views
  - id: refine
    label: Points and refinement
nodes:
  - id: fischler-bolles-ransac
    page: fischler-bolles-ransac
    area: robust
    role: origin
    takeaway: 'Fits a model to a random minimal sample, counts the data that agree and keeps the largest set. The expected number of draws needed for a clean one is w^-s, for inlier ratio w and sample size s.'
    remark: 'Its founding application is camera pose from aerial-image landmark correspondences.'
  - id: kneip-p3p
    page: kneip-p3p
    area: minimal
    role: milestone
    takeaway: 'Three 2D-3D correspondences and known intrinsics give up to four poses from a quartic in cos θ, computed without first recovering the point distances. A fourth correspondence selects one.'
  - id: lambda-twist-p3p
    page: lambda-twist-p3p
    area: minimal
    role: milestone
    takeaway: 'Keeps the three ray distances as unknowns and needs one real root of a cubic instead of a quartic. Infeasible candidates are discarded before they are fully computed.'
    remark: 'Its failure and timing figures against Kneip come from its authors'' own benchmark on noise-free synthetic samples.'
  - id: epnp
    page: epnp
    area: many
    role: milestone
    takeaway: 'Non-iterative O(n) pose from n ≥ 4 correspondences through four virtual control points (three for a plane). It is a model fitter and does not handle outliers itself.'
  - id: lu-orthogonal-iteration
    page: lu-orthogonal-iteration
    area: many
    role: milestone
    takeaway: 'Iterates an object-space error with an SVD rotation update. It converges to a fixed point from any admissible start, and a fixed point need not be the true pose.'
  - id: schweighofer-pinz-planar-pose
    page: schweighofer-pinz-planar-pose
    area: many
    role: correction
    takeaway: 'On a planar target, takes the pose of an iterative solver, finds the other local minimum from a one-angle quartic, refines both and keeps the lower error.'
    remark: 'The bound of two minima is numerical evidence, not a proof; the experiments are synthetic.'
  - id: epipolar-geometry
    page: epipolar-geometry
    area: two-view
    role: bridge
    takeaway: 'Two views of a scene constrain each match to an epipolar line. With known intrinsics the constraint carries rotation and the direction of translation, five degrees of freedom.'
  - id: fundamental-matrix-eight-point
    page: fundamental-matrix-eight-point
    area: two-view
    role: milestone
    takeaway: 'A normalised linear solve for F from eight or more matches, without intrinsics. It is not a minimal solver.'
  - id: nister-five-point
    page: nister-five-point
    area: two-view
    role: milestone
    takeaway: 'Five calibrated matches give up to ten essential matrices as roots of a degree-10 polynomial. Further matches or a third view select one.'
  - id: hartley-sturm-triangulation
    page: hartley-sturm-triangulation
    area: refine
    role: milestone
    takeaway: 'With the cameras known, corrects one noisy match to the global minimum of squared image distance by checking the roots of a degree-6 polynomial and the value at infinity.'
    remark: 'Two views only; optimal under isotropic Gaussian noise of equal variance, with F far more accurate than the points.'
  - id: bundle-adjustment
    page: bundle-adjustment
    area: refine
    role: milestone
    takeaway: 'Joint refinement of cameras, and points when they are unknown, on reprojection error. Levenberg-Marquardt converges only to a local minimum, so the start matters.'
  - id: colmap
    page: colmap
    area: refine
    role: milestone
    takeaway: 'Incremental structure-from-motion: each new image is registered by PnP with RANSAC, points are triangulated inside RANSAC, and bundle adjustment alternates with re-triangulation and filtering.'
  - id: q-choose
    question: 'When noise gives a wrong pose the lower error on a planar target, what is left to choose with?'
    area: many
    role: question
edges:
  - from: fischler-bolles-ransac
    to: kneip-p3p
    type: bridge
    label: samples of three
  - from: fischler-bolles-ransac
    to: epnp
    type: bridge
    label: samples of seven
  - from: fischler-bolles-ransac
    to: nister-five-point
    type: bridge
    label: samples of five
  - from: kneip-p3p
    to: lambda-twist-p3p
    type: contrast
    label: quartic vs cubic
  - from: kneip-p3p
    to: epnp
    type: bridge
    label: PnP on inliers
  - from: lu-orthogonal-iteration
    to: epnp
    type: contrast
    label: iterate vs solve
  - from: lu-orthogonal-iteration
    to: schweighofer-pinz-planar-pose
    type: evolution
    label: adds second minimum
  - from: epnp
    to: schweighofer-pinz-planar-pose
    type: bridge
    label: tilted planes
  - from: epipolar-geometry
    to: fundamental-matrix-eight-point
    type: prerequisite
  - from: epipolar-geometry
    to: nister-five-point
    type: prerequisite
  - from: fundamental-matrix-eight-point
    to: nister-five-point
    type: contrast
    label: linear vs minimal
  - from: epipolar-geometry
    to: hartley-sturm-triangulation
    type: prerequisite
  - from: hartley-sturm-triangulation
    to: bundle-adjustment
    type: bridge
    label: cameras move too
  - from: hartley-sturm-triangulation
    to: colmap
    type: contrast
    label: optimal vs linear
  - from: epnp
    to: bundle-adjustment
    type: bridge
    label: seeds refinement
  - from: bundle-adjustment
    to: colmap
    type: prerequisite
    label: local and global
  - from: schweighofer-pinz-planar-pose
    to: q-choose
    type: bridge
    label: open question
lenses:
  - id: overview
    title: Overview
    coords:
      fischler-bolles-ransac:
        - 0
        - 0
      epipolar-geometry:
        - 0
        - 3.5
      fundamental-matrix-eight-point:
        - 1.2
        - 3
      hartley-sturm-triangulation:
        - 1.2
        - 4.9
      lu-orthogonal-iteration:
        - 1.6
        - 1.2
      bundle-adjustment:
        - 2.2
        - 4.3
      nister-five-point:
        - 2.5
        - 3.4
      schweighofer-pinz-planar-pose:
        - 2.8
        - 2.2
      epnp:
        - 3.6
        - 1.2
      kneip-p3p:
        - 3.9
        - 0
      colmap:
        - 4.5
        - 4.9
      lambda-twist-p3p:
        - 5.1
        - 0
      q-choose:
        - 5.1
        - 2.2
  - id: known-points
    title: Known 3-D points
    coords:
      fischler-bolles-ransac:
        - 0
        - 0
      lu-orthogonal-iteration:
        - 1.1
        - 1.2
      schweighofer-pinz-planar-pose:
        - 2.2
        - 2.2
      epnp:
        - 3.1
        - 1.2
      kneip-p3p:
        - 3.5
        - 0
      lambda-twist-p3p:
        - 4.7
        - 0
      q-choose:
        - 4.7
        - 2.2
  - id: two-images
    title: Two images
    coords:
      fischler-bolles-ransac:
        - 0
        - 0
      epipolar-geometry:
        - 0
        - 1.5
      fundamental-matrix-eight-point:
        - 1.2
        - 1
      hartley-sturm-triangulation:
        - 1.2
        - 2.9
      bundle-adjustment:
        - 2.2
        - 2.3
      nister-five-point:
        - 2.5
        - 1.4
      colmap:
        - 3.7
        - 2.9
steps:
  - title: Small samples are clean more often
    anchor: small-samples-are-clean-more-often
    claim: 'RANSAC''s expected number of draws needed for an all-inlier sample is w^-s: at an inlier ratio of 0.2 it is 125 for samples of three and 625 for samples of four.'
    focus:
      - fischler-bolles-ransac
  - title: 'Three points, up to four poses'
    anchor: three-points-up-to-four-poses
    claim: 'Both P3P solvers return up to four poses, so a fourth correspondence is needed to select one. They differ in the algebra: a quartic for Kneip, one real root of a cubic for Lambda Twist.'
    focus:
      - kneip-p3p
      - lambda-twist-p3p
      - fischler-bolles-ransac
  - title: 'All the inliers at once'
    anchor: all-the-inliers-at-once
    claim: 'EPnP solves in closed form and orthogonal iteration descends an error from a starting guess. In EPnP''s synthetic tests the first is far faster, and starting the second from its output removes the reported failures.'
    focus:
      - epnp
      - lu-orthogonal-iteration
  - title: A flat target has two minima
    anchor: a-flat-target-has-two-minima
    claim: 'The error of a planar target often has two local minima. Computing both and keeping the lower one helps: on synthetic data it is right in 83.7 % of cases at 6 pixels of noise, against just above 50 % for iteration alone.'
    focus:
      - schweighofer-pinz-planar-pose
      - lu-orthogonal-iteration
      - epnp
      - q-choose
  - title: Two images and no known points
    anchor: two-images-and-no-known-points
    claim: 'Five calibrated matches allow up to ten essential matrices; the linear eight-point solve needs more matches but no intrinsics. Neither wins for every motion.'
    focus:
      - epipolar-geometry
      - fundamental-matrix-eight-point
      - nister-five-point
      - fischler-bolles-ransac
  - title: From two cameras to points
    anchor: from-two-cameras-to-points
    claim: 'Even with both cameras fixed, the image error of one correspondence can have several local minima. Hartley and Sturm evaluate every candidate instead of searching from a start.'
    focus:
      - nister-five-point
      - hartley-sturm-triangulation
      - epipolar-geometry
  - title: Refinement depends on its start
    anchor: refinement-depends-on-its-start
    claim: 'Bundle adjustment moves cameras and points together on reprojection error, but Levenberg-Marquardt finds only a local minimum: the choices made earlier supply its start.'
    focus:
      - bundle-adjustment
      - colmap
      - q-choose
---

## Small samples are clean more often

Pose solvers are sensitive to mismatched correspondences. [RANSAC](/atlas/fischler-bolles-ransac) draws a minimal random sample, fits a model to it, counts the data that agree within a threshold and keeps the largest such set. Its founding application is already a pose problem: recovering the camera from aerial-image landmark correspondences.

The sample size matters because of the cost of drawing a clean one. With inlier ratio $w$ and sample size $s$, the expected number of trials needed for an all-inlier draw is $w^{-s}$. At $s = 4$, halving $w$ from 0.5 to 0.25 raises it from 16 to 256. At $w = 0.2$ it is 625 for samples of four and 125 for samples of three. The number is an expectation with a standard deviation of about the same size when $w^s$ is small, and Fischler and Bolles suggest two to three times as many trials.

At a fixed inlier ratio, each point taken out of the sample multiplies the expected number of trials by $w$. The question for pose is how few points a solver can work with, and what it returns from so few.

## Three points, up to four poses

With intrinsics known and three non-collinear world points, the minimal problem is perspective-three-point. The [Kneip solver](/atlas/kneip-p3p) builds one intermediate frame in the camera and one in the world, leaving two angles to find, and solves a quartic in the cosine of one of them. It returns the pose directly, without first recovering the distances to the points. The Kneip paper places the solver in the standard chain: P3P inside RANSAC to remove outliers, then PnP on the inliers, then optionally a nonlinear refinement.

[Lambda Twist](/atlas/lambda-twist-p3p) keeps the three distances along the rays as the unknowns. One real root of a cubic reduces two quadratic constraints on them to a pair of planes, so the method never solves a quartic, and it discards geometrically invalid candidates before computing them fully. In its authors' benchmark on $10^7$ noise-free synthetic samples it fails (pose error above $10^{-6}$) 32 times against 5027 for the public Kneip implementation, and takes 278 ns against 1042 ns per sample on one machine, the latter including 40 ns of output filtering that the authors added. No comparison under image noise is reported.

Neither solver settles the pose. Both return up to four, and three points cannot separate them: Kneip's procedure back-projects a fourth point. Once RANSAC has selected the inliers, a different solver can use all of them.

## All the inliers at once

[EPnP](/atlas/epnp) takes $n \geq 4$ correspondences and expresses every world point through four virtual control points, so the unknowns stay at twelve however large $n$ is. It runs in $O(n)$ without iteration, computes four candidate solutions and keeps the one with the smallest reprojection error. It does not reject outliers itself: its authors' real-image experiment wraps it in RANSAC with samples of seven, more than the minimum, and then uses all the inliers.

[Orthogonal iteration](/atlas/lu-orthogonal-iteration) is the iterative alternative. It minimises the distance of each camera-frame point from its line of sight, alternating a closed-form translation with an SVD update of the rotation. The error decreases strictly until a fixed point, and the paper states that a fixed point need not be the true pose. The method returns that one pose and does not look for another.

The head-to-head evidence is EPnP's own synthetic MATLAB study. At $n = 6$, EPnP is about 10 times faster. Without refinement it is less accurate on well-spread points, about 15 % against 6 % mean rotation error at 15 pixels of noise; with a Gauss-Newton step it reaches similar accuracy in about a twentieth of the time. When the points project into a small region at the side of the image, however, the weak-perspective start of orthogonal iteration can be unstable. Started from EPnP's output instead, orthogonal iteration was accurate in every reported case where that start failed. Points on a plane raise a different difficulty.

## A flat target has two minima

The error function of a planar target often has two local minima, also under full perspective, and an iterative solver returns whichever one it reaches. EPnP's closed form does not arbitrate between the two poses on a tilted plane, and neither does its Gauss-Newton step. In EPnP's synthetic test at 30° tilt and 0 to 15 pixels of noise, about 2 to 9 % of orthogonal iteration solutions count as outliers and 15 to 27 % of EPnP solutions, which the authors attribute to this ambiguity.

[Schweighofer and Pinz](/atlas/schweighofer-pinz-planar-pose) look for the other minimum on purpose. They take a first pose from an iterative solver, orthogonal iteration for example, change frames so that the remaining tilt is a single angle, solve a quartic for its stationary points, refine every candidate and keep the lowest object-space error. That there are never more than two minima rests on numerical evidence, not proof.

The last step is a test, and the test can be wrong. It assumes that the correct pose has the lower error. On the authors' synthetic data the correct-pose rate falls from 100 % without noise to 83.7 % at 6 pixels, while iterative solvers without the second search, orthogonal iteration included, stay at just above 50 %. That is far worse than the 2 to 9 % of outliers in EPnP's test, but the two studies draw their poses and count errors differently. All of this assumes that the 3D points are known. Between two images they are not.

## Two images and no known points

[Epipolar geometry](/atlas/epipolar-geometry) is what two views offer instead: each match satisfies one constraint, and with known intrinsics the unknowns are a rotation and the direction of a translation, five degrees of freedom. Scale is not observable.

The [normalised eight-point algorithm](/atlas/fundamental-matrix-eight-point) solves a linear system for the fundamental matrix, which needs no intrinsics, after moving each image's points to zero centroid and rescaling them. It is not a minimal solver. [Nistér's five-point solver](/atlas/nister-five-point) is [minimal](/atlas/minimal-solvers) for the calibrated case: five matches leave a four-dimensional family of matrices, and the essential-matrix constraints reduce it to a polynomial of degree ten. It serves as the hypothesis generator inside RANSAC, and it returns up to ten essential matrices. A positive-depth test removes some, further matches or a third view select one.

Neither wins everywhere. In Nistér's synthetic tests, whose eight-point baseline is the linear method on calibrated coordinates, the five-point solver is far better than the other non-iterative methods for sideways motion, above all on shallow scenes, while the eight-point method is clearly better for forward motion in the over-determined least-squares case of the harder default setting. In the same tests the focal length had to be accurate to within 10 % for calibrated solving to pay off. Coplanar points defeat the estimation of the fundamental matrix but not the five-point solver, although two views of a plane can admit two essential matrices, which positive depth does not always separate.

## From two cameras to points

The five-point solver reports each candidate as a second camera $[R \mid t]$ relative to the first $[I \mid 0]$. With two camera matrices, matched points can be triangulated, but the rays of a noisy match do not in general meet. For its own five points the solver needs only a cheap closed-form triangulation, because their rays do meet; for noisy matches Nistér recommends correcting the points first, and notes that the global least-squares correction requires a sixth-degree polynomial.

[Hartley and Sturm](/atlas/hartley-sturm-triangulation) describe such a method. They move the two image points by the least sum of squared distances that makes them satisfy the epipolar constraint exactly. The search over pairs of epipolar lines has one variable, and its cost can have several local minima, even for a perfect match. So the method does not descend from a start: it evaluates the cost at the real part of every root of a degree-6 polynomial and at infinity, and takes the smallest. As in the planar method, a small set of candidates is compared by error inside the method itself.

The conditions are narrow. There are exactly two views, the result is optimal for isotropic Gaussian noise of equal variance in both images, and the camera geometry is assumed known exactly, or much more accurately than the matched points. When the cameras are uncertain too, they can be adjusted together with the points.

## Refinement depends on its start

[Bundle adjustment](/atlas/bundle-adjustment) refines camera parameters and, when they are unknown, 3D points jointly on reprojection error. Under independent Gaussian image noise of equal variance the least-squares minimiser is the maximum-likelihood estimate. Closed-form pose solutions seed this refinement. The choice of error matters too: orthogonal iteration's object-space error weights far points more heavily, and its paper reports that the bias is noticeable only when the distance to the object is below 3.5 times its depth along the optical axis, where it suggests an unbiased method such as Levenberg-Marquardt may be preferable.

Refinement does not remove the need to choose. The objective is non-convex and Levenberg-Marquardt converges only to a local minimum. Under a plain least-squares cost a single mismatch can also dominate, which is why outliers are dealt with by rejection or by a robust cost.

[COLMAP](/atlas/colmap) shows the stages in one loop. A new image is registered by PnP with RANSAC, and tracks are triangulated by a linear two-view method, not the optimal one, inside another RANSAC. Local bundle adjustment uses a Cauchy loss, and global bundle adjustment alternates with re-triangulation and outlier filtering.

Read together, these stages follow one pattern: solvers propose, and tests choose, by inlier count, an extra correspondence, positive depth or a lower error. Orthogonal iteration on its own has no such test, and the planar method adds one. A test that compares errors has a limit, and a planar target shows it: when noise gives a wrong pose the lower error, what is left to choose with?
