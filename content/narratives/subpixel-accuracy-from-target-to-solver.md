---
title: Subpixel Accuracy from Target to Solver
summary: 'What happens to an error in a corner or a circle centre on its way into the parameters of a calibrated camera. Random scatter is what the solver is built for; a systematic offset of the feature passes into the parameters, and the residual of a real calibration may hardly show it.'
tagline: 'Where the error in a corner or a circle centre goes when a camera is calibrated.'
tags:
  - calibration
  - subpixel
  - corner-detection
date: '2027-01-01'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: corner
    label: Corners
  - id: circle
    label: Edges and circles
  - id: model
    label: Camera model
  - id: solver
    label: Solver
nodes:
  - id: hessian-saddle-response
    page: hessian-saddle-response
    area: corner
    role: concept
    takeaway: 'Places a chessboard corner at the saddle point of a second-order Taylor expansion of the smoothed image. One 2x2 solve, with no window fit and no iteration, valid when the true corner lies within half a pixel of the candidate.'
    remark: 'The solve divides by the Hessian determinant, so the offset grows without bound on weak saddles and small fields.'
  - id: rochade
    page: rochade
    area: corner
    role: milestone
    takeaway: 'Filters the image with a cone kernel, which turns an ideal checkerboard corner into a piecewise quadratic surface, and fits a quadratic over a window. The corner is its stationary point.'
    remark: 'The advantage over OpenCV is largest at low resolution and strong distortion, and almost absent on the high-resolution, low-distortion setup of the paper.'
  - id: yang-sub-pixel-corner-fit
    page: yang-sub-pixel-corner-fit
    area: corner
    role: milestone
    takeaway: 'Fits a seven-parameter model of a blurred corner to the raw image patch: corner position, two edge angles, intensity gain and offset, and blur width. The fit residual of each corner is a quality measure used to reject it.'
    remark: 'The model assumes locally straight edges and isotropic Gaussian blur. Comparisons are the authors'' own.'
  - id: trujillo-partial-area-edge
    page: trujillo-partial-area-edge
    area: circle
    role: milestone
    takeaway: 'Places an edge inside a pixel from the areas that the two sides cover. The estimate is close to exact on ideal edges and depends on how well real pixels obey the area model.'
    remark: 'The paper recommends first order when edges are known to be straight, and gives camera calibration with lines as the example.'
  - id: fitzgibbon-direct-ellipse-fit
    page: fitzgibbon-direct-ellipse-fit
    area: circle
    role: tool
    takeaway: 'Turns edge points on a circular mark into an ellipse with one generalised eigenproblem. It minimises the algebraic distance, and the paper recommends it as an initial estimate where more accuracy is needed.'
  - id: heikkila-four-step-calibration
    page: heikkila-four-step-calibration
    area: circle
    role: milestone
    takeaway: 'Corrects for the fact that the centre of a projected circle''s ellipse is not the projection of the circle''s centre. On a real image the offset is about 0.14 px peak to peak and systematic, so it biases the camera parameters.'
    remark: 'The later paper of 2000 builds the circle geometry into the fitted model and separates its effect from that of covariance weights.'
  - id: camera-distortion-models
    page: camera-distortion-models
    area: model
    role: concept
    takeaway: 'Maps ideal to observed image positions. Its coefficients can be coupled with the other camera parameters, including the image centre, and added radial terms can fit noise on the target.'
  - id: kannala-brandt-model
    page: kannala-brandt-model
    area: model
    role: milestone
    takeaway: 'A generic lens model whose cost compares observed centroids with the integrated centroid of each projected circle. In simulation, leaving that step out gives an RMS offset of 0.45 px.'
  - id: steger-tilt-lens-camera-model
    page: steger-tilt-lens-camera-model
    area: model
    role: milestone
    takeaway: 'Calibrates tilted lenses from circular marks and removes two offsets of the ellipse centre, one from perspective and one from lens distortion, before a final recalibration.'
    remark: 'Without tilt the extra length d of the model cannot be determined: the fit returns an arbitrary value and a small residual.'
  - id: bundle-adjustment
    page: bundle-adjustment
    area: solver
    role: concept
    takeaway: 'Minimises reprojection errors over all parameters together. The result is the maximum-likelihood estimate if the image noise is independent, Gaussian, zero-mean and equal in size, and the target geometry is exact.'
  - id: zhang-planar-calibration
    page: zhang-planar-calibration
    area: solver
    role: milestone
    takeaway: 'Estimates the camera from several views of a plane. In its simulations the parameter errors grow linearly with random image noise, and systematic non-planarity of the target does more harm than random errors in its points.'
  - id: q-hidden-bias
    question: 'When the residual is small, what in a calibration would show that its features were located with a bias?'
    area: solver
    role: question
