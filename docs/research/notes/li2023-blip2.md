---
paper_id: li2023-blip2
title: "BLIP-2: Bootstrapping Language-Image Pre-training with Frozen Image Encoders and Large Language Models"
authors: ["J. Li", "D. Li", "S. Savarese", "S. C. H. Hoi"]
year: 2023
url: https://proceedings.mlr.press/v202/li23q/li23q.pdf
created: 2026-12-13
relevant_atlas_pages: [clip, vit, transformer, attention-mechanism]
---

# Setting

Vision-language pre-training (VLP) that reuses two off-the-shelf unimodal models, both kept frozen:
an image encoder and a large language model (LLM). Inputs: an image (pre-training at 224x224, §3.4) and text.
Outputs depend on the task: generated text (captioning, VQA, instructed zero-shot image-to-text generation) or
image-text similarity (retrieval). Only a small connecting module, the Querying Transformer (Q-Former), is
trained in pre-training (§1, §3). Pre-training data: 129M images (COCO, Visual Genome, CC3M, CC12M, SBU, and
115M images from LAION400M), with CapFilt synthetic captions (§3.4).

# Core idea

A Q-Former sits between a frozen image encoder and a frozen LLM (§3.1, Fig. 1). It holds a set of learnable query
embeddings (32 queries of dimension 768) that self-attend to each other and cross-attend to the frozen image features
(cross-attention inserted every other transformer block); a text transformer shares the same self-attention
layers and can act as a text encoder or decoder (§3.1, Fig. 2). The output query representation Z (32x768) is much
smaller than the frozen image features (e.g. 257x1024 for ViT-L/14), which makes it an information bottleneck (§3.1).

Training is two-stage. Stage 1 (§3.2): Q-Former is attached to the frozen image encoder and trained with three
objectives sharing one input format and one parameter set, each with a different query-text self-attention mask
(Fig. 2): image-text contrastive (ITC; unimodal mask; similarity is the maximum over the per-query similarities with
the [CLS] text embedding; in-batch negatives instead of BLIP's momentum queue), image-grounded text generation (ITG;
multimodal causal mask; queries cannot see text, text tokens see all queries and previous text; [DEC] replaces
[CLS]), and image-text matching (ITM; bidirectional mask; per-query two-class logits averaged; hard negative
mining). Stage 2 (§3.3, Fig. 3): a fully-connected layer projects Z to the LLM's text-embedding dimension and the
projected queries are prepended to the LLM input as soft visual prompts. Decoder LLMs (OPT) use the language
modeling loss; encoder-decoder LLMs (FlanT5) use a prefix language modeling loss, with the prefix text given to the
encoder together with the visual tokens and the suffix as the decoder target. The paper's argument is that stage 1
makes the queries extract text-relevant visual features so the frozen LLM has less alignment to learn (§3.3).

# Claimed contributions

- C1: a two-stage pre-training strategy for a lightweight Q-Former, a representation learning stage and a generative
  learning stage, bridging a frozen image encoder and a frozen LLM (§1, first bullet).
- C2: state-of-the-art results on VQA, image captioning and image-text retrieval (§1, first bullet).
- C3: because the LLMs are frozen, zero-shot image-to-text generation that follows natural-language instructions
  (capabilities listed: visual knowledge reasoning, visual conversation; §1, second bullet; Fig. 4).
- C4: compute efficiency: outperforms Flamingo by 8.7% on zero-shot VQAv2 with 54x fewer trainable parameters (§1, third bullet; Abstract; single-line quote in §4.1: "8.7% on VQAv2, despite having 54x fewer trainable parame-").
- C5: a generic method that it can harvest more advanced unimodal models (§1, third bullet; supported by Table 2
  observation in §4.1).

# Assumptions

1. Hard: a pre-trained image encoder and an LLM are available; both stay frozen in pre-training (§1, §3.4). Pre-training
   uses ViT-L/14 from CLIP or ViT-g/14 from EVA-CLIP, with the last ViT layer removed and the second-last layer's
   output features used (§3.4).
2. Hard: the image-text pre-training data has one image-text pair per sample; the paper attributes the lack of
   in-context learning to this (§5).
3. Soft: Q-Former is initialized from BERT-base weights; cross-attention layers are randomly initialized (§3.1).
4. Soft: image-text-pair quality is improved by CapFilt (10 synthetic captions per image from BLIP-large, ranked with
   CLIP ViT-L/14 together with the web caption, top two kept; §3.4).

# Failure regime

- No in-context learning gain: "do not observe an improved VQA performance when pro-" (viding the LLM with in-context VQA examples; §5, Limitation).
- Unsatisfactory generations from inaccurate LLM knowledge, activating an incorrect reasoning path, or lacking up-to-date information (§5; Fig. 6 shows these three cases).
- Inherits LLM risks: offensive language, social bias, leaking private information (§5).
- Without stage 1, the Q-Former "fails the bridge the modality gap" and OPT shows catastrophic forgetting, with
  performance degrading as training proceeds (§4.1, Fig. 5).
