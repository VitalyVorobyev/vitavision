---
title: "RAFT-Stereo"
date: 2027-01-01
summary: "Recurrent stereo matching for rectified pairs: a row-wise correlation volume, queried by convolutional GRUs at several resolutions, refines disparity from zero and upsamples it to full resolution; pre-trained on the synthetic Scene Flow data."
tags: ["deep-learning", "stereo", "dense-prediction"]
domain: depth
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: hybrid
params: "11.12M (final model, 1/4 resolution); 11.23M (1/8 resolution) (Table 6)"
prerequisites: [raft, dense-stereo-matching, stereo-rectification]
failureModes: []
implementations:
  - role: official
    repo: https://github.com/princeton-vl/RAFT-Stereo
    commit: 6e93ed2169bd858dbb43033988563f3b0bb49506
    framework: pytorch
    license: MIT
sources:
  primary: lipson2021-raft-stereo
  references:
    - teed2020-raft
    - kendall2017-gcnet
  notes: |
    Eq. 1: $C_{ijk}=\sum_h f_{ijh}g_{ikh}$, $H\times W\times W$, no
    normalisation. §3.2: four-level pyramid, 1D average pooling (kernel 2,
    stride 2) along the last axis; 1D lookup with linear interpolation.
    §3.3: $d_0=0$, GRUs at 1/8, 1/16, 1/32, convex upsampling. Eq. 2: $L1$
    sequence loss, $\gamma=0.9$. Table 1 zero-shot; Tables 2-4 KITTI-2015,
    ETH3D, Middlebury test sets; Table 6 ablations, runtime, parameters.
    Sign, index, radius, widths, normalisation and training defaults are
    properties of the official code at 6e93ed2, not statements of the paper.
---

# Motivation

Estimate a disparity map from a rectified stereo pair by iterative refinement. Input: a left image $I_L$ and a right image $I_R$. Output: a disparity field $\mathbf d$ with the horizontal displacement of every pixel of $I_L$, at full input resolution. The model carries the recurrent design of [RAFT](/atlas/raft) to [dense stereo matching](/atlas/dense-stereo-matching) on [rectified](/atlas/stereo-rectification) pairs. It correlates only pixels of the same image row and updates hidden states at several resolutions. It uses 2D convolutions and one matrix multiplication, with no 3D convolutions over a cost volume.

# Architecture

**Family & shape.** Two CNN encoders of identical architecture, built from residual blocks and downsampling layers, and a recurrent update operator. The feature encoder (instance normalisation) processes both images and outputs 256 channels at $1/4$ or $1/8$ resolution. The context encoder (batch normalisation) processes only $I_L$. Its features initialise the GRU hidden state and enter the GRU at every iteration. The disparity lives at $1/4$ or $1/8$ resolution. Each full-resolution value is a convex combination of the $3\times3$ coarse neighbours, with weights from the highest-resolution GRU. The official code uses hidden and context widths of 128 and pads the images to multiples of 32.

**Blocks.** The differences from [RAFT](/atlas/raft) are:

| Item | RAFT | RAFT-Stereo |
|---|---|---|
| Output field | optical flow, 2 components | horizontal disparity, 1 component |
| Correlation volume | all pairs, $H\times W\times H\times W$ | same row only, $H\times W\times W$ |
| Pyramid pooling | last two dimensions, kernels 1, 2, 4, 8 | last dimension, kernel 2 and stride 2 per level |
| Lookup | 2D grid, bilinear | 1D grid, linear |
| Recurrent state | one ConvGRU at $1/8$ | GRUs at $1/8$, $1/16$, $1/32$ (or $1/4$, $1/8$, $1/16$) |
| Working resolution | $1/8$ | $1/4$ or $1/8$ |
| Loss weight $\gamma$ | 0.8 | 0.9 |
| Updates in training | 12 | 22 (16 in ablations) |
| Updates in evaluation | 32 (Sintel), 24 (KITTI) | 32 or 80 |

