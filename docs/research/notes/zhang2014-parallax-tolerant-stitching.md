---
paper_id: zhang2014-parallax-tolerant-stitching
title: "Parallax-tolerant Image Stitching"
authors: ["F. Zhang", "F. Liu"]
year: 2014
url: https://www.cv-foundation.org/openaccess/content_cvpr_2014/papers/Zhang_Parallax-tolerant_Image_Stitching_2014_CVPR_paper.pdf
created: 2027-01-02
relevant_atlas_pages: [apap-image-stitching, lin-sva-stitching, gao-dual-homography-stitching, spatially-varying-image-stitching, homography, sift, canny-edge-detector, energy-minimization]
---

Cache edition note: the cached PDF (8 pages, printed pages 4321-4328) is the CVPR 2014 Open Access version from the Computer Vision Foundation, which says the authoritative version is in IEEE Xplore; the two were not compared. Page numbers below are the printed ones. The paper has no appendix. Bracketed numbers are the paper's own reference numbers.

# Setting

Stitching two images with large parallax, where one image is the input $I$, which is warped, and the other the reference image (§3.3.1). Large parallax here includes cases where the horizontal order of objects differs between the two views, so that one image would have to fold over to align with the other (§1, Fig. 1).

Output: a stitched image obtained from an alignment that is good in a local region of the overlap, followed by seam cutting and multi-band blending (§3).

# Core idea

The images need not be aligned over the whole overlap; it is enough that some local region exists where a seam can join them ("local stitching", §1, §3). A randomised search grows compact groups of SIFT matches around random seed points, fits a loose homography to each group, and scores it by the cost of a graph-cut seam computed on the difference of edge maps. The selected homography pre-aligns the input image, and a content-preserving mesh warp driven by the same matches refines the local alignment. Seam cutting [12] and multi-band blending [4] compose the result.

# Claimed contributions

- C1: "The main contribution of this paper is an efficient and robust stitching method that handles images with large parallax well" (§1).
- C2: a hybrid alignment model combining homography and content-preserving warping (Abstract, §3.1).
- C3: a randomised algorithm that searches for a homography and predicts its stitching quality from a plausible seam, without creating the stitching result (Abstract; §2; §3.2).
- C4: a seam-finding method on roughly aligned images that considers geometric alignment and image content (Abstract; §3.2).

# Alignment model (§3.1)

- A global 2D transformation warps the whole image and avoids some local distortion, but is too rigid for parallax; content-preserving warping [14, 24] is more flexible but often introduces local distortion. The method combines them.
- Default global model: homography (8 degrees of freedom; derived). A similarity transformation (4 degrees of freedom) can replace it to reduce perspective distortion (§3.1 "a homography by default"; §4.1, Fig. 5).
- Direction: the global model pre-warps the input image $I$ into $\bar I$, toward the reference image; the mesh warp then produces $\hat I$ from $\bar I$ (§3.3.1).
- The homography is fitted with "a slightly large fitness threshold" to group as many features as possible, so it does not fit the correspondences exactly; the mesh warp compensates (§3.1). The threshold value is not given.

# Randomised search (§3.3)

1. Detect and match SIFT features between the input images; compute edge maps.
2. Randomly select a seed feature point and add its spatially nearest neighbours one by one until the selected set cannot be fitted by a homography within a pre-defined threshold. Each feature point has a penalty value, the number of times it has been selected; selecting a point adds one. A valid seed has not been a seed before and has a penalty below the average penalty of all feature points.
3. Evaluate the best-fitting homography of step 2 with the seam score of §3.2. If it meets the quality threshold, go to step 4. Otherwise, if the average penalty value is low, go to step 2; else take the best homography found so far and go to step 4.
4. Pre-align with that homography and refine with content-preserving warping guided by the set of selected feature points.

Derived: at the first iteration all penalties are zero and no point is strictly below the average, so the rule as printed admits no first seed; an implementation has to define the initial case, and also the case in which no valid seed is left.

The fitting method for the homography, the match filter for SIFT, and the image in whose coordinates "nearest" is measured are not stated.

# Homography screening (§3.2.1)

Homographies that distort severely are discarded before the quality evaluation. With $C_i$ the four corners of the input image $I$ and $\bar C_i$ their images under $H$, the best-fitting similarity is

