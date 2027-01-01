---
paper_id: sun2010-secrets
title: "Secrets of Optical Flow Estimation and Their Principles"
authors: ["D. Sun", "S. Roth", "M. J. Black"]
year: 2010
url: https://cs.brown.edu/~dqsun/pubs/cvpr_2010_flow.pdf
created: 2027-01-01
relevant_atlas_pages: [optical-flow, horn-schunck, black-anandan-robust-flow, image-pyramid, energy-minimization]
---

Cache edition note: the cached PDF is the 8-page CVPR 2010 paper (IEEE PDFeXpress-certified copy, March 2010) without printed page numbers. Page numbers below are PDF pages 1-8. The paper has no appendix. Per-sequence details are deferred to the authors' technical report [30] (Brown-CS-10-03), which was not read. Bracketed numbers are the paper's reference numbers.

# Setting

Dense two-frame optical flow. Input: images $I_1$, $I_2$. Output: a flow field with horizontal component $u$ and vertical component $v$, one vector per pixel of $I_1$ (§3, Eq. 1). The study is a controlled comparison: one baseline is defined and one property is changed at a time (§4). The evaluation uses the Middlebury flow benchmark training and test sets, measured by average end-point error (EPE) (§3).

**Sign and warp direction.** $I_1(i,j)$ is compared with $I_2(i+u_{i,j},\,j+v_{i,j})$ (Eq. 1): forward flow from image 1 to image 2, on the grid of image 1. The second image and its derivatives are sampled at the displaced positions, that is, warped toward the first (§3.1). Derived: since $u$ is horizontal and is added to $i$, $i$ is the horizontal index and $j$ the vertical one.

# Core idea

Spatially discrete Horn-Schunck-type energies work well when they are optimised with current practice: coarse-to-fine warping, graduated non-convexity, bicubic warping, and a median filter on the flow after every warping step (§1, §4). Among the optimisation and model variations of Table 3, removing the median filter is the only significant loss of accuracy. The filtered solutions have higher classical energy (Table 4), so the filter does not help to minimise Eq. 1. The authors write an objective with an auxiliary flow field and a non-local L1 term that the interleaved filtering approximately minimises (Eq. 2, §5), then weight that term by spatial distance, colour distance and occlusion state to keep thin structures and boundaries (Eq. 9, §6).

# Claimed contributions

The paper's own list (§1, p. 2):

- C1: "analyze current flow models and methods to understand which design choices matter".
- C2: "formulate and compare several classical objectives descended from HS using modern methods".
- C3: "formalize one of the key heuristics and derive a new objective function that includes a non-local term".
- C4: "modify this new objective to produce a state-of-the-art method" (state of the art on the Middlebury benchmark, March 2010).
- Also: a "recipe" for design choices, and a public MATLAB implementation [1] (§1).

# Classical objective (§3)

$$
\begin{aligned}
E(u,v) = \sum_{i,j} \Big\{ &\rho_D\big(I_1(i,j) - I_2(i+u_{i,j},\, j+v_{i,j})\big) \\
&+ \lambda \big[\rho_S(u_{i,j}-u_{i+1,j}) + \rho_S(u_{i,j}-u_{i,j+1}) + \rho_S(v_{i,j}-v_{i+1,j}) + \rho_S(v_{i,j}-v_{i,j+1})\big] \Big\} \tag{1}
\end{aligned}
$$

The paper relates it to a pairwise MRF on a 4-neighbourhood (§3).

## Penalty functions

| Name | $\rho(x)$ | Constants | Used for |
|---|---|---|---|
| Quadratic (HS) | $x^2$ | | HS |
| Charbonnier | $\sqrt{x^2+\epsilon^2}$ | $\epsilon = 0.001$, data and spatial | Classic-C |
| Lorentzian | $\log\big(1 + \frac{x^2}{2\sigma^2}\big)$ | $\sigma = 1.5$ data, $\sigma = 0.03$ spatial | Classic-L |
| Generalized Charbonnier | $(x^2+\epsilon^2)^a$ | $a = 0.5$ is Charbonnier; non-convex for $a<0.5$; $a = 0.45$, $0.25$ tested | GC-0.45, GC-0.25 |

(§3, §3.2, §4, Fig. 1.) The intensity range on which $\epsilon$ and $\sigma$ act is not stated.

# Baseline method (§3.1)

