---
title: "Rufli Blurred-Checkerboard Detector"
date: 2026-12-13
summary: "Detect a checkerboard of known size in a blurred, radially distorted, low-resolution image by thresholding, eroding and extracting quadrangles at several erosion levels, then linking them with a distortion-tolerant midline test and stitching the levels into one pattern."
tags: ["classical", "chessboard"]
domain: targets
tasks: [corner-detection, chessboard-detection]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [chessboard-x-corner-detection, camera-distortion-models]
failureModes: []
relations:
  - { type: compared_with, target: rochade, confidence: medium, caution: "ROCHADE benchmarks against the OCamCalib toolbox, which ships this detector." }
  - { type: compared_with, target: ocpad, confidence: medium, caution: "OCPAD benchmarks against the OCamCalib toolbox; it targets partly occluded patterns." }
sources:
  primary: rufli2008-blurred
  references: [scaramuzza2006-omni]
  notes: |
    Adaptation of the erosion-quadrangle checkerboard finder (adaptive
    threshold with a mean mask, 3x3 erosion, quadrangle extraction by
    contour finding + polygon approximation, quadrangle linking, pattern
    selection by most corners, surplus corners pruned by smallest convex hull).
    Changes (§III): alternate "cross" and "rect" 3x3 erosion kernels
    (III-A); midline linking test, two lines per quadrangle through the
    midsections of its edges, accept if both candidate corners lie on the
    same side of all four lines (III-B, Fig. 6); adaptive linking
    distance d_limit = shortest edge length + 2 * erosion (III-C, Eq. 1);
    multi-run linking around the most populated erosion run (III-D,
    Fig. 7); two-level polygon approximation, conservative first (III-E).
    Kernel alternation and the linking test are the two dominant gains
    (III-F). Polygon-approximation threshold values are not given.
---

# Goal

Locate the inner corners of a planar $r \times c$ black-and-white checkerboard in a grayscale image that is blurred, strongly radially distorted and of low resolution, and return the corners in pixel coordinates together with their grid adjacency. Input: a grayscale image and the pattern dimensions $(r, c)$; the whole pattern must be visible. Output: the detected inner-corner positions with their grid adjacency, at roughly one-pixel accuracy; the paper counts a partial pattern as a result (on its hardest set, 33.4 of 42 corners on average). The method retains the quadrangle-based pipeline of threshold, erosion, quadrangle extraction and linking, and modifies the erosion kernels, the linking test and the use of multiple erosion levels. It performs no subpixel refinement of its own.

# Algorithm

Let $I$ denote the grayscale image and $(r, c)$ the number of inner corners of the pattern.
Let $e = 1, 2, \dots$ denote the erosion level, the number of erosion iterations applied to the binarised image.
Let $\mathcal{Q}_e$ denote the set of quadrangles extracted at erosion level $e$.
Let $q$ denote a quadrangle with four corners and four edges; $\ell_{\min}(q)$ denotes its shortest edge length.
Let $e_q$ denote the erosion level at which $q$ was extracted.

## Baseline pipeline

The base procedure, the OpenCV checkerboard detector by Vezhnevets, which the method extends, runs per erosion level: adaptive thresholding with a mean mask; erosion with a $3 \times 3$ kernel; quadrangle generation by binary contour finding followed by polygon approximation; linking of quadrangles whose corners are close; and pattern selection, which keeps the erosion run whose pattern has the most corners and, if that pattern has more corners than the board (e.g. a spurious checker from glare), keeps the corners giving the smallest convex hull. Erosion is increased gradually while no pattern is found.

## Modifications

:::definition[Alternating erosion kernels]
The $3 \times 3$ symmetric erosion kernel exists in two shapes, "cross" and "rect". A single shape rounds the corners of small checkers by an amount that depends on the checker orientation. Alternating the two shapes over successive erosion iterations preserves the aspect ratio of small checkers independently of orientation, so the checkers shrink uniformly.
:::

:::definition[Midline linking test]
For a candidate corner pair belonging to quadrangles $q_a$ and $q_b$, two straight lines are drawn through the midsections of the edges of each quadrangle, giving four lines. The pair is matched if the candidate corner and the source corner lie on the same side of every one of the four lines, that is, inside the region the lines bound around the two corners. The test replaces the original criterion of nearest corners, which fails when distortion makes the true neighbour not the closest one.
:::

:::definition[Adaptive linking distance]
A pair of corners is a candidate neighbour pair only if their distance is below

$$
d_{\mathrm{limit}} = \min\bigl(\ell_{\min}(q_a),\, \ell_{\min}(q_b)\bigr) + 2\,e,
$$

where the factor two accounts for erosion acting on both quadrangles. At low resolution erosion shrinks quadrangles substantially and can drastically reduce the shortest edge length, which would make the unadjusted shortest-edge limit too tight.
:::

:::definition[Multi-run reference pattern]
Radially uneven blur makes checkers separate at different erosion levels. The level $e^\ast = \arg\max_e |\mathcal{Q}_e|$ with the most quadrangles supplies the reference pattern. The remaining levels are visited from the most strongly eroded downwards, and each unmatched quadrangle that can be matched geometrically to the current border of the reference pattern is added to it.
:::

