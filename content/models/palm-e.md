---
title: "PaLM-E"
date: 2026-12-13
summary: "Embodied multimodal language model: images, object-centric scene representations and state vectors are encoded into the embedding space of a pre-trained PaLM decoder-only LLM and interleaved with text tokens as 'multi-modal sentences', then trained on robot and internet-scale vision-language data; output is text (answers or plans for separate low-level policies) — PaLM-E-562B scores 80.0 on VQAv2 test-dev and 66.1 on OK-VQA (Table 5)."
tags: ["deep-learning"]
domain: robot-guidance
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "12B / 84B / 562B"
prerequisites: [vision-language-action-models, transformer, attention-mechanism, vit]
failureModes: []
noPublicImpl: true
relations:
  - type: feeds_into
    target: rt-2
    confidence: high
    caution: "PaLM-E-12B is the backbone of one of RT-2's two instantiations (the other is PaLI-X); RT-2 adds action tokens and co-fine-tuning."
sources:
  primary: driess2023-palme
  references:
    - dosovitskiy2020-vit
    - alayrac2022-flamingo
    - brohan2023-rt1
  notes: |
    Eq. 1-3: Sec. 3. Encoders (state MLP, ViT, object-centric ViT, OSRT,
    entity referrals): Sec. 4. Loss, model sizes, freezing, data mixture:
    Sec. 5, Table 6. Results: Table 1 and Table 7 (TAMP, Sec. 6.2), Table 2
    (Language-Table, Sec. 6.3, App. B.2), Table 4 (mobile manipulation,
    Sec. 6.4), Table 5 (vision-language, Sec. 6.5), Table 8 (language,
    Sec. 6.6). Limitations: Sec. 6.4, Sec. 7. noPublicImpl: the paper
    mentions only a project page (palm-e.github.io) for videos and states no
    release of code or weights; google-research/palm-e, google-deepmind/palm-e
    and google/palm-e return 404 by direct lookup.
---

# Motivation

PaLM-E addresses the grounding of a pre-trained language model in continuous sensor observations, so that one model handles embodied reasoning (robot planning, embodied question answering), general vision-language tasks and language-only tasks (§1, §3). Prior work that interfaces LLM outputs with learned robot policies and affordance functions (SayCan, Ahn et al., 2022) gives the LLM only textual input, which is insufficient for many tasks in which the geometric configuration of the scene matters (§1). The paper also reports that state-of-the-art vision-language models used out of the box, zero-shot, do not address embodied reasoning well, and claims that a competent general-purpose vision-language model can also be an efficient embodied reasoner (§1).

# Architecture

**Family & shape.** Hybrid: a decoder-only PaLM language model plus a learned encoder per observation modality (§3, §5). The input is a "multi-modal sentence": text tokens interleaved with embeddings of images, object-centric scene representations or state vectors, placed dynamically within the surrounding text rather than at fixed positions (§3). The output is text, generated autoregressively: an answer, or a sequence of decisions in textual form (§3). For control the paper assumes a low-level policy or planner that can translate these decisions into low-level actions, and it uses prior low-level policies without modification; PaLM-E acts as the high-level policy in a loop that replans from new observations (§3). It does not output actions directly. The paper does not state the number of embedding vectors per observation or the numeric precision.

**Blocks.** The language model factorises a sequence as (§3, Eq. 1)

$$
p(w_{1:L}) = \prod_{l=1}^{L} p_{\text{LM}}(w_l \mid w_{1:l-1})
$$

and, for a prefix of length $n$, as (§3, Eq. 2)

$$
p(w_{n+1:L} \mid w_{1:n}) = \prod_{l=n+1}^{L} p_{\text{LM}}(w_l \mid w_{1:l-1}).
$$

Text tokens are embedded by $\gamma : W \to X \subset \mathbb{R}^k$, with vocabulary size $|W| = 256\,000$. An observation $O_j$ is mapped by a learned encoder $\phi_j : O \to X^q$ into several vectors in the same space, and the sequence fed to the model is (§3, Eq. 3)

:::definition[Multi-modal sentence]
$$
x_i =
\begin{cases}
\gamma(w_i) & \text{if } i \text{ is a text token},\\
\phi_j(O_j)_i & \text{if } i \text{ corresponds to observation } O_j.
\end{cases}
$$
A single observation is usually encoded into multiple embedding vectors (§3, Eq. 3).
:::

The encoders studied are (§4):

