---
title: "Diffusion Policy"
date: 2026-12-13
summary: "Visuomotor policy represented as a conditional denoising diffusion process over a sequence of robot actions, conditioned on the latest observations and executed in receding-horizon fashion, with a 1D temporal CNN or a time-series transformer as the noise-prediction network and an end-to-end ResNet-18 encoder — 46.9% average improvement over baselines, as reported by the paper for its simulation benchmarks (Tables 1, 2 and 4)."
tags: ["deep-learning"]
domain: robot-guidance
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: diffusion
params: "CNN denoiser 256M (most simulation tasks), 67M (real-world tasks); transformer denoiser 9M (robomimic, Push-T, Block Push), 80M (Kitchen, real Push-T)"
prerequisites: [vision-language-action-models, transformer, attention-mechanism, convolutional-neural-network, normalization]
failureModes: []
relations:
  - type: feeds_into
    target: octo
    confidence: medium
    caution: "Octo reuses Diffusion Policy's conditional denoising of action chunks as a small MLP head on transformer readout tokens, not Chi's CNN/transformer denoiser."
  - type: compared_with
    target: openvla
    confidence: medium
    caution: "Evidence is OpenVLA's Franka and LIBERO tests: from-scratch DP leads on most narrow single-instruction tasks, fine-tuned OpenVLA on diverse language-conditioned ones."
sources:
  primary: chi2023-diffusion-policy
  references:
    - he2016-resnet
    - wu2018-groupnorm
    - vaswani2017-attention
    - dosovitskiy2020-vit
    - radford2021-clip
    - kim2024-openvla
  notes: |
    DDPM update Eq. 1 and gradient-step reading Eq. 2 (Sec. 2.1); training
    loss Eq. 3 (Sec. 2.2); visuomotor update Eq. 4 and loss Eq. 5 (Sec. 2.3);
    EBM density, InfoNCE and score identity Eq. 6-8 (Sec. 4.4); LQR sanity
    check Eq. 9 (Sec. 4.5). Backbones Sec. 3.1, encoder Sec. 3.2, noise
    schedule Sec. 3.3, real-world inference Sec. 3.4. Hyperparameters App.
    A.4, Tables 7-8. Task statistics Table 3. Results Tables 1, 2, 4 (state,
    visual, multi-stage), Table 5 (encoders), Table 6 (real Push-T), Sec.
    5.3, 6, 7. Average-improvement definition App. B.2. Limitations Sec. 9.
implementations:
  - role: official
    repo: https://github.com/real-stanford/diffusion_policy
    commit: 5ba07ac6661db573af695b419a7947ecb704690f
    framework: pytorch
    license: MIT
---

# Motivation

Diffusion Policy takes the latest $T_o$ steps of observations $\mathbf{O}_t$ (camera images, optionally proprioception, or low-dimensional state in the state-based benchmarks) and outputs a sequence of $T_p$ future robot actions, of which $T_a$ are executed before the policy re-plans (§2.3). It addresses behavior cloning from human teleoperated or scripted demonstrations, where the paper names multimodal action distributions, sequential correlation of actions and a need for high precision as the difficulties (§1). The distinguishing element is the representation: the policy is a conditional denoising diffusion process over the action sequence, so the intractable normalisation constant of an energy-based policy never has to be estimated, and the vision encoder is run once per policy inference rather than once per denoising iteration (§2.3, §4.4). The paper presents bringing these properties to robotics as its primary contribution (§1). Figures on this page follow the extended arXiv version of the paper, which adds the control-theory discussion (§4.5), encoder and pretraining ablations (§5.4) and three bimanual tasks (§7).

# Architecture

**Family & shape.** Diffusion, with a conditional noise-prediction network $\epsilon_\theta$. Starting from Gaussian noise $\mathbf{A}^K_t$, the network is applied $K$ times conditioned on $\mathbf{O}_t$ to produce the noise-free action sequence $\mathbf{A}^0_t$ (§2.3, Fig. 2). Action spaces range from 2 to 14 dimensions in simulation and from 2 to 7 in the real-world benchmark (Table 3: Push-T 2, Pour and Spread 6, Mug Flip 7), and the bimanual tasks use end-effector poses plus gripper widths (§7.1). The paper evaluates 15 tasks from 4 benchmarks, simulated and real (Abstract, §5).

