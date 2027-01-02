---
title: Where Two Photographs Meet
summary: 'When the camera has moved through a scene with depth, no blend, adjustment or seam removes the error between two photographs. Each method decides where it goes, and a mosaic that looks right is not thereby one that can be measured in.'
tagline: 'Where a stitcher puts the error it cannot remove.'
tags:
  - stitching
  - homography
  - classical
  - deep-learning
date: '2027-01-02'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: transition
    label: Transitions and gradients
  - id: alignment
    label: Model and matches
  - id: whole-set
    label: The whole set
  - id: seam
    label: Seams
nodes:
  - id: homography
    page: homography
    area: alignment
    role: origin
    takeaway: 'One 3x3 matrix relates two pinhole images of a plane, or of any scene seen from one centre of projection. The four stitchers here that align images all build on it.'
    remark: 'A camera that moves through a scene of several depths leaves an offset that no single matrix removes.'
  - id: multiband-blending
    page: multiband-blending
    area: transition
    role: milestone
    takeaway: 'Splits both images into octave bands and gives each band a transition as wide as its wavelengths call for.'
    remark: 'It does no registration and selects no seam. The evidence of 1983 is judged by eye.'
  - id: shum-szeliski-panoramic-mosaics
    page: shum-szeliski-panoramic-mosaics
    area: whole-set
    role: milestone
    takeaway: 'Gives every image of a rotating camera a rotation and a focal length, adjusts all of them jointly and warps patches to shrink the ghosts.'
    remark: 'The report shows pictures and run times. It has no ground truth and no error measure.'
  - id: alpha-expansion-graph-cuts
    page: alpha-expansion-graph-cuts
    area: seam
    role: bridge
    takeaway: 'Lowers a multi-label energy by large moves, each found exactly with one minimum cut.'
    remark: 'The tests of 2001 include stereo, not stitching. An exact expansion move needs a metric smoothness cost.'
  - id: graphcut-textures
    page: graphcut-textures
    area: seam
    role: milestone
    takeaway: 'Places patches and cuts each one along a minimum-cost path, keeping the earlier seams in the graph.'
    remark: 'A texture synthesis method. It registers no images, and its results are compared by eye.'
  - id: poisson-image-editing
    page: poisson-image-editing
    area: transition
    role: milestone
    takeaway: 'Follows the gradients of a source inside a region and takes the values of the destination on its boundary, by solving a linear system.'
    remark: 'The boundary mismatch is spread over the whole region, so the colours of the insert shift.'
  - id: sift
    page: sift
    area: alignment
    role: bridge
    takeaway: 'Finds keypoints with a scale and an orientation and describes each by a vector that can be matched between images.'
    remark: 'It supplies the correspondences from which two of the later stitchers here start.'
  - id: brown-lowe-panorama-stitching
    page: brown-lowe-panorama-stitching
    area: whole-set
    role: milestone
    takeaway: 'Finds which unordered photographs belong together, adjusts each panorama jointly, compensates gains and blends in bands.'
    remark: 'One viewpoint is assumed. The paper reports no accuracy measure.'
  - id: parallax-tolerant-stitching
    page: parallax-tolerant-stitching
    area: seam
    role: milestone
    takeaway: 'Chooses the homography by the cost of the seam it admits, refines it by a mesh warp and joins the images along a seam.'
    remark: 'The comparison with other stitchers is visual, with no quality measure.'
  - id: udis-plus-plus
    page: udis-plus-plus
    area: seam
    role: frontier
    takeaway: 'One network predicts a homography and a spline warp, another a soft mask that composes the two images.'
    remark: 'Its accuracy figures cover the warp alone, on a data set of the same authors, and the composition has no quantitative metric.'
  - id: q-hidden-error
    question: 'How much of the error between two images may a mosaic hide before it can no longer be measured in?'
    area: transition
    role: question
