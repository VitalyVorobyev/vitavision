---
paper_id: witkin1983-scale-space
title: "Scale-Space Filtering"
authors: ["A. P. Witkin"]
year: 1983
url: https://www.ijcai.org/Proceedings/83-2/Papers/091.pdf
created: 2027-01-02
relevant_atlas_pages: [scale-space, image-pyramid, convolution]
---

Cache edition note: the cached PDF is a 4-page scan of the IJCAI 1983 paper, pp. 1019-1022 (the first page carries no printed number). Page and section numbers below are those of the paper. There is no appendix.

# Setting

Qualitative description of a one-dimensional signal $f(x)$ by the extrema of the signal and of its first few derivatives, and by the intervals between them (§1). The problem is scale: a derivative is taken over some neighbourhood, there is seldom a principled basis for its size, and every setting of a smoothing parameter gives a different description in which extrema appear, move or disappear (abstract, §1). The stated goal is not to remove this ambiguity but to manage and reduce it (§1).

Input: a 1-D waveform. Output: a tree of signal intervals, each with a location and extent in $x$ and a range of scales. Edges in images serve as an example (§1), but a 2-D version is only announced (p. 1022). No noise model, value range or sampling assumption is stated.

# Core idea

Smooth the signal with Gaussians over a continuum of standard deviations $\sigma$, which turns it into a function of $(x,\sigma)$, the "scale-space image". Follow the zero-crossings of a derivative through that plane. A contour seen at a coarse scale identifies an event; its position at the finest scale localises it. The contours, which merge in pairs as $\sigma$ grows, cut the plane into rectangles that form a tree of intervals over all scales. A stability criterion (how large a range of scales an interval survives) picks out descriptions from the tree.

# Claimed contributions

No enumerated list. The paper's own statements:

- C1: "Scale-space filtering is a method that describes signals qualitatively, managing the ambiguity of scale in an organized and natural way" (abstract).
- C2: large-scale events are localised precisely, by tracking them to fine scales (§3, §6).
- C3: the interval tree is "a concise but complete qualitative description of the signal over all scales of observation" (§6; also §1, §4).
- C4: this is done "without introducing arbitrary thresholds or free parameters" (§6).
- C5: a maximum-stability criterion favours events that persist over large changes of scale and "radically" improves the correspondence with perceptual features (§5, §6).

# The scale-space image (§2)

$$
F(x,\sigma) = f(x) * g(x,\sigma) = \int_{-\infty}^{\infty} f(u)\,\frac{1}{\sigma\sqrt{2\pi}}\, e^{-\frac{(x-u)^2}{2\sigma^2}}\,du \tag{1}
$$

$*$ is convolution with respect to $x$; smoothing increases with $\sigma$. The $(x,\sigma)$-plane is called **scale space** and $F$ the **scale-space image** of $f$. Derivatives are taken on the Gaussian:

$$
\frac{\partial^n F}{\partial x^n} = f * \frac{\partial^n g}{\partial x^n}.
$$

Extrema of the $n$-th derivative are zero-crossings of the $(n+1)$-th. The methods apply to zeros of any derivative; the paper restricts itself to the second, that is to inflection points (extrema of slope). The inflections over all scales are the points with

$$
F_{xx} = 0, \qquad F_{xxx} \neq 0. \tag{2}
$$

The second condition excludes zero-crossings parallel to the $x$-axis, which are not zero-crossings of the smoothed signal (footnote 3).

Footnote 2: it is convenient to treat $\log\sigma$ as the scale parameter, since uniform expansion or contraction of the signal in $x$ translates the scale-space image along the $\log\sigma$ axis. Derived: for $f_a(x) = f(x/a)$, $F_a(x,\sigma) = F(x/a, \sigma/a)$, so besides the shift by $\log a$ in $\log\sigma$ the $x$ coordinate is also scaled by $a$.

# Why the Gaussian (§2)

Reasons given: it is symmetric and strictly decreasing about the mean, so weights fall smoothly with distance; it behaves well at both ends of $\sigma$ (the unsmoothed signal for small $\sigma$, "the signal's mean" for large $\sigma$); it is readily differentiated and integrated. The paper says other kernels also meet these criteria. The more specific motivation (pp. 1019-1020):

> "as σ decreases, additional zeroes may appear, but existing ones cannot in general disappear; moreover, of convolution kernels satisfying "well behavedness" criteria (roughly those enumerated above,) the gaussian is the only one guaranteed to satisfy this condition [12]."

