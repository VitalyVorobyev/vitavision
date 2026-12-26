---
paper_id: steger2001-similarity
title: "Similarity measures for occlusion, clutter, and illumination invariant object recognition"
authors: ["C. Steger"]
year: 2001
url: https://doi.org/10.1007/3-540-45404-7_20
created: 2026-12-26
relevant_atlas_pages: [fast-normalized-cross-correlation, hough-transform, image-pyramid, image-gradient, non-maximum-suppression, canny-edge-detector]
---

Cache edition note: the cached PDF is the author's version of the DAGM 2001 paper (seven pages, its own page numbers). Section and equation numbers below refer to it.

# Setting

Two-dimensional object recognition for industrial inspection: find a model, built from one image of the object inside a region of interest, in a search image, and report its pose. The similarity measures are formulated for an arbitrary 2-D affine transformation; the implemented system handles only Euclidean transformations (translation and rotation) (§2, §3).

Inputs: a model image with a region of interest; search images processed by the same feature extractor; user parameters (number of pyramid levels, angle range, optionally the angle step, score threshold $s_{min}$, optionally a noise threshold on the direction-vector length).
Outputs: all instances with score above $s_{min}$, each with translation to subpixel precision and rotation finer than the angle step (§3).

# Core idea

Do not binarise edges. Represent the model as points with direction vectors (for example the Sobel gradient) and the search image as a dense field of direction vectors. The score at a pose is the mean over model points of the cosine between the model direction and the image direction found there. Missing or covered features give directions that are on average unrelated, so they add nothing to the signed measures (Eq. 2-3), and the normalisation removes dependence on contrast. A pyramid search with an early-termination bound makes this fast enough for inspection.

# Claimed contributions

The paper has no enumerated list; these are the claims of the abstract, §1 and §5.

- C1: New similarity measures "are proposed, which are inherently robust against occlusion, clutter, and nonlinear" illumination changes (Abstract).
- C2: Extensions robust to global and to local contrast reversals (Abstract; Eq. 3-4).
- C3: Robustness also against "relatively large amount of defocusing" (§1).
- C4: An industrial-inspection recognition system using them, for Euclidean transformations, at video frame rate with accuracy 1/22 pixel and 1/12 degree on real images (§5).

# Algorithm

## Model and image representation (§2)

Model: points $p_i = (x_i, y_i)^T$ with direction vectors $d_i = (t_i, u_i)^T$, $i = 1..n$, preferably expressed relative to the centre of gravity of the model region or of the model points. Image: a direction vector $e_{x,y} = (v_{x,y}, w_{x,y})^T$ at every pixel. A linearly transformed model is $p'_i = A p_i$, $d'_i = A d_i$ with $A$ a $2\times2$ matrix; the translation is the image position $q = (x, y)^T$ at which the score is evaluated.

Note's inference: $d'_i = A d_i$ is correct for rotations, the case implemented. Gradient directions under a general affine map transform with $A^{-T}$, so the formula should not be carried over to anisotropic scaling or shear without checking.

## Similarity measures

Unnormalised (Eq. 1):
$$s = \frac1n\sum_{i=1}^n \langle d'_i, e_{q+p'}\rangle = \frac1n\sum_{i=1}^n \big(t'_i v_{x+x'_i,\,y+y'_i} + u'_i w_{x+x'_i,\,y+y'_i}\big).$$
Robust to occlusion and clutter when model and image come from the same edge or line filter, but not invariant to illumination because vector lengths depend on brightness.

Normalised (Eq. 2):
$$s = \frac1n\sum_{i=1}^n \frac{\langle d'_i, e_{q+p'}\rangle}{\|d'_i\|\cdot\|e_{q+p'}\|}.$$
Requires every edge to keep its contrast direction.

Global contrast reversal allowed (Eq. 3):
$$s = \left| \frac1n\sum_{i=1}^n \frac{\langle d'_i, e_{q+p'}\rangle}{\|d'_i\|\cdot\|e_{q+p'}\|} \right|.$$

Local contrast reversals ignored (Eq. 4), "in rare circumstances":
$$s = \frac1n\sum_{i=1}^n \frac{|\langle d'_i, e_{q+p'}\rangle|}{\|d'_i\|\cdot\|e_{q+p'}\|}.$$

Score properties (§2): a perfect match scores 1; the score roughly corresponds to the visible fraction of the model (50 % occlusion caps it, on average, at 0.5), so $s_{min}$ has an intuitive meaning. The paper states this for Eq. 2-4.

Note's inference: the statement does not hold for Eq. 4 when the direction vectors of missing features are random. For a uniformly random angle the mean of $|\cos\theta|$ is $2/\pi \approx 0.64$, not 0, so missing points still add to the score unless the noise threshold below zeroes them.

## Noise suppression (§2)

