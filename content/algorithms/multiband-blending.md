---
title: "Multiband Blending"
date: 2027-01-02
summary: "Join registered images band by band on Laplacian pyramids, weighted by a Gaussian pyramid of a mask, so that every octave gets its own transition width."
tags: ["classical", "multi-scale"]
domain: stitching
tasks: [image-stitching]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-pyramid, image-stitching]
failureModes: []
relations:
  - type: compared_with
    target: poisson-image-editing
    confidence: high
    caution: "Argued from the construction; no experiment in either paper compares them."
  - type: feeds_into
    target: brown-lowe-panorama-stitching
    confidence: high
    caution: "Full-resolution Gaussian bands on the sphere, no pyramid."
sources:
  primary: burt1983-multiresolution-spline
  references:
    - burt1983-laplacian-pyramid
    - perez2003-poisson-image-editing
    - szeliski2006-stitching-tutorial
  notes: |
    Burt and Adelson, ACM TOG 1983 (the "multiresolution spline").
    Width rule (Sec. 1, Fig. 3), REDUCE and kernel (Sec. 2), Laplacian
    pyramid (Sec. 2.2), reflect-and-invert border (Sec. 2.4), straight
    seam (Sec. 3.1), mask pyramid (Sec. 3.2), abutting images (Sec. 3.3),
    operation count (Sec. 4). EXPAND is written as in the coding paper.
    The zone width per level, the step D / 2^(N+1) and the reach
    2^(N+2) - 4 are derived from the construction.
---

# Goal

Join two images $A$ and $B$, already placed in a common frame, into one image $S$ without a visible seam. Input: $A$, $B$ and a mask $R$ that is 1 where $A$ is wanted and 0 where $B$ is wanted. Output: $S$. The images are split into octave-wide bands, each band is joined with a transition width proportional to its wavelengths, and the joined bands are summed.

# Algorithm

Let $A$ and $B$ denote the two images, of equal size, and $R$ the mask.
Let $N$ denote the coarsest pyramid level; level 0 is the finest.
Let $(i, j)$ denote a node, $i$ counting columns; node $(i,j)$ of level $l$ lies at pixel $(2^l i, 2^l j)$.
Let $g_l$ and $L_l$ denote level $l$ of the Gaussian and Laplacian [pyramids](/atlas/image-pyramid); a superscript $A$, $B$, $R$ or $S$ names the image.
Let $w(m,n)$ denote the $5 \times 5$ generating kernel.

## Transition width

A blend with a single weight profile $H$ across a seam at column $\hat\imath$ reads, in one dimension,

$$
F(i) = H(i - \hat\imath)\, A(i) + \bigl(1 - H(i - \hat\imath)\bigr)\, B(i).
$$

:::definition[Transition width]
The width $T$ of the zone over which $H$ falls from 1 to 0. A $T$ that is small against the image features leaves a blurred step. A $T$ that is large against them superimposes both images, as in a double exposure. As a rough requirement, with $\lambda_{\max}$ and $\lambda_{\min}$ the longest and shortest prominent wavelengths,

$$
\lambda_{\max} \lesssim T \lesssim 2\lambda_{\min}.
$$
:::

One $T$ meets both bounds only if $\lambda_{\max} \le 2\lambda_{\min}$, a band of about one octave. The paper expects that the limits can be exceeded somewhat.

## Pyramids

:::definition[Generating kernel]
Separable, $w(m,n) = \hat w(m)\,\hat w(n)$, with one free parameter $a$.

$$
\hat w(0) = a, \qquad \hat w(\pm 1) = \tfrac14, \qquad \hat w(\pm 2) = \tfrac14 - \tfrac{a}{2}
$$
:::

:::definition[REDUCE]
Smoothing and downsampling by two, with $g_0$ the image.

$$
g_l(i,j) = \sum_{m=-2}^{2}\sum_{n=-2}^{2} w(m,n)\, g_{l-1}(2i+m,\, 2j+n), \qquad 1 \le l \le N
$$
:::

:::definition[EXPAND]
Interpolation to the size of the next finer level, in the form of the companion coding paper [2]. Only terms with integer arguments enter.

