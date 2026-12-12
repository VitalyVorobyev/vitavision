---
title: "RetinaNet"
date: 2026-12-12
summary: "One-stage anchor-based CNN object detector on a ResNet-FPN backbone, trained on all ~100k anchors per image with the focal loss, which down-weights easy background anchors and lifts one-stage COCO accuracy to two-stage levels (39.1 AP test-dev)."
tags: ["deep-learning", "dense-prediction", "multi-scale"]
domain: detection
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
prerequisites: [convolutional-neural-network, image-pyramid, non-maximum-suppression]
failureModes: []
relations:
  - type: compared_with
    target: faster-rcnn
    confidence: medium
    caution: "One-stage vs two-stage peers; the paper's headline comparison is Faster R-CNN with FPN (Table 2)."
  - type: compared_with
    target: yolo-v1
    confidence: medium
    caution: "Paper positions YOLO and SSD as speed-tuned one-stage detectors trailing in accuracy; its tables report YOLOv2, not YOLOv1."
sources:
  primary: lin2017-retinanet
  references:
    - lin2017-fpn
    - he2016-resnet
    - ren2015-faster
  notes: |
    Focal loss (Eqs. 1-5): FL(p_t) = -alpha_t (1-p_t)^gamma log(p_t); gamma = 2, alpha = 0.25
    (Table 1b, §4.1). Prior bias b = -log((1-pi)/pi), pi = 0.01 (§3.3, §4.1).
    FPN levels P3-P7, C = 256, A = 9 anchors per level, areas 32^2 to 512^2 (§4).
    COCO test-dev AP 39.1 for ResNet-101-FPN at 800 px (Table 2); Faster R-CNN w FPN 36.2.
    FL 36.0 vs best OHEM 32.8 AP (Table 1d). RetinaNet-101-600 runs in 122 ms (Table 1e, §5.2).
implementations:
  - role: official
    repo: https://github.com/facebookresearch/Detectron
    commit: 04155a01a6ea68f22ac27c79a822066457941ece
    framework: other
    license: Apache-2.0
  - role: community
    repo: https://github.com/facebookresearch/detectron2
    commit: d1e04565d3bec8719335b88be9e9b961bf3ec464
    framework: pytorch
    license: Apache-2.0
draft: false
---

# Motivation

Takes an RGB image of variable size (variants trained and tested at a fixed shorter side of 400 to 800 px; ablations use 600 px) and produces axis-aligned bounding boxes, each with a class label from the $K$ COCO classes, in a single fully convolutional pass with no proposal stage. The distinguishing property is the focal loss: dense detectors evaluate $10^4$ to $10^5$ candidate locations per image, almost all background, and the paper identifies this foreground/background imbalance (e.g. 1:1000) as the central cause of the accuracy gap to two-stage detectors. Reshaping cross-entropy to down-weight easy examples allows training on all anchors without sampling (Abstract, §1, §3).

# Architecture

**Family & shape.** One-stage CNN detector. Backbone: ResNet-50 or ResNet-101 pretrained on ImageNet-1k, with a Feature Pyramid Network producing levels P3 to P7, each with $C = 256$ channels. P3 to P5 are computed from C3 to C5; P6 is a $3 \times 3$ stride-2 convolution on C5 and P7 applies ReLU and a $3 \times 3$ stride-2 convolution to P6; P2 is not used (§4, footnote 2). Two subnets are attached to every level and output, per spatial location, $KA$ class probabilities and $4A$ box offsets (§4).

**Blocks.** Each level carries $A = 9$ anchors: 3 aspect ratios $\{1{:}2, 1{:}1, 2{:}1\}$ times 3 scales $\{2^0, 2^{1/3}, 2^{2/3}\}$, with areas from $32^2$ to $512^2$ on P3 to P7, covering 32 to 813 px in the input (§4). An anchor is foreground at IoU $\ge 0.5$, background at IoU in $[0, 0.4)$, and ignored in $[0.4, 0.5)$. The classification subnet is four $3 \times 3$ convolutions of 256 filters with ReLU, then a $3 \times 3$ convolution with $KA$ filters and sigmoid. The box subnet has the same shape ending in $4A$ linear outputs; it is class-agnostic and shares no parameters with the classification subnet (§4). The final classification convolution is initialised with bias $b = -\log((1-\pi)/\pi)$, $\pi = 0.01$, so every anchor initially predicts foreground probability about $0.01$ (§3.3, §4.1). Other new convolutions use zero bias and Gaussian weights with $\sigma = 0.01$ (§4.1).

:::definition[Focal loss]
Cross-entropy scaled by a modulating factor $(1 - p_t)^\gamma$ that vanishes for confidently classified examples. Here $p_t = p$ for $y = 1$ and $p_t = 1 - p$ otherwise; $\gamma = 0$ recovers $\alpha$-balanced cross-entropy (Eqs. 2 to 5). With $\gamma = 2$, an anchor with $p_t = 0.9$ has 100 times lower loss than under cross-entropy, and about 1000 times lower at $p_t \approx 0.968$ (§3.2).

