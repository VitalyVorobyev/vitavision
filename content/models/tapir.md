---
title: "TAPIR"
date: 2027-01-01
summary: "Offline point tracker: a global match in every frame gives a first position, occlusion and uncertainty, and an iterative refinement that is convolutional in time corrects the track and the query feature."
tags: ["deep-learning"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
params: "29.3M (main model, Table 1)"
prerequisites: [point-tracking, optical-flow, convolutional-neural-network]
failureModes: []
relations:
  - type: compared_with
    target: cotracker
    confidence: high
    caution: "Offline and per-point against online and joint; CoTracker's TAP-Vid numbers use 89 support points per target."
sources:
  primary: doersch2023-tapir
  references:
    - doersch2022-tap-vid
    - karaev2024-cotracker
  notes: |
    TAPIR arXiv:2306.08637v2. §3.1 cost volume, soft argmax, occlusion and
    uncertainty logits, loss Eq. 1, visibility rule. §3.2 score maps and
    depthwise update network. §C.1 implementation, §C.2 panning data.
    Table 1 parameters; Table 2 strided, Table 3 query-first, Table 4 high
    resolution, Tables 5-7 ablations, Table 8 released model, Table 9 run
    time. TAP-Vid §6.1 for the TAP-Net constants. CoTracker Tables 1, 3, 7,
    10 and Fig. 10 for the comparison.
implementations:
  - role: official
    repo: https://github.com/google-deepmind/tapnet
    commit: e8236e9f08d8bf362d2727c5a73be11b43120329
    framework: jax
    license: Apache-2.0
---

# Motivation

Given a video and a query point on a solid surface in one frame, find that point in every other frame. For each frame $t$ the output is a position $p_t$, a probability $o_t$ that the point is occluded and a probability $u_t$ that the position is inaccurate. The task, its metrics and its query modes are defined under [point tracking](/atlas/point-tracking); unlike two-frame [optical flow](/atlas/optical-flow), it follows a point through a whole clip and across occlusions. TAPIR first matches the query in every frame independently, then refines the whole track with a network that is convolutional in time and so has no fixed sequence length.

# Architecture

**Family & shape.** CNN without attention layers. Input: $T$ frames of size $H \times W$ and one location per query. Output: $(p_t, o_t, u_t)$ for every query and frame. Training and evaluation use $256 \times 256$. The features come from a TSM-ResNet-18, at stride 8 and stride 4, normalized across channels. The whole video is processed at once.

**Blocks.** The model has a matching stage and a refinement stage.

| Stage | Computation | Output per query | Origin |
|---|---|---|---|
| Features | TSM-ResNet-18: temporal shift in the first two blocks, dilation instead of later striding | stride-8 map $F$, stride-4 map | TAP-Net; use of the stride-4 map: TAPIR |
| Cost volume | dot product of the query feature $F_q$ with every feature of each frame | $H/8 \times W/8$ values per frame, $32 \times 32$ at $256 \times 256$ | TAP-Net |
| Position | convolution (16 channels), ReLU, embedding $e$, convolution (1 channel), softmax, soft argmax | initial $p^0_t$ | TAP-Net |
| Occlusion, uncertainty | strided convolution on $e$ (32 channels), ReLU, global average pooling, MLP (256 units), 2 outputs | logits of $o^0_t$, $u^0_t$ | occlusion: TAP-Net; uncertainty: TAPIR |
| Local score maps | $7 \times 7$ dot products around the current position on $L$ pyramid levels | $7 \cdot 7 \cdot L$ values per frame | PIPs |
| Update network | 12 blocks, each a $1 \times 1$ convolution unit and a depthwise temporal unit | residuals of position, both logits and $F_q$ | modelled on the MLP-Mixer of PIPs |

The paper describes TAP-Net as "a global search on every frame independently" and states that "we adopt TAP-Net's feature network for both initialization and refinement". It states that PIPs "gives a recipe for refinement", and that the update network "is inspired by the MLP-Mixer used for refinement in PIPs". PIPs processes a video in chunks of 8 frames, which TAPIR replaces with temporal convolutions.

*Matching.* The query feature $F_q$ is interpolated bilinearly from $F$ at the query location. Each frame is compared with it separately:

$$
c_t(g) = \langle F_q,\; F_t(g) \rangle
$$

$g$ is a cell of the stride-8 grid. A small convolutional network and a spatial softmax turn $c_t$ into a heatmap $h_t$ with its maximum at $g^*$.

:::definition[Soft argmax with a radius]
The average cell position, weighted by the heatmap, over the cells near the maximum.

$$
p^0_t = \frac{\sum_{\lVert g - g^* \rVert < r} h_t(g)\, g}{\sum_{\lVert g - g^* \rVert < r} h_t(g)}
$$
:::

The TAPIR paper says that values "too far" from the maximum are set to zero and gives no radius. The formula with a strict inequality and renormalization is the one the TAP-Net paper states, with $r$ "typically equal to 5 grid cells". The radius is meant to stop a second match elsewhere in the frame from pulling the estimate between the two.

:::definition[Visibility rule]
A point is reported visible when it is neither occluded nor inaccurately located.

$$
(1 - u_t)\,(1 - o_t) > 0.5
$$
:::

The uncertainty output exists because AJ penalizes a visible point placed too far away more than one declared occluded. With equal values, $o_t = u_t$, both must stay below 0.29 for the point to be reported visible. The matching stage and the visibility rule in NumPy:

```python
import numpy as np

def soft_argmax(logits, radius=5.0, temperature=1.0):
    """One frame, logits (H, W). Returns (x, y) in grid cells."""
    z = temperature * logits
    h = np.exp(z - z.max())                      # peak is 1, no overflow
    h /= h.sum()
    iy, ix = np.unravel_index(np.argmax(h), h.shape)
    y, x = np.indices(h.shape)
    h = np.where(np.hypot(x - ix, y - iy) < radius, h, 0.0)
    return np.array([(h * x).sum(), (h * y).sum()]) / h.sum()

def visible(o, u):
    """o: P(occluded), u: P(position inaccurate), scalars or arrays."""
    return (1.0 - u) * (1.0 - o) > 0.5
```

The official code puts cell centres at $+0.5$, so the position in pixels is $8\,(x + 0.5,\; y + 0.5)$. Its released model multiplies the heatmap by 20 before the softmax.

*Refinement.* Each iteration samples a $7 \times 7$ patch of dot products around the current position on every pyramid level. Level 0 is the 64-channel stride-4 map with its own query feature. Levels $1, \dots, L-1$ are the stride-8 map average-pooled to stride $8 \cdot 2^{l-1}$. The main model uses $L = 5$, the released model $L = 3$.

The update network sees, per frame, the query feature ($C = 320$ channels, both maps concatenated), the $K = 7 \cdot 7 \cdot L$ score values (245 for $L = 5$), the position and the two logits. The mean position over the clip is subtracted first. Its temporal units are depthwise convolutions. Four iterations with shared weights add residuals to position, occlusion, uncertainty and query feature, so the query feature comes to differ from frame to frame.

*Larger frames.* Initialization runs at $256 \times 256$. Refinement then runs on an image pyramid up to the original size, with at most a factor 2 between levels. The output is the average over the refinement resolutions.

**Training.** All training data are synthetic. Kubric MOVi-E shows objects falling onto a flat surface, with a moving camera that always looks at one point. The paper's panning variant, 100K videos, moves that look-at point along a random line. The main model trains for 50,000 steps with AdamW, a cosine schedule with peak rate $10^{-3}$ and 1,000 warm-up steps, on 64 TPU-v3 cores with four 24-frame videos per core. Each video has 256 query points; refinement runs on 32 of them per batch.

:::definition[Training loss]
Position, occlusion and uncertainty terms for one frame, applied with equal weight to the initialization and to every refinement output.

$$
\begin{aligned}
\mathcal{L}(p_t, o_t, u_t) ={}& \mathrm{Huber}(\hat p_t, p_t)\,(1-\hat o_t) + \mathrm{BCE}(\hat o_t, o_t) \\
&+ \mathrm{BCE}(\hat u_t, u_t)\,(1-\hat o_t)
\end{aligned}
$$
:::

$\hat p_t$ and $\hat o_t$ are ground truth. The uncertainty target $\hat u_t$ is computed from the model's own output: it is 1 when $\lVert \hat p_t - p_t \rVert > \delta$ and 0 otherwise. The paper prints no numerical loss weight and no Huber transition point.

| Constant | TAPIR paper | TAP-Net paper | Official code, released model |
|---|---|---|---|
| Soft-argmax radius | not stated | typically 5 grid cells | 5 cells |
| Huber transition | not stated | $1/32$ in coordinates scaled to $[-1, 1]$, 4 px at $256 \times 256$ | 4 px |
| Loss weighting | "the same relative scaling of the Huber and BCE as in TAP-Net"; uncertainty weighted like occlusion | $\lambda = 100$, chosen because the Huber term is much smaller than the cross entropy | position 0.05 against 1 for the two other terms |
| Threshold $\delta$ | 6 for the released model, unit not stated | no uncertainty output | 6 px |

The code column describes commit `e8236e9f`, except the weight 0.05, which dates from commit `e8cda070` (4 September 2023). In that code the uncertainty term does not propagate gradients into the position, the temporal kernels have size 3, and the position input of the update network is set to zero instead of having its temporal mean subtracted.

Results of the model trained on panning MOVi-E, at $256 \times 256$, as AJ / $\delta^x_{avg}$ / OA. Strided mode queries each track every 5 frames; query-first mode queries only its first point. The columns for earlier methods give the AJ of one method from the same table.

| Data set | TAPIR, strided (Table 2) | Highest earlier AJ, strided | TAPIR, query-first (Table 3) | TAP-Net AJ, query-first |
|---|---|---|---|---|
| TAP-Vid-Kinetics | 57.2 / 70.1 / 87.8 | 46.6 (TAP-Net) | 49.6 / 64.2 / 85.0 | 38.5 |
| TAP-Vid-DAVIS (used for model selection) | 61.3 / 73.6 / 88.8 | 42.0 (PIPs) | 56.2 / 70.0 / 86.5 | 33.0 |
| TAP-Vid-RGB-Stacking | 62.7 / 74.6 / 91.6 | 59.9 (TAP-Net) | 55.5 / 69.7 / 88.0 | 53.5 |
| TAP-Vid-Kubric | 84.7 / 92.1 / 95.8 | 65.4 (TAP-Net) | not reported | not reported |

The authors selected the model mainly by observing DAVIS, so the DAVIS numbers are not from a held-out set. Trained on plain MOVi-E instead, TAPIR scores a strided AJ of 59.8 on DAVIS and 66.2 on RGB-Stacking, which has a static camera. At higher resolution (DAVIS up to $1080 \times 1920$, Table 4) AJ rises from 61.3 to 65.7 and OA falls from 88.8 to 86.7. Tables 4 to 7 do not name the query mode; their values for the full model at $256 \times 256$ are the strided ones of Table 2.

Removing one component at a time, AJ (Table 6):

| Model | Kinetics | DAVIS | RGB-Stacking | Kubric |
|---|---|---|---|---|
| Full | 57.2 | 61.3 | 62.7 | 84.7 |
| Chunked MLP-Mixer instead of depthwise convolutions | 54.9 | 53.8 | 61.9 | 79.7 |
| No uncertainty estimate | 54.4 | 58.6 | 61.5 | 83.4 |
| No stride-4 feature | 54.0 | 54.0 | 59.5 | 80.4 |
| Constant instead of matched initialization | 54.7 | 59.3 | 60.3 | 84.1 |
| No iterative refinement | 48.1 | 41.6 | 60.3 | 64.9 |

Refinement is the largest single factor on Kinetics, DAVIS and Kubric. On DAVIS the temporal convolutions and the stride-4 feature are worth 7.5 and 7.3 points, the uncertainty estimate 2.7 and the matched initialization 2.0. One iteration gives 55.0 on DAVIS, four give 61.3, five give 61.6 and six give 60.4 (Table 7). TAP-Net initialization followed by chunked PIPs-style refinement, with neither the depthwise network nor the uncertainty estimate, scores 50.0 on DAVIS and 52.9 on Kinetics (Table 5).

The released model differs from the main one: a single-frame ResNet backbone with instance normalization, $L = 3$, softmax temperature 20, batch 8 per device and weight decay 0.1. Trained on panning MOVi-E it reaches AJ 62.4 on DAVIS and 58.2 on Kinetics; trained on plain MOVi-E, 62.9 and 60.2 (Table 8, query mode not stated).

**Complexity.** 29.3 M parameters for the main model, against 2.8 M for TAP-Net and 28.7 M for PIPs (Table 1). On one V100 GPU, tracking 10, 20 and 50 points through 50 frames at $256 \times 256$ takes 0.20, 0.21 and 0.25 s; for 50 points TAP-Net takes 0.09 s and PIPs 34.5 s (Table 9, JAX with JIT, mean of 5 runs). FLOPs and memory are not reported.

# Implementations

Official JAX code of the released model, not of the paper's main model, pinned at a commit one day after the second arXiv version; the README at the later commit `ceedd60b` places the released checkpoints under Apache-2.0, and that repository also serves later models whose numbers are not TAPIR's.

# Assessment

**Novelty.**

- Combines the per-frame global matching of TAP-Net with the iterative local refinement of PIPs in one model.
- Replaces the fixed 8-frame chunks of PIPs with depthwise temporal convolutions.
- Predicts the uncertainty of its own position and uses it in the visibility decision.
- Trains at stride 4 and on synthetic videos with a panning camera.

**Strengths.**

- Strided AJ on TAP-Vid-Kinetics, which was not the selection set, is 57.2 against 46.6 for TAP-Net (2023, Table 2).
- Each frame is matched without a continuity assumption, so a point can be found again after an occlusion.
- The refinement of all frames of a query runs in parallel; 50 points through 50 frames take 0.25 s on a V100 (Table 9).
- Code under Apache-2.0.

**Limitations.**

- No online or causal variant is described: the temporal shift and the refinement both use later frames. The official repository has a causal model with its own checkpoint, which the paper does not evaluate.
- The authors name the boundary between background and foreground and large appearance changes as difficulties (§8). The gain is smaller on the textureless RGB-Stacking scenes (§5.1).
- Training is synthetic only. Models trained on plain MOVi-E tend to fail on panning videos, particularly for points that leave the frame.
- DAVIS served for model selection. The released model and code differ from the paper's main model.

## When to choose TAPIR over CoTracker

[CoTracker](/atlas/cotracker) (Karaev 2024) is a transformer that refines the tracks of a window jointly. It has no matching stage.

| | TAPIR (2023) | CoTracker (2024) |
|---|---|---|
| Frames used | the whole clip | windows of 8 frames, advancing by 4 |
| Points | each one independently | tracks attend to each other |
| DAVIS, query-first, AJ / $\delta^x_{avg}$ / OA | 56.2 / 70.0 / 86.5 | 62.2 / 75.7 / 89.3 |
| DAVIS, strided | 61.3 / 73.6 / 88.8 | 65.9 / 79.4 / 89.9 |
| Kinetics, query-first | 49.6 / 64.2 / 85.0 | 48.8 / 64.5 / 85.8 |
| RGB-Stacking, query-first, every 5th frame | 60.3 / 74.1 / 85.5 | 71.6 / 83.3 / 89.6 |
| Dynamic Replica, $\delta_{avg}$ on occluded points | 27.2 | 37.6 |
| Licence of the official repository | Apache-2.0 | CC BY-NC 4.0 for most of it |

Protocol and origin of the numbers:

- CoTracker's $\delta^{\rm vis}_{\rm avg}$ is the metric that the TAPIR paper writes $\delta^x_{avg}$.
- On TAP-Vid, CoTracker receives one benchmark point at a time with 89 support points of its own choice, 25 over the image and 64 around the target. That configuration was selected on DAVIS, and the TAPIR model was selected mainly by observing DAVIS. Without support points its query-first AJ on DAVIS is 55.6 (Table 7).
- CoTracker's authors downsample TAP-Vid videos to $256 \times 256$ and resize them to the $384 \times 512$ input of their model. For strided queries they run it on the video and on its reverse.
- The TAPIR values on DAVIS and Kinetics are those of the TAPIR paper; CoTracker's tables give the same. CoTracker was evaluated on 1,144 Kinetics videos; the TAPIR paper says only "over 1000". The RGB-Stacking and Dynamic Replica values of both models were measured by CoTracker's authors.
- On Dynamic Replica, CoTracker tracks all target points jointly.

TAPIR needs the whole clip. Choose it when (1) support points are not affordable: without them CoTracker has no lead in AJ on DAVIS, query-first (55.6 against 56.2); (2) run time matters: CoTracker's authors measure their model as the slower one (Fig. 10, A40, 50 frames); (3) the code licence must permit commercial use. Choose CoTracker when (1) frames must be processed as they arrive, in windows: it reads 8 frames together, so it is causal per window and not per frame; (2) accuracy on continuous video such as DAVIS decides and the support points are affordable; (3) positions of occluded points matter.

Cuts in the video do not settle the choice. CoTracker is designed for continuous video, and its authors note that TAPIR's matching stage can help with videos made of separate chunks. No experiment isolates cuts. On Kinetics, which contains such videos, TAPIR is 0.8 points higher in AJ, and CoTracker is higher in $\delta^x_{avg}$ and OA.

# References

1. C. Doersch, Y. Yang, M. Vecerik, D. Gokay, A. Gupta, Y. Aytar, J. Carreira, A. Zisserman. *TAPIR: Tracking Any Point with per-frame Initialization and temporal Refinement.* ICCV, 2023. [arXiv 2306.08637](https://arxiv.org/pdf/2306.08637)
2. C. Doersch, A. Gupta, L. Markeeva, A. Recasens, L. Smaira, Y. Aytar, J. Carreira, A. Zisserman, Y. Yang. *TAP-Vid: A Benchmark for Tracking Any Point in a Video.* NeurIPS Datasets and Benchmarks, 2022. [arXiv 2211.03726](https://arxiv.org/pdf/2211.03726)
3. N. Karaev, I. Rocco, B. Graham, N. Neverova, A. Vedaldi, C. Rupprecht. *CoTracker: It Is Better to Track Together.* ECCV, 2024. [arXiv 2307.07635](https://arxiv.org/pdf/2307.07635)
