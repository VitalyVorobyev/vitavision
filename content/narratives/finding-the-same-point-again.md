---
title: Finding the Same Point Again
summary: 'A camera moves, and a point of the first image has to be found in the next. Corners and windows, scale and affine regions, descriptors, learned matchers and video point trackers, and what the trackers'' benchmark leaves unmeasured.'
tagline: 'From a window around a corner to a position in every frame of a video.'
tags:
  - local-features
  - feature-matching
  - point-tracking
date: '2027-01-01'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: window
    label: Points and windows
  - id: region
    label: Scale and shape
  - id: binary
    label: Bit strings
  - id: learned
    label: Learned matching
  - id: video
    label: Video
nodes:
  - id: harris-corner-detector
    page: harris-corner-detector
    area: window
    role: foundational
    takeaway: 'Scores each pixel from the gradients in a window around it. The score is positive where intensity changes strongly in two directions, and corners are its local maxima, at integer pixel positions.'
    remark: 'The detector is not scale invariant.'
  - id: klt-tracker
    page: klt-tracker
    area: window
    role: foundational
    takeaway: 'Selects windows whose gradient matrix has a large smaller eigenvalue and follows each from frame to frame by solving for a pure translation.'
    remark: 'The 1991 report has no image pyramid, so motion that is large against the texture is outside its scope.'
  - id: mser
    page: mser
    area: region
    role: milestone
    takeaway: 'Takes connected regions darker or brighter than their whole boundary whose relative area changes least over a range of thresholds. The shape of a region follows the image, without iteration.'
    remark: 'The selection depends on the step of the threshold and on image contrast, and blur is a weak case.'
  - id: sift
    page: sift
    area: region
    role: milestone
    takeaway: 'Finds extrema of differences of Gaussian-blurred images in position and scale, assigns an orientation and describes the neighbourhood by 128 values built from gradient orientation histograms.'
    remark: 'No affine shape is estimated at detection.'
  - id: local-feature-detection
    page: local-feature-detection
    area: region
    role: concept
    takeaway: 'Selects places that can be found again in another view. Depending on how the views differ, a detector has to deliver a position, a scale, an orientation or an affine shape.'
    remark: 'No source compares all the detectors of this survey under one protocol.'
  - id: kaze
    page: kaze
    area: region
    role: milestone
    takeaway: 'Builds its scale space by nonlinear diffusion, which smooths less across strong edges than a Gaussian, and describes each point with 64 values.'
    remark: 'Scale and rotation only. The paper has no ablation that assigns its gains to the diffusion.'
  - id: brief
    page: brief
    area: binary
    role: milestone
    takeaway: 'Writes one bit for each comparison of two pixels of a smoothed patch and compares two strings by counting the bits that differ.'
    remark: 'It assigns no orientation and no scale.'
  - id: brisk
    page: brisk
    area: binary
    role: milestone
    takeaway: 'Finds corners across the layers of an image pyramid, estimates an orientation from distant pairs of samples and writes 512 bits from nearby pairs.'
    remark: 'Viewpoint change is not modelled, and the corner score is sensitive to blur.'
  - id: superpoint
    page: superpoint
    area: learned
    role: milestone
    takeaway: 'One network returns interest points and descriptors in a single pass. It learns from synthetic shapes and from random warps of real images, without hand-labelled keypoints.'
    remark: 'Positions are integer pixels.'
  - id: superglue
    page: superglue
    area: learned
    role: milestone
    takeaway: 'A graph network that reads the keypoints and descriptors of both images together and assigns them to each other, with the option of leaving a point unmatched.'
  - id: loftr
    page: loftr
    area: learned
    role: milestone
    takeaway: 'Matches without a keypoint detector: selects pairs on a coarse grid with attention over both images and refines each in the second image to a sub-pixel position.'
  - id: roma
    page: roma
    area: learned
    role: milestone
    takeaway: 'Returns a warp and a certainty for every pixel of the first image. Sparse matches for a pose solver are sampled from them.'
    remark: 'Training needs correspondences from known geometry.'
  - id: point-tracking
    page: point-tracking
    area: video
    role: concept
    takeaway: 'Given a point in one frame of a video, asks for its position and visibility in the other frames.'
    remark: 'Scores depend on the data set, the query mode, the resolution and how the other points are treated.'
  - id: tapir
    page: tapir
    area: video
    role: milestone
    takeaway: 'Matches the queried point in every frame independently, then refines the whole track over time. Each point is tracked on its own, with the whole clip available.'
  - id: cotracker
    page: cotracker
    area: video
    role: milestone
    takeaway: 'Refines many tracks together in overlapping windows of 8 frames, with attention along time and across tracks.'
    remark: 'Its TAP-Vid numbers use support points that the caller did not ask for.'
  - id: q-error-in-source-pixels
    question: 'When a tracked point is used for a measurement, how large is its error in pixels of the source video, and against what reference is it checked?'
    area: video
    role: question
