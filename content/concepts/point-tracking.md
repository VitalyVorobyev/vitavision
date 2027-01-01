---
title: "Point Tracking"
date: 2027-01-01
summary: "Following a queried surface point through every frame of a video, with a position and a visibility per frame: KLT, TAPIR and CoTracker in one table, the TAP-Vid metrics, and which published numbers can be compared."
tags: ["survey", "optical-flow"]
author: "Vitaly Vorobyev"
domain: features
difficulty: intermediate
prerequisites:
  - optical-flow
  - image-gradient
  - structure-tensor
failureModes: []
sources:
  primary: doersch2022-tap-vid
  references:
    - tomasi1991-detection-tracking
    - shi-tomasi1994-features
    - doersch2023-tapir
    - karaev2024-cotracker
  notes: |
    Survey of point tracking. Task, metrics, data sets and TAP-Net from TAP-Vid
    (arXiv 2211.03726v2). Frame set and averaging of the metrics from
    google-deepmind/tapnet at ceedd60b, tapnet/tapvid/evaluation_datasets.py.
    KLT from CMU-CS-91-132 (residue monitoring) and Shi-Tomasi 1994 (affine
    dissimilarity). TAPIR arXiv 2306.08637v2, CoTracker arXiv 2307.07635v3.
---

# Definition

Point tracking follows a queried point of a physical surface through a video. The TAP-Vid benchmark names the task Tracking Any Point (TAP).

:::definition[Point tracking]
Input: a video of $T$ frames and a query $q = (x_q, y_q, t_q)$, a pixel position on frame $t_q$. Output: for every frame $t$, a position $\hat p_t$ and a binary visibility $\hat v_t$ of the same surface point.

$$
(x_q, y_q, t_q) \;\mapsto\; \big\{ (\hat p_t,\ \hat v_t) \big\}_{t=1}^{T}
$$
:::

The papers often report the occlusion flag, which is the negation of $\hat v_t$. Positions on occluded frames are typically assumed to be meaningless in TAP-Vid. For the real data sets, annotators end a visible track when the point leaves the frame.

A query counts when one pixel identifies the point and its surface without ambiguity. TAP-Vid excludes transparent objects, liquids and gases. Queries behind translucent objects or very close to occlusion boundaries may be ambiguous.

| Task | Input | Output | Occlusion |
|---|---|---|---|
| [Optical flow](/atlas/optical-flow) | two frames | a motion vector per pixel | limited ability to estimate it |
| [Feature matching](/atlas/feature-matching) | two images with detected keypoints | pairs of keypoints | typically ignored in structure from motion |
| Point tracking | a video and arbitrary query points | a position and a visibility per point and frame | part of the output |

The TAP-Vid paper describes the task as an extension of optical flow to longer times with occlusion, or of keypoint matching in structure from motion to typical real videos.

## Decision table

| Method | What is given | How the next position is found | Search range | Occlusion | Use of other points | Online or offline | Training |
|---|---|---|---|---|---|---|---|
| [KLT](/atlas/klt-tracker) (1991) | grayscale sequence, window size, threshold; the method selects the windows | Newton-Raphson on window intensities, translation model, frame to frame | small motion; the report has no image pyramid | no visibility output; a window whose appearance changed too much is discarded; no way to find it again is described | none | one frame pair at a time, so usable online (derived) | none |
| [TAPIR](/atlas/tapir) (2023) | video and any query point on a solid surface | global match in every frame, then iterative local refinement over time | whole frame for the match, $7 \times 7$ patches on a pyramid for refinement | occlusion and uncertainty probabilities; the per-frame match can find the point again | none, each point independently | offline, whole clip | synthetic (Kubric) |
| [CoTracker](/atlas/cotracker) (2024) | video and query points, each visible at its query frame | iterative updates by a transformer, from a constant guess in the first window and from the previous window afterwards; no matching stage | $7 \times 7$ patches at four scales around the current estimate | visibility probability; positions are carried through occlusion and out of view | attention across tracks; extra support points | online in windows of 8 frames, advancing by 4 | synthetic (Kubric) |

