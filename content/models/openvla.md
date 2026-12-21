---
title: "OpenVLA"
date: 2026-12-13
summary: "Open 7B vision-language-action model: a Prismatic-7B vision-language model (fused SigLIP and DinoV2 encoders, 2-layer MLP projector, Llama 2) fine-tuned on 970k Open X-Embodiment trajectories to emit 7-dimensional robot actions as 256-bin language tokens — 70.6% mean success on 17 BridgeData V2 tasks against 50.6% for the 55B RT-2-X (Table 4)."
tags: ["deep-learning"]
domain: robot-guidance
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "7B (Llama 2 backbone) with a 600M-parameter visual encoder"
prerequisites: [vision-language-action-models, transformer, attention-mechanism, vit, siglip, dinov2]
failureModes: []
relations:
  - type: compared_with
    target: pi0
    confidence: medium
    caution: "Tested only on π0's own robots and tasks; OpenVLA trained on π0's mixture for 160k steps; no shared public benchmark."
sources:
  primary: kim2024-openvla
  references:
    - brohan2023-rt2
    - octo2024-octo
    - chi2023-diffusion-policy
    - black2024-pi0
  notes: |
    Architecture: Sec. 3.1, Fig. 2. Action tokenisation and loss: Sec. 3.2
    (no displayed equation). Data mixture: Sec. 3.3, Table 3. Design
    decisions and training: Sec. 3.4, 3.5. Evaluation: Sec. 5.1, Tables 4
    and 6; fine-tuning study Sec. 5.2, Fig. 5, Table 7; LoRA Sec. 5.3,
    Table 1; quantisation Sec. 5.4, Tables 2 and 11; footnote 4 (SigLIP-only
    variant behind Tables 1, 2, 5, 8). Ablations Table 9, Table 10. LIBERO
    App. E, Table 12. No-op filtering App. C. Limitations Sec. 6.
implementations:
  - role: official
    repo: https://github.com/openvla/openvla
    commit: c8f03f48af692657d3060c19588038c7220e9af9
    framework: pytorch
    license: MIT
    weights_url: https://huggingface.co/openvla/openvla-7b
    weights_license: "Llama 2 Community License per the repository README; the Hugging Face model card declares MIT"
---

# Motivation

OpenVLA takes one third-person RGB image (224 x 224 px) and a natural-language task instruction and outputs a 7-dimensional end-effector control action, emitted as discrete language tokens. It addresses generalist single-arm manipulation: a policy pretrained on many robots that is used directly or fine-tuned to a new robot or task. Its distinction from the closest prior vision-language-action (VLA) model, the closed 55B RT-2-X, is that the checkpoints, fine-tuning notebooks and PyTorch training codebase are released (§1, §4), and that the model is 7B parameters on an open Prismatic backbone trained on a larger, more carefully cleaned Open X-Embodiment mixture (970k against 350k trajectories; §2, §5.1); its quantile action bins also depart from the min-max bins of RT-2 (§3.2).

# Architecture

**Family & shape.** Hybrid: Prismatic-7B, a two-part visual encoder (pretrained [SigLIP](/atlas/siglip) and [DinoV2](/atlas/dinov2); each image goes through both encoders and the patch features are concatenated channel-wise), a small 2-layer MLP projector, and a 7B Llama 2 language backbone. The visual encoder has 600M parameters (§3.1, Fig. 2). The input is a 224 x 224 image plus the prompt "What should the robot do to {task}? A:"; the output is a 7-dimensional action, "[Δx, Δθ, ΔGrip]" (Fig. 2). Only third-person images are used, with no observation history and no proprioception (§3.3, §6, App. E.1). The target regime is single-arm end-effector control with at least one third-person camera (§3.3).

**Blocks.** There is no new block: the vision-language model is fine-tuned so that actions are ordinary tokens (§3.2). Each action dimension is discretised separately into 256 bins whose edges uniformly divide the interval between the 1st and 99th quantile of that dimension in the training data. Quantiles are used so that outlier actions do not expand the interval and reduce resolution. The 256 least-used tokens of the Llama tokenizer (its last 256 tokens) are overwritten with the action tokens, because the tokenizer reserves only 100 special tokens. Training is next-token prediction with cross-entropy computed on the predicted action tokens only (§3.2). The discretisation and loss are given in prose; the paper displays no equation.

