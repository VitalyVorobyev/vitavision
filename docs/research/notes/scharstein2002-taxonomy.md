---
paper_id: scharstein2002-taxonomy
title: "A Taxonomy and Evaluation of Dense Two-Frame Stereo Correspondence Algorithms"
authors: ["D. Scharstein", "R. Szeliski"]
year: 2002
url: https://doi.org/10.1023/A:1014573219977
created: 2027-01-01
relevant_atlas_pages: [stereo-rectification, epipolar-geometry, energy-minimization, image-pyramid]
---

Cache edition note: the cached PDF has 35 pages numbered 1-35, with no journal running heads or copyright line, so it is not the publisher's file (PDF metadata: TeX output of 2001-12-17, file of 2002-03-25; some references read "IJCV (this issue)"); page numbers below are its own, and the journal version was not compared. `hirschmuller2008-sgm`, reference [1], cites the journal version as IJCV 47(1/2/3):7-42, 2002. The paper has no appendix. Section, equation, table and figure numbers below are those of the cached file. Bracketed numbers such as [97] are the paper's own reference numbers.

# Setting

Dense two-frame stereo correspondence (§1). Methods in scope operate on two frames under known camera geometry and give a disparity estimate at each pixel. Dense output is motivated by view synthesis and image-based rendering, which need estimates in occluded and textureless regions too. Sparse and feature-based methods are out of scope unless a surface-fitting step follows (§1).

**Input.** A rectified image pair; calibration and epipolar geometry are assumed known (§2.1).

**Output.** A univalued disparity map $d(x,y)$ with respect to a reference image, which could be one of the inputs or a "cyclopian" view between them (§2.2).

**Disparity space and convention (§2.2).** Disparity is treated as inverse depth; this suffices here because all images are taken on a linear path with the optical axis perpendicular to the camera displacement. $(x,y)$ are the pixel coordinates of the reference image $r$. The corresponding pixel in the matching image $m$ is

$$
x' = x + s\,d(x,y), \qquad y' = y, \tag{1}
$$

where $s = \pm1$ is chosen so that disparities are positive. Images are numbered from leftmost to rightmost, so pixels move from right to left. The authors prefer the more general reading of disparity as a projective transformation of 3-D space (plane sweep), and do not use it in this study.

**Disparity space image (DSI).** Any image or function over continuous or discretised $(x,y,d)$. In practice it holds the confidence or log likelihood (the cost) of each match. The goal of an algorithm is a univalued function $d(x,y)$ in disparity space that best describes the shape of the surfaces, for example a surface of lowest cost and best piecewise smoothness (§2.2). $C_0(x,y,d)$ is the initial DSI of matching costs, $C(x,y,d)$ the aggregated one (§3.1, §3.2).

# Core idea

Stereo algorithms generally perform (subsets of) four steps (§3): (1) matching cost computation, (2) cost (support) aggregation, (3) disparity computation or optimisation, (4) disparity refinement. The actual sequence depends on the algorithm. Local (window-based) methods use only intensities inside a finite window and usually assume smoothness implicitly by aggregating; global methods state smoothness explicitly, typically skip aggregation and minimise a data-plus-smoothness energy. In between are iterative methods that state no global function but behave like one that does, and coarse-to-fine methods (§3). The authors implement the basic versions of the components in one C++ test bed, without clean-up steps, and measure each component against ground truth (§4, §6), then compare 20 complete algorithms (§7).

# Claimed contributions

- C1: "To provide a taxonomy of existing stereo algorithms that allows the dissection and comparison of individual algorithm components design decisions" (§1, goal 1).
- C2: "To provide a test bed for the quantitative evaluation of stereo algorithms", with sample implementations, test data and results at www.middlebury.edu/stereo (§1, goal 2).
- C3: "several new multi-frame stereo data sets with ground truth" (Abstract).
- C4: A stand-alone, extensible C++ implementation that evaluates individual components (Abstract, §4).
- C5: "a comparative evaluation of a large set of today's best-performing stereo algorithms" (Abstract, §7).
- C6: Scanline optimisation, "a simple (and, to our knowledge, novel) approach designed to assess different smoothness terms" (§4.3).

# Taxonomy (§3)

## The four steps for the SSD method (§3)

1. Matching cost: squared intensity difference at a given disparity.
2. Aggregation: sum of the cost over square windows of constant disparity.
3. Computation: the disparity of minimal aggregated cost at each pixel (winner-take-all, WTA).

Some local methods merge steps 1 and 2 by using a cost defined on a support region, for example normalised cross-correlation or the rank transform.

## Matching cost (§3.1)

- Squared (SD) and absolute (AD) intensity differences; in video processing MSE and MAD.
- Robust measures (truncated quadratics, contaminated Gaussians), which limit the influence of mismatches during aggregation.
- Normalised cross-correlation, which "behaves similar to" SSD.
- Binary costs on edges or the sign of the Laplacian; not commonly used in dense stereo.
- Measures insensitive to gain or bias: gradient-based, rank and census transforms. Bias-gain or histogram equalisation preprocessing is an alternative.
- Phase and filter-bank responses.
- Birchfield and Tomasi's sampling-insensitive cost: each pixel of the reference image is compared against a linearly interpolated function of the other image, not only against integer shifts.
- Multi-frame data enter the DSI by summing the costs over the matching images (multiple-baseline SSSD and SSAD).

## Aggregation (§3.2)

A support region is two-dimensional at fixed disparity (favours fronto-parallel surfaces) or three-dimensional in $(x,y,d)$ (supports slanted surfaces). Two-dimensional: square windows, Gaussian convolution, shiftable windows, adaptive window sizes, windows from connected components of constant disparity. Three-dimensional: limited disparity difference, limited disparity gradient, Prazdny's coherence principle. With a fixed support region,

$$
C(x,y,d) = w(x,y,d) * C_0(x,y,d). \tag{2}
$$

Rectangular windows use moving-average box filters; shiftable windows use a separable sliding min-filter. Iterative diffusion repeatedly adds to each pixel's cost the weighted costs of its neighbours.

## Disparity computation and optimisation (§3.3)

**Local methods** take the disparity of minimum cost at each pixel (WTA). The paper notes that uniqueness of matches is then enforced only for the reference image.

**Global methods** minimise

$$
E(d) = E_{\text{data}}(d) + \lambda\, E_{\text{smooth}}(d), \tag{3}
$$

$$
E_{\text{data}}(d) = \sum_{(x,y)} C(x,y,d(x,y)), \tag{4}
$$