Set $1/\|e_{q+p'}\|$ to 0 when $\|e_{q+p'}\|$ is below a threshold that depends on the image noise and the filter. Without it, random noise directions add different amounts in different frames and the found pose of a partly occluded, static object jitters.

## Early termination (§2, Eq. 5)

For the partial sum after $j$ model points,
$$s_j = \frac1n\sum_{i=1}^j \frac{\langle d'_i, e_{q+p'}\rangle}{\|d'_i\|\cdot\|e_{q+p'}\|},$$
every remaining term is at most 1, so evaluation stops as soon as $s_j < s_{min} - 1 + j/n$.

Note's inference: for Eq. 3 the same bound applies to $|s_j|$, and for Eq. 4 to the partial sum of absolute values; the paper writes out only the Eq. 2 form. The paper has no heuristic that stops earlier than this exact bound.

## Offline model generation (§3)

1. Take the region of interest (user-drawn or from segmentation).
2. Build an image pyramid with $l_{max}$ levels (user choice).
3. For every level, generate the model for every rotation between $\phi_{min}$ and $\phi_{max}$. The angle step is chosen automatically (by a method similar to Borgefors' hierarchical chamfer matching) or by the user; each higher pyramid level doubles the step of the level below.
4. To get each rotated model, rotate the original image of that level and run feature extraction on the rotated image, because filters may be anisotropic. If the extractor is known to be isotropic, extract once per level and rotate the points and vectors instead.

Feature extractors named: Sobel or Canny edge detectors, line detectors (Steger 1998), Förstner corners. The implementation uses the Sobel filter for speed.

## Online search (§3)

1. Build the pyramid of the search image and apply the same filter at every level. No thresholding or segmentation of the search image.
2. Exhaustive search on the top level over all poses with all top-level models, using Eq. 2, 3 or 4 with early termination.
3. A potential match must exceed $s_{min}$ and be a local maximum among neighbouring scores.
4. Track candidates down the pyramid to the lowest level. The paper prefers breadth-first: a best-first heuristic is hard to define and depth-first is slower when all matches are wanted.
5. Refine: fit a second-order polynomial in the three pose variables $(x, y, \text{angle})$ to the $3\times3\times3$ scores around the maximum; coefficients by convolution with 3-D facet-model masks (2-D masks are given in Steger 1998).

# Assumptions

1. Hard: the object is planar or seen such that its image moves by the modelled 2-D transformation; the implemented system covers translation and rotation only, so scale and perspective changes are out (§3, §5).
2. Hard: the search image is filtered the same way as the model image (§2, §3).
3. Hard for Eq. 2: contrast direction of every edge matches between model and image; Eq. 3 and 4 relax this.
4. Soft: missing features produce directions that are uncorrelated and average to zero (see the note on Eq. 4 under Score properties). The paper notes this may not hold for a particular instance, for example with correlated noise (§2).
5. Soft: low noise, or a suitable noise threshold. The paper argues that lighting is controllable in inspection (§3).
6. Note's inference: "invariant to arbitrary illumination changes" (§2) holds for changes that keep gradient directions; a change that moves or removes intensity edges (cast shadows, specular highlights) changes the direction field.

# Failure regime

- Occlusion lowers the score roughly in proportion to the hidden part, so an instance occluded by more than about $1 - s_{min}$ is missed (follows from §2; for Eq. 4 only with the noise threshold, note's inference).
- Noise in unmatched regions makes the maximum move between frames unless the threshold of §2 is used.
- Scale change, anisotropic scaling and perspective are not handled by the implemented system; the paper lists similarity and affine transformations as future work (§5).
- The paper reports no experiment on false positives, breakdown occlusion, clutter level or noise level. Its only example is Fig. 1.

# Numerical sensitivity

- The normalisation divides by $\|e\|$; near-zero gradients must be zeroed, which the noise threshold does (§2).
- The angle step doubles from each pyramid level to the next higher one (§3). The paper gives no formula for the automatic step. Note's inference: the step must be fine enough for the score maximum to survive at the top level.
- Subpixel and subangle precision come from the quadratic fit, not from finer sampling (§3).
- The early-termination test is exact (it never rejects a pose whose full score would reach $s_{min}$), provided each term is at most 1 (note's inference from Eq. 5).

# Reported results

- "achieve an accuracy of 1/22 pixel and 1/12 degree on real images" (§5). The paper gives no experimental protocol, object, image size, noise level or error statistic for these two figures.
- "Euclidean transformations in real time" (Abstract) and "video frame rate" (§5). No timing table, hardware or image size.
- Fig. 1 (§4): a cog wheel modelled from a back-lit image is found three times in a front-lit image in which a fourth wheel occludes two of them.

# Applicability

- Use when: industrial alignment of 2-D objects under translation and rotation, with occlusion, clutter or strong illumination changes, from a single model image.
- Don't use when: the object changes scale or viewpoint substantially (not implemented here). Note's inference: also when it has little edge structure or deforms.
- Compared against (argument only, no experiments): normalised cross-correlation and SSD/SAD, chamfer matching (Borgefors), Hausdorff distance (Rucklidge; Olson and Huttenlocher's oriented variant), generalised Hough transform (Ballard).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| fast-normalized-cross-correlation | "ant to linear brightness changes but is very sensitive to clutter and occlusion as well as" nonlinear contrast changes, said of normalized cross correlation (§1) | compared_with | medium | Positioning by argument only; no experiment in the paper. The paper speaks of NCC as a similarity measure, not of Lewis's fast evaluation of it. Same problem: locating a template in an image. |
| ballard1981-generalized-hough | "curate estimates for the edge directions or a complex and expensive processing scheme," said of the GHT (§1) | none (no Atlas page for the generalised Hough transform) | medium | The paper grants that these approaches "are robust to occlusion as well as clutter" (§1); its objection is the edge-direction accuracy or the processing cost. `compared_with` would apply if a generalised-Hough page is written. |
| hough-transform | the same GHT passage (§1) | none | medium | The existing page is the Duda-Hart transform for lines and analytic curves, a different method from Ballard's generalised transform. |
| chamfer matching (Borgefors, not registered) | "occlusions because the distance to the nearest edge increases significantly if some of" the model edges are missing (§1) | none (no id, no page) | high | The automatic angle step follows a method similar to Borgefors'. |
| Hausdorff matching (Rucklidge, not registered) | It tries to remedy the chamfer shortcoming and is robust to stated fractions of occlusion and clutter, but an estimate "for m is needed to determine l, which is usually not available." (§1) | none (no id, no page) | high | $m$ is the number of image edge points. |
| oriented Hausdorff matching (Olson and Huttenlocher, not registered) | Adds the angle difference of edges; its multiple distance transforms make the "algorithm too computationally expensive for industrial inspection." (§1) | none (no id, no page) | high | |
| canny-edge-detector | "are edge detectors, e.g, the Sobel or Canny [4] operators." (§3) | none (data-flow) | high | Optional feature extractor; the implementation uses Sobel. |

# Connections

- Builds on: canny1986-edge (optional extractor), steger1998-curvilinear (line detector and facet masks), ballard1981-generalized-hough (cited alternative); Borgefors 1988, Tanimoto 1981 (pyramid template matching), not registered.
- Enables: ? (the paper states no downstream work).
- Refutes / supersedes: none stated in a form that meets Rule A.

# Atlas update plan

Relations below are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: shape-based-matching
Type: algorithm
Category: detection
Primary source: this paper (references: lewis1995-fast-ncc, ballard1981-generalized-hough, steger1998-curvilinear)

- Goal: locate a 2-D model under translation and rotation despite occlusion, clutter and nonlinear illumination change.
- Algorithm: `:::definition` of the point-and-direction model and Eq. 2; variants Eq. 3-4; early-termination bound (Eq. 5); offline model pyramid; top-level exhaustive search; breadth-first tracking; quadratic pose refinement.
- Implementation: the normalised score with early termination and the noise threshold.
- Remarks: score as visible fraction (not for Eq. 4 without the noise threshold, note's inference); noise threshold and pose stability; accuracy figures only with the caveat that no conditions are reported; rotation and translation only in the paper's system.
- The site's editor registers a `shape-match` tool; whether its implementation follows Eq. 2-5 must be checked in code before the page links it.
- Proposed relation (unconfirmed): `compared_with` `fast-normalized-cross-correlation`, confidence medium, caution "Argument in the paper's introduction; no head-to-head experiment." The `## When to choose` section belongs on the older page (`fast-normalized-cross-correlation`, 1995); both research notes exist.
- References: this paper.

## UPDATE: fast-normalized-cross-correlation
Section: Remarks, or a new `## When to choose` section if the relation is confirmed
- Gray-value correlation tolerates linear brightness change only and is sensitive to occlusion and clutter; gradient-direction matching addresses those (§1-§2). Note's inference: the price is that the object needs edge structure.

## UPDATE: image-pyramid
Section: Where it appears
- Coarse-to-fine template search with rotated models per level and the angle step doubling upward (§3). Link after the page exists.

## UPDATE: image-gradient
Section: Where it appears
- The normalised gradient direction is the matching feature (Eq. 2); small-magnitude gradients are zeroed (§2). Link after the page exists.

# Provenance

- Introduction and positioning: §1. Representation and Eq. 1-2: §2. Eq. 3-4, noise threshold, score interpretation, Eq. 5: §2. Model generation and search, facet refinement: §3. Fig. 1: §4 (figure on the last page). Accuracy figures and future work: §5.
- All five equations were checked against the rendered PDF pages.
