---
title: "DINOv2"
date: 2026-06-27
summary: "A self-supervised ViT trained on a curated 142M-image dataset that yields general-purpose visual features usable frozen — via kNN or linear probes — for classification, dense depth and segmentation without finetuning."
tags: ["deep-learning"]
domain: representation-learning
author: "Vitaly Vorobyev"
quality: canonical
difficulty: advanced
arch_family: vit
params: "ViT-S/B/L/g; ViT-g ~1.1B"
prerequisites: [vit, attention-mechanism, self-supervised-learning, knowledge-distillation]
sources:
  primary: oquab2023-dinov2
  references:
    - dosovitskiy2020-vit
    - he2021-mae
    - caron2021-dino
relations:
  - type: extended_by
    target: dinov3
    confidence: high
  - type: feeds_into
    target: depth-anything
    confidence: high
  - type: feeds_into
    target: depth-anything-v2
    confidence: high
  - type: feeds_into
    target: depth-anything-3
    confidence: high
  - type: feeds_into
    target: vggt
    confidence: high
  - type: feeds_into
    target: rf-detr
    confidence: high
  - type: compared_with
    target: mae
    confidence: high
  - type: feeds_into
    target: openvla
    confidence: high
  - type: feeds_into
    target: roma
    confidence: high
    caution: "RoMa takes its coarse features from a frozen DINOv2 ViT-L/14; fine features come from a separate VGG19."
  - type: feeds_into
    target: dinomaly
    confidence: high
    caution: "The encoder is the register variant of DINOv2, kept frozen; its middle layers are both the input and the target of the decoder."
implementations:
  - role: official
    repo: https://github.com/facebookresearch/dinov2
    commit: 7764ea0f912e53c92e82eb78a2a1631e92725fc8
    framework: pytorch
    license: Apache-2.0
    weights_license: Apache-2.0
---

# Motivation

Takes an arbitrary RGB image and produces two outputs from a frozen Vision Transformer encoder: a CLS token encoding holistic image semantics, and a spatial field of patch tokens carrying dense, spatially-grounded local information. Neither the backbone nor its projection heads are updated at evaluation time — no finetuning, no task-specific pretraining. The defining property is that discriminative self-supervised training on a curated large-scale corpus yields features that match or exceed weakly-supervised (text-guided) models on image-level classification and retrieval while decisively outperforming them on dense pixel-level tasks (semantic segmentation, monocular depth). This contrasts with MAE's masked reconstruction objective, which produces features that are competitive only after full supervised finetuning, and with the original DINO trained on ImageNet-1k, which is too data-limited to transfer reliably across domains.

# Architecture

**Family & shape.** Pure ViT backbone with patch size 14, used in four released configurations. Encoder input: $H \times W \times 3$ RGB image, where $H$ and $W$ are multiples of 14. Encoder outputs: a sequence of $N+1$ tokens of dimension $D$, where $N = HW / 196$ — the CLS token plus $N$ patch tokens. Pretraining appends two separate MLP projection heads (128k-prototype softmax banks), one for the image-level DINO loss and one for the patch-level iBOT loss.

**Blocks.** Training combines three objectives in a student-teacher framework with an exponential-moving-average (EMA) teacher.

*Image-level loss (DINO, §4).* Student and teacher ViTs each process multi-scale crops of the same image. CLS tokens are fed to the respective DINO heads; loss is a cross-entropy between teacher and student softmax outputs:

:::definition[DINO image-level loss]
The teacher output $p_t$ uses Sinkhorn-Knopp centering (3 iterations); the student output $p_s$ uses plain softmax.

$$
L_{\text{DINO}} = -\sum p_t \log p_s
$$
:::

*Patch-level loss (iBOT, §4).* A random subset of patches is masked for the student but not for the teacher. A separate iBOT head processes the student mask tokens and the corresponding teacher patch tokens with the same SK-centering recipe:

:::definition[iBOT patch-level loss]
Index $i$ runs over masked patch positions. Separate (untied) DINO and iBOT heads are used at scale; the original iBOT shared them, but at scale the authors found untying performs better (§4).

$$
L_{\text{iBOT}} = -\sum_i p_t^i \log p_s^i
$$
:::

*KoLeo regularizer (§4).* Applied on $\ell_2$-normalised CLS tokens from the first global crop, computed per-GPU. It maximises the minimum pairwise distance in the batch (Kozachenko-Leonenko entropy estimator):

$$
L_{\text{koleo}} = -\frac{1}{n}\sum_{i=1}^{n} \log(d_{n,i}), \qquad d_{n,i} = \min_{j \neq i} \| x_i - x_j \|
$$

