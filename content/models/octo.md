---
title: "Octo"
date: 2026-12-13
summary: "Open-source generalist robot policy: a transformer over language, goal-image and observation tokens with a small conditional-diffusion action head, pretrained on 800k Open X-Embodiment trajectories (Octo-Small 27M, Octo-Base 93M) and finetuned to new observations and action spaces from about 100 demonstrations — 72% average success over six finetuning domains against 20% for a from-scratch baseline (Table I)."
tags: ["deep-learning"]
domain: robot-guidance
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
params: "27M (Octo-Small); 93M (Octo-Base)"
prerequisites: [vision-language-action-models, transformer, attention-mechanism, vit]
failureModes: []
relations:
  - type: compared_with
    target: openvla
    confidence: medium
    caution: "Evidence comes from OpenVLA's paper only; Octo is 93M parameters with flexible sensors and action heads, OpenVLA 7B with one third-person image."
  - type: compared_with
    target: pi0
    confidence: medium
    caution: "Compared on π0's own tasks only; Octo (93M, not a VLA) trained on π0's mixture for 320k steps out of the box, fine-tuned from its public checkpoint."
sources:
  primary: octo2024-octo
  references:
    - brohan2023-rt1
    - brohan2023-rt2
    - chi2023-diffusion-policy
    - dosovitskiy2020-vit
    - kim2024-openvla
    - black2024-pi0
  notes: |
    Setting and tokenisation: Sec. III-A, App. D. Attention mask and readout
    tokens: Sec. III-A. Diffusion head and Eq. 1: Sec. III-C, App. D. Data
    mixture: Sec. III-B, Fig. 3, Table III. Training: Sec. III-D, Table IV.
    Sizes: Table V. Results: Table I (finetuning), Table II / VI (ablations),
    Table VII (zero-shot generalisation), Fig. 5 (zero-shot), Fig. 6 (scale).
    Limitations: Sec. V. Ablation details: App. E. Evaluation setups: App. F.
implementations:
  - role: official
    repo: https://github.com/octo-models/octo
    commit: 241fb3514b7c40957a86d869fecb7c7fc353f540
    framework: jax
    license: MIT
---

# Motivation

Octo takes a task specification, either a language instruction or a goal image, and a short sequence of RGB camera observations, and outputs a chunk of several consecutive continuous low-level robot actions (§III-A). The paper calls this kind of model a generalist robot policy: one pretrained network that controls many robots and tasks (§I). Earlier multi-robot policies are described as lacking flexibility: they typically restrict users to the sensory inputs and action space used in pretraining (§II). For prior architectures such as RT-1, adding or removing an image input or changing the task specification would require re-initialising or re-training large components (§III-A). Octo builds its inputs and outputs as token blocks around a transformer backbone, so that new observation streams, task types or action heads are added at finetuning time while the pretrained backbone weights are retained (§III-A, Fig. 2). The paper presents it as the first generalist manipulation policy that is fully open source, covering training pipeline, checkpoints and data (§I).

# Architecture

**Family & shape.** Hybrid: modality tokenizers, a transformer backbone and readout heads (§III-A). Language is tokenized and encoded by a pretrained t5-base (111M) encoder; images pass through a shallow convolution stack and are split into flattened 16x16 patches, giving 256 tokens for the third-person camera and 64 for the wrist camera, plus 16 language tokens (§III-A, App. D). Third-person images are randomly cropped and resized to 256x256, wrist images are resized to 128x128, with colour jitter and normalisation to [-1, 1] (App. D). The observation history is 2 frames (§III-D). The output is an action chunk whose dimensionality depends on the robot; the pretrained head targets delta end-effector control and a new head is attached for other action spaces, for example the 14-dimensional joint space of the Berkeley Bimanual setup (§III-A; §IV; App. F).