with $C$ the initial or aggregated cost. To be tractable, the smoothness term is often restricted to neighbouring pixels,

$$
E_{\text{smooth}}(d) = \sum_{(x,y)} \rho\big(d(x,y) - d(x{+}1,y)\big) + \rho\big(d(x,y) - d(x,y{+}1)\big), \tag{5}
$$

with $\rho$ "some monotonically increasing function of disparity difference". A quadratic $\rho$ makes $d$ smooth everywhere and may give poor results at object boundaries; robust $\rho$ gives discontinuity-preserving energies. The smoothness terms can depend on intensity, for example

$$
\rho_d\big(d(x,y) - d(x{+}1,y)\big)\cdot \rho_I\big(\lVert I(x,y) - I(x{+}1,y)\rVert\big), \tag{6}
$$

with $\rho_I$ monotonically decreasing, so that smoothness costs less at strong gradients. The paper says this "appears to account for some of the good performance of global optimization approaches".

Minimisers named: continuation, simulated annealing, highest confidence first, mean-field annealing, max-flow and graph cuts (more efficient than simulated annealing, with good results).

**Dynamic programming.** The 2-D optimisation of Eq. 3 is NP-hard for common classes of smoothness functions, while dynamic programming finds the global minimum for independent scanlines in polynomial time (§3.3). It computes the minimum-cost path through the matrix of all pairwise matching costs of two corresponding scanlines; partial occlusion is modelled by assigning a group of pixels in one image to one pixel in the other (Fig. 2). Problems named: choosing the cost of occluded pixels, enforcing consistency between scanlines, and the required monotonicity (ordering) constraint, which may fail in scenes with narrow foreground objects.

**Cooperative algorithms** iterate local computations with nonlinear operations and behave like global optimisation; for some a global function can be stated.

## Refinement (§3.4)

Sub-pixel estimates come from iterative gradient descent or from fitting a curve to the matching costs at discrete disparities. For this to work, intensities must vary smoothly and the region of the estimate must lie on one surface. Other post-processing: cross-checking of left-to-right and right-to-left maps to find occlusions, median filtering, hole filling by surface fitting or by distributing neighbouring estimates. The test bed performs no such clean-up steps (§3.4).

## Methods outside the framework (§3.5)

Optical-flow-like warping with coarse-to-fine refinement, multi-valued, voxel, layered and deformable-surface representations.

## Published methods by component (Table 1, p. 7)

| Group | Method (cost / aggregation / optimisation) |
|---|---|
| Cost | SSD: SD / square window / WTA. Hannah: cross-correlation / (square window) / WTA. Nishihara: binarized filters / square window / WTA. Kass; Jones and Malik: filter banks / none / WTA. Fleet et al.: phase / none / phase-matching. Kanade: AD / square window / WTA. Scharstein: gradient-based / Gaussian / WTA. Zabih and Woodfill: rank transform / (square window) / WTA. Cox et al. [32]: histogram eq. / none / DP. Frohlinghaus and Buhmann: wavelet phase / none / phase-matching. Birchfield and Tomasi [12]: shifted AD / none / DP |
| Aggregation | Marr and Poggio: binary images / iterative / WTA. Prazdny: binary / 3D / WTA. Szeliski and Hinton: binary / iterative 3D / WTA. Okutomi and Kanade: SD / adaptive window / WTA. Yang et al.: cross-correlation / non-linear filtering / hier. WTA. Shah: SD / non-linear diffusion / regularization. Boykov et al. [22]: thresholded AD / connected component / WTA. Scharstein and Szeliski [97]: robust SD / iterative 3D / mean-field. Zitnick and Kanade: SD / iterative / WTA. Veksler: AD minus average / adaptive window / WTA |
| Optimisation | Quam: cross-correlation / none / hier. warp. Barnard: SD / none / SA. Geiger et al.: SD / shiftable window / DP. Belhumeur; Cox et al. [31]: SD / none / DP. Ishikawa and Geiger; Roy and Cox; Boykov et al. [23]; Kolmogorov and Zabih: SD / none / graph cut. Bobick and Intille: AD / shiftable window / DP |
| Outside framework | Birchfield and Tomasi [14]: shifted AD / none / GC + planes. Tao et al.: SD / (color segmentation) / WTA + regions |

# Components implemented in the test bed (§4)

The four parts run (optionally) in sequence, then the evaluator (§4). Formulae marked "derived" below are written from the paper's prose; the paper prints no equation for them.

## Matching cost (`match_fn`, §4.1)

- SD or AD in colour or intensity between corresponding pixels.
- Truncation to `match_max`. For colour images the squared or absolute differences are summed over channels before clipping. Derived: $C_0 = \min\!\big(\sum_c |I_{r,c}(x,y) - I_{m,c}(x+sd,y)|^{k},\ T\big)$ with $k = 1$ (AD) or $2$ (SD). In Experiment 1 the truncation values for SD are the squares of those for AD (§6.1).
- Fractional disparities (`disp_step` < 1): each scanline is first interpolated with a linear or cubic filter (`match_interp`).
- Birchfield-Tomasi (`match_interval`): "the minimum of the pixel matching score and the score at $\pm\frac12$-step displacements, or 0 if there is a sign change in either interval". Applied to each colour channel separately, which the authors call not physically plausible (the sub-pixel shift must agree across channels) but easier to implement. This is the paper's wording of the measure; it is not a transcription of the Birchfield-Tomasi definition.

## Aggregation (`aggr_fn`, §4.2)

- **Box filter:** separable moving average (add one value, subtract one); cost independent of window size.
- **Binomial filter:** separable FIR filter with coefficients $\frac1{16}\{1,4,6,4,1\}$.
- Width of box or kernel: `aggr_window_size`.
- **Shiftable windows:** a separable square min-filter of width `aggr_minfilter` after the aggregation. A box filter followed by an equal-sized min-filter equals evaluating all shifted windows (Fig. 3). A smaller min-filter simulates partially shifted windows. Derived: $C(x,y,d) = \min_{(u,v)\in M} C_{\text{box}}(x+u,y+v,d)$, with $M$ the square min-filter support.
- **Regular diffusion, membrane model, Bayesian (mean-field) diffusion:** all from [97]; their update equations are not given in this paper. $\beta$ is the weight of the original cost values in the membrane diffusion equation (§6.2). Parameters: `diff_lambda` (regular and membrane), `diff_beta` (membrane), `diff_mu`, `diff_sigmaP`, `diff_epsP`, `diff_scale_cost` (Bayesian), `aggr_iter` (maximum number of iterations) (Table 2). Bayesian diffusion can also be seen as an optimisation method; it is kept in the aggregation module.

