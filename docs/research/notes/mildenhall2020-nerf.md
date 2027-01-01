---
paper_id: mildenhall2020-nerf
title: "NeRF: Representing Scenes as Neural Radiance Fields for View Synthesis"
authors: ["B. Mildenhall", "P. P. Srinivasan", "M. Tancik", "J. T. Barron", "R. Ramamoorthi", "R. Ng"]
year: 2020
url: https://arxiv.org/pdf/2003.08934
created: 2027-01-01
relevant_atlas_pages: [positional-encoding, colmap, foundationpose]
---

Cache edition note: the cached PDF is arXiv 2003.08934v2 (3 Aug 2020), 25 pages, main text plus appendices A-D. Page numbers below are PDF pages, which agree with the printed ones. It was not compared with the ECCV 2020 chapter.

# Setting

View synthesis of one static scene (§1, §5.3). Input: a set of RGB images of the scene with camera poses, intrinsic parameters and scene bounds (§5.3). Output: images from new viewpoints. One network pair is optimised per scene; no training across scenes (§5.3).

Source of poses (§5.3): ground-truth poses, intrinsics and bounds for the synthetic data; for real data they are estimated with the COLMAP structure-from-motion package (the paper's reference [39], Schönberger and Frahm 2016).

# Core idea

A static scene is a continuous function from a 3D position $\mathbf{x}$ and a viewing direction $\mathbf{d}$ to an emitted colour $\mathbf{c}$ and a volume density $\sigma$, held in the weights of a fully connected network $F_\Theta : (\mathbf{x}, \mathbf{d}) \to (\mathbf{c}, \sigma)$ (§3). A pixel is rendered by sampling points along its camera ray, querying the network, and compositing with classical volume rendering; this is differentiable, so the weights are fitted by gradient descent on the difference between rendered and observed pixels (§1, Fig. 2). Two additions are needed for high quality (§5): a sinusoidal encoding of the inputs and a two-pass (coarse, fine) sampling of each ray.

# Claimed contributions

- C1: "An approach for representing continuous scenes with complex geometry and materials as 5D neural radiance fields, parameterized as basic MLP networks." (§1, p. 2)
- C2: "A differentiable rendering procedure based on classical volume rendering techniques", used to optimise the representation from RGB images, including a hierarchical sampling strategy that allocates network capacity towards visible content (§1, p. 2).
- C3: "A positional encoding to map each input 5D coordinate into a higher dimensional space", so that high-frequency content can be represented (§1, p. 3).
- Claim of priority (§1, p. 3): "As far as we know, this paper presents the first continuous neural scene representation that is able to render high-resolution photorealistic novel views of real objects and scenes from RGB images captured in natural settings."
- "state-of-the-art results" for view synthesis is the authors' claim on the three data sets of §6 in 2020 (Abstract, §6).

# Method

## Representation and network (§3, Appendix A, Fig. 7)

- Position $\mathbf{x} = (x,y,z)$; direction $(\theta,\phi)$, passed in practice as a 3D Cartesian unit vector $\mathbf{d}$ (§3).
- $\sigma$ depends on $\mathbf{x}$ only; $\mathbf{c} = (r,g,b)$ depends on $\mathbf{x}$ and $\mathbf{d}$ (§3), which the authors use to encourage multiview consistency.

Layer structure (Fig. 7 and its caption, p. 18):

| Stage | Input | Width | Activation | Output |
|---|---|---|---|---|
| Layers 1-8 | $\gamma(\mathbf{x})$, 60 values | 256 each | ReLU | 256 |
| Skip | $\gamma(\mathbf{x})$ concatenated to the fifth layer's activation | | | |
| One further layer | 256 | 256 + $\sigma$ | none for the feature vector; $\sigma$ rectified by ReLU | $\sigma$ and a 256-d feature |
| View layer | feature concatenated with $\gamma(\mathbf{d})$, 24 values | 128 | ReLU | 128 |
| Colour layer | 128 | 3 | sigmoid | RGB |

The skip connection follows the DeepSDF architecture (Fig. 7 caption). §3 describes the same network more briefly: after 8 layers it "outputs $\sigma$ and a 256-dimensional feature vector", then one 128-channel ReLU layer.

Derived: with biases, one network has 593,924 parameters; two networks are about 4.75 MB in float32, which agrees with the "5 MB" of §6.3. Biases are not mentioned in the paper.

## Volume rendering (§4)

For a ray $\mathbf{r}(t) = \mathbf{o} + t\mathbf{d}$ with near and far bounds $t_n$, $t_f$:

$$
C(\mathbf{r}) = \int_{t_n}^{t_f} T(t)\,\sigma(\mathbf{r}(t))\,\mathbf{c}(\mathbf{r}(t),\mathbf{d})\,dt, \qquad T(t) = \exp\!\left(-\int_{t_n}^{t} \sigma(\mathbf{r}(s))\,ds\right) \quad (1).
$$

$\sigma(\mathbf{x})$ is read as the differential probability of a ray terminating at an infinitesimal particle at $\mathbf{x}$; $T(t)$ is the probability that the ray travels from $t_n$ to $t$ without hitting a particle (§4).

Stratified sampling, $N$ evenly spaced bins, one uniform sample per bin:

$$
t_i \sim \mathcal{U}\!\left[t_n + \frac{i-1}{N}(t_f - t_n),\; t_n + \frac{i}{N}(t_f - t_n)\right] \quad (2).
$$

Quadrature (the paper takes the rule from Max 1995):

$$
\hat C(\mathbf{r}) = \sum_{i=1}^{N} T_i\,\big(1 - \exp(-\sigma_i \delta_i)\big)\,\mathbf{c}_i, \qquad T_i = \exp\!\left(-\sum_{j=1}^{i-1} \sigma_j \delta_j\right) \quad (3),
$$

with $\delta_i = t_{i+1} - t_i$. This is alpha compositing with $\alpha_i = 1 - \exp(-\sigma_i\delta_i)$ (§4). Stratified sampling makes the network be evaluated at continuous positions over the optimisation although each estimate uses a discrete set (§4). $\delta_N$ would need a sample $t_{N+1}$, which is not defined.

## Positional encoding (§5.1)

$F_\Theta = F'_\Theta \circ \gamma$, with $\gamma : \mathbb{R} \to \mathbb{R}^{2L}$ fixed and $F'_\Theta$ learned:

$$
\gamma(p) = \big(\sin(2^0\pi p), \cos(2^0\pi p), \ldots, \sin(2^{L-1}\pi p), \cos(2^{L-1}\pi p)\big) \quad (4).
$$

- Applied separately to each of the three coordinates of $\mathbf{x}$, "normalized to lie in $[-1,1]$", and to each of the three components of the unit vector $\mathbf{d}$.
- $L = 10$ for $\mathbf{x}$ (60 values), $L = 4$ for $\mathbf{d}$ (24 values).
- Derived from the widths 60 and 24: the raw coordinates are not appended to the encoding.
- Motivation given: Rahaman et al. show that deep networks are biased towards low-frequency functions (§5.1).

## Hierarchical sampling (§5.2)

Two networks, "coarse" and "fine", are optimised simultaneously.

1. Sample $N_c$ locations by Eq. 2 and evaluate the coarse network.
2. Rewrite the coarse colour as $\hat C_c(\mathbf{r}) = \sum_{i=1}^{N_c} w_i c_i$ with $w_i = T_i(1 - \exp(-\sigma_i\delta_i))$ (5).
3. Normalise, $\hat w_i = w_i / \sum_{j=1}^{N_c} w_j$, which gives a piecewise-constant PDF along the ray.
4. Draw $N_f$ further locations from it by inverse transform sampling.
5. Evaluate the fine network at the union of the $N_c + N_f$ samples and render $\hat C_f$ with Eq. 3.

The authors distinguish this from importance sampling: the samples form a nonuniform discretisation of the whole integration domain, not independent estimates of the integral (§5.2). The procedure is said to draw inspiration from Levoy 1990.

## Loss and optimisation (§5.3, Appendix A)

$$
\mathcal{L} = \sum_{\mathbf{r}\in\mathcal{R}} \Big[ \big\|\hat C_c(\mathbf{r}) - C(\mathbf{r})\big\|_2^2 + \big\|\hat C_f(\mathbf{r}) - C(\mathbf{r})\big\|_2^2 \Big] \quad (6).
$$

The sum is over the rays of the batch (a total, not a mean). The coarse term is kept so that the coarse weights can place the fine samples (§5.3).

| Setting | Value | Locator |
|---|---|---|
| Rays per batch | 4096, drawn at random from all pixels of the data set | §5.3 |
| $N_c$, $N_f$ | 64, 128 | §5.3 |
| Optimiser | Adam, $\beta_1 = 0.9$, $\beta_2 = 0.999$, $\epsilon = 10^{-7}$ | §5.3 |
| Learning rate | $5\times10^{-4}$, exponential decay to $5\times10^{-5}$ over the optimisation | §5.3 |
| Iterations | "around 100-300k iterations to converge" per scene | §5.3 |
| Training time | about 1-2 days on one NVIDIA V100 | §5.3 |
| Density noise (real scenes only) | zero-mean, unit-variance Gaussian added to $\sigma$ before the ReLU; "slightly improves visual performance" | Appendix A |
| Framework | TensorFlow | Appendix A |

## Scene bounds (Appendix A)

- Synthetic scenes are scaled to lie within a cube of side 2 centred at the origin; the representation is queried only inside it.
- Real forward-facing scenes have content between the closest point and infinity; normalised device coordinates (NDC) map the depth range into $[-1,1]$, with disparity in place of metric depth.

## Normalised device coordinates (Appendix C)

Camera convention: the camera looks along $-z$. $n$, $f$ are the near and far planes, $r$, $t$ the right and top bounds at the near plane.

$$
M = \begin{pmatrix} n/r & 0 & 0 & 0 \\ 0 & n/t & 0 & 0 \\ 0 & 0 & \frac{-(f+n)}{f-n} & \frac{-2fn}{f-n} \\ 0 & 0 & -1 & 0 \end{pmatrix} \quad (7).
$$

Projection of $(x,y,z,1)^\top$ and division by the fourth coordinate gives $\pi = (a_x x/z,\ a_y y/z,\ a_z + b_z/z)^\top$ (Eqs. 8-9) and maps the viewing frustum to $[-1,1]^3$, with

$$
a_x = -\frac{n}{r}, \quad a_y = -\frac{n}{t}, \quad a_z = \frac{f+n}{f-n}, \quad b_z = \frac{2fn}{f-n} \quad (17\text{-}20).
$$

Goal: for a ray $\mathbf{o} + t\mathbf{d}$, find $\mathbf{o}', \mathbf{d}'$ such that every $t$ has a $t'$ with $\pi(\mathbf{o} + t\mathbf{d}) = \mathbf{o}' + t'\mathbf{d}'$ (Eq. 10). Requiring $t' = 0$ at $t = 0$ gives $\mathbf{o}' = \pi(\mathbf{o})$ (11), and solving for the rest (Eqs. 12-16) gives

$$
t' = \frac{t d_z}{o_z + t d_z} = 1 - \frac{o_z}{o_z + t d_z}, \qquad
\mathbf{d}' = \begin{pmatrix} a_x\,(d_x/d_z - o_x/o_z) \\ a_y\,(d_y/d_z - o_y/o_z) \\ -b_z/o_z \end{pmatrix}.
$$

Pinhole form: $a_x = -f_{cam}/(W/2)$, $a_y = -f_{cam}/(H/2)$ (21-22), $W, H$ the image size in pixels, $f_{cam}$ the focal length. With the far bound at infinity, $a_z = 1$ and $b_z = 2n$ (23-24), so

$$
\mathbf{o}' = \begin{pmatrix} -\frac{f_{cam}}{W/2}\frac{o_x}{o_z} \\ -\frac{f_{cam}}{H/2}\frac{o_y}{o_z} \\ 1 + \frac{2n}{o_z} \end{pmatrix}, \qquad
\mathbf{d}' = \begin{pmatrix} -\frac{f_{cam}}{W/2}\left(\frac{d_x}{d_z} - \frac{o_x}{o_z}\right) \\ -\frac{f_{cam}}{H/2}\left(\frac{d_y}{d_z} - \frac{o_y}{o_z}\right) \\ -\frac{2n}{o_z} \end{pmatrix} \quad (25\text{-}26).
$$

Before the conversion the origin is moved to the near plane, $\mathbf{o}_n = \mathbf{o} + t_n\mathbf{d}$ with $t_n = -(n + o_z)/d_z$. Then $t'$ is sampled linearly from 0 to 1, which samples disparity linearly from $n$ to infinity.

Derived, checked numerically (20,000 random rays, $W=1008$, $H=756$, $f_{cam}=800$, $n=1$, both $f=\infty$ and $f=7$):

- $\pi(\mathbf{o}+t\mathbf{d})$ and $\mathbf{o}'+t'\mathbf{d}'$ agree to about $3\times10^{-15}$.
- After the shift $o'_z = -1$; with $f = \infty$, $o'_z + d'_z = +1$ and $t' = 1 - n/Z$, where $Z = -z$ is the depth of the point. For finite $f$, $t' = 1$ reaches $z' = a_z$, the image of infinity, not the far plane ($z' = 1$).
- Rays through a camera centre in the plane $z = 0$ become parallel in NDC; the rays of a camera displaced along $z$ do not. Appendix A says that the perspective rays of the camera become parallel, without this condition.
- Eqs. 21-22 assume a principal point at the image centre and one focal length for both axes.

## Rendering cost and storage (Appendix A, §6.3)

- Test time: 64 coarse queries and $64 + 128 = 192$ fine queries, 256 per ray (Appendix A). Training uses the same counts per ray (§5.3).
- 640k rays per synthetic image, 762k per real image, 150-200 million network queries per image, about 30 s per frame on an NVIDIA V100 (Appendix A).
- Network weights: 5 MB per scene, stated as a compression of 3000× relative to LLFF, which needs over 15 GB for one "Realistic Synthetic" scene, and less than the input images of any single scene of the data sets (§6.3).

# Reported results

## Data sets (§6.1)

| Name | Scenes | Views | Resolution |
|---|---|---|---|
| Diffuse Synthetic 360° (DeepVoxels) | 4 Lambertian objects, simple geometry | 479 input, 1000 test; upper hemisphere | 512×512 |
| Realistic Synthetic 360° (introduced here) | 8 objects, non-Lambertian, path traced (Blender Cycles, Table 4 caption); 6 on the upper hemisphere, 2 on a full sphere | 100 input, 200 test | 800×800 |
| Real Forward-Facing | 8 handheld cellphone scenes (5 from the LLFF paper, 3 new) | 20 to 62 images, 1/8 held out for test | 1008×756 |

## Metrics

PSNR and SSIM (higher is better) and LPIPS (Zhang et al. 2018; lower is better) (Table 1 caption). The paper gives no formula, peak value, SSIM window, LPIPS backbone or rule for averaging.

## Comparison (Table 1, p. 10; means over the scenes of each set)

| Method | Diffuse PSNR / SSIM / LPIPS | Realistic PSNR / SSIM / LPIPS | Real PSNR / SSIM / LPIPS |
|---|---|---|---|
| SRN | 33.20 / 0.963 / 0.073 | 22.26 / 0.846 / 0.170 | 22.84 / 0.668 / 0.378 |
| NV | 29.62 / 0.929 / 0.099 | 26.05 / 0.893 / 0.160 | - |
| LLFF | 34.38 / 0.985 / 0.048 | 24.88 / 0.911 / 0.114 | 24.13 / 0.798 / 0.212 |
| NeRF | 40.15 / 0.991 / 0.023 | 31.01 / 0.947 / 0.081 | 26.50 / 0.811 / 0.250 |

- NV is not run on the real data because it reconstructs only objects inside a bounded volume (Table 1 caption).
- On the real data LLFF has the better mean LPIPS; the authors point to their video for multiview consistency (Table 1 caption, Appendix D).
- SRN was evaluated at a lower resolution than the others: 512×512 on "our synthetic datasets" and 504×376 on the real data, against 800×800 and 1008×752, because of its GPU memory need (Appendix B).
- NV and SRN are optimised per scene, LLFF is a pretrained network applied to new scenes (§6.2, Appendix B).
- Per scene (Tables 3-5) the ordering is not uniform. Examples: LLFF has lower LPIPS on Hotdog (0.061 vs 0.121) and on seven of the eight real scenes, higher SSIM on Leaves, Flower and Horns, and on the DeepVoxels Chair (0.992 vs 0.991).
- Derived check: the means of Tables 3-5 reproduce Table 1 to rounding.

Training time against LLFF (§6.3): all compared single-scene methods take at least 12 hours per scene; LLFF processes a small input set in under 10 minutes.

## Ablation (Table 2, p. 14; Realistic Synthetic, mean of 8 scenes)

PE positional encoding, VD view dependence, H hierarchical sampling.

| Row | Input | Images | $L$ | $(N_c, N_f)$ | PSNR | SSIM | LPIPS |
|---|---|---|---|---|---|---|---|
| 1 No PE, VD, H | $xyz$ | 100 | - | (256, -) | 26.67 | 0.906 | 0.136 |
| 2 No positional encoding | $xyz\theta\phi$ | 100 | - | (64, 128) | 28.77 | 0.924 | 0.108 |
| 3 No view dependence | $xyz$ | 100 | 10 | (64, 128) | 27.66 | 0.925 | 0.117 |
| 4 No hierarchical | $xyz\theta\phi$ | 100 | 10 | (256, -) | 30.06 | 0.938 | 0.109 |
| 5 Far fewer images | $xyz\theta\phi$ | 25 | 10 | (64, 128) | 27.78 | 0.925 | 0.107 |
| 6 Fewer images | $xyz\theta\phi$ | 50 | 10 | (64, 128) | 29.79 | 0.940 | 0.096 |
| 7 Fewer frequencies | $xyz\theta\phi$ | 100 | 5 | (64, 128) | 30.59 | 0.944 | 0.088 |
| 8 More frequencies | $xyz\theta\phi$ | 100 | 15 | (64, 128) | 30.81 | 0.946 | 0.096 |
| 9 Complete | $xyz\theta\phi$ | 100 | 10 | (64, 128) | 31.01 | 0.947 | 0.081 |

- The authors' reading (§6.4): positional encoding and view dependence give the largest benefit, then hierarchical sampling. Note of this reading: that order holds for PSNR and SSIM; in LPIPS row 4 (0.109) is slightly worse than row 2 (0.108).
- With 25 images the method still exceeds NV, SRN and LLFF given 100 images on all three metrics (§6.4).
- $L = 15$ does not improve on $L = 10$. The authors believe the benefit is limited once $2^L$ exceeds the highest frequency in the input images, roughly 1024 in their data. In rows 7-8 the maximum frequency for $\mathbf{d}$ is "scaled proportionally" (§6.4).
- Per scene (Table 6), row 7 or row 8 is ahead of the complete model on some scene and metric pairs (for example Drums, Ficus and Materials PSNR with $L = 5$).

# Assumptions

1. The scene is static (§1, §3) (hard).
2. Camera poses, intrinsics and scene bounds are known for every image (§5.3) (hard). The paper does not test pose error.
3. Density depends on position only (§3) (modelling choice).
4. A bounded volume: a cube of side 2 for synthetic scenes, or forward-facing captures mapped to NDC (Appendix A, C) (hard for the reported method; no treatment of unbounded scenes that are not forward-facing is given).
5. Dense enough views: results degrade from 100 to 50 to 25 images (Table 2) (soft).

# Failure regime

- Without view dependence, specular reflections are not reproduced; without positional encoding, geometry and texture are oversmoothed (Figs. 3-4, §6.4).
- Cost: days of optimisation per scene and about 30 s per rendered frame (§5.3, Appendix A). The conclusion says much progress is still needed in efficient optimisation and rendering (§7).
- Interpretability: it is unclear how to reason about expected quality and failure modes of a scene encoded in network weights (§7).
- No tests with pose noise, moving objects, changing illumination or lens distortion are reported.

# Numerical sensitivity

- Without the encoding the network represents high-frequency colour and geometry poorly (§5.1, Table 2 rows 2 and 9).
- Coordinates must be normalised to $[-1,1]$ before Eq. 4 (§5.1). Derived: Eq. 4 has period 2 in its lowest frequency, so points 2 apart have the same encoding.
- The highest frequency used for $\mathbf{x}$ is $2^{9}\pi$ (Eq. 4 with $L = 10$, derived).
- Adam $\epsilon = 10^{-7}$ (§5.3). Precision (float16 or float32) is not stated.
- NDC divides by $o_z$ and $d_z$ (Eqs. 25-26); the shift of the origin to the near plane gives $o_z = -n$.

# Applicability

- Use when: photorealistic new views of one static scene are wanted, posed images are available and hours to days of optimisation are acceptable (§5.3, §6).
- Don't use when: interactive training or rendering is needed (§5.3, Appendix A), or poses cannot be obtained.
- Compared against: Neural Volumes (Lombardi et al. 2019), Scene Representation Networks (Sitzmann et al. 2019), Local Light Field Fusion (Mildenhall et al. 2019) (§6.2). DeepVoxels numbers are quoted from its paper (Table 3 caption).

Code repositories named (Appendix B), all for baselines: `https://github.com/facebookresearch/neuralvolumes`, `https://github.com/vsitzmann/scene-representation-networks`, `https://github.com/Fyusion/LLFF`. The paper names no repository for NeRF itself.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| colmap (schonberger2016-colmap) | "use the COLMAP structure-from-motion package [39] to estimate these parameters for real data" (§5.3) | none (data-flow) | high | Preprocessing that supplies poses. |
| positional-encoding (vaswani2017-attention) | "A similar mapping is used in the popular Transformer architecture" and "Transformers use it for a different goal" (§5.1) | none as a relation | high | Concept dependency, not a method edge. |
| SRN, NV, LLFF (not registered, no pages) | "We thoroughly outperform both baselines that also optimize a separate network per scene (NV and SRN)"; superior to LLFF "across all except one metric" (§6.3) | none (no page) | high | Claim on the three data sets of §6. |
| DeepSDF (not registered) | "We follow the DeepSDF [32] architecture" for the skip connection (Fig. 7 caption) | none (no page) | high | |
| Max 1995; Levoy 1990; Rahaman et al. (not registered) | quadrature rule (§4); inspiration for hierarchical sampling (§5.2); spectral bias (§5.1) | none (no page) | high | |

The paper predates muller2022-instant-ngp and kerbl2023-3dgs; any edge between them is argued from those papers, not this one.

# Connections

- Builds on: schonberger2016-colmap (poses), vaswani2017-attention (related mapping); Max 1995, Kajiya and Herzen 1984, Porter and Duff 1984, Levoy 1990, Park et al. 2019 (DeepSDF), Rahaman et al. 2018 (cited, not registered).
- Enables: muller2022-instant-ngp uses this formulation for its NeRF application (stated there, not here).
- Refutes / supersedes: none stated.

# Atlas update plan

No relation is confirmed, so no `Relations:` line is recorded.

## NEW: nerf
Type: model
Category: view synthesis / 3D reconstruction (to be matched to the domain list)
Primary source: this paper
- Motivation: posed images in, continuous radiance field out; one optimisation per scene.
- Architecture: Fig. 7 layer table; Eqs. 1-6; positional encoding; coarse and fine sampling.
- Implementations: the paper names none for NeRF; repository and licence must be verified outside this note.
- Assessment: Table 1 with the SRN resolution caveat and the LPIPS exception on real data; cost (1-2 days, about 30 s per frame on a V100; 5 MB).
- Do not present $\delta_N$, background handling or ray construction as taken from the paper.

## NEW: radiance-fields
Type: concept (needs at least three sources with notes; candidates are this paper, muller2022-instant-ngp and kerbl2023-3dgs)
Primary source: this paper
- Definition: density and view-dependent colour; volume rendering (Eq. 1), its quadrature (Eq. 3) and alpha compositing.
- Numerical Concerns: sampling along rays, input encoding, NDC for forward-facing scenes (Appendix C).

## UPDATE: positional-encoding
Section: Mathematical Description
- Add a short subsection on encoding continuous coordinates: Eq. 4 with $L = 10$ and $L = 4$, its purpose (approximating high-frequency functions, not token order), and the ablation (31.01 against 28.77 dB PSNR, Table 2 rows 9 and 2, Realistic Synthetic).
- Add `mildenhall2020-nerf` to `sources.references` if the subsection is written.

## UPDATE: colmap
Section: Remarks (optional)
- One sentence: used to estimate poses, intrinsics and bounds of the real scenes in NeRF (§5.3).

## UPDATE: foundationpose
Section: none required
- The page cites a neural object field; a link to a NeRF or radiance-field page can be added once one exists.

# Suspected misprints and inconsistencies

1. Appendix C, p. 19: NDC "preserves parallel lines". The map is projective. By Eq. 16, $d'_x$ and $d'_y$ depend on $\mathbf{o}$, so parallel camera rays with different origins are in general not parallel in NDC (confirmed numerically), and Appendix A itself says the perspective rays become parallel. "straight lines" is probably meant.
2. Real image size: 1008×756 in §6.1 (which matches the 762k rays of Appendix A) against 1008×752 in Appendix B.
3. §3 says the 8 layers output $\sigma$ and the feature vector and concatenates "the camera ray's viewing direction"; Fig. 7 has a separate output layer and concatenates $\gamma(\mathbf{d})$. Fig. 7 is the complete description.
4. §6.4's order of the ablated components does not hold in LPIPS (Table 2, rows 2 and 4).

# Not stated

- $\delta_N$ for the last sample.
- How the bins of the piecewise-constant PDF are placed around the coarse samples, and whether gradients pass through the fine sample positions.
- Whether test-time samples are jittered.
- Background colour and any use of an alpha channel for the synthetic images.
- Pixel-centre convention and ray construction; in NDC, how $\delta_i$ is measured and which direction vector feeds the colour branch.
- Weight initialisation.
- The iteration count behind the reported tables, and the exact form of the learning-rate decay.
- Values of $t_n$, $t_f$ for the synthetic scenes.
- A validation split.
- Metric implementations.
- $L$ for $\mathbf{d}$ in ablation rows 7-8.
- A repository for the authors' own code.

# Provenance

- Contributions, priority claim: §1, pp. 2-3. Related work: §2, pp. 3-4.
- Representation, brief network description: §3, pp. 4-5. Layer detail, Fig. 7: Appendix A, p. 18.
- Eqs. 1-3: §4, pp. 5-6. Eq. 4: §5.1, pp. 7-8. Eq. 5: §5.2, p. 8. Eq. 6, optimisation constants, poses: §5.3, pp. 8-9.
- Bounds, noise, TensorFlow, rendering cost: Appendix A, pp. 17-18. Baselines and SRN resolution: Appendix B, pp. 18-19. NDC, Eqs. 7-26: Appendix C, pp. 19-21.
- Data sets: §6.1, pp. 9-10. Table 1: p. 10. Baseline descriptions: §6.2, pp. 10, 13. Time and storage: §6.3, p. 13. Ablation: §6.4 and Table 2, pp. 13-14. Conclusion: §7, p. 14. Tables 3-6: Appendix D, pp. 22-25.
- Parameter count and NDC numerical check: computed for this note.
