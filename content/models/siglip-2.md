---
title: "SigLIP 2"
date: 2026-12-13
summary: "Multilingual image-text dual encoder that keeps SigLIP's architecture and sigmoid loss and adds a captioning decoder loss, self-distillation, masked prediction, active data curation for small sizes and a native-aspect-ratio NaFlex variant, released at four sizes (86M to 1B); 82.5% zero-shot ImageNet-1k at L/16 256 versus 80.5% for SigLIP."
tags: ["deep-learning"]
domain: representation-learning
tasks: [image-classification]
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: vit
params: "ViT-B 86M, L 303M, So400m 400M, g 1B"
prerequisites: [vision-language-models, siglip, clip, vit, transformer, self-supervised-learning, knowledge-distillation]
failureModes: []
sources:
  primary: tschannen2025-siglip2
  references:
    - zhai2023-siglip
    - radford2021-clip
    - dosovitskiy2020-vit
  notes: |
    Training (Sec. 2.1): WebLI 10B images / 12B alt-texts / 109 languages,
    90% English / 10% non-English, Gemma tokenizer (256k vocabulary), text
    length 64; Adam, lr 1e-3, decoupled weight decay 1e-4, gradient clip 1,
    batch 32k, cosine schedule, 20k warmup, 40B examples, up to 2048
    TPUv5e chips. Decoder loss added with equal weight (Sec. 2.2).
    Self-distillation + masked prediction from 80% of training, weights 1
    and 0.25, 1 global + 8 local views, 50% of patches masked (Sec. 2.3).
    Resolution adaptation at 95% (fixed) / 90% (NaFlex), NaFlex lengths
    {128, 256, 576, 784, 1024} (Sec. 2.4). ACID: 32k selected from a super-batch
    (64k at filtering ratio 0.5; ratio 0.75 for B/32), 4B examples, lr 1e-5 (Sec. 2.5).
    Table 1 (zero-shot ImageNet-1k, XM3600), Table 2 (frozen dense probe),
    Table 3 (Cat-Seg), Table 4 (OWL-ViT detection), Table 5 (RefCOCO val),
    Tables 8-9 (fairness).
implementations:
  - role: official
    repo: https://github.com/google-research/big_vision
    commit: 7f662cea36eedf97ec34719202edfe3f1953de5b
    framework: jax
    license: Apache-2.0
draft: false
---

# Motivation

SigLIP 2 takes an image and a text string (lower-cased, at most 64 tokens) and maps each to an embedding with a separate encoder, for zero-shot classification, image-text retrieval, a frozen vision encoder inside a vision-language model, and frozen dense features for segmentation, depth and localization. The named distinction from [SigLIP](/atlas/siglip) is the training recipe: the architecture and the sigmoid image-text loss are unchanged, and a staged recipe adds a decoder-based loss, self-distillation, masked prediction, a multilingual data mixture with de-biasing, and (for small models) active data curation. The contrastive-loss predecessor [CLIP](/atlas/clip) lags on localization and dense features; the added losses target that gap while keeping SigLIP's weights and tokenizer interface swappable.

# Architecture

**Family & shape.** Dual-tower ViT encoder: a standard ViT ([ViT](/atlas/vit)) image tower and a text tower, each pooled with a MAP (attention-pooling) head. Four released sizes are ViT-B (86M), L (303M), So400m (400M) and g (1B); the g-sized vision encoder is paired with an So400m-sized text encoder. Fixed-resolution models use patch size 16 at resolution 256 (sequence length 256); variants at other resolutions, and the patch-size-14 variants, are produced by resolution adaptation (Sec. 2.2, 2.4.1). Text is tokenized with the multilingual Gemma tokenizer (256k vocabulary) after lower-casing, with length 64.

**Blocks.** The towers are SigLIP's. The image-text loss is SigLIP's sigmoid loss, used through the original implementation: each image embedding is combined with every text embedding in the mini-batch, which turns the batch into binary classification problems (matching versus non-matching pairs) solved by logistic regression, in contrast to CLIP's contrastive loss (Sec. 2.2; the loss itself is defined in the SigLIP paper). Four additions sit on top of it:

- **Decoder loss.** A LocCa-style transformer decoder with cross-attention to the un-pooled vision features (before the MAP head), with the shapes of the text encoder plus cross-attention and half the number of layers. It is trained on image captioning, automatic referring-expression prediction and grounded captioning; its loss is added to the SigLIP loss with equal weight. The captioning target is predicted in parallel with probability 50%. The decoder loss is computed in chunks to reduce memory from the 256k vocabulary (Sec. 2.2). The pretraining decoder is not part of the model release.
- **Self-distillation and masked prediction.** Following SILC and TIPS: a local-to-global consistency loss (from SILC) and a masked prediction objective (from TIPS). The teacher is initialised from the student and is an exponential moving average of it. Each step uses one global teacher view and 8 local student views; for masked prediction 50% of the embedded patches in the student are replaced by mask tokens. The two terms have weights 1 and 0.25, further multiplied by 0.25, 0.5, 1.0 and 0.5 for B, L, So400m and g. These losses are added at 80% of training, so they act only in the last 20%; the SigLIP and decoder losses use the original image, and these two terms use additional augmented views (Sec. 2.3).
- **Resolution adaptation.** Fixed-resolution variants resume at 95% of training at the target resolution and patch size, with all losses; the positional embedding is resized, and for a patch-size change from 16 to 14 the pseudoinverse resize of the patch embedding from FlexiViT is used in some cases. Fine-tuning the final checkpoint with a smaller learning rate and without weight decay "did not lead to good results across all sizes and resolutions" (Sec. 2.4.1).
- **NaFlex.** A variant that resizes the input so that height and width are multiples of the patch size with aspect-ratio distortion as small as possible and sequence length at most a target length. The learned positional embedding (length 256, a 16 x 16 grid) is resized bilinearly with anti-aliasing to the non-square grid, and attention layers, including the MAP head, mask padding tokens. NaFlex resumes at 90% of training, samples the sequence length per mini-batch uniformly from {128, 256, 576, 784, 1024}, stretches the last-10% learning-rate schedule by a factor 3.75, halves the batch size and doubles the steps at the largest length, and does not use self-distillation or masked prediction (Sec. 2.4.2).

**Training.** Data: WebLI, 10 billion images and 12 billion alt-texts in 109 languages, mixed 90% English and 10% non-English pairs, with a de-biasing filter (Sec. 2.1). Optimizer: Adam, learning rate $10^{-3}$, decoupled weight decay $10^{-4}$, gradient clipping to norm 1, batch size 32k, cosine schedule with 20k warmup steps, 40B examples in total, on up to 2048 TPUv5e chips with FSDP. For the smallest fixed-resolution models (B/16, B/32) a short fine-tuning stage applies implicit distillation through active data curation (ACID): a teacher (SigLIP 2 So400m, fine-tuned for 1B examples on a curated dataset) and the current learner jointly score a super-batch by learnability, from which a 32k batch is selected (filtering ratio 0.5, i.e. a 64k super-batch; ratio 0.75 for B/32). The stage trains with the sigmoid loss only, without weight decay, at learning rate $10^{-5}$ for 4B examples, and uses ACID alone with one teacher instead of ACED's explicit softmax distillation (Sec. 2.5). Headline metric: zero-shot ImageNet-1k 82.5% for L/16 at 256 against 80.5% for SigLIP at the same size and resolution, and 84.5% for g/16 at 256 (Table 1).

**Complexity.** Parameter counts per size are 86M (B), 303M (L), 400M (So400m) and 1B (g) (Abstract). The paper reports no FLOPs figure for inference.

# Implementations

Official checkpoints are released through the big_vision codebase (Sec. 1, footnote 1).

# Assessment

**Novelty.**

- Combines SigLIP's sigmoid image-text loss with a LocCa-style decoder loss, SILC-style self-distillation and TIPS-style masked prediction in one staged recipe; the paper's abstract describes the result as unifying "several prior, independently developed techniques".
- Adds a multilingual 90/10 data mixture with de-biasing and a native-aspect-ratio NaFlex variant, while keeping the SigLIP architecture so that users can swap weights and tokenizer.
- Applies ACID active data curation to the B/16 and B/32 sizes, reported as the source of the particularly large B-sized gains over baselines (Sec. 3.1).

**Strengths.**

