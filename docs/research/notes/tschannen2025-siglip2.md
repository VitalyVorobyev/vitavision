---
paper_id: tschannen2025-siglip2
title: "SigLIP 2: Multilingual Vision-Language Encoders with Improved Semantic Understanding, Localization, and Dense Features"
authors: ["M. Tschannen", "A. A. Gritsenko", "X. Wang", "M. F. Naeem", "I. Alabdulmohsin", "N. Parthasarathy", "T. Evans", "L. Beyer", "Y. Xia", "B. Mustafa", "O. J. Hénaff", "J. Harmsen", "A. Steiner", "X. Zhai"]
year: 2025
url: https://arxiv.org/pdf/2502.14786
created: 2026-12-13
relevant_atlas_pages: [clip, vit, dinov2, dino, self-supervised-learning, knowledge-distillation, transformer, attention-mechanism]
---

# Setting

Pretraining of image-text dual encoders (an image tower and a text tower) on web-scale image-alt-text data, for use as (a) zero-shot classifiers and retrieval models, (b) frozen vision encoders inside VLMs, and (c) frozen backbones for dense prediction and localization. Training data: WebLI, 10 billion images and 12 billion alt-texts in 109 languages, mixed 90% English / 10% non-English pairs, with a de-biasing filter (Sec. 2.1). Text is lower-cased, tokenized with the multilingual Gemma tokenizer (256k vocabulary), length 64 (Sec. 2.1). Outputs: a family of released checkpoints at four sizes, ViT-B (86M), L (303M), So400m (400M), g (1B) (Abstract). The decoder used in pretraining is not released (Sec. 2.2, last paragraph).

# Core idea

SigLIP 2 keeps the SigLIP architecture and sigmoid image-text loss and adds, in a staged recipe, three previously published ingredients (Sec. 2, Fig. 1):

1. A LocCa-style transformer decoder with cross-attention on the un-pooled vision features, trained on captioning, referring-expression prediction and grounded captioning; its loss is added to the SigLIP loss with equal weight (Sec. 2.2).
2. Self-distillation (local-to-global consistency, from SILC) and masked prediction (from TIPS), added only for the last 20% of training, i.e. from 80% completion; the teacher is initialised from the student and is an EMA of it (Sec. 2.3).
3. For the smallest fixed-resolution models (B/16, B/32), a short fine-tuning stage with implicit distillation via active data curation (ACID), selecting 32k batches from a super-batch (64k at filtering ratio 0.5; ratio 0.75 for B/32) (Sec. 2.5). The stage trains with the sigmoid loss only, no weight decay, learning rate 1e-5, for 4B examples; it uses ACID alone with one teacher fine-tuned on curated data, in place of ACED's explicit softmax distillation (Sec. 2.5).

Additionally, a NaFlex variant resizes images to the nearest patch-multiple size preserving aspect ratio under a sequence-length cap, resizes the learned positional embedding bilinearly to the non-square grid, and masks padding tokens (Sec. 2.4.2). SigLIP loss definition (not restated as an equation in this paper): "SigLIP creates binary classification problems by" combining every image embedding with every text embedding in the mini-batch and classifying matching and non-matching pairs via logistic regression (Sec. 2.2). The paper contains no numbered equations; it refers to [71] for the loss.

Key hyperparameters (all Sec. 2.1 unless noted): Adam, learning rate 1e-3, decoupled weight decay 1e-4, gradient clip norm 1, batch size 32k, cosine schedule with 20k warmup steps, 40B training examples, up to 2048 TPUv5e chips, FSDP. Patch size 16, resolution 256, so sequence length 256 (Sec. 2.2). Vision and text are pooled with a MAP (attention pooling) head. g-sized vision encoder is paired with an So400m-sized text encoder. Decoder: shapes of the text encoder plus cross-attention, with half the number of layers (Sec. 2.2). Captioning target predicted in parallel with probability 50% (Sec. 2.2). Self-distillation: one global teacher view and 8 local student views (Sec. 2.3). Masked prediction replaces 50% of embedded patches with mask tokens (Sec. 2.3). Loss weights: the two added terms have weights 1 and 0.25, further multiplied by 0.25, 0.5, 1.0, 0.5 for B, L, So400m, g respectively (Sec. 2.3). Resolution adaptation: resume at 95% of training (fixed-resolution variants, Sec. 2.4.1); NaFlex resumes at 90%, samples sequence length uniformly from {128, 256, 576, 784, 1024} per mini-batch, stretches the last-10% learning-rate schedule by 3.75, and does not use self-distillation or masked prediction (Sec. 2.4.2).

