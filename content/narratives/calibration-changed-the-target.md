---
title: Calibration Changed the Target
date: 2026-09-15
summary: How camera calibration became practical by changing the target, from a precision 3-D fixture to a printed plane in free poses, and then by letting the camera model reach past the pinhole.
tagline: The mathematics barely changed. The target did.
tags:
  - calibration
  - classical
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: model
    label: Camera model
  - id: target
    label: Calibration target
  - id: fit
    label: Estimation and refinement
  - id: beyond
    label: Beyond the pinhole
nodes:
  - id: pinhole-camera-model
    page: pinhole-camera-model
    area: model
    role: origin
    takeaway: Projects a 3-D point through a single centre onto the image plane via the map to scale K[R|t]M; the five-DOF intrinsic matrix K and per-view (R,t) are what a pinhole calibration recovers, and depth is what the projection discards.
  - id: homography
    page: homography
    area: model
    role: bridge
    takeaway: A 3x3 matrix mapping a planar target's surface to the image up to scale; Zhang, Sturm-Maybank, and Kannala-Brandt all estimate one homography per view; the first two read K and the pose from it, Kannala-Brandt only the pose.
  - id: camera-distortion-models
    page: camera-distortion-models
    area: model
    role: survey
    takeaway: Surveys the lineage from Tsai's single radial term, through Weng's full radial-plus-tangential Brown-Conrady polynomial and Zhang's two-term radial, to Kannala-Brandt's odd-power polynomial in incidence angle, the only one that stays finite past 90 degrees.
  - id: bundle-adjustment
    page: bundle-adjustment
    area: fit
    role: bridge
    takeaway: Joint nonlinear least-squares refinement of intrinsics, distortion, and per-view extrinsics against total reprojection error; most calibration methods below end in such a solve, usually by Levenberg-Marquardt and often from a closed-form linear start.
  - id: tsai-versatile-calibration
    page: tsai-versatile-calibration
    area: target
    role: origin
    takeaway: Recovers extrinsics and image scale linearly via the radial-alignment constraint from a precision 3-D fixture built to roughly 0.1x the desired accuracy, then refines focal length, depth, and one radial term by a short nonlinear solve.
    remark: "quality: historical. Superseded for practical use by Zhang's planar method; preserved as the citation root for Tsai-Lenz hand-eye calibration and for the radial-alignment-constraint trick itself."
  - id: sturm-plane-based-calibration
    page: sturm-plane-based-calibration
    area: target
    role: alternative
    takeaway: Derives the identical two IAC-on-homography constraints as Zhang, independently, at CVPR 1999, adding an exhaustive singularity catalogue (Tables 1-2) and a variable-intrinsics extension for zooming cameras that Zhang's method does not attempt.
  - id: zhang-planar-calibration
    page: zhang-planar-calibration
    area: target
    role: milestone
    takeaway: Replaces Tsai's precision 3-D fixture with three or more views of one printed planar pattern at unknown poses, solving two linear constraints on the image of the absolute conic per view by one SVD, then polishing by bundle adjustment.
  - id: heikkila-four-step-calibration
    page: heikkila-four-step-calibration
    area: fit
    role: bridge
    takeaway: Fits two radial and two tangential terms from known 3-D control points in four steps, correcting the bias of circular marks and adding a fitted inverse that undistorts images without iteration.
  - id: apriltag
    page: apriltag
    area: target
    role: alternative
    takeaway: A small square tag with a coded payload; given the focal lengths and the tag size, the homography from its four corners factors into the tag's 6 DOF pose.
  - id: aruco-fiducial-markers
    page: aruco-fiducial-markers
    area: target
    role: alternative
    takeaway: Square binary markers from a dictionary spread far apart in Hamming distance under rotation, so that a few misread bits can be corrected; pose from the corners assumes a calibrated camera.
  - id: mei-rives-omni-calibration
    page: mei-rives-omni-calibration
    area: beyond
    role: alternative
    takeaway: Calibrates central omnidirectional cameras from planar grids with the unified sphere model, one mirror parameter, followed by radial and tangential distortion and a generalised camera matrix.
  - id: steger-tilt-lens-camera-model
    page: steger-tilt-lens-camera-model
    area: beyond
    role: correction
    takeaway: Adds a tilt homography after lens distortion for tilted lenses, entocentric or telecentric, and calibrates it from planar circular marks, stating which parameters each configuration cannot determine.
  - id: scaramuzza-omni-calibration
    page: scaramuzza-omni-calibration
    area: beyond
    role: alternative
    takeaway: Fits a Taylor polynomial in image radius for any central catadioptric or fisheye camera from planar checkerboard views alone, assuming only a single effective viewpoint; no pinhole and no lens model is required a priori.
  - id: kannala-brandt-model
    page: kannala-brandt-model
    area: beyond
    role: milestone
    takeaway: Replaces the pinhole's r=f*tan(theta), which diverges at 90 degrees, with an odd-power polynomial in the incidence angle spanning conventional, wide-angle, and fisheye lenses past 180 degrees FOV, under one Zhang-style planar calibration.
  - id: q-pinhole-prior
    question: When the target is a printed sheet and the model is a polynomial, what still needs a laboratory, and is the pinhole the right prior at all?
    area: beyond
    role: question
    takeaway: Accuracy still depends on how the target is imaged, not only on how the model is written.
