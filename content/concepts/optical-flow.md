---
title: "Optical Flow"
date: 2027-01-01
summary: "The motion of image brightness between two frames: eleven classical and learned estimators in one decision table, how each handles large motion and motion boundaries, the error measures and data sets, and which published numbers can be compared."
tags: ["survey", "optical-flow"]
author: "Vitaly Vorobyev"
domain: features
difficulty: intermediate
prerequisites:
  - image-gradient
  - structure-tensor
failureModes: []
sources:
  primary: horn1981-horn-schunck
  references:
    - lucas1981-lucas-kanade
    - tomasi1991-detection-tracking
    - black1996-robust
    - farneback2003-polynomial-expansion
    - baker2004-lucas-kanade-20
    - brox2004-warping
    - zach2007-tvl1
    - sun2010-secrets
    - baker2011-middlebury-flow
    - butler2012-sintel
    - dosovitskiy2015-flownet
    - sun2018-pwc-net
    - teed2020-raft
    - xu2022-gmflow
  notes: |
    Survey of dense two-frame optical flow. Method facts from the cited papers.
    Angular and endpoint error: Baker et al. 2011, Eqs. 22 and 23. KITTI 2015
    outlier rule from the benchmark page at cvlibs.net, read 2027-01-01. Sintel test values: Butler et al. Table 1,
    FlowNet Table 2, PWC-Net Table 1, RAFT Table 1, GMFlow Table 5.
---

# Definition

Optical flow is the apparent 2D motion of image brightness between frames, caused by motion of the scene or the camera. For two frames $I_1$ and $I_2$, an estimator assigns to a pixel $\mathbf x = (x, y)$ of the first frame a displacement $\mathbf w = (u, v)$ to its position in the second.

:::definition[Two-frame optical flow]
Input: two frames of the same size. Output: a displacement field in pixels per frame, defined on the grid of the first frame, such that the content at $\mathbf x$ in $I_1$ appears at $\mathbf x + \mathbf w(\mathbf x)$ in $I_2$.

$$
I_2\big(\mathbf x + \mathbf w(\mathbf x)\big) \approx I_1(\mathbf x)
$$
:::

Brightness alone does not fix two unknowns per pixel. Every estimator adds something: a smoothness prior, a common motion over a window, or a function learned from data. Shading, reflections and occlusion make the image motion differ from the projected motion of surfaces.

For a rectified stereo pair the displacement is restricted to the image row, which gives [dense stereo matching](/atlas/dense-stereo-matching). Following points over many frames is [point tracking](/atlas/point-tracking).

## Decision table

| Method | Second constraint from | Large motion | Output | Training | Choose when |
|---|---|---|---|---|---|
| [Horn-Schunck](/atlas/horn-schunck) (1981) | quadratic smoothness of the whole field | not treated | dense, full resolution | none | motion is smooth and about a pixel, and the simplest global model is enough |
| [Lucas-Kanade](/atlas/lucas-kanade) (1981) | one motion over a window | smoothing, coarse to fine | one motion per window | none | a few textured windows or one parametric warp, with a close initial estimate |
| [Black-Anandan](/atlas/black-anandan-robust-flow) (1996) | robust smoothness, or robust parametric motion | pyramid and warping | dense, full; or affine parameters | none | several motions meet in one neighbourhood |
| [Farnebäck](/atlas/farneback-optical-flow) (2003) | slowly varying field over a window, on quadratic fits of both frames | prior displacement, coarse to fine | dense, full, with a residual | none | a dense field from two frames, and soft motion boundaries are acceptable |
| [Brox](/atlas/brox-warping-flow) (2004) | joint smoothness of $u$ and $v$, and gradient constancy | pyramid with factor 0.95, warping | dense, full | none | sharp motion boundaries matter and grey values change between the frames |
| [TV-L1](/atlas/tv-l1-optical-flow) (2007) | total variation of each component | pyramid with factor 2, one warp per level | dense, full | none | discontinuities have to be kept at video rate on a GPU (about 30 frames per second at 320 × 240 in 2007) |
| [Classic+NL](/atlas/classic-nl-flow) (2010) | robust smoothness and a weighted median | pyramid, 10 warps per level | dense, full | none; weights chosen on a benchmark | thin structures matter, and minutes per frame in MATLAB are acceptable |
| [FlowNet](/atlas/flownet) (2015) | learned from synthetic pairs | contracting network; one variant correlates features | 1/4, upsampled | Flying Chairs, optional fine-tuning | a baseline of direct CNN regression is wanted |
| [PWC-Net](/atlas/pwc-net) (2018) | learned estimator over a local cost volume | learned pyramid, warping | 1/4, upsampled | Flying Chairs, Things, optional fine-tuning | time per frame comes first, and a non-commercial code licence is acceptable |
| [RAFT](/atlas/raft) (2020) | learned recurrent update with context features | all-pairs correlation, local lookups | 1/8, learned upsampling | Flying Chairs, Things, optional fine-tuning | the scenes are road scenes (KITTI 2015 Fl-all 5.10 %, GMFlow 9.32 %), or time is traded against error by the iteration count |
| [GMFlow](/atlas/gmflow) (2022) | feature matching, then propagation by attention | softmax over all positions | 1/8, refined at 1/4, upsampled | Flying Chairs, Things, optional fine-tuning | large motion in Sintel-like scenes is estimated from two frames |

