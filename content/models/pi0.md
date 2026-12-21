---
title: "π0"
date: 2026-12-13
summary: "Vision-language-action flow model: a pre-trained PaliGemma 3B VLM plus a roughly 300M-parameter action expert (3.3B in total) that generates 50-step continuous action chunks by conditional flow matching, integrated with 10 forward-Euler steps, pre-trained on about 10,000 hours of multi-robot data and then post-trained on task-specific data."
tags: ["deep-learning"]
domain: robot-guidance
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "3.3B total (PaliGemma 3B + about 300M action expert)"
prerequisites: [vision-language-action-models, transformer, attention-mechanism, vit]
failureModes: []
sources:
  primary: black2024-pi0
  references:
    - brohan2023-rt2
    - kim2024-openvla
    - octo2024-octo
    - chi2023-diffusion-policy
  notes: |
    Setting, flow-matching loss, path, target and Euler step: Sec. IV
    (rendered PDF p. 5; the target sign follows the PDF). Action expert,
    attention mask, timestep sampling and action embedding: App. B. Training
    mixture and weighting: Sec. III, V-A. Baselines and protocols: Sec.
    VI-A, VI-C. Inference timing and execution cadence: App. D, Table I.
    Limitations: Sec. VII. Implementation: Physical-Intelligence/openpi,
    README read at the pinned commit.
implementations:
  - role: official
    repo: https://github.com/Physical-Intelligence/openpi
    commit: 215abfb217dbac7d5f1273282331b9b1866c0479
    framework: jax
    license: Apache-2.0
---

# Motivation

π0 is a single generalist robot control policy that takes camera images, a language command and the robot's joint angles, and outputs a chunk of future continuous actions. The paper's setting is pre-training one policy on diverse multi-robot data and then either prompting it with language or fine-tuning it on a dexterous, multi-stage task (Abstract, §I). Its action head is built for continuous, high-rate control: the paper claims control at up to 50 Hz for dexterous tasks (§I). It contrasts this with vision-language-action (VLA) models that discretise actions autoregressively into tokens, as [RT-2](/atlas/rt-2) does (§II). It names OpenVLA as one such model and gives its autoregressive discretisation, which does not support action chunks, as the reason OpenVLA struggles on its tasks (§VI-A).

# Architecture

**Family & shape.** Hybrid: a pre-trained vision-language model with a second, smaller set of transformer weights. The VLM is PaliGemma, a 3B-parameter open-source model; the second set, the action expert, has about 300M parameters and is initialised from scratch; the total is 3.3B (§IV, App. B). Fig. 3 labels the VLM as SigLIP (400M) plus Gemma (2.6B) and applies the ViT image encoder to each camera image; App. C lists unshared ViT encoders as one of the ways π0-small differs from π0.

**Input and output.** The observation is $\mathbf{o}_t = [\mathbf{I}_t^1, \dots, \mathbf{I}_t^n, \ell_t, \mathbf{q}_t]$: $n$ RGB images (2 or 3 per robot), a sequence of language tokens $\ell_t$ and a vector of joint angles $\mathbf{q}_t$ (§IV). The output is an action chunk $\mathbf{A}_t = [\mathbf{a}_t, \mathbf{a}_{t+1}, \dots, \mathbf{a}_{t+H-1}]$ with $H = 50$ for the paper's tasks, and the model learns $p(\mathbf{A}_t \mid \mathbf{o}_t)$ (§IV). State and action vectors always have the dimensionality of the largest robot in the data, 18; lower-dimensional robots are zero-padded and missing image slots are masked (§V-A).

**Two sets of weights.** Images and language go to the VLM weights; the robot state and the noisy action tokens go to the action expert. The two weight sets interact only through the self-attention layers, which the paper describes as analogous to a mixture of experts with two mixture elements (§IV, App. B). Gemma 2B configuration: width 2048, depth 18, MLP dimension 16,384, 18 heads, 1 key-value head, head dimension 256. The action expert is downsized to width 1024 and MLP dimension 4096 (App. B).

**Attention mask.** A blockwise causal mask with 3 blocks: the image-and-language prefix does not attend to later blocks, which minimises distribution shift from the VLM pre-training, and the state block can be cached during sampling (App. B).

**Action embedding and timestep.** Each noisy action $\mathbf{a}_{t'}^{\tau}$ becomes one expert input token through $W_3\,\mathrm{swish}\big(W_2\,\mathrm{concat}(W_1\,\mathbf{a}_{t'}^{\tau}, \phi(\tau))\big)$, with $W_1 \in \mathbb{R}^{w \times d}$, $W_2 \in \mathbb{R}^{w \times 2w}$, $W_3 \in \mathbb{R}^{w \times w}$, $d$ the action dimension, $w$ the action-expert width and $\phi$ a sinusoidal positional encoding of the flow-matching timestep (App. B).

