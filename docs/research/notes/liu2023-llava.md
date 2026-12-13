---
paper_id: liu2023-llava
title: "Visual Instruction Tuning"
authors: ["H. Liu", "C. Li", "Q. Wu", "Y. J. Lee"]
year: 2023
url: https://arxiv.org/pdf/2304.08485
created: 2026-12-13
relevant_atlas_pages: [clip, vit, transformer, attention-mechanism, self-supervised-learning]
---

# Setting

Instruction tuning of a large multimodal model (LMM) that answers free-form language instructions about a single image. Input: one image $\mathbf{X}_\texttt{v}$ plus a (possibly multi-turn) text instruction; output: a free-form text answer (§4.1, §4.2). Only the image-and-text case is treated; no video, no region/box prompts, no image output. The paper situates this against language-augmented vision models that solve "each task is solved independently by one single large vision model" with a "fixed interface" (§1), and against text-only instruction-tuned LLMs (§1, §2). Evaluation is on two self-built benchmarks (LLaVA-Bench COCO and In-the-Wild, §5.1) and on ScienceQA (§5.2); the paper does not evaluate on standard VQA/captioning academic benchmarks and defers those to a follow-up (§6, "improved baselines", ref [32]).

# Core idea

Two ingredients. (1) Data: because "the available amount" of multimodal instruction-following data "is limited" (§3), a text-only GPT-4 (or ChatGPT) is prompted with symbolic image descriptions — COCO captions and, optionally, bounding boxes with class names — and asked to write three response types: conversation, detailed description, complex reasoning. The image itself is not shown to GPT (Table 1 caption). A few hand-written seed examples per type are the only human annotation (§3). (2) Model: a frozen CLIP ViT-L/14 visual encoder $g$, a single trainable linear projection $\mathbf{W}$, and a Vicuna LLM $f_\phi$ (§4.1). The projected grid features become a sequence of "visual tokens" fed to the LLM like word embeddings (Eq. 1). Training is two-stage: stage 1 trains only $\mathbf{W}$ on filtered CC3M captions (feature alignment), stage 2 trains $\mathbf{W}$ and the LLM end-to-end on the generated instruction data, with the loss on assistant tokens only (Eqs. 2–3, §4.2).

Equations:

- Eq. (1), §4.1: $\mathbf{H}_\texttt{v} = \mathbf{W}\cdot\mathbf{Z}_\texttt{v}$, with $\mathbf{Z}_\texttt{v} = g(\mathbf{X}_\texttt{v})$. $\mathbf{H}_\texttt{v}$ has the same dimensionality as the LLM word-embedding space. The visual feature candidates are the "grid features before and after the last Transformer layer" of CLIP ViT-L/14 (the quote is on line 245 of the .txt); the ScienceQA model uses the layer before the last (90.92 vs 89.96 for the last layer; §5.2, Table 8); the paper does not state which the chatbot model uses.
- Eq. (2), §4.2: the instruction at turn $t$ is $\mathbf{X}^t_\texttt{instruct}$ = a random choice of $[\mathbf{X}^1_\texttt{q}, \mathbf{X}_\texttt{v}]$ or $[\mathbf{X}_\texttt{v}, \mathbf{X}^1_\texttt{q}]$ for $t = 1$, and $\mathbf{X}^t_\texttt{q}$ for $t > 1$. Unified sequence format in Table 2, with $\texttt{<STOP>}$ = `###` and the system message following Vicuna-v0.
- Eq. (3), §4.2: $p(\mathbf{X}_\texttt{a}\mid \mathbf{X}_\texttt{v}, \mathbf{X}_\texttt{instruct}) = \prod_{i=1}^{L} p_\theta(x_i \mid \mathbf{X}_\texttt{v}, \mathbf{X}_{\texttt{instruct},<i}, \mathbf{X}_{\texttt{a},<i})$ — the standard auto-regressive likelihood for a sequence of length $L$; "only green sequence/tokens are used to compute the loss" (Table 2 caption), i.e. the assistant answers and the stop token.
- Unnumbered, §3: naive expansion of an image–caption pair into one instruction: $\texttt{Human}: \mathbf{X}_\texttt{q}\,\mathbf{X}_\texttt{v}\,\texttt{<STOP>}\ \texttt{Assistant}: \mathbf{X}_\texttt{c}\,\texttt{<STOP>}$, where $\mathbf{X}_\texttt{c}$ is the caption and $\mathbf{X}_\texttt{q}$ a question drawn from a GPT-4-curated list of "describe the image" questions. Used for stage-1 data.