edges:
  - from: harris-corner-detector
    to: klt-tracker
    type: contrast
    label: score or track
  - from: harris-corner-detector
    to: sift
    type: contrast
    label: one scale or many
  - from: local-feature-detection
    to: mser
    type: prerequisite
  - from: local-feature-detection
    to: kaze
    type: prerequisite
  - from: local-feature-detection
    to: brisk
    type: prerequisite
  - from: sift
    to: kaze
    type: contrast
    label: Gaussian or diffusion
  - from: sift
    to: brief
    type: contrast
    label: histogram or bits
  - from: brief
    to: brisk
    type: bridge
    label: bits from comparisons
  - from: sift
    to: superpoint
    type: contrast
    label: designed or learned
  - from: superpoint
    to: superglue
    type: bridge
    label: points as input
  - from: superglue
    to: loftr
    type: contrast
    label: detector or none
  - from: loftr
    to: roma
    type: contrast
    label: matches or warp
  - from: klt-tracker
    to: point-tracking
    type: bridge
    label: many frames
  - from: point-tracking
    to: tapir
    type: prerequisite
  - from: point-tracking
    to: cotracker
    type: prerequisite
  - from: tapir
    to: cotracker
    type: contrast
    label: alone or together
  - from: point-tracking
    to: q-error-in-source-pixels
    type: bridge
    label: not in the scores
lenses:
  - id: overview
    title: Overview
    coords:
      klt-tracker:
        - 4
        - 0
      harris-corner-detector:
        - 0
        - 1
      mser:
        - 4.1
        - 2
      local-feature-detection:
        - 14
        - 2
      sift:
        - 6
        - 3
      kaze:
        - 16.5
        - 3
      brief:
        - 14.5
        - 4
      brisk:
        - 15.5
        - 4
      superpoint:
        - 16.6
        - 5
      loftr:
        - 19.5
        - 5
      superglue:
        - 18.5
        - 6
      roma:
        - 32.5
        - 6
      q-error-in-source-pixels:
        - 5
        - 7
      tapir:
        - 31.5
        - 7
      point-tracking:
        - 27.5
        - 8
      cotracker:
        - 31.6
        - 8
  - id: region
    title: Size and shape of a region
    coords:
      harris-corner-detector:
        - 0
        - 0
      mser:
        - 1.5
        - 0
      sift:
        - 3
        - 1
      local-feature-detection:
        - 4.5
        - 0
      kaze:
        - 6
        - 1
  - id: matching
    title: What is learned
    coords:
      sift:
        - 0
        - 0
      superpoint:
        - 1.5
        - 0
      superglue:
        - 3
        - 0
      loftr:
        - 4.5
        - 0
      roma:
        - 6
        - 0
  - id: video
    title: In video
    coords:
      klt-tracker:
        - 0
        - 0
      point-tracking:
        - 1.6
        - 0
      tapir:
        - 3.1
        - 0
      cotracker:
        - 4.6
        - 1
      q-error-in-source-pixels:
        - 3.1
        - 1
