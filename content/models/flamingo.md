---
title: "Flamingo"
date: 2026-12-13
summary: "Few-shot visual language model that bridges a frozen contrastive vision encoder and a frozen Chinchilla language model with a Perceiver Resampler and gated cross-attention layers; interleaved image/video and text in, free-form text out, adapted to new tasks by prompting alone — Flamingo-80B beats the fine-tuned state of the art on six of 16 benchmarks with 32 examples."
tags: ["deep-learning"]
domain: representation-learning
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "3.2B / 9.3B / 80B total (3B / 9B / 80B models)"
prerequisites: [vision-language-models, transformer, attention-mechanism, self-supervised-learning, clip]
failureModes: []
noPublicImpl: true
relations:
  - type: compared_with
    target: blip-2
    confidence: medium
    caution: "BLIP-2 beats Flamingo80B on zero-shot VQAv2 (65.0 vs 56.3) with 108M vs 10.2B trainable parameters, but trails it on zero-shot OK-VQA and shows no gain from in-context examples."
sources:
  primary: alayrac2022-flamingo
  references:
    - radford2021-clip
    - li2022-blip
    - li2023-blip2
  notes: |
    Eq. 1 (Sec. 2): p(y|x) = prod_l p(y_l | y_<l, x_<=l); Eq. 2 (Sec. 2.4):
    weighted sum of per-dataset expected negative log-likelihoods; gating
    y = y + tanh(alpha) * f(y) (Fig. 4 pseudo-code, Sec. 2.2). phi in
    App. A.1.3. Architecture: Table 4 (layers, widths, heads), Table 5
    (parameter counts; the page uses Table 5 for the added-layer sizes).
    Results: Table 1 (few-shot), Table 2 / Table 8 (fine-tuned), Table 3 and
    Table 10 (ablations), Table 7 (ImageNet / Kinetics700), Table 9
    (contrastive encoder retrieval). Training: App. B.1.2; data: Sec. 2.4,
    App. A.3. Limitations: Sec. 5, App. D.1. noPublicImpl: the paper states
    no code or weights release; no repository was found under the authors'
    organisation by direct lookup (google-deepmind/flamingo: 404).
---

# Motivation

Flamingo takes a sequence of text tokens interleaved with images and/or videos and produces free-form text, generated autoregressively. It is adapted to a new task, captioning, visual question answering, visual dialogue or classification, by a prompt of a few (image, text) or (video, text) support pairs followed by the query, with no gradient update (abstract; §1, §2.5). It differs from contrastive dual-encoder models such as [CLIP](/atlas/clip), which the paper describes as lacking the ability to generate language (§1), and it keeps both a pretrained vision encoder and a pretrained text-only language model frozen, training only the layers that connect them (§2).

# Architecture

**Family & shape.** Hybrid: a frozen convolutional vision encoder and a frozen decoder-only Transformer language model (Chinchilla, 1.4B / 7B / 70B), joined by a trainable Perceiver Resampler and trainable gated cross-attention layers inserted between the language-model blocks (§2, Fig. 3). Three sizes are trained: Flamingo-3B, -9B and -80B (Table 5). Images are resized to $320 \times 320$ preserving aspect ratio, padding with the mean value; video frames are encoded independently, with learned temporal embeddings added per frame; training uses 8-frame clips at 1 FPS and inference 30 frames at 3 FPS, by linearly interpolating the temporal embeddings (§2.1; App. B.1.2).

**Blocks.**

1. *Vision encoder.* A Normalizer-Free ResNet (NFNet-F6, 435M parameters) that the authors pretrain themselves with the two-term contrastive loss of CLIP on image-text pairs (ALIGN and LTIP) and then freeze (§2.1; App. B.1.3). It is not a CLIP checkpoint: the main models use no CLIP weights, and a CLIP ViT-L/14 encoder appears only in the ablations (Table 3 (vii)). Its final-stage 2D feature grid is flattened to a 1D sequence.
2. *Perceiver Resampler.* Maps a variable number of visual features to a fixed 64 visual tokens with a small Transformer (6 layers, width 1536, 16 heads, Squared ReLU) whose learned latent queries cross-attend to the features. Keys and values are the concatenation of the visual features with the latents themselves (§2.1; Fig. 5; App. A.1.1, Table 4). The paper describes it as similar to Perceiver and DETR in learning a predefined number of latent queries, and notes that, unlike in those models, the keys and values include the latents (§2.1; App. A.1.1).
3. *GATED XATTN-DENSE.* A gated cross-attention layer (queries from the text stream, keys and values from the visual tokens) followed by a gated feed-forward layer, inserted before the frozen language-model blocks; the gate is $\tanh(\alpha)$ with $\alpha$ a learned scalar per layer initialised to 0, so the model equals the original language model at initialisation and training is stable (§2.2; §3.3). The paper credits the tanh-gating mechanism to the LSTM and the zero initialisation to ReZero.
4. *Image-causal masking.* At each text token, cross-attention is masked so that it sees only the visual tokens of the single image that most recently preceded it; dependence on earlier images persists through the language model's self-attention (§2.3; App. A.1.3; Fig. 7). This allows up to 32 in-context shots at test time after training on sequences of up to 5 images (§2.3; App. B.3.1).