- **Pre-processing.** Rudin-Osher-Fatemi structure-texture decomposition [28]; texture and structure components are combined linearly "in the proportion 20:1"; parameters "set according to [34]" (Wedel et al., improved TV-L1), not restated.
- **Pyramid.** Incremental multi-resolution estimation. Gaussian anti-aliasing with standard deviation $1/\sqrt{2d}$, $d$ the downsampling factor; each level is downsampled from its nearest lower level. The settings of [31] (Sun et al. 2008) are used, "which uses a factor of 0.8 in the final stages of the optimization". The number of levels is set adaptively so that the top level has a width or height of about 20 to 30 pixels. Derived: $d$ must be the size ratio below 1, giving a standard deviation of about 0.79 at 0.8 and 1.0 at 0.5.
- **Warping steps.** 10 per pyramid level. The flow of a coarser level warps $I_2$ at the next finer level, and an increment is computed.
- **Linearisation.** At each warping step the data term is linearised. The derivative of $I_2$ uses the 5-point filter $\frac1{12}[-1\;8\;0\;{-8}\;1]$; $I_2$ and its derivatives are warped with bicubic interpolation (MATLAB `interp2`, cubic convolution [20]). The spatial derivatives of $I_1$ are averaged with the warped derivatives of $I_2$ (following [17]) and used in place of $\partial I_2/\partial x$. Derived: the filter as printed gives the positive derivative when applied by convolution; applied as a correlation it gives the negated derivative.
- **Out of the image.** For pixels moving out of the image boundaries, both the temporal and the spatial derivatives are set to zero. Derived: such pixels contribute no data constraint in that linearisation.
- **Median filter.** After each warping step a 5×5 median filter is applied to the newly computed flow field [34].
- **GNC.** For the Charbonnier and Lorentzian penalties, a graduated non-convexity scheme [11] as described in [31]: a linear combination of a quadratic objective and the robust objective, going from fully quadratic to fully robust. Unlike [31], one $\lambda$ serves both.
- **$\lambda$.** Chosen from candidates for best average EPE on the Middlebury training set. For Charbonnier the set is $\{1, 3, 5, 8, 10\}$ and 5 is best (§3.2).

Named variants: **Classic-C** (Charbonnier, the baseline), **Classic-L** (Lorentzian; labelled "BA (Classic-L)" for the earlier result of [31]), **HS** (quadratic) (§3.1, §3.2).

# Results of the model comparison

## Table 1: Middlebury test set

| Method | Avg. rank | Avg. EPE (px) |
|---|---|---|
| Classic-C | 14.9 | 0.408 |
| HS | 24.6 | 0.501 |
| Classic-L | 19.8 | 0.530 |
| HS as reported in [31] | 35.1 | 0.872 |
| BA (Classic-L) as reported in [31] | 30.9 | 0.746 |
| Adaptive [33] | 11.5 | 0.401 |
| Complementary OF [40] | 10.1 | 0.485 |

The last two are the two top published performers at the time of publication (§3.2). The paper states that Classic-C ranks 13th in average EPE and 15th in AAE (a position, different from the "Avg. rank" column), and that the baseline HS has a lower average EPE than many more sophisticated methods (§3.2). Derived from the table: Classic-L has a lower average rank than HS but a higher average EPE (0.530 against 0.501).

# Ablations (§4), Middlebury training set

Significance: Wilcoxon signed-rank test between each modified method and Classic-C; $p < 0.05$ counts as significant. The training sequences are Venus, Dimetrodon, Hydrangea, RubberWhale, Grove2, Grove3, Urban2, Urban3 (Table 4). Derived: every printed $p$-value is a multiple of $1/128$ to rounding, as for an exact two-sided test on 8 pairs, whose smallest value is $0.0078 = 2/256$ (all 8 differences of one sign). No correction for multiple comparisons is mentioned.

## Table 2: pre-processing ($\lambda$ re-optimised for each method)

| Method | Avg. EPE | Significant | $p$ |
|---|---|---|---|
| Classic-C | 0.298 | — | — |
| HS | 0.384 | yes | 0.0078 |
| Classic-L | 0.319 | yes | 0.0078 |
| Classic-C-brightness | 0.288 | no | 0.9453 |
| HS-brightness | 0.387 | yes | 0.0078 |
| Classic-L-brightness | 0.325 | no | 0.2969 |
| Gradient | 0.305 | no | 0.4609 |

