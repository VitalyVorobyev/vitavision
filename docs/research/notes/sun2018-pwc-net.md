---
paper_id: sun2018-pwc-net
title: "PWC-Net: CNNs for Optical Flow Using Pyramid, Warping, and Cost Volume"
authors: ["D. Sun", "X. Yang", "M.-Y. Liu", "J. Kautz"]
year: 2018
url: https://arxiv.org/pdf/1709.02371
created: 2027-01-01
relevant_atlas_pages: [optical-flow, horn-schunck, black-anandan-robust-flow, image-pyramid, raft, convolutional-neural-network]
---

Cache edition note: the cached PDF is arXiv 1709.02371**v3** (25 June 2018), 18 pages: paper (pp. 1-8), references (pp. 9-10), appendix (pp. 11-18). The CVPR 2018 proceedings version (DOI 10.1109/cvpr.2018.00931) was not compared. Page numbers below are PDF pages. "App." marks the appendix, whose section, figure and table numbers restart at 1. Bracketed numbers are the paper's own reference numbers.

# Setting

Dense two-frame optical flow between images $\mathbf{I}_1$ and $\mathbf{I}_2$, trained with supervision (§3). The network outputs flow at quarter resolution, upsampled bilinearly to full resolution (§4 "Implementation details", p. 5). The motivation is a model smaller and easier to train than FlowNet2 and more accurate than SpyNet (§1).

# Core idea

Three steps of classical coarse-to-fine flow are put into a CNN: a learned feature pyramid replaces the image pyramid; at each level the second image's features are warped by the upsampled coarser flow; a partial cost volume with a small search range is built between first-image features and warped features, and a CNN estimates the flow from it. A context network of dilated convolutions post-processes the flow at the finest estimated level. Warping and cost volume have no learnable parameters (§3, Fig. 3, pp. 3-4).

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "a compact but effective CNN model for optical flow", designed on "pyramidal processing, warping, and the use of a cost volume" (Abstract).
- C2: "17 times smaller in size and easier to train than the recent FlowNet2 model" (Abstract), "2 times faster inferencing" (§1).
- C3: "outperforms all published optical flow methods on the MPI Sintel final pass and KITTI 2015 benchmarks" (Abstract; at the time of writing, App. screenshots dated 15 November 2017).
- C4: "running at about 35 fps on Sintel resolution (1024×436) images" (Abstract).
- C5: "a partial cost volume at multiple pyramid levels leads to both effective and efficient models", against full cost volumes at a single scale (§2, p. 3).

# Feature pyramid extractor (§3, p. 3; App. Fig. 4)

$\mathbf{c}^0_t = \mathbf{I}_t$ for $t \in \{1,2\}$. Level $l$ downsamples level $l-1$ by 2. Levels 1 to 6 have 16, 32, 64, 96, 128 and 196 channels (§3; App. Fig. 4 shows 192 at level 6, see "Suspected misprints").

Each level is two 3×3 convolutions, the first with stride 2, each followed by a leaky ReLU. Both images go through the same (Siamese) network (App. Fig. 4).

The "7-level pyramid" is levels 0 (images) to 6 (§4, p. 5). Derived: level $l$ has stride $2^l$, level 6 stride 64.

# Warping layer (§3, p. 4)

$$
\mathbf{c}^l_w(\mathbf{x}) = \mathbf{c}^l_2\big(\mathbf{x} + \mathrm{up}_2(\mathbf{w}^{l+1})(\mathbf{x})\big) \tag{1}
$$

$\mathbf{x}$ is the pixel index; $\mathrm{up}_2(\mathbf{w}^{l+1})$ is the ×2 upsampled flow of level $l+1$, set to zero at the top level. Bilinear interpolation implements the warp; gradients to features and flow follow [24, 25]. The authors note that for non-translational motion warping compensates some geometric distortion and puts patches at the right scale.

# Cost volume layer (§3, p. 4)

$$
\mathbf{cv}^l(\mathbf{x}_1,\mathbf{x}_2) = \frac1N \big(\mathbf{c}^l_1(\mathbf{x}_1)\big)^{\mathsf T}\, \mathbf{c}^l_w(\mathbf{x}_2) \tag{2}
$$

$N$ is the length of the column vector $\mathbf{c}^l_1(\mathbf{x}_1)$. The paper calls this the matching cost; it is a correlation. Only a partial volume is computed, $|\mathbf{x}_1-\mathbf{x}_2|_\infty \le d$. The paper gives its size as $d^2 \times H^l \times W^l$; App. Fig. 5 shows 81 channels for $d = 4$, that is $(2d+1)^2$.

**Search range (§4, p. 5):** $d = 4$ at every level.

"A one-pixel motion at the top level corresponds to $2^{L-1}$ pixels at the full resolution images" (§3), with $L$ the number of pyramid levels. Derived: 64 px at level 6; $d=4$ there spans ±256 px per component, and the sum of the ranges of levels 6 to 2 is $4\cdot(64+32+16+8+4) = 496$ px.

# Optical flow estimator (§3, p. 4; App. Fig. 5, App. §2)