:::definition[Row correlation volume]
For left and right feature maps $\mathbf f, \mathbf g \in \mathbb R^{H\times W\times D}$, with row $i$, left column $j$ and right column $k$:

$$
C_{ijk} = \sum_h f_{ijh}\, g_{ikh}, \qquad \mathbf C \in \mathbb R^{H\times W\times W}.
$$
:::

The pyramid has four levels. Level $\ell + 1$ is the 1D average pooling of level $\ell$ along the last axis, with kernel 2 and stride 2. Level $\ell = 0, \dots, 3$ has size $H\times W\times W/2^\ell$, so the first two dimensions keep the feature resolution. The whole $W\times W$ slice is computed, although only positive disparities are needed, because it is one matrix multiplication.

*Memory.* The base level holds $HW^2$ values. This is a factor $H$ below the $(HW)^2$ of an all-pairs volume at the same feature resolution. Four levels hold $1.875\,HW^2$ values. In 32-bit floats at $1/4$ resolution, the pyramid alone takes about 70 MB for a $1248\times384$ input and about 2.0 GB for $3000\times1900$. For high resolutions, the correlation features can be computed on the fly without storing the volume. In the official code this is `--corr_implementation alt`, which its README describes as slower.

*Lookup.* Each level is sampled by linear interpolation at integer offsets around the current disparity estimate, and the samples are concatenated. The paper gives no radius. The official code uses radius 4: 9 samples on each of 4 levels, 36 channels. It also divides the volume by $\sqrt D$ with $D = 256$, which the equation above does not.

*Sign and index.* The paper states only that disparities are positive. This is the convention of the official code at commit `6e93ed2`. With disparity $d = x_L - x_R$ in feature pixels, the match of left column $j$ lies at $k = j - d$. The network itself regresses $x_R - x_L = -d$. At level $\ell$ the lookup is centred at $(j - d)/2^\ell$.

The volume, pyramid and lookup in NumPy, for that convention. A position outside the row reads zero, as in the official code. The snippet omits the division by $\sqrt D$, drops an odd last column when pooling, and needs $W \ge 8$ for four levels.

```python
import numpy as np

def corr_pyramid(f, g, levels=4):
    """f, g: left and right features (H, W, D). C[i, j, k]: left j, right k."""
    assert f.shape[1] >= 2 ** (levels - 1), "row too narrow for the pyramid"
    pyr = [np.einsum("ijh,ikh->ijk", f, g)]             # not normalised
    for _ in range(levels - 1):
        c = pyr[-1]
        n = c.shape[-1] // 2                             # an odd last column is dropped
        pyr.append(0.5 * (c[..., 0:2 * n:2] + c[..., 1:2 * n:2]))
    return pyr

def lookup(pyr, d, radius=4):
    """d: (H, W), d = x_L - x_R in feature pixels. Left column j matches k = j - d."""
    centre = np.arange(d.shape[1]) - d
    offsets = np.arange(-radius, radius + 1)
    out = []
    for level, c in enumerate(pyr):
        k = centre[..., None] / 2 ** level + offsets     # (H, W, 2 radius + 1)
        k0 = np.floor(k).astype(int)
        value = 0.0
        for idx, weight in ((k0, k0 + 1 - k), (k0 + 1, k - k0)):
            read = np.take_along_axis(c, np.clip(idx, 0, c.shape[-1] - 1), axis=-1)
            inside = (idx >= 0) & (idx < c.shape[-1])    # outside the row reads zero
            value = value + weight * np.where(inside, read, 0.0)
        out.append(value)
    return np.concatenate(out, axis=-1)                  # (H, W, levels * (2 radius + 1))
```

*Multilevel GRU.* The estimate starts at $\mathbf d_0 = \mathbf 0$. Each iteration looks up correlation features at $\mathbf d_i$. These features and $\mathbf d_i$ each pass through two convolutional layers, are concatenated with the context features, and enter the GRU. The new hidden state predicts $\Delta_i$, and $\mathbf d_{i+1} = \mathbf d_i + \Delta_i$. GRUs at $1/8$, $1/16$ and $1/32$ of the input resolution run at once and are cross-connected through their hidden states. Only the highest-resolution GRU performs the lookup and produces the update. The coarse states address large textureless regions, where the receptive field of a single high-resolution state grows slowly with the number of iterations. In the official code the $1/32$ GRU receives the pooled $1/16$ state, and neither coarse GRU receives the disparity. Fig. 3 of the paper draws these inputs differently.