- `-brightness`: no decomposition, plain brightness constancy. On the **test** set: Classic-C-brightness 0.726, HS-brightness 0.759, Classic-L-brightness 0.603 (against 0.408, 0.501, 0.530). The authors suggest that overfitting is more severe for brightness constancy. They call the test difference significant; no test on the test set is reported.
- `Gradient`: constancy of the gradient vector only [12], with a robust penalty on the Euclidean distance between gradients. The paper says it performs similarly on training and test sets and points to Table 8; the test row there is Classic++Gradient (0.430 against 0.406), a different base method.
- The authors' conclusion: some image filtering is useful, and simple derivative constancy is nearly as good as texture decomposition.

## Table 3: model and method choices

| Change to Classic-C | Avg. EPE | Significant | $p$ |
|---|---|---|---|
| none (Classic-C) | 0.298 | — | — |
| 3 warping steps | 0.304 | no | 0.9688 |
| Down-0.5 (pyramid factor 0.5) | 0.298 | no | 1.0000 |
| w/o GNC | 0.354 | no | 0.1094 |
| Bilinear interpolation | 0.302 | no | 0.1016 |
| w/o TAVG (no temporal averaging of derivatives) | 0.306 | no | 0.1562 |
| Central derivative filter | 0.300 | no | 0.7266 |
| 7-point derivative filter [13] | 0.302 | no | 0.3125 |
| Bicubic-II (spline interpolation [26]) | 0.290 | yes | 0.0391 |
| GC-0.45 ($\lambda = 3$) | 0.292 | yes | 0.0156 |
| GC-0.25 ($\lambda = 0.7$) | 0.298 | no | 1.0000 |
| MF 3×3 | 0.305 | no | 0.1016 |
| MF 7×7 | 0.305 | no | 0.5625 |
| 2× MF per warping step | 0.300 | no | 1.0000 |
| 5× MF per warping step | 0.305 | no | 0.6875 |
| w/o MF | 0.352 | yes | 0.0078 |
| Classic++ | 0.285 | yes | 0.0078 |

**Which changes matter, as the paper states it.**

- *Coarse-to-fine and GNC.* 3 warping steps give similar results to 10. The downsampling factor does not matter with a convex penalty, and 0.5 is fine; the comparison was run with Charbonnier. Without GNC the EPE is higher on most sequences and the energy higher on all (Table 4), so some GNC helps even with a convex penalty, because the data term is non-linear.
- *Interpolation and derivatives.* Bicubic is more accurate than bilinear; no temporal averaging, central differences and the 7-point filter are all slightly worse, none significantly. Spline bicubic is consistently better. Recommendation: spline-based bicubic interpolation with a 5-point filter; temporal averaging is "probably worthwhile".
- *Penalties.* Convex Charbonnier beats the non-convex Lorentzian on training and test sets (a possible reason given: harder optimisation, poor local optimum). The slightly non-convex GC-0.45 is better still; GC-0.25 gives no improvement.
- *Median filtering.* 5×5 is better than 3×3 and 7×7, not significantly. Filtering twice or five times is worse. Removing it is significantly less accurate, with larger outliers (Fig. 2). "Median filtering the intermediate flow results once after every warping iteration is the single most important secret" (§4).

Derived: by mean EPE the removal of GNC (0.354, +0.056) is slightly larger than the removal of the median filter (0.352, +0.054); the difference between the two changes is that only the second is significant (same sign on all 8 sequences).

## Summary: which changes are significant

Relative to Classic-C on the training set (Tables 2, 3).

- Significantly worse: quadratic penalty (HS, 0.384; HS-brightness, 0.387), Lorentzian (Classic-L, 0.319), no median filter (0.352).
- Significantly better: spline bicubic (0.290), GC-0.45 (0.292), both together (Classic++, 0.285).
- Not significant: removing or replacing the pre-processing with the same Charbonnier penalty or gradient constancy, Classic-L-brightness, 3 warping steps, pyramid factor 0.5, no GNC, bilinear warping, no temporal averaging, other derivative filters, GC-0.25, other median sizes and repetitions.

"Not significant" means not detected by this test on eight sequences, not equal.

## Best-practice model (§4.1): Classic++

Classic-C with the generalized Charbonnier penalty (slightly non-convex) and spline-based bicubic interpolation. Training EPE 0.285, significantly better than the baseline. Middlebury test set: 9th in EPE and 12th in AAE (§4.1); average rank 13.4, EPE 0.406 (Table 8). Derived: the test gain over Classic-C (0.408 to 0.406) is much smaller than the training gain (0.298 to 0.285). The $\lambda$ of Classic++ and whether $a = 0.45$ is used for both terms are not stated.

