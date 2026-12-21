---
title: "Vision-Language-Action Models"
date: 2026-12-21
summary: "Policies that map camera images, a language instruction and optionally proprioception to robot actions, described by action representation (discretised tokens, diffusion denoising, flow matching, text plans), backbone, action-chunk horizon, training data and control rate."
tags: ["deep-learning", "survey"]
domain: robot-guidance
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites:
  - transformer
  - attention-mechanism
  - vision-language-models
failureModes: []
sources:
  primary: brohan2023-rt2
  references:
    - brohan2023-rt1
    - driess2023-palme
    - chi2023-diffusion-policy
    - octo2024-octo
    - kim2024-openvla
    - black2024-pi0
  notes: |
    Survey of seven robot-policy papers, drafted from their verified research notes. Success
    rates and task counts are left to the method pages; this page describes mechanisms.
    Cross-method statements are attributed to the paper that makes them.
---

# Definition

A vision-language-action policy maps camera images and a natural-language instruction, optionally with proprioceptive state, to robot actions. RT-1 formalises the setting as a policy $\pi(\cdot \mid i, \{x_j\}_{j=0..t})$ over actions given an instruction $i$ and an image history, learned by behavioural cloning on demonstrations (RT-1, §3). The term "vision-language-action (VLA) model" is introduced by the RT-2 paper (§1) for a vision-language model that emits actions as text tokens. Not every surveyed paper uses the term. The Octo paper calls its model a generalist robot policy, and the $\pi_0$ paper states that Octo is not a VLA. The PaLM-E paper describes a model whose output is a textual plan executed by a separate low-level policy. The Diffusion Policy paper describes a visuomotor policy whose vision encoder is trained from scratch.

Methods in this family differ along four axes.

- **Action representation.** Actions are discretised into tokens, denoised from Gaussian noise by a diffusion process, integrated from noise by a flow-matching vector field, or replaced by a text plan.
- **Backbone.** The policy network is trained from scratch, assembled from pretrained image and language encoders, or initialised from a pretrained vision-language model and fine-tuned.
- **Action horizon.** The model emits one action per step or a chunk of consecutive actions.
- **Training data.** Sources are robot demonstrations from one robot, cross-embodiment collections, or a mixture with web vision-language data.

Control rate and inference cost follow from these choices and are reported in the decision table as each paper states them.

# Decision table

| Method | Inputs | Backbone and initialisation | Action representation | Training data | Rate or latency as stated |
|---|---|---|---|---|---|
| [RT-1](/atlas/rt-1) | history of 6 RGB images (300 × 300) and a language instruction embedded with the Universal Sentence Encoder | ImageNet-pretrained EfficientNet-B3 with FiLM conditioning, TokenLearner, 8-layer decoder-only Transformer; 35M parameters | 256 uniform bins per dimension; 11 dimensions (7 arm, 3 base, 1 mode); cross-entropy loss | about 130k demonstrations, 13 robots, 17 months, 744 instructions | at least 3 Hz, inference under 100 ms (budget) |
| [PaLM-E](/atlas/palm-e) | multimodal sentences: text interleaved with embeddings of images, object-centric scene representations or state vectors | pretrained PaLM decoder-only LLM with learned observation encoders (state MLP, ViT, OSRT); 12B, 84B and 562B variants | text output: a plan of low-level skills executed by a separate low-level policy | mixture of robot and internet-scale vision-language data; embodied data is 8.9% of the full mixture | language subgoals at 1 Hz; the low-level policy used in §6.3 outputs actions at 5 Hz |
| [RT-2](/atlas/rt-2) | one robot camera image and a text task description in VQA format | pretrained PaLI-X (5B, 55B) or PaLM-E 12B, co-fine-tuned; no new parameters | string of 8 integers, 256 bins per continuous dimension, as integer tokens or overwritten least-frequent tokens | RT-1 demonstration set plus original web data; robot data about 50% (PaLI-X) or about 66% (PaLM-E) of the mixture | 55B model 1-3 Hz, 5B model about 5 Hz, served from a cloud TPU service |
| [Diffusion Policy](/atlas/diffusion-policy) | latest $T_o$ observation steps (images, optionally proprioception) | ResNet-18 trained from scratch with a 1D temporal CNN or a time-series transformer denoiser | conditional DDPM over a sequence of $T_p$ future actions, $T_a$ executed | human teleoperated demonstrations, or a scripted oracle for one benchmark | policy predicts at 10 Hz; DDIM with 16 inference steps in the real-world setup |
| [Octo](/atlas/octo) | language instruction or goal image, plus a sequence of RGB images (third-person and/or wrist) | transformer pretrained on robot data only (not initialised from a vision-language model), with a pretrained t5-base language encoder; 27M (Small) and 93M (Base) parameters | chunk of continuous actions from a conditional diffusion head; 20 diffusion steps | 25 datasets of Open X-Embodiment, 800k trajectories | one backbone forward pass per action prediction; denoising runs inside the head |
| [OpenVLA](/atlas/openvla) | one 224 × 224 third-person RGB image and a language instruction | Prismatic-7B: SigLIP and DinoV2 encoders, 2-layer MLP projector, Llama 2 7B; fine-tuned | 256 bins per dimension between the 1st and 99th quantile; 7 dimensions; 256 least-used tokens overwritten | 970k real-robot trajectories curated from Open X-Embodiment | about 6 Hz on one RTX 4090, bfloat16, 15 GB |
| [$\pi_0$](/atlas/pi0) | 2 or 3 RGB images per robot, language tokens, joint angles | PaliGemma (3B) plus an action expert of about 300M parameters initialised from scratch | conditional flow matching over a chunk of $H = 50$ actions; 10 Euler steps | about 10,000 hours of own demonstrations plus Open X-Embodiment data | control rates up to 50 Hz claimed; 73 ms total on-board on an RTX 4090 with 3 images |

