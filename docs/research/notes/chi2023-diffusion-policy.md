---
paper_id: chi2023-diffusion-policy
title: "Diffusion Policy: Visuomotor Policy Learning via Action Diffusion"
authors: ["C. Chi", "Z. Xu", "S. Feng", "E. Cousineau", "Y. Du", "B. Burchfiel", "R. Tedrake", "S. Song"]
year: 2023
url: https://arxiv.org/pdf/2303.04137
created: 2026-12-13
relevant_atlas_pages: [vit, clip, resnet, unet-segmentation, transformer, attention-mechanism, normalization, convolutional-neural-network, self-supervised-learning]
---

Edition note: the cache is arXiv v5, the extended journal-length version (RSS conference paper extended; "This work is an extended version of the conference paper", Sec. 1). Section and table numbers below refer to this version. Tables were read from the PDF (pp. 7-9, 17); the ar5iv HTML renders some tables with shifted columns.

# Setting

Behavior cloning (imitation learning) for robot visuomotor control. Input: the latest $T_o$ steps of observations $\mathbf{O}_t$ (camera images, optionally proprioception; or low-dimensional state in the "state" benchmarks) (Sec. 2.3). Output: a sequence of $T_p$ future robot actions, of which $T_a$ are executed before re-planning (Sec. 2.3). Action spaces covered: 2 to 14 dimensions in simulation (Table 3, "ActD"), 2 to 7 dimensions in the real-world benchmark (Table 3: Push-T 2, Pour and Spread 6, Mug Flip 7), bimanual end-effector poses plus gripper widths (Sec. 7.1). Training data: human teleoperated demonstrations (e.g. 200 proficient-human demos per robomimic task, 136 for real Push-T; Table 3, App. C.1.1) or scripted oracle (Block Push; Table 3 caption). Evaluation: 15 tasks from 4 benchmarks, simulated and real (Abstract; Sec. 5).

# Core idea

The policy is a conditional DDPM over the action sequence: starting from Gaussian noise $\mathbf{A}^K_t$, a noise-prediction network $\epsilon_\theta$ conditioned on the observations is applied $K$ times to denoise into $\mathbf{A}^0_t$ (Sec. 2.3, Fig. 2). The base DDPM update is $\mathbf{x}^{k-1}=\alpha(\mathbf{x}^{k}-\gamma\epsilon_{\theta}(\mathbf{x}^{k},k)+\mathcal{N}(0,\sigma^{2}I))$ (Eq. 1, Sec. 2.1), read as a noisy gradient step $\mathbf{x}'=\mathbf{x}-\gamma\nabla E(\mathbf{x})$ (Eq. 2). The visuomotor version models $p(\mathbf{A}_t|\mathbf{O}_t)$ (not the joint with observations): $\mathbf{A}^{k-1}_{t}=\alpha(\mathbf{A}^{k}_{t}-\gamma\epsilon_{\theta}(\mathbf{O}_{t},\mathbf{A}^{k}_{t},k)+\mathcal{N}(0,\sigma^{2}I))$ (Eq. 4), trained with $\mathcal{L}=MSE(\epsilon^{k},\epsilon_{\theta}(\mathbf{O}_{t},\mathbf{A}^{0}_{t}+\epsilon^{k},k))$ (Eq. 5; unconditioned form $\mathcal{L}=MSE(\epsilon^{k},\epsilon_{\theta}(\mathbf{x}^{0}+\epsilon^{k},k))$, Eq. 3). Because observations are conditioning rather than denoised output, the vision encoder runs once per policy inference, not once per denoising iteration (Sec. 2.3). Two denoiser backbones are offered: a 1D temporal CNN with FiLM conditioning on observation features and on $k$, and a minGPT-style time-series diffusion transformer in which noisy actions are input tokens and observations enter through cross-attention (Sec. 3.1, Fig. 2b/c). The vision encoder is a ResNet-18 trained from scratch end-to-end, with spatial-softmax pooling in place of global average pooling and GroupNorm in place of BatchNorm (Sec. 3.2). Action chunks are executed in a receding-horizon fashion; real-world inference uses DDIM to cut the number of denoising steps (Sec. 3.4, App. A.4).

