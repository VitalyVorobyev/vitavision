---
title: Local Versus Global Motion
summary: 'Brightness gives one equation per pixel for two unknowns. Windows, smoothness terms, median filters and networks supply the rest, until local and global describe the search for a match.'
tagline: 'One equation, two unknowns, from a window of 1981 to a match over the whole image.'
tags:
  - optical-flow
  - motion
  - classical
  - deep-learning
date: '2027-01-01'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: constraint
    label: Constraint
  - id: window
    label: Local window
  - id: field
    label: Whole field
  - id: learned
    label: Networks
nodes:
  - id: optical-flow
    page: optical-flow
    area: constraint
    role: origin
    takeaway: 'Brightness constancy gives one equation per pixel for two velocity unknowns, so every estimator has to add a second constraint from somewhere.'
    remark: 'It can be a common motion over a window, a smoothness prior on the field, or a function learned from data.'
  - id: lucas-kanade
    page: lucas-kanade
    area: window
    role: milestone
    takeaway: 'Assumes one motion over a window and solves the least-squares system of its pixels by iteration.'
    remark: 'On a single edge or a blank patch the matrix is rank deficient and the update is ill defined. A window that straddles two motions lands between them.'
  - id: horn-schunck
    page: horn-schunck
    area: field
    role: milestone
    takeaway: 'Adds a quadratic smoothness term over the whole image, so that flow from textured regions spreads into uniform ones and the field is dense.'
    remark: 'The same smoothness acts across object boundaries. In synthetic tests the errors are worst on an occluding boundary, and where motion is much larger than a pixel.'
  - id: farneback-optical-flow
    page: farneback-optical-flow
    area: window
    role: milestone
    takeaway: 'Fits a quadratic polynomial to every neighbourhood of both frames and solves for the shift from the change of the coefficients, averaged over a window.'
    remark: 'Dense, with no global smoothness term. The window smooths motion boundaries.'
  - id: inverse-compositional-alignment
    page: inverse-compositional-alignment
    area: window
    role: bridge
    takeaway: 'Linearises on the template instead of on the image, so that the Hessian of a parametric alignment is computed once.'
    remark: 'The warps must form a group and the start must be close. It aligns a template and gives no dense field.'
  - id: black-anandan-robust-flow
    page: black-anandan-robust-flow
    area: field
    role: bridge
    takeaway: 'Replaces quadratic penalties by redescending estimators, so that the constraints of a second motion lose influence on the estimate.'
    remark: 'The energy is non-convex. A continuation from a convex start works well in practice and does not guarantee the global minimum.'
  - id: brox-warping-flow
    page: brox-warping-flow
    area: field
    role: milestone
    takeaway: 'States grey value and gradient constancy without linearising them and linearises only inside the solver, which turns out to warp.'
    remark: 'The convex penalty needs no continuation. The model has no occlusion handling.'
  - id: tv-l1-optical-flow
    page: tv-l1-optical-flow
    area: field
    role: milestone
    takeaway: 'Splits an L1 data term and total variation into a thresholding step at each pixel and a denoising step for each flow component.'
    remark: 'Both steps use only nearest neighbours, which suits graphics processors. Raw intensities are compared, so a brightness offset biases the flow.'
  - id: classic-nl-flow
    page: classic-nl-flow
    area: field
    role: milestone
    takeaway: 'Filters the flow after each warping step with a median weighted by distance, colour and occlusion, on top of a robust energy.'
    remark: 'The plain median lowers the error and raises the original energy. A non-local term accounts for it.'
  - id: flownet
    page: flownet
    area: learned
    role: milestone
    takeaway: 'A convolutional network regresses the flow field from two frames, trained on rendered pairs with known flow.'
    remark: 'Without a variational refinement its raw output is inaccurate for small motions.'
  - id: pwc-net
    page: pwc-net
    area: learned
    role: milestone
    takeaway: 'Builds a pyramid of learned features, warping and a cost volume over a small search range into the network.'
    remark: 'Small, fast objects are a failure that its authors report.'
  - id: raft
    page: raft
    area: learned
    role: frontier
    takeaway: 'Computes the correlation of all pairs of features once and refines a single flow field with a recurrent unit that looks up values near the current estimate.'
    remark: 'Memory for the stored correlations grows with the square of the pixel count, unless they are computed on demand.'
  - id: gmflow
    page: gmflow
    area: learned
    role: frontier
    takeaway: 'Matches every feature of the first frame against all of the second with a softmax, then propagates flow to unmatched pixels by self-attention.'
    remark: 'With two frames, lower error than RAFT on the Sintel test set and higher on the KITTI 2015 test set.'
  - id: q-smoothness-prior
    question: "Is a smoothness prior still needed once the update rule is learned, or has it simply moved into the network's weights?"
    area: learned
    role: question
  - id: q-error-at-the-point
    question: 'How large is the flow error at the point one measures, and what does an average end-point error say about it?'
    area: constraint
    role: question
