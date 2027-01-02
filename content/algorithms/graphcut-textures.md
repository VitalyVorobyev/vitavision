---
title: "Graphcut Textures"
date: 2027-01-02
summary: "Synthesises images and video from a sample by placing patches over the output and cutting each one along a minimum-cost seam, found as a minimum cut that also accounts for earlier seams."
tags: ["classical", "graph-based", "optimization"]
domain: stitching
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [energy-minimization]
failureModes: []
relations:
  - type: feeds_into
    target: parallax-tolerant-stitching
    confidence: high
sources:
  primary: kwatra2003-graphcut-textures
  references:
    - boykov2001-fast-energy-minimization
    - zhang2014-parallax-tolerant-stitching
  notes: |
    Kwatra, Schoedl, Essa, Turk, Bobick, SIGGRAPH 2003. Seam cost Eq. 1 and
    seam nodes Sec. 3 and 3.1; surrounded regions Sec. 3.2; placement Eqs. 2-4
    Sec. 4; gradient weighting Eq. 5 and FFT search Eq. 6 Sec. 5; merging of
    different images Sec. 6.B. The counterexample for Eq. 5, the use of the
    mean in sub-patch matching and the choices of the code are not statements
    of the paper.
---

# Goal

Synthesise a larger image or video from a small sample. The inputs are the sample and an output size; the output is a new image or space-time volume. Patches of the sample are placed over the output, one after another. For each placement, a minimum cut decides for every overlapping pixel whether it keeps the existing content or takes the new patch. The cut also accounts for seams left by earlier placements. This is a texture synthesis method, not a panorama method: it registers no images, estimates no warp and corrects no exposure. Its seam cut is reused by later stitching methods, such as [parallax-tolerant stitching](/atlas/parallax-tolerant-stitching).

# Algorithm

Let $A$ denote the old content of the output and $B$ the new patch.
Let $s$ and $t$ denote adjacent pixel positions in their overlap.
Let $A(s)$ denote the colour of patch $A$ at $s$, and $A_s$ the patch from which $s$ currently copies.
Let $I$ denote the input sample and $O$ the output.
In the placement formulas, $t$ denotes a translation that maps the input pixel $p$ to the output pixel $p+t$.

## Seam cost

:::definition[Seam cost]
The cost of a seam between $s$ and $t$, when $s$ copies from $A$ and $t$ from $B$, with an appropriate norm.

$$
M(s,t,A,B) = \lVert A(s) - B(s) \rVert + \lVert A(t) - B(t) \rVert. \tag{1}
$$
:::

The seam runs between pixels, with one term for each neighbouring pair that it separates.

For two patches, each overlap pixel is a node, and adjacent nodes are joined by an arc of weight $M(s,t,A,B)$. Two terminals stand for the old and the new patch. An arc of infinite cost ties a pixel to a terminal when it must come from that patch. After the minimum cut, the pixels still connected to $B$ are copied from $B$, and the others keep $A$.

## Old seams

All earlier patches share the terminal $A$. Where an old seam separates $s$ and $t$, a seam node $x$ replaces their direct arc.

| Arc | Cost | Meaning when this arc is cut |
|---|---|---|
| $x$ to terminal $B$ | $M(s,t,A_s,A_t)$ | the old seam remains |
| $s$ to $x$ | $M(s,t,A_s,B)$ | only $t$ takes the new patch |
| $x$ to $t$ | $M(s,t,B,A_t)$ | only $s$ takes the new patch |

If none of the three arcs is cut, both pixels take $B$ and the old seam disappears at no cost. The cut value equals the seam cost when at most one of the three arcs is cut. A metric $M$ ensures this, so the norm in Eq. 1 must be a metric. A squared colour difference is not.

The paper states that this construction is equivalent to the [expansion graph](/atlas/alpha-expansion-graph-cuts), and that adding a patch is an $\alpha$-expansion step. It cites the 1999 conference version of that work.

## Surrounded regions

A patch is often placed where every output pixel is already filled, to remove visible seams. The border pixels of the placement region are then tied to $A$, and one interior pixel to $B$. The paper notes that the interior arc is not required. Without it the cut can keep every old pixel; with it the total seam cost can rise.

## Patch placement

Each placement uses an offset that has not been used before. One of three strategies selects it for a given texture.

| Strategy | Offset | Suited to, according to the authors |
|---|---|---|
| Random placement | random translation of the whole input | random textures |
| Entire patch matching | sampled by the mismatch over the whole overlap | structured and semi-structured textures |
| Sub-patch matching | sampled by the mismatch over one output region | stochastic textures and video with textural motion |

:::definition[Entire patch cost]
The sum runs over the input pixels $p$ for which $p+t$ lies on the output, and $\lvert A_t \rvert$ is their number.