$$
\mathrm{EXPAND}(g)(i,j) = 4 \sum_{m=-2}^{2}\sum_{n=-2}^{2} w(m,n)\, g\!\left(\frac{i-m}{2},\, \frac{j-n}{2}\right)
$$
:::

:::definition[Laplacian pyramid]
The band-pass levels, closed by the low-pass top level.

$$
L_l = g_l - \mathrm{EXPAND}(g_{l+1}), \quad 0 \le l < N, \qquad L_N = g_N
$$
:::

## Blending

:::definition[Blended pyramid]
Every node is a weighted average, with the Gaussian pyramid of the mask as the weight.

$$
L^S_l = g^R_l\, L^A_l + (1 - g^R_l)\, L^B_l, \qquad 0 \le l \le N
$$
:::

The result is collapsed from the top, and $S = g^S_0$.

$$
g^S_N = L^S_N, \qquad g^S_l = L^S_l + \mathrm{EXPAND}(g^S_{l+1})
$$

For two fully overlapping square images of side $2^N + 1$ joined along the middle column, the paper also gives a rule without a mask pyramid. Level $N$ is $2 \times 2$ and has no centre column.

$$
L^S_l(i,j) = \begin{cases} L^A_l(i,j) & i < 2^{N-l-1} \\ \tfrac12 \bigl(L^A_l(i,j) + L^B_l(i,j)\bigr) & i = 2^{N-l-1} \\ L^B_l(i,j) & i > 2^{N-l-1} \end{cases}
$$

## Borders and sizes

Before REDUCE and EXPAND, each level is extended by reflection and inversion about the edge sample. The left edge reads as follows, and the other edges likewise.

$$
g(-1,j) = 2g(0,j) - g(1,j), \qquad g(-2,j) = 2g(0,j) - g(2,j)
$$

REDUCE reads both samples and EXPAND only the nearer one. A constant image and a linear ramp then give $L_l = 0$ for $l < N$ up to the border. Mirroring without inversion does this only for the constant. Images that abut without overlap are extrapolated across their common boundary by the same rule, level by level.

The paper takes sides of the form $M 2^N + 1$ for an integer $M$. Other sizes need padding, or an EXPAND that receives the target size; both are implementation conventions.

## Width per level

Take the straight-seam rule on images of side $2^n + 1$, and expand the node weights $1, \tfrac12, 0$ of level $l$ to full resolution by $l$ EXPAND steps. For $0 \le a < \tfrac12$ and $1 \le l \le n-2$, the weight of $A$ lies strictly between 0 and 1 on $2^{l+2} - 3$ pixels of each row. The zone therefore about doubles in width from level to level. This count follows from the construction; the paper does not give it.

The paper states $T$ as 3 sample intervals of level $l$, for weighting functions placed on every node of one half, without the average on the centre line. That construction gives $3 \cdot 2^l - 2$ pixels from the last weight 1 to the first weight 0.

With a mask pyramid the zone is wider, because REDUCE also gives the nodes next to the seam fractional weights. A binary mask is not softened at level 0, so the finest band switches hard.

## Levels and brightness differences

For two constant images all $L_l$ with $l < N$ vanish, and the difference is blended at level $N$ alone.

$$
S = B + (A - B)\, \mathrm{EXPAND}^N\!\bigl(g^R_N\bigr)
$$

- **Straight-seam rule**, side $2^n + 1$, $0 \le a \le \tfrac12$, brightness difference $D$: the largest step between neighbouring pixels is $D / 2^{N+1}$ for $N < n$. For $N = n$ the top level is $2 \times 2$, and the step becomes a linear ramp over the whole width, $D / 2^n$ per pixel.
- **Mask pyramid**, side $2^n + 1$, $N = n$: the top-level weights are the four corner pixels of $R$. If $R$ is 0 at all four, $S = B$ everywhere, and nothing of the difference survives inside the region.
- **Mask pyramid**, smaller $N$: the region keeps the difference where all level-$N$ weights that reach a pixel are 1, and only a part of it elsewhere.

The number of levels therefore decides how much of a brightness difference survives inside an inserted region. The paper does not discuss the choice of $N$.

## Procedure

:::algorithm[Multiband blending]
::input[Registered images $A$, $B$; mask $R$; level count $N$.]
::output[Blended image $S$.]

