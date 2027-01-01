---
paper_id: baker2011-middlebury-flow
title: "A Database and Evaluation Methodology for Optical Flow"
authors: ["S. Baker", "D. Scharstein", "J. P. Lewis", "S. Roth", "M. J. Black", "R. Szeliski"]
year: 2011
url: https://vision.middlebury.edu/flow/floweval-ijcv2011.pdf
created: 2027-01-01
relevant_atlas_pages: [optical-flow, horn-schunck, lucas-kanade, black-anandan-robust-flow, brox-warping-flow, classic-nl-flow, dense-stereo-matching]
---

Cache edition note: the cached PDF is the journal version, Int. J. Comput. Vis. 92, pages 1-31 (published online 30 November 2010, open access, Creative Commons Attribution Noncommercial). Page numbers below are the printed ones, which equal the PDF pages. The paper has no appendix. A preliminary version is Baker et al., ICCV 2007 (title page footnote).

# Setting

A benchmark paper: data sets, error measures and an online evaluation for optical flow. It proposes no flow estimator.

The methods in scope estimate a separate 2D motion vector for each pixel of one frame of a sequence of two or more frames. Transparency (several motions per pixel) and global parametric motion representations are excluded (§2, p. 3). A dense field is required; algorithms are expected to fill uncertain areas themselves, because scoring sparse or incomplete fields is problematic (§1, p. 2).

Definitions (§2, p. 3, following Horn 1986): the *motion field* is the 2D projection of the 3D motion of surfaces; *optical flow* is the apparent motion of brightness patterns. The paper calls both "optical flow". The ground truth of most of its data is the true motion field; for the interpolation data the ground truth is an intermediate image, so the definition there is apparent motion.

## Flow sign and warp direction

- Flow $(u, v)$ points from frame $t$ to frame $t+1$: $I(x,y,t) = I(x+u,\,y+v,\,t+1)$ (Eq. 2, p. 3).
- Linearised form, the optical flow constraint: $u\,\partial I/\partial x + v\,\partial I/\partial y + \partial I/\partial t = 0$ (Eq. 4, p. 3).
- In the interpolation algorithm, $\mathbf u_0$ is the flow from $I_0$ to $I_1$; the photo-consistency test compares $I_0(\mathbf x)$ with $I_1(\mathbf x + \mathbf u_0(\mathbf x))$ (§3.3.2, pp. 13-15).
- No image origin or axis direction is stated.

# Core idea

No single way of collecting ground truth gives real, nonrigid, dense and subpixel-accurate data at once, so the paper collects four types of data, each with a different subset of these properties (§3, p. 10). It scores each submitted flow field with two flow errors (angular and endpoint) and two interpolation errors, summarised by several statistics over several image regions (§4). Results are kept on a web site; test ground truth is withheld except for Yosemite (§1, p. 2).

# Claimed contributions

- C1: four types of data: nonrigid real scenes with ground truth from hidden fluorescent texture; realistic synthetic sequences; high frame-rate video for interpolation; modified stereo data of static scenes (Abstract; §1, pp. 1-2).
- C2: extended error measures: endpoint error beside angular error, and interpolation and normalised interpolation error (§1, p. 2).
- C3: robustness and percentile accuracy statistics beside average and standard deviation (§1, p. 2).
- C4: statistics over region masks, near motion discontinuities and in textureless regions (§1, p. 2).
- C5: an online evaluation, and an analysis of the results uploaded to it (§1, p. 2; §5).

# Error measures (§4.1, p. 16)

Flow $(u,v)$, ground truth $(u_{GT}, v_{GT})$.

**Angular error (AE).** The angle in 3D space between $(u, v, 1.0)$ and $(u_{GT}, v_{GT}, 1.0)$:

$$
\mathrm{AE} = \cos^{-1}\!\left(\frac{1.0 + u\,u_{GT} + v\,v_{GT}}{\sqrt{1.0+u^2+v^2}\,\sqrt{1.0+u_{GT}^2+v_{GT}^2}}\right) \tag{22}
$$

Reported in degrees (§4.2, §5.2.1).

- The paper says its popularity rests on Barron et al. (1994), and that the measure dates to Fleet and Jepson (1990).
- Stated goal: a *relative* measure that avoids division by zero for zero flow. Errors in large flows are penalised less than errors in small flows.
- The paper's objections: it is unclear why errors in a region of smooth non-zero motion should count less than errors in regions of zero motion; and the 1.0 is an arbitrary scaling constant that converts pixels to degrees.

