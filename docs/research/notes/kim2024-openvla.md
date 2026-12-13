---
paper_id: kim2024-openvla
title: "OpenVLA: An Open-Source Vision-Language-Action Model"
authors: ["M. J. Kim", "K. Pertsch", "S. Karamcheti", "T. Xiao", "A. Balakrishna", "S. Nair", "R. Rafailov", "E. Foster", "G. Lam", "P. Sanketi", "Q. Vuong", "T. Kollar", "B. Burchfiel", "R. Tedrake", "D. Sadigh", "S. Levine", "P. Liang", "C. Finn"]
year: 2024
url: https://arxiv.org/pdf/2406.09246
created: 2026-12-13
relevant_atlas_pages: [siglip, dinov2, llava, vit, transformer, attention-mechanism, clip]
---

# Setting

A generalist, language-conditioned robot manipulation policy. Input: one third-person RGB image (224 x 224 px) plus a natural-language task instruction (Fig. 2; §3.4 Image Resolution; §6 "it currently only supports single-image observations"). Output: a 7-dimensional end-effector control action ("[Δx, Δθ, ΔGrip]", Fig. 1 / Fig. 2), emitted as discrete tokens by a language model. Training data: 970k real-robot trajectories curated from Open X-Embodiment (§3.3; Fig. 1). Target regime: single-arm end-effector control with at least one 3rd-person camera (§3.3). The paper evaluates (a) "out-of-the-box" multi-robot control (WidowX, Google robot; §5.1) and (b) fine-tuning to new robots/tasks (Franka; §5.2), parameter-efficient fine-tuning (§5.3) and quantised inference (§5.4).

# Core idea

OpenVLA fine-tunes a pretrained vision-language model (Prismatic-7B) so that it emits robot actions as ordinary language tokens (§3.2). Prismatic-7B = a two-part visual encoder (SigLIP and DinoV2, patch features concatenated channel-wise), a 2-layer MLP projector, and a 7B Llama 2 backbone (§3.1, Fig. 2). Each action dimension is discretised separately into 256 bins; bin edges uniformly divide the interval between the 1st and 99th quantile of that dimension in the training data (§3.2). The 256 least-used Llama tokenizer tokens are overwritten with the action tokens (§3.2). Training is standard next-token prediction with cross-entropy computed on the predicted action tokens only (§3.2). The model is trained for 27 epochs with a fixed learning rate 2e-5 (§3.4). No equation is displayed in the paper; the discretisation and loss are described in prose (§3.2).

Recipe details reported (all §3.4 unless noted): fine-tune the vision encoder (frozen was worse); 224 px input (384 px gave "no performance difference" at 3x training time); no learning-rate warmup. Infrastructure (§3.5): 64 A100 GPUs, 14 days, 21,500 A100-hours, batch size 2048; inference needs 15 GB in bfloat16 and runs at approximately 6 Hz on one RTX 4090 (without compilation or speculative decoding).

# Claimed contributions

- C1: Open VLA release. "we introduce OpenVLA, a 7B-parameter open-source VLA that establishes a new" state of the art for generalist manipulation policies (§1); all checkpoints, fine-tuning notebooks and the PyTorch training codebase released (§1 last paragraph, §4). Related Work (§2): "(4) OpenVLA is the first generalist VLA that is open-source and thus" supports future VLA research.
- C2: Outperforms the closed 55B RT-2-X "by 16.5% absolute success rate across 29 evaluation tasks" with 7x fewer parameters (Abstract; §1). Per-embodiment numbers in Provenance (Table 4, Table 6).
- C3: First study of fine-tuning VLAs: full fine-tuning on 10-150 demonstrations outperforms from-scratch Diffusion Policy by 20.4% in aggregate over the seven Franka tasks (Fig. 5 'Average': 63.8% vs 43.4%; Diffusion Policy remains stronger on Put Carrot in Bowl and Pour Corn into Pot only) (Abstract: "imitation learning methods such as Diffusion Policy by 20.4%"; §1, §5.2).
- C4: Compute efficiency: §2 "the first to demonstrate the effectiveness of modern parameter-efficient fine-tuning and quantization" for VLAs (fragment of item (3)); §1 "effectiveness of compute-efficient fine-tuning methods leveraging low-rank adaptation". LoRA matches full fine-tuning while training 1.4% of parameters (§5.3, Table 1); 4-bit quantisation matches bfloat16 (§5.4, Table 2).
- C5: Design-decision findings (§3.4): fused SigLIP-DinoV2 backbone over LLaVA/IDEFICS-1 backbones, fine-tuned (not frozen) vision encoder, many epochs, 224 px resolution.