1. Build the Laplacian pyramids $L^A_l$ and $L^B_l$, $0 \le l \le N$.
2. Build the Gaussian pyramid $g^R_l$ of the mask with REDUCE.
3. Form $L^S_l$ at every node of every level.
4. Collapse $L^S$ from level $N$ to level 0.
5. Repeat steps 1, 3 and 4 for each colour channel.
:::

```mermaid
flowchart TB
    A["Images A and B"] --> LA["Laplacian pyramids"]
    R["Mask R"] --> GR["Gaussian pyramid"]
    LA --> LS["Weighted average<br/>per level"]
    GR --> LS
    LS --> S["Expand and sum"]
```

# Implementation

REDUCE and EXPAND with the border rule, on a row-major image:

```rust
const A: f64 = 0.4; // kernel parameter a

/// A row-major image.
#[derive(Clone)]
struct Img { w: usize, h: usize, v: Vec<f64> }

/// REDUCE (`up = false`) or EXPAND along the rows, returned transposed.
fn pass(g: &Img, up: bool) -> Img {
    let kernel = [0.25 - A / 2.0, 0.25, A, 0.25, 0.25 - A / 2.0];
    let n = if up { 2 * g.w - 1 } else { g.w / 2 + 1 };
    let e = g.w as isize - 1;
    let mut v = vec![0.0; n * g.h];
    for (y, x) in g.v.chunks(g.w).enumerate() {
        // Reflect and invert about the edge sample: g(-k) = 2 g(0) - g(k).
        let at = |k: isize| match k {
            k if k < 0 => 2.0 * x[0] - x[-k as usize],
            k if k > e => 2.0 * x[e as usize] - x[(2 * e - k) as usize],
            k => x[k as usize],
        };
        for i in 0..n as isize {
            let taps = (-2isize..=2).zip(kernel);
            v[i as usize * g.h + y] = if up {
                let even = taps.filter(|(m, _)| (i - m) % 2 == 0);
                even.map(|(m, w)| 2.0 * w * at((i - m) / 2)).sum()
            } else {
                taps.map(|(m, w)| w * at(2 * i + m)).sum()
            };
        }
    }
    Img { w: g.h, h: n, v }
}
```

The blend of two images with a mask, for one channel:

```rust
/// Blend one channel; `r` is 1 where `a` is wanted. Each side is M * 2^levels + 1.
fn multiband_blend(mut a: Img, mut b: Img, mut r: Img, levels: usize) -> Img {
    assert!([&b, &r].iter().all(|g| (g.w, g.h) == (a.w, a.h)));
    assert!([a.w, a.h].iter().all(|&s| s > 1 && (s - 1) % (1 << levels) == 0));
    let reduce = |g: &Img| pass(&pass(g, false), false);
    let expand = |g: &Img| pass(&pass(g, true), true);
    let zip = |x: &Img, y: &Img, f: fn(f64, f64) -> f64| Img {
        v: x.v.iter().zip(&y.v).map(|(&x, &y)| f(x, y)).collect(),
        ..*x
    };
    // LS = GR * LA + (1 - GR) * LB, node by node.
    let mix = |r: &Img, x: &Img, y: &Img| {
        zip(&zip(r, &zip(x, y, |x, y| x - y), |r, d| r * d), y, |d, y| d + y)
    };
    let mut bands = Vec::new();
    for _ in 0..levels {
        let (a1, b1, r1) = (reduce(&a), reduce(&b), reduce(&r));
        let la = zip(&a, &expand(&a1), |g, e| g - e); // LA_l
        let lb = zip(&b, &expand(&b1), |g, e| g - e); // LB_l
        bands.push(mix(&r, &la, &lb)); // LS_l
        (a, b, r) = (a1, b1, r1);
    }
    let top = mix(&r, &a, &b); // LS_N
    bands.iter().rev().fold(top, |s, l| zip(l, &expand(&s), |l, e| l + e))
}
```

The value $a = 0.4$, the level count and the size check are choices of this code. The paper does not say which $a$ its examples use or how to clip the result.

# Remarks

