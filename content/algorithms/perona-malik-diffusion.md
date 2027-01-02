---
title: "Perona–Malik Diffusion"
date: 2027-01-02
summary: "Smooths a grey image by iterated diffusion whose conductance falls with the local gradient, so that noise and texture are averaged inside regions while strong boundaries stay sharp."
tags: ["classical", "multi-scale"]
domain: image-formation
tasks: [image-denoising]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-denoising, scale-space, image-gradient]
failureModes: []
sources:
  primary: perona1990-anisotropic-diffusion
  references: [canny1986-edge, alcantarilla2012-kaze, tomasi1998-bilateral-filter]
  notes: |
    dI/dt = div(c grad I), c = g(|grad I|) (Eqs. 3-4). Conductances
    exp(-(s/K)^2) and 1/(1+(s/K)^2) (Section V). Four-neighbour explicit
    scheme with 0 <= lambda <= 1/4 (Eqs. 7, 8, 10), adiabatic border,
    discrete maximum principle (Eq. 11). K by hand or the 90 % point of the
    gradient histogram. Flux peaks, isolated-pixel behaviour and the step
    bound checks are derived or tested for this page.
relations:
  - type: feeds_into
    target: kaze
    confidence: high
    caution: "KAZE takes the equation and both conductances, evaluates them on a smoothed gradient and integrates with an implicit splitting scheme."
  - type: compared_with
    target: bilateral-filter
    confidence: medium
    caution: "The 1998 paper contrasts one pass with iterative diffusion in text only, without an experiment."
---

# Goal

Smooth a grey image into a family of images $I(x, y, t)$ of decreasing detail, in which region boundaries stay sharp and in place. The input is the image $I^0$. The output is the image after a chosen number of diffusion steps, from which edges can be taken by thresholding the gradient. The conductance of the diffusion falls where the gradient of the current image is large, so smoothing acts mainly inside regions and little across their boundaries.

# Algorithm

Let $I(x, y, t)$ denote the evolving grey image, with $I(x, y, 0) = I^0(x, y)$.
Let $t$ denote the scale parameter of the evolution.
Let $c$ denote the conduction coefficient and $g$ the conductance function.
Let $K > 0$ denote the contrast parameter, in grey levels per pixel.
Let $\phi(s) = s\,g(s)$ denote the flux.
Let $i$ denote the row index (downwards) and $j$ the column index (to the right), with grid spacing 1.
Let $\lambda$ denote the step of the discrete scheme and $N$ the number of steps.

:::definition[Anisotropic diffusion]
The image diffuses under a coefficient that depends on its own gradient.

$$
\frac{\partial I}{\partial t} = \operatorname{div}\big(c\,\nabla I\big) = c\,\Delta I + \nabla c\cdot\nabla I, \qquad c = g\big(\|\nabla I\|\big).
$$
:::

The function $g$ is nonnegative and decreasing, with $g(0) = 1$. A constant $g$ gives linear diffusion, the Gaussian [scale space](/atlas/scale-space).

:::definition[Conductance functions]
The paper uses two functions of the gradient magnitude $s$.

$$
g_1(s) = \exp\!\big(-(s/K)^2\big), \qquad g_2(s) = \frac{1}{1 + (s/K)^2}.
$$
:::

According to the paper, $g_1$ favours high-contrast edges over low-contrast ones, and $g_2$ favours wide regions over smaller ones.

For a nonnegative, differentiable $c$ and no flux through the border, the solution takes its maxima and minima on the initial image. The paper derives from this that no spurious detail appears at coarser scales. The gradient is not bounded in the same way when $c$ varies in space, so the slope of an edge can increase.

## Edge sharpening

The paper analyses a blurred straight step in one dimension, with $I_x > 0$.

:::definition[Flux form]
The evolution of the intensity and of the slope follows from the derivative of the flux.

$$
I_t = \phi'(I_x)\,I_{xx}, \qquad \partial_t I_x = \phi''(I_x)\,I_{xx}^2 + \phi'(I_x)\,I_{xxx}.
$$
:::

