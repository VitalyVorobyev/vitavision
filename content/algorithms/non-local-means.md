---
title: "Non-Local Means"
date: 2027-01-02
summary: "Denoising by a weighted mean over a large search window, with weights that depend on the similarity of the patches around two pixels."
tags: ["classical"]
domain: image-formation
tasks: [image-denoising]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-denoising]
failureModes: []
relations:
  - type: compared_with
    target: bm3d
    confidence: medium
    caution: "Argued in the BM3D paper, not measured there; it cites the authors' journal review, not the 2005 paper."
  - type: feeds_into
    target: classic-nl-flow
    confidence: medium
    caution: "The flow method takes the non-local term; its weights use position, colour and occlusion, not patch distances."
sources:
  primary: buades2005-non-local-means
  references:
    - buades2011-nlm-ipol
    - dabov2007-bm3d
  notes: |
    Buades, Coll, Morel, CVPR 2005: definition and weights (Sec. 3), method
    noise (Definition 1), consistency (Theorems 4 and 5), 21x21 window, 7x7
    patch, h = 10 sigma, Table 1. IPOL 2011 article by the same authors: mean
    squared distance with offset 2 sigma^2, maximum as reference weight,
    patchwise version, parameter table (Table 1). BM3D comparison: Sec. VII
    and Table I of Dabov et al. 2007.
---

# Goal

Remove noise of known standard deviation $\sigma$ from an image. Input: a noisy image $v$ and $\sigma$. Output: an image of the same size in which each value is a weighted mean of values from a search window. The weight of a pixel depends on how similar the patch around it is to the patch around the pixel being restored. The weight has no term in the spatial distance of the two pixels, and it compares whole patches instead of two single values.

# Algorithm

Let $v(i) = u(i) + n(i)$ denote the observed value at pixel $i$, with clean value $u(i)$ and noise $n(i)$.
The 2005 paper takes $n$ as white Gaussian noise with zero mean and variance $\sigma^2$.
Let $S_i$ denote the square search window of $(2r+1) \times (2r+1)$ pixels centred at $i$.
Let $P$ denote the offsets of a square patch of $(2f+1) \times (2f+1)$ pixels, with $|P| = (2f+1)^2$.
Let $\mathcal N_i$ denote the patch centred at $i$ and $v(\mathcal N_i)$ its values.
Let $h > 0$ denote the filtering parameter, in grey levels.

## Original definition

The definition of the 2005 paper sums over all pixels $j$ of the image. It compares patches with a Gaussian-weighted squared distance, where $a$ is the standard deviation of the Gaussian kernel.

:::definition[Non-local mean]
A mean of the noisy values, normalised by $Z(i)$.

$$
NL[v](i) = \sum_{j} w(i,j)\, v(j), \qquad w(i,j) = \frac{1}{Z(i)} \exp\!\left(-\frac{\lVert v(\mathcal N_i) - v(\mathcal N_j)\rVert^2_{2,a}}{h^2}\right)
$$

$$
Z(i) = \sum_{j} \exp\!\left(-\frac{\lVert v(\mathcal N_i) - v(\mathcal N_j)\rVert^2_{2,a}}{h^2}\right)
$$
:::

For $j \neq i$ and kernel weights that sum to 1, the expected distance between noisy patches is the clean distance plus a constant.

$$
E\,\lVert v(\mathcal N_i) - v(\mathcal N_j)\rVert^2_{2,a} = \lVert u(\mathcal N_i) - u(\mathcal N_j)\rVert^2_{2,a} + 2\sigma^2
$$

In its experiments the paper limits $j$ to a $21 \times 21$ search window and uses a $7 \times 7$ patch. It sets $h = 10\sigma$ without stating how the patch kernel is normalised. If the squared differences of the 49 pixels are summed, this equals $h \approx 1.43\sigma$ for the mean squared difference used below. With a kernel that sums to 1, $h = 10\sigma$ gives a factor above 0.9 to every patch within a root mean square difference of $3\sigma$, so the weights hardly separate such patches.

## Normalised distance and weights

The 2011 article by the same authors fixes the normalisation. All patch pixels count equally, and the expected noise contribution is subtracted. It writes the distance for colour images, averaged over the three channels as well. The grey form is given here.

