---
title: "Fast Normalized Cross-Correlation"
date: 2026-12-13
summary: "Locates a rigid template in a search window by maximising the normalised correlation coefficient, evaluating the numerator by an FFT correlation with the zero-mean template and the per-position denominator from running-sum tables of the image and its square."
tags: ["classical"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
editorAlgorithmId: template-match
prerequisites: [convolution, integral-image]
failureModes: []
relations:
  - type: compared_with
    target: shape-based-matching
    confidence: medium
    caution: "Argument in the introduction of the shape-matching paper; no head-to-head experiment."
sources:
  primary: lewis1995-fast-ncc
  references: [crow1984-summed-area, lucas1981-lucas-kanade, shi-tomasi1994-features, steger2001-similarity]
  notes: |
    Edition: the cited document is the author's expanded version of the Vision Interface 1995
    conference paper "Fast Template Matching" (pp. 120-123); the expansion is titled
    "Fast Normalized Cross-Correlation". Locators are to the expansion's sections and equations.
    Correlation coefficient (Eq. 2); numerator as FFT correlation with the zero-mean template
    (Eqs. 3-4); running sums s, s2 and the four-corner energy e_f (Sec. 5); operation counts
    (Secs. 4, 5); timings (Sec. 6, Tables 1-2).
---

# Goal

Given an image $f$, a rigid template (feature) $t$ of size $N \times N$ and a search window of size $M \times M$, compute the correlation-coefficient surface $\gamma(u,v)$ over template positions $(u,v)$ inside the window; its maximum locates the match. The method targets translation-only feature tracking in film and video, where the same template is matched over large search windows. The contribution is computational: the normalised correlation of Eq. (2) is obtained with a transform-domain numerator and a denominator built from running-sum tables, so that the cost no longer scales as the direct $N^2 (M-N+1)^2$ per quantity.

# Algorithm

Let $f(x,y)$ denote the image and $t(x,y)$ the template. Let $\bar t$ denote the template mean and $\bar f_{u,v}$ the mean of $f$ over the region under the template placed at $(u,v)$. Sums run over $x,y$ in that region.

:::definition[Cross-correlation and why it is not enough]
The squared Euclidean distance between image and template at offset $(u,v)$ is

$$
d^2_{f,t}(u,v) = \sum_{x,y} \bigl[ f(x,y) - t(x-u,y-v) \bigr]^2
= \sum_{x,y} \bigl[ f^2(x,y) - 2 f(x,y)\, t(x-u,y-v) + t^2(x-u,y-v) \bigr].
$$

The $t^2$ term is constant. If the $f^2$ term is approximately constant, similarity is measured by the cross-correlation (Eq. 1)

$$
c(u,v) = \sum_{x,y} f(x,y)\, t(x-u,y-v).
$$

The approximation can fail, and the paper lists three disadvantages of Eq. (1): it is not robust to a varying image energy $\sum f^2$ under the template, its range depends on the feature size, and it is not invariant to a change of amplitude.
:::

:::definition[Normalised cross-correlation (Eq. 2)]
The correlation coefficient removes the mean of each window and divides by the product of the two zero-mean vector norms, so the image and feature vectors both have unit length:

$$
\gamma(u,v) =
\frac{\sum_{x,y} \bigl[f(x,y) - \bar f_{u,v}\bigr]\bigl[t(x-u,y-v) - \bar t\bigr]}
{\Bigl\{ \sum_{x,y} \bigl[f(x,y) - \bar f_{u,v}\bigr]^2 \;\sum_{x,y} \bigl[t(x-u,y-v) - \bar t\bigr]^2 \Bigr\}^{1/2}}.
$$

The window is the template-sized region of the image under the template at $(u,v)$; $\bar f_{u,v}$ is recomputed for every position. The paper calls Eq. (2) "normalized cross-correlation".
:::

:::definition[Why the normalised form has no direct transform expression]
Correlation of $f$ with $t$ is a convolution with the reversed template and has a simple transform-domain form. The denominator of Eq. (2) depends on the position $(u,v)$ through $\bar f_{u,v}$ and the windowed energy, and the position-dependent normalisation has no correspondingly simple and efficient frequency-domain expression. For this reason normalised correlation had been computed in the spatial domain. The method splits Eq. (2): the numerator is handled by the transform, the denominator by running sums.
:::

:::definition[Numerator by transform-domain correlation (Eqs. 3-4)]
Write $f' = f - \bar f_{u,v}$ and $t' = t - \bar t$. The numerator is

$$
\gamma_\text{num}(u,v) = \sum_{x,y} f'(x,y)\, t'(x-u,y-v) \quad (3),
$$

computed as

$$
\mathcal{F}^{-1}\bigl\{ \mathcal{F}(f')\, \mathcal{F}^{*}(t') \bigr\} \quad (4),
$$

where the complex conjugate reverses the feature. Both arrays are zero-extended to a common power-of-two size. The local mean in $f'$ need not be formed: expanding,

$$
\gamma_\text{num}(u,v) = \sum_{x,y} f(x,y)\, t'(x-u,y-v) \;-\; \bar f_{u,v} \sum_{x,y} t'(x-u,y-v),
$$

and the second term vanishes because $t'$ has zero sum. The FFT of the raw image therefore evaluates the numerator. The template norm $\{\sum [t-\bar t]^2\}^{1/2}$ is computed once (about $3N^2$ operations) and the template can be pre-normalised to unit length.
:::

:::definition[Denominator from running-sum tables]
The remaining position-dependent term is $\sum [f - \bar f_{u,v}]^2$. Two tables are built over the search window by the recurrences

$$
s(u,v) = f(u,v) + s(u-1,v) + s(u,v-1) - s(u-1,v-1),
$$

$$
s_2(u,v) = f^2(u,v) + s_2(u-1,v) + s_2(u,v-1) - s_2(u-1,v-1),
$$

with $s(u,v) = s_2(u,v) = 0$ when $u < 0$ or $v < 0$. The image energy under the template placed at $(u,v)$ is then a four-corner evaluation (four lookups):

$$
e_f(u,v) = s_2(u+N-1,\, v+N-1) - s_2(u-1,\, v+N-1) - s_2(u+N-1,\, v-1) + s_2(u-1,\, v-1).
$$

The image sum under the template is obtained the same way from $s$. The paper writes out only the $s_2$ case. Combining the two sums gives the windowed variance term of Eq. (2) by $\sum [f-\bar f]^2 = e_f - (\sum f)^2 / N^2$ (the expansion of the square; derived here, not written in the paper).
:::

## Procedure

:::algorithm[Fast normalised cross-correlation]
::input[Image $f$ over the search window ($M \times M$); template $t$ ($N \times N$).]
::output[Correlation-coefficient surface $\gamma(u,v)$; the match is its maximum.]

1. Subtract the template mean to form $t'$ and compute $\{\sum t'^2\}^{1/2}$ once.
2. Zero-extend $f$ and $t'$ to a common power-of-two size and evaluate $\gamma_\text{num}$ with Eq. (4), using the raw $f$ in place of $f'$.
3. Build $s$ and $s_2$ over the window with the recurrences above, using integer arithmetic.
4. For each $(u,v)$, form $\sum f$ and $e_f(u,v)$ from four lookups each, and the denominator of Eq. (2) from them and the template norm.
5. Divide to obtain $\gamma(u,v)$ and take its maximum.
:::