## Optimisation (`opt_fn`, §4.3)

Winner-take-all, dynamic programming, scanline optimisation, simulated annealing, graph cut. All but WTA need a smoothness cost: tables of $\rho_d$ (Eq. 6) and per-pixel weights $\rho_I(x,y)$, controlled by `opt_smoothness` (the $\lambda$ of Eq. 3), `opt_grad_thresh` and `opt_grad_penalty`. The smoothness terms are those of Veksler [123]:

$$
\rho_I(\Delta I) = \begin{cases} p & \text{if } \Delta I < \texttt{opt\_grad\_thresh} \\ 1 & \text{if } \Delta I \ge \texttt{opt\_grad\_thresh} \end{cases} \tag{7}
$$

with $p$ = `opt_grad_penalty`: the smoothness cost is multiplied by $p$ at low gradient so that disparity jumps coincide with intensity edges.

- **WTA:** the lowest (aggregated) cost at each pixel. Derived: $d(x,y) = \arg\min_d C(x,y,d)$.
- **DP:** similar to Bobick and Intille [18]. The minimum-cost path through each $x$-$d$ slice of the DSI. Each point is in state M (match), L (left-visible only) or R (right-visible only). With the ordering constraint a valid path has at most three directions at a point, each with a fixed state change. M points pay the matching cost; L and R points pay a fixed `opt_occlusion_cost`. The intensity-dependent smoothness cost is charged at all L-M and R-M transitions. Before evaluation, occluded pixels are filled with the nearest background disparity on the same scanline. The paper calls DP "fairly sensitive" to the occlusion cost. Ground control points (Bobick and Intille) are not used. No recursion is printed.
- **SO:** one scanline at a time, without visibility or ordering constraints and without an occlusion cost; a $d$ is assigned at each $x$ so that the total cost along the scanline is minimal, computed by dynamic programming. It solves the same problem as the graph-cut method "except that vertical smoothness terms are ignored"; without a smoothness term it equals WTA. Derived: for each row $y$, minimise $\sum_x C(x,y,d_x) + \lambda\sum_x \rho_d(d_x - d_{x+1})\,\rho_I$. No recursion is printed.
- Both DP and SO produce horizontal "streaks" from the lack of consistency between scanlines (§4.3, §6.3).
- **SA:** Metropolis variant (downhill steps always, uphill sometimes) and Gibbs sampler (choice according to the full marginal distribution); one new random disparity or all disparities of a pixel can be evaluated. The annealing schedule is linear.
- **GC:** the $\alpha$-$\beta$ swap move algorithm [23, 123]; the $\alpha$-$\beta$ pairs are randomised at each inner iteration; it stops when no further local energy improvement is possible.

## Refinement (`refine_subpix`, §4.4)

A parabola is fitted to the three aggregated costs around the winning disparity (the three end values if the winner is `disp_min` or `disp_max`). The minimum is used if the curvature is positive and the minimum lies within half a step of the winner and within the search limits. The formula is not printed. Derived, with unit step $\delta$, winner $d_0$ inside the range and $C_-, C_0, C_+$ at $d_0-\delta, d_0, d_0+\delta$:

$$
\hat d = d_0 + \frac{\delta}{2}\,\frac{C_- - C_+}{C_- - 2C_0 + C_+}.
$$

## Parameters (Table 2, p. 9, "typical values")

| Name | Typical | Meaning |
|---|---|---|
| `disp_min`, `disp_max`, `disp_step` | 0, 15, 0.5 | disparity range and step |
| `match_fn`, `match_interp` | SD/AD, linear/cubic | cost, interpolation |
| `match_max`, `match_interval` | 20, false | truncation, 1/2 disparity match |
| `aggr_fn` | box, binomial | aggregation |
| `aggr_window_size`, `aggr_minfilter`, `aggr_iter` | 9, 9, 1 | window, min-filter, iterations |
| `diff_lambda`, `diff_beta` | 0.15, 0.5 | regular/membrane, membrane |
| `diff_scale_cost`, `diff_mu`, `diff_sigmaP`, `diff_epsP` | 0.01, 0.5, 0.4, 0.01 | Bayesian diffusion |
| `opt_fn` | WTA, DP, SA, GC | optimiser (SO is not listed in this row) |
| `opt_smoothness`, `opt_grad_thresh`, `opt_grad_penalty` | 1.0, 8.0, 2.0 | $\lambda$, gradient threshold, penalty factor |
| `opt_occlusion_cost` | 20 | DP |
| `opt_sa_var`, `opt_sa_start_T`, `opt_sa_end_T`, `opt_sa_schedule` | Gibbs/Metropolis, 10.0, 0.01, linear | SA |
| `refine_subpix` | true | parabola fit |
| `eval_bad_thresh` | 1.0 | $\delta_d$ |
| `eval_textureless_width`, `eval_textureless_thresh` | 3, 4.0 | textureless regions |
| `eval_disp_gap`, `eval_discont_width` | 2.0, 9 | discontinuity regions |
| `eval_ignore_border`, `eval_partial_shuffle` | 10, 0.2 | border, prediction error interval |

# Quality measures (§5.1)

With $d_C$ the computed map, $d_T$ the ground truth and $N$ the number of pixels:

$$
R = \left( \frac1N \sum_{(x,y)} |d_C(x,y) - d_T(x,y)|^2 \right)^{1/2} \quad\text{(RMS error, disparity units)} \tag{8}
$$

$$
B = \frac1N \sum_{(x,y)} \big(|d_C(x,y) - d_T(x,y)| > \delta_d\big) \quad\text{(bad matching pixels)} \tag{9}
$$

$\delta_d = 1.0$ in all experiments of the paper, chosen to coincide with some earlier studies [116, 132, 65].

**Regions**, computed from the reference image and the ground truth (Fig. 4):

- Textureless $\mathcal T$: the squared horizontal intensity gradient, averaged over a square window of width `eval_textureless_width` (3), is below `eval_textureless_thresh` (4.0).
- Occluded $\mathcal O$: occluded in the matching image, that is, the forward-mapped disparity lands where there is a larger (nearer) disparity.
- Depth discontinuity $\mathcal D$: pixels whose neighbouring disparities differ by more than `eval_disp_gap` (2.0), dilated by a window of width `eval_discont_width` (9).