Input: cost volume, features of the first image, upsampled flow. Output: flow $\mathbf{w}^l$. Convolutional layers with 128, 128, 96, 64 and 32 channels, the same at all levels, followed by a 2-channel output convolution; all 3×3; leaky ReLU after every layer except the output (App. Fig. 5). Parameters are **not shared** between levels. Estimation repeats from the top level down to level $l_0$.

The top level has no upsampled flow and computes the cost volume from the two feature maps directly (App. §2).

**DenseNet connections (§3):** "The inputs to every convolutional layer are the output of and the input to its previous layer." PWC-Net uses them; PWC-Net-small drops them (§4.1, p. 5). App. Fig. 5 shows the input channel counts without them.

Derived, level 2: input 81 + 32 + 2 = 115 channels; with the dense rule the inputs of the following layers are 243, 371, 467, 531 and, if the rule also covers the output layer, 563.

**Residual variant (ablation only):** the estimator predicts a flow increment added to the initial flow (§4.2, Table 5f).

# Context network (§3, p. 4; App. Fig. 6)

Applied only at level 2 (App. §2). Input: the estimated flow and the features of the second-last layer of the estimator (32 + 2 = 34 channels). Seven 3×3 convolutions; output is a correction added to the flow, $\hat{\mathbf{w}}^2 = \mathbf{w}^2 + \delta\mathbf{w}^2$ (App. Fig. 6). Leaky ReLU after all but the last.

| Layer | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| output channels | 128 | 128 | 128 | 96 | 64 | 32 | 2 |
| dilation | 1 | 2 | 4 | 8 | 16 | 1 | 1 |

Derived: its receptive field is $1 + 2\cdot(1+2+4+8+16+1+1) = 67$ level-2 pixels on its input.

# Training loss (§3, pp. 4-5)

Multi-scale loss "proposed in FlowNet [15]" (the cached FlowNet paper, `dosovitskiy2015-flownet`, states only the endpoint error and no multi-scale loss; the released FlowNetC training file has one with the weights used here):

$$
\mathcal{L}(\Theta) = \sum_{l=l_0}^{L} \alpha_l \sum_{\mathbf{x}} \big|\mathbf{w}^l_\Theta(\mathbf{x}) - \mathbf{w}^l_{\mathrm{GT}}(\mathbf{x})\big|_2 + \gamma\, |\Theta|_2 \tag{3}
$$

Robust loss for fine-tuning:

$$
\mathcal{L}(\Theta) = \sum_{l=l_0}^{L} \alpha_l \sum_{\mathbf{x}} \big(|\mathbf{w}^l_\Theta(\mathbf{x}) - \mathbf{w}^l_{\mathrm{GT}}(\mathbf{x})| + \epsilon\big)^q + \gamma\, |\Theta|_2 \tag{4}
$$

$|\cdot|_2$ is the L2 norm of a vector, $|\cdot|$ in Eq. 4 the L1 norm; $q<1$ penalises outliers less. The sums over $\mathbf{x}$ are not normalised by the pixel count.

**Constants (§4, p. 5):** $\alpha_6 = 0.32$, $\alpha_5 = 0.08$, $\alpha_4 = 0.02$, $\alpha_3 = 0.01$, $\alpha_2 = 0.005$; $\gamma = 0.0004$; $l_0 = 2$; $\epsilon = 0.01$, $q = 0.4$ (§4.1, Sintel fine-tuning).

**Flow scaling (§4, p. 5).** "We scale the ground truth flow by 20 and downsample it to obtain the supervision signals at different levels"; the supervision is not further scaled per level, "the same as [15]". Therefore the upsampled flow is rescaled before each warp; at level 2 the flow from level 3 is multiplied by $5 = 20/4$. Derived: this is consistent with the network predicting (full-resolution flow in pixels)/20 at every level, and a warp factor of $20/2^l$ at level $l$ (0.625, 1.25, 2.5, 5 for levels 5 to 2).

# Training schedule (§4, §4.1, p. 5)

Framework: Caffe [28].

| Stage | Data | Crop | Batch | Schedule | Other |
|---|---|---|---|---|---|
| 1 | FlyingChairs | 448×384 | 8 | $S_{long}$ of [24]: 0.0001, halved at 0.4M, 0.6M, 0.8M and 1M iterations | augmentation as in [24] |
| 2 | FlyingThings3D | 768×384 | 4 | $S_{fine}$ of [24] | pairs with flow magnitude above 1000 px excluded |
| 3a | Sintel training | 768×384 | 4 | not stated | robust loss ($\epsilon=0.01$, $q=0.4$); horizontal flip added, additive noise removed |
| 3b | KITTI training | 896×320 | 4 | not stated | less rotation, zoom and squeeze; predicted quarter-resolution flow upsampled and compared with scaled ground truth at full resolution; invalid pixels excluded from the loss |

Two Sintel variants: **PWC-Net-ft** uses Clean and Final throughout; **PWC-Net-ft-final** uses only Final for the second half of fine-tuning, tried because DCFlow learns its features from the Final pass only.

The authors observe that a deeper flow estimator "might get stuck at poor local minima", detectable from validation errors after a few thousand iterations and fixed by another random initialisation (§4.2, p. 7).

# Conventions

