---
paper_id: octo2024-octo
title: "Octo: An Open-Source Generalist Robot Policy"
authors: ["D. Ghosh", "H. Walke", "K. Pertsch", "K. Black", "O. Mees", "S. Dasari", "J. Hejna", "T. Kreiman", "R. Doshi", "C. Xu", "J. Luo", "Y. L. Tan", "L. Y. Chen", "P. Sanketi", "Q. Vuong", "T. Xiao", "D. Sadigh", "C. Finn", "S. Levine"]
year: 2024
url: https://arxiv.org/pdf/2405.12213
created: 2026-12-13
relevant_atlas_pages: [vit, transformer, attention-mechanism, resnet]
---

# Setting

A "generalist robot policy" (GRP): one pretrained network that maps robot observations plus a task
specification directly to low-level actions, for many robots and tasks (§I). Pretraining data are 25
datasets from the Open X-Embodiment dataset (800k trajectories; §I, §III-B, Fig. 3, Table III), all
with image observations and delta end-effector actions (§III-B).

- Inputs: task as a language instruction l or a goal image g; observation sequence o_1..o_H of
  RGB images (third-person and/or wrist camera) (§III-A). Language-free or wrist-camera-free datasets
  are handled by fully masking the missing tokens (§III-A).
- Outputs: a chunk of several consecutive continuous actions (§III-A, "action head" paragraph). Action
  dimensionality is robot-specific; the pretrained head targets delta end-effector control, and a new head
  is attached for other action spaces (§III-A; §IV; App. F, Berkeley Bimanual: 14-dim joint space).
- Downstream use: zero-shot control of robots whose setup matches pretraining data, or finetuning with
  ~100 in-domain demonstrations to new observations/action spaces (§IV).

# Core idea

Octo is a transformer policy pi built from three parts: modality tokenizers, a transformer backbone and
readout heads (§III-A). Tokenizers produce T_l (language), T_g (goal image), T_o (observations); the
backbone returns embeddings e_l, e_g, e_o = T(T_l, T_g, T_o); a readout head R(e) outputs actions a
(§III-A). Language is tokenized and passed through a pretrained t5-base (111M) encoder; images go through
a shallow convolution stack and are split into flattened 16x16 patches (§III-A; App. D). Learnable
position embeddings p are added and tokens are arranged sequentially T_T, T_o,1, T_o,2, ... (§III-A).

The attention pattern is block-wise masked: observation tokens attend causally to same-or-earlier
observation tokens and to task tokens; learned readout tokens T_R,t attend to earlier observation and task
tokens but are not attended to by them, so they only passively read the embeddings (§III-A). The paper
compares them to the [CLS] token in BERT (§III-A). Because inputs/outputs are token blocks, new
observations, tasks or heads can be added at finetuning time by adding position embeddings, a lightweight
encoder or a new head, "wholly retain" the pretrained weights of the transformer (§III-A, Fig. 2 bottom).

The action head is a conditional diffusion decoder. At inference, x^K ~ N(0, I) and K denoising steps with
a learned network eps_theta(x^k, e, k) conditioned on the previous step output x^k, step index k and the
readout embedding e give (Eq. 1, §III-C):

x^{k-1} = alpha ( x^k - gamma eps_theta(x^k, e, k) + N(0, sigma^2 I) ).

alpha, gamma, sigma are the noise-schedule hyperparameters (standard cosine schedule, [66] in the paper);
training uses the standard DDPM objective (add Gaussian noise to dataset actions, train eps_theta to
reconstruct the original action) (§III-C). Only one backbone forward pass is made per action prediction;
the multi-step denoising runs entirely inside the small head (§III-C). Goal-image conditioning uses
hindsight relabeling; language or goal image is randomly zeroed per example so one model supports both
(§III-D).

# Claimed contributions

The paper has no numbered list; its contribution statement is in §I (paragraph "Our primary contribution").

- C1: "Octo is the first GRP that can be effectively" finetuned to new observations and action spaces, and
  the first generalist manipulation policy that is fully open-source (training pipeline, checkpoints, data)
  (§I, "Our primary contribution" paragraph).
- C2: A transformer policy pretrained on 800k demonstrations from Open X-Embodiment, stated as "the largest
  robot manipulation dataset to date" (§I; §II).
- C3: Combination of known components is claimed as the novelty: the paper says the individual components
  (transformer backbone, language and goal-image specification, diffusion head) "have been discussed in prior"
  work, while "generalist robot policy is unique and novel." (§I; verbatim fragments).
