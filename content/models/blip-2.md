---
title: "BLIP-2"
date: 2026-12-13
summary: "Vision-language pre-training that keeps both a pre-trained image encoder and a large language model frozen and trains only a 188M-parameter Querying Transformer between them in two stages — 65.0 zero-shot VQAv2 test-dev with a FlanT5-XXL backbone, and instructed zero-shot image-to-text generation."
tags: ["deep-learning"]
domain: representation-learning
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "Q-Former 188M; trainable 108M, total 12.1B (ViT-g FlanT5-XXL, zero-shot setting, Table 2)"
prerequisites: [vision-language-models, transformer, attention-mechanism, vit, clip]
failureModes: []
relations:
  - type: compared_with
    target: llava
    confidence: low
    caution: "Compared only on LLaVA's 24-image In-the-Wild benchmark (GPT-4 judge) and two qualitative examples; BLIP-2 lacks visual instruction tuning; Q-Former vs linear connector."
sources:
  primary: li2023-blip2
  references:
    - li2022-blip
    - radford2021-clip
    - alayrac2022-flamingo
    - liu2023-llava
  notes: |
    Q-Former: 32 queries x 768, 188M parameters, BERT-base init,
    cross-attention every other block (Sec. 3.1). Stage 1: ITC/ITG/ITM with
    three query-text self-attention masks (Sec. 3.2, Fig. 2). Stage 2: FC
    projection, soft visual prompts, LM loss (OPT) / prefix LM loss (FlanT5)
    (Sec. 3.3, Fig. 3). Pre-training recipe (Sec. 3.4). Zero-shot VQA
    Table 2; captioning Table 3; fine-tuned VQA Table 4; retrieval Table 5;
    ITG ablation Table 6; limitations Sec. 5.
implementations:
  - role: official
    repo: https://github.com/salesforce/LAVIS
    commit: 05cb670f47296522e24e7727e366b4a997d28582
    framework: pytorch
    license: BSD-3-Clause
---

# Motivation

BLIP-2 takes an image and text and produces generated text (captioning, visual question answering, instructed zero-shot image-to-text generation) or image-text similarity (retrieval). It reuses two off-the-shelf unimodal models and keeps both frozen: a pre-trained image encoder and a large language model (LLM). Only a small connecting module, the Querying Transformer (Q-Former), is trained during pre-training. The distinguishing element, relative to Frozen- and [Flamingo](/atlas/flamingo)-style approaches that rely on a generation loss, is a stage-wise recipe: a representation-learning stage forces the Q-Former to extract text-relevant visual features before a generative stage connects it to the LLM. The paper argues that a generation-only loss is insufficient to bridge the modality gap (§1).

# Architecture

**Family & shape.** Hybrid: a frozen image encoder, a trainable Q-Former, and a frozen LLM. Pre-training images are 224×224. Two frozen vision transformers are explored: ViT-L/14 from CLIP and ViT-g/14 from EVA-CLIP, with the last ViT layer removed and the second-last layer's output features used (§3.4). Frozen LLMs are decoder-only OPT and encoder-decoder FlanT5 (§3.3).

**Blocks.** The Q-Former holds 32 learnable query embeddings of dimension 768 that self-attend to each other and cross-attend to the frozen image features; cross-attention is inserted every other transformer block. A text transformer shares the same self-attention layers and acts as text encoder or decoder. It is initialised from BERT-base weights, with randomly initialised cross-attention, and has 188M parameters (§3.1). The output query representation $Z$ is $32 \times 768$, much smaller than the frozen image features (for example $257 \times 1024$ for ViT-L/14), so it acts as an information bottleneck. The Q-Former extracts a fixed number of output features independent of input image resolution (§3.1).

*Stage 1, representation learning (§3.2, Fig. 2).* The Q-Former is attached to the frozen image encoder and trained with three objectives that share one input format and one parameter set. They differ in the query-text self-attention mask.

:::definition[Stage-1 objectives]
Image-text contrastive learning (ITC) uses a unimodal mask; the image-text similarity is the maximum over the per-query similarities with the text [CLS] embedding, and negatives are in-batch rather than drawn from [BLIP](/atlas/blip)'s momentum queue. Image-grounded text generation (ITG) uses a multimodal causal mask: queries cannot see the text, text tokens see all queries and the previous text, and a [DEC] token replaces [CLS]. Image-text matching (ITM) uses a bidirectional mask; per-query two-class logits are averaged, with hard negative mining.

