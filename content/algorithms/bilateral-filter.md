---
title: "Bilateral Filter"
date: 2027-01-02
summary: "Edge-preserving smoothing: each output value is a normalised mean of nearby input values, weighted by spatial closeness and by value similarity."
tags: ["classical"]
domain: image-formation
tasks: [image-denoising]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-denoising, convolution]
failureModes: []
relations:
  - type: compared_with
    target: guided-filter
    confidence: high
    caution: "He et al. compare by visual examples and run time; no error against ground truth."
  - type: compared_with
    target: non-local-means
    confidence: medium
    caution: "Buades et al. measure the Yaroslavsky filter and state that it does not differ from the bilateral filter in practice."
sources:
  primary: tomasi1998-bilateral-filter
  references:
    - he2013-guided-filter
    - buades2005-non-local-means
  notes: |
    Tomasi and Manduchi, ICCV 1998. Eqs. 1-6 (domain, range, bilateral),
    Gaussian case with the factor 1/2 (Sec. 2.1), range filter as a gray
    map (Eq. 7), CIE-Lab for colour (Sec. 5), iteration (Fig. 7). The paper
    reports no error measure and no run time.
---

# Goal

Smooth a gray or multiband image while keeping its edges. Input: an image $f$, a spatial width $\sigma_d$ in pixels and a range width $\sigma_r$ in the units of the image values. Output: an image $h$ of the same size and number of bands. Each output value is a normalised weighted mean of nearby input values. A weight falls with the spatial distance to the centre pixel and with the difference from the centre value. The weights depend on the image, so the filter is nonlinear and is not a convolution. The output is computed in one pass.

# Algorithm

Let $f(x)$ denote the input value at pixel $x$, scalar or vector.
Let $h(x)$ denote the output value.
Let $\Omega(x)$ denote a finite window of pixels around $x$, with half-width $\rho$.
Let $\lVert \cdot \rVert$ denote the Euclidean norm.

:::definition[Closeness weight]
A Gaussian of the spatial distance.

$$
c(\xi, x) = \exp\!\left(-\frac{\lVert \xi - x\rVert^2}{2\sigma_d^2}\right)
$$
:::

:::definition[Similarity weight]
A Gaussian of the distance between two image values.

$$
s\big(f(\xi), f(x)\big) = \exp\!\left(-\frac{\lVert f(\xi) - f(x)\rVert^2}{2\sigma_r^2}\right)
$$
:::

:::definition[Bilateral output]
The weighted mean over the window, normalised by the sum of the weights $k(x)$.

$$
h(x) = \frac{1}{k(x)} \sum_{\xi \in \Omega(x)} f(\xi)\, c(\xi, x)\, s\big(f(\xi), f(x)\big)
$$

$$
k(x) = \sum_{\xi \in \Omega(x)} c(\xi, x)\, s\big(f(\xi), f(x)\big)
$$
:::

A width $\sigma'$ written in the form $\exp(-t^2/\sigma'^2)$, without the factor $\tfrac12$, corresponds to $\sigma = \sigma'/\sqrt2$ on this page.

The paper states the filter with integrals over the whole plane and Gaussians with the factor $\tfrac12$. The finite window, the radius $\rho = \lceil 3\sigma_d \rceil$ and the clipping at the border are implementation conventions. The paper shows a $23 \times 23$ support for $\sigma_d = 5$ and gives no rule.

For a colour image, $s$ is one scalar from the distance of the full colour vector, and the same weights apply to all bands. The paper measures that distance in CIE-Lab.

## Procedure

:::algorithm[Bilateral filter]
::input[Image $f$; widths $\sigma_d$ and $\sigma_r$; window half-width $\rho$.]
::output[Filtered image $h$.]

1. Tabulate the closeness weight for the window offsets.
2. For a gray image with $n$ levels, tabulate the similarity weight with one entry per absolute difference, $n$ entries.
3. For each pixel $x$, take the window $\Omega(x)$ and clip it to the image.
4. Accumulate the weighted values and the weights $k(x)$ over the window, the centre pixel included.
5. Set $h(x)$ to the accumulated value divided by $k(x)$.
:::

The centre pixel has weight 1, so $k(x) \ge 1$ and the division needs no guard.

# Implementation

The filter for an 8-bit gray image in Rust, with a square window clipped at the border:

