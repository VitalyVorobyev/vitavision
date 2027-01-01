---
title: 'Locate, Measure, Guide'
summary: 'An image guides a robot in one of two ways: as a measurement that passes through a chain of calibrations, or as an error that the movement reduces. The choice decides which errors end up in the final position and which, if the loop converges, only affect the way there.'
tagline: 'How an image becomes a movement, and where the error of each step ends up.'
tags:
  - robotics
  - template-matching
  - visual-servoing
date: '2027-01-01'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: locate
    label: Locate the part
  - id: measure
    label: Measure it
  - id: relate
    label: Camera and robot
  - id: guide
    label: Guide the movement
nodes:
  - id: fast-normalized-cross-correlation
    page: fast-normalized-cross-correlation
    area: locate
    role: foundational
    takeaway: 'Finds a template by its correlation coefficient at every position of a search window. The output is an image position; rotation, scale and perspective are outside the model.'
  - id: shape-based-matching
    page: shape-based-matching
    area: locate
    role: milestone
    takeaway: 'Finds a part by the directions of its edges and returns a position and an angle in the image, also when part of the object is hidden.'
    remark: 'The paper reports 1/22 pixel and 1/12 degree on real images, without the object, the image size or the error statistic.'
  - id: point-pair-feature-matching
    page: point-pair-feature-matching
    area: locate
    role: milestone
    takeaway: 'Finds the 3-D pose of a known object in a point cloud by voting with pairs of oriented points. It needs a model of the surface and no initial pose.'
    remark: 'The poses from the accumulator are approximate and are improved by clustering and averaging.'
  - id: object-pose-estimation
    page: object-pose-estimation
    area: locate
    role: concept
    takeaway: 'Surveys methods that return the full pose of an object in the camera frame, including learned ones that accept an object at test time from a CAD model or a set of reference images.'
    remark: 'The BOP benchmark counts a pose as correct with a misalignment tolerance of 20 mm by default.'
  - id: trujillo-partial-area-edge
    page: trujillo-partial-area-edge
    area: measure
    role: milestone
    takeaway: 'Places an edge inside a pixel from the areas the two sides cover. It refines edge pixels that are already known and needs a window with one edge and two homogeneous sides.'
  - id: pose-estimation
    page: pose-estimation
    area: measure
    role: concept
    takeaway: 'Turns measured image points and a known 3-D model into the pose of the camera. Needs the intrinsics, and a planar target often leaves two local minima.'
    remark: 'The pose is the feature that position-based servoing regulates, and its noise enters the control law.'
  - id: hand-eye-calibration
    page: hand-eye-calibration
    area: relate
    role: concept
    takeaway: 'Gives the fixed transform between the camera and the robot hand. A pose measured by the camera passes through it before the robot can use it.'
    remark: 'In visual servoing a coarse estimate of the same transform is often sufficient.'
  - id: tsai-lenz-handeye
    page: tsai-lenz-handeye
    area: relate
    role: milestone
    takeaway: 'Solves for the rotation first and the translation second. The error of the translation is dominated by the rotation error times the distance from camera to target, and by the travel of the gripper between stations.'
    remark: 'The robot''s own positioning error can be very large and dominate, so the robot may need calibration first.'
  - id: visual-servoing
    page: visual-servoing
    area: guide
    role: concept
    takeaway: 'Uses the image in the feedback loop of the robot. Schemes differ in whether the error is formed between poses, between image features, between both, or between whole images.'
  - id: image-based-visual-servoing
    page: image-based-visual-servoing
    area: guide
    role: milestone
    takeaway: 'Forms the error between current and desired image features. Depths and the hand-eye transform enter only where the error is turned into a velocity; the intrinsics also enter the feature coordinates.'
  - id: hybrid-2-5d-visual-servoing
    page: hybrid-2-5d-visual-servoing
    area: guide
    role: milestone
    takeaway: 'Regulates a rotation from a homography and the image position of one point. Under errors of the intrinsics the estimated error is zero exactly when the true one is.'
    remark: 'The analysis assumes that the intrinsics do not change after the desired image is acquired.'
  - id: photometric-visual-servoing
    page: photometric-visual-servoing
    area: guide
    role: milestone
    takeaway: 'Uses the intensity of every pixel as the error, so no feature is located at all. In the comparison of the paper it ends 0.07 mm from the goal, below the robot precision of 0.1 mm, against 0.87 and 1.28 mm with SURF points.'
    remark: 'Only local convergence is established.'
  - id: q-built-in-error
    question: 'When the loop has stopped, which part of the remaining position error can the camera still see, and which part was built in with the goal image?'
    area: guide
    role: question
