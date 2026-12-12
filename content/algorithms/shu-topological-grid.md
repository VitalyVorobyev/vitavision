---
title: "Topological Grid Finding"
date: 2026-04-16
summary: "Recover the integer $(i, j)$ grid coordinate of every corner in a checkerboard calibration image by Delaunay-triangulating the corners, merging same-colour triangle pairs into quads, topologically and geometrically filtering illegal quads, and flood-filling coordinates through the resulting mesh."
tags: ["chessboard"]
domain: targets
tasks: [chessboard-detection]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-gradient, topological-grid-recovery]

failureModes: []
relations:
  - type: compared_with
    target: laureano-topological-chessboard
    confidence: medium
    caution: "Laureano cites Shu as prior work and drops its Harris corners and marker circles; the Delaunay topology core is shared, but the paper claims no lineage and runs no comparison."
  - type: alternative_formulation_of
    target: geiger-chessboard-detector
    confidence: medium
    caution: "Same subproblem, labelling candidate corners with grid coordinates: Shu walks a Delaunay quad mesh, Geiger grows seeds by energy minimisation (multi-board). Neither paper cites the other."
sources:
  primary: shu2009-topological
  references: [harris1988-corner]
  notes: |
    Pipeline: (1) Harris corners with subpixel refinement (§2); (2) Delaunay
    triangulation of the corner set, Watson's algorithm, O(n²) worst case and near-linear in practice (§2.1);
    (3) merge each triangle with its unique same-colour edge neighbour into a
    quadrilateral (§3); (4) topological filtering — drop quads with two nodes
    of edge-degree > 4 (§4); (5) geometric filtering — drop quads whose
    opposite-edge length ratio > 10 (§4); (6) flood-fill integer grid
    coordinates from an arbitrary seed (§5). Complexity linear in the number of
    corners in practice. Pattern uses three marker circles to fix origin and x-axis.
---

# Goal

Recover the position of every detected corner within the regular grid of a checkerboard calibration pattern. The paper's pattern is a checkerboard variant with three marker circles; absolute coordinates require them, and without them the labelling is relative. Input: a grayscale image $I: \Omega \to \mathbb{R}$ and a set of detected corner locations $C = \{p_k\} \subset \Omega$. Output: an integer coordinate $(i_k, j_k) \in \mathbb{Z}^2$ assigned to each corner that lies on the pattern grid, and a rejection flag for corners that do not. The grid labeling uses only the topology of the quad mesh built from a Delaunay triangulation of $C$; colour and geometric tests are used to build and filter that mesh. The method does not fit lines to pattern edges, tolerates curved edges from radial distortion, and handles partial occlusion of the pattern.

# Algorithm

Let $C = \{p_k\} \subset \mathbb{R}^2$ denote the image corner locations. Let $T = \operatorname{Del}(C)$ denote the Delaunay triangulation of $C$ — the unique triangulation in which every triangle's circumcircle contains no point of $C$. Let each triangle $t \in T$ carry an interior colour $\bar c(t) = \operatorname{mean}_{q \in \operatorname{int}(t)} I(q)$, averaged over pixels at a small distance from the triangle edges. Let $Q$ denote the quadrilateral mesh obtained by merging triangle pairs as defined below, and let $\deg_Q(n)$ denote the edge-degree of node $n$ in $Q$.

:::definition[Same-colour merge]
Two Delaunay triangles $t_1, t_2$ sharing an edge are merged into a quadrilateral when their interior means agree under a fixed tolerance $\tau$:

$$
|\,\bar c(t_1) - \bar c(t_2)\,| \leq \tau.
$$

Under the checkerboard pattern, every interior triangle has exactly one same-colour edge-neighbour; pairs that pass the test correspond to a black or white tile.
:::

:::definition[Topological legality]
A quadrilateral $q \in Q$ is topologically legal when fewer than two of its four nodes carry edge-degree greater than $4$ in $Q$:

$$
\bigl|\,\{\,n \in q : \deg_Q(n) > 4\,\}\,\bigr| < 2.
$$

