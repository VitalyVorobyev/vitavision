---
title: 'Object Pose: From Registration to Novel Objects'
summary: Object pose estimation kept a geometric back-end while the networks stopped being trained per object, first for a fixed object set, then for a category, then for any object given as a CAD model or a few reference images at test time.
tagline: 'The geometry stayed; the network went from one object set, to a category, to any object described at test time.'
tags:
  - pose-estimation
  - deep-learning
  - geometry
date: '2026-12-21'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: survey
    label: Survey
  - id: registration
    label: Registration
  - id: keypoints
    label: Keypoints and PnP
  - id: dense
    label: Direct and dense
  - id: render
    label: Render-and-compare
nodes:
  - id: object-pose-estimation
    page: object-pose-estimation
    area: survey
    role: survey
    takeaway: 'Rigid pose of an object in the camera frame, six degrees of freedom. The survey sorts eleven methods by what is known about the object at test time and by four back-ends: registration, keypoint-PnP, dense correspondence, render-and-compare.'
  - id: icp-registration
    page: icp-registration
    area: registration
    role: origin
    takeaway: Alternate closest-point matching with a closed-form least-squares rigid motion. Convergence is monotone but only to a local minimum; no learning is involved.
    remark: The data shape must match a subset of the model; gross outliers are not handled and removal is a preprocessing step. Equal measurement uncertainty is assumed.
  - id: fpfh-sac-ia
    page: fpfh-sac-ia
    area: registration
    role: alternative
    takeaway: 'Coarse alignment of two overlapping partial views: FPFH histograms of Darboux-frame angles, then sample consensus over descriptor-similar correspondences with a Huber penalty. It gives a transform between views, not the pose of a named object.'
    remark: The only statistics reported are timings (34 s for 1000 iterations over 10462 points on one outdoor scan pair); no registration error numbers appear.
  - id: point-pair-feature-matching
    page: point-pair-feature-matching
    area: registration
    role: alternative
    takeaway: 'Pose of a known free-form model without a pose prior: model point-pair features in a hash table, scene pairs vote in a 2D accumulator per reference point. Geometry only, no learned part.'
    remark: 'On the Mian range scans (objects under 84% occlusion), 97.0% recognition at 85 s per object, or 89.2% at 1.97 s per object with a coarser setting and fewer reference points, so both changes combine.'
  - id: epnp
    page: epnp
    area: keypoints
    role: back-end
    takeaway: 'Non-iterative O(n) Perspective-n-Point: the n points are weighted sums of four control points whose camera-frame coordinates come from the null space of a 12x12 matrix. DOPE and PVNet both call it.'
    remark: Tilted planar reference points carry an inherent pose ambiguity that neither the closed form nor its Gauss-Newton step breaks.
  - id: dope
    page: dope
    area: keypoints
    role: milestone
    takeaway: 'A six-stage fully convolutional network predicts belief maps of the projected cuboid vertices and centroid; PnP gives the pose. At test time it needs camera intrinsics and the cuboid dimensions, and training uses synthetic images only.'
    remark: 'Potted meat can: ADD AUC 39.38 against PoseCNN''s 59.55; the synthetic data does not model the reflective can top. Symmetric objects are not handled.'
  - id: pvnet
    page: pvnet
    area: keypoints
    role: milestone
    takeaway: 'Per-pixel unit vectors vote for keypoints chosen on the 3D model; each keypoint gets a mean and covariance, and an uncertainty-driven PnP initialised by EPnP recovers the pose. About 25 fps on a GTX 1080 Ti for a 480x640 image.'
    remark: 'Requires a 3D model of each object, per-pixel semantic labels for training and known camera parameters; depth is not used.'
  - id: mask-rcnn
    page: mask-rcnn
    area: dense
    role: component
    takeaway: A parallel FCN mask branch on Faster R-CNN with RoIAlign. In this story it is the detector NOCS builds on.
  - id: posecnn
    page: posecnn
    area: dense
    role: milestone
    takeaway: 'Hough voting on per-pixel centre directions gives the 2D centre and Tz, a quaternion branch with ShapeMatch-Loss handles symmetry. YCB-Video: 53.7 ADD / 75.9 ADD-S AUC from colour alone, 79.3 / 93.0 with ICP.'
    remark: 'A 3D model of every object and a fixed class set are required. ICP is not robust to local minima, so several perturbed poses are refined and the best is kept.'
  - id: densefusion
    page: densefusion
    area: dense
    role: correction
    takeaway: 'RGB-D: per-pixel colour and geometry embeddings are fused, each pixel regresses a pose and a confidence, and a learned refiner replaces ICP. 0.06 s per frame against 10.6 s for PoseCNN+ICP, in the DenseFusion paper''s own timing.'
    remark: Requires depth and a separate first-stage segmentation (PoseCNN's architecture) whose masks bound the input; symmetric objects must be identified before training.
  - id: nocs
    page: nocs
    area: dense
    role: milestone
    takeaway: 'Category-level pose and size of unseen instances from one RGB-D image: per-pixel normalised object coordinates, then an Umeyama similarity fit inside RANSAC against the masked depth points. No CAD model of the instance is used.'
    remark: 'Depth is required for metric pose and size. On REAL275 the 32-bin network reaches 10.0 mAP at (5 degrees, 5 cm), so strict thresholds stay hard on real data.'
  - id: cosypose
    page: cosypose
    area: render
    role: milestone
    takeaway: 'RGB only, camera poses unknown: a DeepIM-style render-and-compare refiner per view, RANSAC-style matching of candidates across views, then an object-level bundle adjustment. It still needs 3D models of all objects and a detector and coarse estimator trained on the target set.'
    remark: 'Needs at least three object candidates in a view to position the camera (two to place it, one to validate).'
  - id: megapose
    page: megapose
    area: render
    role: milestone
    takeaway: 'Objects unseen in training, CAD model given at test time: a coarse network scores rendered hypotheses, a refiner fed four rendered views of the CAD model updates the best one. Trained on 2 million synthetic images; RGB or RGB-D.'
    remark: 'The most common failure is an inaccurate initial pose; the refiner can fail if the initial error is too large (§4.4). A CAD model, a 2D detection and intrinsics are required.'
  - id: foundationpose
    page: foundationpose
    area: render
    role: frontier
    takeaway: 'RGB-D estimation and tracking of novel objects from a CAD model or about 16 posed reference images; a neural object field renders the object when no CAD exists. 504 initial hypotheses, a transformer refiner, a hierarchical ranker, synthetic training data only.'
    remark: Requires an RGB-D sensor and an external 2D detection; false or missing detections frequently bottleneck it. Model-free mode needs reference images with ground-truth poses. About 1.3 s per object.
  - id: q-supplied
    question: 'When the object is given only as a CAD model or a few reference images, what must still be supplied from outside: a 2D detection, a depth sensor, or poses of the reference images?'
    area: render
    role: question
edges:
  - from: object-pose-estimation
    to: icp-registration
    type: prerequisite
  - from: object-pose-estimation
    to: point-pair-feature-matching
    type: prerequisite
  - from: object-pose-estimation
    to: posecnn
    type: prerequisite
  - from: epnp
    to: dope
    type: bridge
    label: PnP on vertices
  - from: epnp
    to: pvnet
    type: bridge
    label: PnP initialiser
  - from: mask-rcnn
    to: nocs
    type: bridge
    label: detector reused
  - from: posecnn
    to: pvnet
    type: contrast
    label: RGB-only peers
  - from: posecnn
    to: dope
    type: contrast
    label: real vs synthetic
  - from: posecnn
    to: densefusion
    type: contrast
    label: depth or not
  - from: posecnn
    to: cosypose
    type: contrast
    label: refiner added
  - from: pvnet
    to: cosypose
    type: contrast
    label: voting vs render
  - from: cosypose
    to: megapose
    type: evolution
    label: unseen objects
  - from: megapose
    to: foundationpose
    type: contrast
    label: RGB-D vs RGB
  - from: foundationpose
    to: q-supplied
    type: bridge
    label: open question
lenses:
  - id: overview
    title: Overview
    coords:
      icp-registration:
        - 1.08
        - 1
      epnp:
        - 2.16
        - 2
      fpfh-sac-ia:
        - 2.16
        - 1
      point-pair-feature-matching:
        - 3.24
        - 1
      mask-rcnn:
        - 4.03
        - 3
      object-pose-estimation:
        - 5.04
        - 0
      dope:
        - 5.04
        - 2
      posecnn:
        - 5.04
        - 3
      pvnet:
        - 6.12
        - 2
      densefusion:
        - 6.12
        - 3
      nocs:
        - 7.2
        - 3
      cosypose:
        - 7.2
        - 4
      megapose:
        - 8.28
        - 4
      foundationpose:
        - 9.36
        - 4
      q-supplied:
        - 10.44
        - 4
  - id: known
    title: Known at test time
    coords:
      icp-registration:
        - 1.08
        - 0
      fpfh-sac-ia:
        - 2.16
        - 0
      point-pair-feature-matching:
        - 3.24
        - 0
      posecnn:
        - 5.04
        - 1
      dope:
        - 5.04
        - 1
      pvnet:
        - 6.12
        - 1
      densefusion:
        - 6.12
        - 1
      cosypose:
        - 7.2
        - 1
      mask-rcnn:
        - 4.03
        - 2
      nocs:
        - 7.2
        - 2
      megapose:
        - 8.28
        - 3
      foundationpose:
        - 9.36
        - 3
      q-supplied:
        - 10.44
        - 3
  - id: backend
    title: Pose back-end
    coords:
      icp-registration:
        - 1.08
        - 0
      fpfh-sac-ia:
        - 2.16
        - 0
      point-pair-feature-matching:
        - 3.24
        - 0
      epnp:
        - 2.16
        - 1
      dope:
        - 5.04
        - 1
      pvnet:
        - 6.12
        - 1
      posecnn:
        - 5.04
        - 2
      densefusion:
        - 6.12
        - 2
      nocs:
        - 7.2
        - 2
      cosypose:
        - 7.2
        - 3
      megapose:
        - 8.28
        - 3
      foundationpose:
        - 9.36
        - 3
steps:
  - title: Registration needs no training
    anchor: registration-needs-no-training
    claim: 'ICP, FPFH with SAC-IA and point-pair-feature matching align shapes from geometry alone. ICP reaches a local minimum only; FPFH aligns two views rather than a named object; point-pair voting finds a known model without a pose prior.'
    focus:
      - object-pose-estimation
      - icp-registration
      - fpfh-sac-ia
      - point-pair-feature-matching
  - title: 'Keypoints, then PnP'
    anchor: keypoints-then-pnp
    claim: DOPE and PVNet train a network only to find image points and leave the pose to a PnP solver. PVNet initialises its PnP with EPnP and keeps voting hypotheses weighted; DOPE needs intrinsics and cuboid dimensions at test time and no real training images.
    focus:
      - epnp
      - dope
      - pvnet
  - title: 'Regress pose, fuse depth'
    anchor: regress-pose-fuse-depth
    claim: PoseCNN regresses a quaternion and votes for the centre; its colour-only 53.7 ADD AUC rises to 79.3 with ICP. DenseFusion moves the refinement inside the network and requires depth. Both need a 3D model per object and a fixed class set.
    focus:
      - posecnn
      - densefusion
      - icp-registration
  - title: A category instead of a model
    anchor: a-category-instead-of-a-model
    claim: 'NOCS drops the per-instance CAD model: a Mask R-CNN with three added heads predicts normalised coordinates, and a similarity fit against depth gives pose and size. It requires depth and consistent canonical frames within a category.'
    focus:
      - mask-rcnn
      - nocs
  - title: Compare a rendering with the image
    anchor: compare-a-rendering-with-the-image
    claim: 'CosyPose refines PoseCNN''s detections and coarse poses by render-and-compare, from 61.3 to 84.5 AUC of ADD(-S) on YCB-Video, and adds multi-view matching. Its detector and coarse estimator are still trained on the target object set.'
    focus:
      - cosypose
      - posecnn
      - pvnet
  - title: The CAD model arrives at test time
    anchor: the-cad-model-arrives-at-test-time
    claim: MegaPose feeds the refiner four renderings of a CAD model given only at inference; FoundationPose uses a neural object field for the case with no CAD model and 16 or so posed images. FoundationPose needs RGB-D; MegaPose runs on RGB or RGB-D.
    focus:
      - megapose
      - foundationpose
      - cosypose
  - title: What is still supplied
    anchor: what-is-still-supplied
    claim: 'Per-object network training is gone for novel objects (FoundationPose still fits a neural field per object without CAD), but a CAD model or posed reference images, an external 2D detection and, for FoundationPose, a depth sensor remain inputs. The render-and-compare back-end survives.'
    focus:
      - foundationpose
      - megapose
      - q-supplied
---

## Registration needs no training

Object pose estimation recovers the rigid transform of an object relative to the camera: three rotation and three translation parameters. The [survey of object pose methods](/atlas/object-pose-estimation) sorts methods by what is known about the object at test time and by the back-end that produces the pose. The oldest back-end involves no learning at all: a model shape and a data shape are aligned from geometry alone.

[ICP](/atlas/icp-registration) alternates closest-point matching with a closed-form least-squares rigid motion. The iteration converges monotonically, but only to a local minimum of the mean-square distance objective, so a global minimum is not guaranteed. [Point-pair-feature matching](/atlas/point-pair-feature-matching) recovers the pose of a known free-form model without a pose prior. It stores a feature of every model point pair in a hash table, and scene pairs then vote for a model reference point and a rotation angle, with no coarse pose as input. [FPFH with SAC-IA](/atlas/fpfh-sac-ia) solves a neighbouring problem. It describes each point by a histogram of Darboux-frame angles and searches for a transform by sample consensus, but it aligns two overlapping partial views, so it yields a transform between views rather than the pose of a named object.

None of these methods learns from training data; they align shapes from geometry alone. The next chapter lets a network find image points and keeps a geometric solver for the pose.

## Keypoints, then PnP

[EPnP](/atlas/epnp) is the solver that the keypoint methods call. It writes the n reference points as weighted sums of four control points, and it recovers their camera-frame coordinates from the null space of a 12×12 matrix, in time linear in n. [RANSAC](/atlas/ransac) draws a minimal random subset, instantiates a model and keeps the one with the largest consistent set; DOPE states no RANSAC around its PnP call, and PVNet's keypoint voting is only RANSAC-like.

[DOPE](/atlas/dope) trains a six-stage fully convolutional network to predict belief maps for the projected vertices of the object's 3D bounding cuboid and for its centroid. A PnP algorithm, cited as EPnP, turns the detected points into a pose. At test time DOPE needs camera intrinsics and only the dimensions of each object's cuboid, and it trains on synthetic domain-randomised and photorealistic images alone. [PVNet](/atlas/pvnet) instead has every object pixel predict a unit vector to each keypoint, with keypoints chosen on the 3D model by farthest point sampling. Voting gives a mean and covariance per keypoint, and a Mahalanobis PnP objective is initialised by EPnP on the four keypoints with the smallest covariance traces. The voting is RANSAC-like, but it keeps all weighted hypotheses instead of selecting a single winner.

The two designs make different demands. DOPE does not handle symmetric objects, and PVNet requires a 3D model of each object. Both leave the pose to a separate solver, and the next chapter looks at networks that regress the pose themselves.

## Regress pose, fuse depth

[PoseCNN](/atlas/posecnn) decouples translation from rotation. A Hough voting layer on per-pixel centre directions and depths gives the 2D centre and the depth, and a quaternion branch trained with ShapeMatch-Loss handles symmetric objects. From colour alone it reaches 53.7 and 75.9 ADD and ADD-S AUC on YCB-Video, and with ICP refinement from depth it reaches 79.3 and 93.0. The ICP stage is not robust to local minima, so PoseCNN refines several perturbed poses and keeps the best.

[DenseFusion](/atlas/densefusion) moves the refinement inside the network. It fuses a colour feature and a geometric feature at every pixel, and each fused pixel regresses a pose and a confidence. A learned residual network then refines the highest-confidence pose. In the DenseFusion paper's own timing, a frame takes 0.06 s, against 10.6 s for PoseCNN with ICP. It needs depth and a first-stage segmentation network, and symmetric objects must be identified before training.

Both networks need a 3D model of every object and a fixed set of classes. The next chapter replaces the per-instance model with a category.

## A category instead of a model

[NOCS](/atlas/nocs) estimates pose and size for object instances never seen in training, with no CAD model of the instance at training or test time. It builds on [Mask R-CNN](/atlas/mask-rcnn), a Faster R-CNN extended with a parallel mask branch and RoIAlign. NOCS keeps the class, box and mask heads and adds three heads that predict the x, y and z components of a Normalized Object Coordinate Space map.

The network does not see depth. Pose and size come from a separate step: the instance mask applied to the depth map gives a metric point cloud, and a Umeyama similarity fit with RANSAC maps the normalised points onto it. The method relies on categories whose instances share a canonical frame, and it needs depth for the fit. Strict thresholds remain hard on real data, with 10.0 mAP at 5 degrees and 5 cm on REAL275 for the 32-bin network. What NOCS can name is a category, not an arbitrary object.

## Compare a rendering with the image

[CosyPose](/atlas/cosypose) puts a renderer in the loop. Its refiner builds on the idea of DeepIM: a network takes a crop of the real image together with a rendering of the object at the current pose estimate and predicts an update. On YCB-Video the method refines the detections and coarse poses supplied by PoseCNN, so Table 1a of the CosyPose paper measures the added refiner. That table lists PoseCNN at 61.3 and PVNet at 73.4 AUC of ADD(-S), against 84.5 for CosyPose from a single view.

The method also handles several views with unknown cameras. RANSAC-style matching of candidate pairs recovers relative camera poses, and an object-level bundle adjustment refines the whole scene. A view needs at least three object candidates to position its camera. CosyPose still requires 3D models of all objects and a detector and pose estimator trained on the target object set. The renderer is the part that later permits a different model at test time.

## The CAD model arrives at test time

[MegaPose](/atlas/megapose) extends the CosyPose pipeline of detection, coarse estimation and render-and-compare refinement to objects unseen in training. The CAD model is supplied only at inference. A coarse network scores rendered hypotheses, and the refiner receives four rendered views of the CAD model. Both networks are trained on 2 million synthetic images, and the input is RGB or RGB-D.

[FoundationPose](/atlas/foundationpose) covers two setups with one pipeline. It takes either a textured CAD model or about 16 reference images with ground-truth object poses. In the second case a neural object field renders the object as a CAD model would. Translation is initialised from the median depth in the detected box, and 504 initial rotations are refined by a transformer-based network. A hierarchical ranker then picks the output. The two methods differ in input: FoundationPose requires RGB-D, while MegaPose runs on RGB or RGB-D.

Neither method trains or fine-tunes its networks on the target object; in FoundationPose's model-free setup only a neural object field is fitted per object, in seconds. What each still requires from outside is the subject of the last chapter.

## What is still supplied

For novel objects the networks are no longer trained per object, though FoundationPose's model-free setup still fits a neural object field per object, and the render-and-compare back-end remains. MegaPose reports that its most common failure mode is an inaccurate initial pose, and that the refiner can fail if the initial error is too large. Both methods take a 2D detection from an external detector, and FoundationPose states that false or missing detections frequently bottleneck it. Its model-free mode needs reference images with ground-truth object poses, and the method requires an RGB-D sensor.

The inputs have changed rather than disappeared. When the object is given only as a CAD model or a few reference images, what must still be supplied from outside: a 2D detection, a depth sensor, or poses of the reference images?