weighted 0.1 (App. B.1). Taking the DINO and iBOT terms with unit weight (an assumption; the paper does not write the total objective), $L = L_{\text{DINO}} + L_{\text{iBOT}} + 0.1 \cdot L_{\text{koleo}}$.

The teacher weights are an EMA of the student with a cosine momentum schedule from 0.994 to 1.0 over 625k iterations (App. B.1/Table 16).

**Training.** The training dataset, LVD-142M, is assembled automatically without human annotation. Starting from a 1.2B-image web crawl, self-deduplication at cosine similarity $> 0.6$ reduces this to 1.1B images; relative deduplication against the train/test splits of the evaluation benchmarks at cosine similarity $> 0.45$ further reduces to 744M images; LVD-142M then combines 24 curated datasets (Table 15): ImageNet-22k, Google Landmarks v2 and Mapillary SLS are included as is, and the uncurated pool is retrieved against them — sample-based for datasets over 1M images ($k{=}4$ for Google Landmarks v2 and ImageNet-22k, $k{=}32$ for ImageNet-1k), cluster-based with 100,000 k-means clusters for smaller ones, capped at 1M per dataset, selecting 142M images (§3 / App. A.3, App. A.4). Ablation on Table 2 shows LVD-142M reaches 85.8% ImageNet-1k linear accuracy versus 83.3% for an equal-size (142M) random sample of the uncurated source.

ViT-g/14 and ViT-L/14 are trained from scratch. ViT-S/14, ViT-B/14, and a second ViT-L/14 variant are trained by distillation from a frozen ViT-g/14 teacher — same training loop but without masking or stochastic depth, and with the iBOT loss applied on the two global crops (§5). A high-resolution adaptation phase fine-tunes all models at 518×518 for 10k extra iterations (App. B.2), which is almost as good as full high-resolution training on ImageNet-1k and ADE-20k at a fraction of its compute; full training at 416 is about 3× the cost of 224 (§6.6, Fig. 6).

Key hyperparameters (App. B.1/Table 16–17): AdamW, weight decay cosine 0.04→0.2, LR warmup 100k iterations, backbone in float16 with DINO/iBOT head gradients in float32, stochastic depth rate 0.4 for ViT-L and ViT-g from-scratch (stabilised by LayerScale initial value 1e-5), batch size 3072 (from-scratch) / 2048 (distilled). The four released model configs (App. B.1/Table 17):

| Variant | Embed dim | Heads | Blocks | FFN |
|---|---|---|---|---|
| ViT-S/14 | 384 | 6 | 12 | MLP |
| ViT-B/14 | 768 | 12 | 18 | MLP |
| ViT-L/14 | 1024 | 16 | 24 | SwiGLU (scratch) / MLP (distil) |
| ViT-g/14 | 1536 | 24 | 40 | SwiGLU |

Note that ViT-B/14 uses 18 blocks, not the standard 12, so its parameter count is non-standard and not explicitly stated in the paper.

**Complexity.** ViT-g/14 has 1.1B parameters (§5). Full from-scratch training of ViT-g/14 consumes 22,016 A100-hours (9.7 MWh, 3.7 tCO₂ eq, Table 14). The implementation is approximately 2× faster and requires 3× less memory than the prior iBOT baseline at the same scale (§1), achieved via FlashAttention, sequence packing, and efficient stochastic depth.

# Implementations

Official PyTorch release from Facebook AI Research; ships training code, model configs, and pretrained checkpoints for all four sizes under Apache-2.0.

# Assessment

## What v2 changed over v1

Relative to [dino](/atlas/dino), which trains on ImageNet-1k (~1.28M images) with ViT-S/B backbones up to 21M/85M parameters, DINOv2 changes five things:

- **A second, patch-level loss.** DINO's image-level self-distillation cross-entropy is kept as one of *two* objectives; the iBOT masked-image-modeling loss on patch tokens is added for dense-task quality.
- **Centering mechanism.** DINO's EMA centering is replaced by 3 iterations of Sinkhorn-Knopp normalization on the teacher branch, following Ruan et al. (2023)'s recommendation — consistent with DINO's own ablation showing SK barely changes small-scale results (72.2/76.0 vs 72.8/76.1 k-NN/linear).
- **Teacher momentum schedule.** Cosine 0.996 → 1 in DINO becomes 0.994 → 1.0 over 625k iterations.
- **Scale and distillation.** LVD-142M curated images and backbones up to ViT-g/14 at 1.1B parameters; the smaller S/B/L variants are distilled from the frozen ViT-g teacher rather than trained from scratch (see [knowledge-distillation](/atlas/knowledge-distillation)).
- **A new regularizer and a fixed patch size.** The KoLeo entropy term (weight 0.1) is absent from v1; patch size standardizes on 14 where DINO explored 16 and 8.

