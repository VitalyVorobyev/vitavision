---
title: "FPFH and SAC-IA: Fast Point Feature Histograms for 3D Registration"
date: 2026-12-13
summary: "Coarse rigid alignment of two overlapping 3D point clouds: describe each point by a histogram of three Darboux-frame angles over its neighbourhood, computed in O(nk) through a simplified, re-weighted form (FPFH), then search for the rigid transform by sample consensus over descriptor-similar correspondences (SAC-IA), scored with a Huber penalty."
tags: ["local-descriptors", "robust-estimation", "classical"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [object-pose-estimation, feature-descriptors, ransac]
failureModes: []
sources:
  primary: rusu2009-fpfh
  notes: |
    Rusu, Blodow, Beetz, ICRA 2009. Darboux-frame angles (alpha, phi, theta), Eq. 1 (§II-A);
    PFH 5x5x5 = 125 bins, O(n k^2) (§III, §III-A); SPFH + weighted neighbours, Eq. 4,
    O(n k), reach up to 2r (§III-A); persistence analysis Eq. 2 (§II-B, §III-B);
    SAC-IA three steps and Huber penalty Eq. 5, Levenberg-Marquardt refinement (§IV);
    Table I timings on the Ljubljana outdoor pair (§V). FPFH length 15 inferred from the Fig. 7 axis.
---

# Goal

Estimate a rough rigid transform (rotation and translation, 6 DOF) that aligns two overlapping partial 3D views of a scene, with no initial pose given. Input: two point clouds with estimated surface normals. Output: a transform that places the data inside the convergence basin of a local non-linear optimiser, which then refines it. The method has two parts: a local geometric descriptor, the Fast Point Feature Histogram (FPFH), and an alignment search, the Sample Consensus Initial Alignment (SAC-IA). FPFH is a cheaper variant of the Point Feature Histogram (PFH) of the same authors' earlier work.

# Algorithm

Let $\mathbf{p}$ denote a query point with normal $\mathbf{n}$, $r$ the neighbourhood radius, and $k$ the number of neighbours of a point inside the sphere of radius $r$. Let $n$ denote the number of points in a cloud.

## Pair features

:::definition[Darboux frame and angular features]
For a pair $(\mathbf{p}_i, \mathbf{p}_j)$ with normals $\mathbf{n}_i, \mathbf{n}_j$, the source $\mathbf{p}_i$ is the point of the pair "with a smaller angle between its associated normal and the line connecting the points"; the other point is the target $\mathbf{p}_j$. The frame is

$$
\mathbf{u} = \mathbf{n}_i, \qquad \mathbf{v} = (\mathbf{p}_j - \mathbf{p}_i) \times \mathbf{u}, \qquad \mathbf{w} = \mathbf{u} \times \mathbf{v},
$$

and the three angular features are

$$
\alpha = \mathbf{v} \cdot \mathbf{n}_j, \qquad \phi = \frac{\mathbf{u} \cdot (\mathbf{p}_j - \mathbf{p}_i)}{\lVert \mathbf{p}_j - \mathbf{p}_i \rVert}, \qquad \theta = \arctan(\mathbf{w} \cdot \mathbf{n}_j,\ \mathbf{u} \cdot \mathbf{n}_j).
$$
:::

The earlier PFH also used a fourth feature, the Euclidean distance between the two points; this paper drops it, on the stated grounds that in 2.5D data the point spacing grows with distance from the viewpoint.

## PFH and the FPFH simplification

PFH takes every pair of points inside the sphere of radius $r$ around $\mathbf{p}$ (all neighbours fully interconnected), computes the three features per pair, and accumulates them into a joint histogram with $q^d$ bins, where $q$ is the number of subdivision intervals and $d$ the number of features. With $q = 5$ and $d = 3$ the histogram has $5^3 = 125$ bins. The cost is $O(nk^2)$.

FPFH makes two changes.

1. **Simplified Point Feature Histogram (SPFH).** For each point compute the features only between the point and its own $k$ neighbours. Then, for each point, re-gather its neighbours and add their SPFHs, weighted by inverse distance:

:::definition[FPFH]
$$
\mathrm{FPFH}(\mathbf{p}) = \mathrm{SPFH}(\mathbf{p}) + \frac{1}{k} \sum_{m=1}^{k} \frac{1}{\omega_m}\, \mathrm{SPFH}(\mathbf{p}_m),
$$

where the weight $\omega_m$ is the distance between the query point $\mathbf{p}$ and the neighbour $\mathbf{p}_m$ in a given metric space.
:::

The cost drops from $O(nk^2)$ to $O(nk)$. Because each neighbour's SPFH was itself built from that neighbour's own neighbours, FPFH includes point pairs outside the radius-$r$ sphere, at most $2r$ away; some pairs are counted twice. Compared with PFH, the pairs are not fully interconnected (some value pairs are missing), the surface model around $\mathbf{p}$ is less precisely bounded, and the re-weighting recovers part of the missing pairs.

2. **Decorrelated histogram.** The joint $q^d$ histogram contains many zero bins. FPFH instead builds one separate histogram per feature and concatenates them. With $d = 3$ and 5 bins per feature this gives $3 \times 5 = 15$ bins; the paper states 5 bins per feature for the PFH cube, and the length 15 is an inference from the axis of its FPFH signature figure, not a printed value. The ranges used to bin $\alpha$, $\phi$, $\theta$ are not given.

The reduced histograms keep most of the discriminative power of PFH but lose some fine detail.

## Persistence analysis

To avoid ambiguous correspondences on large dominant surfaces, points with common features are discarded. Compute the distance, in a metric space, from the mean histogram of the dataset to every point's histogram; this distribution is approximated as Gaussian with mean $\mu$ and standard deviation $\sigma$. Features outside $\mu \pm \beta\sigma$ are selected as unique, where $\beta$ acts as a band-stop cut-off. The test is repeated over a discrete set of radii $r_1, \ldots, r_n$, and the persistent set is

$$
P_f = \bigcup_{i=1}^{n-1} \left[ P_{f_i} \cap P_{f_{i+1}} \right],
$$

with $P_{f_i}$ the set of points unique at radius $r_i$.

## SAC-IA

Let $P$ and $Q$ denote the two clouds. The following three steps are repeated, and the transform with the best error metric is kept:

1. Select $s$ sample points from $P$ such that their pairwise distances exceed a user-defined minimum distance $d_{min}$.
2. For each sample point, find the points in $Q$ whose FPFH histograms are similar to the sample's, and pick one of them at random as its correspondence.
3. Compute the rigid transform defined by the samples and their correspondences, and score it with an error metric over the point cloud.

The error metric is the Huber penalty on residuals $e_i$ with threshold $t_e$:

$$
L_h(e_i) = \begin{cases} \tfrac{1}{2} e_i^2 & \lVert e_i \rVert \le t_e, \\[2pt] \tfrac{1}{2} t_e \left(2\lVert e_i \rVert - t_e\right) & \lVert e_i \rVert > t_e. \end{cases}
$$

The paper speaks of "correspondence triplets", which implies $s = 3$, but states neither $s$ explicitly nor $d_{min}$, $t_e$, the size of the similarity list, how the penalty is summed over points, or which solver computes the transform. The best transform is refined by Levenberg-Marquardt (not ICP).

# Implementation

The three angular features of one oriented point pair. Eq. 1 is printed with $\mathbf{v} = (\mathbf{p}_j - \mathbf{p}_i) \times \mathbf{u}$ unnormalised; the code normalises $\mathbf{v}$, so that $(\mathbf{u}, \mathbf{v}, \mathbf{w})$ is orthonormal, $\alpha$ is a cosine in $[-1, 1]$ and none of the features depends on the point spacing. The source point is chosen by the angle rule, so the result is unchanged when the two points are swapped, except on an exact tie, where the first argument is the source and swapping can flip the signs of $\phi$ and $\theta$. Coincident points and a source normal parallel to the joining line leave the frame undefined.

```rust
type V3 = [f64; 3];

fn dot(a: V3, b: V3) -> f64 { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
fn cross(a: V3, b: V3) -> V3 {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
fn sub(a: V3, b: V3) -> V3 { [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
fn norm(a: V3) -> f64 { dot(a, a).sqrt() }
fn scale(a: V3, s: f64) -> V3 { [a[0] * s, a[1] * s, a[2] * s] }

/// Angular features (alpha, phi, theta) of an oriented point pair; normals are unit length.
/// The source point is the one whose normal makes the smaller angle with the
/// line joining the two points, i.e. the larger |n . d| / |d|.
/// v is normalised so that (u, v, w) is orthonormal; None when the points coincide
/// or the source normal is parallel to the joining line (v = 0, frame undefined).
fn pair_features(p1: V3, n1: V3, p2: V3, n2: V3) -> Option<(f64, f64, f64)> {
    let d12 = sub(p2, p1);
    let len = norm(d12);
    if len < 1e-12 { return None; }
    let c1 = dot(n1, d12).abs() / len;
    let c2 = dot(n2, d12).abs() / len;
    let (pi, ni, pj, nj) = if c2 > c1 { (p2, n2, p1, n1) } else { (p1, n1, p2, n2) };

    let d = scale(sub(pj, pi), 1.0 / len); // unit connecting vector
    let u = ni;                            // u = n_i
    let v_raw = cross(d, u);               // v ∝ (p_j - p_i) x u
    let v_len = norm(v_raw);
    if v_len < 1e-12 { return None; }
    let v = scale(v_raw, 1.0 / v_len);
    let w = cross(u, v);                   // w = u x v (unit)
    let alpha = dot(v, nj);                // alpha = v . n_j, in [-1, 1]
    let phi = dot(u, d);                   // phi = u . (p_j - p_i) / |p_j - p_i|
    let theta = dot(w, nj).atan2(dot(u, nj)); // theta = atan2(w . n_j, u . n_j)
    Some((alpha, phi, theta))
}
```

For example, two points one unit apart with identical normals perpendicular to the line give $(\alpha, \phi, \theta) = (0, 0, 0)$; with $\mathbf{p}_1 = \mathbf{0}$, $\mathbf{n}_1 = (0, 0, 1)$, $\mathbf{p}_2 = (1, 0, 0)$, $\mathbf{n}_2 = (0.6, 0, 0.8)$ the source is $\mathbf{p}_2$ and the result is $(0, -0.6, \arctan(0.6, 0.8)) \approx (0, -0.6, 0.6435)$.

# Remarks

- The only statistics the paper reports are timings. On an outdoor urban scan pair with about 45% overlap (Table I), the authors' earlier greedy initial alignment ran more than 17 min and more than 43 min in two runs (200 and 250 points considered), while SAC-IA ran 1000 iterations in 34 s over 10462 points, finding its best transform at iteration 476. No registration error numbers are reported; the before/after results are qualitative.
- Histogram length: PFH has $5^3 = 125$ bins; FPFH has 15 as inferred from the paper's figure, not stated in its text.
- FPFH requires estimated surface normals; the Darboux frame uses both normals of every pair. The neighbourhood radius $r$ sets the feature scale, which the persistence analysis scans over several radii.
- The paper lists noisier data (stereo, Time-of-Flight) as untested future work and reports no experiment on low overlap.
- SAC-IA is a sample-consensus scheme in the general sense: minimal samples, a randomly chosen similar-descriptor correspondence per sample, and a robust score over the whole cloud; the [RANSAC](/atlas/ransac) concept page covers the generic idea. The paper does not itself cite RANSAC.
- A single-sweep online variant of FPFH is described, which processes a point as soon as a new scan line leaves its neighbour list unchanged, at the cost of a small delay; the paper calls it close to real time but gives no timings for it.

# References

1. R. B. Rusu, N. Blodow, M. Beetz. *Fast Point Feature Histograms (FPFH) for 3D Registration.* IEEE International Conference on Robotics and Automation (ICRA), 2009. [doi:10.1109/robot.2009.5152473](https://doi.org/10.1109/robot.2009.5152473)
