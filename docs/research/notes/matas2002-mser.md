---
paper_id: matas2002-mser
title: "Robust Wide Baseline Stereo from Maximally Stable Extremal Regions"
authors: ["J. Matas", "O. Chum", "M. Urban", "T. Pajdla"]
year: 2002
url: https://bmva-archive.org.uk/bmvc/2002/papers/113/full_113.pdf
created: 2027-01-01
relevant_atlas_pages: [feature-matching, feature-descriptors, epipolar-geometry, ransac, fundamental-matrix-eight-point]
---

Cache edition note: the cached PDF (10 pages, BMVC 2002, doi 10.5244/C.16.36, printed page numbers 384-393) is the conference paper. The journal version (Image and Vision Computing 22(10), 2004) was not read; nothing here is taken from it. The paper has no appendix. Page, section and table numbers below are those of the cached file. Bracketed numbers such as [16] are the paper's own reference numbers.

# Setting

Wide-baseline stereo: establishing correspondences between two images of a scene taken from different viewpoints, possibly with different cameras and illumination, and estimating the epipolar geometry (abstract, §1). The test images are from an uncalibrated camera (§1). The authors argue that in the wide-baseline case local deformations need a full affine model, so regions of a fixed shape (rectangles, circles) cannot be compared (§1). The elements put into correspondence are regions of data-dependent shape, called distinguished regions (DRs) (§1).

The detector takes an image $I: D \subset \mathbb{Z}^2 \to S$ with $S$ totally ordered; the paper uses $S=\{0,\dots,255\}$ and notes that real-valued images also qualify (Table 1). It returns maximally stable extremal regions, each represented by the position of a local intensity minimum (or maximum) and a threshold (§2, p. 387).

# Core idea

A connected set of pixels whose intensities are all strictly below (or all strictly above) those of every pixel on its outer boundary is an extremal region. These are the connected components of the thresholded images over all thresholds. Along a nested sequence of such regions, those whose area changes least, relative to their own size, between $\Delta$ steps below and $\Delta$ steps above are the maximally stable ones (Table 1, §2). No global or "optimal" threshold is chosen; several nested regions can be output at one place (§2, p. 388).

# Claimed contributions

- C1: "The three main novelties are: the introduction of MSERs, robust matching of local features and the use of multiple scaled measurement regions." (§5)
- C2: Extremal regions as a new set of distinguished regions, closed under continuous (and thus perspective) transformation of image coordinates and under monotonic transformation of intensities (§1, abstract).
- C3: An efficient (near linear complexity) and practically fast detection algorithm for an "affinely-invariant stable subset of extremal regions" (§1).
- C4: A robust similarity measure to replace the Mahalanobis distance when establishing tentative correspondences (§1, §3).
- C5: Steps after RANSAC that raise the number of matched regions and the precision of the epipolar geometry, with a final average inlier distance from the epipolar line below 0.1 pixel (§1).

# Definitions (Table 1, p. 386)

**Adjacency.** $A \subset D \times D$; the paper uses 4-neighbourhoods,

$$
pAq \iff \sum_{i=1}^{d} |p_i - q_i| \le 1 .
$$

As printed this includes $p=q$.

**Region.** "$\mathcal{Q}$ is a contiguous subset of $D$, i.e. for each $p,q \in \mathcal{Q}$ there is a sequence $p, a_1, a_2, \dots, a_n, q$ and $pAa_1$, $a_iAa_{i+1}$, $a_nAq$." The printed text does not require $a_i \in \mathcal{Q}$ (see misprint 1).

**(Outer) region boundary.**

$$
\partial\mathcal{Q} = \{ q \in D \setminus \mathcal{Q} : \exists p \in \mathcal{Q} : qAp \}.
$$

**Extremal region.** A region $\mathcal{Q} \subset D$ such that for all $p \in \mathcal{Q}$, $q \in \partial\mathcal{Q}$:

- $I(p) > I(q)$: maximum intensity region (brighter than its boundary), or
- $I(p) < I(q)$: minimum intensity region (darker than its boundary).

Both inequalities are strict. Derived: the whole domain $D$ has an empty boundary and qualifies vacuously.

**Maximally stable extremal region.** Let $\mathcal{Q}_1, \dots, \mathcal{Q}_{i-1}, \mathcal{Q}_i, \dots$ be a sequence of nested extremal regions, $\mathcal{Q}_i \subset \mathcal{Q}_{i+1}$. $\mathcal{Q}_{i^*}$ is maximally stable iff

$$
q(i) = \frac{|\mathcal{Q}_{i+\Delta} \setminus \mathcal{Q}_{i-\Delta}|}{|\mathcal{Q}_i|}
$$

has a local minimum at $i^*$.

- $|\cdot|$: cardinality, in pixels.
- $i$: position in the nested sequence.
- $\Delta \in S$: "a parameter of the method".
- Numerator: pixels gained from index $i-\Delta$ to index $i+\Delta$, a symmetric window. Derived: by nesting it equals $|\mathcal{Q}_{i+\Delta}| - |\mathcal{Q}_{i-\Delta}|$, so $q \ge 0$.
- Denominator: area at the centre of the window.
- The criterion is a local minimum of $q$ along the sequence. No upper bound on the value of $q$ is stated.

## Two readings of the index $i$ (derived)

The sentence $\Delta \in S$, and §2 ("the area of each connected component as a function of intensity", "intensity levels that are local minima ... are selected as thresholds"), make $i$ an intensity threshold and $\Delta$ a number of grey levels. Then $\mathcal{Q}_i$ is often equal to $\mathcal{Q}_{i+1}$, and the printed $\subset$ has to be read as $\subseteq$. If $i$ instead numbered only the distinct regions (strict inclusion), $\Delta$ would not be an intensity value. The text supports the first reading.

# Enumeration of extremal regions (§2, pp. 386-388)

Informal description: threshold the image at every $t$; pixels below $t$ are "black", pixels above or equal are "white". Black spots at local intensity minima appear, grow and merge until the image is black. The set of all connected components of all frames is the set of all regions of one polarity; the other polarity is obtained by inverting the intensity of $I$ and running the same process (§2, p. 387).

Derived: with this convention the components of $\{I < t\}$ are exactly the regions that satisfy the strict condition $I(p) < I(q)$, with $t = \min_{\partial\mathcal{Q}} I$ the largest threshold at which $\mathcal{Q}$ is still a component.

Algorithm:

1. Sort the pixels by intensity. $O(n)$ by BINSORT when the range of values is small, e.g. $\{0,\dots,255\}$.
2. Place pixels in the image "either in decreasing or increasing order", maintaining the list of connected components and their areas by union-find. The authors' union-find implementation is $O(n \log\log n)$. A footnote says faster, more complex connected-component algorithms exist with $O(n\,\alpha(n))$, $\alpha$ the inverse Ackermann function (printed "Ackerman"), $\alpha(n) \le 4$ for all practical $n$.
3. Record the area of each component as a function of intensity. A merge "is viewed as termination of existence of the smaller component and an insertion of all pixels of the smaller component into the larger one".
4. Select the intensity levels that are local minima of the rate of change of the area function as thresholds producing MSERs.

Reported time: "MSER detection takes only 0.14 seconds on a Linux PC with the Athlon XP 1600+ processor for an 530x350 image ($n = 185500$)" (§2). The abstract calls this near frame rate. Whether the figure covers one polarity or both is not stated.

Complexity status: the $O(n)$ sort and the $O(n\log\log n)$ union-find are stated with a reference to Sedgewick [12], not proved. The cost of evaluating $q$ and of finding its minima is not discussed.

## Relation to watershed and thresholding (§2, Notes)