**Training.** Data: 970k real-robot trajectories curated from Open X-Embodiment, which comprises more than 70 robot datasets and more than 2M trajectories (§3.3). The mixture weights follow Octo for all datasets that pass the first filtering round (§3.3, App. A); the largest are Bridge 13.3%, Fractal 12.7%, Kuka 12.7%, DROID 10.0%, BC-Z 7.5% and FMB 7.1% (Table 3). These weights hold until DROID is removed: because its action-token accuracy "remained low throughout training", DROID is dropped for the final third of training and its weight is redistributed across all other datasets (§3.3, Table 3 footnote 6). The Prismatic VLM itself is fine-tuned on the LLaVA 1.5 data mixture of approximately 1M image-text and text-only samples (§3.1).

Recipe (§3.4): 27 epochs, fixed learning rate 2e-5, no learning-rate warmup, vision encoder fine-tuned rather than frozen (frozen is worse: in early Bridge-only tests on two other Prismatic VLMs, SigLIP ViT-SO 224px and LLaVa v1.5 7B (Reproduction), Table 10 gives 80.0% against 46.7% average where both were tested, App. D.3). Resolution is 224 px, since 384 px showed no performance difference while taking 3x longer to train. Real-robot performance kept increasing until training action-token accuracy surpassed 95%. Training used 64 A100 GPUs for 14 days (21,500 A100-hours) at batch size 2048 (§3.5).

**Complexity.** Inference needs 15 GB in bfloat16 and runs at approximately 6 Hz on one RTX 4090 without compilation or speculative decoding (§3.5, final model). The parameter-efficient and quantisation experiments (Tables 1, 2, 5, 8) were run on a different model: the footnote-4 variant, which uses only a SigLIP encoder instead of the fused encoder and is pretrained on the smaller Octo data mixture (§5.3-5.4). The paper does not say which model Table 11 or the LIBERO runs used. On that variant, full fine-tuning updates 7,188.1M parameters (69.7 ± 7.2% over 33 rollouts, 163.3 GB over 2 GPUs), while LoRA at rank 32 updates 97.6M (1.4%) for 68.2 ± 7.5% at 59.7 GB (Table 1); LoRA fine-tunes a new task in 10-15 hours on one A100, an 8x reduction in compute (§5.3). Table 2 reports bfloat16 71.3 ± 4.8% at 16.8 GB, int8 58.1 ± 5.1% at 10.2 GB and int4 71.9 ± 4.7% at 7.0 GB on eight Bridge tasks (80 rollouts); on an A5000 int8 runs at 1.2 Hz and int4 at 3 Hz (§5.4). Under blocking control the three precisions are comparable: 70.0 ± 5.1%, 74.4 ± 4.9% and 68.8 ± 5.2% (Table 11, App. D.4).

# Implementations

The official repository is a GitHub fork of TRI-ML/prismatic-vlms, not archived. Its README lists two released checkpoints: `openvla-7b`, the flagship model of the paper trained from the Prismatic `prism-dinosiglip-224px` VLM on the 970K-trajectory mixture, and `openvla-v01-7b`, an early development model trained from a SigLIP-only VLM on the Octo mixture. The README states that the code is MIT-licensed and that both models are derived from Llama 2 and subject to the Llama Community License.

# Assessment

**Novelty.**

- Presents itself as the first generalist VLA that is open-source (§2); the 55B RT-2-X is the closed prior state of the art it is compared with, and [RT-2](/atlas/rt-2) is the prior VLA recipe whose actions-as-tokens idea it follows (§3.2).
- Replaces min-max action binning with quantile bins and builds on an open Prismatic backbone trained on Open X-Embodiment data (§3.2, §3.3).
- Claims the first demonstration of modern parameter-efficient fine-tuning (LoRA) and quantisation for VLAs (§2, §5.3, §5.4).