Why the paper says it works (the paper's own argument, Sec. 4): (i) multimodality comes from stochastic initialisation plus stochastic sampling (Sec. 4.1); (ii) predicting an action sequence gives temporal consistency and robustness to idle actions (Sec. 4.3); (iii) the network learns the score, so the intractable normalisation constant of an energy-based policy never has to be estimated (Eq. 6-8, Sec. 4.4).

Equations in the note: Eq. 1-9 as numbered in the paper (Eq. 6 EBM density, Eq. 7 InfoNCE loss, Eq. 8 score identity, Eq. 9 LQR sanity-check loss), plus unnumbered: the optimal denoiser for a linear feedback expert (Sec. 4.5), the multi-step prediction $\mathbf{a}_{t+t'}=-\mathbf{K}(\mathbf{A}-\mathbf{B}\mathbf{K})^{t'}\mathbf{s}_t$ (Sec. 4.5), the linear plant $\mathbf{s}_{t+1}=\mathbf{A}\mathbf{s}_t+\mathbf{B}\mathbf{a}_t+\mathbf{w}_t$ (Sec. 4.5) and the average-improvement formula (App. B.2).

Eq. 6-8 for reference: $p_{\theta}(\mathbf{a}|\mathbf{o})=e^{-E_{\theta}(\mathbf{o},\mathbf{a})}/Z(\mathbf{o},\theta)$; $\mathcal{L}_{infoNCE}=-\log\frac{e^{-E_{\theta}(\mathbf{o},\mathbf{a})}}{e^{-E_{\theta}(\mathbf{o},\mathbf{a})}+\sum_{j=1}^{N_{neg}}e^{-E_{\theta}(\mathbf{o},\widetilde{\mathbf{a}}^{j})}}$; $\nabla_{\mathbf{a}}\log p(\mathbf{a}|\mathbf{o})=-\nabla_{\mathbf{a}}E_{\theta}(\mathbf{a},\mathbf{o})-\nabla_{\mathbf{a}}\log Z(\mathbf{o},\theta)\approx-\epsilon_{\theta}(\mathbf{a},\mathbf{o})$, where the $\log Z$ term is marked $=0$ (Sec. 4.4).

Eq. 9 and the following: with $T_p=1$ and expert $\mathbf{a}_t=-\mathbf{K}\mathbf{s}_t$, the loss is $\mathcal{L}=MSE(\epsilon^{k},\epsilon_{\theta}(\mathbf{s}_t,-\mathbf{K}\mathbf{s}_t+\epsilon^{k},k))$ (Eq. 9) and the optimal denoiser is $\epsilon_\theta(\mathbf{s},\mathbf{a},k)=\frac{1}{\sigma_k}[\mathbf{a}+\mathbf{K}\mathbf{s}]$ and DDIM sampling is stated to "converge to the global minima" at $\mathbf{a}=-\mathbf{K}\mathbf{s}$ (Sec. 4.5).

# Claimed contributions

The paper's primary claim is application-level: "Our primary contribution is to bring the above" advantages to the field of robotics (Sec. 1), with three listed technical contributions plus empirical results and, for this extended version, three additions.

- C1: Diffusion Policy, a visuomotor policy represented as a conditional denoising diffusion process over robot actions (Abstract; Sec. 1; Sec. 2).
- C2: Closed-loop action sequences. "Closed-loop action sequences." (Sec. 1 bullet 1): predict a high-dimensional action sequence and combine with receding-horizon control to re-plan continuously while keeping temporal action consistency.
- C3: Visual conditioning. "Visual conditioning." (Sec. 1 bullet 2): observations are conditioning, not part of the joint distribution, so the visual representation is extracted once regardless of the denoising iterations (stated to reduce computation and enable real-time inference).
- C4: Time-series diffusion transformer. "Time-series diffusion transformer." (Sec. 1 bullet 3): a transformer-based denoiser that "minimizes the over-smoothing effects of typical" CNN-based models (Sec. 1), claimed state of the art on tasks needing high-frequency action changes and velocity control.
- C5: Empirical: 15 tasks from 4 benchmarks, "with an average improvement of 46.9%" (Abstract; Sec. 1; Sec. 5.3; computation in App. B.2). Caveat on the paper's own aggregate: it is the mean over tasks of (max over the two Diffusion Policy variants minus max over baselines) / max baseline, ignoring mh results (App. B.2, 0.46858); B.2 does not say whether the max-checkpoint or the last-10-average numbers are used, and 0.46858 does not reproduce from the v5 Tables 1, 2, 4 under either reading (max-checkpoint gives 0.218, average 0.397), so cite the 46.9% as the paper's figure only.
- C6: Properties: multimodal action distributions, high-dimensional output space, stable training (Sec. 1 bullets; Sec. 4.1, 4.3, 4.4).
- C7 (extended version, Sec. 1): new control-theory discussion (Sec. 4.5); additional ablations on network architecture and pretraining/finetuning (Sec. 5.4); three real-world bimanual tasks (Egg Beater, Mat Unrolling, Shirt Folding; Sec. 7).

# Assumptions

1. Training data are demonstrations from which actions can be regressed (behavior cloning); the paper states "our implementation inherits limitations from behavior" cloning, such as suboptimal performance with inadequate demonstration data (Sec. 9). Hard.
2. Action data normalised so each dimension lies in $[-1,1]$ (min-max per dimension); DDPM clips the prediction to $[-1,1]$ each iteration, so zero-mean unit-variance normalisation leaves part of the action space "inaccessible" ("action space to be inaccessible") (App. A.1). Rotation dimensions are left unchanged. Hard (silent performance loss otherwise, note's inference from "Properly normalizing action data is critical to achieve best").
3. Position-control action spaces are the best-performing setting for Diffusion Policy (Sec. 4.2, Fig. 4); baselines worked best with velocity control (Sec. 5.2-5.3). Rotation: 3D axis-angle for velocity control, 6D representation (Zhou et al. 2019) for positional control (App. A.2). Soft.
4. Fixed horizons: $T_o=2$, $T_a=8$ and $T_p=16$ for most CNN-based tasks (Table 7); the paper found "horizon of 8 steps to be optimal for most tasks that we tested" optimal for most tasks (Sec. 5.3). Block Push, which uses a Markovian scripted oracle, needed very different horizons (App. A.4). Vision-based (especially CNN) policies degrade as $T_o$ grows, while state-based ones are insensitive; $T_o=2$ is the paper's compromise (App. B.1, Fig. 14). Soft.
5. Fast enough closed-loop control: the policy predicts at 10 Hz; on the UR5 Push-T station commands are linearly interpolated to 125 Hz (Sec. 6.1, App. D.0.1), and on the Franka station a mid-level controller at about 1 kHz interpolates them (App. D.1); inference latency must fit within the action horizon plus tolerated latency (up to 4 steps tolerated in simulation, Sec. 5.3, Fig. 5). Hard for real robots.
6. Random-crop image augmentation at training, static centre crop at inference (App. A.3). Soft.

# Failure regime

- CNN backbone with rapidly and sharply changing action sequences (e.g. velocity command spaces): "due to the inductive bias of temporal convolutions to prefer" low-frequency signals (Sec. 3.1). The transformer variant is the paper's remedy (Sec. 3.1).
- Transformer backbone is "more sensitive to hyperparameters" (Sec. 3.1); optimal attention dropout and weight decay vary greatly across tasks (App. A.4; Table 8: attention dropout 0.01 on Push-T vs 0.3 on most tasks, weight decay 1e-1 on Push-T vs 1e-3 elsewhere); increasing transformer size, in particular layers, sometimes hurts (App. A.4).
- Too long an action horizon reduces performance through slow reaction (Sec. 5.3, Fig. 5 left).
- Training a ViT-B/16 encoder from scratch "to be challenging" (22% success on robomimic Square PH; Table 5); frozen pretrained encoders perform poorly (ResNet-18 0.58, ResNet-34 0.40, CLIP ViT-B 0.70 versus 0.94/0.92 from scratch for the ResNets; Table 5). Real Push-T: pretrained ImageNet encoder 0.15 success, R3M 0.80, end-to-end 0.95 (Table 6).
- Real-world bimanual failures: Egg Beater 55% success over 20 trials (out-of-domain initial egg-beater position, missing or losing the crank handle), Mat Unrolling 75% (missed initial grasps, policy repeating the same behavior), Shirt Folding 75% (missed grasps for initial folding, being unable to stop adjusting at the end) (Sec. 7.3-7.5).
- Compute: "higher computational costs and inference latency compared" to simpler methods like LSTM-GMM, partly mitigated by action-sequence prediction but may not suffice for high-rate control (Sec. 9).
- Evaluation-code bug (paper's own footnote): only 22 environment initialisations were used for robomimic tasks instead of 50; the paper states this does not change its conclusion because all baselines are evaluated the same way (Sec. 5.2 footnote; also acknowledged in Sec. 11).

# Numerical sensitivity

- Noise schedule: Square Cosine Schedule from iDDPM (Sec. 3.3); $\alpha$ slightly below 1 "has been shown to improve stability" (Sec. 2.1, attributed to Ho et al. 2020). The schedule is described as controlling how much high- versus low-frequency structure of the action signal is captured (Sec. 3.3).
- Diffusion steps: simulation uses iDDPM with 100 training and 100 inference iterations (App. A.4, Tables 7-8); real-world uses DDIM with 100 training and 16 inference iterations (App. A.4, Tables 7-8). Sec. 3.4 instead states "using DDIM with 100 training iterations and 10 inference" iterations giving 0.1 s latency on an Nvidia 3080; this 10-vs-16 mismatch is inside the paper (note's inference: the appendix tables are the configuration actually used; the main text number may be from the conference version).
- Normalisation: min-max to $[-1,1]$ per action dimension; for near-constant dimensions shift to zero-mean without scaling (App. A.1).
- GroupNorm in the vision encoder is important in "conjunction with Exponential Moving Average" (Sec. 3.2). The paper never states an EMA decay: Sec. 3.2 is the only mention and Tables 7-8 have no EMA entry.
- Conditioning: FiLM observation conditioning beat inpainting on all tasks except Push-T; the DiffusionPolicy-C Push-T result in Table 1 used inpainting instead of FiLM (App. A.4).
- Optimisation: batch size 256 (state-based) and 64 (image-based); cosine schedule with linear warmup, 500 steps for CNN and 1000 for transformer; learning rate 1e-4 (Tables 7-8); weight decay 1e-6 (CNN, Table 7) and 1e-3 to 1e-1 (transformer, Table 8) (App. A.4). Epochs: 4500 for state-based, 3000 for image-based simulation tasks (Sec. 5.2); real Push-T trained for a fixed 12 h per method (App. C.1.2).
- Model sizes (millions, Tables 7-8): CNN diffusion network 256M on most simulation tasks (264M Transport) and 67M on real-world tasks; transformer diffusion network 9M on robomimic/Push-T/Block Push, 80M on Kitchen and real Push-T (emb dim 768, 8 layers); ResNet-18 vision encoder 22M (45M for Transport, which uses 4 cameras per Table 7).
- Precision requirement tasks: the paper flags Square, ToolHang and Push-T as HiPrec (Table 3).

# Applicability

- Use when: demonstrations are multimodal; tasks need action sequences or precise contact-rich manipulation; position-control end-effector interface; real-time inference at roughly 10 Hz is acceptable (Sec. 4, 6; Sec. 3.4).
- Don't use when: very high-rate control is required (Sec. 9); little demonstration data and no way to improve data (Sec. 9); the task needs behaviour beyond what demonstrations cover (behavior-cloning limitation, Sec. 9).
- The paper recommends starting with the CNN-based variant and moving to the transformer only if the task is complex or action rate is high, "at the cost of additional tuning" (Sec. 3.1 Recommendations).
- Compared against (Sec. 5, Tables 1, 2, 4, 6): LSTM-GMM (BC-RNN of robomimic), IBC (implicit behavioral cloning), BET (Behavior Transformers). Baselines are reported at their best from any source: LSTM-GMM reproduced by the authors, BET/IBC from the numbers reported in their original papers, each in its best action space (Sec. 5.2).
- Headline numbers (PDF Tables 1, 2): state-based, best-checkpoint, Diffusion Policy-C/T vs best baseline: e.g. Transport (ph) 0.94 / 1.00 vs LSTM-GMM 0.76 and BET 0.38; ToolHang (ph) 1.00 (T) vs LSTM-GMM 0.67; Square (ph) 1.00 vs 0.95. Visual policy ToolHang (ph) 0.95 (C) vs LSTM-GMM 0.68; Transport (ph) 1.00 vs 0.88 (best checkpoint; Table 2). Table 4 (state): Block Push p2 0.94 (T) vs BET 0.71; Kitchen p4 0.99 (C) vs BET 0.44, the Sec. 5.3 text says "metric and 213% improvement on Kitchen" (p4) and 32% on Block Push p2 (the 32% matches 0.94 vs 0.71; the 213% does not reproduce from Table 4, where 0.99 vs the best baseline 0.44 is +125% and vs LSTM-GMM 0.34 is +191%; flag for the page author, do not repeat the 213% figure). Real-world Push-T (Table 6): success 0.95, IoU 0.80 for the end-to-end CNN policy vs human demo 1.00 / 0.84, LSTM-GMM best 0.20 success, IBC best 0.00 success. Mug flipping: 90% over 20 trials vs LSTM-GMM 0% (Fig. 9; Sec. 6.2).

# Stated relations

The paper's own positioning toward prior work; every row needs counterpart confirmation (several targets have no Atlas page and are named by their citation, not an invented slug).

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Ho et al. 2020 DDPM (no page, not in index.yaml) | "We formulate visuomotor robot policies as Denoising" Diffusion Probabilistic Models (Sec. 2) | none (no Atlas page; method is an application of DDPM to action space) | - | The relation is "applies"; not expressible with the vocabulary, and the counterpart has no page. |
| Implicit Behavioral Cloning (Florence et al. 2021; no page, not in index.yaml) | existing implicit policies "are unstable to train due to the necessity of" drawing negative samples (Sec. 8) | none (counterpart has no page; would be compared_with if one is added) | - | Sec. 4.4 gives the argument: negative sampling to estimate $Z$ vs score learning. IBC is the main implicit-policy baseline in Tables 1, 2, 4 and 6. |
| BC-RNN / LSTM-GMM (Mandlekar et al. 2021; no page) | "exhibit mode collapse" (Sec. 8) | none (no page) | - | Baseline in all benchmark tables. |
| BET (Shafiullah et al. 2022; no page) | Fig. 3 caption: BET "to commit to a single mode due to its lack of temporal action" consistency (Sec. 4.1) | none (no page) | - | The transformer variant adopts the minGPT-based architecture from BET: "the transformer architecture from minGPT" (Sec. 3.1). |
| transformer | Transformers (Vaswani et al. 2017) as one of two denoiser backbones (Sec. 3.1) | none (data-flow/usage, not a build-on of a different method) | - | Concept page prerequisite candidate rather than a relation edge. |
| unet-segmentation | CNNs (Ronneberger et al. 2015) cited as the CNN backbone type (Sec. 3.1) | none | - | The paper actually adopts the 1D temporal CNN of Janner et al. (2022b) "with a few modifications" (Sec. 3.1), citing Ronneberger for the CNN type; do not claim a U-Net edge. |
| Janner et al. 2022 (Diffuser; no page) | the policy approximates the conditional distribution "instead of" the joint distribution used by Janner et al. (2022a) for planning (Sec. 2.3) | none (no page) | - | CNN backbone is adapted from Janner et al. (Sec. 3.1). |
| Pearce et al. 2023, Reuss et al. 2023, Hansen-Estruch et al. 2023 (no pages) | "Concurrent to us, Pearce et al. (2023), Reuss et al." (2023) and Hansen-Estruch et al. (2023), and "empirical findings largely concur in the simulated regime" (Sec. 8) | none (no pages; would be parallel_foundation_with if pages are added) | - | Paper says they focus on sampling strategies, classifier-free guidance and RL; this paper on action spaces and real-world design. |
| resnet | "standard ResNet-18 (without pretraining) as the encoder" as the visual encoder (Sec. 3.2) | none (component usage) | - | |
| vit | ViT-B/16 with CLIP pretraining evaluated as an encoder ablation (Sec. 5.4, Table 5) | none (evaluation only) | - | Finetuned CLIP ViT-B/16 reaches 0.98 on robomimic Square (ph), end-to-end ResNet-18 0.94. |

# Connections

- Builds on (cited by the paper; only ids registered in `docs/papers/index.yaml` are listed): ronneberger2015-unet (CNN denoiser type, Sec. 3.1), he2016-resnet (ResNet-18/34 encoders; cited in Sec. 5.4, ResNet-18 named uncited in Sec. 3.2), wu2018-groupnorm (GroupNorm in the encoder, Sec. 3.2), vaswani2017-attention (transformer denoiser, Sec. 3.1), dosovitskiy2020-vit and radford2021-clip (encoder ablation, Sec. 5.4). Not in the index, so named only by citation: DDPM (Ho et al. 2020), iDDPM (Nichol and Dhariwal 2021), DDIM (Song et al. 2021), FiLM (Perez et al. 2018), IBC (Florence et al. 2021), BET (Shafiullah et al. 2022), robomimic (Mandlekar et al. 2021), R3M (Nair et al. 2022).
- Enables: the paper makes no statement about later work. Registered sibling robot-policy papers in this wave (brohan2023-rt1, driess2023-palme, brohan2023-rt2, octo2024-octo, kim2024-openvla, black2024-pi0) are not cited by this version (not found in its reference list); any link to them belongs in their own notes.
- Refutes / supersedes: none stated.

# Atlas update plan

## NEW: diffusion-policy
Type: model
Category: robot learning / visuomotor policy (? the schema `domain` value for robotics was not checked; confirm against the frontmatter schema before drafting)
Primary source: this paper
Page-criterion check: the paper is a clear, self-contained named method (conditional action diffusion with receding horizon, CNN and transformer denoisers) with explicit architecture, hyperparameters (Tables 7-8) and benchmark results, so it meets the model-page bar for a deep-learning model that does not exist yet in `content/models/`.
Bullets:
- Motivation: behavior cloning with multimodal demonstrations, sequential correlation, high precision (Sec. 1); explicit, implicit (EBM) and diffusion policy representations (Fig. 1; Sec. 8).
- Architecture: Eq. 4-5; observation conditioning (FiLM for CNN, cross-attention for transformer); $T_o=2$, $T_a=8$, $T_p=16$ (Table 7); ResNet-18 encoder with spatial softmax and GroupNorm (Sec. 3.2); square cosine schedule (Sec. 3.3); DDIM 100 train / 16 inference real-world (App. A.4).
- Assessment: 15 tasks, average improvement 46.9% (with the App. B.2 definition and the 22-initialisation footnote); strongest gaps ToolHang, Transport, Kitchen p4; position-control synergy (Sec. 4.2); stability vs IBC (Sec. 4.4, Fig. 6); limits (Sec. 9).
- Relations: no edges (see Stated relations table; all counterparts lack pages or are component usage). Do not add `feeds_into` from resnet, vit, transformer (component usage, Rule C).
- Prerequisites to propose from existing slugs: convolutional-neural-network, transformer, attention-mechanism, normalization. No diffusion-model or energy-based-model concept page exists on disk; a `diffusion-models` concept page would need at least 3 distinct sources (DDPM, iDDPM, DDIM, score matching), none of which is registered yet. Not proposed from this paper alone.

## UPDATE: vit
Section: Assessment / where it appears (optional)
Bullet: the paper's Table 5 reports ViT-B/16 (CLIP-pretrained) as a visuomotor encoder ablation: from scratch 0.22, frozen 0.70, finetuned (10x lower learning rate) 0.98 on robomimic Square (ph); ResNet-18 best 0.94 (Sec. 5.4). Low priority; add only if the page has a downstream-use section.

## UPDATE: resnet
Section: Assessment / where it appears (optional)
Bullet: ResNet-18 without pretraining, spatial-softmax pooling replacing global average pooling and GroupNorm replacing BatchNorm, trained end-to-end as the visual encoder of Diffusion Policy (Sec. 3.2); ResNet-18/34 ImageNet-21k variants in Table 5. Low priority.

## UPDATE: normalization
Section: where it appears (optional)
Bullet: Sec. 3.2 replaces BatchNorm with GroupNorm because of an interaction with Exponential Moving Average weights (important in "conjunction with Exponential Moving Average"). Low priority; the claim is the paper's own and is stated without an experiment in the text read.

No update planned for clip, unet-segmentation, transformer, attention-mechanism, convolutional-neural-network, self-supervised-learning: the paper only uses them as components or ablation settings.

# Provenance

All locators refer to arXiv v5 (cache `docs/papers/.cache/chi2023-diffusion-policy.{pdf,txt,html}`); tables checked on PDF pages 7-9 and 17.

- Eq. 1-2: Sec. 2.1. Eq. 3: Sec. 2.2. Eq. 4-5: Sec. 2.3. Eq. 6-8: Sec. 4.4. Eq. 9 and the optimal denoiser, trajectory prediction and linear plant: Sec. 4.5. Improvement formula: App. B.2.
- Horizons $T_o$, $T_a$, $T_p$ definitions: Sec. 2.3; values: Table 7 (CNN) and Table 8 (transformer) (PDF p. 17). Table 8 Tp is 10 on robomimic tasks (Lift, Can, Square, Transport, ToolHang), 16 on Push-T and Kitchen and real Push-T, 5 on Block Push (velocity, $T_o=3$, $T_a=1$); Table 7 Block Push is $T_o=3$, $T_a=1$, $T_p=12$.
- Diffusion steps: Table 7 / 8 "D-Iters Train" 100; "D-Iters Eval" 100 in simulation, 16 in real world (App. A.4). Sec. 3.4 gives 10 inference steps / 0.1 s on an Nvidia 3080 (inconsistent with 16).
- Optimiser: Tables 7-8 (Lr 1e-4; WDecay 1e-6 CNN, 1e-3 / 1e-1 transformer), App. A.4 (batch 256 / 64; warmup 500 / 1000 steps).
- Model sizes: Tables 7-8 (units millions per caption).
- Benchmark results: Table 1 (state, PDF p. 7), Table 2 (visual, PDF p. 7; the text and captions refer to it as "Tab 2" twice), Table 4 (multi-stage, p. 8), Table 5 (encoders, p. 9), Table 6 (real-world Push-T, p. 9). Real-world task stats: Sec. 6.2 (mug flip 90%, 20 trials), Sec. 6.3 (pour IoU 0.74 vs human 0.79; spread coverage 0.77 vs 0.79), Sec. 7.3-7.5 (55%, 75%, 75% over 20 trials with 210, 162, 284 demonstrations).
- Table 3 (PDF p. 7): demonstration counts and step limits. Kitchen is listed as 656 demonstrations in Table 3 but the text of Sec. 5.1 says 566 demonstrations (internal inconsistency; Table 3 value "656" and text value "566" both appear on PDF p. 7).
- Table 7 oddity: Transport ImgRes is printed "4x84x85" while CropRes is 4x76x76 (probable typo for 84x84; ?).
- Latency tolerance: Sec. 5.3, Fig. 5 right (up to 4 steps).
- Control rates: Sec. 6.1 (10 Hz policy, 125 Hz robot) and App. D.0.1 (UR5 interpolation, limits 0.43 m/s); App. D.1 (Franka tele-op and policy at 10 Hz, mid-level controller about 1 kHz).
- Real Push-T training: 136 demonstrations (App. C.1.1), 12 h fixed training budget, 20 evaluation episodes per method (App. C.1.2).
- Short verbatim quotes used above (each verified present on a single line of the cache `.txt` unless marked): see the quoted fragments in Claimed contributions, Assumptions, Failure regime, Numerical sensitivity and Stated relations.
- Caches checked: `.pdf`, `.txt` (two-column pdftotext, interleaves columns, so only in-column fragments were quoted) and `.html` (LaTeX alt text for equations; some table columns shifted, overridden by PDF).
