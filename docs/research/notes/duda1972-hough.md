---
paper_id: duda1972-hough
title: "Use of the Hough transformation to detect lines and curves in pictures"
authors: ["R. O. Duda", "P. E. Hart"]
year: 1972
url: https://www.cse.unr.edu/~bebis/CS474/Handouts/HoughTransformPaper.pdf
created: 2026-12-13
relevant_atlas_pages: [image-gradient, canny-edge-detector, ransac, fischler-bolles-ransac, non-maximum-suppression]
---

# Setting

Detection of straight lines (and, by extension, parametric curves) in digitised pictures. Input: a set of $n$ "figure points" $\{(x_1, y_1), \ldots, (x_n, y_n)\}$, in the simplest case "discrete, black figure points lying on a white background" (§1). In the worked example the figure points are obtained from a television image of a box by "a simple differencing operation" that "locates significant intensity changes and produces the binary picture" of Fig. 3(c), a $120 \times 120$ picture (§4). Output: groups of colinear or nearly colinear figure points, each described by normal-parameter pair $(\theta, \rho)$ of its line, quantised to the accumulator grid (§3, §4).

The note is about a 5-page CACM technical note (pp. 11-15), not a full method paper; the quantised accumulator procedure is described in prose and one worked example, with no pseudocode.

# Core idea

Hough's original scheme replaces "finding colinear points" with "finding concurrent lines" by mapping each figure point to a line in a parameter space (§1). The note's contribution is to use the normal parameterisation of a line, $x\cos\theta + y\sin\theta = \rho$, in place of slope-intercept, so that the parameter space is bounded (§1, §2). Each figure point $(x_i, y_i)$ maps to the sinusoid $\rho = x_i\cos\theta + y_i\sin\theta$ in the $\theta$-$\rho$ plane (Eq. 1); curves from colinear points meet at one point $(\theta_0, \rho_0)$ that defines their line. In the quantised implementation, $(\theta, \rho)$ is divided into a grid of accumulator cells ("quadruled" in the scan), each point increments the cells along its curve, and cells with high counts are read as lines (§3). The note also gives two alternative readings of the same computation (projection histogram; per-point restriction to lines through the point) and shows the same recipe extends to circles with a three-parameter accumulator (§5). The quantised accumulator itself is credited to Hough: the paper quantises the θ-ρ plane 'following Hough's basic proposal' (§3); the paper's own contributions are the normal parameterisation, the interpretations and the extensions.

# Claimed contributions

- C1: Use of angle-radius rather than slope-intercept parameters "simplifies the computation further" (Abstract); Hough's parameters are unbounded, "which complicates the application of the technique" (§1, "Unfortunately, both the slope and the intercept are un-" [bounded]). §5 adds that slope-intercept is axis-dependent (near-vertical lines give arbitrarily large slope and intercept); Rosenfeld's fix of solving twice with x and y swapped adds complications; the normal form avoids this and, as in integral geometry, places an invariant measure on the set of lines.
- C2: The method can be used "for more general curve fitting" (Abstract; §5 circle example).
- C3: "alternative interpretations that explain the source of its efficiency" (Abstract; §3, the projection-histogram interpretation and the Property 4 interpretation).
- C4: A statement of four properties of the point-to-curve transformation (§2, Properties 1-4).
- C5: A worked example on a digitised image with accumulator table and stated limitations (§4, Table I, Fig. 3).

# Assumptions

1. Figure points are given as a discrete set (binary picture); the paper assumes some upstream operation has already produced them (§1, §4). Hard: the transform operates on those points only.
2. Parameter quantisation is chosen in advance: $d_1$ values of $\theta$ uniformly spaced in $[0, \pi)$ and $d_2$ cells for $\rho \in [-R, R]$, where $R$ is "the size of the retina" (§3). Hard: line resolution is bounded by the cell size (§4 limitations).
3. The minimum size of a significant group is known, so a count threshold can be set (§4, "If the minimum size of a significant group is known, all such groups can be detected"). Soft.
4. For curve extension: a convenient parameterisation of the curve family exists, with a small number of parameters; bounded parameters are "obviously preferable, although this is not essential" (§5).

# Failure regime

All items are stated in §4 (Example), except where marked.