**Blocks.** The base denoising update (DDPM) and its reading as a noisy gradient step are

:::definition[DDPM update and gradient step]
$$
\mathbf{x}^{k-1}=\alpha\left(\mathbf{x}^{k}-\gamma\,\epsilon_{\theta}(\mathbf{x}^{k},k)+\mathcal{N}(0,\sigma^{2}I)\right), \qquad \mathbf{x}'=\mathbf{x}-\gamma\nabla E(\mathbf{x})
$$
The first equation is the update (Eq. 1) and the second the gradient step it is read as (Eq. 2); $\epsilon_\theta$ predicts the noise at iteration $k$ (§2.1). The paper attributes to Ho et al. 2020 the observation that $\alpha$ slightly below 1 improves stability (§2.1).
:::

The visuomotor version models the conditional $p(\mathbf{A}_t\mid\mathbf{O}_t)$ rather than the joint distribution with observations, which the paper contrasts with the joint distribution that Janner et al. use for planning (§2.3):

:::definition[Conditional action denoising and loss]
$$
\mathbf{A}^{k-1}_{t}=\alpha\left(\mathbf{A}^{k}_{t}-\gamma\,\epsilon_{\theta}(\mathbf{O}_{t},\mathbf{A}^{k}_{t},k)+\mathcal{N}(0,\sigma^{2}I)\right), \qquad
\mathcal{L}=\mathrm{MSE}\left(\epsilon^{k},\ \epsilon_{\theta}(\mathbf{O}_{t},\mathbf{A}^{0}_{t}+\epsilon^{k},k)\right)
$$
The update is Eq. 4 and the loss Eq. 5; the unconditioned form of the loss is $\mathcal{L}=\mathrm{MSE}(\epsilon^{k},\epsilon_{\theta}(\mathbf{x}^{0}+\epsilon^{k},k))$ (Eq. 3, §2.2). Because observations condition the network and are not part of the denoised output, the visual representation is extracted once per policy inference, regardless of the number of denoising iterations (§1, §2.3).
:::

Two denoiser backbones are offered (§3.1, Fig. 2):

- A 1D temporal CNN, taken from Janner et al. (2022b) with a few modifications, conditioned on the observation features and on the iteration $k$ with Feature-wise Linear Modulation (FiLM). The paper attributes to the inductive bias of temporal convolutions a preference for low-frequency signals, so this backbone performs worse when the action sequence changes rapidly and sharply, as in velocity command spaces.
- A minGPT-style time-series diffusion transformer ([Transformer](/atlas/transformer)), in which the noisy actions are input tokens and the observations enter through the multi-head cross-attention layer of each decoder block. It is the paper's remedy for the CNN's over-smoothing but is "more sensitive to hyperparameters".

The paper recommends starting with the CNN variant and moving to the transformer if performance is low due to task complexity or high-rate action changes, "at the cost of additional tuning" (§3.1). It states that the choice of noise-prediction network is independent of the visual encoder (§3.1).

The visual encoder is a standard ResNet-18 ([ResNet](/atlas/resnet)) without pretraining, trained end-to-end, with spatial softmax pooling in place of global average pooling and GroupNorm in place of BatchNorm; the paper reports GroupNorm to be important "in conjunction with Exponential Moving Average" and never states an EMA decay (§3.2). The paper treats the encoder as swappable: ResNet-34 and ViT-B/16 appear in an ablation (§5.4). The noise schedule is the Square Cosine Schedule of iDDPM (§3.3). Action chunks are executed in receding-horizon fashion; for the paper's analysis a policy that predicts $T_p$ steps and executes $T_a$ of them gives temporal consistency and robustness to idle actions (§4.3). Position control is the best-performing action space for Diffusion Policy, whereas baselines performed best with velocity control (§4.2, §5.2-5.3). Rotations use 3D axis-angle for velocity control and the 6D representation of Zhou et al. (2019) for positional control (App. A.2).

For the justification over energy-based policies, the paper writes an implicit policy as $p_\theta(\mathbf{a}\mid\mathbf{o})=e^{-E_\theta(\mathbf{o},\mathbf{a})}/Z(\mathbf{o},\theta)$ (Eq. 6), trained with an InfoNCE-style loss that needs negative samples $\widetilde{\mathbf{a}}^{j}$ to estimate $Z$ (Eq. 7), and notes that the gradient of the log-density does not involve $Z$:

$$
\nabla_{\mathbf{a}}\log p(\mathbf{a}\mid\mathbf{o})=-\nabla_{\mathbf{a}}E_\theta(\mathbf{a},\mathbf{o})-\underbrace{\nabla_{\mathbf{a}}\log Z(\mathbf{o},\theta)}_{=0}\approx-\epsilon_\theta(\mathbf{a},\mathbf{o})
$$

(Eq. 8, §4.4). The paper also gives a sanity check for a linear plant $\mathbf{s}_{t+1}=\mathbf{A}\mathbf{s}_t+\mathbf{B}\mathbf{a}_t+\mathbf{w}_t$ with expert $\mathbf{a}_t=-\mathbf{K}\mathbf{s}_t$ and $T_p=1$: the loss is $\mathcal{L}=\mathrm{MSE}(\epsilon^{k},\epsilon_\theta(\mathbf{s}_t,-\mathbf{K}\mathbf{s}_t+\epsilon^{k},k))$ (Eq. 9), the optimal denoiser is $\epsilon_\theta(\mathbf{s},\mathbf{a},k)=\frac{1}{\sigma_k}[\mathbf{a}+\mathbf{K}\mathbf{s}]$, and DDIM sampling is stated to converge to the global minima at $\mathbf{a}=-\mathbf{K}\mathbf{s}$ (§4.5).

**Training.** Demonstrations come from human teleoperation (for example 200 proficient-human demonstrations per robomimic task and 136 for real Push-T; Table 3, App. C.1.1) or from a scripted oracle (Block Push; Table 3 caption, App. A.4). Action data are min-max normalised per dimension to $[-1,1]$, since DDPM clips the prediction to $[-1,1]$ at each iteration and zero-mean unit-variance normalisation would leave part of the action space inaccessible; rotation dimensions are left unchanged, and near-constant dimensions are only shifted to zero mean (App. A.1). Images are randomly cropped at training and centre-cropped at inference (App. A.3). Simulation uses iDDPM with 100 training and 100 inference iterations; the real-world setting uses DDIM with 100 training iterations and 16 inference iterations (App. A.4, Tables 7-8). The optimiser setup is a cosine schedule with linear warmup, 500 steps for the CNN and 1000 for the transformer, learning rate 1e-4, batch size 256 (state-based) and 64 (image-based), weight decay 1e-6 for the CNN (Table 7) and between 1e-3 and 1e-1 for the transformer (Table 8) (App. A.4). Simulation policies train for 4500 epochs (state-based) or 3000 epochs (image-based) (§5.2); the real Push-T policies train for a fixed 12 hours per method (App. C.1.2). Horizons are $T_o=2$, $T_a=8$ and $T_p=16$ for most CNN-based tasks (Table 7), with real Push-T using $T_a=6$; the paper finds a horizon of 8 steps "to be optimal for most tasks that we tested" (§5.3). Vision-based policies, especially the CNN, degrade as $T_o$ grows, while state-based ones are insensitive; $T_o=2$ is the paper's compromise (App. B.1, Fig. 14). FiLM observation conditioning beat inpainting on all tasks except Push-T, and the DiffusionPolicy-C Push-T result in Table 1 used inpainting instead of FiLM (App. A.4). Headline results are given under Assessment.

**Complexity.** Table 7-8 sizes, in millions of parameters: the CNN denoiser has 256M on most simulation tasks and 67M on the real-world tasks; the transformer denoiser has 9M on robomimic, Push-T and Block Push and 80M on Kitchen and real Push-T (embedding dimension 768, 8 layers); the ResNet-18 encoder has 22M. The policy predicts at 10 Hz; on the UR5 Push-T station the commands are linearly interpolated to 125 Hz for robot execution (§6.1, App. D.0.1), and on the Franka station a mid-level controller running at about 1 kHz interpolates them (App. D.1); in simulation the policy tolerates up to 4 steps of latency (§5.3, Fig. 5).

# Implementations

The authors' repository provides Colab notebooks for the state-based and vision-based environments, and for each experiment behind the paper's Tables 1, 2 and 4 (as the README numbers them) a `config.yaml`, training and evaluation logs, and the best and last checkpoints, hosted on the project website. It also provides the training data downloads and the setup of the real-robot Push-T task (UR5, two RealSense D415 cameras, SpaceMouse teleoperation). The repository is not a fork and is not archived, and its code is MIT-licensed.

