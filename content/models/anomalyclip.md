---
title: "AnomalyCLIP"
date: 2026-12-12
summary: "Zero-shot anomaly detection and segmentation on a frozen CLIP: two learned object-agnostic text prompts (normal, abnormal), trained once on auxiliary data with a global-plus-local loss and V-V attention in the visual encoder, then applied to unseen domains with no target images."
tags: ["deep-learning", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: vit
prerequisites:
  - visual-anomaly-detection
  - clip
  - vit
  - attention-mechanism
sources:
  primary: zhou2023-anomalyclip
  references:
    - radford2021-clip
    - roth2022-patchcore
    - lin2017-retinanet
  notes: |
    Eq. 1 (CLIP two-class softmax with temperature), Eq. 2 (glocal loss),
    Eq. 3 (layer-wise text-token refinement), the inference map formula
    (Sec. 3.3) and the hyper-parameters (Sec. 4.1, Appendix A.1) are taken
    from the research note. Headline numbers are Table 1 (industrial) and
    Table 7 (comparison with PatchCore / RD4AD, Appendix D).

    Protocol caveat carried onto the page: the method is tuned on the TEST
    split of MVTec AD to evaluate the other datasets (and on VisA to
    evaluate MVTec AD), so "zero-shot" means no target-domain data, not no
    anomalous labels in training. The CLIP temperature value is not stated
    in the paper. The paper text says depth 9 in Appendix D while Fig. 7b
    drops after 9; the page follows the figure.

    No relations authored here. The clip -> anomalyclip feeds_into edge is
    forward from clip and is authored on the clip page; the winclip page
    hosts the comparison.
implementations:
  - role: official
    repo: https://github.com/zqhang/AnomalyCLIP
    commit: 3911738c0867544f545a076ad78f3f11d9ecbfdf
    framework: pytorch
    license: MIT
---
# Motivation

Detect and localize anomalies in images of object classes and domains never seen at training time, without any target-domain training image, class name or anomaly vocabulary. Input: one RGB image resized to $518\times518$. Output: an image-level anomaly score $P(g_a, f_i)\in[0,1]$ and a pixel-level anomaly map $Map\in\mathbb{R}^{H_{image}\times W_{image}}$. The defining property is a frozen CLIP whose class-name text prompt is replaced by two learned object-agnostic prompts, one for normality and one for abnormality, trained once on auxiliary data (images with image-level labels and pixel-level anomaly masks) from a different domain. This zero-shot setting differs from the one-class setting of the [visual anomaly detection survey](/atlas/visual-anomaly-detection), where a detector is fit to defect-free images of the target category.

# Architecture

**Family & shape.** A frozen CLIP ViT-L/14@336px (image encoder and text encoder) with a small set of trainable text-side parameters; the visual encoder is not trained. The input is resized to 518. One forward pass yields both the image-level score and the pixel-level map, in contrast to WinCLIP's multiple window passes over image patches (§5).

**Blocks.**

- **Object-agnostic prompt templates.** Two templates replace the class-name prompt: $g_n=[V_1]\dots[V_E][object]$ and $g_a=[W_1]\dots[W_E][damaged][object]$, where $[V_i],[W_i]$ are learnable word embeddings ($E=12$) and the class name is the literal word "object" (§3.2). The hypothesis is that anomaly patterns are shared across classes and domains while object semantics are not.

:::definition[CLIP class probability]
The probability of class $c\in C=\{n,a\}$ for a visual feature $f_i$ is a softmax over cosine similarities with temperature $\tau$ (Eq. 1); $P(g_a,f_i)$ is the image-level anomaly score, and applying the same formula to patch tokens $f_i^{m(j,k)}$ gives the pixel-level maps $S_n,S_a$.

$$
P(g_c,f_i)=\frac{\exp(\langle g_c,f_i\rangle/\tau)}{\sum_{c\in C}\exp(\langle g_c,f_i\rangle/\tau)}.
$$
:::

- **Text-space refinement.** Learnable token embeddings replace the first $Q$ of $P$ token embeddings in each of the first layers of the text encoder, re-initialised at every layer (Eq. 3). They are attached to the first 9 layers, each of length 4.

- **Diagonally Prominent Attention Map (DPAM).** In the frozen visual encoder, the Q-K self-attention of the later blocks (from the 6th layer) is replaced by a diagonally prominent variant (Q-Q, K-K or V-V; V-V is the default), which improves local patch semantics without training the encoder (§3.3, Appendix C). Q-Q matches V-V on segmentation but loses image-level accuracy; K-K is good for classification but worse at segmentation (§4.3, Fig. 6).

:::definition[Glocal loss]
A global cross-entropy on image-level normal/abnormal labels plus a local term summed over the selected intermediate layers $\mathcal{M}$ (Eq. 2), with $\lambda=4$.

$$
\begin{aligned}
L_{total}&=L_{global}+\lambda\sum_{M_l\in\mathcal{M}}L^{M_l}_{local},\\
L_{local}&=\mathrm{Focal}\big(\mathrm{Up}([S_n,S_a]),S\big)+\mathrm{Dice}\big(\mathrm{Up}(S_n),I-S\big)+\mathrm{Dice}\big(\mathrm{Up}(S_a),S\big),
\end{aligned}
$$

where $S$ is the ground-truth pixel mask and $\mathrm{Up}$ is upsampling to the image size (§3.3).
:::

The inference map combines the per-layer normal and abnormal maps and smooths the result:

```python
import torch


def anomaly_map(S_n_layers, S_a_layers, up, gaussian_blur):
    """Pixel-level map (Sec. 3.3, 'Training and Inference').
    S_n_layers, S_a_layers: per-layer normal / abnormal patch-similarity
    maps; up: upsample to image size; gaussian_blur: G_sigma, sigma=4.
    """
    m = sum(0.5 * (1.0 - up(S_n)) + 0.5 * up(S_a)
            for S_n, S_a in zip(S_n_layers, S_a_layers))
    return gaussian_blur(m)
```

**Training.** Auxiliary data only; the focal loss is the one of Lin et al. (2017) and the dice loss of Li et al. (2019). Adam, learning rate 0.001, batch size 8, 15 epochs, on a single RTX 3090 (Appendix A.1). Local features are taken from the top layer only in the reported configuration (§3.1, footnote 1). Evaluation protocol: tuning on the test split of MVTec AD to evaluate the other datasets, and on VisA to evaluate MVTec AD (§4.1, Appendix A.1). Across 17 datasets (7 industrial, 10 medical), image-level metrics are AUROC and AP and pixel-level metrics are AUROC and AUPRO, as dataset means over sub-categories (§4.1). Headline industrial numbers (Table 1), as (AUROC, AP) image-level and pixel-level: MVTec AD (91.5, 96.2) and (91.1, 81.4); VisA (82.1, 85.4) and (95.5, 87.0).

**Complexity.** The paper reports no parameter count, FLOPs or latency; the trainable part is the two prompt sets and the layer-wise text tokens on a frozen backbone.

# Implementations

Official PyTorch release by the paper's authors.

# Assessment

**Novelty.**

- Learns object-agnostic text prompts for normality and abnormality instead of class-name prompts (contrast to CLIP's "A photo of a [cls]" and to WinCLIP's hundreds of manually defined prompts).
- Glocal loss (Eq. 2) trains the prompts on both image-level labels and pixel-level masks; per-layer learnable text tokens (Eq. 3) refine the text space.
- V-V attention in the frozen visual encoder (DPAM) improves local semantics without training the encoder; segmentation comes from one forward pass rather than multiple window passes.

**Strengths.**

- Applies to unseen industrial and medical domains with no target images or class names, over 17 datasets (Tables 1-3).
- Competitive with WinCLIP on MVTec AD image-level (91.5, 96.2) against WinCLIP's (91.8, 96.5), at the cost of needing auxiliary data with masks (Table 1).
- Competitive or better than the full-shot PatchCore and RD4AD on DAGM and SDD (Appendix D, Table 7).
- The anomaly word is replaceable: swapping "damaged" for "anomalous", "flawed", "defective" or "blemished" changes MVTec AD image AUROC by at most about 0.2 points (Table 8).

**Limitations.**

- Trails the full-shot PatchCore and RD4AD, which see target normal images, on MVTec AD, VisA, MPDD and BTAD: MVTec AD image-level (AUROC, AP) is (91.5, 96.2) against PatchCore (99.0, 99.7) and RD4AD (98.7, 99.4); VisA is (82.1, 85.4) against (94.6, 95.9) and (95.3, 95.7) (Appendix D, Table 7). Compare with [PatchCore](/atlas/patchcore).
- Requires auxiliary data with both image-level labels and pixel-level masks; for the medical study the paper had to construct one from ColonDB plus Endo normals (163 normal, 380 anomalous samples, Appendix B).
- Cross-domain gap: image-level COVID-19 AUROC is 80.1 when tuned on MVTec AD (Table 2) and 70.9 when tuned on the ColonDB-derived set (Table 3); medical performance is lower than industrial (§4.2).
- Over-long prompts and over-deep text refinement hurt generalisation: performance declines for $E$ above 12 and beyond refinement depth 9 (Appendix D, Fig. 7).
- The evaluation tunes on the test split of MVTec AD, so zero-shot here means zero target-domain data; the paper has no Limitations section.

# References

1. Zhou, Q., Pang, G., Tian, Y., He, S., & Chen, J. *AnomalyCLIP: Object-agnostic Prompt Learning for Zero-shot Anomaly Detection.* arXiv 2310.18961, 2023. [arxiv](https://arxiv.org/abs/2310.18961)
2. Radford, A. et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arxiv](https://arxiv.org/abs/2103.00020)
3. Roth, K. et al. *Towards Total Recall in Industrial Anomaly Detection.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2106.08265)
4. Lin, T.-Y. et al. *Focal Loss for Dense Object Detection.* ICCV, 2017. [arxiv](https://arxiv.org/abs/1708.02002)
