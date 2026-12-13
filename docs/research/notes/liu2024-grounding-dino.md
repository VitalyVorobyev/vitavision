---
paper_id: liu2024-grounding-dino
title: "Grounding DINO: Marrying DINO with Grounded Pre-training for Open-Set Object Detection"
authors: ["S. Liu", "Z. Zeng", "T. Ren", "F. Li", "H. Zhang", "J. Yang", "Q. Jiang", "C. Li", "J. Yang", "H. Su", "J. Zhu", "L. Zhang"]
year: 2024
url: https://arxiv.org/pdf/2303.05499
created: 2026-12-13
relevant_atlas_pages: [detr, clip, swin, faster-rcnn, transformer, attention-mechanism, rf-detr]
---

# Setting

Open-set object detection: given an (Image, Text) pair, output multiple pairs of object boxes and noun phrases (§3). Text is either concatenated category names (detection) or a referring expression (REC, one box per text input). Footnote 2 treats open-set, open-world and open-vocabulary detection as the same task. "Zero-shot" means the training split of the test dataset is not used in training (footnote 1, p.2). Output: boxes plus phrase labels extracted from the input text (§3, Fig. 3).

**Name collision warning.** "DINO" here is the DETR-family detector DINO: DETR with improved denoising anchor boxes for end-to-end object detection (Zhang, Li, Liu, Zhang, Su, Zhu, Ni, Shum; reference [57]; §2 "Grounding DINO is built upon the DETR-like" model DINO [57]). It is NOT the self-supervised DINO of `content/models/dino.md` (Caron et al., `caron2021-dino`). The paper's reference list contains no Caron et al. entry for DINO; the only DINO cited is [57]. DINO [57] has no registered paper id in `docs/papers/index.yaml` and no Atlas page.

# Core idea

A closed-set detector is divided into three phases (Fig. 2): neck (phase A), query initialization (phase B), head (phase C). Language is fused in all three ("tight fusion") on top of DINO [57] (Introduction; Table 1 row "A,B,C"):
1. Feature enhancer (neck): multi-scale image features from an image backbone (Swin) and text features from a text backbone (BERT-base from Hugging Face, §4.1) pass through layers that use deformable self-attention for image, vanilla self-attention for text, plus image-to-text and text-to-image cross-attention, and finally an FFN on each modality (§3.1, Fig. 3 block 2).
2. Language-guided query selection: pick the N_q image tokens most similar to any text token (Eq. 1, §3.2), then use mixed query selection as in DINO: positional part = dynamic anchor boxes initialised from encoder outputs, content part = learnable (§3.2).
3. Cross-modality decoder: each decoder layer = self-attention, image cross-attention, text cross-attention, FFN; "Each decoder layer has an extra text cross-attention layer compared" with the DINO decoder layer (§3.3).
4. Sub-sentence level text features: attention masks block attention between unrelated category names in the concatenated prompt while keeping per-word features (§3.4, Fig. 4).
5. Loss: L1 + GIoU for boxes; contrastive loss between predicted objects and language tokens for classification, computed as the dot product of each query with text features giving a logit per text token, with focal loss on each logit (§3.5). Bipartite matching on box and classification costs; auxiliary losses after each decoder layer and after encoder outputs (§3.5).

Equation (§3.2, Eq. 1, PDF p.7): with image features X_I in R^{N_I x d}, text features X_T in R^{N_T x d},

I_{N_q} = Top_{N_q}( Max^{(-1)}( X_I X_T^T ) )

where Max^{(-1)} is the max over the last dimension (over text tokens) and Top_{N_q} picks the N_q largest indices. Algorithm 1 (App. A.2) gives PyTorch-style pseudocode: einsum of image_feat and text_feat to (bs, num_img_tokens, num_text_tokens), max over the last axis, topk with num_query (the printed listing assigns logits_per_img_feat on line 12 but passes logits_per_img_feature to topk on line 13, a naming typo in the paper).

Architecture is described as "dual-encoder-single-decoder" (§3).

# Claimed contributions