- KLT fits frame-to-frame motion of textured windows without a learned model. None of the benchmark tables cited here contains it.
- TAPIR fits a complete clip with points tracked independently.
- CoTracker fits continuous video that arrives window by window, with points that share information.

# Mathematical Description

## Chaining two-frame flow

An estimated flow field $\hat f_t$ between frames $t$ and $t+1$ gives a forward track by repeated lookup from the query:

$$
\hat p_{t+1} = \hat p_t + \hat f_t(\hat p_t), \qquad \hat p_{t_q} = (x_q, y_q).
$$

Let $f_t$ be the true flow and $e_t = \hat p_t - p_t$ the error against the true position. While the point is visible, $p_{t+1} = p_t + f_t(p_t)$, and the recursion follows (derived):

$$
e_{t+1} = e_t + \big[\hat f_t(\hat p_t) - f_t(p_t)\big].
$$

No term compares frame $t+1$ with the query frame, so nothing in the chain detects or corrects an accumulated error. While the point is hidden, the flow at its position describes the occluder, and the recursion no longer holds (derived).

TAP-Vid measured this with [RAFT](/atlas/raft). The flow is integrated frame by frame from the query with bilinear interpolation. The point is reported occluded only when it is outside the frame. Values are AJ / $\delta_{\mathrm{avg}}$ / OA at $256 \times 256$, as defined below. Queries are strided, except on Kubric, which has its own sampling. TAP-Net is the benchmark paper's baseline, which matches the query in every frame independently.

| Method | Kinetics | Kubric | DAVIS | RGB-Stacking |
|---|---|---|---|---|
| Chained RAFT | 34.5 / 52.5 / 79.7 | 41.2 / 58.2 / 86.4 | 30.0 / 46.3 / 79.6 | 44.0 / 58.6 / 90.4 |
| TAP-Net | 46.6 / 60.9 / 85.0 | 65.4 / 77.7 / 93.0 | 38.4 / 53.1 / 82.3 | 59.9 / 72.8 / 90.4 |

The authors' reading is that chained RAFT accumulates error and cannot easily detect occlusion. AJ mixes the two effects. $\delta_{\mathrm{avg}}$ ignores the flag, but a large position error after an occlusion can come from drift or from following the occluder (derived). On RGB-Stacking the chain reaches the same OA as TAP-Net, although it never reports an occlusion inside the frame.

The same flow drives the annotation tool of the real data sets. There, manual clicks fix both ends of each path segment.

## Window tracking (KLT)

[KLT](/atlas/klt-tracker) solves the [Lucas-Kanade](/atlas/lucas-kanade) translation system for a window $W$ between frames $I$ and $J$, with image gradient $\mathbf g$ and weight $w$.

:::definition[Tracking system]
The displacement $\mathbf d$ of the window solves a $2 \times 2$ system built on its [structure tensor](/atlas/structure-tensor) $G$.

$$
G\,\mathbf d = \mathbf e, \qquad
G = \int_W \mathbf g\,\mathbf g^{T} w\,dA, \qquad
\mathbf e = \int_W (I - J)\,\mathbf g\,w\,dA
$$
:::

The eigenvalues $\lambda_1, \lambda_2$ of $G$ decide which windows can be tracked. A window is accepted when $\min(\lambda_1, \lambda_2) > \tau$, which rejects uniform regions and straight edges. The same score defines the [Shi-Tomasi detector](/atlas/shi-tomasi-corner-detector).

Displacements between adjacent frames add up along the track. Both classical papers also compare the current window with the first one. The 1991 report uses the root-mean-square intensity difference. Shi and Tomasi (1994) fit an affine map $A\mathbf x + \mathbf d$ to the first frame and monitor the remaining dissimilarity:

$$
\varepsilon = \int_W \big[J(A\mathbf x + \mathbf d) - I(\mathbf x)\big]^2\, w(\mathbf x)\, dA.
$$

In both papers this comparison serves to reject a window, not to correct its position. In the 1991 experiment 217 of 226 windows survived 100 frames of a sequence with about 1 px motion per frame. A threshold on the residue flagged six occluded windows and also some well-tracked windows under strong reflections. A window that slides along the intersection of two edges at different depths keeps its appearance, so no residue signals the error.

## Matching per frame, refinement over time (TAPIR)

[TAPIR](/atlas/tapir) compares the query feature $F_q$ with the feature map $F_t$ of each frame separately:

$$
c_t(g) = \langle F_q,\ F_t(g) \rangle,
$$

where $g$ is a cell of a grid with stride 8. A small network, a spatial softmax and a soft argmax near the maximum give an initial position per frame. This stage assumes no continuity, so a point can be found again after an occlusion. TAPIR takes it from TAP-Net.

A second stage refines the whole track. It samples local correlations around the current position and updates position, occlusion, uncertainty and query feature with convolutions over time, four times. This stage follows the earlier PIPs tracker. In AJ on Kinetics and DAVIS, the full model scores 57.2 and 61.3. Without refinement it scores 48.1 and 41.6, and without the matching stage 54.7 and 59.3. The ablation table does not name the query mode; the full-model values equal the strided results (derived).

## Joint estimation (CoTracker)

[CoTracker](/atlas/cotracker) refines all tracks of a window of $T = 8$ frames together. A token holds position, visibility, appearance and local correlation of one track in one frame. Attention alternates between time and tracks. A set of 64 learned proxy tracks keeps the cost linear in the number of tracks. The local correlations follow those of RAFT.

A video of $T'$ frames is covered by half-overlapping windows:

$$
J = \Big\lceil \frac{2T'}{T} - 1 \Big\rceil.
$$

Each window starts from the positions and visibilities of the previous one, while the appearance features restart from the query.

The authors argue that points on one object, or under one camera motion, carry information about each other. In the ablation, the separate variant replaces the attention across tracks by more attention over time. On the synthetic Dynamic Replica, joint instead of separate tracking raises $\delta_{\mathrm{avg}}$ on occluded points from 28.8 to 37.6. The same switch raises it on all points from 54.4 to 61.6.

## Occlusion and uncertainty

The ground truth of occlusion differs between data sets. On real videos the annotators mark the frames on which the point is invisible. In the simulators a point is occluded when it lies behind the rendered depth by a margin of 1 %.

| Method | Predicted per frame | Rule for "visible" |
|---|---|---|
| TAP-Net | occlusion logit, trained by cross-entropy | threshold not stated in the paper |
| TAPIR | occlusion $o_t$ and uncertainty $u_t$ | $(1-u_t)(1-o_t) > 0.5$ |
| CoTracker | visibility, computed after the last update | threshold not stated in the paper |

The uncertainty of TAPIR is the probability that the position is farther from the truth than a threshold. Its motivation is the Jaccard measure below. A visible point that is declared visible but placed too far away counts as two errors, and one declared occluded counts as one.

## Metrics

TAP-Vid compares positions in pixels of a frame resized to $256 \times 256$. Let $E$ be the evaluated (query, frame) pairs of one video, $v$ the true and $\hat v$ the predicted visibility, and $e = \lVert \hat p - p \rVert_2$. The thresholds are $\delta \in \{1, 2, 4, 8, 16\}$ px.

:::definition[Occlusion accuracy (OA)]
The fraction of evaluated pairs, visible and occluded alike, with the correct flag. Positions do not enter.

$$
\mathrm{OA} = \frac{\#\{E : \hat v = v\}}{\#E}
$$
:::

:::definition[Position accuracy]
$A_\delta$ is the fraction of truly visible pairs with an error strictly below $\delta$, and $\delta_{\mathrm{avg}}$ is its mean over the five thresholds. The predicted flag does not enter. The papers print $\delta_{\mathrm{avg}}$ as $<\delta^x_{avg}$.

$$
A_\delta = \frac{\#\{E : v \wedge e < \delta\}}{\#\{E : v\}}, \qquad
\delta_{\mathrm{avg}} = \tfrac15 \sum_{\delta} A_\delta
$$
:::

:::definition[Average Jaccard (AJ)]
A true positive is visible, predicted visible, and within $\delta$. A false positive is predicted visible but is occluded or not within $\delta$. A false negative is visible but is predicted occluded or not within $\delta$.

$$
J_\delta = \frac{\mathrm{TP}_\delta}{\mathrm{TP}_\delta + \mathrm{FP}_\delta + \mathrm{FN}_\delta}, \qquad
\mathrm{AJ} = \tfrac15 \sum_{\delta} J_\delta
$$
:::

The paper defines the metrics in words; the formulas above restate them. The frame set and the averaging follow the released evaluator of `google-deepmind/tapnet` at commit `ceedd60b`.

| Element | Source |
|---|---|
| $256 \times 256$, the five thresholds, OA over all frames, $A_\delta$ over visible frames, the meaning of TP, FP and FN, the mean over thresholds | paper |
| strict inequality | paper appendix ("less than") and evaluator |
| frames before the query ignored in "first" mode | paper and evaluator |
| the query frame itself left out | evaluator; the paper's appendix says of one baseline that the query points are included |
| counts pooled within a video, ratios per video, then an equal-weight mean over videos | evaluator |
| direct resize to $256 \times 256$ without keeping the aspect ratio | evaluator |
| $(0, 0)$ at the upper left corner of the upper left pixel | repository README |

A constructed example has one track that is visible on five evaluated frames. The prediction is exact, except that one frame is declared occluded and another is 3 px off. OA is 0.80, and $\delta_{\mathrm{avg}}$ is 0.92. At 1 and 2 px the counts are TP 3, FP 1, FN 2, so $J = 0.5$. At 4, 8 and 16 px they are TP 4, FP 0, FN 1, so $J = 0.8$. AJ is 0.68.

A single wrong frame among the five shows the asymmetry. Placed 50 px off and declared visible, it gives AJ 0.67. The same position declared occluded gives AJ 0.80.

## Query modes

| Mode | Queries | Evaluated frames |
|---|---|---|
| Strided | every 5 frames, for every point visible there | all other frames, before and after the query |
| First | each point once, on its first visible frame | later frames only |

The paper calls "first" harder, because the query is on average farther from the output frames. Kubric has its own randomized query sampling. For the strided mode, the CoTracker paper runs causal trackers twice, on the video and on its reverse.

## Data sets

The first four rows are TAP-Vid. The last two are used by CoTracker with other measures and resolutions.

| Data set | Kind | Videos | Points per video | Frames | Source resolution | Ground truth |
|---|---|---|---|---|---|---|
| TAP-Vid-Kinetics | real, web videos | 1,189 | 26.3 on average | 250 | at least 720p | human clicks with a flow assist |
| TAP-Vid-DAVIS | real | 30 | 21.7 on average | 34 to 104 | 1080p | human clicks with a flow assist |
| TAP-Vid-Kubric | synthetic, falling objects | 38,325 training, 799 validation | flexible | 24 | $256 \times 256$ | simulator |
| TAP-Vid-RGB-Stacking | synthetic, robot stacking, textureless shapes | 50 | 30 | 250 | $256 \times 256$ | simulator |
| Dynamic Replica | synthetic, people and animals | 500 | not listed | 300 | not listed | simulator |
| PointOdyssey | synthetic | 100 | not listed | several thousand | not listed | simulator |

The learned models above train on synthetic data. TAPIR also uses a Kubric variant with a panning camera, and CoTracker trains a second model on PointOdyssey.

# Numerical Concerns

## The protocol changes the numbers

| Change | Method, data set, queries | AJ before | AJ after |
|---|---|---|---|
| strided to first | TAP-Net, DAVIS | 38.4 | 33.0 |
| strided to first | TAP-Net, Kinetics | 46.6 | 38.5 |
| retraining on panning Kubric | TAP-Net, DAVIS, first | 33.0 | 36.0 |
| 0 to 89 support points | CoTracker, DAVIS, first | 55.6 | 62.2 |
| every frame to every 5th frame | TAPIR, RGB-Stacking, first | 55.5 | 60.3 |
| $256 \times 256$ to higher-resolution input | TAPIR, DAVIS, strided | 61.3 | 65.7 |
| $256 \times 256$ to 1080p input | PIPs, DAVIS, strided | 42.0 | 48.6 |

The strided mode of the two resolution rows follows from their first values, which equal the strided results (derived). The TAP-Vid authors call the full-resolution PIPs run not a fair comparison. The two values of the subsampling row come from different authors. The TAPIR paper reports 55.5 for its panning-data model and 56.2 for its other model. CoTracker reports 60.3 and does not name the checkpoint.

The same baseline, PIPs, has two published results on DAVIS with strided queries. TAP-Vid and TAPIR report AJ / $\delta_{\mathrm{avg}}$ / OA of 42.0 / 59.4 / 82.1 with $256 \times 256$ input. CoTracker reports 52.4 / 70.0 / 83.6 after resizing the $256 \times 256$ videos to $384 \times 512$ for PIPs. The papers do not isolate the cause of the difference.

- **One target at a time.** On TAP-Vid, CoTracker receives one benchmark point together with support points of its own choice. Its authors give a reason: benchmark points may be biased towards objects, so several together could reveal object outlines. The README of the benchmark repository asks that the output for one query should not depend on the other queries; the evaluator does not enforce it.
- **Subsampling.** CoTracker keeps every 5th frame of RGB-Stacking, because online trackers are at a disadvantage on long videos with slow motion.
- **Video list.** TAP-Vid counts 1,189 Kinetics videos and CoTracker 1,144. Videos disappear from the web source.
- **Evaluator version.** Before commit `3c127551` (July 2023) the released evaluator did not drop the frames before the query in "first" mode.

## Which numbers may stand side by side

Two values are comparable when all of the following agree: data set and video list, frame sequence, query mode, resolution of the metric and of the tracker input, treatment of the other points, evaluator version, and training data of the model. The training data matter when the comparison is about the methods and not about the trained models.

One table of the TAPIR paper comes closest. It gives query-first AJ with $256 \times 256$ input, and each training set appears with both methods. The paper says only that its Kinetics set has over 1,000 videos.

| Method | Training data | TAP-Vid-Kinetics | TAP-Vid-DAVIS |
|---|---|---|---|
| TAP-Net | Kubric | 38.5 | 33.0 |
| TAPIR | Kubric | 49.6 | 55.3 |
| TAP-Net | panning Kubric | 39.5 | 36.0 |
| TAPIR | panning Kubric | 49.6 | 56.2 |

CoTracker reports 48.8 on Kinetics and 62.2 on DAVIS in the same query mode, next to the last TAPIR row. These values come from another protocol: input enlarged to $384 \times 512$, 89 support points per target, and a Kinetics list with 45 fewer videos. Without support points its DAVIS value is 55.6.

## DAVIS is not a held-out set

TAP-Vid encourages users who run many experiments to validate on DAVIS and to hold out the other sets for testing. All three learned methods used it for choices:

- TAP-Net: "minimal hyperparameter tuning by observing transfer performance primarily on DAVIS".
- TAPIR: "selected our best model primarily by observing DAVIS", without automated tuning on any data set.
- CoTracker: computed $\delta_{\mathrm{avg}}$ on DAVIS "to find the optimal grid sizes" of the support points, then kept that grid on all TAP-Vid sets.

A DAVIS score of these methods is therefore partly a validation score (derived). None of the three statements names Kinetics.

## What the scores say about precision

- The finest threshold is 1 px on a $256 \times 256$ frame. All errors below it score the same, so the scores cannot tell an error of 0.9 px from one of 0.01 px (derived). They do not show that a tracker is imprecise below 1 px either.
- With the direct resize of the evaluator, 1 px of that frame spans 7.5 px horizontally and 4.2 px vertically of a $1920 \times 1080$ source (derived).
- The real ground truth is itself limited. Two independent annotations on DAVIS differ by 1.46 px on average at $256 \times 256$ and agree within 1 px for 51.8 % of the points.
- The flow assist helps at small thresholds. On 10 simulated videos, the share of clicks-plus-assist positions within 1 px was 66.6 %, against 41.2 % without the assist, again at $256 \times 256$.
- AJ and $\delta_{\mathrm{avg}}$ give no mean error and no bias. The five values $A_\delta$, where a paper prints them, are a coarse cumulative distribution of the error (derived). The TAP-Vid paper reports no confidence intervals and no spread over training runs.
- The TAPIR paper does not state the resolution at which distances are measured for its higher-resolution runs.
- The KLT report stops iterating when the update falls below $1/100$ px. This is a stopping rule, not a measured accuracy. The report also states an accuracy of typically one tenth of a pixel or better for surface markings, without showing a comparison with reference positions.

A measurement application therefore needs its own test against a reference finer than the required precision (derived).

# Where it appears

- [klt-tracker](/atlas/klt-tracker): selection of windows by $\min(\lambda_1, \lambda_2)$ and frame-to-frame translation tracking.
- [tapir](/atlas/tapir): per-frame matching and refinement over time, offline.
- [cotracker](/atlas/cotracker): joint tracking in sliding windows.
- [optical-flow](/atlas/optical-flow): the two-frame problem that chaining extends in time.
- [raft](/atlas/raft): the chained baseline of TAP-Vid and the flow inside its annotation tool.
- [vggt](/atlas/vggt): a point-track head with the CoTracker2 architecture.
- [vins-mono](/atlas/vins-mono): a KLT front end supplies feature tracks to a visual-inertial estimator.
- [msckf](/atlas/msckf): feature tracks are the visual input of the filter.
- [visual-slam](/atlas/visual-slam): the wider problem of camera poses and a map over a whole sequence.

# References

1. C. Doersch, A. Gupta, L. Markeeva, A. Recasens, L. Smaira, Y. Aytar, J. Carreira, A. Zisserman, Y. Yang. *TAP-Vid: A Benchmark for Tracking Any Point in a Video.* NeurIPS Datasets and Benchmarks, 2022. [arXiv 2211.03726](https://arxiv.org/pdf/2211.03726)
2. C. Tomasi, T. Kanade. *Detection and Tracking of Point Features.* Carnegie Mellon University Technical Report CMU-CS-91-132, 1991. [link](https://kilthub.cmu.edu/articles/journal_contribution/Detection_and_tracking_of_point_features/6603148)
3. J. Shi, C. Tomasi. *Good Features to Track.* IEEE CVPR, 1994. DOI: [10.1109/CVPR.1994.323794](https://doi.org/10.1109/CVPR.1994.323794)
4. C. Doersch, Y. Yang, M. Vecerik, D. Gokay, A. Gupta, Y. Aytar, J. Carreira, A. Zisserman. *TAPIR: Tracking Any Point with per-frame Initialization and temporal Refinement.* ICCV, 2023. [arXiv 2306.08637](https://arxiv.org/pdf/2306.08637)
5. N. Karaev, I. Rocco, B. Graham, N. Neverova, A. Vedaldi, C. Rupprecht. *CoTracker: It Is Better to Track Together.* ECCV, 2024. [arXiv 2307.07635](https://arxiv.org/pdf/2307.07635)