The grid has every interior node at degree $4$ and every boundary node at degree $2$ or $3$; any node of degree $\geq 5$ marks an inconsistency, as when a spurious corner from the background or noise is connected into the mesh; the high-degree node itself may be a genuine corner adjacent to the spurious one.
:::

:::definition[Geometric legality]
A quadrilateral $q$ with opposite edges $(e_1, e_3)$ and $(e_2, e_4)$ is geometrically legal when both opposite-edge length ratios stay below $10$:

$$
\frac{\max(|e_1|, |e_3|)}{\min(|e_1|, |e_3|)} \leq 10
\quad\text{and}\quad
\frac{\max(|e_2|, |e_4|)}{\min(|e_2|, |e_4|)} \leq 10.
$$

The constant $10$ is deliberately conservative — an imaged tile stays within it until the camera points at the pattern at a grazing angle, at which point the upstream corner detection is already unreliable.
:::

:::definition[Coordinate propagation]
Given a seed quad with assigned node coordinates and a neighbour quad sharing edge $(n_s, n_e)$, the four node coordinates of the neighbour are fixed, in the paper's left-to-right example (entering through the predecessor's second edge), by finding the slot $i$ of $n_s$ in the neighbour and assigning:

$$
\begin{aligned}
N_i &= (n_s.x,\; n_s.y), \\
N_{(i+1)\bmod 4} &= (n_s.x + 1,\; n_s.y), \\
N_{(i+2)\bmod 4} &= (n_s.x + 1,\; n_s.y + 1), \\
N_{(i+3)\bmod 4} &= (n_s.x,\; n_s.y + 1).
\end{aligned}
$$

The assignment is purely topological — it uses only the shared-edge indices, not pixel geometry — so it survives radial distortion and perspective foreshortening.
:::

## Procedure

:::algorithm[Topological grid finding]
::input[Grayscale image $I$; corner set $C$; colour tolerance $\tau$; aspect-ratio bound $r_{\max} = 10$; degree bound $d_{\max} = 4$.]
::output[A partial map $\Phi: C \to \mathbb{Z}^2$ assigning integer grid coordinates to corners on the pattern; the remaining corners are rejected.]

1. Compute $T = \operatorname{Del}(C)$.
2. For each triangle $t \in T$, compute $\bar c(t)$ by averaging $I$ over pixels at distance $\geq \delta$ from the triangle edges.
3. For each triangle $t$, merge with its single edge-neighbour $t'$ that satisfies $|\bar c(t) - \bar c(t')| \leq \tau$. Emit a quadrilateral. Handling of triangles with no same-colour neighbour (here: discard) is not stated in the paper.
4. Construct the quad mesh $Q$ and compute $\deg_Q(n)$ for every node $n$.
5. Drop every $q \in Q$ that fails topological legality.
6. Drop every remaining $q$ whose opposite-edge length ratio exceeds $r_{\max}$.
7. Rectify the surviving quads by homography and drop those far from squares.
8. Drop connected components of $Q$ with a small number of quads.
9. Pick any surviving quad as seed; assign its four nodes coordinates $(0, 0), (1, 0), (1, 1), (0, 1)$.
10. Flood-fill the remaining quads: for each unlabelled quad adjacent to a labelled one through edge $(n_s, n_e)$, apply coordinate propagation. Each quad is visited exactly once.
11. Locate the three marker circles on the pattern, read off the origin and x-axis direction, and transform the labelled coordinates into the reference frame.
:::

![shu-topological-grid pipeline: 6-stage flow from Harris corners through Delaunay triangulation, same-colour triangle merging into quads, topological degree filtering, geometric aspect-ratio filtering, to flood-fill integer grid coordinate assignment.](./images/shu-topological-grid/pipeline.svg)

# Implementation

The three legality tests and the coordinate propagation step translate directly from the definitions above.

