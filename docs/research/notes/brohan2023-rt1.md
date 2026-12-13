---
paper_id: brohan2023-rt1
title: "RT-1: Robotics Transformer for Real-World Control at Scale"
authors: [A. Brohan, N. Brown, J. Carbajal, Y. Chebotar, J. Dabis, C. Finn, K. Gopalakrishnan, K. Hausman, A. Herzog, J. Hsu, J. Ibarz, B. Ichter, A. Irpan, T. Jackson, S. Jesmonth, N. J. Joshi, R. Julian, D. Kalashnikov, Y. Kuang, I. Leal, K.-H. Lee, S. Levine, Y. Lu, U. Malla, D. Manjunath, I. Mordatch, O. Nachum, C. Parada, J. Peralta, E. Perez, K. Pertsch, J. Quiambao, K. Rao, M. Ryoo, G. Salazar, P. Sanketi, K. Sayed, J. Singh, S. Sontakke, A. Stone, C. Tan, H. Tran, V. Vanhoucke, S. Vega, Q. Vuong, F. Xia, T. Xiao, P. Xu, S. Xu, T. Yu, B. Zitkovich]
year: 2023
url: https://arxiv.org/pdf/2212.06817
created: 2026-12-13
relevant_atlas_pages: [transformer, vit, resnet, attention-mechanism, clip, flamingo]
---

Source edition: arXiv v2 (11 Aug 2023), the cached `.txt` / `.pdf` / `.html`. Venue per index: RSS 2023.
No equations are numbered in the paper; the model is specified in prose and Fig. 3.

# Setting

Language-conditioned visuomotor control of a mobile manipulator (Everyday Robots: 7-DoF arm, two-fingered
gripper, mobile base) in kitchen environments (§4). Input: a history of 6 RGB images (300 × 300) and a natural
language instruction (§5.1). Output: one action per step, closed loop at 3 Hz until a "terminate" action or a
pre-set step limit (§4). The action has seven arm dimensions (x, y, z, roll, pitch, yaw, gripper opening), three
base dimensions (x, y, yaw) and one discrete mode variable selecting arm / base / terminate (§4, §5.1).

Formalisation (§3): policy π(· | i, {x_j}_{j=0..t}) over actions given instruction i and images; training
set D of successful episodes only; policy learned by behavioural cloning, "minimizing the negative log-likelihood
of actions" a_t "given the images and language instructions" (§3, Imitation learning). Evaluation reward is binary
r in {0, 1} per episode (§3).

# Core idea

RT-1 treats the language+vision → action mapping as a sequence-modelling problem solved by a decoder-only
Transformer, but compresses inputs so that inference is real-time (§2, §5.1). Pipeline (Fig. 1a, Fig. 3, §5.1):

1. Instruction embedded with Universal Sentence Encoder (Cer et al., 2018).
2. Each of the 6 images goes through an ImageNet-pretrained EfficientNet-B3 (Tan & Le, 2019), whose
   9 × 9 × 512 final feature map is flattened to 81 tokens (no patchification). The USE embedding conditions the
   EfficientNet through FiLM layers (Perez et al., 2018); the dense layers producing the FiLM affine parameters
   are zero-initialised so each FiLM layer starts as identity and preserves the pretrained function (§5.1).
3. TokenLearner (Ryoo et al., 2021) reduces 81 tokens per image to 8.
4. 6 images × 8 = 48 tokens plus position encoding enter a decoder-only Transformer (8 self-attention layers,
   19M parameters) that outputs action tokens (§5.1).
5. Each action dimension is discretised into 256 uniform bins; loss is categorical cross-entropy with causal
   masking (§5.1). Actions are not conditioned auto-regressively on previous action tokens in the final model
   (§6 and App. D.4).

Fast-inference measures: (i) TokenLearner, (ii) caching image tokens for reuse across overlapping windows; these
speed up inference by 2.4 and 1.7 times, respectively (§5.1). Budget: at least 3 Hz, inference under
100 ms (§5.1). A fixed 280 ms wait after state capture removes control jitter (App. C.1).

Data: about 130k demonstrations, 13 robots, 17 months, 744 instructions: 735 in 8 skill groups plus 9 instructions for the realistic and long-horizon experiments
(Table 1, §5.2). Demonstrations were collected via two VR remotes mapped to the policy action space (App. C.2).

