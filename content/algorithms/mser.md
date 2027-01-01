---
title: "MSER: Maximally Stable Extremal Regions"
date: 2027-01-01
summary: "Region detector: connected regions darker or brighter than their whole boundary whose area changes least over a range of grey-level thresholds, each given by a seed pixel and a threshold."
tags: ["classical", "region-based"]
domain: features
tasks: [feature-detection]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [local-feature-detection]
failureModes: []
sources:
  primary: matas2002-mser
  references: [mikolajczyk2005-affine-regions]
  notes: |
    Matas et al., BMVC 2002, pp. 384-393 (conference edition). Definitions and
    q from Table 1, sweep, merge rule, complexity and the timing from Section 2,
    matching pipeline from Section 3, results from Section 4. The index of q is
    read as the threshold. The range of t, the area outside the life of a
    sequence, the definition of a local minimum, the tie rule for merges and
    the invariance statements marked as derived are not in the paper.
    Comparison results: Mikolajczyk et al., IJCV 2005, repeatability at 40 %
    overlap error.
---

# Goal

Detect regions in a grey image $I: D \to S$, with $D \subset \mathbb{Z}^2$ and $S$ totally ordered, here $\{0, \ldots, 255\}$. Output: dark regions and bright regions, each a connected set of pixels that is darker, or brighter, than its whole outer boundary, and whose area changes little over a range of thresholds. Each region is given by a seed pixel and a threshold. A region has arbitrary shape, regions can be nested, and the image is not smoothed.

# Algorithm

Let $p, r$ denote pixels. Two pixels are adjacent if they are 4-neighbours.
Let $Q \subseteq D$ denote a region, a set in which any two pixels are joined by a path of adjacent pixels inside $Q$.
Let $|Q|$ denote its area in pixels.
Let $t$ denote a threshold.
Let $\Delta$ denote a number of grey levels, the parameter of the method.

:::definition[Extremal region]
The outer boundary of $Q$ is

$$
\partial Q = \{ r \in D \setminus Q : r \text{ is adjacent to some } p \in Q \} .
$$

$Q$ is a dark extremal region if $I(p) < I(r)$ for all $p \in Q$, $r \in \partial Q$. It is a bright extremal region if $I(p) > I(r)$ for all such pairs. Both inequalities are strict.
:::

The dark extremal regions are exactly the connected components of the sets $\{I < t\}$. $Q$ is such a component for

$$
\max_{Q} I < t \le \min_{\partial Q} I .
$$

The bright extremal regions of $I$ are the dark ones of the inverted image $255 - I$.

:::definition[Nested sequence]
As $t$ rises, components appear, grow and merge. A sequence follows one component over consecutive thresholds, with $Q_t \subseteq Q_{t+1}$.
:::

:::definition[Area change rate]
The pixels gained between $t - \Delta$ and $t + \Delta$, relative to the area at $t$.

$$
q(t) = \frac{|Q_{t+\Delta} \setminus Q_{t-\Delta}|}{|Q_t|} = \frac{|Q_{t+\Delta}| - |Q_{t-\Delta}|}{|Q_t|} .
$$
:::

:::definition[Maximally stable extremal region]
$Q_{t^*}$ is maximally stable if $q$ has a local minimum at $t^*$.
:::

![Two plots against the threshold t for a sequence that starts in the inner of two nested dark discs. The area rises slowly in two stretches separated by a jump near t = 120. The change rate has one local minimum in each stretch.](./images/mser/area-and-change-rate.svg)

The figure is computed from a continuous image of two nested dark discs with blurred edges. The area grows slowly while $t$ lies between the grey levels on the two sides of an edge, and $q$ has a minimum there. The value $\Delta = 10$ is a choice for the figure.

## Procedure

:::algorithm[MSER detection]
::input[Grey image $I$ with values in $\{0, \ldots, 255\}$; step $\Delta \ge 1$.]
::output[Dark and bright regions, each a seed pixel and a threshold.]

1. Sort the pixels by grey level with a counting sort.
2. Add the pixels in increasing order. Maintain the 4-connected components and their areas by union-find.
3. When components meet, continue the sequence of the larger one and end the others.
4. After each grey level $g$, record the area of every living sequence at $t = g + 1$.
5. Compute $q(t)$ at every threshold of the sequence with $t + \Delta \le 256$.
6. Select the local minima of $q$ in each sequence.
7. Output the minimum pixel of the sequence and the threshold. A flood fill of $\{I < t\}$ from that pixel gives the region.
8. Repeat on $255 - I$ for the bright regions.
:::

