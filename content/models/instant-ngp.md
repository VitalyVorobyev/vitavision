---
title: "Instant NGP"
date: 2027-01-01
summary: "A coordinate network whose input is encoded by trainable multiresolution hash tables, so that a small MLP suffices; trained per signal or scene by gradient descent for images, signed distance functions, radiance caching and radiance fields."
tags: ["deep-learning", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "hash tables of at most 32T values plus a small MLP; 12.2M in Fig. 7, which fits T = 2^19"
prerequisites: [radiance-fields, positional-encoding]
failureModes: []
sources:
  primary: muller2022-instant-ngp
  references:
    - mildenhall2020-nerf
    - kerbl2023-3dgs
    - wen2024-foundationpose
  notes: |
    Müller et al., ACM TOG 41(4), 102, 2022, authors' version arXiv 2201.05989v2.
    Levels Eqs. 2-3, spatial hash Eq. 4, Table 1 hyperparameters (Sec. 3);
    implementation and training (Sec. 4); applications (Sec. 5.1-5.4, Fig. 7,
    Fig. 9, Table 2); limits (Sec. 5-6); ray marching and occupancy grids
    (App. E). Comparison with 3D Gaussian Splatting: Kerbl et al., Table 1 and
    Sec. 7. NeRF training time: Mildenhall et al., Sec. 5.3. Reuse of the
    encoding: Wen et al., Sec. 3.2 and supplement.
    Both repository licences read at the pinned commits. No code is taken from
    either repository.
implementations:
  - role: official
    repo: https://github.com/NVlabs/instant-ngp
    commit: abe236ee00cf90cfca6e36e65c00435d5b21f50a
    framework: other
    license: "NVIDIA Source Code License for instant neural graphics primitives"
  - role: official
    repo: https://github.com/NVlabs/tiny-cuda-nn
    commit: 3daa6e5b8b8e0fa17971a1a20acfbb3754494b38
    framework: other
    license: BSD-3-Clause
relations:
  - type: compared_with
    target: gaussian-splatting
    confidence: high
    caution: "InstantNGP models take 13 or 48 MB, Gaussian models several hundred MB."
  - type: feeds_into
    target: foundationpose
    confidence: medium
    caution: "Only the multiresolution hash encoding is reused, in the neural object field of the model-free setup."
draft: false
---

# Motivation

The model maps a low-dimensional coordinate $\mathbf{x} \in [0,1]^d$, with optional auxiliary inputs, to a task-dependent value: a colour, a signed distance, or a density and radiance. It is fitted by gradient descent to one image, shape or scene. [NeRF](/atlas/nerf) passes a fixed [positional encoding](/atlas/positional-encoding) of sines and cosines to a large multilayer perceptron (MLP). Here the encoding is itself trainable, as in earlier grid and tree encodings: feature vectors belong to grids of several resolutions, and hash tables of bounded size store them. A small MLP then decodes the interpolated features. The tables of all levels can be queried in parallel, and no pruning or growth of the structure happens during training.

# Architecture

**Family & shape.** Hybrid of trainable feature grids and an MLP. The input is $\mathbf{x} \in \mathbb{R}^d$, with $d = 2$ for images and $d = 3$ for shapes and scenes, and auxiliary values $\boldsymbol\xi \in \mathbb{R}^E$. The encoding has $L$ levels with $F$ features each, so the MLP input has $LF + E$ values.

**Blocks.** *Multiresolution hash encoding (§3).* The grid resolutions grow geometrically from $N_{\min}$ to $N_{\max}$.

:::definition[Level resolutions]
Resolution of level $l = 0, \ldots, L-1$, with constant growth factor $b$.

$$
N_l = \left\lfloor N_{\min}\, b^{l} \right\rfloor, \qquad b = \exp\!\left(\frac{\ln N_{\max} - \ln N_{\min}}{L-1}\right).
$$
:::

At level $l$ the point is scaled to $\mathbf{x}_l = N_l \mathbf{x}$. The cell around $\mathbf{x}_l$ has $2^d$ integer vertices. Each level has its own table of at most $T$ entries of size $F$. If $(N_l+1)^d \le T$, the level is a dense grid with one entry per vertex. Otherwise the entry of a vertex is found by hashing.

:::definition[Spatial hash]
Table index of the integer vertex $\mathbf{v} \in \mathbb{Z}^d$, with $\oplus$ the bitwise exclusive OR.

$$
h(\mathbf{v}) = \Big( \bigoplus_{i=1}^{d} v_i\, \pi_i \Big) \bmod T, \qquad (\pi_1, \pi_2, \pi_3) = (1,\; 2654435761,\; 805459861).
$$
:::

The $2^d$ entries are interpolated linearly along each axis, and the results of all levels are concatenated.

:::definition[Encoded input]
$\theta_l[\mathbf{v}]$ is the entry of vertex $\mathbf{v}$ at level $l$, and $\mathbf{w} = \mathbf{x}_l - \lfloor \mathbf{x}_l \rfloor$.

$$
\begin{aligned}
\mathbf{f}_l &= \sum_{\mathbf{o} \in \{0,1\}^d} \Big( \prod_{i=1}^{d} \big(o_i w_i + (1-o_i)(1-w_i)\big) \Big)\, \theta_l\big[\lfloor \mathbf{x}_l \rfloor + \mathbf{o}\big], \\
\mathbf{y} &= \big(\mathbf{f}_0, \ldots, \mathbf{f}_{L-1}, \boldsymbol\xi\big) \in \mathbb{R}^{LF+E}.
\end{aligned}
$$
:::

Concatenation keeps the levels independent and parallel. Summing them would reduce $LF$ values to $F$, which may keep too little information. The authors call concatenation a default, not a rule.

The encoding of one 3D point in Python:

```python
import math

PRIMES = (1, 2654435761, 805459861)
L, F, N_MIN, N_MAX, T = 16, 2, 16, 2048, 2**19
b = math.exp((math.log(N_MAX) - math.log(N_MIN)) / (L - 1))
# The 1e-6 keeps rounding from losing one cell on the last level.
RES = [math.floor(N_MIN * b**l + 1e-6) for l in range(L)]

def index(v, n):
    if (n + 1) ** 3 <= T:  # dense level, one entry per vertex
        return v[0] + (n + 1) * (v[1] + (n + 1) * v[2])
    return ((v[0] * PRIMES[0]) ^ (v[1] * PRIMES[1]) ^ (v[2] * PRIMES[2])) % T

def encode(x, tables, xi=()):
    """x: 3 floats in [0, 1]. tables[l][i]: the F features of entry i at level l."""
    y = []
    for n, table in zip(RES, tables):
        p = [min(max(c, 0.0), 1.0) * n for c in x]
        lo = [min(int(c), n - 1) for c in p]  # c == n stays in the last cell
        w = [c - i for c, i in zip(p, lo)]
        f = [0.0] * F
        for corner in range(8):
            o = [(corner >> a) & 1 for a in range(3)]
            weight = math.prod(w[a] if o[a] else 1.0 - w[a] for a in range(3))
            entry = table[index([lo[a] + o[a] for a in range(3)], n)]
            f = [s + weight * e for s, e in zip(f, entry)]
        y += f
    return y + list(xi)  # L * F + len(xi) values
```

The dense-level index, the clamping and the added $10^{-6}$ are choices of this snippet. The paper writes the cell corners as $\lfloor \mathbf{x}_l \rfloor$ and $\lceil \mathbf{x}_l \rceil$; the snippet takes $\lfloor \mathbf{x}_l \rfloor + 1$ as the upper corner. With these settings the resolutions run from 16 to 2048, and the first five levels are dense.

*Collisions (§3).* Colliding vertices are not resolved by probing, bucketing or chaining. The paper argues as follows:

- Coarse levels map every vertex to its own entry, but can hold only a low-resolution signal.
- Fine levels hold detail and collide. The collisions are scattered pseudo-randomly, and two points are unlikely to collide on every level at once.
- Colliding samples average their gradients. A point on a visible surface produces larger gradients than a point in empty space, so the entry is fitted mainly to the former.
- Where the inputs concentrate in a small region, the fine levels see fewer collisions there.

*Hyperparameters (Table 1).*

| Parameter | Symbol | Value |
|---|---|---|
| Number of levels | $L$ | 16 |
| Entries per level, at most | $T$ | $2^{14}$ to $2^{24}$ |
| Features per entry | $F$ | 2 |
| Coarsest resolution | $N_{\min}$ | 16 |
| Finest resolution | $N_{\max}$ | 512 to 524 288 |

Only $T$ and $N_{\max}$ are tuned to the task. A larger $T$ gives higher quality and lower speed, with memory linear in $T$. $L$ and $F$ were chosen as a Pareto optimum at a roughly constant parameter budget.

*Applications (§4, §5).*

| Application | Input to output | Training data and loss | MLP, hidden layers of width 64 | $N_{\max}$ |
|---|---|---|---|---|
| Gigapixel image | 2D pixel coordinate to RGB | the image; $\mathcal{L}^2$ | 2 | half of the image width |
| Signed distance function (SDF) | 3D position to distance | samples from a triangle mesh; mean absolute percentage error | 2 | 2048 times scene size |
| Neural radiance caching | 3D position and per-pixel features to colour | online from a path tracer; luminance-relative $\mathcal{L}^2$ | 2 | $2^{19}$ |
| Radiance field | 3D position and view direction to density and colour | posed RGB images; $\mathcal{L}^2$ after ray marching | density 1, colour 2 | 2048 times scene size |

View direction and material parameters are auxiliary inputs and are not hashed. Radiance caching encodes them with a one-blob encoding.

*Radiance field head (§5.4).* The density MLP maps the encoded position to 16 values. The first is a log-density, $\sigma = \exp(\cdot)$. The colour MLP takes these 16 values and the view direction in 16 spherical harmonic coefficients (degrees 0 to 3). The output activation is a sigmoid for low-dynamic-range images and an exponential for linear high-dynamic-range images.

*Sampling along rays (§5.4, Appendix E).* The coarse and fine networks of NeRF are not used. An occupancy grid skips empty space in the [radiance field](/atlas/radiance-fields).

:::algorithm[Ray marching with an occupancy grid]
::input[Rays; the current density model; a cascade of $K$ grids of $128^3$ one-bit cells, with $K = 1$ for synthetic scenes and up to 5 for large real scenes.]
::output[Samples at which the model is evaluated; updated occupancy bits.]

1. Step along a ray by $\sqrt{3}/1024$ in the unit cube (synthetic scenes). In other scenes the step is $t/256$ at distance $t$, clamped to $[\sqrt{3}/1024,\; s\sqrt{3}/1024]$, where $s$ is the largest side of the scene bounding box.
2. Skip a sample whose cell bit is low.
3. Stop the ray when its transmittance falls below $10^{-4}$.
4. Every 16 training iterations, multiply the stored density of each cell by 0.95.
5. Draw $M$ candidate cells and raise each to the model density at a random location inside it, if that is larger.
6. Set the bit of a cell if its density exceeds $0.01 \cdot 1024/\sqrt{3}$, an opacity of about 0.01 over a minimal step.
:::

$M = K \cdot 128^3$ during the first 256 training steps. Afterwards $M$ is half that, split evenly between uniform draws and draws from occupied cells. Each batch has a fixed number of samples, and as many rays as fit.

**Training.** One model is fitted per image, shape or scene, and online during rendering for radiance caching. Implementation and optimiser settings (§4):

- CUDA, with the fully fused MLPs of `tiny-cuda-nn`; table entries in half precision with a full-precision master copy.
- MLP weights initialised by the method of Glorot and Bengio; table entries uniform in $[-10^{-4}, 10^{-4}]$.
- Adam with $\beta_1 = 0.9$, $\beta_2 = 0.99$, $\epsilon = 10^{-15}$. The small $\epsilon$ speeds up table entries whose gradients are sparse and weak.
- L2 regularisation of $10^{-6}$ on the MLP weights, not on the tables.
- Learning rate $10^{-4}$ for SDF and $10^{-2}$ otherwise; batch of $2^{14}$ for radiance caching and $2^{18}$ otherwise.
- For radiance fields the learning rate is multiplied by 0.33 after 20 000 steps and again after every further 10 000.

*Radiance field results.* Mean PSNR over the 8 synthetic scenes of the NeRF paper, from Table 2; the authors' runs use one RTX 3090. "Frequency" is a nearly identical version of the code, with the hash encoding replaced by a frequency encoding and the MLP enlarged to about NeRF's size.

| Method | Training time | Mean PSNR (dB) | Origin of the value |
|---|---|---|---|
| Hash encoding | 5 s | 29.261 | run by the authors |
| Hash encoding | 15 s | 31.407 | run by the authors |
| Hash encoding | 1 min | 32.635 | run by the authors |
| Hash encoding | 5 min | 33.176 | run by the authors |
| Frequency | 1 min | 26.669 | run by the authors |
| Frequency | 5 min | 30.056 | run by the authors |
| NeRF | "hours" in Table 2 | 31.005 | copied from its paper |
| NSVF | "hours" in Table 2 | 31.739 | copied from its paper |
| mip-NeRF | "hours" in Table 2 | 33.090 | copied from its paper |

**Complexity.** The tables hold $F \sum_l \min\big(T, (N_l+1)^d\big)$ values, at most $TLF = 32\,T$. For $T = 2^{19}$, $N_{\max} = 2048$ and $d = 3$ this is 12.2M, about 73 % of the bound. A lookup takes constant time with no control flow. The authors report a performance drop beyond $T = 2^{19}$ on an RTX 3090.

# Implementations

`instant-ngp` implements the radiance field, SDF and image applications, and a fit of volumes. Its README does not list radiance caching. It is under the NVIDIA Source Code License for instant neural graphics primitives, which allows others than NVIDIA non-commercial use only, meaning research or evaluation. It is not an open-source licence. `tiny-cuda-nn` is the authors' CUDA framework for small neural networks. It contains the hash encoding and the fused MLPs, with PyTorch bindings, but no radiance field renderer. It is under a three-clause BSD licence.

# Assessment

**Novelty.**

- Uses trainable features on multiresolution grids in place of NeRF's fixed frequency encoding, which allows a much smaller MLP. Trainable grid encodings existed before (§2); the new part is their storage in hash tables.
- Stores fine levels in hash tables of fixed size and leaves collisions to gradient averaging and the MLP, unlike earlier spatial hashing for 3D reconstruction.
- Needs no pruning, splitting or other structural update of the encoding during training.
- One encoding serves four applications, with $T$ and $N_{\max}$ as the values tuned per task. [FoundationPose](/atlas/foundationpose) reuses it, with 4 levels, in its neural object field (Wen et al., §3.2 and supplement).

**Strengths.**

- At equal training time, with the same code and GPU, the hash encoding with a small MLP reaches 33.176 dB against 30.056 dB after 5 min, and 32.635 against 26.669 dB after 1 min (Table 2; model sizes differ). The authors estimate a speed-up of 20 to 60 times from the encoding and the smaller MLP together (§5.4). On the mean, the 5 min frequency result is passed between 5 s and 15 s.
- After 5 min the mean PSNR is 33.176 dB against mip-NeRF's published 33.090 dB: higher on Ficus, Drums, Ship and Lego, lower on Mic, Chair, Hotdog and Materials. This is not a matched comparison. Neither training time, model size, code nor hardware is held equal. NeRF's own paper reports 1 to 2 days per scene on a V100.
- The authors report rendering at 60 fps at HD resolution (§5.4). In radiance caching the method runs at 133 fps against 147 fps with a triangle-wave encoding at 1920×1080, an overhead of 0.7 ms (Fig. 9). The quality gain there is shown only in images.
- For the lizard shape of Fig. 7, the hash encoding (12.2M parameters, 1 min 19 s) reaches an intersection over union (IoU) of 0.9872, and NGLOD (11.1M, 1 min 37 s) 0.9911, both after 11 000 steps. The authors give NGLOD the highest visual quality. On a gigapixel panorama, with a parameter count similar to ACORN's, ACORN's 38.59 dB (36.9 h) is reached in 2.5 min; the authors call the speeds hard to compare.

**Limitations.**

- Hash collisions leave a grainy microstructure, most visible on SDF surfaces. Longer training does not remove it.
- PSNR is lower on scenes with complex view-dependent reflections. On Materials the 29.78 dB after 5 min is below mip-NeRF (30.71 dB) and NSVF (32.68 dB), which the authors attribute to the small MLP (Table 2).
- The encoding is continuous but its derivative is not. A smoothstep on the weights gives continuous derivatives, but is not used in the results because quality tends to drop (Appendix A).
- The features are not laid out regularly over the input domain, which makes generative use harder than with a dense grid (§6). The radiance field results do not separate the effect of the ray marching from that of the encoding and network (§5.4).

## When to choose Instant NGP over 3D Gaussian Splatting

Both fit a radiance field to posed photographs. [3D Gaussian Splatting](/atlas/gaussian-splatting) stores explicit Gaussians and rasterises them instead of sampling a network along rays. The authors of 3D Gaussian Splatting (Kerbl et al.) ran both methods on an A6000 GPU (Table 1). Every 8th photograph is held out, values are means over the scenes of a set, and image resolutions are not listed. PSNR and SSIM are better when higher, LPIPS when lower. INGP-Base trains for 35 000 iterations, and INGP-Big is a slightly larger network suggested by the Instant NGP authors. 3DGS is shown after 7000 and 30 000 iterations.

| Data set and method | PSNR (dB) | SSIM | LPIPS | Training | fps | Model size |
|---|---|---|---|---|---|---|
| Mip-NeRF360 (9 scenes), INGP-Base | 25.30 | 0.671 | 0.371 | 5 min 37 s | 11.7 | 13 MB |
| Mip-NeRF360, INGP-Big | 25.59 | 0.699 | 0.331 | 7 min 30 s | 9.43 | 48 MB |
| Mip-NeRF360, 3DGS 7K | 25.60 | 0.770 | 0.279 | 6 min 25 s | 160 | 523 MB |
| Mip-NeRF360, 3DGS 30K | 27.21 | 0.815 | 0.214 | 41 min 33 s | 134 | 734 MB |
| Tanks&Temples (2 scenes), INGP-Base | 21.72 | 0.723 | 0.330 | 5 min 26 s | 17.1 | 13 MB |
| Tanks&Temples, INGP-Big | 21.92 | 0.745 | 0.305 | 6 min 59 s | 14.4 | 48 MB |
| Tanks&Temples, 3DGS 7K | 21.20 | 0.767 | 0.280 | 6 min 55 s | 197 | 270 MB |
| Tanks&Temples, 3DGS 30K | 23.14 | 0.841 | 0.183 | 26 min 54 s | 154 | 411 MB |
| Deep Blending (2 scenes), INGP-Base | 23.62 | 0.797 | 0.423 | 6 min 31 s | 3.26 | 13 MB |
| Deep Blending, INGP-Big | 24.96 | 0.817 | 0.390 | 8 min | 2.79 | 48 MB |
| Deep Blending, 3DGS 7K | 27.78 | 0.875 | 0.317 | 4 min 35 s | 172 | 386 MB |
| Deep Blending, 3DGS 30K | 29.41 | 0.903 | 0.243 | 36 min 2 s | 137 | 676 MB |

In favour of Instant NGP:

- The stored model takes 13 or 48 MB against 270 to 734 MB. Rendering 3DGS needs a further 30 to 500 MB for the rasteriser, and training in the authors' prototype can exceed 20 GB of GPU memory on large scenes.
- Training takes 5 to 8 min, against 27 to 42 min for 30 000 iterations of 3DGS.
- On Tanks&Temples, INGP-Base has a higher PSNR than 3DGS 7K (21.72 against 21.20 dB) in less time, with a lower SSIM and a higher LPIPS.
- It takes posed images only. 3DGS also starts from the sparse points of structure from motion, and loses quality on real scenes without them.
- The same encoding also serves images, SDFs and radiance caching.

In favour of 3D Gaussian Splatting:

- Rendering runs at 134 to 197 fps against 2.79 to 17.1 fps.
- After 30 000 iterations PSNR and SSIM are higher and LPIPS is lower than for both Instant NGP variants on all three sets.
- After 7000 iterations SSIM and LPIPS are better than those of both variants on all three sets. PSNR is higher than that of both on Deep Blending, 0.01 dB above INGP-Big on Mip-NeRF360, and lower than that of both on Tanks&Temples.

On the synthetic scenes, the 3DGS paper copies the 5 min Instant NGP values from Table 2 above, so that row is not a same-hardware comparison. Both official codes are restricted to non-commercial research or evaluation: Instant NGP by the NVIDIA Source Code License for instant neural graphics primitives, 3DGS by the Gaussian-Splatting License of Inria and MPII.

# References

1. T. Müller, A. Evans, C. Schied, A. Keller. *Instant Neural Graphics Primitives with a Multiresolution Hash Encoding.* ACM Transactions on Graphics, 41(4), 2022. [arxiv:2201.05989](https://arxiv.org/abs/2201.05989)
2. B. Mildenhall, P. P. Srinivasan, M. Tancik, J. T. Barron, R. Ramamoorthi, R. Ng. *NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis.* European Conference on Computer Vision (ECCV), 2020. [arxiv:2003.08934](https://arxiv.org/abs/2003.08934)
3. B. Kerbl, G. Kopanas, T. Leimkühler, G. Drettakis. *3D Gaussian Splatting for Real-Time Radiance Field Rendering.* ACM Transactions on Graphics, 42(4), 2023. [arxiv:2308.04079](https://arxiv.org/abs/2308.04079)
4. B. Wen, W. Yang, J. Kautz, S. Birchfield. *FoundationPose: Unified 6D Pose Estimation and Tracking of Novel Objects.* CVPR, 2024. [arxiv:2312.08344](https://arxiv.org/abs/2312.08344)