# Assessment

**Novelty.**

- Represents a visuomotor policy as a conditional denoising diffusion process over action sequences (Abstract, §2), where the paper positions existing explicit policies as prone to mode collapse and existing implicit policies as unstable to train because they need negative samples (§8).
- Combines action-sequence prediction with receding-horizon control, and conditions on observations so that the visual representation is extracted once regardless of the number of denoising iterations (§1).
- Adds a time-series diffusion transformer alongside the CNN denoiser, which the paper claims minimises over-smoothing and gives state-of-the-art results on tasks that need high-frequency action changes and velocity control (§1).
- Reports concurrent work by Pearce et al., Reuss et al. and Hansen-Estruch et al. and states that the empirical findings largely concur in the simulated regime; the paper says it focuses on action spaces and real-world design, whereas those works focus on sampling strategies, classifier-free guidance and reinforcement learning (§8).

**Strengths.**

- Across 15 tasks from 4 benchmarks the paper reports an average improvement of 46.9% (Abstract, §5.3, App. B.2), as reported by the paper; App. B.2 computes it over the simulation results of Tables 1, 2 and 4 (mh results ignored). Baselines are reported at their best from any source: LSTM-GMM (the BC-RNN of robomimic) as reproduced by the authors, and BET and IBC from the numbers reported in their original papers, each in its best action space (§5.2).
- State-based robomimic (Table 1; max-checkpoint success, the first of the paper's max / last-10-average pair): Transport (ph) 0.94 for the CNN variant and 1.00 for the transformer variant against 0.76 for LSTM-GMM and 0.38 for BET; ToolHang (ph) 1.00 for the transformer variant against 0.67 for LSTM-GMM; Square (ph) 1.00 against 0.95.
- Image-based robomimic (Table 2; max-checkpoint success): ToolHang (ph) 0.95 for the CNN variant against 0.68 for LSTM-GMM; Transport (ph) 1.00 against 0.88.
- Multi-stage state-based tasks (Table 4): Block Push p2 0.94 for the transformer variant against 0.71 for BET, a 32% relative improvement that the paper's text also states (§5.3); Kitchen p4 0.99 for the CNN variant against 0.44 for BET.
- Real-world Push-T (Table 6, §6.1): 0.95 success and 0.80 IoU for the end-to-end CNN policy against 1.00 and 0.84 for a human demonstration; the best LSTM-GMM variant reaches 0.20 success and the best IBC variant 0.00. In Table 6, the same policy with a pretrained ImageNet encoder gets 0.15 success, with R3M 0.80, and with the end-to-end encoder 0.95.
- Real-world Mug Flip: 90% success over 20 trials, against 0% for an LSTM-GMM trained on a subset of the same data (§6.2, Fig. 9). On the Pour and Spread tasks the policy is close to human demonstrations, with IoU 0.74 against 0.79 for Pour and coverage 0.77 against 0.79 for Spread (§6.3, Fig. 10).
- Bimanual tasks (§7): Egg Beater 55% over 20 trials (210 demonstrations), Mat Unrolling 75% (162) and Shirt Folding 75% (284), each over 20 trials (§7.3-7.5).
- Encoder ablation on robomimic Square (ph) (Table 5, §5.4): end-to-end ResNet-18 reaches 0.94 and ResNet-34 0.92; frozen pretrained encoders perform worse (ResNet-18 0.58, ResNet-34 0.40, CLIP ViT-B 0.70), and a ViT-B/16 trained from scratch gets only 22%, while a finetuned CLIP ViT-B/16 ([ViT](/atlas/vit), [CLIP](/atlas/clip)) reaches 0.98 (§5.4).

**Limitations.**

- The implementation inherits the limitations of behavior cloning, such as suboptimal performance when demonstration data are inadequate (§9); the paper also reports higher computational cost and inference latency than simpler methods such as LSTM-GMM, partly mitigated by action-sequence prediction but possibly insufficient for high-rate control (§9).
- The CNN variant struggles when action sequences change rapidly and sharply, and the transformer variant is sensitive to hyperparameters: optimal attention dropout and weight decay vary greatly across tasks (for example attention dropout 0.01 on Push-T against 0.3 on most tasks, weight decay 1e-1 against 1e-3; Table 8), and increasing transformer size, in particular the number of layers, sometimes hurts (§3.1, App. A.4).
- Too long an action horizon reduces performance through slow reaction (§5.3, Fig. 5).
- Training a ViT-B/16 encoder from scratch is challenging (22% success on Square (ph), §5.4, Table 5), and in Table 6 a pretrained ImageNet encoder is far worse than the end-to-end encoder (0.15 against 0.95).
- Bimanual failures: Egg Beater with an out-of-domain initial egg-beater position or a missed or lost crank handle, Mat Unrolling with missed initial grasps and repeated behaviour, Shirt Folding with missed grasps for the initial fold and an inability to stop adjusting at the end (§7.3-7.5).
- Evaluation caveat from the paper's own footnote: the robomimic evaluation used only 22 environment initialisations instead of 50; the paper states this does not change its conclusion because all baselines are evaluated the same way (§5.2 footnote, §11).

## When to choose Diffusion Policy over OpenVLA

All the head-to-head evidence is in OpenVLA's paper (Tables 7 and 12), not this one. There Diffusion Policy was trained from scratch on 10-150 demonstrations per task and set against a fine-tuned 7B OpenVLA. The group averages favour OpenVLA: Franka-Tabletop 48.5 ± 4.9% for Diffusion Policy against 67.2 ± 4.0%, and Franka-DROID 35.0 ± 8.0% against 58.3 ± 7.2% (Table 7, full variant; the matched variant scored 43.4% on Franka-Tabletop). In distribution, Diffusion Policy wins two of the three narrow single-instruction tasks, Put Carrot in Bowl at 90.0% against 70.0% and Pour Corn into Pot at 100.0% against 50.0%, and OpenVLA matches or beats it on Flip Pot Upright and on the diverse multi-instruction tasks. OpenVLA's authors note Diffusion Policy's smoother, more precise trajectories on narrow dexterous tasks.

On LIBERO (Table 12) the averages are 72.4 ± 0.7% against 76.5 ± 0.6%, with Diffusion Policy best on the Object suite, 92.5 ± 0.7% against 88.4 ± 0.8%. That protocol uses the DROID-paper Diffusion Policy implementation with DistilBERT language embeddings, a third-person camera only, so it is not this paper's setup. For scale, this paper lists denoisers from 9M (transformer, several simulation tasks) to 264M (CNN, Transport; 256M on most simulation tasks), plus a 22M ResNet-18 encoder (45M on Transport) on image tasks, against 7B for OpenVLA.

OpenVLA's authors suggest fine-tuned OpenVLA as a strong default for imitation learning, particularly with a diverse set of language instructions (§5.2). Preferring Diffusion Policy for a narrow, dexterous task with its own demonstration set is an inference from their Table 7 and their remark on smoother trajectories, not a statement of either paper.

# References

1. Chi, C., Xu, Z., Feng, S., Cousineau, E., Du, Y., Burchfiel, B., Tedrake, R., & Song, S. *Diffusion Policy: Visuomotor Policy Learning via Action Diffusion.* Extended version (arXiv 2303.04137v5, 2024) of the Robotics: Science and Systems 2023 paper by Chi, Feng, Du, Xu, Cousineau, Burchfiel and Song. [arXiv 2303.04137](https://arxiv.org/abs/2303.04137)
2. He, K., Zhang, X., Ren, S., & Sun, J. *Deep Residual Learning for Image Recognition.* CVPR, 2016. [arXiv 1512.03385](https://arxiv.org/abs/1512.03385)
3. Wu, Y., & He, K. *Group Normalization.* ECCV, 2018. [arXiv 1803.08494](https://arxiv.org/abs/1803.08494)
4. Vaswani, A. et al. *Attention Is All You Need.* NeurIPS, 2017. [arXiv 1706.03762](https://arxiv.org/abs/1706.03762)
5. Dosovitskiy, A. et al. *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale.* ICLR, 2021. [arXiv 2010.11929](https://arxiv.org/abs/2010.11929)
6. Radford, A. et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arXiv 2103.00020](https://arxiv.org/abs/2103.00020)
7. Kim, M. J. et al. *OpenVLA: An Open-Source Vision-Language-Action Model.* CoRL, 2024. [arXiv 2406.09246](https://arxiv.org/abs/2406.09246)