The paper leaves open what counts as a local minimum, which of two equal areas is the larger, and what $q$ is where $t \pm \Delta$ lies outside the sequence. The following rules are implementation conventions.

- Areas are compared as they stood at the end of the previous grey level. On a tie, the component with the lower minimum continues, then the one whose minimum pixel comes first in raster order.
- Before a sequence starts, its region is empty and its area is 0. After a merge has ended it, $Q_{t+\Delta}$ is the merged component that contains it. The ended sequence reports no region at those thresholds.
- A local minimum is a maximal run of equal $q$ with a strictly larger value on both sides. The middle threshold of the run is reported, the lower one of two.
- Values of $q$ are compared as exact fractions.

Under these rules, a flat dark square on a flat brighter background is selected once if the contrast exceeds $2\Delta$. At first $q = 1$, then $q$ falls to 0 and stays there, and it rises when the background comes within $\Delta$. With a contrast of $2\Delta$ or less the square is not selected. When the square is selected, the bright output contains the background, which is brighter than its whole boundary. A constant image gives no region, and the whole image is never selected.

While $t - \Delta$ lies before the start of the sequence, $q \ge 1$. The same holds while $t + \Delta$ lies after its end.

If areas are compared pixel by pixel within a grey level, the selected regions can depend on the order in which equal pixels are visited.

The paper's definition asks only for nested regions, so it would also allow the smaller component's sequence to report regions after a merge. The paper's sweep ends it there, and the choice changes the output.

## Complexity

The paper sorts the $n$ pixels in $O(n)$ for a small range of values. Its union-find runs in $O(n \log\log n)$, and it notes that variants with $O(n\,\alpha(n))$ exist, with $\alpha$ the inverse Ackermann function. The cost of evaluating $q$ is not discussed.

Union by size with path halving gives the $O(n\,\alpha(n))$ bound. Recording the area of each of $m$ sequences at every threshold takes up to $O(m\,|S|)$ storage and as many find operations. The whole detector is therefore near linear only for a fixed, small $|S|$.

## Parameters

| Parameter | Value in the paper |
|---|---|
| Step $\Delta$ | not given |
| Smallest and largest region area | not mentioned |
| Upper bound on $q$ | not mentioned |
| Removal of nearly equal nested regions | not mentioned |

A local minimum does not bound $q$: a selected region can have $q > 1$. One sequence can also report the same region at two thresholds. Area limits, a bound on $q$ and removal of duplicates are common safeguards, and each is a choice of the implementation.

## Changes of view and intensity

The paper states that extremal regions are closed under continuous transformations of the image coordinates and monotonic transformations of intensity. It also calls the maximally stable regions invariant to affine transformations of intensity. The statements below are derived from the definitions.

| Change of the image | Set of extremal regions | Selection at fixed $\Delta$ |
|---|---|---|
| Offset $I + b$, no clipping | same | same |
| $aI + b$ with $a > 0$, no grey levels merged | same | a fixed $\Delta$ acts as $\Delta / a$ on the original image |
| Other strictly increasing maps | same | can differ |
| Inversion $255 - I$ | dark and bright swap | the two outputs swap |
| Grey levels merged by saturation or requantisation | a subset remains, some can be lost | can differ |

Other strictly decreasing maps also swap dark and bright, and can change the selection. Among strictly increasing maps of integer grey levels, only offsets preserve $q$ for every image. The invariance to a contrast change therefore needs $\Delta$ to be scaled with the contrast. For an integer $a$ without clipping, the step $a\Delta$ on $aI + b$ selects the same regions as $\Delta$ on $I$.

In the continuous case, an affine map of the coordinates scales all areas by one factor, so $q$ and the selection are unchanged. Under a projective map the factor varies over the region. Resampling on the pixel grid is not covered by this argument.

## After detection

The paper uses the regions for [wide-baseline matching](/atlas/feature-matching). Each region gets four measurement regions: the region itself, and its convex hull scaled by 1.5, 2 and 3. After the region's covariance is normalised to a circle, 216 rotational invariants are computed at each scale. Each of the 864 measurements votes for the $k$ regions of the other image with the nearest value of that measurement, with $k$ set to 1 % of the number of regions. Candidates with many votes are checked by correlation over all rotations. [RANSAC](/atlas/ransac) on the centres of gravity gives a rough [epipolar geometry](/atlas/epipolar-geometry), which guides a search for further matches along epipolar lines. A second RANSAC with a narrow threshold follows. Pairs whose convex-hull centres agree with the geometry are added, and a linear [eight-point fit](/atlas/fundamental-matrix-eight-point) gives the result.

## Reported results