$$
s(I, T) = \max_{i \in \{1,\dots,32\}} \operatorname{sim}(z_i, t_{\text{[CLS]}})
$$
:::

*Stage 2, generative learning (§3.3, Fig. 3).* A fully-connected layer projects $Z$ to the LLM's text-embedding dimension, and the projected queries are prepended to the LLM input as soft visual prompts. Decoder LLMs (OPT) are trained with the language modeling loss. Encoder-decoder LLMs (FlanT5) use a prefix language modeling loss: the prefix text goes to the encoder together with the visual tokens, and the suffix is the decoder target. The paper's argument is that stage 1 makes the queries extract text-relevant visual features, leaving the frozen LLM less alignment to learn.

**Training (§3.4).** Pre-training data are 129M images: COCO, Visual Genome, CC3M, CC12M, SBU, and 115M images from LAION400M. CapFilt improves caption quality: 10 synthetic captions per image are generated with BLIP-large, ranked with CLIP ViT-L/14 together with the web caption, and the top two are kept. Stage 1 runs 250k steps and stage 2 runs 80k steps, with batch sizes 2320 (ViT-L) / 1680 (ViT-g) in stage 1 and 1920 (OPT) / 1520 (FlanT5) in stage 2. The optimiser is AdamW with $\beta_1 = 0.9$, $\beta_2 = 0.98$, weight decay 0.05, peak learning rate $10^{-4}$, 2k warmup steps, and a minimum learning rate of $5\times10^{-5}$ in the second stage. Frozen ViT and LLM parameters are converted to FP16 (BFloat16 for FlanT5) with no performance degradation relative to 32-bit models. The largest model trains in under 6 days (stage 1) plus under 3 days (stage 2) on 16 A100 (40G) GPUs. Zero-shot VQA uses beam search of width 5 and length penalty $-1$, which encourages shorter answers; prompts are "Question: {} Answer:" (OPT) and "Question: {} Short answer:" (FlanT5) (§4.1).

**Complexity.** Q-Former 188M parameters (Table 1). Trainable-parameter counts are table-specific because the settings differ. In the zero-shot setting (Table 2), ViT-g FlanT5-XXL has 108M trainable and 12.1B total parameters, against 10.2B trainable and 80B total for Flamingo80B. In fine-tuning, the image encoder is also updated while the LLM stays frozen; retrieval fine-tunes the first-stage model without an LLM (§4.2–4.4): the ViT-g rows list 1.1B trainable parameters in Table 3 and 1.2B in Tables 4 and 5.

# Implementations

The paper points to the LAVIS library (`projects/blip2`) as its release. The repository is archived.

# Assessment

**Novelty.**

- A two-stage strategy for a lightweight Q-Former bridging a frozen image encoder and a frozen LLM: a representation learning stage followed by a generative learning stage (§1).
- Reuses the pre-training data and CapFilt of BLIP, and replaces BLIP's momentum queue with in-batch negatives in the contrastive objective (§3.2, §3.4).
- Powered by the frozen LLM, whose capability to follow text prompts is preserved, the model follows natural-language instructions for zero-shot image-to-text generation (visual knowledge reasoning, visual conversation; §1, Fig. 4).
- The method is generic: stronger frozen image encoders and larger or better LLMs improve results (§4.1, Table 2).

**Strengths.**

- Zero-shot VQAv2 test-dev: 65.0 (val 65.2) for ViT-g FlanT5-XXL against 56.3 for Flamingo80B (Table 2); the paper reports 8.7% over Flamingo with 54x fewer trainable parameters (§1), a ratio that matches Flamingo's 10.2B against BLIP-2's 188M in Table 1.
- Zero-shot GQA test-dev 44.7 (ViT-g FlanT5-XXL, Table 2).
- NoCaps val overall CIDEr in zero-shot transfer after COCO caption fine-tuning, ViT-g OPT2.7B / OPT6.7B / FlanT5-XL: 119.7 / 121.0 / 121.6; COCO Karpathy test CIDEr 145.8 / 145.2 / 144.5 (Table 3).
- Fine-tuned VQAv2 test-dev for ViT-g OPT6.7B (open-ended) 82.30, against 84.03 for BEiT-3 (closed-ended; Table 4).
- Retrieval (Table 5, ViT-g): COCO fine-tuned I→T R@1 85.4, T→I R@1 68.3. Flickr30K zero-shot transfer after COCO fine-tuning: I→T R@1 97.6, T→I R@1 89.7. Retrieval uses stage 1 plus the image encoder, with $k = 128$ candidates re-ranked by ITM (§4.4, Table 9).
- ITG ablation on COCO (Table 6): ITC+ITM gives 84.5 / 67.2 (I→T / T→I R@1) and ITC+ITM+ITG gives 85.4 / 68.3.
- Without stage 1, the Q-Former fails to bridge the modality gap and OPT shows catastrophic forgetting, with performance degrading as training proceeds (§4.1, Fig. 5).

