---
title: "GC-Net"
date: 2027-01-01
summary: "Supervised stereo network that concatenates shared 2D features of a rectified pair into a 4D cost volume, regularises it with a 3D encoder-decoder and regresses sub-pixel disparity by a soft argmin."
tags: ["deep-learning", "dense-prediction", "multi-scale"]
domain: depth
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: encoder-decoder
params: "3.5M (Table 2)"
noPublicImpl: true
prerequisites: [dense-stereo-matching, convolutional-neural-network, stereo-rectification]
relations:
  - type: learned_alternative_of
    target: semi-global-matching
    confidence: medium
    caution: "Replaces the whole stereo pipeline, not only SGM's aggregation; the paper reports no number for plain SGM."
  - type: feeds_into
    target: mvsnet
    confidence: high
sources:
  primary: kendall2017-gcnet
  references:
    - hirschmuller2008-sgm
    - he2016-resnet
    - bahdanau2014-align
  notes: |
    arXiv 1703.04309v1. Layer inventory Table 1; cost volume §3.2;
    3D encoder-decoder §3.3; soft argmin Eq. 1 (§3.4, Fig. 2); loss
    Eq. 2 (§3.5); training §4 and §4.2; Scene Flow ablation Table 2;
    KITTI 2012 and 2015 test results Table 3. The disparity range
    d = 0..D-1, the shift direction, zero filling, padding, masking and
    the subtraction of the minimum cost are implementation conventions.
---

# Motivation

GC-Net estimates a dense disparity map from one [rectified](/atlas/stereo-rectification) stereo pair. Input: two images of size $H \times W \times C$. Output: an $H \times W$ disparity map with sub-pixel values, with no post-processing after the network. The pipeline is trained end to end and keeps the matching geometry explicit as a cost volume over disparities. The volume stores both feature vectors side by side. It does not reduce them to one correlation or distance value.

# Architecture

**Family & shape.** A 2D [convolutional network](/atlas/convolutional-neural-network) with weights shared between the views, followed by a 3D convolutional encoder-decoder and a parameter-free regression. The paper uses $F = 32$ feature channels and $D = 192$ disparity levels.

**Blocks.** Each 2D or 3D convolution is followed by batch normalisation and ReLU, except where stated.

The 2D feature tower has three parts. A $5 \times 5$ convolution with stride 2 comes first. Eight [residual blocks](/atlas/resnet) of two $3 \times 3$ convolutions follow. A final $3 \times 3$ convolution has no batch normalisation and no ReLU. The output of each view is $H/2 \times W/2 \times F$.

The cost volume concatenates the feature of one view with the shifted feature of the other, at every disparity level. Its size is $D/2 \times H/2 \times W/2 \times 2F$, which is $96$ levels of $64$ channels for $D = 192$. The paper states no shift direction. The convention for a left-referenced disparity, with $x$ and $d$ in half-resolution pixels, is

$$
V(d, y, x) = \big[\, f_L(y, x),\; f_R(y, x - d) \,\big], \qquad d = 0, \ldots, D/2 - 1 .
$$

The 3D network regularises this volume. Four strided convolutions take it down to $1/32$ of the input size, and transposed convolutions bring it back to full size. Sizes in the table are given as disparity, height and width relative to $D \times H \times W$. Layer numbers follow Table 1.

| Layers | Operation | Size | Channels |
|---|---|---|---|
| 19, 20 | two convolutions on the cost volume | $1/2$ | 32 |
| 21; 22, 23 | stride-2 convolution on the cost volume; two convolutions | $1/4$ | 64 |
| 24; 25, 26 | stride-2 convolution on layer 21; two convolutions | $1/8$ | 64 |
| 27; 28, 29 | stride-2 convolution on layer 24; two convolutions | $1/16$ | 64 |
| 30; 31, 32 | stride-2 convolution on layer 27; two convolutions | $1/32$ | 128 |
| 33 | transposed convolution, plus layer 29 | $1/16$ | 64 |
| 34 | transposed convolution, plus layer 26 | $1/8$ | 64 |
| 35 | transposed convolution, plus layer 23 | $1/4$ | 64 |
| 36 | transposed convolution, plus layer 20 | $1/2$ | 32 |
| 37 | transposed convolution, no batch normalisation, no ReLU | $1$ | 1 |