# Median filtering raises the energy (§5)

## Table 4: energy of Eq. 1 ($\times 10^6$), training set

| | Venus | Dimetrodon | Hydrangea | RubberWhale | Grove2 | Grove3 | Urban2 | Urban3 |
|---|---|---|---|---|---|---|---|---|
| Classic-C | 0.589 | 0.748 | 0.866 | 0.502 | 1.816 | 2.317 | 1.126 | 1.424 |
| w/o GNC | 0.593 | 0.750 | 0.870 | 0.506 | 1.845 | 2.518 | 1.142 | 1.465 |
| w/o MF | 0.517 | 0.701 | 0.668 | 0.449 | 1.418 | 1.830 | 1.066 | 1.395 |

Fig. 2 (RubberWhale): energy 502,387 with and 449,290 without the median filter. On all eight sequences the more accurate filtered result has the higher energy. The authors conclude that the filter changes the objective being optimised. They report that the filter "makes non-robust methods more robust and improves the accuracy of all methods we tested" (§2), and they count the new objective as outside their definition of classical methods (§1).

## Non-local objective

Optimising Eq. 1 with interleaved median filtering "approximately minimizes"

$$
\begin{aligned}
E_A(u,v,\hat u,\hat v) = \sum_{i,j}\Big\{ &\rho_D\big(I_1(i,j) - I_2(i+u_{i,j}, j+v_{i,j})\big) \\
&+ \lambda\big[\rho_S(u_{i,j}-u_{i+1,j}) + \rho_S(u_{i,j}-u_{i,j+1}) + \rho_S(v_{i,j}-v_{i+1,j}) + \rho_S(v_{i,j}-v_{i,j+1})\big]\Big\} \\
&+ \lambda_2\big(\|u-\hat u\|^2 + \|v-\hat v\|^2\big) \\
&+ \sum_{i,j}\sum_{(i',j')\in N_{i,j}} \lambda_3\big(|\hat u_{i,j}-\hat u_{i',j'}| + |\hat v_{i,j}-\hat v_{i',j'}|\big) \tag{2}
\end{aligned}
$$

$\hat u, \hat v$ are an auxiliary flow field, $N_{i,j}$ the neighbours of $(i,j)$ "in a possibly large area", $\lambda_2$, $\lambda_3$ scalar weights. The neighbourhood is a 5×5 rectangle, matching the median filter of Classic-C. The $\lambda_2$ term couples the two fields (cf. [33, 39]). The authors note that Bruhn et al. [13] integrated information over a local region too, but in the data term (footnote 2).

Keeping only coupling and non-local terms:

$$
E(\hat u) = \lambda_2\|u-\hat u\|^2 + \sum_{i,j}\sum_{(i',j')\in N_{i,j}} \lambda_3\,|\hat u_{i,j}-\hat u_{i',j'}| \tag{3}
$$

This resembles median filtering $u$ with two differences: the non-local term excludes the centre value from the neighbours, and the data term enters through the coupling. Following Li and Osher [23], the related computation is

$$
\hat u^{(k+1)}_{i,j} = \mathrm{median}\big(\text{Neighbors}^{(k)} \cup \text{Data}\big) \tag{4}
$$

with $\text{Neighbors}^{(k)} = \{\hat u^{(k)}_{i',j'} : (i',j')\in N_{i,j}\}$, $\hat u^{(0)} = u$, and

$$
\text{Data} = \Big\{u_{i,j},\; u_{i,j}\pm\tfrac{\lambda_3}{\lambda_2},\; u_{i,j}\pm\tfrac{2\lambda_3}{\lambda_2},\;\dots,\; u_{i,j}\pm\tfrac{|N_{i,j}|\lambda_3}{2\lambda_2}\Big\},
$$

$|N_{i,j}|$ even. Repeated application converges rapidly [23]. For large $\lambda_3/\lambda_2$ the data values move away on both sides and cancel, so that

$$
\hat u^{(1)}_{i,j} \approx \mathrm{median}\big(\text{Neighbors}^{(0)} \cup \{u_{i,j}\}\big), \tag{5}
$$

the ordinary median filter. Footnote 3: Hsiao et al. [19] established the connection in a slightly different way.