The 2002 paper reports 0.14 s for detection on a $530 \times 350$ image with an Athlon XP 1600+ PC. It does not say whether this covers both polarities. On six image pairs the matching pipeline kept 63 to 185 correspondences, with an average distance to the epipolar line of 0.08 to 0.09 pixels. The distance is measured on the kept correspondences themselves. These are results of the whole pipeline. The paper measures no repeatability and compares with no other detector.

A 2005 comparison ran six affine region detectors with their authors' binaries and default parameters: Harris-Affine, Hessian-Affine, MSER, EBR, IBR and salient regions. Authors of all six detectors are among its authors. The data are 8 sequences of 6 images of about $800 \times 640$ with known homographies. Each MSER is replaced by the ellipse with the same first and second moments.

Two regions correspond if their overlap error, one minus intersection over union after mapping by the homography, is below 40 %. Before this test both regions are enlarged by the factor that gives the reference region a radius of 30 pixels. Repeatability is the number of corresponding regions divided by the smaller number of regions in the common part of the scene.

| Sequence | Change | Highest repeatability |
|---|---|---|
| Graffiti | viewpoint, 20° to 60° | MSER at all angles |
| Wall | viewpoint, 20° to 60° | MSER at all angles |
| Leuven | illumination | MSER at all levels |
| Boat | zoom and rotation | Hessian-Affine at all levels |
| Bark | zoom and rotation | Hessian-Affine at all levels |
| Bikes | blur, structured scene | Hessian-Affine at all levels; MSER second to fifth |
| Trees | blur, textured scene | Hessian-Affine at levels 2 to 5, Harris-Affine at level 6; MSER third |
| UBC | JPEG compression | Hessian-Affine at all levels; MSER third to fifth |

The order depends on the overlap threshold: on one image pair MSER led up to 40 %, tied with Hessian-Affine at 50 % and was below it at 60 %. No detector was best for all scenes and changes. The test covers planar scenes or a fixed camera centre, so it says nothing about depth discontinuities or non-planar scenes.

On one Graffiti pair with a 40° viewpoint change, MSER and IBR had the highest share of correct matches among the first 100 or so, with SIFT descriptors. On an $800 \times 640$ image and a 2 GHz Pentium 4, MSER took 0.66 s, Harris-Affine 1.43 s and Hessian-Affine 2.73 s, in code that was not heavily optimised.

# Implementation

The sweep over one polarity in Rust. Each sequence keeps its seed pixel and its area at every threshold, under the conventions above:

```rust
use std::cmp::Reverse;

/// One nested sequence of dark regions. `area[i]` is the area at t = first_t + i of the
/// component of {I < t} that contains `seed`. The sequence lives for `alive` thresholds; if a
/// merge ends it, `area` goes on with the merged component for up to `delta` thresholds.
pub struct Sequence { pub seed: usize, pub first_t: u16, pub alive: usize, pub area: Vec<usize> }

fn find(parent: &mut [usize], mut p: usize) -> usize {
    while parent[p] != p { parent[p] = parent[parent[p]]; p = parent[p]; } // path halving
    p
}

pub fn neighbours(p: usize, w: usize, n: usize) -> impl Iterator<Item = usize> {
    [(p % w > 0).then(|| p - 1), (p % w + 1 < w).then(|| p + 1), p.checked_sub(w),
     (p + w < n).then(|| p + w)].into_iter().flatten()
}

pub fn sequences(img: &[u8], w: usize, delta: usize) -> Vec<Sequence> {
    let n = img.len();
    assert!(w > 0 && n % w == 0 && delta >= 1);
    let mut bins = vec![Vec::new(); 256]; // counting sort, raster order inside a level
    for (p, &g) in img.iter().enumerate() { bins[g as usize].push(p); }
    let (mut parent, mut size, mut id) = (vec![usize::MAX; n], vec![0; n], vec![0; n]);
    let (mut seqs, mut open) = (Vec::<Sequence>::new(), Vec::new());
    for (g, bin) in bins.iter().enumerate() {
        for &p in bin {
            (parent[p], size[p], id[p]) = (p, 1, seqs.len());
            open.push(seqs.len());
            seqs.push(Sequence { seed: p, first_t: g as u16 + 1, alive: 0, area: Vec::new() });
            for nb in neighbours(p, w, n) {
                if parent[nb] == usize::MAX { continue; } // not added yet
                let (mut a, mut b) = (find(&mut parent, p), find(&mut parent, nb));
                if a == b { continue; }
                // Convention: larger area before this level, then lower minimum, then raster order.
                let key = |s: usize| {
                    let s: &Sequence = &seqs[s];
                    (Reverse(s.area.last().copied().unwrap_or(0)), s.first_t, s.seed)
                };
                let keep = if key(id[a]) < key(id[b]) { id[a] } else { id[b] };
                if size[a] < size[b] { std::mem::swap(&mut a, &mut b); }
                parent[b] = a;
                size[a] += size[b];
                id[a] = keep;
            }
        }
        // Areas at threshold t = g + 1. Drop a sequence absorbed within its first level,
        // and an ended one after delta further thresholds.
        open.retain(|&i| {
            let s = &mut seqs[i];
            let root = find(&mut parent, s.seed);
            s.area.push(size[root]);
            if id[root] == i { s.alive += 1; }
            s.alive > 0 && s.area.len() < s.alive + delta
        });
    }
    seqs
}
```