$$\mathrm{FL}(p_t) = -\alpha_t (1 - p_t)^\gamma \log(p_t)$$
:::

The loss for the classification head, summed over all anchors:

```python
import torch
import torch.nn.functional as F

def sigmoid_focal_loss(logits, targets, alpha=0.25, gamma=2.0):
    # logits, targets: (num_anchors, K); targets in {0, 1}
    p = torch.sigmoid(logits)
    ce = F.binary_cross_entropy_with_logits(logits, targets, reduction="none")
    p_t = p * targets + (1 - p) * (1 - targets)
    alpha_t = alpha * targets + (1 - alpha) * (1 - targets)
    return (alpha_t * (1 - p_t) ** gamma * ce).sum()
    # normalised by the number of anchors assigned to a ground-truth box (§4.1)
```

**Training.** Focal loss on all about 100k anchors of each image, with no sub-sampling, summed and normalised by the number of anchors assigned to a ground-truth box; smooth-L1 loss on box regression (§4.1). SGD on 8 GPUs, 16 images per minibatch, 90k iterations, learning rate 0.01 divided by 10 at 60k and 80k, weight decay $10^{-4}$, momentum 0.9, horizontal flip as the only augmentation (§4.1). Inference decodes the top 1k predictions per level above a 0.05 score threshold and merges levels with NMS at IoU 0.5 (§4.1). Headline: ResNet-101-FPN at 800 px, trained with scale jitter and 1.5 times longer, reaches 39.1 AP on COCO test-dev (Table 2), against 36.2 AP for Faster R-CNN with FPN. The $\gamma = 2$, $\alpha = 0.25$ setting gives 34.0 AP against 31.1 AP for the best $\alpha$-balanced cross-entropy on ResNet-50-FPN, 600 px, minival (Table 1b).

**Complexity.** The paper reports latency rather than parameter count or FLOPs: ResNet-101-FPN at 600 px runs in 122 ms per image and the 800 px model in 198 ms (Table 1e), against 172 ms for Faster R-CNN with FPN (Figure 2, §5.2), all measured on an Nvidia M40 GPU.

# Implementations

Detectron is the official Facebook AI Research release; Detectron2 is the PyTorch successor with RetinaNet configurations.

# Assessment

**Novelty.**

- Identifies class imbalance during training as the cause of the one-stage accuracy gap, and addresses it in the loss rather than by sampling (contrast to OHEM and to the two-stage proposal-and-sample pipeline of Faster R-CNN).
- Introduces the focal loss, a $(1 - p_t)^\gamma$ modulation of cross-entropy; the paper states the exact form is not crucial and other instantiations reach similar results (§1, §3.2; online appendix, Appendix A of the arXiv version).
- Introduces the prior-probability initialisation $\pi = 0.01$ of the classification output layer; without it, training with cross-entropy diverges (§3.3, §5.1).
- The architecture combines existing parts, namely RPN-style anchors, FPN and ResNet, and the paper attributes its results to the loss rather than the network design (§2).

**Strengths.**

- 39.1 AP on COCO test-dev with ResNet-101-FPN at 800 px, versus 36.2 for Faster R-CNN with FPN, 31.2 for SSD513 and 21.6 for YOLOv2 (Table 2, 2017).
- Focal loss reaches 36.0 AP against 32.8 AP for the best OHEM setting on ResNet-101-FPN (Table 1d).
- RetinaNet-101-600 matches Faster R-CNN with FPN accuracy (36.0 vs 36.2 AP) at 122 ms vs 172 ms (Table 1e, Table 2, §5.2).
- Robust to the focusing parameter: $\gamma \in [0.5, 5]$ works well (§4.1), whereas $\alpha$-balanced cross-entropy collapses to 0 AP at $\alpha = 0.10$ (Table 1a).

**Limitations.**

- Small objects trail: APS 21.8 against APM 42.7 and APL 50.2 for RetinaNet-101-800 (Table 2); the high-resolution P2 level is omitted for compute (footnote 2).
- Not a high-frame-rate design; the paper leaves frame rates beyond the ResNet-FPN regime to specialised networks (§5.2).
- Anchor design matters: one square anchor per location gives 30.3 AP against 34.0 AP for 9 anchors (Table 1c).
- $\gamma$ and $\alpha$ were tuned on COCO minival only, and $\alpha$ must be set jointly with $\gamma$ (Table 1a, 1b); balanced class distributions are not tested.

# References

1. Lin, Goyal, Girshick, He, Dollár. *Focal Loss for Dense Object Detection.* ICCV, 2017. [arXiv 1708.02002](https://arxiv.org/abs/1708.02002)
2. Lin, Dollár, Girshick, He, Hariharan, Belongie. *Feature Pyramid Networks for Object Detection.* CVPR, 2017. (The multi-scale backbone neck.)
3. He, Zhang, Ren, Sun. *Deep Residual Learning for Image Recognition.* CVPR, 2016. (ResNet-50 and ResNet-101 backbones.)
4. Ren, He, Girshick, Sun. *Faster R-CNN: Towards Real-Time Object Detection with Region Proposal Networks.* NeurIPS, 2015. (Source of the anchor concept.)