```rust
/// Bilateral filter of an 8-bit gray image. `radius` is the window half-width.
fn bilateral(
    img: &[u8],
    w: usize,
    h: usize,
    sigma_d: f32,
    sigma_r: f32,
    radius: usize,
) -> Vec<f32> {
    assert!(img.len() == w * h && sigma_d > 0.0 && sigma_r > 0.0);
    let gauss = |t: usize, s: f32| (-((t * t) as f32) / (2.0 * s * s)).exp();
    // c is a product of one factor per axis.
    let close: Vec<f32> = (0..=radius).map(|t| gauss(t, sigma_d)).collect();
    // s depends on |f(xi) - f(x)| only: one entry per absolute difference.
    let similar: Vec<f32> = (0..256).map(|t| gauss(t, sigma_r)).collect();
    let mut out = vec![0.0; w * h];
    for y in 0..h {
        for x in 0..w {
            let centre = img[y * w + x];
            let (mut sum, mut k) = (0.0f32, 0.0f32);
            // The window is clipped at the border; k normalises what is left.
            for v in y.saturating_sub(radius)..(y + radius + 1).min(h) {
                for u in x.saturating_sub(radius)..(x + radius + 1).min(w) {
                    let f = img[v * w + u];
                    let c = close[u.abs_diff(x)] * close[v.abs_diff(y)];
                    let weight = c * similar[f.abs_diff(centre) as usize];
                    sum += weight * f32::from(f);
                    k += weight;
                }
            }
            out[y * w + x] = sum / k; // k >= 1: the centre has weight 1
        }
    }
    out
}
```

For an image with holes, such as a depth map, an implementation convention is to leave invalid pixels out of both sums.

# Remarks

