---
title: "Dinomaly"
date: 2027-01-02
summary: "Multi-class anomaly detection by feature reconstruction: a dropout bottleneck and a linear-attention decoder learn to rebuild frozen DINOv2 features of normal images, and the cosine distance between the two is the anomaly map."
tags: ["deep-learning", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: encoder-decoder
params: "148.0M (ViT-Base model, frozen encoder included)"
flops: "104.7G MACs"
prerequisites:
  - visual-anomaly-detection
  - vit
  - attention-mechanism
  - knowledge-distillation
sources:
  primary: guo2025-dinomaly
  references:
    - oquab2023-dinov2
    - darcet2023-registers
    - deng2022-reverse-distillation
    - you2022-uniad
  notes: |
    Eqs. 1-6 and Section 3 of Guo et al. (arXiv:2405.14325v5); training from
    Section 4.1 and Appendix B; results from Tables 1-4, A4, A11 and A12;
    limitations from Appendices C and G.

    Layer indices 2-9 for ViT-Base and ViT-Small, feature averaging, the
    linear-attention denominator, map smoothing, batch size, gradient
    clipping and the AUPRO limit are facts of the official code at commit
    1f252be, and are marked as such on the page.

    Left out on purpose: the class-separated MVTec AD pixel AUROC of Table 2
    and the ViT-Large parameter and MAC counts of Table 4, which are not
    consistent with the rest of the paper.
implementations:
  - role: official
    repo: https://github.com/guojiajeremy/Dinomaly
    commit: 1f252be03a918789b19848f0ca37166e7c28dada
    framework: pytorch
    license: Apache-2.0
  - role: community
    repo: https://github.com/open-edge-platform/anomalib
    commit: 9d1753d9a040190fd83d941fe401f8d1f0d888d4
    framework: pytorch
    license: Apache-2.0
---
# Motivation

Dinomaly detects and localises anomalies with one model for all product classes of a data set, trained on normal images only. Input: an RGB image. Output: a pixel anomaly map and an image score. A frozen Vision Transformer supplies features, and a small decoder learns to reconstruct them; where reconstruction fails, the image is anomalous. A decoder that generalises too well also reconstructs defects. Dinomaly restrains it with four elements: dropout as noise, linear attention, reconstruction of summed layer groups, and a loss that down-weights the gradient of well-reconstructed positions. It uses no synthetic defects; the paper reads the dropout as a pseudo-anomaly in feature space.

# Architecture

**Family & shape.** A ViT encoder and a Transformer decoder. The encoder is ViT-Base/14 pretrained with DINOv2 with 4 register tokens, 12 blocks, frozen. The input is resized to $448\times448$ and centre-cropped to $392\times392$, giving $28\times28$ tokens. Small and Large encoders are also evaluated. The main setting is multi-class; one model per class is reported as well.

**Blocks.** The decoder sees the encoder's middle layers through a bottleneck.

- **Encoder features.** The paper takes "the middle 8 layers" of ViT-Base and ViT-Small. In the official code these are blocks 2 to 9, counted from 0. ViT-Large uses blocks 4, 6, ..., 18.
- **Noisy bottleneck.** One MLP (Linear, GELU, Linear) with dropout before, between and after, at rate 0.2, and 0.4 on Real-IAD and Uni-Medical. The paper adds the eight layers at its input; the official code averages them and uses a hidden width of $4d$.
- **Decoder.** 8 blocks for every encoder size, each with LayerNorm, linear attention, residual add, LayerNorm, MLP and residual add. The official code uses an MLP ratio of 4, and removes class and register tokens only before loss and map.
- **Layer groups.** Encoder blocks 2 to 5 and 6 to 9 form two groups. In the official code the first is matched with the last four decoder blocks and the second with the first four.

:::definition[Linear attention]
Attention without the softmax over the token-by-token matrix, with $\phi$ usually $\mathrm{elu}(x)+1$ (Eq. 3). The cost is $O(Nd^2)$ instead of $O(N^2d)$ for $N$ tokens of width $d$.

$$
\mathrm{LA}(\mathbf{Q},\mathbf{K},\mathbf{V}) = \phi(\mathbf{Q})\left(\phi(\mathbf{K})^{\top}\mathbf{V}\right).
$$
:::

The paper argues that this form cannot concentrate on the query's own region, so a position is not simply copied through. The printed equation has no denominator. The official code divides each query row $q$ by $\phi(q)\cdot\sum_k \phi(k)$; without that, the output grows with $N$.

:::definition[Loose loss]
A cosine distance between the flattened encoder map $f_E$ and decoder map $f_D$ of a group, with the gradient of easy positions scaled down (Eqs. 4-6). The total loss is the mean over the two groups.

$$
\begin{aligned}
\mathcal{D}_{cos}(a,b) &= 1-\frac{a^{\top}b}{\lVert a\rVert\,\lVert b\rVert},\\
\mathcal{L} &= \mathcal{D}_{cos}\big(\mathcal{F}(f_E), \mathcal{F}(\hat{f}_D)\big),\\
\hat{f}_D(h,w) &= \begin{cases} sg_{0.1}\big(f_D(h,w)\big), & \mathcal{D}_{cos}\big(f_D(h,w), f_E(h,w)\big) < k\%_{batch},\\ f_D(h,w), & \text{otherwise.}\end{cases}
\end{aligned}
$$

$\mathcal{F}$ flattens a map, and $sg_{0.1}$ keeps the value and multiplies the gradient by 0.1. The easy positions are the $k\,\%$ of the batch with the smallest cosine distance.
:::

The rule changes the gradient, not the loss value. A NumPy version with the gradient written out follows the scope of the official code: one flat cosine per image and one threshold per group over the batch.

```python
import numpy as np


def cos_sim(a, b, eps=1e-12):
    norms = np.linalg.norm(a, axis=-1) * np.linalg.norm(b, axis=-1)
    return (a * b).sum(axis=-1) / np.maximum(norms, eps)


def loose_loss(f_enc, f_dec, k, scale=0.1, eps=1e-12):
    """Eqs. 4-6, one layer group: loss and gradient. f_*: (B, N, d), k in [0, 1]."""
    B, N, d = f_dec.shape
    a, b = f_enc.reshape(B, -1), f_dec.reshape(B, -1)  # one flat vector per image
    c = cos_sim(a, b)
    na = np.maximum(np.linalg.norm(a, axis=1, keepdims=True), eps)
    nb = np.maximum(np.linalg.norm(b, axis=1, keepdims=True), eps)
    grad = -(a / na - c[:, None] * b / nb) / nb / B     # d mean(1 - c) / d f_dec
    dist = 1.0 - cos_sim(f_enc, f_dec)                  # per position, (B, N)
    n_easy = min(int(k * B * N), B * N - 1)             # keep one hard position
    weight = np.ones(B * N)
    weight[np.argsort(dist, axis=None)[:n_easy]] = scale
    return (1.0 - c).mean(), grad.reshape(B, N, d) * weight.reshape(B, N, 1)


enc = np.tile([1.0, 0.0], (1, 4, 1))                    # 1 image, 4 positions
dec = np.array([[[1.0, 0.0], [1.0, 0.1], [1.0, 0.2], [0.0, 1.0]]])
(loss0, g0), (loss1, g1) = loose_loss(enc, dec, k=0.0), loose_loss(enc, dec, k=0.75)
print(loss0 == loss1, np.round(g1[0, 1:, 0] / g0[0, 1:, 0], 3))  # True [0.1 0.1 1. ]
```

Keeping at least one position at full gradient, small constants in the denominators, and dropout switched off at inference are implementation conventions.

**Inference.** At every position the distance is $1-\cos$ between encoder and decoder features of a group. The mean over the two groups, upsampled, is the anomaly map, evaluated at $256\times256$. The image score is the mean of the top 1 % of pixels. The paper mentions no smoothing. The official code upsamples bilinearly and blurs the $256\times256$ map with a $5\times5$ Gaussian ($\sigma = 4$) before both the pixel metrics and the image score.

**Training.** Only normal images are used, with fixed iteration counts and no validation split: 10,000 iterations on MVTec AD and VisA, 50,000 on Real-IAD, and 5,000 per class when classes are separated. The optimiser is StableAdamW with AMSGrad, learning rate 0 to $2\times10^{-3}$ in 100 iterations and then cosine decay to $2\times10^{-4}$, weight decay $10^{-4}$. The discarding rate $k$ rises linearly from 0 to 90 % over 1,000 iterations (500 class-separated). The official code uses batch size 16, ImageNet normalisation and gradient-norm clipping at 0.1, which the paper does not state; its class-separated scripts raise $k$ over 1,000 iterations. F1-max uses the optimal threshold on the scored data, and the ablations are reported on test metrics.

Multi-class results of the ViT-Base model, seed 1 (Table 1):

| Data set | Image AUROC | Pixel AUROC | Pixel AP | Pixel F1-max | AUPRO |
|---|---|---|---|---|---|
| MVTec AD, 15 classes | 99.6 % | 98.4 % | 69.3 % | 69.2 % | 94.8 % |
| VisA, 12 classes | 98.7 % | 98.7 % | 53.2 % | 55.7 % | 94.5 % |
| Real-IAD, 30 classes, all views | 89.3 % | 98.8 % | 42.8 % | 47.1 % | 93.9 % |

The paper does not state the false-positive-rate limit of AUPRO; the official code integrates up to 0.3. Ground-truth masks are cropped like the input there, so defects outside the crop do not count as missed.

**Complexity.** The ViT-Base model has 148.0M parameters, frozen encoder included, and needs 104.7G MACs. It processes 58.1 images per second on an RTX 3090 at batch size 16; ViT-Small reaches 153.6 and ViT-Large 24.2 (Table 4). What the timing includes is not stated.

# Implementations

The official repository is named in the paper's abstract, and its README links trained weights of the longer training schedule without a separate weights licence. At the pinned commit anomalib uses the same layer indices and groups, the same Gaussian smoothing and the same top-1 % image score.

# Assessment

**Novelty.**

- Uses the dropout of a plain MLP as feature noise, in place of designed pseudo-anomalies or feature jitter.
- Uses linear attention on purpose, so that the decoder cannot easily copy a position through.
- Compares sums of layer groups, and down-weights easy positions with a loss taken from ReContrast.
- On MVTec AD the four elements together raise image AUROC, pixel AP and AUPRO from 98.41, 62.96 and 92.95 % to 99.60, 69.29 and 94.79 %. On VisA the values go from 95.81, 47.88 and 93.43 % to 98.73, 53.23 and 94.50 % (Tables 3 and A4).

**Strengths.**

- In the multi-class setting, image AUROC on MVTec AD / VisA / Real-IAD is 99.6 / 98.7 / 89.3 %. The compared values are 98.6 / 94.3 / 86.3 for MambaAD, 98.3 / 95.5 / 86.4 for ReContrast and 94.6 / 92.4 / 82.4 for RD4AD (Table 1). Most compared values come from the ADer benchmark and were not rerun.
- Over five seeds on MVTec AD: image AUROC 99.60±0.03 %, pixel AP 68.88±0.25 % and AUPRO 94.65±0.09 % (Table A12).
- With one model per class, image AUROC is 99.7 / 98.9 / 92.0 % and AUPRO 95.0 / 95.1 / 95.1 % on the same three data sets (Table 2).

**Limitations.**

- Pixel AUROC of 98 to 99 % stands beside pixel AP of only 43 to 69 % (Table 1). Pixel AUROC alone overstates localisation quality.
- Targets local defects on otherwise normal objects. Semantic anomalies are out of scope, and zero-shot, few-shot and noisy training sets are not studied (Appendix G).
- The centre crop can put anomalies at the image border out of reach (Appendix C).
- The authors name the compute cost of Vision Transformers as a limitation. A ViT-Small encoder at $280\times280$ reduces the model to 37.4M parameters and 14.5G MACs; AUPRO then falls from 94.8 to 93.4 % on MVTec AD and from 94.5 to 90.9 % on VisA (Table A11).
- For a purely convolutional alternative and the published values of both, see [When to choose reverse distillation over Dinomaly](/atlas/reverse-distillation#when-to-choose-reverse-distillation-over-dinomaly).

# References

1. Guo, J., Lu, S., Zhang, W., Chen, F., Li, H., & Liao, H. *Dinomaly: The Less Is More Philosophy in Multi-Class Unsupervised Anomaly Detection.* CVPR, 2025. [arxiv](https://arxiv.org/abs/2405.14325)
2. Oquab, M. et al. *DINOv2: Learning Robust Visual Features without Supervision.* TMLR, 2024. [arxiv](https://arxiv.org/abs/2304.07193)
3. Darcet, T., Oquab, M., Mairal, J., & Bojanowski, P. *Vision Transformers Need Registers.* ICLR, 2024. [arxiv](https://arxiv.org/abs/2309.16588)
4. Deng, H., & Li, X. *Anomaly Detection via Reverse Distillation from One-Class Embedding.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2201.10703)
5. You, Z., Cui, L., Shen, Y., Yang, K., Lu, X., Zheng, Y., & Le, X. *A Unified Model for Multi-class Anomaly Detection.* NeurIPS, 2022. [arxiv](https://arxiv.org/abs/2206.03687)
