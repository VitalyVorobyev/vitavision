---
title: "Grounding DINO"
date: 2026-12-13
summary: "Open-set text-prompted detector: an (image, text) pair in, boxes with phrase labels out; language is fused into a DINO-style DETR detector at the neck, query initialization and head, then pre-trained on detection, grounding and caption data for zero-shot transfer (Swin-L: 52.5 AP on COCO zero-shot)."
tags: ["deep-learning"]
domain: detection
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "172M (Swin-T), 341M (Swin-L)"
flops: "464 GFLOPs (Swin-T)"
prerequisites: [vision-language-models, detr, transformer, attention-mechanism]
failureModes: []
sources:
  primary: liu2024-grounding-dino
  references:
    - carion2020-detr
    - liu2021-swin
  notes: |
    Eq. 1 (Sec. 3.2): I_{N_q} = Top_{N_q}( Max^{(-1)}( X_I X_T^T ) ),
    X_I in R^{N_I x d}, X_T in R^{N_T x d}; Algorithm 1 (App. A.2).
    Architecture: Sec. 3, 3.1-3.5, Fig. 3, Fig. 4; Table 1 (fusion phases).
    Hyperparameters: Sec. 4.1, Table 8. Results: Tables 2 (COCO),
    3 (LVIS), 4 (ODinW), 5 (RefCOCO), 6 (RefC trade-off), 7 (ablation),
    11 (closed set, App. C.2), 20 (size, App. C.4). Limitations: Sec. 5.
implementations:
  - role: official
    repo: https://github.com/IDEA-Research/GroundingDINO
    commit: 856dde20aee659246248e20734ef9ba5214f5e44
    framework: pytorch
    license: "Apache-2.0"
---

# Motivation

Grounding DINO takes an image and a text prompt and returns a set of boxes, each paired with a noun phrase from the prompt. The prompt is either a concatenation of category names (open-set detection) or a referring expression (REC, one box per expression). The paper treats open-set, open-world and open-vocabulary detection as the same task. Its distinguishing property is tight fusion: language features enter the detector in all three phases of a closed-set detector (neck, query initialization, head). "DINO" in the name is the DETR-family detector DINO of Zhang et al. 2022 (not the self-supervised DINO), the closed-set base on which Grounding DINO is built.

# Architecture

**Family & shape.** Dual-encoder-single-decoder hybrid (Sec. 3). Inputs: an image and a text prompt of at most 256 tokens. Outputs: $N_q = 900$ candidate (box, per-token logit) predictions; the phrase label of a box comes from the prompt tokens its logits select. Image backbone: Swin Transformer ([swin](/atlas/swin), swappable; Swin-T for variant T, Swin-L for variant L). Text backbone: BERT-base. Feature dimension $d = 256$. The decoder follows a [DETR](/atlas/detr)-style design with object queries, bipartite matching and L1 + GIoU box losses.

**Blocks.** Three components implement the fusion, on top of the DINO detector (Sec. 3.1-3.3, Fig. 3):

1. *Feature enhancer (neck).* Multi-scale image features and text features pass through six layers. Each layer applies self-attention within each modality (deformable self-attention for image, vanilla self-attention for text), then image-to-text and text-to-image cross-attention, and finally an FFN on each modality (Fig. 3, block 2).
2. *Language-guided query selection (query initialization).* The $N_q$ image tokens most similar to any text token initialize the decoder queries (Eq. 1). Following DINO's mixed query selection, the positional part is a dynamic anchor box initialised from the selected encoder outputs and the content part is learnable.
3. *Cross-modality decoder (head).* Six layers, each with self-attention, image cross-attention (deformable), text cross-attention and an FFN; the text cross-attention layer is the one addition compared with the DINO decoder layer. Attention uses 8 heads and FFN dimension 2048.

A fourth element, sub-sentence level text features, changes how the prompt is encoded: attention masks block attention between unrelated category names in the concatenated prompt while each word keeps its own feature (Sec. 3.4, Fig. 4).

:::definition[Language-guided query selection (Eq. 1)]
With image features $X_I \in \mathbb{R}^{N_I \times d}$ and text features $X_T \in \mathbb{R}^{N_T \times d}$, where $N_I$ is the number of image tokens and $N_T$ the number of text tokens, the selected token indices are

$$
I_{N_q} = \mathrm{Top}_{N_q}\!\left(\mathrm{Max}^{(-1)}\!\left(X_I X_T^{\top}\right)\right)
$$

$\mathrm{Max}^{(-1)}$ takes the maximum along the last dimension, that is over text tokens, giving one score per image token; $\mathrm{Top}_{N_q}$ returns the indices of the $N_q$ largest scores. Typically $N_I > 10{,}000$ and $N_T < 256$ (Sec. 3.2).
:::

