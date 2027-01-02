---
title: "CutPaste"
date: 2027-01-02
summary: "Anomaly detection from normal images only: a CNN learns to tell an image from the same image with a patch cut out and pasted elsewhere, and a Gaussian fitted to its features of normal images scores test images."
tags: ["deep-learning", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
noPublicImpl: true
params: "Not reported. ResNet-18 with an MLP head trained from scratch, or an ImageNet-pretrained EfficientNet-B4 that is fine-tuned."
prerequisites:
  - visual-anomaly-detection
  - self-supervised-learning
  - convolutional-neural-network
sources:
  primary: li2021-cutpaste
  references:
    - he2016-resnet
    - bergmann2019-mvtec-ad
    - bergmann2020-uninformed-students
    - liu2023-simplenet
  notes: |
    Li, Sohn, Yoon and Pfister (arXiv:2104.04015v1). Eq. 1 pretext loss,
    Eq. 2 Gaussian log-density, Eq. 3 patch loss. Augmentation ranges from
    Appendix A.2, training settings from A.1 and A.4, dense map from A.5,
    failure cases from B.1. Image AUC from Table 1, pixel AUC from Table 2,
    EfficientNet-B4 from Table 3, ablations from Tables 4-5.

    noPublicImpl is deliberate. The paper names no code repository. Read, not
    run: LilitYolyan/CutPaste (MIT, 0f342cc1) fits sklearn's KernelDensity with
    the default bandwidth, not Eq. 2, to 128-value head outputs of normal,
    CutPaste and scar images together, and in localisation training crops after
    the paste, not before it as in Eq. 3. Its README reports a mean image AUC
    of 75.3 (3-way). Runinho/pytorch-cutpaste (10d8bf71) fits a shrinkage
    Gaussian to pooled features of normal images, but has no LICENSE file and
    no localisation model; its README reports 91.0 (3-way).
---
# Motivation

CutPaste detects and localises local defects using only normal images of one object or texture category. Input: a test image. Output: an image-level anomaly score and, with a second patch-level model, a pixel map. A CNN learns features by telling a normal image from the same image with a small patch cut out and pasted elsewhere. A Gaussian fitted to the features of normal training images then scores test images. Rotation prediction, another pretext task, turns the whole image. The CutPaste task changes local appearance only and needs no anomalous example.

# Architecture

**Family & shape.** A CNN encoder, an MLP head on its average-pooled features and a linear classifier. The from-scratch model is ResNet-18 with $256 \times 256$ input. The transfer variant fine-tunes an ImageNet-pretrained EfficientNet-B4. After training, the top pooled features $f(x)$ are used (512 values for ResNet-18).

The setting is one-class, with one model per category. No anomalous or test image enters a training loss. The paper describes no validation split, early stopping, epoch selection or decision threshold. The schedule is fixed and the metric needs no threshold. Its hyperparameter studies report detection AUC on the benchmark.

**Blocks.** The synthetic anomaly is a patch of the training image, pasted back at a random place. It replaces the pixels there without blending.

| Quantity (Appendix A.2) | CutPaste | CutPaste-Scar |
|---|---|---|
| Size | area 0.02 to 0.15 of the image | width 2 to 16 px, length 10 to 25 px |
| Shape | aspect ratio in $(0.3, 1) \cup (1, 3.3)$ | long thin rectangle |
| Rotation | no range stated | $-45$ to $45$ degrees |

The patch is colour-jittered before pasting (brightness, contrast, saturation, hue, random order, maximum 0.1). The paper does not state the distributions inside these ranges. The sketch below is an own implementation. It draws uniformly and picks each aspect interval with probability one half. It rotates by nearest neighbour and jitters brightness only.

```python
import numpy as np


def cut_paste(rng, img, scar=False):
    """img: [H, W] or [H, W, C] floats in [0, 1], roughly square, 32 px or more per side."""
    H, W = img.shape[:2]
    if scar:
        h, w, t = rng.integers(10, 26), rng.integers(2, 17), np.deg2rad(rng.uniform(-45, 45))
    else:
        h, w, t = H + 1, W + 1, 0.0
        while not (0 < h <= H and 0 < w <= W):
            area = rng.uniform(0.02, 0.15) * H * W
            aspect = rng.uniform(*((0.3, 1.0) if rng.random() < 0.5 else (1.0, 3.3)))
            h, w = int(round(np.sqrt(area / aspect))), int(round(np.sqrt(area * aspect)))
    c, s = np.cos(t), np.sin(t)
    bh, bw = int(np.ceil(h * c + w * abs(s))), int(np.ceil(h * abs(s) + w * c))
    y, x = np.mgrid[0:bh, 0:bw] + 0.5 - np.array([bh / 2, bw / 2])[:, None, None]
    u, v = c * x + s * y, c * y - s * x              # coordinates in the unrotated patch
    inside = (np.abs(u) < w / 2) & (np.abs(v) < h / 2)
    pu = np.clip((u + w / 2).astype(int), 0, w - 1)  # nearest-neighbour lookup
    pv = np.clip((v + h / 2).astype(int), 0, h - 1)
    ys, xs = rng.integers(0, H - h + 1), rng.integers(0, W - w + 1)      # source
    yt, xt = rng.integers(0, H - bh + 1), rng.integers(0, W - bw + 1)    # target
    patch = np.clip(img[ys:ys + h, xs:xs + w] * rng.uniform(0.9, 1.1), 0, 1)
    out, mask = img.copy(), np.zeros((H, W), dtype=bool)
    out[yt:yt + bh, xt:xt + bw][inside] = patch[pv, pu][inside]
    mask[yt:yt + bh, xt:xt + bw] = inside
    return out, mask
```

A paste can leave a constant region unchanged while the sample still carries the anomaly label. Redrawing such samples is an implementation convention.

:::definition[CutPaste pretext loss]
$g$ is a binary classifier, $\mathbb{CE}$ the cross-entropy, $\mathcal{X}$ the normal training images and $CP$ the cut-and-paste operation.

$$
\mathcal{L}_{CP} = \mathbb{E}_{x\in\mathcal{X}}\big\{\mathbb{CE}(g(x),0) + \mathbb{CE}(g(CP(x)),1)\big\}.
$$
:::

The main model is a 3-way version with the classes normal, CutPaste and CutPaste-Scar. Its loss is not written out. Augmentations such as translation and colour jitter are applied to $x$ before $g$ or $CP$.

:::definition[Gaussian density score]
$\mu$ and $\Sigma$ are the mean and covariance of the features of normal training images. A low value marks an anomaly, so an anomaly score takes the negative.

$$
\log p_{\mathrm{gde}}(x) \propto -\tfrac12\,(f(x)-\mu)^{\top}\Sigma^{-1}(f(x)-\mu).
$$
:::

Categories have 60 to 391 training images, against 512 feature dimensions. The plain sample covariance of one feature per image is then singular. A shrinkage estimate or $\Sigma + \epsilon I$ is an implementation choice that the paper does not state. It names only scikit-learn for this step.

For localisation, the same task is trained on crops, with $c(x)$ a random crop:

$$
\mathbb{E}_{x\in\mathcal{X}}\big\{\mathbb{CE}(g(c(x)),0) + \mathbb{CE}(g(CP(c(x))),1)\big\}.
$$

The paper gives $64 \times 64$ patches for training (§4.2) and $32 \times 32$ patches with stride 4 for dense extraction (Appendix A.5), without commenting on the difference. Dense extraction yields $57 \times 57$ embeddings of 512 values. Each receives a Gaussian score. A stride-4 transposed convolution with a $32 \times 32$ Gaussian kernel upsamples the scores to $256 \times 256$. The kernel's standard deviation is not stated. Dividing by the response to a map of ones keeps the border from being damped (a convention).

The Gaussian is fitted per location for eight aligned object categories. One shared Gaussian serves hazelnut, screw and the textures. The paper says the better strategy depends on the category. It does not say on which data the choice was made. A per-location covariance is fitted from one sample per training image and needs the same regularisation.

**Training.** MVTec AD, normal images of one category, the same training hyperparameters for all categories.

| Setting | ResNet-18 from scratch (A.1) | EfficientNet-B4 (A.4) |
|---|---|---|
| Optimiser | SGD, momentum 0.9, weight decay 0.00003 | as in A.1 unless listed |
| Learning rate | 0.03, one cycle of cosine decay | 0.03 for the head, then 0.0001 for all layers |
| Batch size | 64 binary, 96 3-way | 24 |
| Length | 65k steps (256 "epochs" of 256 steps) | 10 epochs head only, then 64 epochs |
| Other | random translation and colour jitter | batch normalisation frozen in stage two |

Headline results on MVTec AD, mean over 15 categories:

- Image AUC 95.2 (standard error 0.6, 5 seeds), ResNet-18 from scratch, 3-way (Table 1).
- Image AUC 96.6, fine-tuned EfficientNet-B4, pooled features (Table 3). The same features without fine-tuning give 94.5. With level-7 features the two values are 97.1 and 96.8.
- Pixel AUC 96.0, patch-level model, 3-way (Table 2).

**Complexity.** The paper reports no parameter count, MLP size, running time, memory or GPU model.

# Implementations

No implementation is listed: the paper names no code repository. Of the unofficial PyTorch versions, `LilitYolyan/CutPaste` (MIT) scores with a kernel density estimate fitted to normal and pasted images together, in place of the Gaussian on normal images. `Runinho/pytorch-cutpaste` fits a Gaussian, but covers detection only and carries no LICENSE file.

# Assessment

**Novelty.**

- The pretext task pastes a patch of the same image, so it needs no external texture set and no anomaly data.
- It fits a two-stage one-class scheme, with self-supervised features first and a Gaussian on them second.
- The same task on crops turns the image-level detector into a localiser.

**Strengths.**

- From scratch, image AUC on MVTec AD is 95.2 (Table 1). The same table lists 92.5 for [Uninformed Students](/atlas/uninformed-students), which uses a pretrained ResNet-18; it does not say whether that figure was rerun.
- An ensemble of 5 three-way models reaches 96.1 (Table 1). [SimpleNet](/atlas/simplenet) quotes this ensemble figure as "CutPaste".
- The patch model reaches 96.0 pixel AUC, against 95.7 listed for Patch SVDD (Table 2). GradCAM on the image-level model gives 88.3 (§4.2).
- Image AUC rises from 71.3 with Cutout to 90.9 with CutPaste, 93.5 with CutPaste-Scar and 95.2 with the 3-way task (Tables 1, 4 and 5).

## Limitations

- Reported failures include missing or displaced components, a flipped metal nut, background speckle on screw and dyed tiles (Appendix B.1).
- On object categories, mean pixel AUC is 95.8, below the 96.7 listed for Patch SVDD (Table 2).
- The task targets local defects. In CIFAR-10 one-class detection of whole classes it reaches 69.4, against 91.3 quoted for rotation prediction (§5.4).
- Each category needs its own model. No AP, AU-PRO or running time is reported.
- No official code or weights are named, so reproducing the published numbers requires a reimplementation. The MLP head, the covariance estimator and the smoothing width must be chosen for it.

# References

1. Li, C.-L., Sohn, K., Yoon, J., & Pfister, T. *CutPaste: Self-Supervised Learning for Anomaly Detection and Localization.* CVPR, 2021. [arxiv](https://arxiv.org/abs/2104.04015)
2. He, K., Zhang, X., Ren, S., & Sun, J. *Deep Residual Learning for Image Recognition.* CVPR, 2016. [arxiv](https://arxiv.org/abs/1512.03385)
3. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *MVTec AD — A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [cvf](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
4. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *Uninformed Students: Student-Teacher Anomaly Detection With Discriminative Latent Embeddings.* CVPR, 2020. [arxiv](https://arxiv.org/abs/1911.02357)
5. Liu, Z., Zhou, Y., Xu, Y., & Wang, Z. *SimpleNet: A Simple Network for Image Anomaly Detection and Localization.* CVPR, 2023. [arxiv](https://arxiv.org/abs/2303.15140)