```python
# one gated block followed by a frozen LM block (Fig. 4 pseudo-code); every LM block in -3B, every 4th / 7th in -9B / -80B
y = y + tanh(alpha_xattn) * attention(q=y, kv=x)   # x: 64 visual tokens per image
y = y + tanh(alpha_dense) * ffw(y)
y = y + frozen_self_attention(y)
y = y + frozen_ffw(y)
```

| Model | Frozen LM | Gated blocks | Added-layer parameters (Table 5) | Total |
|---|---|---|---|---|
| Flamingo-3B | 1.4B, 24 layers | 24 (every block) | 1.2B | 3.2B |
| Flamingo-9B | 7.1B, 40 layers | 10 (every 4th) | 1.6B | 9.3B |
| Flamingo-80B | 70B, 80 layers | 12 (every 7th) | 10B | 80B |

The Resampler adds 194M parameters (Table 5). The 80B model is sharded 16-way (App. B.1.2).

**Training.** Text likelihood given interleaved visual input factorises as

$$
p(y \mid x) = \prod_{l=1}^{L} p\left(y_l \mid y_{<l},\, x_{\le l}\right)
$$

where $x_{\le l}$ is the set of images and videos preceding token $y_l$ (Eq. 1; §2). Training minimises a weighted sum over datasets $m$ (Eq. 2; §2.4):

$$
\sum_{m=1}^{M} \lambda_m \, \mathbb{E}_{(x,y)\sim\mathcal{D}_m}\left[-\sum_{l=1}^{L}\log p\left(y_l \mid y_{<l},\, x_{\le l}\right)\right]
$$

The mixture is M3W (about 43M scraped web pages with interleaved text and images, sequences of 256 tokens with up to 5 images), ALIGN (1.8B image-alt-text pairs), LTIP (312M image-text pairs) and VTP (27M short videos with text), weighted $\lambda_m$ = 1.0 / 0.2 / 0.2 / 0.03 (§2.4; App. B.1.2). Gradients are accumulated over all datasets in one update. Optimisation is AdamW with global-norm clipping 1, learning rate warmed up to $10^{-4}$ over 5000 steps then constant, 500k steps; the 80B model used 1536 TPUv4 chips for 15 days (App. B.1.2). Few-shot prompts use "Output: {output}" for non-QA tasks and "Question: {question} Answer: {answer}" for QA and dialogue; HatefulMemes and RareAct use their own prompts (App. B.1.5). Open-ended tasks decode with beam size 3; close-ended tasks rank candidate answers by log-likelihood (App. A.2). Headline result: Flamingo-80B with 32 shots scores 67.6 on VQAv2 and 113.8 on COCO captioning (Table 1).

**Complexity.** 3.2B, 9.3B and 80B total parameters (Table 5). The paper reports no FLOPs figure.

# Implementations

The paper states no release of code or weights, and no public implementation is listed here.

# Assessment

**Novelty.**

- Bridges a frozen vision-only encoder and a frozen language-only model with a Perceiver Resampler and tanh-gated cross-attention, so the language model's text capabilities are preserved at initialisation (§2.1, §2.2).
- Image-causal masking lets one model accept arbitrarily interleaved images, video and text and generalise from training sequences of 5 images to 32-shot prompts (§2.3).
- Treats the data mixture as part of the method: interleaved web pages (M3W) plus paired image-text and video-text data, all web-derived and without ML-annotated labels. Removing M3W drops the overall ablation score from 70.7 to 53.4; replacing the gated block with vanilla cross-attention scores 66.9, and removing tanh gating 66.5 (Table 3 (i), (iii), (iv)).
- Concurrent work cited in §4 includes BLIP, which Table 1 lists as the prior zero-shot state of the art on MSVDQA (35.2) and MSRVTTQA (19.2); see [BLIP](/atlas/blip).

**Strengths.**

- Few-shot state of the art on 16 multimodal benchmarks; with 32 examples Flamingo-80B outperforms the fine-tuned state of the art on six of them, despite using around 1000 times less task-specific data: OKVQA 57.8 vs 54.4, MSVDQA 52.3 vs 47.9, Flickr30K 75.4 vs 67.4, iVQA 45.3 vs 35.4, STAR 42.2 vs 36.7, NextQA 33.5 vs 25.2 (Table 1).
- Fine-tuning Flamingo-80B sets a new state of the art on five further benchmarks: VQAv2 test-dev 82.0 (prior 81.3; 80.2 among single non-ensemble models, Table 8), VATEX 84.2, VizWiz 65.7, MSRVTTQA 47.4, HatefulMemes 86.6 (Table 2). Fine-tuning keeps the language model frozen and unfreezes the vision backbone at $480 \times 480$ (App. B.2.2).
- Hyperparameters and prompts were fixed on five development benchmarks; eleven held-out benchmarks were not used to validate design decisions (§1, §3).
- Ablations at 3B scale (4 shots on the validation subsets of the five DEV benchmarks, with a shorter schedule and smaller batches than the final models; overall score of baseline 70.7): accumulating gradients across datasets beats round-robin (62.9); the NFNet-F6 encoder beats CLIP ViT-L/14 (64.9) and NFNet-F0 (62.7); inserting a GATED XATTN-DENSE block before every LM block scores above inserting one every 4th or every 2nd block (68.8 / 68.2) or a single one in the middle (59.8); a language model trained from scratch scores 57.8 (Table 3).