At the inflection point of the step $I_{xx} = 0$ and $I_{xxx} < 0$. The slope there falls where $\phi' > 0$ and rises where $\phi' < 0$. Differentiating the two fluxes gives their thresholds.

| Conductance | Edge sharpens for | Peak flux |
|---|---|---|
| $g_1$ | $s > K/\sqrt{2} \approx 0.707K$ | $0.429K$ |
| $g_2$ | $s > K$ | $0.5K$ |

The same $K$ is therefore not the same threshold for the two functions.

## Discrete scheme

Let $\delta_d$ denote the difference from a pixel to its neighbour in direction $d$.

$$
\begin{aligned}
\delta_N &= I_{i-1,j} - I_{i,j}, & \delta_S &= I_{i+1,j} - I_{i,j}, \\
\delta_E &= I_{i,j+1} - I_{i,j}, & \delta_W &= I_{i,j-1} - I_{i,j}.
\end{aligned}
$$

:::definition[Diffusion step]
All differences and coefficients are taken from the current image $I^t$.

$$
I^{t+1}_{i,j} = I^t_{i,j} + \lambda \sum_{d \in \{N,S,E,W\}} g\big(|\delta_d|\big)\,\delta_d, \qquad 0 \le \lambda \le \tfrac14.
$$
:::

The paper notes that this is not an exact discretisation of the continuous equation. It discretises a similar one with a diagonal conduction tensor, with entries $g(|I_x|)$ and $g(|I_y|)$. The conduction coefficient is zero on the border of the image, and the mean grey value is kept. For $\lambda \in [0, 1/4]$ and $g \in [0, 1]$, each new value lies between the minimum and maximum of the pixel and its four neighbours.

## Contrast parameter

The paper sets $K$ by hand, or to the 90 % point of the integral of the histogram of gradient magnitudes, recomputed at every step. It takes this noise estimator from [Canny](/atlas/canny-edge-detector); the 90 % level is the figure this paper states.

## Procedure

:::algorithm[Perona–Malik diffusion]
::input[Grey image $I^0$; conductance $g$ with parameter $K$, or the rule that estimates $K$; step $\lambda \le 1/4$; number of steps $N$.]
::output[Smoothed image $I^N$.]

1. Set $I = I^0$ in floating point.
2. If $K$ is estimated, set it to the 90 % point of the gradient-magnitude histogram of $I$.
3. Compute the four differences $\delta_d$ at every pixel, and set those that cross the border to zero.
4. Replace $I$ by the result of the diffusion step, computed entirely from the old values.
5. Repeat steps 2 to 4 $N$ times and return $I$.
:::

# Implementation

The diffusion with conductance $g_1$ and a fixed $K$ in Rust:

```rust
/// Row-major `w` x `h` image. `k` > 0 is in grey levels, `lambda` <= 0.25.
pub fn perona_malik(image: &[f32], w: usize, h: usize, k: f32, lambda: f32, steps: usize) -> Vec<f32> {
    // Conductance g1. For g2 use 1.0 / (1.0 + (d / k).powi(2)).
    let g = |d: f32| (-(d / k).powi(2)).exp();
    let mut cur = image.to_vec();
    let mut next = cur.clone();
    for _ in 0..steps {
        for i in 0..h {
            for j in 0..w {
                let c = cur[i * w + j];
                // A neighbour outside the image is the pixel itself: no flux at the border.
                let deltas = [
                    cur[i.saturating_sub(1) * w + j] - c, // north
                    cur[(i + 1).min(h - 1) * w + j] - c,  // south
                    cur[i * w + (j + 1).min(w - 1)] - c,  // east
                    cur[i * w + j.saturating_sub(1)] - c, // west
                ];
                next[i * w + j] = c + lambda * deltas.iter().map(|&d| g(d) * d).sum::<f32>();
            }
        }
        std::mem::swap(&mut cur, &mut next);
    }
    cur
}
```

Floating-point storage, replicated border pixels, and a fixed $\lambda$ and step count are choices of this implementation. Replicated pixels give the zero border flux of the paper. A histogram estimate of $K$ needs a guard against $K = 0$ on a flat image.

