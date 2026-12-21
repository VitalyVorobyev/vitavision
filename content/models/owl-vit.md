---
title: "OWL-ViT"
date: 2026-12-13
summary: "Open-vocabulary detector built from an image-text pre-trained ViT: pooling removed, one box and one class embedding per output token, text-query embeddings as classifier weights, no decoder and no image-text fusion; fine-tuned end-to-end with a bipartite matching loss. 34.6 AP / 31.2 AP_rare on LVIS (ViT-L/14, CLIP initialisation), and image-conditioned one-shot detection with no model change."
tags: ["deep-learning"]
domain: detection
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: vit
prerequisites: [vision-language-models, vit, clip, detr, transformer]
failureModes: []
relations:
  - type: compared_with
    target: grounding-dino
    confidence: medium
    caution: "Compared only on ODinW zero-shot in Grounding DINO's Table 4 (CLIP ViT-L/14 OWL-ViT); OWL-ViT has no cross-modal fusion; training data and model sizes differ."
sources:
  primary: minderer2022-owlvit
  references:
    - carion2020-detr
    - dosovitskiy2020-vit
    - radford2021-clip
    - liu2024-grounding-dino
  notes: |
    Sec. 3.1: remove token pooling and final projection, linear class-embedding
    projection per token, box from a small MLP, text embeddings replace the
    classification weights, no image-text fusion. Sec. 3.2: DETR bipartite
    matching loss with focal sigmoid cross-entropy (cited to Deformable DETR),
    pseudo-negative queries. Sec. 4.1: default box centred on the token's patch,
    text model 12 layers / 512 / 2048 / 8 heads, batch 256, at most 140k steps.
    A1.3: focal alpha 0.3, gamma 2.0, text input 16 tokens. A1.7 (image
    embeddings as queries): f(z_i) = sum_j z_i . z_j^T, argmin over the group
    with IoU > 0.65. Table 1: LVIS AP / AP_rare by backbone. Table 2: one-shot
    COCO AP50, unseen mean 41.8 vs AIT 24.3. Table 3: ablations on R26+B/32.
    Table A3: per-model hyper-parameters. Table A4: COCO and O365 results.
implementations:
  - role: official
    repo: https://github.com/google-research/scenic
    commit: 77d19427a71d9fb8318b656d9710d4dfd7af0ba7
    framework: jax
    license: Apache-2.0
draft: false
---

# Motivation

OWL-ViT takes an RGB image and a set of queries and returns, for each image token, one box and the probability with which each query applies to it. A query is a free-text category name or an embedding derived from an example image. The named distinction from a closed-vocabulary detector such as [DETR](/atlas/detr) is the classifier: the fixed classification weights are replaced by query embeddings, so the label space is a per-image input. The paper notes that this subsumes classical closed-vocabulary detection as the special case in which the complete set of category names is the query set for each image (Sec. 3.1). Detectors trained on annotated boxes are limited to a small, fixed set of semantic categories because localised labels are costly (Sec. 1); image-text pre-training supplies the open vocabulary.

# Architecture

**Family & shape.** Encoder-only transformer detector. Input: an image (pre-training at $224 \times 224$ for most models; detection fine-tuning and evaluation at 672 to 960 px depending on the model, Tables 1, A3, A4) plus the queries. Output: at most one box and one per-query probability per image token, so the maximum number of detections equals the token count (Sec. 3.1). The paper states that this is not a bottleneck: the sequence length is at least 576 (ViT-B/32 at $768 \times 768$) against a 294-instance maximum in LVIS. The image encoder is a standard [Vision Transformer](/atlas/vit), or a ResNet-ViT hybrid.

**Blocks.** The detector is the pre-trained image-text model with its pooling removed (Sec. 3.1, Fig. 1):

- **Image side.** The final token pooling and projection layer of the image encoder are removed. Each output token is linearly projected to a per-object class embedding, and a small MLP maps each token representation to box coordinates. The box is predicted as an offset from a default box centred on the image patch of the token (Sec. 4.1). Position embeddings are resized with linear interpolation when the input size changes.
- **Text side.** Each query string is encoded on its own by the text transformer: for the authors' LiT-style models 12 layers, 512 hidden size, 2048 MLP size and 8 heads (Sec. 4.1); the CLIP-initialised models keep the CLIP text encoder. Text input is limited to 16 tokens for both (A1.3). The resulting embeddings take the place of the fixed classification weights.
- **No decoder, no fusion.** The model has no decoder, which simplifies [DETR](/atlas/detr), and no image-text fusion: query embeddings are independent of the image, which allows thousands of queries per image (Sec. 3.1). The detection-specific heads contain at most 1.1% of the parameters, depending on model size (Sec. 3.2).