Derived, checked numerically: Eq. 4 is the exact minimiser of $\lambda_2(u-\hat u)^2 + \lambda_3\sum_{q\in N}|\hat u - \hat u_q|$ over one $\hat u$ with fixed neighbours. In the double sum of Eq. 3 with a symmetric neighbourhood each pair appears twice, so exact coordinate descent on Eq. 3 as printed would use $2\lambda_3$.

## Alternating optimisation: Classic-C-A

$$
E_O(u,v) = \sum_{i,j}\rho_D(\cdot) + \lambda[\dots] + \lambda_2\big(\|u-\hat u\|^2 + \|v-\hat v\|^2\big) \tag{6}
$$

$$
E_M(\hat u,\hat v) = \lambda_2\big(\|u-\hat u\|^2 + \|v-\hat v\|^2\big) + \sum_{i,j}\sum_{(i',j')\in N_{i,j}}\lambda_3\big(|\hat u_{i,j}-\hat u_{i',j'}| + |\hat v_{i,j}-\hat v_{i',j'}|\big) \tag{7}
$$

($\rho_D$ and $\lambda[\dots]$ as in Eq. 1.) Eq. 6 is minimised over $u,v$ with $\hat u,\hat v$ fixed, then Eq. 7 over $\hat u,\hat v$ with $u,v$ fixed.

- Eqs. 3 and 7: repeated application of Eq. 4, 5 iterations.
- 10 alternation steps at every pyramid level; $\lambda_2$ increases logarithmically from $10^{-4}$ to $10^{2}$.
- In the first and second GNC stages, $u,v$ are set to $\hat u,\hat v$ after every warping step (lower energy and EPE [30]). This suggests, but does not state, a stage after the second.
- Final output: $\hat u,\hat v$. $\lambda = 5$, $\lambda_3 = 1$.
- Dropping the coupling term and putting the non-local term directly on $u,v$ was worse in EPE.

Table 5 (training EPE): Classic-C 0.298, Classic-C-A 0.305, not significant, $p = 0.8125$.

Table 6, energy of Eq. 2 ($\times 10^6$), with $u,v$ and $\hat u,\hat v$ set equal:

| | Venus | Dimetrodon | Hydrangea | RubberWhale | Grove2 | Grove3 | Urban2 | Urban3 |
|---|---|---|---|---|---|---|---|---|
| Classic-C | 0.817 | 0.903 | 1.202 | 0.674 | 2.166 | 3.144 | 1.954 | 2.153 |
| Classic-C w/o MF | 0.886 | 0.945 | 1.299 | 0.725 | 2.315 | 3.513 | 2.234 | 2.712 |
| Classic-C-A | 0.784 | 0.889 | 1.139 | 0.666 | 2.064 | 2.976 | 1.922 | 2.049 |

The median-filtered Classic-C has lower non-local energy than the unfiltered one, and the alternating optimisation is lowest.

# Weighted non-local term: Classic+NL (§6)

Problem: a neighbourhood centred on a corner or thin structure is dominated by the surround, and the median over-smooths (the rifle in "Army", Fig. 3). The non-local term gets a weight [14, 15]:

$$
\sum_{i,j}\sum_{(i',j')\in N_{i,j}} w_{i,j,i',j'}\big(|\hat u_{i,j}-\hat u_{i',j'}| + |\hat v_{i,j}-\hat v_{i',j'}|\big) \tag{8}
$$

$$
w_{i,j,i',j'} \propto \exp\Big\{-\frac{|i-i'|^2+|j-j'|^2}{2\sigma_1^2} - \frac{|\mathbf I(i,j)-\mathbf I(i',j')|^2}{2\sigma_2^2}\Big\}\,\frac{o(i',j')}{o(i,j)} \tag{9}
$$

- $\mathbf I(i,j)$: colour vector in Lab space; $\sigma_1 = 7$, $\sigma_2 = 7$. Weights after [29, 36, 38].
- $o(i,j)$: occlusion variable "calculated using Eq. (22) in [29]" (Sand and Teller, Particle video); the formula is not restated.

The weighted problem is solved per pixel as a weighted median with formula (3.13) of [23]:

$$
\min_{\hat u_{i,j}} \sum_{(i',j')\in N_{i,j}\cup\{i,j\}} w_{i,j,i',j'}\,|\hat u_{i,j} - u_{i',j'}| \tag{10}
$$

