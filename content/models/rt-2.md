---
title: "RT-2"
date: 2026-12-13
summary: "Vision-language-action model: robot actions written as text tokens (eight integers, 256 bins per continuous dimension) so that a web-pretrained vision-language model (PaLI-X 5B/55B or PaLM-E 12B) is co-fine-tuned on robot trajectories and web data with no new parameters — on unseen-generalisation trials RT-2-PaLI-X-55B averages 62 against 32 for RT-1 (Table 4)."
tags: ["deep-learning"]
domain: robot-guidance
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "5B / 55B (PaLI-X); 12B (PaLM-E); 3B (PaLI, Language-Table variant)"
prerequisites: [vision-language-action-models, transformer, attention-mechanism, vit]
failureModes: []
noPublicImpl: true
relations:
  - type: extended_by
    target: openvla
    confidence: medium
    caution: "Same actions-as-tokens recipe on an open Prismatic backbone with quantile bins and no web co-fine-tuning; not a replacement: RT-2-X leads on semantic generalisation."
sources:
  primary: brohan2023-rt2
  notes: |
    Action encoding and token binding: Sec. 3.2. Co-fine-tuning and mixture
    fractions: Sec. 3.2, App. B. Inference rates: Sec. 3.3. Backbones: App. D.
    Training hyperparameters: App. E. Results: Table 1 (Language-Table),
    Table 4 (generalisation, App. H.1), Table 5 (emergent), Table 6
    (ablation); Sec. 4.1-4.3. Chain of thought: Sec. 4.4. Limitations:
    Sec. 5, App. G. noPublicImpl: the paper points only to a project website
    with execution examples (Fig. 1 caption) and states no release of code
    or weights; the google-research/robotics_transformer repository exists
    but is the RT-1 code, and google-deepmind/rt-2 and
    google-deepmind/robotics_transformer2 return 404 by direct lookup.
---

# Motivation

RT-2 takes a robot camera image and a natural-language task instruction and outputs a closed-loop end-effector command. Large vision-language models reason about semantics but do not emit grounded low-level actions, and earlier uses of language models in robotics act as high-level planners that parse a command into primitives for separate low-level controllers (§1). RT-2 instead writes robot actions as text tokens and fine-tunes an existing vision-language model so that one set of weights answers visual questions and drives the robot; the paper calls this category vision-language-action (VLA) models (§1, §3.2). The paper contrasts this with designing new vision-language-action architectures from scratch, since pre-existing vision-language models are trained without any new parameters (§1), and with approaches such as CLIPort and MOO that build significant structure into the policy and a restricted 2D action space or a calibrated camera (§2).

# Architecture

**Family & shape.** Hybrid: a ViT image encoder feeding a transformer language model, whose form depends on the backbone. RT-2-PaLI-X is built from PaLI-X 5B and 55B; App. D describes PaLI-X as a ViT-22B image encoder plus a 32B-parameter, 50-layer UL2-like encoder-decoder, which by size (22B + 32B) matches the 55B configuration; the paper does not label it and does not describe the 5B configuration. RT-2-PaLM-E is built from PaLM-E 12B, a decoder-only language model with a ViT-4B visual model (App. D). A Language-Table variant uses a 3B PaLI model with a ViT-G/14 (2B) encoder and a UL2-3B language model (App. D). The paper does not describe the ViT itself.

**Input and output.** The input is the robot camera image and a text prompt in the form "Q: what action should the robot take to [task instruction]? A:" (§3.2). The output is a string of action tokens, de-tokenized into an end-effector command (Fig. 1, §3.2). The action space is 6-DoF positional and rotational end-effector displacement, gripper extension level and a discrete episode-termination command (§3.2). Experiments use a 7-DoF mobile manipulator (§4).

**Action encoding.** Following RT-1, every continuous dimension is discretised into 256 uniform bins, so an action is eight integers (§3.2). The Language-Table variant instead writes a 2D end-effector delta as "X Y", with X and Y integers from -10 to +10 (§4.1). The target string is

```text
terminate Δpos_x Δpos_y Δpos_z Δrot_x Δrot_y Δrot_z gripper_extension
```

with space-separated values (§3.2). The paper reports no sweep over the bin count or range.

**Token binding.** PaLI-X has a unique token for each integer up to 1000, so bins map to the matching integer tokens. PaLM-E has no such tokens, so the 256 least frequently used tokens are overwritten as the action vocabulary, which the paper notes is a form of symbol tuning (§3.2).

**Training.** Robot trajectories and the original web vision-language data are mixed (co-fine-tuning), balancing the ratio by raising the sampling weight of the robot dataset (§3.2); robot data is about 50% of the mixture for RT-2-PaLI-X and about 66% for RT-2-PaLM-E (App. B). The loss is next-token prediction, which the paper identifies with the behaviour-cloning loss (App. E). The robot data is the RT-1 demonstration set: 13 robots over 17 months in an office-kitchen environment (§4, App. B). Hyperparameters (App. E):