edges:
  - from: optical-flow
    to: lucas-kanade
    type: prerequisite
  - from: optical-flow
    to: horn-schunck
    type: prerequisite
  - from: lucas-kanade
    to: horn-schunck
    type: contrast
    label: parallel
  - from: lucas-kanade
    to: farneback-optical-flow
    type: contrast
    label: quadratic models
  - from: lucas-kanade
    to: inverse-compositional-alignment
    type: contrast
    label: Hessian computed once
  - from: lucas-kanade
    to: black-anandan-robust-flow
    type: evolution
    label: robust penalties
  - from: horn-schunck
    to: black-anandan-robust-flow
    type: evolution
    label: robust penalties
  - from: horn-schunck
    to: brox-warping-flow
    type: evolution
    label: not linearised
  - from: horn-schunck
    to: tv-l1-optical-flow
    type: evolution
    label: L1 and TV
  - from: brox-warping-flow
    to: tv-l1-optical-flow
    type: contrast
    label: smooth or split
  - from: black-anandan-robust-flow
    to: classic-nl-flow
    type: evolution
    label: plus median
  - from: flownet
    to: pwc-net
    type: evolution
    label: correlation and loss
  - from: brox-warping-flow
    to: pwc-net
    type: bridge
    label: warps learned features
  - from: pwc-net
    to: raft
    type: contrast
    label: speed or error
  - from: raft
    to: gmflow
    type: contrast
    label: local or global search
  - from: raft
    to: q-smoothness-prior
    type: bridge
    label: open question
  - from: gmflow
    to: q-smoothness-prior
    type: bridge
    label: propagation layer
  - from: optical-flow
    to: q-error-at-the-point
    type: bridge
    label: averages
lenses:
  - id: overview
    title: Overview
    coords:
      inverse-compositional-alignment:
        - 7.5
        - 0
      farneback-optical-flow:
        - 4
        - 1
      q-smoothness-prior:
        - 31
        - 1
      lucas-kanade:
        - 0
        - 2
      classic-nl-flow:
        - 10.5
        - 2
      gmflow:
        - 25.5
        - 2
      optical-flow:
        - 0
        - 3
      horn-schunck:
        - 1
        - 3
      black-anandan-robust-flow:
        - 2.5
        - 3
      raft:
        - 19
        - 3
      tv-l1-optical-flow:
        - 8.5
        - 4
      pwc-net:
        - 13.5
        - 4
      q-error-at-the-point:
        - 1
        - 5
      brox-warping-flow:
        - 4
        - 5
      flownet:
        - 12
        - 5
steps:
  - title: One Equation, Two Unknowns
    anchor: one-equation-two-unknowns
    claim: 'Brightness constancy gives one equation per pixel for two velocity unknowns. Every estimator adds something: a common motion over a window, a smoothness prior, or a function learned from data.'
    focus:
      - optical-flow
  - title: Two 1981 Answers
    anchor: two-1981-answers
    claim: 'Lucas-Kanade takes the second constraint from a small window, Horn-Schunck from the smoothness of the whole field. A few textured windows call for the first. For a dense field with smooth motion of about a pixel, the second can be enough.'
    focus:
      - lucas-kanade
      - horn-schunck
  - title: The Local Answer Grows
    anchor: the-local-answer-grows
    claim: 'Farnebäck compares quadratic models of the two frames inside a window and gets a dense field. The inverse compositional form keeps one parametric warp and computes its Hessian once.'
    focus:
      - farneback-optical-flow
      - inverse-compositional-alignment
      - lucas-kanade
  - title: Making the Prior Robust
    anchor: making-the-prior-robust
    claim: 'Where two motions meet, the constraints of one are gross errors for the other. Black and Anandan give such errors less influence, in the data term and in the smoothness term.'
    focus:
      - black-anandan-robust-flow
  - title: Large Motion
    anchor: large-motion
    claim: 'Brox and coauthors linearise late, and warping follows from the solver. TV-L1 splits a non-differentiable energy into a step at each pixel and a denoising step, which ran at video rate on small images on a graphics processor in 2007.'
    focus:
      - brox-warping-flow
      - tv-l1-optical-flow
  - title: What Mattered in Practice
    anchor: what-mattered-in-practice
    claim: 'A median filter on the flow after each warping step lowers the error and raises the energy being minimised. A non-local term explains this, and weighting it by colour and occlusion gives Classic+NL.'
    focus:
      - classic-nl-flow
  - title: The Prior Becomes Learned
    anchor: the-prior-becomes-learned
    claim: 'FlowNet regresses flow with a network trained on rendered pairs. PWC-Net builds a pyramid, warping and a limited search into the network, over learned features.'
    focus:
      - flownet
      - pwc-net
  - title: Local Search or Global Matching
    anchor: local-search-or-global-matching
    claim: 'RAFT stores the correlation of all pairs and reads it by local steps. GMFlow matches over the whole image at once. Local and global now describe where a match is searched.'
    focus:
      - raft
      - gmflow
  - title: What Is Still Open
    anchor: what-is-still-open
    claim: 'Without a smoothness term in its loss, GMFlow still spreads flow from matched to unmatched pixels. And a benchmark average does not say how large the error is at the point that one measures.'
    focus:
      - gmflow
      - q-smoothness-prior
      - q-error-at-the-point