- **Flow direction and warp:** by Eq. 1, $\mathbf{w}$ is defined on the first image's grid and the second image's features are sampled at $\mathbf{x}+\mathbf{w}$ ("warp features of the second image toward the first image"). Derived: forward flow, $\mathbf{I}_1(\mathbf{x}) \leftrightarrow \mathbf{I}_2(\mathbf{x}+\mathbf{w})$, by backward warping. Axis order and orientation are not stated.
- **Error measures:** average end-point error (EPE, AEPE), on Sintel, KITTI 2012/2015 and FlyingChairs; KITTI outlier percentages Fl-all (all pixels) and Fl-noc (non-occluded). The paper defines neither; App. Fig. 9 shows a 3-pixel threshold for the KITTI 2012 table. Matched/unmatched, $d$ (distance to motion boundaries) and $s$ (speed) bins are Sintel's and are not defined here. No angular error.
- **Pyramid, warps, iterations:** factor 2; levels 0-6; estimation at levels 6 to 2; one warp and one estimator pass per level (derived: 5 estimator passes, 4 non-trivial warps at levels 5 to 2); one context network pass at level 2; bilinear ×4 upsampling to full resolution.
- **Displacements leaving the image:** not stated, for warping and for the cost volume.

# Reported results

## Table 1 (p. 7): MPI Sintel, average EPE in pixels

"-ft" is fine-tuned on the Sintel training set; parentheses mark data used for fine-tuning.

| Method | Train Clean | Train Final | Test Clean | Test Final | Time (s) |
|---|---|---|---|---|---|
| PatchBatch | - | - | 5.79 | 6.78 | 50.0 |
| EpicFlow | - | - | 4.12 | 6.29 | 15.0 |
| CPM-flow | - | - | 3.56 | 5.96 | 4.30 |
| FullFlow | - | 3.60 | 2.71 | 5.90 | 240 |
| FlowFields | - | - | 3.75 | 5.81 | 28.0 |
| MRFlow | 1.83 | 3.59 | 2.53 | 5.38 | 480 |
| FlowFieldsCNN | - | - | 3.78 | 5.36 | 23.0 |
| DCFlow | - | - | 3.54 | 5.12 | 8.60 |
| SpyNet-ft | (3.17) | (4.32) | 6.64 | 8.36 | 0.16 |
| FlowNet2.0 | 2.02 | 3.14 | 3.96 | 6.02 | 0.12 |
| FlowNet2.0-ft | (1.45) | (2.01) | 4.16 | 5.74 | 0.12 |
| PWC-Net-small | 2.83 | 4.08 | - | - | 0.02 |
| PWC-Net-small-ft | (2.27) | (2.45) | 5.05 | 5.32 | 0.02 |
| PWC-Net | 2.55 | 3.93 | - | - | 0.03 |
| PWC-Net-ft | (1.70) | (2.21) | 3.86 | 5.13 | 0.03 |
| PWC-Net-ft-final | (2.02) | (2.08) | 4.39 | 5.04 | 0.03 |

The rows "PWC-Net" without "-ft" equal the FlyingChairs-then-FlyingThings3D model of Table 6 (2.55, 3.93).

## Table 2 (p. 7): Sintel test by region

| Pass / method | matched | unmatched | $d_{0-10}$ | $d_{10-60}$ | $d_{60-140}$ | $s_{0-10}$ | $s_{10-40}$ | $s_{40+}$ |
|---|---|---|---|---|---|---|---|---|
| Final PWC-Net | 2.44 | 27.08 | 4.68 | 2.08 | 1.52 | 0.90 | 2.99 | 31.28 |
| Final FlowNet2 | 2.75 | 30.11 | 4.82 | 2.56 | 1.74 | 0.96 | 3.23 | 35.54 |
| Final SpyNet | 4.51 | 39.69 | 6.69 | 4.37 | 3.29 | 1.40 | 5.53 | 49.71 |
| Clean PWC-Net | 1.45 | 23.47 | 3.83 | 1.31 | 0.56 | 0.70 | 2.19 | 23.56 |
| Clean FlowNet2 | 1.56 | 25.40 | 3.27 | 1.46 | 0.86 | 0.60 | 1.89 | 27.35 |
| Clean SpyNet | 3.01 | 36.19 | 5.50 | 3.12 | 1.72 | 0.83 | 3.34 | 43.44 |

The paper does not say which variants these are. Derived: with the matched-pixel share 0.891 obtained from App. Fig. 7 (5.042 all, 2.445 matched, 26.221 unmatched), the rows reproduce the all-pixel EPE of PWC-Net-ft, FlowNet2.0-ft and SpyNet-ft in Table 1 to within 0.01. So Table 2 is PWC-Net-ft, not ft-final.

The authors: PWC-Net does relatively better at large motion and away from motion boundaries, "probably because it has been trained using only data with large motion".

## Table 3 (p. 7): KITTI

