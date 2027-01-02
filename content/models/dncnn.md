---
title: "DnCNN"
date: 2027-01-02
summary: "Plain convolutional network that takes a noisy image, predicts the noise and subtracts it, trained on synthetic additive Gaussian noise at one level or over a range of levels."
tags: ["deep-learning", "dense-prediction"]
domain: image-formation
tasks: [image-denoising]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
params: "0.55M convolution weights (17 layers, grey)"
prerequisites: [image-denoising, convolutional-neural-network, normalization]
failureModes: []
relations:
  - type: learned_alternative_of
    target: bm3d
    confidence: medium
    caution: "About 0.6 dB higher PSNR than BM3D on BSD68 with synthetic Gaussian noise; BM3D stays ahead on the repetitive texture of Barbara."
sources:
  primary: zhang2017-dncnn
  references:
    - simonyan2014-vgg
    - he2016-resnet
    - ioffe2015-batchnorm
    - dabov2007-bm3d
  notes: |
    §III-A receptive field (2D+1) and depths 17 and 20. §III-B layer table,
    zero padding, loss (1). §III-C and Fig. 2 ablation. §III-D link to
    one-stage TNRD. §IV-A training settings and data. Table II (BSD68),
    Table III (12 images), Table IV (run time), Table V (three tasks).
    Parameter counts are counted from the layer table, not reported.
implementations:
  - role: official
    repo: https://github.com/cszn/KAIR
    commit: fc1732f4a4514e42ce15e5b3a1e18c828af47a1e
    framework: pytorch
    license: MIT
draft: false
---

# Motivation

Remove additive noise from a single image. Input: a grey or colour image $y = x + v$, with clean image $x$ and noise $v$. Output: an estimate $\hat x = y - \mathcal{R}(y)$ of the same size, where the network $\mathcal{R}$ approximates $v$. The distinction from discriminative denoisers that map $y$ to $x$ is the target: DnCNN predicts the noise. The network has no noise-level input, so one set of weights trained over a range of levels performs blind [denoising](/atlas/image-denoising).

# Architecture

**Family & shape.** A feed-forward CNN without pooling. Input and output have size $H \times W \times c$, with $c = 1$ for grey and $c = 3$ for colour. The only skip connection subtracts the network output from the input.

**Blocks.** For depth $D$, all filters are $3 \times 3$:

| Layers | Operations | Filters |
|---|---|---|
| 1 | Conv + ReLU | 64, of size $3 \times 3 \times c$ |
| 2 to $D-1$ | Conv + [batch normalisation](/atlas/normalization) + ReLU | 64, of size $3 \times 3 \times 64$ |
| $D$ | Conv | $c$, of size $3 \times 3 \times 64$ |

Every convolution is padded with one pixel of zeros, so feature maps keep the input size. The authors report no boundary artifacts and give no measurement. The receptive field is $(2D+1) \times (2D+1)$ pixels: $35 \times 35$ at $D = 17$ and $41 \times 41$ at $D = 20$.

The depth is 17 for a known noise level (DnCNN-S). It is 20 for the blind grey model (DnCNN-B) and for the three-task model (DnCNN-3). The paper does not state the depth of the blind colour model (CDnCNN-B); the author's test script in KAIR uses 20.

```python
import torch
from torch import nn


class DnCNN(nn.Module):
    def __init__(self, depth=17, channels=1, width=64):
        super().__init__()
        assert depth >= 2
        layers = [nn.Conv2d(channels, width, 3, padding=1), nn.ReLU()]
        for _ in range(depth - 2):
            layers += [nn.Conv2d(width, width, 3, padding=1),
                       nn.BatchNorm2d(width), nn.ReLU()]
        layers.append(nn.Conv2d(width, channels, 3, padding=1))
        self.residual = nn.Sequential(*layers)

    def forward(self, y):             # y: (N, C, H, W), noisy
        return y - self.residual(y)   # one skip over the whole network


def loss(model, y, x):                # loss (1): summed over pixels, halved
    return (model(y) - x).pow(2).sum() / (2 * len(y))


@torch.no_grad()
def denoise(model, y):                # y scaled as in training, here [0, 1]
    model.eval()                      # running batch-norm statistics
    return model(y).clamp(0.0, 1.0)
```

The paper does not discuss the following points. They are implementation conventions:

- Batch normalisation uses its running statistics at test time.
- The input is scaled as in training. The author's code uses intensities in $[0,1]$, adds unclipped noise of standard deviation $\sigma/255$, rounds the output to 8 bits and computes PSNR with peak 255.
- The output is clipped to the valid range.
- The repository README notes that batch normalisation can be merged into the convolutions for inference.

**Training.** The target is the noise $y_i - x_i$, not the clean image.

:::definition[Residual loss]
Squared error between predicted and true noise, summed over pixels and averaged over $N$ noisy and clean patch pairs:

$$
\ell(\Theta) = \frac{1}{2N} \sum_{i=1}^{N} \left\| \mathcal{R}(y_i; \Theta) - (y_i - x_i) \right\|_F^2
$$
:::

DnCNN-3 starts from the weights of DnCNN-B, the other models from He initialisation. All use SGD with momentum $0.9$, weight decay $10^{-4}$, mini-batches of 128 and 50 epochs. The learning rate decays exponentially from $10^{-1}$ to $10^{-4}$. The paper's framework is MatConvNet. Noise levels $\sigma$ are on the 0 to 255 grey scale.