edges:
  - from: hessian-saddle-response
    to: rochade
    type: prerequisite
    label: saddle point
  - from: rochade
    to: yang-sub-pixel-corner-fit
    type: contrast
    label: filtered vs raw patch
  - from: yang-sub-pixel-corner-fit
    to: zhang-planar-calibration
    type: bridge
    label: corners as input
  - from: trujillo-partial-area-edge
    to: fitzgibbon-direct-ellipse-fit
    type: bridge
    label: edge points to ellipse
  - from: fitzgibbon-direct-ellipse-fit
    to: heikkila-four-step-calibration
    type: bridge
    label: ellipse centre
  - from: heikkila-four-step-calibration
    to: kannala-brandt-model
    type: bridge
    label: circle offset
  - from: heikkila-four-step-calibration
    to: steger-tilt-lens-camera-model
    type: bridge
    label: adds distortion bias
  - from: heikkila-four-step-calibration
    to: bundle-adjustment
    type: bridge
    label: geometry or weights
  - from: camera-distortion-models
    to: heikkila-four-step-calibration
    type: prerequisite
  - from: camera-distortion-models
    to: kannala-brandt-model
    type: prerequisite
  - from: camera-distortion-models
    to: steger-tilt-lens-camera-model
    type: prerequisite
  - from: bundle-adjustment
    to: zhang-planar-calibration
    type: prerequisite
    label: joint refinement
  - from: zhang-planar-calibration
    to: q-hidden-bias
    type: bridge
    label: open question
lenses:
  - id: overview
    title: Overview
    coords:
      hessian-saddle-response:
        - 2.2
        - 0
      rochade:
        - 3.7
        - 0
      yang-sub-pixel-corner-fit:
        - 5.1
        - 0
      heikkila-four-step-calibration:
        - 0
        - 1
      fitzgibbon-direct-ellipse-fit:
        - 1.3
        - 1
      trujillo-partial-area-edge:
        - 3.2
        - 1
      camera-distortion-models:
        - 1.15
        - 2
      kannala-brandt-model:
        - 2.3
        - 2
      steger-tilt-lens-camera-model:
        - 4.4
        - 2
      bundle-adjustment:
        - 0.8
        - 3
      zhang-planar-calibration:
        - 2.2
        - 3
      q-hidden-bias:
        - 5.1
        - 3
  - id: circle-centre
    title: Circle centres
    coords:
      fitzgibbon-direct-ellipse-fit:
        - 1.2
        - 0
      trujillo-partial-area-edge:
        - 3.1
        - 0
      heikkila-four-step-calibration:
        - 0
        - 1
      kannala-brandt-model:
        - 2.4
        - 1
      steger-tilt-lens-camera-model:
        - 3.6
        - 2
      bundle-adjustment:
        - 1.2
        - 2
  - id: corner-to-camera
    title: From corner to camera
    coords:
      hessian-saddle-response:
        - 0.4
        - 0
      rochade:
        - 2
        - 0
      yang-sub-pixel-corner-fit:
        - 3.6
        - 0
      bundle-adjustment:
        - 0
        - 1
      zhang-planar-calibration:
        - 1.4
        - 1
      q-hidden-bias:
        - 3.6
        - 1
