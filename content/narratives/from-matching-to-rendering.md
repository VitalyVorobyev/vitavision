---
title: 'Matching Pixels, Rendering Scenes'
summary: 'Dense reconstruction from photographs asks which pixel matches which, and a rule makes neighbouring answers agree. Radiance fields ask which scene would reproduce the photographs. The second question has not removed the first: a scene that reproduces photographs is not yet a surface that can be measured.'
tagline: 'Two questions about the same photographs, and what each answer can be used for.'
tags:
  - stereo
  - 3d-reconstruction
  - depth
date: '2027-01-01'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: pair
    label: Two views
  - id: collection
    label: Many views
  - id: scene
    label: Rendering a scene
nodes:
  - id: dense-stereo-matching
    page: dense-stereo-matching
    area: pair
    role: concept
    takeaway: 'Asks for the disparity of every pixel of a reference image. With calibration the disparity gives metric depth. Methods differ in the matching cost and in how neighbouring pixels are made to agree.'
  - id: semi-global-matching
    page: semi-global-matching
    area: pair
    role: milestone
    takeaway: 'Sums minimum path costs from 8 or 16 directions. One hand-set penalty applies to a disparity step of one pixel and a larger one to any bigger step. It needs no training.'
    remark: 'The paper does not state the value of the larger penalty for any of its results.'
  - id: gc-net
    page: gc-net
    area: pair
    role: milestone
    takeaway: 'Learns the features, builds a cost volume that keeps both feature vectors, filters it with 3-D convolutions and reads a sub-pixel disparity as an expectation.'
    remark: 'Between two equally good matches the expectation returns a value that is neither.'
  - id: raft
    page: raft
    area: pair
    role: foundational
    takeaway: 'Estimates optical flow by correcting one flow field many times with a recurrent unit that looks up correlation values around the current estimate.'
  - id: raft-stereo
    page: raft-stereo
    area: pair
    role: milestone
    takeaway: 'Correlates pixels of the same row only and updates the disparity from zero with recurrent units at three resolutions, without 3-D convolutions. The number of updates trades time for accuracy.'
  - id: colmap
    page: colmap
    area: collection
    role: foundational
    takeaway: 'Structure from motion: recovers camera poses and a sparse point cloud from an unordered image collection. Multi-view stereo and radiance fields can take such cameras as input.'
    remark: 'Poses from images alone have no metric unit without a known length or baseline.'
  - id: pixelwise-view-selection-mvs
    page: pixelwise-view-selection-mvs
    area: collection
    role: milestone
    takeaway: 'Estimates a depth, a normal and the usable source images for every pixel, then filters and fuses the maps into points with normals. Its rules are designed, not trained.'
  - id: mvsnet
    page: mvsnet
    area: collection
    role: milestone
    takeaway: 'Warps learned features onto depth planes of the reference camera, takes their variance across views as the cost and filters it with a 3-D network.'
    remark: 'The network models no per-pixel visibility. Cameras and a depth range must be known.'
  - id: radiance-fields
    page: radiance-fields
    area: scene
    role: concept
    takeaway: 'A scene as density or opacity and view-dependent colour, fitted to photographs with known cameras until rendering it reproduces them. Each scene has its own optimisation.'
    remark: 'A radiance field need not be a neural network.'
  - id: nerf
    page: nerf
    area: scene
    role: milestone
    takeaway: 'Stores the field in the weights of fully connected networks and renders it by sampling along each camera ray. Small to store, slow to optimise and to render.'
  - id: instant-ngp
    page: instant-ngp
    area: scene
    role: milestone
    takeaway: 'Stores learned features in hash tables at several resolutions and decodes them with small networks, so that a scene is fitted within minutes.'
    remark: 'Hash collisions leave a grainy structure, most visible on signed distance functions.'
  - id: gaussian-splatting
    page: gaussian-splatting
    area: scene
    role: milestone
    takeaway: 'Stores the scene as explicit Gaussians without a network and rasterises them in depth order. Fast to render, at the price of a much larger model than hash tables need.'
    remark: 'The authors report artifacts in poorly observed regions.'
  - id: q-checked-surface
    question: 'A rendering can be checked against a held-out photograph. Against what is a surface checked before a measurement is taken from it?'
    area: scene
    role: question