$$
\hat H_s=\arg\min_{H_s}\sum_{C_i}\lVert H_sC_i-\bar C_i\rVert^2,\qquad H_s=\begin{bmatrix}a&-b&c\\b&a&d\end{bmatrix}\qquad\text{(Eq. 3)}
$$

The distances between the corners transformed by $H$ and by $\hat H_s$ are summed; if the sum, "normalized by the image size", exceeds a threshold (default 0.01), the homography is discarded. The paper does not define "image size" (width, diagonal or area). Derived: if it is the width and the width is 1000 px, the four distances may sum to at most 10 px.

# Alignment quality: the seam score (§3.2)

The paper rejects the direct test (warp, refine, compare images) for three reasons: it does not predict whether a good seam exists, it ignores image content, and it would run the mesh warp inside the search. Instead only the homography is evaluated, on edges.

1. Down-sample the input images, to gain speed and tolerate small misalignment (factor not given).
2. Canny edge maps [5] of the inputs, low-pass filtered to tolerate small misalignment (filter not given).
3. $E_d$ = difference between the warped edge map and the reference edge map.
4. Graph cut, extending [12]: each pixel of the overlapping region is a node; for neighbouring nodes $s,t$

$$
e(s,t)=f_c(s)\,\lvert E_d(s)\rvert+f_c(t)\,\lvert E_d(t)\rvert\qquad\text{(Eq. 1)}
$$

$$
f_c(s)=\frac{1}{\sum_{P_i}g(\lVert P_s-P_i\rVert)+\delta}\qquad\text{(Eq. 2)}
$$

$P_i$ = position of a SIFT feature point, $P_s$ = position of pixel $s$, $g$ = a Gaussian function that propagates the effect of a feature to its neighbourhood (width not given), $\delta$ a small constant, default 0.01.

Purpose of $f_c$: where there is a SIFT feature, the later mesh warp can very likely improve alignment, so misalignment left by the homography is de-emphasised there. Derived: $f_c$ tends to $1/\delta=100$ far from all features and is small where features are dense.

The seam is found by graph cut and "the cost associated with this seam" scores the alignment. Not stated: whether the cost is normalised by seam length, the neighbourhood system, the source and sink constraints, the quality threshold, and which feature set (all detected, matched, or selected) enters Eq. 2.

# Content-preserving warping (§3.3.1)

The input image $I$ is divided into an $m\times n$ uniform grid mesh (values not given). $V_i$, $\bar V_i$, $\hat V_i$ are the vertices in $I$, in the pre-warp $\bar I$ and in the result $\hat I$. $\bar V_i$ are known; $\hat V_i$ are the unknowns.

**Local alignment term.** For each feature $P_j$ of $I$, the containing mesh cell is found, and the corresponding point $\bar P_j$ in $\bar I$ is written as a combination of the four vertices of the corresponding cell, with coefficients from inverse bilinear interpolation [10]. The same coefficients applied to $\hat V$ give $\hat P_j$.

$$
E_p=\sum_{j=1}^{n}\Big\lVert\sum_k\alpha_{j,k}\hat V_{j,k}-\tilde P_j\Big\rVert^2\qquad\text{(Eq. 4)}
$$

$n$ = size of the selected feature set (the same letter also counts grid cells), $\tilde P_j$ = corresponding feature point in the reference image.

**Global alignment term.**

$$
E_g=\sum_i\tau_i\lVert\hat V_i-\bar V_i\rVert^2\qquad\text{(Eq. 5)}
$$

The stated intent is that regions without feature points stay close to the pre-warp. The printed definition is: $\tau_i$ is binary, 1 if there is a feature point in the neighbourhood of $V_i$, otherwise 0 (see suspected misprint 1). The neighbourhood size is not given.

**Smoothness term**, the similarity constraint of Igarashi et al. [11]. For a triangle $\triangle\bar V_1\bar V_2\bar V_3$:

$$
\bar V_1=\bar V_2+u(\bar V_3-\bar V_2)+vR(\bar V_3-\bar V_2),\qquad R=\begin{bmatrix}0&1\\-1&0\end{bmatrix}\qquad\text{(Eq. 6)}
$$

$$
E_s(\hat V_i)=w_s\,\lVert\hat V_1-(\hat V_2+u(\hat V_3-\hat V_2)+vR(\hat V_3-\hat V_2))\rVert^2\qquad\text{(Eq. 7)}
$$

