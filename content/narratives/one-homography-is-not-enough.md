---
title: One Homography Is Not Enough
summary: "Parallax breaks the single-homography stitching model. The fixes loosen it: two homographies, a smooth affine field, a grid of homographies, a new shape outside the overlap, and warps that leave part of the work to a seam."
tagline: Aligning the overlap does not settle the rest of the image.
tags:
  - stitching
  - homography
  - classical
  - geometry
date: 2026-09-15
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: the-model
    label: The model
  - id: two-planes-and-smooth-warps
    label: Two planes and smooth warps
  - id: a-field-of-warps
    label: A field of warps
  - id: outside-the-overlap
    label: Shape outside the overlap
  - id: not-aligning-everything
    label: Not aligning everything
nodes:
  - id: homography
    page: homography
    area: the-model
    role: origin
    takeaway: A single 3x3 homography maps one pinhole image onto another exactly only when the scene is flat or the camera merely rotates about its center. Any camera translation through a 3-D scene creates parallax that one homography cannot represent, however well it is fit.
    remark: "All the later fixes here except Lin's affine field build on a homography. APAP's per-cell field is a spatially varying homography, and it reverts to a single global homography far from the matches."
  - id: spatially-varying-image-stitching
    page: spatially-varying-image-stitching
    area: the-model
    role: bridge
    takeaway: When the camera has moved and the scene has real depth structure, one homography leaves visible tears and ghosts. Spatially varying warps change across the image instead. Three methods of 2011 to 2013 come first here.
    remark: "These three differ in local model and estimator: two blended homographies, a continuous affine field estimated with the correspondences, or a homography per grid cell. Later methods reshape the outer area, align for a seam or predict a spline."
  - id: gao-dual-homography-stitching
    page: gao-dual-homography-stitching
    area: two-planes-and-smooth-warps
    role: milestone
    takeaway: "Gao's 2011 fix: cluster matched points into a ground plane and a distant plane, fit one homography to each by RANSAC, then blend the two per pixel by inverse distance to the nearest match of each group. It assumes that the scene has two dominant planes."
    remark: Each blended matrix is a homography, but the blend changes from pixel to pixel, so the warp as a whole is not. Straight architectural lines bow and need a separate straightening pass; stitching more than two images needs a special rule too, since blended homographies do not compose.
  - id: lin-sva-stitching
    page: lin-sva-stitching
    area: two-planes-and-smooth-warps
    role: milestone
    takeaway: "Lin's 2011 fix needs no plane count: a smoothly varying affine deviation around a global affine map, estimated jointly with the point correspondences by an EM loop borrowed from point-set registration. It is meant for depth that varies smoothly."
    remark: "Lin reports 1.92 px mean error on a V-shaped synthetic scene and 4.57 px on one with depth discontinuities, where the mean flow is also larger. APAP's authors argue, with pictures, that an affine field distorts the area outside the overlap."
  - id: apap-image-stitching
    page: apap-image-stitching
    area: a-field-of-warps
    role: milestone
    takeaway: APAP fits a homography per cell of a grid, each solved in closed form by a weighted least-squares that favors nearby correspondences. The warp stays projective in every cell and falls back gracefully to one global homography wherever local data run out.
    remark: "Outside the overlap it keeps the stretching of the global homography. The fit is also local to the source image only: nearby points with very different motion, as at a moving object, pull one local homography to an average and misalign."
  - id: half-projective-warps
    page: half-projective-warps
    area: outside-the-overlap
    role: milestone
    takeaway: "Chang, Sato and Chuang's 2014 warp keeps the homography on one side of a line, becomes a similarity far on the other, and joins the two with a differentiable band. It changes the shape of the mosaic, not the alignment."
    remark: "Two parameters beyond the homography place the band, and the warp can follow APAP. The paper reports no accuracy or distortion figure: its comparisons are pictures."
  - id: aanap-image-stitching
    page: aanap-image-stitching
    area: outside-the-overlap
    role: milestone
    takeaway: "AANAP (2015) runs moving DLT in the overlap, extends it outside with linearised local homographies and blends the result towards a global similarity fitted to the matches of one plane. Both images are warped."
    remark: "The similarity comes from the group of matches with the smallest rotation angle, a heuristic that needs at least one large enough group. The paper reports no accuracy figure: its comparisons are pictures."
  - id: parallax-tolerant-stitching
    page: parallax-tolerant-stitching
    area: not-aligning-everything
    role: milestone
    takeaway: "Zhang and Liu (2014) choose a homography by the cost of the seam it admits in one local region, refine it with a content-preserving mesh warp and join the images along a seam. The rest of the overlap need not align."
    remark: "The comparison with APAP is by pictures only. The authors report that the method sometimes fails when parallax is very large and the images are full of salient structures."
  - id: udis-plus-plus
    page: udis-plus-plus
    area: not-aligning-everything
    role: frontier
    takeaway: "UDIS++ (2023) predicts a homography and a thin-plate spline with one network, without matched keypoints, and a soft composition mask with a second. Neither network needs stitched ground truth."
    remark: "Its accuracy figures measure the warp alone, on the authors' own UDIS-D data set. The composition is judged by pictures, a user study and run time. The method takes two images."
  - id: q-warp-vs-correspondence
    question: At what point does a locally fit warp field stop being a stitching model and become dense correspondence estimation wearing a different name?
    area: not-aligning-everything
    role: question