edges:
  - from: homography
    to: shum-szeliski-panoramic-mosaics
    type: prerequisite
  - from: homography
    to: brown-lowe-panorama-stitching
    type: prerequisite
  - from: homography
    to: parallax-tolerant-stitching
    type: prerequisite
  - from: homography
    to: udis-plus-plus
    type: prerequisite
  - from: sift
    to: brown-lowe-panorama-stitching
    type: evolution
    label: matching features
  - from: sift
    to: parallax-tolerant-stitching
    type: prerequisite
  - from: multiband-blending
    to: brown-lowe-panorama-stitching
    type: evolution
    label: blends the panorama
  - from: multiband-blending
    to: parallax-tolerant-stitching
    type: bridge
    label: final blend
  - from: multiband-blending
    to: poisson-image-editing
    type: contrast
    label: bands or gradients
  - from: shum-szeliski-panoramic-mosaics
    to: brown-lowe-panorama-stitching
    type: contrast
    label: pixels or features
  - from: alpha-expansion-graph-cuts
    to: graphcut-textures
    type: evolution
    label: a patch per move
  - from: graphcut-textures
    to: parallax-tolerant-stitching
    type: evolution
    label: seam cut reused
  - from: graphcut-textures
    to: udis-plus-plus
    type: contrast
    label: cut or learned mask
  - from: brown-lowe-panorama-stitching
    to: q-hidden-error
    type: bridge
    label: no accuracy figure
  - from: poisson-image-editing
    to: q-hidden-error
    type: bridge
    label: values change
  - from: parallax-tolerant-stitching
    to: q-hidden-error
    type: bridge
    label: judged by eye
lenses:
  - id: overview
    title: Overview
    coords:
      udis-plus-plus:
        - 19
        - 0
      homography:
        - 0.5
        - 1
      shum-szeliski-panoramic-mosaics:
        - 4
        - 1
      alpha-expansion-graph-cuts:
        - 5
        - 1
      brown-lowe-panorama-stitching:
        - 13
        - 1
      graphcut-textures:
        - 6.5
        - 2
      sift:
        - 12
        - 2
      parallax-tolerant-stitching:
        - 18
        - 2
      q-hidden-error:
        - 20.5
        - 2
      multiband-blending:
        - 2.5
        - 5
      poisson-image-editing:
        - 7
        - 5
steps:
  - title: An Error That Stays
    anchor: an-error-that-stays
    claim: 'For pinhole images, a homography is exact for a plane or for a camera that turns about its centre of projection. Once the camera moves through a scene of several depths, it leaves an offset, and the stitcher has to put that offset somewhere.'
    focus:
      - homography
  - title: Into a Wide Transition
    anchor: into-a-wide-transition
    claim: 'Burt and Adelson give every octave band its own transition width. Coarse differences are spread far from the join and fine detail switches close to it.'
    focus:
      - multiband-blending
  - title: Around the Whole Turn
    anchor: around-the-whole-turn
    claim: 'Shum and Szeliski divide the accumulated error among all the images and then warp patches toward the mean of their matches. No image is left to carry the whole discrepancy.'
    focus:
      - shum-szeliski-panoramic-mosaics
  - title: A Pile of Photographs
    anchor: a-pile-of-photographs
    claim: 'Brown and Lowe match SIFT features to find which photographs belong together, then spread the residual over all cameras, the exposure over all gains and what is left over frequency bands.'
    focus:
      - sift
      - brown-lowe-panorama-stitching
  - title: Along a Path Nobody Looks At
    anchor: along-a-path-nobody-looks-at
    claim: 'A seam takes each pixel from one image and places the boundary where the two agree best. For two images, one minimum cut finds that boundary.'
    focus:
      - alpha-expansion-graph-cuts
      - graphcut-textures
  - title: Into a Gradient Field
    anchor: into-a-gradient-field
    claim: 'Poisson editing follows the differences between neighbouring pixels of the source and lets the values move. A step at a boundary becomes a smooth correction over the whole region.'
    focus:
      - poisson-image-editing
      - multiband-blending
  - title: The Seam Chooses the Warp
    anchor: the-seam-chooses-the-warp
    claim: 'Under large parallax, Zhang and Liu give up aligning the whole overlap and keep a homography that admits a cheap seam. UDIS++ learns both the warp and the mask.'
    focus:
      - parallax-tolerant-stitching
      - udis-plus-plus
  - title: What May Be Measured
    anchor: what-may-be-measured
    claim: 'Hiding a misalignment does not recover the geometry. A mosaic for measurement keeps one source per pixel, remembers which one, and reports the residual of its alignment.'
    focus:
      - q-hidden-error
      - brown-lowe-panorama-stitching
      - parallax-tolerant-stitching
      - poisson-image-editing
---

Two overlapping photographs rarely agree pixel for pixel. The camera moved a little, the exposure changed, something in the scene walked on. [Image stitching](/atlas/image-stitching) still has to return one picture. This narrative follows one question through it: where does the disagreement go?

## An Error That Stays

