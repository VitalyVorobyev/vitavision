---
title: "3D Gaussian Splatting"
date: 2027-01-01
summary: "Novel-view synthesis of a static scene from calibrated photos: anisotropic 3D Gaussians are fitted by gradient descent, with cloning, splitting and pruning, and a tile rasteriser blends their projections in depth order."
tags: ["optimization", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [radiance-fields, pinhole-camera-model, pose-estimation]
failureModes: []
sources:
  primary: kerbl2023-3dgs
  references: [mildenhall2020-nerf, schonberger2016-colmap]
  impl:
    repo: https://github.com/graphdeco-inria/gaussian-splatting
    commit: 54c035f7834b564019656c3e3fcc3646292f727d
    files:
      - arguments/__init__.py
      - train.py
      - scene/gaussian_model.py
  notes: |
    Kerbl et al., ACM TOG 42(4), 2023, arXiv 2308.04079v1. Compositing (Sec. 2.3,
    Eqs. 1-3); Gaussian, projection and covariance (Sec. 4, Eqs. 4-6); loss
    (Sec. 5.1, Eq. 7); density control (Sec. 5.2); rasteriser (Sec. 6, App. C);
    warm-ups (Sec. 7.1); results (Sec. 7.2, Table 1); ablations (Table 3);
    limits (Sec. 7.4); R(q) (App. A, Eq. 10). The Jacobian of the pinhole
    projection is not written in the paper. sources.impl pins the commit of the
    default values; its licence allows non-commercial research and evaluation
    only, and no code is taken from it.
relations:
  - type: alternative_formulation_of
    target: nerf
    confidence: medium
    caution: "Same compositing sum; explicit Gaussians and rasterisation instead of a network sampled along rays."
---

# Goal

Fit a [radiance field](/atlas/radiance-fields) of a static scene and render it from new viewpoints in real time. The input is a set of photographs with calibrated cameras and the sparse point cloud that structure from motion produces with them. The output is a set of anisotropic 3D Gaussians, each with a position, a covariance, an opacity and view-dependent colour, together with a renderer. The scene contains no neural network. An image is formed by projecting each Gaussian to a 2D splat and alpha-blending the splats in depth order.

# Algorithm

Let $\mathbf{x}_w$ denote a point in world coordinates.
Let $\boldsymbol\mu \in \mathbb{R}^3$ denote the mean of a Gaussian, in world coordinates.
Let $\mathbf{s} = (s_x, s_y, s_z)$ denote its scales and $q = (q_r, q_i, q_j, q_k)$ its unit quaternion, real part first.
Let $\alpha$ denote its opacity and $\mathbf{c}$ its colour for the current viewing direction.
Let $R_W$ and $\mathbf{t}$ denote the rotation and translation from world to camera coordinates.
Let $f_x, f_y, c_x, c_y$ denote the focal lengths and principal point in pixels.
Let $\mathbf{u}$ denote a pixel position.

## What a Gaussian stores

| Quantity | Stored parameters | Value used |
|---|---|---|
| Position | 3 | $\boldsymbol\mu$ |
| Scale | 3 | $\mathbf{s} = \exp(\text{stored})$ |
| Rotation | quaternion, 4 | normalised to unit length |
| Opacity | 1 | $\alpha = \operatorname{sigmoid}(\text{stored})$ |
| Colour | spherical harmonic (SH) coefficients, 4 bands | view-dependent $\mathbf{c}$ |

Four bands are 16 coefficients per colour channel. With three channels this is 59 numbers per Gaussian.

## Shape

:::definition[Gaussian]
The unnormalised density around the mean, with peak value 1. The opacity multiplies it.

$$
G(\mathbf{x}) = \exp\!\left(-\tfrac12 (\mathbf{x}-\boldsymbol\mu)^{\mathsf T} \Sigma^{-1} (\mathbf{x}-\boldsymbol\mu)\right).
$$
:::

:::definition[Covariance]
Built from a rotation and a scaling, so that gradient steps cannot make it indefinite.

$$
\Sigma = R\,S\,S^{\mathsf T} R^{\mathsf T}, \qquad S = \operatorname{diag}(\mathbf{s}), \qquad R = R(q).
$$
:::

The scales are the standard deviations along the three axes of the ellipsoid. The rotation matrix of a unit quaternion is

$$
R(q) = \begin{pmatrix}
1-2(q_j^2+q_k^2) & 2(q_iq_j-q_rq_k) & 2(q_iq_k+q_rq_j) \\
2(q_iq_j+q_rq_k) & 1-2(q_i^2+q_k^2) & 2(q_jq_k-q_rq_i) \\
2(q_iq_k-q_rq_j) & 2(q_jq_k+q_rq_i) & 1-2(q_i^2+q_j^2)
\end{pmatrix}.
$$

## Projection

The paper fixes neither the camera axes nor the intrinsics. This page uses a [pinhole camera](/atlas/pinhole-camera-model) with $\mathbf{x}_c = R_W \mathbf{x}_w + \mathbf{t} = (x, y, z)$, where $+z$ points forward, image $x$ points right, image $y$ points down and image coordinates are in pixels.

:::definition[Splat centre]
The projection of the mean, with $(x, y, z)$ the camera coordinates of $\boldsymbol\mu$.

$$
\mathbf{m} = \left(f_x\,\frac{x}{z} + c_x,\;\; f_y\,\frac{y}{z} + c_y\right).
$$
:::

:::definition[Projected covariance]
The $2 \times 2$ covariance of the splat, from the Jacobian $J$ of the projection at the mean.

$$
\Sigma' = J\,R_W\,\Sigma\,R_W^{\mathsf T} J^{\mathsf T}, \qquad
J = \begin{pmatrix} f_x/z & 0 & -f_x x/z^2 \\ 0 & f_y/z & -f_y y/z^2 \end{pmatrix}.
$$
:::

The paper writes $\Sigma' = J W \Sigma W^{\mathsf T} J^{\mathsf T}$ with a viewing transformation $W$ and drops the third row and column; it does not write $J$. $\Sigma'$ is a first-order approximation, since the exact projection of a 3D Gaussian is not Gaussian. With other axis directions $J$ must be the Jacobian of that projection: whole rows of $J$ change sign, never a single column.

## Compositing

:::definition[Splat opacity]
The opacity of Gaussian $i$ at a pixel. The paper describes it in words as the projected Gaussian times the learned opacity.

$$
a_i(\mathbf{u}) = \alpha_i \exp\!\left(-\tfrac12 (\mathbf{u}-\mathbf{m}_i)^{\mathsf T} \Sigma_i'^{-1} (\mathbf{u}-\mathbf{m}_i)\right).
$$
:::

:::definition[Pixel colour]
Front-to-back blending of the Gaussians that cover the pixel, sorted by increasing depth.

$$
C(\mathbf{u}) = \sum_i \mathbf{c}_i\, a_i \prod_{j<i} (1 - a_j).
$$
:::

Volume rendering along a ray has the same sum, with $a_i = 1 - \exp(-\sigma_i \delta_i)$ for a density $\sigma_i$ over an interval $\delta_i$. Here $a_i$ does not come from a density or an interval.

## Loss

:::definition[Photometric loss]
A weighted sum of an $L_1$ term and a structural dissimilarity term between the rendered and the training image.

$$
\mathcal{L} = (1-\lambda)\,\mathcal{L}_1 + \lambda\,\mathcal{L}_{\text{D-SSIM}}, \qquad \lambda = 0.2.
$$
:::

The paper does not define D-SSIM. Gradients are derived explicitly rather than by automatic differentiation. The position $\boldsymbol\mu$ acts on a pixel through $\mathbf{m}$ and also through $J$.

## Density control

| Rule | Condition | Action |
|---|---|---|
| Select for densification | every 100 iterations after a warm-up; mean magnitude of the view-space position gradient above $\tau_{pos} = 0.0002$ | clone or split |
| Clone (under-reconstruction) | selected and small, $\lVert S \rVert \le \tau_S$ | add a copy of the same size, moved along the positional gradient |
| Split (over-reconstruction) | selected and large, $\lVert S \rVert > \tau_S$ | replace by two, scales divided by 1.6, positions sampled from the original Gaussian |
| Prune transparent | $\alpha < \epsilon_\alpha$ | remove |
| Prune large | very large in world space or large footprint in view space, checked periodically | remove |
| Reset opacity | every 3000 iterations | set $\alpha$ close to zero |

The paper does not state $\tau_S$, $\epsilon_\alpha$, the size thresholds, the reset value, the clone step, the first and last densification iteration, or the units of the gradient. The reset limits the growth in the number of Gaussians caused by floaters near the input cameras.

## Tile rasteriser

The screen is split into $16 \times 16$ pixel tiles. Gaussians whose 99% confidence region misses the view frustum are culled, and a guard band rejects those at extreme positions. Each remaining splat is instantiated once per tile it overlaps, and one GPU radix sort orders all instances by tile and view-space depth. Each pixel blends the list of its tile front to back and stops at saturation. There is no sort per pixel, so the blending order is approximate in some configurations. The backward pass walks the same lists back to front and recovers the transmittance in front of splat $i$ as $T_i = T_{i+1}/(1-a_i)$. No limit is set on how many Gaussians per pixel receive gradients. The paper's appendix adds three safeguards to the blending: skip $a_i < 1/255$, clamp $a_i$ at 0.99, and stop before the accumulated opacity exceeds 0.9999.

## Procedure

:::algorithm[3D Gaussian Splatting optimisation]
::input[Training images; camera intrinsics and poses; sparse SfM points.]
::output[Set of 3D Gaussians with position, scale, rotation, opacity and SH coefficients.]

1. Create one Gaussian at each SfM point, isotropic, with axes equal to the mean distance to the three closest points.
2. Sample one training view, cull, project, sort and blend.
3. Evaluate $\mathcal{L}$ and update all parameters with Adam, with an exponential decay schedule for the position learning rate.
4. Every 100 iterations after the warm-up, prune, clone and split.
5. Every 3000 iterations, reset the opacities.
6. Repeat from step 2 for 7000 or 30 000 iterations.
:::

Two warm-ups apply. Training starts at a 4 times smaller image resolution and upsamples after 250 and after 500 iterations. Colour starts with the zero-order SH term, and one band is added after every 1000 iterations.

```mermaid
flowchart TB
    A["SfM cameras<br/>and points"] --> B["Project, sort,<br/>blend"]
    B --> C["Loss and<br/>Adam step"]
    C --> D["Density<br/>control"]
    D --> B
```

# Implementation

The covariance and its projection in Rust, with the camera convention above:

```rust
type V3 = [f64; 3];
type M3 = [V3; 3];
// World-to-camera x_c = r x_w + t. Camera axes: +z forward, x right, y down. Pixels.
struct Camera { r: M3, t: V3, f: [f64; 2], c: [f64; 2] }

fn dot(a: V3, b: V3) -> f64 { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }

/// Sigma = R S S^T R^T. q = (real, i, j, k); s = standard deviations along the axes.
fn covariance(q: [f64; 4], s: V3) -> M3 {
    let n = q.iter().map(|v| v * v).sum::<f64>().sqrt().max(1e-12);
    let [w, x, y, z] = q.map(|v| v / n);
    let r = [
        [1.0 - 2.0 * (y * y + z * z), 2.0 * (x * y - w * z), 2.0 * (x * z + w * y)],
        [2.0 * (x * y + w * z), 1.0 - 2.0 * (x * x + z * z), 2.0 * (y * z - w * x)],
        [2.0 * (x * z - w * y), 2.0 * (y * z + w * x), 1.0 - 2.0 * (x * x + y * y)],
    ];
    let m = r.map(|row| [row[0] * s[0], row[1] * s[1], row[2] * s[2]]); // M = R S
    m.map(|a| m.map(|b| dot(a, b))) // M M^T
}

/// Splat centre, covariance [xx, xy, yy] in px^2, and depth.
/// `None` if the mean is not beyond the near plane `near` > 0.
fn project(cam: &Camera, mu: V3, sigma: M3, near: f64) -> Option<([f64; 2], V3, f64)> {
    let [x, y, z]: V3 = std::array::from_fn(|i| dot(cam.r[i], mu) + cam.t[i]);
    if !(z > near) { return None; } // also rejects NaN
    let [fx, fy] = cam.f;
    let j = [[fx / z, 0.0, -fx * x / (z * z)], [0.0, fy / z, -fy * y / (z * z)]];
    // U = J R_W, Sigma' = U Sigma U^T
    let u = j.map(|g| -> V3 { std::array::from_fn(|k| dot(g, cam.r.map(|row| row[k]))) });
    let su = u.map(|a| sigma.map(|row| dot(row, a)));
    let cov = [dot(u[0], su[0]), dot(u[0], su[1]), dot(u[1], su[1])];
    Some(([fx * x / z + cam.c[0], fy * y / z + cam.c[1]], cov, z))
}
```

One pixel in Rust, for splats already sorted by the depth of their means:

```rust
struct Splat { m: [f64; 2], cov: [f64; 3], opacity: f64, rgb: [f64; 3] }

const RIDGE: f64 = 1e-6; // px^2, keeps a flat or point-like splat invertible

/// Blend splats sorted by increasing depth at pixel `u`.
/// Returns the colour and the transmittance left for the background.
fn composite(splats: &[Splat], u: [f64; 2]) -> ([f64; 3], f64) {
    let (mut colour, mut t) = ([0.0; 3], 1.0);
    for s in splats {
        let (a, b, c) = (s.cov[0] + RIDGE, s.cov[1], s.cov[2] + RIDGE);
        let det = a * c - b * b;
        if !(det > 0.0) { continue; }
        let (dx, dy) = (u[0] - s.m[0], u[1] - s.m[1]);
        let d2 = (c * dx * dx - 2.0 * b * dx * dy + a * dy * dy) / det;
        let alpha = s.opacity * (-0.5 * d2).exp();
        if !(alpha >= 1.0 / 255.0) { continue; } // skip, also NaN
        let alpha = alpha.min(0.99); // clamp
        if t * (1.0 - alpha) < 1e-4 { break; } // accumulated opacity stays <= 0.9999
        for k in 0..3 { colour[k] += t * alpha * s.rgb[k]; }
        t *= 1.0 - alpha;
    }
    (colour, t)
}
```

Sorting by the depth of the mean, the near plane and the term `RIDGE` are conventions of this snippet, not statements of the paper.

## Defaults of the official code

The paper states no learning rates. The [authors' code at commit 54c035f](https://github.com/graphdeco-inria/gaussian-splatting/tree/54c035f7834b564019656c3e3fcc3646292f727d) sets the values below. They are repository defaults at that commit, not statements of the paper.

:::warning
The code and its rasteriser submodule are under the Gaussian-Splatting License of Inria and MPII. It allows only non-commercial use, for research or evaluation. Commercial use needs the prior consent of the licensors, requested from Inria. It is not an open-source licence.
:::

| Setting | Default |
|---|---|
| Iterations | 30 000 |
| Position learning rate | $1.6 \cdot 10^{-4}$ to $1.6 \cdot 10^{-6}$, log-linear over 30 000 steps, times the scene extent |
| Scene extent | 1.1 times the largest distance of a camera centre from their mean |
| SH learning rate | $2.5 \cdot 10^{-3}$ for degree 0; 1/20 of it for higher degrees |
| Opacity, scale, rotation learning rates | 0.025, $5 \cdot 10^{-3}$, $10^{-3}$ |
| Adam $\epsilon$ | $10^{-15}$ |
| Densification | every 100 iterations, after 500 and before 15 000 |
| Gradient threshold | $2 \cdot 10^{-4}$ on the mean norm of the gradient for the 2D mean in normalised screen units ($-1$ to $1$), over the iterations since the last densification in which the Gaussian was visible |
| Split instead of clone | largest scale above 0.01 times the extent |
| Pruning | at each densification: opacity below 0.005; after iteration 3000 also scale above 0.1 times the extent. A limit of 20 px on the screen radius is set too, but has no effect, because the stored radii are zeroed just before the test |
| Opacity reset | every 3000 iterations before 15 000, to $\min(\alpha, 0.01)$; also at iteration 500 with a white background |
| Initial values | opacity 0.1, identity rotation, SH degree 0 from the SfM colour, other SH coefficients 0 |
| SH degree | 3, one degree more every 1000 iterations |
| Loss | $0.8\,L_1 + 0.2\,(1 - \mathrm{SSIM})$, $11 \times 11$ Gaussian window, $\sigma = 1.5$ |
| Background | black, unless `--white_background` is set |
| Input size | images wider than 1600 px are scaled to 1600 px |

The opacity learning rate was 0.05 at commit ba43a8c (3 August 2023), the last one before the arXiv version. It is the only shared default that differs. The code also departs from the paper's description:

- The initial scale is the root of the mean squared distance to three neighbours.
- A clone stays at the position of its source; there is no explicit step along the gradient.
- The rasteriser adds 0.3 px² to the diagonal of $\Sigma'$ and limits $x/z$ and $y/z$ in $J$ to 1.3 times the tangent of half the field of view.
- The training script has no low-resolution warm-up.

## Reported results

The authors' stated target is rendering at 30 fps or more at 1080p. The table gives their models after 30 000 iterations on an A6000 GPU. Every 8th photograph is held out for testing, and values are means over the scenes of each set. Images keep the resolution of each data set, which the paper does not list.

| Data set | PSNR (dB) | SSIM | LPIPS | Training time | Rendering (fps) | Model size |
|---|---|---|---|---|---|---|
| Mip-NeRF360, 9 scenes | 27.21 | 0.815 | 0.214 | 41 min 33 s | 134 | 734 MB |
| Tanks&Temples, 2 scenes | 23.14 | 0.841 | 0.183 | 26 min 54 s | 154 | 411 MB |
| Deep Blending, 2 scenes | 29.41 | 0.903 | 0.243 | 36 min 2 s | 137 | 676 MB |

On the Mip-NeRF360 data set, the Mip-NeRF360 paper's own values are PSNR 27.69 dB, SSIM 0.792 and LPIPS 0.237, which Kerbl et al. copied into their table: the Gaussians are better in SSIM and LPIPS and worse in PSNR. Kerbl et al. trained Mip-NeRF360 themselves for 12 hours on four A100 GPUs, which they count as 48 GPU hours.

# Remarks

- The authors name these limits: artifacts in poorly observed regions; elongated or splotchy Gaussians; and occasional popping where the optimisation creates large Gaussians. They give two causes of the popping: the rejection by the guard band and sudden changes of the depth order in blending. No regularisation is applied.
- Memory use is significantly higher than for NeRF-based methods. The real scenes of the paper take 1 to 5 million Gaussians. Rendering needs the model plus 30 to 500 MB for the rasteriser, and training in the authors' prototype can exceed 20 GB of GPU memory on large scenes. Very large scenes can need a lower position learning rate.
- The scene must be static. Camera parameters are inputs from [structure from motion](/atlas/colmap), and the paper describes no refinement of them.
- The synthetic Blender set needs no SfM points: from 100 000 random Gaussians the mean PSNR over its 8 scenes is 33.32 dB (white background, 30 000 iterations). On real scenes random initialisation costs quality, mainly in the background: 20.42 dB against 26.05 dB from SfM points (mean of Truck, Garden and Bicycle, 30 000 iterations, downsampled inputs).
- For the choice between this method and Instant NGP, see [When to choose Instant NGP over 3D Gaussian Splatting](/atlas/instant-ngp#when-to-choose-instant-ngp-over-3d-gaussian-splatting).

# References

1. B. Kerbl, G. Kopanas, T. Leimkühler, G. Drettakis. *3D Gaussian Splatting for Real-Time Radiance Field Rendering.* ACM Transactions on Graphics, 42(4), 2023. [arxiv:2308.04079](https://arxiv.org/abs/2308.04079)
2. B. Mildenhall, P. P. Srinivasan, M. Tancik, J. T. Barron, R. Ramamoorthi, R. Ng. *NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis.* European Conference on Computer Vision (ECCV), 2020. [arxiv:2003.08934](https://arxiv.org/abs/2003.08934)
3. J. L. Schönberger, J.-M. Frahm. *Structure-from-Motion Revisited.* IEEE Conference on Computer Vision and Pattern Recognition (CVPR), 2016. [doi:10.1109/CVPR.2016.445](https://doi.org/10.1109/CVPR.2016.445)