# Mathematical Description

## Policy interface and notation

The action-emitting papers learn a conditional distribution over actions given observations. The $\pi_0$ paper writes it as $p(\mathbf{A}_t \mid \mathbf{o}_t)$, with the observation $\mathbf{o}_t = [\mathbf{I}_t^1, \dots, \mathbf{I}_t^n, \ell_t, \mathbf{q}_t]$ (images, language tokens, joint angles) and an action chunk $\mathbf{A}_t = [\mathbf{a}_t, \mathbf{a}_{t+1}, \dots, \mathbf{a}_{t+H-1}]$. The Diffusion Policy paper writes the same object as $p(\mathbf{A}_t \mid \mathbf{O}_t)$ and distinguishes the observation horizon $T_o$, the prediction horizon $T_p$ and the executed horizon $T_a$. RT-1 is trained by minimising the negative log-likelihood of actions given images and instruction, and RT-2 states that next-token prediction on action tokens corresponds to the behaviour-cloning loss. The notation below follows the paper named at each equation.

## Actions as discrete tokens

RT-1, RT-2 and OpenVLA discretise each action dimension and train with a categorical next-token loss.

- RT-1 uses 256 uniform bins per dimension within each variable's bounds and trains with categorical cross-entropy and causal masking. The bounds are not given in the paper.
- RT-2 follows the RT-1 action encoding: all continuous dimensions are discretised into 256 uniform bins, and the target string is "terminate $\Delta\text{pos}_x$ $\Delta\text{pos}_y$ $\Delta\text{pos}_z$ $\Delta\text{rot}_x$ $\Delta\text{rot}_y$ $\Delta\text{rot}_z$ gripper_extension" with space-separated integer values. PaLI-X has a token for each integer up to 1000, so bins map to those tokens. PaLM-E has no such tokens, so the 256 least frequently used tokens are overwritten. Sampling is restricted to valid action tokens when the prompt is a robot-action task.
- OpenVLA states that it follows Brohan et al. in discretising each dimension into 256 bins, but sets the bin edges to uniformly divide the interval between the 1st and 99th quantile of that dimension in the training data, so outlier actions are ignored. The 256 least-used Llama tokenizer tokens are overwritten with action tokens, and the loss is cross-entropy on the predicted action tokens only.

The RT-1 paper reports that replacing the discretised head with a continuous multivariate-normal head (MSE) loses accuracy, and attributes this to a Gaussian capturing a single mode while per-dimension discretisation can represent multi-modal distributions. The $\pi_0$ paper states that OpenVLA does not support action chunking or high-frequency control. In the Octo paper's ablation, a discretised head produced decisive policies lacking precision that often missed the grasp, while an MSE head produced hedging policies.

## Actions as denoising

Diffusion Policy models the action sequence by a conditional DDPM. Starting from Gaussian noise $\mathbf{A}^K_t$, a noise-prediction network $\epsilon_\theta$ conditioned on the observations is applied $K$ times (Diffusion Policy, Eq. 4):

$$
\mathbf{A}^{k-1}_{t}=\alpha(\mathbf{A}^{k}_{t}-\gamma\epsilon_{\theta}(\mathbf{O}_{t},\mathbf{A}^{k}_{t},k)+\mathcal{N}(0,\sigma^{2}I))
$$

The training loss is (Diffusion Policy, Eq. 5):

$$
\mathcal{L}=MSE(\epsilon^{k},\epsilon_{\theta}(\mathbf{O}_{t},\mathbf{A}^{0}_{t}+\epsilon^{k},k))
$$

Because observations are conditioning and not part of the denoised variable, the vision encoder runs once per policy inference and not once per denoising iteration.

Octo uses the same update with a readout embedding $e$ as the conditioning (Octo, Eq. 1):

