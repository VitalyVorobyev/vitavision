---
title: "BLIP"
date: 2026-12-13
summary: "Vision-language pre-training with one mixture-of-encoder-decoder transformer that serves both understanding and generation, plus CapFilt, which bootstraps noisy web alt-text with a finetuned captioner and filter — 80.6 / 63.1 COCO retrieval R@1 at 14M images, against 77.6 / 60.7 for ALBEF."
tags: ["deep-learning"]
domain: representation-learning
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
prerequisites: [vision-language-models, transformer, attention-mechanism, vit]
failureModes: []
relations:
  - type: feeds_into
    target: blip-2
    confidence: medium
    caution: "BLIP-2 adopts BLIP's 129M data, a CapFilt variant (BLIP-large captions ranked by CLIP) and BLIP-style ITC/ITM/ITG objectives, but trains only a Q-Former between frozen models."
sources:
  primary: li2022-blip
  references:
    - dosovitskiy2020-vit
    - radford2021-clip
    - hinton2015-distillation
  notes: |
    MED: three functionalities (unimodal encoder, image-grounded text
    encoder, image-grounded text decoder), all text-transformer parameters
    shared except the SA layers (Sec. 3.1, 3.2, Fig. 2). Losses ITC / ITM /
    LM, label smoothing 0.1 (Sec. 3.2); no displayed equations in the paper.
    CapFilt (Sec. 3.3, Fig. 3), nucleus sampling p = 0.9 (Sec. 4.3). Table 1
    CapFilt ablation; Table 2 decoding; Table 3 sharing; Table 4
    captioner/filter sharing; Table 5-6 retrieval; Table 7 captioning;
    Table 8 VQA / NLVR2; Table 9 VisDial; Tables 10-11 video; Tables
    12-15 appendix.
implementations:
  - role: official
    repo: https://github.com/salesforce/BLIP
    commit: 056a169437371659074aa2732649d5de3bffb4a8
    framework: pytorch
    license: BSD-3-Clause
---

# Motivation

BLIP takes an image and text and produces either a joint image-text representation or similarity (retrieval, visual reasoning, dialog) or generated text (captioning, and answers for visual question answering, which BLIP casts as answer generation). It addresses two limitations of prior vision-language pre-training (§1). On the model side, encoder-based models are less straightforward to transfer to text generation, and encoder-decoder models have not been successfully adopted for image-text retrieval. On the data side, noisy web alt-text is a suboptimal supervision source. The distinguishing elements are a single model, the multimodal mixture of encoder-decoder (MED), that operates in three functionalities, and a data-bootstrapping procedure, CapFilt, in which a captioner and a filter finetuned from the same pre-trained model produce a cleaner pre-training corpus.

# Architecture

**Family & shape.** Hybrid: a ViT image encoder (ViT-B/16 or ViT-L/16, initialised from ImageNet-pre-trained weights) and a BERT-base text transformer (§3.1, §4.1). Unless specified, "BLIP" denotes the ViT-B model. The text transformer operates in one of three functionalities (§3.1, Fig. 2).

- Unimodal encoder: image and text are encoded separately, with a `[CLS]` token summarising the text.
- Image-grounded text encoder: one extra cross-attention (CA) layer is inserted between the self-attention (SA) layer and the feed-forward network (FFN) of each text transformer block; a task-specific `[Encode]` token is appended to the text, and its output embedding is the multimodal representation.
- Image-grounded text decoder: bi-directional SA is replaced by causal SA; a `[Decode]` token starts the sequence and an end-of-sequence token ends it.

**Blocks.** The text encoder and decoder share all parameters except the SA layers (embedding layers, CA layers and FFN are shared; §3.2). Table 3 shows the cost of other sharing choices: sharing all layers (224M parameters) scores 77.3 COCO TR@1, against 78.4 when all layers except SA are shared (252M parameters), and the paper attributes the drop to the conflict between the encoding and decoding tasks (§4.4).

Three objectives are optimised jointly, one per functionality (§3.2). The paper describes them in prose, with no displayed equations.

