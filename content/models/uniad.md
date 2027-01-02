---
title: "UniAD"
date: 2027-01-02
summary: "One anomaly detection model for many object categories: a transformer trained on normal images reconstructs frozen CNN features, with query embeddings, neighbour-masked attention and input noise against copying the input."
tags: ["deep-learning", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "7.48M learned, on a frozen EfficientNet-b4 (Table A7)."
flops: "6.46 GFLOPs at 224×224 (Table A7)."
prerequisites:
  - visual-anomaly-detection
  - convolutional-neural-network
  - transformer
  - attention-mechanism
relations:
  - type: compared_with
    target: dinomaly
    confidence: medium
    caution: "Same multi-class setting; Dinomaly uses a larger pretrained encoder and input, so the gap is not due to the decoder alone."
sources:
  primary: you2022-uniad
  references:
    - guo2025-dinomaly
    - bergmann2019-mvtec-ad
  notes: |
    You et al. (arXiv:2206.03687v3): Eqs. 1-5, §§3.1-3.3, 4; Tables 1-3,
    5, A1, A2, A5, A7. Facts marked as the official code are read at commit
    a5b9d9d. The VisA value is from Guo et al., Table 1; the per-class
    appendix means there are Tables A16-A17.
implementations:
  - role: official
    repo: https://github.com/zhiyuanyou/UniAD
    commit: a5b9d9d20c2aae680fa00fe5088616b611e05f3c
    framework: pytorch
    license: Apache-2.0
---
# Motivation

UniAD detects and localises anomalies in many object categories with one model. Input: an image of any of the training categories, without its class label. Output: an anomaly map and an image-level score. A small transformer reconstructs the features of a frozen network, and the reconstruction error is the anomaly score. Such a network can learn to copy its input, anomalies included. UniAD changes the transformer with query embeddings in every decoder layer, masked attention and input noise to hinder that.

# Architecture

**Family & shape.** Feature reconstruction with a transformer on a frozen ImageNet-pretrained EfficientNet-b4. A $224\times224$ image gives features from stages 1 to 4, resized to $14\times14$ and concatenated into $f_{org}$ with 272 channels. A linear projection reduces each of the 196 tokens to 256 channels. The tokens pass through 4 encoder and 4 decoder layers, and a second projection restores 272 channels, giving $f_{rec}$. Attention modules use learned position embeddings.

The paper separates two settings. In the unified case one model is trained on all categories and applied to them without class labels. In the separate case each category has its own model. No anomalous image enters the training loss.

**Blocks.**

:::definition[Identical shortcut]
A reconstruction network copies its input, so that anomalous features are recovered as well as normal ones and their error no longer exposes them.
:::

The authors give a one-layer argument, which they call rough. A fully connected layer maps normal tokens $x^+$ to

$$
y=x^+w+b .
$$

Here $w=I$ and $b=0$ give zero squared error on every input, normal or not, so for this layer copying is always a global minimiser. It is the only one when the normal features span the whole feature space affinely. An attention layer with a learned query embedding $q$ computes

$$
y=\mathrm{softmax}\big(q\,(x^+)^{\mathrm T}/\sqrt C\big)\,x^+ .
$$

To reproduce $x^+$, the authors argue, the attention matrix should approach the identity, so $q$ must be tied to the normal tokens. The argument concerns single layers, and the authors find that a transformer with one query embedding still suffers from the shortcut. They also observe that training on many categories magnifies it.

Three parts of UniAD act against it:

- **Layer-wise query decoder.** In each decoder layer a learned query embedding first attends to the encoder output. The result then attends to the output of the previous decoder layer. A feed-forward network 256-1024-256 follows, with addition and layer normalisation after each of the three steps. The paper calls the second attention of the first layer "self-integration"; the official code uses the encoder output as its previous output.
- **Neighbour-masked attention.** A query attends neither to its own token nor to the tokens around it in a $7\times7$ window on the $14\times14$ grid. The mask applies to the encoder and to both decoder attentions.
- **Feature jittering.** Gaussian noise is added to a token with probability $p=1$. Its standard deviation per component follows the equation below, with $\alpha=20$.

$$
\sigma=\alpha\,\frac{\lVert f_{tok}\rVert_2}{C} .
$$

Here $f_{tok}$ is the token and $C$ its number of channels. The official code adds the noise to the 272-channel tokens before the input projection, in training only, which makes $\sigma\approx1.21\,\mathrm{rms}(f_{tok})$.

The mask hides 49 of 196 keys from an interior query, 28 from a query at the middle of an edge and 16 from a corner query. It closes the direct path from a token to its own output in one attention only. Through the residual connection of the encoder and through paths of two attention steps, an output still depends on its own input.

The mask, the masked attention and the jitter, in single-head form. The official code uses 8 heads, cuts the window at the border and sets hidden scores to minus infinity before the softmax.

```python
import math

import torch


def neighbour_mask(height, width, size):
    """[HW, HW], True where the key lies in the size x size window of the query."""
    k = size // 2
    if size % 2 == 0 or (k >= height // 2 and k >= width // 2):
        raise ValueError("size must be odd and leave every query at least one key")
    row = torch.arange(height).repeat_interleave(width)
    col = torch.arange(width).repeat(height)
    return ((row[:, None] - row).abs() <= k) & ((col[:, None] - col).abs() <= k)


def masked_attention(q, key, value, hidden):
    """q, key, value [..., HW, C]. Hidden keys get weight zero."""
    score = q @ key.transpose(-2, -1) / math.sqrt(q.shape[-1])
    return score.masked_fill(hidden, -math.inf).softmax(-1) @ value


def jitter(tokens, alpha=20.0):
    """Training only. tokens [..., HW, C], one noise level per token."""
    sigma = alpha * tokens.norm(dim=-1, keepdim=True) / tokens.shape[-1]
    return tokens + sigma * torch.randn_like(tokens)
```

**Anomaly map.** With $u$ a position on the grid, the map is the norm of the residual over channels:

$$
s(u)=\lVert f_{org}(u)-f_{rec}(u)\rVert_2 .
$$

It is upsampled bilinearly to the image size. The paper's image score is the maximum of the averagely pooled map and gives no kernel size. The official code pools the upsampled map with a $16\times16$ window at stride 1 before taking the maximum. According to its README, CIFAR-10 uses the mean of the map instead.

**Training.** The loss compares the reconstruction with the frozen features, summed over channels and averaged over positions:

$$
\mathcal L=\frac1{HW}\lVert f_{org}-f_{rec}\rVert_2^2 .
$$

AdamW runs for 1000 epochs with weight decay $10^{-4}$ and learning rate $10^{-4}$, divided by 10 after 800 epochs. The batch size is 64, on 8 V100 GPUs. The official code uses 8 images per GPU, dropout 0.1, and no flips or rotations on MVTec AD. The paper does not state which epoch gives its numbers. The official code evaluates on the test set every 10 epochs and keeps the checkpoint with the best test pixel AUROC beside the last one.

On MVTec AD, mean over 15 categories of per-category AUROC and 5 seeds, the unified case gives 96.5 % image and 96.8 % pixel AUROC. The separate case gives 96.6 % and 96.6 % (Tables 1-2).

**Complexity.** 6.46 GFLOPs and 7.48 M learned parameters at $224\times224$ (Table A7). The paper measures no running time.

# Implementations

The official repository is named in the paper.

# Assessment

**Novelty.**

- Introduces the unified case: one reconstruction model for all categories, with no class label in training or test.
- Gives every decoder layer a learned query embedding, where the vanilla transformer feeds one to the first layer only.
- Adds neighbour-masked attention and feature jittering against the identical shortcut.
- On MVTec AD, unified, image / pixel AUROC is 87.6 / 92.8 % for the transformer with one query, 96.1 / 96.3 % with the mask added, and 96.5 / 96.8 % for the full model (Table A2).

**Strengths.**

- In the unified case on MVTec AD, where the UniAD authors ran the baselines with public code, the next best image AUROC among the compared methods is 88.1 % (DRAEM) against 96.5 %. The next best pixel AUROC is 89.5 % ([PaDiM](/atlas/padim)) against 96.8 % (Tables 1-2).
- On CIFAR-10 with five classes normal and five anomalous, mean detection AUROC is 87.2 % (Table 3). The README of the code lists 86.5 %.
- The UniAD paper has no VisA result. The Dinomaly paper lists UniAD under the multi-class setting at 88.8 % image and 98.3 % pixel AUROC on VisA (Guo et al., Table 1). The per-class appendix tables of the same paper, taken from another source, have means of 85.5 % and 95.9 %.

**Limitations.**

- In the separate case, UniAD is below DRAEM's 98.0 % image AUROC and below PaDiM's 97.4 % pixel AUROC (Tables 1-2). The UniAD authors took these baseline values from the papers of the methods; the PaDiM paper prints 97.5 %.
- AUROC is computed within each category, so the unified figures do not test one threshold across categories. Categories absent from training are not evaluated.
- The mask size, $\alpha$ and $p$ were selected by ablations on MVTec AD, the data set of the main results (§4.6, Table 5). The paper describes no validation split.
- The method depends on a frozen backbone: training it gives 65.9 % image and 65.5 % pixel AUROC instead of 96.5 % and 96.8 % (Table A5).
- The lowest unified detection values are capsule, 86.9 %, and screw, 87.5 %; the lowest localisation values are tile, 91.8 %, and wood, 93.2 % (Tables 1-2).

## When to choose UniAD over Dinomaly

Both train one model for all categories on normal images and score the error of reconstructing frozen features. The reason to choose UniAD is size. It learns 7.48M parameters on a frozen EfficientNet-b4, listed at 19M, and needs 6.46 GFLOPs at $224\times224$ (You et al., Tables A6 and A7). [Dinomaly](/atlas/dinomaly) with ViT-Base at $392\times392$ has 148.0M parameters, frozen encoder included, and needs 104.7G MACs (Guo et al., Table 4). FLOPs and MACs are different units: one MAC is usually counted as two FLOPs. Dinomaly can also be scaled down. With ViT-Small at $280\times280$ it has 37.4M parameters, needs 14.5G MACs and reaches 99.3 % image AUROC and 93.4 % AUPRO on MVTec AD (Guo et al., Table A11).

Dinomaly's authors list both methods in the multi-class setting (Guo et al., Table 1). Most compared values there come from the ADer benchmark and were not rerun.

| Data set | Method | Image AUROC | Pixel AUROC | Pixel AP | AUPRO |
|---|---|---|---|---|---|
| MVTec AD | UniAD | 96.5 % | 96.8 % | 43.4 % | 90.7 % |
| MVTec AD | Dinomaly | 99.6 % | 98.4 % | 69.3 % | 94.8 % |
| Real-IAD | UniAD | 83.0 % | 97.3 % | 21.1 % | 86.7 % |
| Real-IAD | Dinomaly | 89.3 % | 98.8 % | 42.8 % | 93.9 % |

The gap is not due to the decoder alone. Dinomaly's baseline, without any of its four elements, already reaches 98.41 % image AUROC and 62.96 % pixel AP on MVTec AD (Guo et al., Table 3). That baseline keeps the DINOv2 encoder and the larger input.

Choose UniAD when the compute budget is too small even for the ViT-Small version. Choose Dinomaly when one of its sizes fits; the default one is higher on every value of the table, most clearly in pixel AP. The UniAD paper measures no running time, so a speed advantage is not shown.

# References

1. You, Z., Cui, L., Shen, Y., Yang, K., Lu, X., Zheng, Y., & Le, X. *A Unified Model for Multi-class Anomaly Detection.* NeurIPS, 2022. [arxiv](https://arxiv.org/abs/2206.03687)
2. Guo, J., Lu, S., Zhang, W., Chen, F., Li, H., & Liao, H. *Dinomaly: The Less Is More Philosophy in Multi-Class Unsupervised Anomaly Detection.* CVPR, 2025. [arxiv](https://arxiv.org/abs/2405.14325)
3. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *MVTec AD: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [cvf](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