**Endpoint error (EE).** Called the *absolute* error, used by Otte and Nagel (1994):

$$
\mathrm{EE} = \sqrt{(u-u_{GT})^2 + (v-v_{GT})^2} \tag{23}
$$

In pixels. "Although the use of AE is common, the EE measure is probably more appropriate for most applications" (§4.1). Both are reported.

Derived from Eq. 22, for a 1 px error:

| True motion (px) | AE, motion overestimated by 1 px | AE, 1 px error across the motion |
|---|---|---|
| 0 | 45° | 45° |
| 1 | 18.4° | 35.3° |
| 10 | 0.52° | 5.7° |
| 35 | 0.045° | 1.64° |

An underestimate by 1 px gives a larger angle: 45° at a true motion of 1 px and 0.63° at 10 px (derived).

**Interpolation error (IE).** Root-mean-square difference between the interpolated image $I$ and the ground-truth image $I_{GT}$, with $N$ the number of pixels:

$$
\mathrm{IE} = \left[\frac1N \sum_{(x,y)} \big(I(x,y) - I_{GT}(x,y)\big)^2\right]^{1/2} \tag{24}
$$

For colour images the difference is the L2 norm of the vector of RGB differences. In graylevels (§4.2).

**Normalised interpolation error (NE).** A gradient-normalised RMS error "inspired by" Szeliski (1999):

$$
\mathrm{NE} = \left[\frac1N \sum_{(x,y)} \frac{\big(I(x,y)-I_{GT}(x,y)\big)^2}{\lVert\nabla I_{GT}(x,y)\rVert^2 + \epsilon}\right]^{1/2} \tag{25}
$$

$\epsilon = 1.0$ (graylevels per pixel squared). For colour images the L2 norm of the RGB differences is taken and the gradient of each band is computed separately. No unit (§4.2).

## Statistics (§4.2, p. 16)

- **AV, SD:** average and standard deviation, as in Barron et al. (1994).
- **R$X$ (robustness):** percentage of pixels with an error measure above $X$, as in the Middlebury stereo evaluation (Scharstein and Szeliski 2002).
- **A$X$ (accuracy):** the accuracy of the error measure at the $X$th percentile, after sorting the errors from low to high; similar to Seitz et al. (2006).

| Measure | R$X$ thresholds | A$X$ percentiles |
|---|---|---|
| AE | 2.5, 5.0, 10.0 (degrees) | 50, 75, 95 |
| EE | 0.5, 1.0, 2.0 (px) | 50, 75, 95 |
| IE | 2.5, 5.0, 10.0 (graylevels) | 90, 95, 99 |
| NE | 0.5, 1.0, 2.0 (no unit) | 90, 95, 99 |

## Region masks (§4.3, pp. 16-17; Fig. 6)

Procedure following Scharstein and Szeliski (2002). Three masks: *All*, *Disc* (around motion discontinuities), *Untext* (textureless).

- **All, flow:** all pixels where ground-truth flow could be reliably determined.
  - New synthetic sequences: all pixels.
  - Yosemite: the sky is excluded.
  - Hidden texture: pixels where cross-checking failed are excluded, mostly around object boundaries and at the image boundary where the pixel flows outside the second image.
  - Stereo: pixels where cross-checking failed are excluded, mostly occluded ones.
- **All, interpolation:** all pixels.
- **Disc:** gradient of the ground-truth flow field, magnitude thresholded, mask dilated with a $9\times9$ box. Where ground-truth flow is not available, frame differencing gives an estimate of fast-moving regions.
- **Untext:** gradient of the image, magnitude thresholded, dilated with a $3\times3$ box.
- Pixels excluded from *All* are also excluded from *Disc* and *Untext*.

**Out-of-image and occluded pixels.** In some cases, particularly the synthetic data, *All* includes pixels visible in the first image but occluded or outside the second. They are kept "because we believe algorithms should be able to extrapolate into these regions" (§4.3).

# The data (§3)

