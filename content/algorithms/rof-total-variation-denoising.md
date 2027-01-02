---
title: "ROF Total-Variation Denoising"
date: 2027-01-02
summary: "Removes additive noise of known standard deviation by finding an image of small total variation whose mean squared difference from the input equals the noise variance."
tags: ["classical", "variational", "optimization"]
domain: image-formation
tasks: [image-denoising]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-denoising, image-gradient]
failureModes: []
sources:
  primary: rudin1992-total-variation
  references: [zach2007-tvl1, sun2010-secrets]
  notes: |
    Minimise TV(u) subject to mean(u) = mean(u0) and mean((u-u0)^2) = sigma^2,
    evolved as u_t = div(grad u / |grad u|) - lambda (u - u0) with Neumann
    border. lambda from the steady-state identity, computed here from the
    update's own divergence. Paper scheme uses minmod in the cross direction
    (Eqs. 2.8a, 2.9). The epsilon regularisation, step size, implicit data
    term and replicated border are implementation conventions.
relations:
  - type: feeds_into
    target: tv-l1-optical-flow
    confidence: high
    caution: "TV-L1 uses the form with a fixed weight and solves it with Chambolle's dual iteration, not the constrained time marching."
---

# Goal

Estimate a clean image $u$ from a noisy image $u_0 = u + n$, where $n$ is additive white noise of zero mean and known standard deviation $\sigma$. Among the images with the mean of $u_0$ and a residual $u - u_0$ of variance $\sigma^2$, the method seeks one of small total variation. The total variation penalises oscillation but allows sharp jumps, so edges are kept. The weight of the data term is computed from $\sigma$ during the iteration and is not tuned.

# Algorithm

Let $\Omega$ denote the image domain and $|\Omega|$ its area.
Let $u_0$ denote the observed image, $u$ the estimate and $n$ the noise.
Let $\sigma$ denote the standard deviation of the noise, known in advance.
Let $\lambda$ denote the weight of the data term and $t$ an artificial time.
Let $\partial u / \partial n$ denote the derivative normal to the border $\partial\Omega$.

:::definition[Constrained total-variation problem]
The total variation is minimised over images that agree with the data in mean and in residual variance.

$$
\min_u \int_\Omega |\nabla u| \quad\text{subject to}\quad \int_\Omega u = \int_\Omega u_0, \qquad \frac{1}{|\Omega|}\int_\Omega (u - u_0)^2 = \sigma^2 .
$$
:::

The paper writes the second constraint with a factor $\tfrac12$, which gives a residual of $2\sigma^2$. The form here matches $\sigma$ as the standard deviation of the noise.

:::definition[Evolution equation]
Gradient descent in $t$ runs until a steady state, which is the denoised image.

$$
u_t = \operatorname{div}\!\left(\frac{\nabla u}{|\nabla u|}\right) - \lambda\,(u - u_0), \qquad \frac{\partial u}{\partial n} = 0 \text{ on } \partial\Omega .
$$
:::

The mean is kept by the evolution when the start has the mean of $u_0$. Multiplying by $u - u_0$, integrating and setting $u_t = 0$ gives the weight.

:::definition[Data weight]
The weight that holds the residual at the noise level, valid at the steady state.

$$
\lambda = -\frac{1}{\sigma^2 |\Omega|} \int_\Omega \left( |\nabla u| - \frac{\nabla u_0 \cdot \nabla u}{|\nabla u|} \right).
$$
:::

A larger $\lambda$ keeps $u$ closer to $u_0$. With $\lambda = 0$, each level curve of $u$ moves along its normal with speed equal to its curvature divided by $|\nabla u|$.

## Scheme of the paper

Let $\Delta^x_+$ and $\Delta^x_-$ denote the undivided forward and backward differences in $x$, and likewise in $y$.
Let $h$ denote the grid spacing and $\Delta t$ the time step.
Let $m(a, b) = \tfrac12(\operatorname{sgn} a + \operatorname{sgn} b)\min(|a|, |b|)$.

$$
\begin{aligned}
B = \frac1h \Bigg[ & \Delta^x_- \frac{\Delta^x_+ u}{\sqrt{(\Delta^x_+ u)^2 + m(\Delta^y_+ u, \Delta^y_- u)^2}} \\
& + \Delta^y_- \frac{\Delta^y_+ u}{\sqrt{(\Delta^y_+ u)^2 + m(\Delta^x_+ u, \Delta^x_- u)^2}} \Bigg], \\
u \leftarrow u + {} & \Delta t\,\big(B - \lambda\,(u - u_0)\big).
\end{aligned}
$$

The paper computes $\lambda$ with plain forward differences, a different discretisation from $B$. In runs for this page with $\sigma^2$ in the denominator, this left the residual variance at 1.14 to 1.16 $\sigma^2$ on noisy bars with a signal-to-noise ratio of 1 or 0.5, and at 1.02 to 1.04 $\sigma^2$ on a noisy step edge. The paper requires $\Delta t / h^2 \le c$ for stability and gives no value of $c$. It starts from $u_0 + \sigma\varphi$, with $\varphi$ of zero mean and unit $L^2$ norm.

## Compact form

The form below works in pixel units ($h = 1$) with $N_{\text{px}}$ pixels. It replaces $m$ by forward differences in both directions, adds $\varepsilon^2$ under the root, computes $\lambda$ from $B$, takes the data term implicitly, and starts from $u_0$. These are choices of this page, not of the paper.

:::definition[Regularised curvature term]
The divergence of the regularised unit gradient field.

