---
title: "Topological Grid Recovery"
date: 2026-05-02
summary: "Verify candidate calibration-pattern corners by constructing a graph over them (Delaunay triangulation, k-nearest-neighbours, or proximity) and accepting only configurations that match the expected chessboard topology — false positives are eliminated by structural rules rather than per-pixel response thresholds."
tags: ["chessboard", "graph-based"]
author: "Vitaly Vorobyev"
domain: features
difficulty: advanced
prerequisites: []
sources:
  references:
    - shu2009-topological
    - laureano2013-topological
    - fuersattel2016-ocpad
    - stelldinger2024-puzzleboard
---

# Definition

Topological grid recovery is a class of post-detection verification strategies for chessboard corner detectors. The pipeline runs in two phases: a cheap, permissive corner detector first emits candidate locations, then a graph is built over the candidates and only those that participate in a valid chessboard topology survive. The defining property: false positives are pruned by structural rules — counts of same-colour neighbours, alternating-colour cycles, valid quad orderings — rather than by tightening the per-pixel response threshold. This decouples sensitivity (the detector's recall) from specificity (the topology filter's precision), which is the key idea common to four of the chessboard X-corner pipelines in the atlas.

# Mathematical Description

## The shared shape

Let $C \subset \mathbb{Z}^2$ be the set of candidate corner pixels emitted by a per-pixel detector (Harris, Hessian saddle, a FAST-like Bresenham-circle alternation count, ROCHADE saddle points). Build a proximity graph $G = (C, E)$ over the candidates — typically one of:

- **Delaunay triangulation** $\mathrm{Del}(C)$ — the unique triangulation in which no triangle's circumcircle contains another candidate. Used by shu2009 and laureano2013.
- **$k$-nearest-neighbour graph** — each vertex linked to its $k$ closest neighbours. PuzzleBoard uses $k = 9$.
- **Subgraph search target** — a regular $r \times c$ chessboard model graph $G^*$; the largest common subgraph of the detected graph $G$ and $G^*$ is sought. Used by OCPAD, with VF2 as the exact matcher inside an error-tolerant search.

A topology filter $\mathcal{F}: G \to G'$ removes vertices and edges that violate the expected chessboard structure. The filter is applied to fixed point: orphan vertices are discarded, and the surviving subgraph carries the integer pattern coordinates.

## Variants — what "topology" means in each method

Each of the four methods picks a different graph model and a different filter:

:::definition[Quad-level filter (Shu 2009)]
Neighbouring Delaunay triangles of similar average colour are merged into quads. A node with edge-degree greater than 4 is illegal (a proper node of a regular grid mesh has degree 2, 3, or 4), and a quad with two illegal nodes is removed from the mesh. Quads that survive this topological test are then pruned geometrically (Shu §4: opposite-edge length ratio above 10, homography rectification, removal of small isolated groups), so the pipeline is not purely topological.
:::

:::definition[Triangle-level filter (Laureano 2013)]
Same Delaunay graph, but the unit of filtering is the triangle. A triangle is legal iff (i) its three vertices have uniform interior colour after Bradley-Roth adaptive binarisation (§3 of the paper), (ii) it has at least one same-colour neighbouring triangle, (iii) it has at most two same-colour neighbours. Iterate the filter until a fixed point is reached, then drop orphan vertices. Coordinate propagation from a seed triangle pair via reflection across shared edges (§4) carries the pattern indices.
:::

:::definition[Subgraph-isomorphism filter (OCPAD, Fürsattel 2016)]
Build a quad-mesh graph from the candidates. The expected pattern is the regular $r \times c$ checkerboard graph $G^*$. Search for the largest common subgraph of $G$ and $G^*$ by a binary search over subgraph size around an anchor vertex plus breadth-first region growing, using VF2 (Cordella 2004) as the exact matcher at each step (VF2 alone finds only exact matches). A candidate graph must contain at least 50% of the model graph's nodes (OCPAD §4 step 1). Tolerates extra edges, extra vertices, and missing vertices simultaneously — the differentiator from ROCHADE, which requires the full board to be visible.
:::

:::definition[Minimum-spanning-forest filter (PuzzleBoard, Stelldinger 2024)]
Build the 9-NN graph over saddle candidates (valid when all four direct grid neighbours are among the 9 nearest, guaranteed for a projection angle of at most 71.955°, §4.2); disambiguate "direct" (axis-aligned) edges from "diagonal" edges using each vertex's Hessian eigenvector directions. Prune diagonals; run Kruskal's MSF with union-find on the remaining direct-edge graph; absolute pattern coordinates come from cross-correlation against two cyclic binary sub-perfect (de-Bruijn-type) maps embedded in the pattern (§4.3).
:::

## Detection–verification decoupling

The four methods share an architectural pattern, even though their graphs and filters differ. In each:

1. The per-pixel detector is configured permissively — high recall, accepting many false positives. A Bresenham-circle alternation count (FAST-like) in [Laureano](/atlas/laureano-topological-chessboard); Harris in [Shu](/atlas/shu-topological-grid); Hessian saddle in [PuzzleBoard](/atlas/puzzleboard); ROCHADE centerline/saddle points in [OCPAD](/atlas/ocpad).
2. The topology filter handles specificity. The filter's parameters are structural (counts of same-colour neighbours, $k$ in $k$-NN, OCPAD's minimum inter-node distance and edge-length consistency checks) rather than a per-pixel response threshold.

The sources demonstrate partial-occlusion tolerance (all four) and, for OCPAD and PuzzleBoard, low-resolution inputs.

## Comparison summary

| Method | Graph | Filter unit | Tolerates partial board? | Recovers absolute index? |
|---|---|---|---|---|
| [Shu](/atlas/shu-topological-grid) | Delaunay | 4-cycle | Yes (locally) | Requires three-circle markers |
| [Laureano](/atlas/laureano-topological-chessboard) | Delaunay | Triangle | Yes (locally) | No — relative indices from an arbitrary seed triangle pair |
| [OCPAD](/atlas/ocpad) | Quad-mesh + reference graph | Subgraph isomorphism | Yes (error-tolerant subgraph search) | No — mapping to $G^*$ may be non-unique |
| [PuzzleBoard](/atlas/puzzleboard) | 9-NN | MSF on direct edges | Yes (any local window) | From cross-correlation against de-Bruijn map |

# Numerical Concerns

**Delaunay degeneracy at small angles.** The Delaunay triangulation is unique only when no four candidates are co-circular. Under heavy projective distortion or very densely packed corners (low-resolution boards), near-degenerate configurations occur and the resulting triangulation is unstable — a small perturbation flips edges. Shu demonstrates grid finding for camera orientations of 0–60° from the plane normal (Fig. 10); at about 10° from the pattern plane Delaunay triangles span tiles and detection fails (Fig. 4). Shu leaves the theoretical angle bound open; Stelldinger et al. note that even under orthographic projection checkerboard edges are not guaranteed to be Delaunay edges at projection angles of 66° or more (§4.2).

**Same-colour-neighbour boundary.** Laureano uses a "same-colour neighbour" predicate that depends on a binarisation of the image (Bradley-Roth); Shu instead compares the average colours of triangles. At pattern boundaries the colour test can be inconsistent, so both ignore pixels near the triangle edges in the colour test.

**Subgraph isomorphism complexity.** OCPAD picks as anchor the vertex with the highest quad density (counted by depth-3 BFS) and runs a binary search over subgraph size from it, so only a few VF2 calls are needed in practice. OCPAD averages roughly 360–480 ms per image on its benchmark sets, most of it in graph matching (§5.4, Table 2).

**Iterative filter convergence.** The triangle-level (Laureano) filter is applied until no invalid triangle remains, and only then are vertices that form no triangle removed (§3). Each non-final pass removes at least one triangle, so it terminates after at most as many passes as there are triangles. Shu describes a single degree test followed by geometric pruning, not an iteration.

**Anchor-vertex sensitivity.** OCPAD chooses the anchor by quad density to avoid non-board vertices; if the binary search stops early it grows the match vertex by vertex, breadth-first, around the anchor (§4.1).

**Cross-correlation decoding window.** PuzzleBoard's absolute-position recovery requires a sub-window of the 501×501 grid aligned with the detected MSF; the cross-correlation operates on the $3 \times 167$ and $167 \times 3$ binary sub-perfect maps A and B (and their 180° rotations). Decoding needs at least $3 \times 3$ pieces ($4 \times 4$ corners); $3 \times 3$ windows are rotation-unique for 99.33% of positions and $4 \times 4$ pieces for all (§3).

# Where it appears

The four methods listed above are the atlas instances; ChESS itself does not include topological recovery (it's a pure per-pixel detector), which is one reason it is often paired with one of the topology filters as a downstream verifier in larger pipelines.

# References

1. C. Shu, A. Brunton, M. Fiala. *A topological approach to finding grids in calibration patterns.* Machine Vision and Applications 21 (2010) 949–957. Quad-level Delaunay topology filter.
2. G. T. Laureano, M. S. V. de Paiva, A. S. da Silva. *Topological Detection of Chessboard Pattern for Camera Calibration* (2013). Triangle-level Delaunay filter; Chen-Zhang Hessian subpixel refinement at surviving vertices.
3. P. Fürsattel et al. *OCPAD – Occluded Checkerboard Pattern Detector* (WACV 2016). Subgraph-isomorphism filter via VF2.
4. P. Stelldinger, N. Schönherr, J. Biermann. *PuzzleBoard: A New Camera Calibration Pattern with Position Encoding.* arXiv:2409.20127 (2024). (MSF on 9-NN; cross-correlation against sub-perfect maps.)
5. L. Cordella et al. *A (sub)graph isomorphism algorithm for matching large graphs.* IEEE TPAMI 26(10):1367–1372, 2004. (VF2 algorithm used by OCPAD.)