| Method | 2012 AEPE train | 2012 AEPE test | 2012 Fl-noc test | 2015 AEPE train | 2015 Fl-all train | 2015 Fl-all test |
|---|---|---|---|---|---|---|
| EpicFlow | - | 3.8 | 7.88% | - | - | 26.29% |
| FullFlow | - | - | - | - | - | 23.37% |
| CPM-flow | - | 3.2 | 5.79% | - | - | 22.40% |
| PatchBatch | - | 3.3 | 5.29% | - | - | 21.07% |
| FlowFields | - | - | - | - | - | 19.80% |
| MRFlow | - | - | - | - | 14.09% | 12.19% |
| DCFlow | - | - | - | - | 15.09% | 14.83% |
| SDF | - | 2.3 | 3.80% | - | - | 11.01% |
| MirrorFlow | - | 2.6 | 4.38% | - | 9.93% | 10.29% |
| SpyNet-ft | (4.13) | 4.7 | 12.31% | - | - | 35.07% |
| FlowNet2 | 4.09 | - | - | 10.06 | 30.37% | - |
| FlowNet2-ft | (1.28) | 1.8 | 4.82% | (2.30) | (8.61%) | 10.41% |
| PWC-Net | 4.14 | - | - | 10.35 | 33.67% | - |
| PWC-Net-ft | (1.45) | 1.7 | 4.22% | (2.16) | (9.80%) | 9.60% |

## Table 4 (p. 7): KITTI 2015 test, detail

| Method | Noc Fl-bg | Noc Fl-fg | Noc Fl-all | All Fl-bg | All Fl-fg | All Fl-all |
|---|---|---|---|---|---|---|
| MirrorFlow | 6.24% | 12.95% | 7.46% | 8.93% | 17.07% | 10.29% |
| FlowNet2 | 7.24% | 5.60% | 6.94% | 10.75% | 8.75% | 10.41% |
| PWC-Net | 6.14% | 5.98% | 6.12% | 9.66% | 9.31% | 9.60% |
| OSF (scene flow) | 4.21% | 15.49% | 6.26% | 5.62% | 18.92% | 7.83% |
| ISF (scene flow) | 4.21% | 6.83% | 4.69% | 5.40% | 10.29% | 6.22% |

The authors' KITTI statements (§4.1): PWC-Net outperforms all published two-frame optical flow methods on 2015; on 2012 it has the second lowest Fl-noc, behind SDF, which assumes a rigid background; scene flow methods (which use stereo input) have much lower error in the static background. App. Fig. 9 (public table, all methods) also lists methods with stereo or other extra settings, and SPS-Fl, PCBP-Flow and MotionSLIC, above PWC-Net in Out-Noc.

## Other authors' claims on Sintel (§4.1)

- Lower EPE than all published methods on the Final pass; "the first time that an end-to-end method outperforms well-engineered and highly fine-tuned traditional methods on this benchmark".
- Less accurate than traditional methods on the Clean pass, where image edges align with motion boundaries; this suggests PWC-Net may suit real images, where edges are often corrupted.
- Higher training error but lower test error than FlowNet2.
- Fails on some small, rapidly moving objects (left arm in "Market_5", Fig. 4).
- Timing: "the fastest among all the top-performing methods". PWC-Net-small is "about 5% less accurate but 40% faster".

# Ablations (§4.2, Table 5; all trained on FlyingChairs unless noted)

Columns: Chairs AEPE; Sintel Clean and Final AEPE; KITTI 2012 AEPE, Fl-all; KITTI 2015 AEPE, Fl-all. The text calls the data not trained on "validation" sets. Derived: the Sintel and KITTI columns are the training splits, because the Chairs-Things row of Table 6 equals the training columns of Tables 1 and 3.

| Variant | Chairs | Clean | Final | K12 AEPE | K12 Fl-all | K15 AEPE | K15 Fl-all |
|---|---|---|---|---|---|---|---|
| Full model | 2.00 | 3.33 | 4.59 | 5.14 | 28.67% | 13.20 | 41.79% |
| (a) Feature ↑ (3 layers per level) | 1.92 | 3.03 | 4.17 | 4.57 | 26.73% | 11.64 | 39.80% |
| (a) Feature ↓ (1 layer per level) | 2.18 | 3.36 | 4.56 | 5.75 | 30.79% | 14.05 | 44.92% |
| (b) Estimator ↑ (7 layers) | 1.92 | 3.09 | 4.50 | 4.64 | 25.34% | 12.25 | 39.18% |
| (b) Estimator ↓ (4 layers) | 2.01 | 3.37 | 4.58 | 4.82 | 26.35% | 12.83 | 40.53% |
| (d) max. displacement 2 | 2.09 | 3.30 | 4.50 | 5.26 | 25.99% | 13.67 | 38.99% |
| (d) max. displacement 6 | 1.97 | 3.31 | 4.60 | 4.96 | 27.05% | 12.97 | 40.94% |
| (e) No warping | 2.17 | 3.79 | 5.30 | 5.80 | 32.73% | 13.74 | 44.87% |
| (f) Residual estimator | 1.96 | 3.14 | 4.43 | 4.87 | 27.74% | 12.58 | 41.16% |

Table 5(c), context network and DenseNet:

| Variant | Chairs-trained: Chairs | Clean | Final | Things-fine-tuned: Chairs | Clean | Final |
|---|---|---|---|---|---|---|
| Full model | 2.00 | 3.33 | 4.59 | 2.34 | 2.60 | 3.95 |
| No DenseNet | 2.06 | 3.09 | 4.37 | 2.48 | 2.83 | 4.08 |
| No Context | 2.23 | 3.47 | 4.74 | 2.55 | 2.75 | 4.13 |

The authors' readings (§4.2):

- (a) a larger feature extractor is consistently better.
- (b) a larger estimator is better, with the local-minimum caveat above.
- (c) removing the context network raises errors; removing DenseNet raises training error and lowers validation error after Chairs only, but DenseNet gives lower errors after FlyingThings3D fine-tuning.
- (d) larger range, lower training error; all three similar on Sintel, "because a range of 2 at every level can already deal with a motion up to 200 pixels at the input resolution"; larger range lowers EPE on KITTI; a smaller range seems to favour small-motion pixels, giving lower Fl-all.
- (e) removing warping loses much accuracy; results stay reasonable because $d=4$ covers most motion at the low-resolution levels.
- (f) the residual version "slightly improves the performance".

Table 6 (p. 8), training data order:

| Training data | Chairs AEPE | Sintel Clean | Sintel Final | K12 AEPE | K12 Fl-all | K15 AEPE | K15 Fl-all |
|---|---|---|---|---|---|---|---|
| Chairs | (2.00) | 3.33 | 4.59 | 5.14 | 28.67% | 13.20 | 41.79% |
| Chairs-Things | 2.30 | 2.55 | 3.93 | 4.14 | 21.38% | 10.35 | 33.67% |
| Chairs-Things-Sintel | 2.56 | (1.70) | (2.21) | 2.94 | 12.70% | 8.15 | 24.35% |
| Sintel | 3.69 | (1.86) | (2.31) | 3.68 | 16.65% | 10.52 | 30.49% |

## App. Table 1 (p. 12)

(a) trained on FlyingChairs and (b) fine-tuned on FlyingThings3D, values as printed; (c) dilated against plain convolutions in the context network; (d) two runs differing only in initialisation.

| Table | Variant | Chairs | Clean | Final | K12 AEPE | K12 Fl-all | K15 AEPE | K15 Fl-all |
|---|---|---|---|---|---|---|---|---|
| a | Full model | 2.00 | 3.33 | 4.59 | 5.14 | 28.67% | 13.20 | 41.79% |
| a | "No context" | 2.06 | 3.09 | 4.37 | 4.77 | 25.35% | 12.03 | 39.21% |
| a | "No DenseNet" | 2.23 | 3.47 | 4.74 | 5.63 | 28.53% | 14.02 | 40.33% |
| a | Neither | 2.22 | 3.15 | 4.49 | 5.46 | 28.02% | 13.14 | 40.03% |
| b | Full model | 2.30 | 2.55 | 3.93 | 4.14 | 21.38% | 10.35 | 33.67% |
| b | "No context" | 2.48 | 2.82 | 4.09 | 4.39 | 21.91% | 10.82 | 34.44% |
| b | "No DenseNet" | 2.54 | 2.72 | 4.09 | 4.91 | 24.04% | 11.52 | 34.79% |
| b | Neither | 2.65 | 2.83 | 4.24 | 4.89 | 24.52% | 12.01 | 35.73% |
| c | Dilated conv | 2.00 | 3.33 | 4.59 | 5.14 | 28.67% | 13.20 | 41.79% |
| c | Plain conv | 2.03 | 3.39 | 4.85 | 5.29 | 25.86% | 13.17 | 38.67% |
| d | Run 1 | 2.00 | 3.33 | 4.59 | 5.14 | 28.67% | 13.20 | 41.79% |
| d | Run 2 | 2.00 | 3.33 | 4.65 | 4.81 | 27.12% | 13.10 | 40.84% |

Derived: the two runs in (d) differ by 0.33 px in KITTI 2012 AEPE and 1.55 points in Fl-all, which is the size of several differences between ablation variants.

# Model size and running time (Table 7, p. 8)

| | FlowNetS | FlowNetC | FlowNet2 | SpyNet | PWC-Net | PWC-Net-small |
|---|---|---|---|---|---|---|
| parameters (M) | 38.67 | 39.17 | 162.49 | 1.2 | 8.75 | 4.08 |
| ratio to FlowNet2 | 23.80% | 24.11% | 100% | 0.74% | 5.38% | 2.51% |
| memory (MB) | 154.5 | 156.4 | 638.5 | 9.7 | 41.1 | 22.9 |
| ratio to FlowNet2 | 24.20% | 24.49% | 100% | 1.52% | 6.44% | 3.59% |
| training (days) | 4 | 6 | >14 | - | 4.8 | 4.1 |
| forward (ms) | 11.40 | 21.69 | 84.80 | - | 28.56 | 20.76 |
| backward (ms) | 16.71 | 48.67 | 78.96 | - | 44.37 | 28.44 |

Timed on one desktop with an NVIDIA Pascal TitanX, excluding reading and writing. The FlowNet2 training figure is a lower bound, 6 (FlowNetC) + 2×4 (FlowNetS) days. The image size of these timings is not stated with the table; derived: 28.56 ms corresponds to the "about 35 fps" claimed for 1024×436.