**Strengths.**

- BridgeData V2 (WidowX): 70.6 ± 3.2% mean success over 17 tasks with 10 trials each, against RT-2-X 50.6 ± 3.5%, Octo 20.0 ± 2.6% and RT-1-X 18.5 ± 2.7% (Table 4). Google robot, 12 tasks with 5 trials each: 85.0 ± 4.6% against RT-2-X 78.3 ± 5.4% (Table 6), which the paper calls comparable (overlapping error bars). The headline is 16.5% absolute success above RT-2-X across 29 evaluation tasks with 7x fewer parameters (Abstract, §1); OpenVLA is trained on 970k trajectories against 350k for RT-2-X (§5.1).
- Two caveats on the RT-2-X comparison: RT-2-X was trained without no-op filtering and froze on BridgeData V2, so it was queried for its second-most-likely action at every step (the Open X-Embodiment workaround, which the authors still consider suboptimal compared with re-training RT-2-X on cleaned data, App. C); and the BridgeData V2 suite is harder than earlier evaluations (the end-effector starts above the sink rather than above the target in 16 of 17 tasks), so RT-1-X and Octo score below previously reported numbers (App. B.1.2).
- Fine-tuning on a Franka arm from 10-150 demonstrations (§5.2): OpenVLA outperforms from-scratch Diffusion Policy by 20.4% in aggregate over the seven Franka tasks (Fig. 5 "Average": 63.8% against 43.4%). Per-setup averages (Table 7): Franka-Tabletop 67.2 ± 4.0% against 48.5 ± 4.9% for Diffusion Policy, 43.4% for Octo and 43.4% for OpenVLA trained from scratch; Franka-DROID 58.3 ± 7.2% against 35.0 ± 8.0% for Diffusion Policy and 38.3 ± 8.5% for Octo. The paper states that OpenVLA is the only approach that achieves at least 50% success on every tested task (§5.2).
- DinoV2 matters in the Bridge-only setting: 76.3 ± 4.8% for OpenVLA, 45.6 ± 5.6% for OpenVLA-Bridge and 40.6 ± 5.5% for OpenVLA-Bridge-SigLIP, eight Bridge tasks (Table 9, App. D); removing OpenX pretraining costs about 30 points of absolute success, and additionally removing DinoV2 about 5 more (App. D.1, D.2); the paper notes DinoV2 helps generalisation "in only some cases".

**Limitations.**

