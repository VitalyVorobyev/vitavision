---
title: "Classic+NL Optical Flow"
date: 2027-01-01
summary: "Dense two-frame optical flow that minimises a robust pairwise energy by warping and graduated non-convexity, and filters the flow after each warp with a median weighted by distance, colour and occlusion."
tags: ["optical-flow", "variational", "robust-estimation", "multi-scale"]
domain: features
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [optical-flow, image-pyramid]
failureModes: []
sources:
  primary: sun2010-secrets
  references: [black1996-robust, horn1981-horn-schunck, butler2012-sintel]
  notes: |
    Energy (Eq. 1), each 4-neighbour pair counted once. Generalized Charbonnier
    (x^2 + eps^2)^a with a = 0.45, eps = 0.001 (Classic++). Non-local objective (Eq. 2),
    median formula (Eq. 4), weights (Eq. 9, sigma1 = sigma2 = 7, Lab), weighted median (Eq. 10).
    Ablations: Tables 2 and 3, Middlebury training set, Wilcoxon signed-rank against Classic-C.
    Energies: Tables 4 and 6. Test set: Tables 1 and 8. Sintel numbers: Butler et al., Table 1.
---

# Goal

Compute a dense flow field $(u, v)$ from two frames $I_1$ and $I_2$, with one vector per pixel of $I_1$. The method minimises a pairwise energy with robust penalties by coarse-to-fine warping and graduated non-convexity (GNC). It filters the intermediate flow after every warping step. In Classic+NL that filter is a median weighted by spatial distance, colour similarity and occlusion state, which is meant to keep thin structures and motion boundaries.

# Algorithm

- $I_1, I_2$: input frames.
- $(u_{i,j}, v_{i,j})$: forward flow at pixel $(i,j)$ of $I_1$, in pixels per frame. $u$ is horizontal and is added to $i$. $v$ is vertical and is added to $j$.
- $\rho_D, \rho_S$: penalties of the data term and the smoothness term.
- $\lambda$: weight of the smoothness term.
- $\hat u, \hat v$: auxiliary flow field.
- $N_{i,j}$: neighbours of $(i,j)$, possibly over a large area.
- $\lambda_2, \lambda_3$: weights of the coupling term and of the non-local term.
- $\mathbf I(i,j)$: colour vector in Lab space.
- $o(i,j)$: occlusion variable.

The second frame is sampled at the displaced positions, that is, warped toward the first.

## Classical energy

:::definition[Classical flow energy]
A data term and a smoothness term over horizontal and vertical neighbour pairs.

$$
\begin{aligned}
E(u,v) = \sum_{i,j} \Big\{ &\rho_D\big(I_1(i,j) - I_2(i+u_{i,j},\, j+v_{i,j})\big) \\
&+ \lambda \big[\rho_S(u_{i,j}-u_{i+1,j}) + \rho_S(u_{i,j}-u_{i,j+1}) \\
&\qquad + \rho_S(v_{i,j}-v_{i+1,j}) + \rho_S(v_{i,j}-v_{i,j+1})\big] \Big\}.
\end{aligned}
$$
:::

Each neighbour pair is counted once. A sum over the whole 4-neighbourhood of every pixel counts each pair twice, so values of $\lambda$ do not transfer between the two forms.

:::definition[Generalized Charbonnier penalty]
The mildly non-convex penalty of the variant Classic++, with $a = 0.45$ and $\epsilon = 0.001$.

$$
\rho(x) = (x^2 + \epsilon^2)^a.
$$
:::

The value $a = 0.5$ gives the convex Charbonnier penalty, and values below $0.5$ are non-convex. Classic++ combines $a = 0.45$ with spline-based bicubic warping. Classic+NL is presented as the improved model of Classic++.

## What the median filter minimises

A $5 \times 5$ median filter on the flow after each warping step lowers the error and raises the energy $E$. On the Middlebury training set, removing the filter raises the average end-point error (EPE) from $0.298$ to $0.352$ px. It also lowers $E$ on all eight sequences, so the filtered, more accurate flow is not a better minimiser of $E$.

