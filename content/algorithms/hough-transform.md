---
title: "Hough Transform for Lines"
date: 2026-12-13
summary: "Detect colinear or nearly colinear figure points in a binary picture by mapping each point to a sinusoid in a quantised (θ, ρ) accumulator, using the normal line parameterisation, and reading lines as cells with high counts; cost grows linearly with the number of points, and the same recipe extends to circles and other parametric curves at the price of a higher-dimensional accumulator."
tags: ["classical", "voting"]
domain: features
tasks: [feature-detection]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [non-maximum-suppression]
failureModes: []
sources:
  primary: duda1972-hough
  notes: |
    Normal form x cosθ + y sinθ = ρ (§2); point-to-curve map ρ = x_i cosθ + y_i sinθ (Eq. 1);
    θ in [0, π) with d1 values, ρ in [-R, R] with d2 cells, R the retina size (§3).
    Cost: n·d1 evaluations of ρ, linear in n, versus n(n-1)/2 pairs (§3); the saving needs
    n large compared with d1 and inexact line determination (§3, §5).
    Example (§4, Table I): 120 x 120 picture, d1 = 9 (20-degree steps), d2 = 86, threshold 35,
    nine local maxima, largest 77 at (0°, -5); two box lines missed; threshold 24 admits a false line.
    Circles (§5): (x-a)² + (y-b)² = c², cone in (a, b, c) space.
---

# Goal

Detect groups of colinear or nearly colinear points in a discrete set of $n$ figure points $\{(x_i, y_i)\}$ in the plane, typically the black pixels of a binary picture. Each figure point is mapped to a curve in a bounded parameter space of line parameters, the parameter space is divided into a grid of accumulator cells, and cells that collect many curves identify lines. Output: quantised line parameters $(\theta, \rho)$ together with the number of figure points supporting each. The method groups points without regard to contiguity along the line, and the same procedure applies to any curve family with a convenient low-dimensional parameterisation.

# Algorithm

Let $(x_i, y_i)$, $i = 1, \ldots, n$ denote the figure points.
Let $\theta \in [0, \pi)$ denote the angle of the normal to a line and $\rho \in [-R, R]$ the signed distance of the line from the origin, where $R$ is the size of the picture ("retina"), at least the largest distance from the origin to a picture point (in the example the origin is at the centre of the $120 \times 120$ picture and $\rho$ runs from $-85$ to $85$).
Let $d_1$ denote the number of uniformly spaced $\theta$ values and $d_2$ the number of $\rho$ cells.
Let $A(j, k)$ denote the accumulator count of the cell at angle index $j$ and radius index $k$.
Let $T$ denote the count threshold.

:::definition[Normal line parameterisation]
A line is described by its normal angle and distance from the origin:

$$
x\cos\theta + y\sin\theta = \rho.
$$

Both parameters are bounded: $\theta \in [0, \pi)$ and $\rho \in [-R, R]$. Slope-intercept parameters are unbounded, and near-vertical lines have arbitrarily large slope and intercept, so the whole unbounded parameter plane must be considered (or the problem solved twice with the axes interchanged) and the result depends on the choice of axes. The normal form removes both problems. Hough's original method used slope-intercept parameters; the normal parameterisation is the change this paper proposes.
:::

:::definition[Point-to-curve transformation]
A figure point $(x_i, y_i)$ maps to the sinusoid (Eq. 1)

$$
\rho = x_i\cos\theta + y_i\sin\theta
$$

in the $\theta$-$\rho$ plane, the set of all lines through that point. Each point of the $\theta$-$\rho$ plane is a line of the picture plane, and each figure point is a sinusoid in the $\theta$-$\rho$ plane. Two further properties follow. Curves from colinear points meet in one point $(\theta_0, \rho_0)$, the parameters of their common line. Dually, the points on the curve $\rho = x_0\cos\theta + y_0\sin\theta$ map to lines through $(x_0, y_0)$.
:::