Both halves are stated without proof, and [12] is cited for the uniqueness half. Reference [12] is J. Babaud, R. Duda and A. Witkin, "in preparation"; the later article on the same subject is Babaud, Witkin, Baudin and Duda, "Uniqueness of the Gaussian kernel for scale-space filtering", IEEE Trans. PAMI 8(1), 26-33, 1986 (reference list of [lindeberg1994-scale-space]). The property is stated for the zero-crossings of the smoothed signal and of its derivatives, in one dimension, with the qualification "in general".

# Coarse-to-fine tracking (§3)

The contours $F_{xx} = 0$ (Fig. 2, coarsest scale on top) form arches, closed above and open below. Since zero-crossings may not disappear with decreasing $\sigma$, a contour is never closed below. At the apex of an arch $F_{xxx} = 0$, so by (2) the apex is not part of the contour. Each arch is a pair of contours that cross zero with opposite sign.

Two simplifying assumptions are applied:

1. **Identity:** extrema observed at different scales but lying on a common zero-contour arise from a single underlying event.
2. **Localisation:** the true location of an event giving rise to a zero-contour is the contour's $x$ position as $\sigma \to 0$.

The second is motivated by the two effects of linear smoothing: removal of fine features, and dislocation, broadening and flattening of the ones that survive. Each contour thus reduces to a pair: its fine-scale position $x$ and the coarsest $\sigma$ at which it appears. Fig. 3 compares a coarse-to-fine tracking approximation with the corresponding ("qualitatively isomorphic") Gaussian smoothing. In it and in all illustrations the curves are parabolic arcs fitted independently on each described interval, without continuity across inflections, used only for display (footnote 4).

# The interval tree (§4)

Tracking localises large-scale events, but a description still depends on one global $\sigma$. The tree removes that dependence.

- Extremal points appear and disappear at singular points (the tops of the arches). Passing such a point with decreasing $\sigma$, a pair of extrema of opposite sign appears in the smoothed signal.
- At these points, and only these, the *undistinguished* interval (bounded by extremal points and containing none) in which the singularity lies splits into **three** subintervals.
- In general each undistinguished interval in scale space is bounded on each side by the zero contours that define it, above by the singular point at which it merges into an enclosing interval, and below by the singular point at which it divides.
- Each interval is a node of a "(generally ternary-branching)" tree: the parent is the larger interval it emerged from, the offspring are the smaller ones it splits into.
- Each node is a rectangle in scale space: extent on the signal (positions from coarse-to-fine tracking) and extent in scale. Together the rectangles tessellate the $(x,\sigma)$-plane (Fig. 4).

Two readings: the tree describes the signal at all scales at once, or it generates a family of single-scale descriptions, each a subset of nodes covering the $x$-axis, through which one moves by splitting an interval into its offspring or merging a triple into its parent.

The paper reports informally that by moving through the tree interactively one can closely match observers' spontaneously perceived "sketches", and that the tree is "not constrained enough": it also generates many descriptions with no perceptual counterpart (§4).

# Stability (§5)

The $\sigma$ boundaries of a rectangle give the scale range over which the interval exists, its stability. Two of "several versions" of a criterion are described:

1. a "top-level" description, obtained by descending the tree until a local maximum in stability is found;
2. iterative removal of nodes, splicing out those less stable than any of their parents and offspring.

Fig. 5 shows maximum-stability descriptions of several signals, "generated automatically and without thresholds"; the noisy sine and square waves are synthetic. The reader is invited to compare them with their own percepts.

Whether stability is measured as a difference in $\sigma$ or in $\log\sigma$ is not stated (footnote 2 recommends $\log\sigma$ as the scale parameter).

# What is proven, stated, assumed and observed

The paper contains no theorem and no proof.

| Statement | Status in the paper |
|---|---|
| Zero-crossings "cannot in general disappear" as $\sigma$ decreases | stated as a property of Gaussian convolution; no proof given |
| The Gaussian is the only well-behaved kernel with that guarantee | stated, deferred to [12], in preparation; "well behavedness" only "roughly" defined |
| Contours form arches never closed below; $F_{xxx} = 0$ at apexes | stated as consequences |
| A singular point splits one interval into three; the tree is generally ternary | stated as a basic property; non-generic cases not described |
| Identity of events along a contour; true position at $\sigma \to 0$ | assumptions |
| Tree descriptions can match observers' sketches; tree is too weakly constrained | observed informally |
| Stability correlates with perceptual salience | "observed empirically"; no protocol, numbers or observers reported |
| Stability criteria improve correspondence with percepts | observed, illustrated by Fig. 5 |

# Assumptions