The algorithm's structure is "essentially identical" to that of an efficient watershed algorithm [17] (Vincent and Soille); the outputs differ. Watershed partitions $D$ and looks at the thresholds where regions merge; those are of little interest for MSER because the area jumps there. MSER looks for a range of thresholds that leaves the watershed basin effectively unchanged. Every extremal region is a connected component of a thresholded image; the MSER output is not a binarised image.

## Check on a synthetic image (derived; this note's own run, not a result of the paper)

Setup: 64×64 image, background 200, five smooth dark blobs (two of them nested), Gaussian noise $\sigma = 2$, rounded to integers; 4-adjacency; union-find sweep over $t = 1..256$ of $\{I<t\}$; at a merge the sequence continues in the larger component; a local minimum of $q$ is a run of equal values strictly below both neighbours, reported at its middle. The last two choices are this note's, because the paper does not state them.

- The sweep gave the same components as a flood fill at all 256 thresholds; all 867 distinct components satisfy $\max_{\mathcal{Q}} I < \min_{\partial\mathcal{Q}} I$.
- With intermediate pixels $a_i$ allowed outside $\mathcal{Q}$, as Table 1 is printed, the union of two disjoint components (149 and 120 pixels) also satisfies the extremal condition.
- $\Delta = 1, 5, 10$ gave 84, 64 and 50 local minima. At $\Delta = 10$, 7 of the 50 had $q > 0.5$ and the largest was 1.107: a local minimum of $q$ alone does not bound the change of area.
- Adding 10 grey levels to the image left the 64 regions at $\Delta = 5$ unchanged.
- Doubling the contrast of an image quantised to 0..127 left the set of extremal regions identical, but not the MSERs at fixed $\Delta$: 31 regions became 43 with 6 in common ($\Delta = 2$), and 27 became 92 with 14 in common ($\Delta = 5$). Doubling $\Delta$ together with the contrast restored the same selection exactly.

# Claimed properties and their support

| Property (wording) | Where | Support in the paper |
|---|---|---|
| Extremal regions closed under continuous (thus projective or perspective) transformation of image coordinates | abstract, §1 | Asserted. No proof; no discussion of pixel-grid resampling. |
| Extremal regions closed under monotonic transformation of intensities | abstract, §1 | Asserted; follows from the definition using only order (derived: strictly increasing maps preserve each polarity, strictly decreasing maps swap the two; a map that merges grey levels, such as saturation or requantisation, leaves only a subset of the regions). |
| MSER "invariance to affine transformation of image intensities" | §2 list, §5 | Asserted. Derived: holds for an added offset; for a contrast scale $a$ it holds only if $\Delta$ is scaled by $a$ as well (see the synthetic check), under the threshold reading of $i$. Among strictly increasing maps of integer grey levels, only offsets satisfy $\varphi(t+\Delta) = \varphi(t)+\Delta$ for all $t$. |
| MSER "covariance to adjacency preserving (continuous) transformation $T: D \to D$" | §2 list | Asserted. Derived: in a continuous setting the area ratio in $q$ is unchanged by affine maps, which scale all areas by one factor; under a projective map the factor varies over the region, so selection is not exactly preserved. |
| Stability: only regions whose support is "virtually unchanged over a range of thresholds" are selected | §2 list | By construction. §5 says stability "was demonstrated experimentally", but no stability or repeatability measurement is reported. |
| Multi-scale detection, since no smoothing is involved | §2 list | Argued. |
| All extremal regions enumerated in $O(n\log\log n)$ | §2 | Stated for the union-find used; reference [12]. |
| Practically fast | §2 | One timing on one image (0.14 s). |
| Applicability to any totally ordered pixel values, even high-dimensional images | §2 | Remark; no experiment. |

# The wide-baseline pipeline (§3, pp. 388-389)

## Distinguished regions

MSERs computed on the intensity image ("MSER+") and on the inverted image ("MSER-").

## Measurement regions