- OK-VQA: BLIP-2 "comes secondary to Flamingo80B"; the paper hypothesises the cause is Flamingo's 70B Chinchilla LLM
  holding more knowledge than the 11B FlanT5-XXL (§4.1, Table 2).

# Numerical sensitivity

- Frozen ViT and LLM parameters converted to FP16 in pre-training, BFloat16 for FlanT5; no performance degradation
  compared to 32-bit models (§3.4).
- Image resolution: 224x224 in pre-training (§3.4); 364 for COCO captioning and retrieval fine-tuning (Tables 7, 9);
  490 for VQA fine-tuning (Table 8). The Q-Former extracts a fixed number of output features independent of input image resolution (§3.1); resolution handling beyond this is not discussed.
- Generation: beam search width 5, length-penalty -1 for zero-shot VQA, which encourages shorter answers (§4.1).
- Prompts: OPT "Question: {} Answer:", FlanT5 "Question: {} Short answer:" (§4.1).

# Applicability

- Use when: a frozen vision encoder and a frozen LLM must be combined cheaply; zero-shot VQA, captioning and
  instructed image-to-text generation; image-text retrieval using only stage 1 plus the image encoder (§4.4).
- Don't use when: few-shot in-context learning from interleaved image-text examples is required (§5); knowledge-heavy
  QA where LLM size dominates (OK-VQA, Table 2).
- Compared against: Flamingo, Frozen, BLIP, SimVLM, BEiT-3, OFA, CoCa (Tables 1-5), CLIP/ALIGN/FILIP/Florence
  (Table 5).

Key results (copied from tables):

| Result | Value | Location |
|---|---|---|
| Q-Former parameters | 188M | §3.1; Table 1 |
| Zero-shot VQAv2 test-dev, BLIP-2 ViT-g FlanT5-XXL | 65.0 (val 65.2); trainable 108M, total 12.1B | Table 2 |
| Zero-shot VQAv2 test-dev, Flamingo80B | 56.3; trainable 10.2B, total 80B | Table 2 |
| Zero-shot OK-VQA test, BLIP-2 ViT-g FlanT5-XXL vs Flamingo80B | 45.9 vs 50.6 | Table 2 |
| Zero-shot GQA test-dev, BLIP-2 ViT-g FlanT5-XXL | 44.7 | Table 2 |
| NoCaps val overall CIDEr (zero-shot transfer), ViT-g OPT2.7B / OPT6.7B / FlanT5-XL | 119.7 / 121.0 / 121.6 | Table 3 |
| COCO Karpathy test CIDEr, ViT-g OPT2.7B / OPT6.7B / FlanT5-XL | 145.8 / 145.2 / 144.5 | Table 3 |
| Flickr30K zero-shot transfer after COCO fine-tuning, I->T R@1 / T->I R@1, BLIP-2 ViT-g | 97.6 / 89.7 | Table 5 |
| COCO fine-tuned I->T R@1 / T->I R@1, BLIP-2 ViT-g | 85.4 / 68.3 | Table 5 |
| ITG ablation, COCO I->T R@1 / T->I R@1: ITC+ITM vs ITC+ITM+ITG | 84.5 / 67.2 vs 85.4 / 68.3 | Table 6 |
| Fine-tuned VQAv2 test-dev, BLIP-2 ViT-g OPT6.7B (open-ended) | 82.30 (BEiT-3, closed-ended: 84.03) | Table 4 |