steps:
  - title: A corner is placed by a model
    anchor: a-corner-is-placed-by-a-model
    claim: 'A corner generally falls between pixel centres. Its position is the stationary point of a surface assumed for the image around it: a local Taylor expansion in one method, a quadratic fitted to a cone-filtered window in the other.'
    focus:
      - hessian-saddle-response
      - rochade
  - title: Precision lasts as long as the model holds
    anchor: precision-lasts-as-long-as-the-model-holds
    claim: 'A fuller model of blur or of pixel area places a feature more closely, under the conditions of that model. Blur outside it, curved edges or a second edge in the window cause errors that better arithmetic does not remove.'
    focus:
      - rochade
      - yang-sub-pixel-corner-fit
      - trujillo-partial-area-edge
  - title: The centre of the ellipse is the wrong point
    anchor: the-centre-of-the-ellipse-is-the-wrong-point
    claim: 'A circular mark seen at an angle becomes an ellipse whose centre is not the image of the circle''s centre. The offset follows from the projection, so it remains when every edge point is placed exactly.'
    focus:
      - trujillo-partial-area-edge
      - fitzgibbon-direct-ellipse-fit
      - heikkila-four-step-calibration
  - title: The offset reaches the parameters
    anchor: the-offset-reaches-the-parameters
    claim: 'In Heikkilä''s simulation, ignoring the circle geometry shifts the focal length by thirteen times its own scatter and the principal point vertically by half a pixel. The residual doubles, but by a hundredth of a pixel, less than other errors add on the real image of the paper.'
    focus:
      - heikkila-four-step-calibration
      - bundle-adjustment
  - title: What the weights can do
    anchor: what-the-weights-can-do
    claim: 'Covariance weights describe scatter. In the same experiment they lower the scatter of the focal length and the principal point by about a fifth. They do not reduce the small bias that the circle geometry left in these parameters.'
    focus:
      - bundle-adjustment
      - heikkila-four-step-calibration
      - yang-sub-pixel-corner-fit
  - title: The correction needs the camera
    anchor: the-correction-needs-the-camera
    claim: 'The offset of a circle centre depends on the pose and the lens distortion, which the calibration is there to find. Later methods put the circle into the cost or correct the points with a first calibration and then calibrate again.'
    focus:
      - kannala-brandt-model
      - steger-tilt-lens-camera-model
      - camera-distortion-models
  - title: What a better position buys
    anchor: what-a-better-position-buys
    claim: 'With random noise, parameter errors fall in proportion to the error of the features. That holds for an exact target, a correct imaging model and parameters that the views determine, and the residual alone confirms none of these.'
    focus:
      - zhang-planar-calibration
      - steger-tilt-lens-camera-model
      - q-hidden-bias
---

Calibration papers report how well a feature is located in hundredths of a pixel and how well a camera is calibrated as a residual, also in hundredths of a pixel. Between the two numbers lie the shape of the mark, the lens and a least-squares solver, and the second number does not follow from the first. This narrative follows one error along that path: how a corner or a circle centre is placed inside a pixel, which offsets remain when the placing is done well, and what happens to them when a camera is fitted to the points.

## A corner is placed by a model

At the corner of a chessboard four fields meet, and after smoothing the intensity has the shape of a saddle. The [Hessian saddle response](/atlas/hessian-saddle-response) of Chen and Zhang finds candidate pixels from the determinant of the second derivatives and then uses the same derivatives to place the corner. A Taylor expansion at the candidate has its stationary point at an offset given by one $2 \times 2$ solve, with no window fit and no iteration. The solution is valid when the true corner lies within half a pixel of the candidate. It also divides by the determinant, so on a weak saddle, or in small fields, the offset grows without bound. In the authors' simulation the RMS error of the position is 0.0086 px without noise and 0.16 px at their highest noise level, and it is practically the same as that of the older method they compare with.

[ROCHADE](/atlas/rochade) uses more of the image. It fits a quadratic surface to a window around each corner and takes its stationary point. An ideal checkerboard corner is a step function, which no quadratic describes, so the image is first filtered with a cone-shaped kernel. Convolving the step pattern with that kernel gives a surface made of quadratic pieces, which a single quadratic can approximate near the corner. The filter brings the image closer to the model.

Both methods return a position by assuming a surface and reading a point from it. What they call the corner is a property of that surface, so the error has two sources: noise in the pixels, and a difference between the assumed surface and the image.

## Precision lasts as long as the model holds

[Yang and co-authors](/atlas/yang-sub-pixel-corner-fit) put the blur into the model instead of filtering the image. Seven parameters describe the patch: the two coordinates of the corner, the inclination of its two edges, the gain and offset of the intensity, and the width of a Gaussian blur. They are fitted to the raw pixels by nonlinear least squares. In the paper's synthetic test with the strongest blur and noise, the RMS error is 0.024 px, against 0.077 px for ROCHADE. The comparison is the authors' own. The ROCHADE paper, for its part, finds its advantage over OpenCV at low resolution and strong distortion, and almost none with a high-resolution camera and little distortion.