A measurement region (MR) of any size can be attached to a DR if the construction is affine-covariant. Small MRs are more likely to be planar and not to cross a depth or orientation discontinuity, but are less discriminative; the best size depends on the scene and differs per DR. Tuytelaars et al. [16] double the elliptical DR.

The paper uses four scales: the DR itself, and the convex hull of the DR scaled 1.5, 2 and 3 times.

## Invariant description

Rotational invariants based on complex moments, computed after applying a transformation that diagonalises the covariance matrix of the DR; "in combination, this is an affinely-invariant procedure". Combining rotational with affinely invariant generalised colour moments [8] gave a similar result. On their own the affine colour invariants failed on problems with a large scale change.

The paper does not use local affine frames.

## Robust matching (voting)

Terms: a good measurement comes from an almost planar patch with a stable description; a corrupted one is unstable, or comes from a non-planar surface or a depth or orientation discontinuity.

For each measurement $M_A^i$ on region $A$: find the $k$ regions $B_1,\dots,B_k$ of the other image whose $i$-th measurements $M^i_{B_1},\dots,M^i_{B_k}$ are nearest to $M_A^i$, and cast one vote for each pair $(A, B_j)$. Votes are summed over all measurements. The DRs with the largest number of votes are the candidates for tentative correspondences.

- 216 invariants at each scale, 864 measurements in total, $i \in [1,864]$ (4 scales × 216).
- $k$ = 1 % of the number of regions, found experimentally to give good results.
- No probabilistic analysis: the authors only suppose that corrupted measurements spread their votes randomly and that good ones are more likely to vote for correct matches.
- The stated reason for not using the Mahalanobis distance: it is not robust, so one corrupted measurement can make matching fail, which "happened in the experiments reported below". No comparison figures are given.

## Tentative correspondences by correlation

The invariant description is only a preliminary test. Final selection: apply the transformations that diagonalise the DR covariance matrices, then correlate the resulting circular regions over all relative rotations, computed in polar coordinates for different circle sizes. The acceptance threshold is not stated.

## Rough epipolar geometry

RANSAC on the centres of gravity of the DRs.

## Refinement and fine epipolar geometry

1. For pairs of DRs consistent with the rough geometry, compute an affine transformation: correspondence of the covariance matrices fixes it up to a rotation; the rotation is determined from epipolar lines.
2. Keep only the pairs whose transformed images correlate above a threshold.
3. Run RANSAC again "with a very narrow threshold".
4. Add to the RANSAC inliers the DR pairs whose convex-hull centres are consistent with the epipolar geometry. Reason given: small differences between DRs often make centres of gravity inconsistent with the fine geometry, while hull centres are precise enough.
5. The final geometry is estimated linearly by the eight-point algorithm, without bundle adjustment or radial distortion correction.

No numerical value is given for the correlation threshold or for either RANSAC threshold.

# Reported results (§4)

Six image pairs:

| Pair | What it tests (§4) |
|---|---|
| Bookshelf (Fig. 1) | very large scale change; corresponding DRs cover a small part of the left view |
| Valbonne (Fig. 2) | outdoor, repetitive bricks, small common part; used in [10, 9] |
| Wash (Fig. 3) | large translation and rotation, ordering constraint violated, objects on different backgrounds; from [16] |
| Kampa (Fig. 4) | urban outdoor, changing sky, repeating windows |
| Cylindrical Box (Fig. 5) | metal box on textured floor: non-planar surface, illumination change, specular reflection, second image taken with flash (which "strongly decreases the number of MSER +") |
| Shout (Fig. 5) | illumination with different spectral power distribution and light positions; from [16] |

**Table 2: number of DRs (left image × right image) and tentative correspondences (TC).**

| Pair | MSER- | MSER+ | TC |
|---|---|---|---|
| Bookshelf | 511 × 908 | 349 × 488 | 85 |
| Valbonne | 906 × 1012 | 761 × 950 | 49 |
| Wash | 1026 × 714 | 542 × 448 | 171 |
| Kampa | 1015 × 914 | 659 × 652 | 303 |
| Cyl. Box | 1043 × 627 | 788 × 39 | 63 |
| Shout | 298 × 348 | 80 × 93 | 151 |