steps:
  - title: A point and a window
    anchor: a-point-and-a-window
    claim: 'A small window fixes a position only where the intensity changes in two independent directions. The Harris detector and the KLT tracker both test this with the gradients in the window, and KLT then solves for the shift of the window from one frame to the next.'
    focus:
      - harris-corner-detector
      - klt-tracker
  - title: How large and how tilted
    anchor: how-large-and-how-tilted
    claim: 'When the two views differ in scale or direction, a fixed window no longer covers the same surface. The detector then has to say how large the surroundings are, and for clearly different viewing directions also what shape they have.'
    focus:
      - local-feature-detection
      - sift
      - mser
      - kaze
  - title: A description instead of a window
    anchor: a-description-instead-of-a-window
    claim: 'A region is compared through a description of it. SIFT summarises gradient directions in 128 values, and the match of a point is the nearest such vector in the other image, unless a second one is almost as near.'
    focus:
      - sift
      - kaze
      - local-feature-detection
  - title: Pairs of pixels
    anchor: pairs-of-pixels
    claim: 'BRIEF and BRISK describe a point by bits, each from one comparison of brightness. On the image that the BRISK authors timed, detection and description take 0.037 ms per keypoint with BRISK and 0.43 ms with SURF. In their matching tests neither of these two leads on all image pairs.'
    focus:
      - brief
      - brisk
      - sift
  - title: Learned points, learned matching
    anchor: learned-points-learned-matching
    claim: 'SuperPoint learns the detector and the descriptor in one network. SuperGlue takes such points as input and learns the matching: it reads the points of both images together instead of searching for each nearest neighbour on its own.'
    focus:
      - superpoint
      - superglue
      - sift
  - title: Matching without a detector
    anchor: matching-without-a-detector
    claim: 'LoFTR starts from a grid over the whole image, so no keypoint has to be found first. RoMa returns, for every pixel of the first image, a position in the second and a certainty that a match exists.'
    focus:
      - superglue
      - loftr
      - roma
  - title: Every frame of a video
    anchor: every-frame-of-a-video
    claim: 'Point tracking asks, for every frame of a video, where a given point is and whether it can be seen. TAPIR follows each point on its own over the whole clip, CoTracker follows many together, window by window.'
    focus:
      - klt-tracker
      - point-tracking
      - tapir
      - cotracker
  - title: What the scores leave open
    anchor: what-the-scores-leave-open
    claim: 'The TAP-Vid benchmark measures positions on a 256 by 256 frame, and its finest threshold is one pixel there. All smaller errors score the same, so an application that measures cannot read its own error from these numbers.'
    focus:
      - point-tracking
      - q-error-in-source-pixels
---

A camera moves between two images, and a point of the first one has to be found in the second. Structure from motion and visual odometry both rely on such pairs of points. This narrative follows how the answer is organised: what is chosen in the first image, how large a neighbourhood stands for it, how two neighbourhoods are compared, and which of these choices are designed or learned. It ends with video, where the point is wanted in every frame.

## A point and a window

Not every point can be located again from a small window around it. A place on a blank wall looks like its neighbours, and a place on a straight edge can be located across the edge but not along it. The [Harris detector](/atlas/harris-corner-detector) tests for this with a matrix built from the image gradients in a window. A corner is a place where both eigenvalues of that matrix are large, which means that the intensity changes strongly in two independent directions. The detector returns integer pixel positions.

The [KLT tracker](/atlas/klt-tracker) of Tomasi and Kanade uses the same kind of matrix for two things. A window is accepted when the smaller eigenvalue exceeds a threshold, and the shift of the window to the next frame is the solution of a linear system with that matrix, repeated until the update is small. The rule for selecting windows thus follows from the equation that later moves them. In the 1991 experiment 217 of 226 windows survived 100 frames of a sequence with about one pixel of motion per frame, and six of the nine lost ones left the image.

The model of the window is a pure translation. The report uses no image pyramid, so motion that is large against the texture is outside its scope. It compares each window with its first appearance in order to reject it, not to correct it. The method serves frames that follow each other closely. A second photograph taken from another place can show the point at another size, turned, or on a surface seen at another angle.

## How large and how tilted

[Local feature detection](/atlas/local-feature-detection) lists what a detector then has to deliver. A position is needed in every case, a scale when the images differ in zoom or distance, an orientation when they differ by a rotation in the image plane, and an affine shape when a surface is seen from clearly different directions. The Harris detector has no scale of its own. [SIFT](/atlas/sift) blurs the image with Gaussians of growing width, looks for extrema in position and scale in the differences of neighbouring levels, and assigns an orientation from the gradients around each one.