# Assumptions

1. (Hard) Actions are single-arm end-effector control with relative position commands, and a 3rd-person camera exists (§3.3; footnote 3 of §5.2 notes Diffusion Policy is the only method predicting absolute Cartesian coordinates, all others use relative position control).
2. (Hard) Single-image observation, no observation history, no proprioception (§6 limitation; §5.2 footnote 3 describes Diffusion Policy (matched) as matched to this input/output specification).
3. (Hard) Training demonstrations must be cleaned of all-zero (no-op) actions; otherwise the policy "frequently predicted all-zero actions and froze" (Appendix C; also LIBERO setup, Appendix E.1 item 2).
4. (Soft) Inference speed must match the data-collection control rate: the 5 Hz non-blocking controller of BridgeData V2 is the reference; 8-bit inference at 1.2 Hz on an A5000 degraded success (§5.4, Appendix D.4).
5. (Soft) Per-dimension quantile bins assume the 1st-99th quantile range captures useful action range; outlier actions are ignored by design (§3.2).

# Failure regime

- Freezing / no-op prediction when training data contains all-zero actions (Appendix C): in the original BridgeData V2 "every demonstration, an all-zero action was recorded as the ground-truth action"; filtering the first transition of every demonstration mitigated it "in most cases".
- Narrow, highly dexterous single-instruction tasks: Diffusion Policy is better on Franka-Tabletop "Put Carrot in Bowl" in-distribution (90.0% vs 70.0%) and "Pour Corn into Pot" in-distribution (100.0% vs 50.0%) (Table 7); the paper says "Diffusion Policy still shows smoother and more precise trajectories" (§5.2).
- Semantic generalisation: RT-2-X is better than OpenVLA on the BridgeData V2 semantic category (Fig. 3 caption: OpenVLA is best in all categories "except for semantic generalization"; Table 4 semantic rows: RT-2-X 5, 0, 5, 5.5 successes vs OpenVLA 5, 1, 4, 4.5 on 10 trials each). The paper says this is expected because RT-2-X uses larger-scale Internet pretraining data and is co-fine-tuned with Internet data (§5.1).
- Reliability: "it does not yet offer very high reliability on the tested tasks, typically" achieving <90% (§6).
- Low-frequency inference: unsuitable as-is for high-frequency control such as ALOHA at 50 Hz (§6).
- Simulation: smaller margin on LIBERO (76.5% vs 75.1% vs 72.4% average; Table 12), which the paper attributes to pretraining on real-robot data only (Appendix E.2).
- DROID dataset: action-token accuracy "remained low throughout training" at a 10% mixture weight, so DROID was removed for the final third of training (§3.3; Table 3 footnote 6).

# Numerical sensitivity