edges:
  - from: fast-normalized-cross-correlation
    to: shape-based-matching
    type: contrast
    label: grey values vs edges
  - from: shape-based-matching
    to: point-pair-feature-matching
    type: bridge
    label: from plane to space
  - from: object-pose-estimation
    to: point-pair-feature-matching
    type: prerequisite
    label: pose of an object
  - from: shape-based-matching
    to: trujillo-partial-area-edge
    type: bridge
    label: where to measure
  - from: pose-estimation
    to: object-pose-estimation
    type: prerequisite
  - from: trujillo-partial-area-edge
    to: pose-estimation
    type: bridge
    label: measured features
  - from: pose-estimation
    to: hand-eye-calibration
    type: prerequisite
    label: camera motions
  - from: hand-eye-calibration
    to: tsai-lenz-handeye
    type: prerequisite
  - from: hand-eye-calibration
    to: visual-servoing
    type: bridge
    label: a coarse one will do
  - from: pose-estimation
    to: visual-servoing
    type: prerequisite
    label: pose as the error
  - from: visual-servoing
    to: image-based-visual-servoing
    type: prerequisite
  - from: visual-servoing
    to: hybrid-2-5d-visual-servoing
    type: prerequisite
  - from: visual-servoing
    to: photometric-visual-servoing
    type: prerequisite
  - from: image-based-visual-servoing
    to: hybrid-2-5d-visual-servoing
    type: contrast
    label: points vs partial pose
  - from: photometric-visual-servoing
    to: q-built-in-error
    type: bridge
    label: open question
lenses:
  - id: overview
    title: Overview
    coords:
      fast-normalized-cross-correlation:
        - 1.1
        - 0
      shape-based-matching:
        - 2.5
        - 0
      point-pair-feature-matching:
        - 3.9
        - 0
      object-pose-estimation:
        - 5.4
        - 0
      pose-estimation:
        - 3.5
        - 1
      trujillo-partial-area-edge:
        - 4.9
        - 1
      tsai-lenz-handeye:
        - 0
        - 2
      hand-eye-calibration:
        - 1.4
        - 2
      visual-servoing:
        - 3.1
        - 3
      image-based-visual-servoing:
        - 0.6
        - 4
      hybrid-2-5d-visual-servoing:
        - 2
        - 4
      photometric-visual-servoing:
        - 4.2
        - 4
      q-built-in-error:
        - 5.4
        - 4
  - id: metric-chain
    title: The image as a measurement
    coords:
      trujillo-partial-area-edge:
        - 4.3
        - 0
      pose-estimation:
        - 2.9
        - 0
      tsai-lenz-handeye:
        - 0
        - 1
      hand-eye-calibration:
        - 1.3
        - 1
      visual-servoing:
        - 2.7
        - 2
  - id: image-error
    title: The image as an error
    coords:
      visual-servoing:
        - 2.4
        - 0
      image-based-visual-servoing:
        - 0
        - 1
      hybrid-2-5d-visual-servoing:
        - 1.4
        - 1
      photometric-visual-servoing:
        - 3.2
        - 1
      q-built-in-error:
        - 4.5
        - 1