**Blocks.** The tokenizers produce task tokens $T_l$ (language) and $T_g$ (goal image) and observation tokens $T_o$. The backbone maps them to embeddings $e_l, e_g, e_o = T(T_l, T_g, T_o)$ and a readout head $R(e)$ outputs the actions (§III-A). Learnable position embeddings are added and tokens are arranged sequentially as task tokens followed by the observation tokens of each time step. The attention is block-wise masked: observation tokens attend causally to same-or-earlier observation tokens and to the task tokens; learned readout tokens $T_{R,t}$ attend to earlier observation and task tokens but are not attended to by them, so they read the embeddings passively. The paper compares them to the [CLS] token of BERT (§III-A). Missing language or wrist-camera information in a dataset is handled by fully masking the corresponding tokens (§III-A).

The action head is a conditional diffusion decoder. At inference $x^K \sim \mathcal{N}(0, I)$ and $K$ denoising steps with a learned network $\epsilon_\theta(x^k, e, k)$, conditioned on the previous step output, the step index and the readout embedding $e$, give (§III-C, Eq. 1)

:::definition[Denoising step]
$$
x^{k-1} = \alpha\left( x^k - \gamma\, \epsilon_\theta(x^k, e, k) + \mathcal{N}(0, \sigma^2 I) \right)
$$
$\alpha$, $\gamma$ and $\sigma$ are the hyperparameters of the noise schedule, a standard cosine schedule (§III-C). Training uses the standard DDPM objective: Gaussian noise is added to dataset actions and $\epsilon_\theta$ is trained to reconstruct the original action (§III-C).
:::

Only one backbone forward pass is made per predicted action chunk; the multi-step denoising runs inside the head, a 3-layer MLP with hidden dimension 256, residual connections and layer normalisation, using 20 diffusion steps (§III-C, App. D). The paper refers to Chi et al. for a detailed explanation of diffusion policy training (§III-C).

**Training.** The pretraining mixture is 25 datasets from Open X-Embodiment, 800k trajectories, all with image observations and delta end-effector actions; datasets lacking either were removed (§I, §III-B, Fig. 3, Table III). Fractal, Kuka and Bridge have 17.0% of the mixture each, BC-Z 9.1%, Hydra 6.0% and Language Table 5.9%; more diverse datasets get doubled weight and repetitive ones are down-weighted (§III-B, Table III). Gripper actions are aligned across datasets as absolute, +1 open and 0 closed (§III-B). Goal-image conditioning uses hindsight relabeling, and the language or goal-image input is randomly zeroed per example so that one model supports both (§III-D). Training is imitation of demonstrations. Optimiser settings: AdamW, learning rate 3e-4, 2000 warmup steps, reciprocal-square-root schedule, weight decay 0.1, gradient clipping 1, batch size 2048 (Table IV, §III-D). Finetuning uses about 100 in-domain trajectories for 50k steps with cosine decay after linear warmup, updating the full model (§III-C, §IV).

Headline results. In finetuning to six new domains with about 100 demonstrations each, 20 trials per domain, Octo averages 72% success against 20% for a ResNet+Transformer trained from scratch and 15% for a finetuned VC-1 representation (Table I). Table I labels its row "Octo" without stating the model size.

**Complexity.** Octo-Small has 12 layers, hidden size 384, MLP size 1536, 6 heads and 27M parameters; Octo-Base has 12 layers, hidden size 768, MLP size 3072, 12 heads and 93M parameters; their backbones mirror ViT-S and ViT-B (Table V, §III-D). A third size, Octo-Tiny at 10M, appears only in the scaling study (Fig. 6, §IV-C). The ViT-B-sized model was trained for 300k steps on a TPU v4-128 pod in 14 hours; a finetuning run of the same model on one NVIDIA A5000 (24 GB) takes approximately 5 hours (§III-D). The paper does not discuss the precision or conditioning of the diffusion sampler.

# Implementations

Training pipeline, JAX finetuning scripts, standalone data loaders and Octo-Small and Octo-Base checkpoints are released by the authors (§III-E). The official repository is not archived and not a fork. Its README lists Octo-Base (93M) and Octo-Small (27M) checkpoints, hosted on Hugging Face, and its examples load later versions, octo-base-1.5 and octo-small-1.5. The repository code is MIT licensed; the licence of the checkpoints was not checked.

# Assessment

**Novelty.**

