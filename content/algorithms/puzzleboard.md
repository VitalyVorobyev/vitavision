---
title: "PuzzleBoard"
date: 2026-04-16
summary: "Detect and decode a self-identifying checkerboard calibration pattern: saddle-point corners from a Hessian response, grid reconstruction via Kruskal minimum spanning forest over the direct-neighbour edges selected from each corner's 9 nearest neighbours, absolute corner position on a $501 \\times 501$ grid from cross-correlation against two binary de Bruijn factor maps."
tags: ["chessboard", "fiducial-markers"]
domain: targets
tasks: [chessboard-detection]
author: "Vitaly Vorobyev"
difficulty: advanced
editorAlgorithmId: puzzleboard
prerequisites: [image-gradient, hessian-saddle-response, topological-grid-recovery]
failureModes: []
sources:
  primary: stelldinger2024-puzzleboard
  references: [harris1988-corner, chen2005-xcorner]
  notes: |
    Pattern: checkerboard overlaid with binary circles at every edge midpoint.
    The circles encode a sub-perfect map of type (501, 501; 3, 3)_4 — every
    3×3 window of 2-bit codes is unique. The map is the superposition of two
    binary sub-perfect maps A of type (3, 167; 3, 3)_2 and B of type (167, 3; 3, 3)_2,
    built from (3, 3)_2 de Bruijn rings.
    Detection pipeline (§4): Hessian-based saddle response s = f_xy² − f_xx·f_yy
    − k(f_xx + f_yy)² with default k = 1 (§4.1); subpixel refinement by
    grayscale centroid in 3×3 (§4.1); 9-nearest-neighbour graph with direct
    vs diagonal disambiguation via Hessian eigenvector directions (§4.2);
    minimum spanning forest by Kruskal with union-find (§4.2); bit read at
    the middle third of each edge (§3 motivates the 1/3 circle diameter);
    cross-correlation decoding against A, A', B, B' (8 cross-correlations of
    patterns of at most 3×167 and 167×3); absolute position (x_A + 167·[(x_A − x_B) mod 3], y_B + 167·[(y_B
    − y_A) mod 3]) on {0,…,500}^2 (§4.3). Bit repetition every three rows and
    columns gives majority-voting error correction tolerating up to 40 % wrong bits
    after voting (§4.3).
---

# Goal

Detect every corner of a PuzzleBoard calibration pattern in a grayscale image and assign each detected corner its absolute integer position on the pattern's $501 \times 501$ grid. Input: image $I: \Omega \to \mathbb{R}$ and the pattern's code array $C \in \{0,1,2,3\}^{501 \times 501}$. Output: a set of triples $\{(p_k, u_k, v_k)\}$ where $p_k \in \Omega$ is a subpixel corner location and $(u_k, v_k) \in \{0,\dots,500\}^2$ is that corner's grid coordinate on the pattern. The pattern is self-identifying: the absolute position of any corner is recovered from a local window, without seeing the pattern boundary, tolerating partial occlusion, severe perspective, and image resolution as low as roughly $3.3$ pixels per checkerboard edge.

# Algorithm

Let $I_x, I_y, I_{xx}, I_{xy}, I_{yy}$ denote the first- and second-order Gaussian-smoothed derivatives of $I$. Let

$$
H(x, y) = \begin{bmatrix} f_{xx} & f_{xy} \\ f_{xy} & f_{yy} \end{bmatrix}
$$

denote the Hessian at $(x, y)$, with shorthands $f_{xx} = I_{xx}(x, y)$, etc. A checkerboard corner is a saddle point of $I$ — a critical point where $H$ has eigenvalues of opposite sign.

Let $A \in \{0, 1\}^{3 \times 167}$ and $B \in \{0, 1\}^{167 \times 3}$ denote two cyclic binary sub-perfect maps in which every $3 \times 3$ window is unique. The pattern's code array is their superposition,

$$
C(u, v) = \bigl(\,A(v \bmod 3,\; u \bmod 167),\; B(v \bmod 167,\; u \bmod 3)\,\bigr)
\;\in\; \{0, 1\}^2 \cong \{0, 1, 2, 3\},
$$