**Table 3.** "rough EG": tentative correspondences consistent with the rough geometry. "EG + corr": correspondences consistent with the rough geometry that passed the correlation test. "fine EG": final number of correspondences. $d_\perp$: average distance from epipolar lines. "miss": mismatches, found manually.

| Pair | TC | rough EG | rough $d_\perp$ | EG + corr | fine EG | fine $d_\perp$ | miss |
|---|---|---|---|---|---|---|---|
| Bookshelf | 85 | 25 | 0.48 | 151 | 63 | 0.09 | 1 |
| Valbonne | 49 | 27 | 0.17 | 180 | 82 | 0.08 | 0 |
| Wash | 171 | 42 | 0.34 | 220 | 86 | 0.08 | 2 |
| Kampa | 303 | 78 | 0.34 | 422 | 185 | 0.08 | 2 |
| Cyl. Box | 63 | 23 | 0.15 | 102 | 67 | 0.09 | 3 |
| Shout | 151 | 44 | 0.43 | 220 | 86 | 0.08 | 1 |

- The paper notes that the ratio of TC to rough EG determines the speed of RANSAC. Derived: the inlier fraction rough EG / TC ranges from 25 % (Wash) to 55 % (Valbonne).
- Distances are in pixels (§1, §3: "below 0.1 pixel"; abstract: "inter-pixel distance").
- Derived: fine $d_\perp$ is measured on the correspondences selected by consistency with that same geometry; there is no ground truth or held-out set.
- Abstract and §5 state a scale change of 3.5×, present in the test problems together with illumination change, out-of-plane rotation, occlusion, locally anisotropic scale change and 3D translation of the viewpoint. The body does not say which pair has the 3.5×.

# Assumptions

1. Pixel values are totally ordered (Table 1). Hard.
2. The DR's pre-image, and for larger MRs its surroundings, is nearly planar and crosses no depth or orientation discontinuity (§3). Soft: robust voting is meant to absorb corrupted measurements.
3. Local deformation between views is modelled as affine (§1).
4. Corrupted measurements vote randomly and do not conspire; good ones favour correct matches (§3). Assumed, not analysed.
5. The images contain regions whose binarisation is stable over a range of thresholds (§2: "in many images").

# Failure regime

Stated by the paper:

- "Robustness of a particular type of DR depends on the image data and must be tested experimentally" (§1).
- Large MRs can take in background that differs between views (§3).
- Affine colour invariants alone failed under large scale change; Mahalanobis matching failed on a single corrupted measurement (§3).
- Flash and specular reflection strongly reduced the MSER+ count in the Cylindrical Box pair, from 788 to 39 (§4, Table 2).

The paper reports no failed image pair and no experiment with blur, noise or compression.

# Numerical sensitivity

- $\Delta$ controls which regions are selected; its value and influence are not reported.
- Derived: $q$ is a ratio of integer pixel counts, so ties and zero-valued plateaus are common with 8-bit data, and the rule for a "local minimum" changes the output.
- Derived: selection at fixed $\Delta$ depends on image contrast.
- Convex-hull centres were precise enough for the fine geometry where centres of gravity were not (§3).

# Applicability