Every 3D and transposed convolution is $3 \times 3 \times 3$ (Table 1). The last layer leaves one cost $c_d$ per disparity and pixel at full resolution.

:::definition[Soft argmin]
The expected disparity under the softmax $\sigma$ of the negated costs (Eq. 1). It is differentiable and takes sub-pixel values.

$$
\hat d = \sum_{d=0}^{D-1} d \cdot \sigma(-c)_d
$$
:::

The sum runs over $d = 0, \ldots, D-1$ here, which matches the $D$ levels of the network output. The behaviour follows from the formula:

- One broad symmetric minimum away from the ends of the range gives its sub-pixel position. The costs $c_d = (d - 57.3)^2 / 8$ give $57.30$, while the argmin is $57$.
- Two narrow minima at $40$ and $120$, with all other costs far higher, give a weighted mean. A cost difference of $0$, $1$ or $5$ in favour of $40$ gives $80.0$, $61.5$ or $40.5$.
- Scaling all costs up sharpens the softmax and moves the result towards the deeper minimum. Two minima of equal depth and equal shape stay at the midpoint for every scale.
- The result cannot leave $[0, D-1]$. A minimum at an end of the range is biased inwards, and a flat cost curve gives $(D-1)/2$.

The temperature of the softmax is not a separate parameter. The network sets it through the scale of its costs. The authors rely on this and on the 3D regularisation to produce a predominantly unimodal distribution (§3.4, Fig. 2).

The two operations specific to the model, in NumPy:

```python
import numpy as np


def cost_volume(f_left, f_right, levels):
    """f_left, f_right: (H, W, F). Returns (levels, H, W, 2F).
    Level d pairs left column x with right column x - d."""
    h, w, f = f_left.shape
    volume = np.zeros((levels, h, w, 2 * f), f_left.dtype)
    volume[..., :f] = f_left
    for d in range(min(levels, w)):  # x - d < 0 stays zero
        volume[d, :, d:, f:] = f_right[:, : w - d]
    return volume


def soft_argmin(cost):
    """cost: (D, H, W). Returns the (H, W) expected disparity."""
    z = cost.min(axis=0) - cost  # <= 0, so exp cannot overflow
    p = np.exp(z)
    p /= p.sum(axis=0)
    d = np.arange(cost.shape[0]).reshape(-1, 1, 1)
    return (d * p).sum(axis=0)
```

The zero filling and the subtraction of the minimum are implementation conventions. So is padding $H$ and $W$ to multiples of $32$, which the five halvings require. The sizes $540$, $388$ and $1240$ used in the paper are not such multiples.

**Training.** The loss is the mean absolute disparity error over the $N$ labelled pixels, so sparse LiDAR ground truth is usable (Eq. 2).

:::definition[Disparity regression loss]
$d_n$ is the true and $\hat d_n$ the predicted disparity of labelled pixel $n$.

$$
\mathcal{L} = \frac{1}{N} \sum_{n=1}^{N} \left| d_n - \hat d_n \right|
$$
:::

An implementation masks pixels with a true disparity of $D$ or more out of the loss. This is a convention that the paper does not discuss.

The authors train in TensorFlow with RMSProp, a constant learning rate of $10^{-3}$ and batch size 1. Inputs are random $256 \times 512$ crops with intensities scaled to $[-1, 1]$. Training starts from random weights with about 150k iterations on Scene Flow, two days on one NVIDIA Titan-X. The KITTI model is fine-tuned for a further 50k iterations, with 40 training pairs held out for validation (§4, §4.2).

Table 2 compares variants on the synthetic Scene Flow test set of 4,370 images. The error rate is the percentage of pixels with a disparity error above 1 px. MAE is the mean absolute disparity error in pixels.

| Variant | Above 1 px (%) | MAE (px) | Parameters |
|---|---|---|---|
| 2D features only, classification loss | 51.9 | 13.1 | 0.16M |
| 2D features only, regression loss | 97.9 | 36.6 | 0.16M |
| 3D layers at one scale, regression loss | 34.6 | 7.27 | 0.24M |
| Full model, classification loss | 19.2 | 5.01 | 3.5M |
| Full model, soft classification loss | 20.6 | 5.40 | 3.5M |
| Full model, regression loss | 16.9 | 2.51 | 3.5M |