Alignment starts from a [homography](/atlas/homography), a 3x3 matrix that maps one image plane onto the other. For pinhole images it is exact when the scene is a plane, or when the camera only turns about its centre of projection. When the camera moves through a scene of several depths, no single 2D transform fits, because the offset of a point depends on its depth.

A camera that is turned by hand need not turn about its centre of projection. If it turns about an axis 100 mm from its centre of projection, a turn of 30 degrees moves that centre by 52 mm. The [survey](/atlas/image-stitching) derives this and the size of the remaining error. Take two cameras of the same orientation, with an offset parallel to the image plane, aligned on a plane that is also parallel to it. The remaining error in pixels of the second image is the focal length times the offset times the difference between the inverse depths of the point and the plane. With a focal length of 2000 pixels, an offset of 50 mm and a plane at 1 m, a point 10 mm in front of the plane lands 1 pixel away from its match.

Warps that change across the image can absorb part of this, and [One Homography Is Not Enough](/atlas/narratives/one-homography-is-not-enough) tells that story. What the warp does not absorb still has to appear somewhere in the result.

## Into a Wide Transition

The simplest answer is to fade from one image into the other. One transition width cannot serve a whole photograph. A narrow one leaves a visible step in the slow variations, and a wide one shows fine detail twice.

[Multiband blending](/atlas/multiband-blending) (Burt and Adelson, 1983) splits both images into octave bands and joins each band with its own width, then sums the bands. On two synthetic star images with a slight shift in position and in mean gray level, a single width leaves a blurred edge when narrow and doubled stars when wide, and the banded result shows neither. That is judged by eye. The paper gives no error measure.

The error has not gone. Its coarse part is now spread over a broad zone. With the paper's rule for a straight seam, the weight of level 5 lies strictly between 0 and 1 on 125 pixels of each row. Level 0 is the finest. The count follows from the construction, for a kernel parameter from 0 to below 0.5 and images of side 129, 257 and so on. With a mask pyramid the zone is wider. The method has no mechanism against ghosts of objects that differ between the images in the coarse bands.

## Around the Whole Turn

A panorama has many joins, and pairwise errors add up along the sequence. [Shum and Szeliski](/atlas/shum-szeliski-panoramic-mosaics) (1997) give every image of a rotating camera its own rotation and focal length, found by registering pixels directly. For a full turn, the gap between the first image and the last is divided over the sequence. A block adjustment then refines all cameras together on matched patches.

How little a wrong model can show is visible in their gap experiment. With a focal length of 510 instead of 468 pixels, the sequence fails to close by 32 degrees, while little misregistration is visible elsewhere. The wrong focal length shows at the closure and hardly anywhere else.

Translation of the camera and lens distortion still leave double images. The last step moves each patch toward the mean position of its matches, so that with two images each goes half the way. The result is composited by feathering. The report shows it in pictures, without ground truth or an error measure.

## A Pile of Photographs

The method of 1997 needs the images in sequence and a close first alignment. [SIFT](/atlas/sift) (Lowe, 2004) gives keypoints with a scale, an orientation and a descriptor, which can be matched without either.

[Brown and Lowe](/atlas/brown-lowe-panorama-stitching) (2007) build on it. They accept a pair of images when enough of the features in its overlap agree with one homography, and take the connected groups as panoramas. Each group is adjusted jointly, with a Huber cost that limits the pull of bad matches. Exposure differences are shared out as one gain per image, and [multiband blending](/atlas/multiband-blending) joins what remains.

Each stage leaves a remainder for the next. The gains are held near 1, so for two images with overlap means of 100 and 150 the corrected means still differ by a factor of about 1.06. The camera model has no lens distortion. Under synthetic radial distortion, around 500 matches per image stayed consistent and the rendering still showed misregistration. The authors name parallax from a moving centre as a remaining source of artefacts. They report run time, no accuracy measure and no quantitative comparison with other software.

## Along a Path Nobody Looks At

Averaging keeps both versions of a thing that moved. The other choice is to take each pixel from one image, and to place the boundary where the images agree.

Finding that boundary is a labelling problem. [Alpha-expansion](/atlas/alpha-expansion-graph-cuts) (Boykov, Veksler and Zabih, 2001) lowers an energy of data costs and pairwise costs by moves in which any set of pixels takes one label, each move found by a minimum cut. Its tests include stereo, not stitching. Szeliski's tutorial, as the [survey](/atlas/image-stitching) reports, describes Agarwala and coauthors cycling such moves to choose among several source images.