With equal weights the solution is the median. Derived: $o(i,j)$ in the denominator of Eq. 9 is the same for every term of Eq. 10 and does not change the minimiser; the occlusion state acts through $o(i',j')$, which down-weights occluded neighbours if $o$ is small there (the value convention of $o$ is not stated). Derived: Eq. 10 has no coupling term, and its neighbours are values of $u$, not $\hat u$, so each pixel takes one weighted median of the current flow, with weight 1 for the centre value up to the common factor; it is not the minimiser of Eq. 8 plus the coupling term, whence "approximately".

Classic+NL is the improved model of Classic++ (Table 8 caption). Derived: it then keeps the penalty and interpolation of §4.1; the paper does not say so in words.

- **Classic+NL-Full**: the weighted median (Eq. 10) at all pixels.
- **Classic+NL** (fast version, "without performance loss"): detect motion boundaries in the current flow estimate with a Sobel edge detector, dilate the edges with a 5×5 mask; in these regions use the weights of Eq. 9 in a 15×15 neighbourhood; elsewhere equal weights in a 5×5 neighbourhood.

**Occlusion handling** in the paper is this weight factor; no occlusion term or mask in the data term is described. Pixels leaving the image are handled as in §3.1.

Closely related work named: [27] (Ren), intervening-contour affinities for local Lucas-Kanade on sparse points, then interpolation.

## Results

Table 7 (training EPE): Classic+NL 0.221, Classic+NL-Full 0.222; not significant, $p = 0.8203$.

Table 8 (test set):

| Method | Avg. rank | Avg. EPE |
|---|---|---|
| Classic++ | 13.4 | 0.406 |
| Classic++Gradient | 15.1 | 0.430 |
| Classic+NL | 6.2 | 0.319 |
| Classic+NL-Full | 6.6 | 0.316 |

- **Middlebury rank, dated:** "At the time of publication (March 2010)" Classic+NL ranks 1st in both AAE and EPE (§1, §6, §7), with the lowest average AAE and EPE among all listed algorithms (§6). AAE values are not given.
- Derived: Classic+NL-Full has a lower test EPE (0.316) than Classic+NL (0.319) in Table 8, so the "lowest ... among all listed algorithms" statement cannot include the Full row.
- No significance test between Classic++ and Classic+NL is reported.
- Running time on the test sequence "Urban", MATLAB: about 70 minutes for Classic+NL-Full, about 16 minutes for Classic+NL; hardware not stated.

# Error measure

Average end-point error (EPE) on the Middlebury training set (Tables 2, 3, 5, 7) or test set (Tables 1, 8). The paper prints no formula for EPE or for the angular error (AAE); AAE is mentioned only in rank statements and for Barron et al.'s figure of about 30 degrees for HS on "Yosemite" (§2).

# Parameters

| Parameter | Value | Source |
|---|---|---|
| Texture : structure | 20 : 1 | §3.1 |
| Pyramid factor | 0.8 in the final stages (settings of [31]); 0.5 tested | §3.1, §4 |
| Anti-alias std. dev. | $1/\sqrt{2d}$ | §3.1 |
| Top level size | width or height about 20-30 px | §3.1 |
| Warping steps per level | 10 (3 gives similar results) | §3.1, §4 |
| Derivative filter | $\frac1{12}[-1\;8\;0\;{-8}\;1]$ | §3.1 |
| Warping interpolation | bicubic convolution; spline bicubic in Classic++ | §3.1, §4.1 |
| Median filter | 5×5, once after each warping step | §3.1, §4 |
| $\lambda$ | 5 (Classic-C, Classic-C-A); 3 (GC-0.45); 0.7 (GC-0.25) | §3.2, Table 3, §5 |
| $\epsilon$ | 0.001 | §3.2 |
| Lorentzian $\sigma$ | 1.5 data, 0.03 spatial | §3.2 |
| $a$ (generalized Charbonnier) | 0.45 | §4 |
| $\lambda_3$ | 1 | §5 |
| $\lambda_2$ | $10^{-4}$ to $10^{2}$, logarithmic, 10 steps per level | §5 |
| Median-formula iterations | 5 | §5 |
| $\sigma_1$, $\sigma_2$ | 7, 7 (pixels; Lab units) | §6 |
| Weighted / plain neighbourhood | 15×15 / 5×5 | §6 |
| Boundary dilation mask | 5×5 | §6 |

# Assumptions