:::definition[Non-local objective]
The energy that warping with interleaved median filtering approximately minimises. $N_{i,j}$ is a $5 \times 5$ window, the window of the filter.

$$
\begin{aligned}
E_A(u,v,\hat u,\hat v) = E(u,v) &+ \lambda_2 \big(\|u-\hat u\|^2 + \|v-\hat v\|^2\big) \\
&+ \sum_{i,j}\sum_{(i',j')\in N_{i,j}} \lambda_3 \big(|\hat u_{i,j}-\hat u_{i',j'}| + |\hat v_{i,j}-\hat v_{i',j'}|\big).
\end{aligned}
$$
:::

The energy $E_A$, evaluated with $\hat u = u$ and $\hat v = v$, is lower with the filter than without it on all eight sequences. Alternating explicitly between $u, v$ and $\hat u, \hat v$ lowers $E_A$ further, with an EPE of $0.305$ px against $0.298$ px (not significant, $p = 0.8125$).

:::definition[Coupled median update]
For one pixel with its neighbours fixed, this median is the exact minimiser of $\lambda_2 (u_{i,j}-x)^2 + \lambda_3 \sum_{N_{i,j}} |x - \hat u_{i',j'}|$, where $n = |N_{i,j}|$ is even.

$$
\hat u_{i,j} \leftarrow \operatorname{median}\Big(\{\hat u_{i',j'}\}_{N_{i,j}} \cup \big\{u_{i,j} + k\,\tfrac{\lambda_3}{\lambda_2}\big\}_{k=-n/2}^{n/2}\Big).
$$
:::

For large $\lambda_3 / \lambda_2$ the shifted values cancel, and the update is approximately the plain median of the neighbours and the centre value.

## Weighted non-local term

A window centred on a corner or a thin structure is dominated by the surround, and the plain median over-smooths it. Classic+NL therefore weights each neighbour.

:::definition[Neighbour weight]
Spatial distance, colour distance and relative occlusion state, with $\sigma_1 = \sigma_2 = 7$.

$$
w_{i,j,i',j'} \propto \exp\Big\{-\frac{|i-i'|^2+|j-j'|^2}{2\sigma_1^2} - \frac{|\mathbf I(i,j)-\mathbf I(i',j')|^2}{2\sigma_2^2}\Big\}\,\frac{o(i',j')}{o(i,j)}.
$$
:::

:::definition[Weighted median step]
One weighted median of the current flow at each pixel, over the neighbours and the pixel itself.

$$
\hat u_{i,j} = \arg\min_{x} \sum_{(i',j')\in N_{i,j}\cup\{(i,j)\}} w_{i,j,i',j'}\,|x - u_{i',j'}|.
$$
:::

The solution is the first value, in sorted order, at which the cumulative weight reaches half of the total. Equal weights give the median. The factor $1/o(i,j)$ is the same for all terms and does not change the result. The same step is applied to $v$. The paper uses it as an approximate minimiser of the non-local term with $w_{i,j,i',j'}$ in place of $\lambda_3$. It has no coupling term, so it is not the coupled update above with weights added.

## Effect of the design choices

Each row except Classic++ changes one property of Classic-C, which is the energy $E$ with the Charbonnier penalty and a $5 \times 5$ median filter. The EPE is the average over the eight sequences of the Middlebury training set. Significance is a Wilcoxon signed-rank test against Classic-C, always, with $p < 0.05$.