Derived parameter check from App. Figs. 4-6 (3×3 kernels with biases, no learned upsampling): the drawn networks without dense connections give 4.27 M (192 channels at level 6) or 4.29 M (196), and with dense connections in the estimators 8.79 M or 8.82 M, against 4.08 M and 8.75 M in Table 7. This reading gives the top-level estimator the first-image features. The released PyTorch class `PWCDCNet_old` (two convolutions per level) differs in four points that the paper does not state: the top-level estimator takes only the cost volume, the flow is upsampled by a learned 4×4 deconvolution, a second deconvolution passes two channels of upsampled features to the next level, and the context network takes the whole dense feature stack of the level-2 estimator. Counted that way, 196 channels at level 6 give 8.749 M with and 4.080 M without dense connections, equal to Table 7; 192 channels give 8.731 M and 4.061 M. So 196 is the value behind Table 7 (derived).

# Differences from FlowNet2 and SpyNet as stated

- **FlowNet2** (Ilg et al. [24], not registered): stacks several FlowNetC and FlowNetS networks into a large model; on par with state-of-the-art methods and much faster; large models are more prone to over-fitting, so its sub-networks are trained sequentially; 640 MB memory footprint, not well suited to mobile and embedded devices (§1). PWC-Net obtains "similar or better performance" at much smaller size and could serve as a building block for large networks (§4.2 "Discussions").
- **SpyNet** (Ranjan and Black [38], not registered): spatial pyramid network that warps the second image toward the first with the initial flow, so that a small network suffices; performs on par with FlowNetC, below FlowNetS and FlowNet2 (§1). The authors argue the gap is due to partial use of classical principles. Differences: SpyNet uses image pyramids, PWC-Net learns feature pyramids; SpyNet feeds images to its CNNs, PWC-Net a cost volume; SpyNet is trained sequentially, PWC-Net end-to-end from scratch (§4.2 "Discussions").

# Code repositories

- https://github.com/NVlabs/PWC-Net ("Our models are available on", Abstract; the conclusion links to "our project website" for the models).
- The paper states that training was done in Caffe [28]. No repository is named for other methods.
- Repository state (GitHub API, 2027-01-01): not a fork, not archived, head 07df6eb8b22b83f4a62d18231ae4ecf9cbecce05 on `master` (22 August 2022). `LICENSE.md` is Creative Commons Attribution-NonCommercial-ShareAlike 4.0 (CC BY-NC-SA 4.0), so commercial use is not permitted; GitHub reports the licence as "Other".
- The released Caffe model is not the paper's full model: its readme calls it "PWC-Net with a larger feature pyramid extractor", the "Feature ↑" row of Table 5(a). The default PyTorch class `PWCDCNet` has the same three convolutions per level (derived: 9.37 M parameters); `PWCDCNet_old` has the two of the paper.
- Values in the released Caffe files that the paper does not state: Adam with momentum 0.9 and 0.999, 1.2 M iterations, leaky ReLU slope 0.1, also applied to the cost volume. The released warp factors are 0.625, 1.25, 2.5 and 5, and the ground truth is multiplied by 0.05.

# Assumptions

1. Supervised training with ground-truth flow; synthetic pre-training (FlyingChairs, FlyingThings3D) before fine-tuning (§4). Hard.
2. The residual motion after warping at each level is within the search range $d$; large motion is reached through the coarse levels (§3).
3. Training and test data share statistics: fine-tuning fixes large error regions on KITTI test (§4.1).

# Failure regime

- Small, rapidly moving objects (§4.1, Fig. 4).
- Thin structures rare in training, such as bicycle wheels (App. §1, App. Fig. 3: "probably because the training set has no training samples of bicycles").
- Clean Sintel pass: less accurate than traditional methods that use image edges (§4.1).
- Static background in KITTI: higher error than scene flow methods (§4.1).
- The authors note, for coarse-to-fine methods in general, that small fast objects disappear at coarse levels (§2).

# Numerical sensitivity

- Loss weights, the factor 20 and the per-level warp factor belong together; the warp needs flow in the units of the level's pixels (§4).
- The robust loss ($q=0.4$, $\epsilon=0.01$) is used for fine-tuning (§3, §4.1).
- Deeper estimators can reach poor local minima depending on initialisation (§4.2).
- Runs differing only in initialisation give "close performances, although not exactly the same" (App. §1).

# Applicability

