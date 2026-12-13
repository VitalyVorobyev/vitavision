---
paper_id: driess2023-palme
title: "PaLM-E: An Embodied Multimodal Language Model"
authors: ["D. Driess", "F. Xia", "M. S. M. Sajjadi", "C. Lynch", "A. Chowdhery", "B. Ichter", "A. Wahid", "J. Tompson", "Q. Vuong", "T. Yu", "W. Huang", "Y. Chebotar", "P. Sermanet", "D. Duckworth", "S. Levine", "V. Vanhoucke", "K. Hausman", "M. Toussaint", "K. Greff", "A. Zeng", "I. Mordatch", "P. Florence"]
year: 2023
url: https://arxiv.org/pdf/2303.03378
created: 2026-12-13
relevant_atlas_pages: [vit, transformer, attention-mechanism, flamingo, blip-2, llava, clip, self-supervised-learning]
---

Source edition: arXiv v1 (6 Mar 2023), the cached `.pdf`/`.txt`/`.html`. The `.txt` is a two-column
pdftotext dump with interleaved columns; tables were cross-checked against the `.html`.
Section/table/equation numbers below are those of v1.

# Setting

Problem class: grounding a pre-trained decoder-only LLM in continuous sensor observations so that
one model handles embodied reasoning (planning for robots, embodied VQA), general vision-language
tasks (VQA, captioning) and language-only tasks. Inputs are "multi-modal sentences" (§3): text
tokens interleaved with embeddings of images, object-centric scene representations, or state
vectors. Output is text generated autoregressively: an answer, or a sequence of decisions (a plan
of low-level skills) in textual form (§3). For control, the paper assumes "a low-level policy or
planner that" can translate those decisions into low-level actions and uses prior low-level
policies "directly without modification" (§3); PaLM-E is the high-level policy inside a
control loop that replans from new observations (§3).

# Core idea

Inject continuous observations into the language embedding space $X \subset \mathbb{R}^k$ of a
pre-trained LLM by a learned encoder $\phi : O \to X^q$ (q vectors per observation), and place
those vectors among embedded text tokens "dynamically within the surrounding text" rather than at
fixed positions (§3). The LLM is PaLM (decoder-only); the model is trained end-to-end on a mixture
of robot and internet-scale vision-language data (§5). Text tokens are embedded by $\gamma : W \to X$,
$x_i = \gamma(w_i) \in \mathbb{R}^k$, with $|W| = 256\,000$ (§3).

Equations (as in the paper):

- Eq. (1), §3: $p(w_{1:L}) = \prod_{l=1}^{L} p_{\text{LM}}(w_l \mid w_{1:l-1})$.
- Eq. (2), §3: $p(w_{n+1:L} \mid w_{1:n}) = \prod_{l=n+1}^{L} p_{\text{LM}}(w_l \mid w_{1:l-1})$
  (prefix conditioning).
- Eq. (3), §3: $x_i = \gamma(w_i)$ if $i$ is a text token, $x_i = \phi_j(O_j)_i$ if $i$ corresponds to
  observation $O_j$. A single observation is usually encoded into multiple embedding vectors.
- Unnumbered, §4 (state): MLP $\phi_{\text{state}}$ maps a state vector $s \in \mathbb{R}^S$ into
  the language embedding space.
- Unnumbered, §4 (ViT): $\tilde{x}_{1:m} = \tilde{\phi}_{\text{ViT}}(I) \in \mathbb{R}^{m \times \tilde{k}}$,
  projected by a learned affine map $\psi$: $x_i = \phi_{\text{ViT}}(I)_i = \psi(\tilde{\phi}_{\text{ViT}}(I)_i)$;
  $\tilde{k}$ need not equal $k$.
- Unnumbered, §4 (object-centric ViT): with ground-truth instance masks $M_j$,
  $x^j_{1:m} = \phi_{\text{ViT}}(M_j \circ I)$.
