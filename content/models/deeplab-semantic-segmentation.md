---
title: "DeepLab"
date: 2026-05-11
summary: "Dense semantic segmentation by repurposing an ImageNet classifier with atrous (dilated) convolution to preserve spatial resolution, an Atrous Spatial Pyramid Pooling head for multi-scale context, and a fully-connected CRF post-processor for boundary refinement — state of the art on PASCAL VOC 2012 at publication (79.7% test mIoU)."
tags: ["dense-prediction", "deep-learning"]
domain: segmentation
tasks: [image-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
prerequisites: []
failureModes: []
relations:
  - type: compared_with
    target: unet-segmentation
    confidence: medium
    caution: "Same task, different mechanism — atrous backbone + multi-scale head + dense CRF vs symmetric encoder-decoder with skip concatenation."
  - type: feeds_into
    target: mobilenetv3
    confidence: medium
    caution: "LR-ASPP is a lite, reduced reuse of DeepLab's ASPP as MobileNetV3's segmentation head."
sources:
  primary: chen2018-deeplab
  references:
    - long2015-fcn
    - ronneberger2015-unet
    - he2016-resnet
  notes: |
    1-D atrous convolution: y[i] = Σ_k x[i + r·k] w[k] (Eq. 1, §3.1). Effective
    receptive size k_e = k + (k-1)(r-1). Output stride 8 via stride-1 last two
    pools + atrous r=2 and r=4, followed by 8× bilinear upsampling (§3.1).
    ASPP-L head: four parallel 3×3 atrous convs at rates {6,12,18,24} summed
    (§4.1.2). ASPP-S uses {2,4,8,12}. Dense CRF pairwise potential (Eqs. 2-3,
    §3.3): bilateral appearance kernel (σ_α, σ_β) + spatial smoothness kernel
    (σ_γ); 10 mean-field iterations; fixed w_2=3, σ_γ=3; cross-validation on
    100 VOC val images. Training v2: SGD momentum 0.9, weight decay 5e-4,
    "poly" LR (init 0.001 / 0.01 classifier), batch 10, 20K iterations
    (§4.1.2); multi-scale fusion {0.5, 0.75, 1}. Headline: 79.7% VOC test mIoU
    (Table V), 77.69% val (Table IV), 45.7% PASCAL-Context (Table VI), 64.94%
    PASCAL-Person-Part (Table VII), 70.4% Cityscapes test (Table VIII). 8 FPS
    Titan X / 0.5 s CRF per image (§1). Trainaug 10,582 images (§4.1).
implementations:
  - role: official
    repo: https://github.com/jay-mahadeokar/deeplab-public-ver2
    commit: 071ef5a59aad8d9e6e1f5b8dff3d7a5c984a3d3a
    framework: caffe
    license: BSD-2-Clause
  - role: community
    repo: https://github.com/kazuto1011/deeplab-pytorch
    commit: 4219467fa5de07985f834f1bd8c04c186dc8f6d8
    framework: pytorch
    license: MIT
draft: false
---

# Motivation

Dense pixel-wise classification assigns a class label to every pixel of an arbitrary-resolution RGB image and produces per-pixel $K$-way class probabilities at the original input resolution. Three structural problems arise when applying ImageNet-pretrained classifiers to this task: repeated strided pooling destroys spatial resolution; objects appear at multiple scales without explicit handling; and CNN spatial invariance over-smooths segment boundaries. DeepLab (v1/v2) addresses all three in a single pipeline: atrous (dilated) convolution repurposes the backbone for dense prediction by enlarging the receptive field without discarding spatial resolution or adding parameters; Atrous Spatial Pyramid Pooling (ASPP) captures multi-scale context in a single feed-forward pass through parallel atrous branches at four rates; and a fully-connected dense CRF post-processor refines boundary placement using pairwise Gaussian potentials over all pixel pairs.

# Architecture

**Family & shape.** CNN encoder with an ASPP multi-scale head and a bilateral dense-CRF post-processor. Input $H \times W \times 3$ RGB. Output $H \times W \times K$ per-pixel class probability scores at the original input resolution. Backbone: VGG-16 (DeepLab v1) or ResNet-101 (DeepLab v2 headline).

**Blocks.**

*(a) Atrous convolution.* The 1-D atrous convolution is defined as

$$y[i] = \sum_{k=1}^{K} x[i + r \cdot k]\, w[k] \quad \text{(Eq. 1, §3.1)}$$

where $r$ is the atrous rate. A $k \times k$ filter dilated at rate $r$ has effective receptive size $k_e = k + (k-1)(r-1)$ with no additional parameters.

*(b) Output-stride-8 backbone.* The last two strided max-pooling layers are set to stride 1; downstream convolutions are replaced with atrous convolutions at rates $r=2$ (pool5 region) and $r=4$ (subsequent convolutions). This chain reduces the output stride from 32 to 8 — an $8 \times$ bilinear upsampling then restores the input resolution (§3.1, Figure 1).

*(c) ASPP head (DeepLab v2 / ASPP-L).* Four parallel $3 \times 3$ atrous convolutions operate on the same output-stride-8 feature map at rates $r \in \{6, 12, 18, 24\}$. In the VGG-16 variant each branch is fc6 ($3 \times 3$ atrous) $\to$ fc7 ($1 \times 1$) $\to$ fc8 ($1 \times 1$, $K$ class logits), and the four branch outputs are summed (§4.1.2, Fig. 7(b)); the paper does not give the ResNet-101 branch structure. This is the ASPP-L variant; ASPP-S uses $r \in \{2, 4, 8, 12\}$ (§4.1.2).

*(d) Upsampling.* Bilinear interpolation by $8 \times$ restores the output to $H \times W \times K$ (§3.1).

A simplified PyTorch sketch of the ASPP module (one $3 \times 3$ atrous layer per branch, without the per-branch fc7/fc8 $1 \times 1$ layers of the paper's VGG-16 branches):

```python
import torch
import torch.nn as nn

class ASPP(nn.Module):
    """ASPP-L: four parallel atrous 3×3 convs at rates {6,12,18,24}, summed."""

    def __init__(self, in_channels: int, num_classes: int) -> None:
        super().__init__()
        rates = [6, 12, 18, 24]
        self.branches = nn.ModuleList([
            nn.Conv2d(
                in_channels, num_classes,
                kernel_size=3,
                padding=r,
                dilation=r,
                bias=True,
            )
            for r in rates
        ])

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        out = self.branches[0](x)
        for branch in self.branches[1:]:
            out = out + branch(x)
        return out
```

**Training.** Dataset: PASCAL VOC 2012 segmentation benchmark, trainaug split of 10,582 images (§4.1). Loss: per-pixel cross-entropy on the stride-8 score map against ground truth subsampled by 8 (§4). Schedule: SGD with momentum 0.9, weight decay $5 \times 10^{-4}$, initial learning rate 0.001 (0.01 for the final classifier layer) (§4.1.1); "poly" learning rate $\text{LR} \times (1 - \text{iter}/\text{max\_iter})^{0.9}$, batch size 10, 20,000 iterations (§4.1.2). Multi-scale inputs: scales $\{0.5, 0.75, 1\}$ with per-position maximum fusion of the score maps (§4.1.2). Augmentation: random rescaling of the input images from 0.5 to 1.5 during training. MS-COCO pre-training adds approximately 2 mIoU points on top of PASCAL VOC training.

Headline metrics (all figures from paper tables):

- PASCAL VOC 2012 **test mIoU: 79.7%** — DeepLab-ASPP, ResNet-101, MS-COCO pre-training, multi-scale input, dense CRF (Table V, §4.1).
- PASCAL VOC 2012 **val mIoU: 77.69%** — best val model with dense CRF (Table IV, §4.1.2).
- PASCAL-Context **mIoU: 45.7%** (59 classes + background; the paper does not name the evaluation split) (Table VI, §4.2).
- PASCAL-Person-Part **64.94%** — ResNet-101, multi-scale input, MS-COCO pre-training, augmentation, dense CRF (Table VII, §4.3).
- Cityscapes **test mIoU: 70.4%** — ResNet-101 DeepLab-CRF, official test set, train set only (Table VIII, §4.4).

:::definition[Dense CRF energy]
The pairwise potential of the fully-connected CRF (Eqs. 2–3, §3.3):

$$
\theta_{ij}(x_i, x_j) = \mu(x_i, x_j)\left[w_1 \exp\!\left(-\frac{\|p_i - p_j\|^2}{2\sigma_\alpha^2} - \frac{\|I_i - I_j\|^2}{2\sigma_\beta^2}\right) + w_2 \exp\!\left(-\frac{\|p_i - p_j\|^2}{2\sigma_\gamma^2}\right)\right]
$$

The bilateral appearance kernel (bandwidth $\sigma_\alpha$ for position, $\sigma_\beta$ for RGB colour) penalises label disagreement between nearby pixels of similar colour; the spatial smoothness kernel (bandwidth $\sigma_\gamma$) penalises disagreement between spatially close pixels regardless of colour. Mean-field inference runs for 10 iterations via the permutohedral lattice. Fixed defaults: $w_2 = 3$, $\sigma_\gamma = 3$; the remaining three parameters ($w_1$, $\sigma_\alpha$, $\sigma_\beta$) are cross-validated on 100 VOC val images (§4.1.1).
:::

**Complexity.** Per filter, atrous convolution adds no parameters and no operations per output position. Computing features at output stride 8 instead of 32 raises total computation in the later layers (the paper calls full-resolution atrous computation too costly and adopts a hybrid); parameters depend on the fc6/ASPP head (DeepLab-LargeFOV: 20.5M vs 134.3M for the direct VGG-16 adaptation, Table 1). Inference: 8 FPS on NVIDIA Titan X for the DCNN alone; dense CRF post-processing adds approximately 0.5 s on CPU per VOC image (§1).

# Implementations

The official Caffe v2 release was published on Bitbucket and is no longer available there; the same commit is preserved in the GitHub mirror `jay-mahadeokar/deeplab-public-ver2`. The unofficial PyTorch reimplementation `kazuto1011/deeplab-pytorch` covers the ResNet-101 model with trained weights for PASCAL VOC 2012 and COCO-Stuff, and reports 77.93% val mIoU with CRF on VOC 2012 against 77.69% for the official model.

# Assessment

**Novelty.**

- Repurposes ImageNet classifiers for dense prediction via **atrous convolution** that enlarges the receptive field without subsampling — in contrast to FCN, which retains strided downsampling and relies on learned deconvolution with skip-fusion to recover spatial detail.
- **ASPP** captures multi-scale context with a single feed-forward pass through four parallel atrous branches — in contrast to image-pyramid approaches that re-run the full network on rescaled inputs at multiple scales.
- Fully-connected dense CRF as a decoupled post-processor with Krähenbühl–Koltun mean-field inference — in contrast to short-range grid CRF approaches (4- or 8-connected) that cannot model long-range pairwise interactions.

**Strengths.**

- 79.7% PASCAL VOC 2012 test mIoU with ResNet-101 backbone, ASPP-L head, MS-COCO pre-training, multi-scale input, and dense CRF — Table V; top of the PASCAL VOC 2012 leaderboard at publication (§4.1).
- 45.7% PASCAL-Context mIoU on a 60-class labelling — Table VI; outperforms FCN and other contemporary methods at publication.
- Atrous convolution adds no parameters and no per-position operations relative to the standard convolution it replaces — a direct consequence of the Eq. 1 reformulation.
- Dense CRF post-processing tightens object boundaries that the CNN over-smooths — applied on top of the DCNN unary potentials at inference time and cross-validated against a fixed network on 100 VOC val images (§4.1.1).

**Limitations.**

- **Delicate structures** (e.g. bicycle and chair parts; §4.5): the DCNN unary term is not confident enough there, and the dense CRF cannot recover them. The authors suggest an encoder-decoder structure as a possible remedy.
- **Instance-level distinctions impossible**: semantic segmentation only — two adjacent same-class instances cannot be separated. The paper treats instance segmentation as a separate line of research (§2).
- **Decoupled CRF and DCNN training**: CRF parameters are cross-validated against a fixed DCNN on 100 VOC val images; end-to-end joint training of unary and pairwise terms is left to contemporaneous work (CRF-as-RNN).
- **Caffe-only official build**: the paper authors' release (BSD-2-Clause) is a Caffe fork; PyTorch integration relies on community ports such as the MIT-licensed `kazuto1011/deeplab-pytorch`. Both licenses are permissive — this is a portability caveat, not a license restriction.

# References

1. L. Chen, G. Papandreou, I. Kokkinos, K. Murphy, A. Yuille. *DeepLab: Semantic Image Segmentation with Deep Convolutional Nets, Atrous Convolution, and Fully Connected CRFs.* IEEE TPAMI, 2018. [arXiv 1606.00915](https://arxiv.org/abs/1606.00915)
2. J. Long, E. Shelhamer, T. Darrell. *Fully Convolutional Networks for Semantic Segmentation.* CVPR, 2015. [arXiv 1411.4038](https://arxiv.org/abs/1411.4038)
3. O. Ronneberger, P. Fischer, T. Brox. *U-Net: Convolutional Networks for Biomedical Image Segmentation.* MICCAI, 2015. [arXiv 1505.04597](https://arxiv.org/abs/1505.04597)
4. P. Krähenbühl, V. Koltun. *Efficient Inference in Fully Connected CRFs with Gaussian Edge Potentials.* NeurIPS, 2011.
5. K. Simonyan, A. Zisserman. *Very Deep Convolutional Networks for Large-Scale Image Recognition.* ICLR, 2015. [arXiv 1409.1556](https://arxiv.org/abs/1409.1556)