No numbered contribution list exists; the Introduction names two principles and the Conclusion summarises. Anchored claims:

- C1: Tight modality fusion based on DINO via feature enhancer, language-guided query selection and cross-modality decoder ("feature fusion approaches in the neck, query initialization, and head phases", Introduction, p.3).
- C2: Large-scale grounded pre-training for zero-shot transfer, adopting and refining GLIP's grounded training (Introduction, p.3).
- C3: Sub-sentence level text representation that removes attention between unrelated categories during word feature extraction (Introduction p.3; §3.4).
- C4: Evaluation on REC in addition to open-set detection: "Moreover, we extend open-set object detection to REC tasks" (§5, Conclusion), motivated by the claim that "REC task is normally overlooked in evaluation" (§2, last paragraph).
- C5: Headline results: 52.5 AP on COCO zero-shot and 26.1 mean AP on ODinW zero-shot (Abstract; Tables 2 and 4); the two come from different L checkpoints: 52.5 from O365,OI,GoldG, 26.1 from O365,OI,GoldG,Cap4M,COCO,RefC.

# Assumptions

1. (hard) Text input is a bag of category names or a sentence; detection prompts are concatenated category names in random order during training ("randomly sampled" category names from all categories in a dataset on the fly, App. B item 1). Max text token number is 256 (§4.1).
2. (hard) Pre-training mixes detection, grounding and caption data (App. B): COCO, O365, OpenImage as detection; GoldG and RefC as grounding; pseudo-labelled caption data taken from GLIP annotations (GLIP-T annotated for Grounding DINO T, GLIP-L annotated for Grounding DINO L). Grounding DINO T is pre-trained on O365v1 (about 600K images), Grounding DINO L on O365v2 (about 1.7M images) (App. B).
3. (soft) N_I exceeds 10,000 and N_T stays below 256 (§3.2, "Typically").
4. (soft) For REC, the output object with the largest score is taken as the answer (§3).

# Failure regime

- Rare LVIS categories: "works better than common objects than GLIP, but worse on rare categories" (§4.2 LVIS; Table 3: T, O365+GoldG, 14.4 APr vs GLIP-T (C) 17.7). The paper reports DETR-like models often show lower rare-category AP and calls it possibly "a characteristic" limitation of the architecture (hedged: "may be", §4.2 LVIS).
- REC without REC data: both GLIP and Grounding DINO "not well without REC data" (§4.3). Table 5: Grounding DINO T (O365,GoldG), no fine-tune, RefCOCO val 50.41; with RefC in pre-training 73.98; with fine-tuning 89.19. App. D.3: each RefCOCO text prompt "corresponds to only one box, while our model tends to" predict multiple objects.
- RefC data trades off: improves COCO but hurts LVIS and ODinW (Table 6: LVIS zero-shot 25.6 to 21.9; ODinW 20.0 to 17.7).
- Rare/unusual ODinW datasets: PlantDoc 0.36 vs GLIP 1.1 (App. C.8).
- Limitations (§5): cannot do segmentation unlike GLIPv2; less training data than the largest GLIP; "false positive results in some cases".
- Closed-set strength: with ResNet-50, 12 epochs, Grounding DINO gets 48.1 AP vs DINO-4scale 49.0 (Table 11); the paper says it is "inferior compared with the original DINO" and suspects the new components "may make the model harder to optimize".
- Larger input: gains shrink with 1.5x image size (§4.2 COCO).

# Numerical sensitivity

