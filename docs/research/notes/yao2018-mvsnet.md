---
paper_id: yao2018-mvsnet
title: "MVSNet: Depth Inference for Unstructured Multi-view Stereo"
authors: ["Y. Yao", "Z. Luo", "S. Li", "T. Fang", "L. Quan"]
year: 2018
url: https://arxiv.org/pdf/1804.02505
created: 2027-01-01
relevant_atlas_pages: [homography, unet-segmentation, convolutional-neural-network]
---

Cache edition note: the cached PDF is arXiv:1804.02505v2 (stamp "17 Jul 2018"), 17 pages, LNCS layout, no appendix. The index entry cites the ECCV 2018 chapter, which was not compared. Page numbers below are the printed ones.

# Setting

Multi-view stereo by per-view depth map inference. Input: one reference image $I_1$, source images $\{I_i\}_{i=2}^N$ and cameras $\{K_i, R_i, t_i\}_{i=1}^N$, with $K$, $R$, $t$ corresponding to the feature maps (§3.2). Output: a depth map of the reference view at a quarter of the input width and height, with a probability map (§3.3); after filtering and fusion, a point cloud (§4.2). The input width and height must be divisible by 32 (§4.1). Depth range and source views come from a sparse reconstruction (§4.1, §5.2).

# Core idea

A 2D CNN with shared weights extracts features from each view. The features are warped by homographies onto fronto-parallel planes of the reference camera, which gives one volume per view over the reference frustum. The volumes are reduced to a single cost volume by their element-wise variance, regularised by a 3D encoder-decoder and turned into a per-pixel probability distribution over depth by softmax. The depth is the expectation of that distribution, refined by a small residual network guided by the reference image.

# Claimed contributions

The paper has no enumerated list; these are its statements.

- C1: "an end-to-end deep learning architecture for depth map inference from multi-view images" (Abstract).
- C2: the differentiable homography warping, which "implicitly encodes camera geometries in the network" to build cost volumes from 2D features (§1); named the core contribution in §6.
- C3: a variance-based cost metric that adapts to any number of input views (§1).
- C4: cost volume built on the camera frustum instead of a regular Euclidean grid, and per-view depth estimation that makes large-scale reconstruction possible (§1).
- C5: on DTU it outperforms the compared methods in completeness and overall quality; on Tanks and Temples it ranked first before 18 April 2018 without fine-tuning; run time "several times or even several orders of magnitude faster" (§1).

# Architecture

## Feature extraction (§3.1, Fig. 1)

- Eight-layer 2D CNN; layers 3 and 6 have stride 2, giving three scales.
- Each convolution is followed by batch normalisation (BN) and ReLU, except the last.
- Weights shared between all views.
- Output: $N$ feature maps with 32 channels, downsized by 4 in width and height.

## Differentiable homography (§3.2, Eq. 1)

All feature maps are warped to fronto-parallel planes of the reference camera, giving volumes $V_i(d)$. Pixel $\mathbf{x}$ of the warped map samples $F_i$ at $\mathbf{x}' \sim H_i(d)\,\mathbf{x}$, with differentiable bilinear interpolation. With $\mathbf{n}_1$ "the principle axis of the reference camera", the printed equation is

$$
H_i(d) = K_i \cdot R_i \cdot \left( I - \frac{(\mathbf{t}_1 - \mathbf{t}_i)\cdot \mathbf{n}_1^T}{d} \right) \cdot R_1^T \cdot K_1^T .
$$

The text adds that the homography for $F_1$ itself is the identity. The meaning of $\mathbf{t}_i$ is not defined.

### Check of Eq. 1 (derived in this note)

