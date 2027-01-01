---
title: "CoTracker"
date: 2027-01-01
summary: "Online point tracker that refines the tracks of many query points together over sliding video windows, with a transformer that attends across time and across tracks, and returns a position and a visibility for each later frame."
tags: ["deep-learning", "optical-flow"]
domain: features
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
prerequisites: [point-tracking, attention-mechanism, transformer, optical-flow]
failureModes: []
relations:
  - type: feeds_into
    target: vggt
    confidence: high
    caution: "VGGT's tracking head uses the CoTracker2 architecture on VGGT's own features."
sources:
  primary: karaev2024-cotracker
  references:
    - doersch2022-tap-vid
    - doersch2023-tapir
  notes: |
    arXiv 2307.07635v3. §3.1 features, correlation, token (Eq. 1), updates.
    §3.2 factorised attention and proxies. §3.3 windows, Eq. 2, visibility
    loss. §3.4 and §4.2 support points. Tables 1-11, Figs. 9-11, §B, §D.
    Metrics from doersch2022-tap-vid §4.3.
implementations:
  - role: official
    repo: https://github.com/facebookresearch/co-tracker
    commit: f8fab323c4f4d3aeaa797670554a957ff2a7e9a7
    framework: pytorch
    license: CC-BY-NC-4.0
    weights_url: https://huggingface.co/facebook/cotracker
    weights_license: CC-BY-NC-4.0
---

# Motivation

CoTracker takes a video and $N$ query points, each given by a position and a frame. It returns the position $\hat P^i_t$ and the visibility $\hat v^i_t$ of every point $i$ in each frame $t$ from its query frame on. It addresses [point tracking](/atlas/point-tracking) over long videos with occlusion and camera motion. Points on one object, or under one camera motion, carry information about each other. The model therefore estimates the tracks of a window jointly, with attention along time and across tracks. This differs from trackers that process every query point independently.

# Architecture

**Family & shape.** Hybrid of a convolutional feature encoder and a [transformer](/atlas/transformer). Input: a video of $T'$ RGB frames, resized to $384\times512$, and $N$ queries. Output: $N$ tracks with a position and a visibility per frame. The transformer sees a window of $T=8$ frames at a time.

**Blocks.** Statements about "the release" refer to the official code at commit `f8fab32`.

The feature encoder is the CNN of the earlier PIPs tracker. It has one $7\times7$ convolution of stride 2, eight residual blocks with $3\times3$ kernels and instance normalisation, and two final convolutions. It gives $d=128$ channels at stride $k=4$, a $96\times128$ map. Average pooling of this map gives four scales $\phi_s(I_t)$.

Each track $i$ holds an appearance feature $Q^i_t\in\mathbb R^d$ per frame. It starts as the image feature at the query, copied to all frames, and the transformer updates it.

:::definition[Local correlation]
The feature of a track is compared with a $7\times7$ patch of every feature scale around the current position estimate. The divisor $k\,2^{s-1}$ matches the stride of scale $s$ and the release; the paper prints $ks$.

$$
[C^i_t]_{s,\delta} = \Big\langle Q^i_t,\ \phi_s(I_t)\Big[\tfrac{\hat P^i_t}{k\,2^{s-1}}+\delta\Big]\Big\rangle,\quad s=1,\dots,4,\ \ \delta\in\mathbb Z^2,\ \lVert\delta\rVert_\infty\le 3.
$$
:::

This gives $7\cdot7\cdot4=196$ values per track and frame, sampled bilinearly. The correlation features follow those of [RAFT](/atlas/raft). The release scales them by $1/\sqrt d$.

The transformer works on a grid of tokens, one for each track and frame.

:::definition[Track token]
$\hat P^i_1$ is the position of track $i$ in the first frame, $\eta$ is a sinusoidal encoding of the displacement, and $\eta'$ encodes the start position and the time.

$$
G^i_t = \big(\hat P^i_t-\hat P^i_1,\ \hat v^i_t,\ Q^i_t,\ C^i_t,\ \eta(\hat P^i_t-\hat P^i_1)\big)+\eta'(\hat P^i_1)+\eta'(t).
$$
:::

