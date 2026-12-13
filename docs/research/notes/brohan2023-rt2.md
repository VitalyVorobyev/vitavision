---
paper_id: brohan2023-rt2
title: "RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control"
authors: [A. Brohan, N. Brown, J. Carbajal, Y. Chebotar, X. Chen, K. Choromanski, T. Ding, D. Driess, A. Dubey, C. Finn, P. Florence, C. Fu, M. G. Arenas, K. Gopalakrishnan, K. Han, K. Hausman, A. Herzog, J. Hsu, B. Ichter, A. Irpan, N. Joshi, R. Julian, D. Kalashnikov, Y. Kuang, I. Leal, L. Lee, T.-W. E. Lee, S. Levine, Y. Lu, H. Michalewski, I. Mordatch, K. Pertsch, K. Rao, K. Reymann, M. Ryoo, G. Salazar, P. Sanketi, P. Sermanet, J. Singh, A. Singh, R. Soricut, H. Tran, V. Vanhoucke, Q. Vuong, A. Wahid, S. Welker, P. Wohlhart, J. Wu, F. Xia, T. Xiao, P. Xu, S. Xu, T. Yu, B. Zitkovich]
year: 2023
url: https://arxiv.org/pdf/2307.15818
created: 2026-12-13
relevant_atlas_pages: [vit, clip, flamingo, llava, transformer, attention-mechanism, visual-servoing, hand-eye-calibration]
---

Edition: arXiv v1 (28 Jul 2023), `.txt` read in full; tables copied from the `.txt` Appendix H (clean, no OCR noise in tables).

# Setting

Closed-loop robot manipulation conditioned on a camera image and a natural-language instruction. Input: robot camera image + text task description in VQA format "Q: what action should the robot take to [task instruction]? A:" (§3.2). Output: a string of action tokens (integer tokens for PaLI-X, overwritten least-frequent tokens for PaLM-E) that is de-tokenized into an end-effector command (Fig. 1, §3.2). Action space: 6-DoF positional and rotational end-effector displacement, gripper extension level, and a discrete episode-termination command (§3.2). Experiments use "7DoF mobile manipulator" (§4); no calibrated camera is required (§2, quoted below). Robot data is the RT-1 demonstration set (13 robots, 17 months, office kitchen; §4, App. B).

# Core idea

Express robot actions as text tokens and fine-tune an existing vision-language model (VLM) on robot trajectories together with its original web vision-language data, so that one set of weights answers VQA and emits actions. The resulting category is called vision-language-action (VLA) models; the instantiated family is RT-2 (§1).

- Action encoding follows RT-1: all continuous dimensions (everything except termination) are discretized into 256 uniform bins, so an action is "8 integer numbers" (§3.2). The target string is "terminate Δpos𝑥 Δpos 𝑦 Δpos𝑧 Δrot𝑥 Δrot 𝑦 Δrot𝑧 gripper_extension" with values space-separated; example "1 128 91 241 5 101 127" (§3.2).
- Token binding: PaLI-X has a unique token for each integer up to 1000, so bins map to the matching integer tokens; PaLM-E does not, so the 256 least frequently used tokens are overwritten as the action vocabulary (§3.2). The paper notes this overwriting is a form of symbol tuning (Wei et al., 2023) (§3.2).
- Co-fine-tuning: robot data and original web data are mixed; "balance the ratios" by raising the sampling weight on the robot dataset (§3.2). Robot data is about 50% of the mixture for RT-2-PaLI-X and about 66% for RT-2-PaLM-E (App. B).
- Output constraint: when prompted with a robot-action task, sampling is restricted to valid action tokens; on ordinary vision-language tasks the full vocabulary stays available (§3.2).
- No new parameters: VLMs "are trained without any new parameters to" (§1). Loss: next-token prediction, which "corresponds to the behavior cloning loss in robot learning" (App. E).
- Backbones: RT-2-PaLI-X built from PaLI-X 5B and 55B (App. D describes PaLI-X as a ViT-22B image encoder plus a 32B-parameter, 50-layer UL2-like encoder-decoder, i.e. the 55B configuration; the 5B configuration is not described); RT-2-PaLM-E from PaLM-E 12B (decoder-only LLM; ViT-4B visual model; App. D). Language-Table variant: PaLI-3B with ViT-G/14 (2B) and UL2-3B (App. D).
- Chain-of-thought variant: fine-tune RT-2 (PaLM-E) "for just a few hundred gradient steps" on data augmented with a natural-language "Plan" step preceding the action tokens, e.g. "Instruction: I'm hungry. Plan: pick rxbar chocolate. Action: 1 128 124 136 121 158 111 255." (§4.4). Evidence is qualitative (Fig. 7, Fig. 10).
- Deployment: the model is served from a multi-TPU cloud service queried over the network; 55B runs at 1-3 Hz, the 5B model at about 5 Hz (§3.3).