- **$K_1^T$ is wrong; it must be $K_1^{-1}$.** For $i = 1$ the printed product is $K_1 K_1^T$, not the identity that the text states.
- **With $K_1^{-1}$, Eq. 1 equals the plane-induced homography for one convention only:** $\mathbf{x}_{cam} = R_i(\mathbf{X} + \mathbf{t}_i)$, that is $\mathbf{t}_i = -C_i$ with $C_i$ the camera centre in world coordinates; $\mathbf{n}_1 = R_1^T (0,0,1)^T$ is the reference principal axis in world coordinates; $d$ is the depth along that axis. Then $\mathbf{t}_1 - \mathbf{t}_i = C_i - C_1$ and $H_i(d) = K_i R_i \big(I - (C_i - C_1)\mathbf{n}_1^T / d\big) R_1^T K_1^{-1}$.
- **It is wrong for the common convention** $\mathbf{x}_{cam} = R_i \mathbf{X} + \mathbf{t}_i$, and also if $\mathbf{t}_i = C_i$ or if $\mathbf{n}_1$ is taken in the reference camera frame.
- **Form for $\mathbf{x}_{cam} = R_i \mathbf{X} + \mathbf{t}_i$:** with $R = R_i R_1^T$, $\mathbf{t} = \mathbf{t}_i - R\,\mathbf{t}_1$ and $\mathbf{e}_3 = (0,0,1)^T$, the plane $\mathbf{e}_3^T \mathbf{X}_1 = d$ in the reference frame gives $H_i(d) = K_i \left( R + \mathbf{t}\,\mathbf{e}_3^T / d \right) K_1^{-1}$.
- **Numerical check:** 200 random camera pairs with rotated references and sources, comparing $H\mathbf{x}$ with direct back-projection to the plane and reprojection. Maximum error is at rounding level (about $10^{-12}$ px) for the convention above with $K_1^{-1}$ and for the last formula; it is hundreds of pixels or more for every other combination tested, including all with $K_1^T$.

## Cost metric (§3.2, Eq. 2)

With $W, H, D, F$ the input width, input height, number of depth samples and feature channels, each feature volume has size $V = \frac{W}{4}\cdot\frac{H}{4}\cdot D \cdot F$, and

$$
C = \mathcal{M}(V_1, \cdots, V_N) = \frac{\sum_{i=1}^{N} (V_i - \overline{V_i})^2}{N},
$$

element-wise, with $\overline{V_i}$ "the average volume among all feature volumes". All views contribute equally; the reference gets no preference. The authors choose variance over the mean of Hartmann et al. 2017 because the mean says nothing about feature differences.

## Regularisation (§3.2, Fig. 1)

- Four-scale 3D CNN, "similar to a 3D version UNet", encoder-decoder with skip connections, following GC-Net and the learned MVS works.
- The 32-channel cost volume is reduced to 8 channels after the first 3D convolution; each scale has 2 convolution layers instead of 3.
- The last layer outputs 1 channel; softmax along depth gives the probability volume $P$.

## Soft argmin and probability map (§3.3, Eq. 3)

$$
D = \sum_{d=d_{min}}^{d_{max}} d \times P(d).
$$

Hypotheses are sampled uniformly in $[d_{min}, d_{max}]$. The expectation is differentiable and gives continuous depth, unlike argmax; the paper notes it is called soft argmin in GC-Net.

Probability map: the quality of an estimate $\hat{d}$ is the probability that the true depth lies near it, computed as the sum of $P$ over the four nearest depth hypotheses. Standard deviation and entropy gave no significant improvement for filtering (reported without numbers).

## Refinement (§3.3)

- Purpose: the large receptive field of the regularisation over-smooths boundaries.
- Input: initial depth map and resized reference image concatenated, 4 channels.
- Three 32-channel 2D convolution layers and one 1-channel layer; the last has no BN and no ReLU, so the residual can be negative.
- The residual is added to the initial depth.
- The initial depth is pre-scaled to $[0, 1]$ and converted back after refinement.

## Loss (§3.4, Eq. 4)

$$
Loss = \sum_{p \in \mathbf{p}_{valid}} \underbrace{\lVert d(p) - \hat{d}_i(p) \rVert_1}_{Loss0} + \lambda \cdot \underbrace{\lVert d(p) - \hat{d}_r(p) \rVert_1}_{Loss1}, \qquad \lambda = 1.0,
$$

over pixels with valid ground truth; $d$ ground truth, $\hat{d}_i$ initial, $\hat{d}_r$ refined depth.

# Training (§4.1)