Trainable parameters: stage 1 $\theta = \mathbf{W}$; stage 2 $\theta = \{\mathbf{W}, \phi\}$; the visual encoder is frozen in both stages (§4.2). Stage 2 has two separate use cases (§4.2): the chatbot (Instruct-158K; conversation multi-turn, the other two types single-turn, uniformly sampled) and ScienceQA (single turn: question & context → reasoning & answer). Stage 1 "can be understood as training a compatible visual tokenizer for the frozen LLM" (§4.2).

# Claimed contributions

The paper's own list (§1, four bullets):

- C1 (Multimodal instruction-following data): a "data reformation perspective and pipeline" to convert image-text pairs into instruction-following format using ChatGPT/GPT-4 (§1, first bullet; method in §3). The abstract frames it as the "first attempt to use language-only GPT-4" to generate multimodal instruction-following data (Abstract).
- C2 (Large multimodal models): an LMM built by connecting the CLIP visual encoder with the Vicuna decoder and fine-tuning end-to-end on the generated data (§1, second bullet; wording wraps across .txt lines). Claims SoTA on ScienceQA when ensembled with GPT-4 (§1; 92.53%, Table 7).
- C3 (Multimodal instruction-following benchmark): "LLaVA-Bench with two challenging" benchmarks, "with a diverse selection of paired images" and detailed annotations (§1; construction in §5.1). The conclusion says "we present the first benchmark" for multimodal instruction-following capability (§6).
- C4 (Open-source): release of the generated data, code, checkpoints and a chat demo (§1, fourth bullet).
- The introduction also calls the work "the first attempt to extend instruction-tuning to" the language-image multimodal space (§1).
- Abstract: a relative score of 85.1% versus GPT-4 on a synthetic multimodal instruction-following dataset (Abstract; Table 4 "Full data", All = 85.1).
- §5.2 claims "the first time that GPT-4 is used for model ensembling" (the "GPT-4 as the judge" scheme).

# Assumptions