- Claims to be the first generalist robot policy that can be effectively finetuned to new observation and action spaces, and the first fully open-source generalist manipulation policy (§I).
- The paper says that its individual components, a transformer backbone, language and goal-image task specification and a diffusion action head, have been discussed in prior work, and that the generalist robot policy built from them is the novel element (§I).
- Pretraining on 800k trajectories from Open X-Embodiment, described as the largest robot manipulation dataset to date (§I, §II).
- The paper says that prior architectures, including RT-1 (Brohan et al.), would require re-initialising or re-training large components when inputs change, whereas token-block inputs allow new observations and heads at finetuning time (§III-A). The comparison model RT-1-X is the released checkpoint trained on the Open X-Embodiment data, not RT-1 itself (§II, §IV).

**Strengths.**

- Zero-shot control (Fig. 5, §IV-A): Octo-Base had a 29% higher success rate than RT-1-X (35M parameters), on average over WidowX, UR5 and RT-1 Robot, with 10 trials per task and two language tasks per robot (App. F). Both RT-1-X and RT-2-X were trained on a more restricted subset of 350K Open X-Embodiment episodes, against 800k for Octo (§IV). It performed similarly to RT-2-X (55B) on the WidowX and RT-1 Robot tasks (§IV-A); RT-2-X is described as a 55B vision-language model finetuned on the Open X-Embodiment dataset (§IV); see [RT-2](/atlas/rt-2) for the underlying model. The WidowX RT-2-X numbers are taken from another paper and the RT-1 Robot evaluations were run by the RT-2-X authors (Fig. 5 footnote). All zero-shot tasks are in-distribution tasks from the pretraining data, on robots with delta end-effector control and RGB observations (§IV, §IV-A). The paper gives the per-bar values of Fig. 5 only graphically.
- Zero-shot generalisation (Table VII, Octo-Small, WidowX): 85% on in-distribution tasks, 80% with novel objects, 40% in a novel environment and 5% on novel skills.
- Ablations on WidowX with 40 trials (Table II / VI, Octo-Small): the full model scores 83% aggregate, against 60% for the RT-X dataset mix of 11 datasets, 43% for a single robot dataset (Bridge Data), 18% for discretised action prediction, 35% for continuous prediction with an MSE head and 70% for a ResNet-50 plus transformer (App. E). The paper reads the MSE head as producing hedging policies that move slowly and fail to rotate the gripper, and the discretised head as decisive but imprecise, often missing the grasp (App. E).
- Scale (Fig. 6, §IV-C): zero-shot performance improves from Octo-Tiny (10M) to Octo-Small (27M) to Octo-Base (93M).
- A from-scratch large transformer overfit quickly on the small finetuning datasets, so a ResNet+FiLM baseline was used as the from-scratch comparison (§IV).

**Limitations.** From the Discussion (§V):

- The model struggles with adequately processing wrist-camera information, and finetuning was often better with only a third-person camera. Only 27% of the data has wrist-camera information (§V).
- Language conditioning is weaker than goal-image conditioning, which the paper attributes to modality coverage in the training data: only 56% of the pretraining data contains language annotations (§V). On WidowX goal-image conditioning had a 25% higher success rate than language (§IV-A).
- Training is by imitation of optimal demonstrations; suboptimal or online data would need alternative objectives (§V).
- Only single-arm and dual-arm manipulators were trained and evaluated (§V).