- Data: DTU (more than 100 scenes, several lighting conditions).
- Ground-truth depth: mesh from the DTU point cloud with normals by screened Poisson surface reconstruction (depth-of-tree 11, trimming factor 9.5), rendered into each view.
- Split of SurfaceNet. Validation scans: 3, 5, 17, 21, 28, 35, 37, 38, 40, 43, 56, 59, 66, 67, 82, 86, 106, 117. Evaluation scans: 1, 4, 9, 10, 11, 12, 13, 15, 23, 24, 29, 32, 33, 34, 48, 49, 62, 75, 77, 110, 114, 118. Training: the other 79.
- 49 images per scan, 7 lighting conditions, each image as reference: 27097 samples (derived check: $79 \times 49 \times 7 = 27097$).
- $N = 3$ (reference and two sources).
- Images downsized from 1600 x 1200 to 800 x 600, then centre-cropped to $W = 640$, $H = 512$; cameras changed accordingly.
- Depth hypotheses from 425 mm to 935 mm at 2 mm, $D = 256$.
- TensorFlow, one Tesla P100, about 100,000 iterations.

# View selection score (§4.1)

For each image pair, over the sparse points $\mathbf{p}$ tracked in both views $i$ and $j$:

$$
s(i,j) = \sum_{\mathbf{p}} \mathcal{G}(\theta_{ij}(\mathbf{p})), \qquad \theta_{ij}(\mathbf{p}) = (180/\pi)\arccos\big((\mathbf{c}_i - \mathbf{p})\cdot(\mathbf{c}_j - \mathbf{p})\big),
$$

$$
\mathcal{G}(\theta) = \begin{cases} \exp\!\left(-\dfrac{(\theta-\theta_0)^2}{2\sigma_1^2}\right), & \theta \le \theta_0 \\[2mm] \exp\!\left(-\dfrac{(\theta-\theta_0)^2}{2\sigma_2^2}\right), & \theta > \theta_0 \end{cases}
$$

with $\theta_0 = 5$, $\sigma_1 = 1$, $\sigma_2 = 10$ (degrees, from the $180/\pi$ factor), $\mathbf{c}$ the camera centre. The piecewise Gaussian is cited to Zhang et al. 2015. The two vectors in $\theta_{ij}$ are printed without normalisation; the angle needs them divided by their lengths.

# Filtering and fusion (§4.2)

- **Photometric filter:** pixels with probability below 0.8 are outliers.
- **Geometric filter:** project reference pixel $p_1$ with depth $d_1$ to $p_i$ in another view, reproject $p_i$ with its depth $d_i$ back to the reference. The estimate is two-view consistent if $|p_{reproj} - p_1| < 1$ and $|d_{reproj} - d_1| / d_1 < 0.01$. All depths must be at least three-view consistent.
- **Fusion:** the visibility-based fusion of Merrell et al. 2007, to minimise occlusions and visibility violations. Visible views per pixel are determined as in the filter, the average of the reprojected depths $\overline{d_{reproj}}$ becomes the final depth, and the fused depth maps are reprojected to 3D.

# Reported results

## DTU (§5.1, Table 1)

Setting: 22 evaluation scans, $N = 5$, $W = 1600$, $H = 1184$, $D = 256$.

Metrics: accuracy and completeness as mean distance in mm (Matlab code of the DTU benchmark, lower is better); the same two as percentages below 1 mm and 2 mm in the manner of Tanks and Temples (implemented by the authors, higher is better). "Overall" is defined by the authors as the average of mean accuracy and mean completeness; f-score is the overall measure of the percentage metric.

| Method | Acc. (mm) | Comp. (mm) | Overall (mm) | Acc. <1 mm | Comp. <1 mm | f <1 mm | Acc. <2 mm | Comp. <2 mm | f <2 mm |
|---|---|---|---|---|---|---|---|---|---|
| Camp (Campbell et al. 2008) | 0.835 | 0.554 | 0.695 | 71.75 | 64.94 | 66.31 | 84.83 | 67.82 | 73.02 |
| Furu (Furukawa and Ponce) | 0.613 | 0.941 | 0.777 | 69.55 | 61.52 | 63.26 | 78.99 | 67.88 | 70.93 |
| Tola | 0.342 | 1.190 | 0.766 | 90.49 | 57.83 | 68.07 | 93.94 | 63.88 | 73.61 |
| Gipuma | **0.283** | 0.873 | 0.578 | **94.65** | 59.93 | 70.64 | **96.42** | 63.81 | 74.16 |
| SurfaceNet | 0.450 | 1.04 | 0.745 | 83.8 | 63.38 | 69.95 | 87.15 | 67.99 | 74.4 |
| MVSNet | 0.396 | **0.527** | **0.462** | 86.46 | **71.13** | **75.69** | 91.06 | **75.31** | **80.25** |

