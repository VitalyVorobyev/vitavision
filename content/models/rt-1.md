---
title: "RT-1"
date: 2026-12-13
summary: "Robotics Transformer: a language-conditioned manipulation policy that turns a history of six camera images and an instruction into 48 tokens with a FiLM-conditioned EfficientNet-B3 and TokenLearner, then emits 256-bin action tokens with an 8-layer decoder-only Transformer (35M parameters, 3 Hz) — 97% on seen training instructions and 76% on held-out instructions (Table 2), trained on about 130k demonstrations."
tags: ["deep-learning"]
domain: robot-guidance
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "35M"
prerequisites: [vision-language-action-models, transformer, attention-mechanism]
failureModes: []
relations:
  - type: feeds_into
    target: rt-2
    confidence: high
    caution: "RT-2 inherits RT-1's action tokenisation, robot data and evaluation protocol, not its network; RT-1 is also RT-2's main baseline."
  - type: compared_with
    target: octo
    confidence: medium
    caution: "Octo's paper compares against RT-1-X (35M parameters, pretrained on a 350K-episode Open X-Embodiment subset), not RT-1; zero-shot, in-distribution tasks only."
sources:
  primary: brohan2023-rt1
  references:
    - octo2024-octo
  notes: |
    Pipeline and token counts: Sec. 5.1, Fig. 1a, Fig. 3. Data: Sec. 5.2,
    Table 1. Headline results Table 2 (Sec. 6.2), realistic scenarios
    Table 3, simulation and cross-robot Tables 4-5 (Sec. 6.3), SayCan
    Table 6 (Sec. 6.4), data ablations Table 7 (Sec. 6.5), model
    ablations Table 13 (App. D.4). Limitations Sec. 7; model card App. B,
    Fig. 7. Code: Sec. 7, footnote 4.
implementations:
  - role: official
    repo: https://github.com/google-research/robotics_transformer
    commit: 4569641b8111f3f402c32d8e24becd2a6e952ecc
    framework: tensorflow
    license: Apache-2.0
---

# Motivation

RT-1 controls a mobile manipulator from natural-language instructions: a history of 6 RGB images (300 × 300) and an instruction go in, one action per step comes out, in closed loop at 3 Hz until a "terminate" action or a step limit (§4, §5.1). The paper asks whether a single, capable, multi-task backbone model can be trained on a large and broad dataset of real-world robotic tasks (§1). Its answer is a Transformer policy whose inputs are compressed into few tokens so that inference stays real-time, trained by behavioural cloning on about 130k demonstrations (§1, §5.1, §5.2).

The action has seven arm dimensions (x, y, z, roll, pitch, yaw, gripper opening), three base dimensions (x, y, yaw) and one discrete mode variable that selects arm, base or terminate; the action is 11-dimensional (7 arm, 3 base, 1 mode), 256 bins each (§4, §5.1). The policy is trained on successful episodes only, and the evaluation reward is binary per episode (§3).

# Architecture

**Family & shape.** Hybrid: an ImageNet-pretrained convolutional image tokenizer feeding a decoder-only Transformer, 35M parameters in total (§5.1, Fig. 1a). Input: 6 images plus an instruction; output: action tokens.

**Pipeline** (Fig. 1a, Fig. 3, §5.1):

1. The instruction is embedded with the Universal Sentence Encoder (Cer et al., 2018).
2. Each of the 6 images passes through an ImageNet-pretrained EfficientNet-B3 (Tan & Le, 2019). Its 9 × 9 × 512 final feature map is flattened into 81 tokens, with no patchification. The instruction embedding conditions the network through FiLM layers (Perez et al., 2018); the dense layers producing the FiLM affine parameters are zero-initialised, so each FiLM layer starts as the identity and preserves the pretrained function. This tokenizer has 16M parameters and 26 MBConv layers.
3. TokenLearner (Ryoo et al., 2021) reduces the 81 tokens per image to 8.
4. The 6 × 8 = 48 tokens plus position encoding enter a decoder-only Transformer with 8 self-attention layers and 19M parameters, which outputs action tokens.
5. Each action dimension is discretised into 256 uniform bins within its bounds; the loss is categorical cross-entropy with causal masking. The final model does not condition actions auto-regressively on previous action tokens (§5.1, App. D.4). The paper gives no numbered equation and does not state the bin bounds.