- d = 256, N_q = 900 (§3.2, §4.1, Table 8); six feature enhancer layers and six decoder layers, deformable attention [64] in the decoder image cross-attention, 8 heads, FFN dim 2048 (§4.1, Table 8). More queries (1200, 1500) give marginal changes: Table 15 (Tiny, O365 pre-training, COCO AP 46.7 at 900, 46.7 at 1200, 46.9 at 1500; LVIS AP 15.8 / 15.7 / 15.8, APr 9.4 / 9.0 / 9.2); the paper says 900 "already sufficiently covers all objects" (App. C.5).
- Feature scales: Swin-T uses three scales from 8x to 32x ("4scale" counting an extra downsampled 64x map); Swin-L uses four scales from 4x to 32x (§4.1).
- Backbone LR 1e-5 for image and text backbones, 1e-4 for the rest; AdamW, weight decay 0.0001, clip max norm 0.1, dropout 0.0 (Table 8).
- Compute: Swin-T Grounding DINO 172M params, 464 GFLOPs, 8.37 FPS vs GLIP-T 232M, 488 GFLOPs, 6.11 FPS (Table 20; hardware for FPS not stated in the table).
- Training scale: Swin-T on 16 V100 GPUs, batch 32; Swin-L on 64 A100 GPUs, batch 64 (§4.1).
- Pre-trained DINO can seed training: freezing shared modules and training only text and fusion blocks gives similar results and faster convergence (App. C.1, Table 9, Table 10 is a training-curve plot, faster convergence from a DINO-pretrained start).
- Internal inconsistencies in the paper (verified on PDF pp.9 and 19): §4.1 states Hungarian matching weights "2.0, 5.0, and 2.0" for classification, L1, GIoU and final loss weights "1.0, 5.0, and 2.0"; Table 8 lists set cost class 1.0 and ce loss coef 2.0, i.e. the class values appear swapped relative to §4.1. Also Table 7 row 0 gives LVIS zero-shot 16.1 while Table 9 gives 16.2 and Table 15 (900 queries) gives 15.8 for the apparently same configuration (O365 only, Swin-T, scratch); and §4.5 text says language-guided query selection gives "+3.0 AP" on LVIS whereas Table 7 gives 16.1 - 13.6 = 2.5 for it (and 16.1 - 13.1 = 3.0 for encoder fusion). §4.2 says fine-tuned T beats DetCLIPv2-T on LVIS "by a margin of 1.5 AP" while Table 3 gives 52.1 - 50.7 = 1.4; App. C.5 says 1200 and 1500 queries "slightly outperform the 900-query version on LVIS rare classes" while Table 15 gives APr 9.4 (900), 9.0 (1200), 9.2 (1500); Table 5's caption says all models use ResNet-101 although the GLIP and Grounding DINO rows are Swin. These are paper slips recorded here only: pages state only values the paper gives consistently (e.g. box L1 weight 5.0, GIoU weight 2.0) and do not reproduce the contradictions.

# Applicability

- Use when: detecting objects named by free text (category names or referring expressions) without per-category training; as a text-prompted box proposer feeding downstream tools. The paper demonstrates a pipeline where detected boxes give masks to Stable Diffusion inpainting and boxes plus phrases to GLIGEN (§D.4, D.5, Figs. 9-10).
- Don't use when: segmentation output is needed directly (stated limitation, §5); fine-grained rare-category recall on LVIS-like long tails (Table 3); REC without fine-tuning (§4.3).
- Compared against (in the paper): GLIP, GLIPv2, DINO, DyHead, Faster R-CNN, MDETR, OWL-ViT, DetCLIP, DetCLIPv2, OmDet, Florence, MDETR/DQ-DETR for REC (Tables 1-5).