:::definition[Accumulator and count]
The $\theta$-$\rho$ plane is divided into $d_1 \times d_2$ cells, with $\theta$ sampled at $d_1$ uniformly spaced values in $[0, \pi)$ and $\rho$ divided into $d_2$ cells over $[-R, R]$. Each figure point increments the cell containing $(\theta_j, \rho_{ij})$, where $\rho_{ij} = x_i\cos\theta_j + y_i\sin\theta_j$, for every $j = 1, \ldots, d_1$. The count $A(j, k)$ is the number of figure points whose curve passes through cell $(j, k)$. Quantising the plane into accumulator cells follows Hough's basic proposal.
:::

Fixing $\theta_j$, the counts $A(j, \cdot)$ form a histogram of the projections $x_i\cos\theta_j + y_i\sin\theta_j$ of the figure points onto the direction $\theta_j$, so a line appears as a tall histogram bin at its own angle.

## Procedure

:::algorithm[Hough line detection]
::input[Figure points $\{(x_i, y_i)\}_{i=1}^n$; picture size $R$; cell counts $d_1$, $d_2$; threshold $T$.]
::output[Quantised lines $(\theta_j, \rho_k)$ with counts $A(j, k) \geq T$ that are local maxima of $A$.]

1. Initialise $A(j, k) \leftarrow 0$ for all cells.
2. For each figure point $(x_i, y_i)$ and each $j = 1, \ldots, d_1$, compute $\rho = x_i\cos\theta_j + y_i\sin\theta_j$, find the cell index $k$ of $\rho$, and increment $A(j, k)$.
3. Select the cells with $A(j, k) \geq T$ that are local maxima of $A$.
4. Report each selected cell as the line $x\cos\theta_j + y\sin\theta_j = \rho_k$ with its count.
:::

The threshold $T$ is set from the minimum size of a significant group; when that size is known, all such groups can be detected, subject to the quantisation limits below. Selecting local maxima in step 3 is the peak-finding step; it applies the idea behind [non-maximum suppression](/atlas/non-maximum-suppression) to the accumulator: a cell is kept only if no neighbouring cell has a higher count. The paper does not specify the neighbourhood.

## Cost

Step 2 evaluates $\rho$ $n d_1$ times, and inspecting the accumulator touches $d_1 d_2$ cells, so the computation grows linearly with the number of figure points $n$. Testing all lines through pairs of points examines $n(n-1)/2$ pairs and grows quadratically. The paper explains the saving with the dual property: adding the curve of a point records the $d_1$ quantised lines through it, and because $\theta$ is quantised these are all the lines through that point; an exhaustive method instead considers the $n - 1$ lines joining the point to every other figure point. The saving holds because the line parameters are determined only to within a cell and when $n$ is large compared with $d_1$; performing the transformation analytically, with exact intersections of curves, gives no saving.

## Worked example

The example picture is $120 \times 120$ and is obtained from a television image of a box by a differencing operation that marks significant intensity changes. The accumulator uses $d_1 = 9$ angle values (a $20°$ step, chosen to keep the array small) and $d_2 = 86$ two-element $\rho$ cells. With threshold $35$, nine local maxima are found; the largest entry is $77$ at $(0°, -5)$, the middle vertical edge of the box. Every one of the nine groups corresponds to a physically meaningful line. The example and the paper's remarks on it show three limitations:

- Two significant lines on top of the box are missed: one because it contains very few points, the other because it falls between the angle samples at $80°$ and $100°$.
- Lowering the threshold from $35$ to $24$, the value needed for the top left-hand edge of the box, would also admit a false line.
- In general (not in this example), because the grouping ignores contiguity, a best-fit line can be distorted by unrelated figure points elsewhere in the picture, and meaningless colinear groups can be detected.

A step smaller than $20°$ is required in practice.

## Extension to circles and other curves

For any curve family with a convenient parameterisation, each figure point maps to the locus of parameter values of curves through that point, and the accumulator is built over the full parameter space. For circles $(x - a)^2 + (y - b)^2 = c^2$, a figure point $(x_i, y_i)$ maps to the surface $(x_i - a)^2 + (y_i - b)^2 = c^2$, a right circular cone in $(a, b, c)$ space, and the accumulator is three-dimensional. Bounded parameters are preferable but not essential. The quantisation covers the whole parameter space, so the computation grows exponentially with the number of parameters.