:::definition[Patch distance]
The mean squared difference of two patches.

$$
d^2(i,j) = \frac{1}{|P|} \sum_{k \in P} \big(v(i+k) - v(j+k)\big)^2
$$
:::

:::definition[Patch weight]
Patches within $2\sigma^2$ of each other get weight 1. The reference pixel gets the largest of the other weights in its window.

$$
\tilde w(i,j) = \exp\!\left(-\frac{\max\big(d^2(i,j) - 2\sigma^2,\ 0\big)}{h^2}\right), \qquad j \neq i
$$

$$
\tilde w(i,i) = \max_{j \in S_i,\ j \neq i} \tilde w(i,j)
$$
:::

:::definition[Pixelwise estimate]
The weighted mean over the search window.

$$
NL[v](i) = \frac{\sum_{j \in S_i} \tilde w(i,j)\, v(j)}{\sum_{j \in S_i} \tilde w(i,j)}
$$
:::

## Patchwise version

The 2011 article also denoises whole patches with the same weights, then averages the $|P|$ estimates that cover each pixel. Here $\hat B_i(k)$ is the estimate at offset $k$ of the patch centred at $i$.

:::definition[Patchwise estimate]
One weighted mean per patch position, followed by the average over the overlapping patches.

$$
\hat B_i(k) = \frac{\sum_{j \in S_i} \tilde w(i,j)\, v(j+k)}{\sum_{j \in S_i} \tilde w(i,j)}, \qquad k \in P
$$

$$
\hat u(i) = \frac{1}{|P|} \sum_{k \in P} \hat B_{i-k}(k)
$$
:::

According to the article, the patchwise version gains PSNR over the pixelwise one and reduces spurious noise oscillations near edges. The preservation of details is not improved. It gives no PSNR values.

## Parameters

The 2011 article sets $h$, the patch and the window from $\sigma$, for $\sigma$ up to 100. The tables are given for the patchwise version.

| Grey, $\sigma$ | Patch | Search window | $h$ |
|---|---|---|---|
| $0 < \sigma \le 15$ | $3 \times 3$ | $21 \times 21$ | $0.40\sigma$ |
| $15 < \sigma \le 30$ | $5 \times 5$ | $21 \times 21$ | $0.40\sigma$ |
| $30 < \sigma \le 45$ | $7 \times 7$ | $35 \times 35$ | $0.35\sigma$ |
| $45 < \sigma \le 75$ | $9 \times 9$ | $35 \times 35$ | $0.35\sigma$ |
| $75 < \sigma \le 100$ | $11 \times 11$ | $35 \times 35$ | $0.30\sigma$ |

| Colour, $\sigma$ | Patch | Search window | $h$ |
|---|---|---|---|
| $0 < \sigma \le 25$ | $3 \times 3$ | $21 \times 21$ | $0.55\sigma$ |
| $25 < \sigma \le 55$ | $5 \times 5$ | $35 \times 35$ | $0.40\sigma$ |
| $55 < \sigma \le 100$ | $7 \times 7$ | $35 \times 35$ | $0.35\sigma$ |

These values of $h$ belong to the weight with the $2\sigma^2$ offset and the maximum rule. Using them in the pixelwise version, as the code below does, is a convention of this page. They do not carry over to a weight without these two terms, such as the 2005 one. In a run for this page on a flat image with $\sigma = 20$, $h = 0.4\sigma$, a $5 \times 5$ patch and a $21 \times 21$ window, the mean square error was 410 before filtering. It was 386 without the offset and with self-weight 1, and 9 with the 2011 weight.

## Method noise

:::definition[Method noise]
The difference between an image and its filtered version, $u - D_h u$ for a denoiser $D_h$ with parameter $h$.
:::

The 2005 paper applies it to an image without adding noise first. A good method should remove little structure. In its Fig. 4, on Lena with $h$ set for noise of standard deviation 2.5, the method noise of non-local means shows no noticeable geometrical structures.

## Consistency

Let $r(i) = E\big[V(i) \mid V(\mathcal N_i \setminus \{i\}) = v(\mathcal N_i \setminus \{i\})\big]$ for a random field $V$ with realisation $v$, and let $NL_n$ be the filter computed from $n$ pixels.