# Claimed contributions

- C1: "Our main contribution is RT-2, a family of models derived from fine-tuning large vision-" language models trained on web-scale data to act as generalizable, semantically aware robotic policies (§1)
- C2: A simple recipe: express actions as text tokens in the same training set as natural-language tokens ("we propose a simple, general recipe to achieve this goal", Abstract; §3.2). The category is named vision-language-action (VLA) models (§1).
- C3: Co-fine-tuning on robot plus web data as "a key technical detail of the training recipe" over naive robot-only fine-tuning (§3.2; ablation §4.3, Table 6).
- C4: Evaluation: "6k evaluation trials" (Abstract); "RT-2 enable significant improvements to" and emergent capabilities inherited from web pretraining (§1).
- C5: Scale of real-time control: "To the best of our knowledge, our model is the largest ever, by over an order" of magnitude, used for direct closed-loop robotic control (§3.3).
- C6: Chain-of-thought with a plan step "allows RT-2 to perform multi-stage semantic reasoning" (Abstract; §4.4, qualitative).

# Assumptions

1. Hard: a VLM that emits free-form text tokens and can be fine-tuned is available; the paper lists this as a limitation: "only a small number of generally available VLM models" (§5).
2. Hard: an action space expressible as a short vector of uniformly-binned scalars (256 bins per dimension, §3.2); the Language-Table variant instead uses integer setpoints in {-10..+10} per axis (§4.1).
3. Hard: the large model must be hosted off-robot; "It is infeasible to" (§3.3).
4. Soft: robot data are instruction-annotated trajectories in the RT-1 format (verb + object nouns; §4).
5. Hard for novel skills: the robot data must contain the physical skill; web data does not add motions (§5).

# Failure regime

- No new physical skills: "robot does not acquire any ability to perform new motions" (§5); skills remain within the robot-data distribution.
- Poor at (App. G): grasping by specific parts such as a handle; novel motions beyond robot data (wiping with a towel, tool use); dexterous or precise motions (folding a towel); extended reasoning with multiple layers of indirection.
- Language-Table: fails to generalize to unseen object dynamics (pen rolls off the table; banana's centre of mass far from contact) (App. G, Fig. 9).
- Training a 5B PaLI-X from scratch on robot data (no VLM weights) gives "very poor performance" (§4.3; Table 6 average 9).
- Inference rate: 1-3 Hz for 55B; high-frequency control "may become a major bottleneck" (§3.3, §5).

# Numerical sensitivity

- Discretization: 256 uniform bins per continuous dimension (§3.2); the paper does not report a sweep over bin count or range (not stated).
- Training hyperparameters (App. E): RT-2-PaLI-X-55B lr 1e-3, batch 2048, 80K steps; RT-2-PaLI-X-5B same lr/batch, 270K steps; RT-2-PaLM-E-12B lr 4e-4, batch 512, 1M steps; RT-2-PaLI-3B (Language-Table) lr 1e-3, batch 128, 300K steps. Other hyperparameters adopted from the PaLI-X and PaLM-E papers (§4).
- Evaluation variance: emergent evals were A/B tested with all four models run one after another under identical conditions; each instruction run 5 times (§4.2, App. F.2); unseen-generalization instructions (Table 4) were run 1-5 times each, depending on set size (App. F.2).
- Table 6 vs Table 4: the RT-2-PaLI-X-55B co-fine-tuning row shows Average 63 in Table 6, while the same model's Unseen Average in Table 4 is 62; the per-column values in both tables (70, 62, 96, 48, 63, 35) are identical, whose mean is about 62.3 (note's inference: a rounding or typo discrepancy; the paper does not comment).

# Applicability