cyclic of period $\operatorname{lcm}(3, 167) = 501$ in both axes. Every $3 \times 3$ window of $C$ is unique — two positions sharing a $3 \times 3$ window force equal windows on both factor maps, hence equal indices modulo $(3, 167)$ and $(167, 3)$, hence equal indices modulo $501$.

:::definition[Saddle response ($s$)]
A Hessian-based score, large at X-junctions where the two principal curvatures have opposite sign and balanced magnitudes.

$$
s = f_{xy}^{\,2} - f_{xx} f_{yy} - k\,(f_{xx} + f_{yy})^2.
$$

The default constant is $k = 1$. The first two terms equal $-\det(H)$, positive at saddles; the last term penalises the trace, suppressing blobs where both curvatures have the same sign.
:::

:::definition[Edge-bit encoding]
Each edge of the $501 \times 501$ checkerboard carries one bit of the code, rendered as a circle at the edge midpoint with diameter equal to $\tfrac{1}{3}$ of the edge length.

The $\tfrac{1}{3}$ ratio is the operational constant: under a pinhole projection, as long as the next corner beyond the edge is still in front of the camera, the imaged midpoint between two corners is the image of a point in the middle third of the edge, hence inside the circle, so reading the bit reduces to a grayscale comparison at a known subpixel location.
:::

![Edge-bit placement: one bit per checkerboard edge, rendered as a circle of diameter L/3 centred on the edge midpoint.](./images/puzzleboard/edge-bit-placement.svg)

:::definition[Position decoding]
Given the observed pattern after bit-reading and majority voting, compute 8 cross-correlations: the horizontal and vertical observed bit patterns (at most $3 \times 167$ and $167 \times 3$) against $A$, $B$ and their $180^\circ$ rotations $A'$, $B'$. Let the peaks occur at $(x_A, y_A)$ and $(x_B, y_B)$ with ranges $x_A, y_B \in \{0, \dots, 166\}$ and $x_B, y_A \in \{0, 1, 2\}$. The detected code's top-left position on the $501 \times 501$ grid is

$$
\begin{aligned}
u &= x_A + 167 \cdot \bigl[(x_A - x_B) \bmod 3\bigr], \\
v &= y_B + 167 \cdot \bigl[(y_B - y_A) \bmod 3\bigr].
\end{aligned}
$$

Per axis, one factor map gives the position modulo 167 and the other gives it modulo 3; since $\gcd(3, 167) = 1$, the two residues fix the position modulo 501, and the bracket term selects which 167-block it lies in.
:::

## Procedure

:::algorithm[PuzzleBoard detection and decoding]
::input[Grayscale image $I$; saddle constant $k = 1$; factor maps $A, B$ with $N = 167$.]
::output[Set of $(p_k, u_k, v_k)$ triples: subpixel image location and absolute grid coordinate for each detected corner.]

1. Compute Gaussian-smoothed Hessian components $f_{xx}, f_{xy}, f_{yy}$ across $I$.
2. Compute the saddle response $s$ at every pixel. Retain pixels at which $s$ exceeds a threshold and is a local maximum.
3. Reject candidates that fail a centrosymmetric test on the surrounding intensities.
4. Refine each surviving candidate to subpixel position by grayscale centroid over a $3 \times 3$ neighborhood of the response map.
5. For each corner $p$, find its $9$ nearest neighbours. Separate direct grid neighbours from diagonal neighbours using the two Hessian eigenvector directions at $p$, which bisect the black/white sectors. Valid for projection angles up to about $72^\circ$ (pinhole camera at sufficient distance).
6. Build the corner graph with edge weights monotone in edge length and in the saddle response at the endpoints. Run Kruskal's algorithm with a union-find structure; the union-find merge keeps the two subtrees' relative orientation consistent.
7. For each axial edge of the reconstructed grid, read one bit: compare the average grayscale at the two endpoints with the grayscale sampled at the subpixel edge midpoint.
8. Apply majority voting: the code repeats every three rows and every three columns, so each bit of $A$ repeats every three rows and each bit of $B$ every three columns, and every visible repetition is a vote. The number of votes grows with the visible board size.
9. Cross-correlate the read grid against $A, A', B, B'$. Pick the two strongest peaks, yielding $(x_A, y_A)$ and $(x_B, y_B)$.
10. Compute $(u, v)$ via the position-decoding formula; assign grid coordinates to every detected corner by offsetting from the decoded anchor.
:::