:::theorem[Consistency (2005, Theorem 4)]
If the process $\{V(i), V(\mathcal N_i \setminus \{i\})\}$ is strictly stationary and mixing, then $|NL_n(j) - r(j)| \to 0$ almost surely.
:::

The full hypotheses and the proof are in the work of Roussas that the paper cites. Theorem 5 of the paper takes $V = U + N$ with signal-independent white noise $N$. Then the conditional expectation of $V(i)$ given its neighbourhood equals that of $U(i)$. It minimises the mean square error in $U(i)$ among functions of the neighbourhood without the centre pixel. This needs noise of zero mean that is independent between pixels.

The limit is this conditional expectation, not the clean image. The neighbourhood of the theorems leaves out the centre pixel, while the filter compares whole patches.

## Procedure

:::algorithm[Pixelwise non-local means]
::input[Grey image $v$; noise level $\sigma$; half-widths $r$ and $f$; parameter $h$.]
::output[Denoised image.]

1. For each pixel $i$, visit every other pixel $j$ of the search window $S_i$.
2. Compute the patch distance $d^2(i,j)$.
3. Compute $\tilde w(i,j)$, add $\tilde w(i,j)\,v(j)$ to a sum and $\tilde w(i,j)$ to a normaliser, and keep the largest weight.
4. Add $v(i)$ with that largest weight to both.
5. Return the sum divided by the normaliser, or $v(i)$ if the normaliser is zero.
:::

# Implementation

The pixelwise grey filter in Rust, with the 2011 weights:

```rust
/// Pixelwise non-local means of a grey image (row-major, `w` x `ht`).
/// `r`: search half-width, `f`: patch half-width, `sigma`: noise standard
/// deviation, `h`: filtering parameter, both in grey levels.
fn nl_means(img: &[f64], w: usize, ht: usize, r: usize, f: usize, sigma: f64, h: f64) -> Vec<f64> {
    assert!(img.len() == w * ht && h > 0.0);
    // Mirrored indices, also for a window larger than the image.
    let mirror = |i: isize, n: usize| {
        let m = i.rem_euclid(2 * n as isize) as usize;
        m.min(2 * n - 1 - m)
    };
    let at = |x: isize, y: isize| img[mirror(y, ht) * w + mirror(x, w)];
    let (r, f) = (r as isize, f as isize);
    let area = ((2 * f + 1) * (2 * f + 1)) as f64;
    let mut out = Vec::with_capacity(img.len());
    for y in 0..ht as isize {
        for x in 0..w as isize {
            let (mut sum, mut c, mut w_max) = (0.0, 0.0, 0.0f64);
            for (dx, dy) in (-r..=r).flat_map(|dy| (-r..=r).map(move |dx| (dx, dy))) {
                if (dx, dy) == (0, 0) {
                    continue;
                }
                let mut d2 = 0.0; // squared patch difference
                for (i, j) in (-f..=f).flat_map(|j| (-f..=f).map(move |i| (i, j))) {
                    d2 += (at(x + i, y + j) - at(x + dx + i, y + dy + j)).powi(2);
                }
                let excess = (d2 / area - 2.0 * sigma * sigma).max(0.0);
                let weight = (-excess / (h * h)).exp();
                sum += weight * at(x + dx, y + dy);
                c += weight;
                w_max = w_max.max(weight);
            }
            // The reference pixel takes the largest of the other weights.
            let v = at(x, y);
            let (sum, c) = (sum + w_max * v, c + w_max);
            out.push(if c > 0.0 { sum / c } else { v });
        }
    }
    out
}
```

Mirroring patches and the search window at the border is an implementation convention; neither paper states a border rule. In runs for this page with the grey values of the table and $\sigma = 20$ on $64 \times 64$ images, the mean square error fell from 391 to 6 on a flat image and from 415 to 11 on a step from 100 to 160. At $\sigma = 50$ the same step was visibly smoothed: the means of the two columns next to it became 111 and 137. On images smaller than the search window every output stayed within the input range.

# Remarks