| Model | Depth | Training images | Patches | Degradation |
|---|---|---|---|---|
| DnCNN-S | 17 | 400, $180 \times 180$ | $128 \times 1600$, $40 \times 40$ | $\sigma = 15, 25, 50$, one network each |
| DnCNN-B | 20 | 400, $180 \times 180$ | $128 \times 3000$, $50 \times 50$ | $\sigma \in [0, 55]$ |
| CDnCNN-B | not stated | 432 colour | $128 \times 3000$, $50 \times 50$ | $\sigma \in [0, 55]$ |
| DnCNN-3 | 20 | 91 + 200 | $128 \times 8000$, $50 \times 50$ | noise $\sigma \in [0, 55]$; bicubic down- and upsampling by 2, 3, 4; JPEG quality 5 to 99 |

Average PSNR in dB on BSD68, 68 grey images outside the training set, with synthetic Gaussian noise (Table II):

| Method | $\sigma = 15$ | $\sigma = 25$ | $\sigma = 50$ |
|---|---|---|---|
| [BM3D](/atlas/bm3d) | 31.07 | 28.57 | 25.62 |
| DnCNN-S | 31.73 | 29.23 | 26.23 |
| DnCNN-B | 31.61 | 29.16 | 26.23 |

**Complexity.** The convolution weights number 554,112 ($D = 17$, grey), 664,704 ($D = 20$, grey) and 667,008 ($D = 20$, colour), counted from the layer table. Batch normalisation adds $128(D-2)$ scale and shift parameters. The convolutions take one multiply-accumulate per weight and pixel. For a $512 \times 512$ image at $\sigma = 25$, DnCNN-B takes $0.060$ s on an Nvidia Titan X and $4.11$ s on an Intel i7-5820K. BM3D takes $2.85$ s on that CPU (Table IV, Matlab; CPU to GPU transfer not counted).

# Implementations

The paper gives the address [cszn/DnCNN](https://github.com/cszn/DnCNN); that repository has no licence file. Its README recommends the author's KAIR for PyTorch, listed below, whose default training options differ from the paper (L1 loss, Adam, batch 64).

# Assessment

**Novelty.**

- Predicts the noise with one residual connection over the whole network, in contrast to the many residual blocks of [ResNet](/atlas/resnet). Residual prediction was already in use for super-resolution and demosaicking before ResNet.
- Adapts the [VGG](/atlas/vgg) design of stacked $3 \times 3$ convolutions, without pooling, to denoising.
- Motivates the design as a generalisation of one stage of trainable nonlinear reaction diffusion (TNRD), with ReLU, more layers and batch normalisation. The argument is not a proof about the trained network.
- The authors' ablation for this network and schedule (Fig. 2, $\sigma = 25$, 68 images, read from the plot): residual learning with batch normalisation is best under SGD and Adam, about 29.2 dB. Under Adam the three other variants end near 29.1 dB.

**Strengths.**

- About 0.6 dB above BM3D on BSD68 at all three noise levels (§IV-C, Table II).
- On 12 test images outside the training set, DnCNN-S averages 32.859 / 30.436 / 27.178 dB at $\sigma = 15, 25, 50$, against 32.372 / 29.969 / 26.722 dB for BM3D (Table III).
- DnCNN-B denoises without the noise level and reaches 26.23 dB on BSD68 at $\sigma = 50$, the same as the level-specific model (Table II).
- DnCNN-3 serves three tasks with one set of weights: 31.46 / 29.02 / 26.10 dB on BSD68 at $\sigma = 15, 25, 50$, and 0.23 to 0.48 dB above AR-CNN for JPEG deblocking on Classic5 and LIVE1 (Table V).

**Limitations.**

- On the repetitive texture of Barbara, BM3D is ahead of DnCNN-S at all three levels: 33.10 against 32.64 dB, 30.71 against 30.00 dB, 27.22 against 26.22 dB (Table III).
- Denoising is measured with synthetic white Gaussian noise. No PSNR on real-camera noise is reported.
- The blind models are trained for $\sigma \in [0, 55]$; higher levels are outside the training range. A level-specific model covers only its level.
- On the CPU, DnCNN is slower than BM3D (Table IV).

# References

1. K. Zhang, W. Zuo, Y. Chen, D. Meng, L. Zhang. *Beyond a Gaussian Denoiser: Residual Learning of Deep CNN for Image Denoising.* IEEE Transactions on Image Processing, 2017. [arXiv:1608.03981](https://arxiv.org/abs/1608.03981)
2. K. Simonyan, A. Zisserman. *Very Deep Convolutional Networks for Large-Scale Image Recognition.* ICLR, 2015. [arXiv:1409.1556](https://arxiv.org/abs/1409.1556)
3. K. He, X. Zhang, S. Ren, J. Sun. *Deep Residual Learning for Image Recognition.* CVPR, 2016. [arXiv:1512.03385](https://arxiv.org/abs/1512.03385)
4. S. Ioffe, C. Szegedy. *Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift.* ICML, 2015. [arXiv:1502.03167](https://arxiv.org/abs/1502.03167)
5. K. Dabov, A. Foi, V. Katkovnik, K. Egiazarian. *Image Denoising by Sparse 3-D Transform-Domain Collaborative Filtering.* IEEE Transactions on Image Processing, 2007. [PDF](https://webpages.tuni.fi/foi/GCF-BM3D/BM3D_TIP_2007.pdf)