- a state MLP $\phi_{\text{state}}$ mapping a state vector $s \in \mathbb{R}^S$ into the embedding space;
- a ViT, $\tilde{x}_{1:m} = \tilde{\phi}_{\text{ViT}}(I) \in \mathbb{R}^{m \times \tilde{k}}$, followed by a learned affine projection $\psi$, $x_i = \psi(\tilde{\phi}_{\text{ViT}}(I)_i)$, since $\tilde{k}$ need not equal $k$; ViT-4B (the 4B-parameter ViT of PaLI, Chen et al., 2022) and ViT-22B (Dehghani et al., 2023), both pre-trained on image classification, and a ViT with TokenLearner (ViT + TL) trained end-to-end from scratch are used;
- an object-centric ViT applied to masked images, $x^j_{1:m} = \phi_{\text{ViT}}(M_j \circ I)$, which needs ground-truth instance masks $M_j$;
- OSRT, a 3D-aware Object Scene Representation Transformer whose unsupervised object slots $o_j \in \mathbb{R}^{\bar{k}}$ are learned through a novel-view-synthesis task and each projected by an MLP $\psi : \mathbb{R}^{\bar{k}} \to \mathbb{R}^{m \times k}$ into several embeddings per object.

For entity referrals with object-centric representations such as OSRT, each object's multimodal tokens are labelled in the prompt ("Object 1 is <obj 1>. ... Object j is <obj j>."), so that the output can refer to `obj_j`; the paper assumes the low-level policies operate on these tokens as well (§4).

**Training.** The model is trained end-to-end on a mixture of robot and internet-scale vision-language data (§5). The dataset is $D = \{(I^i_{1:u_i}, w^i_{1:L_i}, n_i)\}_{i=1}^N$; the prefix is the text up to index $n_i$, the target is text only, and the loss is cross-entropy averaged over the non-prefix tokens $w^i_{n_i+1:L_i}$ (§5). In a frozen-LLM variant only the encoders and the projector are trained (for OSRT the slot representation is also frozen), which the paper describes as input-conditioned soft-prompting (§5). Only 8.9% of the full mixture is embodied data: mobile manipulation 3.1%, Language-Table 4.2%, TAMP 1.6%, with WebLI 52.4% the largest vision-language part (§5, Table 6).

**Complexity.** The paper defines three sizes: PaLM-E-12B (8B LLM with a 4B ViT), PaLM-E-84B (62B LLM with a 22B ViT) and PaLM-E-562B (540B LLM with a 22B ViT) (§5). In the control loop PaLM-E emits language subgoals at 1 Hz and the Lynch et al. (2022) low-level policy outputs actions at 5 Hz (§6.3).

# Implementations

The paper mentions a project page for videos and states no release of code or weights, and direct lookups of plausible official repository names found nothing, so no implementation is listed.

# Assessment

**Novelty.**

- Mixes embodied data into the training of a multimodal large language model to obtain a generalist, transfer-learned, multi-embodiment decision-making agent (§1).
- Introduces neural scene representations (OSRT) and entity-labelling multimodal tokens as inputs (§1, §4).
- Reports scaling the language model as reducing catastrophic forgetting during multimodal fine-tuning (§1, §6.6).
- Contrasts itself with Flamingo (§2): PaLM-E states that it represents images and text as multimodal sentences of latent vectors, which lets it process multiple images flexibly within any part of a sentence. Flamingo also accepts interleaved sequences of several images and text, but each text token cross-attends only to the image just before it (Alayrac et al., 2022, §2.3). Table 5 lists Flamingo in its task-specific finetuned block (its OK-VQA entry is 32-shot, not finetuned). The low-level policies in the mobile-manipulation experiments are those of RT-1 (§6.4).

**Strengths.**