edges:
  - from: homography
    to: spatially-varying-image-stitching
    type: prerequisite
    label: motivates
  - from: spatially-varying-image-stitching
    to: gao-dual-homography-stitching
    type: prerequisite
    label: instance
  - from: spatially-varying-image-stitching
    to: lin-sva-stitching
    type: prerequisite
    label: instance
  - from: spatially-varying-image-stitching
    to: apap-image-stitching
    type: prerequisite
    label: instance
  - from: gao-dual-homography-stitching
    to: apap-image-stitching
    type: evolution
    label: generalized by
  - from: lin-sva-stitching
    to: apap-image-stitching
    type: contrast
    label: compared with
  - from: gao-dual-homography-stitching
    to: lin-sva-stitching
    type: bridge
    label: 2011 contemporaries
  - from: apap-image-stitching
    to: half-projective-warps
    type: bridge
    label: can be followed by
  - from: apap-image-stitching
    to: aanap-image-stitching
    type: evolution
    label: extended by
  - from: half-projective-warps
    to: aanap-image-stitching
    type: contrast
    label: compared by pictures
  - from: apap-image-stitching
    to: parallax-tolerant-stitching
    type: contrast
    label: compared by pictures
  - from: apap-image-stitching
    to: udis-plus-plus
    type: bridge
    label: learned alternative
  - from: parallax-tolerant-stitching
    to: udis-plus-plus
    type: bridge
    label: seam or soft mask
lenses:
  - id: overview
    title: Overview
    coords:
      homography:
        - 1
        - 0
      parallax-tolerant-stitching:
        - 10
        - 1
      spatially-varying-image-stitching:
        - 1.5
        - 2
      udis-plus-plus:
        - 11.5
        - 2
      lin-sva-stitching:
        - 3.5
        - 3
      apap-image-stitching:
        - 4.5
        - 3
      gao-dual-homography-stitching:
        - 2.5
        - 4
      half-projective-warps:
        - 6
        - 4
      aanap-image-stitching:
        - 11
        - 4
      q-warp-vs-correspondence:
        - 16.5
        - 5
steps:
  - title: The Warp That Only Works Twice
    anchor: one-warp-two-conditions
    claim: A homography maps one pinhole image onto another exactly only when the scene is planar or the camera purely rotates; once a hand-held camera translates through a 3-D scene, parallax makes the single 3x3 matrix wrong by an amount that grows with the translation and with the scene's depth variation.
    focus:
      - homography
  - title: Two Planes, One Blend
    anchor: two-planes-one-blend
    claim: "Gao's 2011 fix assumes that an outdoor scene has two depth layers, a distant plane and a ground plane sweeping out from the camera. It clusters the matches, fits one homography per cluster and blends the two by distance."
    focus:
      - spatially-varying-image-stitching
      - gao-dual-homography-stitching
  - title: A Field That Bends but Stays Affine
    anchor: smooth-affine-field
    claim: "In the same year, Lin works without a plane count: a smoothly varying affine field, estimated together with the correspondences, absorbs gentle depth variation. Depth boundaries are its stated limit, and outside the overlap it stays affine."
    focus:
      - lin-sva-stitching
  - title: As Projective as the Data Allow
    anchor: as-projective-as-possible
    claim: "APAP replaces both the fixed plane count and the affine smoothing with a projective field: one closed-form weighted homography per grid cell, falling back to the single global homography far from the matches, and keeping that homography's stretching there."
    focus:
      - apap-image-stitching
  - title: A Shape for the Rest of the Image
    anchor: outside-the-overlap
    claim: "Matches constrain a warp only inside the overlap. Outside it the shape follows from how the warp is extended, and the half-projective warp and AANAP both steer it towards a similarity. Both are compared by pictures only."
    focus:
      - half-projective-warps
      - aanap-image-stitching
  - title: Not Everything Has to Align
    anchor: not-everything-has-to-align
    claim: "Parallax-tolerant stitching aligns one region well and leaves the rest to a seam. UDIS++ predicts a homography and a spline, then learns a soft seam mask. In both, part of the work is left to the composition."
    focus:
      - parallax-tolerant-stitching
      - udis-plus-plus
      - q-warp-vs-correspondence
