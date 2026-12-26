---
title: Measuring With a Camera
date: 2026-12-26
summary: "How an industrial camera measurement is built in stages, from finding the part to placing its edges below a pixel, fitting a shape and taking height from a light plane, and what each stage has to assume."
tagline: Each stage adds a number and an assumption.
tags:
  - metrology
  - classical
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: find
    label: Find the part
  - id: edges
    label: Locate the edges
  - id: fit
    label: Fit the geometry
  - id: height
    label: Measure height
nodes:
  - id: fast-normalized-cross-correlation
    page: fast-normalized-cross-correlation
    area: find
    role: origin
    takeaway: Finds a translated template by the correlation coefficient of its grey values; invariant to linear brightness changes, not to scale, rotation or perspective.
  - id: shape-based-matching
    page: shape-based-matching
    area: find
    role: milestone
    takeaway: Scores a pose by the mean cosine between model and image gradient directions, searched over translation and rotation, so that a partly hidden object keeps roughly its visible fraction as score.
  - id: hough-transform
    page: hough-transform
    area: find
    role: origin
    takeaway: Each figure point votes for every quantised line through it; the cells with high counts are the lines. It groups points without regard to contiguity and gives no sub-cell refinement.
  - id: image-gradient
    page: image-gradient
    area: edges
    role: bridge
    takeaway: The vector of intensity derivatives at a pixel, the shared raw material of the shape matcher, the Canny detector and the gradient test that precedes partial-area refinement.
  - id: canny-edge-detector
    page: canny-edge-detector
    area: edges
    role: milestone
    takeaway: Smooths, keeps local gradient-magnitude maxima along the gradient and links them by two thresholds into a one-pixel-wide edge map.
  - id: trujillo-partial-area-edge
    page: trujillo-partial-area-edge
    area: edges
    role: frontier
    takeaway: Treats each edge pixel as an area-weighted mix of two intensities and solves in closed form for subpixel position, orientation, curvature and step.
  - id: ransac
    page: ransac
    area: fit
    role: survey
    takeaway: Draws minimal random subsets, fits a model to each and keeps the one most data agree with, for data containing an unknown fraction of gross errors.
  - id: fitzgibbon-direct-ellipse-fit
    page: fitzgibbon-direct-ellipse-fit
    area: fit
    role: milestone
    takeaway: A least-squares fit on algebraic distance, constrained so that the single closed-form solution is always an ellipse.
  - id: laser-triangulation
    page: laser-triangulation
    area: height
    role: milestone
    takeaway: Intersects the viewing ray of each stripe point with a calibrated plane of light; one image gives one profile, and a range image needs relative motion.
  - id: q-checked-assumptions
    question: A measurement inherits the assumptions of every stage that produced it. Which of them can the system still check while it runs?
    area: height
    role: question
    takeaway: A score threshold and a consensus count test agreement with a model, not whether the right kind of model was chosen.
edges:
  - from: fast-normalized-cross-correlation
    to: shape-based-matching
    type: contrast
    label: grey vs direction
  - from: image-gradient
    to: shape-based-matching
    type: prerequisite
  - from: image-gradient
    to: canny-edge-detector
    type: prerequisite
  - from: image-gradient
    to: trujillo-partial-area-edge
    type: prerequisite
  - from: canny-edge-detector
    to: hough-transform
    type: bridge
    label: binary edge map
  - from: canny-edge-detector
    to: trujillo-partial-area-edge
    type: contrast
    label: maximum vs area
  - from: hough-transform
    to: fitzgibbon-direct-ellipse-fit
    type: contrast
    label: vote vs solve
  - from: trujillo-partial-area-edge
    to: fitzgibbon-direct-ellipse-fit
    type: bridge
    label: points to a shape
  - from: ransac
    to: fitzgibbon-direct-ellipse-fit
    type: contrast
    label: subsets vs all points
  - from: laser-triangulation
    to: q-checked-assumptions
    type: bridge
    label: calibrated rig
  - from: ransac
    to: q-checked-assumptions
    type: bridge
    label: consensus check
lenses:
  - id: overview
    title: Overview
    coords:
      hough-transform:
        - 0
        - 0
      image-gradient:
        - 0.4
        - 1
      canny-edge-detector:
        - 1
        - 1
      laser-triangulation:
        - 1.6
        - 3
      ransac:
        - 2.2
        - 2
      fast-normalized-cross-correlation:
        - 2.4
        - 0
      fitzgibbon-direct-ellipse-fit:
        - 3.4
        - 2
      shape-based-matching:
        - 4
        - 0
      trujillo-partial-area-edge:
        - 5
        - 1
      q-checked-assumptions:
        - 5.4
        - 3
