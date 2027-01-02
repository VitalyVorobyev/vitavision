---
title: "TV-L1 Optical Flow"
date: 2027-01-01
summary: "Dense two-frame optical flow with an L1 data term and total variation of each flow component, solved by alternating a pointwise thresholding step with a dual denoising step inside a coarse-to-fine pyramid."
tags: ["optical-flow", "variational", "multi-scale", "real-time"]
domain: features
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [image-gradient, image-pyramid, optical-flow]
failureModes: []
sources:
  primary: zach2007-tvl1
  references: [horn1981-horn-schunck, brox2004-warping]
  notes: |
    Energy (Eq. 3, minimised as Eq. 12 with one TV term per component), linearised residual (§2.2),
    thresholding (Eq. 16), primal update (Eqs. 8, 14), dual update consistent with Eqs. 8 and 10,
    tau <= 1/8. Pyramid factor 2, one warp per level (§3.1). Values of lambda, theta, the tau used,
    intensity normalisation, border rules and resampling are implementation conventions.
relations:
  - type: alternative_formulation_of
    target: brox-warping-flow
    confidence: medium
    caution: "TV-L1 solves the non-smooth L1 terms by duality and thresholding; Brox smooths them and adds gradient constancy. The TV-L1 paper reports no comparison."
---

# Goal

Compute a dense flow field $u = (u_1, u_2)$ from two grayscale frames $I_0$ and $I_1$, such that $I_1(x + u(x)) \approx I_0(x)$ at every pixel $x$. The field minimises an energy with an $L^1$ penalty on the intensity difference and the total variation (TV) of each flow component, which allows discontinuities in the flow. Neither term is differentiable. An auxiliary field splits the problem into a thresholding step at each pixel and a denoising step for each flow component. Both use only a pixel and its nearest neighbours, which suits graphics processors.

# Algorithm

- $I_0, I_1$: input frames.
- $u$: flow from $I_0$ to $I_1$, with components $u_d$, $d \in \{1, 2\}$.
- $u_0$: flow about which $I_1$ is linearised.
- $v$: auxiliary flow, a close approximation of $u$.
- $p_d$: dual vector field of component $d$.
- $\lambda$: weight of the **data** term. A larger value follows the images more closely.
- $\theta$: small coupling constant between $u$ and $v$.
- $\tau$: time step of the dual iteration.

:::definition[TV-L1 energy]
Data term plus one total variation term per flow component.

$$
E(u) = \int_\Omega \Big( \lambda\, \big|I_0(x) - I_1(x + u(x))\big| + \sum_{d} |\nabla u_d| \Big)\, dx.
$$
:::

:::definition[Linearised residual]
First-order expansion of the intensity difference about $u_0$, with $\nabla I_1$ evaluated at $x + u_0$.

$$
\rho(u) = I_1(x + u_0) + \langle \nabla I_1,\, u - u_0 \rangle - I_0(x).
$$
:::

:::definition[Coupled energy]
Relaxation that separates the total variation from the data term.

$$
E_\theta(u, v) = \int_\Omega \Big( \sum_d |\nabla u_d| + \sum_d \frac{(u_d - v_d)^2}{2\theta} + \lambda\, |\rho(v)| \Big)\, dx.
$$
:::

$E_\theta$ is minimised by alternating over $v$ and $u$. The paper bases this derivation on Aujol et al. (2006).

## Thresholding step

With $u$ fixed, the minimum over $v$ is separate at each pixel and has a closed form.

:::definition[Thresholding step]
Move from $u$ along $\nabla I_1$ until the residual vanishes, by a step of at most $\lambda\theta |\nabla I_1|$ in length.

$$
v = u +
\begin{cases}
\lambda\theta\, \nabla I_1 & \text{if } \rho(u) < -\lambda\theta\, |\nabla I_1|^2, \\
-\lambda\theta\, \nabla I_1 & \text{if } \rho(u) > \lambda\theta\, |\nabla I_1|^2, \\
-\rho(u)\, \nabla I_1 / |\nabla I_1|^2 & \text{otherwise.}
\end{cases}
$$
:::

Where $\nabla I_1 = 0$ the third case is undefined, and an implementation sets $v = u$.

## Total variation step

