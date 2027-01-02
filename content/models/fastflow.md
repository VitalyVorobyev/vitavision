---
title: "FastFlow"
date: 2027-01-02
summary: "Anomaly detection and localisation by a convolutional normalizing flow that maps frozen ImageNet features to a standard normal distribution; one flow per category is trained on normal images, and low likelihood marks an anomaly."
tags: ["deep-learning", "probabilistic", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
params: "Flow only, added to a frozen backbone: 41.3M with Wide-ResNet50-2, 14.8M with CaiT-M48 (Table 1)."
prerequisites:
  - visual-anomaly-detection
  - convolutional-neural-network
relations:
  - type: compared_with
    target: patchcore
    confidence: medium
    caution: "Same task and frozen backbones; FastFlow trains a flow per category, PatchCore stores features. Origin of the PatchCore figures in the FastFlow tables is not stated."
sources:
  primary: yu2021-fastflow
  references:
    - roth2022-patchcore
    - batzner2023-efficientad
    - bergmann2019-mvtec-ad
  notes: |
    Yu et al. (arXiv:2111.07677v2): Eqs. 1-3, Fig. 2, §§3.2-3.3, 4.7, 6,
    7; Tables 1, 2, 5, 6. The training loss on the page is derived from
    Eq. 2; the paper states none. The flow step follows Fig. 2(b), which
    has two exponential couplings; Eq. 3 has one without exponential.

    This page hosts the `## When to choose FastFlow over PatchCore`
    comparison. Its table is from Batzner et al., Tables 1, 2 and 12;
    the text below it also uses Tables 13, 14 and 16 and Appendix F.
implementations:
  - role: community
    repo: https://github.com/open-edge-platform/anomalib
    commit: 9d1753d9a040190fd83d941fe401f8d1f0d888d4
    framework: pytorch
    license: Apache-2.0
  - role: community
    repo: https://github.com/gathierry/FastFlow
    commit: 2cf1f2f4c562a7f13cfb1959e3afe5df2f2d2565
    framework: pytorch
    license: Apache-2.0
---
# Motivation

FastFlow detects and localises anomalies with a model of normal appearance only. Input: an image. Output: an anomaly map and an image-level score. A frozen ImageNet-pretrained network provides feature maps, and a normalizing flow maps them to a standard normal distribution; features of low likelihood count as anomalous. The flow is built from convolutions and keeps the two spatial dimensions, so one pass scores all positions, without flattening the feature map, sliding a window or searching stored features. One flow is trained per category.

# Architecture

**Family & shape.** Density estimation with a 2D normalizing flow on frozen features. The flow is invertible, so its output $z$ has the shape of the feature map it receives. Table 6 of the paper lists four backbones:

| Backbone | Input side | Feature blocks | Feature-map sides | Flow steps |
|---|---|---|---|---|
| CaiT-M48-distilled | 448 | 40 | 28 | 20 |
| DeiT-base-distilled | 384 | 7 | 24 | 20 |
| ResNet18 | 256 | 1, 2, 3 | 64, 32, 16 | 8 |
| Wide-ResNet50-2 | 256 | 1, 2, 3 | 64, 32, 16 | 8 |

A vision transformer contributes one block. A ResNet contributes three scales, each with its own flow, and the three results are averaged.

**Blocks.** The flow $z=(f_K\circ\cdots\circ f_1)(x)$ is trained through the change of variables.

:::definition[Change of variables]
For a bijection $z=f_\theta(x)$ with $z\sim\mathcal N(0,I)$, the log-density of a feature tensor $x$ is

$$
\log p_X(x)=\log p_Z(f_\theta(x))+\log\Big|\det\frac{\partial f_\theta(x)}{\partial x}\Big|.
$$
:::

One flow step, as drawn in Fig. 2(b), applies ActNorm (a scale and shift per channel) and a channel permutation, splits the channels into halves $y_a, y_b$, and applies two affine couplings.

:::definition[Flow step]
The subnets $(s_1,b_1)$ and $(s_2,b_2)$ are small convolutional networks:

$$
\begin{aligned}
y'_b &= y_b\odot e^{s_1(y_a)}+b_1(y_a),\\
y'_a &= y_a\odot e^{s_2(y'_b)}+b_2(y'_b).
\end{aligned}
$$

With $a_c$ the ActNorm scale of channel $c$, and the last two sums running over all elements, the log-determinant on an $H\times W$ map is

$$
\log|\det|=HW\sum_c\log|a_c|+\sum s_1+\sum s_2 .
$$
:::

The inverse undoes the second coupling first. Eq. 3 of the paper is a shorter form, $y'_a=y_a$, $y'_b=s(y_a)\odot y_b+b(y_a)$, with one coupling and no exponential.

Each subnet is convolution, ReLU, convolution. Steps with $3\times3$ and $1\times1$ kernels alternate for CaiT, DeiT and Wide-ResNet50-2; ResNet18 uses $3\times3$ only. The hidden width, as a ratio to the subnet's input and output channels, is 0.16 for CaiT and 1.0 for Wide-ResNet50-2.

The flow step with its inverse and log-determinant. The bound $2\tanh(s/2)$ on the exponent is a choice of this sketch; the paper states no clamping and no initialisation.

```python
import torch


def scale_shift(net, x, clamp=2.0):
    b, s = net(x).chunk(2, dim=1)  # the subnet returns 2 values per target channel
    return clamp * torch.tanh(s / clamp), b  # soft clamp of the exponent


def flow_step(y, log_a, shift, perm, net_b, net_a):
    """y [N, C, H, W], C >= 2; log_a, shift [1, C, 1, 1]. Returns z, log|det dz/dy| [N]."""
    y = (y * log_a.exp() + shift)[:, perm]  # ActNorm, channel permutation
    ya, yb = y.tensor_split(2, dim=1)
    s1, b1 = scale_shift(net_b, ya)
    yb = yb * s1.exp() + b1
    s2, b2 = scale_shift(net_a, yb)
    ya = ya * s2.exp() + b2
    h, w = y.shape[-2:]
    logdet = h * w * log_a.sum() + s1.sum((1, 2, 3)) + s2.sum((1, 2, 3))
    return torch.cat([ya, yb], dim=1), logdet


def flow_step_inverse(z, log_a, shift, perm, net_b, net_a):
    ya, yb = z.tensor_split(2, dim=1)
    s2, b2 = scale_shift(net_a, yb)  # the second coupling is undone first
    ya = (ya - b2) * (-s2).exp()
    s1, b1 = scale_shift(net_b, ya)
    yb = (yb - b1) * (-s1).exp()
    y = torch.cat([ya, yb], dim=1)[:, torch.argsort(perm)]
    return (y - shift) * (-log_a).exp()
```

**Anomaly map.** The paper sums the "two-dimensional probabilities" over the channels and upsamples the result bilinearly. It does not say how low likelihood becomes a high anomaly value, and it gives no image score. A common convention, not taken from the paper, is the map $\tfrac12\sum_c z_c(h,w)^2$ and its maximum as the image score. This map is $-\log p_Z$ per position without the constant, and it leaves out the log-determinant. It should stay in log space: with 768 channels a typical $\log p_Z$ is about $-1090$, whose exponential is zero even in double precision.

**Training.** The paper states no training loss. Maximising the likelihood above, for a $C\times H\times W$ feature map and without the constant $\tfrac{CHW}{2}\log 2\pi$, is the same as minimising

$$
\mathcal L(x)=\tfrac12\lVert z\rVert_2^2-\log\Big|\det\frac{\partial z}{\partial x}\Big| .
$$

The backbone is frozen. Only normal images are used, and each category has its own model. Adam runs for 500 epochs with learning rate $10^{-3}$, weight decay $10^{-5}$ and batch size 32. Augmentation is horizontal flip, vertical flip and rotation with probabilities 0.5, 0.3 and 0.7; the authors note that some categories do not tolerate strong augmentation, and do not list the choice per category. The paper does not state how the reported epoch was chosen. It sets no threshold, since its only metric is AUROC.

On MVTec AD, mean over 15 categories, CaiT-M48 at $448\times448$ reaches 99.4 % image and 98.5 % pixel AUROC. Wide-ResNet50-2 at $256\times256$ reaches 99.3 % and 98.1 % (Table 1).

**Complexity.** On a GTX 1080 Ti with a Xeon E5-2680 v4, the flow adds 34 ms and 41.3 M parameters to Wide-ResNet50-2, for 21.8 images per second in total. It adds 9 ms and 14.8 M to CaiT-M48, for 3.08 images per second (Table 1). The batch size is not stated.

# Implementations

The paper names no code repository. Both entries are unofficial, third-party implementations; the model in anomalib derives from the repository of `gathierry`. The figures below are their own and are not the paper's.

At the pinned commit, anomalib uses one coupling per step, not two as in Fig. 2(b), bounds the exponent with clamp 2, and adds a trainable LayerNorm on ResNet features. It optimises with Adam at learning rate $10^{-3}$ and weight decay $10^{-5}$. Its map is $-\exp(-\tfrac12\,\mathrm{mean}_c z_c^2)$, averaged over the scales, and its image score is the maximum. Its README reports 96.3 % image and 97.9 % pixel AUROC on MVTec AD with Wide-ResNet50-2, seed 0, with early stopping, which according to Batzner et al. tunes the training duration on test images. The README of `gathierry/FastFlow` reports 97.2 % pixel AUROC for Wide-ResNet50-2 at the last epoch and 98.3 % at the best epoch.

# Assessment

**Novelty.**

- Applies the normalizing flow to the feature map as a 2D tensor with convolutional subnets, so each output value keeps a position and the anomaly map comes directly from $z$.
- Alternates $3\times3$ and $1\times1$ subnets. With Wide-ResNet50-2 on MVTec AD this gives 99.3 % image and 98.1 % pixel AUROC with 41.3 M parameters, against 98.2 % and 97.6 % with 74.4 M for $3\times3$ only (Table 5).
- Works on frozen features of both convolutional networks and vision transformers.

**Strengths.**

- In the authors' Table 1 on MVTec AD with Wide-ResNet50-2, FastFlow has image and pixel AUROC of 99.3 % and 98.1 %, [PatchCore](/atlas/patchcore) 99.1 % and 98.1 %, and CFLOW 98.3 % and 98.6 %. The origin of the other methods' accuracy figures is not stated.
- In the same table and on the same GPU, the total rate with Wide-ResNet50-2 is 21.8 images per second for FastFlow, 14.9 for CFLOW and 5.88 for PatchCore, whose coreset percentage is not given.
- One pass of the backbone and the flow yields the whole map.

**Limitations.**

- Every category needs its own flow, trained for 500 epochs in the authors' schedule.
- The authors' failure examples are missed small, unobtrusive anomalies and false detections on background content such as hair and dirt (Figs. 5-6). The lowest per-category image AUROC values are toothbrush, 94.4 %, and screw, 97.8 % (Table 2).
- The paper leaves open the loss, the sign of the map, the image score, and whether a step has one coupling or two, and no official code settles these points.
- The authors of EfficientAD ran the anomalib version with Wide-ResNet50-2, 200 training steps and no early stopping on test images. They report 96.9 % image AUROC on MVTec AD, 93.9 % on VisA and 79.2 % on MVTec LOCO (Batzner et al., Table 2).

## When to choose FastFlow over PatchCore

Both methods use frozen ImageNet features and are fitted on normal images of one category. FastFlow trains a flow on those features. [PatchCore](/atlas/patchcore) stores a coreset of them and scores a test patch by its nearest stored neighbour, with no gradient training.

The authors of [EfficientAD](/atlas/efficientad) measured both under one protocol (Batzner et al., Tables 1, 2 and 12). FastFlow is the anomalib implementation with Wide-ResNet50-2 and 200 training steps. PatchCore is the official code in its lowest-latency configuration: WideResNet-101, a 1 % coreset and $224\times224$ images, here without centre crop. Accuracy values are means over categories, in %. Latency is at batch size 1 and throughput at batch size 16, on an RTX A6000.

| Measure | FastFlow | PatchCore |
|---|---|---|
| Image AUROC, MVTec AD | 96.9 | 98.7 |
| Image AUROC, VisA | 93.9 | 94.3 |
| Image AUROC, MVTec LOCO | 79.2 | 80.3 |
| AU-PRO up to 30 % FPR, MVTec AD | 92.5 | 92.7 |
| AU-PRO up to 30 % FPR, VisA | 86.8 | 79.7 |
| AU-sPRO up to 30 % FPR, MVTec LOCO | 80.3 | 70.4 |
| Latency | 17 ms | 32 ms |
| Throughput | 120 images/s | 76 images/s |

In this test PatchCore is ahead in image-level detection on all three data sets. FastFlow is ahead in localisation on VisA and MVTec LOCO and takes about half the time per image. On MVTec AD the two are close in localisation, and the order depends on the metric (Tables 12-14). The lead on MVTec LOCO comes from structural anomalies, 84.2 against 64.3; on logical ones the values are 76.5 and 76.6. The same authors also find a large amount of noise, that is, false positive detections, in the anomaly maps of FastFlow (Appendix F). PatchCore's three-backbone ensemble detects better still on MVTec AD and VisA, at 99.3 % and 97.7 %, but takes 148 ms per image.

The FastFlow of this test is a third-party implementation, trained for 200 steps instead of the authors' 500 epochs. Its MVTec AD detection figure is 2.4 points below the 99.3 % that the FastFlow authors report for the same backbone. Their own tables put FastFlow at or above PatchCore in both AUROC values for all three backbones they compare (Table 1), but do not state where the PatchCore accuracy figures come from.

Choose FastFlow when localisation and latency matter most and a training run per category is acceptable. The size of the flow does not depend on the number of normal images, but it is not the smaller model: it has 41.3 M parameters with Wide-ResNet50-2, while a 1 % coreset for 450 normal images holds 3 M values (Batzner et al., Table 16). Choose PatchCore when image-level detection has priority, when a category must be added without gradient training, or when only a few normal images exist: with a 25 % coreset, Roth et al. report 91.0 % image AUROC on MVTec AD from 5 images and 95.5 % from 16 (Table S5). The FastFlow paper has no such test. PatchCore also has official code, with which the EfficientAD authors reproduced the published results before they disabled the centre crop.

# References

1. Yu, J., Zheng, Y., Wang, X., Li, W., Wu, Y., Zhao, R., & Wu, L. *FastFlow: Unsupervised Anomaly Detection and Localization via 2D Normalizing Flows.* arXiv 2111.07677, 2021. [arxiv](https://arxiv.org/abs/2111.07677)
2. Roth, K., Pemula, L., Zepeda, J., Schölkopf, B., Brox, T., & Gehler, P. *Towards Total Recall in Industrial Anomaly Detection.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2106.08265)
3. Batzner, K., Heckler, L., & König, R. *EfficientAD: Accurate Visual Anomaly Detection at Millisecond-Level Latencies.* WACV, 2024. [arxiv](https://arxiv.org/abs/2303.14535)
4. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *MVTec AD: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [cvf](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