$$
C(t) = \frac{1}{\lvert A_t \rvert} \sum_{p} \lvert I(p) - O(p+t) \rvert^{2}. \tag{2}
$$
:::

:::definition[Offset probability]
$\sigma$ is the standard deviation of the input pixel values. The constant $k$ controls the randomness; a small $k$ accepts only very good matches.

$$
P(t) \propto \exp\!\left(-\frac{C(t)}{k\,\sigma^{2}}\right). \tag{3}
$$
:::

:::definition[Sub-patch cost]
$S_O$ is an output region, and only translations for which the input covers all of it are allowed.

$$
C(t) = \sum_{p \in S_O} \lvert I(p-t) - O(p) \rvert^{2}. \tag{4}
$$
:::

For Eq. 4 the paper says only that a probability function similar to Eq. 3 is used. Eq. 4 is a sum and Eq. 2 a mean, so the same $k$ does not give the same selectivity.

For the two matching strategies, an error is computed from the cost of the existing seams. The region with the largest error is selected, and the patch must overlap it completely. While the output is not yet covered, the region instead contains both filled and empty pixels.

## Gradient-weighted cost

Seams are more visible in smooth regions. The cost can be divided by the gradients along the direction $d$ of the arc, with $G^{d}_{A}$ the gradient of $A$ in that direction.

:::definition[Gradient-weighted seam cost]
$$
M'(s,t,A,B) = \frac{M(s,t,A,B)}{\lVert G^{d}_{A}(s) \rVert + \lVert G^{d}_{A}(t) \rVert + \lVert G^{d}_{B}(s) \rVert + \lVert G^{d}_{B}(t) \rVert}. \tag{5}
$$
:::

The denominator is zero where both patches are flat; the paper gives no rule for this case.

:::warning
$M'$ can violate the triangle inequality at a seam node, because each of the three arcs has its own denominator. The cut then need not be the best seam, and a placement can raise the total seam cost. The paper does not discuss this.
:::

:::example[A violation with grey ramps]
Four pixels lie in a row, and $s$ and $t$ are the middle two. The patches are $A_s = (99,100,101,102)$, $A_t = (109,110,111,112)$ and $B = (0,70,140,210)$. Then $M'(A_s,A_t) = 20/4 = 5$, while $M'(A_s,B) + M'(B,A_t) = 2 \cdot 69/142 \approx 0.97$.

With the two outer pixels tied to $A$, the cut severs both pixel arcs at a cost of 0.97 and keeps a seam that costs 5.
:::

Without old seams there are no seam nodes, and the cut with $M'$ is exact. This covers the merging of two images. A denominator that is the same for all patch pairs at $(s,t)$ keeps the triangle inequality.

## Offset search with the FFT

Eq. 4 expands into three sums, which makes an exhaustive search over translations fast:

$$
C(t) = \sum_p I^{2}(p-t) + \sum_p O^{2}(p) - 2 \sum_p I(p-t)\,O(p). \tag{6}
$$

The first two sums come from [summed-area tables](/atlas/integral-image). The third is a cross-correlation, computed with the FFT.

## Procedure

:::algorithm[Graphcut texture synthesis]
::input[Sample $I$; output size; placement strategy; randomness $k$.]
::output[Synthesised output $O$.]

1. Select an unused offset with the chosen strategy.
2. Build the graph on the overlap, with a seam node on every old seam and with the constraint arcs.
3. Compute the minimum cut.
4. Copy the pixels on the side of $B$ from the patch, fill the empty pixels it covers, and update the seams.
5. Repeat from step 1 until the output is covered, then refine the regions with the largest seam error.
:::

The paper states no stopping rule for the refinement.

## Other uses of the same cut

- Rotated, mirrored or scaled copies of the input can be prepared in advance and offered as further sources.
- For video, patches are space-time blocks and the seam is a surface.
- In an interactive application, a user places different source images by hand and marks pixels that must come from each. The cut with Eq. 5 joins them without a prior segmentation.
- Where no good seam exists, pixels near the seam are feathered, or patches are joined by [multiresolution splining](/atlas/multiband-blending).

# Implementation

The neighbour links of the overlap with their Eq. 1 capacities, in Rust:

```rust
/// Arcs `e` and `e ^ 1` are the two directions of one link between neighbours.
struct Links {
    head: Vec<usize>,           // target pixel of each arc
    cap: Vec<u32>,              // residual capacity of each arc
    out: Vec<Vec<usize>>,       // arcs leaving each pixel
    pairs: Vec<(usize, usize)>, // neighbouring pixels, each once
}

fn links(a: &[u8], b: &[u8], w: usize) -> Links {
    let n = a.len();
    let diff = |p: usize| u32::from(a[p].abs_diff(b[p]));
    let mut g = Links { head: vec![], cap: vec![], out: vec![vec![]; n], pairs: vec![] };
    for p in 0..n {
        let right = (p % w + 1 < w).then(|| p + 1);
        for q in right.into_iter().chain((p + w < n).then(|| p + w)) {
            g.pairs.push((p, q));
            for (s, t) in [(p, q), (q, p)] {
                g.out[s].push(g.head.len());
                g.head.push(t);
                g.cap.push(diff(p) + diff(q)); // M(p, q, a, b)
            }
        }
    }
    g
}
```