The stability test and the recovery of a region:

```rust
/// A maximally stable dark region: the component of {I < t} that contains `seed`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct Mser { pub seed: usize, pub t: u16, pub area: usize }

/// Local minima of q in one sequence, as indices into `area`.
pub fn stable(s: &Sequence, delta: usize) -> Vec<usize> {
    let before = |i: usize| if i >= delta { s.area[i - delta] } else { 0 }; // not started yet
    // q(i) as an exact fraction (numerator, denominator).
    let q: Vec<(u64, u64)> = (0..s.alive.min(s.area.len().saturating_sub(delta)))
        .map(|i| ((s.area[i + delta] - before(i)) as u64, s.area[i] as u64))
        .collect();
    let order = |a: (u64, u64), b: (u64, u64)| (a.0 * b.1).cmp(&(b.0 * a.1));
    let (mut out, mut i) = (Vec::new(), 0);
    while i < q.len() {
        let mut j = i; // end of the run of equal q
        while j + 1 < q.len() && order(q[j + 1], q[i]).is_eq() { j += 1; }
        if i > 0 && j + 1 < q.len() && order(q[i - 1], q[i]).is_gt() && order(q[j + 1], q[i]).is_gt() {
            out.push((i + j) / 2); // lower middle of the run
        }
        i = j + 1;
    }
    out
}

/// Dark regions. For bright regions pass the inverted image 255 - I.
pub fn mser_dark(img: &[u8], w: usize, delta: usize) -> Vec<Mser> {
    let mut out = Vec::new();
    for s in sequences(img, w, delta) {
        for i in stable(&s, delta) {
            out.push(Mser { seed: s.seed, t: s.first_t + i as u16, area: s.area[i] });
        }
    }
    out
}

/// Pixels of a detected region: flood fill of {I < t} from the seed.
pub fn region(img: &[u8], w: usize, m: Mser) -> Vec<usize> {
    let mut seen = vec![false; img.len()];
    let mut out = vec![m.seed];
    seen[m.seed] = true;
    let mut i = 0;
    while i < out.len() {
        for nb in neighbours(out[i], w, img.len()) {
            if !seen[nb] && u16::from(img[nb]) < m.t { seen[nb] = true; out.push(nb); }
        }
        i += 1;
    }
    out
}
```

The code applies no area limit, no bound on $q$ and no removal of duplicates. The sweep stores areas, not regions; a region is recovered from its seed when it is needed.

# Remarks

- Blur is a measured weakness. On the structured blur sequence of the 2005 comparison, MSER lost repeatability faster than the other five detectors. The comparison explains this by smoothed region boundaries, which make the segmentation less accurate.
- The selection depends on $\Delta$ and on image contrast.
- No scale space is built: regions of all sizes come from one image, and several nested regions can be output at one place.
- The detector assigns no orientation and no descriptor. A region replaced by the ellipse of equal second moments is fixed only up to a rotation.
- The sweep has essentially the structure of an efficient watershed algorithm, but the output differs. Watershed partitions the image at merge levels; MSER picks thresholds at which a region barely changes.
- The definition needs only totally ordered pixel values. The linear-time sort needs a small range of values.

# References

1. J. Matas, O. Chum, M. Urban, T. Pajdla. *Robust Wide Baseline Stereo from Maximally Stable Extremal Regions.* British Machine Vision Conference, 2002. [doi:10.5244/C.16.36](https://doi.org/10.5244/C.16.36)
2. K. Mikolajczyk, T. Tuytelaars, C. Schmid, A. Zisserman, J. Matas, F. Schaffalitzky, T. Kadir, L. Van Gool. *A Comparison of Affine Region Detectors.* International Journal of Computer Vision, 2005. [doi:10.1007/s11263-005-3848-x](https://doi.org/10.1007/s11263-005-3848-x)