An illustrative sketch of the per-token heads (the page's own PyTorch code, not the official JAX implementation; the paper does not specify the box parameterisation or any embedding normalisation):

```python
import torch


def owl_vit_heads(tokens, class_proj, box_mlp, query_emb, token_xy):
    """Per-token detection heads on the ViT output (Sec. 3.1, 4.1).

    tokens:    [B, T, D]  image-encoder output, pooling removed
    class_proj: linear D -> E
    box_mlp:   small MLP D -> 4
    query_emb: [Q, E]  text (or image) query embeddings
    token_xy:  [T, 4]  default box centred on each token's image patch
    """
    z = class_proj(tokens)                        # [B, T, E] class embeddings
    boxes = token_xy + box_mlp(tokens)            # offset from default box
    logits = torch.einsum("bte,qe->btq", z, query_emb)
    return boxes, logits                          # sigmoid(logits): per-query probability
```

**Training.** Two stages (Sec. 3.2, 4.1):

1. *Image-text pre-training.* The default encoders are trained from scratch by the authors in the LiT style on an image-text dataset of 3.6 billion pairs (Sec. 4.1, Sec. 3.2). Publicly released CLIP checkpoints ([CLIP](/atlas/clip) ViT-B/32, ViT-B/16, ViT-L/14) are an alternative initialisation; for them the CLIP class token is multiplied into the feature-map tokens, followed by layer norm (A1.3). The two initialisations are different models in the paper's tables and are reported per backbone below.
2. *Detection fine-tuning.* Both encoders are fine-tuned end-to-end on public detection data (around 2 million images in total across OpenImages V4, Objects365 and Visual Genome). Each model uses a subset: OI+VG by default, O365+VG for the unrestricted Table 1 models (two further Table 1 rows train on LVIS base), all three for the one-shot model (Sec. 4.2, Table A3). The loss is the bipartite matching loss introduced by DETR, adapted to federated datasets with non-disjoint label spaces: focal sigmoid cross-entropy, which the paper cites to Deformable DETR, replaces softmax cross-entropy (the focal loss of [RetinaNet](/atlas/retinanet) is related background, not the paper's citation); every image uses its positive and known negative annotations as queries, plus randomly sampled "pseudo-negative" queries to reach at least 50 negatives (Sec. 3.2, A1.5). Focal loss $\alpha = 0.3$, $\gamma = 2.0$; equal weights for box, gIoU and classification losses; Adam with cosine learning-rate decay; batch 256 for at most 140,000 steps, fewer for larger models (A1.3, Sec. 4.1).

Fine-tuning recipe elements that the ablations support (Sec. 4.6, Table 3, A1.9): a text-encoder learning rate 100x lower than the image-encoder rate in the baseline ($2 \times 10^{-6}$ vs $2 \times 10^{-4}$; Table A3 lists other fine-tuning learning rates — $5 \times 10^{-5}$ for CLIP B/32 and B/16 and for LiT L/16 and H/14, $2 \times 10^{-5}$ for CLIP L/14 — and does not give their text-encoder rates), a randomly sampled CLIP prompt template during training on OI with ensembling over 7 templates at test time, mosaic augmentation, per-example gradient clipping at 1.0 with per-example loss normalisation, and merging of overlapping federated instances (baseline IoU $\geq 0.9$; "a moderately high threshold of 0.7-0.9 works best"). The mosaic probabilities are 0.5 / 0.33 / 0.17 for $1\times1$ / $2\times2$ / $3\times3$ grids in the ablation, scaling and one-shot models, and 0.4 / 0.3 / 0.3 for the models of Table 1 (Table A3). Stochastic-depth rates vary per model in Table A3.

**Image-conditioned querying.** Because queries are embeddings, an image-derived embedding can serve as the query with no change to the model (Sec. 3.1, 4.4). Given a query box $Q$ in the query image, the model's class embeddings $z_i$ whose predicted box has $\mathrm{IoU} > 0.65$ with $Q$ form a group, and the query is the member that is most dissimilar to the others (A1.7):

$$
f(z_i) = \sum_{j=0}^{N-1} z_i \cdot z_j^{\top}, \qquad z_q = \operatorname*{argmin}_{z_i} f(z_i).
$$

For $k$ query examples the embeddings are averaged (Sec. 4.4). When no box reaches $\mathrm{IoU} > 0.65$ (about 10% of cases) the text query "an image of an object" is used instead (A1.7). The evaluation protocol assumes at least one instance of the query category is in the target image (A1.7).

**Complexity.** Detection heads are at most 1.1% of the parameters (Sec. 3.2). The paper does not report precision (fp16 or bf16).

# Implementations

The official code is the OWL-ViT project inside the multi-project Google Research Scenic repository, at `scenic/projects/owl_vit`, written in JAX (the paper cites JAX and Scenic, Sec. 4.1). The repository is not a fork and carries an Apache License 2.0 `LICENSE` file; the project README states that both the code and the model checkpoints are under the Apache 2.0 license. The released checkpoints for this paper are the CLIP-initialised ViT-B/32, ViT-B/16 and ViT-L/14 (the L/14 README figures match Table 1; the B/32 and B/16 README figures are lower than Table 1); the LiT-style models and the one-shot R50+H/32 are not released. The same directory also hosts the later OWLv2 models. The pinned commit is the repository head at the time of writing.

# Assessment

**Novelty.**

- A recipe for transferring image-level image-text pre-training to open-vocabulary detection with a plain ViT and per-token heads: no region proposals, no decoder, no cross-modal fusion (Sec. 1, 3.1).
- Detection with the DETR bipartite matching loss on federated datasets using positive, negative and pseudo-negative text queries, with focal sigmoid cross-entropy in place of softmax (Sec. 3.2).
- Image-conditioned detection by using an image embedding as the query, with no change to the model (Sec. 3.1, 4.4).

**Strengths.** OWL-ViT results in Tables 1 and A4 are means over three fine-tuning runs; Table 2 averages three runs of a stochastic evaluation and the ablations average two replicates; the paper reports no variance.

| Setting | AP | AP_rare |
|---|---|---|
| LVIS, ViT-L/14, CLIP initialisation, O365+VG, 840 px (Table 1) | 34.6 | 31.2 |
| LVIS, ViT-H/14, LiT-style pre-training, O365+VG, 840 px (Table 1) | 33.6 | 30.6 |
| LVIS, ViT-B/32, LiT-style pre-training, O365+VG, 768 px (Table 1) | 23.3 | 19.7 |
| LVIS, GLIP Swin-L (Table 1) | 26.9 | 17.1 |
| LVIS, ViLD-ens EffNet-b7 ALIGN, trained on LVIS base (Table 1) | 29.3 | 26.3 |

- Open-vocabulary LVIS detection: with CLIP initialisation, ViT-L/14 reaches 34.6 AP and 31.2 AP_rare, above the GLIP and ViLD-ens rows of Table 1 on AP_rare.
- AP_rare is "zero-shot" in the paper's sense: for its own models, annotations matching LVIS rare category names are removed from all detection training data, so the model has seen no localised annotations for these categories (Sec. 4.3, Table 1 caption).
- COCO with the same CLIP ViT-L/14 model: 43.5 AP and 64.7 AP50 (Table A4, O365+VG row; not a zero-shot setting).
- One-shot COCO (R50+H/32 hybrid with the authors' own image-text pre-training, fine-tuned on OI, O365 and VG at 960 px per Table A3; mean over four splits, Table 2): on the unseen categories OWL-ViT reaches 41.8 AP50 against 24.3 for AIT, 22.0 for CoAE and 16.8 for SiamMask; with $k = 10$ query examples it reaches 46.8. On the seen categories the mean is 49.1 against 47.5 for AIT. Here "unseen" means unseen during detection fine-tuning only: the held-out COCO categories are removed from the detection data, but the image-text pre-training stage is not modified (Sec. 4.4).
- Scaling: increasing model size and pre-training duration continue to improve detection beyond 20 billion image-text pairs seen (Sec. 1, Fig. 3).
- Queries are encoded independently, which supports 1203 LVIS queries per image (Sec. 4.3) and thousands of image embeddings at once (Sec. 4.4).

**Limitations.**

- Image-level quality is "necessary, but not sufficient" for transfer to detection: Pearson $r = 0.73$ between zero-shot ImageNet accuracy and zero-shot AP_rare (Sec. 4.5, Fig. 3). Detection performance rises with pre-training and then peaks while image-level performance continues to increase.
- ResNets perform poorly in this setup; hybrids are more efficient than pure ViTs at small sizes, and pure ViTs overtake them at large sizes (Sec. 4.5, Fig. 4).
- The result is sensitive to the fine-tuning recipe (Table 3, R26+B/32): training only on Visual Genome or only on OpenImages lowers LVIS AP by 14.5 and 6.9; using the same learning rate for both encoders lowers AP by 3.0 and AP_rare by 8.5; removing test-time prompt ensembling lowers them by 2.8 and 5.5. Removing the location bias on the box predictor lowers them by 1.2 and 1.1. A setting chosen for zero-shot transfer can lower in-distribution AP (A1.9).
- Free-text region annotations from Visual Genome hurt generalisation (A1.9); freezing the text encoder yields poor results (Sec. 4.6).
- There is no image-text fusion: each query is a separate token sequence for an individual object description (Sec. 3.1), and text input is limited to 16 tokens (A1.3). The paper presents this as a strength and does not evaluate sentence or referring queries; that queries needing image context or a whole sentence fall outside the design is this page's inference.
- Image-conditioned selection fails to find a matching box in about 10% of cases, and text queries can fail where an image query succeeds (Fig. 2, Sec. 4.4, A1.7).

## When to choose OWL-ViT over Grounding DINO

Choose OWL-ViT when the query set is large or given as images; this is an inference from the two papers, not a statement of either. Its text queries are embedded independently of the image, which supports 1203 LVIS queries per image and thousands of image or text queries in principle, and an image embedding can be used as a query with no model change, reaching 41.8 AP50 on unseen COCO categories in one-shot detection (R50+H/32 hybrid, mean over four splits; OWL-ViT paper, §3.1, §4.3, §4.4, Table 2). Grounding DINO fuses text and image throughout, caps the prompt at 256 text tokens (Grounding DINO paper, §4.1), although it is evaluated on LVIS's more than 1000 categories without saying how the prompt is split (§4.2), and is not evaluated with image queries. Neither paper compares the speed of the two models.

The only shared numbers are in Grounding DINO's Table 4, ODinW zero-shot AP, average / median. OWL-ViT (CLIP ViT-L/14, listed there as over 1243M parameters, O365 and VG) scores 18.8 / 9.8. Grounding DINO T (172M, O365 and GoldG) scores 20.0 / 9.5, or 22.3 / 11.9 with Cap4M. Grounding DINO L (341M, O365, OI, GoldG, Cap4M, COCO and RefC) scores 26.1 / 18.4. Training data and model sizes differ, so this is not a controlled comparison. All three Grounding DINO rows have a higher average than OWL-ViT; T trained on O365 and GoldG only trails it on the median, 9.5 against 9.8; with Cap4M it leads, 11.9.

Grounding DINO also covers referring expressions, on which OWL-ViT is not tested. The two papers' rare-class LVIS figures use different splits and are not comparable, so they are not quoted here.

# References

1. Minderer, M., Gritsenko, A. A., Stone, A., Neumann, M., Weissenborn, D., Dosovitskiy, A., Mahendran, A., Arnab, A., Dehghani, M., Shen, Z., Wang, X., Zhai, X., Kipf, T., & Houlsby, N. *Simple Open-Vocabulary Object Detection with Vision Transformers.* ECCV, 2022. [arXiv 2205.06230](https://arxiv.org/abs/2205.06230)
2. Carion, N. et al. *End-to-End Object Detection with Transformers.* ECCV, 2020. [arXiv 2005.12872](https://arxiv.org/abs/2005.12872)
3. Dosovitskiy, A. et al. *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale.* ICLR, 2021. [arXiv 2010.11929](https://arxiv.org/abs/2010.11929)
4. Radford, A. et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arXiv 2103.00020](https://arxiv.org/abs/2103.00020)
5. Liu, S., Zeng, Z., Ren, T., Li, F., Zhang, H., Yang, J., Jiang, Q., Li, C., Yang, J., Su, H., Zhu, J., & Zhang, L. *Grounding DINO: Marrying DINO with Grounded Pre-training for Open-Set Object Detection.* ECCV, 2024. [arXiv 2303.05499](https://arxiv.org/abs/2303.05499)