# Implementation

The running-sum tables and the image energy under a window. Tables are padded with a leading zero row and column so the $-1$ indices of the recurrence need no special case, and use integer accumulation (the tables are marginally stable, see Remarks).

```rust
/// Running-sum tables of an 8-bit image and of its square.
/// Table entry (x, y) holds the sum over the rectangle [0, x) x [0, y).
struct RunningSums {
    stride: usize,
    s: Vec<u64>,
    s2: Vec<u64>,
}

impl RunningSums {
    fn new(f: &[u8], width: usize, height: usize) -> Self {
        let stride = width + 1;
        let mut s = vec![0u64; stride * (height + 1)];
        let mut s2 = vec![0u64; stride * (height + 1)];
        for y in 0..height {
            for x in 0..width {
                let v = f[y * width + x] as u64;
                let i = (y + 1) * stride + (x + 1);
                // s(u,v) = f + s(u-1,v) + s(u,v-1) - s(u-1,v-1)
                s[i] = v + s[i - 1] + s[i - stride] - s[i - stride - 1];
                s2[i] = v * v + s2[i - 1] + s2[i - stride] - s2[i - stride - 1];
            }
        }
        Self { stride, s, s2 }
    }

    /// Four-corner sum of a table over the n x n window with top-left (u, v).
    fn window(t: &[u64], stride: usize, u: usize, v: usize, n: usize) -> u64 {
        t[(v + n) * stride + (u + n)] + t[v * stride + u]
            - t[v * stride + (u + n)] - t[(v + n) * stride + u]
    }

    /// (sum f, sum f^2) under the template at (u, v); e_f is the second value.
    fn sums(&self, u: usize, v: usize, n: usize) -> (u64, u64) {
        (
            Self::window(&self.s, self.stride, u, v, n),
            Self::window(&self.s2, self.stride, u, v, n),
        )
    }

    /// sum [f - mean]^2 under the window: the image factor of the denominator.
    fn centred_energy(&self, u: usize, v: usize, n: usize) -> f64 {
        let (sum, e_f) = self.sums(u, v, n);
        e_f as f64 - (sum as f64).powi(2) / (n * n) as f64
    }
}
```

# Remarks