Wherever possible eight frames were collected, with ground truth defined between the middle pair. Imagery is colour, with grayscale versions. There are 12 training sequences with ground truth and 12 test sequences with ground truth withheld; the paper describes only the test sequences (§3, p. 10). The training set is meant for debugging, parameter estimation and possibly learning (§1, p. 2). The paper states that no ground truth is perfect and that any measurement process may introduce noise or bias (§3, p. 10).

| Type | Test sequences | Ground truth | Used for |
|---|---|---|---|
| Hidden fluorescent texture | Army, Mequon, Schefflera, Wooden | tracking UV texture | flow: all four; interpolation: Mequon, Schefflera |
| Synthetic | Grove, Urban, Yosemite | renderer (Yosemite: older sequence) | flow: all three; interpolation: Urban |
| High frame-rate video | Backyard, Basketball, Dumptruck, Evergreen | withheld intermediate frame | interpolation only |
| Modified stereo | Teddy | structured light | flow and interpolation |

Flow accuracy (EE, AE) is evaluated on eight sequences: Army, Mequon, Schefflera, Wooden, Grove, Urban, Yosemite, Teddy. Interpolation (IE, NE) is evaluated on eight: Mequon, Schefflera, Urban, Teddy, Backyard, Basketball, Dumptruck, Evergreen (§5.1, p. 17).

## Hidden fluorescent texture (§3.1, pp. 10-12; Figs. 1, 2)

- A scene on a computer-controlled motion stage is moved in very small steps. All surfaces carry a fine spatter pattern of fluorescent paint. At each step one high-resolution image is taken under ambient light and one under UV light. The camera may move too.
- Camera: Canon EOS 20D, $3504\times2336$. No scene point moves more than 2 px between captured frames.
- Test sequence: every 40th visible-light image, downsampled by a factor of six with a binomial filter, to $584\times388$. At this size the motion between captured frames is at most 1/3 px; between the test frames it is up to 12 px in the evaluation data.
- Paint droplets are about 1-2 px in the high-resolution images, so the texture is far less perceptible at low resolution. Paint absorbs UV and emits visible light, so the optics affect texture and scene colour alike and the two stay aligned.
- Tracking: SSD tracker on the high-resolution UV images, window $15\times15$ (a radius below 1.5 px after downsampling), local brute-force search, each frame initialising the next. Each pixel is tracked forwards and backwards through the sequence and perfect correspondence is required; failures identify occluded regions, marked "unknown".
- Subpixel step: Lucas-Kanade on each window, "with a precision of about 1/10 pixels (i.e., 1/60 pixels in the downsampled images)".
- Downsampling the field by 6: in each $6\times6$ block the modes of the 36 vectors are found by sequential clustering, and the average motion of the dominant cluster is assigned.
- **Stated accuracy:** "reasonably accurate (on the order of 1/60th of a pixel)"; "the process is not perfect", significant errors are limited to a small fraction of pixels (§3.1, p. 12).
- Content and motion: Army, several independently moving objects, maximum about 4 px; Mequon (nonrigid motion, large areas of little texture), Schefflera (thin structures, shadows, low-contrast foreground/background transitions), Wooden (rigidly moving objects, little texture, shadows), maximum about 10 px.
- Benefit: ground truth on real camera imagery. Limitations: laboratory scenes; no motion blur, because of the stop-motion capture; no ground truth where cross-checking failed.

## Realistic synthetic imagery (§3.2, pp. 12-13; Fig. 3)

- "Natural" scenes (procedurally generated rocks and trees, small independent tree motion, camera rotation and translation) and "urban" scenes (buildings from a random shape grammar with scanned textures, a few independently moving cars).
- Renderer 3Delight (RenderMan-compliant), $640\times480$, linear gamma, antialiased, no motion blur. Cast shadows, partly non-stationary; mostly diffuse surfaces; leaves slightly specular, cars strongly specular; some urban surfaces 5 % reflective; ambient occlusion approximates global illumination.
- Ground truth: a custom shader projects the 3D motion to the image plane. Flow is generated at $3\times$ resolution, giving nine candidates per pixel; these are split into two clusters by k-means (initialised with the vectors closest to and furthest from the average flow), and the vector closest to the mean of the dominant cluster is taken. Images are also generated at $3\times$ and downsampled with a bicubic filter.
- The paper calls this ground truth "guaranteed to be perfect" (end of §3.1).
- Grove: close view of a tree, substantial parallax and discontinuities, thin structures, motion up to 20 px. Urban: city, large discontinuities, an independently moving object, motion up to 35 px (Fig. 3 caption).

