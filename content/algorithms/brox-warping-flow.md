---
title: "Brox Warping Optical Flow"
date: 2027-01-01
summary: "Variational optical flow that keeps grey value and gradient constancy non-linearised under a convex robust penalty, and linearises only inside its warping and fixed point iterations."
tags: ["optical-flow", "variational", "multi-scale", "robust-estimation"]
domain: features
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [image-gradient, image-pyramid, optical-flow]
failureModes: []
sources:
  primary: brox2004-warping
  references: [horn1981-horn-schunck, black1996-robust]
---

# Goal

Estimate a dense, piecewise-smooth flow field $(u, v)$ from frame $t$ to frame $t+1$, such that $I(x+u, y+v, t+1) \approx I(x, y, t)$. Input: two grayscale frames, with spatial smoothness of the flow, or an image sequence, with spatio-temporal smoothness. Output: a per-pixel displacement in pixels. One energy combines grey value constancy, gradient constancy and a smoothness term. Neither constancy assumption is linearised in the energy. Linearisation is postponed to the numerical scheme, and this gives a theoretical account of image warping.

# Algorithm

Let $I$ denote the image sequence on the domain $\Omega$ and $\mathbf{x} = (x, y, t)^\top$ a point of it.
Let $\mathbf{w} = (u, v, 1)^\top$ denote the displacement from frame $t$ to frame $t+1$.
Let $\nabla = (\partial_x, \partial_y)^\top$ and $\nabla_3 = (\partial_x, \partial_y, \partial_t)^\top$.
Let $\alpha > 0$ weight the smoothness term and $\gamma$ weight gradient constancy.
Let $\eta \in (0, 1)$ denote the pyramid downsampling factor.

## Energy

:::definition[Robust penaliser]
A differentiable approximation of the absolute value, applied to a squared argument. It is convex in $s$.

$$
\Psi(s^2) = \sqrt{s^2 + \epsilon^2}, \qquad \Psi'(s^2) = \frac{1}{2\sqrt{s^2 + \epsilon^2}}, \qquad \epsilon = 0.001.
$$

$\Psi'$ is the derivative with respect to $s^2$.
:::

:::definition[Data term]
One penaliser wraps the sum of the grey value and gradient constancy residuals.

$$
E_D(u, v) = \int_\Omega \Psi\!\left(|I(\mathbf{x}+\mathbf{w}) - I(\mathbf{x})|^2 + \gamma\,|\nabla I(\mathbf{x}+\mathbf{w}) - \nabla I(\mathbf{x})|^2\right) d\mathbf{x}.
$$
:::

:::definition[Smoothness term]
A total variation penalty with both flow components inside one penaliser. With two frames only, $\nabla_3$ is replaced by $\nabla$.

$$
E_S(u, v) = \int_\Omega \Psi\!\left(|\nabla_3 u|^2 + |\nabla_3 v|^2\right) d\mathbf{x}.
$$
:::

The total energy is $E = E_D + \alpha E_S$.

## Numerical scheme

The Euler-Lagrange equations of $E$ are solved by two nested fixed point iterations, combined with a coarse-to-fine pyramid.

:::definition[Warped derivatives]
Spatial derivatives are taken on the second image at the displaced position. The index $z$ marks a difference between the frames, not a time derivative.

$$
\begin{aligned}
I_x &= \partial_x I(\mathbf{x}+\mathbf{w}), & I_y &= \partial_y I(\mathbf{x}+\mathbf{w}), & I_z &= I(\mathbf{x}+\mathbf{w}) - I(\mathbf{x}), \\
I_{xx} &= \partial_{xx} I(\mathbf{x}+\mathbf{w}), & I_{xy} &= \partial_{xy} I(\mathbf{x}+\mathbf{w}), & I_{yy} &= \partial_{yy} I(\mathbf{x}+\mathbf{w}), \\
I_{xz} &= \partial_x I(\mathbf{x}+\mathbf{w}) - \partial_x I(\mathbf{x}), & I_{yz} &= \partial_y I(\mathbf{x}+\mathbf{w}) - \partial_y I(\mathbf{x}). &&
\end{aligned}
$$
:::

