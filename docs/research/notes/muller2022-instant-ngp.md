---
paper_id: muller2022-instant-ngp
title: "Instant Neural Graphics Primitives with a Multiresolution Hash Encoding"
authors: ["T. Müller", "A. Evans", "C. Schied", "A. Keller"]
year: 2022
url: https://arxiv.org/pdf/2201.05989
created: 2027-01-01
relevant_atlas_pages: [positional-encoding, foundationpose]
---

Cache edition note: the cached PDF is arXiv 2201.05989v2 (4 May 2022), marked as the authors' version of the ACM Transactions on Graphics article (41, 4, Article 102, July 2022), 15 pages with appendices A-E. Locators give sections and the printed page 102:p (PDF page p). It was not compared with the publisher's version.

# Setting

"Neural graphics primitives": functions of low-dimensional coordinates represented by small multilayer perceptrons, fitted per signal or per scene (§1). The paper proposes an input encoding and applies it to four tasks (§1, §5):

| Task | Input to output | $d$ | Training data and loss |
|---|---|---|---|
| Gigapixel image | pixel coordinate to RGB | 2 | the image; $\mathcal{L}^2$ (§4, §5.1) |
| Signed distance function (SDF) | 3D position to distance to a surface | 3 | samples from a triangle mesh; MAPE (§4, §5.2, Appendix C) |
| Neural radiance caching (NRC) | per-pixel feature buffers to colour | 3 (position), plus auxiliary inputs | online from a path tracer; luminance-relative $\mathcal{L}^2$ (§4, §5.3) |
| NeRF | 3D position and view direction to density and colour | 3, plus auxiliary inputs | posed 2D RGB images through a differentiable ray marcher; $\mathcal{L}^2$ (§4, §5.4) |

# Core idea

Replace a large MLP by a small one fed with trainable features. $L$ grids of geometrically increasing resolution are each backed by a table of at most $T$ feature vectors of size $F$. An input point looks up the $2^d$ corners of its cell on every level, at coarse levels one entry per vertex and at fine levels through a spatial hash, interpolates them linearly, and concatenates the levels (§3, Fig. 3). Hash collisions are not resolved explicitly; gradient-based training and the MLP are relied on to cope with them (§3). No pruning or other structural update of the encoding is needed during training (§1, §2).

# Claimed contributions

The paper has no numbered contribution list. Its claims:

- C1, adaptivity: at coarse resolutions a 1:1 mapping, at fine ones a hash table where colliding gradients average and the most relevant dominate, so that sparse areas with important fine detail are prioritised automatically (§1).
- C2, efficiency: lookups are $\mathcal{O}(1)$, need no control flow, and the tables of all levels can be queried in parallel (§1).
- C3, task independence: "configured by just two values" $T$ and $N_{max}$, "yielding state-of-the-art quality on a variety of tasks" after a few seconds of training (§1). This is the authors' claim on the tasks of §5 at that time.
- C4: "a combined speedup of several orders of magnitude", training in seconds and rendering in tens of milliseconds at 1920×1080 (Abstract).

# Method

## Levels (§3, p. 102:4)

Trainable parameters are the MLP weights $\Phi$ and the encoding parameters $\theta$. Level resolutions:

$$
N_l := \left\lfloor N_{\min}\, b^l \right\rfloor \quad (2), \qquad b := \exp\!\left(\frac{\ln N_{\max} - \ln N_{\min}}{L-1}\right) \quad (3),
$$

with $l = 0, \ldots, L-1$ (the levels are numbered from 0 in Fig. 3). $N_{\max}$ is chosen to match the finest detail in the training data; $b \in [1.26, 2]$ in the paper's uses.

Per level: scale $\mathbf{x} \in \mathbb{R}^d$ by $N_l$, take $\lfloor \mathbf{x}_l \rfloor = \lfloor \mathbf{x} N_l \rfloor$ and $\lceil \mathbf{x}_l \rceil = \lceil \mathbf{x} N_l \rceil$; the two span a voxel with $2^d$ integer vertices. Where $(N_l+1)^d \le T$ a dense grid fits and the mapping from vertex to entry is 1:1. At finer levels the entry index is