## Yosemite

What the paper says:

- It is the simple synthetic sequence of Barron et al. (1994) (§1, p. 2).
- It is included in the test set "to allow some comparison with algorithms published prior to" the release of the data (§1, §3.2); its ground truth is the one that is public (§1, p. 2).
- The sky is excluded from the *All* mask (§4.3).
- It is a grayscale sequence (§5.2.4, p. 22).
- All four hidden-texture test sequences are significantly more difficult than Yosemite, owing to larger motion ranges, nonrigid motion, shadows and specularities, and detailed geometry (§3.1, p. 12).
- The synthetic sequences of Barron et al. are "too simple to make meaningful comparisons between modern algorithms" (§2.6, p. 9).
- Results on Yosemite are poorly or negatively correlated with all other sequences (Pearson $r$ of the average ranks from $-0.068$ to $0.135$, Fig. 9e). The stated main reason is that its flow has few discontinuities, so methods that oversmooth other sequences do well on it (§5.2.4, p. 22).
- On earlier evaluation sets, particularly Yosemite, multi-frame methods with temporal smoothing were quite common (§5.5, p. 27).

Not stated: its size, its largest motion, and whether the version with or without clouds is used (both frames and the flow in Fig. 3 show a black sky).

## Frame interpolation data (§3.3.1, p. 13; Fig. 4)

- PointGrey Dragonfly Express at 60 frames per second. Every other frame is given to the algorithms (input at 30 Hz); the intermediate frame is the ground truth.
- Backyard: outdoors, people, 6 ms shutter, little motion blur. Basketball: indoors, people, 16 ms, more blur. Dumptruck: urban, moving vehicles, specularities and saturation, 2 ms. Evergreen: textured vegetation, complex discontinuities, 6 ms.
- Benefit: real scenes with real noise. There is no ground-truth flow.

## Modified stereo data (§3.4, p. 15; Fig. 5)

- The Teddy pair of Scharstein and Szeliski (2003), ground truth from structured lighting.
- Different subregions of the two images are cropped, which shifts the disparity range from $[0, d_{max}]$ to $[-d_{max}/2, d_{max}/2]$. All motion is horizontal.
- **Accuracy:** 0.25 px. The original data has pixel-accurate ground truth at four times the resolution. The paper therefore recommends the robustness statistics for this sequence.
- Stated concern: algorithms may exploit the horizontal motion (rigidity priors); over-fitting should show when comparing across the 12 test sequences.

# Baseline interpolation algorithm (§3.3.2, pp. 13-15)

Used for all IE and NE results from uploaded flow fields (authors may also upload their own interpolated frames). All experiments use $t = 0.5$.

1. Forward-warp the flow to time $t$: $\mathbf u_t(\mathrm{round}(\mathbf x + t\,\mathbf u_0(\mathbf x))) = \mathbf u_0(\mathbf x)$ (Eq. 19). Splatting radius $\pm0.5$ px. Where several vectors land on one location, keep the one with the lowest colour difference $\lvert I_0(\mathbf x) - I_1(\mathbf x + \mathbf u_0(\mathbf x))\rvert$.
2. Fill holes in $\mathbf u_t$ by "a simple outside-in strategy".
3. Occlusion masks $O_0, O_1$, where $O_i(\mathbf x) = 1$ means that pixel $\mathbf x$ of $I_i$ is not visible in the other image. $\mathbf u_1$ is $\mathbf u_0$ forward-warped to $t = 1$; pixels of $I_1$ that receive nothing have $O_1 = 1$. $O_0(\mathbf x) = 1$ if $\lvert \mathbf u_0(\mathbf x) - \mathbf u_1(\mathbf x + \mathbf u_0(\mathbf x))\rvert > 0.5$ (Eq. 20).
4. With $\mathbf x_0 = \mathbf x - t\,\mathbf u_t(\mathbf x)$ and $\mathbf x_1 = \mathbf x + (1-t)\,\mathbf u_t(\mathbf x)$: if both are visible, $I_t(\mathbf x) = (1-t)I_0(\mathbf x_0) + t\,I_1(\mathbf x_1)$ (Eq. 21); otherwise sample only one image (see suspected misprints). The masks are first dilated by a small radius. Bilinear interpolation.