## Limitations

- Classification lags contrastive models: on ImageNet Flamingo-80B with RICES and ensembling reaches 77.3 top-1, against 77.9 for the paper's own contrastive NFNet-F6 (Table 7; §5). The paper conjectures that contrastive training optimises retrieval directly, which the language-modelling objective does not.
- Inherits language-model weaknesses: hallucination and ungrounded guesses, poor generalisation to sequences longer than the 2048-token training length, and poor sample efficiency (§5; App. D.1). VisDial is evaluated with at most 16 shots, since 32 shots would give 4096 to 8192 tokens (App. D.1).
- In-context performance is sensitive to the demonstrations, and inference compute and absolute performance scale poorly with the number of shots (§5).
- Training data are English only: non-English documents were filtered from M3W (App. A.3.1; model card, App. E).
- Some evaluation sets were not deduplicated against the training data (VizWiz, HatefulMemes and TextVQA), and the M3W and VTP training sets were not deduplicated either (App. A.3.4).
- On some fine-tuning benchmarks results trail the state of the art, which the paper attributes in part to optimising only log-likelihood, without task-specific tricks such as CIDEr optimisation for COCO or dense-annotation fine-tuning for VisDial (App. B.2.2).
- No public release (this page's observation, not a limitation the paper lists): the paper's checklist states that the code and the data are proprietary, and no weights are released, so the results cannot be checked against a public checkpoint.

## When to choose Flamingo over BLIP-2

Choose Flamingo when the task is specified by a few interleaved examples or involves video. Flamingo takes arbitrarily interleaved images, video and text and learns a task from up to 32 in-context examples (Flamingo paper, §2.3). BLIP-2 reports no VQA gain from in-context examples and attributes this to pre-training on samples with a single image-text pair (BLIP-2 paper, §5); its reported results (Tables 2 to 5) are all on single images.

On accuracy, the BLIP-2 paper's Table 2 (zero-shot, BLIP-2 ViT-g FlanT5-XXL) gives Flamingo-80B one lead: OK-VQA test 50.6 against 45.9. BLIP-2's authors hypothesise that OK-VQA tests open-world knowledge more than visual understanding, and that Flamingo-80B's 70B Chinchilla holds more knowledge than the 11B FlanT5-XXL. The Flamingo accuracies in that table equal Flamingo's own Table 1 zero-shot rows.

In the other settings both papers report, BLIP-2 is not worse, although Flamingo-80B's own few-shot results (VQAv2 67.6 and OK-VQA 57.8 with 32 shots, Flamingo Table 1) exceed BLIP-2's zero-shot numbers, in a setting where BLIP-2 reports no gain. Zero-shot VQAv2 test-dev is 65.0 against 56.3, with 108M trainable parameters against 10.2B (BLIP-2 Table 2). Fine-tuned, BLIP-2 ViT-g reports COCO CIDEr 145.8 (OPT2.7B, Table 3) against Flamingo's 138.1 (Flamingo Table 2), and VQAv2 test-dev 82.30 (OPT6.7B, Table 4) against Flamingo's 82.0 (Flamingo Table 2), which is level. Both fine-tune their image encoder with the language model frozen (BLIP-2 §4.2–4.3, 1.1B to 1.2B trainable parameters in Tables 3 and 4; Flamingo App. B.2.2), but pre-training data, input resolution and fine-tuning recipe differ, so these are not controlled comparisons. BLIP-2's code is released through LAVIS; Flamingo's code and data are proprietary (Flamingo paper checklist).

Caution on "zero-shot": Flamingo's prompt includes two text-only examples, BLIP-2 uses a fixed question prompt, so the two zero-shot columns are not the same protocol.

# References

1. Alayrac, J.-B., Donahue, J., Luc, P., Miech, A., Barr, I., Hasson, Y., Lenc, K., Mensch, A., Millican, K., Reynolds, M., et al. *Flamingo: A Visual Language Model for Few-Shot Learning.* NeurIPS, 2022. [arXiv 2204.14198](https://arxiv.org/abs/2204.14198)
2. Radford, A., Kim, J. W., Hallacy, C., et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arXiv 2103.00020](https://arxiv.org/abs/2103.00020)
3. Li, J., Li, D., Xiong, C., & Hoi, S. *BLIP: Bootstrapping Language-Image Pre-training for Unified Vision-Language Understanding and Generation.* ICML, 2022. [arXiv 2201.12086](https://arxiv.org/abs/2201.12086)
4. Li, J., Li, D., Savarese, S., & Hoi, S. C. H. *BLIP-2: Bootstrapping Language-Image Pre-training with Frozen Image Encoders and Large Language Models.* ICML, 2023. [arXiv 2301.12597](https://arxiv.org/abs/2301.12597)