```rust
type Node = (i32, i32);

struct Quad {
    nodes: [NodeId; 4],     // indices into the mesh's node array
    coords: [Option<Node>; 4],
}

fn is_topologically_legal(q: &Quad, deg: &[u32]) -> bool {
    q.nodes.iter().filter(|&&n| deg[n as usize] > 4).count() < 2
}

fn is_geometrically_legal(edge_len: [f32; 4], r_max: f32) -> bool {
    let ratio = |a: f32, b: f32| a.max(b) / a.min(b);
    ratio(edge_len[0], edge_len[2]) <= r_max
        && ratio(edge_len[1], edge_len[3]) <= r_max
}

fn propagate(next: &mut Quad, ns_slot: usize, ns_coord: Node) {
    let (x, y) = ns_coord;
    next.coords[ns_slot]             = Some((x,     y));
    next.coords[(ns_slot + 1) % 4]   = Some((x + 1, y));
    next.coords[(ns_slot + 2) % 4]   = Some((x + 1, y + 1));
    next.coords[(ns_slot + 3) % 4]   = Some((x,     y + 1));
}
```

The flood-fill outer loop enqueues each quad once — every labelled quad pushes its unlabelled edge-neighbours (the queue is not described in the paper); the queue is drained in $O(|Q|)$ time, and $|Q|$ is linear in the corner count.

# Remarks

- Complexity: linear in the number of corners in practice. The Delaunay step uses Watson's algorithm, $O(n^2)$ worst case and near-linear in practice ($O(n \log n)$ algorithms exist); the flood-fill visits each quad exactly once.
- Topological tests are threshold-free and run before geometric tests. The degree test uses the integer grid property $\deg_Q(n) \leq 4$; the aspect-ratio and connected-component tests rely on numerical thresholds and are applied only to what survives.
- Radial distortion does not affect labelling. Curved grid edges alter pixel geometry but not Delaunay adjacency, and coordinate propagation uses only adjacency.
- The detector fails at extreme viewing angles (roughly $\leq 10^{\circ}$ from the pattern plane) where Delaunay triangulation crosses tile boundaries instead of diagonalizing them. At such angles the upstream corner detector is also unreliable.
- Delaunay triangulation is not projective-invariant in general; the algorithm's practical robustness is empirical rather than a theorem. Extreme projective transforms can flip a diagonal and produce misaligned quads even when every corner is detected.
- The paper uses Harris and does not discuss other corner detectors; whether another upstream detector can feed the Delaunay stage is not stated in the paper.

## When to choose Shu over Laureano

[Laureano](/atlas/laureano-topological-chessboard) (2013) uses the same Delaunay-based topology approach as Shu (2009) but at a different graph granularity. Shu filters at the **quad** level after merging same-colour triangle pairs; Laureano filters at the **triangle** level directly, with a per-triangle uniform-interior + same-colour-neighbour rule. Laureano iterates its filter to a fixed point; the paper describes no iteration for Shu's topological then geometric filters.

| | Shu (2009) | Laureano (2013) |
|---|---|---|
| Graph unit | quad (merged triangle pair) | triangle (directly from Delaunay) |
| Validity rule | $\deg_Q(n) \leq 4$ + aspect ratio | $\geq 1$ same-colour neighbour; rule 3 (kept as valid): "triangles that have only two neighbors of the same color and different color triangle taken as a reference" |
| Coordinate propagation | flood-fill on quad mesh | reflection across shared edges from a seed triangle pair |
| Subpixel refinement | upstream detector handles it | explicit Chen-Zhang Hessian solve at surviving vertices |
| Partial-pattern recovery | local (each connected quad component) | local (orphan-vertex removal after the iterative filter) |

Choose Shu when (1) you have a clean upstream corner detector that produces well-separated saddle candidates and you want the simpler quad-mesh post-processing — the merge step removes the per-triangle bookkeeping; (2) the refinement is handled separately. Choose Laureano when you want the topology filter and the subpixel refinement to be part of the same pipeline — Laureano explicitly invokes the Chen-Zhang Hessian saddle solve only at vertices that have already passed the topology filter, which avoids wasting refinement compute on false positives.

# References

1. C. Shu, A. Brunton, M. Fiala. *A topological approach to finding grids in calibration patterns.* Machine Vision and Applications, 2009. DOI: [10.1007/s00138-009-0202-2](https://doi.org/10.1007/s00138-009-0202-2)
2. C. Harris, M. J. Stephens. *A Combined Corner and Edge Detector.* Alvey Vision Conference, 1988. DOI: [10.5244/c.2.23](https://doi.org/10.5244/c.2.23)
