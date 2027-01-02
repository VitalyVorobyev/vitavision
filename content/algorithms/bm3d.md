---
title: "BM3D"
date: 2027-01-02
summary: "Two-step denoiser that stacks similar image blocks into 3-D groups, shrinks the spectrum of each group and averages the overlapping block estimates."
tags: ["classical"]
domain: image-formation
tasks: [image-denoising]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [image-denoising]
failureModes: []
sources:
  primary: dabov2007-bm3d
  references:
    - buades2005-non-local-means
  notes: |
    Dabov, Foi, Katkovnik, Egiazarian, IEEE TIP 2007. Step 1: Eqs. 4-6, 10, 12.
    Step 2: Eqs. 7-9, 11, 12. Parameters: Table I (Fast Profile, Normal Profile
    with the switch at sigma = 40). Colour: Eq. 13. Results: Tables II and III,
    Figs. 8 and 9. All values on the 0-255 scale.
---

# Goal

Remove additive white Gaussian noise of known standard deviation $\sigma$ from a grayscale image. Input: a noisy image $z = y + \eta$, where $y$ is the unknown clean image and $\eta$ is i.i.d. $\mathcal N(0, \sigma^2)$, and the value of $\sigma$. Output: an estimate $\hat y^{final}$ of $y$. For each reference block, similar blocks are stacked into a 3-D group, the group is filtered by shrinkage in a 3-D transform domain, and every block of the group receives its own estimate. The overlapping estimates are averaged. A first pass with hard thresholding gives a basic estimate, which guides a second pass with an empirical Wiener filter.

# Algorithm

Let $z: X \to \mathbb R$ denote the noisy image on the pixel domain $X$, with values on the 0-255 scale.
Let $Z_x$ denote the $N_1 \times N_1$ block of $z$ whose top-left corner is at $x$.
Let $x_R$ denote the position of the reference block.
Let $S_{x_R}$ denote the set of block positions matched to $x_R$, and $\mathbf Z_{S_{x_R}}$ the 3-D stack of those blocks of $z$.
Let $\mathcal T_{2D}$ denote a normalised 2-D transform of one block and $\mathcal T_{1D}$ a 1-D transform across the blocks. Together they form the separable 3-D transform $\mathcal T_{3D}$. The DCT and the Haar transform are taken orthonormal, so the noise keeps the standard deviation $\sigma$ in every coefficient.
Let $\Upsilon_t$ denote hard thresholding: a coefficient is kept if its magnitude exceeds $t$ and is set to zero otherwise.
The superscripts $ht$ and $wie$ mark the parameters of step 1 and step 2.

```mermaid
flowchart TB
    Z["Noisy image z"] --> S1["Step 1: match blocks, hard threshold, aggregate"]
    S1 -->|basic estimate| S2["Step 2: match blocks, Wiener filter, aggregate"]
    Z --> S2
    S2 --> F["Final estimate"]
```

## Step 1: grouping and hard thresholding

:::definition[Block distance]
Blocks are compared on thresholded 2-D spectra, with threshold $\lambda_{2D}\sigma$. The sum of squares is divided by the number of pixels in a block.

$$
d(Z_{x_R}, Z_x) = \frac{\big\lVert \Upsilon_{\lambda_{2D}\sigma}\big(\mathcal T^{ht}_{2D} Z_{x_R}\big) - \Upsilon_{\lambda_{2D}\sigma}\big(\mathcal T^{ht}_{2D} Z_x\big) \big\rVert_2^2}{(N_1^{ht})^2}
$$
:::

:::definition[Matched set]
The reference block has distance zero and therefore always belongs to its own set.

$$
S^{ht}_{x_R} = \{\, x \in X : d(Z_{x_R}, Z_x) \le \tau^{ht} \,\}
$$
:::

:::definition[Collaborative hard thresholding]
The whole 3-D spectrum of the group is thresholded at $\lambda_{3D}\sigma$ and transformed back. The result holds one estimate $\hat Y^{ht, x_R}_x$ for every $x \in S^{ht}_{x_R}$.

$$
\hat{\mathbf Y}^{ht}_{S^{ht}_{x_R}} = \big(\mathcal T^{ht}_{3D}\big)^{-1} \Big( \Upsilon_{\lambda_{3D}\sigma}\big( \mathcal T^{ht}_{3D}\, \mathbf Z_{S^{ht}_{x_R}} \big) \Big)
$$
:::

:::definition[Hard-thresholding weight]
$N_{har}$ is the number of non-zero coefficients left in the thresholded group.

$$
w^{ht}_{x_R} = \begin{cases} \dfrac{1}{\sigma^2 N_{har}}, & N_{har} \ge 1 \\[2mm] 1, & \text{otherwise} \end{cases}
$$
:::