# Claimed contributions

The introduction lists what "SigLIP 2 models provide" (Sec. 1, bullet list); the abstract adds the released sizes.

- C1: Strong multilingual vision-language encoders: strong results on English-focused tasks and on multilingual benchmarks "with a single model" (Sec. 1, bullet 1; bullet text "Strong multilingual vision-language en-").
- C2: Dense features: self-supervised losses and a decoder-based loss give better dense features (segmentation, depth) and improve localization tasks such as referring expression comprehension (Sec. 1, "Dense features:").
- C3: Backward compatibility: same architecture as SigLIP so users can swap weights and tokenizer (Sec. 1, "Backward compatibility:").
- C4: Native aspect ratio and variable resolution: the NaFlex variant (Sec. 1, "Native aspect ratio and variable resolution:"; Sec. 2.4.2).
- C5: Strong small models: B/16 and B/32 improved via distillation by active data curation (Sec. 1, "Strong small models:"; Sec. 2.5).
- C6 (abstract): the recipe unifies "several prior, independently developed techniques" into one recipe; SigLIP 2 outperforms SigLIP "at all model scales in core" capabilities; a more diverse data mixture with de-biasing improves multilingual understanding and fairness (Abstract).

# Assumptions

1. Large-scale (10B-image) multilingual web data with alt-texts is available; the 90/10 English/non-English split is chosen to balance English and multilingual quality (Sec. 2.1). Soft.
2. A strong teacher (SigLIP 2 So400m, fine-tuned for 1B examples on a curated dataset) is available for the B-sized distillation (Sec. 2.5). Hard for the B/16 and B/32 gains.
3. The SigLIP and LocCa (decoder) losses use the original image, while the self-distillation and masked-prediction losses use additional augmented views, so that augmentation does not hurt image-text alignment (Sec. 2.3). Design choice, not an input precondition.
4. NaFlex: the bounded aspect-ratio distortion (patch_size-1)/width and (patch_size-1)/height is assumed small for common resolutions (Sec. 2.4.2).

# Failure regime