steps:
  - title: A match gives a starting point
    anchor: a-match-gives-a-starting-point
    claim: 'Template matching returns where a known picture fits best: a position for correlation, a position and an angle for shape-based matching. Both are measured in the image, and a robot can use them only after something relates the image to its own coordinates.'
    focus:
      - fast-normalized-cross-correlation
      - shape-based-matching
  - title: When the part leaves the plane
    anchor: when-the-part-leaves-the-plane
    claim: 'For parts in any orientation the template is replaced by a 3-D model and the output by a full pose. Geometric voting and learned estimators both provide it. The default tolerance of a common benchmark, 20 mm, suits finding a part better than placing it.'
    focus:
      - point-pair-feature-matching
      - object-pose-estimation
  - title: The measurement needs the match
    anchor: the-measurement-needs-the-match
    claim: 'Subpixel edge measurement refines a position that is already roughly known, in a window with a single edge. The match decides where that window is placed, and pose estimation turns the measured points into a pose.'
    focus:
      - shape-based-matching
      - trujillo-partial-area-edge
      - pose-estimation
  - title: 'Look, then move'
    anchor: look-then-move
    claim: 'If the robot moves to a computed position without looking again, the errors of the camera, the hand-eye transform and the robot all remain in the result, and an angular error grows with the working distance.'
    focus:
      - hand-eye-calibration
      - tsai-lenz-handeye
  - title: A pose in the loop
    anchor: a-pose-in-the-loop
    claim: 'Repeating the measurement during the movement removes errors that the camera can see. If the quantity fed back is a pose, errors of the pose estimate remain in the position reached.'
    focus:
      - visual-servoing
      - pose-estimation
  - title: An error formed in the image
    anchor: an-error-formed-in-the-image
    claim: 'When current and desired features are compared in the image, coarse depth and calibration change the path and not the pose reached, if the loop converges on a still target and the goal image comes from the same, unchanged camera. Poor values can make the loop unstable.'
    focus:
      - image-based-visual-servoing
      - visual-servoing
      - hand-eye-calibration
  - title: Part of a pose, or every pixel
    anchor: part-of-a-pose-or-every-pixel
    claim: 'The 2 1/2 D scheme adds a partial pose and keeps the property that its error vanishes only at the goal. Photometric servoing compares whole images and no longer locates features. The first still needs its points in view, the second a start near enough to converge.'
    focus:
      - hybrid-2-5d-visual-servoing
      - photometric-visual-servoing
  - title: Where the robot stops
    anchor: where-the-robot-stops
    claim: 'Once a loop closed in the image has converged, the position rests on the measurement at the goal and on the goal image itself. Calibration decides whether and how the robot arrives there.'
    focus:
      - photometric-visual-servoing
      - trujillo-partial-area-edge
      - q-built-in-error
---

A camera that guides a robot answers three questions in turn: where the part is, how exactly its position is known, and how the robot should move. The methods for each come from different fields and are usually judged by their own accuracy. For the movement, something else matters as well, namely what happens to the error of each step afterwards. Some errors are carried into the final position, and others are corrected on the way. Which of the two applies depends less on the single methods than on the place where the image enters the movement.

## A match gives a starting point

The simplest way to find a part is to compare the image with a picture of it. [Normalised cross-correlation](/atlas/fast-normalized-cross-correlation) returns the position at which a template fits best. [Shape-based matching](/atlas/shape-based-matching) returns a position and an angle, also when the part is partly hidden. [Measuring With a Camera](/atlas/narratives/measuring-with-a-camera) explains how the two differ and when each applies. For a movement, the form of the answer matters.

Steger reports an accuracy of 1/22 pixel and 1/12 degree for shape-based matching on real images, without stating the object, the image size or the statistic. Even taken at face value, these are numbers in the image. A position in pixels becomes a position for the robot only through a camera calibration, a known plane or distance, and a transform to the robot. Each of them contributes an error of its own, and the quality of the match says nothing about them.

## When the part leaves the plane

Both methods assume that the part looks like its template up to a shift and a rotation in the image. Parts in a bin do not. [Point-pair features](/atlas/point-pair-feature-matching) describe the surface of a known object by pairs of points with normals. Pairs from the scene vote for poses, and the result is a rigid transform in space, with no initial guess. The voting works with angles in steps of 12 degrees and, in the paper's tests on real scans, distances in steps of 2.5 or 4 % of the model diameter. The poses it gives are approximate and are then clustered and averaged.

Learned methods extend this to objects that were not part of the training. The survey page on [object pose estimation](/atlas/object-pose-estimation) lists estimators that accept a CAD model at the moment of use, and one that also works from about 16 reference images with known poses. They complement the older methods more than they replace them, because input and object knowledge differ from one to the next.