## Step 2: grouping and Wiener filtering

:::definition[Matched set on the basic estimate]
Matching is repeated on $\hat y^{basic}$ with no prefilter and a strict inequality. $\hat Y^{basic}_x$ is the block of $\hat y^{basic}$ at $x$.

$$
S^{wie}_{x_R} = \Big\{\, x \in X : \frac{\lVert \hat Y^{basic}_{x_R} - \hat Y^{basic}_x \rVert_2^2}{(N_1^{wie})^2} < \tau^{wie} \Big\}
$$
:::

The same positions give two stacks: one from the basic estimate and one from the noisy image.

:::definition[Wiener coefficients]
The spectrum of the basic-estimate stack serves as the pilot energy spectrum. All operations are element-wise.

$$
\mathbf W_{S^{wie}_{x_R}} = \frac{\big| \mathcal T^{wie}_{3D}\, \hat{\mathbf Y}^{basic}_{S^{wie}_{x_R}} \big|^2}{\big| \mathcal T^{wie}_{3D}\, \hat{\mathbf Y}^{basic}_{S^{wie}_{x_R}} \big|^2 + \sigma^2}
$$
:::

:::definition[Collaborative Wiener filtering]
The coefficients multiply the spectrum of the noisy stack, not that of the basic estimate.

$$
\hat{\mathbf Y}^{wie}_{S^{wie}_{x_R}} = \big(\mathcal T^{wie}_{3D}\big)^{-1} \Big( \mathbf W_{S^{wie}_{x_R}} \; \mathcal T^{wie}_{3D}\, \mathbf Z_{S^{wie}_{x_R}} \Big)
$$
:::

:::definition[Wiener weight]
One value per group.

$$
w^{wie}_{x_R} = \sigma^{-2}\, \big\lVert \mathbf W_{S^{wie}_{x_R}} \big\rVert_2^{-2}
$$
:::

## Aggregation

Both steps end in the same weighted average, with the sets, weights and block estimates of that step.

:::definition[Aggregated estimate]
$\kappa$ is the $N_1 \times N_1$ Kaiser window with parameter $\beta$, and is zero outside the block. Every block estimate enters with its group weight times the window.

$$
e(x) = \sum_{x_R} \sum_{x_m \in S_{x_R}} w_{x_R}\, \kappa(x - x_m)\, \hat Y^{x_R}_{x_m}(x)
$$

$$
q(x) = \sum_{x_R} \sum_{x_m \in S_{x_R}} w_{x_R}\, \kappa(x - x_m)
$$

$$
\hat y(x) = \frac{e(x)}{q(x)}
$$
:::

The paper makes the window part of the weights and writes no formula for the combination; the product above is the convention used here. The 2-D window is taken as $\kappa(u, v) = k(u)\,k(v)$, also a convention, with the standard 1-D Kaiser window below, $n = 0, \dots, N_1 - 1$, and $I_0$ the modified Bessel function of order zero:

$$
k(n) = \frac{I_0\Big(\beta \sqrt{1 - \big(\tfrac{2n}{N_1 - 1} - 1\big)^2}\Big)}{I_0(\beta)}
$$

The group weights follow the inverse of the total sample variance of a block estimate. That rule assumes independent noise inside a group, which overlapping blocks violate.

## Parameters

$N_1$ is the block side, $N_2$ the largest group size, $N_{step}$ the step between reference blocks and $N_S$ the side of the search window centred at $x_R$. The Normal Profile switches its set at $\sigma = 40$.

| Parameter | Normal, $\sigma \le 40$ | Normal, $\sigma > 40$ | Fast |
|---|---|---|---|
| Step 1: $\mathcal T_{2D}$ | Bior1.5 | DCT | Bior1.5 |
| Step 1: $N_1$ | 8 | 12 | 8 |
| Step 1: $N_2$ | 16 | 16 | 16 |
| Step 1: $N_{step}$ | 3 | 4 | 6 |
| Step 1: $N_S$ | 39 | 39 | 25 |
| Step 1: $\beta$ | 2.0 | 2.0 | 2.0 |
| Step 1: $\lambda_{2D}$ | 0 | 2.0 | 0 |
| Step 1: $\lambda_{3D}$ | 2.7 | 2.8 | 2.7 |
| Step 1: $\tau^{ht}$ | 2500 | 5000 | 2500 |
| Step 2: $\mathcal T_{2D}$ | DCT | DCT | DCT |
| Step 2: $N_1$ | 8 | 11 | 8 |
| Step 2: $N_2$ | 32 | 32 | 16 |
| Step 2: $N_{step}$ | 3 | 6 | 5 |
| Step 2: $N_S$ | 39 | 39 | 25 |
| Step 2: $\beta$ | 2.0 | 2.0 | 2.0 |
| Step 2: $\tau^{wie}$ | 400 | 3500 | 400 |
| Both: $\mathcal T_{1D}$ | Haar | Haar | Haar |
| Full search every $N_{FS}$-th block, steps 1 / 2 | 1 / 1 | 1 / 1 | 6 / 5 |
| Predictive window $N_{PR}$, steps 1 / 2 | not used | not used | 3 / 2 |

