---
paper_id: xu2022-gmflow
title: "GMFlow: Learning Optical Flow via Global Matching"
authors: ["H. Xu", "J. Zhang", "J. Cai", "H. Rezatofighi", "D. Tao"]
year: 2022
url: https://arxiv.org/pdf/2111.13680
created: 2027-01-01
relevant_atlas_pages: [raft, optical-flow, swin, loftr, superglue, transformer, attention-mechanism]
---

Cache edition note: the cached PDF is arXiv:2111.13680v4 (17 Jul 2022), 13 pages: pages 1-8 main text, 9-10 references, 11-13 appendix A-D. The CVPR 2022 proceedings version was not compared. Section, equation, table and page numbers below are those of the cached file. Tables 1-6 are in the main text, Tables A-C and Figs. A-B in the appendix. Bracketed numbers such as [41] are the paper's own reference numbers.

Official code repository, as named in the Abstract: https://github.com/haofeixu/gmflow. The paper gives no commit, tag or licence. Repository state (GitHub API, 2027-01-01): not a fork, not archived, Apache-2.0, head commit b5123431164d01ec14526a1c3d22218aecb62024 on `main`.

# Setting

Dense two-frame optical flow. Input: two consecutive video frames $I_1, I_2$. Output: a per-pixel 2-D displacement field for $I_1$; at inference the field of $I_2$ can also be obtained (§3.1, §4.1). The model is supervised with ground-truth flow (§3.5). The method assumes no camera model or calibration (none appears in §3).

The authors' starting point: methods that regress flow with convolutions from a cost volume need a cost volume of predefined size, because the search space is the channel dimension, and this restricts the search to a local range. RAFT reaches a near-global range by many iterative refinements, whose inference time grows linearly with their number (§1, §2).

## Conventions

- Flow sign: $V = \hat G - G$ (Eq. 4), with $G$ the pixel grid of frame 1 and $\hat G$ the matched coordinates in frame 2. So the flow is forward, from $I_1$ to $I_2$, and a point $p$ of $I_1$ corresponds to $p + V(p)$ in $I_2$ (derived from Eqs. 3-4).
- Warp direction: in the refinement step "the second feature" is warped with the current flow prediction (§3.4). That is, frame-2 features are resampled towards frame 1 (derived: a backward warp with a forward flow).
- Coordinates are written $p_1 = (i,j)$ in $F_1$ and $p_2 = (k,l)$ in $F_2$ (§3.1). Whether the two channels of $G$ and $V$ are ordered (x, y) or (row, column) is not stated.
- Units: $G$ is the grid of the $H \times W$ feature map, so Eq. 4 gives flow in feature-grid cells (derived). The scaling to image pixels on upsampling is not stated.
- In §3 $H, W$ are the feature-map size, not the image size. In §4.1, for the cost volume of RAFT's construction, the paper calls the same letters "image height and width".

# Core idea

Flow is posed as global matching of learned features. A convolutional backbone gives 1/8-resolution features of both frames, a Transformer with self- and cross-attention makes them more discriminative, every feature of frame 1 is correlated with every feature of frame 2, a softmax over all positions of frame 2 turns the correlations into a distribution, and the matched coordinate is the expectation of the pixel grid under that distribution. A second self-attention over frame-1 features spreads flow from matched pixels to occluded and out-of-boundary ones. One optional step repeats the same network at 1/4 resolution, in local windows, on warped features, to predict a residual (§3, Figs. 1-2).

# Claimed contributions

*(§1, list of "major contributions", p. 2.)*

- C1: "We completely revamp the dominant flow regression pipeline by reformulating optical flow as a global matching problem, which effectively addresses the long-standing challenge of large displacements."
- C2: "We propose a GMFlow framework to realize the global matching formulation, which consists of three main components: a Transformer for feature enhancement, a correlation and softmax layer for global feature matching, and a self-attention layer for flow propagation."
- C3: "We further propose a refinement step to exploit higher resolution feature, which allows us to reuse the same GMFlow framework for residual flow estimation."
- C4: "GMFlow outperforms 31-refinements RAFT on the challenging Sintel benchmark, while using only one refinement and running faster, suggesting a new paradigm for accurate and efficient flow estimation." The supporting numbers with a refinement count and a time (Table 3) are on the Sintel *training* set after training on Chairs and Things. On the test server GMFlow is also below two-frame RAFT, but not below warm-started RAFT (Table 5).