steps:
  - title: The part has to be found first
    anchor: the-part-has-to-be-found-first
    claim: "Normalised cross-correlation finds a template that only translates; shape-based matching compares gradient directions instead of grey values and also searches rotation, with a normalised score that roughly equals the visible fraction of the model."
    focus:
      - fast-normalized-cross-correlation
      - shape-based-matching
      - image-gradient
  - title: A shape can be found by vote
    anchor: a-shape-can-be-found-by-vote
    claim: "The Hough transform needs no stored image of the part, only figure points and a parametric curve: each point votes for every quantised curve through it, and the answer is as fine as the accumulator cells."
    focus:
      - hough-transform
      - canny-edge-detector
  - title: The edge has to be placed inside the pixel
    anchor: the-edge-has-to-be-placed-inside-the-pixel
    claim: "Canny marks the pixels where the gradient magnitude peaks; the partial-area method models how one pixel mixes the two sides of an edge and solves for where the edge crosses it, provided the neighbourhood is simple enough for the model."
    focus:
      - image-gradient
      - canny-edge-detector
      - trujillo-partial-area-edge
  - title: A dimension comes from a fitted shape
    anchor: a-dimension-comes-from-a-fitted-shape
    claim: "A direct ellipse fit turns edge points into conic coefficients in one eigensolve, but every point enters the sum: gross errors call for a robust method such as RANSAC, and a circle seen in perspective adds a bias of its own."
    focus:
      - fitzgibbon-direct-ellipse-fit
      - ransac
      - trujillo-partial-area-edge
      - hough-transform
  - title: Height takes a second constraint
    anchor: height-takes-a-second-constraint
    claim: "A single pixel does not determine depth. A calibrated plane of laser light gives the viewing ray of each stripe point something to intersect, and the stripe brings error sources of its own."
    focus:
      - laser-triangulation
      - q-checked-assumptions
---

An industrial camera does not measure a part in one operation. It first has to establish where the part is, then where its edges lie, then which geometric shape those edges describe, and, when the quantity is a height, something the image alone does not contain. Each stage hands a number to the next, and each number holds only under conditions: how the part may move, how it may be lit, what may cover it, what the neighbourhood of an edge looks like, which points belong to the shape, whether the camera and the light have moved since calibration. The result holds only while all of them do.

## The part has to be found first

The classical way to find a part is to store a picture of it and slide that picture over the new image. [Normalised cross-correlation](/atlas/fast-normalized-cross-correlation) scores every position by the correlation coefficient between the template and the window under it, after removing each mean and dividing by both norms. Lewis's contribution is to make this affordable: the numerator comes from an FFT correlation and the denominator from running-sum tables. The score survives a linear change of brightness. It does not survive a change of scale, rotation or perspective, because the model of motion behind it is a pure translation.

[Shape-based matching](/atlas/shape-based-matching) changes what is compared. The model is a set of points with direction vectors, for example from the [image gradient](/atlas/image-gradient), and a pose scores the mean cosine between those directions and the ones the search image shows underneath. The paper's system searches translation and rotation, coarse to fine on an image pyramid, and abandons a pose as soon as the remaining terms cannot lift it over the threshold. All vectors are reduced to unit length, so brightness changes that keep the directions leave the score alone. Hidden model points meet random directions and contribute nothing on average, so the normalised score roughly equals the visible fraction of the model. The case for this method over correlation on cluttered or occluded scenes is an argument about these properties; neither paper compares the two in an experiment. Both methods start from a picture of the thing they look for. A straight side or a round hole of unknown position can be described by an equation instead.

## A shape can be found by vote

The [Hough transform](/atlas/hough-transform) starts from a set of figure points and a family of curves. For straight lines in the normal form $x\cos\theta + y\sin\theta = \rho$, each point traces a sinusoid through a quantised $(\theta, \rho)$ accumulator, points on one line meet in one cell, and cells with many votes are reported as lines. Circles work the same way in a three-dimensional accumulator. The method does not ask whether the points are contiguous, so unrelated points elsewhere in the picture can distort a line or assemble a meaningless one.

Its precision is the size of its cells. In the paper's own example, with nine angle values spaced 20 degrees apart, two significant lines on a box are missed, one because it holds few points and the other because it falls between two angle samples. Finer cells cost computation and expose the problem of clustered entries from nearly collinear points, and the transform itself gives no refinement below a cell. It also takes its figure points as given. In the paper a simple differencing operation supplies them; the binary edge map of an edge detector has the same form. The vote says which points belong together. It does not say where each point is to better than the grid that produced it.

## The edge has to be placed inside the pixel