- Unnumbered, §4 (OSRT): slots $o_j = \bar{\phi}_{\text{OSRT}}(I_{1:v})_j \in \mathbb{R}^{\bar{k}}$,
  each projected by an MLP $\psi : \mathbb{R}^{\bar{k}} \to \mathbb{R}^{m \times k}$ into
  $x^j_{1:m}$ (several embeddings per object).
- Unnumbered, §5 (loss): dataset $D = \{(I^i_{1:u_i}, w^i_{1:L_i}, n_i)\}_{i=1}^N$; the prefix is the
  text up to index $n_i$ (multi-modal sentence), the target is text only; the loss is cross-entropy
  "averaged over the individual non-prefix tokens" $w^i_{n_i+1:L_i}$.

Encoders studied (§4): state MLP; ViT (ViT-4B, ViT-22B, and ViT with TokenLearner trained from
scratch); object-centric ViT on masked images; OSRT (Object Scene Representation Transformer,
3D-aware, unsupervised object slots learned by a novel-view-synthesis task). Entity referrals (§4):
for object-centric representations such as OSRT, each object's multimodal tokens are labelled in the prompt ("Object 1 is <obj 1>. ... Object j is <obj j>.") so the
output can reference `obj_j`. Three components in most architectures: encoder $\tilde\phi$,
projector $\psi$, LLM $p_{\text{LM}}$ (§5). The "frozen LLM" variant trains only the encoders (and
$\psi$; for OSRT the slot representation is also frozen), described as "input-conditioned
soft-prompting" (§5).

Model sizes (§5): PaLM 8B, 62B, 540B; "8B LLM combined with a 4B ViT" = PaLM-E-12B; 62B + 22B ViT =
PaLM-E-84B; 540B + 22B ViT = PaLM-E-562B.

# Claimed contributions

Verbatim-anchored to the Introduction (§1, final paragraph, items numbered in the paper):

- C1: "(1) propose" and demonstrate "that a generalist, transfer-learned, multi-" embodiment
  decision-making agent can be trained by mixing embodied data into the training of a multimodal
  large language model (§1).
- C2: "(2)" current state-of-the-art general-purpose visual-language models out-of-the-box
  (zero-shot) "do not well address embodied reasoning" problems, yet "it is possible to train a
  competent general-purpose" visual-language model that is also an efficient embodied reasoner (§1).
- C3: "(3) introduce novel architectural ideas such as neural scene rep-" resentations and
  entity-labeling multimodal tokens (§1).
- C4: "(4) show that PaLM-E is also a quantitatively compe-" tent vision and language generalist (§1).
- C5: "(5) demonstrate" that "scaling the language model size enables multimodal" finetuning with
  less catastrophic forgetting (§1).
- Also claimed in §1: PaLM-E-562B is, "to our knowledge", the largest vision-language model
  reported (quote is split across the two columns in the `.txt`; paraphrase), and achieves
  state-of-the-art on OK-VQA without task-specific finetuning.

# Assumptions

1. Hard: a low-level policy or planner with a small language-conditioned skill vocabulary exists
   and executes the generated text steps (§3). PaLM-E "must determine on its own which skills are
   available based on the training data and the prompt, and no other mechanism is used to
   constrain or filter its outputs" (§3).
2. Hard for entity referrals: the low-level policies "operate on these tokens as well" (§4).
3. Hard for the object-centric ViT: ground-truth instance masks are available (§4); OSRT does not
   need them but is trained on in-domain data via novel view synthesis (§4).
4. Soft: the pre-trained LLM supplies planning and world knowledge; the paper reports pre-training
   helps most in the low-data and out-of-distribution regimes (§6.2; low data: Tab. 1, out-of-distribution: Tab. 7).
5. Training data are single-image prompts; multi-image prompting is observed zero-shot (Fig. 2).
6. Plans are closed-loop: each step is decoded, mapped to a low-level policy, and a new observation
   is fed back (§3, §6.4).

# Failure regime