The paper calls it a starting point and a subject for further research.

# Evaluation at the time of writing (§5)

Snapshot: **December 2009**, 24 published methods (§5.1, p. 17). Four are the authors' own implementations, which seeded the evaluation: Horn-Schunck (1981), Lucas-Kanade (1981, listed as "Pyramid LK"), Combined Local-Global (Bruhn et al. 2005, "2D-CLG") and Black-Anandan (1996). The other 20 were submitted by their authors; 2 were published before 2007, 11 in 2008 and 7 in 2009. All 24 use two frames; 10 use colour.

## Structure of the tables (Fig. 7, pp. 17-18)

One page per measure (4) and statistic (8), 32 pages. Each page has eight sequences times three masks, 24 columns; methods are sorted by average rank over those columns. The paper states that it does not aim at an overall ranking and that the rank within a table is only a rough measure. Run times are as reported by authors on Urban, not normalised for language, CPU, cores or acceleration (Table 1, p. 19).

Baselines, average rank on the average-EE page (Fig. 7; 1 is best) and reported Urban run time (Table 1):

| Baseline | Average rank of 24 | Run time (s) |
|---|---|---|
| Black-Anandan | 15.0 | 328 |
| 2D-CLG | 17.4 | 844 |
| Horn-Schunck | 18.6 | 49 |
| Pyramid LK | 23.7 | 11.9 |

The best average rank on that page is 4.4 (Adaptive, Wedel et al. 2009).

## Progress since the 2007 version (Table 2, p. 19)

Average EE (px), *All* mask (the values equal the "all" columns of Fig. 7). "Best" is the best uploaded result per sequence in December 2009, not one method; 2D-CLG was the best overall method of the 2007 study, in both AE and EE.

| | Army | Mequon | Schefflera | Wooden | Grove | Urban | Yosemite | Teddy |
|---|---|---|---|---|---|---|---|---|
| Best | 0.09 | 0.18 | 0.24 | 0.18 | 0.74 | 0.39 | 0.08 | 0.50 |
| 2D-CLG | 0.28 | 0.67 | 1.12 | 1.07 | 1.23 | 1.54 | 0.10 | 1.38 |

The paper concludes: below 0.2 px on four sequences (Yosemite, Army, Mequon, Wooden); Grove, Teddy, Urban and Schefflera are harder, their common elements being large motions and strong discontinuities; Grove appears to cause the most problems; oversmoothing of discontinuities is common even among the best methods (DPOF, Lei and Yang 2009, a possible exception); complex nonrigid motion with illumination change, moving shadows and sensor noise does not appear to be as much of a problem (§5.1, p. 19).

## Angular against endpoint error (§5.2.1, p. 20; Figs. 9, 10)

- Average ranks over seven statistics (SD omitted) and three masks from AE and from EE are highly correlated, Pearson $r = 0.989$, with few reversals.
- Counter-example: Complementary OF (Zimmer et al. 2009) on Urban has average AE 4.64°, rank 6, and average EE 1.78 px, rank 20. It fails on the building at bottom left, which has very large motion, so AE down-weights that region.
- "we argue that the endpoint error (EE) should become the preferred measure of flow accuracy".

## Statistics, masks, sequences (§5.2.2-5.2.4, pp. 20-22)

- Avg, R$X$ and A$X$ rankings are highly correlated. Differences within one method are informative: DPOF improves sharply from R0.5 to R2.0 and from A50 to A95, which the paper reads as good at avoiding gross outliers and relatively weak at high accuracy.
- Mask rankings are highly correlated ($r$ between .937 and .985). Actual errors are much higher in *Disc* than in *All* and typically lowest in *Untext*. Motion boundaries are still the hardest task; methods that smooth strongly across them, such as Horn-Schunck with its L2 prior, rank worse in *Disc*. Textureless regions "seem to be no problem for today's methods, essentially all of which optimize a global energy".
- Rankings are less correlated across sequences than across statistics or masks. The four hidden-texture sequences appear the most correlated subset. Performance on one sequence can be a poor predictor for others.

## Interpolation results (§5.3-5.4, pp. 22-25)

