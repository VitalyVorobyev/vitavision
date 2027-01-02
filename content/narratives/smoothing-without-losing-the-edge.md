---
title: Smoothing Without Losing the Edge
summary: 'Noise and edges live in the same pixels. Blur lowers the first and flattens or moves the second, and each later idea changes which pixels may be averaged.'
tagline: 'Which pixels may be averaged, from a Gaussian kernel to a trained network.'
tags:
  - image-denoising
  - edge-detection
  - classical
  - deep-learning
date: '2027-01-02'
author: Vitaly Vorobyev
walkthrough: focus
areas:
  - id: blur
    label: Linear blur
  - id: flow
    label: Diffusion and energies
  - id: weights
    label: Weights and patches
  - id: learned
    label: Learned
nodes:
  - id: scale-space
    page: scale-space
    area: blur
    role: origin
    takeaway: 'Gaussians of growing width suppress fine structure step by step. Which pixels are averaged depends on position alone.'
    remark: 'The same family solves the linear diffusion equation. It smooths equally strongly on an edge and in a flat region.'
  - id: marr-hildreth-edge-detector
    page: marr-hildreth-edge-detector
    area: blur
    role: milestone
    takeaway: 'Takes edges as the zero-crossings of the Laplacian of a Gaussian-smoothed image, at several widths.'
    remark: 'On a curved edge the crossing is displaced outwards by the blur. The paper gives no discrete rule and no strength threshold.'
  - id: canny-edge-detector
    page: canny-edge-detector
    area: blur
    role: milestone
    takeaway: 'Derives the edge filter from criteria for detection, localisation and a single response, and approximates it by the derivative of a Gaussian.'
    remark: 'A wider Gaussian detects better and localises worse on the straight step of the model.'
  - id: perona-malik-diffusion
    page: perona-malik-diffusion
    area: flow
    role: milestone
    takeaway: 'Diffuses the image with a conductance that falls where the gradient is large, so that smoothing acts inside regions and little across their boundaries.'
    remark: 'The step count sets the scale and no data term holds the result near the input. A strong outlier can protect itself.'
  - id: rof-total-variation-denoising
    page: rof-total-variation-denoising
    area: flow
    role: milestone
    takeaway: 'Seeks an image of small total variation whose difference from the input has the variance of the noise.'
    remark: 'Sharp jumps are allowed. The noise level must be known, and the evaluation in the paper is visual.'
  - id: bilateral-filter
    page: bilateral-filter
    area: weights
    role: milestone
    takeaway: 'Weights each neighbour by its distance and by its difference in value, in one pass over a window.'
    remark: 'The range width must stay well below the height of the edge. An isolated outlier passes almost unchanged.'
  - id: non-local-means
    page: non-local-means
    area: weights
    role: milestone
    takeaway: 'Averages the pixels of a search window by how similar the patches around them are, with no term in their distance.'
    remark: 'It gains from repeated structure. The noise level must be known or estimated.'
  - id: bm3d
    page: bm3d
    area: weights
    role: milestone
    takeaway: 'Stacks similar blocks into a group, shrinks the spectrum of the group and averages the overlapping block estimates.'
    remark: 'A first pass by hard thresholding guides a second pass by a Wiener filter. The noise is assumed white, Gaussian and of known level.'
  - id: kaze
    page: kaze
    area: flow
    role: bridge
    takeaway: 'Builds the scale space of a keypoint detector by nonlinear diffusion instead of Gaussian convolution.'
    remark: 'The paper has no ablation, so its gains cannot be assigned to the diffusion alone.'
  - id: guided-filter
    page: guided-filter
    area: weights
    role: bridge
    takeaway: 'Fits a linear function of a guide image in every window, in a time that does not depend on the window radius.'
    remark: 'Filtering an image under itself largely keeps the noise next to a strong edge.'
  - id: dncnn
    page: dncnn
    area: learned
    role: frontier
    takeaway: 'A convolutional network predicts the noise and subtracts it, after training on synthetic Gaussian noise.'
    remark: 'No PSNR on real-camera noise is reported.'
  - id: q-edge-displacement
    question: 'How far does a denoiser move the edge that has to be measured?'
    area: learned
    role: question