The selection step as a computation (Algorithm 1, App. A.2):

```python
def language_guided_query_selection(image_feat, text_feat, num_query):
    # image_feat: (bs, num_img_tokens, d), text_feat: (bs, num_text_tokens, d)
    logits = torch.einsum("bic,btc->bit", image_feat, text_feat)  # (bs, N_I, N_T)
    score_per_img_token = logits.max(-1)[0]                       # (bs, N_I)
    topk_idx = torch.topk(score_per_img_token, num_query, dim=1)[1]  # (bs, N_q)
    return topk_idx
```

**Training.** The loss combines L1 (weight 5.0) and GIoU (weight 2.0) box terms with a contrastive classification term: each query is dot-multiplied with the text features to give one logit per text token, and focal loss is applied to each logit; bipartite matching uses box and classification costs, and auxiliary losses follow each decoder layer and the encoder outputs (Sec. 3.5, Sec. 4.1). Pre-training data (App. B): COCO, Objects365 (O365) and OpenImage (OI) as detection data; GoldG and RefC as grounding data; caption data pseudo-labelled with GLIP (GLIP-T annotations for variant T, GLIP-L for variant L). Variant T uses O365v1 (about 600K images), variant L O365v2 (about 1.7M images). Detection prompts are category names sampled from all categories of a dataset on the fly. Optimization: AdamW, learning rate 1e-5 for image and text backbones and 1e-4 for the rest, weight decay 0.0001, gradient clip max norm 0.1, dropout 0.0 (Table 8). Swin-T is trained on 16 V100 GPUs with batch 32, Swin-L on 64 A100 GPUs with batch 64 (Sec. 4.1). Swin-T uses three feature scales from 8x to 32x plus an extra downsampled map; Swin-L uses four scales from 4x to 32x (Sec. 4.1).

Headline numbers, each with variant, pre-training data and setting. In the paper 'zero-shot' means only that the test dataset's training split is unused; O365 nearly covers all COCO categories, so COCO zero-shot is domain transfer rather than novel-category detection (footnote 1, Sec. 4.2):

| Benchmark (setting) | Variant, pre-training data | Result | Source |
|---|---|---|---|
| COCO (zero-shot) | T, O365 | 46.7 AP | Table 2 |
| COCO (zero-shot) | T, O365+GoldG | 48.1 AP | Table 2 |
| COCO (zero-shot) | T, O365+GoldG+Cap4M | 48.4 AP | Table 2 |
| COCO (zero-shot) | L, O365+OI+GoldG | 52.5 AP | Table 2 |
| COCO (fine-tuned) | L, O365+OI+GoldG | 62.6 val / 62.7 test-dev AP | Table 2 |
| LVIS minival (zero-shot) | T, O365+GoldG | 25.6 AP | Table 3 |
| LVIS minival (zero-shot) | T, O365+GoldG+Cap4M | 27.4 AP | Table 3 |
| LVIS minival (zero-shot) | L, O365+OI+GoldG+Cap4M+COCO+RefC | 33.9 AP | Table 3 |
| ODinW (zero-shot) | T, O365+GoldG | 20.0 mean / 9.5 median AP | Table 4 |
| ODinW (zero-shot) | T, O365+GoldG+Cap4M | 22.3 mean / 11.9 median AP | Table 4 |
| ODinW (zero-shot) | L, O365+OI+GoldG+Cap4M+COCO+RefC | 26.1 mean / 18.4 median AP | Table 4 |
| RefCOCO val (fine-tuned) | T, O365+GoldG+RefC | 89.19 | Table 5 |
| RefCOCO val (fine-tuned) | L, O365+OI+GoldG+Cap4M+COCO+RefC | 90.56 (possible data leak: COCO includes RefC validation images) | Table 5 |

The 52.5 COCO figure and the 26.1 ODinW figure belong to different L checkpoints: the former is pre-trained without COCO and RefC data, the latter with them. Under the same O365 setting, Grounding DINO T reaches 46.7 AP on COCO zero-shot against 46.2 for DINO with Swin-T, a gain of 1.8 AP over GLIP under the same setting (Table 2, Sec. 4.2).

**Complexity.** Swin-T: 172M parameters, 464 GFLOPs, 8.37 FPS, against 232M, 488 GFLOPs and 6.11 FPS for GLIP-T (Table 20; the FPS hardware is not stated). Swin-L: 341M parameters (Table 4).

# Implementations

The authors' repository, released with the paper; the paper releases inference code and some checkpoints (Abstract). At the pinned commit the README lists Swin-T (O365, GoldG, Cap4M) and Swin-B checkpoints, no Swin-L checkpoint, and no training code.

# Assessment

**Novelty.**