- IE and NE rankings correlate with $r = 0.981$. NE generally gives more weight to textureless regions and less to discontinuities.
- R2.5 is the exception among IE statistics: it requires very accurate flow in textured regions.
- *Untext* rankings are noisier, with few such pixels in some sequences. IE is highest in *Disc*.
- Flow and interpolation rankings: $r = 0.763$ between EE and IE over the four common sequences (Mequon, Schefflera, Urban, Teddy), $r = 0.803$ between EE and NE (Fig. 12; see the contradiction noted below about which ranks these are). Interpolation penalises small flow errors in textured regions heavily and larger errors in untextured regions far less; interpolation performance "yields only limited information" about recovery of the true motion field.
- Example on Teddy (Fig. 13): DPOF is first in average EE (0.50 px) and 6th in IE (5.58 graylevels); CBF (Trobin et al. 2008) is 9th in EE (0.76 px) and first in IE (5.21 graylevels).

## Method components (Table 3, §5.5, pp. 25-27)

Table 3 marks for 18 of the methods which elements of the paper's taxonomy they use. The paper's observations (December 2009, no controlled ablation):

- Top methods use more refinements: spatial and anisotropic weighting, and robustness to illumination change by normalisation or features.
- L1 is very popular, mainly for the data term; a couple of top methods pair it with a more truncated robust penalty on the prior.
- Gradient-descent methods (other than those that first do discrete optimisation) are all at the bottom; variational methods appear throughout, which the paper notes is confounded with their energy functions. The dual-variable approach is competitive and may be faster.
- Discrete optimisation methods do not do particularly well; continuous refinement appears to be required for good average EE.
- Too few methods use learning or explicit occlusion reasoning to conclude. No obvious correlation between colour use and performance.

## Flow against stereo on Teddy (§5.6, p. 27)

Median of the five lowest scores in each class; *Disc* definitions differ slightly between the two evaluations.

| Score (% of pixels) | Flow | Stereo |
|---|---|---|
| R1.0, All | 9.9 | 6.5 |
| R1.0, Disc | 27.6 | 10.0 |
| R0.5, All | 16.6 | 13.8 |
| R0.5, Disc | 38.0 | 22.5 |

The paper concludes that flow methods run on a stereo pair cannot quite match stereo methods, particularly at depth discontinuities. Stated possible reasons: the epipolar restriction, and discrete label sets or piecewise planar models in stereo. The smaller gap at R0.5 may be because continuous flow methods achieve subpixel precision better.

## After the snapshot (§6, p. 28)

- As the paper went to press (June 2010), Sun et al. (2010) was the leading method.
- Correlation of performance across sequences is relatively low, which suggests that no single method yet performs strongly across data types.
- Large motion discontinuities and fast motion of complex fine structures appear to be more of a problem than nonrigid motion, complex illumination change and sensor noise.
- The authors believe synthetic data is probably the best way to collect such data, and recommend more challenging realistic synthetic data and sequences longer than eight frames. Future data should cover harder materials, illumination change, atmospheric effects and transparency.

# Subpixel accuracy: what the paper says

- A benchmark should have dense, subpixel-accurate ground truth (§1, p. 2).
- Hidden texture: order of 1/60 px (§3.1). Stereo: 0.25 px (§3.4). Synthetic: taken as exact (§3.1-3.2).
- EE thresholds and percentiles: R0.5, R1.0, R2.0, A50, A75, A95 (§4.2). R0.5 "reflect[s] subpixel accuracy" (§5.6).
- Lowest uploaded average EE values: 0.08 to 0.74 px depending on the sequence (Table 2, December 2009).

Not stated: any bias of estimators towards integer displacements, any accuracy per surface or texture, any confidence interval, and any conversion of a benchmark average into a measurement uncertainty.

# Taxonomy (§2, pp. 3-9)

Global energy $E = E_{Data} + \lambda E_{Prior}$ (Eq. 1).