edges:
  - from: pinhole-camera-model
    to: tsai-versatile-calibration
    type: prerequisite
  - from: tsai-versatile-calibration
    to: zhang-planar-calibration
    type: evolution
    label: fixture to plane
  - from: homography
    to: zhang-planar-calibration
    type: prerequisite
  - from: camera-distortion-models
    to: zhang-planar-calibration
    type: prerequisite
  - from: bundle-adjustment
    to: zhang-planar-calibration
    type: prerequisite
  - from: homography
    to: sturm-plane-based-calibration
    type: prerequisite
  - from: sturm-plane-based-calibration
    to: zhang-planar-calibration
    type: contrast
    label: concurrent derivation
  - from: pinhole-camera-model
    to: scaramuzza-omni-calibration
    type: prerequisite
  - from: camera-distortion-models
    to: kannala-brandt-model
    type: bridge
    label: stays finite past 90
  - from: zhang-planar-calibration
    to: kannala-brandt-model
    type: bridge
    label: reuses calib structure
  - from: kannala-brandt-model
    to: scaramuzza-omni-calibration
    type: contrast
    label: angle vs radius poly
  - from: kannala-brandt-model
    to: q-pinhole-prior
    type: bridge
    label: manual bias-variance
  - from: scaramuzza-omni-calibration
    to: q-pinhole-prior
    type: bridge
    label: central-VP required
  - from: camera-distortion-models
    to: heikkila-four-step-calibration
    type: prerequisite
  - from: heikkila-four-step-calibration
    to: kannala-brandt-model
    type: contrast
    label: pinhole terms vs angle
  - from: scaramuzza-omni-calibration
    to: mei-rives-omni-calibration
    type: contrast
    label: polynomial vs sphere
  - from: pinhole-camera-model
    to: steger-tilt-lens-camera-model
    type: prerequisite
  - from: homography
    to: steger-tilt-lens-camera-model
    type: prerequisite
  - from: sturm-plane-based-calibration
    to: steger-tilt-lens-camera-model
    type: bridge
    label: degeneracy analogue
  - from: steger-tilt-lens-camera-model
    to: q-pinhole-prior
    type: bridge
    label: tilt breaks pinhole
  - from: homography
    to: aruco-fiducial-markers
    type: prerequisite
  - from: homography
    to: apriltag
    type: prerequisite
lenses:
  - id: overview
    title: Overview
    coords:
      tsai-versatile-calibration:
        - 0.5
        - 1
      heikkila-four-step-calibration:
        - 1.6
        - 2
      pinhole-camera-model:
        - 2.4
        - 0
      sturm-plane-based-calibration:
        - 3
        - 1
      homography:
        - 3
        - 0
      zhang-planar-calibration:
        - 3.6
        - 1
      bundle-adjustment:
        - 3.6
        - 2
      camera-distortion-models:
        - 3.8
        - 0
      scaramuzza-omni-calibration:
        - 5.2
        - 3
      kannala-brandt-model:
        - 5.8
        - 3
      mei-rives-omni-calibration:
        - 6.4
        - 3
      apriltag:
        - 6.6
        - 1
      aruco-fiducial-markers:
        - 7.4
        - 1
      steger-tilt-lens-camera-model:
        - 7.8
        - 3
      q-pinhole-prior:
        - 8.6
        - 3
  - id: target-line
    title: Target line
    coords:
      tsai-versatile-calibration:
        - 0
        - 1
      sturm-plane-based-calibration:
        - 1.6
        - 1
      zhang-planar-calibration:
        - 2.4
        - 1
      apriltag:
        - 3.4
        - 1
      aruco-fiducial-markers:
        - 4.2
        - 1
  - id: model-line
    title: Model line
    coords:
      pinhole-camera-model:
        - 0
        - 0
      camera-distortion-models:
        - 1.6
        - 0
      scaramuzza-omni-calibration:
        - 3.2
        - 3
      kannala-brandt-model:
        - 3.8
        - 3
      mei-rives-omni-calibration:
        - 4.4
        - 3
      steger-tilt-lens-camera-model:
        - 5.4
        - 3
      q-pinhole-prior:
        - 6.2
        - 3