| Token component | Meaning | Values in the paper | Values in the release |
|---|---|---|---|
| $\hat P^i_t-\hat P^i_1$ | displacement | 2 | 130, with its encoding |
| $\eta(\hat P^i_t-\hat P^i_1)$ | encoded displacement | size not stated | included above |
| $\hat v^i_t$ | visibility, with a mask | 1 each | 2 |
| $Q^i_t$ | appearance | 128 | 128 |
| $C^i_t$ | local correlation | 196 | 196 |
| $\eta'(\hat P^i_1)$, $\eta'(t)$ | start position and time | added to the token | added to the token |

For each token the transformer returns two increments, $\Delta\hat P^i_t$ and $\Delta Q^i_t$.

[Attention](/atlas/attention-mechanism) is factorised. Layers alternate between the time dimension of one track and the track dimension of one frame. Attention across tracks is still quadratic in $N$. The model therefore adds $K=64$ learned proxy tracks. They join the real tracks at the input and are discarded at the output. In time attention they behave like real tracks. In track attention the real tracks attend to the proxies, and not to each other. Memory and time then grow linearly, not quadratically, with the number of tracks.

| Attention over one window | Attended token pairs |
|---|---|
| All tokens at once | $(NT)^2$ |
| Time and tracks alternating | $N^2T+NT^2$ |
| Alternating, with proxies | $(NK+K^2)\,T+(N+K)\,T^2$ |

The paper does not state how the proxies read the tracks, nor the width and head count. The release uses width 384, 8 heads and 6 blocks each for time and tracks. In each track block the proxies attend to the real tracks, then to themselves, and then the real tracks attend to the proxies. The first of these steps adds $NKT$ pairs to the last table row.

The authors argue that independent trackers ignore dependencies between points, and measure what this context is worth. Support points are extra points that nobody asked for, tracked at test time together with the target. On TAP-Vid-DAVIS with query-first, for one target at a time (Table 7):

| Support points | AJ | $\delta^{\rm vis}_{\rm avg}$ | OA |
|---|---|---|---|
| none | 55.6 | 70.1 | 83.0 |
| 25 in a grid over the image | 56.8 | 71.2 | 85.8 |
| 64 in a grid around the target | 60.4 | 75.4 | 87.3 |
| both, 89 points | 62.2 | 75.7 | 89.3 |

The authors presume that local points help more because they lie on the same object. On the synthetic Dynamic Replica, tracking all targets jointly instead of separately raises $\delta_{\rm avg}$ from 54.4 to 61.6 (Table 4). On occluded points the rise is from 28.8 to 37.6, on visible points from 62.4 to 68.9. This is the comparison that the table caption describes; the text of §4.2 describes a model whose cross-track layers are replaced by time attention.

Positions and features are refined iteratively, with $m$ counting the updates:

$$
\hat P^{(m+1)}=\hat P^{(m)}+\Delta\hat P,\qquad Q^{(m+1)}=Q^{(m)}+\Delta Q.
$$

At $m=0$ the query position, visibility 1 and the query feature are copied to all frames. There is no separate matching stage. Visibility is not updated between iterations. After the last update it is $\hat v^{(M)}=\sigma(WQ^{(M)})$, with learned weights $W$ and the sigmoid $\sigma$. $M$ is 4 in training and 6 in evaluation. The authors call accuracy stable for 4 to 8 updates, and it degrades slowly beyond (§D, Fig. 11).

A video longer than a window is covered by windows that overlap by half:

$$
J=\Big\lceil \frac{2T'}{T}-1\Big\rceil.
$$

The next window starts from the estimates of the previous one. The overlapping frames take its final positions and visibilities. The new frames repeat the last predicted values. The appearance feature is reset to the feature at the query. New points can be added at any time.

A point that is not yet present in a window is masked out of cross-track attention. A binary mask per track and frame travels with the visibility. In the first window it is 1 from the query frame on. For later windows, the paper's appendix sets it to 1 on the first $T/2$ frames and 0 on the rest; the release does the reverse.

The model is online per window, not per frame: it reads 8 frames together and advances by 4.

The schedule and the hand-over in NumPy:

```python
import numpy as np

def window_starts(n_frames, T=8):
    """First frame of each of the ceil(2 n_frames / T - 1) windows, at least one."""
    half = T // 2
    return [j * half for j in range(max(1, -(-n_frames // half) - 1))]

def track(t_query, xy_query, n_frames, refine, T=8):
    """t_query: (N,) query frames. xy_query: (N, 2) query positions.
    refine(p, v, idx, a, b) runs the M updates for tracks idx on frames a..b-1."""
    P = np.full((len(t_query), n_frames, 2), np.nan)
    V = np.full((len(t_query), n_frames), np.nan)
    done = 0                                    # frames below `done` have estimates
    for a in window_starts(n_frames, T):
        b = min(a + T, n_frames)
        idx = np.flatnonzero(t_query < b)       # tracks that have started
        p = np.repeat(xy_query[idx, None], b - a, axis=1).astype(float)
        v = np.ones((len(idx), b - a))
        old = t_query[idx] < done               # also in the previous window
        o, n = idx[old], done - a               # n: overlapping frames
        if o.size:
            p[old, :n], v[old, :n] = P[o, a:done], V[o, a:done]
            p[old, n:], v[old, n:] = P[o, done - 1 : done], V[o, done - 1 : done]
        P[idx, a:b], V[idx, a:b] = refine(p, v, idx, a, b)
        done = b
    before = np.arange(n_frames) < t_query[:, None]
    P[before], V[before] = np.nan, np.nan       # no output before the query frame
    return P, V

step = lambda p, v, idx, a, b: (p + [1, 0], v)  # stand-in network: x grows by 1

P, _ = track(np.array([13]), np.array([[50.0, 20.0]]), 20, step)
print(window_starts(20), P[0, 11:, 0])  # [0, 4, 8, 12] [nan nan 52. 52. 52. 52. 52. 52. 52.]
P, _ = track(np.array([0, 2]), np.array([[5.0, 5.0], [9.0, 9.0]]), 3, step)
print(window_starts(3), P[:, :, 0].tolist())  # [0] [[6.0, 6.0, 6.0], [nan, nan, 10.0]]
```

The paper states the hand-over for tracks that already run. Two choices are conventions of this sketch. A track that starts in a later window is initialised from its query. A video of at most $T/2$ frames, where the formula gives $J\le0$, gets one window.

**Training.** The main model is trained on TAP-Vid-Kubric: 6,000 synthetic sequences of 24 frames showing falling rigid objects. Training takes 50,000 iterations, 40 hours on 32 A100 GPUs, with one sequence per GPU. It uses AdamW with learning rate $5\cdot10^{-4}$ and a linear one-cycle schedule. Each batch uses 768 tracks, sampled preferentially on objects. Augmentations are colour jitter, blur, synthetic occlusion and per-frame rescaling. A second model is trained on PointOdyssey, on sequences of 56 frames with 128 tracks.

Training unrolls the window recurrence over a moderate number of windows; by the formula, a 24-frame clip has 5. At test time the recurrence runs over the whole video.

:::definition[Training loss]
The position loss runs over windows $j$ and all updates $m$, with $\gamma=0.8$. $P^{(j)}$ and $v^{(j)}$ are the ground truth of window $j$; CE is the cross-entropy.

$$
\begin{aligned}
\mathcal L_{\rm pos} &= \sum_{j=1}^{J}\sum_{m=1}^{M}\gamma^{M-m}\,\big\lVert \hat P^{(m,j)}-P^{(j)}\big\rVert,\\
\mathcal L_{\rm vis} &= \sum_{j=1}^{J}{\rm CE}\big(\hat v^{(M,j)},v^{(j)}\big).
\end{aligned}
$$
:::

The paper states neither the norm nor the weight between the two losses. The release uses an L1 position loss and a class-balanced visibility loss with weight 10. It detaches positions between updates and calls a point visible above a probability of 0.9.

:::definition[TAP-Vid metrics]
Positions are compared after resizing to $256\times256$, at thresholds $\delta\in\{1,2,4,8,16\}$ px. $\delta^{\rm vis}_{\rm avg}$ is the fraction of visible points within $\delta$, averaged over the thresholds. OA is the accuracy of the visible or occluded decision. AJ is the mean Jaccard over the thresholds:

$$
{\rm AJ}=\frac15\sum_{\delta}\frac{{\rm TP}_\delta}{{\rm TP}_\delta+{\rm FP}_\delta+{\rm FN}_\delta}.
$$

A true positive is a visible point, predicted visible, within $\delta$. A false positive is predicted visible but is occluded or farther than $\delta$. A false negative is a visible point predicted occluded or farther than $\delta$.
:::

The query mode "first" asks for each point at its first visible frame and scores later frames only. "Strided" queries every 5 frames and tracks both ways; CoTracker then runs on the video and on its reverse. TAP-Vid videos are downsampled to $256\times256$ and then resized to $384\times512$ for the model.

On TAP-Vid, CoTracker receives one benchmark point at a time with 89 support points: 25 over the image and 64 around the target. The authors give a reason for this. Benchmark points might be biased towards objects, which they find particularly evident in TAP-Vid-DAVIS, so passing several together could reveal object outlines. They add that the TAP-Vid benchmarks explicitly prohibit tracking more than one ground-truth point at a time. The TAP-Vid paper contains no such rule; the README of its repository asks that the output for one query not depend on the other queries. Three consequences follow for comparisons:

- Under this protocol every scored point comes from its own run of 90 tracks.
- The grid sizes were selected on TAP-Vid-DAVIS itself (Fig. 9). DAVIS is therefore not a held-out set for this choice.
- A tracker that treats points independently is not affected by the one-point rule.

On PointOdyssey and Dynamic Replica all target points are tracked jointly. The paper does not make clear whether support points are added there. It does not state the extent of the local grid; the release uses a $50\times50$ px square and queries all support points in the target's query frame.

Results with the Kubric-trained model. TAPIR values on DAVIS and Kinetics equal those of the TAPIR paper's model trained on panning Kubric. Those on RGB-Stacking and Dynamic Replica are measurements of the CoTracker authors.

| Data set, query mode | Metrics | CoTracker | TAPIR |
|---|---|---|---|
| TAP-Vid-DAVIS, first (Table 1) | AJ / $\delta^{\rm vis}_{\rm avg}$ / OA | 62.2 / 75.7 / 89.3 | 56.2 / 70.0 / 86.5 |
| TAP-Vid-DAVIS, strided (Table 1) | AJ / $\delta^{\rm vis}_{\rm avg}$ / OA | 65.9 / 79.4 / 89.9 | 61.3 / 73.6 / 88.8 |
| TAP-Vid-Kinetics, first (Table 10) | AJ / $\delta^{\rm vis}_{\rm avg}$ / OA | 48.8 / 64.5 / 85.8 | 49.6 / 64.2 / 85.0 |
| TAP-Vid-RGB-Stacking, first, every 5th frame (Table 1) | AJ / $\delta^{\rm vis}_{\rm avg}$ / OA | 71.6 / 83.3 / 89.6 | 60.3 / 74.1 / 85.5 |
| Dynamic Replica (Table 3) | $\delta_{\rm avg}$ all / visible / occluded | 61.6 / 68.9 / 37.6 | 56.8 / 66.1 / 27.2 |

Ablations on TAP-Vid-DAVIS with query-first:

- Without unrolled training AJ falls from 62.2 to 44.6 (Table 5). The paper does not describe the replacement.
- A feature stride of 8 instead of 4 gives AJ 52.5 (Table 11).
- The window size matters, and so does keeping it at test time (Tables 8 and 9). The authors explain the missing gain of training at $T=16$ by the 24-frame training clips.

| Window $T$ | AJ, trained and tested at $T$ | AJ, trained at 8, tested at $T$ |
|---|---|---|
| 4 | 56.7 | 54.9 |
| 8 | 62.2 | 62.2 |
| 16 | 61.1 | 54.6 |

**Complexity.** The paper states no parameter count and no FLOPs. The proxies raise the number of tracks that fit on an 80 GB GPU (Table 6, AJ on TAP-Vid-DAVIS with query-first):

| Proxy tracks $K$ | AJ | Maximum number of tracks |
|---|---|---|
| 0 | 61.6 | 9.4k |
| 32 | 60.2 | 69.2k |
| 64 | 62.2 | 69.2k |
| 128 | 60.9 | 69.2k |

For a 50-frame video at $256\times256$ on an A40 GPU, CoTracker is slower than TAPIR (§B, Fig. 10). It is faster than PIPs++ for about 2,000 points and more, and the slowest of the three for a few points.

# Implementations

The release commit `f8fab32` ("release cotracker 2.0", December 2023) holds the model described here, named CoTracker2 in the repository. Its README points to the "updated paper", whose second arXiv version is dated one day earlier. The head of the repository serves CoTracker3, which belongs to a different, later paper, and tag `v1.0` holds the model of the first arXiv version. Code and weights are CC-BY-NC 4.0; the README notes parts under MIT and Apache-2.0.

# Assessment

**Novelty.**

- Estimates many tracks jointly by attention across tracks, in contrast to PIPs and TAPIR, which treat points independently.
- Replaces attention between all tracks by attention to a few learned proxy tracks.
- Trains the sliding-window recurrence unrolled, so that estimates pass from one window to the next.
- The choice between the two trackers is treated in [When to choose TAPIR over CoTracker](/atlas/tapir#when-to-choose-tapir-over-cotracker).

**Strengths.**

- Query-first AJ on TAP-Vid-DAVIS of 62.2 against 56.2 for TAPIR, with 89 support points (Table 1). Without them CoTracker scores 55.6 (Table 7).
- On Dynamic Replica, $\delta_{\rm avg}$ on occluded points is 37.6 against 27.2 for TAPIR, with all targets tracked jointly (Table 3).
- Trained and tested on PointOdyssey, $\delta_{\rm avg}$ is 30.2 against 29.0 for PIPs++, and survival 55.2 against 47.0 (Table 2). Survival is the average fraction of the video before the error exceeds 50 px.
- Processes the video in causal windows, whereas TAPIR sees all frames at once.

**Limitations.**

- On TAP-Vid-Kinetics with query-first, AJ is 48.8, below the 49.6 of TAPIR (Table 10). The set, 1,144 videos in this evaluation, includes videos made of separate chunks, and the model is designed for continuous video.
- The authors report mistakes that a human would not make. Trained on synthetic data only, the model can fail on reflections and shadows, and tends to track shadows with their objects (§4.3).
- The released checkpoint was retrained after the paper and is reported slightly below it. The README at `f8fab32` gives AJ / $\delta^{\rm vis}_{\rm avg}$ / OA of 60.9 / 75.4 / 88.4 on DAVIS query-first and 65.1 / 79.0 / 89.4 strided. Table 1 of the paper has 62.2 / 75.7 / 89.3 and 65.9 / 79.4 / 89.9.
- The CC-BY-NC 4.0 licence of code and weights excludes commercial use.

# References

1. N. Karaev, I. Rocco, B. Graham, N. Neverova, A. Vedaldi, C. Rupprecht. *CoTracker: It Is Better to Track Together.* ECCV, 2024. [arXiv 2307.07635](https://arxiv.org/pdf/2307.07635)
2. C. Doersch, A. Gupta, L. Markeeva, A. Recasens, L. Smaira, Y. Aytar, J. Carreira, A. Zisserman, Y. Yang. *TAP-Vid: A Benchmark for Tracking Any Point in a Video.* NeurIPS Datasets and Benchmarks, 2022. [arXiv 2211.03726](https://arxiv.org/pdf/2211.03726)
3. C. Doersch, Y. Yang, M. Vecerik, D. Gokay, A. Gupta, Y. Aytar, J. Carreira, A. Zisserman. *TAPIR: Tracking Any Point with per-frame Initialization and temporal Refinement.* ICCV, 2023. [arXiv 2306.08637](https://arxiv.org/pdf/2306.08637)