$$
h(\mathbf{x}) = \left( \bigoplus_{i=1}^{d} x_i \pi_i \right) \bmod T \quad (4),
$$

$\oplus$ bit-wise XOR, $x_i$ the integer vertex coordinates. The paper sets $\pi_1 := 1$ "for better cache coherence", $\pi_2 = 2\,654\,435\,761$, $\pi_3 = 805\,459\,861$, and notes that only $d-1$ of the $d$ dimensions need to be permuted. The hash is credited to Teschner et al. 2003.

The corner features are interpolated $d$-linearly with weight $\mathbf{w}_l := \mathbf{x}_l - \lfloor \mathbf{x}_l \rfloor$. Each level has its own table $\theta_l$ (Fig. 3 caption).

## Concatenation (§3, §6)

The $L$ interpolated vectors and auxiliary inputs $\xi \in \mathbb{R}^E$ are concatenated into $\mathbf{y} \in \mathbb{R}^{LF+E}$, the MLP input. Reasons for concatenating and not summing (§6): the levels are processed independently in parallel, and reducing $LF$ to $F$ values may keep too little information. The authors call it a default, not a rule; reduction may suit a very expensive network.

Auxiliary inputs (§4): view direction and material parameters are not hashed. NRC uses the one-blob encoding; NeRF projects the direction on a spherical-harmonics basis.

## Index computation checked (derived)

Eqs. 2-4 were implemented for this note. Results:

- $\pi_2$ and $\pi_3$ are primes below $2^{32}$.
- For $T = 2^k$, $k \le 32$, computing $x_i\pi_i$ in wrapping 32-bit arithmetic gives the same index as exact integer arithmetic (the low $k$ bits of a product and of an XOR depend only on the low bits of the operands; 100,000 random vertices each for $T = 2^{14}, 2^{19}, 2^{24}$ showed no difference). For a $T$ that is not a power of two the two differ. The paper states no integer width.
- $N_{\min}=16$, $N_{\max}=2048$, $L=16$ give $b = 1.3819$ and $N_l$ = 16, 22, 30, 42, 58, 80, 111, 153, 212, 294, 406, 561, 776, 1072, 1482, 2048. With $T = 2^{19}$ and $d = 3$ the first five levels are dense.
- Eq. 2 evaluated in double precision can return $N_{\max} - 1$ on the last level (for example $N_{\max} = 1024$ gives 1023.999..., floored to 1023).
- The eight corner weights sum to 1 on every level.
- $\sum_l \min(T, (N_l+1)^3) F$ with $N_{\max}=2048$, $T=2^{19}$, $F=2$ gives 12.20 million, which matches the 12.2M of Fig. 7. For Fig. 2 the paper does not state $N_{\max}$: $N_{\max}=4096$ gives the 12.6M of (f) but 496k instead of the 494k of (e), $N_{\max}=2048$ gives 12.2M and 493k, and no $N_{\max}$ gives both printed counts.
- The 2D counts of Fig. 6 (117k, 2.7M, 47.5M for $T = 2^{12}, 2^{17}, 2^{22}$) are reproduced only in part. With $N_{\max} = 11\,733$ (half of 23,466, the second number of the printed resolution) and the 6.3k weights of the MLP the sum is 116.7k, 2.52M, 47.5M; the middle count does not agree. With $N_{\max} = 10\,000$ it is 116k, 2.47M, 44.8M.

The index of a vertex inside a dense level is not given by the paper.

## Collisions (§3 "Implicit hash collision resolution", p. 102:5)

The paper's argument:

- Coarse levels are injective, so the encoding as a whole is; they can only hold a low-resolution version of the signal.
- Fine levels hold small features but collide. Equal integer coordinates of nearby inputs are not a collision; a collision is two different integer coordinates with one index.
- Collisions are pseudo-randomly scattered over space and statistically unlikely to occur at every level at once for a given pair of points.
- Colliding samples average their gradients. A point on a visible surface with high density produces large gradients, a point in empty space small ones, so the entry is optimised for the more important point.
- $N_{\min}$ is "guaranteed to be collision-free"; $N_{\max}$ can be chosen generously because only $\mathcal{O}(\log(N_{\max}/N_{\min}))$ levels cover the range.

