---
paper_id: kerbl2023-3dgs
title: "3D Gaussian Splatting for Real-Time Radiance Field Rendering"
authors: ["B. Kerbl", "G. Kopanas", "T. Leimkühler", "G. Drettakis"]
year: 2023
url: https://arxiv.org/pdf/2308.04079
created: 2027-01-01
relevant_atlas_pages: [colmap, depth-anything-3]
---

Cache edition note: the cached PDF is arXiv 2308.04079v1 (8 Aug 2023), 14 pages, typeset as ACM Transactions on Graphics 42(4), Article 1, August 2023. Page numbers below are the printed "1:n" numbers. "§" and equation, table, figure and algorithm numbers are the paper's. "Derived" marks statements of this note that the paper does not make.

# Setting

Novel-view synthesis of a static scene (§3). Input: images of the scene, cameras calibrated by structure from motion (SfM; §3 cites Schönberger and Frahm 2016, §1 cites Snavely et al. 2006), and the sparse point cloud that SfM produces (§3). No normals are needed (§4) and no multi-view stereo geometry (§1, §2.3). Output: a set of 3D Gaussians, each with position, covariance, opacity $\alpha$ and spherical-harmonic (SH) colour coefficients (§3), and a rasteriser that renders them for a new camera. The authors' stated target is real-time ($\ge 30$ fps) rendering at 1080p for unbounded and complete scenes (Abstract).

# Core idea

The scene is an unstructured set of anisotropic 3D Gaussians, initialised from the SfM points (§4). Each Gaussian is projected to a 2D splat through a linearisation of the camera projection, and the splats are $\alpha$-blended in depth order by a tile-based GPU rasteriser (§4, §6). All Gaussian parameters are optimised by gradient descent on the difference between rendered and training images, with periodic cloning, splitting and removal of Gaussians (§5). No neural network is used (§2.2).

# Claimed contributions

§1, p. 1:2, list introduced by "we provide the following contributions":

- C1: "The introduction of anisotropic 3D Gaussians as a high-quality, unstructured representation of radiance fields."
- C2: "An optimization method of 3D Gaussian properties, interleaved with adaptive density control that creates high-quality representations for captured scenes."
- C3: "A fast, differentiable rendering approach for the GPU, which is visibility-aware, allows anisotropic splatting and fast backpropagation to achieve high-quality novel view synthesis."

# Algorithm

## Parameters and activations (§4, §5, §5.1)

| Quantity | Stored as | Mapping | Source |
|---|---|---|---|
| position (mean) $\mu$ (also $p$, $M$) | 3D point in world space | none stated | §4, §5 |
| scale | 3D vector $s$ | exponential activation "for the scale of the covariance" | §4, §5.1 |
| rotation | quaternion $q$ | normalised to unit length | §4 |
| opacity | scalar | sigmoid, to constrain $\alpha$ to $[0-1)$ (as printed) | §5.1 |
| colour | SH coefficients, 4 bands | not stated | §3, §7.1 |

Derived: 4 bands are degrees 0 to 3, 16 coefficients per colour channel; with three channels (the channel count is not stated) a Gaussian has $3+3+4+1+48 = 59$ scalars.

## Covariance (§4, p. 1:4)

The unnormalised Gaussian is

$$
G(x) = e^{-\frac12 x^T \Sigma^{-1} x} \quad (4),
$$

"centered at point (mean) $\mu$" and multiplied by $\alpha$ in blending. $\Sigma$ is a full $3\times3$ covariance in world space. It is not optimised directly because gradient steps can leave the positive semi-definite cone. Instead, with a scaling matrix $S$ and a rotation matrix $R$,

$$
\Sigma = R S S^T R^T \quad (6),
$$

with $S$ given by $s$ and $R$ by $q$.

## Projection to the image (§4, Eq. 5)

Following Zwicker et al. 2001a, with viewing transformation $W$,

$$
\Sigma' = J W \Sigma W^T J^T \quad (5),
$$

where $J$ "is the Jacobian of the affine approximation of the projective transformation". Dropping the third row and column of $\Sigma'$ gives the $2\times2$ covariance of the splat. Appendix A writes $U = JW$ and takes the upper left $2\times2$ block of $U\Sigma U^T$.

The paper does not write out $J$, $W$, the camera axis convention, the image axis directions, the intrinsics, or the projection of the mean.

Derived, for a pinhole camera with $\mathbf{x}_c = (x,y,z) = R_W \mathbf{x}_w + \mathbf{t}$, $+z$ forward, and $\pi(\mathbf{x}_c) = (f_x x/z + c_x,\; f_y y/z + c_y)$, with $R_W$ the rotation part of the world-to-camera transform:

$$
J_{2\times3} = \begin{pmatrix} f_x/z & 0 & -f_x x/z^2 \\ 0 & f_y/z & -f_y y/z^2 \end{pmatrix}, \qquad \Sigma'_{2\times2} = J R_W \Sigma R_W^T J^T .
$$

For a camera looking along $-z$ with $\pi = (f_x x/(-z) + c_x,\; f_y y/(-z) + c_y)$, the Jacobian evaluated at that convention's coordinates is exactly the negative of the expression above, so $J C J^T$ is unchanged. Changing the sign of the third column alone is wrong.

Derived numerical check (pinhole, $f_x = 800$, $f_y = 760$ px, mean at depth 4, random camera and Gaussian rotations, axis standard deviations $(0.5, 1, 2)\times$ a factor, $2\cdot10^6$ samples with sample mean and covariance normalised): the relative Frobenius difference between the covariance of the exactly projected samples and $J R_W\Sigma R_W^T J^T$ is $3.3\cdot10^{-3}$, $2.8\cdot10^{-4}$, $2.7\cdot10^{-5}$, $1.4\cdot10^{-6}$ for factors 0.1, 0.03, 0.01, 0.003 ($+z$ convention; the $-z$ convention gives $3.9\cdot10^{-3}$ down to $5.3\cdot10^{-6}$). The error falls roughly with the square of the size, so Eq. 5 is the first-order approximation. The mean of the projected samples also differs from $\pi(\mu)$ (about 0.6 px at factor 0.1, falling with the square of the size).

## Compositing and its relation to NeRF (§2.3, p. 1:3)

Volume rendering along a ray, with density $\sigma$, transmittance $T$, colour $\mathbf{c}$ and intervals $\delta$:

$$
C = \sum_{i=1}^{N} T_i\,(1-\exp(-\sigma_i\delta_i))\,\mathbf{c}_i, \qquad T_i = \exp\!\Big(-\sum_{j=1}^{i-1}\sigma_j\delta_j\Big) \quad (1),
$$

rewritten as

$$
C = \sum_{i=1}^{N} T_i\,\alpha_i\,\mathbf{c}_i \quad (2), \qquad \alpha_i = 1-\exp(-\sigma_i\delta_i), \quad T_i = \prod_{j=1}^{i-1}(1-\alpha_j)
$$

(the paper prints $(1-\alpha_i)$ inside the product; see misprints). A "typical neural point-based approach" (Kopanas et al. 2021, 2022) blends $\mathcal{N}$ ordered points overlapping a pixel:

$$
C = \sum_{i\in\mathcal{N}} c_i\,\alpha_i \prod_{j=1}^{i-1}(1-\alpha_j) \quad (3),
$$

where $\alpha_i$ is a 2D Gaussian with covariance $\Sigma$ multiplied by a learned per-point opacity. The paper's statement: "From Eq. 2 and Eq. 3, we can clearly see that the image formation model is the same. However, the rendering algorithm is very different." §1 words it as "an equivalent image formation model as NeRF".

Derived: the equivalence is that of the compositing formula. In 3DGS $\alpha_i$ is not computed from a density and an interval along the ray. The exact per-pixel formula of 3DGS (2D mean, amplitude of the projected Gaussian) is not written out; §4 says only that the Gaussian is multiplied by $\alpha$ in blending.

## Initialisation

- Positions: SfM points (§4, §5.2, Algorithm 1).
- Covariance: isotropic, "with axes equal to the mean of the distance to the closest three points" (§5.1).
- Initial opacity, rotation and SH values: not stated.
- Synthetic Blender scenes: 100K uniformly random Gaussians inside a volume that encloses the scene bounds (§7.2, Table 2).
- Random-initialisation ablation: uniform samples in a cube three times the extent of the input cameras' bounding box (§7.3).

## Loss, optimiser, schedules

Loss (§5.1):

$$
\mathcal{L} = (1-\lambda)\,\mathcal{L}_1 + \lambda\,\mathcal{L}_{\text{D-SSIM}} \quad (7), \qquad \lambda = 0.2 \text{ in all tests}.
$$