Statistics are computed for each region and its complement: $R, R_{\bar{\mathcal O}}, R_{\mathcal O}, R_{\mathcal T}, R_{\bar{\mathcal T}}, R_{\mathcal D}$ and the same for $B$ (Table 3). Occluded pixels are excluded from the textureless, textured and discontinuity statistics. A border of `eval_ignore_border` pixels is excluded from all statistics (10; 18 for Tsukuba, §5.2).

**The three measures used** (§6): $B_{\bar{\mathcal O}}$ (overall, non-occluded pixels), $B_{\bar{\mathcal T}}$ and $B_{\mathcal D}$. In the paper's §6 text and in Table 5, $B_{\bar{\mathcal T}}$ is described as the measure in textureless areas (`bad_pixels_textureless`); see "Suspected misprints". Bad-pixel percentage is preferred over RMS because RMS is dominated by the large errors of poorly matched pixels; RMS matters once bad pixels fall to a few percent and sub-pixel quality is studied. The paper gives $B_{\bar{\mathcal O}} < 10\%$ as an example of "performing reasonably well". Occluded regions are left out because few of the algorithms model occlusion (§6).

**Prediction error** (§5.1): (1) forward-warp the reference image to another view and compare; neighbouring pixels are rendered as interpolated colour lines, and segments with a disparity difference above `eval_disp_gap` are torn; (2) inverse-warp a new view into the reference frame, after checking visibility, and compare. Gap pixels are ignored and their percentage reported. Small misregistration can be compensated by turning each pixel into an interval (blend with a fraction `eval_partial_shuffle` of the neighbours' minimum and maximum) and taking the signed distance between intervals. Table 3 names four statistics $P_-, P_{1/2}, P_1, P_+$ (near, middle, match, far).

# Test data (§5.2)

| Data set | Size | Disparity levels (Table 7) | Source and ground truth |
|---|---|---|---|
| Sawtooth | 434×380 | 20 | new 9-image sequence, piecewise planar, sub-pixel ground truth |
| Venus | 434×383 | 20 | new 9-image sequence, piecewise planar, sub-pixel ground truth |
| Tsukuba "head and lamp" | 384×288 | 16 | University of Tsukuba, 5×5 image array; hand-labelled integer ground truth for the centre image, $d = 5 \ldots 14$ |
| Map | 284×216 | 30 | monochrome, Point Grey trinocular camera [116]; piecewise planar ground truth |

- New sequences: 9 images at regular intervals on a horizontal translation stage, camera perpendicular to the motion; Canon G1 in manual exposure and focus; rectified with tracked feature points; downsampled from 2048×1536 to 512×384 with an 8-tap filter; cropped to normalise background motion to a few pixels per frame. Six sequences were captured, two selected.
- Ground truth: each image hand-labelled into planar regions before downsampling; direct alignment gives the affine motion of each patch; the horizontal component gives the disparity.
- Input pair: the third and seventh frame of a 9-frame sequence; the other frames serve the prediction error (§6).
- The synthetic Bonn "Corridor" set was rejected: the noise-free version is too easy, the noisy versions too hard for lack of texture (§5.2).
- The Map sequence is noisier than the others (§7).
- Limitation stated by the authors: sub-pixel precision comes with limited scene complexity; Tsukuba ground truth is strongly quantised; more complex scenes with sub-pixel ground truth are needed (§5.2).

# Experiments on components (§6)

All use the four data sets, but report subsets. Parameters of the other components are fixed at values that work reasonably for several images (§6.1). Trends below are the authors'; plotted values are not transcribed.

## Experiment 1: matching costs, local method (Fig. 8; Tsukuba, Sawtooth, Venus)

AD, SD, AD+BT, SD+BT; 9×9 window, WTA, no sub-pixel; truncation 1, 2, 5, 10, 20, 50, ∞ (squared for SD).

- Little difference between AD and SD.
- Truncation matters mostly near discontinuities: in windows containing foreground and background it limits the influence of wrong matches.
- Good truncation values range from 5 to 50, typically about 20 (the caption of Fig. 8 says 5-20). Below the noise level (2, 1) errors become very large.
- BT helps for small truncation values, little for good ones. A 21×21 window gives similar results.
- **Conclusion:** truncation can help, but the best value depends on the signal-to-noise ratio of the images.

## Experiment 2: the same with a 9×9 min-filter (shiftable windows, Fig. 9)

- Non-truncated costs now perform consistently best; lowest errors near discontinuities, overall errors comparable to the best truncated settings of Experiment 1.
- **Conclusion:** choosing a truncation value can be avoided by a shiftable window; for windows straddling object boundaries the experiments "suggest" that shifting the window is preferable to truncating the cost. Scope: this pair of remedies inside window aggregation with WTA.

## Experiment 3: matching costs, global methods (Fig. 10; Tsukuba, Sawtooth, Venus)

DP, SO, GC, each with and without BT; truncated AD; $\lambda = 20$; DP occlusion cost 20.

- The authors note that the best $\lambda$ differs between cost functions and images, and fix one value for all.
- Truncation values in the noise range give very large errors; intermediate values (50 to 5) can sometimes improve.
- The effect of BT is mixed; it limits errors at small truncation; it helps SO most, which the authors attribute to SO needing a higher $\lambda$.
- **Conclusion:** truncated costs can slightly improve global methods, with an image-dependent best value; BT can improve results slightly.

## Experiment 4: aggregation (Fig. 11; Tsukuba, Sawtooth, Venus)

AD without truncation, WTA, no sub-pixel. Square windows 3 to 29; shiftable square windows 3 to 29; iterated binomial filter 2 to 28 iterations; regular diffusion 10 to 150 iterations; membrane diffusion, 150 iterations, $\beta$ from 0.9 to 0.0.

- Opposite trends: more aggregation recovers textureless areas (notably Venus), too much causes errors at depth discontinuities. The overall error mixes both; the best value is usually intermediate and depends on the image.
- Shiftable windows are clearly best, mostly at discontinuities but also overall. The other four methods perform very similarly, apart from curve shapes due to the "somewhat arbitrary" definition of spatial extent.
- Even for shiftable windows the best size near discontinuities is small, while textureless regions need much larger ones.
- **Why local methods fail near discontinuities (§6.2):** the window assumes similar disparities; across a depth boundary the aggregated cost is bimodal in $d$. At a purely horizontal boundary the region with more horizontal texture wins and bleeds into the other. At other boundaries the strongest horizontal texture is usually the object boundary itself, at the foreground disparity, so the foreground grows ("foreground fattening", Fig. 12: Map, 21×21 SAD, with and without min-filter).
- Shiftable windows recover boundaries well if both sides are textured and the window fits as a whole inside the foreground object; the min-filter size should match the window size. Like all local methods they fail in textureless areas.
- **Conclusion:** local methods with aggregation can perform well in textured (even slanted) regions; shiftable windows are best, in particular near discontinuities; textureless regions need large amounts of aggregation.

## Experiment 5: optimisers and $\lambda$ (Fig. 13; Map, Tsukuba, Venus)

DP (occlusion cost 20, 50, 80), SO, GC, SA (500 iterations); $\lambda$ = 5, 10, 20, 50, 100, 200, 500, 1000; unaggregated AD; no sub-pixel.

- GC is consistently best, also in textureless areas and near discontinuities; DP, SO and SA are slightly worse with no clear order.
- The best $\lambda$ depends on the image pair: by the text about 500 for Map (well textured, two planar regions), 20-200 for Tsukuba (many objects at different depths), also depending on the algorithm. In Fig. 13 (read from plot) the lowest $B_{\bar{\mathcal O}}$ on Map is at 500 only for SA; for GC it is at 50-100, for DP (cost 20) at about 100, for SO at about 200. The DP occlusion cost also shifts the best $\lambda$; the text says it does not change the performance "dramatically" (see "Suspected misprints", item 15).
- DP and SO typically run in under 2 seconds; GC and SA need 10-30 minutes.
- **Conclusion:** GC outperforms the others at much higher running time, and is clearly superior to SA. DP and SO solve a different, easier problem (vertical smoothness ignored), which allows efficient DP but causes streaking.

## Experiment 6: graph cuts with BT and gradient-dependent smoothness (Fig. 14; all four)

$\lambda = 20$ (Map: 50), non-truncated AD, `opt_grad_thresh` = 8, penalty $p$ = 1, 2, 4; runs p1, p1+BT, p2+BT, p4+BT. p1 equals Experiment 5.

- The low-gradient penalty clearly helps at discontinuities and also elsewhere; whether 2 or 4 is better depends on the image. BT also gives a slight improvement. Other thresholds gave mixed results.
- **Conclusion:** BT and the gradient-based smoothness cost both improve graph cuts; choosing threshold and penalty remains difficult and image-specific.
- Similar runs with DP and SO: gradient penalties usually help, in particular for SO; BT seems always to increase overall performance but sometimes decreases it in textureless areas; results stay highly sensitive to $\lambda$ and the penalty.

## Experiment 7: sub-pixel estimation (Fig. 15, Fig. 16)

A cropped planar newsprint region from one sequence, disparities about 0.8-3.8 px, slanted both ways, textureless regions excluded from the statistics; 9×9 SSD.

| Row of Fig. 15 | `disp_step` | parabola fit | BT | pre-blur | RMS disparity error (px) |
|---|---|---|---|---|---|
| b | 1 | no | no | no | 0.296 |
| c | 1 | yes | no | no | 0.088 |
| d | 1 | yes | yes | no | 0.082 |
| e | 1 | yes | no | yes | 0.135 |
| f | 1/2 | yes | no | no | 0.051 |
| g | 1/4 | no | no | no | 0.087 |
| h | 1/4 | yes | no | no | 0.046 |

Pre-blur kernel $(1/4, 1/2, 1/4)$.

- The parabola fit lowers RMS error but leaves some staircasing; this agrees with Shimizu and Okutomi [105].
- BT helps slightly at integer sampling; "In all other instances, it leads to poorer performance" (Fig. 16a).
- Blurring slightly reduces staircasing but degrades RMS error, probably through lost detail.
- Refinement always reduces RMS error but, in the paper's words, "has negligible effect on the inverse prediction error" (Fig. 16b; the plot shows an effect at integer steps, see "Suspected misprints", item 13). The authors conclude that refinement after any matching scheme is enough to reduce visible jitter, although the theory behind the parabola assumes an adequately sampled quadratic energy.
- For global methods the per-pixel costs used in the optimisation serve the sub-pixel step.
- **Conclusion:** evaluate matches at fractional disparity (1/2 px steps appear adequate), then fit local quadratics to the costs. Scope: one cropped planar region, SSD.

# Overall comparison (§7)

20 algorithms: 5 from the test bed (marked *) and 15 run by their authors; four data sets; one parameter set per algorithm for all four; no sub-pixel estimation. Algorithms that leave pixels unmatched are filled as in the DP method. Authors were asked to use a single parameter set.

## Parameters of the five test-bed algorithms (Table 4)

| | SSD (*1) | DP (*2) | SO (*3) | GC (*4) | Bay (*5) |
|---|---|---|---|---|---|
| cost | SD | AD | AD | AD | AD |
| truncation | no | no | no | no | no |
| BT | no | yes | yes | yes | no |
| aggregation | 21×21, min-filter 21, 1 iter. | none | none | none | 1000 iter., `diff_mu` 0.5, `sigmaP` 0.4, `epsP` 0.01, `scale_cost` 0.01 |
| optimiser | WTA | DP | SO | GC | Bayesian |
| $\lambda$ | - | 20 | 50 | 20 | - |
| occlusion cost | - | 20 | - | - | - |
| grad. threshold / penalty | - | 8 / 4 | 8 / 2 | 8 / 2 | - |

The 15 others: (6) max-flow/min-cut, Roy and Cox; (7) pixel-to-pixel, Birchfield and Tomasi (scanline, gradient-modulated costs, vertical propagation); (8) multiway cut, Birchfield and Tomasi (alternating segmentation and affine fits); (9) cooperative, Zitnick and Kanade; (10) graph cuts, Boykov et al.; (11) graph cuts with occlusions, Kolmogorov and Zabih; (12) compact windows, Veksler; (13) genetic algorithm, Gong and Yang; (14) real-time, Hirschmüller [53] (9×9 SAD, shiftable windows, consistency check, interpolation of uncertain areas); (15) stochastic diffusion, Lee et al.; (16) fast correlation, Mühlmann et al.; (17) discontinuity-preserving regularisation, Shao; (18) maximum surface, Sun; (19) belief propagation, Sun et al.; (20) layered stereo, Lin and Tomasi.

## Table 5 (p. 30): bad pixels in percent; rank per column in parentheses; rows in the paper's order

| Algorithm | Tsukuba $\bar{\mathcal O}$ / $\bar{\mathcal T}$ / $\mathcal D$ | Sawtooth $\bar{\mathcal O}$ / $\bar{\mathcal T}$ / $\mathcal D$ | Venus $\bar{\mathcal O}$ / $\bar{\mathcal T}$ / $\mathcal D$ | Map $\bar{\mathcal O}$ / $\mathcal D$ |
|---|---|---|---|---|
| 20 Layered | 1.58(3) / 1.06(4) / 8.82(3) | 0.34(1) / 0.00(1) / 3.35(1) | 1.52(3) / 2.96(10) / 2.62(2) | 0.37(6) / 5.24(6) |
| *4 Graph cuts | 1.94(5) / 1.09(5) / 9.49(5) | 1.30(6) / 0.06(3) / 6.34(6) | 1.79(7) / 2.61(8) / 6.91(4) | 0.31(4) / 3.88(4) |
| 19 Belief prop. | 1.15(1) / 0.42(1) / 6.31(1) | 0.98(5) / 0.30(5) / 4.83(5) | 1.00(2) / 0.76(2) / 9.13(6) | 0.84(10) / 5.27(7) |
| 11 GC+occl. | 1.27(2) / 0.43(2) / 6.90(2) | 0.36(2) / 0.00(1) / 3.65(2) | 2.79(12) / 5.39(13) / 2.54(1) | 1.79(13) / 10.08(12) |
| 10 Graph cuts | 1.86(4) / 1.00(3) / 9.35(4) | 0.42(3) / 0.14(4) / 3.76(3) | 1.69(6) / 2.30(6) / 5.40(3) | 2.39(16) / 9.35(10) |
| 8 Multiw. cut | 8.08(17) / 6.53(14) / 25.33(18) | 0.61(4) / 0.46(8) / 4.60(4) | 0.53(1) / 0.31(1) / 8.06(5) | 0.26(3) / 3.27(3) |
| 12 Compact win. | 3.36(8) / 3.54(8) / 12.91(9) | 1.61(9) / 0.45(7) / 7.87(7) | 1.67(5) / 2.18(4) / 13.24(9) | 0.33(5) / 3.94(5) |
| 14 Realtime | 4.25(12) / 4.47(12) / 15.05(13) | 1.32(7) / 0.35(6) / 9.21(8) | 1.53(4) / 1.80(3) / 12.33(7) | 0.81(9) / 11.35(15) |
| *5 Bay. diff. | 6.49(16) / 11.62(19) / 12.29(7) | 1.45(8) / 0.72(9) / 9.29(9) | 4.00(14) / 7.21(16) / 18.39(13) | 0.20(1) / 2.49(2) |
| 9 Cooperative | 3.49(9) / 3.65(9) / 14.77(11) | 2.03(10) / 2.29(14) / 13.41(13) | 2.57(11) / 3.52(11) / 26.38(17) | 0.22(2) / 2.37(1) |
| *1 SSD+MF | 5.23(15) / 3.80(10) / 24.66(17) | 2.21(11) / 0.72(10) / 13.97(15) | 3.74(13) / 6.82(15) / 12.94(8) | 0.66(8) / 9.35(10) |
| 15 Stoch. diff. | 3.95(10) / 4.08(11) / 15.49(15) | 2.45(14) / 0.90(11) / 10.58(10) | 2.45(9) / 2.41(7) / 21.84(15) | 1.31(12) / 7.79(9) |
| 13 Genetic | 2.96(6) / 2.66(7) / 14.97(12) | 2.21(12) / 2.76(16) / 13.96(14) | 2.49(10) / 2.89(9) / 23.04(16) | 1.04(11) / 10.91(14) |
| 7 Pix-to-pix | 5.12(14) / 7.06(17) / 14.62(10) | 2.31(13) / 1.79(12) / 14.93(17) | 6.30(17) / 11.37(18) / 14.57(10) | 0.50(7) / 6.83(8) |
| 6 Max flow | 2.98(7) / 2.00(6) / 15.10(14) | 3.47(15) / 3.00(17) / 14.19(16) | 2.16(8) / 2.24(5) / 21.73(14) | 3.13(17) / 15.98(18) |
| *3 Scanl. opt. | 5.08(13) / 6.78(15) / 11.94(6) | 4.06(16) / 2.64(15) / 11.90(11) | 9.44(19) / 14.59(19) / 18.20(12) | 1.84(14) / 10.22(13) |
| *2 Dyn. prog. | 4.12(11) / 4.63(13) / 12.34(8) | 4.84(19) / 3.71(19) / 13.26(12) | 10.10(20) / 15.01(20) / 17.12(11) | 3.33(18) / 14.04(17) |
| 17 Shao | 9.67(18) / 7.04(16) / 35.63(19) | 4.25(17) / 3.19(18) / 30.14(20) | 6.01(16) / 6.70(14) / 43.91(20) | 2.36(15) / 33.01(20) |
| 16 Fast Correl. | 9.76(19) / 13.85(20) / 24.39(16) | 4.76(18) / 1.87(13) / 22.49(18) | 6.48(18) / 10.36(17) / 31.29(18) | 8.42(20) / 12.68(16) |
| 18 Max surf. | 11.10(20) / 10.70(18) / 41.99(20) | 5.51(20) / 5.56(20) / 27.39(19) | 4.36(15) / 4.78(12) / 41.13(19) | 4.17(19) / 27.88(19) |

$\bar{\mathcal T}$ is not reported for Map, whose images are textured almost everywhere.

## Conclusions of §7, with their conditions (four data sets, fixed parameters, 2002 implementations)

- Global optimisation methods based on 2-D MRFs generally perform best in all regions (overall, textureless, discontinuities). Most are graph-cut based (4, 8, 10, 11, 20); belief propagation (19) also does well.
- Methods that model planar surfaces explicitly (8, 20) are especially good on the piecewise planar Sawtooth and Venus.
- Cooperative and diffusion methods (5, 9, 15) do reasonably well but often get boundaries wrong, especially on Tsukuba; on Map they can outperform some full optimisation methods.
- Local (1, 12, 14, 16) and scanline (2, 3, 7) methods perform less well, except that (14), with consistency checks and clean-up, and the compact-window method (12) do reasonably well.
- Simple local methods such as (1) do poorly in textureless areas (small window) or near discontinuities (large window).
- DP and SO maps show much detail; their larger errors are "clearly a result of the streaking".

## Fixed against per-image best parameters (Table 6, $B_{\bar{\mathcal O}}$ %, fixed / best)

| | Tsukuba | Sawtooth | Venus | Map |
|---|---|---|---|---|
| 1 SSD | 5.23 / 5.23 | 2.21 / 1.55 | 3.74 / 2.92 | 0.66 / 0.22 |
| 2 DP | 4.12 / 3.82 | 4.84 / 3.70 | 10.10 / 9.13 | 3.33 / 1.21 |
| 3 SO | 5.08 / 4.66 | 4.06 / 3.47 | 9.44 / 8.31 | 1.84 / 1.04 |
| 4 GC | 1.94 / 1.94 | 1.30 / 0.98 | 1.79 / 1.48 | 0.31 / 0.09 |
| 5 Bay | 6.49 / 6.49 | 1.45 / 1.45 | 4.00 / 4.00 | 0.20 / 0.20 |

"Best" is the best result among the experiments performed, not a full optimisation. Global methods are particularly sensitive to $\lambda$, DP also to the occlusion cost. Map is virtually "solved" by GC, Bay or SSD.

## Running times (Table 7, seconds)

| | Tsukuba | Sawtooth | Venus | Map |
|---|---|---|---|---|
| 14 Realtime | 0.1 | 0.2 | 0.2 | 0.1 |
| 16 Efficient | 0.2 | 0.3 | 0.3 | 0.2 |
| *1 SSD+MF | 1.1 | 1.5 | 1.7 | 0.8 |
| *2 DP | 1.0 | 1.8 | 1.9 | 0.8 |
| *3 SO | 1.1 | 2.2 | 2.3 | 1.3 |
| 10 GC | 23.6 | 48.3 | 51.3 | 22.3 |
| 11 GC+occlusions | 69.8 | 154.4 | 239.9 | 64.0 |
| *4 GC | 662.0 | 735.0 | 829.0 | 480.0 |
| *5 Bay | 1055.0 | 2049.0 | 2047.0 | 1236.0 |

No hardware is stated. Methods 10 and 11 are much faster than the authors' own graph cuts because of the max-flow code of Boykov and Kolmogorov. §7 summary: if efficiency matters, a simple shiftable-window method is a good choice (method 14 is among the fastest and very good); new graph-cut implementations give excellent results in acceptable time; more research is needed to exploit scanline methods.

## Open questions named by the authors (§8)

Right cost function against finding the global minimum; best sampling-invariant matching metrics; best adaptive or shiftable windows; automatic adaptation of parameters; whether prediction error is a useful quality metric; data sets not all piecewise planar; multi-frame matching with arbitrary geometry.

# Assumptions

1. The input is a rectified pair with known calibration and epipolar geometry (§2.1). Hard.
2. Surfaces are Lambertian: appearance does not vary with viewpoint (§2.1). The paper calls this one common matching assumption; some algorithms also model noise, gain or bias.
3. The world consists of piecewise-smooth surfaces; without smoothness assumptions, often implicit, the problem is underconstrained and ill-posed (§2.1).
4. A univalued disparity function describes the scene (§2.2). The paper lists multi-valued representations as outside its framework (§3.5).
5. In the evaluation, cameras move on a line with the optical axis perpendicular to it (§2.2, §5.2).
6. Window methods further assume similar disparities inside the window (§6.2).
7. DP assumes the ordering constraint (§3.3, §4.3).

# Failure regime

- Textureless regions: local methods need large amounts of aggregation there; shiftable windows, like all local methods, fail in textureless areas (§6.2).
- Depth discontinuities: foreground fattening with window aggregation (§6.2, Fig. 12).
- Occluded regions: most evaluated algorithms "perform quite poorly" there; they are excluded from $B_{\bar{\mathcal O}}$ (§6).
- Scanline methods: horizontal streaks (§4.3, §6.3).
- Ordering constraint: may fail with narrow foreground objects (§3.3).
- Parameters: the best truncation, window size, $\lambda$ and occlusion cost vary between images (§6).
- Integer disparities: staircasing, which looks like shearing layers in view synthesis (§3.4, §6.4).

# Numerical sensitivity

- The range of matching cost values sets the scale of the best $\lambda$: squared differences need much higher values than absolute ones, truncated costs lower values (§6.1, Experiment 3).
- Truncation should happen just above the noise level (§6.1).
- Parabola fitting needs smoothly varying intensities, a single surface, and fractional cost sampling for best results (§3.4, §6.4). Doubts about fitting correlation curves to integer-sampled costs, possibly worse with sampling-insensitive measures, are cited [105, 12] (§3.4).
- No statement on arithmetic precision.

# Applicability

- Use when: choosing the components of a two-view dense matcher on rectified images; naming the parts of a method; defining bad-pixel and region-wise error measures.
- Don't use when: a ranking of current methods is needed. The tables describe 20 implementations of 2002 on four small data sets with $\delta_d = 1$ px.
- Compared against: the 20 algorithms of §7.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| zhang2000-flexible, loop1999-rectifying-homographies | "Recent references on stereo camera calibration and rectification include" (§2.1) | none (data-flow) | high | Preprocessing of the input, not part of the matching problem. |
| lucas1981-lucas-kanade | "whether some other approach, such as Lucas-Kanade might yield higher-quality estimates" (§4.4; the reference given there is [122]) | none | high | Future work on sub-pixel estimation. |
| energy-minimization | Eqs. 3-6 define the global stereo energy (§3.3) | none (shared concept, not a paper statement) | high | Candidate `prerequisites` entry for a dense-stereo page. |
| Szeliski and Zabih 1999 (not registered) | "Our work is a continuation of the investigations begun by Szeliski and Zabih" (§2) | none (no id) | high | Direct predecessor. |
| Birchfield and Tomasi 1998 (not registered) | "a matching cost that is insensitive to image sampling" (§3.1) | none (no id) | high | One of the evaluated costs. |
| Barron, Fleet and Beauchemin 1994 (not registered) | similar study that "has had a dramatic effect on the development of optical flow algorithms" (§2) | none (cross-domain, Rule B) | high | Model for the methodology. |

The paper has no relation to `hirschmuller2008-sgm`, which is later; it ranks Hirschmüller's 2001 real-time window method (its no. 14), a different work.

# Connections

- Builds on: Scharstein and Szeliski 1998 (diffusion methods), Szeliski and Zabih 1999 (none registered). Its registered citations in the index: lucas1981-lucas-kanade, burt1983-laplacian-pyramid (binomial coefficients, §4.2), canny1986-edge, loop1999-rectifying-homographies, zhang2000-flexible.
- Enables: hirschmuller2008-sgm states that the Middlebury comparison is based on this taxonomy and uses its four steps (its §I).
- Refutes / supersedes: none.

# Suspected misprints and inconsistencies

1. §5.1, displayed formula for $B_{\mathcal T}$ has "$< \delta_d$" where Eq. 9 has "$> \delta_d$"; as printed it would count good pixels. It also writes $d_c, d_t$ for $d_C, d_T$.
2. §6 and Table 5 label the second measure $B_{\bar{\mathcal T}}$ and call it the error in textureless areas (`bad_pixels_textureless`). In the notation of §5.1, $\mathcal T$ is the textureless set and the bar denotes its complement, so either the bar or the naming is inconsistent. Table 3 maps $B_{\mathcal T}$ to `textured` and $B_{\bar{\mathcal T}}$ to `textureless`, which is consistent with Table 5 only if $\mathcal T$ means textured, against the bullet "textureless regions $\mathcal T$". Fig. 4c shows the textureless regions.
3. Fig. 1 caption: "(e) an $(x,d)$ slice" should be (f); the slices are (c-e).
4. Fig. 1 caption: slices for $d$ = 10, 16, 21, while the Tsukuba ground truth spans 5-14 and Table 7 gives 16 levels. Derived: the values would fit half-pixel step indices (5, 8, 10.5 px); the paper does not say so.
5. §4.3: "All of the optimization algorithms minimize the same objective function", but DP has states, an occlusion cost and an ordering constraint, and DP and SO ignore vertical terms (§4.3, §6.3: "a different (easier) optimization problem").
6. §7: "those that explicitly model occlusions (3 and 11)". Method 3 is scanline optimisation, which models no occlusion (§4.3); DP is no. 2. Probably "(2 and 11)".
7. §6.1: good truncation values "from 5 to 50, typically around 20"; caption of Fig. 8: "5-20".
8. §6.3: GC and SA "require 10-30 minutes"; Table 7 gives 480-829 s (8-14 min) for the authors' GC. SA is not in Table 7.
9. Table 5 caption says the best value of each column is in bold; the cached file shows no bold.
10. Experiment 6 text says the low-gradient penalty helps at discontinuities "and also in the other regions"; in Fig. 14 (read from plot) the Venus textureless and non-occluded errors rise from p1+BT to p2+BT and p4+BT.
11. Fig. 17 omits method 18 and Fig. 18 omits method 2; the captions do not say why. In Table 5 each is the method with the largest $B_{\bar{\mathcal O}}$ on that image pair.
12. Eq. 5 applies $\rho$, called monotonically increasing in the disparity difference, to a signed difference (derived remark: it should act on the magnitude).
13. §6.4 says refinement has "negligible effect" on the inverse prediction error and, in the next sentence, that refinement after any matching scheme is "sufficient to reduce the prediction error" to negligible levels. In Fig. 16b (read from plot, integer steps, no blur) refinement lowers it from about 1.18 to about 1.10, with ground truth at about 1.085; at 1/4 px steps the difference is small.
14. §6.4: refinement after any matching scheme is "sufficient" against "shearing", while the conclusion of Experiment 7 calls evaluation at fractional disparities "necessary" to eliminate it.
15. §6.3: the occlusion cost does not change DP "dramatically". In Fig. 13 (read from plot) the lowest $B_{\bar{\mathcal O}}$ of DP on Map is about 1 % at cost 20, about 20 % at 50 and about 30 % at 80; on Tsukuba and Venus the change is small.
16. Table 2 lists 1.0 as the typical `opt_smoothness`; the experiments use 5 to 1000 and Table 4 uses 20 or 50.
17. §5.1 announces statistics for the three regions and their complements, including $R_{\bar{\mathcal D}}$; Table 3 has no entry for the complement of $\mathcal D$.

# Not stated

- The function $\rho_d$ of disparity difference actually used in DP, SO, SA and GC (Potts, linear, truncated). Eq. 7 gives only $\rho_I$.
- The DP and SO recursions, and the boundary handling of the window filters.
- Update equations of the three diffusion methods.
- The gradient operator and colour handling for $\rho_I$, $\Delta I$ and the textureless test.
- `disp_step` used in Experiments 1-6 and in §7.
- Whether Experiment 3 used the gradient-dependent smoothness cost.
- Hardware for all running times.
- Definition of the views behind $P_-, P_{1/2}, P_1, P_+$, and any prediction-error results beyond Fig. 16b.

# Atlas update plan

No page on dense stereo exists in `content/`. This paper is the natural primary source of a survey concept page. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: dense-stereo-matching
Type: concept
Category: geometry or depth (owner's choice; the page also needs a family in `content/families.yaml`, none of which covers stereo matching today)
Primary source: this paper
- Definition: problem statement, rectified two-view input, Eq. 1, disparity space and DSI, the four steps, local against global.
- Decision table near the top (required for a survey): local window methods, scanline DP/SO, semi-global (hirschmuller2008-sgm), 2-D global (graph cuts). Take the qualitative entries from §6 and §7 with their conditions; date the numbers.
- Mathematical Description: Eqs. 2-7; WTA; the parabola (mark as derived).
- Numerical Concerns: truncation against noise level, $\lambda$ scale against cost range, sub-pixel sampling.
- Evaluation section: Eqs. 8-9, $\delta_d = 1$, region definitions.
- Survey rule (CLAUDE.md): at least three surveyed methods with research notes, and each surveyed algorithm page lists this concept in `prerequisites`.

## UPDATE: stereo-rectification
Section: Where it appears (or equivalent)
- One sentence: two-view dense matching on rectified pairs searches along a row (§2.2, Eq. 1). Link the new page once it exists.

## UPDATE: energy-minimization
Section: Where it appears (or equivalent)
- Stereo as a second application of the MRF energy: Eqs. 3-6; NP-hardness of the 2-D problem for common smoothness functions and polynomial scanline DP (§3.3).

# Provenance

- Scope, goals: Abstract, §1, p. 1. Assumptions, representation, Eq. 1, DSI: §2.1-2.2, pp. 2-3.
- Four steps, local/global: §3, p. 3. Matching costs: §3.1, pp. 3-4. Aggregation, Eq. 2: §3.2, p. 4. Optimisation, Eqs. 3-6: §3.3, pp. 4-5; Fig. 2, p. 6. Refinement: §3.4, pp. 5-6. Table 1: p. 7.
- Test bed: §4, pp. 6-11; Table 2, p. 9; Eq. 7, p. 10.
- Measures, Eqs. 8-9, regions, Table 3: §5.1, pp. 11-13. Data: §5.2, pp. 13-15; Fig. 7, p. 14.
- Experiments: §6, pp. 15-26; Figs. 8-16. Overall comparison: §7, pp. 26-31; Tables 4-7, pp. 27, 30-32. Conclusion: §8, p. 31.
