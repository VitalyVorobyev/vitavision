---
title: "LLaVA"
date: 2026-12-13
summary: "Visual instruction tuning: a frozen CLIP ViT-L/14 encoder, one trainable linear projection and a Vicuna LLM, trained in two stages (projection-only alignment on 595K filtered CC3M caption pairs, then end-to-end tuning on 158K image-grounded instruction samples written by text-only GPT-4 from captions and boxes) — 85.1 relative score on LLaVA-Bench (COCO) and 92.53% on ScienceQA when ensembled with GPT-4."
tags: ["deep-learning"]
domain: representation-learning
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
prerequisites: [vision-language-models, transformer, attention-mechanism, vit, clip]
failureModes: []
sources:
  primary: liu2023-llava
  references:
    - radford2021-clip
    - li2023-blip2
    - alayrac2022-flamingo
  notes: |
    Data generation with text-only GPT-4 from captions and boxes, 158K =
    58K + 23K + 77K (Sec. 3, Table 1). Eq. 1 linear projection, Eq. 2
    instruction format, Eq. 3 autoregressive likelihood (Sec. 4.1-4.2,
    Table 2). Training setup (Sec. 5, App. C). Table 4 data ablation,
    Table 5 In-the-Wild comparison, Table 7 ScienceQA, Table 8 ablations.
    Limitations Sec. 5.1 and App. A.
implementations:
  - role: official
    repo: https://github.com/haotian-liu/LLaVA
    commit: c121f0432da27facab705978f83c4ada465e46fd
    framework: pytorch
    license: Apache-2.0
---

# Motivation

LLaVA takes one image and a free-form text instruction, possibly multi-turn, and produces a free-form text answer. It addresses visual chat and multimodal reasoning questions. In language-augmented vision models each task is solved independently by a single large vision model with a fixed interface, and large multimodal models trained on image-text pairs, such as [Flamingo](/atlas/flamingo) and BLIP-2, are not explicitly tuned on vision-language instruction data; LLaVA instead applies instruction tuning to the language-image setting. The distinguishing element is the data: because multimodal instruction-following data is scarce, a text-only GPT-4 (or ChatGPT) writes it from symbolic image descriptions, and a frozen CLIP encoder plus one linear layer connects the image to a Vicuna language model trained on that data (§1, §3, §4).

# Architecture

**Family & shape.** Hybrid: a frozen CLIP ViT-L/14 visual encoder $g$, a trainable linear projection $\mathbf{W}$, and a Vicuna LLM $f_\phi$ (§4.1). The input is one image $\mathbf{X}_\texttt{v}$ and a text instruction; the output is text. The paper does not state the image input resolution or the projection dimensions.

**Blocks.** The image is encoded to grid features $\mathbf{Z}_\texttt{v} = g(\mathbf{X}_\texttt{v})$ of ViT-L/14; features before and after the last Transformer layer are both considered, and for the ScienceQA model the features before the last layer score 90.92% against 89.96% for the last layer (§4.1, §5.2, Table 8). The linear projection maps them into the LLM word-embedding space, so each grid feature becomes a visual token handled like a word embedding (Eq. 1). Richer connectors, namely gated cross-attention as in Flamingo and the Q-former of BLIP-2, are named as alternatives left to future exploration (§4.1).

:::definition[Visual tokens]
$$
\mathbf{H}_\texttt{v} = \mathbf{W}\cdot\mathbf{Z}_\texttt{v}, \qquad \mathbf{Z}_\texttt{v} = g(\mathbf{X}_\texttt{v})
$$
$\mathbf{H}_\texttt{v}$ has the same dimensionality as the LLM word-embedding space (§4.1, Eq. 1).
:::

In a multi-turn conversation of $T$ turns, the instruction at turn $t$ is

$$
\mathbf{X}^t_\texttt{instruct} =
\begin{cases}
\text{random choice of } [\mathbf{X}^1_\texttt{q}, \mathbf{X}_\texttt{v}] \text{ or } [\mathbf{X}_\texttt{v}, \mathbf{X}^1_\texttt{q}], & t = 1, \\
\mathbf{X}^t_\texttt{q}, & t > 1,
\end{cases}
$$

with the sequence laid out as in Table 2: a Vicuna-v0 system message, `Human:` and `Assistant:` turns, and `<STOP>` = `###` (§4.2, Eq. 2).

**Training.** Data: 158K language-image instruction-following samples, 58K conversation, 23K detailed description and 77K complex reasoning (§3). GPT-4 or ChatGPT receives two symbolic representations of each COCO image, captions and bounding boxes (each box encoding an object concept and its spatial location), and never sees the image (§3, Table 1 caption). A few hand-written seed examples per type are the only human annotation (§3). Training is two-stage (§4.2):

1. Stage 1, feature alignment, trains only $\mathbf{W}$ ($\theta = \mathbf{W}$) on CC3M filtered to 595K image-caption pairs, each expanded to a single-turn instruction with a question drawn from a GPT-4-curated list of "describe the image" questions. The paper describes this as training a compatible visual tokenizer for the frozen LLM.
2. Stage 2, end-to-end fine-tuning, trains $\mathbf{W}$ and the LLM ($\theta = \{\mathbf{W}, \phi\}$). Two use cases are trained separately: the chatbot on the 158K data, where conversation samples are multi-turn, the other two types single-turn, uniformly sampled; and ScienceQA, single-turn with question and context as the instruction and reasoning plus answer as the target.

The visual encoder stays frozen in both stages. The objective is the autoregressive likelihood for a sequence of length $L$, with the loss computed only on the assistant answers and the stop token (§4.2, Eq. 3, Table 2 caption):