The outer iteration evaluates these at the current flow $(u, v)$ and seeks an increment $(du, dv)$. Only here are the residuals linearised, by first-order Taylor expansion:

$$
\begin{aligned}
I_z(u + du, v + dv) &\approx I_z + I_x\,du + I_y\,dv, \\
I_{xz}(u + du, v + dv) &\approx I_{xz} + I_{xx}\,du + I_{xy}\,dv, \\
I_{yz}(u + du, v + dv) &\approx I_{yz} + I_{xy}\,du + I_{yy}\,dv.
\end{aligned}
$$

:::definition[Robustness factor and diffusivity]
Weights of the data and smoothness terms, held fixed during one inner step.

$$
\begin{aligned}
\Psi'_D &= \Psi'\!\Big((I_z + I_x du + I_y dv)^2 + \gamma\big((I_{xz} + I_{xx} du + I_{xy} dv)^2 + (I_{yz} + I_{xy} du + I_{yy} dv)^2\big)\Big), \\
\Psi'_S &= \Psi'\!\big(|\nabla_3 (u + du)|^2 + |\nabla_3 (v + dv)|^2\big).
\end{aligned}
$$
:::

With both weights fixed, the equations are linear in $(du, dv)$:

$$
\begin{aligned}
0 = {}& \Psi'_D \big[I_x (I_z + I_x du + I_y dv) + \gamma I_{xx} (I_{xz} + I_{xx} du + I_{xy} dv) + \gamma I_{xy} (I_{yz} + I_{xy} du + I_{yy} dv)\big] \\
&- \alpha\,\mathrm{div}\big(\Psi'_S \nabla_3 (u + du)\big), \\
0 = {}& \Psi'_D \big[I_y (I_z + I_x du + I_y dv) + \gamma I_{yy} (I_{yz} + I_{xy} du + I_{yy} dv) + \gamma I_{xy} (I_{xz} + I_{xx} du + I_{xy} dv)\big] \\
&- \alpha\,\mathrm{div}\big(\Psi'_S \nabla_3 (v + dv)\big).
\end{aligned}
$$

## Why the scheme is warping

With $\gamma = 0$ and spatial smoothness only, the linear system becomes

$$
\Psi'_D\,\nabla I\,(\nabla I)^\top \begin{pmatrix} du \\ dv \end{pmatrix} - \alpha \begin{pmatrix} \mathrm{div}\big(\Psi'_S \nabla (u + du)\big) \\ \mathrm{div}\big(\Psi'_S \nabla (v + dv)\big) \end{pmatrix} = -\Psi'_D\, I_z\, \nabla I.
$$

These are the Euler-Lagrange equations of a warping method that estimates only the increment between the first image and the warped second image.

- The outer fixed point iteration on $(u, v)$ is the warping loop. $I_z$ is the residual left after warping.
- Warping was motivated as a coarse-to-fine device: after the coarser levels, only an increment below one pixel per frame remains, whatever the total displacement.
- The non-linearised energy is multi-modal for large displacements. Coarse-to-fine solution is then needed to approximate its global minimum.
- So coarse-to-fine warping and the non-linearised model are equivalent in the setting above. Warping is a numerical approximation of one minimisation problem and does not change the model.

## Procedure

:::algorithm[Warping optical flow]
::input[Two frames, or a sequence; weights $\alpha$, $\gamma$; pre-smoothing $\sigma$; downsampling factor $\eta$.]
::output[Dense flow field $(u, v)$ in pixels per frame.]

1. Smooth the input with a Gaussian of standard deviation $\sigma$.
2. Build a pyramid that scales width and height by $\eta$ per level, down to the smallest usable image.
3. Set $(u, v) = (0, 0)$ at the coarsest level.
4. At each level, warp the second image to $\mathbf{x}+\mathbf{w}$ by bilinear interpolation and form the warped derivatives.
5. Set $(du, dv) = (0, 0)$.
6. Update $\Psi'_D$ and $\Psi'_S$ from the current $(du, dv)$.
7. Solve the linear system for a new $(du, dv)$ by Gauss-Seidel or SOR iterations, with reflecting boundary conditions.
8. Repeat steps 6 and 7 for the chosen number of inner iterations.
9. Add $(du, dv)$ to $(u, v)$, and repeat steps 4 to 8 until $(u, v)$ reaches a fixed point.
10. Interpolate $(u, v)$ to the next finer level, rescale it by the size ratio, and continue from step 4 until the finest level is done.
:::

# Implementation

One outer step in Rust for the two-frame form with spatial smoothness, where the caller warps, fills `Px` and adds the increment to the flow:

```rust
// Second image at x+w: derivatives ix..iyy; iz, ixz, iyz are second minus first.
struct Px { ix: f32, iy: f32, iz: f32, ixx: f32, ixy: f32, iyy: f32, ixz: f32, iyz: f32 }
fn dpsi(s2: f32) -> f32 { 0.5 / (s2 + 1e-6).sqrt() } // Psi'(s^2), eps = 0.001
/// One outer step, 2D form. p: fixed warp; du, dv start at 0; width w, len > 1.
fn outer_step(p: &[Px], u: &[f32], v: &[f32], du: &mut [f32], dv: &mut [f32],
              w: usize, alpha: f32, gamma: f32) {
    let n = p.len();
    let nb = |i: usize| [(i % w > 0).then(|| i - 1), (i % w + 1 < w).then(|| i + 1),
                         i.checked_sub(w), (i + w < n).then(|| i + w)];
    for _inner in 0..5 {
        let psi_s: Vec<f32> = (0..n).map(|i| {
            let [l, r, t, b] = nb(i).map(|j| j.unwrap_or(i));
            let g = |f: &[f32], d: &[f32]| (0.5 * (f[r] + d[r] - f[l] - d[l])).powi(2)
                                         + (0.5 * (f[b] + d[b] - f[t] - d[t])).powi(2);
            dpsi(g(u, du) + g(v, dv))
        }).collect();
        let psi_d: Vec<f32> = p.iter().zip(du.iter().zip(dv.iter())).map(|(q, (&a, &b))| {
            let z = q.iz + q.ix * a + q.iy * b;
            let zx = q.ixz + q.ixx * a + q.ixy * b; let zy = q.iyz + q.ixy * a + q.iyy * b;
            dpsi(z * z + gamma * (zx * zx + zy * zy))
        }).collect();
        for _sweep in 0..10 {
            for (i, q) in p.iter().enumerate() {
                let (mut sw, mut su, mut sv) = (0.0, 0.0, 0.0); // smoothness stencil
                for j in nb(i).into_iter().flatten() {
                    let c = alpha * 0.5 * (psi_s[i] + psi_s[j]);
                    sw += c;
                    su += c * (u[j] + du[j] - u[i]); sv += c * (v[j] + dv[j] - v[i]);
                }
                let m = |a: f32, ax: f32, ay: f32, b: f32, bx: f32, by: f32|
                    psi_d[i] * (a * b + gamma * (ax * bx + ay * by));
                let j12 = m(q.ix, q.ixx, q.ixy, q.iy, q.ixy, q.iyy);
                let ru = su - m(q.ix, q.ixx, q.ixy, q.iz, q.ixz, q.iyz) - j12 * dv[i];
                du[i] += 1.9 * (ru / (m(q.ix, q.ixx, q.ixy, q.ix, q.ixx, q.ixy) + sw) - du[i]);
                let rv = sv - m(q.iy, q.ixy, q.iyy, q.iz, q.ixz, q.iyz) - j12 * du[i];
                dv[i] += 1.9 * (rv / (m(q.iy, q.ixy, q.iyy, q.iy, q.ixy, q.iyy) + sw) - dv[i]);
            }
        }
    }
}
```

The paper fixes the model, the two iterations, bilinear warping and reflecting boundaries. The following choices are implementation conventions. The paper states none of the stencils, the relaxation factor, the out-of-image rule or the grey range, nor a pyramid filter, a coarsest size or the flow interpolation between levels.

- Image derivatives are central differences, computed on the second image before warping and then sampled bilinearly.
- Flow gradients are central differences with replicated edges. The diffusivity of a link is the mean of its two pixels, and links leaving the image are dropped.
- SOR uses relaxation factor 1.9 in row-major order, updating $du$ before $dv$.
- The caller sets all fields of `Px` to zero where $\mathbf{x}+\mathbf{w}$ leaves the image.
- The caller runs one outer step per level, whereas the paper's text iterates to a fixed point on each level.
- The paper's optimum for Yosemite with clouds, $\alpha = 80$ and $\gamma = 100$, was found with the spatio-temporal variant. It is used here for two frames, with grey values from 0 to 255 and the 5 inner and 10 SOR iterations of the paper's most accurate run. $\alpha$ scales with the grey range and $\gamma$ does not, so grey values from 0 to 1 need $\alpha = 80/255$.

# Remarks

- Gradient constancy makes the data term robust to grey value changes and is particularly helpful for translatory motion. Grey value constancy can be better suited to more complicated motion. Setting $\gamma = 0$, using quadratic penalties, linearising the data residual and keeping smoothness spatial gives the [Horn-Schunck](/atlas/horn-schunck) model.
- The penaliser is convex, so no continuation schedule is applied to it, unlike the redescending estimators of [Black-Anandan flow](/atlas/black-anandan-robust-flow). The energy remains non-convex through the image, and the pyramid is a heuristic for its global minimum. The model has no occlusion handling.
- Two-frame (spatial) results, average angular error at 100 % density: 2.46° on Yosemite with clouds and 1.59° without. The best literature results the paper lists are 4.69° (Mémin and Pérez) and 1.14° (Farnebäck's 2001 method) respectively.
- Sequence (spatio-temporal) results on the same data: 1.94° with clouds and 0.98° without. With clouds, halving or doubling one of $\alpha$, $\gamma$ and $\sigma$ at a time from 80, 100 and 0.8 keeps the error between 1.94° and 2.67°. Gaussian noise of standard deviation 40 raises it from 1.94° to 4.37°. On real images, a traffic sequence, the evaluation is only visual.
- Work per level grows with the product of outer iterations, inner iterations, SOR sweeps and pixels. For the spatio-temporal variant on Yosemite with clouds, on a 3.06 GHz Pentium 4, the paper reports 23.4 s per frame for 1.94° at $\eta = 0.95$ with 5 inner iterations, and 1.2 s per frame for 3.44° at $\eta = 0.75$ with 1 inner iteration. Both runs used 10 SOR iterations. The paper does not state the frame size.

# References

1. T. Brox, A. Bruhn, N. Papenberg, J. Weickert. *High Accuracy Optical Flow Estimation Based on a Theory for Warping.* ECCV, 2004. [doi:10.1007/978-3-540-24673-2_3](https://doi.org/10.1007/978-3-540-24673-2_3)
2. B. K. P. Horn, B. G. Schunck. *Determining Optical Flow.* Artificial Intelligence 17 (1–3), 1981. [hdl.handle.net/1721.1/6337](http://hdl.handle.net/1721.1/6337)
3. M. J. Black, P. Anandan. *The Robust Estimation of Multiple Motions: Parametric and Piecewise-Smooth Flow Fields.* Computer Vision and Image Understanding 63 (1), 1996. [doi:10.1006/cviu.1996.0006](https://doi.org/10.1006/cviu.1996.0006)