| Change to Classic-C | EPE (px) | Difference from Classic-C |
|---|---|---|
| none (baseline) | $0.298$ | baseline |
| quadratic penalty (HS) | $0.384$ | worse, significant |
| Lorentzian penalty (Classic-L) | $0.319$ | worse, significant |
| no median filter | $0.352$ | worse, significant |
| spline bicubic warping | $0.290$ | better, significant |
| generalized Charbonnier, $a = 0.45$, $\lambda = 3$ | $0.292$ | better, significant |
| both of the above (Classic++) | $0.285$ | better, significant |
| no GNC | $0.354$ | not significant ($p = 0.1094$) |
| 3 warping steps instead of 10 | $0.304$ | not significant |
| pyramid factor $0.5$ | $0.298$ | not significant |
| bilinear warping | $0.302$ | not significant |
| no temporal averaging of derivatives | $0.306$ | not significant |
| central or 7-point derivative filter | $0.300$, $0.302$ | not significant |
| generalized Charbonnier, $a = 0.25$, $\lambda = 0.7$ | $0.298$ | not significant |
| median window $3 \times 3$ or $7 \times 7$ | $0.305$, $0.305$ | not significant |
| 2 or 5 median filterings per warp | $0.300$, $0.305$ | not significant |
| brightness constancy, no pre-processing | $0.288$ | not significant |
| gradient constancy | $0.305$ | not significant |

For the rows that change the pre-processing or the penalty, $\lambda$ was optimised again. "Not significant" means that this test on eight sequences detected no difference, not that the variants are equal. The mean error without GNC is above the one without the median filter. On the Middlebury test set, dropping the pre-processing raises the EPE of Classic-C from $0.408$ to $0.726$ px, with no test reported.

## Procedure

:::algorithm[Classic+NL flow]
::input[Frames $I_1$, $I_2$.]
::output[Dense flow $(u, v)$ on the grid of $I_1$.]

1. Split each frame into structure and texture by [Rudin-Osher-Fatemi (ROF) denoising](/atlas/rof-total-variation-denoising), and combine texture and structure 20:1.
2. Build a pyramid with a top level about 20 to 30 pixels wide or high, with downsampling factor $0.8$ in the final stages and a Gaussian pre-filter of standard deviation $1/\sqrt{2d}$ for factor $d$.
3. Estimate the flow from coarse to fine with 10 warping steps per level, and by GNC, which combines a quadratic and the robust objective in varying proportions, from fully quadratic to fully robust.
4. At each warping step, warp $I_2$ and its derivatives by spline-based bicubic interpolation, differentiating with the kernel $\tfrac{1}{12}[-1\;8\;0\;{-8}\;1]$ applied by convolution.
5. Average the spatial derivatives of $I_1$ with the warped derivatives of $I_2$.
6. Set the temporal and spatial derivatives to zero for pixels that leave the image.
7. Solve the linearised problem for a flow increment, and add it to the flow.
8. Detect motion boundaries in the current flow with a Sobel detector, and dilate them with a $5 \times 5$ mask.
9. In the boundary regions, apply the weighted median step on a $15 \times 15$ window.
10. Elsewhere, apply a plain $5 \times 5$ median.
:::

The variant Classic+NL-Full applies the weighted median at every pixel. Its training EPE is $0.222$ px against $0.221$ px for the region-restricted version (not significant, $p = 0.8203$).

:::note
Steps 1 to 7 are described for the baseline Classic-C, with the spline-based warping of Classic++. That Classic+NL keeps them follows from its presentation as an improved Classic++. The paper does not state the linear solver or the number of inner iterations, nor the number and weights of the GNC stages. It also does not say how the GNC stages and the pyramid levels are nested, so step 3 leaves the order open. It does not give $\lambda$, $\lambda_2$ or $\lambda_3$ for Classic+NL, or say whether the weighted median replaces the median filter, as in steps 8 to 10, or enters an alternation between $u, v$ and $\hat u, \hat v$. The formula of $o(i,j)$ is taken from earlier work and is not restated.
:::

# Implementation

The weighted median step for one flow component at one pixel in Rust, with the occlusion variable as an input:

```rust
/// A neighbour q of pixel p. The window holds p itself too.
pub struct Sample {
    pub dx: f32,       // offset q - p in pixels
    pub dy: f32,
    pub lab: [f32; 3], // Lab colour at q
    pub occ: f32,      // occlusion variable o(q), supplied by the caller
    pub flow: f32,     // one component of the current flow at q
}

/// w(p, q) without the factor 1/o(p), which is equal for all q.
fn weight(q: &Sample, lab_p: [f32; 3]) -> f32 {
    const SIGMA1: f32 = 7.0; // spatial, pixels
    const SIGMA2: f32 = 7.0; // colour, Lab units
    let d2 = q.dx * q.dx + q.dy * q.dy;
    let c2: f32 = (0..3).map(|k| (q.lab[k] - lab_p[k]).powi(2)).sum();
    q.occ * (-d2 / (2.0 * SIGMA1 * SIGMA1) - c2 / (2.0 * SIGMA2 * SIGMA2)).exp()
}

/// argmin_x of the sum of w(p, q) |x - flow(q)|. None for an empty window.
pub fn weighted_median(window: &[Sample], lab_p: [f32; 3]) -> Option<f32> {
    let mut v: Vec<(f32, f32)> = window.iter().map(|q| (q.flow, weight(q, lab_p))).collect();
    v.sort_by(|a, b| a.0.total_cmp(&b.0));
    let total: f32 = v.iter().map(|e| e.1).sum();
    if total <= 1e-12 {
        return v.get(v.len() / 2).map(|e| e.0); // no usable weight: plain median
    }
    let mut acc = 0.0;
    v.iter()
        .find(|e| {
            acc += e.1;
            acc >= 0.5 * total
        })
        .map(|e| e.0)
}
```

The fallback for a vanishing total weight, the clipping of windows at the image border and a Lab scale with $L$ from 0 to 100 are implementation conventions. Setting every occlusion value to 1 removes the occlusion cue.

# Remarks

- On the Middlebury test set the average EPE falls from $0.406$ px (Classic++) to $0.319$ px (Classic+NL), and Classic+NL-Full reaches $0.316$ px. Classic+NL ranked first in end-point and angular error at publication, March 2010. No significance test of Classic+NL against Classic++ is reported.
- On the MPI-Sintel test set, over all pixels, the average EPE of Classic+NL is $7.99$ px on the Clean pass and $9.18$ px on the Final pass. For pixels moving at least 40 px per frame on the Final pass it is $60.31$ px.
- A $5 \times 5$ median erases a structure two pixels wide, because its pixels are a minority in every window. The colour weight keeps such a structure only when its colour differs from the surround.
- The weighted median is restricted to boundary regions for speed.
- The energy descends from [Horn-Schunck](/atlas/horn-schunck) and [Black-Anandan](/atlas/black-anandan-robust-flow). On the Middlebury test set, the quadratic objective in this pipeline reaches $0.501$ px against $0.872$ px in earlier work by the same group, and the Lorentzian one $0.530$ px against $0.746$ px. The quadratic result is not that of the 1981 iteration.
- Occlusion enters only through the neighbour weight, and the data term has no occlusion mask. Large displacements rely on coarse-to-fine warping and are not analysed separately. The values of $\lambda$ for the ablations were selected on the Middlebury training set, which is also the set of the table above.

# References

1. D. Sun, S. Roth, M. J. Black. *Secrets of Optical Flow Estimation and Their Principles.* CVPR, 2010. [doi:10.1109/cvpr.2010.5539939](https://doi.org/10.1109/cvpr.2010.5539939)
2. M. J. Black, P. Anandan. *The Robust Estimation of Multiple Motions: Parametric and Piecewise-Smooth Flow Fields.* Computer Vision and Image Understanding 63(1), 1996. [doi:10.1006/cviu.1996.0006](https://doi.org/10.1006/cviu.1996.0006)
3. B. K. P. Horn, B. G. Schunck. *Determining Optical Flow.* Artificial Intelligence 17, 1981. [hdl:1721.1/6337](http://hdl.handle.net/1721.1/6337)
4. D. J. Butler, J. Wulff, G. B. Stanley, M. J. Black. *A Naturalistic Open Source Movie for Optical Flow Evaluation.* ECCV, 2012. [doi:10.1007/978-3-642-33783-3_44](https://doi.org/10.1007/978-3-642-33783-3_44)