- Use when: a language-conditioned manipulation policy needs semantic and visual generalization (novel objects, backgrounds, environments, symbolic or relational instructions) and a large VLM can be served remotely.
- Don't use when: low-latency or on-board high-frequency control is required (§3.3, §5); novel dexterous motions are required (App. G).
- Compared against (all with the same robot data, App. C): RT-1, VC-1, R3M, MOO; open-source Language-Table baselines BC-Zero, RT-1, LAVA (Table 1).

Results (Appendix tables, copied from `.txt`):

| Model (Table 4) | Seen | UnObj easy/hard | UnBg easy/hard | UnEnv easy/hard | Unseen Avg |
|---|---|---|---|---|---|
| R3M | 45 | 32/14 | 13/9 | 0/2 | 12 |
| VC-1 | 63 | 34/10 | 13/3 | 0/0 | 10 |
| RT-1 | 92 | 31/43 | 71/9 | 26/14 | 32 |
| MOO | 75 | 58/48 | 38/41 | 19/3 | 35 |
| RT-2-PaLI-X-55B | 91 | 70/62 | 96/48 | 63/35 | 62 |
| RT-2-PaLM-E-12B | 93 | 84/76 | 75/71 | 36/33 | 62 |

Caveat (Table 4 footnote 1): PaLM-E-12B's original pre-training mixture includes robot images for high-level VQA planning that can be similar to the generalization-scenario images, though none include low-level actions.

Emergent evaluation (Table 5, averages): VC-1 symbol 11 / reasoning 10 / person 13 / overall 11; RT-1 16 / 16 / 20 / 17; RT-2-PaLI-X-55B 82 / 46 / 53 / 60; RT-2-PaLM-E-12B 36 / 43 / 43 / 40. Math sub-column: PaLI-X 25, PaLM-E 35 (Table 5). Text: "our best RT-2-PaLI-X model achieving more than 3x average success rate" (§4.2).

Ablation (Table 6, Average): PaLI-X 5B from scratch 9; 5B fine-tuning 42; 5B co-fine-tuning 44; 55B fine-tuning 52; 55B co-fine-tuning 63 (see discrepancy above).

Language-Table (Table 1, success): BC-Zero 72 ± 3; RT-1 74 ± 13; LAVA 77 ± 4; RT-2-PaLI-3B 90 ± 10.

Seen-task statement: "tasks is similar between the RT-2 models and RT-1" (§4.1; Table 4: 91, 93 vs 92). Unseen: both RT-2 instantiations perform similarly, "resulting in ∼2x improvement over the next two baselines, RT-1 and MOO, and ∼6x better than the other baselines" (§4.1).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| brohan2023-rt1 (RT-1; sibling note, no page) | "We instantiate VLA models by building on the protocol proposed for RT-1 (Brohan et al.," 2022), "using a similar dataset, but expanding the model to use a large vision-language backbone." (§1) | none (no RT-1 page yet; if a page appears: feeds_into RT-1 -> RT-2, A's year 2023 <= B's 2023, uses action discretization and dataset as named building blocks) | medium | Action discretization "We base our action encoding on the discretization" (§3.2). Ordering/direction to be confirmed against the RT-1 note. |
| driess2023-palme (PaLM-E; sibling note, no page) | "to act as VLA models: PaLI-X (Chen et al., 2023a) and PaLM-E (Driess et al., 2023). We will refer" (§3.1) | none (no PaLM-E page yet; later feeds_into PaLM-E -> RT-2) | medium | RT-2-PaLM-E is a backbone instantiation; PaLI-X has no paper id registered in this index. |
| planning with LLM/VLM (SayCan, PaLM-E) | such methods "taking the role of a state machine" that parses commands into primitives for separate low-level controllers (§1) | none (positioning against a paradigm, not a pairwise page relation) | low | Cross-paradigm contrast; cited works Ahn et al. 2022, Driess et al. 2023, Vemprala et al. 2023. |
| CLIPort, MOO (no paper ids) | "incorporate significant structure into the policy that limits their applicability" (said of CLIPort and MOO, §2); "Notably, our work does" / "not rely on a restricted 2D action space and does not require a calibrated camera" (§2) | none (no pages) | n/a | MOO is also a quantitative baseline (Table 4). |
| Reed et al. 2022, "A generalist agent" (no id) | prior alternative of designing new VLA architectures from scratch (Reed et al., 2022) is contrasted with VLMs "are trained without any new parameters to" output text-encoded actions (§1) | none (no page) | n/a | Contrast only. |
| flamingo | cited among VLMs of the visual language models of the form {vision, text} -> {text} category the paper focuses on (§2; Alayrac et al., 2022) | none (Rule B/data-flow: a related-work citation, no build-on claim) | n/a | |
| clip / radford2021-clip | "(1) representation-learning models, e.g. CLIP (Radford" et al., 2021) learn common embeddings; the paper states of the {vision, text} -> {text} category "In this work, we focus on the latter category (Alayrac" (§2) | none | n/a | The paper positions away from this category. |
| llava | mentioned in Limitations as a hoped-for open model: "more open-sourced models will become available (e.g. https://llava-vl.github.io/)" (§5) | none | n/a | Not a relation to RT-2's construction. |