*Variants.* Each row of Table 6 changes one setting of a base model (3 GRU levels, separate backbones, $1/8$ resolution, regular schedule). Error is the share of pixels above 1 px on the FlyingThings3D test set, after 100k training steps, mean of two runs. Runtime is for $1248\times384$ images with 32 updates; the GPU is not stated.

| Variant | Error (%) | Runtime (s) | Parameters |
|---|---|---|---|
| Base | 9.40 | 0.132 | 11.23M |
| 1 GRU level | 9.64 | 0.091 | 9.46M |
| Single shared backbone | 9.37 | 0.121 | 10.75M |
| $1/4$ resolution (final model) | 7.92 | 0.338 | 11.12M |
| Slow-Fast schedule | 9.98 | 0.063 | 11.23M |

- $1/4$ resolution uses about 4 times the GPU memory of $1/8$.
- In the official code the 1-level model allocates 9.46M parameters and uses 5.29M of them.
- *Slow-Fast.* A GRU update at $1/8$ costs about 4 times the FLOPs of one at $1/16$. The $1/32$, $1/16$ and $1/8$ states are therefore updated 30, 20 and 10 times, against 32 each in the regular schedule. Both schedules use the same weights.
- *Real-time configuration.* Slow-Fast GRUs at $1/8$ and $1/16$ only, a single backbone, and a custom CUDA bilinear sampler. It runs at 26 FPS on $1248\times384$ images, with 5.91 % of pixels above 3 px on KITTI-2015 after Scene Flow training only. The official README runs it with 7 iterations.

**Training.** All weights start from random initialisation and are trained in PyTorch on two RTX 6000 GPUs, with AdamW and a one-cycle learning-rate schedule.

:::definition[Sequence loss]
The $L1$ error of all $N$ disparity predictions, with later predictions weighted more:

$$
\mathcal L = \sum_{i=1}^{N} \gamma^{N-i}\, \lVert \mathbf d_{gt} - \mathbf d_i \rVert_1, \qquad \gamma = 0.9.
$$
:::

- *Official code defaults.* The base of the weights is $\gamma^{15/(N-1)}$ instead of $\gamma$; the two are equal only for $N = 16$. The gradient is stopped through the current disparity. The gradient norm is clipped to 1.0. The maximum learning rate is $2\times10^{-4}$ and the weight decay $10^{-5}$. Training crops are $320\times720$.
- *Pre-training.* Scene Flow (synthetic). Final models: 200k steps, batch 8, 22 updates.
- *Augmentation* (the ablations of Table 6 use only the perturbation of the right image). Saturation from 0 to 1.4; perturbation of the right image to imitate imperfect rectification; stretching of images and disparity by factors in $[2^{-0.2}, 2^{0.4}]$.
- *KITTI-2015 submission.* 5k iterations of fine-tuning on the KITTI training set.
- *ETH3D submission.* Additional fine-tuning on grey-scale Scene Flow with gamma adjustment; 80 updates at evaluation.
- *Middlebury submission.* 4000 steps on the 23 training pairs; 32 updates at inference.

*Zero-shot results* (Table 1). All methods train on Scene Flow only and are tested on real validation sets. The metric is the share of pixels with end-point error above 3 px (KITTI-2015), 2 px (Middlebury) or 1 px (ETH3D). RAFT-Stereo values are means of six training runs with 80 updates.