$$
x^{k-1} = \alpha \left( x^k - \gamma \epsilon_\theta(x^k, e, k) + \mathcal{N}(0, \sigma^2 I) \right)
$$

Here $\alpha$, $\gamma$ and $\sigma$ are noise-schedule hyperparameters, with a cosine schedule. Octo makes one backbone forward pass per action prediction, and the multi-step denoising runs inside a head described as a 3-layer MLP with hidden dimension 256. The Octo paper refers to Chi et al. for a detailed explanation of diffusion policy training.

## Actions by flow matching

$\pi_0$ replaces denoising by conditional flow matching. With $\tau \in [0,1]$ the flow-matching timestep and $t$ the robot timestep, the noisy actions are (Black et al., §IV):

$$
\mathbf{A}_t^{\tau} = \tau \mathbf{A}_t + (1-\tau)\epsilon
$$

and the network output is regressed onto the denoising vector field:

$$
\mathbf{u}(\mathbf{A}_t^{\tau} \mid \mathbf{A}_t) = \mathbf{A}_t - \epsilon
$$

At inference, the learned field is integrated from $\tau = 0$ (noise) to $\tau = 1$ with forward Euler (Black et al., §IV):

$$
\mathbf{A}_t^{\tau+\delta} = \mathbf{A}_t^{\tau} + \delta\, \mathbf{v}_\theta(\mathbf{A}_t^{\tau}, \mathbf{o}_t)
$$

using 10 steps, $\delta = 0.1$. The keys and values of the observation prefix are cached, and only the action-token suffix is recomputed at each integration step. The $\pi_0$ paper uses a separate set of transformer weights, the action expert, for state and noisy-action tokens. Images and language go to the larger VLM weights, and the two weight sets interact only through self-attention.

## Observation embedding and backbone

PaLM-E injects continuous observations into the language embedding space of a pretrained decoder-only LLM. Text tokens are embedded as $x_i = \gamma(w_i)$, and an observation $O_j$ contributes vectors $x_i = \phi_j(O_j)_i$, placed among the text embeddings within the surrounding text (PaLM-E, Eq. 3). The encoder $\phi_j$ is a state MLP, a ViT with a learned affine projection, an object-centric ViT, or OSRT. PaLM-E's output is text, and the paper assumes a separate low-level policy that executes the generated steps.

RT-2 and OpenVLA instead fine-tune a vision-language model so that one set of weights emits action tokens. RT-2 trains on robot data together with the original web data ("co-fine-tuning") and states that no new parameters are introduced. OpenVLA fine-tunes Prismatic-7B, whose visual encoder concatenates SigLIP and DinoV2 patch features channel-wise before a 2-layer MLP projector. RT-1 and Octo do not start from a vision-language model. RT-1 conditions an ImageNet-pretrained EfficientNet-B3 on the instruction through FiLM layers and compresses the image features with TokenLearner. Octo tokenises language with a pretrained t5-base encoder and images with a shallow convolution stack followed by 16 × 16 patches, and arranges the tokens in a block-wise attention mask in which learned readout tokens attend to observation and task tokens but are not attended to by them.

## Action chunks and horizons

Diffusion Policy executes a chunk in receding-horizon fashion: $T_p$ future actions are predicted and $T_a$ are executed before re-planning. The paper uses $T_o = 2$, $T_a = 8$ and $T_p = 16$ for most CNN-based tasks, and reports that too long an action horizon reduces performance through slow reaction. $\pi_0$ uses $H = 50$ and executes chunks open-loop. It reports that temporal ensembling hurt performance and is not used. In the execution schedule of the $\pi_0$ paper, the 20 Hz UR5e and Franka robots run inference every 0.8 s after executing 16 actions, and all other robots run at 50 Hz and infer every 0.5 s after 25 actions. RT-1 emits one action per step, RT-2 emits one action string that is de-tokenized into an end-effector command, and OpenVLA emits one 7-dimensional end-effector action. The RT-1 paper reports that autoregressive conditioning on previous action tokens gave about a 2x slow-down with no clear gain, and its final model does not use it.

# Numerical Concerns