# Claimed contributions

- C1: The RT-1 architecture. "Our contribution is the RT-1 model and experiments with this model on a large and
  broad dataset of" real-world robotic tasks (§1) and "One of the main contributions of our system is the network architecture" (§4).
- C2: Token compression for real-time control: encoding images, instructions and motor commands into compact
  token representations for the Transformer "allows for efficient inference at runtime to make real-time
  control feasible" (§1).
- C3: Performance and generalisation: RT-1 performs over 700 training instructions at 97% success and
  generalises to new tasks, distractors and backgrounds 25%, 36% and 18% better than the next best baseline
  (§1; Table 2). The unseen-task figure is 25% in §1 and 24% in §6.2 body text; see Provenance for the
  arithmetic.
- C4: Long-horizon use inside SayCan with as many as 50 stages (§1; "steps" in §6.4, shown in the supplementary video; the quantitative Table 6 set is 15 instructions averaging 9.6 steps, App. D.3).
- C5: Absorption of heterogeneous data (simulation, another robot type), "retaining performance on the original
  tasks and improving" generalisation to new scenarios (§1, §6.3).
- C6: Evaluation and ablation of design choices and dataset composition; key takeaway "data diversity is more
  essential than data quantity" (§6.5).
- C7: Open-sourced code (§7, footnote 4: github.com/google-research/robotics_transformer).

# Assumptions

1. (hard) Demonstrations are all successful episodes (final reward 1); the policy is trained by behavioural
   cloning only (§3).
2. (hard) Single embodiment at training time for the main model: Everyday Robots mobile manipulator with a
   fixed action space (§4). Training on Kuka-only data gives 0% on the EDR evaluations (Table 5).
3. (soft) Control rate of 3 Hz is sufficient and inference latency stays below about 100 ms (§5.1).
4. (soft) Language instructions are of the form verb + nouns, grouped into skills and objects (§4, §5.2).
5. (hard) Generalisation targets recombinations of seen concepts: limited to "the combinations of previously seen concepts" (§7).
6. Observation is a history of 6 camera images only; removing history lowers distractor robustness (Table 13).

# Failure regime

- Imitation ceiling: "it may not be able to surpass" (§7).
- No new motions: RT-1 "is not yet able to generalize to a completely" new motion that has not been seen before
  (§7).
- Dexterity: presented on "a large but not very" dexterous set of manipulation tasks (§7).
- Backgrounds are the weakest axis: 59% (Table 2); the authors say background robustness "could be further improved by greatly increasing the" environment
  diversity (§7).
- Hard distractor setting (9 distractors, occluded target): 64% (Table 13); harder than training data, which had
  0 to 4 distractors (App. D.1).
- Realistic L3 generalisation: 50% (Table 3).
- Model Card: "Unclear suitability as a learned representation for different robotic embodiments" and "Not suitable for interaction with humans" (Fig. 7, App. B).
- Narrow data hurts more than small data: removing 25% of tasks while keeping 97% of data drops unseen-task
  success from 76 to 67, the aggregate generalization ("All") score from 73 to 54, and distractors from 83 to 42 (Table 7).

# Numerical sensitivity