- C4: Out-of-the-box multi-robot control on 9 robots at 4 institutions, with state-of-the-art performance
  (paper's phrasing) and dual-arm tasks, and use as an initialisation for finetuning to new observation and action
  spaces (§I, §IV).
- C5: Ablations of architecture, data, objective and scale to guide future work (§I, §IV-C, App. E).
- C6: Release of 27M (Octo-Small) and 93M (Octo-Base) checkpoints, JAX finetuning scripts, pretraining
  pipeline and standalone data loaders (§III-E).

# Assumptions

1. (Hard) Pretraining mixture assumes image observations and delta end-effector actions; datasets without
   image streams or without delta end-effector control were removed (§III-B).
2. (Soft) Gripper actions are aligned across datasets as absolute: +1 open, 0 closed (§III-B; App. E).
3. (Soft) Missing camera channels are zero-padded and missing language/goal tokens masked (§III-B, §III-A).
4. (Hard) Training is imitation of demonstrations. The paper says the data are "optimal robot"
   demonstrations and that the current model trains via imitation (§V); suboptimal or online data
   would need alternative objectives (§V).
5. (Soft) Finetuning assumes a small in-domain dataset of ~100 trajectories, 50k steps, cosine decay with
   linear warmup, full-model update (§III-C; §IV).
6. Observation history is 2 frames (§III-D); App. E states one frame of history helped and longer
   history showed no benefit on the tasks tried.

# Failure regime

- Wrist camera: "struggles with adequately processing wrist" camera information; finetuning was often better
  with only a third-person camera (§V). Only 27% of the data has wrist-camera information
  (§V).
- Language vs goal conditioning gap: attributed in the paper to modality coverage in training data;
  only 56% of pretraining data contains language annotations (§V). Goal-image conditioning had a 25%
  higher success rate than language on WidowX (§IV-A).
- Zero-shot generalization (Octo-Small, WidowX, Table VII, 20 trials per row-pair): in-distribution 85%,
  novel objects 80%, novel environment 40%, novel skill 5%.
- Proprioception: policies trained with "propioceptive observations seemed generally worse";
  the paper hypothesizes causal confusion (App. E). (Finetuning with force-torque input still worked:
  Berkeley Insertion, Table I.)
- MSE head gave "hedging" policies that move slowly and fail to rotate the gripper; discretized head gave
  "decisive" policies lacking precision that often missed the grasp (App. E).
- From-scratch large transformer: "overfit quickly on the small datasets" (§IV), so a ResNet+FiLM
  baseline was used as the from-scratch comparison.
- Only single and dual-arm manipulators were trained and evaluated (§V).

# Numerical sensitivity

- Images: third-person camera random crop then resize to 256x256, color jitter, normalized to [-1, 1];
  wrist camera same without the crop, resized to 128x128 (App. D).
- Token counts: 16x16 patches give 256 tokens (third-person) and 64 tokens (wrist); language gives 16
  tokens (App. D). Patch 16 beat patch 32 particularly on grasping and fine-grained tasks, at 4x the token
  count (App. E).
- Frame shuffling: a small shuffle buffer (20k) with trajectory-level interleaving hurt zero-shot
  performance; shuffling and interleaving frames before image decoding allowed up to 500k, with at most 100
  random steps subsampled per trajectory (App. E).
- Diffusion: 20 diffusion steps, cosine noise schedule, DDPM objective (App. D).
- Frozen t5-base worked best; larger T5 (386M) or finetuning the last two encoder layers gave no
  improvement (App. E).
- Precision, dtype and conditioning of the diffusion sampler are not discussed in the paper.

# Applicability

- Use when (as the paper presents it): controlling a robot with an end-effector delta setup and RGB cameras
  matching pretraining data, zero-shot; or as an initialisation for finetuning with ~100 demonstrations to
  new observations (e.g. force-torque), new action spaces (joint position) or new embodiments (§IV, Table I).
- Don't use when: tasks need skills unseen on the embodiment (Table VII: 5% on novel skills), reliance on
  wrist-camera input (§V), or learning from suboptimal/online data without changing the objective
  (§V).
- Compared against: RT-1-X (35M) and RT-2-X (55B) zero-shot (Fig. 5); the Octo bar in Fig. 5 is Octo-Base (93M), whereas Tables II, VI and VII use Octo-Small (§IV-C); a ResNet+Transformer from-scratch
  baseline and VC-1 pretrained representation for finetuning (Table I); internal ablations (Table II).
- Confound in the zero-shot comparison: RT-1-X and RT-2-X were trained on a restricted subset of 350K Open X-Embodiment episodes, against 800k for Octo (§IV Comparisons).

Results (all from the paper's tables):

| Finetuning (Table I, ~100 demos, 20 trials) | Berkeley Insertion | Stanford Coffee | CMU Baking | Berkeley Pick-Up | Berkeley Coke | Berkeley Bimanual | Average |
|---|---|---|---|---|---|---|---|
| ResNet+Transformer Scratch | 10% | 45% | 25% | 0% | 20% | 20% | 20% |
| VC-1 | 5% | 0% | 30% | 0% | 10% | 50% | 15% |
| Octo | 70% | 75% | 50% | 60% | 100% | 80% | 72% |

| Ablation (Table II / VI, WidowX, 40 trials) | Aggregate |
|---|---|
| Octo-Small (ours) | 83% |
| RT-X dataset mix (11 datasets) | 60% |
| Single robot dataset (Bridge Data) | 43% |
| Discretized action prediction | 18% |
| Continuous action prediction (MSE) | 35% |
| ResNet-50 + Transformer | 70% |

Zero-shot (Fig. 5, §IV-A): "had a 29% higher success rate than RT-1-X (35M parameters)" on average over
WidowX, UR5 and RT-1 Robot (10 trials per task, two language tasks per robot; App. F); all zero-shot tasks are in-distribution tasks from the pretraining data, on robots with delta end-effector control and RGB observations (§IV, §IV-A); similar to RT-2-X
on the WidowX and RT-1 Robot tasks. WidowX RT-2-X numbers are taken from [7] in the paper (Fig. 5 footnote).
Per-bar values in Fig. 5 are not given as a table; not extracted.

Model scale (Fig. 6): Octo-Tiny 10M, Octo-Small 27M, Octo-Base 93M; zero-shot performance improves with
size (§IV-C). Table V architectures:

| Model | Layers | Hidden size D | MLP size | Heads | Params |
|---|---|---|---|---|---|
| Octo-Small | 12 | 384 | 1536 | 6 | 27M |
| Octo-Base | 12 | 768 | 3072 | 12 | 93M |

Training (Table IV, §III-D): AdamW, LR 3e-4, 2000 warmup steps, reciprocal-square-root schedule, weight
decay 0.1, gradient clip 1, batch size 2048. ViT-B trained 300k steps on a TPU v4-128 pod in 14 hours; a
finetuning run of the same model on one NVIDIA A5000 (24GB) takes approximately 5 hours (§III-D).
Diffusion head: 3-layer MLP, hidden dim 256, residual connections, layer normalization (App. D).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| vit | "inspired by the literature on scalable" vision transformer training [22, 97] (§II); backbone "mirrors the size of a ViT-S" / ViT-B (§III-D); "similar to canonical vision transformer architectures [22]" (§IV-C) | none for now (see notes) | low | Octo borrows the layout, sizes and LR schedule; it is its own method. A `feeds_into` edge vit -> octo (2020 <= 2024) would be authored on the vit page only if a published octo page exists; the paper does not claim ViT weights are reused. Defer. |
| transformer | "a transformer backbone" is one of the components that "have been discussed in prior" (§I) | none (concept page already a prerequisite candidate) | low | Prerequisite, not a relation edge. |
| resnet | Prior designs "encode input images with large ResNet-style [32] encoders" and fuse with a small transformer; "we found ResNet-based" architectures better than ViTs on small datasets but worse on the full mix (§IV-C) | none | low | Architecture contrast, not a method relation. A ResNet+FiLM baseline is Octo's from-scratch comparison (§IV). |
| chi2023-diffusion-policy | "denoising diffusion objectives [34] for action decoding [17, 31, 85]"; "multi-modal, chunked action prediction via diffusion"; "For a detailed explanation of diffusion policy training, see Chi et al. [17]" (§II, §III, §III-C) | feeds_into (chi2023-diffusion-policy -> octo) | medium | Paper id, no atlas page. Octo incorporates the diffusion head as a named component (chronology 2023 <= 2024). Octo's head is an MLP on readout embeddings (App. D), not Chi et al.'s full architecture. Only if both pages exist. |
| brohan2023-rt1 | RT-1-X is, per the paper, the "best openly available generalist robot" policy; Octo has "a 29% higher success rate than RT-1-X (35M parameters)" (§IV-A); discrete-head ablation "like in Brohan et al. [10]" (App. E); prior architectures [10, 81] "would require re-initializing or re-training" large components when inputs change (§III-A) | compared_with | medium | Paper id; the comparison is against the RT-1-X checkpoint trained on a 350K-episode subset (§II, §IV), not RT-1 itself. Needs RT-1 note before any edge. |
| brohan2023-rt2 | "Octo also performs similarly to RT-2-X [103] on the tested" WidowX and RT-1 Robot tasks (§IV-A) | compared_with | low | RT-2-X is a 55B VLM finetuned on Open X-Embodiment; WidowX numbers taken from another paper [7]; RT-1-Robot evaluations run by RT-2-X's authors (Fig. 5 footnote). |
| Open X-Embodiment / RT-X (no paper id) | "the RT-X model [67] performs language-conditioned"; Octo "differs" from these works by larger data mix, finetuning flexibility and open source (§I, §II) | none | n/a | Not registered in docs/papers/index.yaml (checked grep for padalkar/open-x ids: none). Name in prose only. |
| RoboCat, GNM (no paper id) | "the GNM model [80] generalizes across different robotic navigation scenarios, the RoboCat model [9] handles different robot embodiments" (§I; "key issue is their lack of flexibility", §II) | none (Rule B for GNM: navigation vs manipulation) | n/a | Not registered; prose only. |

# Connections

- Builds on: [dosovitskiy2020-vit, chi2023-diffusion-policy, brohan2023-rt1] (the ViT
  layout/patching, diffusion action decoding (the transformer backbone is generic; Vaswani et al. is not cited), and the transformer-policy line the paper
  cites as [10]); also uses T5 (no registered id).
- Enables: [kim2024-openvla, black2024-pi0]: this paper does not mention them; any link is for the
  orchestrator to confirm from their notes (note's inference: only chronology supports it).
- Refutes / supersedes: none claimed. The paper positions Octo against RT-1-X/RT-2-X as an open
  alternative, not as superseding them.

# Atlas update plan

Role: new page candidate. Nothing in `content/**` cites `octo2024-octo` as primary (the paper is not
registered anywhere in the atlas content as checked via the note-write brief; candidate slugs below exist
on disk).

## NEW: octo
Type: model
Category: robot-learning (the paper calls Octo a generalist robot policy, never a vision-language-action model; check the schema's category/domain list; `domain:` for
existing models such as vit is `representation-learning`)
Primary source: this paper
Page criterion: a distinct, named model with released checkpoints, architecture (Tables IV, V), a training
objective (Eq. 1) and quantitative evaluation (Tables I, II, VII), so a model card is warranted.
- Motivation: the lack of flexibility of earlier multi-robot policies (§II) and the need for finetuning to new
  observation/action spaces; first claimed open generalist manipulation policy (C1).
- Architecture: token blocks, block-wise attention mask, readout tokens, diffusion head (§III-A, §III-C,
  Fig. 2); sizes from Table V; patch/token counts from App. D.
- Training: 25-dataset mixture, hindsight goal relabeling, modality dropout, Eq. 1, hyperparameters from
  Table IV.
- Assessment: Table I, Table II/VI, Table VII, Fig. 5; limitations from §V (wrist camera, language
  gap, imitation only).
- Implementations: official JAX code and checkpoints (§III-E); verify license and URL on the repository
  before listing (not verified in this note).
- Relations: none confirmed. Proposals are in # Stated relations and wait for the orchestrator's
  confirmation.

## UPDATE: vit
Section: Relations / Remarks (only if the orchestrator confirms any edge). The paper says Octo's backbone
sizes mirror ViT-S and ViT-B (§III-D) and its layout is "inspired by" ViT literature (§II). No change otherwise.

## UPDATE: transformer, attention-mechanism, resnet
No update proposed. They are candidates for the new page's `prerequisites` only (note's inference).

# Provenance

- Eq. 1 and the e_l, e_g, e_o = T(...) mapping: §III-A and §III-C (HTML alttext cross-checked).
- Contribution statement and "first" claims: §I, paragraph beginning "Our primary contribution";
  related-work positioning: §II.
- Architecture: §III-A, Fig. 2; model sizes Table V; token counts and image sizes App. D; diffusion head
  App. D.
- Training data and mixture weights: §III-B, Fig. 3, Table III (Fractal, Kuka and Bridge 17.0% each; BC-Z
  9.1%; Hydra 6.0%; Language Table 5.9%; etc.). "More diverse" datasets get doubled weight, repetitive ones
  down-weighted (§III-B).
- Hyperparameters: Table IV, §III-D, §III-C (50k finetuning steps, ~100 trajectories).
- Results: Table I (finetuning), Table II = Table VI (ablations, WidowX), Table VII (zero-shot
  generalization), Fig. 5 (zero-shot, values only as bars), Fig. 6 (scaling), §IV-A "29%" and "25%" claims,
  §IV-B "52%" (text says Octo outperforms the next best baseline by 52%; Table I averages 72% vs 20% give a
  52-point absolute gap, note's inference on the unit).
- Failure modes and "did not work" list: §V and App. E.
- Evaluation setups: App. F (trials per setup 10-20; demonstration counts 100-120).
- Cache: txt is two-column interleaved (equation 1 and fig text garbled); the PDF/HTML were used for
  equations and tables.