edges:
  - from: scale-space
    to: marr-hildreth-edge-detector
    type: prerequisite
  - from: scale-space
    to: perona-malik-diffusion
    type: prerequisite
  - from: scale-space
    to: kaze
    type: prerequisite
  - from: marr-hildreth-edge-detector
    to: canny-edge-detector
    type: contrast
    label: Laplacian or slope
  - from: perona-malik-diffusion
    to: kaze
    type: evolution
    label: smoothed gradient
  - from: perona-malik-diffusion
    to: rof-total-variation-denoising
    type: contrast
    label: with a data term
  - from: perona-malik-diffusion
    to: bilateral-filter
    type: contrast
    label: iterate or one pass
  - from: bilateral-filter
    to: guided-filter
    type: contrast
    label: weights or fit
  - from: bilateral-filter
    to: non-local-means
    type: contrast
    label: values or patches
  - from: non-local-means
    to: bm3d
    type: contrast
    label: mean or shrinkage
  - from: bm3d
    to: dncnn
    type: contrast
    label: designed or trained
  - from: marr-hildreth-edge-detector
    to: q-edge-displacement
    type: bridge
    label: curved edge bias
  - from: dncnn
    to: q-edge-displacement
    type: bridge
    label: not reported
lenses:
  - id: overview
    title: Overview
    coords:
      kaze:
        - 11.5
        - 0
      guided-filter:
        - 14.5
        - 0
      scale-space:
        - 6.5
        - 1
      bilateral-filter:
        - 8
        - 1
      non-local-means:
        - 10.5
        - 1
      perona-malik-diffusion:
        - 3.5
        - 2
      rof-total-variation-denoising:
        - 4.5
        - 3
      bm3d:
        - 11
        - 3
      canny-edge-detector:
        - 1
        - 4
      dncnn:
        - 19
        - 4
      marr-hildreth-edge-detector:
        - 0.5
        - 5
      q-edge-displacement:
        - 20
        - 5
steps:
  - title: Position Alone
    anchor: position-alone
    claim: 'A Gaussian averages neighbours by their distance and nothing else. It lowers the noise wherever it acts, and it suppresses the fine structure of the scene with it.'
    focus:
      - scale-space
  - title: What Blur Does to an Edge
    anchor: what-blur-does-to-an-edge
    claim: 'Gaussian smoothing flattens an edge, and on a curved boundary it also moves it. Marr and Hildreth read edges from the smoothed image at several widths. Canny shows that the width trades detection against localisation.'
    focus:
      - marr-hildreth-edge-detector
      - canny-edge-detector
  - title: Flow That Stops at Edges
    anchor: flow-that-stops-at-edges
    claim: 'Perona and Malik let the image diffuse less where its gradient is large, so that pixel values decide where averaging happens. KAZE builds a keypoint detector on that flow.'
    focus:
      - perona-malik-diffusion
      - kaze
  - title: A Variance to Keep
    anchor: a-variance-to-keep
    claim: 'Rudin, Osher and Fatemi ask for an image of small total variation whose difference from the input has the variance of the noise. The weight of the data term follows from the noise level.'
    focus:
      - rof-total-variation-denoising
  - title: Pixels That Look Alike
    anchor: pixels-that-look-alike
    claim: 'The bilateral filter weights neighbours by position and by value in a single pass. The guided filter fits a linear function of a guide in every window, and its cost does not grow with the radius.'
    focus:
      - bilateral-filter
      - guided-filter
  - title: Patches and Groups
    anchor: patches-and-groups
    claim: 'Non-local means compares whole patches to decide which pixels belong together. BM3D stacks similar blocks and filters the group in a transform domain instead of averaging the similar pixels.'
    focus:
      - non-local-means
      - bm3d
  - title: A Learned Mapping
    anchor: a-learned-mapping
    claim: 'DnCNN leaves the choice of samples to training. On BSD68 with synthetic Gaussian noise it is about 0.6 dB above BM3D, and on the repetitive texture of Barbara BM3D stays ahead.'
    focus:
      - dncnn
      - bm3d
  - title: Where the Edge Is Now
    anchor: where-the-edge-is-now
    claim: 'None of the papers on the denoisers here reports an error of edge position. Whoever measures on a filtered image has to establish it on a model of the edge in question.'
    focus:
      - q-edge-displacement
      - marr-hildreth-edge-detector
      - dncnn
---

A camera image carries noise, and it carries the edges that a program wants to find or measure. Both are differences between neighbouring pixels. A filter that removes the one by averaging can take the other with it. This narrative follows one choice through [image denoising](/atlas/image-denoising) and edge detection: which pixels may be averaged.

## Position Alone

The usual model adds noise to a clean image at every pixel. One observation does not fix both parts, so every method has to assume something about the clean image. The first assumption is that it varies slowly between edges.

Gaussian smoothing acts on that assumption. Each output value is a mean of its neighbours, with weights that depend on the offset only. With weights fixed in advance and white noise of variance $\sigma^2$, the variance left in an output is $\sigma^2$ times the sum of the squared weights. For a Gaussian of width $s \ge 1$ pixel that sum is about $1/(4\pi s^2)$. A wider kernel leaves less noise.