The Fast Profile uses a predictive search. Between full searches, candidates come from small $N_{PR} \times N_{PR}$ windows around the previous matches, shifted by $N_{step}$ in the processing direction. The paper gives one parameter set for the Fast Profile.

The thresholds $\tau$ are squared grey-level differences per pixel and do not scale with $\sigma$. For an image with values in $[0, 1]$, divide $\tau$ by $255^2$ and $\sigma$ by 255.

## Procedure

:::algorithm[BM3D]
::input[Noisy image $z$; noise standard deviation $\sigma$; parameter profile.]
::output[Basic estimate $\hat y^{basic}$ and final estimate $\hat y^{final}$.]

1. Select the parameters of the profile for this $\sigma$.
2. For each reference position $x_R$ on the grid with step $N^{ht}_{step}$, collect the positions in the search window with $d \le \tau^{ht}$.
3. Keep at most $N^{ht}_2$ nearest blocks and cut their number to the largest power of 2.
4. Apply $\mathcal T^{ht}_{3D}$ to the stack, threshold at $\lambda_{3D}\sigma$, count $N_{har}$ and invert the transform.
5. Add every block estimate, weighted by $w^{ht}_{x_R}\kappa$, to the buffers $e$ and $q$, then set $\hat y^{basic} = e / q$.
6. Reset the buffers. For each reference position on the grid with step $N^{wie}_{step}$, collect the positions in the search window with distance below $\tau^{wie}$ on $\hat y^{basic}$.
7. Keep at most $N^{wie}_2$ nearest blocks, cut to a power of 2, and stack them from $\hat y^{basic}$ and from $z$.
8. Compute $\mathbf W$ from the basic stack, apply it to the spectrum of the noisy stack and invert.
9. Aggregate with the weights $w^{wie}_{x_R}\kappa$ and set $\hat y^{final} = e / q$.
:::

# Implementation

The 1-D transform across the blocks of a group in Rust; the same butterfly runs in both directions:

```rust
/// Orthonormal Haar transform across `g.len()` blocks (a power of 2).
fn haar(g: &mut [Vec<f32>], inverse: bool) {
    let n = g.len();
    for level in 0..n.trailing_zeros() {
        let half = if inverse { 1 << level } else { n >> (level + 1) };
        let old = g[..2 * half].to_vec();
        for i in 0..half {
            let (pair, split) = ([2 * i, 2 * i + 1], [i, half + i]);
            let (from, to) = if inverse { (split, pair) } else { (pair, split) };
            for k in 0..old[0].len() {
                let (a, b) = (old[from[0]][k], old[from[1]][k]);
                g[to[0]][k] = (a + b) * std::f32::consts::FRAC_1_SQRT_2;
                g[to[1]][k] = (a - b) * std::f32::consts::FRAC_1_SQRT_2;
            }
        }
    }
}
```

Grouping and collaborative hard thresholding of one group in Rust, on block spectra computed in advance; the caller inverts $\mathcal T_{2D}$ on the result:

```rust
/// `spectra[i]`: 2-D spectrum of candidate block `i` in the search window of block `r`.
/// Returns the matched candidates, their filtered 2-D spectra and the group weight.
fn filter_group(
    spectra: &[Vec<f32>],
    r: usize,
    n2: usize,
    [lambda_2d, lambda_3d, tau, sigma]: [f32; 4],
) -> (Vec<usize>, Vec<Vec<f32>>, f32) {
    assert!(n2 >= 1 && sigma > 0.0);
    let hard = |v: f32, t: f32| if v.abs() > t { v } else { 0.0 };
    let pre = |v: f32| hard(v, lambda_2d * sigma);
    let distance = |i: usize| {
        let pairs = spectra[r].iter().zip(&spectra[i]);
        let sum: f32 = pairs.map(|(&a, &b)| (pre(a) - pre(b)).powi(2)).sum();
        sum / spectra[r].len() as f32 // divided by N1 * N1
    };
    let others = (0..spectra.len()).filter(|&i| i != r);
    let mut near: Vec<_> = others.map(|i| (distance(i), i)).filter(|m| m.0 <= tau).collect();
    near.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut set = vec![r]; // the reference block stays first
    set.extend(near.iter().map(|m| m.1));
    set.truncate(1 << set.len().min(n2).ilog2()); // largest power of 2, nearest first
    let mut group: Vec<_> = set.iter().map(|&i| spectra[i].clone()).collect();
    haar(&mut group, false);
    let mut n_har = 0;
    for v in group.iter_mut().flatten() {
        *v = hard(*v, lambda_3d * sigma);
        n_har += usize::from(*v != 0.0);
    }
    haar(&mut group, true);
    let weight = if n_har >= 1 { 1.0 / (sigma * sigma * n_har as f32) } else { 1.0 };
    (set, group, weight)
}
```

