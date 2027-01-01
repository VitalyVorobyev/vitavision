---
title: "RAFT"
date: 2026-09-15
summary: "Recurrent all-pairs field transform for dense two-frame optical flow: an all-pairs 4D correlation volume queried by a weight-tied convolutional-GRU update operator, refining a single fixed-resolution flow field instead of a coarse-to-fine cascade."
tags: ["deep-learning", "optical-flow", "dense-prediction"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: hybrid
params: "5.3M total (4.8M without the convex-upsampling module; Table 2, Table 4); 2.7M in the tied update operator (§1)"
prerequisites: [optical-flow, convolutional-neural-network]
failureModes: []
implementations:
  - role: official
    repo: https://github.com/princeton-vl/RAFT
    commit: 2888e15a51fa41140771d3f498ed8023cff098d1
    framework: pytorch
    license: BSD-3-Clause
relations:
  - type: compared_with
    target: gmflow
    confidence: high
    caution: "GMFlow: lower Sintel error against two-frame RAFT; RAFT: lower error on KITTI, where the gap lies largely in occluded regions."
  - type: feeds_into
    target: droid-slam
    confidence: high
  - type: feeds_into
    target: raft-stereo
    confidence: high
    caution: "Same recurrent design for rectified stereo: a 3D same-row volume and GRUs at several resolutions."
  - type: feeds_into
    target: cotracker
    confidence: medium
    caution: "Takes RAFT's correlation lookup and iterated updates; the update network is a transformer and the task is point tracking."
  - type: learned_alternative_of
    target: horn-schunck
    confidence: medium
    caution: "Keeps the single-field iterative-refinement structure of variational flow; data term and update operator are learned."
sources:
  primary: teed2020-raft
  references:
    - horn1981-horn-schunck
    - xu2022-gmflow
  notes: |
    §3.1 feature encoder $g_\theta: \mathbb{R}^{H\times W\times 3} \to
    \mathbb{R}^{H/8\times W/8\times D}$, $D=256$, plus an identical context
    encoder $h_\theta$ applied only to $I_1$. §3.2 all-pairs 4D correlation
    volume $C_{ijkl}=\sum_h g_\theta(I_1)_{ijh}g_\theta(I_2)_{klh}$ (Eq. 1),
    computed once as a matrix multiply; 4-level pooled pyramid (kernels
    1,2,4,8); local lookup grid $N(x')_r$ (Eq. 2) indexes every level via
    bilinear sampling. §3.3 ConvGRU update operator (Eqs. 3-6), update
    $f_{k+1}=\Delta f+f_k$, gradient stopped through the $f_k$ branch;
    learned convex upsampling via `unfold` to full resolution. §3.4 $L1$
    loss over the unrolled sequence with exponential weight $\gamma=0.8$
    (Eq. 7). Training: FlyingChairs → FlyingThings3D, optional Sintel /
    KITTI-2015 / HD1K finetuning; AdamW, gradient clip $[-1,1]$; unroll
    depth 12 at training. Headline results (Abstract, Table 1): KITTI
    F1-all 5.10% (16% reduction from 6.10%); Sintel-final EPE 2.855 px (warm-start; 3.18 two-frame)
    (30% reduction from 4.098 px); synthetic-only KITTI EPE 5.04 vs
    VCN's 8.36 (Table 1, C+T row). Ablations (Table 2): lookup radius
    $r=0$ degrades Sintel-clean EPE 3.41 vs 1.63 at $r=4$; untied update
    weights raise parameter count 7x (32.5M vs 4.8M) and hurt accuracy;
    inference-time iteration count 1-200 improves monotonically without
    divergence (4.04 → 1.40 EPE, Table 2 'Inference Updates').
---

# Motivation

Estimate a dense two-frame optical flow field by iteratively refining a single, fixed-resolution estimate rather than progressing through a coarse-to-fine cascade of increasingly higher-resolution predictions. Input: two RGB frames $I_1, I_2 \in \mathbb{R}^{H \times W \times 3}$. Output: a dense per-pixel displacement field $(f^1, f^2)$ mapping each pixel $(u, v)$ in $I_1$ to estimated coordinates $(u + f^1(u), v + f^2(v))$ in $I_2$. The model is specific to an **all-pairs 4D correlation volume**, computed once as a single matrix multiplication and queried repeatedly at the current flow estimate, and a **weight-tied recurrent update operator** that plays the role of an optimization step at every iteration — together replacing both the analytic data term and gradient-descent update of variational optical flow and the multi-resolution pyramid of prior coarse-to-fine deep architectures.

# Architecture

**Family & shape.** Two CNN encoders of identical architecture — a feature encoder $g_\theta$ applied to both frames and a context encoder $h_\theta$ applied only to $I_1$ — map each frame to a $1/8$-resolution feature map with $D = 256$ channels. A weight-tied convolutional-GRU update operator is then run for $N$ iterations, each producing an incremental flow update from correlation lookups and the context features. The full-resolution output is obtained from the $1/8$-resolution estimate $f_N$ by a learned convex upsampling.

**Blocks.** The all-pairs correlation volume is the dot product of every feature-vector pair between the two frames:

:::definition[All-pairs correlation volume]
$$
C(g_\theta(I_1), g_\theta(I_2)) \in \mathbb{R}^{H\times W\times H\times W}, \qquad C_{ijkl} = \sum_h g_\theta(I_1)_{ijh}\cdot g_\theta(I_2)_{klh}.
$$

Computed once per image pair as a single matrix multiplication; a 4-level pyramid $\{C_1, C_2, C_3, C_4\}$ is built by average-pooling the last two dimensions with kernel sizes $1, 2, 4, 8$.
:::

:::definition[Correlation lookup]
Given the current flow estimate, pixel $x = (u, v)$ maps to $x' = (u + f^1(u), v + f^2(v))$; a local grid around $x'$ is sampled from every pyramid level:

$$
N(x')_r = \{\, x' + dx \mid dx \in \mathbb{Z}^2,\ \lVert dx \rVert_1 \le r \,\}.
$$

Level $k$ is indexed via $N(x'/2^k)_r$ with bilinear sampling; retrieved values across all levels are concatenated into one feature map.
:::

The recurrent update operator is a convolutional GRU with weights tied across all iterations:

```python
def raft_update_block(h_prev, x_t, conv):
    """One ConvGRU update-operator step (Eqs. 3-6).
    h_prev: hidden state.
    x_t: concat(correlation features, flow features, context features).
    conv: 3x3 convolutions producing the gate pre-activations.
    """
    hx = concat(h_prev, x_t, axis="channel")
    z = sigmoid(conv(hx, weight="Wz"))            # Eq. 3
    r = sigmoid(conv(hx, weight="Wr"))             # Eq. 4
    rhx = concat(r * h_prev, x_t, axis="channel")
    h_tilde = tanh(conv(rhx, weight="Wh"))         # Eq. 5
    h_next = (1 - z) * h_prev + z * h_tilde        # Eq. 6
    return h_next
```

The updated hidden state is passed through two convolutional layers to predict an increment $\Delta f$ at $1/8$ resolution; the flow estimate updates as $f_{k+1} = \Delta f + f_k$, with gradients stopped through the $f_k$ branch during training. The full-resolution field is recovered by a learned convex combination over a $3\times 3$ neighbourhood (softmax-normalized weights), implementable via an `unfold` operation.

**Training.** Supervision is an $L1$ loss over the full unrolled sequence of $N$ predictions with exponentially increasing weights:

$$
L = \sum_{i=1}^{N} \gamma^{N-i} \lVert f_{gt} - f_i \rVert_1, \qquad \gamma = 0.8.
$$

Training proceeds on FlyingChairs then FlyingThings3D, with optional finetuning on Sintel, KITTI-2015, and HD1K; the optimizer is AdamW with gradients clipped to $[-1, 1]$, unrolling 12 updates during training. On Sintel (final pass), RAFT reaches an end-point error of 2.855 px, a 30% reduction from the best published result of 4.098 px (the warm-start variant, which initialises from the previous frame pair's flow; the two-frame result is 3.18 px, Table 1); on KITTI it reaches an F1-all error of 5.10%, a 16% reduction from 6.10% (Abstract). Trained only on synthetic data (FlyingChairs + FlyingThings3D), it reaches KITTI F1-epe 5.04, a 40% reduction from the best prior network trained on the same data (8.36, Table 1, "C+T" row).

**Complexity.** The update operator has 2.7M parameters; removing weight tying across iterations raises the total parameter count 7x, from 4.8M to 32.5M (Table 2 "Tying"), and *decreases* Sintel-clean accuracy (1.96 vs 1.63 EPE, Table 2 "Tying"). A reduced variant with roughly 1M parameters ("Ours-S") runs at 20 fps on Sintel-scale imagery with a lower final-pass error than prior methods trained on the same data (3.37 px on Sintel train, Table 4). The full model processes 1088×436 video at 10 frames per second on a 1080Ti GPU. Both rates are for 10 updates (Table 4).

# Implementations

Official PyTorch release under a BSD-3-Clause license, pinned at the commit given in the frontmatter.

# Assessment

**Novelty.**

- Maintains a single fixed-resolution flow field refined recurrently, rather than the prevailing coarse-to-fine design that estimates flow at low resolution and progressively upsamples and refines it.
- Computes an all-pairs 4D correlation volume once as a matrix multiplication (Eq. 1) and indexes it via bilinear lookup at every iteration (Eq. 2), instead of re-evaluating correlation or warping at each pyramid level.
- Uses a lightweight, weight-tied ConvGRU update operator (2.7M parameters, stable for 100+ inference iterations), contrasted with IRR's FlowNetS-based recurrence (38M parameters, capped at 5 iterations) or PWC-Net-based recurrence capped by the number of pyramid levels.
- Replaces the hand-derived Taylor-approximation data term and analytic gradient-descent step of variational optical flow with a learned update operator that "learns to propose the descent direction" from correlation features.

**Strengths.**

- State-of-the-art at publication: KITTI F1-all 5.10% (16% error reduction from the best published 6.10%); Sintel-final EPE 2.855 px (warm-start; 3.18 px two-frame, Table 1; 30% reduction from 4.098 px).
- Strong synthetic-to-real generalization: trained only on FlyingChairs + FlyingThings3D, reaches KITTI F1-epe 5.04 versus VCN's 8.36 under the same training data (Table 1, "C+T" row) — a 40% reduction.
- Robust to inference-time iteration count far beyond the training unroll depth of 12: iterations from 1 to 200 improve Sintel-clean EPE monotonically (4.04 → 1.40) without divergence (Table 2, "Inference Updates").
- Efficient: 10 fps at 1088×436 on a 1080Ti with 10 updates; a ~1M-parameter variant runs at 20 fps with a lower Sintel final-pass error than prior methods trained on the same data (Table 4).

**Limitations.**

- Correlation-lookup radius matters: restricting the local lookup to a single point ($r=0$) degrades Sintel-clean EPE from 1.63 to 3.41 and KITTI F1-all from 19.8 to 44.8 (Table 2, "Lookup Radius").
- Correlation lookup, not warping, carries the KITTI accuracy: replacing the correlation volume with a warping layer stays "still competitive" on Sintel (2.27 vs 1.63 EPE) but degrades KITTI F1-all to 32.1 vs 19.8 (Table 2, "Features for Refinement").
- Requires large labeled or synthetic training data (FlyingChairs, FlyingThings3D, optional Sintel/KITTI/HD1K finetuning) and 200k pretraining iterations (FlyingChairs + FlyingThings) on two 2080Ti GPUs, plus 100k Sintel and 50k KITTI finetuning.
- No formal proof of fixed-point convergence for the recurrent update operator; the 1-to-200-iteration stability (Table 2) is empirical evidence toward the fixed-point design goal stated in §3.3, not a guarantee (reviewer assessment).
- The choice between PWC-Net and RAFT is treated in [When to choose PWC-Net over RAFT](/atlas/pwc-net#when-to-choose-pwc-net-over-raft).

## When to choose RAFT over GMFlow

[GMFlow](/atlas/gmflow) (Xu et al. 2022) matches each feature of frame 1 against all of frame 2 with a softmax, propagates flow to unmatched pixels and refines once at $1/4$ resolution. It keeps RAFT's encoder layout, convex upsampling and exponential loss weighting, and drops the iterated correlation lookup.

The first table is measured in the GMFlow paper (Table 3). Both models are trained on FlyingChairs and FlyingThings3D only, and RAFT is the officially released model. The schedules differ: RAFT trains 100,000 iterations on Things and GMFlow 800,000. A refinement count is the GMFlow paper's; 31 RAFT refinements correspond to 32 updates (derived from the RAFT paper's Table 2). Errors are end-point errors in pixels over all pixels. Times are at $436\times1024$.

| Model, refinements | Things val, clean | Sintel train, clean | Sintel train, final | V100 / A100, ms |
|---|---|---|---|---|
| RAFT, 3 | 6.27 | 1.92 | 3.25 | 39 / 21 |
| RAFT, 7 | 4.66 | 1.61 | 2.80 | 58 / 31 |
| RAFT, 11 | 4.31 | 1.55 | 2.72 | 78 / 41 |
| RAFT, 23 | 4.22 | 1.47 | 2.69 | 133 / 71 |
| RAFT, 31 | 4.25 | 1.41 | 2.69 | 170 / 91 |
| GMFlow, 0 | 3.48 | 1.50 | 2.96 | 57 / 26 |
| GMFlow, 1 | 2.80 | 1.08 | 2.48 | 151 / 66 |

- With one refinement GMFlow is lower than or equal to RAFT with 31 in every motion range on all three sets. Above 40 px the Sintel clean errors are 6.26 and 8.83 px. It also has fewer parameters, 4.7M against 5.3M. With 200,000 Things iterations it reaches 1.20 and 2.59 px on Sintel (Table 2f).
- RAFT with 11 or fewer refinements is faster than GMFlow with one on both GPUs, and with 23 on the V100 only. At about 57 ms on a V100 the two passes disagree: GMFlow without refinement is lower on Sintel clean, RAFT with 7 refinements on Sintel final.

The second table holds the other results in the GMFlow paper (Tables 4 to 6). The test-server rows are submitted models, each fine-tuned by its own paper's schedule: 100,000 iterations for RAFT and 200,000 for GMFlow on Sintel, then 50,000 and 100,000 on KITTI. VK marks Virtual KITTI 2 added to the training data.

| Benchmark and metric | RAFT | GMFlow |
|---|---|---|
| Sintel test, EPE clean / final, two frames | 1.94 / 3.18 (32 updates) | 1.74 / 2.90 (refinement count not stated) |
| Sintel test, EPE clean / final, previous flow as start | 1.61 / 2.86 (32 updates) | not reported |
| KITTI 2015 test, F1-all % all / non-occluded | 5.10 / 3.07 (24 updates) | 9.32 / 3.80 (refinement count not stated) |
| KITTI 2015 train, EPE px / F1-all %, Chairs and Things | 5.32 / 17.46 (iterations not stated) | 7.77 / 23.40 (1 refinement) |
| KITTI 2015 train, EPE px / F1-all %, with VK | 2.45 / 7.90 (iterations not stated) | 2.85 / 10.77 (refinement count not stated) |

The update counts for the RAFT server rows are those of the RAFT paper's evaluation. For training on Chairs and Things, the RAFT paper itself reports 5.04 px and 17.4 % on the KITTI training set (its Table 1). Against RAFT started from the previous frame's flow, GMFlow is lower only on matched pixels of the final pass, 1.32 against 1.41 px (Table 5). On the KITTI training set its one lower value is for motions of 10 to 40 px with VK, 1.16 against 1.18 px (Table 4). The GMFlow authors attribute the KITTI training-set gap mainly to the step from synthetic to real data and to the larger data need of Transformers. On the server they place the deficit largely in occluded regions.

Choose RAFT when (1) the data resemble KITTI road scenes, above all with synthetic-only training or much occlusion; (2) one checkpoint has to trade accuracy for time at inference, for example 39 ms on a V100 with 3 refinements; (3) video allows a start from the previous flow. Choose GMFlow when (1) Sintel-like scenes with large motion are estimated from two frames; (2) a lower Sintel training-set error than RAFT with 31 refinements is wanted in less time; (3) backward flow at $1/8$ is needed without a second pass.

# References

1. Z. Teed, J. Deng. *RAFT: Recurrent All-Pairs Field Transforms for Optical Flow.* ECCV 2020. [arXiv](https://arxiv.org/pdf/2003.12039)
2. B. K. P. Horn, B. G. Schunck. *Determining Optical Flow.* Artificial Intelligence 17(1–3), 1981. [hdl.handle.net/1721.1/6337](http://hdl.handle.net/1721.1/6337)
3. H. Xu, J. Zhang, J. Cai, H. Rezatofighi, D. Tao. *GMFlow: Learning Optical Flow via Global Matching.* CVPR, 2022. [arXiv](https://arxiv.org/pdf/2111.13680)