For the choice between this model and RT-1, see [When to choose RT-1 over Octo](/atlas/rt-1#when-to-choose-rt-1-over-octo).

Further observations from the ablations (App. E): policies trained with proprioceptive observations seemed generally worse, which the paper hypothesises is causal confusion, although finetuning with force-torque input still worked on Berkeley Insertion (Table I); one frame of history helped and longer history showed no benefit on the tasks tried; patch size 16 beat 32, particularly on grasping and fine-grained tasks, at four times the token count; a frozen t5-base worked best, with a larger T5 (386M) or finetuning its last two layers giving no improvement; a small frame-shuffle buffer (20k) hurt zero-shot performance, while shuffling before image decoding allowed up to 500k.

## When to choose Octo over OpenVLA

All the head-to-head numbers come from OpenVLA's paper, not this one. Octo is 93M parameters, accepts a wrist camera, a goal image or language, and new observations or action heads; OpenVLA is 7B and takes one third-person image, with no proprioception or observation history (OpenVLA paper, §6, App. E.1). OpenVLA's averages are mostly higher. BridgeData V2 zero-shot (Table 4, 17 tasks): Octo 20.0 ± 2.6% against OpenVLA 70.6 ± 3.2%; the suite is harder than earlier evaluations, so Octo scores below previously reported numbers (App. B.1.2). Google robot (Table 6): 26.7 ± 5.8% against 85.0 ± 4.6%. Fine-tuned on Franka (Table 7): 43.4 ± 4.4% against 67.2 ± 4.0% on Franka-Tabletop and 38.3 ± 8.5% against 58.3 ± 7.2% on Franka-DROID, with Octo ahead on Cover with Towel (91.7% against 50.0%) and on in-distribution Knock Over (83.3% against 75.0%). On LIBERO (Table 12), with every method restricted to the third-person camera (App. E.1), the averages are 75.1 ± 0.6% and 76.5 ± 0.6%, and Octo is best on LIBERO-Goal, 84.6 ± 0.9% against 79.2 ± 1.0%.

Octo is not the more accurate choice on these benchmarks. Its case is flexibility and size: OpenVLA's final model needs 15 GB in bfloat16 for inference (OpenVLA paper, §3.5), while Octo-Base fine-tunes in about 5 hours on one A5000 (this paper). These figures are not like-for-like, but OpenVLA's paper itself says that OpenVLA consumes more memory at inference time than Octo, which has fewer than 100M parameters (§5.4). Choosing Octo for a wrist camera, a non-standard sensor or action space, or limited GPU memory is an inference from the two papers, not a statement of either.

## When to choose Octo over π0

All the evidence comes from π0's paper (§VI-A, §VI-C), on π0's own robots and tasks. There Octo was trained on π0's pre-training mixture for 320k steps, against 700k for the main π0 and 160k for a compute-parity π0. In the fine-tuning study Octo was fine-tuned from its public checkpoint at a single dataset size, on two of the six tasks (stack bowls and Tupperware in microwave). Octo is 93M parameters and not a vision-language-action model; π0 is 3.3B. The π0 paper reports π0 ahead of Octo and says Octo does support action chunks but "has a comparatively limited representational capacity". Its results are figure-only, so no per-task scores are quoted. It gives no training compute for either model and no inference cost for Octo; for π0 it reports 73 ms per action chunk on one RTX 4090 (App. D).

On that evidence Octo is not the better choice for task performance. What speaks for Octo comes from its own paper and repository: it is small enough to fine-tune on one GPU (about 5 hours on an A5000 for Octo-Base), the code is MIT, and Octo-Small and Octo-Base checkpoints are released. For π0 the repository (openpi) states Apache-2.0 code and provides a base checkpoint and fine-tuned checkpoints, with no licence stated for the checkpoints. Preferring Octo when GPU memory or fine-tuning budget is the binding constraint is an inference from the two papers, not a statement of either.

# References

1. Ghosh, D. et al. (Octo Model Team). *Octo: An Open-Source Generalist Robot Policy.* Robotics: Science and Systems, 2024. [arXiv 2405.12213](https://arxiv.org/abs/2405.12213)
2. Brohan, A. et al. *RT-1: Robotics Transformer for Real-World Control at Scale.* 2023.
3. Brohan, A. et al. *RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control.* 2023.
4. Chi, C. et al. *Diffusion Policy: Visuomotor Policy Learning via Action Diffusion.* 2023.
5. Dosovitskiy, A. et al. *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale.* ICLR, 2021. [arXiv 2010.11929](https://arxiv.org/abs/2010.11929)
6. Kim, M. J. et al. *OpenVLA: An Open-Source Vision-Language-Action Model.* 2024. [arXiv 2406.09246](https://arxiv.org/abs/2406.09246)
7. Black, K. et al. *π0: A Vision-Language-Action Flow Model for General Robot Control.* 2024. [arXiv 2410.24164](https://arxiv.org/abs/2410.24164)