A circle on a tilted surface appears as an ellipse in the other view. [MSER](/atlas/mser) takes connected regions that are darker or brighter than their whole boundary and whose area changes least, relative to its size, over a range of thresholds. Such regions follow affine maps of the image without any iteration. Other detectors start from a point and adapt an ellipse to it. A comparison of six affine region detectors in 2005, on planar scenes or from a fixed camera position, replaced each MSER by an ellipse and counted two regions as the same at an overlap error below 40 %. MSER was the most repeatable in both viewpoint sequences and in the illumination sequence. A detector built on the Hessian matrix led under scale change, JPEG compression and most blur tests. None of the six was best for all scenes and changes. Affine handling also has a price: Lowe reports, from earlier work of Mikolajczyk, that affine frames repeat less than scale-invariant ones until the tilt of a plane exceeds about 40 degrees.

The scale space itself can be chosen differently. Gaussian blur smooths edges together with noise. [KAZE](/atlas/kaze) builds its levels by nonlinear diffusion, which smooths less where the gradient is large, and estimates scale and rotation but no affine shape. In its authors' repeatability tests the margin over the compared methods is largest under blur, noise and JPEG compression. On the two images that they timed, KAZE takes 2.5 and 4.2 times as long as [SURF](/atlas/surf), a detector and descriptor built on box filters. All of these detectors deliver regions, and two regions still have to be compared.

## A description instead of a window

Comparing the raw pixels of two regions is sensitive to small errors in their position and shape. A [descriptor](/atlas/feature-descriptors) keeps a summary. The SIFT descriptor takes gradients in the turned and scaled neighbourhood, collects their directions in a 4 × 4 array of histograms with 8 bins each and normalises the resulting 128 values. KAZE sums image derivatives over a 4 × 4 array into 64 values. [Matching](/atlas/feature-matching) then searches for the nearest vector in the other image. Lowe's ratio test rejects a match when the second nearest is almost as near. In his test, transformed images with added noise against a database of 40,000 keypoints, a limit of 0.8 on the ratio of the two distances removed about 90 % of the false matches and lost under 5 % of the correct ones.

Detector and descriptor are separate choices. A 2005 study of ten descriptors, on image pairs related by a known homography, found GLOH, a variant of SIFT with a log-polar layout, the best in most tests, closely followed by SIFT. The order of the two depended on the scene and the detector. The region matters as well: under viewpoint change, GLOH on regions that were only scale invariant did worse than many other descriptors on affine regions.

Such descriptors are vectors of numbers computed from many gradients. This costs time for every point, in the description and again in every comparison.

## Pairs of pixels

[BRIEF](/atlas/brief) replaces the histogram by a string of bits. Each bit records which of two pixels of the smoothed patch is brighter, and two strings are compared by counting the bits that differ. Its authors timed 512 keypoints on a 2.66 GHz processor: 8.87 ms to describe them with 256 bits, against 335 ms with the 64-value descriptor of SURF. The descriptor has no orientation and no scale. When one image was matched against rotated copies of itself, recognition held up to 10 or 15 degrees and then dropped steeply.

[BRISK](/atlas/brisk) estimates both. It finds corners with the score of the [FAST](/atlas/fast-corner-detector) segment test across the layers of an image pyramid, which gives a scale. A fixed pattern of 60 smoothed samples is scaled to it, pairs of distant samples give an orientation, and pairs of nearby samples on the turned pattern give 512 bits. [ORB](/atlas/orb) is another method that adds an orientation to bits of this kind. On one 800 × 640 image and one core of a 2.67 GHz processor, the BRISK authors report 39.3 ms for 1051 keypoints and 667 ms for 1557 SURF keypoints, detection and description together. Per keypoint this is 0.037 and 0.43 ms.

Estimating scale and orientation has a cost where neither changes. On such a pair of their test images, a version of BRISK without both, and BRIEF on the same points, reach a recall of about 0.83 to 0.85 at a precision of 0.6, read from the published curves. The full method, with its own keypoints, reaches about 0.54. On the other image pairs the order of BRISK, SURF and SIFT changes from one to the next. In all three, what counts as a point and how its description is formed are fixed by design.

## Learned points, learned matching