## Procedure

:::algorithm[Rufli blurred-checkerboard detection]
::input[Grayscale image $I$; pattern dimensions $(r, c)$.]
::output[The detected inner-corner positions with their grid adjacency (possibly a partial pattern).]

1. Binarise $I$ with an adaptive threshold using a mean mask.
2. For each erosion level $e = 1, 2, \dots$, erode the binary image with the cross and rect kernels alternating, extract contours, and approximate them by polygons to obtain $\mathcal{Q}_e$. Use a conservative polygon-approximation level (low deviation threshold) here, which avoids approximating blur-merged checkers as one quadrangle at the cost of fewer quadrangles; the looser level is used only in the multi-run matching of step 4, where it yields more candidate quadrangles.
3. Within each level, link quadrangles: form candidate corner pairs with distance below $d_{\mathrm{limit}}$, then accept those that pass the midline linking test.
4. Take the level $e^\ast$ with the most quadrangles as the reference pattern. Match the quadrangles of all erosion levels to its border, most strongly eroded level first, with the looser polygon-approximation level; add each match and repeat until no quadrangle is added.
5. Return the corners of the extended reference pattern with their adjacency; the paper evaluates the method by the number of corners found per image, so a partial pattern is a valid result.
:::

# Implementation

The distortion-tolerant linking test (with kernel alternation, one of the paper's two most important changes) and the adaptive distance limit, in Rust. The side test uses, for each quadrangle, the two lines through the midpoints of its opposite edges:

```rust
type P = [f64; 2];

fn mid(a: P, b: P) -> P { [(a[0] + b[0]) / 2.0, (a[1] + b[1]) / 2.0] }

// Signed side of point p w.r.t. the directed line through a and b.
fn side(a: P, b: P, p: P) -> f64 {
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
}

// Two lines per quadrangle: midpoints of opposite edges (0,2) and (1,3).
fn midlines(q: &[P; 4]) -> [(P, P); 2] {
    [
        (mid(q[0], q[1]), mid(q[2], q[3])),
        (mid(q[1], q[2]), mid(q[3], q[0])),
    ]
}

fn dist(a: P, b: P) -> f64 { ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2)).sqrt() }

fn shortest_edge(q: &[P; 4]) -> f64 {
    (0..4).map(|i| dist(q[i], q[(i + 1) % 4])).fold(f64::INFINITY, f64::min)
}

/// `src` is a corner of `qa`, `cand` a corner of `qb`, `erosion` the level.
fn link(qa: &[P; 4], qb: &[P; 4], src: P, cand: P, erosion: f64) -> bool {
    let d_limit = shortest_edge(qa).min(shortest_edge(qb)) + 2.0 * erosion; // Eq. 1
    if dist(src, cand) >= d_limit { return false; }
    midlines(qa).iter().chain(midlines(qb).iter()).all(|&(a, b)| {
        side(a, b, src) * side(a, b, cand) > 0.0 // same side of every line
    })
}
```

# Remarks

- The method requires the full pattern to be visible with known $(r, c)$, a black-and-white pattern, and a white border around it of at least one checker width; the border matters because under bright back-lighting the adaptive threshold can classify a narrow white border as dark.
- It has a resolution floor: a checker that is too small to appear as a separate quadrangle at one erosion level and already merged with a neighbour at the next never appears in any run, and multi-run stitching cannot recover it.
- Stitching quadrangles from heavily eroded levels lowers corner localisation accuracy; the method favours correct pattern extraction over corner accuracy. Accuracy at about one pixel is the detection-stage figure, and subpixel accuracy is left to a downstream Harris-based corner refiner, which the paper states removes the error only when little blur is present.
- The paper reports results on six test sets of 10 images each, with reference corners from manual selection on the two blurred sets. Detection counts are about $33.4$ against $8.3$ of $42$ corners (roughly fourfold) on the hardest set (640×480, blurred, spherical mirror) and $42$ against $37.2$ of $42$ on the near-planar, unblurred 1280×960 set, where the paper calls the two methods equal in footing. Mean corner error is $0.62$ to $1.05$ px for the method and $1.05$ to $1.77$ px for the OpenCV baseline.
- The polygon-approximation thresholds and the erosion schedule are not specified numerically, and the midline test is evaluated only on the hyperbolic, spherical and Christmas-ball mirror setups tested; the paper argues it can be verified geometrically to work under severe distortion but gives no quantitative limit.
- Experiments use omnidirectional camera rigs only; the paper states the method applies to perspective cameras as well.

# References

1. M. Rufli, D. Scaramuzza, R. Siegwart. *Automatic detection of checkerboards on blurred and distorted images.* IEEE/RSJ IROS, 2008. DOI: [10.1109/IROS.2008.4650703](https://doi.org/10.1109/IROS.2008.4650703)
2. D. Scaramuzza, A. Martinelli, R. Siegwart. *A Toolbox for Easily Calibrating Omnidirectional Cameras.* IEEE/RSJ IROS, 2006.