| Method | KITTI-2015 | Middlebury full | Middlebury half | Middlebury quarter | ETH3D |
|---|---|---|---|---|---|
| PSMNet | 16.3 | 39.5 | 25.1 | 14.2 | 23.8 |
| GANet | 11.7 | 32.2 | 20.3 | 11.2 | 14.1 |
| DSMNet | 6.5 | 21.8 | 13.8 | 8.1 | 6.2 |
| RAFT-Stereo | 5.74 | 18.33 | 12.59 | 9.36 | 3.28 |

The paper does not say whether the ETH3D column includes the grey-scale fine-tuning of the ETH3D submission.

*Benchmark test sets*, as reported at submission in 2021:

| Benchmark | Metric | RAFT-Stereo |
|---|---|---|
| ETH3D two-view (Table 3) | bad 1.0: share of pixels with error above 1 px | 2.44 %, first among published methods |
| Middlebury (Table 4) | bad 1.0 / bad 2.0: share of pixels with error above 1 px / 2 px | 9.37 % / 4.74 %, first |
| KITTI-2015 (Table 2) | D1, all / foreground / background: share of pixels with error above both 3 px and 5 % of the true disparity ([KITTI benchmark](https://www.cvlibs.net/datasets/kitti/eval_scene_flow.php?benchmark=stereo)) | 1.96 % / 2.89 % / 1.75 % |

On KITTI-2015, LEAStereo reports 1.65 / 2.91 / 1.40 %. RAFT-Stereo is second on foreground pixels and behind all listed published methods on all and background pixels.

**Complexity.** 11.12M parameters and 0.338 s per $1248\times384$ pair for the final $1/4$ model; 11.23M and 0.132 s at $1/8$ (Table 6, 32 updates, GPU not stated). The same table gives RAFT 5.26M and 0.224 s, to set against the $1/8$ figures; it compares no accuracy. FLOPs and absolute memory are not reported.

# Implementations

Official PyTorch release under the MIT license, pinned at the commit in the frontmatter.

# Assessment

**Novelty.**

- Replaces the all-pairs 4D correlation volume of RAFT with a 3D volume of same-row pairs.
- Replaces RAFT's single recurrent state at $1/8$ resolution with cross-connected GRUs at three resolutions that produce one high-resolution update.
- Regularises with recurrent 2D convolutions instead of 3D convolutions over a cost volume, the approach of GC-Net and later stereo networks.

**Strengths.**

- Zero-shot transfer from Scene Flow: lowest error among the methods of Table 1 on KITTI-2015, Middlebury full and half, and ETH3D. DSMNet is lower on Middlebury quarter (8.1 % against 9.36 %).
- First on the ETH3D two-view and Middlebury test sets at submission (2021), with the bad-pixel metrics above.
- Processes megapixel images without resizing or patches, and trades accuracy for time by stopping early or by changing the schedule.

**Limitations.**

- Assumes a rectified pair and positive disparities. Training perturbs the right image to cope with rectification error, but the tolerated vertical error is not quantified.
- On the KITTI-2015 test set its all-pixel D1 of 1.96 % is behind the listed published methods (1.65 to 1.89 %, Table 2).
- Zero-shot accuracy depends on the synthetic training set; no combination tested in Table 5 is best on KITTI-2015, Middlebury and ETH3D at once.
- The FlyingThings3D test set was held out from training, but it served for all design decisions of the zero-shot and real-time experiments (Table 6). It follows that the errors of the chosen settings are not an independent test of those choices; the paper does not discuss this.

# References

1. L. Lipson, Z. Teed, J. Deng. *RAFT-Stereo: Multilevel Recurrent Field Transforms for Stereo Matching.* 3DV, 2021. [arXiv](https://arxiv.org/pdf/2109.07547)
2. Z. Teed, J. Deng. *RAFT: Recurrent All-Pairs Field Transforms for Optical Flow.* ECCV, 2020. [arXiv](https://arxiv.org/pdf/2003.12039)
3. A. Kendall, H. Martirosyan, S. Dasgupta, P. Henry, R. Kennedy, A. Bachrach, A. Bry. *End-to-End Learning of Geometry and Context for Deep Stereo Regression.* ICCV, 2017. [arXiv](https://arxiv.org/pdf/1703.04309)