$$
p(\mathbf{X}_\texttt{a} \mid \mathbf{X}_\texttt{v}, \mathbf{X}_\texttt{instruct}) = \prod_{i=1}^{L} p_\theta\!\left(x_i \mid \mathbf{X}_\texttt{v}, \mathbf{X}_{\texttt{instruct},<i}, \mathbf{X}_{\texttt{a},<i}\right)
$$

Setup: 8 A100 GPUs; stage 1 for 1 epoch at learning rate 2e-3 and batch size 128; stage 2 on LLaVA-Instruct-158K for 3 epochs at learning rate 2e-5 and batch size 32 (§5); the ScienceQA model is trained for 12 epochs (§5.2). The optimiser is Adam with no weight decay and a cosine schedule with 3% warmup, following Vicuna (App. C). Headline results: relative score 85.1 on LLaVA-Bench (COCO) with the full data (Table 4), and 90.92% on ScienceQA, 92.53% when ensembled with GPT-4 as judge (Table 7).

**Complexity.** The paper reports wall-clock cost rather than parameter counts: pre-training on CC-595K within 4 hours, fine-tuning on Instruct-158K within 10 hours, and fine-tuning on ScienceQA within 4 hours, on 8 A100 GPUs (App. C). The best ScienceQA model uses a 13B LLM; the same configuration with a 7B LLM scores 89.84% (§5.2, Table 8). The paper does not state the LLM size of the chatbot model.

# Implementations

Official code, data and checkpoints are released by the authors (§1). At the pinned commit the official repository documents later versions (LLaVA-1.5 and LLaVA-NeXT) by default; its README points to tag v1.0.1 for the original (legacy) models.

# Assessment

**Novelty.**

- Converts image-text pairs into instruction-following data with language-only GPT-4, the paper's stated first attempt of this kind (Abstract, §3).
- Extends instruction tuning to the language-image setting (§1), connecting CLIP with Vicuna through a single linear projection rather than gated cross-attention (Flamingo) or a Q-former (BLIP-2) (§4.1).
- Introduces LLaVA-Bench, with COCO and In-the-Wild subsets, scored by a GPT-4 judge as a relative score against a text-only GPT-4 reference (§5.1).
- Uses GPT-4 as a judge to ensemble with the model on ScienceQA, which the paper presents as the first use of GPT-4 for model ensembling (§5.2).

**Strengths.**

- Data composition matters: with all three data types, the LLaVA-Bench (COCO) relative score is 85.1, against 73.8 for conversation data only and 21.5 without instruction tuning (Table 4).
- On LLaVA-Bench (In-the-Wild), 24 images with 60 questions and a GPT-4 judge, LLaVA scores 67.3 against 38.1 for [BLIP-2](/atlas/blip-2) and 19.1 for OpenFlamingo, with the gap to BLIP-2 concentrated in the detailed-description (52.5 vs 29.1) and complex-reasoning (81.7 vs 32.9) columns, while conversation is close (57.3 vs 54.6) (Table 5). The BLIP-2 comparison covers this benchmark and two qualitative examples (Table 3, Table 9); the paper does not say which BLIP-2 checkpoint it queried. Flamingo itself is not evaluated; OpenFlamingo, an open-source effort that lets LLaMA take image inputs, is.
- ScienceQA average 90.92% for LLaVA alone and 92.53% in the GPT-4-judge ensemble, against 91.68% for MM-CoT Large and 82.69% for text-only GPT-4 (Table 7).
- Skipping stage 1 and training on ScienceQA from scratch gives 85.81% against 90.92% (Table 8).

**Limitations.**

- Fine detail and world knowledge: brand recognition in the fridge example needs high-resolution images and extensive knowledge coverage, and the ramen example needs large knowledge coverage and multilingual understanding (§5.1, Table 6).
- In the fridge example LLaVA answers yes to the presence of strawberry-flavored yogurt when only yogurt and strawberries are present, which the paper reads as perceiving the image as a "bag of patches" (§5.1).
- Hallucination: outputs may not be grounded in facts or in the input data, a concern for critical applications such as medical ones; biases are inherited from CLIP and LLaMA/Vicuna (App. A).
- Evaluation: the authors state that their benchmarks do not yet cover the degree of visual content hallucination or fine-grained understanding, and that the robustness of text-only GPT-4 evaluation in other situations is future work (App. A). (Our observation, not a limitation the paper states: both LLaVA-Bench sets are small, 90 and 60 questions, and built by the authors.)
- Scope of evaluation: the paper reports no results on standard academic benchmarks such as VQA or captioning; it mainly targets real-life tasks and refers to the follow-up Improved Baselines with Visual Instruction Tuning for academic-benchmark results (§6, App. B).
- Repository code is Apache-2.0. The README states that datasets and checkpoints are subject to their original licences, including the OpenAI Terms of Use for the generated data and the licences of the base language models for checkpoints trained with it.
- For the choice between this model and BLIP-2, see [When to choose BLIP-2 over LLaVA](/atlas/blip-2#when-to-choose-blip-2-over-llava).

# References

1. Liu, H., Li, C., Wu, Q., & Lee, Y. J. *Visual Instruction Tuning.* NeurIPS, 2023. [arXiv 2304.08485](https://arxiv.org/abs/2304.08485)
2. Radford, A. et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arXiv 2103.00020](https://arxiv.org/abs/2103.00020)
3. Li, J., Li, D., Savarese, S., & Hoi, S. *BLIP-2: Bootstrapping Language-Image Pre-training with Frozen Image Encoders and Large Language Models.* ICML, 2023. [arXiv 2301.12597](https://arxiv.org/abs/2301.12597)
4. Alayrac, J.-B. et al. *Flamingo: A Visual Language Model for Few-Shot Learning.* NeurIPS, 2022. [arXiv 2204.14198](https://arxiv.org/abs/2204.14198)