§1 also says that global matching "is distinct from all previous learning-based optical flow methods" (authors' claim).

# Global matching formulation (§3.1)

Features $F_1, F_2 \in \mathbb{R}^{H\times W\times D}$ from a weight-sharing convolutional network. Correlation of all pairs:

$$C = \frac{F_1 F_2^{T}}{\sqrt D} \in \mathbb{R}^{H\times W\times H\times W} \qquad (1)$$

$$M = \mathrm{softmax}(C) \qquad (2)$$

with the softmax over the last two dimensions, that is over all positions of $F_2$ for each position of $F_1$.

$$\hat G = M G \in \mathbb{R}^{H\times W\times 2} \qquad (3) \qquad\qquad V = \hat G - G \qquad (4)$$

$G \in \mathbb{R}^{H\times W\times 2}$ is the pixel grid. The matrix products imply flattening the spatial dimensions to $HW$ (derived). Taking the arg-max is rejected because it is not differentiable; the softmax expectation permits end-to-end training and gives sub-pixel values (§3.1). The layer has no learned parameters (Table A caption: "parameter-free").

# Feature enhancement (§3.2, Eq. 5)

- A fixed 2-D sine and cosine positional encoding $P$, following DETR, is added to the features. The authors say this makes matching depend on spatial distance as well as feature similarity, which "can help resolve ambiguities".
- Then six stacked blocks of self-attention, cross-attention and feed-forward network (§3.2; block definition in §4.1). In self-attention query, key and value are the same feature; in cross-attention key and value are the same and differ from the query.
- Both directions are processed symmetrically:

$$\hat F_1 = \mathcal{T}(F_1 + P,\; F_2 + P), \qquad \hat F_2 = \mathcal{T}(F_2 + P,\; F_1 + P) \qquad (5)$$

where the first argument of $\mathcal T$ is the query and the second the key and value.
- Shifted local window attention from Swin, with one change: the number of windows is fixed instead of the window size. The $H \times W$ feature is split into $K \times K$ windows of size $\frac HK \times \frac WK$; self- and cross-attention run inside each window; the partition is shifted by $\left(\frac{H}{2K}, \frac{W}{2K}\right)$ "for every two consecutive local windows". $K = 2$ at 1/8 resolution, so a window side is 1/16 of the image side (§3.2, §4.2, App. B).
- Feature dimension 128, feed-forward expansion 4x, a single attention head everywhere, because multiple heads slowed the model "without bringing obvious performance gains" (App. D; no table).

# Flow propagation (§3.3, Eqs. 6-7)

Purpose: the softmax matching assumes that corresponding pixels are visible in both frames, which fails for occluded and out-of-boundary pixels. Citing [15, 19], the authors observe that the flow field and the image share structure, and propagate the predictions of matched pixels to unmatched ones by feature self-similarity:

$$\tilde V = \mathrm{softmax}\!\left(\frac{\hat F_1 \hat F_1^{T}}{\sqrt D}\right)\hat V \qquad (6) \qquad\qquad \hat V = \mathrm{softmax}\!\left(\frac{\hat F_1 \hat F_2^{T}}{\sqrt D}\right)G - G \qquad (7)$$

The self-attention is global at 1/8 resolution and local $3\times3$ at 1/4 resolution; its weights are shared between the two (§3.4, App. D). The layer adds 0.03 M parameters (Table A: 4.20 M to 4.23 M).

## Displacements that leave the image (derived unless cited)

- The paper's only stated device for out-of-boundary pixels is the flow propagation layer (§1, §3.3); their effect is reported inside "unmatched" errors (Table 2d, Fig. A), with no separate out-of-boundary figure.
- Derived: $\hat G$ in Eq. 3 is a convex combination of frame-2 grid coordinates, so the global matching step alone cannot place a match outside frame 2.
- Derived: Eq. 6 averages *flow vectors*, not coordinates, so $p + \tilde V(p)$ can lie outside the image; each component of $\tilde V$ stays within the range of that component of $\hat V$.
- Derived: the weights of Eq. 6 depend on frame-1 features only, so as written nothing excludes the wrong flow of an unmatched pixel from the average.
- Checked numerically (random 128-d features on a 20×28 grid, known shift): for a pixel whose match lies outside frame 2, Eq. 3 returns a point near the centre of the grid, not the border. Trained features may behave differently.
- How the warp of §3.4 samples features outside the image is not stated.

# Refinement at 1/4 resolution (§3.4, App. D)

1. Upsample the 1/8 flow to 1/4 resolution (interpolation method not stated).
2. Warp the frame-2 feature with this flow. The remaining task is residual flow.
3. Run the same framework locally: Transformer with $8 \times 8$ windows (each window side 1/32 of the image side), softmax matching in a $9\times9$ local window per pixel, then $3\times3$ local self-attention for propagation.

The Transformer and self-attention weights are shared with the 1/8 stage. The 1/4 and 1/8 features share the backbone: as in TridentNet, but with a weight-sharing convolution applied with strides 1 and 2. The authors say this also performs better than a feature pyramid network; no table shows that comparison.

Pyramid summary (derived from §3.4): no image pyramid; two feature resolutions, 1/8 and 1/4 (factor 2); one warp, before the 1/4 step; one matching pass per level and no inner iterations. A $9\times9$ window bounds the matched residual to 4 cells at 1/4 resolution, that is 16 image pixels, per component, before propagation.

# Upsampling (§4, "Implementation details")

RAFT's convex upsampling takes the low-resolution flow to the image resolution. The comparison of Table 1 uses bilinear upsampling for both methods (§4.1).

# Loss (§3.5, Eq. 8)

$$L = \sum_{i=1}^{N} \gamma^{N-i} \lVert V_i - V_{gt} \rVert_1, \qquad \gamma = 0.9$$

$N$ is the number of flow predictions, intermediate and final; all are supervised. Which outputs make up the list, the resolution at which each is compared, the reduction over pixels, and any validity mask or large-flow cut-off are not stated.

# Network and training

- PyTorch. Backbone identical to RAFT's, except that the final feature dimension is 128 instead of 256 (§4).
- Optimizer AdamW (§4).
- FlyingChairs: 100K iterations, batch 16, learning rate 4e-4 (§4).
- FlyingThings3D: 200K iterations for the ablations, batch 8, learning rate 2e-4; the best model is trained for 800K iterations (§4). The 800K model is used in the later comparisons (§4.2).
- Sintel submission: from the Things model, a mix of KITTI, HD1K, FlyingThings3D and Sintel training sets, 200K iterations, batch 8, learning rate 2e-4 (§4.4).
- KITTI submission: from the Sintel model, KITTI 2015 training set, 100K iterations, batch 8, learning rate 2e-4 (§4.4).
- Augmentation mostly follows RAFT, without occlusion augmentation ("no obvious improvement"). Random crops: Chairs $384\times512$, Things $384\times768$, Sintel $320\times896$, KITTI $320\times1152$ (App. D).
- Hardware: without refinement, 4 V100 (16 GB); full model, 4 A100 (40 GB). The authors could also reproduce the results on 4 V100 by halving the batch size and doubling the iterations (App. D).

# Backward flow and occlusion (§4.1, "Bidirectional flow prediction"; Fig. 3)

The backward flow is obtained by transposing the global correlation matrix of Eq. 1, without running the network twice. Training predicts one direction only. The bidirectional flow can be used for occlusion detection by a forward-backward consistency check, following UnFlow [30] (Fig. 3 shows one example). Derived: after the transpose, the softmax is over the frame-1 positions for each frame-2 position.

Not stated: consistency thresholds, any quantitative occlusion-detection result, and how the 1/4 refinement is computed for the backward direction.

# Metrics (§4)

- EPE: "the average $\ell_2$ distance between the prediction and ground truth". No angular error is reported.
- F1-all (KITTI): "the percentage of outliers"; the outlier threshold is not stated.
- $s_{0-10}$, $s_{10-40}$, $s_{40+}$: EPE over pixels whose ground-truth flow magnitude is 0-10, 10-40 and above 40 pixels.
- Matched / unmatched: Sintel columns; §4.2 describes unmatched regions as "including occluded and out-of-boundary pixels".

EPE in pixels in every table below. "Chairs+Things" means trained on the FlyingChairs and FlyingThings3D training sets. "Things val" is the FlyingThings3D validation set, clean pass; "Sintel train" is the Sintel training set, a cross-dataset test for Chairs+Things models.

# Results against RAFT

## Table 3: refinement count, accuracy, parameters, time (Chairs+Things)

RAFT is the officially released model. Time on a single V100, with A100 in parentheses, at Sintel resolution $436\times1024$. Each dataset cell is EPE / $s_{0-10}$ / $s_{10-40}$ / $s_{40+}$.

| method | #refine | Things val | Sintel train clean | Sintel train final | param (M) | time V100 (A100), ms |
|---|---|---|---|---|---|---|
| RAFT | 0 | 14.28 / 1.47 / 3.62 / 40.48 | 4.04 / 0.77 / 4.30 / 26.66 | 5.45 / 0.99 / 6.30 / 35.19 | 5.3 | 25 (14) |
| RAFT | 3 | 6.27 / 0.69 / 1.67 / 17.63 | 1.92 / 0.47 / 2.32 / 11.37 | 3.25 / 0.65 / 4.00 / 20.04 | 5.3 | 39 (21) |
| RAFT | 7 | 4.66 / 0.55 / 1.38 / 12.87 | 1.61 / 0.39 / 1.90 / 9.61 | 2.80 / 0.53 / 3.30 / 17.76 | 5.3 | 58 (31) |
| RAFT | 11 | 4.31 / 0.53 / 1.33 / 11.79 | 1.55 / 0.41 / 1.73 / 9.19 | 2.72 / 0.52 / 3.12 / 17.43 | 5.3 | 78 (41) |
| RAFT | 23 | 4.22 / 0.53 / 1.32 / 11.52 | 1.47 / 0.36 / 1.63 / 9.00 | 2.69 / 0.52 / 3.05 / 17.28 | 5.3 | 133 (71) |
| RAFT | 31 | 4.25 / 0.53 / 1.31 / 11.63 | 1.41 / 0.32 / 1.55 / 8.83 | 2.69 / 0.52 / 3.00 / 17.45 | 5.3 | 170 (91) |
| GMFlow | 0 | 3.48 / 0.67 / 1.31 / 8.97 | 1.50 / 0.46 / 1.77 / 8.26 | 2.96 / 0.72 / 3.45 / 17.70 | 4.7 | 57 (26) |
| GMFlow | 1 | 2.80 / 0.53 / 1.01 / 7.31 | 1.08 / 0.30 / 1.25 / 6.26 | 2.48 / 0.51 / 2.81 / 15.67 | 4.7 | 151 (66) |

- Derived: RAFT's "#refine" is the number of GRU iterations minus one. The RAFT paper (teed2020-raft, Table 2) gives Sintel-clean EPE 4.04 for 1 update and 1.61 for 8, the values listed here at 0 and 7. So "31 refinements" is 32 update iterations. GMFlow does not state this.
- Time: GMFlow with one refinement is 151 (66) ms against 170 (91) ms for 31-refinement RAFT. The authors note the A100 speed-up is 2.29x for GMFlow and 1.87x for RAFT and attribute it to GMFlow having less sequential computation (Table 3 caption, §4.3). RAFT with 11 or fewer refinements is faster than GMFlow with one on both GPUs; RAFT with 23 is faster on the V100 only (133 against 151 ms; 71 against 66 ms on the A100) (same table).
- §4.3: without refinement GMFlow beats RAFT-11 on Things and Sintel clean (EPE all). Derived from the same rows: RAFT-11 is lower on Sintel final (2.72 against 2.96, and in all three magnitude ranges), on Sintel-clean $s_{0-10}$ and $s_{10-40}$, and on Things $s_{0-10}$.
- Fig. 4 plots Sintel-train-clean EPE against refinement count for both (GMFlow at 0 and 1). Read from the plot: RAFT at 1 refinement is about 2.6.

## Table 5: Sintel test server

The caption does not name the metric (EPE, §4). † = uses the previous frame's flow as initialization; the other methods use two frames only. Cells are all / matched / unmatched.

| method | clean | final |
|---|---|---|
| FlowNet2 | 4.16 / 1.56 / 25.40 | 5.74 / 2.75 / 30.11 |
| PWC-Net+ | 3.45 / 1.41 / 20.12 | 4.60 / 2.25 / 23.70 |
| HD3 | 4.79 / 1.62 / 30.63 | 4.67 / 2.17 / 24.99 |
| VCN | 2.81 / 1.11 / 16.68 | 4.40 / 2.22 / 22.24 |
| DICL | 2.63 / 0.97 / 16.24 | 3.60 / 1.66 / 19.44 |
| RAFT | 1.94 / - / - | 3.18 / - / - |
| GMFlow | 1.74 / 0.65 / 10.56 | 2.90 / 1.32 / 15.80 |
| RAFT† | 1.61 / 0.62 / 9.65 | 2.86 / 1.41 / 14.68 |
| GMA† | 1.39 / 0.58 / 7.96 | 2.47 / 1.24 / 12.50 |

The authors claim the best performance among the competitive methods that use two frames at inference, and "comparable performance in matched regions" to warm-started RAFT (§4.4). RAFT† and GMA† are lower than GMFlow on "all" and "unmatched" in both passes; on "matched", GMFlow is below RAFT† in the final pass (1.32 against 1.41) and above it in the clean pass (0.65 against 0.62). The two-frame RAFT numbers, 1.94 and 3.18, are those of the RAFT paper (teed2020-raft, Table 1), which evaluates Sintel after 32 updates, that is 31 refinements. The table has no split by motion magnitude, and the refinement count of the GMFlow submission is not stated.

## Table 4: KITTI 2015 training set, cross-dataset (VK = Virtual KITTI 2 added to training)

| training data | method | EPE | F1-all | $s_{0-10}$ | $s_{10-40}$ | $s_{40+}$ |
|---|---|---|---|---|---|---|
| C+T | RAFT | 5.32 | 17.46 | 0.67 | 1.58 | 13.68 |
| C+T | GMFlow | 7.77 | 23.40 | 0.74 | 2.19 | 20.34 |
| C+T+VK | RAFT | 2.45 | 7.90 | 0.43 | 1.18 | 5.70 |
| C+T+VK | GMFlow | 2.85 | 10.77 | 0.49 | 1.16 | 6.87 |

GMFlow does not outperform RAFT here; the one lower cell is $s_{10-40}$ with VK (1.16 against 1.18). The authors attribute this mainly to the gap between synthetic training and real test data, and to convolutions having inductive biases that need less data than Transformers; adding VK narrows the gap (§4.3). RAFT iteration count and the VK training schedule are not stated.

## Table 6: KITTI 2015 test server, F1-all (%)

| pixels | FlowNet2 | PWC-Net+ | RAFT | GMFlow |
|---|---|---|---|---|
| All | 11.48 | 7.72 | 5.10 | 9.32 |
| Noc (non-occluded) | 6.94 | 4.91 | 3.07 | 3.80 |

The authors call GMFlow slightly inferior to RAFT on Noc and say the larger gap on All indicates that the deficit is largely in occluded regions (§4.4). Derived from the table: on All, GMFlow is also above PWC-Net+.

# Ablations

All of Table 2 is trained on Chairs+Things.

## Table 1: Transformer + softmax against cost volume + convolutions

Baseline: RAFT's cost volume (4 local volumes at 4 scales, each $H\times W\times(2R+1)^2$, $R = 4$), a stack of residual blocks and a $3\times3$ convolution with 2 output channels. Both sides use bilinear upsampling. Cells are EPE / $s_{0-10}$ / $s_{10-40}$ / $s_{40+}$.

| method | blocks | Things val | Sintel train clean | Sintel train final | param (M) |
|---|---|---|---|---|---|
| cost volume + conv | 0 | 18.83 / 3.42 / 6.49 / 49.65 | 6.45 / 1.75 / 7.17 / 38.19 | 7.75 / 2.10 / 8.88 / 45.29 | 1.8 |
| cost volume + conv | 4 | 10.99 / 1.70 / 3.41 / 29.78 | 3.32 / 0.73 / 3.84 / 20.58 | 4.93 / 0.99 / 5.71 / 31.16 | 4.6 |
| cost volume + conv | 8 | 9.59 / 1.44 / 2.96 / 26.04 | 2.89 / 0.65 / 3.36 / 17.75 | 4.32 / 0.88 / 4.95 / 27.33 | 8.0 |
| cost volume + conv | 12 | 9.04 / 1.37 / 2.84 / 24.46 | 2.78 / 0.65 / 3.32 / 16.69 | 4.07 / 0.84 / 4.76 / 25.44 | 11.5 |
| cost volume + conv | 18 | 8.67 / 1.33 / 2.74 / 23.43 | 2.61 / 0.59 / 3.07 / 15.91 | 3.94 / 0.82 / 4.62 / 24.58 | 15.7 |
| Transformer + softmax | 0 | 22.93 / 8.57 / 11.13 / 52.07 | 8.44 / 2.71 / 11.60 / 42.10 | 10.28 / 3.11 / 13.83 / 53.34 | 1.0 |
| Transformer + softmax | 1 | 11.45 / 2.98 / 4.68 / 28.35 | 4.12 / 1.27 / 5.08 / 22.25 | 6.11 / 1.70 / 7.89 / 33.52 | 1.6 |
| Transformer + softmax | 2 | 8.59 / 1.80 / 3.28 / 21.99 | 3.09 / 0.90 / 3.66 / 17.37 | 4.54 / 1.24 / 5.44 / 26.00 | 2.1 |
| Transformer + softmax | 4 | 7.19 / 1.40 / 2.62 / 18.66 | 2.43 / 0.67 / 2.73 / 14.23 | 3.78 / 1.01 / 4.27 / 22.37 | 3.1 |
| Transformer + softmax | 6 | 6.67 / 1.26 / 2.40 / 17.37 | 2.28 / 0.58 / 2.49 / 13.89 | 3.44 / 0.80 / 3.97 / 21.02 | 4.2 |

Derived: Tables 2a-2c share the 6-block numbers (6.67; 4.2 M) and Table 2a "full" equals "GMFlow (w/o prop.)" of Table A, so Tables 1 and 2a-2c are without flow propagation and with bilinear upsampling. The paper does not say this for Table 2.

## Table 2a: Transformer components (EPE)

| setup | Things val | Sintel clean | Sintel final | param (M) |
|---|---|---|---|---|
| full | 6.67 | 2.28 | 3.44 | 4.2 |
| w/o cross-attention | 10.84 | 4.48 | 6.32 | 3.8 |
| w/o position encoding | 8.38 | 2.85 | 4.28 | 4.2 |
| w/o FFN | 8.71 | 3.10 | 4.43 | 1.8 |
| w/o self-attention | 7.04 | 2.49 | 3.69 | 3.8 |

## Table 2b: number of window splits (Things val)

| splits | EPE | $s_{0-10}$ | $s_{10-40}$ | $s_{40+}$ | time (ms) |
|---|---|---|---|---|---|
| 1×1 | 6.34 | 1.26 | 2.37 | 16.36 | 105 |
| 2×2 | 6.67 | 1.26 | 2.40 | 17.37 | 53 |
| 4×4 | 7.32 | 1.29 | 2.58 | 19.26 | 35 |

## Table 2c: global against local matching (Things val)

| matching space | EPE | $s_{0-10}$ | $s_{10-40}$ | $s_{40+}$ | time (ms) |
|---|---|---|---|---|---|
| global | 6.67 | 1.26 | 2.40 | 17.37 | 52.6 |
| local 3×3 | 31.78 | 1.19 | 12.40 | 85.39 | 51.2 |
| local 5×5 | 26.51 | 0.89 | 6.67 | 76.76 | 51.5 |
| local 9×9 | 19.88 | 1.01 | 2.44 | 61.06 | 52.9 |

Local matching is lower than global on $s_{0-10}$ in all three sizes (same table). Hardware and resolution of the times in 2b and 2c are not stated.

## Table 2d: flow propagation (Sintel train; all / matched / unmatched)

| propagation | clean | final |
|---|---|---|
| without | 2.28 / 1.06 / 15.54 | 3.44 / 1.95 / 19.50 |
| with | 1.89 / 1.10 / 10.39 | 3.13 / 1.98 / 15.52 |

Unmatched error falls; matched error rises slightly in both passes (derived from the rows).

## Table 2e: refinement and weight sharing (200K, EPE)

| setup | share Transformer | share features | Things val | Sintel clean | Sintel final | param (M) |
|---|---|---|---|---|---|---|
| w/o refine | - | - | 3.98 | 1.65 | 2.94 | 4.7 |
| w/ refine | no | no | 3.41 | 1.28 | 2.75 | 8.0 |
| w/ refine | yes | no | 3.21 | 1.27 | 2.60 | 4.9 |
| w/ refine | no | yes | 3.26 | 1.21 | 2.70 | 7.9 |
| w/ refine | yes | yes | 3.24 | 1.20 | 2.59 | 4.7 |

The 200K setting is stated in §4.2 ("Our ablations thus far are based on 200K-iterations fine-tuning on Things dataset"), and the 200K row of Table 2f equals the last row here. Without feature sharing the Things error is slightly lower (3.21 against 3.24). The 4.7 M of "w/o refine" against 4.23 M with bilinear upsampling presumably is the convex-upsampling head (derived; not stated). Tables 2e, 2f and 3 report the framework with flow propagation (derived: §3.4 and App. D include it at both resolutions; the captions do not say it).

## Table 2f: training length on Things (full model with refinement)

| iterations | Things val | Sintel clean | Sintel final | KITTI EPE | KITTI F1-all |
|---|---|---|---|---|---|
| 200K | 3.24 | 1.20 | 2.59 | 9.32 | 26.95 |
| 400K | 3.01 | 1.16 | 2.51 | 8.96 | 26.18 |
| 600K | 2.93 | 1.13 | 2.42 | 8.34 | 24.77 |
| 800K | 2.80 | 1.08 | 2.48 | 7.77 | 23.40 |

Sintel final is lowest at 600K, not at 800K; the other columns fall throughout (same table).

## Table A: variants (Sintel train; all / matched / unmatched)

| feature enhancement | flow prediction | convs | clean | final | param (M) |
|---|---|---|---|---|---|
| none | cost + conv | 14 | 3.32 / 1.56 / 22.34 | 4.93 / 2.82 / 27.73 | 4.64 |
| Transformer | cost + conv | 2 | 3.41 / 2.40 / 14.32 | 4.57 / 3.27 / 18.67 | 4.95 |
| Transformer | cost + conv | 14 | 2.04 / 1.09 / 12.34 | 3.37 / 2.03 / 17.80 | 7.79 |
| conv | softmax | 14 | 6.36 / 3.22 / 40.30 | 8.00 / 4.80 / 42.58 | 5.12 |
| Transformer | softmax (no prop.) | 0 | 2.28 / 1.06 / 15.54 | 3.44 / 1.95 / 19.50 | 4.20 |
| Transformer | softmax (prop.) | 0 | 1.89 / 1.10 / 10.39 | 3.13 / 1.98 / 15.52 | 4.23 |

The authors' point: a cost-volume regressor with Transformer features needs a deep convolutional head (14 layers) to catch up, and replacing the Transformer by convolutions before the softmax degrades strongly (caption).

## Table C: self-attention range in flow propagation (Sintel train final)

| self-attention | EPE | $s_{0-10}$ | $s_{10-40}$ | $s_{40+}$ |
|---|---|---|---|---|
| global | 3.13 | 0.80 | 3.87 | 18.04 |
| local 3×3 | 3.31 | 0.79 | 3.75 | 20.22 |
| local 5×5 | 3.21 | 0.75 | 3.66 | 19.69 |

Local attention saves memory at some cost in large motion (App. B); it can be implemented with PyTorch's `unfold`.

# Complexity and memory (App. B)

The global correlation is $H\times W\times H\times W$ at 1/8 resolution. The frame-1 pixels are independent, so the matching can be computed sequentially over $K\times K$ parts, each of size $\frac HK \times \frac WK \times H \times W$, to save memory. Table B, input $448\times1024$, features downsampled 8x:

| splits | 1×1 | 2×2 | 4×4 | 8×8 |
|---|---|---|---|---|
| time (ms) | 52.57 | 52.64 | 52.90 | 59.45 |

The hardware for Table B is not stated. Derived: at $448\times1024$ the feature map is $56\times128 = 7168$ positions and the full correlation has about $5.1\times10^7$ entries, about 206 MB in 32-bit floats.

# Assumptions

1. Two frames whose corresponding pixels have similar learned features (§3.1). Soft.
2. Corresponding pixels are visible in both frames, for the matching step; occluded and out-of-boundary pixels violate it and rely on propagation (§3.3). Soft: propagation reduces but does not remove the error (Table 2d).
3. Flow of unmatched pixels is predictable from matched pixels with similar frame-1 features (§3.3). Soft.
4. Labelled training data close enough to the test domain (§4.3, §4.5). Soft.

# Failure regime

- Occluded regions: the first weakness the authors name, visible in the KITTI test results (§4.5, Table 6). The "Broader impact" paragraph (§5) says results may be unreliable there and asks for care, especially in safety-critical use such as self-driving cars.
- Large gap between training and test data, for example synthetic Things to real KITTI: the authors say the framework "may not generalize very well" and point to larger datasets (Virtual KITTI, VIPER, REFRESH, AutoFlow, TartanAir) (§4.5).
- Without cross-attention, or with local instead of global matching, error rises strongly (Tables 2a, 2c); these are ablations of this model, not general rules.

# Numerical sensitivity

- The correlation is divided by $\sqrt D$ "to avoid large values after the dot-product operation" (Eq. 1). No temperature or other scale is mentioned.
- Derived: Eq. 3 returns the mean of the whole distribution. If the distribution has two separated peaks, for example on repeated texture, the result lies between them. The paper does not discuss this and applies no peak-local window at the 1/8 global step.
- Precision (32-bit or mixed) for training and timing is not stated.

# Applicability

- Use when: two-frame dense flow with large displacements on a GPU where the global $HW\times HW$ correlation fits, or can be split (App. B).
- Don't use when: accuracy in occluded regions matters most, or only synthetic training data is available for a real target domain (§4.5).
- Compared against: RAFT (Tables 3-6); FlowNet2, PWC-Net+, HD3, VCN, DICL, GMA (Table 5).

# Stated relations

*(Proposals only; none is confirmed, so no `Relations:` line is recorded below.)*

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| raft | "we completely revamp the dominant flow regression pipeline by reformulating optical flow as a global matching problem" (Abstract); "GMFlow outperforms 31-refinements RAFT" (§1) | alternative_formulation_of | medium | Same two-frame problem, different formulation; both are used. `compared_with` is the other candidate. The paper also reuses RAFT's backbone, convex upsampling, loss weighting and augmentation (§3.5, §4, App. D). The outperformance holds on Sintel train (Table 3) and, against two-frame RAFT, on the test server; warm-started RAFT is lower there (Table 5). |
| swin | "we adopt the shifted local window attention strategy from Swin Transformer [26]. However, unlike Swin that uses fixed window size, we split the feature to fixed number of local windows" (§3.2) | feeds_into (swin to gmflow) | medium | A named internal component. Authored on the swin page. |
| loftr | "Inspired by sparse matching, we propose ... " (§1); "our pipeline shares the conceptual major components (i.e., Transfromer and the softmax matching layer) with sparse matching [36, 40], our motivation is originated from the development of optical flow methods" (§1) | feeds_into (loftr to gmflow) | low | The authors both name the inspiration and separate their motivation from it. LoFTR and SuperGlue "are mainly designed for sparse matching problems, and it is non-trivial to directly adopt them to dense correspondence tasks" (§2). |
| superglue | "SuperGlue [36] pioneered the use of Transformer for sparse feature matching" (§2) | none | medium | Sparse matching; conceptual precedent only. |
| sun2018-pwc-net | coarse-to-fine PWC-Net and iterative RAFT both regress flow "from a local cost volume with convolutions" and are "hard to handle large displacements" (§2) | none (no page) | high | Would be the same alternative-formulation relation if a PWC-Net page exists. |
| brox2004-warping | cited [3] for the coarse-to-fine strategy, which tends to "miss fast-moving small objects [34] if the resolution is too coarse" (§2) | none | high | Background only. Also cited among works on large displacements. [2] of the same list is a different paper (Brox, Bregler and Malik). |
| DICL [44], GLU-Net [42] (not registered) | "Two exceptions to these local regression approaches": DICL does local matching with convolutions, GLU-Net regresses flow from global correlation with convolutions, which ties it to a fixed image resolution (§2) | none (no id) | high | |
| STTR [24], COTR [20], Perceiver IO [18] (not registered) | STTR: Transformer stereo with optimal-transport matching, no prediction for occluded pixels; COTR: queries points one by one, slow for dense use; Perceiver IO: regresses flow with self-attention (§2) | none (no id) | high | |

Horn-Schunck and Lucas-Kanade are not mentioned by the paper: no edge from this source.

# Connections

- Builds on: teed2020-raft (backbone, convex upsampling, loss weighting, augmentation); liu2021-swin (shifted windows); carion2020-detr (positional encoding); vaswani2017-attention (attention, feed-forward network); TridentNet [23] (weight-sharing multi-scale convolution, not registered).
- Motivated by: sarlin2020-superglue, sun2021-loftr (§1).
- Enables: not stated.
- Refutes / supersedes: none claimed.

# Suspected misprints and contradictions

1. "31-refinements RAFT on the challenging Sintel benchmark" (Abstract, §1): not a contradiction, but the scope is not given. Table 3 shows it on the Sintel training set with Chairs+Things models. On the test set (Table 5) it holds against two-frame RAFT (1.74 against 1.94, 2.90 against 3.18) and not against warm-started RAFT† (1.61, 2.86).
2. §4.1: "our method with 2 Transformer blocks can already outperform 8 convolution blocks, especially for large motion". Table 1 supports this for Things EPE and for $s_{40+}$, but not for Sintel EPE: 3.09 against 2.89 (clean), 4.54 against 4.32 (final).
3. App. A: the method "is consistently better and has less parameters than other variants". In Table A the 7.79 M variant (Transformer, cost + conv, 14 convs) is better than GMFlow without propagation on all clean and final (2.04 against 2.28, 3.37 against 3.44), and also on unmatched (12.34 against 15.54, 17.80 against 19.50). With propagation, GMFlow is lower than that variant on all and unmatched; on matched it is 1.10 against 1.09 (clean) and 1.98 against 2.03 (final). The parameter half of the claim holds in every row.
4. Table 1 "4 blocks" of cost volume + conv (3.32 / 4.93, 4.6 M) equals the Table A row with "#convs 14" (3.32 / 4.93, 4.64 M). How blocks map to convolutions is not explained; presumably the same model counted two ways, with 2 convolutions for 0 blocks and 3 more per block (derived: the regressor costs about 0.8 M with 2 convolutions or 0 blocks, and about 3.6 M with 14 convolutions or 4 blocks, in both tables).
5. Eq. 6 shows no learned weights, while §3.3 calls it a "self-attention layer" and Table A attributes 0.03 M parameters to it. So there are learned weights that Eq. 6 omits (derived: 0.03 M is about two 128×128 linear layers with bias, 33,024; the official code has a query and a key projection of this size and uses the flow itself as the value).
6. §3.2: the shift is applied "for every two consecutive local windows"; in Swin the shift alternates between consecutive attention layers, so "layers" or "blocks" is presumably meant.
7. Table 5 caption reads "Sintel test test". §1 reads "Transfromer".
8. Table 4, RAFT C+T: EPE 5.32, F1-all 17.46. The RAFT paper's Table 1 gives 5.04 and 17.4 (teed2020-raft). This paper states for Table 3, not for Table 4, that it uses RAFT's released model; the released checkpoint would explain the difference (inference).
9. App. D: the feature dimension is 128 and the feed-forward network "expands the dimension by 4×". Table 2a attributes 2.4 M to the six feed-forward networks (4.2 M to 1.8 M), 0.4 M each, but 128 to 512 to 128 has only 0.13 M. Derived: a 256-d input (two concatenated 128-d features), 1024 hidden units and a 128-d output give 0.39 M; the official code is built this way.

# Not stated

- Flow channel order, the factor that scales flow on upsampling, the 1/8-to-1/4 upsampling method, out-of-image sampling in the warp.
- Inside the Transformer block: normalization layers, residual connections, where the feed-forward input comes from, whether the position encoding is added once or per layer and per window, and its frequencies; position encoding in the refinement step.
- Which predictions enter Eq. 8 and at which resolution; loss reduction; validity mask; maximum-flow cut-off.
- Learning-rate schedule, weight decay, gradient clipping, random seeds.
- Definition of the F1 outlier; size of the Things validation split.
- Hardware and resolution for the times of Tables 2b and 2c; hardware for Table B; memory use of the full model.
- Explicitly, whether Table 3's "0 refinement" GMFlow is a separately trained model or the full model stopped at 1/8. App. D names separate training hardware for "our framework without refinement" and the full framework, which points to separate training.
- Forward-backward thresholds and any occlusion-detection score.
- RAFT iteration count in Tables 4 and 6 (the RAFT paper evaluates KITTI after 24 updates).

# Atlas update plan

No GMFlow page exists. The paper warrants a model page: a distinct architecture (global softmax matching, propagation, one shared-weight refinement) described on no current page.

## NEW: gmflow
Type: model
Category: optical flow (same family as `raft`)
Primary source: this paper
- Motivation: a regression cost volume limits the search range; iterative refinement costs time linearly (§1). State it as the authors' argument.
- Architecture: backbone at 1/8 (128-d), position encoding, six self / cross / FFN blocks with 2×2 shifted windows (Eq. 5); global softmax matching (Eqs. 1-4); propagation (Eqs. 6-7); 1/4 refinement with shared weights; RAFT convex upsampling.
- Training: Eq. 8 with $\gamma = 0.9$; schedules of "Network and training".
- Implementations: official https://github.com/haofeixu/gmflow (Apache-2.0, commit above).
- Assessment: Table 3 (say "Sintel train, Chairs+Things"), Table 5 (test server: below two-frame RAFT, above warm-started RAFT), Table 6 (occlusion weakness), times with hardware and resolution. Bidirectional flow from the transposed correlation.
- References: this paper; teed2020-raft.

## UPDATE: raft
Section: Assessment
- RAFT is the older paper, so a "When to choose RAFT over GMFlow" section, if a peer relation is confirmed, is hosted there; teed2020-raft and this note both exist. Grounds from this paper: time against accuracy by refinement count (Table 3), KITTI and occlusion (Tables 4, 6), Sintel test (Table 5).

## UPDATE: optical-flow
Section: Where it appears
- Add global matching as a third route among learned methods, beside coarse-to-fine and iterative regression: correlate all pairs, softmax, expected coordinate (Eqs. 1-4); no local search range at the matching step.
- Note that the softmax expectation stays inside frame 2, so pixels that leave the image need a second mechanism (derived from Eq. 3; the authors' remedy is Eq. 6).

## UPDATE: attention-mechanism
Section: Where it appears
- Optional: softmax attention with pixel coordinates as values is the matching layer (Eqs. 1-3), and with flow vectors as values the propagation layer (Eq. 6) (derived reading of the equations).

# Provenance

- Abstract, p. 1: claims, code URL.
- §1, pp. 1-2: motivation, relation to sparse matching, contribution list.
- §2, pp. 2-3: positioning statements.
- §3.1, p. 3, Eqs. 1-4: matching. §3.2, p. 4, Eq. 5: Transformer, windows. §3.3, p. 4, Eqs. 6-7: propagation. §3.4, p. 4: refinement. §3.5, p. 5, Eq. 8: loss.
- §4, p. 5: datasets, metrics, training. Table 1, p. 5. §4.1, pp. 5-6: baseline, bidirectional flow. Table 2, p. 6. Table 3, Fig. 4, Table 4, p. 7. Fig. 5, Tables 5-6, p. 8. §4.4, p. 8: submission training. §4.5 and §5, p. 8: limitations.
- App. A (Table A, p. 12), App. B (p. 11, Tables B and C), App. C (Figs. A-B, pp. 12-13), App. D (p. 11): architecture constants and training details.
- Comparisons with the RAFT paper's own numbers: docs/research/notes/teed2020-raft.md and docs/papers/.cache/teed2020-raft.txt (Tables 1 and 2 of that paper).