- Frozen LLM on robot planning: the paper says the frozen approach "occasionally struggled for
  robotics tasks (Tab. 2)" (§7). Tab. 2, Task 1, 40 demos: frozen 20.0 vs unfrozen 80.0; Task 2: 36.3
  vs 57.5; Task 3 (80 demos): 29.4 vs 50.0 (12B, full mixture, no task finetune).
- Generic VLMs: PaLI zero-shot "not able to solve the tasks" in TAMP (§6.2); zero-shot PaLI and
  SayCan score 0.0 on the easiest Language-Table task (Tab. 2).
- ViT inputs with little data: ViT+TL (object-centric, GT) and ViT-4B single-robot (non-object-centric) do not perform well on
  planning with 1% data (Tab. 1: p1/p2 24.0/14.7 for ViT+TL; 30.6/32.9 for ViT-4B single robot).
- Scaling to more objects than trained on (Tab. 7: trained on the 96,000-scene TAMP-only set, not the 1% mixture; §6.2): state input without LLM pre-training drops from p1/p2
  97.2/95.5 (3-5 objects) to 56.5/34.3 (6 objects) and 24.6/6.7 (8 objects); with pre-training
  95.3/81.4 and 91.3/89.3 (Tab. 7). Out-of-distribution tasks (6 objects; objects referenced by color although training referenced them by entity tokens obj_j, Tab. 7 caption): 8B LLM without
  pre-training 0 on q2, q3, p1, p2; 8B pre-trained 49.3/89.8 on q2/q3 and 28.2/15.7 on p1/p2; 62B
  88.1 on q4 vs 68.5 for 8B (Tab. 7, §6.2).
- Catastrophic forgetting of language ability in small unfrozen models: for the smallest model (PaLM-E-12B) 87.3% of
  NLG performance (relative) degraded versus 3.9% for PaLM-E-562B (§6.6, Fig. 6); Tab. 8 NLG deltas
  -87.3% / -61.6% / -3.8% for 12B / 84B / 562B.
- Scope limitations: robot results beyond sim are largely qualitative for long-horizon mobile
  manipulation ("We qualitatively evaluated the model in a real kitchen", §6.4).
- ViT+TL (obj. centric) p1 = 9.2 in Tab. 7 (3-5 objects) stands out against its p2 = 94.5; possibly a
  typo in the paper? (flagged, not resolved).

# Numerical sensitivity

Not a numerical-conditioning paper. Relevant scale/regime facts:

- Embodied share of the "full mixture": "only 8.9% of the full mixture is embodied data" (§5);
  Tab. 6: Mobile Manipulator 3.1%, Language Table 4.2%, TAMP 1.6% (sum 8.9%); WebLI 52.4%, VQ2A
  13.1%, VQG 5.2%, CC3M 13.1%, Object Aware 5.2%, OKVQA 0.5%, VQAv2 0.5%, COCO 0.5%, Wikipedia
  text 0.5%.
- Control rates (§6.3): PaLM-E emits language subgoals at 1 Hz; the Lynch et al. (2022) low-level
  policy outputs actions at 5 Hz (App. B.2 separately states the interactive-language policy runs
  40 steps at 10 Hz for 4 seconds, so rates differ between the described setups).
- Data volumes: TAMP training set of 96,000 scenes (§6.2); the 1% regime is 320 examples per
  planning task (§6.2, Tab. 1); mobile-manipulation planning data 2912 sequences (§6.4); 100
  long-horizon tasks with a single training example each for one-shot Language-Table finetuning
  (§6.3).
- Dimensionality: ViT embedding dimension $\tilde k$ generally differs from $k$, hence the learned
  affine projector (§4).
- Precision/dtype and tokens-per-image counts (m, q): ? not stated in the main text.

# Applicability

- Use when: a high-level, language-level planner must reason over images or scene state and sit on
  top of a library of language-conditioned skills; one model across embodiments and general VQA is
  desired (§1, §7).
- Don't use when (per the paper): direct low-level action output is needed (PaLM-E generates text
  decisions only; "we assume that there exists a low-level policy", §3); frozen-LLM training
  occasionally underperforms on robotic tasks (§7).