- Optimiser: "Stochastic Gradient Descent techniques" (§5.1); Algorithm 1 (appendix B, the only place) writes `Adam`. One training view is sampled per iteration (Algorithm 1).
- Learning rates: **no value is stated anywhere in the paper**, for any parameter. §5.1 says an exponential decay schedule similar to Plenoxels is used "for positions only", and points to §7.1 for details of the schedule; §7.1 gives the two warm-ups and no rates. §7.4 says early experiments show that reducing the position learning rate can be necessary for very large scenes.
- Iterations: two configurations, 7K and 30K (§7.2).
- Resolution warm-up (§7.1): start at "4 times smaller image resolution" and upsample twice, after 250 and 500 iterations. Whether the factor is per side or in pixel count is not stated.
- SH warm-up (§7.1): optimise only the zero-order component first, then introduce one band after every 1000 iterations until all 4 bands are represented. Reason given: with missing angular regions (corner of a scene, "inside-out" capture), the zero-order colour can become completely wrong.

## Adaptive density control (§5.2, Fig. 4, Algorithm 1)

- After the "optimization warm-up", densify every 100 iterations and remove Gaussians with $\alpha < \epsilon_\alpha$. The value of $\epsilon_\alpha$, the first and the last densification iteration are not stated.
- Candidates: average magnitude of the view-space position gradient above $\tau_{pos} = 0.0002$. The units of that gradient (pixels or normalised coordinates) and the averaging window are not stated. The authors observe that both under-reconstructed and over-reconstructed regions have large view-space positional gradients.
- Clone (small Gaussians, under-reconstruction): create a copy of the same size and move it "in the direction of the positional gradient". Step size not stated.
- Split (large Gaussians, over-reconstruction): replace by two Gaussians, divide their scale by $\phi = 1.6$ ("determined experimentally"), and sample their positions using the original Gaussian as a probability density.
- Small versus large: Algorithm 1 splits when $\|S\| > \tau_S$. $\tau_S$ is not stated.
- Opacity reset: set $\alpha$ "close to zero every $N = 3000$ iterations", to limit the growth of the number of Gaussians caused by floaters near the input cameras. The optimisation then raises $\alpha$ where needed and the others are culled. The value set is not stated. Algorithm 1 does not show the reset.
- Periodic removal of Gaussians that are "very large in worldspace" or have "a big footprint in viewspace". Thresholds and period not stated.
- No space compaction, warping or projection scheme is used for distant or large Gaussians (§5.2).

## Tile rasteriser (§6, appendix C, Algorithm 2)

Forward pass:

1. Split the screen into $16\times16$ pixel tiles.
2. Cull: keep only Gaussians whose 99% confidence interval intersects the view frustum. A guard band trivially rejects Gaussians at extreme positions (mean close to the near plane and far outside the frustum), because their projected covariance would be unstable. The band width is not stated.
3. Instantiate each splat once per tile it overlaps; key it with view-space depth (§6; "projected depth" in appendix C) and tile index. Appendix C: keys of up to 64 bits, lower 32 bits depth, higher bits tile index.
4. One GPU radix sort of all instances (Merrill and Grimshaw 2010; NVIDIA CUB routines, §7.1). Tile ranges are found in parallel by comparing the upper 32 bits of each element with its two neighbours.
5. One thread block per tile loads packets of Gaussians into shared memory; each pixel accumulates colour and $\alpha$ front to back and its thread stops at a target saturation. Threads of a tile are queried at regular intervals and the tile terminates when all pixels are saturated.

Saturation of $\alpha$ is the only stopping criterion; there is no limit on the number of blended primitives that receive gradients (§6).

Approximation: there is no per-pixel ordering, so "our $\alpha$-blending can be approximate in some configurations"; the authors state the approximation becomes negligible as splats approach the size of a pixel, and that they found no visible artifacts in converged scenes (§6). §7.4 names the switching of depth and blending order as one factor in popping artifacts.

Guards, **appendix C only**: skip blending updates with $\alpha < \epsilon = 1/255$; clamp $\alpha$ at 0.99 from above; before including a Gaussian in the forward pass, compute the accumulated opacity it would give and stop before it can exceed 0.9999. Whether the pruning threshold $\epsilon_\alpha$ of §5.2 equals this $\epsilon$ is not stated.

Backward pass (§6): the per-tile lists are traversed again back to front, reusing the sorted array and tile ranges, starting from the last point that affected any pixel; a pixel processes only points with depth lower than or equal to that of its last contributing point. Intermediate opacities are reconstructed from the total stored at the end of the forward pass by repeated division (appendix C), so only a constant overhead per pixel is needed.

## Gradients (appendix A; derivatives are computed explicitly, not by automatic differentiation, §4)

Chain rule: $d\Sigma'/ds = (d\Sigma'/d\Sigma)(d\Sigma/ds)$ (8), and the same for $q$ (9). With $U = JW$:

$$
\frac{\partial\Sigma'}{\partial\Sigma_{ij}} = \begin{pmatrix} U_{1,i}U_{1,j} & U_{1,i}U_{2,j} \\ U_{1,j}U_{2,i} & U_{2,i}U_{2,j} \end{pmatrix}.
$$

With $M = RS$ and $\Sigma = MM^T$: $d\Sigma/dM = 2M^T$ (stated with the remark that $\Sigma$ and its gradient are symmetric), and $\partial M_{i,j}/\partial s_k = R_{i,k}$ if $j = k$, else 0. For a unit quaternion with real part $q_r$ and imaginary parts $q_i, q_j, q_k$:

$$
R(q) = 2\begin{pmatrix}
\tfrac12-(q_j^2+q_k^2) & q_iq_j-q_rq_k & q_iq_k+q_rq_j \\
q_iq_j+q_rq_k & \tfrac12-(q_i^2+q_k^2) & q_jq_k-q_rq_i \\
q_iq_k-q_rq_j & q_jq_k+q_rq_i & \tfrac12-(q_i^2+q_j^2)
\end{pmatrix} \quad (10)
$$

$$
\frac{\partial M}{\partial q_r} = 2\begin{pmatrix} 0 & -s_yq_k & s_zq_j \\ s_xq_k & 0 & -s_zq_i \\ -s_xq_j & s_yq_i & 0 \end{pmatrix}, \quad
\frac{\partial M}{\partial q_i} = 2\begin{pmatrix} 0 & s_yq_j & s_zq_k \\ s_xq_j & -2s_yq_i & -s_zq_r \\ s_xq_k & s_yq_r & -2s_zq_i \end{pmatrix}
$$

$$
\frac{\partial M}{\partial q_j} = 2\begin{pmatrix} -2s_xq_j & s_yq_i & s_zq_r \\ s_xq_i & 0 & s_zq_k \\ -s_xq_r & s_yq_k & -2s_zq_j \end{pmatrix}, \quad
\frac{\partial M}{\partial q_k} = 2\begin{pmatrix} -2s_xq_k & -s_yq_r & s_zq_i \\ s_xq_r & -2s_yq_k & s_zq_j \\ s_xq_i & s_yq_j & 0 \end{pmatrix} \quad (11)
$$

The derivative of the quaternion normalisation is called straightforward and not given. Appendix A covers only $s$ and $q$: the gradients for position, opacity and SH are not written out, although §4 says the gradients for all parameters are derived explicitly. Derived: $\Sigma'$ also depends on the position through $J$, so the position gradient has a term through $\Sigma'$ besides the one through the 2D mean.

Derived check by central finite differences on random values: Eq. 10 is orthogonal with determinant 1 for a unit quaternion; the four matrices of Eq. 11 (derivatives of the polynomial in Eq. 10, before normalisation), $\partial M/\partial s_k$ and $\partial\Sigma'/\partial\Sigma_{ij}$ agree with the numerical derivatives (error below $10^{-8}$). $d\Sigma/dM = 2M^T$ is a shorthand valid when the incoming gradient $G = \partial\mathcal{L}/\partial\Sigma$ is symmetric: then $\partial\mathcal{L}/\partial M = 2GM$; for a non-symmetric $G$ it is $(G+G^T)M$.

## Constants that appear only in the appendix

Adam (Algorithm 1); $\epsilon = 1/255$, clamp 0.99, stop at 0.9999; key width up to 64 bits with 32 bits of depth (appendix C). The $16\times16$ tile size appears in both §6 and appendix C.

# Implementation and code

§7.1: Python with PyTorch, custom CUDA kernels for rasterisation extended from Kopanas et al. 2021, NVIDIA CUB radix sort, an interactive viewer built on SIBR. "We used this implementation to measure our achieved frame rates" follows the sentence on the viewer; whether it means the viewer alone is not explicit. "The source code and all our data are available at" https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/ (a project page). The paper names no code repository URL of its own method and states no licence.

# Reported results

## Data, split, metrics (§7.2)

- 13 real scenes: 9 Mip-NeRF360 scenes (bicycle, flowers, garden, stump, treehill, room, counter, kitchen, bonsai), 2 Tanks&Temples (Truck, Train), 2 Deep Blending (Dr Johnson, Playroom); plus the synthetic Blender set of 8 scenes (Tables 2, 4-9).
- Real scenes: every 8th photo is held out for test. The split of the Blender set is not stated.
- Metrics: PSNR, L-PIPS, SSIM. Native input resolution is kept for all renders; the resolutions are not listed, and the Table 3 caption calls the Mip-NeRF360 inputs "pre-downscaled".
- Hardware: A6000 GPU, except Mip-NeRF360. One hyperparameter configuration for all experiments of the evaluation.
- Baselines are the authors' own runs of the original code, except the daggered Mip-NeRF360 quality numbers on its own data set. InstantNGP "Base" runs 35K iterations; "Big" is a slightly larger network suggested by its authors.

## Table 1 (p. 1:8)

Train time, rendering FPS and memory for the stored parameters ("Mem").

**Mip-NeRF360**

| Method | SSIM | PSNR (dB) | LPIPS | Train | FPS | Mem |
|---|---|---|---|---|---|---|
| Plenoxels | 0.626 | 23.08 | 0.463 | 25m49s | 6.79 | 2.1GB |
| INGP-Base | 0.671 | 25.30 | 0.371 | 5m37s | 11.7 | 13MB |
| INGP-Big | 0.699 | 25.59 | 0.331 | 7m30s | 9.43 | 48MB |
| Mip-NeRF360 | 0.792† | 27.69† | 0.237† | 48h | 0.06 | 8.6MB |
| Ours-7K | 0.770 | 25.60 | 0.279 | 6m25s | 160 | 523MB |
| Ours-30K | 0.815 | 27.21 | 0.214 | 41m33s | 134 | 734MB |

**Tanks&Temples (2 scenes)**

| Method | SSIM | PSNR (dB) | LPIPS | Train | FPS | Mem |
|---|---|---|---|---|---|---|
| Plenoxels | 0.719 | 21.08 | 0.379 | 25m5s | 13.0 | 2.3GB |
| INGP-Base | 0.723 | 21.72 | 0.330 | 5m26s | 17.1 | 13MB |
| INGP-Big | 0.745 | 21.92 | 0.305 | 6m59s | 14.4 | 48MB |
| Mip-NeRF360 | 0.759 | 22.22 | 0.257 | 48h | 0.14 | 8.6MB |
| Ours-7K | 0.767 | 21.20 | 0.280 | 6m55s | 197 | 270MB |
| Ours-30K | 0.841 | 23.14 | 0.183 | 26m54s | 154 | 411MB |

**Deep Blending (2 scenes)**

| Method | SSIM | PSNR (dB) | LPIPS | Train | FPS | Mem |
|---|---|---|---|---|---|---|
| Plenoxels | 0.795 | 23.06 | 0.510 | 27m49s | 11.2 | 2.7GB |
| INGP-Base | 0.797 | 23.62 | 0.423 | 6m31s | 3.26 | 13MB |
| INGP-Big | 0.817 | 24.96 | 0.390 | 8m | 2.79 | 48MB |
| Mip-NeRF360 | 0.901 | 29.40 | 0.245 | 48h | 0.09 | 8.6MB |
| Ours-7K | 0.875 | 27.78 | 0.317 | 4m35s | 172 | 386MB |
| Ours-30K | 0.903 | 29.41 | 0.243 | 36m2s | 137 | 676MB |

Footnote 2: Mip-NeRF360 was trained on a 4-GPU A100 node for 12 hours, counted as 48 hours on one GPU; the authors note A100 is faster than A6000. The authors' own Mip-NeRF360 runs on its data set average PSNR 27.58, SSIM 0.790, LPIPS 0.240 (appendix D). Derived check: the per-scene values of Tables 4-9 average to Table 1 within rounding, except three Plenoxels entries (Mip-NeRF360 SSIM 0.6253 and LPIPS 0.4623 against 0.626 and 0.463; Tanks&Temples PSNR 21.074 against 21.08).

The authors state that the converged model is on par with and sometimes slightly better than Mip-NeRF360, which they call the state of the art in NeRF rendering quality on these data at that time (§7.2). On Mip-NeRF360 scenes Ours-30K is better than Mip-NeRF360 in SSIM (0.815 vs 0.792) and in LPIPS, where lower is better (0.214 vs 0.237), and worse in PSNR (27.21 vs 27.69 dB, Table 1).

## Synthetic Blender (Table 2, §7.2)

White background; competing numbers are copied from the respective papers. PSNR (dB):

| Method | Mic | Chair | Ship | Materials | Lego | Drums | Ficus | Hotdog | Avg |
|---|---|---|---|---|---|---|---|---|---|
| Plenoxels | 33.26 | 33.98 | 29.62 | 29.14 | 34.10 | 25.35 | 31.83 | 36.81 | 31.76 |
| INGP-Base | 36.22 | 35.00 | 31.10 | 29.78 | 36.39 | 26.02 | 33.51 | 37.40 | 33.18 |
| Mip-NeRF | 36.51 | 35.14 | 30.41 | 30.71 | 35.70 | 25.48 | 33.29 | 37.48 | 33.09 |
| Point-NeRF | 35.95 | 35.40 | 30.97 | 29.61 | 35.04 | 26.06 | 36.13 | 37.30 | 33.30 |
| Ours-30K | 35.36 | 35.83 | 30.80 | 30.00 | 35.78 | 26.15 | 34.87 | 37.72 | 33.32 |

Starting from 100K random Gaussians, they are first pruned to about 6–10K "meaningful" Gaussians; the model after 30K iterations has about 200–500K per scene. Rendering: 180–300 FPS (§7.2). Training time and hardware are not given separately for this set.

Compactness experiment (§7.2): starting from the space-carved point cloud of Zhang et al. 2022 (foreground masks) and using two degrees of SH, their reported PSNR is matched usually within 2–4 minutes and surpassed with about one fourth of their point count, an average model of 3.8 MB against their 9 MB.

## Time, memory, storage

- Number of Gaussians: "1-5 million Gaussians for all scenes tested" (§1); see the contradiction below for the synthetic set.
- Training: 35–45 min for the full model (§7.2, text); Table 1 gives 26m54s to 41m33s. About 5–10 min to reach quality comparable to InstantNGP and Plenoxels (§7.2). Fig. 6: 7K iterations about 5 min (Train) and 8 min (Garden), 30K about 35 min. Fig. 1 (bicycle): 6 min, 135 fps, PSNR 23.6; 51 min, 93 fps, PSNR 25.2.
- About 80% of training time is spent in Python code; only rasterisation is in optimised CUDA (§8).
- Peak GPU memory in training can exceed 20 GB for large scenes in the "unoptimized prototype" (§7.4).
- Rendering needs memory for the model (several hundred MB for large scenes) plus 30–500 MB for the rasteriser, depending on scene size and resolution (§7.4).

## Ablations (§7.3, Table 3)

PSNR (dB). The input images for this table were downsampled by the authors from high-resolution versions, to reduce artifacts such as JPEG compression in the pre-downscaled Mip-NeRF360 inputs (Table 3 caption), so its values are not those of Table 1 or Tables 5 and 8.

| Variant | Truck 5K | Garden 5K | Bicycle 5K | Truck 30K | Garden 30K | Bicycle 30K | Avg 5K | Avg 30K |
|---|---|---|---|---|---|---|---|---|
| Limited-BW | 14.66 | 22.07 | 20.77 | 13.84 | 22.88 | 20.87 | 19.16 | 19.19 |
| Random Init | 16.75 | 20.90 | 19.86 | 18.02 | 22.19 | 21.05 | 19.17 | 20.42 |
| No-Split | 18.31 | 23.98 | 22.21 | 20.59 | 26.11 | 25.02 | 21.50 | 23.90 |
| No-SH | 22.36 | 25.22 | 22.88 | 24.39 | 26.59 | 25.08 | 23.48 | 25.35 |
| No-Clone | 22.29 | 25.61 | 22.15 | 24.82 | 27.47 | 25.46 | 23.35 | 25.91 |
| Isotropic | 22.40 | 25.49 | 22.81 | 23.89 | 27.00 | 24.81 | 23.56 | 25.23 |
| Full | 22.71 | 25.82 | 23.18 | 24.81 | 27.70 | 25.65 | 23.90 | 26.05 |

Authors' readings, for these scenes:

- SfM initialisation: random initialisation avoids complete failure but degrades mainly in the background and appears to leave more floaters in poorly covered areas. The synthetic set does not show this, having no background and well-constrained cameras.
- Splitting is important for the background; cloning gives better and faster convergence, especially for thin structures. (On Truck at 30K, No-Clone is 0.01 dB above Full.)
- Limited-BW keeps gradients only for the $N = 10$ front-most Gaussians, twice the default of Pulsar: unstable optimisation, about 11 dB lower PSNR on Truck (24.81 to 13.84).
- Isotropic (one scalar radius): anisotropy improves alignment with surfaces and quality at the same number of points.
- SH improve overall PSNR through view-dependent effects.

# Assumptions

1. Static scene (§3) (hard).
2. Cameras calibrated by SfM, with a sparse point cloud (§3); the synthetic set uses its exact cameras and random initialisation (§7.2). The paper does not describe any refinement of camera parameters; Algorithm 1 updates only Gaussian attributes (derived reading).
3. Splats are small enough for one global depth order per tile to be a good approximation (§6; appendix C assumes "a high load of small splats").
4. Regions to be rendered are observed by the training views (§7.4).

# Failure regime

Limitations the authors name (§7.4):

- Artifacts in poorly observed regions; other methods also struggle there (Figs. 11, 12; views with little overlap with the training views).
- Elongated or "splotchy" Gaussians (Fig. 12); coarse anisotropic Gaussians with low detail (Fig. 11, Train).
- Occasional popping when the optimisation creates large Gaussians, tending to occur in regions with view-dependent appearance. Reasons given: trivial rejection via the guard band, and the simple visibility algorithm that can switch depth or blending order suddenly.
- No regularisation is applied.
- Very large scenes (e.g. urban) can need a lower position learning rate.
- Memory is significantly higher than for NeRF-based methods.

Proposed as future work: more principled culling, antialiasing, regularisation, compression of the representation (§7.4), mesh reconstruction and porting the rest of the optimisation to CUDA (§8).

# Numerical sensitivity

- Direct optimisation of $\Sigma$ can produce invalid matrices; hence Eq. 6 (§4).
- Means near the near plane and far outside the frustum give an unstable projected covariance; the guard band rejects them (§6).
- Reconstruction of opacities by repeated division is prone to instability; see the appendix C guards above.
- SH optimisation is sensitive to missing angular coverage; hence the band-by-band warm-up (§7.1).
- Optimisation is warmed up in resolution "for stability" (§7.1).
- Floating-point precision used by the implementation is not stated.

# Applicability

- Use when: novel views of a static captured scene are needed at real-time rates and several hundred MB of model memory is acceptable.
- Don't use when: the views of interest have little overlap with the captured ones, or memory is tightly limited (§7.4).
- Compared against: Mip-NeRF360, InstantNGP, Plenoxels (Table 1); Mip-NeRF, Point-NeRF (Table 2); Zhang et al. 2022 (§7.2 compactness).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| mildenhall2020-nerf | "using an equivalent image formation model as NeRF" (§1) | none (no page) | high | Same problem, different representation and renderer. |
| muller2022-instant-ngp | "we achieve similar quality as the basic InstantNGP at a similar training time" (§7.2, Tanks & Temples) | none (no page) | high | Benchmark baseline; would be a peer comparison if both had pages. |
| colmap | "cameras calibrated by SfM [Schönberger and Frahm 2016] which produces a sparse point cloud as a side-effect" (§3) | none (data-flow) | medium | The method starts from SfM output; it does not claim to build on COLMAP's algorithm. |
| Mip-NeRF360 (not registered) | "the current state-of-the-art in image quality for novel-view synthesis" (§2.2) | none (no id, no page) | high | Quality baseline. |
| Pulsar, Lassner and Zollhöfer 2021 (not registered) | "inspired our tile-based and sorting renderer" (§2.3) | none (no id, no page) | high | Direct inspiration of the rasteriser; Pulsar is order-independent and uses spheres (§2.3). |
| Zwicker et al. 2001a (not registered) | "demonstrate how to do this projection to image space" (§4) | none (no id, no page) | high | Source of Eq. 5. |

# Connections

- Builds on: schonberger2016-colmap (input cameras and points); compositing model shared with mildenhall2020-nerf; Zwicker et al. 2001 (projection); Lassner and Zollhöfer 2021 (tile and sort renderer); Kopanas et al. 2021 (CUDA kernels); Merrill and Grimshaw 2010 (radix sort).
- Enables: not stated beyond future work.
- Refutes / supersedes: none. §8 states that a continuous representation is "*not* strictly necessary" for fast, high-quality radiance field training.

# Not stated

- All learning rates, their decay values and the Adam hyperparameters.
- $\epsilon_\alpha$, $\tau_S$, the thresholds and period for removing large Gaussians, the opacity value at reset, the first and last densification iteration, the clone step.
- Units of the view-space gradient compared with $\tau_{pos}$.
- The gradients for position, opacity and SH (appendix A gives scaling and rotation only).
- Initial opacity, rotation and SH; whether the initial "axes" are standard deviations.
- The D-SSIM definition and window.
- $J$, $W$, camera and image conventions, intrinsics and distortion handling, the 2D mean, the per-pixel splat formula.
- The mapping from SH output to RGB, the view direction used, the background colour for real scenes.
- Which depth of a Gaussian is the sort key; the guard band width.
- Image resolutions per data set, so the resolution behind each FPS value; the L-PIPS backbone; run-to-run variation; Gaussian counts per real scene.
- Code repository and licence.

# Suspected misprints and inconsistencies

1. Eq. 2: $T_i = \prod_{j=1}^{i-1}(1-\alpha_i)$. The index should be $\alpha_j$, as in Eq. 3 and as Eq. 1 implies.
2. Eq. 4: $x$ appears without $\mu$, although the text centres the Gaussian at $\mu$.
3. §6 and appendix C: the intermediate opacities are recovered by dividing the accumulated opacity by each Gaussian's $\alpha$. Derived: with $A_{\text{after}} = 1-(1-A_{\text{before}})(1-\alpha)$, it is the transparency $1-A$ that is divided, by $(1-\alpha)$. The clamp $\alpha \le 0.99$ is consistent with that divisor.
4. §5.2: in the split case "we conserve total volume". Derived: two Gaussians with every axis divided by 1.6 have $2/1.6^3 \approx 0.49$ of the original ellipsoid volume; conservation would need a factor $2^{1/3} \approx 1.26$.
5. §1 gives "1-5 million Gaussians for all scenes tested"; §7.2 gives about 200–500K per synthetic scene.
6. §5.1 calls rasterisation "the main computational bottleneck of the optimization"; §8 says about 80% of training time is spent in Python code and only rasterisation is CUDA.
7. §7.2 gives 35–45 min training; Table 1 gives 26m54s on Tanks&Temples.
8. §7.2 compares with Mip-NeRF360 "on the same hardware"; footnote 2 says it was trained on A100 GPUs while the other numbers are on an A6000. The text's 10 s/frame corresponds to 0.1 FPS; Table 1 lists 0.06–0.14.
9. Algorithm 2 calls `CullGaussian(p, V)`; $p$ is not among the function's inputs (the means are $M$).
10. Notation: $S$ is the scaling matrix in Eq. 6 and the set of covariances in Algorithms 1 and 2; $M$ is $RS$ in appendix A and the set of means in the algorithms; $\tau_{pos}$ (§5.2) is $\tau_p$ and $\epsilon_\alpha$ is $\epsilon$ in Algorithm 1; $\epsilon$ is also the blending threshold of appendix C.
11. §2.2 says of InstantNGP and Plenoxels that SH serve "the former to represent directional effects directly, the latter to encode its inputs to the color network". The two are swapped: the same paragraph gives the MLP to InstantNGP and says that Plenoxels has no neural network, and Müller et al. 2022 feed the view direction to the colour network in an SH basis.

# Atlas update plan

## NEW: gaussian-splatting
Type: algorithm
Category: geometry
Primary source: this paper
- Goal: optimise a set of 3D Gaussians from calibrated images and sparse SfM points; render new views in real time.
- Algorithm: parameters and activations; Eq. 6; Eq. 5 with the Jacobian labelled as an expansion for a pinhole camera; Eq. 3 and its relation to Eq. 2; loss (Eq. 7); density control with $\tau_{pos}$, $\phi$, the intervals and the opacity reset; warm-ups; tile rasteriser and its approximation.
- Implementation: rotation from quaternion (Eq. 10) and $J$ in a few lines. Do not state learning rates or the unstated thresholds from this paper; take them from a pinned repository if a code source is added.
- Remarks: limitations of §7.4; memory against NeRF-based methods; appendix guards; numbers with data set, split and hardware.
- References: this paper; mildenhall2020-nerf and schonberger2016-colmap as references when their notes support the sentences used.
- `content/families.yaml` has no family for radiance fields or view synthesis; the page needs a family decision.

## UPDATE: colmap
Section: Remarks
- Optional single sentence: 3DGS initialises its Gaussians from the sparse points of SfM calibration (§3). Add to `sources.references` only if used. No relation is proposed.

## UPDATE: depth-anything-3
Section: none required
- The page mentions 3DGS as a downstream task; no edit proposed from this paper.

No relation is confirmed, so no `Relations:` line is recorded.

# Provenance

- Abstract, Fig. 1, claims of §1 and the Gaussian count: pp. 1:1-1:2. Related work: §2, pp. 1:2-1:4.
- Eqs. 1-3 and the NeRF relation: §2.3, p. 1:3.
- Inputs and overview: §3, p. 1:4. Eqs. 4-6, parameters, explicit gradients: §4, p. 1:4.
- Loss, activations, initial covariance, $\lambda$: §5.1, p. 1:5, Eq. 7. Density control: §5.2, pp. 1:5-1:6, Fig. 4.
- Rasteriser: §6, p. 1:6.
- Implementation, code URL, warm-ups: §7.1, p. 1:8. Results: §7.2, pp. 1:8-1:9, Tables 1-2, footnote 2.
- Ablations: §7.3, pp. 1:9-1:11, Table 3, Figs. 7-10. Limitations: §7.4, pp. 1:10-1:11, Figs. 11-12. Conclusion: §8, p. 1:11.
- Gradients (Eqs. 8-11): appendix A, p. 1:13. Algorithm 1: appendix B, p. 1:13. Rasteriser details and guards, Algorithm 2: appendix C, pp. 1:13-1:14. Per-scene Tables 4-9: appendix D, p. 1:14.