---

## One Warp, Two Conditions

A [homography](/atlas/homography) is a non-singular 3x3 matrix with 8 degrees of freedom, mapping every point of one image onto its corresponding point in another. For pinhole images the map is exact under two physical conditions: the scene is a planar surface viewed by two cameras, or the camera's motion between the two shots is a pure rotation about its optical center with no translation. Either condition collapses the three-dimensional geometry of the scene into a single flat mapping that one matrix represents completely.

An ordinary hand-held photograph often meets neither condition. A photographer who steps sideways, or simply shifts weight between two exposures, translates the camera through a three-dimensional scene. That translation creates parallax. Photographs of three-dimensional scenes routinely violate the planar and the rotation assumption at once.

The consequence shows up directly in the stitched output. A single global homography, fit to the whole set of correspondences between two images, aligns the parts of the scene closest to its assumptions and leaves visible tears where the two images fail to register and ghosts where the same content appears twice. Every fix that follows gives up the single global map in some way, either in the warp itself or in what the warp is asked to align.

## Two Planes, One Blend

[Spatially varying image stitching](/atlas/spatially-varying-image-stitching) replaces the single homography with a warp that changes across the image, and Gao's 2011 method, [Gao Dual-Homography Stitching](/atlas/gao-dual-homography-stitching), is a literal instance. It assumes the scene reduces to exactly two dominant planes, a distant background plane and a ground plane sweeping out from the camera, and clusters SIFT correspondences by image position into a ground group and a distant group before fitting one homography per cluster via RANSAC at 95 percent consensus.

At every pixel, the two homographies are blended by a reciprocal-distance weight, so pixels near ground features warp mostly by the ground homography and pixels near distant features warp mostly by the other. The blend is a plain weighted average of the two matrices. Each blended matrix is still a homography, but it changes from pixel to pixel, so the mapping as a whole is not one. Straight architectural lines bow, and the method needs a separate straightening pass.

The method is now superseded for practical use by APAP's continuous grid, because its fix only works when the scene truly reduces to two planes. A third dominant plane in the scene, a tree at medium distance or a passing vehicle, belongs to neither cluster, and no blend of the other two can absorb it. In Table 1 of the APAP paper, the test error of Gao's method is above that of one homography on all five pairs.

## Smooth Affine Field

Published the same year as Gao's two-plane fix, [Lin Smoothly Varying Affine Stitching](/atlas/lin-sva-stitching) needs no plane count. Every feature in the first image gets its own affine transform, written as a global affine plus a per-feature deviation, regularised to be smooth via a Gaussian-kernel CPD-style EM that jointly estimates correspondence and warp. There is no cluster count to get wrong, because the deviation field can bend from place to place, as far as its smoothness allows.

Correspondence and warp are not solved in separate stages: an EM loop adapted from Coherent Point Drift estimates the soft assignment between source and target features and the deviation field together, annealing a bandwidth parameter down over many outer iterations. The scheme is meant for depth that varies smoothly, and it takes time. Lin reports about 8 minutes in MATLAB for 1200 SIFT features. APAP's authors report about 15 minutes for it on a 1024 by 768 pair, and typically tens of seconds for their own method.

The field stays affine everywhere, and that is where it runs out of room. APAP's authors argue that an affine model lacks the degrees of freedom of a perspective warp, and their pictures show the area outside the overlap distorted. Depth boundaries are the limit that Lin states. On two synthetic scenes of 500 by 500 pixels, Lin reports a mean error of 1.92 px for a V-shaped one, at a mean flow of 26.9 px, and 4.57 px for one with depth discontinuities, at a mean flow of 70.87 px. Lin adds that such errors are often small enough to blend over.