$u,v$ come from the pre-warped mesh, so each cell is encouraged to undergo a similarity transformation relative to the pre-warp, not to the input image. $E_s$ is summed over all vertices. $w_s$ is the saliency of the triangle, computed "using the same method as [14]" (not reproduced), to push distortion into less salient regions. Which triangles of the mesh are used is not stated.

**Total.**

$$
E=E_p+\alpha E_g+\beta E_s,\qquad\alpha=0.01,\;\beta=0.001\qquad\text{(Eq. 8, default values)}
$$

The problem is quadratic and solved with a standard sparse linear solver; the output mesh is rendered by texture mapping. Only the input image is warped; the pre-warp is aligned to the reference image.

# Composition (§3)

Seam cutting [12] between the aligned images, then multi-band blending [4]. Both are described as standard and off-the-shelf (Abstract, §4.1); their data terms, band count and settings are not given. The paper does not say whether the final seam uses the cost of Eq. 1.

# Experiments (§4)

Compared with Photoshop, AutoStitch, APAP [27] (code shared by its authors, followed by the same seam cutting and multi-band blending as in this method, since the code only aligns) and the authors' own implementation of seam-driven stitching (SEAM) [9]. The comparison is visual; no RMSE, PSNR, SSIM or other quality number is reported, and the number of test pairs is not stated. More results: http://graphics.cs.pdx.edu/project/stitch.

| Example | Photoshop | AutoStitch | SEAM | APAP | This method |
|---|---|---|---|---|---|
| Fig. 3 (street) | produced no result | ghosting, traffic light duplicated | traffic light duplicated (no local plane found by a homography) | reasonable result, but a pillar is distorted | no such artefacts |
| Fig. 4 (harbour) | duplicated the marked structure | ghosting and severe blurring | duplicated the marked structure | bends a straight line | free of these artefacts |

The authors also state that the method works on all examples reported in the APAP paper (§4.1).

**Selected versus best-fitting homography (§4.1).** Measured as the distance between the transformed image corners under the two homographies, for images 1000 px wide: over 75 % of the examples on the project website have an average corner distance above 36 px; the median is around 60 px. The authors take this as confirmation that the method uses different homographies from the best-fitting ones. How the best-fitting homography is computed is not stated. Derived: this shows that the selected homography differs, not that the result is better. No experiment relates the seam score to the quality of the final result or separates the seam score from the mesh warp; the evidence that local alignment suffices is the visual comparison of Figs. 1, 3 and 4 and the earlier observation of [9].

**Homography versus similarity (§4.1, Fig. 5).** Because only a loose local fit is needed, a more restrictive transformation can sometimes be used; in Fig. 5 a homography gives noticeable perspective distortion and a similarity reduces it. No rule for choosing between them is given.

**Running time (§4.1).** The alignment step (local homography search and content-preserving warping) typically takes 20 to 40 seconds for two images of width 1000 px on a desktop with an Intel i7 CPU and 8 GB memory. The other steps are not timed.

# Parameters (all as stated)

| Symbol | Default | Where |
|---|---|---|
| $\delta$ in $f_c$ | 0.01 | §3.2 |
| screening threshold | 0.01 (normalised corner distance sum) | §3.2.1 |
| $\alpha$ (weight of $E_g$) | 0.01 | §3.3.1 |
| $\beta$ (weight of $E_s$) | 0.001 | §3.3.1 |

$E_p$ has weight 1.

# Assumptions

1. Hard: there exists a local region of the overlap that can be aligned well enough for a seam to pass (§4.1).
2. Soft: with very large parallax, the scene offers non-salient regions that need not be well aligned (§4.1).
3. Soft: the homography aligns the local region closely enough that only a small mesh adjustment is needed (§3.1, §3.2).
4. Method-level: enough SIFT matches exist, spatially compact, to seed and fit a local homography (§3.3).
5. Scope: the method is described for two images, one of them the reference (§3.3.1). Extension to more images and the choice of reference are not discussed.

# Failure regime

- Very large parallax together with salient structures everywhere: there is often no local region that can be aligned, and no non-salient region to absorb the error, so the method "sometimes cannot work" (§4.1). The failure cases are on the project website, not in the paper.
- A homography for initial alignment can leave noticeable perspective distortion (§4.1, Fig. 5(a)).

# Numerical sensitivity