1. (Hard) A text-only GPT-4 can write instruction data about an image from captions and boxes alone; the image is not shown (Table 1 caption, §3). Information absent from captions/boxes cannot appear in the data (note's inference).
2. (Hard) The CLIP visual feature is useful to the LLM after a linear map $\mathbf{W}$ alone; the paper uses "a simple linear layer" and leaves richer connectors (Flamingo gated cross-attention, BLIP-2 Q-former) to "future work" (§4.1).
3. (Soft) Stage 1 alignment on 595K caption pairs is needed; skipping it and training on ScienceQA from scratch gives 85.81% vs 90.92% (Table 8, §5.2 "Pre-training").
4. (Soft) GPT-4 as judge is a reliable proxy: the paper says GPT-4 scoring was "consistent" across three queries (Table 5 caption, † row) but also lists the robustness of GPT-4-based evaluation in different situations as future work (App. A, "Evaluation complexities").
5. The visual encoder is frozen throughout (§4.2); the model sees the image only through CLIP ViT-L/14 grid features.

# Failure regime

Stated by the paper:

- Fine detail and world knowledge. In the fridge example, brand recognition requires processing high resolution images and "extensive knowledge coverage"; the ramen example needs "a large knowledge coverage and multilingual understanding capability" (§5.1, Limitations; Table 6).
- "bag of patches": LLaVA answered yes to whether strawberry-flavored yogurt was present although the fridge held only yogurt and strawberries; the paper says this indicates LLaVA at times perceives the image as a “bag of patches” (lines 446-447 of the .txt), failing to grasp the complex semantics within the image (§5.1, Limitations).
- Hallucination: LLaVA "might generate outputs that aren’t grounded in facts" (continues onto the next .txt line), flagged as a concern for critical applications such as medical (App. A, Hallucination). Biases inherited from CLIP and LLaMA/Vicuna (App. A, Biases).
- Evaluation does not cover "the degree of visual content hallucination and fine-grained understanding of visual content" (App. A, Evaluation complexities).
- Data composition matters: training on conversation data only drops All to 73.8 and Detail description to 59.8 (Table 4).
- Text-only GPT-4 fails on ScienceQA questions needing images "because it reports that there is insufficient context such as images or plots" (§5.2; note's paraphrase of the sentence).

# Numerical sensitivity

Not a numerical-geometry method; sensitivities reported are empirical.

- Visual feature layer: before-last-layer 90.92 vs last-layer 89.96 (−0.96) on ScienceQA (Table 8). Hypothesis offered: last-layer CLIP features focus more on global and abstract image properties (§5.2 "Visual features") (§5.2 "Visual features").
- Model size: 13B 90.92 vs 7B 89.84 (−1.08) (Table 8).
- Answer order: reasoning-first reaches 89.77% in 6 epochs but plateaus; answer-first reaches 89.77% in 12 epochs (§5.2 "Chain-of-thought"); Table 8 lists "Predict answer first" as 89.77 (−1.15). Training 24 epochs did not help.
- Relative score (§5.1): a text-only GPT-4 judge scores both the candidate and a text-only GPT-4 reference answer (given the ground-truth descriptions) on a 1-10 scale; the table reports the candidate's score relative to the reference.
- Instruction data ablation on LLaVA-Bench (COCO), relative score vs text-only GPT-4 (Table 4), columns Conversation / Detail / Complex / All: Full data 83.1 / 75.3 / 96.5 / 85.1; Detail + Complex 81.5 / 73.3 / 90.8 / 81.9; Conv + 5% Detail + 10% Complex 81.0 / 68.4 / 91.5 / 80.5; Conversation only 76.5 / 59.8 / 84.9 / 73.8; No instruction tuning 22.0 / 24.0 / 18.5 / 21.5.
- LLaVA-Bench (In-the-Wild), Table 5 (mean ± std, three runs), Conversation / Detail / Complex / All: OpenFlamingo 19.3 / 19.0 / 19.1 / 19.1; BLIP-2 54.6 / 29.1 / 32.9 / 38.1; LLaVA 57.3 / 52.5 / 81.7 / 67.3; LLaVA† (re-scored decoding) 58.8 / 49.2 / 81.4 / 66.7. Text claims +29% over BLIP-2 and +48% over OpenFlamingo (§5.1).
- Training cost: 8 × A100; pre-training on CC-595K within 4 hours, fine-tuning on Instruct-158K within 10 hours, fine-tuning on ScienceQA within 4 hours (App. C). Optimiser (App. C, following Vicuna): Adam, no weight decay, cosine learning rate with 3% warmup; FSDP and gradient checkpointing in fine-tuning; BF16 and TF32.

# Applicability

- Use when: a general instruction-following chat/VQA-style interface over a single image is wanted and a CLIP-ViT-L/14 + Vicuna stack is acceptable (§4.1); reasoning-heavy questions where text-only teacher data helps (Table 4 complex-reasoning column).
- Don't use when: dense/fine-grained or high-resolution perception, brand/text reading, or factual grounding is critical (§5.1 Limitations, App. A); the paper provides no localisation outputs.
- Compared against (in the paper): BLIP-2 and OpenFlamingo (Tables 3, 5); GPT-3.5 ± CoT, LLaMA-Adapter, MM-CoT Base/Large, text-only GPT-4 (Table 7). ScienceQA, Table 7 Average: Human 88.40; GPT-3.5 73.97; GPT-3.5 w/ CoT 75.17; LLaMA-Adapter 85.19; MM-CoT Base 84.91; MM-CoT Large 91.68; GPT-4† 82.69; LLaVA 90.92; LLaVA+GPT-4† (complement) 90.97; LLaVA+GPT-4† (judge) 92.53.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| clip | "We develop a large multimodal model (LMM), by connecting the" open-set visual encoder of CLIP with the language decoder Vicuna (§1, C2; continues on the next .txt line) | feeds_into (clip → this model) if a model page is authored | high | LLaVA incorporates CLIP ViT-L/14 as a named, frozen component (§4.1). Intellectual-lineage use, not data-flow. Chronology holds (CLIP 2021 ≤ LLaVA 2023). |
| alayrac2022-flamingo | "Flamingo [2] can be viewed as the GPT-3 moment in the multimodal domain" (§2); LLaVA's "simple projection scheme" contrasted with gated cross-attention in Flamingo (§4.1, "Flamingo [2] and Q-former in BLIP-2 [28]" is on one .txt line) (§4.1); Flamingo-style models "are not explicitly tuned with vision-language instruction data" (§2) | none (Rule C: no build-on; different connector, adjacent method) or compared_with if a page for each exists | low | Paper positions itself as filling the instruction-tuning gap, not as extending Flamingo's architecture. |
| li2023-blip2 | Other LMMs trained on image-text pairs "include BLIP-2 [28], FROMAGe [24], and KOSMOS-1 [20]" (§2); "Q-former in BLIP-2" named as a more sophisticated connector to explore as future work (§4.1); head-to-head on LLaVA-Bench (Table 5) | compared_with | low | Experimental peer comparison only on the authors' own benchmark; paper does not claim to extend BLIP-2. |
| vit / transformer | CLIP ViT-L/14 is the visual encoder; "the last Transformer layer" (§4.1) | none | — | Architectural dependency inherited through CLIP, not a positioning claim. |
| (Vicuna, LLaMA, Alpaca; no paper id registered here) | "As LLaVA is built upon LLaMA, Vicuna, and CLIP" (App. A); Vicuna chosen as the LLM in §4.1 | none (no Atlas target) | — | Named in prose only; not registered paper ids. |
| visual prompt tuning (ref [23]) | "is different from visual prompt tuning [23]" (§2) | none (Rule B) | — | Different problem (parameter-efficient adaptation). |

# Connections

- Builds on: [radford2021-clip] (visual encoder), LLaMA/Vicuna/Alpaca (cited, not registered here), GPT-4/ChatGPT (data generation teacher).
- Contemporaries cited: [alayrac2022-flamingo], [li2023-blip2].
- Enables: the follow-up named in the paper's conclusion, "improved baselines with visual instruction tuning" (ref [32]); not registered here.
- Refutes / supersedes: none claimed.

# Atlas update plan

## NEW: llava
Type: model
Category: vision-language / multimodal LLM (domain candidate: representation-learning or a new vision-language domain — check the domain enum at authoring time).
Primary source: this paper (liu2023-llava)
Page criterion: model with a distinct architecture (frozen CLIP encoder + linear projection + LLM), a distinct data recipe (GPT-assisted instruction generation, 158K), and widely used implementations; it clears the model-page bar (note's inference). The authoring step must check the model-page requirement for verified-license implementations (not read here).
- Motivation: lack of vision-language instruction data; language-only vision models have a "fixed interface" (§1, §3).
- Architecture: Eq. 1 projection, Vicuna LLM, frozen CLIP ViT-L/14, grid features before or after the last layer considered (§4.1; before-last chosen for the ScienceQA model, Table 8).
- Training: two-stage recipe, hyperparameters (§5, App. C), Eqs. 2–3, filtered CC3M 595K (App. E: noun-phrase frequency thresholds 3 and 100).
- Data: 158K = 58K conversation + 23K detailed description + 77K complex reasoning (§3).
- Assessment: Tables 4, 5, 7, 8; limitations ("bag of patches", hallucination).
- Prerequisites to propose: clip, vit, transformer, attention-mechanism (all exist on disk).
- Relations (proposal only, unconfirmed): clip feeds_into llava (authored on the clip side or per Rule C chronology); li2023-blip2 / alayrac2022-flamingo: no edge until confirmed against their notes.

## UPDATE: clip
Section: Relations / Remarks
- Add that LLaVA uses the frozen CLIP ViT-L/14 as its visual encoder (§4.1) — only if the user confirms the `feeds_into` row above.

# Provenance

All locators are to the arXiv v2 cache (11 Dec 2023, NeurIPS 2023 camera-ready) of 2304.08485 (`docs/papers/.cache/liu2023-llava.{html,txt,pdf}`); equations transcribed from the LaTeX in the html cache.

- Abstract: "first attempt to use language-only GPT-4"; 85.1%; 92.53%.
- §1 Introduction: contributions; "the first attempt to extend instruction-tuning to".
- §2 Related Work: Flamingo/BLIP-2/OpenFlamingo positioning; visual prompt tuning contrast.
- §3: data generation, 158K split (58K/23K/77K), GPT-4 vs ChatGPT quality ablated "in our early experiments", seed examples "the only human annotations we have".
- §4.1: Eq. (1); Figure 1 architecture. §4.2: Eqs. (2), (3); Table 2; two-stage training.
- §5: Table 3 qualitative; training setup (8 A100; pre-train 1 epoch, lr 2e-3, batch 128 on CC-595K; fine-tune 3 epochs, lr 2e-5, batch 32 on LLaVA-Instruct-158K). "80K unique images" in §5.1.
- §5.1: LLaVA-Bench (COCO) = 30 COCO-Val-2014 images x 3 question types = 90 questions; LLaVA-Bench (In-the-Wild) = 24 images, 60 questions; Tables 4, 5, 6; Limitations paragraph.
- §5.2: ScienceQA (21k questions; splits 12726/4241/4241); LLaVA run with 12 epochs, features before last layer, reason-then-answer; Tables 7, 8.
- §6 Conclusion; App. A Broader Impact; App. C Training Details (4h / 10h / 4h); App. E Data (CC3M filtering, ~595K pairs).
- Cache check: the .txt wraps sentences across lines, so some verbatim quotes above were located on a single line only in part (flagged inline where a quote spans lines).