- Action discretisation: 256 bins per dimension, bin width set from the 1st-99th quantile range rather than min-max "to ignore outlier actions" (§3.2). Effective resolution is therefore the quantile range divided by 256 per dimension (note's inference).
- Training action-token accuracy: real-robot performance "continually increasing until training action token accuracy surpasses 95%" (§3.4).
- Precision at inference: bfloat16 default (15 GB for the final model per §3.5); Table 2, measured on the footnote-4 SigLIP-only variant: bfloat16 16.8 GB, int8 10.2 GB, int4 7.0 GB. 8-bit loses speed (1.2 Hz on A5000) and success, but under blocking control int8 is comparable (74.4 vs 70.0 vs 68.8, Table 11).
- Resolution: 224 px vs 384 px indistinguishable in the authors' evaluations (§3.4).
- Throughput vs context length: higher resolution means more patch tokens and "longer context lengths that quadratically increase training compute" (§3.4).

# Applicability

- Use when: a language-conditioned generalist policy for single-arm manipulation is wanted, especially for multi-object scenes with language grounding, and when adaptation from 10-150 demonstrations is needed (§5.2: "OpenVLA is the only approach that achieves at least 50% success rate across all tested tasks").
- Don't use when: high-frequency (e.g. 50 Hz) or dexterous bi-manual control is needed; multi-image/proprioceptive/history inputs are needed (§6); narrow dexterous tasks such as Put Carrot in Bowl and Pour Corn into Pot, where Diffusion Policy is stronger (§5.2).
- Compared against: RT-1-X, RT-2-X, Octo (§5.1); Diffusion Policy and Diffusion Policy (matched), Octo fine-tuned (§5.2, App. E).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| brohan2023-rt2 (no page) | "Following Brohan et al. [7], we discretize each dimension of" (§3.2); also "Most closely related, RT-2-X [1] trains a 55B-parameter VLA policy on the Open X-Embodiment" (§2) | extended_by (RT-2 -> OpenVLA; OpenVLA re-implements RT-2's VLA recipe (actions as tokens, per-dimension 256-bin discretisation, overwritten tokenizer entries) on an open Prismatic backbone with quantile bins and OpenX data; not a supersession, RT-2-X still leads on semantic generalisation) | medium | RT-2 paper 2023 <= 2024, chronology holds. Only valid once an RT-2 page exists; until then no edge. The paper also compares performance against RT-2-X, but RT-2-X is a model trained on OpenX (ref [1]), not the RT-2 paper itself (note's inference). |
| octo2024-octo (no page) | "Unlike these works, OpenVLA adopts a more end-to-end" approach (§2); §5.1 also states Octo is the state-of-the-art open-source manipulation policy (paraphrase) | compared_with | medium | Peer practitioner choice (generalist policy vs generalist policy). Both are 2024 in docs/papers/index.yaml (same year), so the host is decided by tiebreaker (2) scope or (3) author judgment, with the reason recorded in the commit message. Needs the Octo page/note. |
| chi2023-diffusion-policy (no page) | "Diffusion Policy still shows smoother and more precise trajectories" (§5.2, for narrower but highly dexterous tasks) | compared_with | medium | Practitioner choice: from-scratch Diffusion Policy for narrow dexterous tasks vs fine-tuned VLA for multi-instruction tasks (§5.2). Diffusion Policy is older and would host. |
| siglip | "consisting of pretrained SigLIP [79] and DinoV2 [25] models" (§3.1, the Prismatic two-part visual encoder) | feeds_into (siglip -> openvla) | medium | SigLIP incorporated as a named component of the vision encoder; chronology ok (SigLIP 2023). Edge belongs on the SigLIP page toward the future OpenVLA page. |
| dinov2 | "the addition of DinoV2 features has been shown to be helpful for improved spatial reasoning [44]," (§3.1) | feeds_into (dinov2 -> openvla) | medium | Same as above; paper's own ablation (Table 9) shows a roughly 5 percentage point gain from adding DinoV2 in the Bridge-only setting. |
| llava | "LLaVA 1.5 data mixture [43]," (§3.1, used to fine-tune Prismatic) and "LLaVA improved upon IDEFICS-1 by 35% in absolute success" (§3.4) | none (Rule C: data/recipe reuse and a baseline backbone, not a build-on of LLaVA the method) | low | LLaVA 1.5 data mixture and the LLaVA backbone are inputs/ablations, not an incorporated component of the final model. Report only in Connections. |
| vit | "patch features from pretrained" ViTs treated as tokens (§2, "patch-as-token" VLMs) | none | low | General background; not a positioning claim about the ViT paper. |
| Prismatic (Karamcheti et al., no registered id) | "employ these tools in our work to scale VLA training, and specifically use VLMs from Karamcheti" (§2) | none (no page, no id) | n/a | Named in prose only. |

# Connections

- Builds on: [oquab2023-dinov2, zhai2023-siglip, brohan2023-rt2] plus unregistered Prismatic (Karamcheti et al. 2024), the LLaVA 1.5 data mixture (ref [43], unregistered; liu2023-llava is ref [85], tested only as an alternative backbone, §3.4), Llama 2, Open X-Embodiment, LoRA (Hu et al., ref [26]), LLM quantisation (QLoRA ref [27], LLM.int8() ref [88]).
- Compared against: [octo2024-octo, chi2023-diffusion-policy, brohan2023-rt1 (as RT-1-X), brohan2023-rt2 (as RT-2-X)].
- Enables: none stated by this paper (whether black2024-pi0 builds on OpenVLA is for the pi0 note to establish).
- Refutes / supersedes: none claimed; the paper claims to outperform RT-2-X and Octo on its own evaluations (§5.1) without calling them superseded.

# Atlas update plan

## NEW: openvla
Type: model
Category: robot learning / vision-language-action (domain: representation-learning or a robotics domain, to be chosen at drafting from the schema)
Primary source: this paper (kim2024-openvla)
- Motivation: VLAs (RT-2 etc.) are closed and do not explore fine-tuning (§1); want an open VLA with efficient adaptation.
- Architecture: Prismatic-7B = SigLIP + DinoV2 (channel-wise concatenation) -> 2-layer MLP projector -> Llama 2 7B; 600M-parameter visual encoder (§3.1; Fig. 2). Input 224 x 224 image + prompt "What should the robot do to {task}? A:" (Fig. 2).
- Action representation: per-dimension 256-bin quantile (1st-99th) discretisation, overwrite 256 least-used Llama tokens, cross-entropy on action tokens only (§3.2).
- Training: 970k OpenX trajectories with Octo-derived mixture weights (Table 3), 27 epochs, lr 2e-5 fixed, batch 2048, 64 A100 for 14 days (21,500 A100-hours) (§3.3-3.5).
- Assessment: Table 4 / Table 6 / Table 7 numbers; ablations in Table 9 and Table 10; PEFT Table 1; quantisation Table 2 / 11.
- Failure modes and limitations: §6; no-op data filtering (App. C).
- Implementations: authors' open codebase and HuggingFace checkpoints (§4, Fig. 1); license not checked here, to be verified at drafting time (the deep-model-page skill requires license-verified implementations).
- Relations (proposals only; need confirmation): siglip -> openvla `feeds_into`; dinov2 -> openvla `feeds_into`; compared_with octo2024-octo, chi2023-diffusion-policy once those pages exist; see Stated relations.
- Prerequisites: [vit, siglip, dinov2, transformer, attention-mechanism, llava] (all exist on disk).

## UPDATE: siglip
Section: Where it is used / Remarks. One bullet: SigLIP is one of the two vision encoders in OpenVLA's fused backbone (§3.1, Fig. 2); link to `openvla` once drafted.

## UPDATE: dinov2
Section: Where it is used / Remarks. One bullet: DinoV2 features are concatenated channel-wise with SigLIP in OpenVLA; the paper cites improved spatial reasoning (§3.1) and its own ablation shows 76.3% (OpenVLA) vs 45.6% (OpenVLA-Bridge) vs 40.6% (OpenVLA-Bridge-SigLIP) on 8 Bridge tasks, where the 5-point drop from removing DinoV2 is from OpenVLA-Bridge to OpenVLA-Bridge-SigLIP (Table 9).

## UPDATE: llava
Section: Remarks. One bullet: the Prismatic VLM underlying OpenVLA is fine-tuned on the LLaVA 1.5 data mixture of approximately 1M samples (§3.1); LLaVA itself was tested as an alternative VLA backbone and underperformed Prismatic by roughly 10% absolute (§3.4).

# Provenance

- Architecture, 600M visual encoder, 2-layer MLP projector, 7B Llama 2: §3.1, Fig. 2.
- LLaVA 1.5 data mixture "approximately 1M image-text and text-only data samples": §3.1.
- Discretisation (256 bins, 1st-99th quantile), 256 least-used tokens overwritten, cross-entropy on action tokens only, "only reserves 100 'special tokens'": §3.2.
- Dataset: "more than 70 individual robot datasets, with more than 2M robot trajectories" (OpenX); curation to 970k trajectories; DROID at 10% mixture weight removed for the final third of training: §3.3, Fig. 1, Table 3. Table 3 weights: Bridge 13.3%, Fractal 12.7%, Kuka 12.7%, DROID 10.0%, BC-Z 7.5%, FMB 7.1%, others lower. These weights hold until DROID is removed; for the final third of training its weight is redistributed across all other datasets (Table 3 footnote 6).
- Design decisions: backbone (LLaVA improved on IDEFICS-1 by 35%; Prismatic improved on LLaVA by roughly 10%), 224 vs 384 px, fine-tuned vision encoder, 27 epochs, lr 2e-5, no warmup: §3.4.
- Training/inference infrastructure: 64 A100, 14 days, 21,500 A100-hours, batch 2048, 15 GB bf16, about 6 Hz on RTX 4090: §3.5.
- Evaluation sizes: 170 rollouts (17 tasks x 10) BridgeData V2; 60 rollouts (12 tasks x 5) Google robot: §5.1.
- BridgeData V2 mean success (Table 4, 17 tasks, 10 trials each): RT-1-X 18.5 ± 2.7%, Octo 20.0 ± 2.6%, RT-2-X 50.6 ± 3.5%, OpenVLA 70.6 ± 3.2%.
- RT-2-X on BridgeData V2 was queried for its second-most-likely action at every step (the Open X-Embodiment workaround), because it was trained without no-op filtering and otherwise froze: Appendix C.
- The BridgeData V2 suite is harder than prior evaluations (end-effector starts above the sink, not above the target, in 16 of 17 tasks), so RT-1-X and Octo score below previously reported numbers: Appendix B.1.2.
- Google robot mean success (Table 6, 12 tasks x 5 trials): RT-1-X 33.3 ± 6.1%, Octo 26.7 ± 5.8%, RT-2-X 78.3 ± 5.4%, OpenVLA 85.0 ± 4.6%.
- Parameter counts of baselines: RT-1-X 35M, Octo 93M, RT-2-X 55B: §5.1.
- Training set sizes: 970k trajectories for OpenVLA vs 350k for RT-2-X: §5.1.
- Fine-tuning study (Franka, Table 7): Franka-Tabletop average Diffusion Policy 48.5 ± 4.9%, Diffusion Policy (matched) 43.4 ± 4.7%, Octo 43.4 ± 4.4%, OpenVLA (scratch) 43.4 ± 4.6%, OpenVLA 67.2 ± 4.0%. Franka-DROID average: 35.0 ± 8.0%, 26.7 ± 7.5%, 38.3 ± 8.5%, 21.7 ± 6.6%, 58.3 ± 7.2%. Controller rates 5 Hz and 15 Hz: §5.2. Diffusion Policy chunk sizes T = 16, X = 8 (15 Hz) and T = 8, X = 3 (5 Hz): §5.2 footnote 3. Rollouts 129 in total (99 Franka-Tabletop, 30 Franka-DROID): Fig. 5 caption.
- PEFT (Table 1, 33 rollouts per approach): Full FT 69.7 ± 7.2% (7,188.1M trainable params, 163.3 GB VRAM at batch 16, sharded across 2 GPUs); last layer only 30.3 ± 6.1% (465.1M, 51.4 GB); frozen vision 47.0 ± 6.9% (6,760.4M, 156.2 GB); sandwich 62.1 ± 7.9% (914.2M, 64.0 GB); LoRA r=32 68.2 ± 7.5% (97.6M, 59.7 GB); LoRA r=64 68.2 ± 7.8% (195.2M, 60.5 GB). LoRA fine-tunes "only 1.4% of the parameters", default rank r = 32, 10-15 hours on a single A100, "an 8x reduction in compute": §5.3. Full fine-tuning used 8 A100 GPUs for 5-15 hours per task: §5.3.
- Quantisation (Table 2, 8 Bridge tasks, 80 rollouts): bfloat16 71.3 ± 4.8% / 16.8 GB; int8 58.1 ± 5.1% / 10.2 GB; int4 71.9 ± 4.7% / 7.0 GB. A5000 speeds: 1.2 Hz (int8), 3 Hz (int4): §5.4. Blocking control (Table 11): 70.0 ± 5.1%, 74.4 ± 4.9%, 68.8 ± 5.2%: Appendix D.4.
- Ablations (Table 9, 8 Bridge tasks): OpenVLA 76.3 ± 4.8%, OpenVLA-Bridge 45.6 ± 5.6%, OpenVLA-Bridge-SigLIP 40.6 ± 5.5%; text says OpenX ablation is a "reduction of 30 percent" and DinoV2 ablation "5 percent": Appendix D.1, D.2.
- Frozen vs fine-tuned vision encoder (Table 10): 80.0% vs 46.7% average where both tested: Appendix D.3.
- LIBERO (Table 12): average SR Diffusion Policy 72.4 ± 0.7%, Octo 75.1 ± 0.6%, OpenVLA 76.5 ± 0.6%; per-suite OpenVLA 84.7 (Spatial), 88.4 (Object), 79.2 (Goal), 53.7 (Long): Appendix E.2. 500 trials per suite over 3 seeds: Appendix E.1.
- LIBERO protocol (Appendix E.1, footnote 8): demonstrations regenerated at 256 x 256 px, no-op actions and failed demonstrations removed, third-person camera only (no wrist camera), images rotated 180 degrees; OpenVLA fine-tuned with LoRA r = 32; Diffusion Policy is the DROID-paper implementation with DistilBERT language embeddings.
- Footnote 4 (§5.3-5.4): the PEFT and quantisation experiments use a smaller-mixture, SigLIP-only OpenVLA variant, not the final fused-encoder model; note that the Table 1 / Table 2 numbers therefore describe that variant.
- Counts for this note: 0 displayed equations (discretisation and loss in prose, §3.2); constants extracted: 256 bins, 1st/99th quantile, 970k, 27 epochs, lr 2e-5, batch 2048, 224 px, 64 A100 / 14 days / 21,500 A100-hours, 7B/600M parameters, LoRA r = 32 and 1.4%, plus the tabulated success rates above.
- Cache check: the .txt is the v3 edition (header "arXiv:2406.09246v3 [cs.RO] 5 Sep 2024"); layout of Fig. 3-6 bar charts is garbled in the .txt, so per-category numbers were taken from the Tables rather than the figures.