- Use when: dense flow is needed at tens of frames per second with a small model on a desktop GPU (§4, Table 7).
- Don't use when: scenes contain thin or small fast objects that matter and are rare in training (§4.1, App. §1).
- Compared against: PatchBatch, EpicFlow, CPM-flow, FullFlow, FlowFields, FlowFieldsCNN, MRFlow, DCFlow, SDF, MirrorFlow, SpyNet, FlowNet2 (Tables 1, 3).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| dosovitskiy2015-flownet (page slug to be created) | "We use the same multi-scale training loss proposed in FlowNet [15]"; the matching cost is "the correlation [15, 55]" (§3); FlowNet "introduce[s] a paradigm shift" (§1) | feeds_into (authored on the FlowNet page, target PWC-Net) | high | Loss and correlation cost are taken over; architecture differs (pyramid, warping). Not a same-method extension. |
| horn1981-horn-schunck / horn-schunck | "Most top-performing methods adopt the energy minimization approach introduced by Horn and Schunck [19]. However, optimizing a complex energy function is usually computationally expensive" (§1); Fig. 3 compares PWC-Net with the traditional coarse-to-fine approach [7, 9, 19, 45] | none | medium | Named as the origin of the approach; the coarse-to-fine warping scheme that PWC-Net replaces is Brox et al.'s (next but one row). |
| black1996-robust / black-anandan-robust-flow | "Black and Anandan [7] introduce a robust framework to deal with outliers" (§2); in the traditional approach of Fig. 3 | none | medium | Cited as part of the classical pipeline; no component taken over, not evaluated. |
| brox2004-warping / planned page brox-warping-flow | "Brox et al. [9] theoretically justify the warping-based estimation process" (§2); "we take the warping operation from the traditional approach as a layer" (§3); Fig. 3 sets PWC-Net beside the approach of [7, 9, 19, 45] | learned_alternative_of (model → brox-warping-flow) | medium | Fig. 3 keeps pyramid, warping and refinement and puts CNN layers in the place of energy minimisation. One of four papers cited for that approach; not evaluated. |
| SpyNet [38] (not registered) | "its performance gap with FlowNetS and FlowNet2 is due to the partial use of the classical principles" (§1) | none (no id) | high | Would be compared_with or a lineage edge once a page exists. |
| FlowNet2 [24] (not registered) | "17 times smaller in size and provides 2 times faster inferencing" (§1) | none (no id) | high | Training schedules $S_{long}$, $S_{fine}$ and augmentation are taken from it. |
| DCFlow [55] and others (not registered) | build "the full cost volume at a single scale, which is both computationally expensive and memory intensive" (§2) | none (no id) | high | |
| Dilated convolutions [57], DeepLab [13] | "Here we use dilated convolutions to integrate contextual information" (§2); context network design "is based on dilated convolutions [57]" (§3) | none (building block) | high | `deeplab-semantic-segmentation` is another problem and is not the named basis. |
| DenseNet [22] (not registered) | "We test this idea for dense flow prediction" (§3) | none (no id) | high | |

# Connections

- Builds on: classical coarse-to-fine warping [7, 9, 19, 45]; cost volumes from stereo [20]; FlowNet [15] loss and correlation; FlowNet2 [24] schedules and augmentation; dilated convolutions [57]; DenseNet [22]; warping gradients of spatial transformers [25].
- Enables: not stated; the authors suggest PWC-Net as a building block for larger networks and video processing (§4.2, §5).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Cost volume size $d^2 \times H^l \times W^l$ (§3): with $|\mathbf{x}_1-\mathbf{x}_2|_\infty \le d$ there are $(2d+1)^2$ entries, 81 in App. Fig. 5 for $d=4$.
2. Level-6 feature channels: 196 in §3, 192 in App. Fig. 4. The parameter counts of Table 7 and the released code support 196 (see "Model size and running time").
3. Table 5(c) against App. Table 1(a): the labels "No context" and "No DenseNet" are exchanged (the Chairs-trained values match row for row under the swapped names). The text of §4.2 agrees with Table 5(c), and so does Table 1: PWC-Net-small, defined as the model without DenseNet connections, has 2.83 / 4.08, the "No DenseNet" values of Table 5(c) after FlyingThings3D. The appendix labels are the wrong ones. App. Table 1(b) shows the same exchange, with values close but not identical to Table 5(c).
4. Full model after FlyingThings3D: 2.34 / 2.60 / 3.95 in Table 5(c), 2.30 / 2.55 / 3.93 in Table 6 and App. Table 1(b).
5. App. §1 says plain convolutions are "slightly better on KITTI"; KITTI 2012 AEPE is worse (5.29 against 5.14).
6. "17 times smaller": Table 7 gives 18.6× fewer parameters and 15.5× less memory than FlowNet2 (derived).
7. "About 2 times faster in forward inference" (§4.2): Table 7 gives 2.97× forward and 1.78× backward (derived). "At least 3 times faster in training": 14 / 4.8 = 2.9 with the lower bound of 14 days.
8. "Lower average end-point error (EPE) than all published methods on the final pass" (§4.1) holds for PWC-Net-ft-final (5.04); PWC-Net-ft has 5.13 against DCFlow's 5.12.
9. PWC-Net-small "about 5% less accurate": Sintel Final test is 3.7% worse than ft and 5.6% worse than ft-final; Clean test is 5.05 against 3.86 for ft, 31% worse (derived). "40% faster": 28.56 / 20.76 = 1.38, or 27% less time.
10. Fig. 1 (read from the plot): PWC-Net at about 5.07 on Sintel Final test and MRFlow at about 5.32, against 5.04 (or 5.13) and 5.38 in Table 1. FlowNetS is at about 7.5, while the FlowNet paper's Sintel-fine-tuned FlowNetS has 7.76 on that split (`dosovitskiy2015-flownet`, Table 2).
11. App. Fig. 5 shows the estimator without the DenseNet connections that the full model uses.
12. §3 lists as learnable parameters $\Theta$ the feature extractor and the estimators, not the context network.
13. $L$ is the number of pyramid levels in "$2^{L-1}$" (7, giving 64); as the upper index of Eqs. 3-4 it must be the top level, 6.
14. §2 says FlowNet is "based on the U-Net denoising autoencoder [40]"; the cached FlowNet paper does not cite U-Net and names Long et al. and Dosovitskiy et al. (chairs) as its sources (`dosovitskiy2015-flownet`).
15. §4.2 "Directly training using the test data": Table 6 shows training on the Sintel training set. The following claim that this model does not do as well on other data holds against Chairs-Things-Sintel; against Chairs-Things it is better on KITTI 2012 AEPE and Fl-all (3.68 against 4.14, 16.65% against 21.38%) and on KITTI 2015 Fl-all (30.49% against 33.67%), and slightly worse on KITTI 2015 AEPE (10.52 against 10.35).
16. Table 1, FlowNet2.0 on Sintel Final train, 3.14: teed2020-raft (Table 1, footnote 1) says FlowNet2 reported that number on the disparity split of Sintel and gives 3.54 on the standard data.

