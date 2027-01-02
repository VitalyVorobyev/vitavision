---
title: "Marr–Hildreth Edge Detector"
date: 2027-01-02
summary: "Edge contours as the zero-crossings of the Laplacian of a Gaussian-smoothed image, computed at one or several scales."
tags: ["classical", "multi-scale"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [convolution, image-gradient, scale-space]
failureModes: []
relations:
  - type: compared_with
    target: canny-edge-detector
    confidence: high
    caution: "The comparison is Canny's and analytical; neither paper reports a measured one."
sources:
  primary: marr1980-edge-detection
  references:
    - canny1986-edge
  notes: |
    Marr and Hildreth 1980. 2-D Gaussian normalised to unit integral, lap G
    (p. 194) with negative centre, w = 2 sigma as the width of the 1-D
    projection (p. 208), Theorems 1 and 2 (pp. 214-215), DoG limit and ratio
    1.6 (App. B), spatial coincidence across channels (p. 202). The paper
    gives no grid rule, mask size, threshold or border handling.
    Comparison from Canny 1986, Sections V to VII.
---

# Goal

Locate intensity changes in a greyscale image $I(x,y)$ at a chosen spatial scale. The output is the set of zero-crossings of $\nabla^2 (G_\sigma * I)$, where $G_\sigma$ is an isotropic Gaussian. One linear, rotationally symmetric filter per scale gives the contours, without a prior estimate of edge orientation. Crossings from several scales can be combined into a symbolic description of edges, bars, blobs and terminations.

# Algorithm

Let $I(x,y)$ denote the greyscale image.
Let $\sigma$ denote the standard deviation of the Gaussian, in pixels.
Let $r^2 = x^2 + y^2$.
Let $*$ denote 2-D convolution.

:::definition[Gaussian]
The smoothing filter, normalised to unit integral:

$$
G_\sigma(r) = \frac{1}{2\pi\sigma^2}\exp\!\left(-\frac{r^2}{2\sigma^2}\right).
$$
:::

:::definition[Laplacian of Gaussian]
The single filter applied at each scale:

$$
\nabla^2 G_\sigma(r) = -\frac{1}{\pi\sigma^4}\left[1 - \frac{r^2}{2\sigma^2}\right]\exp\!\left(-\frac{r^2}{2\sigma^2}\right).
$$
:::

:::definition[Response]
The filtered image whose sign changes mark the contours:

$$
R_\sigma = \nabla^2 G_\sigma * I = \nabla^2 (G_\sigma * I).
$$
:::

With this sign the filter is negative at its centre. $R_\sigma$ is positive on the dark side of an edge and negative on the bright side. The opposite sign gives the same crossing positions.

:::definition[Filter width]
The width of the central lobe of the 1-D projection $\int \nabla^2 G_\sigma\,dy = G_\sigma''(x)$:

$$
w = 2\sigma.
$$
:::

In 2-D the central disc of $\nabla^2 G_\sigma$ has radius $\sqrt2\,\sigma$, so its diameter is $2\sqrt2\,\sigma$.

## When the Laplacian is justified

An edge is a peak of the first directional derivative, that is, a zero-crossing of the second. Two results connect the Laplacian to the derivative taken across the edge. Both concern an open straight segment $l$ on the line $x = 0$, and a function $f = G_\sigma * I$ that is twice continuously differentiable.

:::theorem[Direction]
Let $l$ contain the origin, $\partial^2 f/\partial x^2 = 0$ on $l$, and $\partial f/\partial y$ be constant in a neighbourhood of $l$. Then the second directional derivative crosses zero most steeply in the direction perpendicular to $l$. The strict inequality also needs $\partial^3 f/\partial x^3 \neq 0$ at the origin.
:::

:::theorem[Laplacian]
If $f(0,y)$ is constant or linear on $l$, then $\nabla^2 f = 0$ on $l$ if and only if $\partial^2 f/\partial x^2 = 0$ on $l$.
:::

The paper calls the hypothesis of the first theorem the condition of linear variation: intensity near and parallel to the line of zero-crossings should locally be linear. The second theorem needs less: linearity along the line, not near it. Where intensity varies strongly non-linearly along the edge, the crossing of $\nabla^2$ is displaced to one side.

## Difference of Gaussians

In the limit of nearly equal widths, the filter is a difference of Gaussians, narrow minus wide:

$$
G_\sigma - G_{\sigma+\delta\sigma} \approx -\sigma\,\delta\sigma\,\nabla^2 G_\sigma.
$$

The paper derives the limit in one dimension. In two dimensions it follows from $\partial G_\sigma/\partial\sigma = \sigma\,\nabla^2 G_\sigma$. The paper takes a ratio of about $1.6$ between the two standard deviations as an engineering compromise between bandwidth and sensitivity. At that ratio the half-sensitivity bandwidth is $1.8$ octaves.

## Procedure

:::algorithm[Marr–Hildreth edge detection]
::input[Greyscale image $I$; a set of scales $\sigma_1 < \dots < \sigma_n$.]
::output[Zero-crossing segments per scale, and a combined description of intensity changes.]

1. Compute $R_{\sigma_k}$ for every scale.
2. Locate the zero-crossings of each response.
3. Cut them into short straight segments, and give each segment the slope of the response perpendicular to it as its amplitude.
4. Attribute to one physical cause the segments with the same position and orientation in at least two adjacent, reasonably separated scales.
5. Describe the result as edges, bars and blobs with position, orientation, contrast, length and width, and as terminations with position and orientation.
:::

## Implementation conventions

The paper defines no discrete version of steps 1 and 2. The following choices are implementation conventions.

- **Grid rule.** A crossing lies between two 4-neighbours whose responses differ in sign. Its position follows from linear interpolation. A test for exact zeros fails, because flat regions give zeros and most edges fall between pixels.
- **Strength threshold.** A crossing is kept if the response changes by more than $\tau$ over the pixel step. The paper has no threshold. A threshold can open the contours. At a straight step of height $A$ the continuous model gives a slope of $A/(\sigma^3\sqrt{2\pi})$.
- **Mask.** The half-size is at least $4\sigma$, and the sampled mask is shifted to zero sum.
- **Separability.** $\nabla^2 G_\sigma * I = G_\sigma''(x)\,G_\sigma(y) * I + G_\sigma(x)\,G_\sigma''(y) * I$, with normalised 1-D Gaussians.
- **Border.** The code below replicates the border pixels.

# Implementation

Single-scale response and zero-crossings in Rust:

```rust
/// Zero-crossings (x, y) of lap(G * I) for a row-major w * h image.
pub fn zero_crossings(img: &[f32], w: usize, h: usize, sigma: f32, min_slope: f32) -> Vec<(f32, f32)> {
    assert!(img.len() == w * h && sigma > 0.0 && min_slope > 0.0);
    let (m, s2) = ((4.0 * sigma).ceil() as isize, sigma * sigma); // mask half-size m
    let mut g: Vec<f32> = (-m..=m).map(|i| (-((i * i) as f32) / (2.0 * s2)).exp()).collect();
    let sum: f32 = g.iter().sum();
    g.iter_mut().for_each(|v| *v /= sum);
    let mut g2: Vec<f32> = (-m..=m).zip(&g).map(|(i, v)| ((i * i) as f32 / s2 - 1.0) / s2 * v).collect();
    let mean = g2.iter().sum::<f32>() / g2.len() as f32;
    g2.iter_mut().for_each(|v| *v -= mean); // zero sum

    // 1-D convolution with step (dx, dy); the border is replicated.
    let conv = |src: &[f32], k: &[f32], dx: isize, dy: isize| -> Vec<f32> {
        let at = |p: usize, i: isize| {
            let x = ((p % w) as isize + i * dx).clamp(0, w as isize - 1);
            let y = ((p / w) as isize + i * dy).clamp(0, h as isize - 1);
            src[y as usize * w + x as usize]
        };
        (0..src.len()).map(|p| (-m..=m).zip(k).map(|(i, c)| c * at(p, i)).sum()).collect()
    };
    // r = G''(x) G(y) * I + G(x) G''(y) * I
    let rx = conv(&conv(img, &g2, 1, 0), &g, 0, 1);
    let ry = conv(&conv(img, &g, 1, 0), &g2, 0, 1);
    let r: Vec<f32> = rx.iter().zip(&ry).map(|(a, b)| a + b).collect();

    let mut out = Vec::new();
    for p in 0..r.len() {
        let (x, y) = (p % w, p / w);
        for (inside, q, dx, dy) in [(x + 1 < w, p + 1, 1.0, 0.0), (y + 1 < h, p + w, 0.0, 1.0)] {
            if inside && (r[p] < 0.0) != (r[q] < 0.0) && (r[p] - r[q]).abs() > min_slope {
                let t = r[p] / (r[p] - r[q]); // linear interpolation
                out.push((x as f32 + t * dx, y as f32 + t * dy));
            }
        }
    }
    out
}
```

`min_slope` must be above zero. Where the mask ends, about $4\sigma$ from an edge, the response drops from a small value to rounding noise of either sign. Without a threshold this drop gives false crossings in flat areas. For a step of height $A$ it is at most about $0.5\,\%$ of $A/(\sigma^3\sqrt{2\pi})$. One tenth of that slope for the weakest step to keep is a safe value, if the strongest step is less than $20$ times higher.

# Remarks

- **Cost.** The separable form takes $O(N\sigma)$ time per scale for $N$ pixels.
- **Curved edges.** $\nabla^2 f = f_{nn} + \kappa f_n$, with $n$ along the gradient and $\kappa = \nabla\cdot\mathbf{n}$ the signed curvature of the level line. For a disc of radius $R \gg \sigma$, the gradient maximum lies about $\sigma^2/(2R)$ inside the boundary. The term $\kappa f_n$ moves the zero a further $\sigma^2/R$ outwards, to about $\sigma^2/(2R)$ outside.
- **Corners.** At the corner of a uniform quadrant the contour passes through the vertex. Beside it, the contour bulges outwards by up to about $0.30\,\sigma$.
- **Gradient minima.** A second derivative also vanishes at minima of the gradient. Two equal steps of the same sign, more than $2\sigma$ apart, give a third crossing between them. Unequal steps need a larger distance.
- **Close edges.** The two crossings of a bar narrower than about $w$ are reported too far apart.
- **Noise.** The second derivative along a straight edge adds noise and no signal. For white noise the output standard deviation is $\sqrt{8/3} \approx 1.63$ times that of the across-edge second derivative alone (continuous model).

## When to choose Marr–Hildreth over Canny

The [Canny detector](/atlas/canny-edge-detector) keeps maxima of the smoothed gradient magnitude along the gradient direction and links them by hysteresis thresholding. The table gives Canny's comparison, which is analytical. Neither paper reports a measured comparison.

| Aspect | Marr–Hildreth | Canny |
|---|---|---|
| 1-D step edge | zero-crossing of the second derivative | maximum of the first derivative; almost identical to Marr–Hildreth |
| 2-D operator | Laplacian: second derivatives across and along the edge | directional derivative across the edge |
| Noise | the along-edge term adds noise without helping detection or localisation | that term is absent; better detection and localisation |
| Edge strength | slope at the crossing; no thresholding in the operator | response amplitude, thresholded from a noise estimate with hysteresis |
| Contours | zero-crossings form closed contours, which do not always match contours in the image | open chains; hysteresis makes breaks less likely |

Both analyses assume a locally straight edge. Neither detector is unbiased on a curved one: the gradient maximum of a smoothed disc also lies off the boundary, on the inner side.

The choices below follow from the two definitions and the table. Neither paper states them as advice.

Choose Marr–Hildreth when:

- closed contours are wanted. Without a strength threshold, the zero-crossings bound regions of one response sign, so they close or end at the image border. A threshold, as in the code above, can open them.
- one linear filter per scale is wanted, with no estimate of edge direction. Marr and Hildreth chose the Laplacian for this reason: one orientation-independent operator replaces several oriented convolutions. Canny's basic detector also smooths with one isotropic Gaussian and takes the direction from the gradient, so it does not need oriented convolutions either.

Choose Canny when noise is significant, or when weak contours have to be rejected by edge strength.

# References

1. D. Marr, E. Hildreth. *Theory of Edge Detection.* Proceedings of the Royal Society of London B, 207(1167):187–217, 1980. DOI: [10.1098/rspb.1980.0020](https://doi.org/10.1098/rspb.1980.0020)
2. J. Canny. *A Computational Approach to Edge Detection.* IEEE TPAMI, 8(6):679–698, 1986. [PDF](https://perso.limsi.fr/vezien/PAPIERS_ACS/canny1986.pdf) (Comparison, Sections V to VII.)