**Fast inference.** Two measures: TokenLearner and caching image tokens across overlapping windows, which speed up inference by 2.4 and 1.7 times respectively. The budget is at least 3 Hz with inference under 100 ms (§5.1). A fixed 280 ms wait after state capture removes control jitter (App. C.1).

**Data.** About 130k demonstrations from 13 robots over 17 months, covering 744 instructions: 735 in 8 skill groups plus 9 instructions for the realistic and long-horizon experiments (Table 1, §5.2), collected with two VR remotes mapped to the policy action space (App. C.2).

# Implementations

The paper open-sources the code (§7, footnote 4). The official repository is archived and not an officially supported product. Its README lists a FiLM-EfficientNet image tokenizer, TokenLearner compression and the Transformer, with tests, and states that checkpoints are included for three models as TensorFlow SavedModel files: RT-1 trained on 700 tasks, RT-1 jointly trained on EDR and Kuka data, and RT-1 jointly trained on sim and real data. The README describes the code as an initial set of libraries and says more components may come.

# Assessment

**Novelty.**

- The RT-1 architecture, which the paper names as one of the main contributions of its system, together with experiments on a large and broad real-world robotic dataset (§1, §4).
- Token compression (TokenLearner on FiLM-conditioned EfficientNet features) so that a Transformer policy runs in real time (§1, §5.1).
- Absorption of heterogeneous data: simulation and another robot type, with the original-task performance retained (§1, §6.3).

**Strengths.** All figures are success rates in percent on the paper's own evaluations; margins are in percentage points.

- Table 2 (seen / unseen / distractors / backgrounds): RT-1 97 / 76 / 83 / 59; Gato 65 / 52 / 43 / 35; BC-Z 72 / 19 / 47 / 41; BC-Z XL 56 / 43 / 23 / 35. The seen figure is 97% on seen training instructions (over 200 evaluated); the unseen figure is 76% on instructions held out from training (53 held out, Table 8). Over the next-best baseline RT-1 leads by 24 points on unseen instructions, 36 on distractors and 18 on backgrounds (Table 2).
- Gato and BC-Z were both retrained on the RT-1 dataset; the Gato baseline is a 37M-parameter re-implementation, against 35M for RT-1, and the paper calls the comparison one of architectures only (§6).
- Realistic scenarios (Table 3), All / L1 / L2 / L3: RT-1 70 / 88 / 75 / 50; Gato 30 / 63 / 25 / 0; BC-Z 45 / 38 / 50 / 50; BC-Z XL 55 / 63 / 75 / 38.
- Long-horizon use inside SayCan (§6.4, Table 6): execution success on Kitchen1 / Kitchen2 is 67 / 67 for RT-1, 53 / 13 for BC-Z and 33 / 0 for Gato, with 47 for original SayCan on Kitchen1 (not evaluated on Kitchen2); planning success is 87% for all but original SayCan (73%). The quantitative set is 15 instructions averaging 9.6 steps (App. D.3).
- Simulation data (Table 4; pick and move-to skills only): sim-only objects 23 to 87 (+64) when simulated data are added to real, an unseen skill with sim objects 7 to 33 (+26), real objects 92 to 90 (-2). The simulated data are 518k RL-generated picking trajectories (App. D.2).
- Cross-robot data (Table 5; pick and move-to skills only): bin-picking evaluation 22 to 39 (+17) when 209k Kuka QT-Opt episodes are mixed in, classroom evaluation 92 to 90 (-2); Kuka-only training gives 0 / 0 on the EDR evaluations. Kuka actions were mapped to RT-1's action space, relabelled "pick anything", and mixed 2:1 (RT-1 : Kuka); the bin-picking evaluation is 72 grasping trials (App. D.2).
- Data ablations (Table 7), columns seen / All / unseen / distractors / backgrounds, where "All" is the aggregate generalisation score: full data 97 / 73 / 76 / 83 / 59; 51% of data 71 / 50 / 52 / 39 / 59; 37% 55 / 46 / 57 / 35 / 47; 22% 59 / 29 / 14 / 31 / 41; the narrow set with 75% of tasks and 97% of data 86 / 54 / 67 / 42 / 53. The paper's takeaway is that data diversity is more essential than data quantity (§6.5).
- Model ablations (Table 13), seen / unseen / distractors / backgrounds / inference ms: RT-1 97 / 76 / 83 / 59 / 15; smaller model 89 / 62 / 77 / 53 / 13.5; no pre-training 84 / 43 / 60 / 41 / 15; continuous actions 68 / 43 / 37 / 35 / 16; auto-regressive actions 85 / 71 / 67 / 65 / 36; no history 82 / 62 / 50 / 59 / 15; no Transformer 86 / 62 / 67 / 59 / 26. The smaller model is about 40% smaller (35M to 21M, App. D.4).
- Network latency is 15 ms for RT-1 against 129 ms for Gato and 5.3 ms for BC-Z; the robot loop budget is larger because of camera latency and communication, which are the same for all models (Table 13, App. D.4). Auto-regressive action conditioning costs about 2x (36 ms against 15 ms) with no clear gain.
- The continuous multivariate-Gaussian head loses 29 points on seen and 33 on unseen instructions; the authors explain that per-dimension discretisation can represent multi-modal distributions where a Gaussian captures only a single mode (Table 13, App. D.4).