**Limitations.**

- No in-context learning gain: providing the LLM with in-context VQA examples does not improve VQA performance. The paper attributes this to pre-training data with a single image-text pair per sample (§5).
- On zero-shot OK-VQA, BLIP-2 ViT-g FlanT5-XXL scores 45.9 against 50.6 for Flamingo80B (Table 2); the paper hypothesises that Flamingo's 70B Chinchilla LLM holds more knowledge than the 11B FlanT5-XXL (§4.1).
- For the choice between this model and Flamingo, see [When to choose Flamingo over BLIP-2](/atlas/flamingo#when-to-choose-flamingo-over-blip-2).
- Unsatisfactory generations arise from inaccurate LLM knowledge, activation of an incorrect reasoning path, or lack of up-to-date information; the model also inherits LLM risks of offensive language, social bias and leaked private information (§5, Fig. 6).

## When to choose BLIP-2 over LLaVA

Choose BLIP-2 when you need published numbers on standard image-to-text benchmarks (this page's inference from what each paper reports; neither paper compares the two on them) or a small trainable-parameter count. It is not the cheaper model to train: BLIP-2's largest model pre-trains in up to about 9 days on 16 A100s (BLIP-2 paper, §3.4), LLaVA in about 14 hours on 8 A100s (LLaVA paper, App. C). BLIP-2 keeps both the image encoder and the LLM frozen in its two pre-training stages and trains only the 188M-parameter Q-Former, whose output is 32 query vectors (BLIP-2 paper, §3.1–3.3); its task fine-tuning also updates the image encoder, while the LLM stays frozen (§4.2–4.4); LLaVA keeps the image encoder frozen but fine-tunes the LLM in its second stage, behind a linear projection of grid features (LLaVA paper, §4.1–4.2; the paper does not state a token count). BLIP-2 reports zero-shot VQA, captioning and retrieval (Tables 2, 3 and 5); the LLaVA paper reports none of these (its quantitative results are LLaVA-Bench and fine-tuned ScienceQA, §5.2) and refers to its follow-up, Improved Baselines with Visual Instruction Tuning, for more academic-benchmark results (§6).

LLaVA leads on instruction following. On LLaVA-Bench (In-the-Wild), 24 images and 60 questions scored relative to a text-only GPT-4 reference by a GPT-4 judge, LLaVA scores 67.3 against 38.1 for BLIP-2 (LLaVA paper, Table 5, mean of three runs). The benchmark is LLaVA's own, and the paper never names the BLIP-2 variant it used; it says only that it queried BLIP-2 model checkpoints for its qualitative examples (§5.1). The LLaVA paper also compares the two on two qualitative examples (its Tables 3 and 9), and says models such as BLIP-2 are not explicitly tuned with visual instruction data. BLIP-2 has no visual instruction tuning, and its own paper lists the absence of an in-context-learning gain among its limits (§5).

On code, the LAVIS repository is BSD-3-Clause and the LLaVA repository is Apache-2.0; per the LLaVA repository, its datasets and checkpoints keep their original licences.

# References

1. Li, J., Li, D., Savarese, S., & Hoi, S. C. H. *BLIP-2: Bootstrapping Language-Image Pre-training with Frozen Image Encoders and Large Language Models.* ICML, 2023. [arXiv 2301.12597](https://arxiv.org/abs/2301.12597)
2. Li, J., Li, D., Xiong, C., & Hoi, S. *BLIP: Bootstrapping Language-Image Pre-training for Unified Vision-Language Understanding and Generation.* ICML, 2022. [arXiv 2201.12086](https://arxiv.org/abs/2201.12086)
3. Radford, A. et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arXiv 2103.00020](https://arxiv.org/abs/2103.00020)
4. Alayrac, J.-B. et al. *Flamingo: A Visual Language Model for Few-Shot Learning.* NeurIPS, 2022. [arXiv 2204.14198](https://arxiv.org/abs/2204.14198)
5. Liu, H., Li, C., Wu, Q., & Lee, Y. J. *Visual Instruction Tuning.* NeurIPS, 2023. [arXiv 2304.08485](https://arxiv.org/abs/2304.08485)
