---
title: "DRAEM"
date: 2027-01-02
summary: "Surface anomaly detection trained end to end on normal images with synthetic defects: one network restores the image, and a second segments the defect from the image and its restoration."
tags: ["deep-learning", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: encoder-decoder
params: "Not reported. Two CNNs trained together: a reconstruction encoder-decoder and a U-Net-like segmenter, with no pretrained weights described."
prerequisites:
  - visual-anomaly-detection
  - convolutional-neural-network
relations:
  - type: compared_with
    target: simplenet
    confidence: medium
    caution: "Compared by SimpleNet only; anomalies made in image space vs feature space; SimpleNet uses ImageNet features."
sources:
  primary: zavrtanik2021-draem
  references:
    - liu2023-simplenet
    - batzner2023-efficientad
    - ronneberger2015-unet
    - lin2017-retinanet
    - defard2021-padim
    - bergmann2019-mvtec-ad
  notes: |
    Zavrtanik, Kristan and Skocaj (arXiv:2108.07610v2). Eqs. 1-3 losses,
    Eq. 4 synthetic anomaly, Eq. 5 image score. Image AUROC from Table 1,
    pixel AUROC and AP from Table 2, ablation from Table 3, DAGM from
    Table 4, schedule and texture set from Section 4.1.

    Values marked as repository values come from the first author's code at
    the pinned commit, not from the paper.

    This page hosts the comparison with SimpleNet; the older paper hosts.
    SimpleNet figures come from its Table 1, Figure 2 and Section 4, the
    98.2 figure from Batzner et al., the epoch selection from the SimpleNet
    code at commit 351a2b8d4e8cfc944dbccbf9bc6ceda930c6f26b.
implementations:
  - role: official
    repo: https://github.com/VitjanZ/DRAEM
    commit: 2dbf67397ab5c10a1494e5ae70ab59a25d7c35ef
    framework: pytorch
    license: MIT
---
# Motivation

DRAEM (DRÆM) detects and localises surface anomalies after training on anomaly-free images. Input: an image. Output: an anomaly score per pixel at input size and one score per image. A reconstruction network restores normal appearance. A segmentation network reads the image together with the restoration and marks the anomalous pixels. Plain reconstruction methods compare the two with a fixed function such as SSIM. Here the comparison is learned, from synthetic defects whose masks are known.

# Architecture

**Family & shape.** Two CNNs trained jointly. The reconstructive sub-network is an encoder-decoder, drawn without skip connections. The discriminative sub-network is [U-Net](/atlas/unet-segmentation)-like. It takes the input and the reconstruction concatenated along channels (6 channels for RGB) and outputs the map $M_o$.

Training uses anomaly-free images of the target data set and an unrelated texture set, DTD. It uses no real anomaly and no anomaly annotation. The paper does not say whether one model is trained per class (the official code trains one per class). It describes no validation set, early stopping or epoch selection.

**Blocks.** A synthetic anomaly is made in four steps.

1. Threshold a Perlin noise image at a random value to get a mask $M_a$.
2. Take a texture image $A$ from DTD.
3. Augment $A$ with 3 of 7 functions: posterize, sharpness, solarize, equalize, brightness, colour and auto-contrast.
4. Blend $A$ into the normal image $I$ inside the mask.

:::definition[Synthetic anomaly]
$\overline{M}_a$ is the inverse of the mask, $\odot$ the element-wise product and $\beta$, uniform on $[0.1, 1.0]$, the opacity of the texture.

$$
I_a = \overline{M}_a \odot I + (1-\beta)\,(M_a \odot I) + \beta\,(M_a \odot A).
$$
:::

The mask stays the segmentation target for any $\beta$, so a faint change is still labelled anomalous.

The sketch below is an own implementation, with value noise in place of Perlin noise and without texture augmentation. The paper leaves the threshold, the noise scale and the share of clean samples open. The defaults are those of the official code: threshold 0.5, $2^k$ noise cells per axis with $k$ from 0 to 5, and half the samples left clean. Value noise exceeds 0.5 more often than Perlin noise, so the masks are larger here: about 14% of the image on average, against about 6%.

```python
import numpy as np


def smooth_noise(rng, H, W, cells_y, cells_x):
    """Value noise in [-1, 1], a stand-in for Perlin noise."""
    grid = rng.uniform(-1, 1, (cells_y + 1, cells_x + 1))
    y, x = np.arange(H) * cells_y / H, np.arange(W) * cells_x / W
    y0, x0 = y.astype(int), x.astype(int)
    ty, tx = (y - y0)[:, None], (x - x0)[None, :]
    ty, tx = ty * ty * (3 - 2 * ty), tx * tx * (3 - 2 * tx)
    top = grid[y0][:, x0] * (1 - tx) + grid[y0][:, x0 + 1] * tx
    bottom = grid[y0 + 1][:, x0] * (1 - tx) + grid[y0 + 1][:, x0 + 1] * tx
    return top * (1 - ty) + bottom * ty


def synthesize(rng, image, texture, threshold=0.5, p_clean=0.5):
    """Eq. 4. image, texture: [H, W, C] floats in [0, 1]. Returns I_a and M_a."""
    H, W = image.shape[:2]
    cells_y, cells_x = 2 ** rng.integers(0, 6, size=2)
    mask = smooth_noise(rng, H, W, cells_y, cells_x) > threshold
    if rng.random() < p_clean or not mask.any():   # an empty mask is a clean sample
        return image.copy(), np.zeros((H, W), dtype=bool)
    beta = rng.uniform(0.1, 1.0)                   # opacity of the texture
    blended = (1 - beta) * image + beta * texture
    return np.where(mask[..., None], blended, image), mask
```

The reconstructive network is trained to return the clean image $I$ from $I_a$. No gradient is stopped, so the segmentation loss also trains it.

:::definition[Training loss]
$I_r$ is the reconstruction, $N_p$ the number of pixels, $l_2$ an L2 term and $\lambda$ a weight. $L_{seg}$ is the [focal loss](/atlas/retinanet) of the predicted map $M_o$ against $M_a$.

$$
\begin{aligned} L_{SSIM}(I, I_r) &= \frac{1}{N_p}\sum_{i=1}^{H}\sum_{j=1}^{W} \big(1 - SSIM(I, I_r)_{(i,j)}\big) \\ L &= \lambda\, L_{SSIM}(I, I_r) + l_2(I, I_r) + L_{seg}(M_a, M_o) \end{aligned}
$$
:::

:::definition[Image score]
The map is smoothed with a mean filter $f_{s_f \times s_f}$, and its maximum is taken. The paper does not give $s_f$.

$$
\eta = \max\big(M_o * f_{s_f\times s_f}\big).
$$
:::

**Training.** The left column is the paper. The right column is the official code at the pinned commit, which is not a statement about the runs behind the paper's tables.

| Item | Paper | Official code |
|---|---|---|
| Input | not stated | resized to $256 \times 256$, range $[0, 1]$ |
| Optimiser, batch size | not stated | Adam; batch 8 in the example command |
| Learning rate | $10^{-4}$, times 0.1 after epochs 400 and 600 | $10^{-4}$, times 0.2 at 80% and 90% of the epochs |
| Epochs | 700 | 700 in the example command |
| Loss weights and settings | not stated | all weights 1, mean squared error, SSIM window 11, focal $\gamma = 2$ |
| Mask threshold | random | fixed at 0.5 |
| Opacity $\beta$ | 0.1 to 1.0 | about 0.2 to 1.0 |
| Texture augmentations | 3 of 7 | 3 of 10 |
| Clean samples | not stated | half |
| Rotation of normal images | within 45 degrees | within 90 degrees, probability 0.3 |
| Filter size $s_f$ | not stated | 21 |

Headline results on MVTec AD, mean over 15 classes, no seeds reported: image AUROC 98.0 (Table 1), pixel AUROC 97.3 and pixel AP 68.4 (Table 2). The repository reports 98.1, 97.5 and 68.9 for its released checkpoints, whose names carry 800 epochs instead of 700.

**Complexity.** The paper reports no parameter count, running time, memory or hardware.

# Implementations

The paper names no repository; the entry listed belongs to the first author and presents itself as the implementation of the paper.

# Assessment

**Novelty.**

- A segmentation network learns the distance between an image and its reconstruction, instead of a hand-chosen comparison function.
- The synthetic defects need not look like real ones. Rectangular masks in place of Perlin masks still give 96.9 image AUROC, 96.8 pixel AUROC and 65.1 AP (Table 3).
- Random opacity and texture augmentation raise the scores from 97.4 / 94.5 / 64.3 to 98.0 / 97.3 / 68.4, in the same order of metrics (Table 3).

**Strengths.**

- Pixel AP on MVTec AD is 68.4, against 55.0 for [PaDiM](/atlas/padim) in the same table. Pixel AUROC is nearly equal, 97.3 against 97.4 (Table 2).
- Both parts matter. The discriminative network alone gives 93.9 image AUROC, 92.7 pixel AUROC and 62.5 AP (Table 3).
- On the DAGM textures, trained on anomaly-free images only, image AUROC is 99.0 and classification accuracy 98.5 (Table 4). Localisation is not measured there.
- The map is produced at input size, with no upsampling or Gaussian smoothing step described.

**Limitations.**

- Missing object parts are hard to detect, because the exposed region looks like ordinary background (§4.1).
- Training uses a texture set besides the normal images. With plain colour regions instead, the scores fall to 96.2 image AUROC, 92.6 pixel AUROC and 56.5 AP (Table 3).
- Several settings needed to reproduce the method are absent from the paper, among them $\lambda$, the noise threshold and $s_f$.
- The official test code resizes ground-truth masks with interpolation and truncates them to integers, so partly covered border pixels count as normal.

## When to choose DRAEM over SimpleNet

Both methods train on normal images without anomaly annotation, and both make their own negatives. They differ in what else they need.

| Need or choice | DRAEM | [SimpleNet](/atlas/simplenet) |
|---|---|---|
| Training data | normal images and a texture set | normal images |
| Pretraining | none described | frozen ImageNet WideResNet-50 |
| Synthetic anomaly | in the image, with a mask | Gaussian noise on adapted features |
| Trained parts | two CNNs | a linear adaptor and a two-layer discriminator |
| Models | per class in the official code | one per class |
| Epochs | 700 | 160 |
| Epoch chosen on test images, per the paper | not stated | not stated |
| Epoch chosen on test images, per the official code | no, the last epoch is kept | yes, the round with the best test image AUROC is reported |

The SimpleNet row on code refers to its repository at commit `351a2b8d`.

The SimpleNet paper's Table 1 gives these MVTec AD means. Its DRAEM column equals the values of the DRAEM paper.

| Image / pixel AUROC | DRAEM | SimpleNet |
|---|---|---|
| 5 texture classes | 99.1 / 97.9 | 99.8 / 97.5 |
| 10 object classes | 97.4 / 97.0 | 99.5 / 98.4 |
| All 15 classes | 98.0 / 97.3 | 99.6 / 98.1 |

The inputs are not matched: SimpleNet uses a $224 \times 224$ centre crop of a $256 \times 256$ image, and the DRAEM paper states no resolution. Per class, DRAEM is higher on image AUROC in 4 of 15 classes and on pixel AUROC in 6.

Batzner et al. report that the SimpleNet code tunes the training length on test images. With that disabled, they measure 98.2 image AUROC on MVTec AD for the final model (their Table 2). That figure and DRAEM's 98.0 come from different experiments, so they do not rank the two methods.

SimpleNet reports no pixel AP, and neither paper reports AU-PRO. On speed, the SimpleNet paper measures both on a GTX 3080 Ti: 77 frames per second for SimpleNet and about 67 for DRAEM, the latter read from its Figure 2.

Choose DRAEM when ImageNet-pretrained weights are not wanted, or when the mask must be predicted at input resolution. Its mean pixel AUROC on the texture classes is also slightly higher. Choose SimpleNet when no texture set is available, or when the mean AUROC on object classes weighs most. Before relying on SimpleNet's 99.6, check how its epoch was chosen.

# References

1. Zavrtanik, V., Kristan, M., & Skočaj, D. *DRÆM – A Discriminatively Trained Reconstruction Embedding for Surface Anomaly Detection.* ICCV, 2021. [arxiv](https://arxiv.org/abs/2108.07610)
2. Liu, Z., Zhou, Y., Xu, Y., & Wang, Z. *SimpleNet: A Simple Network for Image Anomaly Detection and Localization.* CVPR, 2023. [arxiv](https://arxiv.org/abs/2303.15140)
3. Batzner, K., Heckler, L., & König, R. *EfficientAD: Accurate Visual Anomaly Detection at Millisecond-Level Latencies.* arXiv 2303.14535, 2023. [arxiv](https://arxiv.org/abs/2303.14535)
4. Ronneberger, O., Fischer, P., & Brox, T. *U-Net: Convolutional Networks for Biomedical Image Segmentation.* MICCAI, 2015. [arxiv](https://arxiv.org/abs/1505.04597)
5. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *MVTec AD — A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [cvf](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