No explicit handling (probing, bucketing, chaining) is used (§2, §3). Online adaptivity: if inputs concentrate in a region during training, finer levels see fewer collisions there (§3).

The remaining artefact is "grainy" microstructure, most visible on SDFs, attributed to collisions the MLP cannot fully compensate; it does not disappear with longer training (§5.2, §6, Fig. 7).

## Hyperparameters (Table 1, p. 102:4)

| Parameter | Symbol | Value |
|---|---|---|
| Number of levels | $L$ | 16 |
| Max. entries per level (table size) | $T$ | $2^{14}$ to $2^{24}$ |
| Feature dimensions per entry | $F$ | 2 |
| Coarsest resolution | $N_{\min}$ | 16 |
| Finest resolution | $N_{\max}$ | 512 to 524288 |

- The table's caption says only $T$ and $N_{\max}$ need tuning to the task. The number of encoding parameters is bounded by $T \cdot L \cdot F = T \cdot 16 \cdot 2$ (§3).
- $N_{\max}$ (§4): $2048 \times$ scene size for NeRF and SDF, half of the image width for gigapixel images, $2^{19}$ for radiance caching.
- $L$ and $F$ were chosen as a Pareto optimum at roughly constant parameter count, $F \cdot T \cdot L = 2^{24}$ for SDF and NeRF and $2^{28}$ for the gigapixel image (§3, Fig. 5). $F = 1$ is slow on the RTX 3090 because atomic half-precision accumulation is efficient only for 2D vectors (Fig. 5 caption).
- Larger $T$: higher quality, lower performance, memory linear in $T$ (§3, Fig. 4).

## Smooth interpolation (Appendix A, optional)

Applying $S_1(x) = x^2(3-2x)$ (5), with $S_1'(x) = 6x(1-x)$ (6), to the interpolation weights makes the encoding $C^1$; each level is then offset by half its voxel size $1/(2N_l)$. The authors do not use it in any result because quality tends to drop (§3, Appendix A).

## MLP sizes

| Application | MLP | Locator |
|---|---|---|
| Gigapixel, SDF, NRC | two hidden layers of width 64, ReLU, linear output | §4 |
| NeRF | density MLP with 1 hidden layer and colour MLP with 2 hidden layers, all 64 wide | §5.4 |

§4 states the first row as "all tasks, except for NeRF".

NeRF network (§5.4):

- Density MLP: $\mathbf{y} = \mathrm{enc}(\mathbf{x};\theta)$ to 16 values; the first is treated as log-space density.
- Colour MLP input: those 16 values and the view direction projected on "the first 16 coefficients of the spherical harmonics basis (i.e. up to degree 4)".
- Output activation: sigmoid for low-dynamic-range (sRGB) training data, exponential for high-dynamic-range (linear HDR) data; the authors prefer HDR.
- Fig. 10 (Lego, 31,000 steps) sweeps colour-MLP depth 1-3 and width 16-256; deeper density MLPs gave no improvement.
- Fig. 11 (NeRF, 1 min): replacing the MLP by one linear layer lowers quality and shows collision artefacts; the MLP costs only 15% more.

## Training and implementation (§4, p. 102:6)

- CUDA, integrated with the fully fused MLPs of the `tiny-cuda-nn` framework. PyTorch bindings are also released; speed-ups of about 10× over a naive Python implementation (footnote 1).
- Hash table entries in half precision (2 bytes), with a full-precision master copy for updates.
- Levels are evaluated one after another over the whole batch to use the caches.
- Initialisation: MLP weights by Glorot and Bengio; table entries from $\mathcal{U}(-10^{-4}, 10^{-4})$ (other choices, including zero, converged very slightly more slowly at first).
- Adam on both, $\beta_1 = 0.9$, $\beta_2 = 0.99$, $\epsilon = 10^{-15}$. The small $\epsilon$ "can significantly accelerate" convergence of table entries whose gradients are sparse and weak.
- L2 regularisation with factor $10^{-6}$ on the MLP weights, not on the table entries.
- Learning rate $10^{-4}$ for SDF, $10^{-2}$ otherwise.
- Batch size $2^{14}$ for radiance caching, $2^{18}$ otherwise.
- Adam steps are skipped for table entries with exactly zero gradient (about 10% faster; no loss of convergence observed).
- Losses: $\mathcal{L}^2$ for images and NeRF; for SDF the mean absolute percentage error $\frac{|\text{prediction} - \text{target}|}{|\text{target}| + 0.01}$; for radiance caching a luminance-relative $\mathcal{L}^2$.
- NeRF schedule (§5.4, p. 102:10): learning rate multiplied by 0.33 after 20k steps and again every further 10k steps.