- **Cost.** The work per pixel is the patch area times the window area. The 2005 paper counts about $49 \times 441 \times N^2$ operations for an image of $N^2$ pixels. Neither paper gives a running time.
- **Redundancy.** The 2005 paper names textured and periodic images as the most favourable case. Flat zones and straight or curved edges also offer many similar patches. Under the maximum rule of the pixelwise version the reference value carries at most half of the total weight. If all weights of an unusual patch underflow to zero, the code above returns the input value.
- **Reported errors.** In Table 1 of the 2005 paper the mean square error of NL-means is 68 on Lena and 292 on Baboon; the next best filter, total variation, has 110 and 365. The other filters are Gaussian, anisotropic and neighbourhood filtering. The table does not state the noise levels or the parameters of the other filters.
- **Noise level.** $\sigma$ enters the weight and $h$, so it has to be known or estimated. Neither paper gives an estimator.
- **Published code.** The source code of the 2011 article carries a patent notice. Some of its files use algorithms possibly linked to patent EP 1,749,278, and compiling, running or redistributing them may violate patent rights in some countries. The article offers them only for verifying the algorithm description. According to the article, the other files are under the GPL.
- **Neighbourhood filters.** With $1 \times 1$ patches the 2005 formula is the Yaroslavsky neighbourhood filter on a square window. It is not the [bilateral filter](/atlas/bilateral-filter), which also has a spatial weight. See [When to choose the bilateral filter over non-local means](/atlas/bilateral-filter#when-to-choose-the-bilateral-filter-over-non-local-means).

## When to choose non-local means over BM3D

[BM3D](/atlas/bm3d) (Dabov et al. 2007) rests on the same assumption about the signal, that an image holds similar patches. Its authors argue that a non-local weighted mean "corresponds to a zero-order polynomial approximation", while filtering a whole group in a transform domain "allows for high-order estimates (not only weighted means)". Non-local means is in none of their experiments. The error table of the 2005 paper and the PSNR tables of the BM3D paper share no measurement and must not be compared. The choice below is an editorial reading of what each method needs and costs.

| | Non-local means | BM3D |
|---|---|---|
| Noise level | $\sigma$ needed | $\sigma$ needed |
| What is combined | pixels or patches of a search window, weighted by patch distance | similar blocks within a distance threshold, stacked into a 3-D group |
| Estimate | weighted mean of input values | shrinkage of the 3-D spectrum of the group |
| Passes | one | two: hard thresholding, then empirical Wiener filtering |
| Settings | patch size, window size, $h$ | transforms, block and group sizes, step, search size and thresholds, with a second set above $\sigma = 40$ |
| Stated cost | about $49 \times 441$ operations per pixel in the 2005 paper, no running time | 4.1 s ($\sigma \le 40$) and 5.8 s ($\sigma > 40$) for a $256 \times 256$ grey image, Normal Profile, Matlab code, 1.5 GHz Celeron M |
| Colour | one weight from all three channels (2011 article) | groups found on the luminance and reused for the chrominance |

Choose non-local means when:

- one pass without transforms, with one filtering parameter besides the window and patch sizes, is wanted;
- every output has to be a weighted mean of input values, so that it stays within their range.

Choose BM3D when:

- error values at stated noise levels and a stated running time are needed before adoption, since the BM3D paper reports both;
- an estimate of higher order than a weighted mean is wanted, on the argument of its authors quoted above.

# References

1. A. Buades, B. Coll, J.-M. Morel. *A Non-Local Algorithm for Image Denoising.* IEEE CVPR, 2005. DOI: [10.1109/CVPR.2005.38](https://doi.org/10.1109/CVPR.2005.38)
2. A. Buades, B. Coll, J.-M. Morel. *Non-Local Means Denoising.* Image Processing On Line, 2011. DOI: [10.5201/ipol.2011.bcm_nlm](https://doi.org/10.5201/ipol.2011.bcm_nlm)
3. K. Dabov, A. Foi, V. Katkovnik, K. Egiazarian. *Image Denoising by Sparse 3-D Transform-Domain Collaborative Filtering.* IEEE TIP, 2007. DOI: [10.1109/TIP.2007.901238](https://doi.org/10.1109/TIP.2007.901238)