The minimum cut between the pinned pixels, by augmenting paths:

```rust
/// Best seam between the old patch `a` and the new patch `b` on their overlap, `w` pixels wide.
/// `pin[p]`: `Some(false)` must keep `a`, `Some(true)` must take `b`, `None` is free.
/// Returns `true` where the output copies `b`, and the seam cost.
fn seam(a: &[u8], b: &[u8], w: usize, pin: &[Option<bool>]) -> (Vec<bool>, u32) {
    let n = a.len();
    assert!(w > 0 && n % w == 0 && b.len() == n && pin.len() == n);
    let Links { head, mut cap, out, pairs } = links(a, b, w);
    loop {
        // Breadth-first search from all pixels pinned to `a` to one pinned to `b`.
        let mut seen: Vec<bool> = pin.iter().map(|&s| s == Some(false)).collect();
        let mut queue: Vec<usize> = (0..n).filter(|&p| seen[p]).collect();
        let (mut from, mut i, mut end) = (vec![None; n], 0, None);
        while i < queue.len() && end.is_none() {
            for &e in &out[queue[i]] {
                let q: usize = head[e];
                if cap[e] > 0 && !seen[q] {
                    (seen[q], from[q]) = (true, Some(e));
                    queue.push(q);
                    end = end.or((pin[q] == Some(true)).then_some(q));
                }
            }
            i += 1;
        }
        let Some(end) = end else {
            let take_b: Vec<bool> = seen.iter().map(|&s| !s).collect();
            let cut = pairs.iter().filter(|&&(p, q)| take_b[p] != take_b[q]);
            let diff = |p: usize| u32::from(a[p].abs_diff(b[p]));
            let cost = cut.map(|&(p, q)| diff(p) + diff(q)).sum();
            return (take_b, cost);
        };
        let path: Vec<usize> =
            std::iter::successors(from[end], |&e| from[head[e ^ 1]]).collect();
        let flow = path.iter().map(|&e| cap[e]).min().unwrap();
        for e in path {
            cap[e] -= flow;
            cap[e ^ 1] += flow;
        }
    }
}
```

These choices of the code are conventions, not statements of the paper:

- The grid is 4-connected, the patches are grayscale and the norm is the absolute difference.
- A pinned pixel is a source or a target of the flow, so no infinite weight is stored.
- A pixel that no remaining path reaches from an $A$ pin takes $B$, which decides ties.

The code covers two patches only. A placement step with old seams also needs the seam nodes, and for each output pixel the patch and offset it came from.

## Reported results

All image results took between 5 seconds and 5 minutes; the hardware is not stated. For a $150 \times 100 \times 30$ video, the offset search fell from about 10 minutes to 5 seconds with the FFT, again on unstated hardware. The constant $k$ was varied between 0.001 and 1.0. The paper reports no quantitative quality measure: the authors compare their images and videos with earlier methods by eye.

# Remarks

- The worst case of the cut is given as $O(n^2)$ for $n$ graph nodes. The observed timings appear to grow as $n \log n$.
- The authors contrast the cut with the dynamic-programming seam of image quilting. By their account that seam is memoryless, cannot take old seams into account and is limited to two dimensions.
- The cut gives the best seam for one offset and a metric cost. It does not choose the offset.
- Where the overlap holds no good seam, artefacts remain. Multiresolution splining over many small patches tends to reduce contrast.
- Misaligned inputs and exposure differences are not handled. The merging application relies on manual placement.
- In video, the authors report failures: waves vanish in a looped beach sequence, and smoke is not reproduced with temporal offsets alone.

# References

1. V. Kwatra, A. Schödl, I. Essa, G. Turk, A. Bobick. *Graphcut Textures: Image and Video Synthesis Using Graph Cuts.* ACM Transactions on Graphics (SIGGRAPH), 2003. [doi:10.1145/882262.882264](https://doi.org/10.1145/882262.882264)
2. Y. Boykov, O. Veksler, R. Zabih. *Fast Approximate Energy Minimization via Graph Cuts.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 23(11):1222-1239, 2001. [doi:10.1109/34.969114](https://doi.org/10.1109/34.969114)
3. F. Zhang, F. Liu. *Parallax-tolerant Image Stitching.* IEEE CVPR, 2014. [doi:10.1109/CVPR.2014.423](https://doi.org/10.1109/CVPR.2014.423)