# Connections

- Builds on: [brohan2023-rt1, driess2023-palme]. Stated, strong: RT-1 (protocol, dataset, action discretization), PaLM-E and PaLI-X (backbones).
- Enables: not stated by the paper (§5 only expresses hope for open-source VLMs and distillation/quantization).
- Refutes / supersedes: none stated. Performance on seen tasks is "similar" to RT-1 (§4.1).
- Atlas context (note's inference): the ViT image encoders inside PaLI-X and PaLM-E tie to the `vit` page; the paper itself names ViT-22B, ViT-4B and ViT-G/14 (App. D) but does not describe ViT.

# Atlas update plan

Atlas role: new page candidate (model); no existing page cites this paper.

## NEW: rt-2
Type: model
Category: ? (domain not fixed here; the schema category must be chosen from the deep-model-page options at authoring time; likely a new robotics/VLA domain or existing representation-learning)
Primary source: this paper
- Motivation: VLMs reason on semantics while robots need grounded low-level actions; prior LLM/VLM-in-robotics works act as high-level planners (§1).
- Architecture: action as 8 integers, 256 bins per continuous dimension, string target format, token binding for PaLI-X vs PaLM-E, output vocabulary constraint (§3.2); backbone sizes (App. D).
- Training: co-fine-tuning, robot fraction about 50% / 66%, hyperparameters (App. B, E), next-token loss.
- Inference: cloud TPU serving, 1-3 Hz (55B), about 5 Hz (5B) (§3.3).
- Assessment: Table 4/5/6 numbers above; Table 6 vs Table 4 55B average discrepancy (63 vs 62) should be handled carefully, citing the Table 4 figure or stating both; limitations (§5, App. G); chain-of-thought is qualitative.
- Implementations: none released as far as the paper states (the paper cites a project website only); verify at drafting time, do not assume.
- Relations at drafting time: only edges confirmed by sibling notes (RT-1, PaLM-E) once those pages exist; no edge to clip, flamingo, llava from this paper's own text (see table).
- Prerequisites: transformer, attention-mechanism, vit (for the encoder), plus a page for the VLM family where available (note's inference).

Not proposed: a standalone concept page for VLA models from this note alone; the survey-concept rule requires at least 3 surveyed methods with research notes and a decision table, which can be revisited when the wave-7 sibling notes (RT-1, PaLM-E, Octo, OpenVLA, pi0, Diffusion Policy) are all in place.

# Provenance

- Abstract: co-fine-tuning, action-as-text, "6k evaluation trials".
- §1: contributions, RT-1 protocol statement, "without any new parameters", "up to 55B parameters".
- §2: related work and CLIPort/MOO positioning ("not rely on a restricted 2D action space and does not require a calibrated camera"; "action-only model layer components" sentence).
- §3.1: PaLI-X and PaLM-E adaptation. §3.2: action discretization, token mapping, string format, co-fine-tuning, output constraint. §3.3: real-time inference, 55B/5B rates.
- §4: baselines, training data, Language-Table (Table 1); §4.1 Fig. 4 / Table 4; §4.2 Fig. 6a / Table 5; §4.3 Fig. 6b / Table 6; §4.4 chain-of-thought (Fig. 7). §5 limitations.
- App. B datasets and mixture fractions; App. C baselines; App. D architectures; App. E training details; App. F evaluation instructions (Tables 2, 3); App. G failure cases; App. H.1-H.3 Tables 4-6.
- Equations: none in the paper (action string template is a format, not a numbered equation). Constants recorded: 256 bins, 8 integers, 1-3 Hz, 5 Hz, 55B/5B/12B/3B, ViT-22B/4B/G-14, learning rates and batch sizes (App. E), robot data fraction 50%/66% (App. B), 13 robots / 17 months (§4).