- Fuses language in all three phases of the detector (neck, query initialization, head); Table 1 marks Grounding DINO as fusing in phases A, B and C.
- Language-guided query selection initializes decoder queries from the image tokens most similar to the prompt (Eq. 1), rather than from image features alone.
- Adopts and refines GLIP's grounded pre-training, concatenating category names into the prompt, and adds sub-sentence level text features that remove attention between unrelated category names.
- Evaluates referring expression comprehension in addition to open-set detection.

**Strengths.**

- COCO zero-shot: Swin-T (O365) 46.7 AP, +1.8 over GLIP-T under the same setting; Swin-L (O365, OI, GoldG) 52.5 AP (Table 2, Sec. 4.2).
- ODinW zero-shot: T (O365+GoldG) 20.0 mean / 9.5 median AP and the L variant 26.1 / 18.4 (Table 4); [OWL-ViT](/atlas/owl-vit) with ViT L/14 (CLIP) is listed in the same table at 18.8 mean / 9.8 median AP.
- Each fusion component and the sub-sentence text prompt contribute in the Swin-T, O365 ablation (Table 7; COCO zero-shot / COCO fine-tune / LVIS zero-shot): the full model scores 46.7 / 56.9 / 16.1; without encoder fusion 45.8 / 56.1 / 13.1; static query selection 46.3 / 56.6 / 13.6; without text cross-attention 46.1 / 56.3 / 14.3; word-level text prompt 46.4 / 56.6 / 15.6.
- Box output is usable as a text-prompted proposer for downstream tools: the paper chains detected boxes to Stable Diffusion inpainting and to GLIGEN (App. D.4-D.5).

**Limitations.**

- Rare LVIS categories: Swin-T (O365, GoldG) reaches 14.4 APr against 17.7 for GLIP-T (C) (Table 3); the paper notes DETR-like models often show lower rare-category AP and that this may be a characteristic of the architecture (Sec. 4.2).
- REC depends on REC data: without RefC in pre-training, Swin-T (O365, GoldG) scores 50.41 on RefCOCO val; with RefC in pre-training 73.98; with fine-tuning 89.19 (Table 5, Sec. 4.3). Each RefCOCO expression has one target box, while the model tends to predict multiple objects (App. D.3).
- Adding RefC data trades accuracy elsewhere: LVIS zero-shot falls from 25.6 to 21.9 and ODinW from 20.0 to 17.7, while COCO improves (Table 6, Swin-T).
- In closed-set training (ResNet-50, 12 epochs) Grounding DINO reaches 48.1 AP against 49.0 for the DINO 4-scale detector (Table 11); the paper suspects the added components make optimization harder. Separately, for COCO fine-tuning of the Swin-L model the paper reports that the benefit of 1.5x larger input images is reduced (63.0 vs 62.7 AP test-dev; Table 2, Sec. 4.2).
- No segmentation output, unlike GLIPv2; less training data than the largest GLIP model; false positives in some cases (Sec. 5). PlantDoc on ODinW scores 0.36 AP against 1.1 for GLIP (App. C.8).
- Training cost is high: 64 A100 GPUs for Swin-L (Sec. 4.1).
- For the choice between this model and OWL-ViT, see [When to choose OWL-ViT over Grounding DINO](/atlas/owl-vit#when-to-choose-owl-vit-over-grounding-dino).

The paper positions the design against CLIP-reliant open-set detectors, arguing that image-text pre-training of CLIP is limited for region-text detection tasks (Introduction); the text backbone here is BERT-base, not [CLIP](/atlas/clip).

# References

1. Liu, S., Zeng, Z., Ren, T., Li, F., Zhang, H., Yang, J., Jiang, Q., Li, C., Yang, J., Su, H., Zhu, J., & Zhang, L. *Grounding DINO: Marrying DINO with Grounded Pre-training for Open-Set Object Detection.* ECCV, 2024. [arXiv 2303.05499](https://arxiv.org/abs/2303.05499)
2. Zhang, H., Li, F., Liu, S., Zhang, L., Su, H., Zhu, J., Ni, L. M., & Shum, H.-Y. *DINO: DETR with Improved DeNoising Anchor Boxes for End-to-End Object Detection.* 2022. Cited as reference [57] in the Grounding DINO paper.
3. Carion, N., Massa, F., Synnaeve, G., Usunier, N., Kirillov, A., & Zagoruyko, S. *End-to-End Object Detection with Transformers.* ECCV, 2020. [arXiv 2005.12872](https://arxiv.org/abs/2005.12872)
4. Liu, Z., Lin, Y., Cao, Y., Hu, H., Wei, Y., Zhang, Z., Lin, S., & Guo, B. *Swin Transformer: Hierarchical Vision Transformer using Shifted Windows.* ICCV, 2021. [arXiv 2103.14030](https://arxiv.org/abs/2103.14030)