:::definition[Pre-training objectives]
Image-text contrastive loss (ITC) acts on the unimodal encoder and follows ALBEF's formulation, with a momentum encoder and soft labels produced by it. Image-text matching loss (ITM) acts on the image-grounded text encoder: a linear ITM head classifies a pair as matched or unmatched, with ALBEF's hard-negative mining. Language-modeling loss (LM) acts on the image-grounded text decoder: autoregressive cross-entropy with label smoothing 0.1.
:::

One forward pass through the ViT and three through the text transformer per image-text pair compute the three losses (§3.2).

**CapFilt (§3.3, Fig. 3).** Inputs are web image/alt-text pairs $\{(I_w, T_w)\}$ and a small set of human-annotated pairs $\{(I_h, T_h)\}$ (COCO). A captioner (image-grounded text decoder) and a filter (image-grounded text encoder) are initialised from the same pre-trained MED and finetuned individually on COCO: the captioner with the LM objective, the filter with ITC and ITM.

1. The captioner produces one synthetic caption $T_s$ for each web image $I_w$.
2. The filter discards every text, web $T_w$ or synthetic $T_s$, that its ITM head predicts as unmatched.
3. The surviving pairs plus the human-annotated pairs form the bootstrapped dataset, on which a new model is pre-trained.

Synthetic captions are drawn by nucleus sampling with $p = 0.9$ rather than beam search; $p \in \{0.85, 0.9, 0.95\}$ give similar pre-training results (§4.3). The paper interprets CapFilt as a way to perform [knowledge distillation](/atlas/knowledge-distillation) in the vision-language setting, transferring knowledge through synthetic captions and filtering rather than through class predictions (§2.2). Consistent with that reading, continuing to train the previous pre-trained model on the bootstrapped data gives less gain than pre-training a new model (Appendix A, Table 13).

**Training (§4.1, Appendix B, C).** Pre-training runs 20 epochs with batch size 2880 (ViT-B) or 2400 (ViT-L) on two 16-GPU nodes, using AdamW with weight decay 0.05. The learning rate is warmed up to $3\times10^{-4}$ (ViT-B) or $2\times10^{-4}$ (ViT-L) and decayed linearly with a rate of 0.85. Random crops are 224×224 in pre-training and 384×384 in finetuning (VQA uses 480×480). The 14M-image corpus combines COCO, Visual Genome, CC3M, CC12M and SBU; the 129M corpus adds 115M LAION images (Table 15). Retrieval selects the top $k$ candidates by image-text feature similarity and re-ranks them by ITM score, with $k = 256$ for COCO and $k = 128$ for Flickr30K (§5.1). Captioning decodes with beam size 3 and maximum length 20, prepending the prompt "a picture of" (§5.2, Appendix B). VQA is cast as answer generation, with the decoder ranking 3,128 candidate answers (§5.3, Appendix B).

**Complexity.** The paper reports parameter counts for the sharing ablation (Table 3: 224M, 252M and 361M for the all-shared, all-except-SA and unshared text-transformer configurations) and no FLOPs figure.

# Implementations

The official release provides code and pre-trained and finetuned checkpoints. The repository is archived and its README marks it deprecated and not for production use; BLIP is also integrated into Salesforce's LAVIS library. A successor from the same Salesforce group, [BLIP-2](/atlas/blip-2), reuses BLIP's 129M-image pre-training data and a CapFilt variant (captions from the BLIP-large captioner, ranked by CLIP similarity).

# Assessment

**Novelty.**

- MED, a single model that works as unimodal encoder, image-grounded text encoder or image-grounded text decoder and is pre-trained jointly with ITC, ITM and LM (§1, §3).
- CapFilt, a dataset-bootstrapping method for learning from noisy image-text pairs: a captioner generates synthetic captions and a filter removes noisy texts from both the web and synthetic sources (§1, §3.3).
- The two components work together: on the 14M corpus, the ViT-B captioner and filter lift COCO retrieval TR@1 / IR@1 from 78.4 / 60.7 to 80.6 / 63.1 and COCO captioning CIDEr from 127.8 to 129.7 (Table 1). The paper also finds that more diverse captions yield larger gains (§1).

**Strengths.**