- NaFlex "interpolates fairly well between training resolutions, but does not extrapolate well (not shown)" (Fig. 3 caption). On benchmarks predominantly based on natural images, the standard B-sized variant outperforms NaFlex, which the paper says is arguably due to the distillation step; for So400m the two are on par (Sec. 3.1.1).
- Referring-expression comprehension: SigLIP 2 is below LocCa (e.g. L, seq. 256, RefCOCO val 86.04 vs 88.34, Table 5); the paper hypothesises this "might be due to the fact that SigLIP 2 is pretrained on multilingual data" while LocCa uses English-only captions (Sec. 3.4.1; Table 5 caption). Protocol: a 6-layer decoder trained from scratch on the frozen encoder; the paper expects significant improvements with the (unreleased) pretraining decoder, as observed for LocCa (Sec. 3.4.1).
- Multilingual retrieval: SigLIP 2 "only lagging slightly behind" mSigLIP on XM3600 (Sec. 3.1), e.g. So/16 256: 48.1 / 57.5 vs mSigLIP 50.0 / 62.8 (T→I / I→T, Table 1).
- Fairness by group: for Dollar Street by income level and GeoDE by region, "very minor benefits, or" no benefits over SigLIP at matching size/resolution (Sec. 3.5; Table 9).
- Representation bias statement, as printed: SigLIP L/16 at 256px "representation bias of about 35.5%" and prefers men over women "more than 85.5% of the time" while SigLIP 2 has 7.3% (Sec. 3.5; Fig. 6). The 35.5% / 85.5% pair is as printed in the text (note's inference: the second figure is probably 50% + 35.5%, not checked against [2]).

# Numerical sensitivity

- Positional embedding length is fixed at 256 (16 x 16 grid) and is resized bilinearly with anti-aliasing to non-square grids for NaFlex (Sec. 2.4.2). For patch-size change 16 to 14, the pseudoinverse (PI) resize of the patch embedding from FlexiViT is used (Sec. 2.4.1).
- The common practice of fine-tuning the final checkpoint with smaller learning rate and without weight decay "did not lead to good results across all sizes and resolutions", so fixed-resolution adaptation resumes at 95% of training with all losses (Sec. 2.4.1); NaFlex resumes at 90% without self-distillation and masked prediction (Sec. 2.4.2).
- Decoder loss computed in chunks to reduce memory from the 256k vocabulary (Sec. 2.2).
- For the largest NaFlex sequence length the batch size is halved and steps doubled to avoid out-of-memory errors (Sec. 2.4.2).
- Precision (bf16/fp32) is not stated anywhere in the paper (main text or appendices A-C).

# Applicability

- Use when: zero-shot classification and image-text retrieval (Table 1); a frozen vision encoder for a VLM (Sec. 3.2, Fig. 4); frozen dense features for segmentation, depth, normals (Table 2); open-vocabulary segmentation via Cat-Seg (Table 3); open-vocabulary detection via OWL-ViT fine-tuning (Table 4); referring expression comprehension with a trained decoder (Table 5); multilingual or culturally diverse data (Sec. 3.5); documents and screens needing native aspect ratio (NaFlex, Sec. 2.4.2).
- Don't use when: NaFlex at sequence lengths beyond training lengths (Fig. 3 caption); text-decoder abilities are needed from the released checkpoint (decoder not released, Sec. 2.2).
- Compared against: SigLIP, mSigLIP, CLIP, OpenCLIP, MetaCLIP, EVA-CLIP, DFN, CLIPA-v2 (Table 1); AIMv2 (Fig. 4, Sec. 3.2); LocCa, Cap, CapPa (Table 5).

Key results (copied from tables):
- Table 1, zero-shot ImageNet-1k val: B/16 224 SigLIP 76.2 vs SigLIP 2 78.2 (seq. 196); B/16 256: 76.7 vs 79.1; B/16 512: 79.2 vs 81.2; L/16 256: 80.5 vs 82.5 (the SigLIP row is L/16 256 in the paper's layout); So/14 224: 82.2 vs 83.2; So/14 384: 83.2 vs 84.1; g/16 256: 84.5; g/16 384: 85.0. B/32 256 SigLIP 2: 74.0. XM3600 T→I for B/16 224: SigLIP 22.4 vs SigLIP 2 40.3. Caveat: DFN, the closest baseline, uses a data-filtering network fine-tuned on ImageNet, COCO and Flickr, the main Table 1 benchmarks (Table 1 caption, Sec. 3.1).
- The improvements over baselines are particularly large for B-sized models, which the paper attributes to the ACID distillation stage (Sec. 3.1).
- Table 2 (frozen probe), So/14 224: PASCAL mIoU SigLIP 72.0 vs SigLIP 2 77.1; ADE20k 37.6 vs 41.8; NYUv2 depth RMSE 0.576 vs 0.493; So/14 384: ADE20k 40.8 vs 45.4, PASCAL 73.8 vs 78.1.
- Table 3 (Cat-Seg mIoU), L/16: A-847 SigLIP 14.0 vs SigLIP 2 14.3; A-150 37.5 vs 38.8; PC-59 61.6 vs 62.4.
- Table 4 (OWL-ViT-style detection): B/16 COCO AP 42.2 vs 42.8, LVIS AP 33.0 vs 34.4, LVIS APr 31.0 vs 32.7; So/14 COCO 44.3 vs 45.2, LVIS 39.5 vs 40.5, APr 40.9 vs 42.3.
- Table 5 (RefCOCO val, Acc@0.5), B seq. 256: SigLIP 64.05 vs SigLIP 2 83.76; L seq. 256: 67.33 vs 86.04; So seq. 256: 64.68 vs 86.42.
- Sec. 3.5: GeoDE (region) 10-shot geolocalization 36.2% (SigLIP L/16 256px) to 44.4%; Dollar Street 0-shot 52.1% to 55.2%.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| zhai2023-siglip (no Atlas page) | "SigLIP training recipe [71], we incorporate sev-" (§1, "Here, building on the" precedes it) | none (no page for target; if a SigLIP page exists, the supersession-with-retained-use case is Rule A weaker form, `generalized_by` medium, with caution) | medium | SigLIP 2 keeps the architecture (§2.1) and outperforms SigLIP at matching size (Table 1, "SigLIP and other (open-weight) baselines across" the board, §3.1). |
| clip | "mainstream approach for high-level" semantic understanding, with CLIP [50] and ALIGN [28] as pioneers (§1); "which relies on a contrastive loss" (§2.2, said of CLIP [50]) | none directly; if a `siglip`-family page exists it would hold `compared_with`/`extended_by` toward `clip`; the CLIP page's `compared_with`-style entry for this paper is a note's inference | medium | CLIP is baseline (Table 1) and the lineage anchor. |
| dinov2, dino | "and masked prediction as in the DINO line" (§2, followed by "of work [9, 47]") | none (SigLIP 2 borrows the losses via SILC and TIPS, not DINO directly; stated "Following SILC [45] and TIPS [38]", §2.3) | high that the borrowing is indirect | `feeds_into` would need chronology and a named-component claim; DINO line is cited as the origin of the technique, but the implemented losses are SILC/TIPS. Do not add an edge without the SILC/TIPS pages. |
| li2023-blip2, minderer2022-owlvit (siblings, paper ids) | OWL-ViT: "Here, we apply this approach to SigLIP" (§3.4.2); results "better than those in [40] which is likely because" [40] used CLIP rather than SigLIP | none | high | SigLIP 2 is used as a backbone inside OWL-ViT; evaluation, not lineage. |
| CapPa [60] (Tschannen et al. 2023), LocCa [62] (Wan et al. 2024): not registered in docs/papers/index.yaml | "We combine the original SigLIP training" recipe with decoder-based pretraining [60, 62] (§2) | none (not registered) | n/a | Sources of ingredients; no Atlas pages. |

Related-work framing (Sec. 4): "At a high level, these" open-weight contrastive works "follow training methods that are relatively" close to the original CLIP method, mainly [71] (SigLIP) "proposing modified loss functions and [19, 66]" targeting data quality and filtering. This positions SigLIP 2 as incorporating improvements from several lines (filtering, recaptioning, self-supervised losses, decoder) that earlier releases did not include in a single model (§1: "these releases do not in-" clude the full breadth of latest improvements).

# Connections

- Builds on: [radford2021-clip, dosovitskiy2020-vit] (the `cites` in index.yaml); also SigLIP (registered: zhai2023-siglip), DINO [9] and DINOv2 [47] (registered: caron2021-dino, oquab2023-dinov2), and LocCa, SILC, TIPS, FlexiViT, NaViT, ACID (cited in §2 and Fig. 1, not registered in docs/papers/index.yaml).
- Enables: PaliGemma-style VLM encoders, per the paper's own evaluation in Sec. 3.2 (frozen encoder in a Gemma 2 2B VLM); downstream use beyond this is not claimed in the paper.
- Refutes / supersedes: none stated; SigLIP 2 is a drop-in replacement for SigLIP weights and tokenizer (§1, "Backward compatibility").

# Atlas update plan

Candidate pages on disk: `clip`, `vit`, `dinov2`, `dino`, `self-supervised-learning`, `knowledge-distillation`, `transformer`, `attention-mechanism`. No page for SigLIP, LocCa, SILC, TIPS or OWL-ViT exists on disk as of 2026-12-13.

## NEW: siglip-2 (two primary sources: the loss paper and the recipe paper)
Type: model
Category: representation-learning (vision-language encoders)
Primary source: zhai2023-siglip for SigLIP; this paper (tschannen2025-siglip2) as the main reference for the recipe sections; narratives cite this paper as node `siglip2` (content/narratives/foundation-models-for-vision.md), so it is tracked page debt.
Criterion check: model page of one released family is justified by its substantive standalone content: sigmoid loss, decoder losses, SILC/TIPS-style self-distillation at 80% of training, NaFlex, ACID distillation, and the Tables 1-5 results. Whether SigLIP and SigLIP 2 get one page or two is the orchestrator's decision (a SigLIP 2 page needs `sources.primary` = this paper and SigLIP in `sources.references`).
- Motivation: CLIP-style models lag on localization and dense features (Sec. 1).
- Architecture: ViT + MAP head, 256 tokens, patch 16, text length 64, Gemma tokenizer (Sec. 2.1-2.2).
- Training recipe: staged losses (Sec. 2.2-2.5, Fig. 1).
- Assessment: Table 1-5 results; Failure regime section above; fairness (Sec. 3.5).
- Implementations: official checkpoints in big_vision (footnote 1, Sec. 1); license not verified from the paper ?.

## UPDATE: clip
Section: Remarks / related models
- Add a pointer that SigLIP 2 (paper id tschannen2025-siglip2) replaces CLIP's contrastive loss with a sigmoid (pairwise binary-classification) loss and adds decoder, self-distillation and masked-prediction losses (Sec. 2.2-2.3), with Table 1 numbers vs CLIP (e.g. L/14 224 CLIP 75.5 vs SigLIP 2 L/16 256 82.5, different resolution and patch size, Table 1). Do not assert a relations[] edge until a SigLIP page exists.

## UPDATE: self-supervised-learning
Section: Where it appears
- SigLIP 2 combines text-image training with self-distillation (EMA teacher, 1 global and 8 local views) and masked prediction on 50% of patches in the final 20% of training (Sec. 2.3).

## UPDATE: knowledge-distillation
Section: Where it appears
- ACID: implicit "distillation through data", selecting 32k from a super-batch by learnability, scored jointly by a teacher (SigLIP 2 So400m fine-tuned for 1B examples on curated data) and the current learner, for B/16 and B/32; filtering ratio 0.5, i.e. a 64k super-batch (0.75 for B/32); 4B additional examples at learning rate 1e-5 (Sec. 2.5).

## UPDATE: dinov2
Section: Remarks
- Optional: SigLIP 2 positions its self-distillation and masked prediction as following "the DINO line of work [9, 47]" (Sec. 2) via SILC/TIPS; Table 2 compares frozen-feature dense probing against CLIP/OpenCLIP/SigLIP but not against DINOv2 (checked: DINOv2 does not appear in Tables 2-3), so no comparison claim is available from this paper.

# Provenance

- Abstract, Sec. 1: claims, model sizes (86M, 303M, 400M, 1B), bullets C1-C5.
- Fig. 1 and Sec. 2: staged recipe; "Rather than combining all these techniques in a single run we follow a staged approach" (Sec. 2).
- Sec. 2.1: architecture, WebLI 10B images / 12B alt-texts / 109 languages, 90/10 mixture, optimiser values, 32k batch, 20k warmup, 40B examples, 2048 TPUv5e, Gemma tokenizer 256k, text length 64.
- Sec. 2.2: SigLIP + LocCa equal weights; decoder shapes; parallel prediction 50%; patch 16, res 256; decoder not released.
- Sec. 2.3: self-distillation and masked prediction at 80% completion; 1 global + 8 local views; 50% masked; weights 1 and 0.25; scale factors 0.25 / 0.5 / 1.0 / 0.5.
- Sec. 2.4.1-2.4.2: resolution adaptation at 95% (fixed) and 90% (NaFlex); sequence lengths {128, 256, 576, 784, 1024}; schedule stretch 3.75; positional embedding 256 length (16 x 16).
- Sec. 2.5: ACID; learning rate 1e-5; 4B examples; filtering ratio 0.5 / 0.75; teacher fine-tuned for 1B examples.
- Table 1 (p. 5), Fig. 2 (p. 6), Fig. 3 (p. 7), Fig. 4 and Table 6 (pp. 8, 17), Table 2 (p. 9), Table 3 (p. 10), Table 4 (p. 10), Table 5 (p. 11), Figs. 5-6 and Tables 8-9 (pp. 12, appendix C).
- Sec. 3.5: GeoDE and Dollar Street figures; representation bias 35.5% vs 7.3%.
- Sec. 4: related-work positioning.
- Note on equations: the paper contains no numbered equations (0).
