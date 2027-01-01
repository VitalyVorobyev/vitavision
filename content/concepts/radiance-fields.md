---
title: "Radiance Fields"
date: 2027-01-01
summary: "A scene as density or opacity and view-dependent colour, fitted to posed photographs and rendered by compositing along each viewing ray; a survey of NeRF, Instant NGP and 3D Gaussian Splatting."
tags: ["survey", "optimization"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [pinhole-camera-model, pose-estimation]
failureModes: []
sources:
  primary: mildenhall2020-nerf
  references: [muller2022-instant-ngp, kerbl2023-3dgs, schonberger2016-colmap]
  notes: |
    Field, volume rendering, quadrature, encoding, sampling and NeRF results:
    Mildenhall et al., arXiv 2003.08934v2 (Sec. 3-6, Eqs. 1-6, Tables 1-2,
    App. A, C). Hash encoding, marching and Table 2: Müller et al., arXiv
    2201.05989v2. Splats, rasteriser and Tables 1-3: Kerbl et al., arXiv
    2308.04079v1. Structure from motion as the source of cameras: Schönberger
    and Frahm, CVPR 2016. Repository licences and code defaults are stated at
    pinned commits. Scale invariance, pose-error displacement and the
    orientation dependence of optical depth are derived on the page.
---

# Definition

A radiance field assigns a density and a colour to the points of a scene. The density $\sigma$ depends on the position $\mathbf{x} \in \mathbb{R}^3$ only. The colour $\mathbf{c}$ depends on the position and on the viewing direction, a unit vector $\mathbf{d}$.

:::definition[Radiance field]
A function of position and viewing direction with parameters $\Theta$.

$$
F_\Theta : (\mathbf{x}, \mathbf{d}) \mapsto (\mathbf{c}, \sigma), \qquad \sigma = \sigma(\mathbf{x}), \quad \mathbf{c} = \mathbf{c}(\mathbf{x}, \mathbf{d}).
$$
:::

The field is fitted to photographs of one static scene with known cameras. $\Theta$ is optimised until rendering the field from each camera reproduces its photograph. The fitted field is then rendered from new viewpoints. Each scene has its own optimisation.

A radiance field need not be a neural network. [NeRF](/atlas/nerf) holds the field in network weights. [Instant NGP](/atlas/instant-ngp) holds learned features in hash tables and reads them with small networks. [3D Gaussian Splatting](/atlas/gaussian-splatting) holds explicit Gaussians and has no network. It gives each Gaussian an opacity instead of defining a density field. Its authors also call it a representation of radiance fields.

## Decision table

| | NeRF | Instant NGP | 3D Gaussian Splatting |
|---|---|---|---|
| Representation | two fully connected networks, coarse and fine | multiresolution hash tables and two small networks | anisotropic 3D Gaussians with spherical harmonic colour |
| Renderer | samples along each ray | ray marching with an occupancy grid | projection and depth-ordered blending in a tile rasteriser |
| Input | images, poses, intrinsics, scene bounds | images with known cameras, bounded volume | images, calibrated cameras, sparse points from structure from motion (random points on synthetic scenes) |
| Training cost | about 100 000 to 300 000 iterations, 1 to 2 days per scene, one V100 (NeRF paper) | mean PSNR on 8 synthetic scenes of 31.41 dB after 15 s and 33.18 dB after 5 min, one RTX 3090 (Instant NGP paper) | 27 to 42 min for 30 000 iterations, means per real data set, A6000 (3DGS paper) |
| Rendering cost | about 30 s per frame of 640 000 to 762 000 rays, V100 (NeRF paper) | 60 fps at HD resolution, scene not named (Instant NGP paper); 2.8 to 17.1 fps, two configurations, means per real data set, A6000 (3DGS paper) | 134 to 154 fps after 30 000 iterations, means per real data set, resolutions not listed, A6000 (3DGS paper) |
| Model size | 5 MB per scene (NeRF paper) | 13 or 48 MB on real scenes, two configurations (3DGS paper) | 411 to 734 MB after 30 000 iterations, means per real data set (3DGS paper) |
| Licence of the authors' code | MIT, [bmild/nerf at 14c5556](https://github.com/bmild/nerf/tree/14c55567a6d0fbd75d3fd12b0411f98160ba3237) | non-commercial, [NVlabs/instant-ngp at abe236e](https://github.com/NVlabs/instant-ngp/tree/abe236ee00cf90cfca6e36e65c00435d5b21f50a) | non-commercial, [graphdeco-inria/gaussian-splatting at 54c035f](https://github.com/graphdeco-inria/gaussian-splatting/tree/54c035f7834b564019656c3e3fcc3646292f727d) |
| Limits named by its authors | efficiency of optimisation and rendering; quality and failure modes hard to analyse from weights | grainy structure from hash collisions; lower PSNR than mip-NeRF and NSVF on scenes with complex view-dependent reflections | memory use above that of NeRF-based methods; artifacts in poorly observed regions |

Values from different papers come from different data sets and GPUs and do not rank the methods. The two non-commercial licences allow research or evaluation use only. NVIDIA and its affiliates are excepted in the Instant NGP licence. The Gaussian Splatting licence of Inria and MPII requires the prior consent of these licensors for commercial use. Neither is an open-source licence. The NeRF paper does not name the NeRF repository, and the 3DGS paper links its project page instead of the repository.

# Mathematical Description

## Volume rendering

A camera ray is $\mathbf{r}(t) = \mathbf{o} + t\mathbf{d}$, with near and far bounds $t_n$ and $t_f$. The density is read as the differential probability that the ray ends at a particle.

:::definition[Ray colour]
The expected colour of the ray.

$$
C(\mathbf{r}) = \int_{t_n}^{t_f} T(t)\,\sigma(\mathbf{r}(t))\,\mathbf{c}(\mathbf{r}(t), \mathbf{d})\,dt.
$$
:::

:::definition[Transmittance]
The probability that the ray travels from $t_n$ to $t$ without hitting a particle.

$$
T(t) = \exp\!\left(-\int_{t_n}^{t} \sigma(\mathbf{r}(s))\,ds\right).
$$
:::

## Quadrature

NeRF splits $[t_n, t_f]$ into $N$ equal bins and draws one sample $t_i$ uniformly in each. With $\delta_i = t_{i+1} - t_i$ the integral is estimated as

$$
\hat{C}(\mathbf{r}) = \sum_{i=1}^{N} T_i\,\big(1 - e^{-\sigma_i \delta_i}\big)\,\mathbf{c}_i, \qquad T_i = \exp\!\Big(-\sum_{j<i} \sigma_j \delta_j\Big).
$$

The sum is the exact integral from $t_1$ to $t_{N+1}$ when $\sigma$ and $\mathbf{c}$ are constant on each interval.

## Alpha compositing

:::definition[Interval opacity]
The fraction of the arriving light that interval $i$ stops.

$$
a_i = 1 - e^{-\sigma_i \delta_i}.
$$
:::

The transmittance becomes a product, and the quadrature becomes front-to-back alpha compositing.

$$
\hat{C} = \sum_{i=1}^{N} T_i\, a_i\, \mathbf{c}_i, \qquad T_i = \prod_{j<i} (1 - a_j).
$$

The sum is accumulated with $T = 1$ and $C = 0$ at the start. Each sample adds $T a_i \mathbf{c}_i$ to $C$ and then multiplies $T$ by $1 - a_i$. The weights $T_i a_i$ add up to $1 - \exp(-\sum_i \sigma_i \delta_i)$, which is at most 1. The remaining transmittance belongs to whatever lies behind the last sample.

## Splats

3D Gaussian Splatting uses the same sum over the Gaussians that cover a pixel $\mathbf{u}$, in depth order. Gaussian $i$ has a learned opacity $\alpha_i$. Its projection has centre $\mathbf{m}_i$ and $2 \times 2$ covariance $\Sigma'_i$.

$$
a_i(\mathbf{u}) = \alpha_i \exp\!\left(-\tfrac12 (\mathbf{u} - \mathbf{m}_i)^{\mathsf T} \Sigma_i'^{-1} (\mathbf{u} - \mathbf{m}_i)\right).
$$

The sum is shared with volume rendering; the origin of $a_i$ is not. No density is integrated and no interval length enters. At the centre of a splat $a_i = \alpha_i$ from every viewing direction. A Gaussian blob of density behaves differently. Take peak density $\sigma_0$, covariance $\Sigma$ and a unit direction $\mathbf{d}$. Integrating the density along the whole line through the mean gives the optical depth $\sigma_0 \sqrt{2\pi / (\mathbf{d}^{\mathsf T} \Sigma^{-1} \mathbf{d})}$. It depends on the direction unless the Gaussian is isotropic.

## Where the detail is stored

| Store | Method | One evaluation | What it costs |
|---|---|---|---|
| Network weights | NeRF | the whole network for every sample | 256 network queries per ray, 150 to 200 million per image |
| Hash tables and small networks | Instant NGP | interpolation on 16 levels, then the small networks | table memory and hash collisions |
| Explicit Gaussians | 3D Gaussian Splatting | projection of each splat, then blending | hundreds of MB of model memory on real scenes |

**Network weights.** NeRF uses fully connected layers of width 256, and one of width 128 for the colour. With biases, one network has 593,924 parameters, and there are two. The authors note that it is unclear how to reason about the quality and failure modes of a scene stored in weights.

**Hash tables.** Instant NGP scales $\mathbf{x}$ to grids of 16 resolutions. Each grid vertex is mapped to an entry of 2 learned features in the table of its level. A table has at most $T$ entries. Coarse levels map one to one, and fine levels use a spatial hash. The corner features are interpolated linearly in each dimension, and the 16 results are concatenated into 32 values. The parameter count of the tables is bounded by $32\,T$. Collisions are not resolved explicitly; the gradients of colliding points are averaged. The authors attribute a grainy microstructure, most visible on signed distance functions, to collisions. They report a performance drop beyond $T = 2^{19}$ on an RTX 3090.

**Explicit primitives.** A Gaussian stores a position, three scales, a quaternion, an opacity and 16 spherical harmonic coefficients per colour channel. With three channels this is 59 numbers. The real scenes of the 3DGS paper take 1 to 5 million Gaussians. Rendering needs the model plus 30 to 500 MB for the rasteriser. Training on large scenes in the authors' prototype can exceed 20 GB of GPU memory. Gaussians are cloned, split and pruned during training, so their number is not fixed in advance.

## Spectral bias and encodings

The NeRF paper cites Rahaman et al. for a bias of deep networks towards low-frequency functions. It therefore maps each input coordinate $p$ to sinusoids before the network.

:::definition[Frequency encoding]
Applied to each coordinate of $\mathbf{x}$, scaled to $[-1, 1]$, and to each component of $\mathbf{d}$.

$$
\gamma(p) = \big(\sin(2^0 \pi p), \cos(2^0 \pi p), \ldots, \sin(2^{L-1} \pi p), \cos(2^{L-1} \pi p)\big).
$$
:::

The paper uses $L = 10$ for position and $L = 4$ for direction. On the 8 synthetic scenes the mean PSNR is 31.01 dB with the encoding and 28.77 dB without it. $L = 15$ gave no gain over $L = 10$. The authors believe that the benefit is limited once $2^L$ exceeds the highest frequency in the images, about 1024 in their data. The official NeRF code at 14c5556 differs from the formula: it uses $\sin(2^k p)$ without $\pi$ and appends the raw input.

Instant NGP replaces the fixed sinusoids of position with the learned hash features. Its authors ran both encodings in the same code on the same GPU. The hash encoding with a small network reaches 32.635 dB after 1 min and 33.176 dB after 5 min. The frequency encoding with a larger network reaches 26.669 dB and 30.056 dB (mean PSNR over the 8 synthetic scenes).

3D Gaussian Splatting has no network and encodes no position. Spatial detail comes from the number, size and anisotropy of the Gaussians.

## Sampling rays and rasterising splats

**NeRF** draws 64 stratified samples and evaluates the coarse network. The weights $T_i a_i$, normalised, form a piecewise-constant probability density along the ray. From it 128 further samples are drawn, and the fine network evaluates all 192. This places samples on visible content. The mean PSNR is 30.06 dB with one network and 256 samples instead, and 31.01 dB with this step (8 synthetic scenes).

**Instant NGP** has no coarse network. Occupancy grids of $128^3$ cells, one for synthetic scenes and up to five for larger ones, let the marcher skip empty space. They are updated during training. On synthetic scenes the step is $\sqrt{3}/1024$ in a unit cube; on other scenes it grows with distance. Marching stops when the transmittance falls below $10^{-4}$.

**3D Gaussian Splatting** samples no rays. It projects each Gaussian through a first-order approximation of the camera projection. One GPU radix sort orders the splats by screen tile and depth. Each pixel then blends the list of its tile front to back.

In marching, the work grows with the samples per ray. In splatting, it grows with the number of splats and the pixels that each covers.

## View dependence

Density depends on position only, which the NeRF authors use to encourage consistency between views. Colour also depends on direction, which allows specular reflections.

- NeRF feeds the encoded direction into the last hidden layer. Without view dependence the mean PSNR falls from 31.01 to 27.66 dB (8 synthetic scenes).
- Instant NGP projects the direction on 16 spherical harmonic functions (degrees 0 to 3) and feeds them to its colour network. On the Materials scene it scores 29.78 dB after 5 min against 30.71 dB for mip-NeRF, a published value. The authors attribute this to the small network.
- 3D Gaussian Splatting stores spherical harmonic coefficients of the colour in each Gaussian and enables one degree after another. Without them the mean PSNR is 25.35 dB against 26.05 dB (Truck, Garden and Bicycle, 30 000 iterations, downsampled inputs).

## Camera poses

All three methods take the camera poses as input. NeRF uses exact poses on synthetic data. On real data it estimates poses, intrinsics and bounds with [COLMAP](/atlas/colmap) structure from motion. 3D Gaussian Splatting takes the cameras and the sparse points of structure from motion. Instant NGP takes posed images and does not state how its real poses were obtained. The NeRF paper reports no test with pose noise, and the 3DGS paper describes no refinement of the cameras.

The effect of a pose error on a projection follows from the [pinhole model](/atlas/pinhole-camera-model). To first order, a small rotation $\delta\theta$ about an axis through the camera centre parallel to an image axis moves the principal point by $f\,\delta\theta$ pixels, and no other image point by less. A translation $\delta t$ parallel to an image axis moves a point at depth $Z$ by $f\,\delta t / Z$ pixels. At $f = 800$ px, 1 mrad is 0.8 px. When the errors differ between views, their rays disagree about where a surface point lies. None of the three papers measures the loss of quality that follows.

## What the methods do not give

**A surface.** A density field or a set of Gaussians is not a surface. Extracting one from a density requires a threshold or another rule that the rendering equations do not contain. The 3DGS authors leave open whether their Gaussians can be used for mesh reconstruction. Their method needs no multi-view stereo geometry. Per-pixel depth from photographs is the subject of [dense stereo matching](/atlas/dense-stereo-matching).

**Metric scale.** This follows from the equations. Scale all positions, camera centres and ray intervals by $k > 0$, and divide the densities by $k$. Every $a_i$ and every pixel stays the same. Scaling the means and axes of Gaussians with the cameras likewise leaves the splats unchanged. The photographs therefore cannot fix the unit. The field has the scale of its poses. Poses from images alone have no metric unit without a known length or baseline.

**Other lighting.** The colour of the field has no illumination variable. Light and material are not separated.

**Unseen content.** The mean PSNR of NeRF falls from 31.01 to 27.78 dB with 25 training images instead of 100 (8 synthetic scenes). The 3DGS authors report artifacts in poorly observed regions.

## Measures

The papers compare rendered images with held-out photographs by three measures.

| Measure | Better | Note |
|---|---|---|
| PSNR, peak signal-to-noise ratio, in dB | higher | rises as the mean squared pixel error falls |
| SSIM | higher | used without a definition in the NeRF and 3DGS papers |
| LPIPS | lower | the NeRF paper cites Zhang et al., who propose deep features as a perceptual metric |

Instant NGP reports only PSNR for its radiance fields. The three measures can disagree. On the 9 Mip-NeRF360 scenes 3D Gaussian Splatting has a PSNR of 27.21 dB, an SSIM of 0.815 and an LPIPS of 0.214 after 30 000 iterations. The Mip-NeRF360 paper's own values are 27.69 dB, 0.792 and 0.237. The Gaussian model is better in SSIM and LPIPS and worse in PSNR.

Numbers from different papers do not form a ranking. All three papers report a mean PSNR on the same 8 synthetic scenes: 31.01 dB for NeRF, 33.18 dB for Instant NGP after 5 min and 33.32 dB for 3D Gaussian Splatting. The conditions differ or are not stated.

- The NeRF paper states no peak value, SSIM window or LPIPS backbone, and not how the views of a scene are averaged. The 3DGS paper states no LPIPS backbone and no image resolutions.
- The 3DGS paper states a white background for these scenes. The NeRF and Instant NGP papers do not state theirs.
- The Instant NGP and 3DGS tables for these scenes copy the values of earlier methods from their papers, so hardware and code are not matched.
- The input images matter. The 3DGS ablation uses images that its authors downsampled themselves, and its values are not those of its main table.

The 3DGS authors ran Instant NGP and their own method on the same data and GPU. On the Mip-NeRF360 scenes, on an A6000, the smaller Instant NGP model, trained for 35 000 iterations, reaches a PSNR of 25.30 dB, an SSIM of 0.671 and an LPIPS of 0.371 in 5 min 37 s with 13 MB. The 30 000 iteration Gaussian model reaches 27.21 dB, 0.815 and 0.214 in 41 min 33 s with 734 MB. The original NeRF was not run.

# Numerical Concerns

**Small opacities.** In 32-bit floating point, $1 - e^{-x}$ returns 0 at $x = 10^{-8}$ and is off by about 1 % at $x = 10^{-6}$. `-expm1(-x)` keeps the precision.

**The last interval.** $\delta_N$ needs a sample $t_{N+1}$ that does not exist, and the NeRF paper does not set it. An infinite last interval gives the last sample all of the remaining transmittance if its density is positive. That is harmless only if the density there is zero or the background is opaque. The official NeRF code uses $10^{10}$. The interval length must be a distance, so $\delta_i$ is multiplied by $\lVert \mathbf{d} \rVert$ when $\mathbf{d}$ is not a unit vector.

**Background.** Rays with a weight sum below 1 need a background colour, and it must match the training images. The official NeRF code, with its configuration for the synthetic results of the paper, composites those images on white. The official 3DGS code at 54c035f uses black unless told otherwise.

**Empty rays.** A ray with all weights zero has no sampling density. A small constant added to the weights avoids the division by zero.

**Coordinate range and bounds.** The lowest frequency of $\gamma$ has period 2, so positions must lie in an interval of that length. NeRF puts synthetic scenes in a cube of side 2. It maps forward-facing real scenes to normalised device coordinates, where uniform steps are uniform in inverse depth. Instant NGP maps its inputs to a unit cube.

**Division in the splat backward pass.** The Gaussian rasteriser recovers the transmittance in front of a splat as $T_i = T_{i+1}/(1 - a_i)$. It clamps $a_i$ at 0.99 to bound the divisor.

**Blending order.** The rasteriser does not sort per pixel. The order is approximate in some configurations, and the authors name sudden changes of order as one cause of popping.

# Where it appears

- [nerf](/atlas/nerf) fits the field with two networks and renders it by the quadrature above.
- [instant-ngp](/atlas/instant-ngp) keeps the volume rendering and changes the input encoding, the networks and the sampling.
- [gaussian-splatting](/atlas/gaussian-splatting) replaces the density field with explicit Gaussians and keeps the compositing sum.
- [foundationpose](/atlas/foundationpose) fits a signed-distance object field on a hash encoding, with volume rendering restricted to a region near the surface.
- [depth-anything-3](/atlas/depth-anything-3) is evaluated as a backbone for feed-forward 3D Gaussian Splatting.
- [colmap](/atlas/colmap) is the structure-from-motion pipeline behind the cameras of the real NeRF scenes.

# References

1. B. Mildenhall, P. P. Srinivasan, M. Tancik, J. T. Barron, R. Ramamoorthi, R. Ng. *NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis.* European Conference on Computer Vision (ECCV), 2020. [arxiv:2003.08934](https://arxiv.org/abs/2003.08934)
2. T. Müller, A. Evans, C. Schied, A. Keller. *Instant Neural Graphics Primitives with a Multiresolution Hash Encoding.* ACM Transactions on Graphics, 41(4), 2022. [arxiv:2201.05989](https://arxiv.org/abs/2201.05989)
3. B. Kerbl, G. Kopanas, T. Leimkühler, G. Drettakis. *3D Gaussian Splatting for Real-Time Radiance Field Rendering.* ACM Transactions on Graphics, 42(4), 2023. [arxiv:2308.04079](https://arxiv.org/abs/2308.04079)
4. J. L. Schönberger, J.-M. Frahm. *Structure-from-Motion Revisited.* IEEE Conference on Computer Vision and Pattern Recognition (CVPR), 2016. [doi:10.1109/CVPR.2016.445](https://doi.org/10.1109/CVPR.2016.445)