1. The signal is one-dimensional (hard: the tree construction and the no-disappearance property are stated for 1-D).
2. The meaningful primitives are extrema of the signal or of its derivatives (modelling choice).
3. Identity and localisation assumptions of §3.
4. Singularities are generic, one pair at a time ("in general").

# Failure regime

Stated: Gaussian smoothing alone dislocates, broadens and flattens features (addressed by tracking); the raw tree admits many descriptions with no perceptual counterpart (addressed by stability).

Not stated: behaviour with noise beyond the noisy synthetic examples of Fig. 5, non-generic singularities, signal borders, 2-D behaviour.

# Numerical sensitivity

Nothing is said. Not stated: sampling of $x$ and of $\sigma$, the range of $\sigma$, kernel truncation, border handling, how contours are linked between sampled scales, how singular points are located, running time, hardware, signal lengths, value range. No error measure is reported.

Derived: the claim of no free parameters (§6) is about the description; a sampled implementation still has to choose the scale sampling and range.

# Suspected misprints and internal inconsistencies

1. §3: "may never disappear with with decreasing σ" (doubled word); §6: "is a a concise"; abstract: "persist of large changes" (should be "over", as in §6).
2. §2: "the signal's mean" as the large-$\sigma$ limit. Derived reason: with convolution (1) over an infinite line this holds for a signal with a well-defined average (for example periodic), and depends on the unstated border extension for a finite one.
3. Footnote 2: "translation" along $\log\sigma$ omits the accompanying rescaling of $x$ (derived, above).

# Applicability

- Use when: a 1-D signal needs a qualitative, multi-scale description in terms of inflections, without fixing a smoothing scale in advance.
- Don't use when: the data are two-dimensional; the paper only announces that extension (the 2-D scale-space image is a volume containing zero-crossing surfaces, p. 1022).
- Compared against: none experimentally.

# Stated relations

The references are mostly books and reports that are not registered in `docs/papers/index.yaml`.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| marr1980-edge-detection | "Marr [4] suggested that zero-crossings that coincide over several scales are "physically significant," but this idea was neither justified nor tested." (§1) | none (no Atlas page for either as a method) | high | [4] is Marr's book *Vision* (1982); the Marr and Hildreth theory is cited separately as [7], A.I. Memo 518 (1979), among multi-scale descriptions |
| none registered | edge pyramids: "no clear-cut criteria for constructing them have been put forward" (§1) | none | high | target is Hong, Shneier and Rosenfeld [8], a 1981 report, not registered |
| none registered | "A complementary approach to the "natural" scale problem has been developed by Hoffman [9]." (footnote 1) | none | high | thesis, not registered |

# Connections

- Builds on: multi-scale smoothing and zero-crossing work of Marr and coauthors ([marr1980-edge-detection] in its memo form) and Rosenfeld and Thurston (not registered).
- Enables: the Gaussian-uniqueness argument it defers to Babaud, Duda and Witkin; later 2-D treatment in [koenderink1984-structure-of-images] addresses the same family of blurred signals (that relation is not claimed here, as this paper cannot cite it).
- Refutes / supersedes: none.

# Atlas update plan

No new page: the paper belongs to the `scale-space` concept.

## UPDATE: scale-space
Section: Definition / Mathematical Description
- The paper calls the method "scale-space filtering", the $(x,\sigma)$-plane "scale space" and $F$ the "scale-space image" (1-D, parameter $\sigma$, with $\log\sigma$ recommended). The page's $t = \tfrac12\sigma^2$ is not in this paper.
- Zero-crossings of the smoothed signal and its derivatives are not lost as $\sigma$ decreases (equivalently, none is created as $\sigma$ grows): attribute as stated by Witkin without proof; only the Gaussian uniqueness is deferred to Babaud, Duda and Witkin.
- Coarse-to-fine tracking (identity and localisation assumptions), the ternary interval tree and stability over scale.
- Keep the 1-D qualifier on every non-creation statement.

Section: References
- Add the paper.

# Provenance

- Abstract, problem of scale, multi-scale prior work: §1, p. 1019.
- Gaussian choice and the zero-crossing property: §2, pp. 1019-1020.
- Eqs. 1-2, footnotes 2-3: p. 1020; Figs. 1-2.
- Coarse-to-fine tracking, identity and localisation: §3, pp. 1020-1021, Fig. 3, footnote 4.
- Interval tree: §4, p. 1021, Fig. 4.
- Stability: §5, pp. 1021-1022, Fig. 5.
- Summary, applications, 2-D extension, references: §6, p. 1022.