# Not stated

- Optimiser, and its settings.
- Augmentation details (referred to [24]); the $S_{fine}$ schedule; iteration counts and learning rates of the Sintel and KITTI fine-tuning; whether KITTI 2012 and 2015 are fine-tuned together; which loss is used for KITTI.
- Leaky ReLU slope; whether the cost volume passes through a nonlinearity; any feature normalisation other than $1/N$ in Eq. 2; weight initialisation; input normalisation.
- How the flow is upsampled inside the network ($\mathrm{up}_2$).
- Whether the supervised level-2 flow is before or after the context network.
- Which part of FlyingChairs the "Chairs" columns are measured on. Table 6 puts 2.00 in parentheses as data trained on, and the text calls it training error, so it cannot be compared with the 640-pair test figures of `dosovitskiy2015-flownet`.
- What warping does at occlusions. Derived and checked numerically: with the true flow, a background pixel hidden in the second image samples the foreground there, so the foreground appears twice in $\mathbf{c}^l_w$ and the zero-offset cost of such a pixel is that of a mismatch.
- Treatment of warped positions and cost volume offsets outside the image.
- Handling of image sizes not divisible by 64 (derived from the stride of level 6).
- Definitions of EPE, Fl and the Sintel region measures.
- The layer lists of the "Feature ↑/↓" and "Estimator ↑/↓" variants beyond the layer counts.
- Hardware behind the Table 1 times of the other methods.

# Atlas update plan

No model page covers coarse-to-fine learned flow; `content/models/raft.md` is the only flow model. This paper warrants a model page. No relation is confirmed, so no `Relations:` line is recorded; the proposals are in "Stated relations".

## NEW: pwc-net
Type: model
Category: optical flow (family `optical-flow` in `content/families.yaml`)
Primary source: this paper
- What it introduced: feature pyramid, warping (Eq. 1), partial cost volume (Eq. 2, $d=4$, 81 channels), per-level estimator with dense connections, dilated context network.
- Architecture: pyramid channels (196 at level 6; 192 in App. Fig. 4), estimator and context tables; flow scaling by 20 and warp factors.
- Training: Eqs. 3-4 with weights; the three-stage schedule; mark unstated items.
- Assessment: Table 1 and Table 3 rows with splits, dated November 2017; Table 7 on a Pascal TitanX; warping and context ablations with the run-to-run spread of App. Table 1(d).
- Implementations: https://github.com/NVlabs/PWC-Net, CC BY-NC-SA 4.0, commit 07df6eb (see "Code repositories").
- Relations (proposed): FlowNet page feeds_into this one (authored there); `brox-warping-flow` learned_alternative_of, medium.
- Prerequisites candidates: optical-flow, convolutional-neural-network, image-pyramid.

## UPDATE: optical-flow
Section: learned estimators and coarse-to-fine (or equivalent)
- One or two sentences: coarse-to-fine warping carried into a CNN on learned features with a local cost volume (Eqs. 1-2).

## UPDATE: image-pyramid
Section: Where it appears
- One sentence: learned feature pyramid with factor 2 and six levels above the image, in place of a fixed image pyramid (§3).

# Provenance

- Introduction, Figs. 1-2: §1, pp. 1-2. Previous work: §2, pp. 2-3. Approach overview, feature pyramid: §3, p. 3.
- Fig. 3; Eqs. 1-2; estimator; DenseNet; context network; loss statement: p. 4. Eqs. 3-4; implementation details; schedules; fine-tuning: §3-4.1, p. 5.
- Figs. 4-5 and ablation opening: p. 6. Tables 1-4, ablation text: p. 7. Tables 5-7, discussion, conclusion: p. 8.
- App. §1-4: p. 11. App. Fig. 1, App. Table 1: p. 12. App. Figs. 2-3: pp. 13-14. App. Figs. 4-6: p. 15. App. Figs. 7-9 (public tables): pp. 16-17. App. Fig. 10: p. 18.