edges:
  - from: dense-stereo-matching
    to: semi-global-matching
    type: prerequisite
  - from: semi-global-matching
    to: gc-net
    type: contrast
    label: hand-set or trained
  - from: raft
    to: raft-stereo
    type: evolution
    label: flow to disparity
  - from: gc-net
    to: raft-stereo
    type: contrast
    label: filtering or updating
  - from: dense-stereo-matching
    to: pixelwise-view-selection-mvs
    type: bridge
    label: more views
  - from: colmap
    to: pixelwise-view-selection-mvs
    type: prerequisite
    label: cameras
  - from: gc-net
    to: mvsnet
    type: evolution
    label: volume and soft argmin
  - from: pixelwise-view-selection-mvs
    to: mvsnet
    type: contrast
    label: chosen or equal views
  - from: colmap
    to: radiance-fields
    type: bridge
    label: cameras again
  - from: dense-stereo-matching
    to: radiance-fields
    type: contrast
    label: match or reproduce
  - from: radiance-fields
    to: nerf
    type: prerequisite
  - from: nerf
    to: instant-ngp
    type: evolution
    label: learned hash input
  - from: nerf
    to: gaussian-splatting
    type: contrast
    label: network or primitives
  - from: instant-ngp
    to: gaussian-splatting
    type: contrast
    label: size or frame rate
  - from: radiance-fields
    to: q-checked-surface
    type: bridge
    label: not a surface
lenses:
  - id: overview
    title: Overview
    coords:
      dense-stereo-matching:
        - 0
        - 0
      semi-global-matching:
        - 1.5
        - 0
      gc-net:
        - 4.4
        - 0
      raft:
        - 7.2
        - 0
      raft-stereo:
        - 8.7
        - 0
      colmap:
        - 2.8
        - 1
      pixelwise-view-selection-mvs:
        - 4.3
        - 1
      mvsnet:
        - 5.8
        - 1
      radiance-fields:
        - 7.2
        - 2
      nerf:
        - 8.7
        - 2
      instant-ngp:
        - 10.2
        - 2
      gaussian-splatting:
        - 11.7
        - 2
      q-checked-surface:
        - 13.2
        - 2
  - id: agreement
    title: Who makes neighbours agree
    coords:
      dense-stereo-matching:
        - 0
        - 0
      semi-global-matching:
        - 1.5
        - 0
      gc-net:
        - 3
        - 0
      raft:
        - 4.5
        - 1
      raft-stereo:
        - 6
        - 0
  - id: many-views
    title: Many views
    coords:
      dense-stereo-matching:
        - 0
        - 0
      pixelwise-view-selection-mvs:
        - 1.6
        - 0
      mvsnet:
        - 3.2
        - 0
      colmap:
        - 0.8
        - 1
      gc-net:
        - 2.4
        - 1
  - id: rendering
    title: Rendering a scene
    coords:
      colmap:
        - 0
        - 0
      radiance-fields:
        - 1.5
        - 0
      nerf:
        - 3
        - 0
      instant-ngp:
        - 4.5
        - 1
      gaussian-splatting:
        - 6
        - 1
      q-checked-surface:
        - 1.5
        - 1