- TAMP planning with 1% of the data (320 examples per planning task), planning success p1/p2, PaLM-E LLM frozen except in the non-pre-trained state model (Table 1): SayCan with oracle affordances 38.7/33.3; ViT-4B on the full mixture 74.1/74.6; OSRT 82.5/76.2; state input with a pre-trained LLM 55.9/49.7 against 45.0/46.1 without pre-training. Training ViT-4B on all robot environments plus vision-language data more than doubles its planning performance relative to the single-robot variant (30.6/32.9) (§6.2).
- Language-Table, PaLM-E-12B, 40 demos (Table 2), with Task 1 measured as validation accuracy on a test set and Tasks 2-3 as success over 80 simulated rollouts (App. B.2). Full mixture, LLM unfrozen, no task finetune: 80.0/57.5/50.0 on Tasks 1/2/3 (the Task 3 column uses 80 demos); PaLM-E-84B 90.0/53.8/64.4; a single-robot model trained from scratch with finetuning 50.0/2.5/28.3. Zero-shot PaLI and SayCan score 0.0 on the easiest task.
- Mobile manipulation, F1 for failure detection / affordance (Table 4): PaLI zero-shot 0.73/0.62; CLIP-FT-hindsight 0.89 on failure detection; QT-OPT 0.63 on affordance; PaLM-E-12B on the full mixture, pre-trained, frozen 0.91/0.87.
- General vision-language (Table 5): PaLM-E-562B generalist reaches VQAv2 test-dev 80.0, OK-VQA val 66.1 and COCO Karpathy test 138.7; PaLM-E-12B generalist 76.2/55.5/135.0; PaLM-E-12B with a frozen LLM 70.3/51.5/128.0. The Frozen row of Tsimpoukelli et al. (2021) is 48.4 on VQAv2. In the finetuned-baseline block, Flamingo is 82.0/57.8/138.1 (its OK-VQA figure is marked 32-shot, not finetuned) and PaLI 84.3/64.5/149.1.
- Language ability (Table 8, 21 benchmarks): average NLU delta -15.0% (12B), -4.3% (84B), +0.4% (562B); average NLG delta -87.3%, -61.6%, -3.8% (§6.6).

## Limitations

- Text output only: PaLM-E depends on a separate low-level policy or planner with a small language-conditioned skill vocabulary; it must determine from training data and the prompt which skills exist, and no other mechanism constrains or filters its outputs (§3).
- Frozen LLM on robot tasks: the paper says the frozen approach occasionally struggled for robotics tasks (§7). Table 2, PaLM-E-12B, 40 demos: frozen against unfrozen 20.0 vs 80.0 on Task 1, 36.3 vs 57.5 on Task 2, and 29.4 vs 50.0 on Task 3 (80 demos).
- Little data with ViT inputs: ViT+TL (object-centric, ground-truth masks) and ViT-4B trained on a single robot do not perform well on planning with 1% data (Table 1, p1/p2 24.0/14.7 and 30.6/32.9). The generic vision-language model PaLI, not trained on robot data, was not able to solve the TAMP tasks; it was evaluated only on the VQA tasks q2 and q3, scoring 0.0 on both (§6.2, Table 1).
- More objects than trained on (Table 7): these models were trained on the 96,000-scene TAMP-only set, not the 1% mixture of Table 1, with the LLM frozen for the pre-trained variants (§6.2). Without LLM pre-training, state-input p1/p2 fall from 97.2/95.5 on 3-5 objects to 56.5/34.3 on 6 objects and 24.6/6.7 on 8 objects; with pre-training the corresponding values are 95.3/81.4 and 91.3/89.3. Here "out-of-distribution" means tasks in which objects are referenced by color, although training referenced them by entity tokens obj_j (Table 7 caption). In those 6-object tasks the 8B LLM without pre-training scores 0 on q2, q3, p1 and p2, the pre-trained 8B scores 49.3/89.8 on q2/q3 and 28.2/15.7 on p1/p2, and on q4 a 62B LLM reaches 88.1 against 68.5 for the 8B one (§6.2).
- Catastrophic forgetting in smaller models: for PaLM-E-12B, 87.3% of NLG performance (relative) degraded, against 3.9% for PaLM-E-562B (§6.6).
- Evidence for long-horizon mobile manipulation is largely qualitative: the model was evaluated qualitatively in a real kitchen (§6.4).

# References

1. Driess, D. et al. *PaLM-E: An Embodied Multimodal Language Model.* ICML, 2023. [arXiv 2303.03378](https://arxiv.org/abs/2303.03378)
2. Dosovitskiy, A. et al. *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale.* ICLR, 2021. [arXiv 2010.11929](https://arxiv.org/abs/2010.11929)
3. Alayrac, J.-B. et al. *Flamingo: A Visual Language Model for Few-Shot Learning.* NeurIPS, 2022. [arXiv 2204.14198](https://arxiv.org/abs/2204.14198)
4. Brohan, A. et al. *RT-1: Robotics Transformer for Real-World Control at Scale.* arXiv, 2022. [arXiv 2212.06817](https://arxiv.org/abs/2212.06817)