How closely such a pose is expected to fit can be read from the benchmark. BOP counts a pose as correct if the surface distance stays within a tolerance over enough of the visible part, and its default for robotic manipulation is 20 mm. That is a criterion for finding an object and not a limit on what a method can reach. It does mean that a score in this field does not tell whether a part can be inserted or only picked up. For the finer task the pose is again a starting point.

## The measurement needs the match

A finer measurement uses less of the image and more knowledge about it. The [partial-area method](/atlas/trujillo-partial-area-edge) takes pixels already known to lie on an edge and computes where the edge passes through them. In its basic form it requires that the window contains one edge, close to a curve of second order, with homogeneous intensity on both sides. A match supplies exactly this kind of knowledge. If the pose of the part is roughly known, the places where a single clean edge can be expected are known too.

The gain is real but depends on the image. On a simulated circle with noise of variance 1 % of the contrast the average position error is 0.013 px. On a photograph of a printed disk with a radius of 24 pixels, the edge orientation is still wrong by 2.7 degrees RMS after a hundred iterations. Many edge points reduced to a line or a circle give a feature, and several features with known positions on the part give its pose. [Pose estimation](/atlas/pose-estimation) does this last step from at least four points and the intrinsics of the camera. Its errors are not simply those of the points. For a planar target the cost often has two minima, and with 2 px of noise more than a third of the nearly frontal cases in one synthetic test keep two solutions. A small image error can then become a wrong pose, and pose is the quantity a robot is given.

## Look, then move

The direct way to use the result is to compute the target position once and move there. The pose of the part in the camera frame is multiplied by the transform between camera and hand, which [hand-eye calibration](/atlas/hand-eye-calibration) provides, and by the pose of the hand, which comes from the robot's kinematics. The tutorial of [Hutchinson, Hager and Corke](/papers/hutchinson1996-tutorial) describes the consequence: with open-loop looking and then moving, the accuracy depends directly on the accuracy of the visual sensor and of the robot. No later observation corrects an error in any factor.

Angles deserve particular attention, because distance multiplies them. In the analysis of [Tsai and Lenz](/atlas/tsai-lenz-handeye), the error of the hand-eye translation is dominated by two terms: the rotation error times the distance from the camera to the calibration target, and the travel of the gripper between stations. They advise keeping both distances small. The same arithmetic applies to the part. On a real robot, camera poses predicted from a calibration with 10 stations are wrong by about 2.9 mrad, and this includes the robot's own error. The paper does not convert this into a distance; multiplied by half a metre it gives about 1.4 mm. A measurement to a hundredth of a pixel does not help against that. The page adds that the robot's own positioning error can be very large and dominate, so that the robot may have to be calibrated first.

This arrangement is still attractive. It needs one image, no fast processing and no goal image, and it can move to any position that can be computed. Its accuracy is the accuracy of the chain.

## A pose in the loop

[Visual servoing](/atlas/visual-servoing) repeats the measurement during the movement and lets the controller reduce the difference between the current and the desired state. In the position-based form the state is a pose: pose estimation runs in every cycle, and the camera is driven along the remaining translation and rotation. With a perfect estimate the camera can follow a straight line.

Feedback removes what the measurement shows, and the measurement is still a pose computed from a calibrated camera and a model of the object. Chaumette and Hutchinson state that a correct pose estimate is crucial here, since it appears in the error and in the matrix that converts the error into a velocity, and that coarse estimates also affect the pose reached after convergence. Small errors of the image points can lead to pose errors that matter for accuracy and stability. The robot then stops where the estimated pose equals the desired one, which need not be where the true pose does.

What the camera observes makes a difference as well. A system that sees only the target has to rely on the hand-eye transform and the kinematics for the position of its tool. A system that sees the target and the end-effector is less sensitive to calibration, but it has to keep both in view. Hutchinson and co-authors call the first endpoint open-loop, even though the camera is part of a feedback loop.

## An error formed in the image