Gipuma has the best accuracy; MVSNet the best completeness and overall values among these six. COLMAP is not in this table.

Derived: the f-scores are not the harmonic means of the tabulated accuracy and completeness (for MVSNet at 1 mm that mean is 78.05, the table gives 75.69), so they are presumably averaged per scan; the averaging is not stated.

## Tanks and Temples, intermediate set (§5.2, Table 2)

Model trained on DTU, no fine-tuning; $N = 5$, $W = 1920$, $H = 1056$, $D = 256$; depth range and source views from sparse points and camera positions recovered with OpenMVG. Values are f-scores; "Rank" is the benchmark's rank column (the paper does not define it; the metric is from Knapitsch et al. 2017).

| Method | Rank | Mean | Family | Francis | Horse | Lighthouse | M60 | Panther | Playground | Train |
|---|---|---|---|---|---|---|---|---|---|---|
| MVSNet | 3.00 | 43.48 | 55.99 | 28.55 | 25.07 | 50.79 | 53.96 | 50.86 | 47.90 | 34.69 |
| Pix4D | 3.12 | 43.24 | 64.45 | 31.91 | 26.43 | 54.41 | 50.58 | 35.37 | 47.78 | 34.96 |
| COLMAP | 3.50 | 42.14 | 50.41 | 22.25 | 25.63 | 56.43 | 44.83 | 46.97 | 48.53 | 42.04 |
| OpenMVG + OpenMVS | 3.62 | 41.71 | 58.86 | 32.59 | 26.25 | 43.12 | 44.73 | 46.85 | 45.97 | 35.27 |
| OpenMVG + MVE | 6.00 | 38.00 | 49.91 | 28.19 | 20.75 | 43.35 | 44.51 | 44.76 | 36.58 | 35.95 |
| OpenMVG + SMVS | 10.38 | 30.67 | 31.93 | 19.92 | 15.02 | 39.38 | 36.51 | 41.61 | 35.89 | 25.12 |
| OpenMVG-G + OpenMVS | 10.88 | 22.86 | 56.50 | 29.63 | 21.69 | 6.55 | 39.54 | 28.48 | 0.00 | 0.53 |
| MVE | 11.25 | 25.37 | 48.59 | 23.84 | 12.70 | 5.07 | 39.62 | 38.16 | 5.81 | 29.19 |
| OpenMVG + PMVS | 11.88 | 29.66 | 41.03 | 17.70 | 12.83 | 36.68 | 35.93 | 33.20 | 31.78 | 28.10 |

MVSNet is first by mean and rank at that date, and best of the listed methods on two of eight scenes (M60, Panther). "COLMAP [32]" is the method of schonberger2016-mvs.

## Ablations (§5.3)

Validation loss on the 18 validation scans with $N = 3$, $640 \times 512$, $D = 256$. Curve values below are read from Fig. 6, over 40k to 150k iterations; the loss unit is not stated.

- **View number** (model trained with $N = 3$): loss about 4.2-4.7 with 2 views, 3.0-3.2 with 3, 2.8-3.0 with 5.
- **2D features:** replacing the feature network by one 32-channel $7 \times 7$ convolution with stride 4 gives about 4.9-6.2, against about 3.0-3.2 for the full model.
- **Cost metric:** replacing the variance in Eq. 2 by the mean gives about 3.2-3.9, with slower convergence.
- **Refinement:** the validation loss changes little (the curve without refinement is at or slightly below the full model). On the DTU evaluation set, refinement raises the f-score from 75.58 to 75.69 (<1 mm) and from 79.98 to 80.25 (<2 mm).

## Run time and memory (§5.4)

- DTU evaluation set, all methods compiled from source and run on the same machine: about 230 s per scan, 4.7 s per view; about 5 times faster than Gipuma, 100 times faster than COLMAP and 160 times faster than SurfaceNet (derived check: $49 \times 4.7 \approx 230$). The Abstract says "several times faster".
- Memory depends on image size and $D$. Tesla P100 (16 GB) used for Tanks and Temples at original resolution; DTU training and validation fit on a GTX 1080 Ti (11 GB).
- Derived: one feature volume has $400 \cdot 296 \cdot 256 \cdot 32 \approx 9.7 \times 10^8$ elements at the DTU test setting, about 3.9 GB in 32-bit floats. The paper reports no memory figure in GB.