steps:
  - title: Which pixel matches which
    anchor: which-pixel-matches-which
    claim: 'In a calibrated, rectified pair the shift of a point between the two images gives its depth. A cost for every candidate shift is rarely enough on its own, so neighbouring pixels have to be made to agree, and doing that exactly in two dimensions is too expensive for common penalties.'
    focus:
      - dense-stereo-matching
  - title: Penalties written by hand
    anchor: penalties-written-by-hand
    claim: 'Semi-global matching approximates the two-dimensional problem by summing one-dimensional ones along 8 or 16 directions, with two penalties for a change of disparity. Nothing in it is trained.'
    focus:
      - dense-stereo-matching
      - semi-global-matching
  - title: A learned volume
    anchor: a-learned-volume
    claim: 'GC-Net learns both the description of a pixel and the filter that gathers support over position and disparity. The volume that it filters holds both feature vectors for every candidate disparity, over a range fixed in advance.'
    focus:
      - semi-global-matching
      - gc-net
  - title: A sequence of updates
    anchor: a-sequence-of-updates
    claim: 'RAFT-Stereo takes the recurrent design of an optical flow network, correlates pixels of the same row and corrects one disparity map step by step. The coupling of neighbours sits in the learned update.'
    focus:
      - raft
      - raft-stereo
      - gc-net
  - title: More than two views
    anchor: more-than-two-views
    claim: 'With many photographs the cameras come from structure from motion, and a new choice appears: which images can be trusted at which pixel. Pixelwise view selection makes that choice with designed probabilistic rules.'
    focus:
      - colmap
      - pixelwise-view-selection-mvs
  - title: The volume in front of a camera
    anchor: the-volume-in-front-of-a-camera
    claim: 'MVSNet builds the learned volume on depth planes of a reference camera and merges the views by their variance, whatever their number. Its authors measure about 100 times the speed of COLMAP, the designed method, on DTU. On Tanks and Temples its mean f-score is higher, and COLMAP is ahead on four of eight scenes.'
    focus:
      - mvsnet
      - gc-net
      - pixelwise-view-selection-mvs
  - title: Which scene reproduces the photographs
    anchor: which-scene-reproduces-the-photographs
    claim: 'A radiance field is optimised until rendering it from each known camera comes close to the photograph taken there. The optimisation matches no pixels, but the cameras often come from matching. NeRF holds the field in network weights and pays for it in optimisation and rendering time.'
    focus:
      - radiance-fields
      - nerf
      - colmap
  - title: What to store
    anchor: what-to-store
    claim: 'Network weights, hash tables and explicit Gaussians are three places to keep the same kind of scene. The choice affects training time, frame rate, model size and image quality. Where hash tables and Gaussians were run on the same data and GPU, neither led in all of these.'
    focus:
      - nerf
      - instant-ngp
      - gaussian-splatting
  - title: What measuring still needs
    anchor: what-measuring-still-needs
    claim: 'A fitted radiance field is not a surface, and its unit of length is that of the camera poses. Measuring needs a metric surface with a known error. A calibrated pair gives metric depth, but how large its error is still depends on the matching.'
    focus:
      - dense-stereo-matching
      - radiance-fields
      - q-checked-surface
---

Photographs of a scene taken from several places contain its shape. One way to get it out is to find, for every pixel, the pixel in another image that shows the same point, and to compute the depth from the two. Another way is to look for a scene which, rendered from the same cameras, gives the same photographs. The two questions can start from the same photographs with known cameras, and they return different things. The first returns depth and needs a rule that makes neighbouring pixels agree. The second returns something that can be rendered from new viewpoints, which is not yet something that can be measured.

## Which pixel matches which

Take two calibrated cameras side by side and [rectify](/atlas/stereo-rectification) their images. A scene point then appears on the same row in both, and its shift along the row is the disparity. For a focal length in pixels, a baseline and equal principal points, the depth is the product of focal length and baseline divided by the disparity. [Dense stereo matching](/atlas/dense-stereo-matching) asks for that shift at every pixel.

The answer starts with a cost that says how badly a pixel agrees with each candidate. The cost alone is rarely enough. A textureless wall gives a flat curve, a repeated pattern gives several similar minima, and an occluded pixel has no correct candidate. The [taxonomy of Scharstein and Szeliski](/papers/scharstein2002-taxonomy) describes stereo methods by up to four steps: the cost, its aggregation over a support, the choice of a disparity and a refinement. A local method aggregates over a window and thereby usually assumes that the window has one disparity. A global method states smoothness as an energy, the matching costs plus a penalty where neighbours disagree, and minimises it. In two dimensions that minimisation is NP-hard for common penalties. Dynamic programming solves one scanline exactly, but rows that are solved independently show horizontal streaks. What is wanted is a rule that couples neighbours in every direction at an affordable price.

## Penalties written by hand

[Semi-global matching](/atlas/semi-global-matching) solves one-dimensional problems along 8 or 16 paths that reach each pixel and adds the results. Along a path, a disparity step of one pixel costs one penalty and any larger step a second one, which is never lower. A small first penalty permits slanted and curved surfaces. The second one does not grow with the size of the jump, which keeps depth edges, and it is lowered where the image intensity changes. Single pixels are compared, either by the measure of Birchfield and Tomasi or by a mutual information table computed from the pair itself. A check between the maps of the two images rejects inconsistent pixels.