1. Constancy of the pre-processed intensity (texture-dominated image) between the two frames, penalised robustly (§3.1). Soft.
2. Flow is piecewise smooth: pairwise penalties on a 4-neighbourhood, plus in the non-local models a larger neighbourhood (§3, §5).
3. Displacements are recoverable coarse to fine with warping (§3.1).
4. Classic+NL: pixels close in position and Lab colour and not occluded are likely on the same surface (§6). Soft.

# Failure regime

- Median filtering, and the unweighted non-local term, over-smooth corners and thin structures whose pixels are a minority in the window (§6, Fig. 3a).
- Without median filtering the flow has larger outliers (Fig. 2, Table 3).
- Brightness constancy without pre-processing generalises worse to the Middlebury test set (§4).
- The authors expect that larger gains will need methods that reason about surfaces, boundaries and motion over time (§7). Large displacements are not analysed.

# Numerical sensitivity

- GNC changes the result even with a convex penalty, because the linearised data term is non-linear in the flow (§4, Table 4).
- The accuracy differences among interpolation, derivative-filter and window-size choices are at the third decimal of the EPE and mostly not significant (Table 3).
- $\lambda$ depends on the penalty: 5, 3 and 0.7 for $a = 0.5$, $0.45$, $0.25$.
- All $\lambda$ values were selected on the Middlebury training set, which is also the set of the ablation tables.

# Applicability

- Use when: dense two-frame flow with small to moderate displacements and a need for preserved motion boundaries, with run time not critical (minutes in MATLAB).
- Don't use when: real-time operation is needed (§6 run times); large displacements dominate (handled only by coarse-to-fine warping, §3.1, and not evaluated separately).
- Compared against: HS and BA as implemented in [31], Adaptive [33], Complementary OF [40] (Table 1).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| horn-schunck | baseline is "a direct descendant of the original HS formulation" (§1); "When optimized with today's methods, the HS objective achieves surprisingly competitive results" (§2) | none (indirect) | high | Descent runs through the robust formulation; horn-schunck already has extended_by black-anandan-robust-flow. Footnote 1: Horn and Schunck noted that the correct optimisation is to solve a linear system; that was impractical on the computers of the day, so they used a heuristic method. |
| black-anandan-robust-flow | Black and Anandan "addressed this by replacing the quadratic error function with a robust formulation" (§2); Classic++ "is directly descended from HS and BA, yet updated with the current best optimization practices" (§4.1) | extended_by (on black-anandan-robust-flow, target the new Classic+NL page) | medium | Same energy family with different penalties, optimisation and an added non-local term; BA is not replaced in the paper's terms beyond the benchmark numbers. |
| brox2004-warping | "Gradient only imposes constancy of the gradient vector at each pixel as proposed in [12]" (§4) | none | medium | Tested variant, not adopted in Classic+NL; also cited for coarse-to-fine and robust penalties. |
| zach2007-tvl1 | on specialised total-variation methods [39]: "we focus on generic optimization methods that can apply to any model and find they perform as well as reported results for specialized methods" (§2) | none | medium | No numbers against [39]. The coupling term of Eq. 2 is only compared with it ("c.f. [33, 39]", §5). The median filtering step is attributed to [33, 34] (Wedel et al.), not to [39]. |
| lucas1981-lucas-kanade | [27] uses intervening contours "for the local Lucas and Kanade [24] method" (§6) | none | high | Mention only. |
| Wedel et al. [34] (not registered) | texture decomposition, derivative averaging, bicubic warping and median filtering follow [34] (§2, §3.1) | none (no id) | high | Main source of the baseline's practices. |
| Li and Osher [23] (not registered) | the median formula for L1 energies (§5) | none (no id) | high | Building block. |
| Sand and Teller [29] (not registered) | occlusion variable, Eq. (22) (§6) | none (no id) | high | Building block. |

# Connections

- Builds on: horn1981-horn-schunck, black1996-robust, brox2004-warping (cited as [12]); [34] Wedel et al., [31] Sun et al. 2008, [28] Rudin-Osher-Fatemi, [11] Blake-Zisserman, [23] Li-Osher, [29] Sand-Teller (not registered).
- Enables: not stated. butler2012-sintel (a later paper) evaluates Classic++, Classic+NL, Classic+NL-Fast and HS from this implementation.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. §6: "We approximately solve Eq. (9) for $\hat u, \hat v$". Eq. 9 is the weight definition; the problem solved (Eq. 10) is that of the weighted term, Eq. 8.
2. §4: Gradient's test-set behaviour is referred to Table 8, which has only Classic++Gradient, not the Classic-C-based Gradient of Table 2.
3. §4: Classic-C-brightness is said to be "significantly" worse on the test set; the paper's significance test is reported only for training data.
4. Eqs. 3 and 4: pair counting, factor 2 in $\lambda_3$ (derived, see §5 above).
5. §6 claim of the lowest average EPE against Table 8's Full row 0.316 (derived, see "Results"); consistent only if the Full version is not among the listed algorithms.
6. Reference [7] gives Barron et al. as "IJCV, 92:236–242, 1994"; butler2012-sintel cites the same article as IJCV 12:43-77.
7. Typos without effect: "neighoborhood" (§6), "miniutes" (§6).