# Code repositories named

The paper names no repository for MVSNet itself, and its text gives no statement of a code release (full text, footnote, references and PDF links checked). Repositories and software links it does name, for other tools: `https://github.com/openMVG/openMVG` (ref. 27), `https://github.com/cdcseacave/openMVS` (ref. 29), `https://pix4d.com/` (ref. 30, commercial), `https://www.tensorflow.org/` (ref. 2).

Fact about a repository, not from the paper (GitHub API, 2027-01-01): `https://github.com/YoYo000/MVSNet` is not a fork, has an MIT `LICENSE` file, and its head commit is `3ae2cb2b72c6df58ebcb321d7d243d4efd01fbc5` (2021-06-02). Its README links arXiv:1804.02505 and asks users to cite this paper; it covers R-MVSNet as well. The README also says that the authors' own depth map filter and fusion code is not included, and its DTU training command uses 128 depth samples, not the 256 of §4.1.

# Assumptions

1. Known intrinsics and poses (hard; Eq. 1).
2. The scene depth lies within $[d_{min}, d_{max}]$ (hard; derived from Eq. 3, whose output is a weighted mean of the hypotheses).
3. Features of a correct match agree across views, so low variance indicates the right depth (Eq. 2).
4. The depth probability is concentrated in one mode for a correct pixel (§3.3); a scattered distribution marks an outlier.
5. Every view counts equally in the cost; no occlusion or per-view visibility is modelled in the network (§3.2).
6. Input width and height divisible by 32 (§4.1).

# Failure regime

- The motivation names low-textured, specular and reflective regions as hard for traditional methods (§1); the authors report more complete clouds there (Fig. 4).
- Over-smoothed boundaries from the large receptive field (§3.3).
- Background and occluded areas get a depth anyway and must be filtered (§4.2).
- Training data limits (§5.4): incomplete ground-truth meshes render surfaces behind the foreground into the depth maps as valid; pixels occluded in all other views cannot be identified and are used for training.
- No fine-tuning on Tanks and Temples was possible, as it provides no normals or mesh surfaces (§5.4).
- Memory grows with image size and depth samples (§5.4).

# Numerical sensitivity

- Depth sampling is uniform in depth; the paper does not discuss inverse-depth sampling.
- The refinement network works on depth scaled to $[0, 1]$.
- Numeric precision is not stated.

# Suspected misprints and inconsistencies

1. Eq. 1: $K_1^T$ for $K_1^{-1}$, and an undefined convention for $\mathbf{t}_i$ (see the check above).
2. $\theta_{ij}(\mathbf{p})$: missing normalisation of the two vectors (§4.1).
3. Eq. 2: $\overline{V_i}$ carries an index although it is the average over all views.
4. §3.4 says "mean absolute difference"; Eq. 4 is a sum over valid pixels.
5. §4.1 gives about 100,000 training iterations; the curves of Fig. 6 run to 150k.
6. §5.1 names "Gipuma [35]"; reference [35] is Tola et al., Gipuma is [8], as in Table 1. Fig. 4 labels as "PMVS" the method that Table 1 lists as "Furu [7]".
7. The Fig. 2 probability plots have a depth-index axis ending near 125, while the reported settings use $D = 256$; the $D$ of that figure is not stated.

# Not stated

- Kernel sizes and intermediate channel widths of the 2D, 3D and refinement networks; the down- and upsampling operators of the 3D network; parameter count.
- Optimiser, learning rate and schedule, batch size, initialisation, augmentation, image normalisation.
- Handling of warped samples that fall outside a source image.
- Convention for $R_i$, $\mathbf{t}_i$.
- How the four nearest hypotheses are chosen at the ends of the range.
- How the $N - 1$ sources are chosen from the scores $s(i,j)$.
- Depth range used for DTU testing (425-935 mm is given for training).
- Resolution at which the 1-pixel reprojection threshold applies; whether the reference counts among the three consistent views.
- Definition and averaging of the DTU f-score.
- Specification of the machine used for run-time comparison; whether 4.7 s includes filtering and fusion.

# Applicability

