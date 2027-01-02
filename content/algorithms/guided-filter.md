---
title: "Guided Filter"
date: 2027-01-02
summary: "Edge-preserving filtering under a guide image: the output is a linear function of the guide in every window, computed in time independent of the window radius."
tags: ["classical"]
domain: image-formation
tasks: [image-denoising]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-denoising, integral-image]
failureModes: []
sources:
  primary: he2013-guided-filter
  references:
    - tomasi1998-bilateral-filter
  notes: |
    He, Sun, Tang, TPAMI 2013 (pre-issue version). Local linear model and
    ridge cost (Eqs. 4-6), coefficients and output (Eqs. 7-10), kernel
    (Eq. 11), colour guide (Eqs. 18-21), Algorithm 1, mean filter counts
    (Table 1), limitations (Sec. 5). Bilateral widths are written without
    the factor 1/2 (Eq. 2).
---

# Goal

Filter an input image $p$ under a guidance image $I$ so that the edges of $I$ are kept. Input: $p$ and $I$ of the same size, a window radius $r$ and a regularisation $\epsilon > 0$. Output: an image $q$ that is a linear function of $I$ in every window before overlapping results are averaged. The case $I = p$ is the self-guided filter. The exact computation takes a time linear in the number of pixels, independent of $r$.

# Algorithm

Let $p_i$, $I_i$ and $q_i$ denote the input, guide and output values at pixel $i$.
Let $\omega_k$ denote the square window of radius $r$ centred at pixel $k$.
Let $|\omega|$ denote the number of pixels in a window, $(2r+1)^2$ inside the image.
Let $\mu_k$ and $\sigma_k^2$ denote the mean and variance of $I$ in $\omega_k$.
Let $\bar p_k$ denote the mean of $p$ in $\omega_k$.

:::definition[Local linear model]
In each window the output is affine in the guide, so that $\nabla q = a_k \nabla I$ there.

$$
q_i = a_k I_i + b_k, \qquad i \in \omega_k
$$
:::

:::definition[Window cost]
Ridge regression of the input on the guide.

$$
E(a_k, b_k) = \sum_{i \in \omega_k} \Big( (a_k I_i + b_k - p_i)^2 + \epsilon\, a_k^2 \Big)
$$
:::

:::definition[Window coefficients]
The minimiser of the window cost.

$$
a_k = \frac{\frac{1}{|\omega|} \sum_{i \in \omega_k} I_i p_i - \mu_k \bar p_k}{\sigma_k^2 + \epsilon}, \qquad b_k = \bar p_k - a_k \mu_k
$$
:::

:::definition[Filter output]
A pixel lies in every window that covers it, and the window results are averaged.

$$
q_i = \bar a_i I_i + \bar b_i, \qquad \bar a_i = \frac{1}{|\omega|} \sum_{k \in \omega_i} a_k, \qquad \bar b_i = \frac{1}{|\omega|} \sum_{k \in \omega_i} b_k
$$
:::

:::definition[Filter kernel]
The output is linear in $p$, $q_i = \sum_j W_{ij}(I)\, p_j$, with weights that sum to 1 over $j$ and can be negative.

$$
W_{ij}(I) = \frac{1}{|\omega|^2} \sum_{k :\, (i,j) \in \omega_k} \left( 1 + \frac{(I_i - \mu_k)(I_j - \mu_k)}{\sigma_k^2 + \epsilon} \right)
$$
:::

## Self-guided case

For $I = p$ the coefficients reduce to the following.

$$
a_k = \frac{\sigma_k^2}{\sigma_k^2 + \epsilon}, \qquad b_k = (1 - a_k)\, \mu_k
$$

A window with $\sigma_k^2 \gg \epsilon$ keeps its values; a window with $\sigma_k^2 \ll \epsilon$ returns its mean.

## Colour guide

For a three-channel guide, $\mathbf a_k$ is a vector, $\Sigma_k$ is the $3 \times 3$ covariance of the guide in $\omega_k$ and $U$ is the identity.

$$
\mathbf a_k = (\Sigma_k + \epsilon U)^{-1} \left( \frac{1}{|\omega|} \sum_{i \in \omega_k} \mathbf I_i p_i - \boldsymbol\mu_k \bar p_k \right)
$$

$$
b_k = \bar p_k - \mathbf a_k^{\top} \boldsymbol\mu_k, \qquad q_i = \bar{\mathbf a}_i^{\top} \mathbf I_i + \bar b_i
$$

## Procedure

:::algorithm[Guided filter, gray guide]
::input[Input $p$; guide $I$; radius $r$; regularisation $\epsilon$.]
::output[Filtered image $q$.]

1. Compute the window means of $I$, $p$, $I \cdot I$ and $I \cdot p$.
2. Form the variance of $I$ and the covariance of $I$ and $p$ in each window.
3. Compute $a_k$ and $b_k$ at every pixel.
4. Compute the window means $\bar a$ and $\bar b$.
5. Set $q = \bar a I + \bar b$.
:::

# Implementation

The gray filter in Rust, with window means from an integral image and each window clipped at the border:

```rust
/// Gray guided filter: filter `p` under `guide`. `eps` is in squared units of `guide`.
fn guided_filter(guide: &[f64], p: &[f64], w: usize, h: usize, r: usize, eps: f64) -> Vec<f64> {
    assert!(guide.len() == w * h && p.len() == w * h && eps > 0.0);
    // Window mean from an integral image, divided by the pixels inside the image.
    let mean = |v: &[f64]| -> Vec<f64> {
        let s = w + 1;
        let mut t = vec![0.0; s * (h + 1)];
        for y in 0..h {
            let mut row = 0.0;
            for x in 0..w {
                row += v[y * w + x];
                t[(y + 1) * s + x + 1] = t[y * s + x + 1] + row;
            }
        }
        let at = |k: usize| {
            let (x, y) = (k % w, k / w);
            let (x0, x1) = (x.saturating_sub(r), (x + r + 1).min(w));
            let (y0, y1) = (y.saturating_sub(r), (y + r + 1).min(h));
            let sum = t[y1 * s + x1] - t[y0 * s + x1] - t[y1 * s + x0] + t[y0 * s + x0];
            sum / ((x1 - x0) * (y1 - y0)) as f64
        };
        (0..w * h).map(at).collect()
    };
    let product =
        |a: &[f64], b: &[f64]| -> Vec<f64> { a.iter().zip(b).map(|(a, b)| a * b).collect() };
    let (mean_i, mean_p) = (mean(guide), mean(p));
    let (corr_i, corr_ip) = (mean(&product(guide, guide)), mean(&product(guide, p)));
    let n = w * h;
    let var = |k: usize| (corr_i[k] - mean_i[k] * mean_i[k]).max(0.0);
    let cov = |k: usize| corr_ip[k] - mean_i[k] * mean_p[k];
    let a: Vec<f64> = (0..n).map(|k| cov(k) / (var(k) + eps)).collect(); // a_k
    let b: Vec<f64> = (0..n).map(|k| mean_p[k] - a[k] * mean_i[k]).collect(); // b_k
    let (mean_a, mean_b) = (mean(&a), mean(&b));
    (0..n).map(|k| mean_a[k] * guide[k] + mean_b[k]).collect() // q_i
}
```

Dividing each sum by the number of pixels inside the image keeps a constant input constant; the paper states no border rule, and the kernel is not symmetric near the border under this one. The sums are 64-bit and the variance is clamped at zero, because it is a difference of two nearby means. In a self-guided run with single-precision integral images on a smooth 1-megapixel image in $[0, 1]$, with $r = 8$ and $\epsilon = 10^{-6}$, the variance fell to $-0.002$ and the output error reached 0.01.

# Remarks

- **Cost.** $O(N)$ for $N$ pixels, whatever the radius, and exact for any intensity range. The paper counts 4 mean filters for a self-guided gray image, 6 for a separate gray guide and 17 for a colour guide with a gray input.
- **Parameters.** $\epsilon$ is in squared units of the guide: a value chosen for $[0, 1]$ is multiplied by $255^2$ for a 0 to 255 guide. The paper uses $r = 16$, $\epsilon = 0.1^2$ and a detail boost of 5 for enhancement, $r = 60$, $\epsilon = 10^{-6}$ for feathering and $r = 20$, $\epsilon = 10^{-3}$ for haze removal. The paper states the range $[0, 1]$ only for its Fig. 2. The paper relates $r$ and $\epsilon$ empirically to a bilateral filter $\exp(-t^2/\sigma^2)$ with $\sigma_s = r$ and $\sigma_r^2 = \epsilon$; on the [bilateral filter](/atlas/bilateral-filter) page, which writes $\exp(-t^2/(2\sigma^2))$, these are $\sigma_d = r/\sqrt2$ and $\sigma_r = \sqrt{\epsilon/2}$.
- **Edges.** Self-guided, every window that contains a strong edge has $a_k$ near 1, so noise next to the edge is kept. Per window $a_k < 1$, so the filter avoids gradient reversal per window, and approximately after averaging.
- **Limits.** Halos appear near some edges when strong texture has to be smoothed, a limit shared with other local filters. The kernel can be negative: with $r = 3$, $\epsilon = 10^{-3}$ and a one-dimensional guide that is zero except for $+1$ and $-1$ two samples apart, the weight between those two is about $-0.25$. The square window makes the kernel slightly biased to the image axes; Gaussian window weights are the paper's remedy. The paper reports no denoising error against ground truth.
- **Guides.** A colour guide keeps edges that are not distinguishable in gray. Because $q = aI + b$ locally, structure of the guide appears in the output even where the input is smooth, which is used to refine mattes and haze transmission maps. For joint upsampling, $a$ and $b$ are computed at the coarse scale, upsampled bilinearly and applied to the fine-scale guide.
- **Comparison with the bilateral filter.** See [When to choose the bilateral filter over the guided filter](/atlas/bilateral-filter#when-to-choose-the-bilateral-filter-over-the-guided-filter).

# References

1. K. He, J. Sun, X. Tang. *Guided Image Filtering.* IEEE TPAMI, 2013. DOI: [10.1109/TPAMI.2012.213](https://doi.org/10.1109/TPAMI.2012.213)
2. C. Tomasi, R. Manduchi. *Bilateral Filtering for Gray and Color Images.* IEEE ICCV, 1998. DOI: [10.1109/ICCV.1998.710815](https://doi.org/10.1109/ICCV.1998.710815)