On the Middlebury table of October 2006, the method with its mutual information cost, peak removal and interpolation has 3.26, 1.00, 6.02 and 3.06 % of unoccluded pixels more than 1 px from the ground truth on Tsukuba, Venus, Teddy and Cones. On Teddy, with 64 disparities, it runs in 1.8 s on a 2.2 GHz Opteron. The rule is short and needs no training data, but its parameters were selected on these four pairs. What a step costs and along which paths support travels are fixed by design. What counts as similar is either fixed too or, with mutual information, computed from the pair itself.

## A learned volume

[GC-Net](/atlas/gc-net) replaces these choices by layers trained on stereo pairs with known disparity. A 2-D network shared between the views describes every pixel by a vector of features. The cost volume places the two vectors of each candidate match side by side and does not reduce them to a number. A 3-D encoder-decoder filters the volume over height, width and disparity, so the support of a match is learned too. The disparity is the mean of the candidates, weighted by a softmax that favours low costs. This soft argmin gives sub-pixel values and is differentiable, so the layers before it can be trained through it.

On the KITTI 2015 test set the paper reports 2.87 % of outliers over all pixels, an outlier being wrong by more than 3 px and more than 5 % of the true disparity. On foreground pixels the figure is 6.16 %, where DispNetC in the same table has 4.41 %. The mean has a known weakness: between two equally good matches it returns a value that is neither. The volume has a price as well. At half resolution it holds two feature vectors for every position and every disparity level. Its range of disparities is fixed when the network is built, and it grows linearly with that range. The images and thresholds differ from those of the previous section, so the two sets of numbers do not order the methods.

## A sequence of updates

[RAFT](/atlas/raft) estimates optical flow by keeping one flow field and correcting it many times. A recurrent unit reads correlation values around the current estimate and predicts a change. [RAFT-Stereo](/atlas/raft-stereo) carries this design to rectified pairs. Only pixels of the same row are correlated, so the volume has one dimension fewer than that of RAFT and holds one number per candidate. The disparity starts at zero and is updated by recurrent units at three resolutions, with 2-D convolutions and no argmin over a filtered volume.

The number of updates is a setting, and stopping early trades accuracy for time. The final model takes 0.338 s for a pair of 1248 × 384 pixels with 32 updates, on a GPU that the paper does not state. Trained on the synthetic Scene Flow data only, run with 80 updates and averaged over six trainings, it has 18.33 % of pixels more than 2 px off on the Middlebury validation images at full resolution, where DSMNet has 21.8 %. At quarter resolution DSMNet is lower, 8.1 against 9.36 %.

Two penalties, a trained filter and a trained update are three places to put the rule that couples neighbours. As described here, all three methods match two images, and a point that only one of them shows has no match. Semi-global matching can also fuse the results of several pairs.

## More than two views

A collection of photographs sees a surface from many places, so a point hidden in one image can be visible in others. The price is that the camera of every image must be known. For an unordered collection these come from structure from motion: [COLMAP](/atlas/colmap) recovers the poses and a sparse point cloud from the images, including uncalibrated ones. The dense stage takes the cameras as given.

[Pixelwise view selection](/atlas/pixelwise-view-selection-mvs) estimates for every pixel of a reference image a depth, a surface normal and the source images to use. A source can be blocked at one pixel and useful at the next, so the choice is made per pixel, from an estimate of occlusion and from the triangulation angle, the angle of view on the surface and the resolution. Depths and normals are searched in the manner of PatchMatch, by passing good hypotheses between neighbouring pixels, and a second stage asks that the maps of different views agree. The maps are then filtered and fused into points with normals.

On the Strecha benchmark the raw depth maps have 82.7 % (Fountain) and 69.1 % (Herzjesu) of pixels within 2 cm. The work is considerable: about 50 s per sweep for a 7 MP reference image with 127 sources on one Titan X.

## The volume in front of a camera

[MVSNet](/atlas/mvsnet) brings the learned volume to many views. The features of every source image are warped by homographies onto a stack of depth planes in front of the reference camera. The variance over all views, the reference included, gives one cost volume, whatever the number of images. A 3-D encoder-decoder filters it, and the soft argmin of GC-Net turns it into a depth. The cameras must be known, and the depth range and the source views are taken from a sparse reconstruction.

