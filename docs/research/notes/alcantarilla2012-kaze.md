---
paper_id: alcantarilla2012-kaze
title: "KAZE Features"
authors: ["P. F. Alcantarilla", "A. Bartoli", "A. J. Davison"]
year: 2012
url: https://www.doc.ic.ac.uk/~ajd/Publications/alcantarilla_etal_eccv2012.pdf
created: 2027-01-01
relevant_atlas_pages: [scale-space, sift, surf, image-gradient, image-pyramid, non-maximum-suppression, feature-descriptors, feature-matching]
---

Cache edition note: the cached PDF is the 14-page published layout of ECCV 2012, Part VI, LNCS 7577, pp. 214-227. Page numbers below are the printed ones (PDF page 1 is p. 214). The paper has no appendix. Bracketed numbers such as [9] are the paper's own reference numbers.

# Setting

Detection and description of multi-scale 2-D keypoints for matching two images (§1). Grey-scale images; the figures and the noise data set use the range 0-255 (Fig. 1; §5). The scale space is built by nonlinear diffusion instead of Gaussian smoothing, so that noise is smoothed while object boundaries are kept (abstract, §1). Output: keypoints with sub-pixel position, scale and dominant orientation, and a unit 64-vector per keypoint (§4). KAZE is a Japanese word for wind; the name is a tribute to Iijima [15] and an analogy with nonlinear processes (§1, p. 215).

# Core idea