On the KITTI 2015 test set, D1 is the percentage of outlier pixels. A pixel is an outlier when its disparity error is above 3 px and also above 5% of the true disparity ([KITTI benchmark](https://www.cvlibs.net/datasets/kitti/eval_scene_flow.php?benchmark=stereo)). Table 3b reports the following values for GC-Net.

| KITTI 2015 test pixels | D1 background (%) | D1 foreground (%) | D1 all (%) |
|---|---|---|---|
| All pixels | 2.21 | 6.16 | 2.87 |
| Non-occluded pixels | 2.02 | 5.58 | 2.61 |

On the KITTI 2012 test set, 1.77% of non-occluded pixels and 2.30% of all pixels have an error above 3 px (Table 3a).

**Complexity.** The paper reports 3.5M parameters (Table 2) and 0.9 s per KITTI pair, without naming the inference hardware (Table 3). FLOPs and memory are not reported. One cost volume in 32-bit floats takes about 0.8 GB for a $256 \times 512$ crop and about 3.0 GB for a $388 \times 1240$ image, at $D = 192$.

# Implementations

The paper names no code repository and no weights. None of the public repositories of the GitHub accounts of Skydio and of the first author was a GC-Net release on 1 January 2027. Third-party reimplementations exist; they are unofficial and none is listed here.

# Assessment

**Novelty.**

- Replaces hand-engineered cost regularisation, such as [semi-global matching](/atlas/semi-global-matching), with learned 3D convolutions over height, width and disparity. The paper reports no number for plain semi-global matching.
- Keeps the feature dimension in the cost volume, in contrast to the 1D correlation layer of DispNetC. The authors state that concatenation performs better than feature subtraction or a distance metric, without numbers (§3.2).
- Regresses disparity through the soft argmin. A similar function was used before as soft attention.

**Strengths.**

- On KITTI 2015, D1 over all pixels is 2.87%, against 3.43% for Displets v2, 3.89% for MC-CNN and 4.34% for DispNetC (Table 3b, 2017).
- On Scene Flow, adding the multi-scale 3D layers lowers the share of pixels above 1 px from 34.6% to 16.9% and the MAE from 7.27 px to 2.51 px (Table 2).
- On Scene Flow, the regression loss gives 16.9% above 1 px, against 19.2% for classification and 20.6% for soft classification on the same network (Table 2).

## Limitations

- On KITTI 2015 foreground pixels, D1 over all pixels is 6.16%, against 4.41% for DispNetC and 5.56% for Displets v2. DispNetC (0.06 s), MBM (0.13 s) and ELAS (0.3 s) are also faster than GC-Net (0.9 s) (Table 3b).
- The disparity range is fixed when the network is built, and the cost volume grows linearly with it. A multi-modal cost curve yields a value between the modes.
- Training needs ground-truth disparity. The authors report over-fitting on the 200 KITTI training pairs and pre-train on synthetic data. Transfer to another domain without fine-tuning is not evaluated.
- No official code or weights were found, so reproducing the published numbers requires a reimplementation.

# References

1. A. Kendall, H. Martirosyan, S. Dasgupta, P. Henry, R. Kennedy, A. Bachrach, A. Bry. *End-to-End Learning of Geometry and Context for Deep Stereo Regression.* ICCV, 2017. [arXiv 1703.04309](https://arxiv.org/pdf/1703.04309)
2. H. Hirschmüller. *Stereo Processing by Semiglobal Matching and Mutual Information.* IEEE TPAMI, 2008. [doi:10.1109/TPAMI.2007.1166](https://doi.org/10.1109/TPAMI.2007.1166)
3. K. He, X. Zhang, S. Ren, J. Sun. *Deep Residual Learning for Image Recognition.* CVPR, 2016. [arXiv 1512.03385](https://arxiv.org/pdf/1512.03385)
4. D. Bahdanau, K. Cho, Y. Bengio. *Neural Machine Translation by Jointly Learning to Align and Translate.* ICLR, 2015. [arXiv 1409.0473](https://arxiv.org/pdf/1409.0473)
