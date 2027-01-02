---
title: "Reverse Distillation"
date: 2027-01-02
summary: "One-class anomaly detection in which a decoder, trained on normal images and fed only a compact code of a frozen encoder's features, restores those features; the cosine distance between the two is the anomaly map."
tags: ["deep-learning", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: encoder-decoder
params: "Not stated in the paper. Layers of the official code: 24.9 M frozen teacher, 58.9 M bottleneck, 24.9 M decoder."
prerequisites:
  - visual-anomaly-detection
  - convolutional-neural-network
  - knowledge-distillation
relations:
  - type: compared_with
    target: dinomaly
    confidence: medium
    caution: "Reverse distillation was designed for one model per class; its multi-class values come from later work."
sources:
  primary: deng2022-reverse-distillation
  references:
    - he2016-resnet
    - bergmann2019-mvtec-ad
    - bergmann2020-uninformed-students
    - guo2025-dinomaly
  notes: |
    Eqs. 1-3 and Sections 3-4 of Deng and Li (arXiv:2201.10703v2).
    Detection from Table 1, localisation from Table 2, time and memory
    from Table 3, ablations from Tables 5-7. Map sizes are derived from
    the standard WideResNet-50 layout.

    This page hosts the `## When to choose reverse distillation over
    Dinomaly` comparison; the older paper hosts. Its figures are from
    Tables 1, 2, 4, A9 and A11 of Guo et al.
implementations:
  - role: official
    repo: https://github.com/hq-deng/RD4AD
    commit: 6554076872c65f8784f6ece8cfb39ce77e1aee12
    framework: pytorch
    license: MIT
---
# Motivation

Reverse distillation detects and localises anomalies after training on normal images of one category. Input: an RGB image. Output: an anomaly map at image size and one score per image. A frozen ImageNet-pretrained encoder is the teacher. The student is a decoder that never reads the image: it reads a compact code computed from the teacher's features, and learns to restore those features at several levels. In [Uninformed Students](/atlas/uninformed-students), by contrast, the students read the image itself. The authors argue that a similar architecture and a shared data flow can let the teacher-student discrepancy vanish on anomalies.

# Architecture

**Family & shape.** Convolutional encoder-decoder with a trained bottleneck. The teacher is a WideResNet-50 pretrained on ImageNet and frozen; the outputs of its residual stages 1 to 3 are the targets. Images are resized to $256 \times 256$. For the standard layout of that network the three maps are $256 \times 64 \times 64$, $512 \times 32 \times 32$ and $1024 \times 16 \times 16$, and the code $\phi$ is $2048 \times 8 \times 8$; the paper does not print these sizes.

**Blocks.** The one-class bottleneck embedding has two trainable parts.

- Multi-scale feature fusion: level 1 passes through two $3 \times 3$ convolutions of stride 2, level 2 through one, and level 3 is unchanged. Each downsampling convolution has batch normalisation and ReLU. The three maps are concatenated and passed through a $1 \times 1$ convolution with batch normalisation and ReLU.
- One-class embedding: a fourth residual stage of ResNet produces the code $\phi$.

The decoder mirrors the teacher in reverse, from level 3 down to level 1, with residual decoding blocks. Upsampling uses $2 \times 2$ transposed convolutions of stride 2. There are no skip connections from the encoder; the authors' reason is that they would pass anomaly information to the student. Bottleneck and decoder are trained together.

:::definition[Cosine distance map and distillation loss]
$f_E^k$ is the teacher map and $f_D^k$ the decoder map of level $k$, both of size $C_k \times H_k \times W_k$, with $k = 1$ the shallowest level. The distance is taken along the channels at each position:

$$
M^k(h,w) = 1-\frac{f_E^k(h,w)^{T} f_D^k(h,w)}{\lVert f_E^k(h,w)\rVert\,\lVert f_D^k(h,w)\rVert}
$$

The loss averages each level over its positions and adds the levels:

$$
\mathcal L_{KD}=\sum_{k=1}^{K}\frac{1}{H_kW_k}\sum_{h=1}^{H_k}\sum_{w=1}^{W_k}M^k(h,w)
$$
:::

:::definition[Anomaly map and image score]
$\Psi$ is bilinear upsampling to image size, $G_\sigma$ a Gaussian filter and $\sigma = 4$. A higher score is more anomalous.

$$
S_{AL}=\sum_{k=1}^{K}\Psi(M^k),\qquad S_{AD}=\max_{(u,v)} (G_\sigma * S_{AL})(u,v)
$$
:::

The levels are added without weights or per-level normalisation. Each $M^k$ lies in $[0,2]$ in general. For non-negative features, such as ReLU outputs, it lies in $[0,1]$.

Map and score from three levels in NumPy. Half-pixel centres, a filter radius of $4\sigma$ and a mirrored border are choices of this sketch.

```python
import numpy as np


def upsample(m, shape):
    """Bilinear resize of a 2-D map, half-pixel centres."""
    for axis, n in enumerate(shape):
        old = np.arange(m.shape[axis])
        new = (np.arange(n) + 0.5) * len(old) / n - 0.5
        m = np.apply_along_axis(lambda row: np.interp(new, old, row), axis, m)
    return m


def smooth(m, sigma):
    r = int(4 * sigma + 0.5)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    conv = lambda row: np.convolve(np.pad(row, r, "symmetric"), k / k.sum(), "valid")
    return np.apply_along_axis(conv, 1, np.apply_along_axis(conv, 0, m))


def anomaly_map(teacher, student, shape, sigma=4.0, eps=1e-8):
    """teacher, student: one [C, H, W] array per level."""
    total = np.zeros(shape)
    for t, s in zip(teacher, student, strict=True):
        norms = np.linalg.norm(t, axis=0) * np.linalg.norm(s, axis=0)
        cos = (t * s).sum(axis=0) / np.maximum(norms, eps)  # zero vector: M = 1
        total += upsample(1.0 - cos, shape)
    total = smooth(total, sigma)
    return total, total.max()
```

A small case with non-negative features and one position that the student fails to restore:

```python
rng = np.random.default_rng(0)
teacher = [rng.random((c, n, n)) for c, n in ((8, 16), (16, 8), (32, 4))]
student = [t.copy() for t in teacher]
assert anomaly_map(teacher, student, (64, 64))[1] < 1e-12  # perfect student
student[1][:, 2, 5] = 0.0  # level 2, row 2, column 5
amap, score = anomaly_map(teacher, student, (64, 64))
row, col = np.unravel_index(amap.argmax(), amap.shape)
assert 16 <= row < 24 and 40 <= col < 48 and 0 < score < 1
```

The following are implementation conventions, not statements of the paper:

- Clamp the product of the norms, for example at $10^{-8}$. A zero vector then gives $M = 1$.
- Keep the teacher in evaluation mode without gradients. Score with the bottleneck and the decoder in evaluation mode.
- Use input sides divisible by 32.

**Training.** Only normal images are used, one model per category, with no synthetic anomalies. Settings: Adam with $\beta = (0.5, 0.999)$, learning rate 0.005, batch 16, $256 \times 256$ input, 200 epochs. The number of epochs is fixed, and the paper does not say whether test images were used for any choice. The official code evaluates the test set every 10 epochs for printing and returns the values of the last epoch; it chooses no best epoch. No decision threshold is given. On MVTec AD, mean over 15 categories, the model reaches 98.5% image AUROC (Table 1). Pixel AUROC is 97.8% and PRO 93.9% (Table 2); the paper gives no false-positive limit for PRO. At $128 \times 128$ input the image AUROC is 96.5% (Table 1).

**Complexity.** The authors report 0.31 s per image on an Intel i7 and 352 MB of memory, against 0.95 s and 3800 MB for [PaDiM](/atlas/padim) (Table 3). Image size, batch size and what is counted are not stated. The layers of the official code hold 24.9 M teacher weights up to stage 3, 58.9 M in the bottleneck, without its unused $1 \times 1$ convolution, and 24.9 M in the decoder; these counts are derived from the code, not stated by the authors.

# Implementations

The arXiv paper names no repository; the readme of the listed one calls it the official code. It differs from the paper at the pinned commit:

- The loss flattens each level over channels and positions and takes one cosine per image and level, not the per-position mean above. Scoring uses the per-position form.
- The $1 \times 1$ fusion convolution is defined but not called. The 3072-channel concatenation enters the embedding stage directly.
- The embedding stage has three blocks and the decoder stages have 3, 4 and 6 blocks at levels 3, 2 and 1, all randomly initialised.
- Inputs are resized to $256 \times 256$ and normalised with ImageNet statistics, with no crop and no augmentation.
- The teacher downsamples in the $3 \times 3$ convolution, not in the $1 \times 1$ convolution that the paper describes.
- PRO is computed per anomalous image up to a false-positive rate of 0.3 and then averaged.

# Assessment

**Novelty.**

- The student is a decoder fed by a bottleneck code, so teacher and student differ in architecture and in the direction of data flow.
- The bottleneck fuses three teacher levels and compresses them through a trained residual stage.
- The teacher-student discrepancy remains the anomaly signal, with one student and no ensemble.

**Strengths.**

- On MVTec AD, image AUROC is 96.0% with a pretrained residual block as bottleneck, 97.9% with the trained block and 98.5% with fusion added (Table 5).
- Combining levels helps in the ablation: level 1 alone gives 90.1% image AUROC, levels 1 to 3 give 98.5% (Table 7).
- With a ResNet18 teacher the image AUROC is 97.9% (Table 6).

**Limitations.**

- Transistor is localised poorly: 92.5% pixel AUROC and 78.0% PRO (Table 2). The authors explain this by the annotation, which also covers the original place of a misplaced part.
- The cosine distance ignores feature length. A response that changes only in norm does not raise the score.
- One model is trained per category. Logical anomalies, as in MVTec LOCO, are not evaluated.
- The image score is a single maximum of the smoothed map. It depends on $\sigma$ and on the upsampled size, and no ablation of $\sigma$ is given.

## When to choose reverse distillation over Dinomaly

Both train a decoder to restore the features of a frozen encoder and score by cosine distance. Reverse distillation was designed for one model per category, with a WideResNet-50 teacher. [Dinomaly](/atlas/dinomaly) was designed for one model over all categories, with a DINOv2 ViT-Base encoder, a $448 \times 448$ resize and a $392 \times 392$ centre crop.

**One model for all categories.** Guo et al., the Dinomaly authors, list both methods (Table 1). The Dinomaly values are their own. Reverse distillation is listed as RD4AD and was not rerun for this table: the authors state that most of the compared values are taken from the ADer benchmark (Appendix B).

| Data set | Reverse distillation, image AUROC / AUPRO | Dinomaly, image AUROC / AUPRO |
|---|---|---|
| MVTec AD | 94.6% / 91.1% | 99.6% / 94.8% |
| VisA | 92.4% / 91.8% | 98.7% / 94.5% |
| Real-IAD | 82.4% / 89.6% | 89.3% / 93.9% |

The size of the gap depends on how the baseline is trained. Guo et al. also reproduce reverse distillation in their own framework, with GELU in the decoder and the StableAdamW optimiser, and obtain 97.8% image AUROC and 91.9% AUPRO on MVTec AD (Table A9). The table does not name the setting; the text compares its values with multi-class methods. With Dinomaly's noisy bottleneck and loose loss added, they are 98.5% and 93.0%. Dinomaly differs in encoder, pretraining, input size and decoder at once, so the table compares whole systems.

**One model per category.** Guo et al. list this setting too (Table 2). Image AUROC of reverse distillation and Dinomaly is 98.5% and 99.7% on MVTec AD, 96.0% and 98.9% on VisA, and 87.1% and 92.0% on Real-IAD. AUPRO on MVTec AD is 93.9% and 95.0%. The MVTec AD values of reverse distillation equal those of its own paper; the origin of the other two is not stated.

**Cost.** Guo et al. list 32.1 G multiply-accumulates for reverse distillation and 104.7 G for the default Dinomaly. Dinomaly with a ViT-Small encoder needs 26.2 G at the same input size and reaches 99.3% image AUROC and 94.4% AUPRO on MVTec AD with one model for all categories (Table A11). Images per second are given for Dinomaly only (Table 4).

Dinomaly is higher on every accuracy value above, in both settings; all of them are from the paper of its authors. Choose Dinomaly when one model has to serve many categories, or when a pretrained ViT encoder is acceptable. Choose reverse distillation when the model has to be purely convolutional, or as a per-category baseline. It scores the whole resized image, while Guo et al. note that a centre crop, their default, can make anomalies at the image edge unreachable (Appendix C).

# References

1. Deng, H., & Li, X. *Anomaly Detection via Reverse Distillation from One-Class Embedding.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2201.10703)
2. He, K., Zhang, X., Ren, S., & Sun, J. *Deep Residual Learning for Image Recognition.* CVPR, 2016. [arxiv](https://arxiv.org/abs/1512.03385)
3. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *MVTec AD: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [cvf](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
4. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *Uninformed Students: Student-Teacher Anomaly Detection With Discriminative Latent Embeddings.* CVPR, 2020. [arxiv](https://arxiv.org/abs/1911.02357)
5. Guo, J., Lu, S., Zhang, W., Chen, F., Li, H., & Liao, H. *Dinomaly: The Less Is More Philosophy in Multi-Class Unsupervised Anomaly Detection.* CVPR, 2025. [arxiv](https://arxiv.org/abs/2405.14325)