- Operation counts, with $M^2$ the search window and $N^2$ the feature. Direct evaluation of Eq. (3) takes about $N^2 (M-N+1)^2$ additions and as many multiplications. The FFT version takes $12\, M^2 \log_2 M$ real multiplications and $18\, M^2 \log_2 M$ real additions or subtractions. Computing the per-position mean and energy directly costs almost $3 N^2 (M-N+1)^2$ operations, more than the direct numerator, and it may considerably outweigh the transform numerator when the transform method is applicable, which is why the tables are needed. Building $s$ and $s_2$ costs about $3 M^2$ operations, less than the numerator by Eq. (4) and considerably less than the direct denominator. The tables can be fused with a row-scan search so they need not be stored.
- When the transform wins: its relative efficiency grows as $N$ approaches $M$ and for larger $M$ and $N$. When it loses: if $M$ is much larger than $N$ the direct method, about $N^2 M^2$ multiplications and additions, is faster than the transform method. The paper's Fig. 1 shows measured relative performance against window size and feature-to-window ratio, rising above a factor of 10 at large windows; the paper notes that a higher-resolution plot would show an additional ripple tied to the bounding power of two.
- Measured times, on the paper's hardware. Table 1 (100 MHz R4000, same features and windows, including a $16^2$ sub-pixel search computed with the direct Eq. (2) in both): $168 \times 86$ windows, 896 frames, 15 hours direct against 1.7 hours fast; $115 \times 200$ and $150 \times 150$ windows, 490 frames, 14.3 hours against 57 minutes. Table 2 compares against a commercial compositing system, not against spatial-domain NCC: on a short sequence (200 MHz R4400) with a $40^2$ feature and $110^2$ window the commercial system took 1 min 40 s, the fast method 16 s with sub-pixel factor 1 and 21 s with factor 8 (no commercial-system time for the sub-pixel run: the paper notes sub-pixel search appears to be available only in the vendor's more expensive system).
- Numerics: the recurrences for $s$ and $s_2$ are marginally stable (the one-dimensional transfer function $1/(1 - z^{-1})$ has a pole at $z=1$), so the computation should use large integer rather than floating-point arithmetic.
- Template tracking limits stated by the paper: NCC is not invariant to scale, rotation or perspective change, and the template model is a pure translation between frames; the paper suggests using NCC as a component of a more sophisticated (possibly multi-resolution) scheme that may address scale and rotation invariance and feature updating. Within the search window, NCC tracks a feature that moves by a significant fraction of its own size. Small features in blurred or noisy imagery do not match usefully; the paper's practical sizes are features of $20^2$ and larger in search windows of $50^2$ and larger.
- Alternatives the paper discusses: SSDA, which does not guarantee finding the maximum of the correlation surface; gradient descent ([Lucas–Kanade](/atlas/lucas-kanade), Shi-Tomasi), which is inherently serial whereas NCC permits parallel implementation; snakes; and coarse-to-fine wavelet schemes. In the frequency domain, high-pass pre-filtering has a problematic cutoff choice, and phase correlation weights all transform components equally. The paper says it does not advocate NCC over the alternatives, and presents it as a reasonable default that makes few requirements on the image sequence and has no parameters to search.
- The paper describes the running-sum technique as independently used in a number of fields and cites a computer-graphics application in Crow's summed-area tables; see the [integral image](/atlas/integral-image) page for the table itself.

## When to choose NCC over shape-based matching

[Shape-based matching](/atlas/shape-based-matching) (Steger 2001) replaces the grey values under the whole template by direction vectors, such as Sobel gradients, at a set of model points. The argument for it is qualitative: normalised cross-correlation is invariant to linear brightness changes but very sensitive to clutter, occlusion and nonlinear contrast changes. Neither paper compares the two experimentally.

| | Normalised cross-correlation | Shape-based matching |
|---|---|---|
| Compared quantity | grey values of the $N \times N$ template | directions at $n$ model points |
| Illumination change tolerated | linear | nonlinear, as all vectors are scaled to unit length; contrast reversal in the variant measures |
| Occlusion and clutter | very sensitive | score roughly equals the visible fraction of the model |
| Pose searched by the paper's method | translation | translation and rotation |

Editorial comparison (deduced from the table): choose normalised cross-correlation when the template only translates, stays unoccluded and changes at most linearly in brightness; it has no parameters to search and compares grey values directly, without a feature extractor. Choose shape-based matching when the object may be rotated, partly hidden, surrounded by clutter or lit differently from the model image.

# References

1. J. P. Lewis. *Fast Normalized Cross-Correlation.* Industrial Light & Magic, 1995; the author's expanded version of "Fast Template Matching", Vision Interface 1995, pp. 120-123. [link](http://scribblethink.org/Work/nvisionInterface/nip.pdf)
2. F. C. Crow. *Summed-Area Tables for Texture Mapping.* SIGGRAPH Computer Graphics, 1984. [link](https://doi.org/10.1145/964965.808600)
3. B. D. Lucas, T. Kanade. *An Iterative Image Registration Technique with an Application to Stereo Vision.* IJCAI, 1981.
4. J. Shi, C. Tomasi. *Good Features to Track.* CVPR, 1994.
5. C. Steger. *Similarity Measures for Occlusion, Clutter, and Illumination Invariant Object Recognition.* Pattern Recognition (DAGM 2001), LNCS 2191, 2001. [link](https://doi.org/10.1007/3-540-45404-7_20)