[Image-based servoing](/atlas/image-based-visual-servoing) skips the pose. The goal is given as an image taken from the desired camera pose, and the error is the difference between current and desired feature positions in the image. The controller still needs a matrix that turns this difference into a camera velocity. The matrix contains the depth of the points, and the intrinsics enter through the feature coordinates. The transform between camera and hand is also needed to pass the velocity to the robot.

These quantities now act in another place. They determine in which direction and how fast the robot moves, while the goal is an image. Chaumette and Hutchinson conclude, for the 3-D parameters in the matrix, that coarse estimates only perturb the trajectory and do not change the pose reached, while poor ones can make the system unstable. They also note that a coarse camera-to-hand transform is sufficient in visual servoing, the same transform that limits the accuracy of the open chain. This holds under three conditions: the loop converges, the target stands still, and the goal image comes from the same camera with unchanged intrinsics. It follows that calibration errors then move from the final position to the path and, if they are large, to the question whether the robot arrives.

The price is paid far from the goal. Features can leave the image, and with more than six feature coordinates there can be configurations where the computed velocity is zero and the error is not. Chaumette shows a case that stops far from the desired pose with only about one pixel left in each coordinate, so a small error in the image does not prove that the robot has arrived. This also explains what the match is for in such a system: it has to bring the camera close enough for the loop to converge, and accuracy beyond that does not reach the final position.

## Part of a pose, or every pixel

The schemes that came later differ in how much geometry they compute. [2 1/2 D servoing](/atlas/hybrid-2-5d-visual-servoing) estimates a homography between the current and the desired image, takes the rotation from it, and controls the translation with the image position of one point and a depth ratio. It computes a partial pose and still compares two images. Malis and co-authors show that, under errors of the intrinsics, the estimated error is a linear function of the true one and is zero only when the true one is. In their experiment the scheme converges with an error of 20 % in the intrinsics and of 5 cm and 5 degrees per axis in the hand-eye transform, although the estimated rotation and direction of translation are then wrong by up to about 7 and 9 degrees. The distance to the target plane may also be wrong by a large factor. With exact intrinsics, a true value of 50 cm and a vision angle of 20 degrees, any estimate between 12 and 211 cm satisfies their stability condition; in an example with large errors of the intrinsics the range shrinks to 23 to 85 cm. The analysis assumes that the intrinsics stay the same after the desired image is taken. The homography makes the method more sensitive to image noise than servoing on the points themselves.

[Photometric servoing](/atlas/photometric-visual-servoing) goes the other way and compares the intensities of all pixels. Nothing is found, matched or measured in the sense of the earlier chapters. One coarse depth serves for the whole image. In the paper's comparison, from the same start, the final translation error is 0.07 mm, below the robot precision of 0.1 mm, against 0.87 and 1.28 mm for two controllers that use SURF points. Only local convergence is established, although the camera starts more than 20 cm from the goal in this comparison, and the simplest form of the method assumes that the brightness of a surface point does not change.

## Where the robot stops

When a loop closed in the image has converged to the goal, the precision of the robot still limits the result, and two further sources of error remain. One is the measurement at the goal. In another run of the photometric paper, which ended about 0.4 mm from the goal, the intensity difference falls only to the noise of the camera, a mean of 2.2 grey levels. With points or edges the limit is how well they are located, and at this stage subpixel methods have their place, in an image close to the desired one. The other is motion. If the target moves and the controller does not know it, the error settles at a value proportional to the unmodelled motion and inversely proportional to the gain. The gain cannot be raised freely, because delay in the visual loop destabilises it; the tutorial contrasts joint controllers running at 14 or 28 ms with vision at 33 or 40 ms.

It follows that the chain of the fourth chapter and the loop of the sixth distribute the same errors differently. In the chain, calibration sets the final accuracy and a match must be as good as the task. In an image loop that converges, calibration shapes the path, the match sets the start, and the measurement at the goal sets the end.

One thing the loop cannot correct is its own reference. It drives the camera to the view in the goal image, and if that image was taken with a part that sits differently in its fixture or a camera whose focus was changed later, the loop converges to the wrong place with a small error. When the loop has stopped, which part of the remaining position error can the camera still see, and which part was built in with the goal image?
