---
title: "MaskFormer"
date: 2026-12-12
summary: "Mask-classification segmenter — backbone, FPN-style pixel decoder and a DETR-style transformer decoder with $N=100$ queries predict $N$ (binary mask, class) pairs trained by bipartite matching; one model, loss and recipe serve semantic and panoptic segmentation, with 55.6 mIoU on ADE20K and 52.7 PQ on COCO panoptic (Swin-L)."
tags: ["deep-learning", "dense-prediction"]
domain: segmentation
tasks: [image-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: hybrid
params: "41M (R50), 212M (Swin-L†)"
flops: "53G (R50), 375G (Swin-L†), ADE20K crop"
prerequisites: [convolutional-neural-network, attention-mechanism, transformer]
failureModes: []
relations:
  - type: extended_by
    target: mask2former
    confidence: high
    caution: "Mask2Former keeps the mask-classification meta-architecture and adds masked attention and multi-scale decoding."
  - type: alternative_formulation_of
    target: fcn-semantic-segmentation
    confidence: medium
    caution: "The paper presents mask classification as an alternative paradigm to per-pixel classification; it matches per-pixel models on 19-class Cityscapes and never benchmarks FCN itself."
sources:
  primary: cheng2021-maskformer
  references:
    - carion2020-detr
    - long2015-fcn
    - lin2017-fpn
    - cheng2022-mask2former
  notes: |
    Eq. 1 (Sec. 3.2): L_mask-cls = sum_j [ -log p_sigma(j)(c_j^gt) +
    1[c_j^gt != none] L_mask(m_sigma(j), m_j^gt) ], sigma the optimal
    bipartite matching; L_mask = focal (weight 20.0) + dice (weight 1.0)
    (Sec. 4.1); matching cost -p_i(c_j^gt) + L_mask (Sec. 3.2). Mask
    prediction (Sec. 3.3): m_i[h,w] = sigmoid(E_mask[:,i]^T E_pixel[:,h,w]).
    Architecture (Sec. 3.3, Fig. 2): backbone stride 32, pixel decoder with
    256 channels stopping at stride 4 (Sec. 4.1), 6 decoder layers, N=100
    queries, 2-hidden-layer 256-channel MLP, "no object" weight 0.1.
    Table 1 (ADE20K val): R50 44.5 s.s. / 46.7 m.s., 41M, 53G, 24.5 fps
    vs DeepLabV3+ R50c 21.0 fps; Swin-L† 54.1 / 55.6, 212M, 375G.
    Table 2: gain over PerPixelBaseline+ of +2.6 ADE20K, +2.9 COCO-Stuff,
    +3.5 ADE20K-Full, 0.0 Cityscapes mIoU. Table 3 (COCO panoptic val):
    DETR R50+6Enc 43.4 PQ, MaskFormer R50+6Enc 46.5, Swin-L† 52.7
    (PQ_Th 58.5, PQ_St 44.0). Query-count ablation (Sec. 4.4): N=100 gives
    44.5 mIoU, N=1000 gives 35.4. Training (Sec. 4.1-4.2): AdamW, poly LR,
    lr 1e-4 (ResNet) / 6e-5 (Swin), weight decay 1e-4 / 1e-2, 160k
    iterations on 8 V100 for ADE20K.
implementations:
  - role: official
    repo: https://github.com/facebookresearch/MaskFormer
    commit: da3e60d85fdeedcb31476b5edd7d328826ce56cc
    framework: pytorch
    license: CC-BY-NC-4.0
draft: false
---

# Motivation

MaskFormer takes an RGB image and outputs a set of $N$ (binary mask, class label) pairs, instead of a class vector at every pixel. Each query predicts one segment with one global label, supervised by DETR-style bipartite matching, so the same model, loss and training procedure cover semantic and panoptic segmentation. The named distinction from per-pixel classifiers such as [FCN](/atlas/fcn-semantic-segmentation) is the output unit: a mask with a single class instead of $K$ per-pixel class scores. The advantage of this formulation grows with the number of classes.

# Architecture

**Family & shape.** Hybrid encoder-decoder: a CNN (ResNet-50/101/101c) or Transformer (Swin-T/S/B/L) backbone, an FPN-style pixel decoder and a standard Transformer decoder. Input: $H \times W \times 3$ image. Output: $N$ pairs $z = \{(p_i, m_i)\}_{i=1}^{N}$ with $p_i \in \Delta^{K+1}$ (the $K$ classes plus a "no object" label $\varnothing$) and $m_i \in [0,1]^{H \times W}$ (Sec. 3.2). The backbone yields features $\mathcal{F}$ at stride $S = 32$ (Sec. 3.3).

**Blocks.** Three modules (Sec. 3.3, Fig. 2):

- **Pixel decoder.** Light FPN-style upsampler (Sec. 4.1) that progressively upsamples $\mathcal{F}$ by 2x to per-pixel embeddings $\mathcal{E}_\text{pixel} \in \mathbb{R}^{256 \times H \times W}$; in the implementation upsampling stops at stride 4, followed by a 1x1 convolution. All its feature maps have 256 channels.
- **Transformer decoder.** Standard decoder with $N = 100$ learnable queries (zero-initialised, with learnable per-query positional encoding) that cross-attend to $\mathcal{F}$ over 6 layers, giving per-segment embeddings $\mathcal{Q} \in \mathbb{R}^{C_\mathcal{Q} \times N}$. A loss is applied after every decoder layer.
- **Segmentation module.** A linear classifier on $\mathcal{Q}$ gives $\{p_i\}$; a 2-hidden-layer MLP (256 channels) gives mask embeddings $\mathcal{E}_\text{mask} \in \mathbb{R}^{256 \times N}$. Masks come from a sigmoid of a dot product, so masks may overlap:

$$m_i[h,w] = \sigma\!\left(\mathcal{E}_\text{mask}[:,i]^{\top} \cdot \mathcal{E}_\text{pixel}[:,h,w]\right)$$

```python
import torch


def predict_masks(
    mask_embed: torch.Tensor,   # [B, N, 256]  MLP output on decoder queries
    pixel_embed: torch.Tensor,  # [B, 256, H, W]  pixel decoder output
) -> torch.Tensor:
    """Per-query binary mask logits; sigmoid gives m_i[h, w] (Sec. 3.3)."""
    return torch.einsum("bnc,bchw->bnhw", mask_embed, pixel_embed)
```

Inference for semantic segmentation combines the masks by matrix multiplication into $\arg\max_{c \in \{1..K\}} \sum_i p_i(c)\, m_i[h,w]$ with $\varnothing$ excluded. Panoptic inference assigns each pixel to the pair maximising $p_i(c_i)\, m_i[h,w]$, drops masks with class confidence below 0.8 (0.7 on ADE20K), and marks masks that keep less than 80% of their area as VOID (Sec. 4.2).

:::definition[Mask-classification loss (Eq. 1)]
With $\sigma$ the optimal bipartite matching between the $N$ predictions and the ground-truth segments (padded with $\varnothing$), the loss is

$$\mathcal{L}_\text{mask-cls}(z, z^\text{gt}) = \sum_{j=1}^{N}\left[-\log p_{\sigma(j)}(c_j^\text{gt}) + \mathbb{1}_{c_j^\text{gt} \neq \varnothing}\,\mathcal{L}_\text{mask}(m_{\sigma(j)}, m_j^\text{gt})\right]$$

where $\mathcal{L}_\text{mask}$ is a linear combination of focal loss and dice loss with $\lambda_\text{focal} = 20.0$ and $\lambda_\text{dice} = 1.0$. The matching cost between prediction $i$ and ground truth $j$ is $-p_i(c_j^\text{gt}) + \mathcal{L}_\text{mask}(m_i, m_j^\text{gt})$; no boxes are used.
:::

**Training.** Datasets: ADE20K (150 classes), COCO-Stuff-10K, ADE20K-Full (847 classes), Cityscapes, Mapillary Vistas, COCO panoptic and ADE20K-Panoptic. AdamW with a poly schedule; learning rate $10^{-4}$ (ResNet) or $6 \times 10^{-5}$ (Swin), weight decay $10^{-4}$ or $10^{-2}$; 160k iterations on 8 V100 GPUs for ADE20K; "no object" class weight 0.1 (Sec. 4.1-4.2). Headline results: 55.6 mIoU on ADE20K val (Swin-L$^\dagger$, multi-scale, Table 1) and 52.7 PQ on COCO panoptic val (Swin-L$^\dagger$, Table 3). $^\dagger$ denotes an ImageNet-22K pretrained backbone.

| ADE20K val (Table 1) | mIoU s.s. | mIoU m.s. | Params | FLOPs |
|---|---|---|---|---|
| R50 | 44.5 | 46.7 | 41M | 53G |
| R101c | 46.0 | 48.1 | 60M | 80G |
| Swin-S | 49.8 | 51.0 | 63M | 79G |
| Swin-L$^\dagger$ | 54.1 | 55.6 | 212M | 375G |

| COCO panoptic val (Table 3) | PQ | PQ$_\text{Th}$ | PQ$_\text{St}$ |
|---|---|---|---|
| DETR, R50+6Enc | 43.4 | 48.2 | 36.3 |
| MaskFormer, R50+6Enc | 46.5 | 51.0 | 39.8 |
| MaskFormer, Swin-L$^\dagger$ | 52.7 | 58.5 | 44.0 |

**Complexity.** 41M parameters and 53 GFLOPs with R50; 212M and 375 GFLOPs with Swin-L$^\dagger$ (Table 1). The R50 model runs at 24.5 fps against 21.0 fps for DeepLabV3+ R50c (Table 1; the paper cautions that fps from different environments is not directly comparable). Against Swin-UperNet, Swin-L$^\dagger$ MaskFormer uses 212M vs 234M parameters and 375G vs 647G FLOPs (Sec. 1). One pixel decoder is shared by all queries, whereas DETR's mask head upsamples independently per query (Sec. 5).

# Implementations

Official PyTorch release from Facebook AI Research; the code is under a non-commercial licence (see Limitations).

# Assessment

**Novelty.**

- Replaces per-pixel classification ([FCN](/atlas/fcn-semantic-segmentation) and its successors) with mask classification for semantic segmentation, trained by the loss of Eq. 1 alone (Sec. 3.2).
- Applies [DETR](/atlas/detr)'s set-prediction mechanism to masks instead of boxes, as a box-free simplification of DETR (Table 3 caption).
- Uses a shared FPN-style pixel decoder and a dot-product mask head, so per-query mask cost does not include a separate upsampler (Sec. 3.3, Sec. 5).
- One model, loss and training procedure for semantic and panoptic segmentation (Sec. 4.3). [Mask2Former](/atlas/mask2former) extends this design with masked attention.

**Strengths.**

- The gain over the per-pixel baseline grows with vocabulary size: +0.0 mIoU on Cityscapes (19 classes), +2.6 on ADE20K (150), +2.9 on COCO-Stuff (171), +3.5 on ADE20K-Full (847) (Table 2).
- COCO panoptic: 46.5 PQ vs DETR's 43.4 with R50+6Enc (Table 3), with the larger margin on stuff classes (PQ$_\text{St}$ 39.8 vs 36.3).
- ADE20K mIoU 55.6 with Swin-L$^\dagger$, +2.1 over the prior Swin-UperNet state of the art (2021), with 10% fewer parameters and 40% fewer FLOPs (Sec. 1, Table 1).

**Limitations.**

- Training cost is high: the paper reports single panoptic runs "due to prohibitive training costs" and trains COCO models on 64 V100 GPUs (Sec. 4, 4.2). Mask2Former later reports that MaskFormer fits only one image per 32 GB GPU, because of high-resolution mask prediction, and needs 300 COCO epochs (Mask2Former Sec. 1, 3.3).
- Mask quality is the limiting factor: on Cityscapes it matches the per-pixel baseline in mIoU and recognises regions better (RQ$^\text{St}$), but lags in per-pixel segmentation quality (SQ$^\text{St}$, a metric that treats every class as stuff); the paper concludes that where recognition is easy, pixel-level accuracy is the main challenge for mask classification (Sec. 4.3, App. B).
- Query count matters: $N$ must be at least the number of ground-truth segments, and $N = 1000$ drops ADE20K mIoU from 44.5 to 35.4 (Sec. 3.2, 4.4). A single decoder layer suffices for semantic segmentation but not for panoptic, where duplicate predictions need several layers (Sec. 4.4).
- The official repository carries the CC-BY-NC-4.0 licence, so code use is restricted to non-commercial purposes.

# References

1. Cheng, B., Schwing, A. G., & Kirillov, A. *Per-Pixel Classification is Not All You Need for Semantic Segmentation.* NeurIPS, 2021. [arxiv](https://arxiv.org/abs/2107.06278)
2. Carion, N., Massa, F., Synnaeve, G., Usunier, N., Kirillov, A., & Zagoruyko, S. *End-to-End Object Detection with Transformers.* ECCV, 2020. [arxiv](https://arxiv.org/abs/2005.12872)
3. Long, J., Shelhamer, E., & Darrell, T. *Fully Convolutional Networks for Semantic Segmentation.* CVPR, 2015. [arxiv](https://arxiv.org/abs/1411.4038)
4. Lin, T.-Y., Dollar, P., Girshick, R., He, K., Hariharan, B., & Belongie, S. *Feature Pyramid Networks for Object Detection.* CVPR, 2017. [arxiv](https://arxiv.org/abs/1612.03144)
5. Cheng, B., Misra, I., Schwing, A. G., Kirillov, A., & Girdhar, R. *Masked-attention Mask Transformer for Universal Image Segmentation.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2112.01527)