The conditions are part of the result. The fit window has a radius of about 14 to 15 pixels. A smaller window offers less support, and a larger one takes in the curvature of edges bent by the lens, which the model assumes to be straight. The blur is an isotropic Gaussian, so a motion blur lies outside it.

Edges have their own version of this trade. The [partial-area method](/atlas/trujillo-partial-area-edge) treats a pixel on an edge as a mixture of two intensities in proportion to the areas they cover, and solves for the edge. On an ideal circle the position error is a few thousandths of a percent of a pixel. With Gaussian noise of variance 1 % of the contrast, on a circle of radius 100 pixels, it is 0.013 px on average and 0.039 px at most. The page states when this applies: the edge can be approximated by a second-order curve, no other edge lies in the window, and the intensity on each side is homogeneous. For calibration with lines the paper recommends the first-order form, since an edge known to be straight does not need a curvature, and the curvature estimate amplifies noise.

## The centre of the ellipse is the wrong point

Circular marks replace one corner by many edge points. The points around the mark are reduced to an ellipse, for instance with the [direct fit](/atlas/fitzgibbon-direct-ellipse-fit) of Fitzgibbon and co-authors, and the centre of the ellipse becomes the control point. The fit has properties of its own. It minimises an algebraic distance, on noisy arcs the ellipses shrink as the noise grows, and the paper recommends the result as an initial estimate for a better algorithm where more accuracy is required. These are errors of estimation, and better edge points reduce them.

The next error is of another kind. Under perspective, the centre of the ellipse into which a circle projects differs from the projection of the circle's centre. [Heikkilä and Silvén](/atlas/heikkila-four-step-calibration) treat this in 1997 as a separate step of calibration. Nothing was measured wrongly: every edge point can be exact and the ellipse can be perfect, and its centre is still not the point whose coordinates are known on the target. The effect matters when the projected marks are larger than one pixel. For a target with two perpendicular faces the paper finds no viewing angle that removes it. On a real image it amounts to about 0.14 px peak to peak. It is systematic, so it biases the camera parameters.

## The offset reaches the parameters

How much it biases them can be read from Heikkilä's [later paper](/papers/heikkila2000-circular), which calibrates from 200 synthetic images generated with known parameters. Method A treats the ellipse centres as projected circle centres. Method B puts the circle geometry into the fitted model. Both weight all points equally. With method A the focal length of 8.3459 mm is off by 0.0052 mm, and the vertical coordinate of the principal point is off by 0.49 px. The scatter of these estimates over the images is 0.0004 mm and 0.075 px. The bias is thus about thirteen times the scatter in the first case and more than six times in the second. With method B both biases are smaller than the scatter.

In the simulation the residual does react: it is about 0.01 px with method B and over 0.02 px with method A, which misses the paper's limit of 1/50 px. On the real image it is 0.048 px horizontally and 0.038 px vertically, and the paper attributes this to error sources that the simulation leaves out. It follows that a difference of a hundredth of a pixel would hardly be noticed there, although half a pixel in the principal point goes with it.

The reason lies in what the solver assumes. [Bundle adjustment](/atlas/bundle-adjustment) minimises the sum of squared reprojection errors, and its result is the maximum-likelihood estimate when the image noise is independent, Gaussian, zero-mean and of equal size. A systematic offset of the points does not satisfy this. The solver still minimises the same sum, and it can lower the sum by moving the parameters. The circle geometry reduces the bias and does not remove it everywhere: with method B the aspect ratio and the four distortion coefficients are still off by 2.7 to 8 times their scatter. The paper attributes the rest to its ellipse detector and judges the effect to have no practical significance.

## What the weights can do

The usual way to tell a solver that some points are better than others is a weight. In the cost of bundle adjustment each residual can carry a weight matrix that approximates the inverse covariance of its measurement, and equal weights correspond to independent noise of equal size. Heikkilä points out that for circular marks this is generally not fulfilled, because the variance depends on the size of the ellipse and an inclined ellipse has correlated coordinates. Method C therefore keeps the circle geometry and adds the covariance of each centre, estimated from repeated images.

