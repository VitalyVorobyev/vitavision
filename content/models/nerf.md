---
title: "NeRF"
date: 2027-01-01
summary: "Novel-view synthesis of one static scene: a fully connected network maps position and viewing direction to colour and density, volume rendering composites samples along each camera ray, and the weights are fitted to posed photos."
tags: ["deep-learning", "optimization"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
params: "593,924 per network, two networks (our count from the layer widths, with biases; the paper states no count); 5 MB of weights per scene"
prerequisites: [radiance-fields, positional-encoding, pinhole-camera-model]
failureModes: []
implementations:
  - role: official
    repo: https://github.com/bmild/nerf
    commit: 14c55567a6d0fbd75d3fd12b0411f98160ba3237
    framework: tensorflow
    license: MIT
sources:
  primary: mildenhall2020-nerf
  references:
    - muller2022-instant-ngp
    - schonberger2016-colmap
  notes: |
    Mildenhall et al., arXiv 2003.08934v2. Field (Sec. 3), network (Fig. 7,
    App. A), volume rendering and quadrature (Sec. 4, Eqs. 1-3), positional
    encoding (Sec. 5.1, Eq. 4), hierarchical sampling (Sec. 5.2, Eq. 5), loss
    and optimisation (Sec. 5.3, Eq. 6), bounds and cost (App. A), NDC (App. C),
    data and results (Secs. 6.1-6.4, Tables 1-2, Tables 3-5). Parameter count
    is computed from the layer widths. Code defaults are properties of
    bmild/nerf at 14c5556, which the paper does not name.
relations:
  - type: extended_by
    target: instant-ngp
    confidence: medium
    caution: "Holds for Instant-NGP's NeRF application; the hash encoding itself is a general input encoding, also used for images, SDFs and radiance caching."
---

# Motivation

Synthesise new views of one static scene from photographs. The input is a set of RGB images with their camera poses, intrinsic parameters and scene bounds. The output is an image from any new viewpoint. The scene is stored as a [radiance field](/atlas/radiance-fields): a continuous function from a 3D position and a viewing direction to a colour and a volume density. This function is the weights of a fully connected network, with no voxel grid or mesh. Rendering is differentiable, so the weights are fitted to the input images by gradient descent. One model is optimised per scene, with no training across scenes.

# Architecture

**Family & shape.** Two fully connected networks of the same architecture, coarse and fine. Each maps a position $\mathbf x$ and a unit viewing direction $\mathbf d$ to a colour and a density:

$$
F_\Theta : (\mathbf x, \mathbf d) \mapsto (\mathbf c, \sigma), \qquad \mathbf c \in [0,1]^3, \quad \sigma \ge 0.
$$

The density $\sigma$ depends on $\mathbf x$ only. The colour $\mathbf c$ depends on $\mathbf x$ and $\mathbf d$. This restriction is meant to keep the geometry consistent across views.

*Camera poses.* They are not estimated by the model. The synthetic scenes come with ground-truth poses, intrinsics and bounds. For the real scenes these are estimated with [COLMAP](/atlas/colmap).

**Blocks.** The position and the direction are first mapped by a fixed [positional encoding](/atlas/positional-encoding) $\gamma$.

:::definition[Positional encoding of a coordinate]
Applied separately to each of the three coordinates of $\mathbf x$, scaled to $[-1,1]$, and to each of the three components of $\mathbf d$.

$$
\gamma(p) = \big(\sin(2^0\pi p), \cos(2^0\pi p), \ldots, \sin(2^{L-1}\pi p), \cos(2^{L-1}\pi p)\big).
$$
:::

The number of frequencies is $L = 10$ for $\mathbf x$, which gives 60 values, and $L = 4$ for $\mathbf d$, which gives 24. The raw coordinates are not appended. The lowest frequency has period 2, so the scaling to $[-1,1]$ matters. The encoding counters the bias of deep networks towards low-frequency functions.

| Stage | Input | Output | Activation |
|---|---|---|---|
| Layers 1 to 5 | $\gamma(\mathbf x)$, 60 values | 256 | ReLU |
| Skip connection | output of layer 5 and $\gamma(\mathbf x)$ | 316 | none |
| Layers 6 to 8 | 316, then 256 | 256 | ReLU |
| Layer 9 | 256 | $\sigma$ | ReLU |
| Layer 9 | 256 | feature, 256 | none |
| View layer | feature and $\gamma(\mathbf d)$, 280 values | 128 | ReLU |
| Colour layer | 128 | RGB, 3 | sigmoid |

Density is read at layer 9, before the viewing direction enters. Colour is read at the last layer. The skip connection follows the DeepSDF architecture.

*Volume rendering.* A camera ray of a [pinhole camera](/atlas/pinhole-camera-model) is $\mathbf r(t) = \mathbf o + t\mathbf d$, with near and far bounds $t_n$ and $t_f$. The density is the differential probability that the ray terminates at a point. $T(t)$ is the probability that the ray travels from $t_n$ to $t$ without terminating.

:::definition[Volume rendering integral]
The expected colour of the ray.

$$
\begin{aligned}
C(\mathbf r) &= \int_{t_n}^{t_f} T(t)\,\sigma(\mathbf r(t))\,\mathbf c(\mathbf r(t), \mathbf d)\,dt, \\
T(t) &= \exp\!\left(-\int_{t_n}^{t} \sigma(\mathbf r(s))\,ds\right).
\end{aligned}
$$
:::

The integral is estimated from samples. The range $[t_n, t_f]$ is cut into $N$ equal bins, and one depth is drawn uniformly in each:

$$
t_i \sim \mathcal U\!\left[t_n + \tfrac{i-1}{N}(t_f - t_n),\; t_n + \tfrac{i}{N}(t_f - t_n)\right], \qquad i = 1, \ldots, N.
$$

Over the optimisation, the network is therefore evaluated at continuous positions.

:::definition[Quadrature of the rendering integral]
With $\delta_i = t_{i+1} - t_i$ the distance between adjacent samples:

$$
\begin{aligned}
\hat C(\mathbf r) &= \sum_{i=1}^{N} w_i\,\mathbf c_i, \qquad w_i = T_i\,\big(1 - e^{-\sigma_i\delta_i}\big), \\
T_i &= \exp\!\left(-\sum_{j=1}^{i-1} \sigma_j\delta_j\right).
\end{aligned}
$$
:::

This is alpha compositing with $\alpha_i = 1 - e^{-\sigma_i\delta_i}$ and $T_i = \prod_{j<i}(1-\alpha_j)$. The weights sum to $1 - \exp(-\sum_i \sigma_i\delta_i) \le 1$.

*The last interval.* $\delta_N$ would need a sample $t_{N+1}$, which is not defined, and the paper does not state what is used. Any value is an implementation convention. Ending the interval at the far bound uses $\delta_N = t_f - t_N$. A very large value instead gives all the remaining transmittance to the last sample whenever $\sigma_N > 0$. That is harmless if the density there is zero or the scene has an opaque background. If density remains at $t_f$, the estimate does not converge to the integral above.

The quadrature in NumPy, with both conventions. The sum starts at $t_1$, so the stretch from $t_n$ to $t_1$ is not counted.

```python
import numpy as np

def render_ray(t, sigma, rgb, t_far, last="far"):
    """t: (N,) sorted depths, unit ray direction; sigma: (N,) >= 0; rgb: (N, 3)."""
    # The last interval is a convention, not part of the method's definition:
    #   "far": it ends at the far bound;  "open": 1e10, as in the official code.
    delta_last = {"far": t_far - t[-1], "open": 1e10}[last]
    delta = np.append(np.diff(t), delta_last)
    tau = sigma * delta                                  # optical depth per interval
    T = np.exp(-np.cumsum(np.append(0.0, tau)))          # N + 1 transmittances
    w = T[:-1] * -np.expm1(-tau)                         # T_i (1 - exp(-sigma_i delta_i))
    return w, w @ rgb, T[-1]                             # weights, colour, light left
```

*Hierarchical sampling.* The coarse weights decide where the fine network is evaluated.

:::algorithm[Coarse and fine sampling of one ray]
::input[Ray, bounds $t_n$ and $t_f$, coarse and fine networks, $N_c = 64$, $N_f = 128$.]
::output[Colours $\hat C_c$ and $\hat C_f$.]

1. Draw $N_c$ stratified depths and evaluate the coarse network there.
2. Compute the weights $w_i$ and the coarse colour $\hat C_c = \sum_i w_i \mathbf c_i$.
3. Normalise the weights, $\hat w_i = w_i / \sum_j w_j$, into a piecewise-constant probability density along the ray.
4. Draw $N_f$ further depths from it by inverse transform sampling.
5. Evaluate the fine network at all $N_c + N_f$ depths, sorted, and render $\hat C_f$ by the same quadrature.
:::

The procedure allocates samples to visible content. The samples form a non-uniform discretisation of the whole ray, not independent estimates of the integral. The paper does not say how the bins of the density are placed around the coarse samples. It does not say whether gradients pass through the fine depths.

Each ray takes 64 queries of the coarse network and $64 + 128 = 192$ queries of the fine network, 256 in all. The counts are the same in training and at test time.

*Normalised device coordinates (NDC).* The real forward-facing scenes have content from a near distance to infinity. NDC map this depth range into $[-1,1]$, with disparity in place of metric depth. The camera looks along $-z$. The ray origin is first moved to the near plane $z = -n$, by $t = -(n + o_z)/d_z$. With the far bound at infinity, the ray $\mathbf o' + t'\mathbf d'$ in NDC is

$$
\begin{aligned}
o'_x &= -\frac{f}{W/2}\,\frac{o_x}{o_z}, & d'_x &= -\frac{f}{W/2}\left(\frac{d_x}{d_z} - \frac{o_x}{o_z}\right), \\
o'_y &= -\frac{f}{H/2}\,\frac{o_y}{o_z}, & d'_y &= -\frac{f}{H/2}\left(\frac{d_y}{d_z} - \frac{o_y}{o_z}\right), \\
o'_z &= 1 + \frac{2n}{o_z}, & d'_z &= -\frac{2n}{o_z}.
\end{aligned}
$$

Here $\mathbf o$ is the shifted origin, $f$ the focal length in pixels, and $W \times H$ the image size. The formulas assume one focal length and a principal point at the image centre. Sampling $t'$ linearly from 0 to 1 samples disparity linearly from $n$ to infinity, with $t' = 1 - n/Z$ at depth $Z = -z$. Straight lines stay straight under this projective map, but only lines parallel to the image plane stay parallel. The rays of a camera centred in the plane $z = 0$ become parallel in NDC. The paper does not say how $\delta_i$ is measured in NDC.

**Training.**

:::definition[Photometric loss]
Squared colour error of both networks, summed over the set $\mathcal R$ of rays in a batch. $C(\mathbf r)$ is the observed pixel colour.

$$
\mathcal L = \sum_{\mathbf r \in \mathcal R} \Big[ \big\lVert \hat C_c(\mathbf r) - C(\mathbf r) \big\rVert_2^2 + \big\lVert \hat C_f(\mathbf r) - C(\mathbf r) \big\rVert_2^2 \Big].
$$
:::

The coarse term is kept so that the coarse weights can place the fine samples.

| Setting | Value in the paper |
|---|---|
| Rays per batch | 4096, drawn at random from all pixels of the scene |
| Optimiser | Adam, $\beta_1 = 0.9$, $\beta_2 = 0.999$, $\epsilon = 10^{-7}$ |
| Learning rate | $5\times10^{-4}$, decaying exponentially to $5\times10^{-5}$ |
| Iterations per scene | about 100k to 300k |
| Training time per scene | about 1 to 2 days on one NVIDIA V100 |
| Density noise, real scenes only | Gaussian, zero mean, unit variance, added to $\sigma$ before the ReLU |
| Framework | TensorFlow |

*Data sets.*

| Data set | Scenes | Views per scene | Resolution |
|---|---|---|---|
| Diffuse Synthetic 360° (DeepVoxels) | 4 Lambertian objects | 479 input, 1000 test | 512×512 |
| Realistic Synthetic 360° | 8 path-traced non-Lambertian objects | 100 input, 200 test | 800×800 |
| Real Forward-Facing | 8 handheld cellphone captures | 20 to 62, 1/8 held out | 1008×756 |

*Results* (Table 1). Each entry is PSNR in dB / SSIM / LPIPS, a mean over the scenes on held-out views. PSNR and SSIM are better when higher, LPIPS when lower. The paper does not give the implementation of the metrics.

| Method | Diffuse Synthetic | Realistic Synthetic | Real Forward-Facing |
|---|---|---|---|
| SRN | 33.20 / 0.963 / 0.073 | 22.26 / 0.846 / 0.170 | 22.84 / 0.668 / 0.378 |
| Neural Volumes | 29.62 / 0.929 / 0.099 | 26.05 / 0.893 / 0.160 | not run |
| LLFF | 34.38 / 0.985 / 0.048 | 24.88 / 0.911 / 0.114 | 24.13 / 0.798 / 0.212 |
| NeRF | 40.15 / 0.991 / 0.023 | 31.01 / 0.947 / 0.081 | 26.50 / 0.811 / 0.250 |

- The compared methods are Scene Representation Networks (SRN), Neural Volumes and Local Light Field Fusion (LLFF).
- SRN was evaluated at 512×512 on the synthetic and 504×376 on the real data, which is a lower resolution than that of the other methods on Realistic Synthetic and Real Forward-Facing.
- LLFF is a pretrained network applied to new scenes. The other methods are optimised per scene.
- Neural Volumes needs an object inside a bounded volume, so it has no real-data entry.
- Per scene the ordering is not uniform. LLFF has the lower LPIPS on seven of the eight real scenes.

*Ablation* (Table 2), means over the eight Realistic Synthetic scenes. The last two rows also scale the maximum frequency for $\mathbf d$ in proportion.

| Variant | PSNR (dB) | SSIM | LPIPS |
|---|---|---|---|
| Complete | 31.01 | 0.947 | 0.081 |
| No positional encoding | 28.77 | 0.924 | 0.108 |
| No view dependence | 27.66 | 0.925 | 0.117 |
| No hierarchical sampling (256 samples, one network) | 30.06 | 0.938 | 0.109 |
| 50 input images | 29.79 | 0.940 | 0.096 |
| 25 input images | 27.78 | 0.925 | 0.107 |
| $L = 5$ for $\mathbf x$ | 30.59 | 0.944 | 0.088 |
| $L = 15$ for $\mathbf x$ | 30.81 | 0.946 | 0.096 |

**Complexity.** The weights take 5 MB per scene. The paper states no parameter count; counted from the layer widths with biases, each network has 593,924. A synthetic image has 640k rays and a real one 762k. One frame takes 150 to 200 million network queries, about 30 s on an NVIDIA V100.

# Implementations

The paper names no repository for NeRF itself; `bmild/nerf` is the TensorFlow code under the first author's account, MIT licence. Its code and paper configurations differ from the paper, or fill gaps in it, as follows.

| Item | Paper | Code at `14c5556` |
|---|---|---|
| Encoding | $\sin(2^k\pi p)$ and $\cos(2^k\pi p)$; 60 and 24 values | no $\pi$; raw input appended; 63 and 27 values; 595,844 parameters per network |
| Coarse sampling | one uniform draw in each of $N$ equal bins | $N$ evenly spaced depths, $t_n$ and $t_f$ included; one uniform draw between the midpoints around each, so the first and last bins are half as wide; no random draw at test time |
| Last interval | not stated | $10^{10}$ |
| Interval length | $t_{i+1} - t_i$ | the same, times the norm of the ray direction |
| Fine sampling | bins and gradient not stated | bins between midpoints of coarse samples, without the first and last weight; $10^{-5}$ added to the weights; no gradient through new depths |
| Bounds, synthetic scenes | scene scaled into a cube of side 2, queried only inside it; no values for $t_n$ and $t_f$ | near 2, far 6 |
| Background, synthetic scenes | not stated | `white_bkgd`: images composited on white by their alpha channel; the render adds $1 - \sum_i w_i$ |
| Loss | sum over rays | mean over rays and colour channels |
| Batch and iterations, synthetic | 4096 rays from all pixels; 100k to 300k | `paper_configs/blender_config.txt`: 1024 rays from one image; 500k according to its comment |
| Batch and iterations, real | 4096 rays from all pixels; 100k to 300k | `paper_configs/llff_config.txt`: 4096 rays from all pixels; 200k according to its comment |

# Assessment

**Novelty.**

- Represents a scene as a 5D field of density and view-dependent colour, held in the weights of a plain fully connected network.
- Optimises that field from RGB images alone, given the cameras, through a differentiable quadrature taken from Max's volume rendering work.
- Encodes the input coordinates with sinusoids of increasing frequency, which lets the network fit fine detail.
- Places the samples of a fine network from the weights of a coarse one.

**Strengths.**

- Higher mean PSNR and SSIM than SRN and LLFF on the three data sets, and than Neural Volumes on the two synthetic ones, under the conditions of Table 1 (2020).
- Lower mean LPIPS than those three methods on both synthetic data sets.
- 5 MB of weights per scene.
- With 25 images it reaches 27.78 dB on Realistic Synthetic, above the 24.88 dB of LLFF with 100 images (Tables 1 and 2).

**Limitations.**

- Optimisation takes about 1 to 2 days per scene and rendering about 30 s per frame on a V100.
- Needs known poses, intrinsics and bounds. The effect of pose error is not tested.
- The reported method covers static scenes in a bounded cube, or forward-facing captures in NDC.
- On the real data LLFF has the better mean LPIPS, 0.212 against 0.250 (Table 1).

# References

1. B. Mildenhall, P. P. Srinivasan, M. Tancik, J. T. Barron, R. Ramamoorthi, R. Ng. *NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis.* ECCV, 2020. [arXiv](https://arxiv.org/pdf/2003.08934)
2. T. Müller, A. Evans, C. Schied, A. Keller. *Instant Neural Graphics Primitives with a Multiresolution Hash Encoding.* ACM Transactions on Graphics, 2022. [arXiv](https://arxiv.org/pdf/2201.05989)
3. J. L. Schönberger, J.-M. Frahm. *Structure-from-Motion Revisited.* CVPR, 2016. [PDF](https://demuc.de/papers/schoenberger2016sfm.pdf)