![puzzleboard pipeline: 8-stage flow from Hessian computation through saddle response and subpixel refinement, 9-NN Kruskal grid reconstruction, edge-bit reading with majority voting, cross-correlation against factor maps, to absolute grid position decoding.](./images/puzzleboard/pipeline.svg)

# Implementation

The saddle response is a per-pixel scalar in the Hessian components; position decoding is modular arithmetic on the cross-correlation peaks.

```rust
/// Hessian-based saddle response for every pixel (default k = 1).
fn saddle_response(fxx: &[f32], fxy: &[f32], fyy: &[f32], k: f32) -> Vec<f32> {
    fxx.iter().zip(fxy).zip(fyy)
        .map(|((&xx, &xy), &yy)| xy * xy - xx * yy - k * (xx + yy).powi(2))
        .collect()
}

/// Decode absolute position on the 501×501 grid from cross-correlation peaks.
/// x_a, y_b ∈ {0, …, 166};   x_b, y_a ∈ {0, 1, 2}.
fn decode_position(x_a: usize, y_a: usize, x_b: usize, y_b: usize) -> (usize, usize) {
    const N: usize = 167;
    let dx = (x_a as i32 - x_b as i32).rem_euclid(3) as usize;
    let dy = (y_b as i32 - y_a as i32).rem_euclid(3) as usize;
    (x_a + N * dx, y_b + N * dy)
}
```

The response kernel is arithmetic-only per pixel; the decoder is two modular operations per frame.

# Remarks

- The saddle response uses the Hessian $H$ rather than the structure tensor. At a checkerboard X-junction, $H$ has eigenvalues of opposite sign — so $-\det(H) > 0$ — while a blob gives same-sign eigenvalues and a flat region gives near-zero eigenvalues. The $k \cdot \operatorname{tr}(H)^2$ term subtracts the blob component.
- Complexity is linear in image size: Hessian filtering, response evaluation, non-maximum suppression, and neighbour lookup each run in $O(|\Omega|)$; Kruskal's MSF runs in near-linear time in the corner count.
- Position encoding is local: a decoded grid coordinate uses a $3 \times 3$ window of bits (18 raw bits), so the pattern is self-identifying under occlusion as long as at least one such window is visible. The window is unique only for known orientation; over all 24 edges of a $3 \times 3$ patch, 99.33% of patches are unique under rotation, and every $4 \times 4$ patch is.
- Error tolerance: for a sufficiently large visible board, up to about $40\%$ ($401$ of $1002$) of the bits after majority voting may be wrong and the position still decodes; the raw per-edge error rate can be higher. The minimum Hamming distance at a wrong position is $804$ of $1002$ bits.
- Minimum resolution: decoding succeeds at roughly $5$ pixels per checkerboard edge at full reliability, and recovers under error correction at $3.3$ pixels per edge — well below the $\geq 25$ px per edge typically needed to read the ArUco markers of a ChArUco board.
- Backward compatibility: checkerboard detectors that are not disturbed by the edge circles still locate the corners on a PuzzleBoard, and the PuzzleBoard detector also works on plain checkerboards (without position decoding).
- ChESS is a corner detector of the kind §4.1 says can be applied to PuzzleBoards in place of the Hessian step; the decoder's step 5 then needs corner orientation, which ChESS would have to supply. It does no grid recovery or position decoding. See [When to choose ChESS over PuzzleBoard](/atlas/chess-corners#when-to-choose-chess-over-puzzleboard).

# References

1. P. Stelldinger, N. Schönherr, J. Biermann. *PuzzleBoard: A New Camera Calibration Pattern with Position Encoding.* arXiv 2409.20127, 2024. [arxiv.org/abs/2409.20127](https://arxiv.org/abs/2409.20127)
2. C. Harris, M. J. Stephens. *A Combined Corner and Edge Detector.* Alvey Vision Conference, 1988. DOI: [10.5244/c.2.23](https://doi.org/10.5244/c.2.23)
