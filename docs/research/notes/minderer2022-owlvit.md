---
paper_id: minderer2022-owlvit
title: "Simple Open-Vocabulary Object Detection with Vision Transformers"
authors: ["M. Minderer", "A. A. Gritsenko", "A. Stone", "M. Neumann", "D. Weissenborn", "A. Dosovitskiy", "A. Mahendran", "A. Arnab", "M. Dehghani", "Z. Shen", "X. Wang", "X. Zhai", "T. Kipf", "N. Houlsby"]
year: 2022
url: https://arxiv.org/pdf/2205.06230
created: 2026-12-13
relevant_atlas_pages: [clip, vit, detr, transformer, self-supervised-learning, attention-mechanism, faster-rcnn, resnet, knowledge-distillation, positional-encoding]
---

# Setting

Open-vocabulary object detection: the label space of a detector is a set of free-text strings supplied per image, rather than a fixed classification layer. Input: an RGB image (pre-training 224x224 for most models; detection fine-tuning/evaluation at 672-960 px depending on model, Table 1, Table A3, Table A4) plus a set of queries. Queries are either text strings (category names, embedded by a text transformer) or image-derived embeddings (one-/few-shot, image-conditioned detection). Output: up to one box and one per-query probability per image token (§3.1). The paper's definition (§2, last paragraph of Long-Tailed and Open-Vocabulary Object Detection): object categories may overlap between detection training and testing in its definition of open-vocabulary detection; "zero-shot" is reserved for categories with no localized instances seen in training (§2, last paragraph of Long-Tailed and Open-Vocabulary Object Detection).

# Core idea

Two-stage recipe (§3): (1) contrastively pre-train an image encoder (standard ViT) and a text encoder on image-text pairs (LiT-style from scratch on 3.6B pairs, or publicly released CLIP weights; §3.2, §4.1); (2) remove the final token pooling and projection of the image encoder, linearly project every output token to a per-object image embedding, predict a box for every token with a small MLP, and replace the fixed classification weights with text-query embeddings (§3.1, Fig. 1). Fine-tune both encoders end-to-end on detection data with DETR's bipartite matching loss, but with focal sigmoid cross-entropy (cited to Deformable DETR [48]) instead of softmax and with per-image positive, negative and random "pseudo-negative" queries (§3.2). There is no decoder (§2, §3.1) and no image-text fusion: each query is encoded by itself, so query embeddings are independent of the image (§3.1). Because queries are not required to be textual, an image-derived embedding can be used as the query for image-conditioned one-shot detection with no model change (§3.1, "One- or Few-Shot Transfer"). Box coordinates are predicted as offsets from a default box centred on the image patch of the token (§4.1). A large part of the paper is a regularisation and augmentation recipe to avoid overfitting to the small detection label space (§4.6, Table 3, Appendix A1.9).

Equations. The paper has no numbered equations. The only formulas are two inline expressions in the appendix:

- Query-embedding selection score for one-shot detection (A1.7): $f(z_i)=\sum_{j=0}^{N-1} z_i\cdot z_j^{T}$, with query feature $\mathrm{argmin}_{z_i} f(z_i)$ taken over class embeddings $z_i$ whose box has IoU $> 0.65$ with the query box $Q$. $z_i$ is the class-head feature of predicted box $b_i$. Summation range of $N$: the paper writes $\sum_{j=0}^{N-1}$ without defining $N$ (note's inference: the number of class embeddings in the IoU > 0.65 group, since the surrounding text describes the score as similarity "to other class embeddings" within that group).
- Mosaic sampling heuristic (A1.9, "Mosaics"): for grid sizes 1x1 up to $M\times M$, a $k\times k$ grid is sampled with probability $\frac{2\,(M-k+1)}{M\,(1+M)}$.

Query and label-space description (text, not equations): per-image label space is the set of query strings; "This approach subsumes classical closed-vocabulary object detection as the special case in which the complete set of object category names is used as query set for each image." (§3.1).

# Claimed contributions

Section 1 contribution list:

- C1: "A simple and strong recipe for transferring image-level pre-training to open-" vocabulary object detection (§1, item 1).
- C2: "State-of-the-art one-shot (image conditional) detection by a large margin." (§1, item 2). Headline: unseen COCO categories 26.0 to 41.8 AP50, "an improvement of 72%" (§1, paragraph before the list). (note's inference: Table 2 gives the previous best, AIT, as 26.0 only on Split 1 and 24.3 as the mean over splits; OWL-ViT's 41.8 is the mean over splits; 41.8/24.3 = 1.72, so the 72% corresponds to the mean-to-mean comparison, not the quoted "26.0"; §4.4 itself says "by a margin of 72% across the four COCO splits". The intro's 26.0 is a paper slip: pages cite 24.3 -> 41.8 mean AP50.)
- C3: "A detailed scaling and ablation study to justify our design." (§1, item 3).
- Also stated in §1: 34.6% AP overall and 31.2% AP_rare on LVIS (Table 1, row 16, ViT-L/14 with CLIP pre-training). Other claim in §1: increasing model size and pre-training duration "continue to yield improvements in detection performance beyond 20 billion image-text pairs" (§1; Fig. 3 right).

# Assumptions

1. Hard: a contrastively pre-trained image-text model exists whose image tokens remain spatially informative after the pooling layer is removed; the paper reports that pre-training quality is necessary but not sufficient (image-level performance is "necessary, but not sufficient" for strong transfer to detection, §4.5; Pearson r = 0.73 between zero-shot ImageNet accuracy and zero-shot AP_rare, Fig. 3 caption).
2. Hard: the number of tokens bounds the number of detections. The paper argues this is not a bottleneck: sequence length is at least 576 (ViT-B/32 at 768x768) versus a 294-instance maximum in LVIS (§3.1).
3. Soft: text encoder must be fine-tuned with a much lower learning rate than the image encoder (2e-6 vs 2e-4, i.e. 100x lower, §4.6, Table A5 baseline; Table A3 uses image LR 5e-5 or 2e-5 for the CLIP and large LiT models, and their text LR is not given); freezing it "yields poor results" (§4.6).
4. Soft: query set per image should include positives, known negatives and sampled pseudo-negatives (at least 50 negatives, A1.5), because the training sets are federated (§3.2, A1.5).
5. Soft: detection training data are cleaned (group annotations and "not exhaustively annotated" categories removed; boxes with under 60% of original area after cropping removed; §4.6, A1.6) and COCO/LVIS validation/test images are deduplicated out of training sets (A1.2, Table A2).
6. Few-shot evaluation protocol assumes at least one instance of the query category exists in the target image ("unlike typical object detection", A1.7).
7. 'Unseen'/'zero-shot' refers to detection fine-tuning only: held-out COCO categories (§4.4) and LVIS rare labels (§4.3) are removed from detection data, but 'We do not modify the image-text pre-training stage' (§4.4).

# Failure regime

All statements from the paper's own experiments:

- ResNet-only backbones: "ResNets perform poorly in our setup" (§4.5, Fig. 4). Hybrids are more efficient than pure ViTs at small sizes, pure ViTs overtake at large sizes (§4.5).
- Over-training small models: detection performance rises with pre-training, "then peaks, while image-level performance continues to increase" (§4.5, Fig. 3 right).
- Training only on VG or only on OI lowers LVIS AP by 14.5 / 6.9 (Table 3 rows 1-2, R26+B/32). Training on VG region (free-text) annotations hurts generalisation (A1.9, "Dataset ratios").
- Same learning rate for text and image encoders: -3.0 AP_LVIS and -8.5 AP_LVIS_rare (Table 3 row 3). Removing all prompts at train and test: -1.2 / -1.3 (row 5); removing only test prompt ensembling: -2.8 / -5.5 (row 4).
- No location bias in box predictor: -1.2 / -1.1 (Table 3 row 11); for pure ViT-B/32 about -2.8 / -2.9 (Table A5).
- One-shot: query embedding selection fails to find a box with IoU > 0.65 in "about 10% of the cases"; the fallback is the text query "an image of an object" (A1.7).
- Text-conditioning can fail where image-conditioning succeeds: "text-based querying (not shown) detects the correct species only for the top example ("swallowtail butterfly") but not for the bottom ("luna moth")" (Fig. 2 caption).
- Optimal zero-shot recipe is not the in-distribution optimum: a setting that lowers AP_LVIS_rare (same LR for both encoders) raises AP_OI (A1.9, "Learning rates").

# Numerical sensitivity

- Input resolution: detection fine-tune/eval resolutions of 768 (B-sized and R26+B/32 models, and the LiT ViT-L/16 of Table 1), 840 (L/14, H/14 CLIP-/LiT), 672 (ViT-L/16 in Table A4), 960 (R50+H/32 one-shot model) (Table 1, Table A3, Table A4). Position embeddings are resized with linear interpolation when the input size changes (§4.1).
- Pre-training image size 224 by default; larger pre-training images: "makes no significant difference for the detection performance" (A1.4, Fig. A3).
- Text encoder input is limited to 16 tokens (A1.3).
- Loss: focal loss with alpha = 0.3, gamma = 2.0; equal weights for box, gIoU and classification losses; Adam beta1 = 0.9, beta2 = 0.999; cosine LR decay (A1.3). Per-example gradient-norm clipping to 1.0 with per-example loss normalisation: using global clipping/normalisation instead costs between 1.0 and 5.7 AP points in the Table A5 "Gradient clipping" rows (absolute values of the listed deltas; DETR's local normalisation is batch-size sensitive, A1.9).
- Stochastic depth 0.1 on both encoders for larger models (§4.6); Table A3 lists "droplayer" .2/.1 for the CLIP-based models and 0 for most LiT models, .1/.0 for H/14 (this contradicts §4.6's "0.1 on both" encoders, a paper inconsistency; pages cite Table A3 per model).
- Class prediction ensembled over 7 prompt templates at test, 80 CLIP templates sampled during training, for the OI dataset only (§4.6, A1.9).
- Instance merging of overlapping federated labels: baseline merges at IoU >= 0.9 (Table A5); 'a moderately high threshold of 0.7-0.9 works best' (A1.9).
- Reported means are averages of three fine-tuning runs (Table 1 caption); the paper does not report variance.
- Precision (fp16/bf16) is not discussed.

# Applicability

- Use when: the label set must change per image or be large (the paper evaluates with 1203 LVIS queries per image, §4.3; "thousands of different image embeddings" at once is claimed possible for image queries (§4.4) and "thousands of" text queries per image (§3.1) because queries are encoded independently, §3.1); when objects are hard to describe by text but exemplars exist (image-conditioned, §3.1, §4.4); when a simple encoder-only detector is wanted (the authors hope it "will serve as a strong baseline", §1).
- Don't use when: a text query must condition on the specific image or on a whole sentence (the model has no image-text fusion, §3.1); when only a small closed label set matters and in-distribution AP is the target (the paper notes recipe elements chosen for zero-shot transfer can lower in-distribution AP, A1.9).
- Compared against (Tables 1, 2, A4): ViLD, RegionCLIP, GLIP (open-vocabulary, Table 1); SiamMask, CoAE, AIT (one-shot, Table 2); Detic (Table A4).

Key results (copied from tables):

| Setting | Result | Where |
|---|---|---|
| LVIS, OWL-ViT ViT-L/14, CLIP, O365+VG, 840 px | AP 34.6, AP_rare 31.2 | Table 1 row 16 |
| LVIS, OWL-ViT ViT-H/14, LiT, O365+VG, 840 px | AP 33.6, AP_rare 30.6 | Table 1 row 13 |
| LVIS, OWL-ViT ViT-B/32, LiT, O365+VG, 768 px | AP 23.3, AP_rare 19.7 | Table 1 row 9 |
| LVIS, ViT-H/14 LVIS-base training | AP 35.3, AP_rare 23.3 | Table 1 row 5 |
| LVIS, ViLD-ens EffNet-b7 ALIGN, LVIS base | AP 29.3, AP_rare 26.3 | Table 1 row 2 |
| LVIS, GLIP Swin-L | AP 26.9, AP_rare 17.1 | Table 1 row 8 |
| COCO (not zero-shot), ViT-L/14 CLIP, O365+VG | AP 43.5, AP50 64.7 | Table A4 |
| One-shot unseen COCO, R50+H/32, mean over 4 splits | AP50 41.8 (AIT 24.3, CoAE 22.0, SiamMask 16.8) | Table 2 |
| Same, k = 10 query examples | AP50 46.8 | Table 2 |
| One-shot seen COCO, mean | AP50 49.1 (AIT 47.5); k = 10: 55.1 | Table 2 |

Note on Table 1 as extracted: row labels run "9, 11, 10, 12..." (R26+B/32 is labelled 11 and listed before ViT-B/16, labelled 10); the rendered PDF prints this order itself (a paper slip, not an extraction artefact); no values are affected, so pages should cite rows by backbone, not row number. Detection heads "contain at most 1.1% (depending on the model size) of the parameters of the model" (§3.2). Text model (the authors' LiT-style models; CLIP-initialised models keep the CLIP text encoder): 12 layers, 512 hidden, 2048 MLP, 8 heads (§4.1). Training: batch 256, at most 140,000 steps (§4.1). Detection data ~2M images in total across OI, O365, VG, each model using a subset: OI+VG default, O365+VG for Table 1, all three for the one-shot model (§4.2, Table A3); OI:VG mixed 70%:30% (§4.2), 7:3 best (A1.9); Table 1 uses O365:VG = 80%:20% (§4.2). Random crop constraints: aspect ratio 0.75-1.33, area 33%-100% (A1.6). Mosaic probabilities 0.5/0.33/0.17 for 1x1/2x2/3x3 (§4.6, A1.6; ablation, scaling and one-shot models), but 0.4/0.3/0.3 for all Table 1 models (Table A3).

Text claims not found in the tables: §4.3 states "a version of the model trained without O365 achieves 15.8% AP_O365"; Table A4 lists O365 AP of 9.4-15.5 and no 15.8 entry (confirmed against the rendered PDF: Table A4's best AP_O365 is 15.5, ViT-H/14 LiT, OI+VG, 840 px; the 15.8 is unreconciled in the paper, so pages use Table A4's value or omit it). §4.3 also says COCO/O365 evaluations use models trained 'on OI+VG instead of O365+VG', yet its 43.5 AP_COCO (CLIP L/14) is Table A4's O365+VG row; cite Table A4 rows with their training data.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| detr | "Our work also simplifies DETR, in that we do not use a decoder." (§2) | feeds_into (detr -> owl-vit) | high | OWL-ViT uses DETR's bipartite matching loss (§1, §3.2) and "Our setup resembles DETR [6], but is simplified by removing the decoder." (§3.1). Different method incorporating DETR's loss and set-prediction framing as a named component; chronology 2020 <= 2022 holds. Not `extended_by` (different pipeline, no decoder). Author on the detr page's forward edges. Caution: "Uses DETR's bipartite-matching set loss (focal sigmoid CE) but drops the decoder: one box per ViT output token." |
| clip | "Alternatively, we use publicly available pre-trained CLIP models [33]" (§3.2); "contrastive training has yielded major improvements in zero-shot classification" (§1) | feeds_into (clip -> owl-vit) | medium | Best CLIP-backbone model (ViT-L/14) reaches 31.2 AP_rare, Table 1. The default pre-training in the paper is LiT-style from scratch ("Pre-training is performed from scratch as in LiT", §4.1), so CLIP is one of two admitted pre-training sources; hence medium. Caution: "Default encoders are LiT-style (from scratch); public CLIP B/32, B/16, L/14 are an alternative init (best LVIS model) and CLIP prompt templates are reused." |
| vit | "We start with the Vision Transformer architecture [22], which has been shown to be highly scalable" (§1) | feeds_into (vit -> owl-vit) | high | Image encoder is a standard ViT with pooling removed and per-token heads (§3.1). Named image-encoder component (ViT with pooling removed), as in VGG -> FCN. Caution: "Image encoder is a standard ViT (or ResNet-ViT hybrid) with token pooling removed; each output token yields one box and one class embedding." |
| faster-rcnn | "similar to how Region Proposal Networks [34] predict offsets with respect to pre-defined anchors" (§4.1) | none (analogy only) | high | Cited as analogy for the location-biased box offsets and as a closed-vocabulary baseline family ("Faster-RCNN [34] respectively", §2). No build-on claim. |
| (ViLD, id not registered) | "ViLD [12] distills embeddings obtained" from CLIP/ALIGN on cropped regions of a class-agnostic RPN; "The RPN, however, limits generalization per-" formance (§2) | none (no page) | - | Paper-level claim only; ViLD has no Atlas page and no registered paper id. |
| (GLIP, MDETR; ids not registered) | "This limits the number of object categories that" can be processed per forward pass; "Our architecture is simpler and more flexible" (§2) | none (no page) | - | Paper positions itself against single-text-query phrase-grounding with image-text fusion. No Atlas pages. |
| (OVR-CNN, id not registered) | "OVR-CNN [42] is most similar to our approach" (§2) | none (no page) | - | "we differ in all modelling and loss function choices" (§2). |
| (LiT, ALIGN; ids not registered) | "dataset are most similar to LiT [44] and ALIGN [19]." (§2) | none (no page) | - | Pre-training recipe source (§3.2, §4.1). |
| (Detic; id not registered) | "Orthogonal to our approach, Detic [46] improves long-tail" detection (§2) | none (no page) | - | |

No `learned_alternative_of` edge is proposed: the paper does not position OWL-ViT as replacing a classical algorithm.

# Connections

- Builds on: [carion2020-detr, dosovitskiy2020-vit, radford2021-clip]; also cited but without registered ids here: LiT, ALIGN (pre-training), ViLD, GLIP, MDETR, RegionCLIP, OVR-CNN, Detic (open-vocabulary detection), CoAE, AIT, SiamMask (one-shot).
- Enables: not stated in this paper. (Sibling wave-7 papers such as liu2024-grounding-dino are later; no claim made here about their use of OWL-ViT.)
- Refutes / supersedes: none stated.

# Atlas update plan

## NEW: owl-vit
Type: model
Category: ? (suggest object detection / open-vocabulary; verify against the model-page schema before drafting)
Primary source: this paper (minderer2022-owlvit)
Page criterion: met as a model page. It is a distinct architecture and training recipe (encoder-only per-token detection heads, text-embedding classifier, image-conditioned querying), with a substantive technical contribution not described on any existing page. Implementations: the paper links "github.com/google-research/scenic/tree/main/scenic/projects/owl_vit" (§1 footnote); licence, commit and weights licence are NOT verified by this note and must be established by `deep-model-page`.
Bullets (model-page sections):
- Motivation: detectors limited to "a small, fixed set of semantic categories" because localized labels are costly (§1); image-text pre-training offers abundant data.
- Architecture: ViT encoder with token pooling and final projection removed; per-token linear projection to class embedding and a "small MLP" box head (depth not stated anywhere in the paper, main text or appendix; the appendix refers remaining details to the released code); text-query embeddings as classifier weights; default box centred on token's patch; no decoder, no fusion (§3.1, §4.1, Fig. 1). Max detections = token count (§3.1). Detection heads <= 1.1% of parameters (§3.2).
- Training: LiT-style or CLIP pre-training, then end-to-end fine-tuning with DETR bipartite matching, focal sigmoid loss (alpha 0.3, gamma 2.0), per-image positive/negative/pseudo-negative queries, text LR 100x smaller, mosaics, prompt ensembling, instance merging (§3.2, §4.6, A1.3, A1.5, A1.6, A1.9).
- Image-conditioned querying: query embedding selection by A1.7 formula; averaging embeddings for k-shot (§4.4).
- Assessment: results in the table above; scaling findings (§4.5: necessary-not-sufficient, ViT scales better than hybrids at large size, ResNets poor); limitations from "Failure regime".
- Relations (proposals only; require orchestrator/user confirmation): `{ type: feeds_into, target: owl-vit, confidence: medium }` on detr, clip, vit pages (forward edges live on the earlier page per CLAUDE.md); no edge to faster-rcnn.
- Sources: primary minderer2022-owlvit; references carion2020-detr, dosovitskiy2020-vit, radford2021-clip.

## UPDATE: clip
Section: Assessment / Where it appears (supplementary)
- Add one bullet: the publicly released CLIP ViT-L/14 backbone fine-tuned as OWL-ViT reaches 31.2 AP_rare on LVIS (Table 1 row 16); the CLIP class token is multiplied into the feature-map tokens followed by layer norm (A1.3).

## UPDATE: detr
Section: Assessment (supplementary)
- One bullet: a decoder-free adaptation using the bipartite matching loss with focal sigmoid cross-entropy for federated, non-disjoint label spaces and one predicted box per encoder token (§3.1, §3.2).

## UPDATE: vit
No page change required beyond an optional relation; the paper's claim is use of a standard ViT with pooling removed (§3.1).

# Provenance

All locators refer to the arXiv 2205.06230 text as cached (a revision later than v1: PDF built 2022-07-21, 28 pp. with appendix; the version number is not printed in the cache) (`docs/papers/.cache/minderer2022-owlvit.txt` / `.pdf`).

- Architecture, queries, no fusion, one-shot transfer: §3.1 (Model).
- Pre-training and fine-tuning loss, federated labels, pseudo-negatives: §3.2.
- Model dims, 3.6B pairs, location bias, input sizes, batch 256 / 140k steps: §4.1.
- Datasets, OI:VG 70:30, O365:VG 80:20, deduplication: §4.2, A1.2, Tables A1-A2.
- LVIS and COCO/O365 results: §4.3, Table 1, Table A4.
- One-shot results and protocol: §4.4, Table 2, A1.7 (formula f(z_i) and IoU > 0.65, ~10% fallback).
- Scaling and architecture analysis: §4.5, Figs. 3-4 (r = 0.73 and r = 0.98 in Fig. 3 caption).
- Recipe and ablations: §4.6, Table 3, A1.9, Table A5; hyperparameters A1.3, Table A3; random negatives A1.5 (>= 50 negatives); mosaics A1.6 and A1.9 (probability formula).
- Contributions: §1. Related-work quotes: §2.