# Not stated

- Solver for the linearised system and the number of inner (reweighting or solver) iterations per warping step.
- Number of GNC stages and their blend weights.
- Pyramid factor in the earlier GNC stages (only the final-stage 0.8 is given).
- ROF parameters; image intensity scaling; how colour images enter the data term; the temporal-derivative formula.
- Handling of the image border by the pairwise terms, the median filter and the non-local neighbourhood.
- Whether the median filter is applied to $u$ and $v$ separately.
- The occlusion variable $o$ and its constants; the Sobel threshold.
- For Classic+NL: $\lambda$, $\lambda_2$, $\lambda_3$, the alternation schedule, and whether it uses the alternating optimisation or replaces the median filter by the weighted median inside the warping loop.
- The neighbourhood size of Classic+NL-Full.
- AAE values and definition; hardware of the run times; any evaluation outside Middlebury.

# Atlas update plan

The wave plan assigns this paper an algorithm page. Proposed relations below are not confirmed, so no `Relations:` line is recorded.

## NEW: classic-nl-flow
Type: algorithm
Category: dense optical flow (domain `features`)
Primary source: this paper
- Goal: dense two-frame flow on the grid of $I_1$; forward flow, $I_2$ warped to $I_1$.
- Algorithm: Eq. 1 with generalized Charbonnier ($a = 0.45$); Eq. 2 as what median filtering approximately minimises; Eqs. 8-10 weighted median; the two Classic+NL regions.
- Implementation: pyramid, 10 warps, 5-point filter, derivative averaging, zeroed derivatives outside the image, GNC. State which items the paper leaves open (solver, inner iterations, occlusion formula).
- Remarks: ablation conclusions with the data set (Middlebury training) and significance; median filter raises the classical energy (Table 4); dated rank (March 2010) with EPE 0.319; run time in MATLAB. Do not present the ablations as general rules.
- Proposed relation (unconfirmed): authored on black-anandan-robust-flow, `{ type: extended_by, target: classic-nl-flow, confidence: medium }`.
- Prerequisites candidates: optical-flow, image-pyramid.
- References: this paper; black1996-robust; horn1981-horn-schunck; butler2012-sintel for later numbers on Sintel.

## UPDATE: optical-flow
Section: survey / decision table
- Classical energy with current practice as one row; warping direction and the median-filter finding; Classic+NL with its Middlebury date.

## UPDATE: black-anandan-robust-flow
Section: Remarks
- One bullet: in this paper's re-implementation the Lorentzian variant (Classic-L) has test EPE 0.530 against 0.746 reported earlier [31], and 0.408 for the Charbonnier variant (Table 1). Carries the relation above if confirmed.

## UPDATE: horn-schunck
Section: Remarks
- One bullet: the quadratic objective optimised with warping, median filtering and pre-processing reaches test EPE 0.501 on Middlebury, against 0.872 in [31] (Table 1). State that this is not the 1981 iteration.

# Provenance

- Abstract, introduction, contributions, March 2010 rank: §1, pp. 1-2.
- Previous work, HS and BA statements: §2, p. 2.
- Eq. 1, penalties: §3, pp. 2-3. Baseline pipeline: §3.1, p. 3. $\lambda$, constants, Table 1, ranks of Classic-C: §3.2, p. 3.
- Tables 2 and 3, Fig. 1, secrets: §4, pp. 4-5. Fig. 2, p. 5. Classic++: §4.1, p. 5.
- Eqs. 2-3: §5, p. 5. Eqs. 4-7, Tables 4 and 5, Classic-C-A: §5, p. 6. Table 6, p. 7.
- Eqs. 8-9: §6, pp. 6-7. Eq. 10, Classic+NL, Fig. 3, Fig. 4, Tables 7-8, run times: §6, p. 7.
- Conclusions: §7, pp. 7-8. References, p. 8.