- Semantic generalisation on BridgeData V2: RT-2-X leads. The four semantic rows of Table 4 give RT-2-X 5, 0, 5 and 5.5 successes in 10 trials each against 5, 1, 4 and 4.5 for OpenVLA (15.5 against 14.5 of 40), and the paper expects this because RT-2-X uses larger-scale Internet pretraining data and is co-fine-tuned with Internet data (§5.1, Fig. 3).
- Narrow single-instruction tasks: both Diffusion Policy variants are competitive with or better than OpenVLA on "Put Carrot in Bowl" and "Pour Corn into Pot" (on the third, "Flip Pot Upright", OpenVLA matches or beats it). In-distribution on Franka-Tabletop "Put Carrot in Bowl" Diffusion Policy scores 90.0% against 70.0% and on "Pour Corn into Pot" 100.0% against 50.0% (Table 7), and the paper reports smoother and more precise trajectories (§5.2). Diffusion Policy is also the only compared method that predicts absolute Cartesian coordinates (§5.2 footnote 3).
- LIBERO (App. E.1, footnote 8): the protocol regenerates demonstrations at 256 x 256 px, removes no-op actions and failed demonstrations, uses the third-person camera only (no wrist camera) and rotates images by 180 degrees; OpenVLA is fine-tuned with LoRA at r = 32 and Diffusion Policy is the DROID-paper implementation with DistilBERT language embeddings. Average success is 76.5 ± 0.6% for OpenVLA, 75.1 ± 0.6% for Octo and 72.4 ± 0.7% for Diffusion Policy over 500 trials per suite and 3 seeds; per suite OpenVLA scores 84.7 (Spatial), 88.4 (Object), 79.2 (Goal) and 53.7 (Long) (Table 12, App. E.2), but Diffusion Policy is best on LIBERO-Object (92.5 ± 0.7%) and Octo on LIBERO-Goal (84.6 ± 0.9%). The smaller margin is attributed to pretraining on real-robot data only.
- Scope: reliability is typically below 90% success on the tested tasks, only single-image observations are supported (no history, no proprioception), and the throughput is unsuited to high-frequency control such as ALOHA at 50 Hz (§6). Training demonstrations must exclude all-zero actions; otherwise the policy frequently predicts all-zero actions and freezes (App. C). Inference rate should match the data-collection control rate: the 8-bit model at 1.2 Hz on an A5000 degraded success against a 5 Hz non-blocking BridgeData V2 controller (§5.4).
- Weights: the repository code is MIT, while the README states that both released models inherit the Llama Community License of Llama 2; the Hugging Face model card for `openvla-7b` declares MIT for all checkpoints (in its licence tag and text), which conflicts with the README.
- For the choice between this model and Diffusion Policy, see [When to choose Diffusion Policy over OpenVLA](/atlas/diffusion-policy#when-to-choose-diffusion-policy-over-openvla).
- For the choice between this model and Octo, see [When to choose Octo over OpenVLA](/atlas/octo#when-to-choose-octo-over-openvla).

## When to choose OpenVLA over π0

All the evidence comes from π0's paper (§VI-A, §VI-C), on π0's own robots and tasks. There OpenVLA was trained on π0's pre-training mixture for 160k steps and compared with the full π0 (700k steps) and with a compute-parity π0 trained for 160k steps. In the fine-tuning study it started from its public checkpoint and was run on only two tasks (UR5e stack bowls and Tupperware in microwave) at one dataset size. OpenVLA is 7B parameters and π0 is 3.3B. The π0 paper reports π0 ahead of OpenVLA and gives as the reason that OpenVLA's autoregressive discretised actions do not support action chunking, whereas π0 uses flow matching over 50-step chunks, claiming up to 50 Hz. Its results are figure-only, so no per-task scores are quoted.

OpenVLA is not the better choice for dexterous, high-rate manipulation on those tasks. In its own paper it is evaluated out of the box on two embodiments with public training data (the BridgeData V2 WidowX and the Google robot, on the authors' own real-world task suites) and fine-tuned on the LIBERO simulation benchmark, with LoRA fine-tuning and quantised inference results. On the SigLIP-only, smaller-mixture variant used for those experiments (footnote 4), LoRA at rank 32 scored 68.2 ± 7.5% against 69.7 ± 7.2% for full fine-tuning (Table 1, 33 rollouts), and 4-bit inference scored 71.9 ± 4.7% against 71.3 ± 4.8% for bfloat16 (Table 2, 8 Bridge tasks, 80 rollouts). These numbers are not on π0's tasks and are not comparable. Preferring OpenVLA for work built on the BridgeData V2 or Google-robot setups or the LIBERO benchmark, or for a documented LoRA and quantisation recipe, is an inference from the two papers, not a statement of either; neither paper compares fine-tuning cost, and π0 is the smaller model.

# References

1. Kim, M. J. et al. *OpenVLA: An Open-Source Vision-Language-Action Model.* 2024. [arXiv 2406.09246](https://arxiv.org/abs/2406.09246)
2. Brohan, A. et al. *RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control.* CoRL, 2023. [arXiv 2307.15818](https://arxiv.org/abs/2307.15818)
3. Octo Model Team. *Octo: An Open-Source Generalist Robot Policy.* RSS, 2024. [arXiv 2405.12213](https://arxiv.org/abs/2405.12213)
4. Chi, C. et al. *Diffusion Policy: Visuomotor Policy Learning via Action Diffusion.* RSS, 2023. [arXiv 2303.04137](https://arxiv.org/abs/2303.04137)
5. Black, K. et al. *π0: A Vision-Language-Action Flow Model for General Robot Control.* 2024. [arXiv 2410.24164](https://arxiv.org/abs/2410.24164)