The table separates the two effects. From B to C the scatter of the focal length falls from 0.00041 to 0.00032 mm and that of the vertical principal point from 0.075 to 0.062 px, about a fifth in each case. The bias of these two parameters does not fall. It was already below the scatter with B, and with C it is 2 to 2.6 times as large, though still below the scatter. The cost is the repeated images and about 20 iterations instead of 11. The paper notes that the weights can be left out while the correction of the bias is kept.

A covariance also predicts how uncertain the parameters are, and here the sources ask for caution. The standard deviations that the paper computes from theory are smaller than the ones it observes, 0.00021 against at least 0.00032 mm for the focal length, which it traces to measurement covariances that were underestimated even from 200 images. The survey of [Triggs and co-authors](/papers/triggs2000-bundle-adjustment) adds that outside the limit of many independent observations the computed dispersion is not necessarily a good approximation of the covariance. In either case the prediction concerns scatter. It contains no term for an offset that the model leaves out.

Rejecting bad points has the same limit. Yang's method computes the fit residual of every corner and gives no weight in the pose computation to those outside a range derived from the quartiles of the whole board. That finds corners which are worse than the rest, for example under stray light. An error common to all corners moves the quartiles too.

## The correction needs the camera

The offset of an ellipse centre depends on the pose of the mark and on the camera, and both are unknown before calibration. The 1997 method calibrates first, computes the offsets from that result, corrects the centres and estimates again. The 2000 paper puts the conic of the circle into the cost. [Kannala and Brandt](/atlas/kannala-brandt-model) do something similar for a model that also covers fisheye lenses, where the projection is nonlinear. Their cost compares each observed centroid with the centroid of the projected disk, computed by numerical integration. [Calibration Changed the Target](/atlas/narratives/calibration-changed-the-target) compares the size of this correction with their residuals.

[Steger](/atlas/steger-tilt-lens-camera-model) separates two offsets, one from perspective and one from [lens distortion](/atlas/camera-distortion-models), which bends the outline so that it is no longer an ellipse. In a synthetic stress test with marks of 60 to 330 pixels and pincushion distortion, the first reaches 2.5 px and the second 4.5 px, though the total stays below 1 px for most marks. With barrel distortion they partly cancel, and the total is at most 0.7 px. The remedy is to move the extracted contours into the undistorted image plane with the current camera, fit the ellipses there, correct their centres and calibrate once more. In the pincushion case the RMS error falls from 0.074 to 0.003 px and the largest error of an object position from 0.19 to 0.0006 mm. Before the correction the poses and the camera parameters were wrong while the residual stayed below a tenth of a pixel. One reading, which the paper does not state, is that the fit moved them to meet the offset points.

## What a better position buys

For random errors the answer is simple. In [Zhang's](/atlas/zhang-planar-calibration) simulations the errors of the parameters grow linearly with the noise of the image points. At 0.5 px of noise, the relative error of the focal lengths is below 0.3 % and the principal point is off by about one pixel. It follows that half the scatter of the corners gives half these errors. More views reduce them too, most clearly the step from two to three. The best result comes with the target tilted by about 45 degrees. The page adds that a strong tilt also makes the corners harder to locate through foreshortening, which the simulation ignores.

The same paper shows the limit of the argument on the target side. Systematic non-planarity of the pattern harms the calibration more than random errors of its points. Heikkilä asks that the target be known better than the accuracy wanted in the image, and gives 2 µm on a target of 100 mm as an example for 1/50 px. He also changes the lamps from fluorescent to halogen and sees the measured points move by up to about 0.6 px. He attributes the part that grows towards the image borders to chromatic aberration and a horizontal shift to the camera electronics. These errors are systematic, and a more precise detector does not remove them.

A small residual can even accompany a parameter that means nothing. One length in Steger's model cannot be determined without tilt, as [Calibration Changed the Target](/atlas/narratives/calibration-changed-the-target) explains. Fitted to an untilted lens it takes an arbitrary value, with a residual of 0.126 px.

Better subpixel positions are therefore worth having up to the point where scatter stops being the largest error. Beyond it, a calibration gains more from a correct description of how the mark is imaged, a flat and well-measured target and views that determine the parameters. Simulation can show the difference because the true camera is known. With a real camera only the residual is at hand. When the residual is small, what in a calibration would show that its features were located with a bias?