- Zero-shot ImageNet-1k, SigLIP versus SigLIP 2 (Table 1): B/16 224 76.2 vs 78.2; B/16 256 76.7 vs 79.1; B/16 512 79.2 vs 81.2; L/16 256 80.5 vs 82.5; So/14 224 82.2 vs 83.2; So/14 384 83.2 vs 84.1. Multilingual XM3600 text-to-image retrieval for B/16 224: 22.4 vs 40.3. CLIP L/14 224 scores 75.5 against 82.5 for SigLIP 2 L/16 256, at a different resolution and patch size.
- Frozen-feature probes for So/14 224 (Table 2): PASCAL 72.0 vs 77.1, ADE20k 37.6 vs 41.8, NYUv2 depth RMSE 0.576 vs 0.493; at 384: ADE20k 40.8 vs 45.4, PASCAL 73.8 vs 78.1. Cat-Seg open-vocabulary segmentation, L/16 (Table 3): A-847 14.0 vs 14.3, A-150 37.5 vs 38.8, PC-59 61.6 vs 62.4. Open-vocabulary detection after fine-tuning via OWL-ViT, B/16 (Table 4): COCO AP 42.2 vs 42.8, LVIS AP 33.0 vs 34.4, LVIS APr 31.0 vs 32.7.
- Referring-expression comprehension with a decoder trained on the frozen encoder, RefCOCO val Acc@0.5 at sequence length 256 (Table 5): B 64.05 vs 83.76; L 67.33 vs 86.04; So 64.68 vs 86.42 (SigLIP vs SigLIP 2). On the fairness probes of Sec. 3.5, GeoDE (region) 10-shot geolocalization rises from 36.2% (SigLIP L/16 at 256 px) to 44.4% and Dollar Street 0-shot from 52.1% to 55.2%; the representation-bias figure for L/16 at 256 px is 35.5% for SigLIP and 7.3% for SigLIP 2 (Table 9).

**Limitations.**

- NaFlex "interpolates fairly well between training resolutions, but does not extrapolate well" (Fig. 3 caption). On benchmarks of mostly natural images the standard B-sized variant outperforms NaFlex, arguably due to the distillation step; for So400m the two are on par (Sec. 3.1.1).
- Referring-expression comprehension stays below LocCa (L, sequence 256, RefCOCO val 86.04 vs 88.34, Table 5); the paper hypothesises that this "might be due to the fact that SigLIP 2 is pretrained" on multilingual data. The Table 5 protocol trains a 6-layer decoder from scratch on the frozen encoder, and the paper expects significant gains with the unreleased pretraining decoder.
- Multilingual retrieval lags slightly behind mSigLIP on XM3600 (So/16 256, text-to-image / image-to-text: 48.1 / 57.5 vs 50.0 / 62.8, Table 1). For Dollar Street by income level and GeoDE by region the paper observes "very minor benefits, or no benefits" (Sec. 3.5).
- DFN, which the paper says comes closest to SigLIP 2, is higher on COCO text-to-image recall@1 (L/14 224: 59.6 vs 54.7 for SigLIP 2 L/16 256; H/14: 63.1 vs 55.7 for g/16 256, Table 1), with a caveat stated by the paper: DFN's data-filtering network was fine-tuned on ImageNet, COCO and Flickr, the main Table 1 benchmarks. The paper states no numerical precision for training or inference, and the decoder used in pretraining is not part of the release, so (the page's inference) captioning and referring-expression outputs are not available from the released checkpoints.

# References

1. Tschannen, M., Gritsenko, A. A., Wang, X., Naeem, M. F., Alabdulmohsin, I., Parthasarathy, N., Evans, T., Beyer, L., Xia, Y., Mustafa, B., Hénaff, O. J., Harmsen, J., Steiner, A., & Zhai, X. *SigLIP 2: Multilingual Vision-Language Encoders with Improved Semantic Understanding, Localization, and Dense Features.* arXiv, 2025. [arXiv 2502.14786](https://arxiv.org/abs/2502.14786)
2. Zhai, X., Mustafa, B., Kolesnikov, A., & Beyer, L. *Sigmoid Loss for Language Image Pre-Training.* 2023. [arXiv 2303.15343](https://arxiv.org/abs/2303.15343)
3. Radford, A. et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arXiv 2103.00020](https://arxiv.org/abs/2103.00020)
4. Dosovitskiy, A. et al. *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale.* ICLR, 2021. [arXiv 2010.11929](https://arxiv.org/abs/2010.11929)