The image is evolved by a variable-conductance diffusion whose conductivity is small where the gradient of the smoothed image is large. A list of evolution times, taken from a SIFT-like set of scales, is stepped through with a semi-implicit scheme (AOS in the paper's naming) at full image resolution. Keypoints are maxima of a scale-normalised Hessian determinant over position and level; orientation is found as in SURF, and the descriptor is M-SURF computed from derivatives of the diffused images (§3, §4).

# Claimed contributions

The paper has no numbered list; these are its own statements.

- C1: "a novel multiscale 2D feature detection and description algorithm in nonlinear scale spaces" built with AOS techniques and variable conductance diffusion (abstract).
- C2: "to the best of our knowledge, this paper is the first one that exploits nonlinear diffusion filtering in the context of multiscale feature detection and description using efficient schemes" (§1, p. 215).
- C3: a new noise data set, Iguazu (§5, pp. 221-222).
- C4 (authors' claim about results): "a step forward in performance both in detection and description against previous state-of-the-art methods" at a cost above SURF and comparable to SIFT (abstract).

# Nonlinear diffusion (§3)

## Equation

Variable-conductance diffusion of the luminance $L$, with $t$ the scale parameter (Eq. 1):

$$
\frac{\partial L}{\partial t} = \operatorname{div}\big(c(x,y,t)\cdot\nabla L\big)
$$

The paper states that $c$ may be a scalar or a tensor and uses the scalar, gradient-magnitude case (§3). After Perona and Malik [7] (Eq. 2):

$$
c(x,y,t) = g\big(|\nabla L_{\sigma}(x,y,t)|\big)
$$

where $\nabla L_\sigma$ is the gradient of a Gaussian-smoothed version of $L$.

## Conductivity functions (Eqs. 3, 4)

$$
g_1 = \exp\!\left(-\frac{|\nabla L_\sigma|^2}{k^2}\right),\qquad
g_2 = \frac{1}{1+\dfrac{|\nabla L_\sigma|^2}{k^2}}
$$

$$
g_3 = \begin{cases} 1, & |\nabla L_\sigma|^2 = 0\\[4pt] 1-\exp\!\left(-\dfrac{3.315}{(|\nabla L_\sigma|/k)^{8}}\right), & |\nabla L_\sigma|^2 > 0\end{cases}
$$

- $g_1$ and $g_2$ are Perona and Malik's; $g_1$ "promotes high-contrast edges", $g_2$ "wide regions over smaller ones" (§3.1, p. 217).
- $g_3$ is Weickert's [11]: rapidly decreasing diffusivity, smoothing on both sides of an edge much stronger than across it.

Derived: at $|\nabla L_\sigma| = k$ the three values are $e^{-1} = 0.368$, $0.5$ and $0.964$. The constant 3.315 satisfies $e^{C} = 1+8C$, which puts the maximum of the flux $s\,g_3(s)$ at $s = k$.

## Contrast parameter $k$

$k$ can be fixed by hand or estimated. The paper takes "an empirical value for $k$ as the 70% percentile of the gradient histogram of a smoothed version of the original image" and says this works well in general in its experiments, though a more detailed analysis may help some images (§3.1, p. 218). In the algorithm, the image is first convolved with a Gaussian of standard deviation $\sigma_0$; $k$ is computed once from that base image (§4.1, p. 219). Fig. 1 shows $g_1$ for $k$ = 5.10, 12.75, 38.25 and 89.25.

# Nonlinear scale space (§4.1)

## Levels and evolution times

$O$ octaves and $S$ sub-levels, all at the original resolution, with no down-sampling between octaves (p. 219). Eq. 7:

$$
\sigma_i(o,s) = \sigma_0\,2^{\,o+s/S},\quad o\in[0\ldots O-1],\; s\in[0\ldots S-1],\; i\in[0\ldots N]
$$

with $\sigma_0$ the base scale and $N$ "the total number of filtered images". Scales in pixels become evolution times through the Gaussian equivalence $t=\sigma^2/2$ (Eq. 8):

$$
t_i = \tfrac12\sigma_i^2,\quad i = \{0\ldots N\}
$$

The mapping only provides the times: a nonlinearly filtered image at $t_i$ does not equal the Gaussian convolution with $\sigma_i$. With $g \equiv 1$ the framework gives the equations of the Gaussian scale space (p. 219). The authors add that the conductivity tends to a constant for most pixels as the evolution proceeds, except at strong edges.

The experiments use $O = 4$ and $S = 3$ (§5, p. 222). The text gives no value of $\sigma_0$. **Derived from Fig. 2:** the times printed there, 5.12, 20.48, 81.92, 130.04 and 206.42, equal $t=\sigma^2/2$ of Eq. 7 with $\sigma_0 = 1.6$, $S = 3$ at $(o,s)$ = (1,0), (2,0), (3,0), (3,1), (3,2) (the last to 0.01). Then for the 12 levels:

| $i$ | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| $\sigma_i$ | 1.60 | 2.02 | 2.54 | 3.20 | 4.03 | 5.08 | 6.40 | 8.06 | 10.16 | 12.80 | 16.13 | 20.32 |
| $t_i$ | 1.28 | 2.03 | 3.23 | 5.12 | 8.13 | 12.90 | 20.48 | 32.51 | 51.61 | 81.92 | 130.04 | 206.43 |

Steps $t_{i+1}-t_i$ run from 0.75 to 76.4.

## The scheme (§3.2, §4.1)

Semi-implicit ("linear-implicit") discretisation, in the notation of [9] (Eq. 5), and its solution (Eq. 6):

$$
\frac{L^{i+1}-L^{i}}{\tau} = \sum_{l=1}^{m} A_l(L^{i})\,L^{i+1},\qquad
L^{i+1} = \Big(I-\tau\sum_{l=1}^{m}A_l(L^{i})\Big)^{-1}L^{i}
$$

$A_l$ "is a matrix that encodes the image conductivities for each dimension". The paper calls the scheme absolutely stable for any step size, and says it creates a discrete nonlinear diffusion scale space for arbitrarily large time steps. It says the system matrix is tridiagonal and diagonally dominant and is solved by the Thomas algorithm (p. 218).

The scale space is then built level by level (Eq. 9), one solve per level:

$$
L^{i+1} = \Big(I-(t_{i+1}-t_i)\cdot\sum_{l=1}^{m}A_l(L^{i})\Big)^{-1}L^{i}
$$

§5.4 says that AOS "split[s] the whole diffusion filtering in a sequence of 1D separable processes" and that the implementation parallelises over the image dimensions (pp. 225-226).

**Derived:** with $m = 2$, the matrix of Eqs. 6 and 9 as printed has five non-zero diagonals, not three; it is tridiagonal only for $m=1$. The additive operator splitting that the name refers to replaces the inverse of the sum by a mean of one-dimensional inverses,

$$
L^{i+1} = \frac1m\sum_{l=1}^{m}\big(I - m\tau A_l(L^{i})\big)^{-1}L^{i},
$$

each of which is tridiagonal. The paper does not print this formula.

**Derivation and choice of form.** For small $\tau$, $(I-m\tau A_l)^{-1} = I + m\tau A_l + O(\tau^2)$, so the mean is $I + \tau\sum_l A_l + O(\tau^2)$, the same first-order expansion as the inverse in Eq. 6. The factor $m$ inside the inverse is needed: with $\tau$ in its place the mean expands to $I + (\tau/m)\sum_l A_l$ and the image evolves at half speed in 2-D. The two forms are different first-order schemes for the same equation, not two ways to write one step. The authors' released code computes the mean: it averages a row solve and a column solve whose off-diagonal entries are $-\tau(g_p+g_q)$, which is $-m\tau\,(g_p+g_q)/2$ with $m=2$ (see Repository facts). A page should therefore give the mean of one-dimensional inverses as the scheme of KAZE, with $\tau = t_{i+1}-t_i$, and say that the paper prints the unsplit system.

**Why both are stable.** With $g \ge 0$ each of $I-\tau\sum_l A_l$ and $I-m\tau A_l$ is symmetric and strictly diagonally dominant, with unit row sums and non-positive off-diagonal entries. Its inverse then has non-negative entries and unit row and column sums. Every output pixel is a weighted mean of input pixels, so the range never grows, and the mean grey value is kept, for any $\tau > 0$.

## Check of one step (derived; this note's own run, not a result of the paper)

Both forms were run in double precision on grid spacing 1. The paper does not define $A_l$, so the run used: off-diagonal entry $(g_p+g_q)/2$ between neighbours $p, q$ along axis $l$, diagonal minus the row sum of those entries, no flux across the border.

- **1-D** (Eq. 9 with $m=1$, 32 samples, 200 random signals and random $g$ per step size, $\tau$ = 0.25, 5, 76, $10^3$, $10^6$): mean preserved to rounding (largest drift $4\cdot10^{-9}$ at $10^6$), no value outside the input range, no signal with more local extrema after the step.
- **2-D** (16 × 16 step edge 60/200 with noise; gradient from a $\sigma=1$ smoothed copy, $k$ at the 70 % percentile; $g_1,g_2,g_3$; $\tau$ = 0.25, 5, 76.4, $10^3$, $10^6$), both forms: mean preserved to rounding; output always inside the input range; no blow-up at any step size.
- **Extrema in 2-D:** the maximum-minimum principle held in every run, but the number of interior local extrema can still increase. On smoothed random 10 × 10 images with random $g$, 1-12 % of trials for Eq. 9 and 15-49 % for the splitting had more interior extrema after one step ($\tau$ = 0.5, 5, 50). What holds in 2-D is the maximum-minimum principle (no value outside the input range), not "no new local extrema"; the latter was never violated in the 1-D runs. The paper itself claims neither: it says that the scheme is absolutely stable and "creates a discrete nonlinear diffusion scale-space for arbitrarily large time steps" (§3.2).
- **Large steps differ between the forms.** With $g_2$ and $\tau = 10^6$, Eq. 9 returns the constant mean image (standard deviation 0.04), while the splitting does not (34.9): it averages a solution constant along rows with one constant along columns.
- **Accuracy:** against an explicit small-step reference with $g$ frozen, for $g_2$ at $\tau = 76.4$ (the last KAZE step) the rms error was 1.9 grey levels for Eq. 9 and 5.9 for the splitting, for a change of 15.8 rms. Stability says nothing about this error.
- **Constant conductivity.** With $g\equiv1$ and one step per KAZE level, starting from a Gaussian of 1.6 px, both forms give the variance $\sigma_i^2$ of the target Gaussian, but not its shape. The largest difference from the Gaussian, relative to its peak, is 0.18 at level 1 and 0.68 at level 9 for the splitting, 0.12 and 0.25 for Eq. 9, and the result of the splitting is not isotropic. The Gaussian scale space is the $g\equiv1$ case of Eq. 1, and only approximately of the discrete scheme.
- **Cost.** Each one-dimensional system is solved in time linear in the number of pixels (Thomas algorithm), so a step of the splitting is linear in the image size. The system of Eq. 9 couples both axes; in this note's run a general sparse direct solver took about 30 times as long as the splitting on 256 × 256 pixels and about 65 times on 512 × 512. The factor depends on the solver.
- **Explicit scheme** (for contrast): one step of $\tau = 0.25$ stayed in range; $\tau = 0.75$ and $5$ gave negative grey values. All KAZE steps exceed 0.25.

# Feature detection (§4.2)

Scale-normalised determinant of the Hessian at the scales $\sigma_i$ (Eq. 10), normalised because derivative amplitudes decrease with scale [5]:

$$
L_{Hessian} = \sigma^2\big(L_{xx}L_{yy} - L_{xy}^2\big)
$$

- Maxima are searched in position and scale, in all levels except $i=0$ and $i=N$.
- Each extremum is searched over a rectangular window of size $\sigma_i\times\sigma_i$ on the current level $i$ and the levels $i+1$ and $i-1$. A $3\times3$ pixel window is checked first to discard non-maxima quickly.
- The position is refined to sub-pixel accuracy by the method of Brown and Lowe [20] (p. 220).
- Derivatives: $3\times3$ Scharr filters with derivative step $\sigma_i$; second derivatives by applying Scharr filters consecutively. The authors state that these approximate rotation invariance significantly better than Sobel or central differences [21]. The derivatives are re-used by the descriptor (p. 221).

Derived: with $i = 0\ldots11$ the searched levels are 1-10, $\sigma$ = 2.02 to 16.13.

# Orientation and descriptor (§4.3, p. 221)

## Dominant orientation

Similar to SURF: samples in a circle of radius $6\sigma_i$ with step $\sigma_i$; $L_x$, $L_y$ at the samples weighted by a Gaussian centred on the keypoint; the responses are points in a vector space, summed inside a sliding circle segment of angle $\pi/3$; the longest sum gives the orientation.

## M-SURF descriptor

The M-SURF descriptor of Agrawal et al. [19], adapted to the nonlinear scale space:

1. First derivatives $L_x, L_y$ of size $\sigma_i$ over a $24\sigma_i\times24\sigma_i$ grid.
2. $4\times4$ subregions of size $9\sigma_i\times9\sigma_i$ "with an overlap of $2\sigma_i$".
3. Within a subregion the responses are weighted by a Gaussian $\sigma_1 = 2.5\sigma_i$ centred on the subregion and summed into

$$
d_v = \Big(\sum L_x,\;\sum L_y,\;\sum |L_x|,\;\sum |L_y|\Big)
$$

4. Each subregion vector is weighted by a Gaussian $\sigma_2 = 1.5\sigma_i$ "defined over a mask of $4\times4$" centred on the keypoint.
5. With orientation, the sample grid is rotated by the dominant orientation and the derivatives are computed according to it.
6. The 64-vector is normalised to unit length, for contrast invariance.

# Repository facts (not statements of the paper)

The project page named in §5.4 is online (checked 2027-01-01) and links to `github.com/pablofdezalc/kaze`, the first author's repository: BSD 3-clause, not a fork, head commit `93f358f5807d1f7eb32a871918aa424babc898b5` (2016-01-09, version 1.8.0). It is newer than the paper, and its defaults differ.

- **Scheme.** The repository has the AOS step described above, but its default is Fast Explicit Diffusion (`use_fed = true`), for which its README points to papers of 2013 (BMVC) and 2010 (DAGM). The timings of Table 1 are for AOS.
- **Levels.** $\sigma_0 = 1.6$, 4 octaves, and 4 sub-levels (3 in the paper); $\sigma_i = \sigma_0 2^{o+s/S}$, $t_i = \sigma_i^2/2$, $O\cdot S$ levels numbered $0\ldots OS-1$. The search runs over all but the first and the last.
- **Conductivity.** $g_2$ is the default. The gradient behind it is taken on a copy of the previous level smoothed with a Gaussian of 1 px. $k$ is the 70 % percentile over a 300-bin histogram of non-zero gradient magnitudes of the input image smoothed with 1 px, not with $\sigma_0$ as §4.1 says.
- **Response.** The Scharr derivatives are divided by twice the step, so they are true derivatives, and the determinant is multiplied by $\sigma_i^4$ with $\sigma_i$ rounded to an integer. For $i \ge 1$ they are taken on the copy of level $i-1$ smoothed with 1 px that also gives the conductivity, not on $L^i$.
- **Search.** A response threshold, 3 × 3 windows on the three levels, then removal of the weaker of two points closer than $\sigma_i$ on the same or a neighbouring level. The sub-pixel step solves for position and scale together and drops a point whose offset exceeds 1.
- **Orientation.** 109 samples with $i^2+j^2<36$, Gaussian weight $2.5\sigma_i$, sector moved in steps of 0.15 rad.
- **Descriptor.** 24 × 24 samples at spacing $\sigma_i$; subregions of 9 × 9 samples whose starts are 5 samples apart, so neighbours share 4; $\sigma_2 = 1.5$ in units of subregions, with subregion centres at ±0.5 and ±1.5.

# Parameters

| symbol | value | where |
|---|---|---|
| $O$, $S$ | 4, 3 | §5 |
| $\sigma_0$ | not in the text; 1.6 derived from Fig. 2, and 1.6 in the authors' code | §4.1 |
| $k$ | 70 % percentile of the gradient histogram | §3.1 |
| $g_3$ constant | 3.315 (exponent 8) | Eq. 4 |
| time step | $t_{i+1}-t_i$, one solve per level | Eq. 9 |
| search window | $\sigma_i\times\sigma_i$ on $i-1, i, i+1$ | §4.2 |
| orientation | radius $6\sigma_i$, step $\sigma_i$, sector $\pi/3$ | §4.3 |
| descriptor grid | $24\sigma_i$, $4\times4$ of $9\sigma_i$ | §4.3 |
| weights | $\sigma_1 = 2.5\sigma_i$, $\sigma_2 = 1.5\sigma_i$ as printed | §4.3 |
| descriptor length | 64 | §4.3 |
| correspondence | overlap error below 50 % | §5.1 |

# Reported results (§5)

## Data, methods, criteria

- Sequences of Mikolajczyk et al. [13, 14], generally 6 images each, with ground-truth homographies to image 1. Shown: Bikes and Trees (blur), Boat (zoom and rotation), Graffiti (viewpoint), UBC (JPEG).
- Iguazu (new): 6 images; random Gaussian noise added to images 2-6, written as $\pm\mathcal N(0, v)$ with $v$ = 2.55, 12.75, 15.00, 51.00, 102 and called variances, on the 0-255 range (p. 222).
- Compared: SURF (original closed-source library), SIFT (Vedaldi's VLFeat [22]), and "STAR" (OpenCV's CenSurE detector with an M-SURF descriptor and orientation as in [19]; the authors call it an approximation of CenSurE plus M-SURF).
- $O=4$ for all methods, $S=3$ for SIFT and KAZE; thresholds set to give approximately the same number of features per image (values not given).
- Repeatability [13]: corresponding keypoints over the smaller number of keypoints visible in both images. The paper writes the overlap error as $\epsilon_s = 1 - (A \cap H^tBH)/(A\cup H^tBH)$; a correspondence needs $\epsilon_s < 50\,\%$.
- Descriptor criterion [14] (Eq. 11): recall = correct matches / correspondences; 1 − precision = false matches / all matches; correctness by overlap error. Matching: nearest neighbour.
- Upright descriptors (no orientation) for all methods on Bikes, Iguazu, Trees and UBC.

## Repeatability (Fig. 4; approximate, read from the bars)

| sequence, image | SURF | SIFT | STAR | KAZE $g_1$ / $g_2$ / $g_3$ |
|---|---|---|---|---|
| Bikes 6 | 70 | 30 | 40 | 88 / 93 / 88 |
| Boat 4 | 31 | 29 | 33 | 41 / 41 / 41 |
| Graffiti 2 | 52 | 49 | 56 | 63 / 63 / 65 |
| Graffiti 4 | 31 | 27 | 34 | 37 / 37 / 37 |
| Graffiti 5 | 9 | 7 | 9 | 11 / 10 / 11 |
| Iguazu 6 | 48 | 21 | 37 | 58 / 60 / 58 |
| Trees 5 | 67 | 32 | 57 | 77 / 83 / 77 |
| UBC 6 | 58 | 53 | 58 | 75 / 78 / 76 |

Values in %. Graffiti image 6 has no bars. Authors' statements (pp. 222-223): KAZE repeatability outperforms the others "by a large margin for all the analyzed sequences"; on Iguazu it is for some images 20 % higher than SURF and STAR and 40 % higher than SIFT, which they explain by smoothing noise while keeping boundaries; $g_2$ is slightly more repeatable than $g_1$ and $g_3$, which they explain by its preference for wide regions, suited to blob-like determinant-of-Hessian features, while $g_1$ and $g_3$ promote high-contrast edges that "may be more suitable for corner detection".

## Precision-recall (Fig. 5, nearest neighbour)

Found correspondences as printed in the legends:

| pair | SURF | SIFT | STAR | KAZE $g_1$ / $g_2$ / $g_3$ |
|---|---|---|---|---|
| Bikes 1-6 | 711 | 314 | 486 | 754 / 838 / 769 |
| Boat 1-4 | 388 | 372 | 563 | 588 / 684 / 699 |
| Graffiti 1-2 | 666 | 646 | 1218 | 1315 / 1343 / 1341 |
| Iguazu 1-6 | 726 | 347 | 606 | 933 / 976 / 925 |
| Trees 1-5 | 763 | 330 | 704 | 939 / 894 / 912 |
| UBC 1-6 | 846 | 753 | 784 | 1230 / 1143 / 1125 |

SURF, STAR and KAZE descriptors have 64 elements, SIFT 128.

Highest recall reached on each curve (read, approximate):

| pair | SURF | SIFT | STAR | KAZE |
|---|---|---|---|---|
| Bikes 1-6 | 0.78 | 0.80 | 0.89 | 0.98-0.99 |
| Boat 1-4 | 0.74 | 0.68 | 0.71 | 0.72-0.74 |
| Graffiti 1-2 | 0.81 | 0.87 | 0.80 | 0.82-0.86 |
| Iguazu 1-6 | 0.57 | 0.52 | 0.44 | 0.87-0.88 |
| Trees 1-5 | 0.62 | 0.56 | 0.70 | 0.86-0.88 |
| UBC 1-6 | 0.88 | 0.65 | 0.85 | 0.97-0.98 |

- On Boat, SURF is above the KAZE curves over most of the range (read).
- Authors' summary (p. 223): KAZE is superior, partly through better detector repeatability; on Boat and Graffiti SURF and SIFT are comparable, but KAZE finds about twice as many correspondences as these two (by the legends 1.5-1.9 times on Boat and 2.0 on Graffiti; against STAR only 1.0-1.2 and 1.1); on the other pairs KAZE recall is sometimes 40 % higher than SURF, SIFT and STAR for the same number of detected keypoints.
- Derived: recall is relative to each method's own correspondences, so equal recall with more correspondences means more correct matches.

## Deformable surface matching (§5.3, Fig. 6)

Frames 262 and 315 of the *paper* data set [24]. Matches by nearest-neighbour distance ratio (NNDR, after [16]), outliers removed by the method of Pizarro and Bartoli [23]; number of inliers plotted against the ratio, 0.5 to 1.0. Read from Fig. 6(c) at ratio 0.8: KAZE $g_2$ about 405, $g_1$ 378, $g_3$ 365, STAR 308, SURF 285, SIFT 215. The authors conclude that KAZE gives more inliers than the other methods. The number of detected features and an independent check of the inliers are not given.

## Timing (§5.4, Table 1)

Core 2 Duo 2.4 GHz laptop; KAZE in C++ on OpenCV data structures, with $g_2$, AOS parallelised over the image dimensions; times cover detection, orientation and description. Seconds:

| | UBC 1 | Trees 6 |
|---|---|---|
| KAZE nonlinear scale space | 1.14 | 1.53 |
| KAZE detection | 0.68 | 0.93 |
| KAZE description | 0.38 | 0.20 |
| KAZE total | 2.20 | 2.66 |
| SURF | 0.89 | 0.63 |
| SIFT | 2.66 | 2.77 |
| STAR | 0.25 | 0.32 |
| resolution | 800 × 640 | 1000 × 700 |
| keypoints | 1463 | 765 |

Derived: KAZE takes 2.5 and 4.2 times the SURF time, 0.83 and 0.96 times the SIFT time. The authors call the scale space the most expensive step. Code and Iguazu: `www.robesafe.com/personal/pablo.alcantarilla/kaze.html` (§5.4).

# Assumptions

1. Boundaries worth keeping have a smoothed gradient large relative to $k$, noise and fine texture a small one (§3.1). Soft: the paper notes that some images may need another $k$.
2. Keypoints are blob-like maxima of the determinant of the Hessian (§4.2, §5.1).
3. One $k$ per image, taken from the base image, serves all levels (§4.1). Soft.
4. The semi-implicit step is accurate enough at the step sizes used; only stability is argued (§3.2). Soft.

# Failure regime

- Large viewpoint or scale change: repeatability of all methods falls; on Graffiti image 5 every method is near 10 % and KAZE's margin is about 1-2 points (Fig. 4, read).
- On Boat the descriptor curve of SURF is above KAZE's (Fig. 5, read).
- Cost: 2.5 to 4.2 times SURF (derived from Table 1); all levels are kept at full resolution (§4.1).
- The paper reports no failure analysis.

# Numerical sensitivity

- The scheme is stable for any step, in both forms (§3.2 and the derivation above); stability does not bound the error of one large step (derived check above).
- Which of Eq. 9 and the additive splitting is implemented changes the result at large steps (derived check above).
- $g_3$ has an eighth power of $|\nabla L_\sigma|/k$; for small ratios the argument of the exponential is very large and $g_3$ equals 1 to machine precision (derived).
- The scale factor of Eq. 10 interacts with the unstated normalisation of the Scharr filters; see item 3 of the misprints.

# Applicability

- Use when: matching under blur, noise or JPEG compression, where the authors report the largest gains, and a cost near that of SIFT is acceptable (§5).
- Don't use when: the time budget is that of SURF or CenSurE (Table 1).
- Compared against: SURF, SIFT, CenSurE (as STAR + M-SURF).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| sift | "We take a similar approach as done in SIFT, discretizing the scale space in logarithmic steps" (§4.1); "a step forward in performance ... against previous state-of-the-art methods such as SURF, SIFT or CenSurE" (§6) | compared_with | high | Level layout follows SIFT, without down-sampling. |
| surf | "Similar to SURF, we find the dominant orientation" (§4.3); "computationally more expensive than SURF or STAR" (§5.4); compared throughout §5 | compared_with | high | Descriptor is M-SURF, a SURF variant from [19]; the measured comparison is the stronger link, so compared_with is preferred to feeds_into. |
| scale-space | Gaussian blurring "does not respect the natural boundaries of objects" (abstract, §1, §2) | none (shared concept) | high | A concept: list it as a prerequisite. Nonlinear alternative to the linear scale space; setting $g=1$ recovers the equations of the Gaussian one (§4.1). |
| Perona and Malik [7] (not registered) | "Nonlinear diffusion filtering was introduced in the computer vision literature in [7]" (§3.1) | none (no id) | high | Source of $g_1$, $g_2$. |
| Weickert et al. [9]; Weickert [11] (not registered) | AOS schemes from [9]; $g_3$ from [11] (§1, §3.1) | none (no id) | high | Numerical scheme. |
| Agrawal et al., CenSurE [19] (not registered) | "We use the M-SURF descriptor adapted to our nonlinear scale space framework" (§4.3); also a baseline (§5) | none (no id) | high | |

# Connections

- Builds on: lowe2004-sift, bay2006-surf (orientation, through M-SURF the descriptor); nonlinear diffusion of Perona-Malik and Weickert, AOS of Weickert et al., M-SURF of Agrawal et al. (not registered).
- Enables: the authors name coherence-enhancing diffusion, faster diffusion, GPU implementation, object recognition and deformable reconstruction as future work (§6).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. **Eqs. 6 and 9 are not an additive splitting.** They print the inverse of $I-\tau\sum_l A_l$, while §3.2 calls the system matrix tridiagonal and §5.4 describes a sequence of 1-D separable processes. Both descriptions fit the mean of 1-D inverses with step $m\tau$, not the printed formula (derived; the authors' released code computes that mean).
2. **Descriptor overlap.** Four subregions of $9\sigma_i$ with an overlap of $2\sigma_i$ span $30\sigma_i$, not $24\sigma_i$. A span of $24\sigma_i$ follows from centres $5\sigma_i$ apart (neighbours overlap by $4\sigma_i$, each reaching $2\sigma_i$ beyond a $5\sigma_i$ cell) (derived; this is the layout of the released code).
3. **Scale normalisation.** Eq. 10 multiplies the determinant by $\sigma^2$. The determinant is a product of two second derivatives, so $\gamma = 1$ scale normalisation needs $\sigma^4$. Derived, for exact derivatives and linear diffusion: on a Gaussian blob of standard deviation $s$, $\sigma^2\det H$ peaks at $\sigma = s/\sqrt3$ and $\sigma^4\det H$ at $\sigma = s$. The paper does not say whether the Scharr responses of step $\sigma_i$ are divided by the step. The released code divides them and multiplies the determinant by $\sigma_i^4$. If each second derivative carries its own factor $\sigma^2$, the response is $\sigma^4\det H$; Eq. 10 as printed is short of a factor $\sigma^2$ for true derivatives.
4. **Weight $\sigma_2$.** Taken literally, $1.5\sigma_i$ pixels over subregions about $5\sigma_i$ apart gives the corner subregions about $10^{-10}$ of the weight of the central ones (derived, centres at $\pm2.5\sigma_i$ and $\pm7.5\sigma_i$). The value is in units of subregions, which the released code confirms; the corner weight is then 0.41 of the central one.
5. **Level count.** Eq. 7 gives $O\cdot S$ pairs $(o,s)$, but $i\in[0\ldots N]$ has $N+1$ values while $N$ is "the total number of filtered images".
6. **Iguazu noise.** The values are called variances. In the Fig. 3 thumbnails, flat blocks of image 6 have a standard deviation of about 20 grey levels against 6 in image 1, and image 5 about 19 (this note's measurement on the embedded, down-sized strip); variances of 102 and 51 mean standard deviations of 10 and 7 before down-sizing. The project page calls the noise one "of increasing standard deviation". On the released full-size images (900 × 675) the difference to image 1 has a standard deviation of 26, 35, 47, 62 and 77 grey levels for images 2-6, after clipping to 0-255. Neither reading of the printed numbers gives these values, so the noise levels should not be quoted. Separately, 2.55, 12.75, 51 and 102 are 1, 5, 20 and 40 % of 255, while 15.00 for image 4 breaks the pattern (25.5 would be 10 %).
7. §5.1 claims a large margin "for all the analyzed sequences"; on Graffiti images 3-5 the margin over the best other method is a few points (Fig. 4, read).
8. §5.1 describes the overlap error as "the ratio of the intersection and union" while the formula is one minus that ratio.
9. §5.4 and §6 call the extra cost "slight" and "moderate"; against SURF it is 2.5 to 4.2 times (Table 1).
10. Fig. 5 labels the axis "recall %" with values 0 to 1.
11. Reference [7] prints Perona and Malik in vol. 12, pp. 1651-1686; from background knowledge the article is on pp. 629-639.

# Not stated

The released code answers several of these points (see Repository facts); they remain absent from the paper.

- $\sigma_0$ in the text.
- The standard deviation of the Gaussian behind $\nabla L_\sigma$ in the conductivity, the gradient operator there, and the number of histogram bins for $k$.
- Definition of $A_l$: averaging of conductivities between neighbours, border condition, grid spacing; whether $g$ is recomputed inside a step.
- Which of $g_1, g_2, g_3$ is the default (timing uses $g_2$).
- Detector response threshold; maxima only or also other extrema of the signed response beyond the word "maxima".
- Integer rounding of the derivative step $\sigma_i$ and of the search window; normalisation of the Scharr filters.
- Details of the sub-pixel step and whether scale is also refined ([20] is cited for "the position").
- Width of the Gaussian weight in the orientation step and the angular step of the sliding sector.
- Number of samples per subregion, interpolation of derivatives at rotated positions.
- Descriptor distance measure, feature counts per image other than in Table 1, and thresholds.
- Memory use; thread counts of the compared implementations.
- An ablation separating nonlinear diffusion from the other differences to SURF and SIFT (detector, derivative filters, full resolution, descriptor).

# Atlas update plan

No KAZE page exists. This paper warrants an algorithm page: detection and description in a nonlinear scale space is described on no current page. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: kaze
Type: algorithm
Category: features (same family as `sift` and `surf`)
Primary source: this paper
- Goal: scale- and rotation-invariant keypoints from a scale space that keeps object boundaries.
- Algorithm: Eqs. 1-4 and $k$; times from Eqs. 7, 8; the diffusion step, written as the mean of one-dimensional inverses with step $m\tau$, stating that the paper prints the unsplit system and that the released code computes the mean; Hessian response, search; orientation; M-SURF.
- Implementation: tridiagonal solves along rows and columns; state the choice of $A_l$ and of boundary handling as the implementer's.
- Remarks: stable is not accurate at large steps; cost against SURF and SIFT with hardware; the response as $\sigma^4\det H$ for true derivatives, with the printed $\sigma^2$ named; the descriptor grid as $24\sigma_i$ with $9\sigma_i$ subregions centred $5\sigma_i$ apart.
- References: this paper; `lowe2004-sift`; `bay2006-surf`.
- Relations (proposed, to confirm): compared with SIFT and SURF.

## UPDATE: scale-space
Section: after "Heat equation connection"
- One short paragraph: nonlinear (gradient-dependent conductivity) diffusion as the alternative to the heat equation, with KAZE as the feature-detection example (Eqs. 1-4, §4.1); with a constant conductivity it reduces to the Gaussian scale space.

## UPDATE: sift
Section: Remarks (or relations only)
- No prose edit required; the comparison belongs on the newer page's relations.

## UPDATE: surf
Section: none required
- The same.

# Provenance

- Motivation, claims, name: abstract and §1, pp. 214-216. Related work, M-SURF: §2, p. 216.
- Eq. 1: §3, p. 217. Eqs. 2-4: §3.1, p. 217; $k$, Fig. 1: p. 218.
- Eqs. 5, 6, stability, Thomas algorithm: §3.2, p. 218.
- Eqs. 7, 8, base image: §4.1, p. 219. Eq. 9, Fig. 2: p. 220.
- Eq. 10, search: §4.2, p. 220; Scharr filters: p. 221.
- Orientation, descriptor: §4.3, p. 221.
- Data, methods, settings: §5, pp. 221-222; Fig. 3, p. 222.
- Repeatability: §5.1, pp. 222-223; Fig. 4, p. 223.
- Eq. 11, precision-recall: §5.2, p. 223; Fig. 5, p. 224.
- Deformable surfaces: §5.3, p. 224; Fig. 6, p. 225. Timing: §5.4, pp. 225-226; Table 1, p. 225.
- Conclusions: §6, p. 226. References: pp. 226-227.