[SuperPoint](/atlas/superpoint) trains one network to detect points and to describe them. A shared encoder feeds one output for interest points and another for descriptors. It learns from synthetic shapes first, and then from real images whose points are collected over many random warps, without hand-labelled keypoints. On the HPatches image pairs, at 480 × 640 pixels with at most 1000 points and a threshold of 3 pixels, the paper reports a nearest-neighbour mean average precision of 0.821, against 0.694 for SIFT and 0.735 for ORB. In the same test SIFT places its points more precisely, with a mean localisation error of 0.833 pixels against 1.158. SuperPoint returns integer pixels, and its authors name the sub-pixel step of SIFT as the likely reason.

Nearest-neighbour search treats every point on its own. [SuperGlue](/atlas/superglue) instead passes the points and descriptors of both images through a graph network, with attention within each image and between the two, and solves for one assignment in which a point may also stay unmatched. The matches are judged by the relative pose of the two cameras computed from them. The pose AUC at 20 degrees is the normalised area, up to that limit, under the curve of the share of image pairs against the angular error. With SuperPoint features on the indoor ScanNet pairs it is 51.84 %, against 43.85 % for nearest neighbours filtered by OANet, a network that rejects outliers. [LightGlue](/atlas/lightglue) keeps the attention between points and can stop early on easy pairs.

Such a matcher can only pair what the detector found. On a surface with little texture there may be few points to pair.

## Matching without a detector

[LoFTR](/atlas/loftr) has no keypoint detector. It relates the cells of a coarse grid over both images by attention, keeps confident mutual nearest neighbours and refines each one in the second image to a sub-pixel position. Its authors report matches in areas of low texture, where detectors usually struggle to find points that repeat.

[RoMa](/atlas/roma) estimates a dense warp: for every pixel of the first image a position in the second, with a certainty that a match exists. Its coarse features come from [DINOv2](/atlas/dinov2), a pretrained network that is kept frozen, and its fine features from a separate convolutional network. A pose solver receives matches sampled from the warp. On the outdoor MegaDepth-1500 pairs the RoMa paper reports a pose AUC at 5, 10 and 20 degrees of 62.6, 76.7 and 86.3 %, against 52.8, 69.2 and 81.2 % for LoFTR.

Both methods relate two images. A video has many, and in some of them the point may be behind something else.

## Every frame of a video

[Point tracking](/atlas/point-tracking) takes a video and a point in one of its frames, and asks for the position and the visibility of that point in the others. Adding up the [optical flow](/atlas/optical-flow) between neighbouring frames has two weaknesses. No step compares the current frame with the queried one, so an accumulated error is neither detected nor corrected. While the point is hidden, the flow at its position describes what hides it.

[TAPIR](/atlas/tapir) first matches the queried point against every frame independently, so it can find the point again after an occlusion, and then refines the whole track with convolutions along time. [CoTracker](/atlas/cotracker) has no such matching stage. It refines the tracks of many points together in overlapping windows of 8 frames. Its authors argue that points on one object, or under one camera motion, carry information about each other.

The TAP-Vid benchmark scores position and visibility together as the average Jaccard, in percent. With each point queried once, on its first visible frame, TAPIR reaches 56.2 and CoTracker 62.2 on the DAVIS videos, and 49.6 and 48.8 on the Kinetics videos. The protocols differ. CoTracker receives one benchmark point at a time together with 89 support points of its own choice, and without them it scores 55.6 on DAVIS. DAVIS is also not a held-out set: the TAPIR authors selected their model "primarily by observing DAVIS", and the CoTracker authors chose the number of support points on it. KLT is in neither comparison.

## What the scores leave open

TAP-Vid measures positions after resizing each video to 256 × 256 pixels, with thresholds of 1, 2, 4, 8 and 16 pixels. All errors below one pixel therefore count the same. The released evaluation code does not keep the aspect ratio. From the sizes alone, one pixel of that frame spans 7.5 pixels horizontally and 4.2 vertically in a 1920 × 1080 source. The reference has limits too. Two independent annotations of the DAVIS videos differ by 1.46 pixels on average at 256 × 256, and they agree within one pixel for 51.8 % of the points.

The average Jaccard gives no mean error and no bias, and neither does the share of points within the thresholds, which the benchmark also reports. A tracker with a high score may or may not place a point to a fraction of a source pixel, and the score does not say which. For a measurement, the distance between tracked and reference positions has to be measured separately, in pixels of the source video, against a reference that is finer than the required precision.