**Novelty.**

- Discriminative self-supervised learning (DINO + iBOT combined objective) produces **frozen-usable features** competitive with text-supervised models on dense tasks — a capability that neither MAE (reconstruction-based, features are weak frozen) nor original DINO (trained only on ImageNet-1k) demonstrated.
- The **LVD-142M automatic data curation pipeline** — multi-stage web crawl deduplication followed by retrieval-based image selection, entirely without human annotation — shows that data quality at 142M scale is decisive: the curated set outperforms an equal-size (142M) random sample of the uncurated source by 2.5% ImageNet-1k linear accuracy (Table 2).
- **Large-to-small model distillation**: ViT-S/B/L are trained by distillation from the frozen ViT-g/14 teacher rather than from scratch, improving quality on small models while reusing the curated features from the expensive flagship run.
- **Untied DINO and iBOT projection heads** at scale — the original iBOT shared heads, but at scale the authors found that separating them performs better (§4).

**Strengths.**

- Frozen ImageNet-1k linear probe: ViT-g/14 86.5%; kNN 83.5% (Table 4, §7.1) — on par with EVA-CLIP ViT-g/14 (86.4% linear / 83.5% kNN) and above OpenCLIP ViT-G/14 (86.2% / 83.2%), with no text supervision (Table 4).
- Frozen ADE-20k semantic segmentation: ViT-g/14 49.0 mIoU (linear head), 53.0 mIoU (+ms, res 640, 4-layer concatenation) — approaching finetuned MAE UperNet at 53.6 mIoU (Table 10, §7.4). The iBOT patch-level loss is the critical enabler: ablation shows +2.9 mIoU on ADE-20k from the patch-level loss alone (44.2 → 47.1, Table 3b, §6.4).
- Frozen NYUd depth estimation (DPT decoder): ViT-g/14 RMSE 0.279 — below the BinsFormer SOTA of 0.330 at publication time (Table 11, §7.4).
- Frozen instance retrieval: Oxford-Hard mAP 52.3 for ViT-g (54.0 for ViT-L), +34 mAP points over OpenCLIP-G's 19.7 (Table 9); iNaturalist-2021 85.7% (+9.7 pp vs OpenCLIP-G) (§7.2–7.3). KoLeo adds >8 mAP on Oxford-M in ablation (Table 3a).
- Used as the pretrained initialisation for Depth Anything (v1-3), VGGT and RF-DETR.

**Limitations.**

- **Compute and data-curation cost**: ViT-g/14 training requires 22,016 A100-hours (Table 14); reproducing the full LVD-142M pipeline requires access to a large-scale web image crawl and significant deduplication compute. Smaller variants benefit from distillation but still require the teacher run.
- **Geographic and socioeconomic bias**: The model remains biased toward Western countries and high-income households (§8.1). Dollar Street fairness evaluation shows a 15.7-point gap between Africa (74.0%) and Europe (89.7%), and a 23.1-point gap between low-income (67.4%) and high-income (90.5%) households (Table 12, §8.1).
- **Weak temporal reasoning**: frozen ViT-g/14 features reach 38.3% on Something-Something v2 versus 91.2% on UCF-101 and 78.4% on Kinetics-400 (Table 7, §7.2), with an 8-frame linear probe: above OpenCLIP-G (35.8) but below iBOT ViT-L/16 (38.7), and low in absolute terms.
- **No text-image alignment**: features are image-only — zero-shot text-driven inference (CLIP-style) is not supported.
- **ViT-S/B/L parameter counts not stated in the paper**: only ViT-g/14 at 1.1B is explicit (§5); ViT-B/14 has 18 blocks (not the standard 12), so standard ViT-B estimates (~86M) do not apply.

# References

1. Oquab, M., Darcet, T., Moutakanni, T., et al. (Meta AI Research). *DINOv2: Learning Robust Visual Features without Supervision.* TMLR, 2024. [arXiv 2304.07193](https://arxiv.org/abs/2304.07193)
2. Dosovitskiy, A. et al. *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale.* ICLR, 2021. [arXiv 2010.11929](https://arxiv.org/abs/2010.11929)
3. He, K., Chen, X., Xie, S., Li, Y., Dollár, P., & Girshick, R. *Masked Autoencoders Are Scalable Vision Learners.* CVPR, 2022. [arXiv 2111.06377](https://arxiv.org/abs/2111.06377)