Key results (copied from PDF tables):
- COCO zero-shot (Table 2): Grounding DINO T (Swin-T, O365) 46.7; (O365,GoldG) 48.1; (O365,GoldG,Cap4M) 48.4; Grounding DINO L (Swin-L, O365,OI,GoldG) 52.5; fine-tuned L 62.6 val / 62.7 test-dev (63.0 / 63.0 at 1.5x size). DINO (Swin-T, O365) zero-shot 46.2 and GLIP-T (C) 46.7, GLIP-L 49.8. The 60.7 row includes COCO training data and is flagged not real zero-shot.
- LVIS minival zero-shot (Table 3): T (O365,GoldG) 25.6 AP; T (+Cap4M) 27.4; L (O365,OI,GoldG,Cap4M,COCO,RefC) 33.9; DetCLIPv2-T (O365,GoldG,CC15M) 40.4.
- ODinW zero-shot (Table 4): T (O365,GoldG) 20.0 avg / 9.5 median; T (+Cap4M) 22.3 / 11.9; L (341M, O365,OI,GoldG,Cap4M,COCO,RefC) 26.1 / 18.4; GLIPv2-T 22.3 / 8.9.
- REC (Table 5): T (O365,GoldG,RefC, fine-tuned) RefCOCO val/testA/testB 89.19/91.86/85.99; L fine-tuned 90.56/93.19/88.24 (L has a data-leak caveat in the table footnote).
- Ablation (Table 7, Swin-T, O365; COCO zero-shot / COCO fine-tune / LVIS zero-shot): full 46.7 / 56.9 / 16.1; w/o encoder fusion 45.8 / 56.1 / 13.1; static query selection 46.3 / 56.6 / 13.6; w/o text cross-attention 46.1 / 56.3 / 14.3; word-level text prompt 46.4 / 56.6 / 15.6.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| DINO (Zhang et al. 2022, ref [57]; no id, no page) | "Grounding DINO is built upon the DETR-like" model DINO [57], an end-to-end Transformer-based detector (§2) | none (no target page) | n/a | Name the target in prose by paper citation. Not `dino`/`dinov2`/`dinov3` (self-supervised, Caron et al.; wrong lineage). |
| detr | "Grounding DINO is built upon the DETR-like" model DINO [57] (§2); "Following previous DETR-like works [2, 24, 31, 33, 57, 64], we use the L1 loss and" GIoU (§3.5) | feeds_into (detr to this paper's page) | medium | Lineage runs via DINO [57], DAB-DETR [31], DN-DETR [24], Deformable DETR [64]; DETR is not named as a direct component of Grounding DINO. Chronology OK (2020 to 2024). Recommended caution: "Indirect: built on the DETR-family detector DINO (Zhang et al. 2022), not DETR itself; inherits DETR object queries, bipartite matching, L1+GIoU losses." |
| clip | "open-set models [14, 21] rely on pre-trained CLIP models for concept" generalization; "Nevertheless, the efficacy of CLIP, specifically pre-trained on image-text" pairs "is limited for region-text pair detection tasks" (Introduction) | none (Rule B / not a component) | high | Grounding DINO does not use CLIP; its text backbone is BERT (§4.1). It positions against CLIP-reliant detectors (ViLD, RegionCLIP, OV-DETR, OWL-ViT in Table 1 with CLIP tick). No edge. |
| swin | "we extract multi-scale image features with an" image backbone like Swin Transformer [32] (§3.1) | none (component use) | high | Swin-T and Swin-L are the image backbones (§4.1). Optionally a Remarks mention on the Swin page; not a `feeds_into` since the paper does not claim build-on beyond using it. |
| faster-rcnn | "The design of classical detectors like Faster RCNN" makes it hard to interact with language information in most blocks (Introduction) | none | high | Argument for choosing a Transformer-based base detector; not a peer comparison (Rule B / different formulation class). |
| GLIP (Li et al. 2021, arXiv:2112.03857; no id, no page) | "Following GLIP [25], we concatenate all category" names as input texts (§3); "We have adopted and refined the grounded training methodology" (Introduction) | none (no target) | high | Closest prior; Grounding DINO extends GLIP's phase-A fusion to phases A, B, C and uses sub-sentence prompts. Outperforms GLIP under the same setting on COCO zero-shot (+1.8 AP, §4.2). |
| minderer2022-owlvit | OWL-ViT listed in Table 1 as CLIP-based, no base detector or fusion ("-"), sentence-level, COCO/LVIS "partial label", ODinW zero-shot; Table 4 zero-shot ODinW: ViT L/14 (CLIP), >1243M params, O365,VG, 18.8 average / 9.8 median (Grounding DINO T 20.0 / 9.5, L 26.1 / 18.4) | compared_with | medium | Open-vocabulary detector peer pair compared only in tables; OWL-ViT (older) hosts. Caution: "Compared only on ODinW zero-shot (Table 4); OWL-ViT is CLIP-based without cross-modal fusion; training data and model sizes differ." |

# Connections

- Builds on: DINO detector (Zhang et al. 2022, ref [57]), GLIP (ref [25]), DAB-DETR [31] (dynamic anchor boxes), Deformable DETR [64] (deformable attention), DETR (`carion2020-detr`), Swin (`liu2021-swin`), BERT (ref [8]).
- Compared against / sibling notes: `minderer2022-owlvit`, `radford2021-clip` (cited indirectly via CLIP-based detectors).
- Enables: grounded image editing with Stable Diffusion and GLIGEN (Appendix D.4-D.5, authors' demos).
- Refutes / supersedes: none stated.

# Atlas update plan

## NEW: grounding-dino
Type: model
Category: detection (arch_family: hybrid; transformer detector with BERT text encoder and Swin image encoder)
Primary source: this paper
Criterion: a substantive new detection architecture with equation (Eq. 1), ablations and multi-benchmark results; fits the model register. It is not a concept page. The repo is the authors' (https://github.com/IDEA-Research/GroundingDINO, per the Abstract); the license is not stated in the paper and must be verified before `implementations[]` is filled.
- Motivation: closed-set detectors cannot generalise to novel classes; language is the route (Introduction).
- Architecture: three-phase fusion (Fig. 2, Fig. 3), Eq. 1 query selection, cross-modality decoder, sub-sentence attention masks, loss (§3.1-3.5).
- Variants and results: Tables 2-5 numbers above; Table 20 size/FLOPs.
- Assessment: strengths (zero-shot COCO/ODinW, consistent median), weaknesses (LVIS rare, REC without fine-tuning, no masks, false positives; closed-set 48.1 vs DINO 49.0 on R50 1x).
- Keep the paper's internal inconsistencies (Numerical sensitivity) off the page: state only values the paper gives consistently.
- Name-disambiguation: the page must say DINO here is the DETR-family detector, link `detr`, and not link `dino`/`dinov2`/`dinov3` as a prerequisite or lineage. At most a one-line not-to-be-confused-with remark.
- Prerequisites candidates (existing slugs): transformer, attention-mechanism. Related existing pages: detr, swin, faster-rcnn, clip, rf-detr.
- Relations: none confirmed here; see Stated relations (every row needs user confirmation). Tentative: `detr` feeds_into proposal is medium/weak.

## UPDATE: rf-detr
Section: Remarks / Assessment
- rf-detr already cites "GroundingDINO tiny" as a latency comparison point; once a grounding-dino page exists, link it there. No new edge (RF-DETR paper authored that comparison; this paper does not mention RF-DETR).

## UPDATE: clip
Section: Remarks (optional)
- One bullet: the Grounding DINO paper argues CLIP image-level pre-training is limited for region-text detection (Introduction) and uses BERT rather than CLIP as its text backbone. Only if the model page is authored; no relation edge.

# Provenance

- Metadata: `docs/papers/index.yaml` stanza `liu2024-grounding-dino`; cache is arXiv v5 (19 Jul 2024), ECCV 2024 edition content. Equation and tables checked on PDF pp.6-7, 19-21; remaining numbers from `.txt` tables cross-checked with the table rows.
- Eq. 1: §3.2, PDF p.7. Algorithm 1: App. A.2, PDF p.20.
- Architecture: §3, §3.1 (p.6), §3.3, §3.4 (pp.6-8), Fig. 3, Fig. 4, Fig. 5 (App. C.1).
- Loss and matching: §3.5, §4.1.
- Hyperparameters: Table 8, PDF p.19; §4.1 (p.9).
- Results: Tables 2-7, 11, 15-17, 20.
- Quotes used: "Grounding DINO is built upon the DETR-like" (§2); "Each decoder layer has an extra text cross-attention layer compared" (§3.3); "while our model tends to" (App. D.3). Quotes are fragments confined to one .txt line. Note the paper's own citation indices drift: the text cites GLIP as [12] and [25] and OV-DETR as [55] and [56]; reference [12] is CLIP-Adapter, [56] is Zareian et al. (reference list, PDF pp.15-18). Treat bracket numbers in the .txt as unreliable and rely on names.