[Graphcut Textures](/atlas/graphcut-textures) (Kwatra and coauthors, 2003) cuts each new patch of a texture along the path where old and new content differ least, and keeps the earlier seams in the graph. The paper states that adding a patch is an expansion step. It registers no images, and its results are compared with earlier ones by eye. Where the overlap holds no good path, artefacts remain.

A seam does not reduce the offset between two images. Each side keeps its own geometry. The cut is also satisfied by a flat area without texture, where an offset cannot be seen.

## Into a Gradient Field

[Poisson image editing](/atlas/poisson-image-editing) (Pérez, Gangnet and Blake, 2003) prescribes differences between neighbouring pixels instead of values. A region follows the gradients of a source and meets a fixed destination on its boundary. For this plain form of cloning, the mismatch on the boundary is spread over the region as a harmonic correction.

By construction, the values match at the boundary. The price is in the values: a large mismatch shifts the colours of the whole insert. The method does no registration, and features that cross the boundary need precise placing. All results in the paper are pictures.

[Multiband blending](/atlas/multiband-blending) treats the two images alike and gives each band its own width. Poisson editing holds one image fixed and corrects the other everywhere inside the region. Neither original paper compares the two by experiment, so the difference is argued from how they are built. A form without a fixed destination also exists, which Szeliski's tutorial reports from Agarwala and coauthors.

## The Seam Chooses the Warp

So far the alignment is fixed first and the hiding follows. [Parallax-tolerant stitching](/atlas/parallax-tolerant-stitching) (Zhang and Liu, 2014) turns this round. It proposes homographies from groups of nearby [SIFT](/atlas/sift) matches, discards the badly distorted ones and scores each of the rest by the cost of the seam it admits. A mesh warp refines the winner, a cut after [Graphcut Textures](/atlas/graphcut-textures) joins the images, and [multiband blending](/atlas/multiband-blending) finishes.

The images then need to agree in one local region only. For over three quarters of the examples on the project website, the corners under the chosen [homography](/atlas/homography) lie on average more than 36 pixels from those under the best-fitting one, in images 1000 pixels wide. That shows that the choice differs, not that it is better. The comparison with other stitchers is visual. The authors report that the method can fail when parallax is very large and salient structure fills the images, because no inconspicuous region is left to take the error.

[UDIS++](/atlas/udis-plus-plus) (Nie and coauthors, 2023) trains one network to predict a [homography](/atlas/homography) and a spline warp, and another to predict a soft mask in place of a cut. In training, transitions of the mask are cheap where the warped images agree. The learned transition is much wider than a binary seam. The smooth spline cannot represent a jump of displacement at a depth edge, so there the result depends on the mask avoiding it.

The warp is scored with average fusion on the authors' own data set, where it is ahead of the baselines. The paper does not say over which region the scores are taken. The composition has no quantitative metric. In a study with 20 participants, the full method was preferred in 10.94% of cases and LPC, another warp, with seam cutting in 4.25%. Most cases drew no preference.

## What May Be Measured

A viewer asks that nothing catch the eye. A measurement asks that a position in the mosaic still correspond to a position in the scene. The two demands part at every place an error was put.

What follows is derived from the geometry, not measured on these methods. A [multiband](/atlas/multiband-blending) transition averages two displaced copies of an edge, and a subpixel locator then returns a position that depends on the weights. A distance taken across a seam carries the offset between the two images there. A mesh warp, as in [parallax-tolerant stitching](/atlas/parallax-tolerant-stitching), moves content until matches agree, and the result is no longer the image of one camera. Gains, blending and [gradient-domain solutions](/atlas/poisson-image-editing) change pixel values, so the composite is not a radiometric record.

Some mosaics do support measurement. From one centre of projection, without distortion and with correct focal lengths, principal points and rotations, as the model of [Brown and Lowe](/atlas/brown-lowe-panorama-stitching) intends, the composite records ray directions and supports angles between rays, but no depth. For one plane, without distortion and drawn on a flat surface, four or more known points, no three on a line, rectify the composite, and lengths in the plane follow. The residual belongs to the uncertainty, and is checked at points that did not enter the fit.

The careful procedure is to locate features in the source photographs and carry their coordinates into the common frame with the fitted model. A label map records which photograph each pixel came from. The mosaic keeps one source per pixel and states its residual.

Transition, adjustment, seam and gradient field each give a picture that is easier to look at. None of them tells the reader of that picture how large the disagreement was, or where it now lies. How much of the error between two images may a mosaic hide before it can no longer be measured in?