**Limitations.**

- The method is imitation: the paper says it may not be able to surpass the demonstrators, is not yet able to generalise to a completely new motion, and covers a large but not very dexterous set of manipulation tasks (§7). Generalisation is limited to combinations of previously seen concepts (§7).
- Backgrounds are the weakest axis at 59% (Table 2); the authors say it could be improved by greatly increasing environment diversity (§7). The hard distractor setting (9 distractors, occluded target) gives 64%, against 0 to 4 distractors in the training data (Table 13, App. D.1); the realistic L3 level gives 50% (Table 3).
- Narrow data hurts more than small data: removing 25% of tasks while keeping 97% of data drops unseen-instruction success from 76 to 67, the aggregate generalisation score from 73 to 54 and distractors from 83 to 42 (Table 7).
- The model card lists "unclear suitability as a learned representation for different robotic embodiments" and "not suitable for interaction with humans" (App. B, Fig. 7). Training is single-embodiment for the main model on the Everyday Robots mobile manipulator (7-DoF arm, two-fingered gripper, mobile base) in kitchen environments (§4).

## When to choose RT-1 over Octo

Neither paper tests RT-1 against Octo directly. Octo's paper (§IV-A, Fig. 5) compares Octo-Base (93M parameters, trained on 800k episodes) with RT-1-X (35M parameters), a released policy pretrained on a 350K-episode subset of Open X-Embodiment, not the original RT-1 policy; Octo's paper does not describe RT-1-X's architecture. Averaged over WidowX, UR5 and the RT-1 robot, with two in-distribution language tasks per robot and 10 trials each, Octo had a 29% higher zero-shot success rate; per-robot values exist only as a figure and are not quoted. RT-1-X takes a language instruction only, while Octo takes a language instruction or a goal image and is designed for fine-tuning to new sensors and action spaces. In Octo's own ablation (Octo-Small, WidowX, 40 trials, Table II), a discretised action head like RT-1's scored 18% aggregate against 83% for the diffusion head.

RT-1 is not the better choice for new robots, new observation sets or goal-image conditioning: Octo's paper says that in RT-1's architecture adding or removing an image input or changing the task specification requires re-initialising or re-training large components (§III-A), and RT-1's model card lists unclear suitability for other embodiments (App. B, Fig. 7). RT-1's own paper reports a different setting: 3 Hz closed-loop control on one mobile manipulator, a 35M-parameter model, and 97% seen and 76% unseen-instruction success on that robot (Table 2). These figures are not on Octo's tasks and are not comparable. All head-to-head evidence comes from the newer paper, which evaluated RT-1-X zero-shot on in-distribution tasks. Reading RT-1 as the choice for the single platform and data it was built for is an inference from the two papers, not a statement of either.

# References

1. Brohan, A. et al. *RT-1: Robotics Transformer for Real-World Control at Scale.* RSS, 2023. [arXiv 2212.06817](https://arxiv.org/abs/2212.06817)
2. Octo Model Team. *Octo: An Open-Source Generalist Robot Policy.* RSS, 2024. [arXiv 2405.12213](https://arxiv.org/abs/2405.12213)