- Use when: wide-baseline matching of views related locally by affine maps, with scale and illumination change (§1, §4).
- Don't use when: not stated.
- Compared against: nothing quantitatively. No other detector or matcher appears in the experiments.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Vincent and Soille watershed [17] (not registered) | "The structure of the above algorithm and of an efficient watershed algorithm [17] is essentially identical. However, the structure of the output of the two algorithms is different." (§2) | none (no id) | high | Same sweep, different output. |
| harris-corner-detector | "The Harris interest detector is stable over a range of scales, but defines no scale or affine invariant measurement region." (§1, related work) | none | high | Positioning only; no experiment. The Harris paper itself is not in the reference list. |
| sift | "Lowe [6] describes the 'Scale Invariant Feature Transform' approach which produces a scale and orientation-invariant characterisation of interest points." (§1) | none | high | Cites the ICCV 1999 paper, not the registered lowe2004-sift. |
| ransac | "RANSAC has been by far the most widely adopted method since [14]" (§1) | none (shared concept) | high | Candidate `prerequisites` entry. [14] is Torr and Zisserman 1996; Fischler and Bolles is not cited. |
| fundamental-matrix-eight-point | "estimated linearly by the eight point algorithm" (§3) | none (data-flow) | high | Used as the final fitting step. Hartley [4] is in the reference list but not cited in the text. |
| epipolar-geometry | "Finding epipolar geometry consistent with the largest number of tentative (local) correspondences is the final step of all wide-baseline algorithms." (§1) | none (shared concept) | high | Candidate `prerequisites` entry for a page covering the pipeline. |
| Tuytelaars and Van Gool [15, 16] (not registered) | "introduced two new classes of affine-invariant distinguished regions, one based on local intensity extrema [16] the other using point and curve features [15]" (§1) | none (no id) | high | Source of the Wash and Shout images. |

Other related work named in §1, none registered: Baumberg [1], Mikolajczyk and Schmid 2001 [7], Pritchett and Zisserman [9], Tell and Carlsson [13], Schmid and Mohr [11].

# Connections

- Builds on: union-find and BINSORT [12] (Sedgewick); watershed structure [17]; generalised colour moments [8]. None registered.
- Enables: mikolajczyk2005-affine-regions (registered) evaluates MSER against other affine region detectors; that is a statement of that paper, not of this one.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Table 1, "Region": the sequence $p, a_1, \dots, a_n, q$ is not required to lie in $\mathcal{Q}$. As printed, any subset of a connected domain is "contiguous", and the union of separate dark spots passes the extremal test (checked above). $a_i \in \mathcal{Q}$ is meant.
2. Naming of polarity: Table 1 calls $I(p) < I(q)$ a "minimum intensity region", while §2 calls "all connected components of all frames" of the threshold movie "the set of all maximal regions" and those of the inverted image the "minimal regions". §2 describes the black components, which grow from local intensity minima; if these are meant, the two namings disagree. If the white components ($I \ge t$) are meant, they agree. The text does not decide.
3. Table 1 has $\mathcal{Q}_i \subset \mathcal{Q}_{i+1}$ with $\Delta \in S$; with $i$ a threshold, inclusion is not strict.
4. The criterion is worded two ways: Table 1 normalises by $|\mathcal{Q}_i|$, §2 speaks of "local minima of the rate of change of the area function", without the normalisation.
5. "Invariance to affine transformation of image intensities" (§2, §5) does not follow for the selection at a fixed $\Delta$ (derived, see above).
6. Abstract and §5 give the average distance as "below 0.09"; Table 3 has 0.09 for two of the six pairs. §1 and §3 say "below 0.1".
7. "Diagonalises the regions covariance matrix" (§3): diagonalising alone (a rotation) does not make rotational invariants affinely invariant; the transformation has to turn the covariance into a multiple of the identity (derived).
8. §3 describes the correlation step as pruning DR correspondences consistent with the rough geometry, yet "EG + corr" exceeds not only "rough EG" but also TC in every row of Table 3 (e.g. 151 against 85). The candidate set must therefore be wider than the tentative correspondences (derived). §1 says so: the rough geometry "is used to guide the search for further region matches", restricts location to epipolar lines and gives an estimate of the local affine mapping. The details of that search are not given.
9. Table 3: the Wash and Shout rows have identical "EG + corr", "fine EG" and fine $d_\perp$ (220, 86, 0.08). The paper does not allow telling a coincidence from a transcription error.

# Not stated