It also leaves less of the scene. The family of images obtained with Gaussians of growing width is the linear [scale space](/atlas/scale-space): fine structure is suppressed step by step and only coarser structure survives. The same family solves the heat equation, with diffusion time $t = s^2/2$. Koenderink derives that equation from two requirements: no feature at a coarse scale without a cause at a finer one, and smoothing that is the same at every place and in every direction.

The second requirement is what an edge suffers from. A kernel that is the same everywhere has no way to treat a difference across an object boundary differently from a difference caused by noise.

## What Blur Does to an Edge

Take an isolated straight step in brightness, sharp or already blurred by a Gaussian. Smoothing lowers its slope, but the point of largest slope and the zero of the second derivative stay where they were. A curved boundary is different. For a disc of radius $R$ much larger than the total blur $s$, the gradient maximum lies about $s^2/(2R)$ inside the boundary. The zero-crossing of the Laplacian lies about $s^2/(2R)$ outside it.

[Marr and Hildreth](/atlas/marr-hildreth-edge-detector) (1980) take edges as the zero-crossings of the Laplacian of the Gaussian-smoothed image. They compute them at several widths and attribute to one physical cause the segments that agree in position and orientation in at least two adjacent, reasonably separated scales. The Laplacian is one filter without a preferred direction. On a straight edge it also takes the second derivative along the edge, which adds noise and no signal.

[Canny](/atlas/canny-edge-detector) (1986) asks what the best linear filter is for a step in white noise, by criteria for detection, localisation and a single response per edge. The derivative of a Gaussian is an efficient approximation of the answer. Doubling its width multiplies the detection measure by $\sqrt{2}$ and divides the localisation measure by $\sqrt{2}$. No width improves both. Canny keeps the maxima of the gradient along its direction and links them with two thresholds.

Both detectors choose where an edge is after smoothing. The blur has already happened, and it was the same on the edge as beside it.

## Flow That Stops at Edges

[Perona and Malik](/atlas/perona-malik-diffusion) (1990) keep the diffusion and drop the sameness. The image diffuses under a conductance that falls where the gradient of the current image is large. Smoothing then acts mainly inside regions and little across their boundaries. In the discrete form, each step exchanges value between a pixel and its four neighbours, and a large difference lets little pass. Position still matters, but the values now decide how much a neighbour counts.

For a nonnegative, differentiable conductance and no flux through the border, the solution never leaves the range of values of the initial image. The slope of an edge is not bounded in that way: where the flux falls with growing gradient, the edge gets steeper. The authors state that boundaries keep their positions across scales, and show this on images without measuring an error.

The result depends on a contrast parameter, a step and a step count. The authors state that the scheme does not give a correct multiscale segmentation when noise gradients exceed edge gradients and the noise level varies over the image. The gradient is taken without pre-smoothing, so a single strong outlier can protect itself. With the exponential conductance it may survive almost unchanged.

[KAZE](/atlas/kaze) (2012) puts this equation under a keypoint detector. It evaluates the conductance on a smoothed gradient, integrates with an implicit splitting scheme and looks for maxima of the Hessian determinant. The authors compare repeatability with SURF, SIFT and STAR on the Mikolajczyk sequences and on their own Iguazu set, and KAZE's margin is largest under blur, noise and compression. The paper has no ablation, so that margin cannot be assigned to the diffusion alone.

## A Variance to Keep

Diffusion by itself has no reason to stop near the input. [ROF total-variation denoising](/atlas/rof-total-variation-denoising) (1992), by Rudin, Osher and Fatemi, states the goal as a constrained problem. Among the images that keep the mean of the input and differ from it by a residual with the variance of the noise, it seeks one of small total variation.

Total variation, the integral of the gradient magnitude, penalises oscillation and still allows sharp jumps. The paper reaches the solution by evolving a partial differential equation, whose weight on the data term is computed from the noise level during the iteration. At a steady state of the regularised discrete form with a positive data weight, each value is a weighted mean of its own input value and of neighbouring output values.

The assumption about the clean image is now explicit, and so is the price. The noise level has to be known in advance, and the paper gives no estimator. For the form with a fixed data weight, Buades, Coll and Morel show that the change at a pixel is proportional to the curvature of the level line. Straight edges are maintained, while fine detail and texture can be smoothed away. An ideal disc loses contrast, and its boundary stays in place. The evaluation of 1992 is visual, on bars, a resolution chart, an airplane and a tank, and it reports no error measure.

An evolution is one way to let values decide the weights. Another is to write the weights down and apply them once.

## Pixels That Look Alike

The [bilateral filter](/atlas/bilateral-filter) (Tomasi and Manduchi, 1998) multiplies a Gaussian weight of the spatial distance by a Gaussian weight of the difference in value. The output is the normalised mean over a window. A neighbour across a high step looks unlike the centre and gets little weight.

