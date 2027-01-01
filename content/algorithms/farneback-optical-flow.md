---
title: "Farnebäck Optical Flow"
date: 2027-01-01
summary: "Dense two-frame displacement estimation that fits a quadratic polynomial to every neighbourhood of both frames and solves for the shift from the change of the polynomial coefficients, averaged over a window and iterated."
tags: ["classical", "optical-flow"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [optical-flow, convolution, image-pyramid]
failureModes: []
sources:
  primary: farneback2003-polynomial-expansion
  notes: |
    Local model f(x) ~ x^T A x + b^T x + c (eq. 1). Displacement constraint
    A d = Δb with A = (A1 + A2)/2 and Δb = -(b2 - b1)/2 + A d~ (eq. 11, 21-23),
    d~ the integer a priori displacement, f2(x) = f1(x - d). Neighbourhood
    least squares (eq. 12-14), parametric motion model (eq. 15-20). Experiment
    settings and error values from §4 and Table 1.
---

# Goal

Estimate a dense displacement field $\mathbf{d}(\mathbf{x})$, in pixels, from a grayscale frame $f_1$ to a grayscale frame $f_2$, together with a per-pixel residual $e(\mathbf{x})$ that acts as a reversed confidence. Every neighbourhood of both frames is approximated by a quadratic polynomial. A translation changes the polynomial coefficients in a known way, so each pixel gives a $2 \times 2$ linear constraint on $\mathbf{d}$. The constraints are solved by least squares over a window, optionally under a parametric motion model, and refined by iteration. The method has no global smoothness term and warps no image.

# Algorithm

Let $\mathbf{x} = (x, y)^{T}$ denote a pixel position, column first.
Let $f_1, f_2$ denote the two frames, related by $f_2(\mathbf{x}) = f_1(\mathbf{x} - \mathbf{d})$: content at $\mathbf{x}$ in frame 1 is at $\mathbf{x} + \mathbf{d}$ in frame 2.
Let $A_i(\mathbf{x}), \mathbf{b}_i(\mathbf{x}), c_i(\mathbf{x})$ denote the polynomial coefficients of frame $i$ around pixel $\mathbf{x}$, with $\mathbf{x}$ as the local origin.
Let $a(\mathbf{u})$ denote the applicability: the weight of the offset $\mathbf{u}$ in the polynomial fit.
Let $\mathrm{cert}(\mathbf{x})$ denote the certainty of the signal value at $\mathbf{x}$.
Let $\tilde{\mathbf{d}}(\mathbf{x})$ denote an a priori displacement field.
Let $w(\Delta\mathbf{x})$ denote the weight of the offset $\Delta\mathbf{x}$ in the averaging window $\mathcal{N}$.

## Polynomial expansion

:::definition[Local quadratic model]
Each neighbourhood is described in its local coordinates $\mathbf{u}$ by a symmetric $2 \times 2$ matrix $A$, a vector $\mathbf{b}$ and a scalar $c$.

$$
f(\mathbf{u}) \approx \mathbf{u}^{T} A\,\mathbf{u} + \mathbf{b}^{T}\mathbf{u} + c.
$$
:::

The coefficients come from a weighted least-squares fit with the two weights of normalized convolution. Certainty belongs to the signal values; the paper advises setting it to zero outside the image. Applicability depends on the position in the neighbourhood, is typically largest at the centre, and its width sets the scale of the structures that the coefficients describe. The paper states only that the fit is weighted least squares with these two weights, and prints no formula for it. The form below follows from the local model and the two definitions, with the product of the weights taken as in normalized convolution. With the basis $\beta(\mathbf{u}) = (1, u_x, u_y, u_x^2, u_y^2, u_x u_y)^{T}$,

$$
\mathbf{r}(\mathbf{x}) = \arg\min_{\mathbf{r}} \sum_{\mathbf{u}} a(\mathbf{u})\,\mathrm{cert}(\mathbf{x} + \mathbf{u})\,\bigl[f(\mathbf{x} + \mathbf{u}) - \mathbf{r}^{T}\beta(\mathbf{u})\bigr]^{2},
$$

and the coefficients are read from $\mathbf{r} = (r_1, \ldots, r_6)^{T}$ as

$$
c = r_1, \qquad \mathbf{b} = \begin{pmatrix} r_2 \\ r_3 \end{pmatrix}, \qquad A = \begin{pmatrix} r_4 & r_6/2 \\ r_6/2 & r_5 \end{pmatrix}.
$$

With constant certainty and a separable applicability, such as a Gaussian, the fit reduces to separable convolutions followed by one fixed $6 \times 6$ matrix.

## Displacement constraint

For one exact quadratic under a global translation $\mathbf{d}$, equating coefficients gives

$$
A_2 = A_1, \qquad \mathbf{b}_2 = \mathbf{b}_1 - 2A_1\mathbf{d}, \qquad \mathbf{d} = -\tfrac{1}{2}A_1^{-1}(\mathbf{b}_2 - \mathbf{b}_1),
$$

where the last form requires a non-singular $A_1$. In real images the coefficients differ from pixel to pixel and $A_1 \neq A_2$. The two expansions are therefore compared at positions linked by the a priori displacement rounded to integers, and their matrices are averaged.

:::definition[Pointwise constraint]
With $\tilde{\mathbf{d}}$ rounded to integers and $\tilde{\mathbf{x}} = \mathbf{x} + \tilde{\mathbf{d}}(\mathbf{x})$:

$$
\begin{aligned}
A(\mathbf{x}) &= \tfrac{1}{2}\bigl(A_1(\mathbf{x}) + A_2(\tilde{\mathbf{x}})\bigr), \\
\Delta\mathbf{b}(\mathbf{x}) &= -\tfrac{1}{2}\bigl(\mathbf{b}_2(\tilde{\mathbf{x}}) - \mathbf{b}_1(\mathbf{x})\bigr) + A(\mathbf{x})\,\tilde{\mathbf{d}}(\mathbf{x}), \\
A(\mathbf{x})\,\mathbf{d}(\mathbf{x}) &= \Delta\mathbf{b}(\mathbf{x}).
\end{aligned}
$$
:::

The solution is the total displacement, not an increment over $\tilde{\mathbf{d}}$. The constant coefficient $c$ is not used.

## Neighbourhood averaging

The pointwise solution is too noisy. The field is assumed to vary slowly, and one displacement is fitted to all constraints of the window.

:::definition[Windowed displacement and residual]
With all sums over $\Delta\mathbf{x} \in \mathcal{N}$, and $w$, $A$, $\Delta\mathbf{b}$ taken at offset $\Delta\mathbf{x}$ from $\mathbf{x}$:

$$
\begin{aligned}
\mathbf{d}(\mathbf{x}) &= \Bigl(\sum w A^{T}A\Bigr)^{-1} \sum w A^{T}\Delta\mathbf{b}, \\
e(\mathbf{x}) &= \sum w\,\Delta\mathbf{b}^{T}\Delta\mathbf{b} - \mathbf{d}(\mathbf{x})^{T} \sum w A^{T}\Delta\mathbf{b}.
\end{aligned}
$$
:::

$e(\mathbf{x})$ is the minimum of the weighted squared error, and a small value indicates high confidence. A certainty of the constraints can be included by scaling $A$ and $\Delta\mathbf{b}$; for a weight $\gamma$ on the squared error the factor is $\sqrt{\gamma}$.

## Parametric motion model

A motion model that is linear in its parameters replaces the constant displacement in the window. The eight-parameter model is

$$
\begin{aligned}
d_x &= a_1 + a_2 x + a_3 y + a_7 x^2 + a_8 xy, \\
d_y &= a_4 + a_5 x + a_6 y + a_7 xy + a_8 y^2,
\end{aligned}
$$

and the affine model is the case $a_7 = a_8 = 0$. In matrix form $\mathbf{d} = S(\mathbf{x})\,\mathbf{p}$, with $\mathbf{p} = (a_1, \ldots, a_8)^{T}$ and

$$
S = \begin{pmatrix} 1 & x & y & 0 & 0 & 0 & x^2 & xy \\ 0 & 0 & 0 & 1 & x & y & xy & y^2 \end{pmatrix}.
$$

:::definition[Parametric least-squares solution]
With $k$ running over the pixels of the window:

$$
\mathbf{p} = \Bigl(\sum_k w_k S_k^{T}A_k^{T}A_k S_k\Bigr)^{-1} \sum_k w_k S_k^{T}A_k^{T}\Delta\mathbf{b}_k.
$$
:::

Precomputing $S^{T}A^{T}AS$ and $S^{T}A^{T}\Delta\mathbf{b}$ pointwise requires one coordinate origin for all pixels; the field is then $S(\mathbf{x})\,\mathbf{p}$ at the window centre. The paper does not state the origin.

## Iteration and scales

The estimate of one pass is the a priori field of the next, and the first a priori field is usually zero. At a single scale the expansion is computed once and reused. In the multi-scale form, estimation starts at a coarse scale and the estimate is propagated to finer scales. The coefficients are recomputed at each scale, and subsampling between scales reduces that cost.

## Procedure

:::algorithm[Polynomial-expansion optical flow at one scale]
::input[Frames $f_1, f_2$; applicability $a$; window weight $w$; motion model; a priori field $\tilde{\mathbf{d}}$ (usually zero); iteration count $K$.]
::output[Displacement field $\mathbf{d}$; residual $e$.]

1. Fit $A_i, \mathbf{b}_i, c_i$ at every pixel of both frames.
2. Round $\tilde{\mathbf{d}}$ and form $A(\mathbf{x})$ and $\Delta\mathbf{b}(\mathbf{x})$ at every pixel.
3. Compute $A^{T}A$, $A^{T}\Delta\mathbf{b}$ and $\Delta\mathbf{b}^{T}\Delta\mathbf{b}$ pointwise, or their parametric forms with $S$.
4. Average each product over the window with weight $w$.
5. Solve for $\mathbf{d}$ and evaluate $e$; with a parametric model, solve for $\mathbf{p}$, set $\mathbf{d} = S\mathbf{p}$ and use $\mathbf{p}^{T}\sum_k w_k S_k^{T}A_k^{T}\Delta\mathbf{b}_k$ as the subtracted term of $e$.
6. Set $\tilde{\mathbf{d}} \leftarrow \mathbf{d}$ and repeat steps 2 to 5 until $K$ passes are done.
:::

# Implementation

The constant-model estimate at one pixel in Rust, from the expansions of both frames; skipping positions $\tilde{\mathbf{x}}$ outside the image and rejecting a near-singular system by the threshold `tau` are conventions added here, for cases that the paper gives no rule for. The reduced border weight of the averaging is omitted, because its values are not given.

```rust
/// Expansion of one frame at one pixel: A = [[axx, axy], [axy, ayy]], b = (bx, by).
#[derive(Clone, Copy)]
struct Poly { axx: f64, axy: f64, ayy: f64, bx: f64, by: f64 }

/// Total displacement at (x, y). `win` is the 1-D factor of the weight w (odd length),
/// `prior` the field d~, `tau` a lower limit on the smaller eigenvalue of sum w A^T A.
fn displacement(
    f1: &[Poly], f2: &[Poly], (width, height): (usize, usize), (x, y): (usize, usize),
    prior: &[(f64, f64)], win: &[f64], tau: f64,
) -> Option<(f64, f64)> {
    let inside = |u: isize, v: isize| u >= 0 && v >= 0 && u < width as isize && v < height as isize;
    let r = (win.len() / 2) as isize;
    let (mut g11, mut g12, mut g22, mut h1, mut h2) = (0.0, 0.0, 0.0, 0.0, 0.0);
    for (j, wy) in win.iter().enumerate() {
        for (i, wx) in win.iter().enumerate() {
            let (u, v) = (x as isize + i as isize - r, y as isize + j as isize - r);
            if !inside(u, v) { continue; }
            let k = v as usize * width + u as usize;
            let (dx, dy) = (prior[k].0.round(), prior[k].1.round());
            let (s, t) = (u + dx as isize, v + dy as isize);
            if !inside(s, t) { continue; } // convention: weight zero
            let (p, q) = (f1[k], f2[t as usize * width + s as usize]);
            let (a11, a12) = (0.5 * (p.axx + q.axx), 0.5 * (p.axy + q.axy));
            let a22 = 0.5 * (p.ayy + q.ayy);
            let db1 = -0.5 * (q.bx - p.bx) + a11 * dx + a12 * dy;
            let db2 = -0.5 * (q.by - p.by) + a12 * dx + a22 * dy;
            let w = wx * wy;
            g11 += w * (a11 * a11 + a12 * a12);
            g12 += w * (a11 * a12 + a12 * a22);
            g22 += w * (a12 * a12 + a22 * a22);
            h1 += w * (a11 * db1 + a12 * db2);
            h2 += w * (a12 * db1 + a22 * db2);
        }
    }
    let smaller = 0.5 * (g11 + g22) - (0.5 * (g11 - g22)).hypot(g12);
    if !(smaller > tau) { return None; }
    let det = g11 * g22 - g12 * g12;
    Some(((g22 * h1 - g12 * h2) / det, (g11 * h2 - g12 * h1) / det))
}
```

# Remarks

- For fixed window sizes the work per scale is linear in the number of pixels: one expansion per frame, then per iteration pointwise products, a weighted average and one small solve per pixel ($2 \times 2$ for the constant model, $6 \times 6$ for the affine model).
- The displacement relative to $\tilde{\mathbf{d}}$ must not be too large for the scale of the expansion; otherwise further iterations do not help. A wider applicability or a lowpass prefilter handles larger displacements at lower accuracy. The multi-scale form is described but not evaluated, and its scale factor, number of levels, filter and iterations per level are not given.
- The slowly varying field assumption smooths motion boundaries, which the author names as the main weakness. The system is solvable unless the whole window is exposed to the aperture problem. Its matrix is built from second-order coefficients, so a pixel of locally linear intensity has $A = 0$ and adds nothing to it. A constant brightness offset changes only $c$; a gain change between the frames scales $A_2$ and $\mathbf{b}_2$ and is not modelled.
- On the synthetic Yosemite sequence with the sky excluded, from the centre frame and the frame before, the paper reports average spatiotemporal angular errors at 100% density of 3.94° (standard deviation 4.23°) for the constant model and 4.19° (6.76°) for the affine model with one iteration, and 2.60° (2.27°) and 2.08° (2.45°) with three iterations, all at one scale. The settings are an $11 \times 11$ Gaussian applicability with standard deviation 1.5, a $39 \times 39$ Gaussian window with standard deviation 6, zero certainty outside the image and reduced weight near the borders in the averaging. The same table lists the author's earlier orientation-tensor methods, which are different algorithms. No running time is reported.
- OpenCV's `calcOpticalFlowFarneback`, in `modules/video/src/optflowgf.cpp` of branch 4.x at commit `f222ae939b4662151d88efd43e9557586129d946`, differs from the single-scale setup of the paper's experiments: it runs the multi-scale form, with the scale factor and the number of levels as arguments, averages with a box window unless `OPTFLOW_FARNEBACK_GAUSSIAN` is set, reads the second frame's coefficients by bilinear interpolation instead of at rounded positions, and replicates the image border in the expansion instead of giving it zero certainty. Its `poly_n` is a radius, so `poly_n = 5` is an $11 \times 11$ neighbourhood.

# References

1. G. Farnebäck. *Two-Frame Motion Estimation Based on Polynomial Expansion.* Scandinavian Conference on Image Analysis (SCIA), 2003. [pdf](http://www.ida.liu.se/ext/WITAS-ev/Computer_Vision_Technologies/Papers/scia03_farneback.pdf), [doi:10.1007/3-540-45103-x_50](https://doi.org/10.1007/3-540-45103-x_50)