---

Two frames show a scene a moment apart, and what one pixel shows in the first may sit elsewhere in the second. This narrative follows one difficulty through four decades: brightness alone does not say where. Each method takes the missing information from somewhere else, and that choice explains part of its failures.

## One Equation, Two Unknowns

[Optical flow](/atlas/optical-flow) is the apparent motion of image brightness between two frames, caused by motion of the scene or of the camera. An estimator assigns to a pixel of the first frame a displacement $(u, v)$ to its position in the second. Shading, reflections and occlusion can make this image motion differ from the projected motion of the surfaces.

The usual starting point is that the brightness of a moving point stays the same. Expanded to first order, this gives one linear equation at every pixel,

$$
I_x u + I_y v + I_t = 0,
$$

for two unknowns. The equation describes a line in the $(u, v)$ plane. It fixes only the *normal flow*, the component along the image gradient. This is the aperture problem: a single straight edge, seen through a finite window, shows how fast it moves across itself and not how fast it slides along itself. The full vector needs gradient directions that span two dimensions, or a prior on the field.

The expansion brings a second limit. It assumes that the image changes linearly over the displacement, so it holds for small motion only.

Every estimator therefore adds something to the equation: a common motion over a window, a smoothness prior on the field, or a function learned from data. The first two of these appear in the same year.

## Two 1981 Answers

[Lucas-Kanade](/atlas/lucas-kanade) borrows the missing constraint from a small neighbourhood. All pixels of a window are assumed to share one velocity, and their equations are solved together by least squares. The $2 \times 2$ matrix of that system is the [structure tensor](/atlas/structure-tensor) of the window. On a blank patch or a single edge it is rank deficient and the update is ill defined. Lucas and Kanade left the choice of windows open, and later trackers reject such windows by a threshold on the smaller eigenvalue. The solution is iterative and needs a start close to the answer. For a sinusoid the iteration converges from an initial error below half a wavelength, and low-pass filtering widens this range at the cost of small detail.

[Horn-Schunck](/atlas/horn-schunck) borrows the constraint from the opposite end of the scale. One energy over the whole image adds the squared residual of the brightness equation to the squared gradients of $u$ and $v$. Its minimisation by iteration carries flow from textured regions into uniform ones, and the result is a dense field. Information travels step by step, so the number of iterations has to exceed the width in pixels of the largest uniform region. The same averaging acts across object boundaries. In the authors' synthetic tests, the worst errors lie on the occluding boundary for a rotating cylinder and sphere and, for a vortex and a sink, where velocities are much larger than one pixel per frame.

The two remain different tools. A few textured windows, or one parametric warp with a close initial estimate, call for the window method. The global model fits when a dense field is needed, the motion is smooth and about a pixel, and the simplest model of this kind is enough.

## The Local Answer Grows

