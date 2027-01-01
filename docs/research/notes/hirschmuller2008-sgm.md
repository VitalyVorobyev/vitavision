---
paper_id: hirschmuller2008-sgm
title: "Stereo Processing by Semiglobal Matching and Mutual Information"
authors: ["H. Hirschmüller"]
year: 2008
url: https://doi.org/10.1109/TPAMI.2007.1166
created: 2027-01-01
relevant_atlas_pages: [stereo-rectification, epipolar-geometry, energy-minimization, image-pyramid]
---

Cache edition note: the cached PDF (14 pages, running head "IEEE Transactions on Pattern Analysis and Machine Intelligence", footer "Accepted on April 16, 2007 for publication", © 2007 IEEE) is the author's accepted version, titled "Semi-Global Matching" where the journal prints "Semiglobal Matching". The journal article is TPAMI 30(2):328-341, February 2008 (Crossref). It was not compared, so its page breaks, section labels and equation numbers can differ. Page, section and equation numbers below are those of the cached file, pages 1-14. The paper has no appendix. Bracketed numbers such as [6] are the paper's own reference numbers.

# Setting

Dense stereo matching of a base image $I_b$ against a match image $I_m$ with known epipolar geometry. Rectification is not required: with pushbroom cameras it may be impossible (a linear movement makes epipolar lines hyperbolas, non-linear movement general curves) (§II-A). $q = e_{bm}(p,d)$ denotes the point of the epipolar line in the match image for base pixel $p$ with line parameter $d$; for rectified images with the match image right of the base image,

$$
e_{bm}(p,d) = [p_x - d,\; p_y]^{T},
$$

with $d$ the disparity (§II-A). $e_{mb}(q,d)$ is the reverse direction.

Output: a disparity image $D_b$ (and $D_m$), with invalid pixels ($D_{inv}$) unless interpolated.

# Core idea

Match single pixels, not windows, with a cost based on Mutual Information (or Birchfield-Tomasi), and replace the intractable 2-D smoothness-constrained minimisation by the sum of 1-D minimum-cost paths that end at each pixel and come from 8 or 16 directions (§II, §II-B). The disparity of each pixel is then the minimum of the summed cost. The paper calls this an approximation of a global energy function. Consistency checking, sub-pixel fitting, multi-baseline fusion and several refinement, tiling and fusion steps follow; "Some of them are optional, depending on the application" (§II).

# Claimed contributions

The paper has no enumerated list. Its own statements (§I, p. 1-2):

- C1: "This paper describes the Semi-Global Matching (SGM) method [19], [20]", which "calculates the matching cost hierarchically by Mutual Information" and aggregates cost "as approximation of a global energy function by pathwise optimizations from all directions".
- C2: "Previously unpublished is the extension for matching almost arbitrarily large images (Section II-F) and the fusion of several disparity images using orthographic projection (Section II-G)."
- C3: "previously unpublished extensive evaluations of the Mutual Information based matching cost" (Section III).

# Pipeline and status of each step

"Core" means the steps of the paper's Fig. 3 ("core SGM method including hierarchical calculation of mutual information", §II-C).

| Step | § | Status in the paper |
|---|---|---|
| Pixelwise cost: $C_{BT}$ or $C_{MI}$ | II-A | core; two alternatives. HMI is recommended "always" (§III-B) |
| Hierarchical MI | II-A | suggested way to obtain the disparity that MI needs |
| Path-wise aggregation | II-B | core |
| Disparity by minimum of $S$, sub-pixel quadratic | II-C | core selection; the sub-pixel fit is described in the same section |
| $D_m$, median 3×3, left/right check | II-C | core (Fig. 3 shows $D_m$ and the check). Recomputing $D_m$ from scratch "depends on the application" |
| Multi-baseline fusion | II-D | extension ("could be extended"), for more than one match image |
| Peak removal | II-E.1 | post-processing; used in both evaluated configurations |
| Intensity consistent disparity selection | II-E.2 | for a special case in structured environments; used only in C-SGM |
| Discontinuity preserving interpolation | II-E.3 | for a dense result; used in both evaluated configurations |
| Median after interpolation | II-E.3 | "can be useful" |
| Internal and external tiling, disparity range reduction | II-F | only for images too large for memory |
| Orthographic fusion of disparity images | II-G | only for multiple views into one 2.5D model |

§III-A: "SGM" = II-A to II-C with HMI, plus II-E.1 and II-E.3. "C-SGM" = the same plus II-E.2. The conclusion says the post filtering methods "optionally help", and §II-F speaks of "optionally post processing"; §III-C calls post-processing "necessary for fixing errors that the stereo algorithm has caused" and for a dense image without gaps. Fig. 3 shows neither the median filter nor the sub-pixel fit.

# Matching cost (§II-A)

The constant-disparity assumption of window matching is violated at discontinuities and blurs borders and fine structures, so the paper discards it: only $I_{bp}$ and $I_{mq}$ are used.

## Birchfield-Tomasi

$C_{BT}(p,d)$ is "the absolute minimum difference of intensities at p and $q = e_{bm}(p,d)$ in the range of half a pixel in each direction along the epipolar line". The paper gives no formula; the definition is in its reference [2].

## Mutual information

$$
MI_{I_1,I_2} = H_{I_1} + H_{I_2} - H_{I_1,I_2} \tag{1}
$$