- Data term: brightness constancy or its linearisation; correlation; L2, L1 ($\sqrt{E^2+\epsilon^2}$ form, Eq. 6) or other robust penalties; gradient constancy $\nabla I(x,y,t) = \nabla I(x+u,y+v,t+1)$ (Eq. 7), which assumes locally translational flow; illumination model $g\,I(x,y,t) = I(x+u,y+v,t+1) + b$ (Eq. 8); colour bands.
- Prior term: first-order smoothness (Eq. 9 with Eq. 5 is Horn-Schunck), robust penalties, weights depending on the image gradient (Eq. 10) or segments, anisotropic weights, higher-order, affine and rigidity priors.
- Optimisation: gradient descent, variational and other extremal approaches, dual-variable splitting (Eq. 18), discrete fusion or reparameterisation, coarse-to-fine, graduated non-convexity. For the step $-w\,\frac1T\,\partial E/\partial \mathbf f$ (Eq. 13), with $T$ a bound on the second derivatives and $0<w<2$, a value around $w \approx 1.95$ is generally used.

Coarse-to-fine (§2.3.4): pyramids by repeated blurring and downsampling; incremental warping keeps the update at a level small, under one pixel; a limitation of many coarse-to-fine methods is over-smoothing of fine structure and failure on small fast objects.

Not stated for any evaluated method, including the four baselines: pyramid factor, number of levels, warps, inner iterations, parameter values, or border handling.

# Assumptions

1. Dense two-frame or multi-frame flow with one vector per pixel; no transparency (§2). Hard.
2. Ground truth for real data is reliable only where forward-backward cross-checking succeeds (§3.1, §4.3). Hard: other pixels are not scored.
3. Rankings are aggregates of per-column ranks; a different combination of columns gives a different order (§5.1).

# Failure regime

Limits of the benchmark stated by the paper:

- Hidden-texture scenes are laboratory scenes without motion blur (§3.1).
- The new synthetic sequences have no motion blur either (§3.2). Among the new data, blur is described for the interpolation sequences, which have no ground-truth flow (§3.3.1).
- Highly specular and transparent materials, illumination change and atmospheric effects are left to future data (§6).
- Any such data set has a limited lifespan (§6).

# Numerical sensitivity

- AE depends on the constant 1.0 and on the size and direction of the true flow (§4.1).
- NE depends on $\epsilon$ and on the radius used for the gradient; the paper names both as reasons why its gain in correlation with EE over IE is marginal (§5.4).
- An error below the accuracy of the ground truth is not resolved. On Teddy (0.25 px) the smallest threshold, R0.5, is twice that accuracy; an A50 or average below 0.25 px there would not be meaningful (derived).

# Applicability

- Use when: defining AE, EE, IE, NE, R$X$, A$X$ or region masks; describing the Middlebury data and its accuracy; stating why EE is preferred to AE.
- Don't use when: quoting current rankings (the numbers are from December 2009), or numbers for the methods of other papers on a later version of the site.
- Compared against: Barron et al. (1994), Otte and Nagel (1994), McCane et al. (2001), Liu et al. (2008) as earlier data and evaluations (§2.6).

# Stated relations

The paper positions its data and measures against earlier evaluations, none of which has an Atlas page. Its statements about methods are benchmark results, not lineage.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| horn-schunck, lucas-kanade, black-anandan-robust-flow | "our implementations of Horn and Schunck 1981, Lucas-Kanade 1981, Combined Local-Global ... and Black and Anandan 1996" (§5.1) | none | high | baselines of a benchmark; no page for this paper |
| brox-warping-flow | listed as "Brox et al." in Figs. 7, 9 and Table 3 | none | high | submitted result |
| classic-nl-flow | "Sun et al. (2010), which as we go to press (June 2010) is now the leading algorithm" (§6) | none | high | dated statement |

# Connections

- Builds on: Barron et al. 1994 (evaluation methodology, AE statistics, Yosemite), [scharstein2002-taxonomy] (R$X$ statistics, region masks), Scharstein and Szeliski 2003 (Teddy), Szeliski 1999 (interpolation error), Baker et al. 2007 (preliminary version).
- Enables: not stated in the paper beyond the online evaluation.
- Evaluates among others: [horn1981-horn-schunck], [lucas1981-lucas-kanade], [black1996-robust], [brox2004-warping]. The TV-L1 entries ("TV-L1-improved", "F-TV-L1") are the methods of Wedel et al. (2008), not of Zach et al. (2007).

# Atlas update plan

No new page: this is a benchmark paper.

## UPDATE: optical-flow

Section: frontmatter and `# References`
- Add `baker2011-middlebury-flow` to `sources.references[]`; the page already lists the paper among its References and cites it in `sources.notes`.