- The value of $\Delta$.
- Minimum or maximum region area; any limit on $q$; removal of near-duplicate nested regions. None of these filters is mentioned.
- What counts as a local minimum of $q$ (neighbourhood, ties, plateaus); $q$ where $i \pm \Delta$ falls outside a sequence; how sequences continue through a merge of components of equal area, or when components meet through several pixels of one grey level (there the "smaller" component depends on the order of these pixels, derived).
- Whether the sequence of a smaller component ends at a merge, as the algorithm of §2 has it, or continues into the merged region, as Table 1 allows (any nested sequence). Derived: on the synthetic image above the second reading adds regions (74 instead of 64 at $\Delta = 5$).
- Which of MSER+ and MSER- holds the dark and which the bright regions; colour-to-grey conversion.
- Whether the 0.14 s covers one polarity or both.
- The centre about which the convex hull is scaled.
- The composition of the 216 invariants; the distance used for "nearest"; whether MSER+ is matched only with MSER+; how many candidates per region are kept.
- Correlation threshold, circle sizes and resampling; both RANSAC thresholds, sample counts and stopping rule; the threshold for hull-centre consistency.
- How the rotation is computed from epipolar lines.
- Coordinate normalisation in the eight-point step.
- Sizes of the experimental images; run time of matching and of the whole pipeline.
- How mismatches were judged, and over which set "miss" is counted.
- Any comparison with another detector, descriptor or matcher; any measure of repeatability.

# Atlas update plan

No MSER page exists (no slug under `content/{algorithms,models,concepts}` covers region detectors). The paper introduces a distinct detector with a compact definition, so it warrants an algorithm page. No typed relation is stated by the paper toward an existing page, so no `Relations:` line is recorded.

## NEW: mser
Type: algorithm
Category: feature or region detection (same family as the other local-feature detectors)
Primary source: this paper
- Goal: detect nested, affine-covariant regions of stable area from a grey image; both polarities.
- Algorithm: extremal region (strict inequalities, 4-adjacency, with the intermediate pixels inside the region); $q(i)$ with $i$ as threshold and $\Delta$ in grey levels; union-find sweep over sorted pixels; merge rule. Say that $\Delta$, area limits and the tie rule for minima are not given by the paper.
- Implementation: counting sort plus union-find; label the listing as this site's, not the authors'.
- Remarks: invariance to offset and to strictly monotonic maps for the extremal-region set, versus dependence of fixed-$\Delta$ selection on contrast (state as derived); watershed relation; 0.14 s on a 530×350 image, Athlon XP 1600+. Matching pipeline (multi-scale measurement regions, voting, guided refinement) in a short paragraph.
- Detector comparisons: take them from `mikolajczyk2005-affine-regions`, not from this paper.
- References: this paper; `mikolajczyk2005-affine-regions`.

## UPDATE: feature-matching
Section: where robust matching of local features is discussed
- Optional: voting over many measurements per region, $k$ nearest per measurement with $k$ = 1 % of the region count, as an alternative to a single Mahalanobis distance (§3).

# Provenance

- Problem, affine model argument, contributions, related work: abstract, §1 (pp. 384-386).
- Definitions, $q(i)$, $\Delta$, 4-adjacency, strict inequalities: Table 1 (p. 386).
- Threshold movie, properties list, BINSORT, union-find, $O(n\log\log n)$, footnote 1, 0.14 s, merge rule, output representation: §2 (pp. 386-387).
- Watershed and thresholding notes: §2 (pp. 387-388).
- MSER+/-, measurement regions (1.5, 2, 3×), invariants, voting, 216/864, $k$ = 1 %: §3 (p. 388).
- Correlation, rough and fine epipolar geometry, eight-point: §3 (p. 389).
- Scenes: §4 (pp. 389-390). Table 2 (p. 390). Table 3 and column definitions (p. 391).
- Conclusions, 0.09, 3.5×, three novelties: §5 (pp. 391-392).
- Items marked "derived" and the synthetic check are this note's own.
