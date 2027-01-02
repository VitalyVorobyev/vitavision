---
paper_id: kwatra2003-graphcut-textures
title: "Graphcut Textures: Image and Video Synthesis Using Graph Cuts"
authors: ["V. Kwatra", "A. Schödl", "I. Essa", "G. Turk", "A. Bobick"]
year: 2003
url: https://faculty.cc.gatech.edu/~turk/my_papers/graph_cuts.pdf
created: 2027-01-02
relevant_atlas_pages: [energy-minimization, integral-image, image-pyramid, graph-cut-segmentation]
---

Cache edition note: the cached PDF has 10 pages with no printed page numbers, no venue header and no appendix. Page numbers below are PDF pages 1-10. The index registers the work as ACM TOG (SIGGRAPH) 2003. Citations in this note use the paper's author-year form.

# Setting

Synthesise a larger image or video from a small sample: patches of the input are transformed (mainly translated), placed in the output and joined along minimum-cost seams (§1, §3). Inputs: one sample image or video; for interactive merging, several source images. Output: an image or a space-time volume. No quantitative output measure is used.

# Core idea

Each placement has two decisions: where to put the patch (the **offset**) and which of its pixels to copy (the **seam**) (§1, Fig. 1). The offset is chosen by one of three search strategies (§4). Given the offset, the choice "keep the existing pixel or take the new patch" for every pixel is a two-terminal minimum cut, with extra nodes that remember the cost of seams made earlier (§3). The result is the best seam for that offset; patches can be placed again over finished regions to improve it.

The authors state the MRF view: texture synthesis as maximum-likelihood labelling is NP-hard for cyclic networks, and their cut gives "the highest possible MRF likelihood among all possible seams for that offset" (§1, p. 1). The paper writes no likelihood or data term. Derived: with respect to BVZ's energy, the data term is zero for the free pixels and infinite for a forbidden source, and the smoothness term is the seam cost, each neighbouring pair counted once.

# Claimed contributions

- C1: "The primary contribution of this paper is an algorithm for texture synthesis, which after finding a good patch offset, computes the best patch seam" (§1, p. 1).
- C2: "a set of algorithms to search for the patch offset at each iteration" (§1, p. 2).
- C3: the seam optimisation "generalizes to any dimensionality"; 2-D (images) and 3-D (video) algorithms (§1, p. 2).
- C4: multiple scales and orientations, and an interactive system that merges and blends images "without the need for any a priori segmentation" (§1, p. 2).
- C5 (Summary, p. 8): "(a) no restrictions on shape of the region where seam will be created, (b) consideration of old seam costs, (c) easy generalization to creation of seam surfaces for video, and (d) a simple method for adding constraints."

# Seam cost (§3, p. 3)

For adjacent pixel positions $s, t$ in the overlap, $\mathbf{A}(s)$ the colour of patch $\mathbf{A}$ at $s$:

$$
M(s,t,\mathbf{A},\mathbf{B}) = \lVert \mathbf{A}(s) - \mathbf{B}(s) \rVert + \lVert \mathbf{A}(t) - \mathbf{B}(t) \rVert \tag{1}
$$

with "an appropriate norm". It is the cost of a seam between $s$ and $t$ when $s$ copies from $\mathbf{A}$ and $t$ from $\mathbf{B}$. The seam runs **between** pixels, one term per neighbouring pair that it separates. Quilting's dynamic-programming path runs through pixels instead.

## Two patches (§3, Fig. 2)

- One node per pixel of the overlap; arcs between adjacent pixels (a 4-connected grid in the figures) with weight $M(s,t,\mathbf{A},\mathbf{B})$.
- Two terminal nodes, old patch $\mathbf{A}$ and new patch $\mathbf{B}$.
- **Constraint arcs** of infinite cost from a terminal to pixels that must come from that patch (in Fig. 2 the column next to each side).
- The minimum cut separating $\mathbf{A}$ from $\mathbf{B}$ decides each free pixel: a pixel still connected to $\mathbf{B}$ is copied from $\mathbf{B}$, one still connected to $\mathbf{A}$ keeps $\mathbf{A}$.