- **Cost.** Direct evaluation takes time proportional to the window area at every pixel. The paper states that the filter is twice as expensive as a nonseparable domain filter of the same size; it gives no timing, image size or hardware.
- **Range width against edge height.** $\sigma_r$ must stay well below the height of the edge to be kept. In a run on a noise-free step from 0 to 100 with $\sigma_d = 5$, $\sigma_r = 50$ and a $23 \times 23$ window, the two columns at the step became 10.3 and 89.7. With $\sigma_r = 25$ and Gaussian noise of standard deviation 10, their means stayed within one gray level of 0 and 100.
- **Large widths.** Without the closeness weight the filter is a gray map computed from the histogram, and it narrows a bell-shaped histogram. The paper reports no error measure. It observes by eye, on a cat image with values 1 to 254, that $\sigma_r = 100$ or 300 with a small $\sigma_d$ acts like a Gaussian blur, and that $\sigma_d = 10$ with $\sigma_r = 100$ gives a crisper but hazier result than $\sigma_d = 3$.
- **Impulse noise.** A value far from all its neighbours, relative to $\sigma_r$, gets weights near zero for all of them and passes almost unchanged. In a run with $\sigma_d = 5$ and $\sigma_r = 25$, an isolated 255 among values near 100 stayed 255.
- **Colour.** In the paper's visual example, filtering the bands one by one sharpens a pink band at a colour edge but does not shrink it, and the joint distance in CIE-Lab shrinks it considerably. The output is a weighted mean and can be a colour that no input pixel has.
- **Iteration.** The paper shows one and five passes on a colour portrait; five passes flatten colours into a cartoon-like image. It does not state whether later range weights come from the previous output or from the input, so an implementation has to choose and document this.
- **Comparison with diffusion.** See [When to choose Perona–Malik diffusion over the bilateral filter](/atlas/perona-malik-diffusion#when-to-choose-peronamalik-diffusion-over-the-bilateral-filter).

## When to choose the bilateral filter over the guided filter

The [guided filter](/atlas/guided-filter) fits a linear model of a guide image in every window and averages the coefficients. He et al. compare the two filters by visual examples and run time, without an error against ground truth. In the self-guided case the guide is the input itself.

| | Bilateral | Guided |
|---|---|---|
| Cost per pixel, direct exact evaluation | grows with the window area | independent of the radius |
| Kernel weights | nonnegative | can be negative |
| Noise next to a strong edge | smoothed in the run below | largely kept when self-guided |
| Detail layer at a soft edge | gradient can reverse | self-guided: no reversal per window, approximately so after averaging |
| Halos near some edges | yes | yes |

The first run, made for this page, uses a step of height 1 with Gaussian noise of standard deviation 0.1. The guided filter has $r = 5$ and $\epsilon = 0.2^2$. The bilateral filter has $\sigma_d = 3.54$, $\sigma_r = 0.141$ and a $23 \times 23$ window, which matches those settings by the correspondence of He et al.

| Measured value | Bilateral | Guided |
|---|---|---|
| Means of the two columns at the step (clean values 0 and 1) | 0.00 and 1.00 | 0.09 and 0.91 |
| Noise standard deviation in the eight columns at the step | 0.037 | 0.069 |
| Noise standard deviation away from the step | 0.036 | 0.021 |

The noise kept at the edge belongs to the self-guided case: with a noise-free step as the guide and $\epsilon = 0.1^2$, the guided filter left a noise standard deviation of 0.009 in the same eight columns.

The second run is one-dimensional, on a ramp of height 1 over 20 samples, with detail enhancement $q + 5(p - q)$ of input $p$ and smoothed signal $q$. It shows two artefacts that He et al. keep apart. Gradient reversal comes from unwanted sharpening of an edge: where $q$ is steeper than $p$, the detail $p - q$ falls while $p$ rises. A halo comes from unwanted smoothing of an edge: here the enhanced signal overshoots the input range, 0 to 1, at the two ends of the ramp. The rows form two pairs with matched settings.

| Filter | Ramp steps where $q$ is steeper than $p$ | Enhanced signal on the ramp | Range of the enhanced signal |
|---|---|---|---|
| Bilateral, $\sigma_d = 21.2$, $\sigma_r = 0.106$ | 14 of 20, up to 1.64 times | falls in two sections | $-0.03$ to $1.03$ |
| Guided, $r = 30$, $\epsilon = 0.15^2$ | none | rises | $-0.20$ to $1.20$ |
| Bilateral, $\sigma_d = 5.66$, $\sigma_r = 0.0707$ | 16 of 20, up to 1.32 times | falls in two sections | $-0.04$ to $1.04$ |
| Guided, $r = 8$, $\epsilon = 0.1^2$ | 10 of 20, up to 1.05 times | rises | $-0.13$ to $1.13$ |

In this run the bilateral filter reverses the gradient and overshoots little. The guided filter keeps the direction of the gradient in the enhanced signal, and its overshoot is three to seven times as large.

Choose the bilateral filter when:

- the values at a strong edge and the noise right next to it matter more than the noise in flat areas;
- the weights must be nonnegative, so that every output stays within the range of the values in its window;
- a boosted detail layer must not overshoot much at the ends of a soft edge, and a reversed gradient on the edge is acceptable.

Choose the guided filter when:

- the radius is large and an exact result is required. Bilateral filters with a cost independent of the radius exist, but the gray-scale ones that He et al. compare sample the range. In their high-dynamic-range example, such a filter with 32 range bins shows quantisation artefacts;
- a detail layer is boosted and the gradient on an edge must keep its direction. He et al. argue that the bilateral filter reverses the detail gradient at edge pixels with few similar neighbours, and that tuning cannot safely avoid this. Halos remain possible;
- structure has to be carried from a guide into a rough map. In the feathering example of He et al., on one image judged by eye ($r = 60$, $\epsilon = 0.01^2$, bilateral widths matched to these), the guided filter recovers hair from a coarse mask, and they note that a joint bilateral filter may lose such thin structures.

## When to choose the bilateral filter over non-local means

[Non-local means](/atlas/non-local-means) weights a pixel by the similarity of the patches around two pixels, not by single values, and has no spatial weight inside its search window. With $1 \times 1$ patches its 2005 formula is the Yaroslavsky filter, not the bilateral filter. Buades et al. measure the Yaroslavsky filter and state that it does not differ from the bilateral filter in practice. Their Table 1 gives mean square errors of 129 and 381 for it against 68 and 292 for non-local means on Lena and Baboon. The paper does not state the noise levels of the table or the parameters of the Yaroslavsky filter.

Choose the bilateral filter when:

- a cost proportional to the window area is wanted, without a further factor for the patch area;
- spatial reach and value difference need separate widths, $\sigma_d$ and $\sigma_r$.

Choose non-local means when white noise of known level $\sigma$ has to be removed and the image holds many similar patches, as in textures and periodic patterns. Buades et al. argue that comparing patches is more robust than comparing two noisy values.

# References

1. C. Tomasi, R. Manduchi. *Bilateral Filtering for Gray and Color Images.* IEEE ICCV, 1998. DOI: [10.1109/ICCV.1998.710815](https://doi.org/10.1109/ICCV.1998.710815)
2. K. He, J. Sun, X. Tang. *Guided Image Filtering.* IEEE TPAMI, 2013. DOI: [10.1109/TPAMI.2012.213](https://doi.org/10.1109/TPAMI.2012.213) (Comparison; also records that the bilateral filter was proposed independently by several authors.)
3. A. Buades, B. Coll, J.-M. Morel. *A Non-Local Algorithm for Image Denoising.* IEEE CVPR, 2005. DOI: [10.1109/CVPR.2005.38](https://doi.org/10.1109/CVPR.2005.38) (Places the Yaroslavsky neighbourhood filter of 1985 before this filter.)