- Action discretisation: 256 uniform bins per dimension within each variable's bounds (§5.1). Resolution per
  dimension therefore equals range/256 (note's inference); bounds are not given in the paper.
- Continuous Gaussian head (MSE, multivariate normal) loses 29 points on seen tasks and 33 on unseen
  (Table 13), explained by the authors as per-dimension discretisation representing multi-modal distributions
  where a Gaussian "captures only a single mode" (§D.4).
- Zero-initialised FiLM projections preserve pretrained EfficientNet activations at the start of training (§5.1).
- Latency: 15 ms network inference for RT-1 vs 129 ms Gato, 5.3 ms BC-Z (Table 13). The robot loop budget is
  larger because of camera latency and communication, which are the same for all models (App. D.4).
- Auto-regressive action conditioning: about 2x slow-down (36 ms vs 15 ms) with no clear gain (Table 13).

# Applicability

- Use when: a single language-conditioned multi-task manipulation policy is wanted from a large human-demonstration
  dataset and a real-time (about 3 Hz) loop is required (§1, §5.1).
- Don't use when: the task needs motions absent from the demonstrations, dexterous manipulation, or a different
  embodiment without retraining on data from it (§7, Fig. 7).
- Compared against: Gato (Reed et al., 2022) and BC-Z (Jang et al., 2021), both retrained on the RT-1 dataset, with Gato shrunk from its published 1.2B to 37M parameters for on-robot speed; the paper says the comparison is of architectures only
  (§6). Within SayCan: original SayCan, SayCan with Gato, with BC-Z (Table 6).

Headline results (Table 2): seen / unseen / distractors / backgrounds success (%): RT-1 97 / 76 / 83 / 59;
Gato 65 / 52 / 43 / 35; BC-Z 72 / 19 / 47 / 41; BC-Z XL 56 / 43 / 23 / 35.
Realistic scenarios (Table 3), All / L1 / L2 / L3: RT-1 70 / 88 / 75 / 50; Gato 30 / 63 / 25 / 0;
BC-Z 45 / 38 / 50 / 50; BC-Z XL 55 / 63 / 75 / 38.
SayCan long horizon (Table 6), execution success Kitchen1 / Kitchen2: RT-1 67 / 67; BC-Z 53 / 13; Gato 33 / 0;
original SayCan 47 / not evaluated. Planning success 87% for all but original SayCan (73%).
Sim data (Table 4): real-only vs real+sim on sim-only objects 23 to 87 (+64), unseen skill with sim objects
7 to 33 (+26), real objects 92 to 90 (-2). Cross-robot (Table 5): Bin-picking eval 22 to 39 (+17) when Kuka
QT-Opt data (209k episodes) is mixed in; Classroom eval 92 to 90 (-2); Kuka-only data gives 0 / 0. Both tables evaluate pick and move-to skills only (so 92, not the 97 seen-task figure); sim data are 518k RL-generated picking trajectories; Kuka actions were mapped to RT-1's space, relabelled "pick anything" and mixed 2:1 (RT-1 : Kuka); Bin-picking eval = 72 grasping trials (App. D.2).

Data ablations (Table 7), columns % tasks / % data / seen / All (aggregate generalization) / unseen / distractors / backgrounds
(the column right after seen is labelled "All" under Generalization in the table header; the exact
meaning is not defined in the text, but in every row it equals the mean of the unseen, distractor and background columns to rounding, and the Table 7 plot labels it "Generalization"): full 100/100: 97, 73, 76,
83, 59; 51% data: 71, 50, 52, 39, 59; 37% data: 55, 46, 57, 35, 47; 22% data: 59, 29, 14, 31, 41;
75% tasks / 97% data: 86, 54, 67, 42, 53.

Model ablations (Table 13), seen / unseen / distractors-all / backgrounds / inference ms: RT-1 97 / 76 / 83 / 59 /
15; w/o big model 89 / 62 / 77 / 53 / 13.5; w/o pre-training 84 / 43 / 60 / 41 / 15; continuous actions
68 / 43 / 37 / 35 / 16; auto-regressive actions 85 / 71 / 67 / 65 / 36; w/o history 82 / 62 / 50 / 59 / 15;
w/o Transformer 86 / 62 / 67 / 59 / 26.

# Stated relations

Targets are Atlas slugs that exist on disk, or paper ids/names without a page (named in the notes column; not
registered in `docs/papers/index.yaml` unless stated). No row below is confirmed.

| target | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| transformer | "RT-1 uses a Transformer (Vaswani et al., 2017) to parameterize the policy" π (§3) | none (data-flow / uses as component; transformer page is a concept, RT-1 is not a variant of it) | low | RT-1 has no Atlas page yet; a `prerequisites` entry on a future RT-1 page is the natural expression, not a relation edge. |
| vit | "Unlike Reed et al. (2022), we do not patchify the images into visual" tokens (§5.1) | none | low | The paper contrasts with Gato's patch tokens, not with ViT; ViT is not cited in the main text. Do not link to vit on the strength of this paper. |
| resnet | "(37M parameters for Gato vs. 35M for RT-1). BC-Z is based on a" ResNet architecture (§6) | none (Rule B: baseline's backbone, not a peer method on its own) | low | BC-Z (Jang et al., 2021) is the actual comparator; it has no Atlas page. |
| Gato (Reed et al., 2022; no page, not registered) | "similarly to RT-1, based on a Transformer" (§6) and "Behavior Transformer (Shafiullah et al., 2022) and Gato (Reed et al., 2022) advocate for training" (§2) | compared_with (if Gato gets a page) | medium | Peer comparison on the same data (Table 2). Cannot be authored: no Gato page or note. |
| BC-Z (Jang et al., 2021; no page, not registered) | BC-Z "does not use previous timesteps" and uses continuous actions rather than discrete action tokens (§6) | compared_with (if BC-Z gets a page) | medium | Same caveat as Gato. |
| FiLM (Perez et al., 2018; no page) | "initialize the weights of the dense layers" producing the FiLM affine transformation to zero (§5.1) | feeds_into (FiLM to RT-1, component) if a FiLM page exists | low | Named internal component; chronology 2018 <= 2023 holds. Needs its own page first. |
| TokenLearner (Ryoo et al., 2021; no page) | "RT-1 uses TokenLearner (Ryoo et al., 2021)." (§5.1) | feeds_into (component) if a page exists | low | As above. |
| EfficientNet (Tan & Le, 2019; no page) | "ImageNet pretrained EfficientNet-B3" (§5.1) | feeds_into (component) if a page exists | low | As above. |
| SayCan (Ahn et al., 2022; no page) | "we execute RT-1 and various base" lines within the SayCan framework (§6.4) | none (data-flow: RT-1 serves as SayCan's low-level skill policy) | medium | Pipeline use, not build-on; Rule C. |
| clip | data collection and curation described as the "unsung hero" of many large-scale ML projects, citing Radford et al. 2021 among others (§1) | none | low | The paper cites CLIP only as a data-curation example. |

# Connections

- Builds on: vaswani2017-attention; names (not registered): EfficientNet (Tan & Le 2019), FiLM (Perez et al.
  2018), TokenLearner (Ryoo et al. 2021), Universal Sentence Encoder (Cer et al. 2018), Gato (Reed et al. 2022),
  BC-Z (Jang et al. 2021), SayCan (Ahn et al. 2022), QT-Opt (Kalashnikov et al. 2018), RetinaGAN (Ho et al. 2020).
- Enables (the paper states only open-sourcing, §7): within this wave, brohan2023-rt2 and kim2024-openvla are
  expected siblings; no claim from this paper (note's inference).
- Refutes / supersedes: none stated.

# Atlas update plan

Role: new-model candidate; not in `sources.primary` or `sources.references[]` of any existing page (checked by
grep of `content/` for "RT-1" / "Robotics Transformer": no hits).

## NEW: rt-1
Type: model
Category: robotics / vision-language-action (taxonomy domain to be chosen by the page author, `?`)
Primary source: this paper (brohan2023-rt1)
Page criterion: meets the deep-model page bar (single named architecture, code released per §7, headline
numbers in Tables 2, 3, 6, 13). Slug is a suggestion; sibling notes (RT-2, OpenVLA) may motivate a survey concept
later, which the survey-concept rule only permits once >=3 methods have notes (RT-2, OpenVLA, Octo, pi0 are
being ingested now).
- Motivation: Intro question "can we train a single, capable, large multi-task backbone model on data" of robotic tasks (§1); data scale 130k episodes / 744 instructions (§5.2).
- Architecture: FiLM-EfficientNet-B3 (16M params, 26 MBConv layers, 81 tokens/image) -> TokenLearner (8 tokens)
  -> 8-layer decoder-only Transformer (19M); 48 tokens; 256-bin discretisation, 11 action dims (7 arm + 3 base + 1 mode)
  (§5.1, Fig. 3). Total 35M (Fig. 1a).
- Implementations: official `google-research/robotics_transformer` (§7 footnote 4); licence not verified here.
  `?` The deep-model-page skill must verify the licence before listing it.
- Assessment: Tables 2, 3, 6, 7, 13; limitations §7; distinguish the paper's own baselines from later models.
- Prerequisites: `transformer`, `attention-mechanism`. Do not add `vit` or `resnet` as relations on the strength
  of this paper (see Stated relations).

## UPDATE: transformer
Section: Where it appears (optional). The paper uses a Transformer as a policy backbone for robot control (§3,
§5.1). Low priority; only if the page has a section listing non-NLP/vision uses `?`.

No other UPDATE bullets: `vit`, `clip`, `flamingo`, `resnet` are not built on or compared in this paper.
(`vit.md` was read for slug/section structure only; RT-1 never cites ViT in the main text.)

# Provenance

- Architecture, token counts, params: §5.1 (EfficientNet-B3, 6 images of 300 × 300, 9 × 9 × 512 map, 81 tokens,
  16M parameters, 26 MBConv/FiLM layers, TokenLearner to 8 tokens, 48 total tokens, 8 self-attention layers, 19M
  parameters); Fig. 1a caption (35M parameters, 3 Hz); Fig. 3 caption.
- Action space: §4, §5.1 (256 bins; 7 arm + 3 base + 1 mode).
- Loss: §5.1 "Loss" (categorical cross-entropy, causal masking). No numbered equation.
- Inference: §5.1 "Inference speed" (3 Hz, <100 ms; 2.4x and 1.7x speed-ups); App. C.1 (280 ms wait).
- Data: §5.2, Table 1 (744 total instructions: 130, 337, 8, 8, 3, 3, 84, 162, 9); Fig. 7 model card merges
  open/close drawer into 6 and gives the same 744 total. §1 and §5.2: 130k episodes, 13 robots, 17 months.
- Evaluation sizes: §6.1 says 21 unseen instructions and "over 200" seen tasks (its per-skill list sums to 208); App. D.1 says 744 seen tasks and 53
  unseen tasks. These disagree in the paper (flag `?`); do not quote a single count for the unseen set without
  noting both. Likewise §6.1 states "15 long-horizon instructions" consistent with App. D.3.
- Seen-count resolution: 744 is the training-instruction count (Table 1). §6.1 tests over 200 seen instructions (36+35+35+48+18+36 = 208) and §6.2 reports 97% of "the more than 200"; App. D.1 calls the metric a skill-weighted average but also says 744 were evaluated (and "12 skills" vs Table 1's 9 rows), which conflicts with §6.1. Safe page figure: 97% on seen training instructions (skill-weighted, over 200 evaluated; §6.2), not "over 700 instructions at 97%".
- Unseen-count resolution: Table 8 lists 53 instructions excluded from training ("List of Unseen Instructions in Sec. 6.2"), and App. D.1 says those 53 are evaluated, while §6.1 says 21 are tested: the same evaluation, so this is a real contradiction. Safe page figure: 76% on instructions held out from training (53 held out, Table 8), without an evaluated count.
- Table 2 percentage claims: 97 vs BC-Z 72 gives 25; vs Gato 65 gives 32 (matches §6.2 "25% more than BC-Z and
  32% more than Gato"). Unseen: 76 vs next best Gato 52 gives 24 (§6.2 says 24%; §1 says 25%). Distractors
  83 vs 47 gives 36; backgrounds 59 vs 41 gives 18 (matches). Safe page figure for unseen tasks: 24 points over Gato (Table 2); §1's 25 is an arithmetic slip in the paper. All margins are percentage points.
- Table 2 vs Table 13: RT-1 and baseline numbers are identical.
- Ablation prose inconsistency: App. D.4 lists (1) "decreasing the model size (from 35M" to 21M parameters) for the smaller model but later
  "reduce the number of parameters only by 40% (from 31M to 25M)". The stated 40% matches 35M to 21M (14/35) and the 35M full model (Fig. 1a, §6); 31M to 25M is only a 19% cut, so that pair is the outlier; not
  resolved by the paper; a page should say "about 40% smaller (35M to 21M, App. D.4)".
- Table 7: §6.5 text "capping the number of examples per task at 200 (resulting in 51% of the data)", 100 (37%),
  and 50 (22.5%; Table 7 prints 22) (§6.5); narrow dataset keeps 97% of data and 75% of tasks (§6.5).
- Simulation: §6.3 Table 4; App. C.3 (real-to-sim model selection with RetinaGAN, 551 tasks, expanded from Lee
  et al. 2022b) and App. D.2.
- Kuka data: §6.3, Table 5 (209k QT-Opt successful episodes).
- SayCan: §6.4, Table 6 (= App. Table 11); App. D.3 (15 instructions, average 9.6 steps, 2.4 manipulation skills).
- Limitations: §7. Model card: App. B, Fig. 7.
- Attention visualisation: App. D.5, Fig. 13.
- Every double-quoted fragment was grepped (fixed-string) and found on a single line of
  `docs/papers/.cache/brohan2023-rt1.txt`; text outside quotes is paraphrase.
