---
title: "Semi-Global Matching"
date: 2027-01-01
summary: "Dense stereo matching from a pixelwise cost: minimum path costs from 8 or 16 directions are summed, and each pixel takes the disparity with the smallest sum."
tags: ["classical", "stereo", "optimization"]
domain: depth
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [dense-stereo-matching, stereo-rectification, energy-minimization]
failureModes: []
sources:
  primary: hirschmuller2008-sgm
  references: [scharstein2002-taxonomy]
  notes: |
    Hirschmueller, IEEE TPAMI 30(2), 2008. Section and equation numbers follow
    the author's accepted version. Matching cost (Sec. II-A, Eqs. 1-10);
    energy, path recursion, sum and integer widths (Sec. II-B, Eqs. 11-14);
    selection and consistency check (Sec. II-C, Eq. 15); later steps
    (Sec. II-D to II-G, Eqs. 16-18); results (Sec. III, Table I). The paper
    prints no formula for the sub-pixel parabola. Boundary handling in d, the
    clamp on P2, the path phase and the integer-disparity check in the code are
    implementation conventions.
---

# Goal

Compute a dense disparity map from two views with known epipolar geometry. The input is a base image $I_b$, a match image $I_m$ and a disparity range of $D$ values. The output is a disparity per base pixel, with rejected pixels marked invalid. The cost compares single pixels, not windows. A two-dimensional smoothness energy is approximated by summing one-dimensional minimum path costs that reach each pixel from 8 or 16 directions.

# Algorithm

Let $\mathbf{p} = (p_x, p_y)$ denote a pixel of the base image and $I_{b\mathbf{p}}$ its intensity.
Let $\mathbf{q} = e_{bm}(\mathbf{p}, d)$ denote the pixel of the match image that disparity $d$ assigns to $\mathbf{p}$.
Let $e_{mb}(\mathbf{q}, d)$ denote the reverse mapping, from the match image to the base image.
Let $C(\mathbf{p}, d)$ denote the matching cost and $C_{\max}$ its largest value.
Let $W$ and $H$ denote the image width and height.

The formulas use a [rectified pair](/atlas/stereo-rectification) with the match image taken to the right of the base image:

$$
e_{bm}(\mathbf{p}, d) = (p_x - d,\; p_y), \qquad d \ge 0 .
$$

The method does not require rectification. $e_{bm}$ may follow any [epipolar](/atlas/epipolar-geometry) curve, as for a moving line-scan camera.

```mermaid
flowchart TB
    A["Cost volume<br/>C(p, d)"] --> B["Path costs from<br/>8 or 16 directions, summed"]
    B --> C["Base and match<br/>disparity maps"]
    C --> D["Left-right<br/>consistency check"]
```

## Matching cost

The paper offers two costs.

:::definition[Birchfield-Tomasi cost]
$C_{BT}(\mathbf{p}, d)$ is, in the paper's words, "the absolute minimum difference of intensities" at $\mathbf{p}$ and $\mathbf{q}$ "in the range of half a pixel in each direction along the epipolar line".
:::

The second cost is derived from mutual information (MI). It needs an estimate of the disparity map, which pairs the intensities of the two images.

:::definition[Joint intensity distribution]
$n$ is the number of corresponding pixel pairs, and $T[\cdot]$ is 1 if its argument is true and 0 otherwise.

$$
P_{bm}(i,k) = \frac1n \sum_{\mathbf{p}} T\big[(i,k) = (I_{b\mathbf{p}}, I_{m\mathbf{q}})\big] .
$$
:::

:::definition[Pixelwise entropy terms]
$g$ is a Gaussian and $\otimes$ is convolution. A $7 \times 7$ kernel is sufficient, and zeros are replaced by a very small number before the logarithm.

$$
h_{bm} = -\frac1n \log\big(P_{bm} \otimes g\big) \otimes g .
$$

The marginals $P_b$ and $P_m$ are the row and column sums of $P_{bm}$, and give $h_b$ and $h_m$ in the same way.
:::

:::definition[Mutual information cost]
A lookup table over pairs of intensities, for example $256 \times 256$.

$$
C_{MI}(\mathbf{p}, d) = -\big[h_b(I_{b\mathbf{p}}) + h_m(I_{m\mathbf{q}}) - h_{bm}(I_{b\mathbf{p}}, I_{m\mathbf{q}})\big] .
$$
:::