# Remarks

- Each pixel and step costs 4 differences, 4 evaluations or table look-ups of $g$, 5 multiplications and 4 additions. The authors state that on sequential machines the method costs more than convolution-based edge detectors.
- For a fixed $\lambda$ the step count sets the scale, and no data term holds the result near the input. With $g > 0$ only constant images are stationary. The paper gives no stopping rule, and no value of $K$ or $\lambda$ for any figure.
- Where $\phi' < 0$ the diffusion runs, in the authors' words, as if "backwards". They call the concern about instability unwarranted: the maximum principle excludes ripples, and such areas are observed to shrink quickly. The paper gives no existence or uniqueness result.
- The bound $\lambda \le 1/4$ belongs to the four-neighbour scheme. Above it the maximum principle no longer holds, and the constant-conductance case can diverge.
- The scheme is insufficient when noise gradients exceed edge gradients and the noise level varies over the image. Strongly varying contrast needs a local $K$; the paper suggests local estimates and gives none.
- The gradient is taken on the current image without pre-smoothing, so a strong outlier protects itself. In a test for this page, a pixel 200 grey levels above a flat background, with $K = 10$ and $\lambda = 1/4$, was unchanged after 1000 steps under $g_1$. Under $g_2$ less than 1 grey level of it was left after 250 steps.

## When to choose Perona–Malik diffusion over the bilateral filter

The [bilateral filter](/atlas/bilateral-filter) (Tomasi and Manduchi 1998) replaces each pixel by one weighted average over a window. Its weights fall with spatial distance and with difference in value. Its authors contrast it with anisotropic diffusion: methods that solve partial differential equations are, in their words, "inherently iterative". They run no experiment against diffusion, and the choice below is an editorial reading of the two methods.

| | Perona–Malik | Bilateral filter |
|---|---|---|
| Form | iterated four-neighbour update | one pass over a window; may be repeated |
| Parameters | $K$, $\lambda$, step count | spatial and range widths, window size |
| Extent of smoothing | grows with the step count | set by the spatial width and window |
| Mean grey value | kept | not kept in general |
| Colour in the paper | not treated | one weight from the CIE-Lab distance |
| Published evidence | visual, against Gaussian smoothing and Canny edges | visual, against ordinary low-pass and per-band filtering |

Perona and Malik state that their scheme keeps the total brightness: in each step, two neighbours exchange equal and opposite amounts. The entry for the bilateral filter is derived for this page. That filter divides by a sum of weights that differs from pixel to pixel. For the three values 0, 0, 1 with equal spatial weights and a range width of 1, it changes the mean from 0.333 to 0.306.

Choose Perona–Malik diffusion when a sequence of coarser images with boundaries kept in place is the goal, or when the mean grey value must be kept. Choose the bilateral filter when a single pass with separate controls of spatial reach and value difference is enough, or for colour images. An isolated pixel far from its neighbours, relative to the range width, passes the bilateral filter, much as it passes diffusion with $g_1$. Neither paper reports an error against ground truth, so neither ranks above the other on denoising quality.

# References

1. P. Perona, J. Malik. *Scale-Space and Edge Detection Using Anisotropic Diffusion.* IEEE Transactions on Pattern Analysis and Machine Intelligence 12(7):629–639, 1990. [pdf](https://authors.library.caltech.edu/6498/1/PERieeetpami90.pdf)
2. J. Canny. *A Computational Approach to Edge Detection.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 1986. [DOI](https://doi.org/10.1109/TPAMI.1986.4767851)
3. P. F. Alcantarilla, A. Bartoli, A. J. Davison. *KAZE Features.* ECCV, 2012. [pdf](https://www.doc.ic.ac.uk/~ajd/Publications/alcantarilla_etal_eccv2012.pdf)
4. C. Tomasi, R. Manduchi. *Bilateral Filtering for Gray and Color Images.* ICCV, 1998. [pdf](https://users.soe.ucsc.edu/~manduchi/Papers/ICCV98.pdf)