- Use when: calibrated views with a known depth range, per-view depth maps to be fused, a GPU with enough memory for a 4D volume.
- Don't use when: the depth range is unbounded or unknown, or memory does not fit the volume at the needed resolution.
- Compared against: Camp, Furu, Tola, Gipuma, SurfaceNet (DTU); Pix4D, COLMAP, OpenMVS, MVE, SMVS, PMVS pipelines (Tanks and Temples).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| schonberger2016-mvs | "The running speed is" "than COLMAP" (§5.4); Table 2 | learned_alternative_of (model side) | medium | Needs a page for the MVS method. The paper compares; it does not call MVSNet a replacement. The `colmap` page is the SfM paper, a different task (Rule B). |
| unet-segmentation (ronneberger2015-unet) | "similar to a 3D version UNet" (§3.2) | feeds_into (from unet-segmentation) | medium | U-shaped encoder-decoder reused for cost volume regularisation; authored on the U-Net page. "Similar to" is the whole claim. |
| kendall2017-gcnet | "Inspired by recent learning-based stereo" (§3.2); soft argmin (§3.3) | none (no page) | high | Component lineage: 3D CNN regularisation and soft argmin. Would be feeds_into if a page exists. |
| SurfaceNet (not registered), LSM (not registered) | "The most related approach to ours is the LSM" (§2) | none (no page) | high | Volumetric learned MVS; restricted to small scale. |
| Hartmann et al. 2017 (not registered) | mean operation replaced by variance (§3.2) | none (no page) | high | Cost metric. |
| hirschmuller2008-sgm | named as a traditional regularisation (§1) | none | high | Related work only. |
| newcombe2011-kinectfusion | depth maps fused to volumes (§2) | none (data-flow) | high | |
| chen2018-deeplab | over-smoothing also occurs in segmentation (§3.3) | none (Rule B) | high | Analogy only. |

# Connections

- Builds on: kendall2017-gcnet, ronneberger2015-unet; plane sweep (Collins 1996), Merrell et al. 2007 fusion, Xu et al. 2017 residual refinement (not registered).
- Enables: not stated.
- Refutes / supersedes: none stated.

# Atlas update plan

No relation is confirmed, so no `Relations:` line is recorded.

## NEW: mvsnet
Type: model
Category: geometry
Primary source: this paper
- Motivation: learned matching and regularisation for unstructured multi-view depth, with camera geometry inside the network.
- Architecture: features, homography warping, variance volume (Eq. 2), 3D encoder-decoder, soft argmin (Eq. 3), refinement, loss (Eq. 4).
- Homography: state $K_i (R + t e_3^T / d) K_1^{-1}$ with its convention, and say that it is a restatement; do not copy Eq. 1 as printed.
- Implementations: the paper names no repository; `YoYo000/MVSNet` (MIT, README cites this paper) is the candidate, see Code repositories named.
- Assessment: DTU and Tanks and Temples tables with metric definitions; Gipuma has the better accuracy; 4.7 s per view with the stated caveats; memory; fixed depth range.
- References: this paper; schonberger2016-mvs for the classical comparison.

## UPDATE: unet-segmentation
Section: Remarks
- Only if the `feeds_into` edge is confirmed: one sentence that MVSNet regularises its cost volume with a 3D encoder-decoder similar to U-Net (§3.2).

## UPDATE: homography
Section: none required
- No edit proposed.

# Provenance

- Claims, related work: Abstract, §1-2, pp. 1-4. Fig. 1, p. 4.
- Feature network: §3.1, pp. 4-5. Eq. 1: §3.2, p. 5. Eq. 2 and regularisation: §3.2, pp. 5-6.
- Eq. 3, probability map: §3.3, pp. 6-7, Fig. 2. Refinement and Eq. 4: §3.3-3.4, p. 8.
- Training data, split (footnote 1), view score, input size, depth range, hardware: §4.1, pp. 8-9.
- Filtering: §4.2, p. 9; fusion: p. 10. DTU: §5.1, pp. 10-11, Table 1.
- Tanks and Temples: §5.2, p. 12, Table 2. Ablations: §5.3, pp. 13-14, Fig. 6. Run time, memory, limits: §5.4, p. 14.
- Conclusion: §6, pp. 14-15. Links: refs. 2, 27, 29, 30, pp. 15-16.