steps:
  - title: The pinhole needs a precision target
    anchor: the-pinhole-needs-a-precision-target
    claim: The pinhole projection requires recovering K and (R,t) jointly; Tsai's 1987 answer was a precision 3-D calibration fixture machined to roughly 0.1x the desired accuracy, solved by the radial-alignment constraint in a closed-form linear stage followed by a three-unknown nonlinear refinement.
    focus:
      - pinhole-camera-model
      - tsai-versatile-calibration
      - camera-distortion-models
      - bundle-adjustment
  - title: The target becomes a printed plane
    anchor: the-target-becomes-a-printed-plane
    claim: Zhang's 2000 method replaces Tsai's precision 3-D fixture with three or more views of one flat printed pattern at unknown poses, deriving two linear constraints on the image of the absolute conic from each view's homography and solving all views by a single SVD.
    focus:
      - homography
      - zhang-planar-calibration
      - tsai-versatile-calibration
  - title: A concurrent derivation, and where it diverges
    anchor: a-concurrent-derivation-and-where-it-diverges
    claim: Sturm and Maybank derive the identical two IAC constraints independently at CVPR 1999, trading Zhang's end-to-end pipeline for an exhaustive singularity catalogue and a variable-intrinsics extension that lets focal length change between views, a generalisation Zhang's method does not attempt.
    focus:
      - sturm-plane-based-calibration
      - zhang-planar-calibration
  - title: The distortion model is a choice bounded by its era
    anchor: the-distortion-model-is-a-choice-bounded-by-its-era
    claim: The pinhole methods add a distortion polynomial chosen for their era's lenses, such as Tsai's single radial term or Zhang's two-term radial, and no such additive correction can represent a lens near 180 degrees field of view, because the pinhole term it corrects diverges there.
    focus:
      - camera-distortion-models
      - heikkila-four-step-calibration
      - tsai-versatile-calibration
      - zhang-planar-calibration
      - kannala-brandt-model
  - title: Two answers to the same wide-angle problem, the same year
    anchor: two-answers-to-the-same-wide-angle-problem-the-same-year
    claim: "Scaramuzza and Kannala-Brandt both publish in 2006, both calibrate from views of a planar pattern alone, and both replace the pinhole's tangent projection with a polynomial: a Taylor series in image radius restricted to central catadioptric and fisheye cameras, or an odd-power series in incidence angle that also degrades gracefully back to a narrow lens."
    focus:
      - scaramuzza-omni-calibration
      - kannala-brandt-model
      - mei-rives-omni-calibration
      - heikkila-four-step-calibration
      - homography
      - bundle-adjustment
  - title: A tilted sensor breaks the pinhole too
    anchor: a-tilted-sensor-breaks-the-pinhole-too
    claim: "A tilted sensor breaks the standard pinhole model; Steger's model adds a tilt homography and, for lenses perspective in image space, the exit-pupil distance, and still calibrates from a planar target."
    focus:
      - steger-tilt-lens-camera-model
      - sturm-plane-based-calibration
      - homography
  - title: The target identifies its own points
    anchor: the-target-identifies-its-own-points
    claim: A ChArUco board adds ArUco markers to a checkerboard so that a partly hidden board can still be used, at the price of image resolution; for a calibrated camera, one identified square of known size is enough to recover a pose.
    focus:
      - aruco-fiducial-markers
      - apriltag
      - homography
  - title: What a printed plane and a polynomial still cannot buy
    anchor: what-a-printed-plane-and-a-polynomial-still-cannot-buy
    claim: "Kannala-Brandt's centroid-correction integral removes a 0.45-pixel bias that a naive circular-marker centroid would otherwise introduce, and its largest variant can overfit under poor corner coverage or uneven lighting: calibration accuracy still depends on how the target is imaged, not only on how the model is written."
    focus:
      - kannala-brandt-model
      - scaramuzza-omni-calibration
      - heikkila-four-step-calibration
      - q-pinhole-prior