Every chosen view counts equally in the variance, because the network has no model of per-pixel visibility, and it returns no normals. Doubtful depths are removed afterwards by a probability threshold and a check between views. On the 22 evaluation scans of DTU the mean accuracy is 0.396 mm, the mean completeness 0.527 mm and their average 0.462 mm, lower being better. Gipuma, a method without training, has the better accuracy, 0.283 mm, and the worse completeness, 0.873 mm. On the intermediate set of Tanks and Temples, without fine-tuning, the mean f-score, higher being better, is 43.48 against 42.14 for COLMAP, whose dense stage is the pixelwise view selection above. COLMAP is higher on four of the eight scenes. On the DTU evaluation set the authors measure about 100 times the speed of COLMAP, on one machine that they do not describe. All of these methods, learned or not, still answer where in space the point seen at a pixel lies.

## Which scene reproduces the photographs

A [radiance field](/atlas/radiance-fields) asks something else. The scene is a function that gives a density at every point and a colour at every point and viewing direction. A pixel is rendered by adding up colour along its ray, each sample weighted by how much of the ray reaches it and stops there. The parameters are optimised, separately for each scene, until rendering from every camera reproduces its photograph as closely as possible. This fit matches no pixel to another, although the cameras often come from matched features. The views have to agree because one scene must explain all of them.

[NeRF](/atlas/nerf) holds the function in the weights of fully connected networks and gives them sines and cosines of the coordinates as input. The cameras are again inputs: exact ones for synthetic images, and those of COLMAP for real ones. On the 8 scenes of its realistic synthetic set it reaches a mean PSNR of 31.01 dB on held-out views with 5 MB of weights per scene. Optimising a scene takes about 1 to 2 days on a V100, and one frame about 30 s. Every sample of every ray goes through a network, 150 to 200 million queries for one frame.

## What to store

[Instant NGP](/atlas/instant-ngp) keeps the volume rendering and moves most of the scene into hash tables of learned features at 16 resolutions, read by small networks. It also skips empty space. Its authors compare it with a nearly identical version of their code that uses sines and cosines and a larger network. After 5 min the hash tables reach 33.18 dB and the sines and cosines 30.06 dB (mean PSNR over the 8 synthetic scenes; the model sizes differ). Collisions in the tables leave a grainy structure, most visible when the method is fitted to signed distance functions.

[3D Gaussian Splatting](/atlas/gaussian-splatting) has no network and samples no rays. The scene is a set of anisotropic Gaussians with an opacity and a view-dependent colour, started on real scenes from the sparse points of structure from motion. A rasteriser projects them and blends them in depth order. Its authors ran Instant NGP and their method on the same data and GPU. On the 9 Mip-NeRF360 scenes, the Gaussians after 30,000 iterations reach 27.21 dB at 134 frames per second, with 734 MB and about 42 min of training. The smaller Instant NGP model reaches 25.30 dB at 11.7 frames per second, with 13 MB and under 6 min. The Mip-NeRF360 paper's own PSNR on these scenes is higher than both, 27.69 dB, while the Gaussians are better than it in SSIM and LPIPS. Which store is right depends on whether training time, frame rate, memory or a particular image measure decides.

## What measuring still needs

The quality figures of the last two chapters compare rendered pictures with photographs, and the other figures are times, sizes and frame rates. None of them measures a shape. A density field or a set of Gaussians that reproduces photographs is not a surface. Extracting one from a density takes a threshold or another rule that the rendering equations do not contain, and the authors of Gaussian splatting leave open whether their Gaussians can be used to reconstruct a mesh. The unit of length is also open. If the scene and the camera positions are scaled together, and a density is divided by the same factor, every pixel stays the same, so the field has the unit of its poses, and poses from images alone have none without a known length or baseline. Multi-view stereo run on such poses inherits the same gap.

A calibrated stereo pair carries its unit in the baseline, and the way a matching error turns into a depth error can be written down: for a fixed matching error it grows, to first order, with the square of the distance. For a focal length of 1000 px, a baseline of 0.12 m and a disparity error of a quarter of a pixel, that is about 8 mm at 2 m and about 0.2 m at 10 m. The formula does not say how large the disparity error is on a given surface. That depends on the calibration and on the matching: its cost, its rule for neighbours and its treatment of what one camera cannot see. A radiance field can serve where the result to be delivered is an image. Where it is a length, a rendering can be checked against a held-out photograph, but against what is a surface checked before a measurement is taken from it?