- The seam score is computed on down-sampled, low-pass-filtered edge maps to tolerate small misalignment (§3.2).
- $\delta$ bounds $f_c$ where no feature is near (Eq. 2).
- The screening threshold depends on the undefined normalisation by image size (§3.2.1).
- The mesh system is quadratic and sparse (§3.3.1).

# Applicability

- Use when: two images with large parallax, where a single homography or a warp over the whole overlap gives ghosting or distortion (§1).
- Don't use when: parallax is very large and the images are full of salient structures (§4.1). The result joins the images along a seam; the paper does not claim a geometrically consistent alignment of the whole overlap (§1, §3).
- Compared against: Photoshop, AutoStitch, APAP, SEAM (visually).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| apap-image-stitching | spatially varying methods [13, 27] "still cannot handle images with large parallax" (§2); visual comparison, Figs. 1, 3, 4 | compared_with | medium | Compared by pictures only, no measured quantity. APAP is the older method and would host the comparison; Figs. 3-4 use the same seam cut and blending for APAP. |
| brown2007-panoramic-stitching | AutoStitch "could not align two images well using a global 2D transformation" (§4); Figs. 1, 3, 4 | none | medium | Two-image alignment under parallax only, outside the rotation-only assumption of AutoStitch, and by pictures only. |
| lin-sva-stitching | same §2 sentence as for APAP; Fig. 1 shows only APAP | none | medium | No experiment with this method. |
| gao-dual-homography-stitching | "requires the scene content can be modeled by two planes [8]" (§2) | none | high | Historical page; no compared_with. |
| kwatra2003-graphcut-textures | "We extend the graph-cut seam finding method [12] to find a plausible seam" (§3.2) | feeds_into (from planned graphcut-textures) | high | Also used for the final composition (§3). |
| burt1983-multiresolution-spline | "employ a multi-band blending algorithm to create the final stitching result [4]" (§3) | none (prerequisite) | high | Off-the-shelf final step, used unchanged. |
| sift | "we first detect SIFT feature points and match them between two images [15]" (§3) | none (prerequisite) | high | Used unchanged as input. |
| canny-edge-detector | edge maps "using the Canny edge detection method [5]" (§3.2) | none | high | Used unchanged inside the seam score. |
| spatially-varying-image-stitching | "employs a variation of spatially-varying warping method, but only uses it to align input images over a local overlapping region" (§2) | none (prerequisite) | high | |
| igarashi2005-arap | "We use the quadratic energy term from [11] to encode the similarity transformation constraint" (§3.3.1) | none (no page) | high | Source of Eqs. 6-7. |
| Liu, Gleicher, Jin, Agarwala 2009 [14] (not registered) | content-preserving warping used in video stabilisation; saliency "using the same method as [14]" (§3.3.1) | none (no id) | high | Origin of the mesh warp and of $w_s$. |
| Gao, Li, Chin, Brown, seam-driven stitching, Eurographics 2013 [9] (not registered) | the observation that the best-fitting homography is not necessarily optimal "inspired our work" (§2) | none (no id) | high | Compared as SEAM; that method builds full results for each candidate and is described as slow. |

# Connections

- Builds on: kwatra2003-graphcut-textures, burt1983-multiresolution-spline, lowe2004-sift, canny1986-edge, igarashi2005-arap (registered and cited); content-preserving warps [14] and seam-driven stitching [9] (not registered). Multi-perspective panorama work [20, 28, 16, 6, 19, 1, 26, 18] "inspired our work" through the idea that images need not align over the whole overlap (§2).
- Enables: not stated.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Eq. 5, definition of $\tau_i$. The text says the term keeps "the regions without feature points" close to the pre-warp and that $\tau_i$ "provides flexibility for local alignment", but then sets $\tau_i=1$ if there is a feature point near $V_i$ and 0 otherwise. As printed the term anchors the vertices near features and leaves feature-free regions free, the opposite of both statements. The two values have to be interchanged to match the intent (derived): it needs $\tau_i=0$ near a selected feature and 1 elsewhere. On a small synthetic mesh the printed values let the feature-free vertices drift with the features (median shift 8 px for a 7 px feature correction), the interchanged values keep them in place (median below 0.1 px) and fit the features better.
2. After Eq. 4, $\hat V_{j,k}$ is a vertex of "the mesh cell that contains $\hat P_j$". $\hat P_j$ is the unknown output position; the cell and the coefficients are fixed by $P_j$ and $\bar P_j$ (derived from the preceding paragraph). Harmless: a homography maps the cell of $P_j$ onto the cell of $\bar P_j$, and $\hat P_j$ is built from the four vertices of the same cell, so all three sentences name one cell index.
3. $n$ denotes both a grid dimension ($m\times n$) and the number of selected features in Eq. 4.
4. Eq. 7 is written as $E_s(\hat V_i)$ but depends on the three vertices of a triangle; the assignment of triangles to vertices is not given.
5. Step 2 of the search: the seed condition, a penalty score "below the average penalty value of all the feature points", admits no point when all penalties are zero (derived).
6. The screening threshold 0.01 is strict if "image size" is a length and very loose if it is an area, and Fig. 5(a) shows "noticeable" perspective distortion from a homography used in the method; the text does not say whether screening was applied to that example.