The example grid is $3\times3$; a typical quilting overlap is "more like $8\times32$ pixels" (between two $32\times32$ patches).

## Old seams and seam nodes (§3.1, p. 3; Fig. 3)

All previously placed patches are represented by the single terminal $\mathbf{A}$; $\mathbf{A}_s$ is the patch pixel $s$ currently copies from. For every existing seam between neighbours $s$ and $t$ a **seam node** $x$ is inserted between the two pixel nodes, replacing their direct arc, with three arcs:

| arc | cost | meaning when it is the one cut |
|---|---|---|
| $x$ to terminal $\mathbf{B}$ | $M(s,t,\mathbf{A}_s,\mathbf{A}_t)$ | the old seam remains (both pixels keep their patch) |
| $s$ to $x$ | $M(s,t,\mathbf{A}_s,\mathbf{B})$ | only $t$ takes the new patch |
| $x$ to $t$ | $M(s,t,\mathbf{B},\mathbf{A}_t)$ | only $s$ takes the new patch |

If none of the three is cut, both pixels take $\mathbf{B}$ and the old seam disappears at zero cost. (The paper's worked labels: $M(1,4,\mathbf{A}_1,\mathbf{B})$ on the arc from pixel 1 to $s_1$, "the matching cost when only pixel 4 is assigned the new patch".)

**Condition.** The equivalence of cut value and seam cost holds "if and only if at most one of the three arcs meeting at the seam nodes is included in the min-cut", which needs $M$ to be a metric (triangle inequality), "true if the norm in Equation (1) is a metric" (§3.1).

**Relation to BVZ.** "Our graph cut formulation is equivalent to the one in [Boykov et al. 1999] and the addition of patches corresponds to the $\alpha$-expansion step in their work. In fact, our implementation uses their code for computing the graph min-cut." (§3.1, p. 3). The cited work is the ICCV 1999 version.

## Surrounded regions (§3.2, p. 4; Fig. 4)

A new patch is often placed where every pixel is already filled, to overwrite visible seams. The border pixels of the placement region are constrained to $\mathbf{A}$; one interior pixel gets a constraint arc to $\mathbf{B}$ to force at least one pixel of the new patch (the authors add that this arc "isn't even required"; seam nodes already connect the interior to $\mathbf{B}$. Derived: without it the minimum cut may keep every old pixel; with it the total seam cost can rise). The cut then forms a closed loop around an irregular region.

Complexity as stated: worst case $O(n^2)$ for $n$ nodes (citing Sedgewick 2001), never approached on these graphs; timings "appear to be $O(n\log n)$".

# Patch placement (§4, pp. 4-5)

A placement is a **translation** $t$ of the input (2 degrees of freedom for images, 3 for space-time), mapping input pixel $p$ to output pixel $p + t$. All three strategies use only previously unused offsets. One strategy is chosen per texture type.

**Error region** (the two matching strategies). The cost of existing seams measures the error of a region; the region with the largest error is picked, and only placements that completely overlap it are allowed. While the output is not yet covered, the region is instead chosen to contain both filled and empty pixels, so that the texture grows consistently.

**1. Random placement.** The entire input is translated to a random offset. Fastest; good for random textures.

**2. Entire patch matching.** Area-normalised SSD between the translated input and the output, over all translations:

$$
C(t) = \frac{1}{\lvert \mathbf{A}_t \rvert} \sum_{p \in \mathbf{A}_t} \lvert \mathbf{I}(p) - \mathbf{O}(p+t) \rvert^2 \tag{2}
$$

$\mathbf{I}$ input, $\mathbf{O}$ output, $\mathbf{A}_t$ the part of the translated input overlapping the output. The offset is sampled with

$$
P(t) \propto e^{-\frac{C(t)}{k\sigma^2}} \tag{3}
$$

$\sigma$ the standard deviation of the input pixel values; $k$ controls randomness and was varied between 0.001 and 1.0 (low $k$: only very good matches). Best for structured and semi-structured textures, whose periodicity the cost captures.

**3. Sub-patch matching.** Choose an output sub-patch $\mathbf{S_O}$, the same as or slightly larger than the error region and usually much smaller than the input; consider only translations that make the input cover it completely:

$$
C(t) = \sum_{p \in \mathbf{S_O}} \lvert \mathbf{I}(p - t) - \mathbf{O}(p) \rvert^2 \tag{4}
$$

sampled "using a probability function similar to (3)". The most general; best for stochastic textures and for video with textural motion (water waves, smoke).

Derived: Eq. 4 is a sum and Eq. 2 a mean, so the same $k$ does not give the same selectivity: using the sum with $k$ equals using the mean with $k / \lvert \mathbf{S_O} \rvert$.

The patches are large and placed in any order over existing pixels; the paper says this flexibility of the seam step is what permits these search strategies (§1).

# Extensions (§5, p. 5)

## Gradient-weighted cost

Seams are more visible in low-frequency regions:

$$
M'(s,t,\mathbf{A},\mathbf{B}) = \frac{M(s,t,\mathbf{A},\mathbf{B})}
{\lVert \mathbf{G}^d_{\mathbf{A}}(s)\rVert + \lVert \mathbf{G}^d_{\mathbf{A}}(t)\rVert + \lVert \mathbf{G}^d_{\mathbf{B}}(s)\rVert + \lVert \mathbf{G}^d_{\mathbf{B}}(t)\rVert} \tag{5}
$$

$d$ is the direction of the edge from $s$ to $t$ (horizontal, vertical, and temporal for video); $\mathbf{G}^d$ the gradient along $d$.

## Feathering and multiresolution splining

For when no good seam exists. Feathering: for each pixel $s$ close enough to a seam, take all patches meeting there and assign the weighted sum of their values $\mathbf{P}(s)$, mostly with a Gaussian kernel. Multiresolution splining [Burt and Adelson 1983] across seams helps when seams are too obvious but tends to reduce contrast when many small patches were placed. Choice between the two is made case by case.

## FFT acceleration

Naive evaluation of $C(t)$ over all valid translations is $O(n^2)$, $n$ the number of pixels. Eq. 4 is rewritten as

$$
C(t) = \sum_p \mathbf{I}^2(p-t) + \sum_p \mathbf{O}^2(p) - 2 \sum_p \mathbf{I}(p-t)\,\mathbf{O}(p) \tag{6}
$$

first two terms with summed-area tables in $O(n)$ [Crow 1984], third by FFT in $O(n\log n)$ (citing Kilthau et al. 2002, Soler et al. 2002). For a $150\times100\times30$ video ($n \approx 10^6$ as printed) one patch search drops from about 10 minutes to 5 seconds.

# Image synthesis (§6, pp. 5-6; Figs. 8-11)

| Strategy | Images |
|---|---|
| entire patch matching | TEXT, NUTS, ESCHER, KEYBOARD |
| sub-patch matching | CHICK PEAS, MACHU PICCHU, CROWDS, SHEEP, OLIVES, BOTTLES, LILIES |

All image results took between 5 seconds and 5 minutes; LILIES took 5 minutes because it was generated at $1280\times1024$. Fig. 9 compares with Image Quilting [Efros and Freeman 2001] on KEYBOARD (the authors' implementation of quilting) and OLIVES (quilting result by Efros and Freeman), visually only. Fig. 5 shows initialisation followed by five refinement steps on a strawberry texture.

## Other source transformations (§6.A)

Rotated, mirrored and scaled copies of the input were tried; affine and projective are mentioned as possible generalisations only. Non-translation transforms are limited to a small number, generated beforehand and laid side by side in one image, so that choosing a transformation is choosing a translation; only the portion with the chosen version goes to the graph cut. OLIVES uses rotation and mirroring; a monotonic variation of scale across the output gives a perspective impression (BOTTLES, LILIES).

## Interactive merging and blending: joining different images (§6.B, p. 6; Fig. 11)

This is where the method is applied to combining photographs.

- The user picks source images, places them in the output and marks constrained pixels that must come from a given source; the cut finds the best seam through the unconstrained pixels.
- With Eq. 5 the seam passes through regions where the sources are similar and also favours edges. Fig. 11: HUT and MOUNTAIN, seam through the water (similar region); RAFT and RIVER, seam around the silhouettes of the people (high gradient).
- Title banner: flower images over a leaf background, each letter of SIGGRAPH made separately and then combined with graph cuts (G made once and repeated); about 5-10 minutes of interaction per letter.
- Against Intelligent Scissors [Mortensen and Barrett 1995], which segments and then composites: no explicit object segmentation here, and a different cost function.

The sources are different pictures placed by hand. The paper does not treat stitching of overlapping photographs of one scene or panoramas: no registration, warp estimation, exposure or colour compensation is discussed.

# Video synthesis (§7, pp. 6-8; Fig. 7)

Video is a 3-D volume of voxels, patches are space-time blocks and the seam is a surface; the same two steps apply. For videos stationary only in time, search temporal translations only; for spatially and temporally stationary ones, search all three dimensions.

- **Transitions (§7.A).** Find a good transition by pairwise frame comparison [Schödl et al. 2000], compute the optimal seam for a limited number of good transitions in a window around each (a 60-frame window centred on the best transition), and repeat the seam to loop. Equivalent to choosing the transition time per pixel. No blending needed. WATERFALL A, GRASS, POND, FOUNTAIN, BEACH; BEACH (1421 frames) fails, waves vanish during the transition.
- **Random temporal offsets (§7.B).** For very short inputs: patches randomly displaced in time, seam computed within the whole volume. FIRE less repetitive than looping; SPARKLE good with sparks sometimes detaching; OCEAN repetitive; SMOKE fails (a dominant motion direction).
- **Spatio-temporal offsets (§7.C).** Sub-patch matching in 3-D: OCEAN natural (sea grass still appears and disappears), SMOKE much improved, RIVER, FLAME, WATERFALL B very good.
- **Temporal constraints (§7.D).** Looping with space-time offsets: constrain the first $k$ and last $k$ output frames to the same $k$ input frames ($k = 10$) with infinite-cost links, synthesise, then remove the first $k$ frames. Works for almost all examples, not well for SMOKE.
- **Spatial extension (§7.E).** RIVER enlarged from $170\times116$ to $210\times160$ and looped.

Running times for video: 5 minutes to 1 hour depending on video size and search method; temporal-only search is faster than spatio-temporal.

Authors' comparisons (visual): less blur than video textures [Schödl et al. 2000]; the dynamic-textures result [Soatto et al. 2001] on WATERFALL A, computed with the implementation of Kwatra et al., is much blurrier; against Wei and Levoy [2000] on FIRE, OCEAN, SMOKE they reproduce global as well as local structure; against Bar-Joseph et al. [2001] on WATERFALL B the authors' loop is infinitely long, while Bar-Joseph et al. can extend the sequence to a finite length only.

# Assumptions

1. The sample is (locally) stationary: in time for temporal offsets, in space and time for 3-D offsets (§7). Soft.
2. $M$ metric, for exact accounting of old seams (§3.1). Hard.
3. A good seam exists somewhere in the overlap; otherwise artefacts remain (§5). Soft.
4. For merging: the user supplies placement and constraints (§6.B).

# Failure regime

- No good seam at a location: visible artefacts, hidden by feathering or splining (§5).
- Multiresolution splining with many small patches: loss of contrast (§5).
- No sufficiently similar frame pair: BEACH (§7.A). Dominant motion direction with temporal-only offsets: SMOKE, OCEAN with little footage (§7.B).
- Looping under constraints: SMOKE (§7.D).

# Numerical sensitivity

- $k$ in Eq. 3 (0.001 to 1.0) sets the randomness.
- Derived: Eq. 5 divides by a sum of gradient magnitudes that is zero in a flat neighbourhood; a floor is needed.
- Derived: Eq. 5 need not satisfy the triangle inequality among $\mathbf{A}_s$, $\mathbf{A}_t$, $\mathbf{B}$, because each arc of a seam node gets a different denominator. Example with 8-bit grey values on four pixels in a row, $s$ and $t$ the middle two: $\mathbf{A}_s = (99,100,101,102)$, $\mathbf{A}_t = (109,110,111,112)$, $\mathbf{B} = (0,70,140,210)$. The patches are ramps, so forward, backward and central differences agree: gradient magnitudes 1, 1 and 70. Then $M'(\mathbf{A}_s,\mathbf{A}_t) = 20/4 = 5$ while $M'(\mathbf{A}_s,\mathbf{B}) + M'(\mathbf{B},\mathbf{A}_t) = 2 \cdot 69/142 \approx 0.97$, so with both pixels kept the cheapest cut severs two arcs (0.97) and its value is not the seam cost (5). With Eq. 1 the same patches give $20 \le 69 + 69$.
- Derived (this note's own run, random smooth $4\times4$ colour patches, exhaustive search): with Eq. 1 and the $L_2$ norm every cut was the best seam (150 of 150). With Eq. 5 the triangle inequality failed at 0.5 to 6 % of the seam nodes, up to 7 of 150 cuts were not the best seam, and a placement could raise the total seam cost. A squared colour difference in Eq. 1 also violates the inequality.
- Derived: Eq. 1 is zero whenever two different patches agree at $s$ and $t$, so on patches it is a pseudo-metric, not strictly BVZ's condition $V = 0 \iff \alpha = \beta$.

# Applicability

- Use when: a seam is needed between overlapping images or video volumes, including over an earlier composite; texture synthesis by patches; user-guided image merging.
- Don't use when: the inputs are misaligned or differ in exposure and no other step corrects it (derived from the absence of any such step).
- Compared against: Image Quilting (images); video textures, dynamic textures, Wei and Levoy, Bar-Joseph et al. (video); Intelligent Scissors (discussion).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| boykov2001-fast-energy-minimization (planned page alpha-expansion-graph-cuts) | "Our graph cut formulation is equivalent to the one in [Boykov et al. 1999] and the addition of patches corresponds to the $\alpha$-expansion step in their work." (§3.1) | feeds_into (authored on the alpha-expansion page, target graphcut-textures) | high | The paper cites the ICCV 1999 version and uses the authors' min-cut code. |
| Efros and Freeman 2001, image quilting (not registered) | "were the first to incorporate seam finding by using dynamic programming. However, dynamic programming imposes an artificial grid structure" (§1); it "cannot explicitly improve existing seams" | none (no id) | high | Direct predecessor and the visual baseline. |
| burt1983-multiresolution-spline (planned page multiband-blending) | "We also use multi-resolution splining [Burt and Adelson 1983] of patches across seams" (§5) | none (optional finishing step, data flow) | medium | Chosen case by case, not a built-in component. |
| integral-image | first two terms "can be computed efficiently in O(n) time using summed-area tables [Crow 1984]" (§5) | none (shared concept; prerequisite or "where it appears") | high | Only speeds up the offset search. |
| energy-minimization | texture synthesis restated as maximum-likelihood labelling of an MRF (§1) | none (shared concept; prerequisite) | high | |
| graph-cut-segmentation | not mentioned; Boykov and Jolly is not cited | none | high | Shared min-cut machinery only. |
| Greig et al. 1989 (not registered) | "Among other techniques using graph cuts [Greig et al. 1989], we have chosen a technique by Boykov et al. [1999]" (§2) | none (no id) | high | |

# Connections

- Builds on: boykov2001-fast-energy-minimization (conference version); crow1984-summed-area; burt1983-multiresolution-spline; Efros and Freeman 2001; Schödl et al. 2000.
- Enables: the paper does not say.
- Refutes / supersedes: none claimed as a replacement; the authors say the method "significantly improves upon the state of the art in texture synthesis" (Summary), judged visually on their examples.

# Suspected misprints and inconsistencies

1. §5: $150\times100\times30$ is 450,000 voxels, printed as $n \approx 10^6$ (unless colour channels are counted).
2. §3.1: cutting two arcs of a seam node is said to be "always costlier" than cutting one; the triangle inequality gives "no cheaper" (ties are possible).
3. §3.1 requires a metric cost; §5 then introduces $M'$ without discussing whether it is one (derived counterexample under "Numerical sensitivity"), and §6.B uses $M'$ (Eq. 5) for merging.
4. §5 calls the third term of Eq. 6 a convolution of input and output; with the signs of Eq. 4 it is a cross-correlation (confirmed numerically: the conjugate product of the transforms reproduces Eq. 4, the plain product does not).
5. Eq. 2 sums over $p \in \mathbf{A}_t$, defined as a part of the **translated** input, but uses $p$ as an untranslated input coordinate, $\mathbf{I}(p)$ and $\mathbf{O}(p+t)$. The sum runs over the input pixels $p$ whose image $p + t$ falls on the output (derived reading).

# Not stated

- The norm in Eq. 1; colour space; how $\sigma$ and the gradient magnitudes are defined for colour; the gradient operator.
- Pixel connectivity in text (figures show 4-neighbours); the neighbourhood in 3-D.
- What finite value stands for the infinite arcs.
- Seam cost where a patch does not cover both pixels of a pair (patch borders, $\mathbf{A}_s(t)$ undefined); how $\mathbf{A}_s$ is stored.
- How the error of a region is computed from seam costs, the size of the error region and of the sub-patch, the number of placements and the stopping rule of refinement.
- How Eq. 2 is accelerated (Eq. 6 is given for Eq. 4 only) and how unfilled output pixels are masked.
- Feathering distance and kernel width; splining levels; whether either was used in a given figure.
- The order of combining more than two sources in interactive merging.
- Hardware for every timing; image sizes except LILIES; memory use; per-image settings of $k$.
- Any quantitative quality measure.

# Atlas update plan

No texture synthesis page exists. This paper warrants an algorithm page. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: graphcut-textures
Type: algorithm
Category: image synthesis and compositing (planned wave 14, stitching)
Primary source: this paper
- Goal: join overlapping patches of images or video along minimum-cost seams; synthesis by repeated placement.
- Algorithm: Eq. 1; two-terminal graph with constraint arcs; seam nodes with the three-arc table; surrounded regions; the three placement strategies with Eqs. 2-4; optional Eq. 5.
- Implementation: one placement step on a max-flow solver; keep per-pixel source identity for old seams; state floors and infinite-weight values as implementation choices.
- Remarks: metric requirement and the Eq. 5 caveat; relation to $\alpha$-expansion; against dynamic-programming quilting (authors' claims); feathering and multiresolution splining; FFT search; timings without hardware; merging of different photographs needs manual placement and is not a panorama pipeline.
- Relations: none from this page. Candidate incoming edge: alpha-expansion-graph-cuts `feeds_into` graphcut-textures (high). Prerequisite candidates: energy-minimization.
- References: this paper; `boykov2001-fast-energy-minimization`.

## UPDATE: integral-image
Section: Where it appears (optional)
- Summed-area tables give the squared-sum terms of the SSD offset search (§5).

## UPDATE: energy-minimization
Section: Where it appears (optional)
- Seam finding as an expansion step on an MRF with constraint-only data terms.

## UPDATE: image-pyramid
Section: none required

## UPDATE: graph-cut-segmentation
Section: none required

# Provenance

- Abstract, introduction, Fig. 1: pp. 1-2. Related work: §2, p. 2.
- Eq. 1, two-patch graph, Fig. 2: §3, pp. 2-3. Seam nodes, metric condition, relation to BVZ, Fig. 3: §3.1, p. 3.
- Surrounded regions, complexity, Fig. 4: §3.2, p. 4. Placement, Eqs. 2-3: §4, p. 4; Eq. 4: p. 5. Fig. 5: p. 4.
- Eq. 5, feathering, splining, FFT, Eq. 6: §5, p. 5.
- Image results and transformations: §6, §6.A, pp. 5-6. Merging: §6.B, p. 6; Figs. 6, 11 (p. 10); banner p. 1.
- Video: §7 and 7.A-7.E, pp. 6-8; Fig. 7, p. 7; Fig. 12, p. 10. Summary: §8, p. 8. Figs. 8-10: pp. 9-10.