- COCO retrieval (finetuned, 5K test set) at 14M images: TR@1 / IR@1 80.6 / 63.1 against 77.6 / 60.7 for ALBEF, a mean recall@1 gain of 2.7 points (3.0 and 2.4; Table 5, §5.1).
- Zero-shot Flickr30K retrieval (the BLIP rows are models finetuned on COCO retrieval and transferred to Flickr30K 1K test without further finetuning; CLIP's row is its own zero-shot result with no COCO finetuning): TR@1 / IR@1 94.8 / 84.9 for BLIP at 14M, 96.0 / 85.0 at 129M and 96.7 / 86.7 for ViT-L, against 94.1 / 82.8 for ALBEF and 88.0 / 68.7 for CLIP trained on 400M images (Table 6).
- Captioning: ViT-L BLIP at 129M reaches COCO Karpathy-test CIDEr 136.7 and NoCaps-validation overall CIDEr 113.2, both with the model finetuned on COCO (Table 7). LEMON and VinVL also need a pre-trained object detector and 800×1333 inputs, versus detector-free BLIP at 384×384 (Table 7 caption, §5.2).
- VQA against ALBEF at 14M images: 77.54 / 77.62 (test-dev / test-std) against 75.84 / 76.04, gains of 1.70 and 1.58 points (Table 8).
- VisDial v1.0 val: MRR 69.41, R@1 56.44 (Table 9).
- Zero-shot transfer to video, using the models finetuned on COCO retrieval and VQA, with $n = 8$ (retrieval) or $n = 16$ (QA) uniformly sampled frames whose features are concatenated: MSRVTT (1k test split) text-to-video R@1 43.3, against 33.9 for the best finetuned baseline listed, ALPRO, a gain of 9.4 points (Table 10, §5.6).

**Limitations.**

- Sharing parameters between captioner and filter lowers the measured noise ratio (8% against 25% when decoupled) because the filter becomes less likely to reject the captioner's noisy captions; the paper attributes this to confirmation bias, and the decoupled setting scores higher (80.6 / 63.1 against 79.8 / 62.2 COCO TR@1 / IR@1; §4.4, Table 4).
- NLVR2: BLIP outperforms all existing methods except ALBEF, which performs an extra customised pre-training step (§5.4; Table 8: ALBEF 83.14 against BLIP 129M 83.08 test-P). NLVR2 does not benefit much from additional web images, possibly due to the domain gap between web and NLVR2 images.
- Video transfer ignores all temporal information; the paper suggests a temporal model initialised from BLIP could do better (§5.6). Reading Table 11 (a comparison the paper does not draw): on video QA, the VQA-finetuned BLIP applied zero-shot (top-1 test accuracy MSRVTT-QA 19.2, MSVD-QA 35.2) is below every finetuned row on MSRVTT-QA, and on MSVD-QA below all but HME (35.2 against 33.7).
- Captioning at larger data scale (the page's reading of Table 7, not a limitation the paper states): SimVLM-huge, trained on 1.8B images with a larger vision backbone, reaches COCO Karpathy-test CIDEr 143.3 against 136.7 for ViT-L BLIP, although ViT-L BLIP is higher on NoCaps validation overall CIDEr (113.2 against 112.2).
- Multiple bootstrapping rounds, multiple synthetic captions per image and an ensemble of captioners and filters are left unexplored because of the increased computation cost (§6).
# References

1. Li, J., Li, D., Xiong, C., & Hoi, S. C. H. *BLIP: Bootstrapping Language-Image Pre-training for Unified Vision-Language Understanding and Generation.* ICML, 2022. [arXiv 2201.12086](https://arxiv.org/abs/2201.12086)
2. Dosovitskiy, A. et al. *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale.* ICLR, 2021. [arXiv 2010.11929](https://arxiv.org/abs/2010.11929)
3. Radford, A. et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arXiv 2103.00020](https://arxiv.org/abs/2103.00020)
4. Hinton, G., Vinyals, O., & Dean, J. *Distilling the Knowledge in a Neural Network.* 2015. [arXiv 1503.02531](https://arxiv.org/abs/1503.02531)