$C_{MI}$ can be negative, and its magnitude depends on $n$. It needs a scale and an offset before it is stored as an unsigned integer.

The disparity that MI needs can start random and be iterated about 3 times. The paper instead recommends hierarchical computation (HMI):

1. Start from a random disparity map at 1/16 resolution and run 3 iterations there.
2. Then run once at each next finer level: 1/8, 1/4, 1/2 and full resolution.
3. At each level, use the up-scaled disparity of the coarser level only to build $P_{bm}$. Recompute costs and aggregation.

A run costs $O(WHD)$, so a level at half resolution is 8 times cheaper. The runtime relative to one full-resolution run with $C_{BT}$ is then

$$
1 + \frac1{2^3} + \frac1{4^3} + \frac1{8^3} + \frac{3}{16^3} \approx 1.14 .
$$

This count leaves out the MI tables, which cost $O(WH)$, and the image scaling.

## Energy

:::definition[Smoothness energy]
$D_{\mathbf{p}}$ is the disparity at $\mathbf{p}$ and $N_{\mathbf{p}}$ its neighbourhood. $P_1$ penalises a change of one pixel and $P_2 \ge P_1$ every larger change.

$$
E(D) = \sum_{\mathbf{p}} \Big( C(\mathbf{p}, D_{\mathbf{p}}) + \sum_{\mathbf{q} \in N_{\mathbf{p}}} \big( P_1\, T\big[|D_{\mathbf{p}} - D_{\mathbf{q}}| = 1\big] + P_2\, T\big[|D_{\mathbf{p}} - D_{\mathbf{q}}| > 1\big] \big) \Big) .
$$
:::

A small $P_1$ permits slanted and curved surfaces. A jump penalty that does not grow with the jump preserves discontinuities. Discontinuities are often intensity edges, so $P_2$ is lowered there:

$$
P_2 = \frac{P_2'}{|I_{b\mathbf{p}} - I_{b\mathbf{q}}|} \quad\text{for neighbouring pixels } \mathbf{p}, \mathbf{q}, \qquad P_2 \ge P_1 .
$$

Global [minimisation of such an energy](/atlas/energy-minimization) in two dimensions is NP-complete for many discontinuity preserving energies.

## Path aggregation

:::definition[Path cost]
$\mathbf{r}$ is the step of a path direction, and $\mathbf{p} - \mathbf{r}$ is the previous pixel on the path.

$$
\begin{aligned}
L_{\mathbf{r}}(\mathbf{p}, d) = C(\mathbf{p}, d) + \min\big( & L_{\mathbf{r}}(\mathbf{p}-\mathbf{r}, d),\; L_{\mathbf{r}}(\mathbf{p}-\mathbf{r}, d-1) + P_1,\\
& L_{\mathbf{r}}(\mathbf{p}-\mathbf{r}, d+1) + P_1,\; \min_i L_{\mathbf{r}}(\mathbf{p}-\mathbf{r}, i) + P_2 \big)\\
{} - \min_k L_{\mathbf{r}}(\mathbf{p}-\mathbf{r}, k) . &
\end{aligned}
$$
:::

At each image border pixel $\mathbf{b}$ where a path starts, $L_{\mathbf{r}}(\mathbf{b}, d) = C(\mathbf{b}, d)$. The paper does not say what to do with $d-1$ or $d+1$ outside the range. Leaving those terms out is the usual convention.

Up to a term that does not depend on $d$, $L_{\mathbf{r}}(\mathbf{p}, d)$ is the minimum energy along the path from the border to $\mathbf{p}$, ending at $d$. The subtracted minimum only stops the values from growing along the path. No visibility or ordering constraint is applied, because a path is in general not an epipolar line. The paper calls the method "more similar to Scanline Optimization" than to traditional dynamic programming.

:::definition[Aggregated cost]
The sum of the path costs of all directions.

$$
S(\mathbf{p}, d) = \sum_{\mathbf{r}} L_{\mathbf{r}}(\mathbf{p}, d) .
$$
:::

The number of paths "must be at least 8 and should be 16". Eight are the horizontal, vertical and diagonal directions. The other eight alternate one horizontal or vertical step with one diagonal step. The paths are straight in the base image and not in the match image.

## Bound on the sums

Each path cost satisfies $L_{\mathbf{r}} \le C_{\max} + P_2$. For $m$ paths this gives

$$
S(\mathbf{p}, d) \le m\,(C_{\max} + P_2) .
$$

With the adaptive penalty, 8-bit intensities and a divisor of at least 1, $\max(P_1, P_2')$ takes the place of $P_2$.

The paper scales costs to 11 bits, $C_{\max} < 2^{11}$, and stores $C$ and $S$ in 16-bit arrays. Fitting the sum of 16 paths into unsigned 16 bits also needs $C_{\max} + P_2 \le 4095$. At $C_{\max} = 2047$ this means $P_2 \le 2048$. A signed 16-bit sum needs $C_{\max} + P_2 \le 2047$. The paper states no limit on $P_2$.

## Disparity selection

:::definition[Base and match disparity]
Both maps come from the same sums. $D_m$ is found along the epipolar line of $\mathbf{q}$.

$$
D_b(\mathbf{p}) = \arg\min_d S(\mathbf{p}, d), \qquad D_m(\mathbf{q}) = \arg\min_d S\big(e_{mb}(\mathbf{q}, d), d\big) .
$$
:::

:::definition[Sub-pixel disparity]
A parabola through $S$ at $d-1$, $d$ and $d+1$ is minimised, with $d$ the selected disparity and $S(d)$ short for $S(\mathbf{p}, d)$.

$$
\hat d = d + \frac{S(d-1) - S(d+1)}{2\,\big(S(d-1) - 2S(d) + S(d+1)\big)} .
$$
:::

The paper notes that the parabola is justified in theory for a sum of squared differences, and uses it as a fast approximation. Both maps are then filtered with a $3 \times 3$ median.

:::definition[Consistency check]
A base disparity is kept if the match image agrees within one pixel, and is invalid otherwise.

$$
D(\mathbf{p}) = D_b(\mathbf{p}) \quad\text{if}\quad \big|D_b(\mathbf{p}) - D_m\big(e_{bm}(\mathbf{p}, D_b(\mathbf{p}))\big)\big| \le 1 .
$$
:::

The paper presents the check as enforcing uniqueness. With a tolerance of 1, up to three base pixels can still pass against the same match pixel. With integer disparities and a tolerance of 0, the surviving mapping is one to one.

Recomputing $D_m$ with $I_m$ as base image is an alternative, for which "slightly better results can be expected". No measurement is given.

## Procedure

:::algorithm[Semi-global matching]
::input[Images $I_b$, $I_m$; epipolar geometry; disparity range $0, \ldots, D-1$; penalties $P_1$, $P_2'$.]
::output[Disparity map $D$ of the base image, with invalid pixels.]

1. Compute $C(\mathbf{p}, d)$ for every pixel and disparity, and set $S = 0$.
2. For each direction, start at the border pixels with $L_{\mathbf{r}} = C$.
3. Move forward along the paths, compute $L_{\mathbf{r}}$, and add it to $S$.
4. Select $D_b$ and $D_m$ by the minimum of $S$, and refine to sub-pixel precision.
5. Apply the median filter to $D_b$ and $D_m$.
6. Invalidate the pixels that fail the consistency check.
7. With HMI, repeat steps 1 to 6 from the coarsest to the finest level, rebuilding the MI tables.
:::

## Later steps

The paper adds further steps and says that "some of them are optional, depending on the application".

| Step | What it does | Status in the paper's words |
|---|---|---|
| Recompute $D_m$ | Matches again with $I_m$ as base | "It depends on the application whether or not an increased runtime is acceptable" |
| Multi-baseline fusion | Matches $I_b$ against several images in pairs and takes a weighted mean of the consistent, baseline-normalised disparities | no status word; "handled by fusion of disparities" |
| Peak removal | Invalidates small connected disparity segments | post filtering methods "optionally help" |
| Intensity consistent selection | Segments $I_b$ and picks, per segment, the disparity plane of lowest energy | the problem it solves is "a special case that only applies to certain scenes in structured environments" |
| Interpolation of invalid pixels | Collects valid values from 8 directions: second lowest for occlusions, median for mismatches | post-processing is "necessary for fixing errors that the stereo algorithm has caused and providing a dense disparity image without gaps" |
| Median after interpolation | Smooths the filled map | "can be useful" |
| Tiling and range reduction | Splits large images into overlapping tiles; narrows the range from coarser levels | "for matching almost arbitrarily large images" |
| Orthographic fusion | Merges disparity maps of many views into one height map | no status word; described for cameras roughly in one plane with similar orientation |

## Parameters

| Parameter | Value given | Applies to |
|---|---|---|
| $P_1$ | "usually 4" | stated where it is reused as the intensity bandwidth of the segmentation; its scale relative to the costs is not stated |
| $P_2$, $P_2'$ | not stated | no result; only $P_2 \ge P_1$ |
| Cost scale factor | not stated | |
| Number of paths used | not stated | no result |
| MI Gaussian kernel | $7 \times 7$ | method |
| MI start | 3 iterations at 1/16 resolution (HMI) | method |
| Median filter, check threshold | $3 \times 3$, 1 | method |
| Disparity range | 16, 32, 64, 64 | Tsukuba, Venus, Teddy, Cones |
| Peak size threshold | 300 pixels; Middlebury value not stated, lower with intensity consistent selection | aerial images |
| Segmentation | spatial bandwidth 5, segments of at least 100 pixels; disparity segments of 12 pixels or fewer ignored | intensity consistent selection |

The parameters were "selected for the best performance and kept constant" over the Middlebury pairs, which are also the pairs scored below.

# Implementation

Aggregation over a row-major cost volume. $C$, $L_{\mathbf{r}}$ and $S$ are 16-bit unsigned, so $m$ paths require $m\,(C_{\max} + \max(P_1, P_2')) \le 65535$:

```rust
/// A path direction: step `a` leads into odd positions on the path's main axis, step `b`
/// into even ones. 8 directions: `a == b`. Other 8: `a` straight, `b` diagonal.
pub type Path = ((isize, isize), (isize, isize));
/// `c[(y * w + x) * nd + d]` is the matching cost, `p2` is P2'. Returns S in the same layout.
pub fn aggregate(c: &[u16], base: &[u8], (w, h, nd): (usize, usize, usize),
                 p1: u16, p2: u16, paths: &[Path]) -> Vec<u16> {
    assert!(nd > 0 && c.len() == w * h * nd && base.len() == w * h);
    let cmax = c.iter().copied().max().unwrap_or(0) as u64;
    assert!(paths.len() as u64 * (cmax + p1.max(p2) as u64) <= u16::MAX as u64);
    let (mut s, mut l) = (vec![0u16; c.len()], vec![0u16; c.len()]);
    for &(a, b) in paths {
        let by_x = a.0 != 0; // main axis
        let (major, minor) = if by_x { (w, h) } else { (h, w) };
        for i in 0..major {
            let m = if (if by_x { a.0 } else { a.1 }) < 0 { major - 1 - i } else { i };
            let (dx, dy) = if m % 2 == 1 { a } else { b };
            for n in 0..minor {
                let (x, y) = if by_x { (m, n) } else { (n, m) };
                let (p, cur) = (y * w + x, (y * w + x) * nd);
                let (px, py) = (x as isize - dx, y as isize - dy);
                if px < 0 || py < 0 || px >= w as isize || py >= h as isize {
                    l[cur..cur + nd].copy_from_slice(&c[cur..cur + nd]); // border: L = C
                } else {
                    let r = py as usize * w + px as usize;
                    let jump = (p2 / u16::from(base[p].abs_diff(base[r]).max(1))).max(p1);
                    let prev = r * nd;
                    let lmin = *l[prev..prev + nd].iter().min().unwrap();
                    for d in 0..nd {
                        let mut best = l[prev + d].min(lmin + jump);
                        if d > 0 { best = best.min(l[prev + d - 1].saturating_add(p1)); }
                        if d + 1 < nd { best = best.min(l[prev + d + 1].saturating_add(p1)); }
                        l[cur + d] = c[cur + d] + (best - lmin);
                    }
                }
                for d in 0..nd { s[cur + d] += l[cur + d]; }
            }
        }
    }
    s
}
```

Selection, sub-pixel fit and consistency check for a rectified pair:

```rust
/// Index of the first minimum.
fn argmin(v: impl Iterator<Item = u16>) -> usize {
    v.enumerate().min_by_key(|&(_, s)| s).unwrap().0
}

/// Base disparities from S; `None` where the left-right check with tolerance `tol` fails.
pub fn select(s: &[u16], (w, h, nd): (usize, usize, usize), tol: usize) -> Vec<Option<f32>> {
    let mut out = vec![None; w * h];
    for y in 0..h {
        let row = &s[y * w * nd..(y + 1) * w * nd];
        // Match pixel q searches its epipolar line, S(q + d, d), inside the image.
        let dm: Vec<usize> = (0..w)
            .map(|q| argmin((0..nd.min(w - q)).map(|d| row[(q + d) * nd + d])))
            .collect();
        for x in 0..w {
            let sp = &row[x * nd..(x + 1) * nd];
            let d = argmin(sp.iter().copied());
            if d > x || d.abs_diff(dm[x - d]) > tol { continue; }
            let mut sub = d as f32;
            if d > 0 && d + 1 < nd {
                // d is the first minimum, so a > b <= c and the divisor is positive.
                let (a, b, c) = (sp[d - 1] as f32, sp[d] as f32, sp[d + 1] as f32);
                sub += (a - c) / (2.0 * (a - 2.0 * b + c));
            }
            out[y * w + x] = Some(sub);
        }
    }
    out
}
```

These choices of the code are conventions, not statements of the paper:

- Terms with $d \pm 1$ outside the range are left out.
- $P_2 = \max\big(P_1, \lfloor P_2' / \max(1, |\Delta I|) \rfloor\big)$, which also covers equal intensities.
- The column or row parity fixes the phase of the alternating paths, so each pixel is visited once per direction.
- The caller fills the costs whose match pixel lies outside the image, for example with the largest cost.
- The check compares integer disparities and rejects match pixels outside the image. The sub-pixel value is returned.
- The median filter is omitted.

## Reported results

The error is the percentage of unoccluded pixels whose disparity differs from ground truth by more than 1 px. SGM denotes the core method with HMI, peak removal and interpolation. C-SGM adds intensity consistent selection. The values are from the Middlebury table of October 2006, with 24 entries.

| Method | Tsukuba | Venus | Teddy | Cones | Average rank |
|---|---|---|---|---|---|
| SGM | 3.26 | 1.00 | 6.02 | 3.06 | 9.3 |
| C-SGM | 2.61 | 0.25 | 5.14 | 2.77 | 6.2 |
| AdaptingBP, the best average rank | 1.11 | 0.10 | 4.22 | 2.48 | 1.7 |

At a threshold of 0.5 px, C-SGM and SGM had the two best average ranks, 3.6 and 5.0. Other entries had lower errors on Tsukuba and Venus.

On Teddy ($450 \times 375$, 64 disparities) a 2.2 GHz Opteron with SSE2 took 1.8 s for SGM and 2.7 s for C-SGM. On the same pair, matching took 1.5 s with Birchfield-Tomasi, 1.8 s with HMI and 4 s with 3 full-resolution MI iterations.

The matching costs are compared by the mean error over the four pairs after the right image is altered. With global gain or gamma changes, Birchfield-Tomasi degrades quickly and MI stays almost constant until 8-bit storage destroys the information. With strong Gaussian noise MI has the lower error. The plotted curves meet at a signal-to-noise ratio of 20 to 30 dB, and with weaker noise Birchfield-Tomasi has a slightly higher error again. On the Art pairs with different exposures, Birchfield-Tomasi fails completely and HMI is nearly unaffected. With different illumination HMI degrades too, but less. The results on aerial frame and pushbroom images are qualitative.

# Remarks

- Time is $O(WHD)$, since the minimum of the previous path pixel is computed once. $C$ and $S$ hold $WHD$ 16-bit values each, about 1.6 GB together for 1 megapixel and $D = 400$.
- Penalties and costs share one scale, so $P_1$ and $P_2'$ cannot be carried over between cost definitions without rescaling.
- Untextured background behind a foreground object gives fuzzy discontinuities. Repetitive or weak texture, reflections and noise give mismatches and small peaks.
- Aggregation has no occlusion model. Occlusions are found afterwards by the consistency check.
- The paper gives no measurement of the effect of 16 paths over 8 or of the adaptive $P_2$. Of the later steps, only intensity consistent selection is scored separately, as C-SGM against SGM, and there the peak threshold is lowered as well.
- Near tile borders, paths arrive from one side only, so overlapping tiles are needed for large images.

# References

1. H. Hirschmüller. *Stereo Processing by Semiglobal Matching and Mutual Information.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 30(2):328-341, 2008. [doi:10.1109/TPAMI.2007.1166](https://doi.org/10.1109/TPAMI.2007.1166)
2. D. Scharstein, R. Szeliski. *A Taxonomy and Evaluation of Dense Two-Frame Stereo Correspondence Algorithms.* International Journal of Computer Vision, 47(1-3):7-42, 2002. [doi:10.1023/A:1014573219977](https://doi.org/10.1023/A:1014573219977)