- Compared against (in the paper): SayCan with oracle affordances, PaLI (zero-shot), CLIP-FT /
  CLIP-FT-hindsight (Xiao et al. 2022), QT-OPT thresholding, Frozen (Tsimpoukelli et al. 2021),
  Flamingo and PaLI as task-specific finetuned baselines (Flamingo's OK-VQA is 32-shot) (Tab. 1, 2, 4, 5).

Headline results (copied from tables):

- Tab. 1 (TAMP, 1% data, LLM frozen except in the non-pre-trained state model), planning p1 / p2 success: SayCan (oracle) 38.7 / 33.3; State
  (GT), no LLM pre-train 45.0 / 46.1; State (GT) pre-trained 55.9 / 49.7; ViT+TL 24.0 / 14.7; ViT-4B
  single robot 30.6 / 32.9; ViT-4B full mixture 74.1 / 74.6; OSRT (no VQA) 71.9 / 75.1; OSRT
  82.5 / 76.2. Embodied VQA q2 for OSRT 98.2, q3 100.0, q4 93.7.
- Fig. 4 (TAMP, 1% data, PaLM-E-12B, mean of p1, p2): LLM finetune, full mixture 94.9%; LLM
  finetune, single robot 48.6%; without pretraining 42.9%; LLM frozen full mixture 74.3%; LLM frozen
  single robot 31.8% (values read from the figure text in the `.txt`).
- Tab. 2 (Language-Table, 12B, 40 demos, columns Task 1 / Task 2 / Task 3 with full mixture, no
  task finetune, LLM unfrozen): 80.0 / 57.5 / 50.0; 84B: 90.0 / 53.8 / 64.4; single robot trained from scratch with
  finetune: 50.0 / 2.5 / 28.3 (the last column is 80 demos for Task 3). Task 1 is validation accuracy on a test set; Tasks 2-3 are success over 80 simulated rollouts (App. B.2).
- Tab. 4 (mobile manipulation, F1, failure detection / affordance): PaLI zero-shot 0.73 / 0.62;
  CLIP-FT-hindsight 0.89 / -; QT-OPT - / 0.63; PaLM-E-12B single robot, pretrained, frozen
  0.91 / 0.78; full mixture, pretrained, frozen 0.91 / 0.87; full mixture, pretrained, unfrozen
  0.77 / 0.91.
- Tab. 5: PaLM-E-562B generalist: VQAv2 test-dev 80.0, OK-VQA val 66.1, COCO Karpathy test 138.7;
  PaLM-E-12B generalist 76.2 / 55.5 / 135.0; Flamingo finetuned 82.0 / 57.8 (OK-VQA is 32-shot,
  not finetuned) / 138.1; PaLI 84.3 / 64.5 / 149.1; PaLM-E-12B frozen 70.3 / 51.5 / 128.0;
  Tsimpoukelli et al. 2021 frozen 48.4 VQAv2. Table prints "PaLM-E-66B" in the finetuned block
  while the text defines only PaLM-E-12B/84B/562B and never defines 66B (it would fit a 62B LLM + 4B ViT, but the paper does not say so).
- §2 claims the approach "outperforms Frozen by more than 45% on the VQAv2 benchmark"; the
  nearest table numbers are 76.2 vs 48.4 (generalist 12B) or 70.3 vs 48.4 (frozen 12B); the 45%
  matches the relative gain of the like-for-like frozen-LLM row, 70.3/48.4 = 1.452 (+45.2%); the generalist row gives 76.2/48.4 = 1.574 (+57.4%) (note's
  inference; the paper does not say which row it used).
- §6.6, Tab. 8 (21 language benchmarks): avg NLU delta -15.0% (12B), -4.3% (84B), +0.4% (562B);
  avg NLG delta -87.3%, -61.6%, -3.8%.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| flamingo | "Alayrac et al. (2022) augments pretrained language" models with "a mechanism to directly attend to a single con-" text image; "In contrast, PaLM-E represents images and" "text as “multimodal sentences” of latent vectors, allowing" "it to process multiple images in a flexible way within any" part of a sentence (§2). Flamingo is also listed as a task-specific finetuned baseline in Tab. 5. | none (different mechanism, earlier work; no supersession claim) | low | Paper contrasts the integration mechanism. Rule C would allow `compared_with` only as a practitioner choice; the paper gives no choose-between guidance. Orchestrator decision. The "single context image" wording is PaLM-E's; Flamingo itself trains on interleaved text and images, so do not repeat it as a fact about Flamingo. Chronology: Flamingo (arXiv Apr 2022) precedes PaLM-E. |
| vit (dosovitskiy2020-vit) | "Vision Transformer (ViT). ViT" ... "is a transformer architecture mapping an image I" into token embeddings (§4); ViT-4B and ViT-22B encoders are used. | feeds_into (vit -> PaLM-E, if PaLM-E gets a page) | medium | The ViT is a named component (and ViT-22B is from Dehghani et al. 2023, not the original ViT paper). Chronology satisfied (2020 <= 2023). Component use, not an extension of ViT by the paper. |
| Frozen (Tsimpoukelli et al. 2021; not registered, no page) | "More closely related to our work is" Frozen "where vision encoder" "parameters are optimized via backpropagation through a" frozen LLM; "Inspired by this work, we" investigate "the design in a broader scope" and "our proposed approach empirically outperforms" Frozen (§2). | none (no page; id not in index.yaml) | high (as a stated claim) | Record by name only. |
| Gato (Reed et al. 2022; not registered) | "perhaps most similar is" "the approach proposed in Gato (Reed et al., 2022) which," "like PaLM-E, is a generalist multi-embodiment agent." (§2) | none (no page) | high (as stated claim) | Different output (Gato outputs actions); paper claims PaLM-E shows positive transfer across tasks. |
| brohan2023-rt1 | "The low-level policies are from" "RT-1 (Brohan et al., 2022)" (§6.4; phrase is split over lines in `.txt`) | none (data-flow; PaLM-E uses RT-1 as a low-level skill executor) | high (as stated usage) | RT-1 is a component of the control loop, not the idea PaLM-E is built on. |
| SayCan (Ahn et al. 2022; not registered) | "limited in that the LLM itself is only provided with textual" input, "which is insufficient for many tasks where the geo-" metric configuration of the scene is important (§1); SayCan is the baseline "supplied with oracle affordances" (§6). | none (no page) | high (as stated claim) | PaLM-E mobile manipulation "largely follow[s] the setup in Ahn et al. (2022)" (§6.4). |
| VIMA (Jiang et al. 2022; not registered) | "VIMA (Jiang" "et al., 2022) explores multimodal prompts similar to PaLM-E" ; "In contrast, PaLM-E generates" high-level instructions as text (§2). | none (no page) | high (as stated claim) | |
| PaLI (Chen et al. 2022; not registered) | Baseline "which has not been trained" on embodied robot data (§6) and listed in Tab. 5 (84.3 VQAv2 finetuned). | none (no page) | high | |
| blip-2, llava | not mentioned in the paper (v1) | none | - | Neither is cited. Any relation would originate from their notes, not this one. |

Only the Flamingo and ViT rows concern existing Atlas slugs; both need orchestrator/user
confirmation.

# Connections

- Builds on: [dosovitskiy2020-vit, brohan2023-rt1, alayrac2022-flamingo] (in the sense of the
  paper's citations; Flamingo as related work only). Cited but not registered: Tsimpoukelli et al.
  2021 (Frozen), PaLM (Chowdhery et al. 2022), ViT-22B (Dehghani et al. 2023), OSRT (Sajjadi et al.
  2022a), SayCan (Ahn et al. 2022), PaLI (Chen et al. 2022), TokenLearner (Ryoo et al. 2021).
- Enables: [brohan2023-rt2] (note's inference: same group; relation not stated in this paper, so no
  claim). Verify in the RT-2 note.
- Refutes / supersedes: none stated.

Atlas pages worth linking from a page body: `vit`, `transformer`, `attention-mechanism`,
`flamingo`, `blip-2`, `llava`, `clip` (context for "VLM" comparisons), `self-supervised-learning`.
The paper itself does not cite BLIP-2, LLaVA or SigLIP.

# Atlas update plan

## NEW: palm-e
Type: model
Category: domain `representation-learning` (llava/flamingo precedent; no robotics domain exists in
the current domain list: anomaly-detection, calibration, depth, detection, features, geometry,
representation-learning, segmentation); `arch_family: hybrid`.
Primary source: this paper (driess2023-palme).
Page criterion: met as a model page: a distinct architecture (continuous-observation injection
into a decoder-only LLM, mixed robot/VL training) with its own results and a substantive
technical contribution not on any existing page. Authoring is the orchestrator's decision;
Wave-7 sibling VLA pages (brohan2023-rt1, brohan2023-rt2, octo2024-octo, kim2024-openvla,
black2024-pi0) would cite it.
- Motivation: grounding problem for LLMs; text-only SayCan interface limit; generic VLMs fail on
  embodied reasoning (§1).
- Architecture: Eq. (1)-(3); encoder options (state MLP, ViT-4B/22B, ViT+TL, object-centric ViT,
  OSRT); entity tokens; sizes 12B/84B/562B (§3-§5). Diagram of multi-modal sentence.
- Training: mixture of Tab. 6 (8.9% embodied), loss over non-prefix tokens, frozen vs unfrozen LLM
  (§5).
- Assessment: Tab. 1, Fig. 4, Tab. 2, Tab. 4, Tab. 5, Tab. 8, scaling and forgetting (§6, §7).
  Keep claims scoped to the paper's own evaluations; real-robot long-horizon results are
  qualitative (§6.4).
- Implementations: none verified in this note; the project page https://palm-e.github.io is
  mentioned in the paper for videos only; `noPublicImpl` determination belongs to the page
  authoring step (do not assume).
- Relations: only after confirmation. Candidate: ViT `feeds_into` palm-e (medium); no edge to
  flamingo until confirmed.
- Prerequisites: `transformer`, `attention-mechanism`, `vit`.

## UPDATE: vit
Section: Remarks / Assessment (optional).
- ViT-4B and ViT-22B are used as PaLM-E's image encoder, with a learned affine projection into the
  LLM embedding space (§4). Only after the PaLM-E page exists; otherwise no change.

## UPDATE: flamingo
Section: Assessment (optional).
- Tab. 5 reports Flamingo (task-specific finetuned) 82.0 VQAv2 test-dev vs PaLM-E-562B generalist
  80.0; the table marks Flamingo's OK-VQA 57.8 as 32-shot (not finetuned). Add only with the
  caveat that the settings differ. Not required.

# Provenance

- Setting / control loop: §3 ("Embodying the output: PaLM-E in a robot control loop"), Fig. 1.
- Eq. (1), (2): §3 (Decoder-only LLMs, Prefix-decoder-only LLMs); Eq. (3): §3 (Multi-modal
  sentences); $|W| = 256\,000$: §3 (Token embedding space).
- Encoders (state, ViT, object-centric, OSRT, entity referrals): §4.
- Loss, model sizes, freezing, co-training, 8.9% embodied: §5.
- Environments: §6.1; TAMP: §6.2, Tab. 1, Tab. 7, App. B.1; Language-Table: §6.3, Tab. 2, Tab. 3,
  App. B.2; mobile manipulation: §6.4, Tab. 4, Tab. 9, Tab. 10; VL tasks: §6.5, Tab. 5; language
  tasks: §6.6, Fig. 6, Tab. 8.
- Data mixture: App. A, Tab. 6.
- Contributions: §1 final paragraph; related work: §2.
- Discussion on transfer, data efficiency, frozen vs unfrozen: §7.
- Fig. 4 percentages were read from the figure text extracted into the `.txt`; verify against the
  PDF figure if cited on a page.