The paper computes each block spectrum once per position and reuses it, and accumulates $e$ and $q$ in two image-sized buffers. The following points are implementation choices that the paper does not fix:

- Add the last row and column of block positions to the step grid, so that every pixel is covered.
- Clip the search window to the image and use only blocks that lie fully inside.
- Keep the $N_2$ nearest blocks, cut to a power of 2 from the far end, and keep the reference block first.
- Guard the division in $w^{wie}$: an all-zero basic stack gives $\lVert \mathbf W \rVert_2^2 = 0$. Weight 1, as in step 1, is a possible fallback.
- An orthonormal DCT is a simple substitute for Bior1.5 in step 1. Bior1.5 is not orthonormal, and the paper does not state its normalisation. For the basic estimate at $\sigma = 25$, Table II gives 29.35 dB (DCT) against 29.43 dB (Bior1.5) on Boats and 31.42 against 31.37 dB on Lena.

# Remarks

- **Complexity.** The run time grows linearly with the number of pixels for fixed parameters. Block matching scales with $N_S^2 / N_{step}^2$ per pixel, which the Fast Profile reduces through a smaller window, a larger step and the predictive search.
- **Noise model.** The method assumes additive white Gaussian noise with known $\sigma$ and does not estimate it. The paper suggests changing the coefficient variances for other noise models and does not demonstrate it.
- **Grouping under heavy noise.** With the parameters for $\sigma \le 40$, and with the Fast Profile, PSNR drops sharply near $\sigma = 40$ because blocks are matched wrongly (Fig. 9). Two equal, non-overlapping blocks have an expected noisy distance of $2\sigma^2$. Without a prefilter and with an orthonormal transform, this exceeds $\tau^{ht} = 2500$ for $\sigma > 35.4$. The set for $\sigma > 40$ changes block size, prefilter and thresholds together.
- **Colour (C-BM3D).** RGB is converted to an opponent space with one luminance and two chrominance channels. Blocks are matched on luminance only, and the same sets are reused for the chrominance channels; filtering and aggregation run per channel. The paper states a saving of about one third of the run time against three independent grayscale runs.
- **Relation to non-local means.** See [When to choose non-local means over BM3D](/atlas/non-local-means#when-to-choose-non-local-means-over-bm3d).

## Reported results

PSNR is $10 \log_{10}(255^2 / \mathrm{MSE})$, with the mean squared error taken against the clean image. The values are output PSNR in dB from Table III of the paper: grayscale, Normal Profile, additive white Gaussian noise.

| Image (size) | $\sigma = 20$ | $\sigma = 25$ |
|---|---|---|
| Lena ($512^2$) | 33.05 | 32.08 |
| Barbara ($512^2$) | 31.78 | 30.72 |
| House ($256^2$) | 33.77 | 32.86 |
| Cameraman ($256^2$) | 30.48 | 29.45 |

- On Boats at $\sigma = 25$, Fig. 8 reports 29.91 dB, against 29.48 dB for Pointwise SA-DCT, 29.33 dB for BLS-GSM and 29.32 dB for K-SVD.
- Replacing the transform across the blocks by plain averaging inside BM3D lowers the final PSNR at $\sigma = 25$ from 29.91 to 28.03 dB on Boats and from 32.08 to 30.65 dB on Lena (Table II).
- Denoising a $256 \times 256$ grayscale image takes 4.1 s with the Normal Profile for $\sigma \le 40$, 5.8 s for $\sigma > 40$ and 0.7 s with the Fast Profile, on a 1.5 GHz Celeron M (Table I). The times are for the authors' Matlab codes.

# References

1. K. Dabov, A. Foi, V. Katkovnik, K. Egiazarian. *Image Denoising by Sparse 3-D Transform-Domain Collaborative Filtering.* IEEE Transactions on Image Processing, 2007. [PDF](https://webpages.tuni.fi/foi/GCF-BM3D/BM3D_TIP_2007.pdf)
2. A. Buades, B. Coll, J.-M. Morel. *A Non-Local Algorithm for Image Denoising.* IEEE CVPR, 2005. DOI: [10.1109/CVPR.2005.38](https://doi.org/10.1109/CVPR.2005.38)