---

Camera calibration did not become more accurate because the field found a better projection equation. The central-projection map from a 3-D point through a single centre to a pixel is the same equation Tsai used in 1987, Zhang used in 2000, and Kannala–Brandt used in 2006; what changed across those three papers was the object placed in front of the lens, and, eventually, whether the pinhole assumption was kept at all. Tsai's 1987 method recovered a camera's intrinsics and pose from a precision three-dimensional fixture, machined more precisely than the accuracy the calibration itself was meant to deliver. Zhang's 2000 method removed the fixture: three or more views of an ordinary printed pattern, held at unknown angles, supplied the same information through a different piece of algebra. By 2006 the pinhole assumption itself had given way in two independent papers, each replacing it with a polynomial fitted from the same kind of printed plane. Camera calibration became practical not through new projection mathematics but by changing the target: from a precision 3-D fixture to a printed plane in free poses, and then by letting the camera model reach past the pinhole.

## The pinhole needs a precision target

[Pinhole Camera Model](/atlas/pinhole-camera-model) defines the central-projection equation $\tilde{m} \sim K\,[R \mid t]\,\tilde{M}$, mapping a homogeneous world point through a single centre onto a homogeneous pixel; $K$ has five degrees of freedom in general, and every view of a scene contributes its own extrinsic pose $(R,t)$. Recovering both from images alone is the coupled problem [Tsai's Versatile Camera Calibration](/atlas/tsai-versatile-calibration) resolves by building on the radial alignment constraint: because radial lens distortion displaces an image point along the line from the image origin, that parallelism eliminates $f$, $\kappa_1$, $\kappa_2$, and $T_z$ from the constraint equation, leaving Stage 1 as a linear least-squares solve for combinations of $R$ and $(T_x, T_y)$ — closed-form, no initial guess. Stage 2 then has three coupled unknowns and converges in one or two LM iterations, a restricted [Bundle Adjustment](/atlas/bundle-adjustment) touching only $f$, $T_z$, and $\kappa_1$. The distortion model behind it keeps one term only: [Camera Distortion Models](/atlas/camera-distortion-models) records that any more elaborate modelling not only would not help but also would cause numerical instability, so tangential distortion is left out by design.

The price of that closed-form stage is the target itself. The non-coplanar variant needs a full three-dimensional calibration fixture, and the fixture must be built more precisely than the calibration it is meant to enable — if the final accuracy is desired to be 1 mil, then the surface flatness and parallelism has to be 0.1 mil accurate, an order of magnitude tighter than the number the camera is meant to deliver. The coplanar variant relaxes the rig to a flat pattern, but then cannot separate $s_x$ from the extrinsic parameters and requires $s_x$ to be supplied from a separate calibration, so even the flat variant is not self-sufficient. Either branch leaves a gap that no single ordinary target closes on its own: precision machining on one side, an auxiliary measurement on the other — a cost the next method removes entirely, and a rigidity that goes with it.

## The target becomes a printed plane

[Zhang's Planar Camera Calibration](/atlas/zhang-planar-calibration) removes the fixture outright. When the target is planar, the projection collapses to a $3\times3$ [Homography](/atlas/homography), $H = K\,[r_1 \;\; r_2 \;\; t]$, and because $r_1$ and $r_2$ are orthonormal, the product $B = K^{-T}K^{-1}$ satisfies two linear constraints per homography, $h_1^T B h_2 = 0$ and $h_1^T B h_1 - h_2^T B h_2 = 0$. Stacking two rows per view across $n \geq 3$ views yields a homogeneous system whose null vector encodes the five intrinsic parameters, recovered by a single SVD. No 3D calibration object is required and the motion between views need not be known; the pattern and the camera may move freely relative to each other — exactly the cost and rigidity Tsai's fixture could not avoid. Distortion returns afterward, not before: the method proceeds to refine $(A, k_1, k_2, \{R_i, t_i\})$ by Levenberg-Marquardt minimisation of the total reprojection error, folding two radial terms back into the same joint solve that already carries every intrinsic and every per-view pose. That plane-based derivation, though, was not Zhang's to make alone.

## A concurrent derivation, and where it diverges

[Sturm-Maybank Plane-Based Calibration](/atlas/sturm-plane-based-calibration), presented at CVPR 1999, derives the identical pair of constraints independently — $h_1^T\,\omega\,h_1 - h_2^T\,\omega\,h_2 = 0$ and $h_1^T\,\omega\,h_2 = 0$, their Eq. 4, algebraically the same content as Zhang's own two constraints. The two derivations are contemporaneous: Zhang's technical report is dated December 1998, and Sturm and Maybank's paper appeared in June 1999. What Sturm-Maybank contributes beyond the shared core diverges sharply from Zhang's end-to-end recipe. The paper's singularity tables enumerate every plane orientation that makes an intrinsic unrecoverable — a plane parallel to the image plane, for one, degenerates the homography to an affinity, leaving only the aspect ratio $\alpha$ estimable. A separate extension lets focal length vary per view for a zooming camera, with each new view's unknowns added as new columns to the design matrix — a generalisation Zhang's constant-intrinsics pipeline does not attempt. Neither linear solve includes lens distortion: Zhang adds it in the refinement, Sturm and Maybank recommend the same, and either way the correction is bounded by the lenses it was designed for.

## The distortion model is a choice bounded by its era

Both classical pipelines bolt a correction onto the same pinhole baseline. Camera distortion models frame this as a family of additive terms layered on the ideal projection: Tsai's model keeps a single radial coefficient $\kappa_1$; Zhang's keeps two, $(k_1, k_2)$. Both choices share a ceiling: the pinhole projection $r=f\tan\theta$ goes to infinity as $\theta \to \pi/2$, so no finite additive correction term can represent a lens whose field of view approaches or exceeds 180°. A correction added to a projection that already diverges to infinity has nothing finite left to correct toward. The fix, when it comes, cannot be one more coefficient in the same series — it has to replace the series's own starting point.

A fuller polynomial does not change this. [Heikkilä–Silvén Four-Step Calibration](/atlas/heikkila-four-step-calibration) carries two radial and two tangential coefficients and estimates them in 1997 from control points of known 3-D position: a direct linear start, a Levenberg-Marquardt fit, a correction for the circular shape of the control points, and then an eight-parameter inverse fitted on a grid of tie-points so that image coordinates can be corrected without iteration. A planar target serves only with several views. It describes the lens more fully, and is still a correction laid over the pinhole.

## Two answers to the same wide-angle problem, the same year

Both replacements arrive in 2006. [Scaramuzza Omnidirectional Camera Calibration](/atlas/scaramuzza-omni-calibration) fits a Taylor polynomial in the image radius, $f(\rho'') = a_0 + a_2\rho''^2 + a_3\rho''^3 + \cdots + a_N\rho''^N$, to any central catadioptric mirror or fisheye lens from planar checkerboard views alone; the central-projection constraint — all 3-D rays passing through a single effective viewpoint — is the only governing assumption, with per-view extrinsics recovered by solving $M_i H = 0$ by SVD with a unit-norm constraint. [Kannala–Brandt Generic Camera Model](/atlas/kannala-brandt-model) takes the opposite fitting variable: an odd-power polynomial in the incidence angle, $r(\theta) = k_1\theta + k_2\theta^3 + k_3\theta^5 + k_4\theta^7 + k_5\theta^9$, where all five classical projections — including the pinhole — are generalised by a single odd-power polynomial, spanning conventional, wide-angle, and fish-eye lenses and staying finite as the field of view approaches and exceeds 180°. Neither method starts from scratch: Kannala-Brandt reuses Zhang's homography-based initialise-then-refine calibration structure, adapted to a spherical back-projection in place of the pinhole homography, and both finish with the same reprojection-error objective minimised by the same solver, over the polynomial coefficients and per-view extrinsics. Replacing the pinhole with a polynomial removes the structural ceiling that no additive correction could fix; it does not, on its own, guarantee the numbers a laboratory-grade fixture once delivered.

Kannala and Brandt compare their polynomial with an additive correction on real cameras. A pinhole model used by Heikkilä, with four distortion parameters, leaves RMS residuals of 0.061 px on a conventional lens and 0.124 px on a wide-angle one, against 0.055 and 0.092 px for their own model with the same number of degrees of freedom and no tangential terms. A year after the two 2006 papers, [Mei–Rives Omnidirectional Calibration](/atlas/mei-rives-omni-calibration) offers a third answer for central cameras: project the point onto a unit sphere, then from a centre shifted by a mirror parameter $\xi$, and apply radial and tangential distortion and a generalised camera matrix, all refined together with the pose of every planar grid. Mei and Rives argue that polynomial projections are hard to initialise and often valid only locally. That is an argument, not a measurement: neither they nor Scaramuzza report a head-to-head comparison.

## A tilted sensor breaks the pinhole too

A wide field of view is not the only way past the pinhole. A lens tilted against its sensor, as in a Scheimpflug adapter, breaks another assumption: for entocentric and image-side telecentric lenses the pinhole model is correct only while the image plane is perpendicular to the optical axis. [Steger's Camera Model for Tilt Lenses](/atlas/steger-tilt-lens-camera-model) inserts a tilt [homography](/atlas/homography) after the lens distortion and before the pixel transform, with variants for entocentric and telecentric lenses. When the lens is perspective in image space, the object-side and image-side ray angles generally differ, and the model needs one more length, the distance $d$ of the exit pupil from the image plane. The target is still a plane, carrying circular marks whose centres come from ellipses fitted to subpixel edges. On a 150 mm macro lens tilted by about 6 degrees, the tilt model reaches an RMS error of 0.143 px, against 0.664 px for a model that forces equal ray angles and holds the horizontal pixel pitch fixed. Freeing the pitch lowers the second figure to 0.203 px, but the fitted tilt is then 18.7 degrees.

A small residual therefore does not prove that the parameters are right, and the free poses of a plane do not remove every ambiguity. Without tilt, $d$ cannot be determined. For a lens perspective in image space tilted exactly about the horizontal or vertical axis, the tilt angle, $d$ and the pixel pitches cannot be separated unless the pixel aspect ratio is known, which the paper calls the image-space analogue of the degeneracy [Sturm and Maybank](/atlas/sturm-plane-based-calibration) found for a single view of a plane. In that case the ratio has to come from outside the calibration, for example from the sensor's data sheet.

## The target identifies its own points

The target has kept changing as well. Every solve so far needs to know which image point is which point on the target. [ArUco markers](/atlas/aruco-fiducial-markers) are square binary codes, drawn from a dictionary whose members stay far apart in Hamming distance under all four rotations. A ChArUco board combines them with a checkerboard, so that a partly hidden board can still be used while the accurate checkerboard corners are kept. The price is resolution: the authors of [PuzzleBoard](/atlas/puzzleboard), a competing pattern, put it at 25 pixels or more per checkerboard edge for 7×7 markers.

An identified square also runs the homography the other way, for a camera that is already calibrated. [AprilTag](/atlas/apriltag) takes the homography from the four corners of a tag and, given the focal lengths, the principal point and the physical tag size, factors it into rotation and translation; pose from an ArUco marker likewise assumes a calibrated camera. Plane-based calibration uses several views of a plane to find the camera; a calibrated camera needs one view of a tag to find the pose of its plane. Either way the result depends on how accurately the image points were located.

## What a printed plane and a polynomial still cannot buy

Kannala-Brandt's own numbers make the point that a polynomial alone does not finish the job. Skipping the centroid-correction step — accounting for a circular control point's true projected centroid rather than its nominal centre — introduces a simulated 0.45 px RMS bias, larger than the reported real-data RMS residuals of 0.089–0.146 px; the polynomial can be exactly right and the calibration still wrong if the control points themselves are mislocated. Heikkilä and Silvén had met a related bias in 1997: the centre of the imaged ellipse is not the projection of the circle's centre, an offset of about 0.14 px peak to peak on a real image of a cubic target, and a systematic one, so it biases the camera parameters. Choosing among the reduced model variants is itself a trade-off: model-order selection ($p_6$ vs $p_9$ vs $p_{23}$) is a manual bias-variance trade-off, and the full 23-parameter model can overfit systematic illumination-induced error when calibration images have poor corner coverage or non-uniform lighting — more free parameters do not uniformly buy more accuracy. Scaramuzza's method carries an analogous ceiling from the opposite direction: the central-projection assumption ($a_1 = 0$, single effective viewpoint) is a hard constraint, and a misaligned mirror will produce irreducible systematic residuals that the Levenberg–Marquardt stage cannot eliminate. In both families the polynomial has already solved the problem the pinhole could not — representing a wide field of view at all — but accuracy past that point still depends on how the target is imaged, lit, and positioned. When the target is a printed sheet and the model is a polynomial, what still needs a laboratory, and is the pinhole the right prior at all?