With $v$ fixed, each component is a [Rudin-Osher-Fatemi denoising](/atlas/rof-total-variation-denoising) problem for $v_d$. It is solved with the dual fixed-point iteration of Chambolle (2004).

:::definition[Primal update]
The flow component follows from its dual field.

$$
u_d = v_d - \theta\, \mathrm{div}\, p_d.
$$
:::

:::definition[Dual update]
One step of the fixed-point iteration on the dual field, starting from $p_d = 0$, with $\tau \le 1/8$.

$$
p_d \leftarrow \frac{p_d - (\tau/\theta)\, \nabla u_d}{1 + (\tau/\theta)\, |\nabla u_d|}.
$$
:::

$\nabla$ uses forward differences and $\mathrm{div}$ backward differences, so that $\mathrm{div}$ is the negative adjoint of $\nabla$: $\langle \nabla u, p \rangle = -\langle u, \mathrm{div}\, p \rangle$. One border rule that keeps this identity on a $W \times H$ grid is

$$
\begin{aligned}
(\nabla u)^x_{i,j} &= u_{i+1,j} - u_{i,j}, & (\nabla u)^x_{W-1,j} &= 0, \\
(\mathrm{div}\, p)_{i,j} &= \big(p^x_{i,j} - p^x_{i-1,j}\big) + \big(p^y_{i,j} - p^y_{i,j-1}\big), & p^x_{-1,j} &= p^x_{W-1,j} = 0,
\end{aligned}
$$

and the same in $y$.

## Procedure

:::algorithm[TV-L1 optical flow]
::input[Grayscale frames $I_0$, $I_1$; parameters $\lambda$, $\theta$, $\tau$; iterations per level $K$.]
::output[Dense flow field $u$ from $I_0$ to $I_1$, in pixels.]

1. Build image pyramids of both frames with downsampling factor 2.
2. Set $u = 0$ at the coarsest level.
3. On each level, from coarse to fine, start from the flow of the coarser level, resampled and rescaled to the new grid.
4. Compute $\nabla I_1$ by central differences, set $u_0 = u$, and warp $I_1$ and $\nabla I_1$ to $x + u_0$, once per level.
5. Set $v = u$ and $p_d = 0$.
6. Repeat $K$ times: compute $v$ by the thresholding step, then $u_d = v_d - \theta\, \mathrm{div}\, p_d$, then the dual update of $p_d$.
7. Return $u$ of the finest level.
:::

The inner loop couples the two components only in the thresholding step.

## Settings

The paper fixes the pyramid factor, the single warp per level, the difference schemes and the bound on $\tau$. It gives no value for $\lambda$ or $\theta$ and does not state the $\tau$ used. The right column is one working choice of an implementation.

| Setting | Paper | Implementation choice |
|---|---|---|
| $\lambda$ | free parameter | 50 |
| $\theta$ | small constant | 0.3 |
| $\tau$ | at most 1/8 | 1/8 |
| Intensity range | not stated | $[0, 1]$ |
| Warps per level | 1 | 1 |
| Iterations per level $K$ | 50 to 250 | 50 |
| Coarsest image side | not stated | about 16 px |

The value of $\lambda$ is tied to the intensity range: images in $[0, 255]$ need $\lambda / 255$ for the same result. Further conventions of an implementation are a Gaussian filter before downsampling, differentiation of $I_1$ before warping, multiplication of the resampled flow by the size ratio, bilinear warping, and $\rho = 0$, $\nabla I_1 = 0$ where $x + u_0$ falls outside $I_1$.

# Implementation

The thresholding step at one pixel and the update of one flow component in Rust:

```rust
/// Thresholding step at one pixel: the auxiliary flow v.
/// `rho` is the linearised residual at u, `g` is the warped gradient of I1.
fn threshold(u: [f32; 2], rho: f32, g: [f32; 2], lambda: f32, theta: f32) -> [f32; 2] {
    let g2 = g[0] * g[0] + g[1] * g[1];
    if g2 < 1e-12 {
        return u; // flat pixel: the data term does not depend on v
    }
    // The three cases are one clamp of the step along g.
    let s = (-rho / g2).clamp(-lambda * theta, lambda * theta);
    [u[0] + s * g[0], u[1] + s * g[1]]
}

/// One flow component on a w-wide grid: u = v - theta div p, then the dual update.
fn tv_step(v: &[f32], u: &mut [f32], px: &mut [f32], py: &mut [f32], w: usize, theta: f32, tau: f32) {
    let n = v.len();
    for i in 0..n {
        // Backward differences, the negative adjoint of the gradient below.
        let (x, y) = (i % w, i / w);
        let right = if x + 1 < w { px[i] } else { 0.0 };
        let left = if x > 0 { px[i - 1] } else { 0.0 };
        let down = if i + w < n { py[i] } else { 0.0 };
        let up = if y > 0 { py[i - w] } else { 0.0 };
        u[i] = v[i] - theta * ((right - left) + (down - up));
    }
    for i in 0..n {
        // Forward differences, zero across the last column and row.
        let gx = if i % w + 1 < w { u[i + 1] - u[i] } else { 0.0 };
        let gy = if i + w < n { u[i + w] - u[i] } else { 0.0 };
        let k = tau / theta;
        let norm = 1.0 + k * gx.hypot(gy);
        px[i] = (px[i] - k * gx) / norm;
        py[i] = (py[i] - k * gy) / norm;
    }
}
```

# Remarks

- The work per iteration is linear in the number of pixels. With $K$ fixed and pyramid factor 2, all levels together cost less than $4/3$ of the finest level. The paper reports, on a GeForce Go 7900 GTX with 50 iterations per level, 34.1 fps at 256 × 256 and 9.3 fps at 512 × 512, and on a GeForce 7800 GS with the same setting 18 and 5 fps. These rates include texture upload and display (2007).
- Reported accuracy on Yosemite, frames 8 and 9: average angular error 2.85° at 50 iterations and 2.89° at 250 with the sky left out, and 5.06° and 3.27° with the sky included. The paper does not name the sequence variant. It compares with no other method and does not test illumination change, occlusion or noise.
- The regulariser treats the two components separately. Their sum charges an oblique motion step up to $\sqrt{2}$ times as much as an equally large axis-aligned one, so it is not invariant to a rotation of the flow vector.
- The linearisation holds only for a small remaining displacement, hence the pyramid. The linearised problem is convex, so one warp needs no continuation schedule. Several warps per level are an extension that the paper does not use.
- The data term compares raw intensities. A global brightness offset between the frames is not modelled and biases the flow. The regulariser fills textureless regions slowly.
- Squaring the intensity difference and each $|\nabla u_d|$ gives the [Horn-Schunck](/atlas/horn-schunck) energy, written with the residual not linearised. [Brox warping flow](/atlas/brox-warping-flow) instead smooths the $L^1$ terms, adds gradient constancy and couples the two components.

# References

1. C. Zach, T. Pock, H. Bischof. *A Duality Based Approach for Realtime TV-L1 Optical Flow.* DAGM Symposium on Pattern Recognition, 2007. [pdf](https://www.cvlibs.net/projects/autonomous_vision_survey/literature/Zach2007DAGM.pdf)
2. B. K. P. Horn, B. G. Schunck. *Determining Optical Flow.* Artificial Intelligence 17 (1–3), 1981. [hdl.handle.net/1721.1/6337](http://hdl.handle.net/1721.1/6337)
3. T. Brox, A. Bruhn, N. Papenberg, J. Weickert. *High Accuracy Optical Flow Estimation Based on a Theory for Warping.* ECCV 2004. [pdf](https://lmb.informatik.uni-freiburg.de/Publications/2004/Bro04a/brox_eccv04_of.pdf)
4. A. Chambolle. *An Algorithm for Total Variation Minimization and Applications.* Journal of Mathematical Imaging and Vision 20 (1–2), 2004. [doi:10.1023/B:JMIV.0000011325.36760.1e](https://doi.org/10.1023/B:JMIV.0000011325.36760.1e)
5. J.-F. Aujol, G. Gilboa, T. Chan, S. Osher. *Structure-Texture Image Decomposition: Modeling, Algorithms, and Parameter Selection.* International Journal of Computer Vision 67 (1), 2006. [doi:10.1007/s11263-006-4331-z](https://doi.org/10.1007/s11263-006-4331-z)