# Implementation

The line accumulator and thresholded local-maximum search in Rust:

```rust
/// Accumulate figure points into a (theta, rho) grid of d1 x d2 cells; rho in [-r, r], where r must bound |rho| (e.g. half the diagonal with the origin at the picture centre); votes outside are dropped.
fn hough_lines(pts: &[(f32, f32)], r: f32, d1: usize, d2: usize, t: u32) -> Vec<(f32, f32, u32)> {
    let mut acc = vec![0u32; d1 * d2];
    let trig: Vec<(f32, f32)> = (0..d1)
        .map(|j| (std::f32::consts::PI * j as f32 / d1 as f32).sin_cos())
        .collect();                                           // theta_j in [0, pi)
    for &(x, y) in pts {
        for (j, &(s, c)) in trig.iter().enumerate() {
            let rho = x * c + y * s;                          // Eq. 1
            let k = ((rho + r) / (2.0 * r) * d2 as f32).floor() as isize;
            if (0..d2 as isize).contains(&k) {
                acc[j * d2 + k as usize] += 1;                // vote in cell (j, k)
            }
        }
    }
    let mut lines = Vec::new();
    for j in 0..d1 {
        for k in 0..d2 {
            let v = acc[j * d2 + k];
            // 3 x 3 window; theta wraps at pi, where cell k pairs with d2 - 1 - k (rho -> -rho);
            // ties go to the first cell in scan order, so each peak is reported once
            let is_max = [(j + d1 - 1) % d1, j, (j + 1) % d1].iter().enumerate().all(|(dj, &jj)| {
                let wrap = (dj == 0 && j == 0) || (dj == 2 && j == d1 - 1);
                (k.saturating_sub(1)..=(k + 1).min(d2 - 1)).all(|kk| {
                    let i = jj * d2 + if wrap { d2 - 1 - kk } else { kk };
                    acc[i] < v || (acc[i] == v && i >= j * d2 + k)
                })
            });
            if v >= t && is_max {
                let theta = std::f32::consts::PI * j as f32 / d1 as f32;
                let rho = -r + (k as f32 + 0.5) * 2.0 * r / d2 as f32;
                lines.push((theta, rho, v));                  // line and its point count
            }
        }
    }
    lines
}
```

The $\rho$ cell index and the $3 \times 3$ local-maximum window are implementation conventions; the procedure fixes only the grid, the threshold and the vote of Eq. 1. The window wraps the $\theta$ axis, since $(\theta, \rho)$ near $\pi$ and $(0, -\rho)$ are the same line, and breaks ties in scan order, so each peak is reported once ($d_1 \geq 2$).

# Remarks

- Complexity: $O(n\,d_1)$ votes plus an inspection of $d_1 d_2$ cells, linear in the number of figure points; the pairwise alternative is $O(n^2)$. Memory is $d_1 d_2$ cells.
- Quantisation trade-off: finer $\theta$ and $\rho$ cells give better resolution but increase computation time and expose the problem of clustering entries from nearly colinear points; coarse cells make a line fall between samples and be missed.
- Threshold trade-off: a threshold low enough to detect weak true lines can admit false lines, and a line with few points can be missed even when the angle sampling is adequate.
- Scope: the transform finds colinear points without regard to contiguity, takes the figure points as given from an upstream operation, and gives no sub-cell refinement of $(\theta, \rho)$.
- Restricted searches: testing for points on a line through $(x_0, y_0)$ needs only the curve $\rho = x_0\cos\theta + y_0\sin\theta$; testing for lines of direction $\theta_0$ needs only the vicinity of $\theta = \theta_0$.
- Curves with many parameters are impractical because the accumulator grows exponentially with the parameter count.

# References

1. R. O. Duda, P. E. Hart. *Use of the Hough transformation to detect lines and curves in pictures.* Communications of the ACM, 15(1):11–15, 1972. [PDF](https://www.cse.unr.edu/~bebis/CS474/Handouts/HoughTransformPaper.pdf)