The range width has to stay well below the height of the edge. In a computed example on a noise-free step from 0 to 100, a range width of 50 moved the two columns at the step to 10.3 and 89.7. With a width of 25 and Gaussian noise of standard deviation 10, their means stayed within one grey level of 0 and 100. A value far from all its neighbours gets weights near zero for them and passes almost unchanged.

The [guided filter](/atlas/guided-filter) (He, Sun and Tang, 2013) reaches a similar aim by a fit. In every window the output is a linear function of a guide image, and the results of overlapping windows are averaged. When the image guides itself, a window with a strong edge keeps its values and a flat window returns its mean. The cost does not depend on the window radius. In this self-guided case much of the noise next to a strong edge stays. Halos remain near some edges.

The bilateral filter judges the likeness of two pixels by their two values. Buades, Coll and Morel argue that comparing the patches around them is more robust to noise.

## Patches and Groups

[Non-local means](/atlas/non-local-means) (Buades, Coll and Morel, 2005) compares the patches around two pixels instead of the two values. The weight has no term in the spatial distance inside the search window, so a similar patch counts wherever it lies in that window. Textured and periodic images are the most favourable case. In the table of mean square errors on Lena and Baboon in the 2005 paper, it has the lowest values among the filters compared. The table states no noise levels.

[BM3D](/atlas/bm3d) (Dabov and coauthors, 2007) rests on the same assumption, that an image holds similar patches, and uses them differently. It stacks similar blocks into a three-dimensional group, transforms the group, shrinks the coefficients and transforms back. Every block of the group receives its own estimate, and the overlapping estimates are averaged. A first pass by hard thresholding gives a basic estimate, which guides a second pass with a Wiener filter.

Its authors argue that a non-local weighted mean is an approximation of order zero, and that filtering a group allows estimates of higher order. They run no experiment against non-local means. Their own ablation stays inside BM3D: at a noise level of 25, plain averaging across the group in place of the transform lowers the PSNR by 1.9 dB on Boats and 1.4 dB on Lena.

Grouping has its own limit. With the settings for low noise, blocks are matched wrongly as the noise standard deviation approaches 40 grey levels, and the PSNR drops sharply.

## A Learned Mapping

Every method so far states by hand which samples belong together. [DnCNN](/atlas/dncnn) (2017) learns it. A plain convolutional network predicts the noise at each pixel from a neighbourhood of $35 \times 35$ or $41 \times 41$ pixels, and the prediction is subtracted from the input. It is trained on pairs of clean patches and the same patches with synthetic Gaussian noise added.

On the 68 images of BSD68, with synthetic Gaussian noise of standard deviation 15, 25 and 50, the DnCNN paper reports a mean PSNR 0.61 to 0.66 dB above BM3D for the networks trained for one level. A single network trained over levels from 0 to 55 works without being told the level. On the repetitive texture of Barbara, BM3D stays ahead at all three levels.

The result is tied to its training. No PSNR on real-camera noise is reported, and levels above 55 lie outside the range of the blind models. The mapping is not a weighted mean of fixed form, and the paper makes no analytic statement about what the trained network keeps.

## Where the Edge Is Now

Each step changed the rule for which pixels may be averaged: position, then value through a flow or a window, then patches, then groups, then a mapping fitted to data. The aim was a cleaner image with its edges intact. None of the papers on the seven denoisers here, from Perona and Malik to DnCNN, reports an error of edge position.

What can be said is derived or qualitative. Linear smoothing has a predictable bias: none on an isolated straight step, and about $s^2/(2R)$ on a curved one. For a disc of radius 20 pixels, pre-smoothing with a width of 2 pixels moves the gradient maximum about 0.1 pixel inwards, in addition to the shift from the blur already present. A single corner moves as well. For a nonlinear filter the effect depends on contrast, noise and parameters, and no single kernel width describes it. The papers on non-local means, BM3D and DnCNN say nothing about edge position.

A measurement needs its own test. The feature of the application, with its contrast, blur, curvature and noise, is generated at many subpixel positions and orientations, and the locator runs with and without the filter. Bias and scatter are reported separately. Another way is to smooth only to find candidates and to measure on the unfiltered image. [KinectFusion](/atlas/kinectfusion) makes a related split: it tracks the camera with a depth map smoothed by a bilateral filter and fuses the unfiltered depth into the model. The cost of a systematic offset further down the line is the subject of [Subpixel Accuracy from Target to Solver](/atlas/narratives/subpixel-accuracy-from-target-to-solver).

Noise and edges live in the same pixels, and a better rule for averaging does not tell by itself where the edge has gone. How far does a denoiser move the edge that has to be measured?