# Not stated

- Grid size $m\times n$ or cell size in pixels.
- Homography fitting method and fitness threshold; quality threshold of the seam score; the level of average penalty that ends the search; number of iterations.
- Down-sampling factor, low-pass filter, Canny thresholds, width of the Gaussian $g$, neighbourhood for $\tau_i$.
- Graph neighbourhood, whether each neighbouring pair is counted once or twice (Eq. 1 is symmetric in $s,t$), terminal constraints, normalisation of the seam cost.
- Pixel coordinate origin and any coordinate normalisation for the homography or the mesh system.
- Normalisation "by the image size" in screening.
- Saliency formula and triangulation for $E_s$.
- SIFT matching criterion and outlier removal before the search.
- Choice of reference image; more than two images; exposure or gain compensation.
- Settings of the final seam cut and of multi-band blending.
- Quantitative quality measure; number of test pairs; software released; time of the individual steps.

# Atlas update plan

No page for this method exists. It is a distinct alignment strategy (local alignment chosen by a seam score) and warrants an algorithm page (planned slug of wave 14). No relation is confirmed, so no `Relations:` line is recorded; candidates are in "Stated relations".

## NEW: parallax-tolerant-stitching
Type: algorithm
Category: image stitching
Primary source: this paper
- Goal: stitch two images with large parallax by finding an alignment that admits a seam, not one that aligns the whole overlap.
- Algorithm: seed-and-grow search; screening (Eq. 3); edge-difference seam score (Eqs. 1-2); mesh warp (Eqs. 4-8) with the $\tau_i$ issue written out; seam cut and multi-band blending.
- Implementation: defaults $\delta=0.01$, screening 0.01, $\alpha=0.01$, $\beta=0.001$; state that grid size, thresholds and the Gaussian width are implementer's choices.
- Remarks: homography or similarity for pre-alignment; 20-40 s at 1000 px width on the stated machine; qualitative evidence only; failure with very large parallax and salient structure everywhere; two images only.
- References: this paper; `kwatra2003-graphcut-textures`, `burt1983-multiresolution-spline`, `igarashi2005-arap`, `zaragoza2013-apap`.

## UPDATE: apap-image-stitching
Section: Remarks, or "When to choose" if the relation is confirmed
- Zhang and Liu 2014 report, on visual examples with large parallax, that aligning the whole overlap with a spatially varying warp can distort salient structure, and propose local alignment with a seam instead (§2, §4, Figs. 1, 3, 4). Both notes exist (`zaragoza2013-apap`).

## UPDATE: spatially-varying-image-stitching
Section: after the 2011-2013 methods
- The change of objective from aligning the whole overlap to aligning a region where a seam can pass (§1, §3). The page's summary dates its lineage to 2011-2013.

# Provenance

- Problem, local stitching, contributions: Abstract, §1, pp. 4321-4322; Fig. 1, p. 4322.
- Related work: §2, pp. 4322-4323.
- Pipeline, SIFT, randomised idea: §3, p. 4323. Model choice: §3.1, p. 4323.
- Seam score: §3.2, pp. 4323-4324 (Eqs. 1-2). Screening: §3.2.1, p. 4324 (Eq. 3). Fig. 2, p. 4324.
- Search steps: §3.3, pp. 4324-4325. Mesh warp: §3.3.1, p. 4325 (Eqs. 4-8).
- Experiments: §4, p. 4326; Figs. 3-4, pp. 4326-4327. Discussion, corner distances, failure, timing: §4.1, pp. 4326-4327.
- Conclusion: §5, p. 4327. Fig. 5 and references: p. 4328.