## Hardware (§4)

NVIDIA RTX 3090, 6 MB L2 cache. Encoding performance is roughly constant for $T \le 2^{19}$ and drops beyond, which the paper explains by the cache being too small for a level when $2 \cdot T \cdot F > 6 \cdot 2^{20}$ (see "Suspected misprints", item 3).

## NeRF sampling (§5.4, Appendix E)

Not NeRF's coarse and fine networks. Samples are placed with an occupancy grid and a step rule:

- Synthetic scenes are bounded to $[0,1]^3$; fixed step $\Delta t := \sqrt{3}/1024$.
- Other scenes: $\Delta t := t/256$, clamped to $[\sqrt{3}/1024,\; s\sqrt{3}/1024]$, $s$ the size of the largest axis of the scene bounding box.
- Marching stops when the transmittance falls below $\epsilon = 10^{-4}$.
- Cascade of $K$ occupancy grids of $128^3$ cells, one bit each, Morton order; $K = 1$ for synthetic scenes, $K \in [1,5]$ for larger real ones. Grid $k$ spans $[-2^{k-1}+0.5,\; 2^{k-1}+0.5]^3$, centred on $(0.5,0.5,0.5)$. A sample is skipped if the bit of its cell is low; the finest grid covering $\mathbf{x}$ with cell side larger than $\Delta t$ is queried.
- Update every 16 training iterations, with a second set of full-precision density grids: (1) decay each cell by 0.95; (2) draw $M$ candidate cells and set each to the maximum of its value and the model density at a random location in the cell; (3) set the bit by thresholding the density at $t = 0.01 \cdot 1024/\sqrt{3}$, which corresponds to an opacity of $1 - \exp(-0.01) \approx 0.01$ for a minimal step.
- $M = K \cdot 128^3$, uniform without repetition, during the first 256 steps; afterwards $M = K \cdot 128^3/2$, half uniform and half restricted to occupied cells by rejection.
- Input coordinates are mapped linearly into the unit cube; warping of space toward the origin (as in NeRF's NDC) curves the rays and reconstructed worse in the authors' implementation (Appendix E.1).
- Batches have a fixed size of 256 Ki samples and as many rays as fit (Appendix E.3); for the synthetic scenes 3.1 to 25.7 samples per ray and 10 Ki to 85 Ki rays per batch (Table 3). Frequency-encoding variant: 2.5 to 9 samples, 29 Ki to 105 Ki rays. mip-NeRF: 1 Mi samples, 128 + 128 per ray, 4 Ki rays.

## SDF training data (Appendix B, C)

- 1/8 of positions uniform in the unit cube, 4/8 uniform on the mesh surface, 3/8 surface points perturbed by a logistic distribution with standard deviation $r/1024$, $r$ the bounding radius of the mesh.
- Unsigned distance from a bounding volume hierarchy; sign from 32 "stab rays" on a randomly offset Fibonacci lattice: positive (outside) if any ray reaches infinity, else negative. OptiX 7 is used for the ray intersections.
- Baseline NGLOD was reimplemented with concatenation in place of summation, $F = 8$, $L = 10$, lookups from level 4.

# Reported results

## Encodings compared (Fig. 2, p. 102:3; one NeRF scene, 11,000 steps, the fast NeRF implementation)

| Variant | Trainable parameters (MLP + encoding) | Time (mm:ss) | PSNR (dB) |
|---|---|---|---|
| (a) no encoding | 411k + 0 | 11:28 | 18.56 |
| (b) frequency encoding, 8×256 MLP | 438k + 0 | 12:45 | 22.90 |
| (c) dense grid $128^3$, 16-d features | 10k + 33.6M | 1:09 | 22.35 |
| (d) dense grids, 8 resolutions $16^3$ to $173^3$, 2-d | 10k + 16.3M | 1:26 | 23.62 |
| (e) hash, $T = 2^{14}$ | 10k + 494k | 1:48 | 22.61 |
| (f) hash, $T = 2^{19}$ | 10k + 12.6M | 1:47 | 24.58 |

In this example 53,807 cells (2.57%) of the $128^3$ grid touch the visible surface (§2).

## Gigapixel image (§5.1, Figs. 4 and 6)

- Tokyo panorama: ACORN reaches 38.59 dB PSNR after 36.9 h. With a similar parameter count ($T = 2^{24}$) the hash encoding reaches the same PSNR after 2.5 min and peaks at 41.9 dB after 4 min. The authors say the speeds are hard to compare: about 10× comes from the fully fused CUDA kernels and much of the remaining 10×-100× from the smaller MLP.
- Fig. 6: a 20,000 × 23,466 image; $T = 2^{22}$, 47.5M parameters (3.4% of the input's degrees of freedom), 29.8 dB.

## SDF (§5.2, Fig. 7, p. 102:8; 11,000 steps)

Parameters / time (mm:ss) / IoU. IoU compares the signs of the SDFs at 128 million uniform points in the bounding box (footnote 2).

| Shape (named by its place in Fig. 7) | NGLOD | Hash | Frequency |
|---|---|---|---|
| Cow (top left) | 22.3M / 1:56 / 0.9777 | 12.2M / 1:14 / 0.9812 | 124.9k / 1:32 / 0.8432 |
| Bearded man (top right) | 16.0M / 1:49 / 0.9998 | 12.2M / 1:54 / 0.9997 | 124.9k / 2:10 / 0.9898 |
| Lizard (bottom left) | 11.1M / 1:37 / 0.9911 | 12.2M / 1:19 / 0.9872 | 124.9k / 1:35 / 0.8470 |
| Clockwork (bottom right) | 24.2M / 1:50 / 0.9749 | 12.2M / 1:04 / 0.9691 | 124.9k / 1:21 / 0.7575 |

The authors: NGLOD, which uses an octree built around the reference mesh, gives the highest visual quality; the hash encoding is similar in IoU, defines the SDF everywhere in the volume, and shows undesirable surface roughness.

## Neural radiance caching (§5.3, Figs. 8-9)

- 133 FPS with the hash encoding against 147 FPS with the triangle-wave encoding of Müller et al. 2021, at 1920×1080: 0.7 ms overhead, covering training and evaluation.
- Training budget one millisecond per frame (Fig. 8 caption). The cache is shown directly at the first path vertex to expose its error.
- The quality improvement is shown only as images; no error metric.

## NeRF (§5.4, Table 2, p. 102:10; synthetic scenes of Mildenhall et al., PSNR in dB)

| Method (training time) | Mic | Ficus | Chair | Hotdog | Materials | Drums | Ship | Lego | avg. |
|---|---|---|---|---|---|---|---|---|---|
| Ours: Hash (1 s) | 26.09 | 21.30 | 21.55 | 21.63 | 22.07 | 17.76 | 20.38 | 18.83 | 21.202 |
| Ours: Hash (5 s) | 32.60 | 30.35 | 30.77 | 33.42 | 26.60 | 23.84 | 26.38 | 30.13 | 29.261 |
| Ours: Hash (15 s) | 34.76 | 32.26 | 32.95 | 35.56 | 28.25 | 25.23 | 28.56 | 33.68 | 31.407 |
| Ours: Hash (1 min) | 35.92 | 33.05 | 34.34 | 36.78 | 29.33 | 25.82 | 30.20 | 35.63 | 32.635 |
| Ours: Hash (5 min) | 36.22 | 33.51 | 35.00 | 37.40 | 29.78 | 26.02 | 31.10 | 36.39 | 33.176 |
| mip-NeRF (~hours) | 36.51 | 33.29 | 35.14 | 37.48 | 30.71 | 25.48 | 30.41 | 35.70 | 33.090 |
| NSVF (~hours) | 34.27 | 31.23 | 33.19 | 37.14 | 32.68 | 25.18 | 27.93 | 32.29 | 31.739 |
| NeRF (~hours) | 32.91 | 30.13 | 33.00 | 36.18 | 29.62 | 25.01 | 28.65 | 32.54 | 31.005 |
| Ours: Frequency (5 min) | 31.89 | 28.74 | 31.02 | 34.86 | 28.93 | 24.18 | 28.06 | 32.77 | 30.056 |
| Ours: Frequency (1 min) | 26.62 | 24.72 | 28.51 | 32.61 | 26.36 | 21.33 | 24.32 | 28.88 | 26.669 |

- The numbers of mip-NeRF, NSVF and NeRF are taken from their papers (caption). Only PSNR is reported. Against these three the table is matched neither in training time nor in model size; the only equal-time rows are Hash against Frequency at 1 min (32.635, 26.669) and at 5 min (33.176, 30.056), with models of different size.
- The authors: competitive with NeRF and NSVF after 15 s, with mip-NeRF after 1 to 5 min; best on Ficus, Drums, Ship and Lego (at 5 min); mip-NeRF and NSVF are better on view-dependent scenes such as Materials, which they attribute to the small MLP.
- "Ours: Frequency" replaces the hash encoding and enlarges the MLP to about NeRF's; it approaches NeRF's quality after about 5 min. The paper says the full method passes it after 5 s to 15 s, a 20-60× improvement due to the encoding and smaller MLP. Observation of this note: at 5 s the average (29.261) is still below Frequency at 5 min (30.056) and only Mic and Ficus are above it; at 15 s the average is above it. On the average, the crossing lies between 5 and 15 s.
- About 6 ms per training step (Hash), 50k steps in 5 min; about 30 ms per step and 10k steps in 5 min for Frequency.

Baseline configurations of Appendix D (hidden layers / width / frequencies / learning rate): SDF 8 / 128 / 10 / $3\cdot10^{-4}$; NRC 3 / 64 / 10 / $10^{-2}$; NeRF 7 and 1 / 256 and 256 / 16 and 4 / $10^{-3}$ (density and colour MLP). For the frequency SDF the loss is relative $\mathcal{L}^2$ and the perturbation $r/128$. Fourier features did not do better than the axis-aligned encodings.

## Other rendering figures

- NeRF at HD resolution: trained in seconds and rendered at 60 FPS for synthetic and real scenes (§5.4).
- Fig. 12: 5 s to accumulate 128 samples at 1080p with defocus; a large 360° scene at 10 FPS; one RTX 3090.
- Fig. 13 (preliminary): a cloud model trained for 10 s from real-time path tracer output, rendered at 1024×1024 in 32 ms.

## Use of an alpha channel

The paper does not mention an alpha channel, a mask, a background colour or compositing of the training images, for Table 2 or any other result. "Background" occurs for the image only as "background noise" (Fig. 11), "opacity" only for the occupancy threshold (Appendix E.2).

# Assumptions

1. Low-dimensional spatial input; all experiments are 2D or 3D (§4) (hard for the reported method).
2. Inputs lie in a bounded domain; for NeRF they are mapped linearly into the unit cube (Appendix E.1) (hard).
3. Importance differs between colliding points, so that one dominates the averaged gradient (§3) (soft).
4. Collisions at different levels are nearly independent (§3) (soft).
5. NeRF: posed images with known cameras (§5.4) (hard).

# Failure regime

- Grainy microstructure from hash collisions, most visible on SDF surface normals (§5.2, §6).
- Lower PSNR than mip-NeRF and NSVF on scenes with complex view-dependent reflections, e.g. Materials (§5.4, Table 2).
- Generative use is harder than with a dense grid, because the features are not in a regular arrangement over the input domain (§6).
- Performance cliff for large $T$ on the tested GPU (§4, Fig. 4).
- Table 2 does not separate the effect of the ray-marching scheme from that of the encoding and network; the authors say a further study is needed (§5.4).

# Numerical sensitivity

- Adam $\epsilon = 10^{-15}$ matters for convergence of the table entries (§4).
- Half-precision storage with a full-precision master copy (§4).
- L2 regularisation of the MLP weights prevents divergence over long training (§4).
- $C^0$ only with linear interpolation: the encoding is continuous, its derivative is not (§3, Appendix A).
- Index arithmetic and the floor in Eq. 2: see "Index computation checked".

# Applicability

- Use when: a coordinate-based MLP must be trained or evaluated fast on a GPU and extra parameter memory is acceptable (§1, §5).
- Don't use when: a very smooth surface or derivative is required (§6), or the input is high-dimensional (§4).
- Compared against: frequency encoding (Mildenhall et al. 2020), dense grids (§2), ACORN, NGLOD, triangle-wave encoding in radiance caching, NeRF, mip-NeRF, NSVF (§5).

Code repositories and pages named:

- `https://github.com/nvlabs/instant-ngp` (§4; source of the neural graphics primitives). Project page `https://nvlabs.github.io/instant-ngp` (p. 102:1).
- `https://github.com/nvlabs/tiny-cuda-nn` (reference Müller 2021; §4 says the encoding's source is released as an update to it).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| mildenhall2020-nerf (no page yet) | "speeding up NeRF by several orders of magnitude" (§7); "We train the model in the same ways as Mildenhall et al." (§5.4) | `extended_by` from a NeRF page to an Instant-NGP page | medium | The NeRF application keeps NeRF's formulation and changes encoding, MLPs and sampling. The encoding itself is general, so `feeds_into` is the alternative reading; to be decided by the user. |
| positional-encoding (vaswani2017-attention) | frequency encodings "originated from the attention mechanism of transformer networks" (§6) | none as a relation | high | Concept dependency. |
| NGLOD, ACORN, NSVF, mip-NeRF, Müller et al. 2021, Teschner et al. 2003, Nießner et al. 2013 (not registered, no pages) | comparisons and building blocks of §2 and §5 | none (no page) | high | "Unlike prior work that used spatial hashing [...] for 3D reconstruction", collisions are not handled explicitly (§2). |

The paper does not mention 3D Gaussian splatting, which is later.

# Connections

- Builds on: mildenhall2020-nerf (NeRF formulation, frequency baseline), vaswani2017-attention (origin of frequency encodings); Teschner et al. 2003 (hash), Müller 2021 (tiny-cuda-nn), Müller et al. 2021 (radiance caching) (cited, not registered).
- Enables: wen2024-foundationpose uses a multiresolution hash encoding in its neural object field (stated in that paper's note, not here).
- Refutes / supersedes: none stated.

# Atlas update plan

No relation is confirmed, so no `Relations:` line is recorded.

## NEW: instant-ngp
Type: model
Category: view synthesis / neural representations (to be matched to the domain list)
Primary source: this paper
- Motivation: input encoding that allows a small MLP; four applications.
- Architecture: Eqs. 2-4, concatenation, Table 1 hyperparameters, NeRF density and colour MLPs, occupancy-grid marching.
- Implementations: `nvlabs/instant-ngp` and `nvlabs/tiny-cuda-nn` as named; commit and licence to be verified.
- Assessment: Table 2 with time and PSNR together; comparison values are from the other papers; PSNR only; microstructure artefact.
- Do not state anything about alpha or background handling from this paper.
- Comparison with NeRF, if written, needs both notes (both exist) and belongs on the NeRF page (older paper).

## UPDATE: positional-encoding
Section: Mathematical Description
- With the NeRF coordinate encoding, one paragraph on learned (parametric) coordinate encodings: Eqs. 2-4 and the 5 s / 15 s / 5 min figures of Table 2 against the frequency variant. Add `muller2022-instant-ngp` to `sources.references` only if written.

## UPDATE: foundationpose
Section: none required
- The page names a multi-resolution hash encoding; it can link to an Instant-NGP page once one exists.

# Suspected misprints and inconsistencies

1. §5.4: "the first 16 coefficients of the spherical harmonics basis (i.e. up to degree 4)". Degrees 0 to 3 give 16 functions; degrees 0 to 4 give 25.
2. Fig. 9 heading: "T = 15". $T = 2^{15}$ is presumably meant.
3. §4: performance is constant for $T \le 2^{19}$, explained by the 6 MB L2 cache being too small when $2 \cdot T \cdot F > 6 \cdot 2^{20}$. With $F = 2$ that condition means $T > 1.5 \cdot 2^{20}$, not $T > 2^{19}$ (derived: at $T = 2^{19}$, $2TF = 2^{21}$, a third of $6 \cdot 2^{20}$).
4. Fig. 2 caption: (e) "trains over 8× faster" than (b). The printed times, 12:45 and 1:48, give 7.1×.
5. §2: the hash encoding is comparable to the dense grid "despite having 20× fewer parameters". The counts of Fig. 2 give no ratio of 20 between a dense variant and (e) or (f).
6. Appendix E.2: with the cascade written as $[-2^{k-1}+0.5, 2^{k-1}+0.5]^3$, $k = 0$ covers $[0,1]^3$ and $k = 1$ covers $[-0.5,1.5]^3$. The range of $k$ is not given.
7. §2 Eq. 1 is attributed to Vaswani et al. with frequencies $2^0, \ldots, 2^{L-1}$; that paper's formula uses $\sin(pos/10000^{2i/d_{model}})$ and the matching cosine. Powers of two are the form of Mildenhall et al. (there with a factor $\pi$).
8. Fig. 1 caption: "the same implementation and hyperparameters across all tasks and only vary the hash table size". Table 1 and §4 also vary $N_{\max}$, learning rate and batch size, and §5.4 uses a different MLP for NeRF.
9. Table 2 caption: the 20-60× improvement "can be attributed to the hash encoding". §5.4 attributes it to "the hash encoding and smaller MLP"; the two rows differ in both.
10. §4 sets $N_{\max}$ of gigapixel images to half of the image width. The counts of Fig. 6 fit half of 23,466, not half of 20,000 (see "Index computation checked").

# Not stated

- Integer width of the hash arithmetic; indexing of dense levels.
- Alpha channel, background colour, train/validation/test use of the NeRF views (Figs. 4, 5 and 10 plot "test error"; Table 2 names no split).
- How camera poses of the real scenes were obtained.
- Whether the 0.33 learning-rate decay applies outside NeRF; the decay schedule for SDF (Fig. 4 mentions decay).
- The definition of "MAPE (dB)" on the axes of Figs. 4 and 5.
- $N_{\max}$ for Fig. 2; image widths of the Tokyo and other panoramas.
- SSIM or LPIPS for NeRF; memory use in bytes; inference time per application apart from the figures above.
- The range of the occupancy-grid index $k$.

# Provenance

- Claims: Abstract, §1, pp. 102:1-102:2. Related work, Eq. 1, Fig. 2: §2, pp. 102:2-102:3.
- Eqs. 2-4, hash constants, Table 1: §3, p. 102:4. $L$/$F$ analysis, collisions: §3, Figs. 4-5, p. 102:5. Adaptivity, interpolation: §3, p. 102:6.
- Implementation, MLP sizes, initialisation, Adam, losses, batch sizes, cache: §4, p. 102:6.
- Gigapixel: §5.1, Fig. 6, p. 102:7. SDF: §5.2, Fig. 7, pp. 102:7-102:9. Radiance caching: §5.3, Figs. 8-9, pp. 102:8-102:9. NeRF: §5.4, Figs. 10-12, Table 2, pp. 102:9-102:10.
- Discussion, conclusion: §6-7, Fig. 13, pp. 102:11-102:12.
- Smoothstep: Appendix A, p. 102:13. NGLOD, SDF data: Appendices B-C, pp. 102:13-102:14. Frequency baselines: Appendix D, p. 102:14. Ray marching, occupancy grids, Table 3: Appendix E, pp. 102:14-102:15.
- Index computation, parameter counts: computed for this note from Eqs. 2-4.