**Flow-matching objective.** Let $\tau \in [0,1]$ be the flow-matching timestep (superscript) and $t$ the robot timestep (subscript). Training supervises each action token with (§IV)

$$
L^{\tau}(\theta) = \mathbb{E}_{p(\mathbf{A}_t \mid \mathbf{o}_t),\, q(\mathbf{A}_t^{\tau} \mid \mathbf{A}_t)} \left\| \mathbf{v}_\theta(\mathbf{A}_t^{\tau}, \mathbf{o}_t) - \mathbf{u}(\mathbf{A}_t^{\tau} \mid \mathbf{A}_t) \right\|^2
$$

with the linear-Gaussian probability path $q(\mathbf{A}_t^{\tau} \mid \mathbf{A}_t) = \mathcal{N}(\tau \mathbf{A}_t, (1-\tau)\mathbf{I})$. In practice one samples $\epsilon \sim \mathcal{N}(\mathbf{0}, \mathbf{I})$, forms the noisy actions and the target

$$
\mathbf{A}_t^{\tau} = \tau \mathbf{A}_t + (1-\tau)\,\epsilon, \qquad \mathbf{u}(\mathbf{A}_t^{\tau} \mid \mathbf{A}_t) = \mathbf{A}_t - \epsilon,
$$

and trains $\mathbf{v}_\theta$ to match $\mathbf{u}$ (§IV). At $\tau = 0$ the actions are noise and at $\tau = 1$ they are data.

**Inference.** Start from noise $\mathbf{A}_t^{0} \sim \mathcal{N}(\mathbf{0}, \mathbf{I})$ and integrate the learned field from $\tau = 0$ to $\tau = 1$ with forward Euler (§IV):

$$
\mathbf{A}_t^{\tau+\delta} = \mathbf{A}_t^{\tau} + \delta\, \mathbf{v}_\theta(\mathbf{A}_t^{\tau}, \mathbf{o}_t),
$$

using 10 steps, $\delta = 0.1$. The attention keys and values of the observation prefix are cached, and only the action-token suffix is recomputed at each integration step (§IV, App. D).

**Timestep sampling.** The paper samples $\tau$ from a shifted beta distribution, $p(\tau) = \mathrm{Beta}\!\left(\frac{s-\tau}{s}; 1.5, 1\right)$ with cutoff $s = 0.999$, which emphasises low $\tau$ (noisier actions) and puts no samples above $s$; this allows $\delta > 1/1000$, up to 1,000 integration steps (App. B, Fig. 14). Its stated reason is that predicting the mean action given an observation, $\mathbb{E}[\mathbf{A}_t \mid \mathbf{o}_t]$, is a harder problem than the image-synthesis analogue (App. B). The original flow-matching papers sample $\tau \sim U(0,1)$, and Esser et al. use a logit-normal distribution that emphasises middle timesteps (App. B).

**Training recipe.** Pre-training on a broad mixture, then post-training on smaller, higher-quality task-specific data. The paper's intuition is that diverse, lower-quality pre-training data teaches recovery from mistakes, while post-training data teaches fluent, efficient execution (§I, §V). The authors' own data is about 10,000 hours of demonstrations: 903M timesteps (106M single-arm, 797M dual-arm) covering 7 robot configurations and 68 tasks. Open-source data (Open X-Embodiment, Bridge v2 and DROID) is added on top and makes up 9.1% of the mixture (§II, §III, §V-A, §VII). The open-source part uses a subset of Open X-Embodiment, the 'OXE Magic Soup' mixture (Fig. 4); the full OXE dataset contains data from 22 robots (§III). Each task-robot combination is weighted by $n^{0.43}$, with $n$ the number of samples for it, which down-weights over-represented combinations (§V-A). Post-training sets range from about 5 hours for the simplest tasks to 100 or more hours for the most complex (§V-A).

**Complexity.** On an NVIDIA GeForce RTX 4090 with 3 camera images, image encoders take 14 ms, the observation forward pass 32 ms and the 10-step action forward pass 27 ms; the total is 73 ms on-board and 86 ms off-board, the latter including 13 ms of network latency (App. D, Table I). Chunks are executed open-loop: the 20 Hz UR5e and Franka robots run inference every 0.8 s, after 16 actions, and the other robots run at 50 Hz and infer every 0.5 s, after 25 actions. Temporal ensembling was tried early on and the paper found that it hurt performance (App. D). The paper makes no statement about numerical precision; quantisation appears only as a possible future speed-up (App. D).

**Non-VLM baseline.** π0-small has 470M parameters and does not use a VLM initialisation; its image encoder is the R26-S-32 ResNet-ViT hybrid (§IV, App. C).