Reported trainable-parameter counts differ by table: 188M in Table 1, 103M-108M in Table 2 (zero-shot), 1.1B in
Table 3, 1.2B in Table 4, and 474M (ViT-L) / 1.2B (ViT-g) in Table 5 (fine-tuning, where the image encoder is also updated, §4.2-4.4). The "54x" claim
matches 10.2B / 188M (note's inference); against the 108M of the best Table 2 model the ratio would be about 94x. Flamingo is listed with 10.2B trainable parameters in Tables 1-2 but 10.6B in Tables 3-4.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| li2022-blip | "Inspired by BLIP (Li et al., 2022)," (§3.2); same pre-training dataset and CapFilt as BLIP (§3.4); in-batch negatives used instead of BLIP's momentum queue (§3.2) | extended_by (li2022-blip -> blip-2) once both pages exist; caution: BLIP-2 reuses BLIP's objectives, data and CapFilt but replaces end-to-end training with frozen encoders plus a Q-Former. | medium | Intellectual lineage on the same task family; both are papers without Atlas pages. Chronology OK. Decide at page time if both pages get authored. |
| alayrac2022-flamingo | "attention layers into the LLM to inject visual features" (§2.2, describing Flamingo); BLIP-2 positioned as leveraging both frozen image encoders and frozen LLMs at lower computation cost (§2.2, paraphrase); Q-Former without stage 1 is similar to the "Perceiver Resampler in Flamingo." (§4.1) | none (no page; compared_with only if both pages exist; Rule A not applicable, no supersession claimed) | medium | Peer comparison on zero-shot VQA (Table 2). Paper-promotional framing; confirm against Flamingo note. |
| radford2021-clip / clip | "vision transformer models: (1) ViT-L/14 from CLIP" (§3.4); CLIP ViT-L/14 used as a frozen image encoder and to rank captions (§3.4) | feeds_into (clip -> BLIP-2 page) only if BLIP-2 page is authored; chronology OK (2021 <= 2023) | medium | CLIP's ViT is a named internal component (frozen encoder option), but the paper positions its own method relative to CLIP-style dual encoders only in a list of architectures (§2.1). Medium-to-low; no edge on existing pages.Caution: BLIP-2 plugs a frozen CLIP ViT-L/14 into a swappable encoder slot; its best models use EVA-CLIP ViT-g/14. |
| dosovitskiy2020-vit / vit | two frozen ViTs explored: ViT-L/14 from CLIP and ViT-g/14 from EVA-CLIP (§3.4, paraphrase) | none (data-flow/component use, not a build-on of the ViT paper) | low | ViT-L/14 and ViT-g/14 are CLIP and EVA-CLIP checkpoints, not the original ViT; no edge. |
| frozen LLM VLMs (Frozen, Tsimpoukelli 2021) | "Frozen (Tsimpoukelli et al., 2021) finetunes an image en-" Frozen finetunes an image encoder whose outputs are used directly as soft prompts for the LLM (§2.2, paraphrase) | none (paper id not registered) | low | Named prose only. |

# Connections

- Builds on: [li2022-blip, radford2021-clip]
- Enables: []
- Refutes / supersedes: [] (the paper claims image-to-text generation loss alone "is insufficient to bridge the modality gap", §1, about Frozen/Flamingo-style approaches; no supersession claim)

# Atlas update plan

## NEW: blip-2
Type: model
Category: vision-language (domain tag to match existing taxonomy; check `domain` enum at drafting time)
Primary source: this paper
Page criterion: a distinct architecture (Q-Former plus two-stage frozen-model bootstrapping) with its own training recipe and numbers; sibling notes (li2022-blip, alayrac2022-flamingo) are being written, so cross-reference by paper id until those pages exist.
- Motivation: end-to-end VLP cost; frozen image encoder and frozen LLM; modality gap not closed by generation loss alone (§1).
- Architecture: Q-Former, 32 queries x 768, 188M parameters, BERT-base init, cross-attention every other block; stage 1 objectives (ITC, ITG, ITM) with masks (Fig. 2); stage 2 FC projection and soft prompts, OPT vs FlanT5 (Fig. 3).
- Training: 129M images, CapFilt, 250k + 80k steps, AdamW, peak LR 1e-4, 224x224, less than 6 days + less than 3 days on 16 A100 (40G) for the largest model (§3.4).
- Assessment: Tables 1-6; limitation §5; note the inconsistent trainable-parameter bookkeeping across tables.
- Implementations: `https://github.com/salesforce/LAVIS/tree/main/projects/blip2` is the paper's link; license must be verified before use (not checked here).

## UPDATE: clip
Section: Remarks / relations
- CLIP ViT-L/14 is one of the two frozen image encoders used by BLIP-2 and CLIP similarity ranks synthetic captions (§3.4). Only add if the BLIP-2 page is authored; no relation edge on `clip` itself (reverse edges are derived).

## UPDATE: vit, transformer, attention-mechanism
No update warranted: BLIP-2 uses ViTs as black-box frozen encoders; Q-Former is a standard BERT-initialized transformer with added cross-attention (§3.1).

# Provenance

- Architecture, 32 queries, 768 dim, 188M parameters, Z (32x768) vs 257x1024, BERT-base init: §3.1 (p.3).
- ITC / ITG / ITM definitions, masks, in-batch negatives, [DEC] token, hard negative mining: §3.2 and Fig. 2 (p.3).
- Stage 2, FC projection, soft visual prompts, OPT/FlanT5 losses: §3.3 and Fig. 3 (p.4).
- Pre-training data, CapFilt, encoders (CLIP ViT-L/14, EVA-CLIP ViT-g/14), 250k/80k steps, batch sizes 2320/1680 (stage 1, ViT-L/ViT-g) and 1920/1520 (stage 2, OPT/FlanT5), AdamW betas (0.9, 0.98; the text prints beta_1 twice, so 0.98 is presumably beta_2, note's inference), weight decay 0.05, peak LR 1e-4, 2k warmup, min LR 5e-5 (second stage), FP16/BFloat16, 16 A100(40G), <6 and <3 days: §3.4 (p.4).
- Zero-shot VQA, prompts, beam 5, length-penalty -1, Table 2, 8.7% and 54x claims, OK-VQA hypothesis, stronger encoder/LLM observation: §4.1 (p.6) and Table 2.
- Effect of stage 1: §4.1 and Fig. 5 (p.7).
- Captioning: §4.2, Table 3, hyperparameters Table 7 (appendix).
- VQA fine-tuning (question-conditioned Q-Former, Fig. 7): §4.3, Table 4, Table 8.
- Retrieval: §4.4, Table 5, Table 6, k = 128 candidates then ITM re-ranking, Table 9.
- Limitations: §5 (p.8). Table 1: overview (p.6).
- Cache: figures and tables read from the pdftotext layout of `docs/papers/.cache/li2023-blip2.txt` (two-column interleaving; table rows were unambiguous). Not re-read from the PDF page images.