- **Bin resolution.** The resolution of a discretised dimension equals its range divided by 256. RT-1 does not state the bounds. OpenVLA sets the range from the 1st to the 99th quantile of the training data, which excludes outlier actions by design.
- **Token binding.** RT-2 binds bins to integer tokens for PaLI-X and overwrites the 256 least frequently used tokens for PaLM-E. OpenVLA overwrites the 256 least-used Llama tokenizer tokens.
- **Action normalisation.** Diffusion Policy normalises each action dimension to $[-1,1]$ by min-max scaling. DDPM clips the prediction to $[-1,1]$ at each iteration, so zero-mean unit-variance normalisation would leave part of the action space inaccessible.
- **Denoising steps.** Diffusion Policy uses iDDPM with 100 training and 100 inference iterations in simulation, and DDIM with 100 training and 16 inference iterations in the real-world setup. Its Sec. 3.4 states 10 inference iterations, which disagrees with the appendix tables. Octo uses 20 diffusion steps. $\pi_0$ uses 10 Euler steps.
- **Flow-matching timestep sampling.** $\pi_0$ samples $\tau$ from a shifted beta distribution with cutoff $s = 0.999$, emphasising noisier actions, and states that this allows $\delta > 1/1000$, i.e. up to 1,000 integration steps.
- **Padding to a common action space.** $\pi_0$ pads state and action vectors to the dimension of the largest robot in the data, 18, and masks missing image slots. Octo zero-pads missing camera channels and masks missing language or goal tokens.
- **Inference latency.** RT-2's 55B model runs from a cloud service at 1-3 Hz, and the paper states that high-frequency control may become a major bottleneck. OpenVLA reports 8-bit inference at 1.2 Hz on an A5000 with degraded success, and about 6 Hz in bfloat16 on one RTX 4090 without compilation or speculative decoding. $\pi_0$ breaks its 73 ms on-board latency into image encoders 14 ms, observation forward pass 32 ms and 10-step action forward pass 27 ms.
- **No-op actions.** OpenVLA reports that demonstrations containing all-zero actions led the policy to predict all-zero actions and freeze, and filters them.
- **Evaluation caveats recorded by the papers.** The Octo paper notes that RT-1-X and RT-2-X were trained on a restricted subset of 350K Open X-Embodiment episodes, against 800k for Octo. The $\pi_0$ paper notes that OpenVLA and Octo were trained for fewer steps than its main model and adds a compute-parity variant.

# Where it appears

- [`rt-1`](/atlas/rt-1): single-step discretised-token policy trained from demonstrations; FiLM-EfficientNet-B3, TokenLearner and an 8-layer decoder-only Transformer, with the action encoding that RT-2 adopts.
- [`palm-e`](/atlas/palm-e): observation embedding into a pretrained LLM with a textual plan as output; the low-level policy in its mobile-manipulation experiments is RT-1.
- [`rt-2`](/atlas/rt-2): co-fine-tuning of a pretrained vision-language model so that actions are emitted as text tokens; the page that introduces the VLA term.
- [`diffusion-policy`](/atlas/diffusion-policy): action-sequence denoising with receding-horizon execution; vision encoder trained from scratch.
- [`octo`](/atlas/octo): transformer with readout tokens and a diffusion head, trained on Open X-Embodiment data and designed to be fine-tuned to new observation and action spaces.
- [`openvla`](/atlas/openvla): RT-2-style token recipe on an open Prismatic backbone with quantile-based bins, whose visual encoder concatenates [SigLIP](/atlas/siglip) and [DINOv2](/atlas/dinov2) features.
- [`pi0`](/atlas/pi0): VLM backbone with a separate action expert and flow-matching action chunks.

The family rests on [Transformer](/atlas/transformer) and [Attention Mechanism](/atlas/attention-mechanism). Pretrained vision-language backbones are covered in [Vision-Language Models](/atlas/vision-language-models), and image encoders of the ViT type are covered by [Vision Transformer](/atlas/vit).

# References

1. A. Brohan et al. *RT-1: Robotics Transformer for Real-World Control at Scale.* Robotics: Science and Systems, 2023. [arXiv:2212.06817](https://arxiv.org/pdf/2212.06817)
2. D. Driess et al. *PaLM-E: An Embodied Multimodal Language Model.* International Conference on Machine Learning, 2023. [arXiv:2303.03378](https://arxiv.org/pdf/2303.03378)
3. A. Brohan et al. *RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control.* Conference on Robot Learning, 2023. [arXiv:2307.15818](https://arxiv.org/pdf/2307.15818)
4. C. Chi, Z. Xu, S. Feng, E. Cousineau, Y. Du, B. Burchfiel, R. Tedrake, S. Song. *Diffusion Policy: Visuomotor Policy Learning via Action Diffusion.* Robotics: Science and Systems, 2023. [arXiv:2303.04137](https://arxiv.org/pdf/2303.04137)
5. D. Ghosh et al. *Octo: An Open-Source Generalist Robot Policy.* Robotics: Science and Systems, 2024. [arXiv:2405.12213](https://arxiv.org/pdf/2405.12213)
6. M. J. Kim et al. *OpenVLA: An Open-Source Vision-Language-Action Model.* Conference on Robot Learning, 2024. [arXiv:2406.09246](https://arxiv.org/pdf/2406.09246)
7. K. Black et al. *π₀: A Vision-Language-Action Flow Model for General Robot Control.* arXiv, 2024. [arXiv:2410.24164](https://arxiv.org/pdf/2410.24164)
