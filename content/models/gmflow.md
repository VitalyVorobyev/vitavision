---
title: "GMFlow"
date: 2027-01-01
summary: "Dense optical flow as global matching: a softmax over all positions of the second frame gives the expected match of every Transformer-enhanced feature, self-attention propagates flow to unmatched pixels, and one refinement at 1/4 resolution adds a residual."
tags: ["deep-learning", "optical-flow", "dense-prediction"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: hybrid
params: "4.7M (Table 3)"
prerequisites: [optical-flow, attention-mechanism, transformer]
failureModes: []
sources:
  primary: xu2022-gmflow
  references:
    - teed2020-raft
    - liu2021-swin
  notes: |
    §3.1 Eqs. 1-4 global softmax matching. §3.2 Eq. 5 Transformer and
    shifted windows. §3.3 Eqs. 6-7 flow propagation. §3.4 and App. D
    refinement. §3.5 Eq. 8 loss, gamma = 0.9. §4 training. Table 2
    ablations, Table 3 refinements and run time, Table 4 KITTI train,
    Tables 5-6 test servers, Table A parameters, App. B memory.
    Statements on the official code refer to the pinned commit.
implementations:
  - role: official
    repo: https://github.com/haofeixu/gmflow
    commit: b5123431164d01ec14526a1c3d22218aecb62024
    framework: pytorch
    license: Apache-2.0
---

# Motivation

GMFlow takes two consecutive video frames and returns a dense [optical flow](/atlas/optical-flow) field for the first one. It treats flow as global matching of learned features: each feature of frame 1 is compared with every feature of frame 2, and the match is the expected coordinate under a softmax. [RAFT](/atlas/raft) instead looks up correlations around the current estimate and regresses an update at every iteration. The authors argue that regression from a cost volume ties the search range to the size of the volume, and that the run time of iterative refinement grows linearly with the number of refinements. GMFlow matches over the whole frame in one pass and optionally refines once at higher resolution.

# Architecture

**Family & shape.** Hybrid of a convolutional backbone, a [Transformer](/atlas/transformer), a parameter-free matching layer and a self-attention propagation layer. Input: frames $I_1$, $I_2$. The backbone gives features $F_1, F_2 \in \mathbb R^{H\times W\times D}$ with $D = 128$, where $H\times W$ is the feature map at $1/8$ of the image. Output: the flow of frame 1 at image resolution.

**Blocks.**

| Stage | Resolution | Computation |
|---|---|---|
| Backbone, weights shared between frames | 1/8 | the RAFT encoder with 128 output channels instead of 256 |
| Position encoding | 1/8 | fixed 2-D sine and cosine encoding, as in DETR |
| Feature enhancement | 1/8 | 6 blocks of self-attention, cross-attention and feed-forward network |
| Global matching | 1/8 | correlation of all pairs, softmax, expected coordinate |
| Flow propagation | 1/8 | self-attention over frame-1 features, flow as value |
| Refinement (optional) | 1/4 | warp, local Transformer, local matching, local propagation |
| Upsampling | image | RAFT's learned convex upsampling |

The Transformer uses a single [attention](/atlas/attention-mechanism) head and a feed-forward expansion of 4. It processes both directions symmetrically. In $\mathcal T$ below, the first argument gives the queries and the second the keys and values. $P$ is the position encoding.

$$
\hat F_1 = \mathcal T(F_1 + P,\; F_2 + P),\qquad \hat F_2 = \mathcal T(F_2 + P,\; F_1 + P).
$$

Attention runs in the shifted local windows of [Swin](/atlas/swin), with a fixed number of windows instead of a fixed window size. The map is split into $K\times K$ windows of size $\frac HK\times\frac WK$, shifted by $\left(\frac{H}{2K},\frac{W}{2K}\right)$ in alternation. $K = 2$ at $1/8$ and $K = 8$ at $1/4$. Cross-attention uses the same windows.

:::definition[Global softmax matching]
$G$ is the grid of pixel coordinates of the feature map, and the spatial dimensions are flattened to $HW$ for the products. The correlation $C$ is normalised by a softmax over all positions of frame 2, separately for each position of frame 1. The matched coordinate $\hat G$ is the mean of the grid under this distribution.

$$
C = \frac{\hat F_1 \hat F_2^{T}}{\sqrt D},\qquad \hat G = \mathrm{softmax}(C)\,G,\qquad \hat V = \hat G - G.
$$
:::

The flow is forward: position $p$ of frame 1 goes to $p + \hat V(p)$ in frame 2, in feature cells. The layer has no learned weights and gives sub-pixel values. The backward flow comes from the same matrix as $\mathrm{softmax}(C^{T})\,G - G$. The softmax is applied again after the transpose, because the rows of the transposed forward distribution do not sum to 1.

:::definition[Flow propagation]
Flow of matched pixels spreads to pixels with similar frame-1 features. The formula omits the learned query and key projections of the layer. The value is the flow itself.

$$
\tilde V = \mathrm{softmax}\!\left(\frac{\hat F_1 \hat F_1^{T}}{\sqrt D}\right)\hat V.
$$
:::

The projections add 0.03M parameters. In the official code they are two $128\times128$ linear layers with bias. Attention here is global at $1/8$ and $3\times3$ local at $1/4$.

The following NumPy sketch covers matching, backward flow and propagation.

```python
import numpy as np

def softmax(c):                           # over the last axis
    e = np.exp(c - c.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)

def grid(H, W):                           # (H*W, 2), columns (x, y), row-major
    y, x = np.mgrid[0:H, 0:W]
    return np.stack([x.ravel(), y.ravel()], axis=1).astype(float)

def global_flow(f1, f2):                  # f1, f2: (H, W, D); flow in feature cells
    H, W, D = f1.shape
    a, b = f1.reshape(H * W, D), f2.reshape(H * W, D)
    c = a @ b.T / np.sqrt(D)              # (HW, HW)
    G = grid(H, W)
    fwd = softmax(c) @ G - G              # frame 1 to frame 2
    bwd = softmax(c.T) @ G - G            # transpose first, then softmax again
    return fwd.reshape(H, W, 2), bwd.reshape(H, W, 2)

def propagate(f1, flow):                  # query and key projections left out
    H, W, D = f1.shape
    a = f1.reshape(H * W, D)
    m = softmax(a @ a.T / np.sqrt(D))
    return (m @ flow.reshape(H * W, 2)).reshape(H, W, 2)
```

Three properties follow from the formulas.

- $p + \hat V(p)$ always lies inside frame 2, so the matching step alone cannot follow a point that leaves the image. $p + \tilde V(p)$ can lie outside, because propagation averages flow vectors and not coordinates.
- A distribution with two separated peaks, for example on repeated texture, gives a position between them.
- The propagation weights contain no test for unmatched pixels. Their wrong flows enter the average with the rest.

The refinement stage upsamples the flow to $1/4$, warps the frame-2 features with it and estimates a residual with the same Transformer and propagation weights. Matching is restricted to a $9\times9$ window. This bounds the matched residual to 4 cells, or 16 image pixels, per component before propagation. The $1/4$ and $1/8$ features come from a shared convolution applied with strides 1 and 2, as in TridentNet.

The paper leaves several details open. The official code makes these choices:

- Flow channels are $(x, y)$. Upsampling from $1/8$ to $1/4$ is bilinear and doubles the flow.
- The warp samples bilinearly with zeros outside the image. In the $9\times9$ matching, cells outside the image are masked before the softmax.
- The current flow is detached before the warp and before propagation.
- The position encoding is added per window, not once over the whole map.
- The feed-forward network takes source and message concatenated, with widths 256, 1024 and 128.

**Training.** Supervision is ground-truth flow on every prediction, intermediate and final.

:::definition[Sequence loss]
$V_i$ is the $i$-th of $N$ predictions and $V_{gt}$ the ground truth. RAFT uses $\gamma = 0.8$.

$$
L = \sum_{i=1}^{N} \gamma^{N-i}\,\lVert V_i - V_{gt}\rVert_1,\qquad \gamma = 0.9.
$$
:::

The optimiser is AdamW. Training runs 100,000 iterations on FlyingChairs (batch 16, learning rate $4\cdot10^{-4}$) and 800,000 on FlyingThings3D (batch 8, $2\cdot10^{-4}$); ablations stop at 200,000 on Things. Augmentation mostly follows RAFT, without occlusion augmentation. The Sintel submission adds 200,000 iterations on a mix of KITTI, HD1K, FlyingThings3D and Sintel training data. The KITTI submission adds 100,000 on the KITTI 2015 training set, starting from the Sintel model. The official code excludes invalid pixels and ground-truth flow of 400 px or more from the loss, and uses weight decay $10^{-4}$, gradient clipping at 1.0 and a one-cycle schedule.

On the Sintel training set, after training on FlyingChairs and FlyingThings3D only, the model with one refinement has an end-point error (EPE) of 1.08 px on the clean pass and 2.48 px on the final pass (Table 3).

**Complexity.** 4.7M parameters (Table 3). The paper reports no FLOPs or memory use. The all-pairs correlation at $1/8$ grows with the square of the pixel count: a $448\times1024$ image gives 7168 positions and about 206 MB in 32-bit floats (derived). The frame-1 pixels are independent, so the matching can be split into parts with an identical result, which saves memory (App. B).

# Implementations

Official PyTorch release under Apache-2.0, with separate checkpoints with and without refinement and no separately stated licence for the weights. The README points to a later successor for flow, stereo and depth, [unimatch](https://github.com/autonomousvision/unimatch), which the paper does not cover.

# Assessment

**Novelty.**

- Replaces convolutional regression from a cost volume by a softmax over all positions and the expected coordinate.
- Enhances the features of both frames jointly with cross-attention before matching.
- Fills unmatched pixels by propagating flow along frame-1 feature similarity, then reuses the same weights for one refinement at $1/4$.
- The choice between GMFlow and RAFT is treated in [When to choose RAFT over GMFlow](/atlas/raft#when-to-choose-raft-over-gmflow).

**Strengths.**

- Global matching handles motion that a local window misses: on the FlyingThings3D validation set (clean), $9\times9$ local matching raises EPE from 6.67 to 19.88 px, without propagation and refinement (Table 2c).
- Propagation lowers the EPE of unmatched pixels from 15.54 to 10.39 px on the Sintel training set (clean), while the matched error goes from 1.06 to 1.10 px, without refinement (Table 2d).
- At $436\times1024$ it runs in 151 ms on a V100 and 66 ms on an A100 with one refinement, and in 57 ms and 26 ms without (Table 3).
- The 1/8 matching yields forward and backward flow from one network pass, which permits a forward-backward occlusion check. The paper shows one example and gives no detection score. The official code marks a pixel as occluded if $\lvert f + b_w\rvert > 0.01(\lvert f\rvert + \lvert b\rvert) + 0.5$, with $f$ and $b$ the forward and backward flow at the same pixel position and $b_w$ the backward flow warped to frame 1. With refinement, the $1/4$ stage still runs for each direction.

**Limitations.**

- Occluded regions are a weakness the authors name (§4.5). F1-all on the KITTI 2015 test server is 9.32 % on all pixels and 3.80 % on non-occluded pixels (Table 6).
- Transfer from synthetic training data to real scenes is weak: on the KITTI 2015 training set the Chairs and Things model has EPE 7.77 px and F1-all 23.40 %, against 5.32 px and 17.46 % for RAFT (Table 4). The authors point to large-scale datasets such as Virtual KITTI and TartanAir.
- The result on the Sintel test server, 1.74 px clean and 2.90 px final with two frames, is higher than the 1.61 px and 2.86 px of RAFT initialised with the previous frame's flow (Table 5).
- The full correlation must fit in memory or be computed in parts.

# References

1. H. Xu, J. Zhang, J. Cai, H. Rezatofighi, D. Tao. *GMFlow: Learning Optical Flow via Global Matching.* CVPR, 2022. [arXiv 2111.13680](https://arxiv.org/pdf/2111.13680)
2. Z. Teed, J. Deng. *RAFT: Recurrent All-Pairs Field Transforms for Optical Flow.* ECCV, 2020. [arXiv 2003.12039](https://arxiv.org/pdf/2003.12039)
3. Z. Liu, Y. Lin, Y. Cao, H. Hu, Y. Wei, Z. Zhang, S. Lin, B. Guo. *Swin Transformer: Hierarchical Vision Transformer using Shifted Windows.* ICCV, 2021. [arXiv 2103.14030](https://arxiv.org/pdf/2103.14030)