[Farnebäck optical flow](/atlas/farneback-optical-flow) (2003) also works in a window and changes what is compared inside it. Every neighbourhood of both frames is approximated by a quadratic polynomial. A translation changes the coefficients of such a polynomial in a known way, so every pixel gives a $2 \times 2$ linear constraint on the displacement. These constraints are averaged over a window, and the estimate is iterated. The result is a dense field with a residual that serves as a reversed confidence, without any global smoothness term. The window still has its price: it smooths motion boundaries, which the author names as the main weakness. A user of the OpenCV function gets a variant. By default it averages with a box window, and it runs several scales, unlike the setup of the paper's experiments.

[Inverse compositional alignment](/atlas/inverse-compositional-alignment) (Baker and Matthews, 2004) goes the other way, toward one parametric warp of a fixed template. The Lucas-Kanade form linearises on the image, and its Hessian changes with the current estimate. The inverse compositional form linearises on the template and composes the warp with the inverted increment. The Hessian is then computed once, and to first order the steps are the same. The condition is that the warps form a group. Affine warps and homographies do, piecewise affine warps do not. [SVO](/atlas/svo) uses the form to estimate a camera pose from sparse image patches.

Neither method has a remedy for two motions that share a window. An answer to that problem is older than both.

## Making the Prior Robust

Where two motions meet, the constraints of one are gross errors for the other. A quadratic penalty lets such outliers dominate. [Black and Anandan](/atlas/black-anandan-robust-flow) (1996) replace it, in the data term and in the smoothness term, by a redescending estimator such as the Lorentzian. Beyond a threshold, the influence of a residual falls as the residual grows.

The energy is then non-convex. The scale of the estimator starts large enough that the objective is convex and is lowered in stages. This works well in practice but does not guarantee the global minimum. Large motion is handled with an image pyramid and warping.

Both terms have to be robust. With only the smoothness term robust, the data term stays quadratic and the error can be higher than with two quadratic terms. Pixels whose final residual exceeds the threshold are marked, so the method also returns a map of outliers.

The same estimators serve the local answer. Fitted as one affine motion over a region, they recover a dominant motion, and a second one can then be sought among the outliers. The scheme relies on that dominance. In the paper's test with constant motion, the robust estimate held until about 40 % of the region belonged to the distracting motion. It should not be expected to separate two motions that share a region about equally.

The penalty, the schedule and the smoothness term are all still chosen by hand.

## Large Motion

A pyramid with warping estimates the flow on a coarse image, displaces one frame toward the other and estimates the remainder on a finer level. [Brox and coauthors](/atlas/brox-warping-flow) (2004) gave a theoretical account of this device. Their energy compares grey values and image gradients at the displaced position without linearising them, under a convex penalty close to the absolute value. Linearisation happens only inside the numerical scheme. With grey values alone and spatial smoothness, the outer loop of that scheme is the warping loop. In that setting warping is a numerical approximation to the minimisation of one energy and does not change the model. The gradient term adds robustness to grey value changes.

[TV-L1](/atlas/tv-l1-optical-flow) (Zach, Pock and Bischof, 2007) takes an absolute-value data term and the total variation of each flow component. Neither is differentiable. An auxiliary flow field splits the problem into a thresholding step at each pixel and a denoising step for each component, both using only nearest neighbours. With 50 iterations per level on a GeForce Go 7900 GTX, the paper reports 34.1 frames per second at $256 \times 256$ and 9.3 at $512 \times 512$, including texture upload and display.

Both extend the energy of Horn and Schunck. Brox is the choice when motion boundaries are sharp and grey values change between the frames, at a cost of seconds per frame in 2004: its sequence variant took 1.2 to 23.4 s per frame on the Yosemite sequence with clouds, on a 3.06 GHz Pentium 4. TV-L1 keeps discontinuities at video rate on small images, but it compares raw intensities, and a brightness offset between the frames biases its flow. The TV-L1 paper does not compare the two.

## What Mattered in Practice

Around the energy, an estimator makes many smaller choices. In 2010 Sun, Roth and Black changed them one at a time around a common baseline and measured each change on the eight Middlebury training sequences. The most important practice they tested is a $5 \times 5$ median filter applied to the flow after every warping step. Without it the average end-point error, the mean distance between estimated and true vectors, rises from 0.298 to 0.352 px. Yet removing it also lowers the energy on all eight sequences. The more accurate flow is not a better solution of the problem as written.

The explanation is a second energy. It adds an auxiliary flow field and a term that ties each vector to its neighbours in a $5 \times 5$ window. Warping with interleaved median filtering approximately minimises this non-local energy.