- **Cost.** The paper counts 7 arithmetic operations per image pixel for the full set of low-pass images. That is not the cost of the whole blend. All steps are direct filtering passes.
- **Evidence.** Two $257 \times 257$ synthetic star images differ by a slight shift in position and in mean gray level, and half of each is joined. Judged by eye, a single-width blend leaves a visible blurred edge at $T = 8$ and doubled stars at $T = 64$. The multiband result shows neither. The authors report no visible seam in their examples. The paper gives no error measure, running time or hardware.
- **Kernel parameter.** $a = 3/8$ gives the binomial weights $(1,4,6,4,1)/16$, and $a = 0.4$ a Gaussian-like equivalent filter. The mask weights stay in $[0,1]$ for $0 \le a \le 0.5$ and can leave it for larger $a$.
- **Limits.** The method does no registration and no seam selection. It has no mechanism against ghosting of objects that differ between the images in the coarse bands. Pixels outside the valid area of an image have to be filled by convention.
- **More than two images.** The formulas cover two images. With masks $R^{(k)}$ that sum to 1, $L^S_l = \sum_k g^{R^{(k)}}_l L^{(k)}_l$ is a direct extension, not in the paper; the weights still sum to 1 at every node.

## When to choose multiband blending over Poisson image editing

Both aim to join a region to its surroundings without a visible boundary. Pérez et al. state that multiresolution blending also achieves seamless cloning, the basic instance of [Poisson image editing](/atlas/poisson-image-editing). Szeliski's tutorial presents gradient-domain blending as an alternative to multi-band blending. Neither original paper compares the two by experiment. The tutorial shows one composite of each kind, without a measure. It also reports visual comparisons by Levin et al. in which a gradient-domain method, not the Poisson cloning described here, improved on pyramid blending. The points below therefore rest on the construction.

| | Multiband blending | Poisson image editing |
|---|---|---|
| Role of the images | both enter through the mask, no fixed reference | the destination is fixed outside $\Omega$ |
| Transition | one width per octave | a harmonic correction of the boundary mismatch over all of $\Omega$ |
| Source Laplacian | inserted approximately | inserted exactly |
| Reach of destination pixels | grows with $N$ | through the values on $\partial\Omega$ only, for plain cloning; each of them acts on all of $\Omega$ it encloses |
| Computation | pyramid passes | one sparse linear system per channel |

- **Distant pixels.** Pérez et al. note that the upper levels mix distant source and destination pixels, "which might be undesirable". By construction a pixel of $S$ depends on pixels of $A$ and $B$ at most $2^{N+2} - 4$ rows or columns away, so a small $N$ limits this. In Poisson cloning no destination pixel beyond $\partial\Omega$ enters.
- **Colour.** Poisson cloning spreads the boundary mismatch over the whole region, so the colours of the insert shift. Here the level count sets how much of the insert's brightness survives.
- **Choose multiband blending** to join overlapping views where neither image is the reference, or to avoid solving a linear system. Gradient-domain blending without a fixed destination exists too: the tutorial describes a multi-source extension by Agarwala et al.
- **Choose Poisson image editing** to insert a region into a fixed destination with matching boundary values, or to mix or edit gradients.

# References

1. P. J. Burt, E. H. Adelson. *A Multiresolution Spline With Application to Image Mosaics.* ACM Transactions on Graphics, 2(4):217–236, 1983. DOI: [10.1145/245.247](https://doi.org/10.1145/245.247)
2. P. J. Burt, E. H. Adelson. *The Laplacian Pyramid as a Compact Image Code.* IEEE Transactions on Communications, 31(4):532–540, 1983. DOI: [10.1109/tcom.1983.1095851](https://doi.org/10.1109/tcom.1983.1095851)
3. P. Pérez, M. Gangnet, A. Blake. *Poisson Image Editing.* ACM Transactions on Graphics (SIGGRAPH), pp. 313–318, 2003. DOI: [10.1145/882262.882269](https://doi.org/10.1145/882262.882269)
4. R. Szeliski. *Image Alignment and Stitching: A Tutorial.* Microsoft Research MSR-TR-2004-92, 2006. [pdf](https://people.cs.umass.edu/~elm/Teaching/Docs/Image%20Align%20Szel.pdf)