# Implementations

The official code is the openpi repository from Physical Intelligence, Apache-2.0 (LICENSE file at the pinned commit); the repository is not a fork and is not archived. Its README describes π0 as a flow-based VLA and says the repository provides base model checkpoints pre-trained on 10k+ hours of robot data, together with examples for using them out of the box or fine-tuning them. The listed π0 checkpoints are the base model for fine-tuning and several fine-tuned "expert" checkpoints for the DROID and ALOHA platforms. The code was originally JAX, and PyTorch support was added later and validated on the LIBERO benchmark, with some features not supported. The repository also covers later models (π0-FAST and π0.5) that are not part of this paper. The README states no licence for the checkpoints.

# Assessment

**Novelty.**

- A VLM turned into a flow-matching action generator through a separate action expert: "we use a novel action expert that augments the" standard VLM with flow-based outputs (§I).
- The paper claims, to its knowledge, the first flow-matching VLA that produces high-frequency action chunks for dexterous control (§II).
- It claims "by far the largest robot learning" pre-training experiment "in terms of the amount of robot data", and the longest dexterous tasks in the end-to-end robot learning literature (§II). It describes its own contribution as "fundamentally integrative" (§II). These are the authors' claims.
- The design is inspired by Transfusion and, like Playground v3, uses a separate set of weights for the diffusion tokens (§II, §IV).

**Strengths.**

- Evaluation: 10 episodes per task and method, scored with a normalised score (§VI-A). Quantitative results appear only in figures (Fig. 7, 9, 11, 13), and the text states mostly orderings, with a few coarse figures (the full π0 scores above 50% of the maximum on every complex task, Fig. 13; pre-training helps by up to 2x, §VI-C); this page therefore quotes no per-task scores.
- Out of the box: against OpenVLA (7B, autoregressive discretised actions) and Octo (93M, diffusion head, not a VLA), the paper reports that π0 attains "by far the best results across" the tasks (§VI-A). OpenVLA and Octo were retrained on the same pre-training mixture for 160k and 320k steps respectively. The main π0 model was trained for 700k steps, so the paper adds a "compute parity" π0 trained for 160k steps (§VI-A).
- Fine-tuning (§VI-C): OpenVLA and Octo are fine-tuned from their public OXE-pretrained checkpoints, at one dataset size only. ACT and Diffusion Policy are trained only on each task's fine-tuning data. π0 is evaluated both fine-tuned from the base model and trained from scratch. The paper notes that the strongest prior models are those trained entirely from scratch on the target tasks.
- The paper also evaluates direct prompting, language following, and long multi-stage tasks such as laundry folding, table bussing, box building and egg packing, and calls the result "a new state of the art in dexterous robot" manipulation with learned policies (§VI-D).

**Limitations.** Stated by the paper (§VII):

- Its experiments do not yet give a comprehensive understanding of how pre-training datasets should be composed, and how data should be weighted "remains an open problem".
- Not all tasks in its evaluation work reliably, and it remains unclear how much and what kind of data is needed to attain near-perfect performance.
- Positive transfer from combining highly diverse data is unresolved, and whether universality extends "to much more distinct domains, such as autonomous driving," navigation and legged locomotion is left to future work.
- Training only on high-quality data "results in a brittle model that does not reliably recover from" mistakes, and the pre-trained model run zero-shot "does not always exhibit the fluent strategies demonstrated in" the post-training data.
- The comparison of π0-small with π0 is confounded by size: "it is difficult to remove this confounder" (§VI-B).
- For the choice between this model and Octo, see [When to choose Octo over π0](/atlas/octo#when-to-choose-octo-over-π0).
- For the choice between this model and OpenVLA, see [When to choose OpenVLA over π0](/atlas/openvla#when-to-choose-openvla-over-π0).

# References

1. Black, K. et al. *π0: A Vision-Language-Action Flow Model for General Robot Control.* arXiv preprint (2024), RSS 2025. [arXiv 2410.24164](https://arxiv.org/abs/2410.24164)
2. Brohan, A. et al. *RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control.* CoRL, 2023. [arXiv 2307.15818](https://arxiv.org/abs/2307.15818)
3. Kim, M. J. et al. *OpenVLA: An Open-Source Vision-Language-Action Model.* CoRL, 2024. [arXiv 2406.09246](https://arxiv.org/abs/2406.09246)
4. Octo Model Team. *Octo: An Open-Source Generalist Robot Policy.* RSS, 2024. [arXiv 2405.12213](https://arxiv.org/abs/2405.12213)
5. Chi, C. et al. *Diffusion Policy: Visuomotor Policy Learning via Action Diffusion.* RSS, 2023. [arXiv 2303.04137](https://arxiv.org/abs/2303.04137)