A plain median erodes corners and thin structures, because a window centred on them is dominated by the surround. [Classic+NL](/atlas/classic-nl-flow) therefore weights each neighbour by distance, colour similarity and occlusion state, and applies the weighted median near detected motion boundaries. On the Middlebury test set the error falls from 0.406 px for the predecessor with a plain median to 0.319 px. A structure two pixels wide survives only if its colour differs from its surround.

The method fits where thin structures matter and minutes per frame in MATLAB are acceptable. Large motion remains hard. On the Final pass of the Sintel test set, a rendered film with motion blur and haze, its error is 9.18 px over all pixels and 60.31 px for pixels that move at least 40 px per frame.

## The Prior Becomes Learned

[FlowNet](/atlas/flownet) (2015) has a convolutional network regress the field from two frames, trained end to end on pairs with known flow. Existing data sets were too small for this, so the authors rendered Flying Chairs: 22,872 pairs of chairs over photographs, moving by affine transforms. Trained on these alone, the variant that simply stacks the two images has an error of 8.43 px on the Sintel Final test set, below the 9.18 of Classic+NL and above the 6.29 of EpicFlow, which relies on handcrafted steps. It takes 0.08 s per frame on a GTX Titan. Small motions are a weak side: on the Middlebury training set the raw output has an error of 1.09 px, and 0.33 px after a variational refinement.

[PWC-Net](/atlas/pwc-net) (2018) builds three classical steps into the network. A pyramid holds learned features instead of intensities. At each level, the features of the second frame are warped by the coarser flow and compared with those of the first within 4 cells. Warping and comparison have no learned parameters, and a small network reads the costs. The comparison by correlation comes from a second FlowNet variant. After fine-tuning on Sintel, the test errors are 3.86 px on the Clean pass and 5.13 px on the Final pass.

The scheme brings its old weakness with it: a small object that moves fast disappears at coarse levels. The official code also excludes commercial use.

## Local Search or Global Matching

[RAFT](/atlas/raft) (2020) gives up coarse-to-fine estimation. It keeps one flow field at 1/8 resolution, computes the correlation of every pair of features once, and refines the field with a recurrent unit. Each update reads correlations only around the current estimate. The range that the stored correlations cover matters. In the paper's ablation, limiting it to 32 px raises the error on the Sintel Clean training set from 1.63 to 2.91 px, while 128 px comes close to the full range.

[GMFlow](/atlas/gmflow) (2022) drops the iteration. Every feature of the first frame is compared with every feature of the second, and the match is the expected position under a softmax. Replacing this by local matching over $9 \times 9$ cells raises the error on the FlyingThings3D validation set from 6.67 to 19.88 px, without propagation and refinement. One optional refinement at 1/4 resolution is local again.

Local and global here name where a match is searched, no longer where smoothness comes from.

In the models submitted to the benchmarks, with two frames on the Sintel test set, GMFlow has 1.74 px on Clean and 2.90 px on Final, against 1.94 and 3.18 for RAFT. On the KITTI 2015 test set of road scenes the order reverses: 9.32 % of pixels are outliers for GMFlow and 5.10 % for RAFT. The GMFlow authors place this gap largely in occluded regions. RAFT is the choice for road scenes like these, above all with much occlusion or with synthetic training data only. GMFlow is the choice for large motion in Sintel-like scenes from two frames. With video, RAFT can start from the previous flow, and then has the lower Sintel error, 1.61 and 2.86 px. The GMFlow paper reports no result of its own with such a start.

## What Is Still Open

The losses of RAFT and GMFlow compare predictions with true flow and hold no smoothness term. Pixels without a match still need a value. GMFlow gives it to them in a separate layer: self-attention over the features of the first frame, with the flow itself as the value that is averaged. Flow passes between pixels with similar features. On the Sintel Clean training set, without refinement, this lowers the error of unmatched pixels from 15.54 to 10.39 px, while the error of matched pixels rises from 1.06 to 1.10 px. Older methods passed flow between pixels by fixed rules. Horn and Schunck filled uniform regions from their surroundings, and Classic+NL weighted neighbours by distance, colour and occlusion. Is a smoothness prior still needed once the update rule is learned, or has it simply moved into the network's weights?

The second question concerns measurement. A benchmark average mixes textured, uniform, fast, slow and occluded pixels. It gives no bias and no error for a particular surface, and it is not a measurement uncertainty. An outlier rate with a 3 px threshold says nothing about errors below it. An application that measures therefore needs its own test on representative surfaces, against a reference finer than the required precision.

The second constraint has to come from somewhere, and where it comes from explains part of how a method fails.