[Inverse compositional alignment](/atlas/inverse-compositional-alignment) (Baker and Matthews, 2004) is the efficient form of the local approach for parametric warps. It takes the same steps as Lucas-Kanade to first order. Its Hessian is computed once from the template, and its set of warps must form a group. It aligns a template and gives no dense field.

Two peer choices are measured in [RAFT over GMFlow](/atlas/raft#when-to-choose-raft-over-gmflow) and [PWC-Net over RAFT](/atlas/pwc-net#when-to-choose-pwc-net-over-raft).

# Mathematical Description

## Brightness constancy and the aperture problem

A first-order Taylor expansion of $I(x+u,\, y+v,\, t+1) = I(x,y,t)$ gives one linear equation per pixel.

:::definition[Optical-flow constraint equation]
$I_x$, $I_y$ and $I_t$ are the spatial and temporal derivatives of the brightness.

$$
I_x u + I_y v + I_t = 0
$$
:::

The equation defines a line in the $(u,v)$ plane. It fixes only the *normal flow*, of signed size $-I_t / \sqrt{I_x^2+I_y^2}$ along the image gradient.

:::definition[Aperture problem]
A single straight edge, seen through a finite window, determines only the component of its motion along the gradient. The full vector needs gradient directions that span two dimensions, or a prior on the field.
:::

The linearisation assumes that the image changes linearly over the displacement. It is therefore valid for small motion. In one synthetic flow pattern of Horn and Schunck, the worst errors lie where velocities are much larger than one pixel per frame.

## Data terms

The data term states what is preserved along the motion.

| Data term | Residual or score | Used by |
|---|---|---|
| linearised brightness | $I_x u + I_y v + I_t$ | Horn-Schunck, Lucas-Kanade, Black-Anandan |
| brightness, not linearised | $I_2(\mathbf x + \mathbf w) - I_1(\mathbf x)$ | Brox, TV-L1, Classic+NL; linearised inside the solver |
| brightness and gradient | adds $\gamma\,\lvert\nabla I_2(\mathbf x+\mathbf w) - \nabla I_1(\mathbf x)\rvert^2$ | Brox |
| local quadratic model | $A\,\mathbf d = \Delta\mathbf b$, from the polynomial coefficients of both frames | Farnebäck |
| correlation of learned features | $\langle F_1(\mathbf x_1), F_2(\mathbf x_2)\rangle$, possibly normalised | FlowNetC, PWC-Net, RAFT, GMFlow |

FlowNetS has no explicit matching term. It takes the two frames stacked as one input and learns the comparison.

**Illumination.** Gradient constancy adds robustness to grey value changes. Brox et al. find it most helpful for translatory motion. Classic+NL instead filters the frames first, into a structure and a texture part, and keeps mostly texture. On the Middlebury test set, dropping this step raises the endpoint error of the Classic-C baseline from 0.408 to 0.726 px. On the training set it does not (0.298 and 0.288 px).

**Penalty.** The residual enters through a penalty $\rho$. More robust is not always better: with the same optimisation on the Middlebury test set, the convex Charbonnier penalty gives 0.408 px and the Lorentzian 0.530 px.

| Penalty | $\rho(x)$ | Property | Used by |
|---|---|---|---|
| quadratic | $x^2$ | outliers dominate | Horn-Schunck, least-squares windows |
| Lorentzian | $\log\!\big(1 + \tfrac12 (x/\sigma)^2\big)$ | non-convex, influence of large residuals falls | Black-Anandan |
| Charbonnier | $\sqrt{x^2+\epsilon^2}$ | convex approximation of $\lvert x\rvert$ | Brox |
| generalized Charbonnier | $(x^2+\epsilon^2)^{0.45}$ | mildly non-convex | Classic++ and Classic+NL |
| absolute value | $\lvert x\rvert$ | not differentiable, solved by thresholding | TV-L1 |

## Where the second constraint comes from

**Global smoothness.** Horn and Schunck penalise spatial variation of the field over the whole image domain.

$$
\mathcal E^2 = \iint \Big[(I_x u + I_y v + I_t)^2 + \alpha^2\big(\lVert\nabla u\rVert^2 + \lVert\nabla v\rVert^2\big)\Big]\, dx\, dy
$$

The minimum is found by iteration. Flow spreads from textured regions into uniform ones, so the field is dense.

**Local constancy.** Lucas and Kanade assume one velocity over a window $\mathcal W$. Least squares gives a $2\times2$ system.

$$
\Big(\sum_{\mathcal W} \nabla I\, \nabla I^{T}\Big) \begin{pmatrix} u \\ v \end{pmatrix} = -\sum_{\mathcal W} I_t\, \nabla I
$$

The matrix is the [structure tensor](/atlas/structure-tensor) of the window. It must have full rank. Applied to selected windows frame after frame, it is the [KLT tracker](/atlas/klt-tracker).

**Robust combination.** Where two motions meet, the constraints of one are gross errors for the other. Black and Anandan put a redescending estimator on both the data and the smoothness term.

$$
E(u,v) = \sum_s \rho_D(I_x u_s + I_y v_s + I_t) + \lambda \sum_s \sum_{n\in\mathcal N(s)} \big[\rho_S(u_s - u_n) + \rho_S(v_s - v_n)\big]
$$

In their test with 10 % random noise, making only the smoothness term robust gives a larger flow error than the quadratic energy, and making both terms robust gives the smallest.

**Quadratic models of both frames.** Farnebäck fits $f(\mathbf x) \approx \mathbf x^T A \mathbf x + \mathbf b^T \mathbf x + c$ to every neighbourhood of both frames. A translation changes the coefficients in a known way, which gives $A\,\mathbf d = \Delta \mathbf b$ at each pixel. These constraints are averaged over a window. The method has no global smoothness term, and its $2\times2$ matrix $\sum w A^T A$ is built from second-order coefficients, not from the structure tensor.

**Learned priors.** A network trained on pairs with known flow takes the place of the hand-chosen prior. RAFT keeps one flow field and updates it with a recurrent unit that reads correlation and context features. GMFlow takes both components directly from feature matching. It then fills unmatched pixels by self-attention over the features of the first frame.

## Large displacements

Each route to large motion gives something up.

**Linearisation basin.** For a sinusoid, the Lucas-Kanade iteration converges from an initial error below half a wavelength. Low-pass filtering widens the basin and suppresses small detail.

**Coarse to fine with warping.** The flow found on a coarse level displaces one frame toward the other, and the next level estimates the remainder. Black and Anandan warp the first frame toward the second. Brox, TV-L1, Classic+NL and PWC-Net sample the second. Brox et al. show that the warping loop solves the non-linearised constancy assumption by fixed point iteration, for grey value constancy with spatial smoothness. PWC-Net keeps the scheme on a learned [pyramid](/atlas/image-pyramid). At each level it warps features, builds a local cost volume and estimates the flow.

The weak point is a small object that moves fast. The PWC-Net paper states that such objects disappear at coarse levels, and names them as a failure of its own model. RAFT and GMFlow give the same reason against coarse-to-fine designs.

**Prior displacement without warping.** Farnebäck warps no image. It reads the coefficients of the second frame at positions shifted by the rounded prior, and solves for the total displacement. The multi-scale form is described but not evaluated.

**Limited range.** FlowNetC correlates features at offsets of up to ±160 px of the network input, in steps of 16 px (derived). For motion of 40 px and more on Sintel Final, its authors report an error of 48 px against 43.3 px for FlowNetS, both fine-tuned, and name the limited range as one explanation. They do not state the split.

**All pairs.** [RAFT](/atlas/raft) computes the correlation of every pair of 1/8-resolution features once and looks it up around the current estimate. The price is memory. In its ablation, restricting the volume to 32 px raises the Sintel Clean training error from 1.63 to 2.91 px, and at 128 px it is close to the full volume.

**Global matching.** [GMFlow](/atlas/gmflow) takes the expected coordinate under a softmax over all positions of the second frame. In its ablation, replacing this by $9\times9$ local matching raises the FlyingThings3D validation error from 6.67 to 19.88 px, without propagation and refinement. This step alone cannot follow a point that leaves the image. On repeated texture, two peaks give a position between them.

## Motion boundaries and occlusion

The flow field is discontinuous at object boundaries, and some pixels have no counterpart in the other frame.

- **Quadratic smoothness** blurs discontinuities. For a rotating cylinder and sphere, Horn and Schunck report the worst errors on the occluding boundary.
- **Robust or total-variation smoothness** charges a jump less than the quadratic penalty does. This is the route of Black-Anandan, Brox and TV-L1.
- **Median filtering.** Sun et al. call a median filter on the flow after every warping step the most important of the practices they tested. On the Middlebury training set, removing it raises the endpoint error from 0.298 to 0.352 px.
- **Non-local weights.** A plain median erodes corners and thin structures. Classic+NL weights each neighbour by distance, colour similarity and an occlusion variable, near detected motion boundaries. On the Middlebury test set the error falls from 0.406 px (Classic++) to 0.319 px.
- **Window methods** land between the motions of a window that straddles a boundary. Farnebäck names this smoothing as the main weakness of the method.
- **Learned context and propagation.** PWC-Net post-processes the flow with a context network. GMFlow copies flow from matched to unmatched pixels with similar features. On the Sintel Clean training set this lowers the error of unmatched pixels from 15.54 to 10.39 px, while the matched error goes from 1.06 to 1.10 px, without refinement.

None of the classical methods here masks occluded pixels in its data term (derived). Robust penalties treat them as outliers. A forward and backward flow can be compared to flag them. GMFlow obtains both directions from one correlation matrix.

Warping has a side effect: with exact flow, a background pixel that is hidden in the second frame samples the foreground (derived).

## Error measures

For an estimate $(u, v)$ and the true flow $(u^*, v^*)$, two per-pixel errors are in use.

:::definition[Endpoint error (EPE)]
The distance between the two displacement vectors, in pixels. Reports give its average.

$$
\mathrm{EE} = \sqrt{(u-u^*)^2 + (v-v^*)^2}
$$
:::

:::definition[Angular error (AE)]
The angle between the 3D vectors $(u, v, 1)$ and $(u^*, v^*, 1)$, usually in degrees. Reports give its average (AAE).

$$
\mathrm{AE} = \arccos \frac{1 + u u^* + v v^*}{\sqrt{1+u^2+v^2}\,\sqrt{1+u^{*2}+v^{*2}}}
$$
:::

The third component, 1, converts pixels into an angle and avoids a division by zero for zero flow. As a result, AE weighs the same pixel error differently. An estimate of 1 px for a true motion of 0 has an AE of 45°, and an estimate of 11 px for a true motion of 10 px along the same axis has 0.52° (derived). Baker et al. (2011) argue that the endpoint error should become the preferred measure.

KITTI also counts outliers. By the rule on the KITTI 2015 benchmark page, a pixel is correct if its endpoint error is below 3 px or below 5 % of the true displacement. **Fl-all** (also written F1-all) is the percentage of outliers over all pixels with ground truth, and Fl-noc over non-occluded ones.

## Data sets

| Data set | Content and ground truth | Measures | Note |
|---|---|---|---|
| Yosemite | synthetic sequence from a terrain map, with and without clouds | AAE | the sky is excluded in some reports and included in others |
| Middlebury | small real and synthetic scenes; 12 training and 12 test sequences, flow evaluated on eight | AAE, EPE | motion up to about 12 px in the real scenes and 35 px in the synthetic ones |
| MPI-Sintel | rendered film, 1024 × 436; 23 training and 12 test clips | EPE by region and speed | motion well over 100 px; no transparency |
| KITTI 2012 | road scenes, laser ground truth, about half of the pixels | EPE, outlier percentage | 194 training pairs; rigid scenes |
| KITTI 2015 | road scenes with moving objects, semi-automatic ground truth | EPE, Fl-all | 200 training and 200 test scenes |
| Flying Chairs | rendered chairs over photographs, affine motion | EPE | 22,872 pairs, made for training |

FlyingThings3D is a further synthetic set used for training after Flying Chairs.

**Sintel passes and regions.** The *Clean* pass renders shading and reflections. The *Final* pass adds atmosphere, depth-of-field blur, motion blur and colour correction. *Matched* pixels are visible in both frames of a pair, *unmatched* ones in only one. The bands s0-10, s10-40 and s40+ group pixels by true speed in pixels per frame. Test ground truth is withheld.

## Results on one test set

All values are average EPE in pixels over all pixels of the MPI-Sintel test set. Training data differ, so two learned methods are comparable only in rows with the same training data. Every row uses two frames. RAFT also reports 1.61 and 2.86 px with a warm start, which takes the flow of the previous frame pair as initial value; that result is not in the table.

| Method | Trained on | Clean | Final | Source |
|---|---|---|---|---|
| Horn-Schunck, as implemented by Sun et al. | none | 8.77 | 9.64 | Butler et al. 2012 |
| Classic+NL | none | 7.99 | 9.18 | Butler et al. 2012 |
| FlowNetS | Flying Chairs | 7.42 | 8.43 | FlowNet paper |
| FlowNetC | Flying Chairs | 7.28 | 8.81 | FlowNet paper |
| FlowNetS, fine-tuned | Chairs, Sintel | 6.96 | 7.76 | FlowNet paper |
| FlowNetC, fine-tuned | Chairs, Sintel | 6.85 | 8.51 | FlowNet paper |
| PWC-Net, fine-tuned | Chairs, Things, Sintel | 3.86 | 5.13 | PWC-Net paper |
| RAFT, two frames | Chairs, Things, Sintel | 2.08 | 3.41 | RAFT paper |
| RAFT, two frames | Chairs, Things, Sintel, KITTI, HD1K | 1.94 | 3.18 | RAFT and GMFlow papers |
| GMFlow | Chairs, Things, Sintel, KITTI, HD1K | 1.74 | 2.90 | GMFlow paper |

The averages hide large differences between regions. The six methods of the 2012 comparison all exceed 40 px on unmatched pixels and 50 px above 40 px per frame. The overall error is the mean of the three speed bands weighted by their pixel shares. Fitting these shares to the 18 rows of that paper's table gives about 12 % of the pixels above 40 px per frame, and they carry 72 to 87 % of the overall error on the Clean and Final passes (derived).

## Which numbers may stand side by side

Two values are comparable when data set, pass, split, measure, pixel set and training data agree, or when the difference is stated.

- A training-set error is not a test-server value, and a value on data used for fine-tuning is not a result.
- On Yosemite, the clouds, the sky and the number of frames change the value. The TV-L1 paper reports 2.85° without the sky and 5.06° with it, both at 50 iterations. Brox et al. report 2.46° with clouds from two frames and 0.98° without clouds from a sequence.
- The Sintel columns by distance from motion boundaries include unmatched pixels in the 2012 paper. In the PWC-Net table they cannot, because all three lie below the overall error (derived).
- KITTI 2012 and 2015 are different benchmarks. Run times come from different hardware and image sizes.

## What the averages say about subpixel accuracy

A benchmark average is not a measurement uncertainty.

- An average over all pixels mixes textured, uniform, fast, slow and occluded pixels. Large errors can dominate it. It gives no bias and no error for a particular surface.
- Slow pixels have errors too. The six methods of the 2012 comparison have 0.56 to 1.88 px below 10 px per frame on the Clean and Final passes.
- The finest measured ground truth of Middlebury, from a hidden fluorescent texture, is accurate to the order of 1/60 px, with significant errors on a small fraction of the pixels. Those scenes are laboratory scenes without motion blur. The stereo-derived ground truth is accurate to 0.25 px only. Both leave out pixels that fail a cross-check, most of them occluded or at object boundaries.
- An outlier percentage with a 3 px threshold says nothing about errors below that threshold.
- The raw FlowNet outputs have Middlebury training errors of 1.09 and 1.15 px, and 0.33 and 0.34 px after a variational refinement. The authors note that the average EPE often favours over-smoothed fields.
- An AAE in degrees, as on Yosemite, cannot be converted into an average error in pixels (derived).

A measurement application therefore needs its own test on representative surfaces, against a reference finer than the required precision (derived).

# Numerical Concerns

- **Temporal derivative.** $I_t$ must be taken where $I_x$ and $I_y$ are. Horn and Schunck average first differences over a $2\times2\times2$ cube of samples, which places all three derivatives at its centre.
- **Rank-deficient windows.** When all gradients in a window are parallel, the smaller eigenvalue $\lambda_2$ of the structure tensor is near zero, and the component along the edge is not determined. A threshold $\min(\lambda_1,\lambda_2) > \tau$ rejects such windows.
- **Weights are not portable.** $\alpha$ weights smoothness in Horn-Schunck and Brox, and $\lambda$ weights the data term in TV-L1. Black-Anandan counts every neighbour pair twice and Sun et al. once. The grey value range matters too: with images in $[0,1]$ instead of $[0,255]$, the Brox $\alpha$ scales down by 255 and the TV-L1 $\lambda$ scales up by 255.
- **Non-convex penalties** need a continuation from a convex objective. For the Lorentzian the start is $\sigma_{init} = r_{max}/\sqrt2$, with $r_{max}$ the largest expected residual. Convexity at the start does not guarantee the global minimum. A convex penalty leaves the energy non-convex through the image.
- **Warp direction.** Sources differ in which frame is sampled. Flow direction, warp and residual sign have to agree.
- **Interpolation.** Warped frames are sampled between pixels. Spline-based bicubic interpolation was significantly more accurate than the baseline bicubic in Sun et al. (0.290 against 0.298 px on the Middlebury training set). Tomasi and Kanade use bilinear resampling and note that the linearisation errs where the intensity function curves strongly.
- **Out-of-image samples.** A displaced position can leave the frame. Sun et al. set the derivatives to zero there. Other choices are implementation conventions and change the border flow.
- **Units across scales.** A flow vector is rescaled by the size ratio when it moves to a finer level or when an input is resized. PWC-Net stores flow divided by 20 and needs a different warp factor on every level.
- **All-pairs memory.** The correlation volume grows with the square of the pixel count. At 1/8 of a $448\times1024$ image there are 7168 positions, and the unpooled volume takes about 206 MB in 32-bit floats (derived). RAFT describes an equivalent form that computes the correlations on demand.

# Where it appears

- The eleven estimators of the decision table compute it from two frames.
- [inverse-compositional-alignment](/atlas/inverse-compositional-alignment) aligns templates, and [klt-tracker](/atlas/klt-tracker) tracks selected windows.
- [point-tracking](/atlas/point-tracking) follows points over long videos, where chained flow accumulates error.
- [dense-stereo-matching](/atlas/dense-stereo-matching) is the one-dimensional case. [raft-stereo](/atlas/raft-stereo) restricts the RAFT volume to image rows.

# References

1. B. K. P. Horn, B. G. Schunck. *Determining Optical Flow.* Artificial Intelligence 17(1–3), 1981. [hdl:1721.1/6337](http://hdl.handle.net/1721.1/6337)
2. B. D. Lucas, T. Kanade. *An Iterative Image Registration Technique with an Application to Stereo Vision.* IJCAI, 1981. [PDF](https://www.ri.cmu.edu/pub_files/pub3/lucas_bruce_d_1981_2/lucas_bruce_d_1981_2.pdf)
3. C. Tomasi, T. Kanade. *Detection and Tracking of Point Features.* Carnegie Mellon University Technical Report CMU-CS-91-132, 1991. [link](https://kilthub.cmu.edu/articles/journal_contribution/Detection_and_tracking_of_point_features/6603148)
4. M. J. Black, P. Anandan. *The Robust Estimation of Multiple Motions: Parametric and Piecewise-Smooth Flow Fields.* Computer Vision and Image Understanding 63(1), 1996. [doi:10.1006/cviu.1996.0006](https://doi.org/10.1006/cviu.1996.0006)
5. G. Farnebäck. *Two-Frame Motion Estimation Based on Polynomial Expansion.* SCIA, 2003. [doi:10.1007/3-540-45103-x_50](https://doi.org/10.1007/3-540-45103-x_50)
6. S. Baker, I. Matthews. *Lucas-Kanade 20 Years On: A Unifying Framework.* International Journal of Computer Vision, 2004. [PDF](https://www.ri.cmu.edu/pub_files/pub3/baker_simon_2004_1/baker_simon_2004_1.pdf)
7. T. Brox, A. Bruhn, N. Papenberg, J. Weickert. *High Accuracy Optical Flow Estimation Based on a Theory for Warping.* ECCV, 2004. [doi:10.1007/978-3-540-24673-2_3](https://doi.org/10.1007/978-3-540-24673-2_3)
8. C. Zach, T. Pock, H. Bischof. *A Duality Based Approach for Realtime TV-L1 Optical Flow.* DAGM Symposium on Pattern Recognition, 2007. [PDF](https://www.cvlibs.net/projects/autonomous_vision_survey/literature/Zach2007DAGM.pdf)
9. D. Sun, S. Roth, M. J. Black. *Secrets of Optical Flow Estimation and Their Principles.* CVPR, 2010. [doi:10.1109/cvpr.2010.5539939](https://doi.org/10.1109/cvpr.2010.5539939)
10. S. Baker, D. Scharstein, J. P. Lewis, S. Roth, M. J. Black, R. Szeliski. *A Database and Evaluation Methodology for Optical Flow.* International Journal of Computer Vision 92, 2011. [doi:10.1007/s11263-010-0390-2](https://doi.org/10.1007/s11263-010-0390-2)
11. D. J. Butler, J. Wulff, G. B. Stanley, M. J. Black. *A Naturalistic Open Source Movie for Optical Flow Evaluation.* ECCV, 2012. [doi:10.1007/978-3-642-33783-3_44](https://doi.org/10.1007/978-3-642-33783-3_44)
12. A. Dosovitskiy, P. Fischer, E. Ilg, P. Häusser, C. Hazırbaş, V. Golkov, P. van der Smagt, D. Cremers, T. Brox. *FlowNet: Learning Optical Flow with Convolutional Networks.* ICCV, 2015. [arXiv 1504.06852](https://arxiv.org/pdf/1504.06852)
13. D. Sun, X. Yang, M.-Y. Liu, J. Kautz. *PWC-Net: CNNs for Optical Flow Using Pyramid, Warping, and Cost Volume.* CVPR, 2018. [arXiv 1709.02371](https://arxiv.org/pdf/1709.02371)
14. Z. Teed, J. Deng. *RAFT: Recurrent All-Pairs Field Transforms for Optical Flow.* ECCV, 2020. [arXiv 2003.12039](https://arxiv.org/pdf/2003.12039)
15. H. Xu, J. Zhang, J. Cai, H. Rezatofighi, D. Tao. *GMFlow: Learning Optical Flow via Global Matching.* CVPR, 2022. [arXiv 2111.13680](https://arxiv.org/pdf/2111.13680)
16. KITTI Vision Benchmark Suite. *Optical Flow Evaluation 2015.* [cvlibs.net](https://www.cvlibs.net/datasets/kitti/eval_scene_flow.php?benchmark=flow)