$$
H_I = -\int_0^1 P_I(i)\log P_I(i)\,di \tag{2}
$$

$$
H_{I_1,I_2} = -\int_0^1\!\!\int_0^1 P_{I_1,I_2}(i_1,i_2)\log P_{I_1,I_2}(i_1,i_2)\,di_1\,di_2 \tag{3}
$$

For stereo, one image is warped by the disparity image $D$ so that corresponding pixels coincide: $I_1 = I_b$, $I_2 = f_D(I_m)$.

Eq. 1 works on whole images and needs $D$. Following Kim, Kolmogorov and Zabih [6] (Taylor expansion; derivation not repeated), the joint entropy is written as a sum over pixels:

$$
H_{I_1,I_2} = \sum_p h_{I_1,I_2}(I_{1p}, I_{2p}) \tag{4}
$$

$$
h_{I_1,I_2}(i,k) = -\frac1n \log\big(P_{I_1,I_2}(i,k)\otimes g(i,k)\big)\otimes g(i,k) \tag{5}
$$

$$
P_{I_1,I_2}(i,k) = \frac1n \sum_p T\big[(i,k) = (I_{1p}, I_{2p})\big] \tag{6}
$$

$n$ is the number of corresponding pixels, $\otimes g$ convolution with a 2-D Gaussian (Parzen estimation), $T[\cdot]$ is 1 if its argument is true and 0 otherwise.

Kim et al. take $H_{I_1}$ as constant and $H_{I_2}$ as almost constant and use $h_{I_1,I_2}$ as the cost. The paper notes that occluded intensities have no correspondence and should be left out, which makes the marginal entropies non-constant, and that including them in the cost "slightly improves object borders":

$$
H_I = \sum_p h_I(I_p) \tag{7a}
$$

$$
h_I(i) = -\frac1n \log\big(P_I(i)\otimes g(i)\big)\otimes g(i) \tag{7b}
$$

The marginals are sums of rows and columns of the joint table, $P_{I_1}(i) = \sum_k P_{I_1,I_2}(i,k)$, so that they cover corresponding parts only.

$$
MI_{I_1,I_2} = \sum_p mi_{I_1,I_2}(I_{1p}, I_{2p}) \tag{8a}
$$

$$
mi_{I_1,I_2}(i,k) = h_{I_1}(i) + h_{I_2}(k) - h_{I_1,I_2}(i,k) \tag{8b}
$$

$$
C_{MI}(p,d) = -\,mi_{I_b, f_D(I_m)}(I_{bp}, I_{mq}) \tag{9a}
$$

$$
q = e_{bm}(p,d) \tag{9b}
$$

**Table construction (§II-A, Fig. 1).** Warp $I_m$ by the initial disparity (look up $I_m$ at $e_{bm}(p, D_p)$), taking care to avoid double mappings from occlusions. Count intensity pairs and divide by the number of correspondences ($P$); convolve with a Gaussian (a 7×7 kernel gives practically the same results as larger ones); take the logarithm of each element, with zeros replaced by a very small number; convolve again. The result is a lookup table for $h_{I_1,I_2}$. The table has the square of the number of intensities as size, for example 256×256.

Derived: Eq. 9a can be negative, and the $1/n$ makes its magnitude depend on the number of correspondences, so a scale and an offset or a signed type are needed before integer storage (the paper names the scale factor $s$, §II-B).

## The initial disparity and the hierarchy

Kim et al. iterate from a random disparity image, about 3 iterations, because even random disparities give a good estimate of $P$ given the many pixels. The paper says this suits iterative methods such as graph cuts but would lengthen non-iterative ones. A fast correlation method for the early iterations is possible but means two stereo methods.

**Hierarchical computation (HMI).** Each level uses the up-scaled disparity of the half-resolution level as initial disparity. With runtime $O(WHD)$, half resolution costs $2^3 = 8$ times less. Starting from a random disparity image at 1/16 resolution with 3 iterations there,

$$
1 + \frac1{2^3} + \frac1{4^3} + \frac1{8^3} + 3\,\frac1{16^3} \approx 1.14, \tag{10}
$$

that is 14 % over $C_{BT}$, ignoring the MI calculation and image scaling. The lower level's disparity is used only to estimate $P$ and hence $C_{MI}$; everything else is recomputed at each level, so that errors are not passed up. The cost of building the tables is $O(WH)$.

# Cost aggregation (§II-B)

## Energy

$$
E(D) = \sum_p \Big( C(p, D_p) + \sum_{q\in N_p} P_1\, T\big[|D_p - D_q| = 1\big] + \sum_{q\in N_p} P_2\, T\big[|D_p - D_q| > 1\big] \Big) \tag{11}
$$

$N_p$ is the neighbourhood of $p$. $P_1$ is a constant penalty for a disparity change of 1 pixel, $P_2$ a larger constant penalty for all larger changes. A small $P_1$ permits adaptation to slanted and curved surfaces; a penalty independent of the jump size preserves discontinuities. Since discontinuities are often visible as intensity changes,