$$
p = \frac{(\Delta^x_+ u,\; \Delta^y_+ u)}{\sqrt{(\Delta^x_+ u)^2 + (\Delta^y_+ u)^2 + \varepsilon^2}}, \qquad B = \Delta^x_- p^x + \Delta^y_- p^y .
$$
:::

:::definition[Discrete data weight]
Computed from the same $B$ as the update, which makes the steady residual variance equal $\sigma^2$.

$$
\lambda = \frac{\sum_{i,j} B_{ij}\,(u_{ij} - u_{0,ij})}{N_{\text{px}}\,\sigma^2}.
$$
:::

## Procedure

:::algorithm[Total-variation denoising]
::input[Noisy image $u_0$; noise standard deviation $\sigma$; regulariser $\varepsilon > 0$ in grey levels; number of steps.]
::output[Denoised image $u$.]

1. Return $u_0$ if $\sigma = 0$; otherwise set $u = u_0$ and $\Delta t = 0.2\,\varepsilon$.
2. Compute $p$ with forward differences, zero across the border.
3. Compute $B$ as the divergence of $p$ with backward differences.
4. Compute $\lambda$ from $B$, $u - u_0$ and $\sigma$.
5. Set $u \leftarrow \big(u + \Delta t\,(B + \lambda u_0)\big) / (1 + \Delta t\,\lambda)$.
6. Repeat steps 2 to 5 for the chosen number of steps and return $u$.
:::

Step 5 takes the data term implicitly, which leaves the steady state unchanged. The paper takes it explicitly and gives no stopping rule.

# Implementation

The compact form in Rust:

```rust
/// Row-major `w` x `h` image. `eps` > 0 (grey levels) regularises the gradient norm.
pub fn rof_denoise(u0: &[f32], w: usize, h: usize, sigma: f32, eps: f32, steps: usize) -> Vec<f32> {
    let mut u = u0.to_vec();
    if sigma <= 0.0 {
        return u;
    }
    let dt = 0.2 * eps;
    let (mut px, mut py, mut b) = (u.clone(), u.clone(), u.clone());
    for _ in 0..steps {
        for i in 0..h {
            for j in 0..w {
                let n = i * w + j;
                // Forward differences, zero across the border (du/dn = 0).
                let dx = if j + 1 < w { u[n + 1] - u[n] } else { 0.0 };
                let dy = if i + 1 < h { u[n + w] - u[n] } else { 0.0 };
                let norm = (dx * dx + dy * dy + eps * eps).sqrt();
                (px[n], py[n]) = (dx / norm, dy / norm);
            }
        }
        let mut inner = 0.0f64;
        for i in 0..h {
            for j in 0..w {
                let n = i * w + j;
                let left = if j > 0 { px[n - 1] } else { 0.0 };
                let up = if i > 0 { py[n - w] } else { 0.0 };
                b[n] = px[n] - left + py[n] - up; // divergence of p
                inner += f64::from(b[n]) * f64::from(u[n] - u0[n]);
            }
        }
        let lambda = (inner / (u.len() as f64 * f64::from(sigma).powi(2))) as f32;
        for n in 0..u.len() {
            u[n] = (u[n] + dt * (b[n] + lambda * u0[n])) / (1.0 + dt * lambda);
        }
    }
    u
}
```

With the data term explicit, a very small $\sigma$ makes $\lambda$ large and the iteration can diverge. On a $32 \times 32$ noisy step edge with $\varepsilon = 1$, the explicit term diverged at $\sigma = 0.1$ grey levels in a run for this page. The implicit term held the residual variance at $\sigma^2$.

# Remarks

- The model is additive white noise with known $\sigma$ and no blur. The paper gives no estimator of $\sigma$. A $\sigma$ above the standard deviation of $u_0$ drives the compact form to the constant mean image.
- The flux $\nabla u / |\nabla u|$ is undefined where $\nabla u = 0$, and the paper gives no rule. With $\varepsilon$, the explicit curvature step was stable in runs for this page for $\Delta t \le \varepsilon / 4$ and oscillated above it.
- The constraint set is a sphere around $u_0$, so the problem as posed is nonconvex. The authors seek a "good" local minimum and report that $\lambda(t)$ "appears to converge". No proof is given.
- The evaluation is visual, on bars at signal-to-noise ratios 1 and 0.5, on a resolution chart and an airplane at 1, and on a tank image. The chart, airplane and tank results are compared with a Wiener filter whose spectrum is estimated from the noisy image. The ratio is a ratio of sums of squares, not decibels. No error measure and no running time is reported.
- The penalised form with a fixed weight and its dual solver are not in this paper. [TV-L1 optical flow](/atlas/tv-l1-optical-flow) uses that form, with weight $1/(2\theta)$ on the squared residual, which corresponds to $\lambda = 1/\theta$ here in pixel units. The baseline of [Classic+NL](/atlas/classic-nl-flow) pre-processes its frames with the structure and texture decomposition based on this model.

# References

1. L. I. Rudin, S. Osher, E. Fatemi. *Nonlinear Total Variation Based Noise Removal Algorithms.* Physica D 60:259–268, 1992. DOI: [10.1016/0167-2789(92)90242-F](https://hdl.handle.net/10.1016/0167-2789%2892%2990242-F)
2. C. Zach, T. Pock, H. Bischof. *A Duality Based Approach for Realtime TV-L1 Optical Flow.* DAGM Symposium on Pattern Recognition, 2007. [pdf](https://www.cvlibs.net/projects/autonomous_vision_survey/literature/Zach2007DAGM.pdf)
3. D. Sun, S. Roth, M. J. Black. *Secrets of Optical Flow Estimation and Their Principles.* CVPR, 2010. [DOI](https://doi.org/10.1109/cvpr.2010.5539939)