The [Canny detector](/atlas/canny-edge-detector) supplies such points. It smooths the image with a Gaussian, computes the gradient, keeps only the pixels whose magnitude is a local maximum along the gradient direction, and links the survivors with a high and a low threshold. Its criteria are derived for a step edge in white noise, and they show a trade that no setting removes: a wider Gaussian improves detection and worsens localisation. The output is an edge map one pixel wide, and the model behind it assumes a locally straight edge, which fails at corners and junctions.

The [partial-area method](/atlas/trujillo-partial-area-edge) asks a different question of the same neighbourhood. It assumes the edge is a discontinuity and that a pixel crossed by it records the two side intensities in proportion to the areas they cover. Three column sums of a 5x3 window, with two small averages for the side intensities, then give the position, orientation, curvature and intensity step in closed form. An ordinary gradient test still chooses the pixels, so the method refines edges rather than finding them. Its conditions are explicit: the edge can be approximated by a second-order curve, no other edge lies inside the window, and each side is homogeneous. Every estimate divides by the intensity step, so weak contrast amplifies error, and smoothed images, close edges and heavy noise need the paper's variants. On a photograph of a printed disk the authors report an RMS position error of about a quarter of a pixel after one iteration and about a fifth after a hundred, measured against the circle that best fits the detected edges. What comes out is a list of edge points, not yet a dimension.

## A dimension comes from a fitted shape

A diameter or an axis belongs to a shape, so the points have to be reduced to one. For the disk above that shape was a circle; a circle seen at an angle needs an ellipse. [Direct ellipse fitting](/atlas/fitzgibbon-direct-ellipse-fit) minimises the algebraic distance of a general conic under the constraint $4ac - b^2 = 1$. The result is a single generalised eigenproblem with no initial estimate and no iteration, and for a positive-definite scatter matrix the answer is always an ellipse. Unlike the vote, it returns continuous coefficients. It is not a geometric-distance fit, however: on noisy parabolic data it tends toward low eccentricity, and on noisy elliptical arcs the fitted ellipses shrink as the noise grows.

It also sums over every point it is given. [RANSAC](/atlas/ransac) takes the opposite approach, for data that contain gross errors: fit candidate models to minimal random subsets, count the points that agree with each within a threshold, and keep the model with the largest agreement, optionally refitting on those points by least squares. The original paper explains it on an arc of a circle, where three points fix each candidate. The threshold and the number of trials are choices about the noise and the share of good data. Even a clean set of edge points can mislead when the part feature is a circle viewed at an angle, since the centre of the imaged ellipse differs from the image of the circle's centre, an offset that [Heikkilä and Silvén](/atlas/heikkila-four-step-calibration) correct during camera calibration. All of this still lives in the image plane. A calibrated plane can map pixels to millimetres on that plane, but nothing above says how far a point stands out of it.

## Height takes a second constraint

Projection discards depth, so a single pixel fixes only a viewing ray. [Laser triangulation](/atlas/laser-triangulation) adds a second surface for the ray to meet. A projector casts a plane of light, the camera images the stripe where the plane cuts the object, and each stripe point becomes the intersection of its ray with the plane. Chen and Kak show in 1987 that the whole map from a stripe pixel to a 3-D point is one $4 \times 3$ homogeneous matrix, whose eleven free parameters follow by linear least squares from stripe points known to lie on known lines, without measuring where the camera or the projector stands. Another route moves a target of known geometry through the light plane and tabulates pixel against 3-D point, a table that covers only the calibrated workspace. Either way one image yields one profile, and a range image needs the sensor and the object to move against each other.

The stripe must span more than one pixel to be placed inside a pixel, so the edge problem returns as a peak problem, addressed by a subpixel estimator on each scan line or by a ridge detector that is not tied to scan lines. Errors that come from the surface are another matter. When a range value is read from a single image, a reflectance step moves reconstructed points off the surface and a corner moves them behind it, and both errors remain with a perfectly calibrated sensor of unlimited resolution. Spacetime analysis, which follows each surface point through the beam over time, reduces them under its own assumptions. A secondary reflection can also produce a false point. The layout of the rig is itself a compromise: a small angle between the light and the view loses less data to occlusion but turns the same shift of the stripe centre into a larger depth error.

The finished number therefore depends on a template or a curve family, a lighting condition, an edge model, an outlier threshold and a calibrated geometry. Some of these leave a trace at run time: a match has a score, a consensus set has a size, and two cameras watching one stripe disagree about the false point of a reflection. A high score or a large set shows agreement with a model, not that the right kind of model was chosen. A measurement inherits the assumptions of every stage that produced it, and which of them the system can still check while it runs remains the question to ask of each one.