- Sensitivity to quantisation of both $\theta$ and $\rho$: finer quantisation "gives better resolution, but increases the computation time and exposes the problem of clustering entries corresponding to nearly colinear points" (§4, paraphrase of the two-line remark; the adjoining fragment "computation time and exposes the problem of clustering" is on one text line).
- Colinear points are found "without regard to contiguity", so "the position of a best-fit line can be distorted by the presence of unrelated figure points in another part of the picture" and meaningless groups of colinear points can be detected (§4).
- Lines can be missed: in the example two significant lines on top of the box were not found, "one, because it contained very few points, and the other, because it fell between the lines at $\theta = 80°$ and $\theta = 100°$" (§4).
- Threshold trade-off: a false line "would be detected if the threshold were reduced from 35 to 24, the value needed to detect the top left-hand edge of the box" (§4).
- Cost growth for curves: the accumulator needs quantisation of the entire parameter space "and the computation grown exponentially with the number of parameters" (§5, sic; scan text reads "grown").

# Numerical sensitivity

- Computation: each figure point requires $d_1$ evaluations of $\rho$ via Eq. (1), so the total is $n d_1$ evaluations; the $d_1 d_2$ cells are then inspected. Stated conclusion: "the computation required grows linearly with the number of figure points" (§3). The exhaustive alternative (lines through all pairs of points) tests $n(n-1)/2$ pairs and "grows quadratically" (§3); §1 says the exhaustive computation is "approximately proportional to $n^2$" (superscript read from the page-1 image; pdftotext drops it). Both statements agree. The saving holds only because the lines are not determined exactly and when n is large compared to d1 (§3); performed analytically (exact intersections) the transform gives no saving (§5).
- Accumulator size is a trade-off: the example uses a coarse $20°$ step "to keep the accumulator array small" and the authors say a smaller interval "would have to be used in practice" (§4).
- No treatment of floating-point, noise model, or sub-cell refinement is given (note's inference from absence).
- Parameter-space memory grows exponentially with parameter count for curves (§5).

# Applicability

- Use when (as stated by the paper): a group of colinear or nearly colinear figure points of known minimum size must be found without needing contiguity (§4); "the transform approach should be viewed primarily as a computationally efficient way of accomplishing a conceptually simple step in scene analysis" (§4, last paragraph).
- Restricted searches: to test for points on a line through $(x_0, y_0)$, restrict attention to the curve $\rho = x_0\cos\theta + y_0\sin\theta$; to test for lines with direction $\theta_0$, restrict to the vicinity of $\theta = \theta_0$ (§5).
- Don't use when: the number of curve parameters is large (accumulator grows exponentially, §5), or when high precision is needed at coarse quantisation (§4).
- Compared against: exhaustive pairwise line testing (§1, §3) and Hough's slope-intercept formulation (§1, §5).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| hough1962 (US Patent 3,069,654, Hough 1962; reference [2]; no registered paper id and no Atlas page) | "Rosenfeld [1] has described an ingenious method due to Hough [2]" (§1); "Hough chose to use the familiar slope-intercept parameters" (§1) | none (no target page; Hough 1962 is a patent, not a registered source) | n/a | Paper positions itself as a refinement of Hough's parameterisation plus extensions; no Atlas slug to attach to. |
| ballard1981-generalized-hough | §1 says the method can be extended to find more general classes of curves (paraphrase, line-wrapped); circle example in §5 | none yet (Ballard is a later paper; Duda-Hart cannot cite it) | low | When both notes exist: candidate `extended_by` from this paper's method to Ballard, subject to Ballard's note. Not stated by Duda-Hart themselves. |
| ransac / fischler-bolles-ransac | not stated; the paper predates RANSAC and never mentions consensus fitting | none (Rule B: different framing, no positioning in text) | n/a | Do not link from this note. |
| image-gradient, canny-edge-detector | the paper only says figure points come from "a simple differencing operation" (§4) | none (data-flow) | n/a | Upstream edge pixels feeding the accumulator is data flow, not lineage. |

# Connections

- Builds on: [Hough 1962 patent (no registered paper id), Rosenfeld 1969 *Picture Processing by Computer* (no registered paper id)] (§1, refs [1], [2])
- Cites additionally: Griffith 1970 MIT thesis, "A variation of this approach was used by Griffith [3] to find long lines in a picture" (§3, ref [3])
- Enables: [ballard1981-generalized-hough] (note's inference from sibling wave-4 note; this paper does not say so)
- Refutes / supersedes: none

# Atlas update plan

No existing page lists this paper in `sources.primary` or `sources.references` (checked: no page under `content/` has `duda1972-hough`; the text of `content/concepts/image-gradient.md`, `harris-corner-detector.md` and `chessboard-x-corner-detection.md` mentions Hough only in passing). Role: new page candidate.

## NEW: hough-transform
Type: algorithm
Category: feature detection / geometric primitive detection (confirm against the schema before authoring)
Primary source: this paper (`duda1972-hough`); `ballard1981-generalized-hough` would be the natural second source once both notes are verified. A page on the line Hough transform is a distinct, substantive algorithm: accumulator voting in a normal-parameterised space, bounded parameter space, cost linear in $n$, with clear failure modes. Criterion for an algorithm page met (a novel method with a substantive technical contribution not covered by any existing page).
- Goal: detect colinear (or nearly colinear) figure points in a binary point set; output quantised $(\theta, \rho)$ lines with point counts.
- Algorithm: normal parameterisation $x\cos\theta + y\sin\theta = \rho$; $\theta \in [0, \pi)$, $\rho \in [-R, R]$; each point votes along $\rho = x_i\cos\theta + y_i\sin\theta$ (Eq. 1); read cells above threshold.
- Remarks: the four point/curve duality properties (§2); projection-histogram interpretation (§3); quantisation, contiguity, threshold trade-offs (§4); restricted searches (§5); extension to circles with $(a, b, c)$ accumulator (§5).
- Relations: none confirmed. Candidate for page authoring: a relation to `ballard1981-generalized-hough` once that page exists, type to be decided by the user per Rule C; no relation to `ransac` unless the user directs one.
- Optional alternative: if the owner prefers a concept page, "Hough voting / accumulator" would need >=3 distinct sources (Duda-Hart, Ballard, one more).

## UPDATE: none
No existing page needs changes from this paper alone.

# Provenance

- Metadata: `docs/papers/index.yaml`, `duda1972-hough` stanza. CACM 15(1), January 1972, pp. 11-15. Scan of 5 pages; text read from the page images (page order: p1 abstract/introduction; p2 §2 and Figs. 1-2; p3 §3 and §4; p4 §4 end, §5, Fig. 3; p5 Table I, circle extension, references).
- Normal line equation $x\cos\theta + y\sin\theta = \rho$: §2, page 2, unnumbered display; Fig. 1.
- Eq. (1) $\rho = x_i\cos\theta + y_i\sin\theta$: §2, page 2, numbered (1).
- Dual curve $\rho = x_0\cos\theta + y_0\sin\theta$ (points on it map to lines through $(x_0, y_0)$): §2, page 2, unnumbered; reused in §5, page 4.
- Circle $(x-a)^2 + (y-b)^2 = c^2$ and its transform $(x_i-a)^2 + (y_i-b)^2 = c^2$ (right circular cone in $a$-$b$-$c$ space): §5, page 5, two unnumbered displays.
- Properties 1-4: §2, page 2.
- $n(n-1)/2$ pairs: §3, foot of page 2, reused on page 3 next to the "exhaustive procedure" statement.
- Constants: $\theta \in [0, \pi)$ with $d_1$ values (§3); $\rho \in [-R, R]$ with $d_2$ cells (§3); example $d_1 = 9$ (20-degree increments), $d_2 = 86$ two-element cells, $120 \times 120$ picture, threshold 35 with nine circled local maxima, largest entry at $(0°, -5)$, missed lines near $80°$/$100°$, threshold 24 yields a false line: §4, pages 3-4 and Table I (page 5). Table I (read from the page image at 600 dpi; the .txt is garbled): 9 θ columns 0°-160°, 86 ρ rows labelled 85..1, −1..−85; the nine circled maxima are 38 (0°,35), 42 (80°,33), 52 (100°,23), 40 (80°,11), 41 (80°,7), 40 (0°,−51), 57 (60°,−49), 41 (120°,−45), 77 (0°,−5).
- Verbatim quotes in this note were checked as single-line substrings of `docs/papers/.cache/duda1972-hough.txt`; two-column layout interleaves columns in the txt, so only short in-line fragments are quoted: "Rosenfeld [1] has described an ingenious method due", "Hough chose to use the familiar", "Unfortunately, both the slope and the intercept are un-", "In this note we suggest an alternative parameteri-", "computation required grows linearly with the number", "computation required grows quadratically with the num-", "technique finds colinear points without regard to", "threshold were reduced from 35 to 24, the value needed", "computation time and exposes the problem of clustering", "tion has the disadvantage of being sensitive to the choice", "need only pick a convenient param-", "A variation of this approach was used by Griffith".

Note: other paraphrased and multi-line quotations in the sections above ("simplifies the computation further", "approximately proportional to", the §4 missed-lines sentence, "a simple differencing operation", "obviously preferable") span line breaks in the txt and are anchored by page image, not by grep.