## As Projective As Possible

[APAP](/atlas/apap-image-stitching) keeps the local model projective and lets it vary anyway. The source image is divided into a grid of cells, and each cell gets its own homography, fit by a per-cell weighted DLT that down-weights correspondences far from the cell center. The fit is closed form, the right singular vector of the weighted design matrix with smallest singular value, one singular value decomposition per cell with no annealing schedule and no outer loop.

The weighting scheme also supplies its own regulariser. A floor on the per-correspondence weight keeps the fit from degenerating where local data run out, and as that floor dominates every cell's weighted DLT converges to the same solution, the field collapses to the global homography. Every cell stays projective, and cells far from the matches fall back to the one-homography baseline.

The per-cell grid subsumes the two-plane parametrisation as a special case. Lin's affine field is a peer, and the case for APAP there is a measured one. On its authors' temple pair the test RMSE is 2.04 px, against 12.21 px for Lin's method (Table 1 of the APAP paper), and APAP is ahead on every test of their five pairs.

The limits lie elsewhere. Far from the matches the field is the global homography, so it keeps that homography's stretching of shapes and areas. Chang and co-authors and the AANAP authors both point this out. Large parallax is the other limit.

## Outside The Overlap

Correspondences constrain a warp only inside the overlap. Outside it, the shape follows from how the warp is extended. Alignment and outer shape are therefore separate questions. A warp can align well and still stretch the outer parts, and a change of the outer shape need not improve alignment.

The [half-projective warp](/atlas/half-projective-warps) of Chang, Sato and Chuang (2014) takes a homography and changes only its shape. On one side of a line it is that homography. Far on the other side it is a similarity. A continuously differentiable band joins the two. Two parameters place the band, chosen to keep the warps of both images close to a similarity. Points that the homography misses stay apart, so better alignment has to come from elsewhere, and the warp can follow APAP.

[AANAP](/atlas/aanap-image-stitching) (2015) builds the extension around moving DLT, which it keeps in the overlap without the weight floor. Outside the overlap it linearises the local homographies at the border. It then blends the result towards a global similarity fitted to the matches of one plane, and warps both images.

Neither paper reports an accuracy figure. The AANAP authors compare the two warps on two image pairs, by pictures. On one pair they report that the half-projective warp, alone or combined with APAP, leaves the buildings on one side not parallel to the temples. They attribute this to a similarity taken from the global homography. Their own choice of plane is a heuristic, and it fails when no group of matches is large enough. The AANAP authors leave large motion with parallax to future work.

## Not Everything Has To Align

[Parallax-tolerant stitching](/atlas/parallax-tolerant-stitching) by Zhang and Liu (2014) gives up alignment over the whole overlap. It looks for a homography that admits a cheap seam in one local region, refines it with a content-preserving mesh warp and joins the two images along a seam. Candidate homographies are ranked by the predicted quality of that seam, not by how many matches they align. In pictures made with the same seam cut and blending for both methods, the authors show APAP bending a straight line in one scene and distorting a pillar in another. They also report that their method sometimes fails when parallax is very large and the images are full of salient structures.

Seams are not new here. Gao and Lin both cut one after the warp, and the APAP authors leave serious misalignment and moving objects to deghosting. In parallax-tolerant stitching the seam also decides which homography is used.

[UDIS++](/atlas/udis-plus-plus) (Nie and co-authors, 2023) learns both parts. One network predicts a homography and a thin-plate spline, without matched keypoints. A second predicts a soft mask that composes the two warped images. On the authors' UDIS-D test set of 1106 pairs, with average fusion, the warp alone reaches 25.43 dB PSNR and 0.838 SSIM. The same table gives 24.01 dB and 0.808 for ELA, the best baseline, and 23.79 dB and 0.794 for APAP. The paper does not state the region over which these values are taken. One smooth spline cannot represent a jump of the displacement at a depth edge, so there the result depends on the mask avoiding the misaligned content.

The warp is one stage of [image stitching](/atlas/image-stitching). What a stitcher does with the error that remains is the subject of [Where Two Photographs Meet](/atlas/narratives/where-two-photographs-meet). The warp still leaves a question open. At what point does a locally fit warp field stop being a stitching model and become dense correspondence estimation wearing a different name?