| Model | Learning rate | Batch size | Steps |
|---|---|---|---|
| RT-2-PaLI-X-55B | 1e-3 | 2048 | 80K |
| RT-2-PaLI-X-5B | 1e-3 | 2048 | 270K |
| RT-2-PaLM-E-12B | 4e-4 | 512 | 1M |
| RT-2-PaLI-3B (Language-Table) | 1e-3 | 128 | 300K |

**Inference.** When the prompt is a robot-action task, sampling is restricted to valid action tokens; on ordinary vision-language tasks the full vocabulary stays available (§3.2). The model is served from a multi-TPU cloud service queried over the network because on-board hosting is infeasible: the 55B model runs at 1-3 Hz and the 5B model at about 5 Hz (§3.3).

**Chain of thought.** Fine-tuning RT-2 (PaLM-E) for a few hundred gradient steps on data augmented with a natural-language plan before the action tokens, for example "Instruction: I'm hungry. Plan: pick rxbar chocolate. Action: 1 128 124 136 121 158 111 255.", enables multi-stage semantic reasoning; the evidence is qualitative (§4.4, Fig. 7).

# Implementations

The paper points to a project website with execution examples (Fig. 1 caption) and states no release of code or weights; no public implementation is listed here.

# Assessment

**Novelty.**

- Casting robot actions as text tokens in the same training set as natural-language tokens, giving a simple recipe for turning a vision-language model into a robot policy (Abstract, §3.2).
- Co-fine-tuning on robot plus web data, described as a key technical detail over robot-only fine-tuning (§3.2, §4.3).
- The paper states that, to its knowledge, the model is the largest by over an order of magnitude used for direct closed-loop robotic control (§3.3).

**Strengths.** Results below are success rates in percent; the real-robot evaluation totals about 6,000 trajectories across RT-2 and the baselines (Abstract, §4), and the Language-Table results are from simulation (§4.1).

- Seen tasks: RT-2-PaLI-X-55B 91 and RT-2-PaLM-E-12B 93 against 92 for RT-1, which the paper calls similar performance (§4.1, Table 4).
- Unseen generalisation, Table 4 average: RT-2-PaLI-X-55B 62, RT-2-PaLM-E-12B 62, RT-1 32, MOO 35, R3M 12, VC-1 10. Both RT-2 instantiations perform similarly, "resulting in ∼2x improvement over the next two baselines, RT-1 and MOO, and ∼6x better than the other baselines" (§4.1).
- Per-split (Table 4, easy/hard): unseen objects 70/62 for RT-2-PaLI-X-55B and 84/76 for RT-2-PaLM-E-12B; unseen backgrounds 96/48 and 75/71; unseen environments 63/35 and 36/33.
- Emergent evaluation (Table 5, overall average): RT-2-PaLI-X-55B 60, RT-2-PaLM-E-12B 40, RT-1 17, VC-1 11; the paper states its best RT-2-PaLI-X model achieves more than 3x the average success rate of the next best baseline, RT-1 (§4.2). Sub-averages for RT-2-PaLI-X-55B are 82 symbol, 46 reasoning, 53 person; for RT-2-PaLM-E-12B 36, 43, 43.
- Ablation (Table 6, average): PaLI-X 5B trained from scratch on robot data 9, 5B fine-tuning 42, 5B co-fine-tuning 44, 55B fine-tuning 52 (§4.3). The from-scratch result is described as very poor.
- Language-Table (Table 1, success): BC-Zero 72 ± 3, RT-1 74 ± 13, LAVA 77 ± 4, RT-2-PaLI-3B 90 ± 10 (§4.1).


## Limitations

- Caveat on the RT-2-PaLM-E-12B row of Table 4 (footnote 1): PaLM-E-12B's original pre-training mixture includes robot images for high-level VQA planning that can be similar to the generalisation-scenario images, though none include low-level actions.
- No new physical skills: the robot does not acquire any ability to perform new motions; skills stay within the robot-data distribution (§5).
- Failures (App. G): grasping by a specific part such as a handle, novel motions beyond the robot data such as wiping with a towel or tool use, dexterous or precise motions such as folding a towel, and extended reasoning with several layers of indirection. On Language-Table it fails to generalise to unseen object dynamics (App. G, Fig. 9).
- Latency: 1-3 Hz for the 55B model, and high-frequency control may become a major bottleneck (§3.3, §5).
- Few generally available VLMs exist to build on, which the paper lists as a limitation (§5).
- Evaluation variance: emergent evaluations ran each instruction 5 times with all four models tested one after another under identical conditions; unseen-generalisation instructions (Table 4) were run 1-5 times each, depending on set size (§4.2, App. F.2).

# References

1. Brohan, A. et al. *RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control.* CoRL, 2023. [arXiv 2307.15818](https://arxiv.org/abs/2307.15818)