Section: `# Mathematical Description` / Error measures
- AE and EE as in Eqs. 22-23; the paper's argument for EE with the Urban example (AE 4.64°, rank 6; EE 1.78 px, rank 20), and the correlation of the average ranks, $r = 0.989$.
- R$X$ and A$X$ definitions with the EE thresholds.

Section: `## Data sets`
- Middlebury: four data types, 12 training and 12 test sequences, eight scored for flow and eight for interpolation; hidden texture about 1/60 px, stereo 0.25 px; motion up to about 35 px (Urban).
- Yosemite: few discontinuities, results poorly correlated with other sequences.

Section: `## What the averages say about subpixel accuracy`
- Date any "best value" to December 2009 (Table 2).

Relations: none.

# Suspected misprints and contradictions

1. §5.4 and the Fig. 12 caption say the "Avg" columns of Fig. 12 are average ranks over all statistics except SD and correspond exactly to column (a) of Fig. 9 and columns (a), (b) of Fig. 11. The printed values do not: for Adaptive, Fig. 12 has EE 4.4, IE 12.5, NE 9.8, while Fig. 9(a) has EE 4.8 and Fig. 11(a), (b) have 10.1, 9.3. The EE and IE values equal the "Avg" statistic columns of Figs. 9(c) and 11(c) instead, for all 24 methods. For the six methods checked, the EE and IE "Avg4" columns equal the mean of the four sequence columns of Figs. 9(e) and 11(e), which also use the average only. The correlations $r = 0.763$ and $0.803$ belong to the printed columns (recomputed from the rounded ranks: 0.765 and 0.805), so they compare average errors, not all statistics. NE has no such column to compare with.
2. §3.3.2 step 4: "set $I_t(\mathbf x) = I_0(\mathbf x_0)$ if $O_1(\mathbf x_1) = 1$". By the definition in step 3, $O_1(\mathbf x_1) = 1$ means that $\mathbf x_1$ in $I_1$ is not visible in $I_0$, so a newly uncovered pixel would be sampled from the image that does not show it. The neighbouring words "only sample the non-occluded image" suggest that the two indices are exchanged. A 1D test with a block moving over a static background confirms it: with the rule as printed the covered and uncovered pixels take the block's colour, with the indices exchanged the intermediate frame is exact (derived; the authors' code was not checked).
3. Not a contradiction, but a change of meaning: §5.2.4 lists Wooden among the "non-rigid sequences", while §3.1 and Fig. 2 describe it as rigidly moving objects. In §5.2.4 the word is about the scene as a whole, set against the "largely rigid sequences" that suit a rigidity prior; several objects that move independently do not fit one.
4. §3.1 gives "up to 12 pixels" between test frames of the hidden-texture evaluation data; the same section and Fig. 2 give a maximum of about 10 px for the four test sequences.
5. §5.5 cites Sect. 2.4.1 for both fusion and reparameterisation methods; the latter is Sect. 2.4.2.
6. The Fig. 12 caption names the four-sequence columns "Avg4 IE and Avg NE"; the second is Avg4 NE, as in §5.4 and the figure.

# Not stated

- Thresholds for the *Disc* and *Untext* masks, and whether the $3\times3$ dilation acts on the textureless set or before an inversion.
- The gradient operator used in NE, and how the three colour gradients enter the denominator.
- Frame sizes of the interpolation sequences and of the cropped Teddy pair; the size of Yosemite; the largest motion of Teddy, Yosemite and the interpolation sequences.
- The number of training sequences of each type.
- An independent check of the accuracy figures of the ground truth.
- Handling of flow that leaves the image in the interpolation algorithm.

# Provenance

- Title page, Abstract, p. 1: edition, data types, October 2007 publication.
- §1, pp. 1-2: contributions, dense-flow requirement, public Yosemite ground truth.
- §2, pp. 3-9; Eqs. 1-18: definitions, flow convention, taxonomy, coarse-to-fine, earlier evaluations (§2.6).
- §3, pp. 9-15; Eqs. 19-21; Figs. 1-5: data, capture, accuracy, interpolation algorithm.
- §4, pp. 16-17; Eqs. 22-25; Fig. 6: measures, statistics, masks.
- §5, pp. 17-28; Tables 1-3; Figs. 7-13: evaluation and analysis. Correlation values are read from the printed tables in Figs. 9, 11 and 12.
- §6, p. 28: conclusions.