$$
P_2 = \frac{P_2'}{|I_{bp} - I_{bq}|}
$$

for neighbouring pixels $p$ and $q$ of the base image, with $P_2 \ge P_1$ "always to be ensured". Global 2-D minimisation is NP-complete for many discontinuity preserving energies [23]; 1-D minimisation along rows by dynamic programming is polynomial but streaks, because strong constraints along rows are combined with none or much weaker ones along columns.

## Path recursion

Along a path in direction $r$:

$$
L'_r(p,d) = C(p,d) + \min\big( L'_r(p-r,d),\; L'_r(p-r,d-1) + P_1,\; L'_r(p-r,d+1) + P_1,\; \min_i L'_r(p-r,i) + P_2 \big) \tag{12}
$$

$C$ is $C_{BT}$ or $C_{MI}$. This implements the behaviour of Eq. 11 along a 1-D path. It does not enforce visibility or ordering, because neither can be realised on paths that are not epipolar lines; the paper calls the approach "more similar to Scanline Optimization [1] than traditional Dynamic Programming solutions". $L'$ grows along the path, so the minimum of the previous pixel is subtracted:

$$
L_r(p,d) = C(p,d) + \min\big( L_r(p-r,d),\; L_r(p-r,d-1) + P_1,\; L_r(p-r,d+1) + P_1,\; \min_i L_r(p-r,i) + P_2 \big) - \min_k L_r(p-r,k) \tag{13}
$$

The subtracted value is constant over $d$, so the path and the position of the minimum do not change, and

$$
L \le C_{max} + P_2 .
$$

**Boundary terms.** The calculation for each direction starts at all image border pixels $b$ with $L_r(b,d) = C[b,d]$ and moves forward by Eq. 13. Terms with $d-1$ or $d+1$ outside the disparity range are not discussed.

## Summation and paths

$$
S(p,d) = \sum_r L_r(p,d) \tag{14}
$$

The number of paths "must be at least 8 and should be 16 for providing a good coverage of the 2D image". Directions that are not horizontal, vertical or diagonal are "implemented by going one step horizontal or vertical followed by one step diagonally". For 16 paths, $S \le 16\,(C_{max} + P_2)$. Only path costs are needed, not the paths. The paths are straight in the base image and not straight in the match image (Fig. 2).

## Integer implementation

Pixelwise costs are precomputed and down-scaled if necessary (as for MI) by a factor $s$ to 11-bit integers, $C_{max} < 2^{11}$, stored in a 16-bit array $C[p,d] = sC(p,d)$ of size $W\times H\times D$; a second 16-bit array $S[\,]$ of the same size, initialised to 0, accumulates $L_r$ at every visited pixel. The paper says 11 bits guarantee that aggregated costs do not exceed the 16-bit limit. Each step of Eq. 13 needs $O(D)$ operations per pixel, since $\min_k L_r(p-r,k)$ is computed once; each pixel is visited 16 times; total $O(WHD)$. The operations are additions and comparisons, suited to integer SIMD.

Derived: the 16-bit guarantee also depends on $P_2$. For an unsigned 16-bit $S$ and 16 paths it needs $C_{max} + P_2 \le 4095$, so $P_2 \le 2048$ at $C_{max} = 2047$. With a signed 16-bit $S$ the limit would be $C_{max} + P_2 \le 2047$. The bound is attained by a constructed cost volume: $C_{max} = 2047$ with $P_2 = 2048$ gives $S = 65520$, with $P_2 = 2049$ it gives $65536$. The paper states neither the signedness nor a limit on $P_2$.

## Check on a synthetic pair (derived; this note's own run, not a result of the paper)

A 64×40 rectified random-texture pair with two disparity planes, one untextured patch and added noise, 12 disparities, symmetric Birchfield-Tomasi cost, $P_1 = 4$, $P_2 = 32$ constant, $C_{max} = 211$, terms outside the disparity range omitted, paths started where $p - r$ leaves the image; 8 and 16 directions.

- Eq. 12 equals the exhaustive minimum over all disparity sequences of a scanline, each neighbouring pair penalised once (300 random cases, up to 6 pixels and 5 disparities). Eq. 11, summed over all $p$ and all $q \in N_p$, counts each pair twice with a symmetric neighbourhood.
- $L'_r - L_r$ is constant over $d$ at every pixel and direction, and $\arg\min_d S$ is the same with Eq. 12 and Eq. 13.
- $L_r - C$ lies in $[0, P_2]$. The bound $C_{max} + P_2 = 243$ was attained; $L'$ reached 301. $S$ stayed below $n_{paths}(C_{max}+P_2)$.
- Left/right check of Eq. 15 without median filter: some pixels of $D_m$ were the target of more than one surviving base pixel, up to three (see "Suspected misprints", item 5).

# Disparity computation (§II-C)

$D_b$: for each pixel $p$ the disparity of minimum aggregated cost, $\min_d S[p,d]$.

**Sub-pixel.** A quadratic curve is fitted through the costs at the next lower and next higher disparity and the selected one, and the position of its minimum is computed. The paper says this is theoretically justified only for correlation with the sum of squared differences and is used here as a fast approximation. Formula not printed. Derived:

$$
\hat d = d + \frac{S(p,d-1) - S(p,d+1)}{2\,\big(S(p,d-1) - 2S(p,d) + S(p,d+1)\big)} .
$$

**Match image disparity.** $D_m$ is taken from the same costs by traversing the epipolar line of $q$: $\min_d S[e_{mb}(q,d), d]$. Aggregation does not treat the two images symmetrically; "Slightly better results can be expected" if $D_m$ is recomputed from scratch with $I_m$ as base (object borders); no measurement is given.

**Median filter.** Outliers are removed from $D_b$ and $D_m$ with a small median filter, 3×3.

**Consistency check.**

$$
D_p = \begin{cases} D_{bp} & \text{if } |D_{bp} - D_{mq}| \le 1, \\ D_{inv} & \text{otherwise,} \end{cases} \tag{15a}
$$

$$
q = e_{bm}(p, D_{bp}) \tag{15b}
$$

The paper says the check enforces the uniqueness constraint. Selection and check visit each pixel at each disparity a constant number of times, $O(WHD)$.

**Hierarchical loop (Fig. 3).** Downscale $I_b$, $I_m$ and the initial disparity by $s$; compute MI; costs $C$; aggregate $S$; select $D_b$ and $D_m$; left/right check; upscale; repeat at the next level until $s = 1$.

# Multi-baseline matching (§II-D)

A joint pixelwise cost over all match images would require solving occlusion before aggregation, which is "very instable". Instead the base image is matched against each match image separately, the consistency check is applied to each pair, and the disparity images are fused. With images rectified against each other (projection onto a common plane at the same distance from all optical centres), $t_k$ is a factor linear in the baseline length between $I_b$ and $I_{mk}$, and $D_k / t_k$ are normalised disparities.

$$
D_p = \frac{\sum_{k\in V_p} D_{kp}}{\sum_{k\in V_p} t_k} \tag{16a}
$$

$$
V_p = \Big\{ k \;\Big|\; \Big| \frac{D_{kp}}{t_k} - \mathrm{med}_i \frac{D_{ip}}{t_i} \Big| \le \frac1{t_k} \Big\} \tag{16b}
$$

This is the mean of the normalised disparities weighted by $t_k$, over the values within 1 pixel of the median. A minimum size of $V_p$ can be required if enough images exist; other pixels are invalid. With HMI the fusion runs within each hierarchy level. Complexity $O(KWHD)$ for $K$ match images.

# Disparity refinement (§II-E)

## Removal of peaks (II-E.1)

Low texture, reflections and noise give small patches of wrong disparity. The disparity image is segmented on a 4-connected grid, neighbours within a segment differing by at most one pixel, and all segments below a size threshold are set invalid [17]. $O(WH)$. The threshold depends on the scene.

## Intensity consistent disparity selection (II-E.2)

**Problem.** Eq. 11 expresses no preference for where inside an untextured area a disparity step lies, and summing 1-D paths, which may see foreground texture, background texture, both or neither, can give fuzzy discontinuities around foreground objects in front of untextured background. The paper calls this a special case of structured environments.

**Assumptions.** (1) No disparity discontinuities within untextured areas. (2) Some texture of the same physical surface as the untextured area is visible. (3) The surface of the untextured area is approximately planar (the weakest one, per the paper).

**Steps.**
1. Segment $I_b$ by fixed bandwidth Mean Shift [25], radiometric bandwidth $\sigma_r = P_1$ ("usually 4"), spatial bandwidth $\sigma_s = 5$; ignore segments smaller than a threshold (100 pixels).
2. Within each intensity segment $S_i$, segment the disparities (one-pixel variation) into $S_{ik}$.
3. Fit a plane to the disparities of each $S_{ik}$, giving hypotheses $F_{ik}$; ignore segments of 12 pixels or fewer.
4. For each hypothesis, replace all pixels of $S_i$ by the surface and compute $E_{ik}$ as in Eq. 11 over all unoccluded pixels of $S_i$. Occlusion test: map $p$ to $q = e_{bm}(p, D'_p)$ and follow $e_{mb}(q,d)$ for $d > D'_p$; $p$ is occluded if the line passes a pixel with disparity larger than $d$.
5. Take the cheapest hypothesis:

$$
F_i = F_{ik'} \quad\text{with}\quad k' = \arg\min_k E_{ik} \tag{17a}
$$

$$
D'_p = \begin{cases} F_i(p) & \text{if } p \in S_i \\ D_p & \text{otherwise.} \end{cases} \tag{17b}
$$

Upper bound $O(WHDN)$ with $N$ the maximum number of hypotheses; usually few pixels are segmented and $N$ is often 1, when no cost need be computed.

## Discontinuity preserving interpolation (II-E.3)

Invalid pixels are occlusions or mismatches, told apart during the left/right check: if the epipolar line of the invalid pixel does not intersect the disparity function $D_m$ it is occluded, otherwise mismatched (Fig. 5). Mismatched areas that are direct neighbours of occluded pixels are treated as occlusions. Valid disparities are propagated through neighbouring invalid areas along paths from 8 directions; all 8 values $v_{pi}$ are stored, and

$$
D'_p = \begin{cases} \mathrm{seclow}_i\, v_{pi} & \text{if } p \text{ is occluded,} \\ \mathrm{med}_i\, v_{pi} & \text{if } p \text{ is mismatched,} \\ D_p & \text{otherwise.} \end{cases} \tag{18}
$$

The second lowest value extrapolates the background into occlusions; the median uses all information and keeps discontinuities. A median filter may follow. $O(WH)$. The method is independent of the matcher; it needs the epipolar geometry and both disparity images.

# Huge images (§II-F)

Temporary memory for $C[\,]$, $S[\,]$ and others grows with image size and disparity range; 1 MPixel with several hundred disparities can exceed the available memory.

- **Internal tiling.** Overlapping tiles of the base image, each processed by II-A to II-C, merged before multi-baseline fusion. Overlap is needed because paths near a tile border come from one side only. Merging is a weighted mean of disparities: in the overlap, the quarter nearest a tile border gets weight 0 for that tile, the middle half blends linearly, the last quarter gets weight 1 (Fig. 6). The tile size is the largest that fits in memory.
- **External tiling.** For images of $10^9$ pixels or more (aerial pushbroom): overlapping tiles of, for example, 3000×3000 pixels; all steps including fusion and optionally post-processing per tile; merged like internal tiles; tiles can run in parallel on several computers.
- **Disparity range reduction.** With HMI, the full range is used at the lowest resolution; the range found there, extended by a fixed amount for small structures, is up-scaled and used at the next level.

# Fusion of disparity images (§II-G)

Special case: optical centres approximately in a plane and similar orientations (aerial imaging). A common plane parallel to the optical centres, coordinate system $R_o, T_o$ with origin in the plane and $z$ orthogonal to it, $x$-$y$ divided into equal cells. Each disparity image is reprojected orthographically, keeping the value closest to the camera on double mappings; the reprojections are fused by the median per cell. Disparities should not be interpolated before fusion. Holes left afterwards: segment the height data (as in II-E.1 with a predefined variation), fill holes within a segment by inverse distance weighted interpolation from the adjacent valid pixels, and holes between segments only from the segment with the lowest mean of bordering pixels (background extrapolation).

# Complexity and memory

| Part | Complexity (paper) |
|---|---|
| MI tables | $O(WH)$ |
| Aggregation | $O(WHD)$ |
| Selection and consistency check | $O(WHD)$ |
| Multi-baseline | $O(KWHD)$ |
| Peak removal, interpolation | $O(WH)$ |
| Intensity consistent selection | at most $O(WHDN)$ |
| Memory | $C[\,]$ and $S[\,]$, each $W\times H\times D$ 16-bit values |

Derived: $C$ and $S$ alone take $4\,WHD$ bytes, for example about 1.6 GB at 1 MPixel and $D = 400$.

# Parameters

| Parameter | Value in the paper |
|---|---|
| MI Gaussian kernel | small, 7×7 |
| MI table size | e.g. 256×256 |
| MI iterations / hierarchy | e.g. 3 (non-hierarchical); HMI: 3 at 1/16, then 1/8, 1/4, 1/2, 1 once each (Eq. 10) |
| $P_1$ | "usually 4" (stated in II-E.2, where it is reused as $\sigma_r$) |
| $P_2$, $P_2'$ | no value; $P_2 \ge P_1$ |
| Paths | at least 8, should be 16 |
| Cost width | $C_{max} < 2^{11}$, 16-bit $C$ and $S$ |
| Median filter | 3×3 |
| Consistency threshold | 1 |
| Multi-baseline interval | 1 pixel around the median |
| Peak filter threshold | 300 pixels for the aerial data; Middlebury value not given, lower for C-SGM |
| Mean Shift | $\sigma_r = P_1$, $\sigma_s = 5$, minimum segment 100 pixels; disparity segments of 12 pixels or fewer ignored |
| Interpolation | 8 directions |
| External tile | e.g. 3000×3000 |
| Tile blend | 25 % / 50 % / 25 % of the overlap |

# Reported results

All parameters were "selected for the best performance and kept constant" (§III-A).

## Middlebury (§III-A)

Tsukuba (384×288, 16 disparities), Venus (printed as 484×383, 32), Teddy and Cones (450×375, 64). Venus, Teddy and Cones are 9-image sets; image 2 is left, image 6 right, unlike the earlier publication [19]. Measure: percentage of unoccluded pixels whose disparity differs from ground truth by more than the threshold.

Table I (new Middlebury evaluation, October 2006; upper 8 of 24 entries):

| Threshold 1 px | Rank | Tsuk. | Venus | Teddy | Cones |
|---|---|---|---|---|---|
| AdaptingBP | 1.7 | 1.11 | 0.10 | 4.22 | 2.48 |
| DoubleBP | 2.3 | 0.88 | 0.14 | 3.55 | 2.90 |
| Segm+visib | 5.1 | 1.30 | 0.79 | 5.00 | 3.72 |
| SymBP+occ | 5.1 | 0.97 | 0.16 | 6.47 | 4.79 |
| **C-SGM** | 6.2 | 2.61 | 0.25 | 5.14 | 2.77 |
| RegTreeDP | 7.0 | 1.39 | 0.22 | 7.42 | 6.31 |
| AdaptWeight | 7.3 | 1.38 | 0.71 | 7.88 | 3.97 |
| **SGM** | 9.3 | 3.26 | 1.00 | 6.02 | 3.06 |

| Threshold 0.5 px | Rank | Tsuk. | Venus | Teddy | Cones |
|---|---|---|---|---|---|
| **C-SGM** | 3.6 | 13.9 | 3.30 | 9.82 | 5.37 |
| **SGM** | 5.0 | 13.4 | 4.55 | 11.0 | 4.93 |
| AdaptingBP | 5.3 | 19.1 | 4.84 | 12.8 | 7.02 |
| Segm+visib | 5.8 | 12.7 | 10.4 | 11.0 | 8.12 |
| DoubleBP | 7.1 | 18.7 | 7.85 | 14.3 | 11.9 |
| GenModel | 8.1 | 7.89 | 4.59 | 14.8 | 10.2 |
| SymBP+occ | 8.8 | 20.7 | 5.96 | 15.7 | 11.4 |
| CostRelax | 9.3 | 26.3 | 2.92 | 12.3 | 6.33 |

The author's claims: SGM and C-SGM are among the best at 1 px; at 0.5 px they are top-performing, which "seams to be a better sub-pixel performance" (sic). The statement is about the average rank: at 0.5 px other methods are lower on Tsukuba (GenModel, Segm+visib) and Venus (CostRelax). How "Rank" is computed is not stated.

- C-SGM recovers errors at untextured background. SGM puts foreground disparities between the arm and the leg of the Teddy, where no straight path reaches textured background. Mismatches left of Teddy come from repetitive texture and survive in C-SGM because its peak threshold is lower.
- Epipolar lines are computed point by point, an overhead for rectified images; aggregation uses SSE2. Teddy: 1.8 s (SGM) and 2.7 s (C-SGM) on a 2.2 GHz Opteron.

## Matching cost under radiometric changes (§III-B, Figs. 10-12)

SGM with BT, iterative MI and HMI; the right image is transformed, the left kept; mean error over the four pairs. Curve values below are read from the plots.

- Global linear scaling and gamma change (Fig. 10a, b): BT degrades very quickly; MI and HMI are almost constant and fail only when 8-bit storage has destroyed the information.
- Gaussian noise (Fig. 10c): all degrade; MI and HMI are better than BT at high noise (about 20 % against 35 % at 10 dB SNR); the curves meet near 20-25 dB, and above about 30 dB the error of BT is again slightly higher (about 5 % against 3.5 % at 50 dB).
- Different scaling of the two image halves (Fig. 10d, e): BT breaks down quickly, MI and HMI stay almost constant over most of the range.
- Linear darkening from the centre, mimicking vignetting (Fig. 10f): MI and HMI have more trouble than above but much less than BT.
- Art data set (courtesy of D. Scharstein), Fig. 12: with different exposures BT fails completely (near 100 % for the mixed pairs) while HMI is nearly unaffected; with different illumination HMI is affected too, less than BT.
- Teddy runtime: BT 1.5 s; MI with 3 iterations 4 s ("164 % slower"); HMI 1.8 s ("18 % slower").
- The author's conclusion: MI and HMI perform almost identically; BT is advisable only for images taken under exactly the same conditions; HMI is "always recommended".

## Post-processing (§III-C, Fig. 13)

Teddy images showing raw SGM, peak filtering, intensity and disparity segments, intensity consistent selection, occlusion/mismatch classification, interpolation and the error map at 1 px. Qualitative only; no numbers.

## Aerial frame images (§III-D)

Graz, Vexcel UltraCam, 54° field of view, panchromatic 11500×7500 (86 MPixel), block of 3×15 images, 900 m above ground, about 85 % overlap in flight direction and 75 % across, 8 cm/pixel, oriented by bundle adjustment with GPS/INS and ground control points. SGM with HMI and the Middlebury parameters except post filtering: peak threshold 300 pixels, no intensity consistent selection, no interpolation before fusion. Disparity range up to 2000 pixels; internal and external tiling with range adaptation. One image against 6 neighbours: about 5.5 hours on one 2.2 GHz Opteron; 22 CPUs for the 45 images. Results are qualitative (Figs. 14, 15).

## Aerial pushbroom images (§III-E)

High Resolution Stereo Camera (HRSC, DLR): nine 12-bit arrays of 12000 pixels, angles up to 20.5°, five panchromatic used for matching, flight height 1500-5000 m, 15-20 cm/pixel; epipolar lines are not straight and are computed during matching. Same parameters as III-D; matching within each flight strip. Cluster of 40 Opteron CPUs (2.0 and 2.2 GHz): 400 km² at 20 cm/pixel in three to four days (about 50 GB of height and image data); more than 20000 km² within a year. Results are qualitative (Fig. 16).

# Assumptions

1. Known epipolar geometry (§II-A). Hard.
2. Disparity changes of one pixel are common (slanted and curved surfaces) and larger jumps are discontinuities, often visible as intensity edges (§II-B).
3. For MI: corresponding intensities are related in a way that a joint histogram of the image (or tile) captures. The paper demonstrates global changes and some local ones (§III-B).
4. For II-E.2: the three assumptions listed there.
5. For II-E.3: known epipolar geometry and disparity images of both views.
6. For II-D: images rectified against each other so that disparities scale with the baseline factor.
7. For II-G: cameras approximately coplanar with similar orientation.

# Failure regime

- Untextured background behind foreground objects: fuzzy discontinuities (§II-E.2).
- Repetitive texture, low texture, reflections and noise: mismatches and peaks (§II-E.1, §III-A).
- Occlusions: no visibility or ordering constraint in the aggregation (§II-B); occlusions are found afterwards by the consistency check.
- BT cost under radiometric differences (§III-B). MI under strong local illumination changes (Fig. 12d).
- Near tile borders, paths come from one side only, giving lower accuracy or mismatches, critical in low texture (§II-F).

# Numerical sensitivity

- Penalties and costs share one scale: $P_1$, $P_2$ and $P_2'$ only mean something relative to the cost values, and the paper gives neither the cost scale $s$ nor $P_2$. It also uses $P_1$ as an intensity bandwidth (§II-E.2), which ties the cost scale to intensity units.
- $P_2 = P_2'/|\Delta I|$ is undefined for equal intensities; a clamp is needed (derived). With 8-bit integer images and $|\Delta I| \ge 1$, $P_2 \le P_2'$, and, after the clamp $P_2 \ge P_1$, the bound $C_{max}+P_2$ holds with $\max(P_1, P_2')$ in place of $P_2$ (derived).
- Subtracting $\min_k L_r(p-r,k)$ keeps $L_r$ within $C_{max}+P_2$ (Eq. 13).
- The sub-pixel parabola is an approximation for these costs (§II-C).

# Applicability

- Use when: dense disparity is needed with sharp object borders at $O(WHD)$ cost; images differ in exposure or radiometry (MI); images are very large or pushbroom with curved epipolar lines.
- Don't use when: the memory for two $W\times H\times D$ volumes is not available and tiling is not acceptable; no epipolar geometry is known.
- Compared against: AdaptingBP, DoubleBP, Segm+visib, SymBP+occ, RegTreeDP, AdaptWeight, GenModel, CostRelax (Table I); BT as matching cost (§III-B).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| scharstein2002-taxonomy | Middlebury comparison "is based on the taxonomy of Scharstein and Szeliski" (§I) | none (no page) | high | Stereo pipeline framework; source of the survey concept. |
| scharstein2002-taxonomy (Scanline Optimization) | "the approach is more similar to Scanline Optimization [1] than traditional Dynamic Programming solutions" (§II-B) | none (no page) | high | Eq. 12 is a path-wise optimisation without ordering or occlusion cost. |
| energy-minimization | Eq. 11 is "the energy E(D)"; global 2-D minimisation "is NP-complete for many discontinuity preserving energies [23]" (§II-B) | none (shared concept) | high | Candidate `prerequisites` entry. Reference [23] is Boykov, Veksler and Zabih 2001, not the registered boykov2001-graph-cut-segmentation. |
| epipolar-geometry | "Input images are assumed to have a known epipolar geometry, but it is not required that they are rectified" (§II-A) | none (shared concept) | high | Candidate `prerequisites` entry; rectification is not a hard prerequisite. |
| Birchfield and Tomasi [2] (not registered) | "One choice of pixelwise cost calculation" (§II-A) | none (no id) | high | Baseline cost. |
| Viola and Wells [4]; Kim, Kolmogorov and Zabih [6] (not registered) | MI "is insensitive to recording and illumination changes"; [6] "transformed the calculation of the joint entropy ... into a sum over pixels" (§II-A) | none (no id) | high | Building blocks of the MI cost. [4] is not the Viola-Jones detector. |
| Hirschmüller CVPR 2005 [19], CVPR 2006 [20] (not registered) | "This paper describes the Semi-Global Matching (SGM) method [19], [20]" (§I) | none (no id) | high | Earlier versions of the same method; SGM dates from 2005, while this source is the 2008 journal paper. |

# Connections

- Builds on: scharstein2002-taxonomy (registered, cited); [2], [4], [6], [23], [25] Mean Shift (not registered).
- Enables: the paper names digital surface models from aerial frame and pushbroom images (§III-D, E).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Venus is given as 484×383 (Fig. 7, p. 8); scharstein2002-taxonomy, Table 7, gives 434×383.
2. Fig. 13(f) caption: "Occlusions (black) and missm. (grey)"; the text says "Occlusions are black and other mismatches are white" (§III-C).
3. Fig. 3 updates the level as "$s = s - 1$" while $s$ is used as a down-scaling factor, and the hierarchy of Eq. 10 halves the resolution each level; $s$ would have to be a level index, with a down-scaling factor of $2^{s-1}$ (derived). Read literally from 16, the loop would visit 16 scales and the sum of Eq. 10 would be about 1.20, not 1.14. $s$ also denotes the cost scale factor (§II-B). Fig. 3 labels the cost calculation II-B, while the costs are defined in §II-A.
4. §III-B: 4 s against 1.5 s is called 164 % slower and 1.8 s against 1.5 s 18 % slower; the rounded times give 167 % and 20 %, so the percentages presumably come from unrounded times.
5. §II-C says the consistency check permits "one to one mappings only". Derived: with the tolerance of 1 in Eq. 15a, base pixels up to 2 columns apart can all pass against the same $D_{mq}$, so mappings need not be one to one; observed in the synthetic check above. On a surface whose disparity grows with $x$ this is systematic: at every step of the integer disparity two neighbouring base pixels share one $q$ and both pass, even with error-free maps. With tolerance 0 and integer disparities the surviving mapping is one to one.
6. §II-B: the 16-bit guarantee is attributed to the 11-bit scaling alone, without a condition on $P_2$ (derived, see "Integer implementation").
7. §III-B says "HMI performed better in all experiments" after saying MI and HMI are "almost identical"; in Fig. 10(f) HMI is above MI at small $s$ (read from plot). The comparison meant is presumably with BT.
8. §II-B: "the costs $L_r(p,d)$ are added to the values $S[b,d]$"; $b$ is the border pixel where the path starts, so $S[p,d]$ is meant (Eq. 14).
9. §II-E.2: a pixel is defined as occluded if another pixel with higher disparity maps to the same $q$, that is, if $e_{mb}(q,d)$ has disparity equal to $d$; the test given looks for a disparity "larger than $d$". Derived, checked on integer scanlines: the strict test misses the occluded pixel whose line meets only the edge of the foreground (every occluded pixel for an object one pixel wide), and it also marks pixels whose line passes behind a narrow object without a shared $q$. Testing for "at least $d$" finds all pixels of the definition.
10. Abstract and §IV give a runtime of "just 1-2s on typical test images"; §III-A gives 2.7 s for C-SGM on Teddy.
11. §IV: SGM "performs superior to all other methods" at 0.5 px. In Table I this holds for the average rank only, and on Teddy SGM equals Segm+visib (11.0).

# Not stated

- Values of $P_2$ or $P_2'$, the cost scale $s$, and whether $P_1$ is in scaled units.
- Number of paths (8 or 16) used for the reported results and timings.
- Handling of $d \pm 1$ outside the disparity range, and of the minimum at the range ends in the sub-pixel step.
- Which pixel precedes which in the 16-path "knight" directions (phase of the alternation). Derived: if every path starts at its border pixel with the horizontal step, some pixels are visited twice in one direction; fixing the phase by the parity of the image column or row gives the one visit per direction that the paper counts.
- The neighbourhood $N_p$ of Eq. 11.
- Rounding of $q$ when $D_{bp}$ is sub-pixel, in the warp and in Eq. 15.
- How double mappings are avoided when collecting correspondences for MI; logarithm base and the "very small number".
- Method of up-scaling the disparity between levels; how colour images would be matched.
- Peak filter thresholds for the Middlebury runs; margin of the disparity range reduction; height variation threshold in II-G.
- Quantitative effect of each post-processing step, of the number of paths, of adaptive $P_2$, and of the hierarchy start.
- Accuracy numbers for the aerial data sets.

# Atlas update plan

No dense stereo page exists. This paper warrants an algorithm page: a distinct method with a compact core (Eqs. 11-15) described on no current page. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: semi-global-matching
Type: algorithm
Category: geometry or depth (same family as the dense-stereo concept; `content/families.yaml` has no stereo family today)
Primary source: this paper
- Goal: dense disparity from two views with known epipolar geometry; approximate minimisation of Eq. 11.
- Algorithm: cost volume; Eq. 13 per direction; Eq. 14; minimum and parabola (mark formula as derived); $D_m$, 3×3 median, Eq. 15. MI cost (Eqs. 5-9) in a compact subsection with the hierarchy (Eq. 10).
- Implementation: 16-bit volumes; bound $C_{max}+P_2$; state that boundary handling in $d$ and the penalty values are implementer's choices.
- Remarks: 8 against 16 paths; no ordering or visibility constraint; streak-free intent against scanline DP; memory $O(WHD)$ and tiling; radiometric robustness of MI with the §III-B conditions; interpolation, Eq. 18. Date Table I (October 2006) if quoted.
- Relations: none to existing pages. Prerequisites candidates: epipolar-geometry, energy-minimization, and the dense-stereo concept once written.
- References: this paper; `scharstein2002-taxonomy`.

## NEW: dense-stereo-matching (concept, primary source scharstein2002-taxonomy)
- Add SGM as the semi-global row of the decision table: path-wise sum against scanline optimisation and 2-D global methods. The comparison with scanline optimisation rests on the statement in §II-B, not on an experiment in this paper.

## UPDATE: epipolar-geometry
Section: Where it appears (or equivalent)
- One sentence: dense matching can follow epipolar curves directly without rectification (§II-A, §III-E).

## UPDATE: image-pyramid
Section: none required
- No edit proposed; the hierarchy here estimates the MI tables only (§II-A).

# Provenance

- Introduction and related work, contributions: §I, pp. 1-2.
- $e_{bm}$, BT, MI, Eqs. 1-9, table construction: §II-A, pp. 2-3; Fig. 1, p. 2. Hierarchy, Eq. 10: p. 3.
- Eq. 11, adaptive $P_2$: §II-B, p. 3. Eqs. 12-14, paths, integer implementation, complexity: p. 4; Fig. 2.
- Selection, sub-pixel, $D_m$, median, Eq. 15: §II-C, pp. 4-5; Fig. 3, p. 5.
- Eq. 16: §II-D, p. 5. Peaks: §II-E.1, pp. 5-6. Eq. 17: §II-E.2, p. 6. Eq. 18, Fig. 5: §II-E.3, pp. 6-7.
- Tiling, Fig. 6: §II-F, p. 7. Fusion, Fig. 8: §II-G, p. 8.
- Middlebury, Table I: §III-A, pp. 8-9. Radiometry: §III-B, pp. 9-10, Figs. 10-12. Post-processing: §III-C, pp. 10-11, Fig. 13. Aerial: §III-D, E, pp. 11-13. Conclusion: §IV, pp. 12, 14.
