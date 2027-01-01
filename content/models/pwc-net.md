---
title: "PWC-Net"
date: 2027-01-01
summary: "Dense optical flow from two frames, coarse to fine: at each level of a learned feature pyramid, second-frame features are warped by the coarser flow, compared with first-frame features in a partial cost volume, and decoded by a small CNN."
tags: ["deep-learning", "optical-flow", "dense-prediction"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
params: "8.75M (Table 7)"
prerequisites: [optical-flow, convolutional-neural-network, image-pyramid]
failureModes: []
relations:
  - type: learned_alternative_of
    target: brox-warping-flow
    confidence: medium
    caution: "Keeps the coarse-to-fine warping scheme on learned features; CNN layers replace energy minimisation. Brox et al. is not evaluated."
  - type: compared_with
    target: raft
    confidence: medium
    caution: "RAFT has lower error in every shared row. Its paper times PWC-Net+ at 0.04 s, RAFT at 0.10 s and the small RAFT-S at 0.05 s on one GPU, with 10 RAFT updates."
sources:
  primary: sun2018-pwc-net
  references:
    - teed2020-raft
    - dosovitskiy2015-flownet
  notes: |
    §3 Eq. 1 warping, Eq. 2 cost volume, estimator, context network,
    Eqs. 3-4 losses. §4 weights, flow scaling, schedules. Tables 1, 3, 4
    benchmarks, Table 5 ablations, Table 7 size and time, App. Figs. 4-6.
    Comparison: RAFT paper Tables 1, 2, 4, Fig. 5, §3.2, §4.3. Statements on the
    official code refer to the pinned commit.
implementations:
  - role: official
    repo: https://github.com/NVlabs/PWC-Net
    commit: 07df6eb8b22b83f4a62d18231ae4ecf9cbecce05
    framework: caffe
    license: CC-BY-NC-SA-4.0
---

# Motivation

PWC-Net takes two frames and returns a dense [optical flow](/atlas/optical-flow) field for the first one. It builds three steps of classical coarse-to-fine estimation into a [convolutional network](/atlas/convolutional-neural-network): a pyramid, warping and a cost volume. The [pyramid](/atlas/image-pyramid) consists of learned features. At each level, the features of frame 2 are warped by the flow of the coarser level and compared with those of frame 1 over a small search range. Warping and cost volume have no learnable parameters. [FlowNet](/atlas/flownet), in contrast, regresses flow with an encoder-decoder that does not warp.

# Architecture

**Family & shape.** Convolutional network. Input: frames $I_1$, $I_2$. Output: the flow of frame 1, estimated at $1/4$ resolution and upsampled bilinearly to full resolution. Level $0$ of the pyramid is the image; level $l$ has stride $2^l$, up to level $6$.

**Blocks.**

| Stage | Levels | Computation |
|---|---|---|
| Feature pyramid, shared between frames | 1 to 6 | two $3\times3$ convolutions per level, the first with stride 2 |
| Warping | 5 to 2 | bilinear sampling of frame-2 features at the upsampled flow |
| Cost volume | 6 to 2 | correlation within a range of $d = 4$ cells |
| Flow estimator, own weights per level | 6 to 2 | $3\times3$ convolutions with 128, 128, 96, 64, 32 channels and a 2-channel output |
| Context network | 2 | seven dilated $3\times3$ convolutions |
| Upsampling | 2 to 0 | bilinear |

The feature levels 1 to 6 have 16, 32, 64, 96, 128 and 196 channels. Convolutions are followed by a leaky ReLU, except the flow outputs.

:::definition[Feature warping]
$\mathbf c_1^l$ and $\mathbf c_2^l$ are the features of the two frames at level $l$, and $\mathbf x$ is a pixel of that level. $\mathrm{up}_2$ upsamples the coarser flow by 2. It is zero at the top level.

$$
\mathbf c_w^l(\mathbf x) = \mathbf c_2^l\big(\mathbf x + \mathrm{up}_2(\mathbf w^{l+1})(\mathbf x)\big).
$$
:::

The flow lives on the grid of frame 1 and points into frame 2. The warp therefore samples frame 2 backward along the forward flow.

:::definition[Partial cost volume]
$N$ is the length of a feature vector. Only offsets with $\lVert\mathbf x_1-\mathbf x_2\rVert_\infty \le d$, $d = 4$, are computed, which gives $(2d+1)^2 = 81$ channels at every level.

$$
\mathrm{cv}^l(\mathbf x_1,\mathbf x_2) = \frac1N\,\mathbf c_1^l(\mathbf x_1)^{\mathsf T}\,\mathbf c_w^l(\mathbf x_2).
$$
:::

The estimator reads the cost volume, the frame-1 features and the upsampled flow, and returns $\mathbf w^l$. The top level has no upsampled flow. With DenseNet connections, each layer takes the input and the output of the layer before it. PWC-Net-small drops these connections.

The context network reads the level-2 flow and the features of the second-last estimator layer. Its output is added to that flow. The channels are 128, 128, 128, 96, 64, 32, 2 and the dilations 1, 2, 4, 8, 16, 1, 1.

**Flow units.** The ground-truth flow $F$, in image pixels, is divided by 20 and downsampled for supervision. The network value is thus $\mathbf w = F/20$ at every level. One cell of level $l$ spans $2^l$ image pixels, so the sampling offset in cells is $\frac{20}{2^l}\,\mathrm{up}_2(\mathbf w^{l+1})$. The warping formula above is written without this factor. The paper gives the factor 5 for level 2. The other factors follow from the units and equal those of the official code.

| Level | 6 | 5 | 4 | 3 | 2 |
|---|---|---|---|---|---|
| Stride, image pixels | 64 | 32 | 16 | 8 | 4 |
| Warp factor | no warp | 0.625 | 1.25 | 2.5 | 5 |
| Cost-volume range, image pixels | ±256 | ±128 | ±64 | ±32 | ±16 |

The ranges of the five levels add up to 496 pixels per flow component (derived).

Warping has no occlusion test. The paper does not discuss the consequence, which follows from the formula. Take the exact flow and a background pixel of frame 1 that is covered in frame 2. It samples the foreground. The foreground then appears twice in $\mathbf c_w^l$, at its first position and over the covered background. The zero-offset cost of such a pixel is that of a mismatch, so its flow has to be filled in by the estimator and the context network.

The following NumPy sketch covers warping and the cost volume. The zero fill outside the map follows the official PyTorch code. The order of the flow and cost channels is a choice of the sketch.

```python
import numpy as np

def warp(c2, up_flow, level):            # c2: (H, W, N); up_flow: (H, W, 2), (x, y), units F/20
    H, W, _ = c2.shape
    y, x = np.mgrid[0:H, 0:W]
    s = 20.0 / 2**level                  # network units to pixels of this level
    px, py = x + s * up_flow[..., 0], y + s * up_flow[..., 1]
    eps = 1e-6
    inside = (px > -eps) & (px < W - 1 + eps) & (py > -eps) & (py < H - 1 + eps)
    px, py = np.clip(px, 0, W - 1), np.clip(py, 0, H - 1)
    x0, y0 = np.floor(px).astype(int), np.floor(py).astype(int)
    x1, y1 = np.minimum(x0 + 1, W - 1), np.minimum(y0 + 1, H - 1)
    ax, ay = (px - x0)[..., None], (py - y0)[..., None]
    top = (1 - ax) * c2[y0, x0] + ax * c2[y0, x1]
    bot = (1 - ax) * c2[y1, x0] + ax * c2[y1, x1]
    return np.where(inside[..., None], (1 - ay) * top + ay * bot, 0.0)

def cost_volume(c1, cw, d=4):            # (H, W, N) twice -> (H, W, (2d+1)**2)
    H, W, N = c1.shape
    p = np.pad(cw, ((d, d), (d, d), (0, 0)))             # zeros outside the map
    cv = [(c1 * p[d + dy:d + dy + H, d + dx:d + dx + W]).sum(-1) / N
          for dy in range(-d, d + 1) for dx in range(-d, d + 1)]
    return np.stack(cv, axis=-1)         # channel (dy+d)*(2d+1) + dx+d
```

The official code at the pinned commit makes these choices, which differ from the paper's text or are not stated there:

- A learned $4\times4$ deconvolution upsamples the flow. A second one passes two channels of upsampled features to the next level.
- The top-level estimator sees only the cost volume.
- The context network takes the whole dense feature stack of the level-2 estimator.
- The leaky ReLU slope is 0.1, and it is also applied to the cost volume.
- The PyTorch code zeroes warped features where the bilinear weights do not sum to 1 (threshold 0.9999). The correlation is padded with zeros.
- Inputs are resized to multiples of 64. The output is multiplied by 20, and its components are rescaled by the resize ratios.

**Training.** Supervision is ground-truth flow at levels 2 to 6.

:::definition[Multi-scale loss]
$\Theta$ are the network weights. Pixel sums are not normalised. The level weights are $\alpha_6,\dots,\alpha_2 = 0.32, 0.08, 0.02, 0.01, 0.005$, and $\gamma = 0.0004$.

$$
\mathcal L(\Theta) = \sum_{l=2}^{6} \alpha_l \sum_{\mathbf x} \big\lVert \mathbf w_\Theta^l(\mathbf x) - \mathbf w_{GT}^l(\mathbf x)\big\rVert_2 + \gamma\,\lVert\Theta\rVert_2.
$$
:::

:::definition[Robust fine-tuning loss]
The L1 norm with an exponent $q<1$ penalises outliers less. Sintel fine-tuning uses $\epsilon = 0.01$ and $q = 0.4$.

$$
\mathcal L(\Theta) = \sum_{l=2}^{6} \alpha_l \sum_{\mathbf x} \big(\lVert \mathbf w_\Theta^l(\mathbf x) - \mathbf w_{GT}^l(\mathbf x)\rVert_1 + \epsilon\big)^q + \gamma\,\lVert\Theta\rVert_2.
$$
:::

| Stage | Crop, batch | Schedule and changes |
|---|---|---|
| FlyingChairs | $448\times384$, 8 | learning rate $10^{-4}$, halved at 0.4, 0.6, 0.8 and 1 million iterations |
| FlyingThings3D | $768\times384$, 4 | fine-tuning schedule of FlowNet 2.0; pairs with flow above 1000 px excluded |
| Sintel, optional | $768\times384$, 4 | robust loss; horizontal flips added, additive noise removed |
| KITTI, optional | $896\times320$, 4 | less rotation, zoom and squeeze; prediction upsampled and compared at full resolution; invalid pixels excluded from the loss |

Augmentation follows FlowNet 2.0. The paper states no optimiser and no iteration counts for the benchmark fine-tuning. The official Caffe files use Adam with momenta 0.9 and 0.999, and 1.2 million iterations on FlyingChairs. Models fine-tuned on Sintel and on KITTI are separate, although the paper writes "-ft" for both.

- Trained on FlyingChairs then FlyingThings3D: end-point error (EPE) 2.55 / 3.93 px on Sintel Clean / Final train; on KITTI 2015 train, 10.35 px and 33.67 % outliers (Fl-all) (Tables 1, 3).
- Then fine-tuned on Sintel: 3.86 / 5.13 px on Sintel Clean / Final test. A variant that uses only the final pass in the second half of this stage reaches 4.39 / 5.04 px (Table 1).
- Then fine-tuned on KITTI instead: Fl-all 9.60 % on the KITTI 2015 test set; EPE 1.7 px and 4.22 % outliers on non-occluded pixels on the KITTI 2012 test set (Table 3).

**Complexity.** 8.75M parameters and 41.1 MB of memory; PWC-Net-small has 4.08M and 22.9 MB (Table 7). A forward pass takes 28.56 ms, and 20.76 ms for the small model, on an NVIDIA Pascal TitanX without reading and writing (Table 7). The abstract gives about 35 frames per second at $1024\times436$. The paper reports no FLOPs.

# Implementations

The authors' repository has Caffe and PyTorch code under CC BY-NC-SA 4.0, which excludes commercial use and requires share-alike. The released Caffe model and the PyTorch class `PWCDCNet` have a larger feature extractor than the paper's model, with three convolutions per level and 9.37M parameters (derived); `PWCDCNet_old` is the paper's network.

# Assessment

**Novelty.**

- Moves the coarse-to-fine warping scheme of variational flow, as in [Brox et al.](/atlas/brox-warping-flow), into a network: learned features replace the image pyramid, and CNN layers replace energy minimisation (Fig. 3).
- Builds a partial cost volume at several pyramid levels, in contrast to a full cost volume at a single scale.
- Takes the correlation as matching cost and the multi-scale loss from [FlowNet](/atlas/flownet), as the authors state (§3).

**Strengths.**

- Against FlowNet 2.0 it has 8.75M parameters instead of 162.49M. A forward pass takes 28.56 ms instead of 84.80 ms on the same GPU (Table 7). FlowNetS (11.40 ms) and FlowNetC (21.69 ms) are faster there.
- After fine-tuning on Sintel, the test errors are 3.86 / 5.13 px against 4.16 / 5.74 px for FlowNet 2.0 (Table 1).
- In November 2017 it had the lowest published EPE on Sintel Final (5.04 px, the final-pass variant). It also had the lowest Fl-all among two-frame flow methods on KITTI 2015 (9.60 %, fine-tuned on KITTI).
- Trained on FlyingChairs only, removing the warping raises Sintel train EPE from 3.33 / 4.59 to 3.79 / 5.30 px. After FlyingThings3D, removing the context network raises it from 2.60 / 3.95 to 2.75 / 4.13 px (Table 5).

**Limitations.**

- The authors report failures on small, rapidly moving objects, and on thin structures rare in training, such as bicycle wheels.
- On Sintel Clean test, the model fine-tuned on Sintel has 3.86 px, against 2.53 px for MRFlow and 2.71 px for FullFlow (Table 1).
- Without benchmark fine-tuning, FlowNet 2.0 has lower error: 2.02 / 3.54 px against 2.55 / 3.93 px on Sintel train, and 10.08 px / 30.0 % against 10.35 px / 33.67 % on KITTI 2015 train (FlowNet 2.0 values from the RAFT paper, Table 1).
- The official code is non-commercial, and its released Caffe model is not the paper's 8.75M network.

## When to choose PWC-Net over RAFT

[RAFT](/atlas/raft) (Teed and Deng 2020) computes one correlation volume over all pixel pairs and updates a single flow field with a recurrent unit. It does not estimate coarse to fine. Its volume grows with the square of the pixel count, unless correlations are computed on demand (RAFT paper, §3.2). The cost volumes of PWC-Net grow linearly, with 81 channels at every level.

The errors below are for two-frame models. All start from FlyingChairs then FlyingThings3D. RAFT is evaluated with 32 updates on Sintel and 24 on KITTI. Schedules and augmentation differ. The first four rows add at most the training set of the benchmark named. Their PWC-Net values are from its paper (Tables 1, 3), all other values from the RAFT paper (Table 1). The last two rows add Sintel, KITTI and HD1K data. They list PWC-Net+, which the PWC-Net authors trained for a later paper.

| Fine-tuning; evaluation split and metric | PWC-Net | RAFT |
|---|---|---|
| none; Sintel train, EPE px, Clean / Final | 2.55 / 3.93 | 1.43 / 2.71 |
| none; KITTI 2015 train, EPE px / Fl-all % | 10.35 / 33.67 | 5.04 / 17.4 |
| Sintel; Sintel test, EPE px, Clean / Final | 3.86 / 5.13 (final-pass variant: 4.39 / 5.04) | 2.08 / 3.41 |
| KITTI; KITTI 2015 test, Fl-all % | 9.60 | 5.27 |
| mixed; Sintel test, EPE px, Clean / Final | 3.45 / 4.60 (PWC-Net+) | 1.94 / 3.18 |
| mixed; KITTI 2015 test, Fl-all % | 7.72 (PWC-Net+) | 5.10 |

RAFT's lowest Sintel test errors, 1.61 / 2.86 px, start from the previous frame's flow and are left out.

The RAFT authors time the models on one GPU, a GTX 1080 Ti (their Table 4). RAFT and its small version RAFT-S run 10 updates. The errors are after FlyingChairs and FlyingThings3D.

| | PWC-Net+ | RAFT | RAFT-S |
|---|---|---|---|
| Time per frame pair | 0.04 s | 0.10 s | 0.05 s |
| Parameters | 9.4M | 5.3M | 1.0M |
| Sintel train, final pass, EPE px | 3.93 | 2.83 | 3.37 |
| Training iterations | 1.7 million | 0.2 million on 2 GPUs | 0.16 million on 2 GPUs |

The PWC-Net+ entry is not clearly the 8.75M network. It has the parameter count of a larger variant, but its error is the one published for the 8.75M network. The only time in the two papers that is certainly for that network is 28.56 ms on a Pascal TitanX (PWC-Net paper, Table 7). RAFT passes the error of PWC-Net after 3 updates (RAFT paper, §4.3), with 2.14 / 3.52 px on Sintel train (its Table 2). The RAFT paper gives no time for 3 updates.

Choose PWC-Net when (1) the time per frame pair matters more than the error: on the 1080 Ti, 0.04 s for PWC-Net+ against 0.10 s for RAFT, while RAFT-S comes within 0.01 s at a lower error; (2) the images are so large that an all-pairs volume does not fit into memory, which follows from the volume sizes and is measured in neither paper.

Choose RAFT when (1) lower error is needed, which it has in every shared row; (2) the parameter count matters, 5.3M or 1.0M for RAFT-S, against 8.75M or 4.08M for PWC-Net-small; (3) one set of weights has to trade error for time through the number of updates; (4) small, fast objects matter, a weakness the PWC-Net authors report and the RAFT authors ascribe to coarse-to-fine designs; (5) the code is for commercial use, since the official RAFT code is BSD-3-Clause.

# References

1. D. Sun, X. Yang, M.-Y. Liu, J. Kautz. *PWC-Net: CNNs for Optical Flow Using Pyramid, Warping, and Cost Volume.* CVPR, 2018. [arXiv 1709.02371](https://arxiv.org/pdf/1709.02371)
2. Z. Teed, J. Deng. *RAFT: Recurrent All-Pairs Field Transforms for Optical Flow.* ECCV, 2020. [arXiv 2003.12039](https://arxiv.org/pdf/2003.12039)
3. A. Dosovitskiy, P. Fischer, E. Ilg, P. Häusser, C. Hazirbas, V. Golkov, P. van der Smagt, D. Cremers, T. Brox. *FlowNet: Learning Optical Flow with Convolutional Networks.* ICCV, 2015. [arXiv 1504.06852](https://arxiv.org/pdf/1504.06852)
