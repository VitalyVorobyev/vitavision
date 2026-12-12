---
title: "CCDN"
date: 2026-04-18
summary: "Fully convolutional network that regresses a per-pixel checkerboard-corner response map; trained with weighted cross-entropy and paired with threshold + NMS + k-means post-processing."
tags: ["deep-learning"]
domain: calibration
tasks: [corner-detection, chessboard-detection]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
params: "16,301"
prerequisites: [image-gradient]
failureModes: []
relations:
  - type: learned_alternative_of
    target: chess-corners
    confidence: high
sources:
  primary: chen2023-ccdn
  references:
    - donne2016-mate
    - zhang2022-learning-based
    - bennett2013-chess
    - placht2014-rochade
    - rufli2008-blurred
  notes: |
    Architecture: §2.1, Fig. 1 — six convolutions (9×9 first, 3×3 thereafter)
    with 2×2 max-pools after conv1 and conv4. Stride 1 on every conv and pool;
    zero-padding preserves input spatial size (§2.1). Equations (1)–(3) define
    per-layer activations; Eq. (4)–(5) the weighted cross-entropy + L2 loss
    with output clipping; Eq. (6) the staircase exponential learning-rate
    schedule. Post-processing §2.2: adaptive threshold at 0.5·max, 4×4 NMS
    with IoU 0.5, k-means++ with k=10, clusters with N_i ≤ 2 removed.
    Benchmarks: Table 1 (uEye, 1280×1024: 0.812 px / 1.169 % / 0 % / 93 FP);
    Table 2 (GoPro, 2000×1500 down-sampled: 0.576 px / 0.907 % / 0 % / 0 FP).
implementations:
  - role: community
    repo: https://github.com/AnkaChan/new_chessboards_test
    commit: 2674d8760146ceb0aaa6e8c7055ed6520a913f32
    framework: tensorflow
    license: unlicensed
---

# Motivation

Detect the inner corners of a planar checkerboard pattern in a single forward pass, without requiring the number of squares as a prior. Input: grayscale image of arbitrary size. Output: a response map of identical spatial size carrying a per-pixel corner score. The model is specific to per-pixel fully-convolutional regression of corner likelihood followed by threshold + NMS + clustering post-processing, in contrast to pattern-aware algorithms that reason about the checkerboard's global grid structure (OCamCalib, ROCHADE) and to hand-crafted local corner responses (ChESS, Harris).

# Architecture

**Family & shape.** Fully-convolutional CNN. Input: grayscale image $X \in \mathbb{R}^{H \times W}$. Output: response map $L_6(X) \in \mathbb{R}^{H \times W}$, same spatial size. Six convolutional layers, 20 channels each except the final single-channel head.

**Blocks.** Six convolutional layers with ReLU after each. Conv1 uses a $9 \times 9 \times 1$ kernel; conv2–conv6 use $3 \times 3$ kernels. Max-pooling of size $2 \times 2$ follows conv1 and conv4. The defining design choice is **stride 1 on every convolution and max-pool** with zero-padding, so the response map retains the input's spatial resolution (§2.1). Weights are initialised from $\mathcal{N}(0, 0.1^2)$; biases constant $0.1$. Parameter count: 16,301 (conv1 1,640 + conv2–5 each 3,620 + conv6 181).

![ccdn-checkerboard-detector pipeline: 11-stage flow from grayscale input through six convolutional layers with two stride-1 max-pools, producing a full-resolution response map post-processed by adaptive threshold, NMS, and k-means++ cluster pruning to the final corner set.](./images/ccdn-checkerboard-detector/pipeline.svg)

:::definition[Weighted cross-entropy loss]
Per-pixel cross-entropy normalised by the count of ground-truth positives $N_p$ and negatives $N_N$ to compensate for the $\sim 10^{-4}$ positive-label fraction, with $L_2$ regularisation coefficient $\lambda = 0.01$.

$$
\begin{aligned}
L(p) = \frac{\lambda}{2} \lVert p \rVert^2
 &- \frac{1}{N_p} \sum_{G(x,y)=1} \log a(x,y) \\
 &- \frac{1}{N_N} \sum_{G(x,y)=0} \log\bigl(1 - a(x,y)\bigr),
\end{aligned}
$$

with $a(x, y)$ the output $L_6(X)(x, y)$ clipped to $[10^{-6}, 1]$ on positives and $[0, 1 - 10^{-6}]$ on negatives (Eq. 5) so the log stays finite.
:::

Inference appends three post-processing stages applied in order (§2.2): (i) drop pixels whose response is below $0.5 \cdot \max_{x,y} L_6(X)(x, y)$, (ii) non-maximum suppression on $4 \times 4$-pixel bounding boxes with IoU threshold $0.5$, (iii) $k$-means++ with $k = 10$ on the survivors, discarding clusters containing two or fewer points ($N_i \le 2$).

**Training.** Dataset: 8,900 grayscale VGA (640 × 480) images captured with 7×7 / 6×9 / 7×11 / 9×9 / 12×13 inner-corner checkerboards and synthetically augmented with $90/180/270°$ rotations, intensity inversion, Gaussian noise, and radial + tangential distortion (§3). Split: 8,000 train / 900 validation. Objective: the weighted cross-entropy + $L_2$ loss above. Optimiser: SGD with momentum $0.9$, batch size 20, initial learning rate $v_0 = 0.01$ on a staircase exponential schedule $v_i = v_0 \gamma^{\lfloor i / \tau \rfloor}$ (Eq. 6). Reported benchmarks on ROCHADE's external sets: mean corner-location error 0.812 px / missed rate 1.169 % on uEye (Table 1), 0.576 px / 0.907 % on GoPro (Table 2); zero double detections on both and zero false positives on GoPro.

**Complexity.** 16,301 trainable parameters on a 640 × 480 input — $\sim 5.5 \times$ the 2,939 parameters of the MATE antecedent. FLOPs and inference memory not reported by the paper.

# Implementations

One public community TensorFlow implementation (the paper states only that its own implementation uses TensorFlow, §2.1). Its licence status is not from the paper — see Limitations.

# Assessment

**Novelty.**

- Extends MATE's three-convolution corner network to six convolutions, producing a per-pixel response map that preserves input resolution via stride-1 max-pools, contrasting with MATE's subsampled-grid output.
- Replaces MATE's mean-squared-error objective with a positive-negative-normalised cross-entropy to handle the $\sim 10^{-4}$ label imbalance (§2.1).
- Swaps MATE's fixed $0.5$ decision threshold for an adaptive $0.5 \times$ per-image maximum, composed with 4×4 NMS and $k$-means++ cluster pruning as a three-stage false-positive filter (§2.2).

**Strengths.**

- Accepts arbitrary input size and does not require the checkerboard's square count as a prior — unlike OCamCalib and ROCHADE which consume pattern dimensions (§4).
- On the ROCHADE uEye set reduces mean corner-location error from 1.009 px (MATE) and 0.946 px (ChESS) to 0.812 px, and cuts the false-positive count from 492 (MATE) to 93 (Table 1).
- On the ROCHADE GoPro set achieves 0 double detections and 0 false positives under strong lens distortion, with 0.576 px mean accuracy against MATE's 0.835 px (Table 2). MATE figures in both tables are MATE's own best published results, not a re-run (§4).

**Limitations.**

- Corners are localised at pixel resolution (per-pixel response map + NMS); sub-pixel refinement is not part of the model and must be bolted on from a separate saddle-point or gradient method (§4). The 5-pixel radius in the accuracy metric is the gate for counting a detection as a true corner, not a precision limit.
- OCamCalib reaches 0.319 px / 0 % missed on the same uEye set by exploiting known pattern dimensions; CCDN trades that precision for pattern-agnosticism (Table 1).
- The public community TensorFlow implementation is listed as unlicensed (not from the paper) — downstream use requires resolving the licensing question.
- The cluster-pruning rule (drop clusters with $N_i \le 2$) and the fixed $k = 10$ in k-means++ are fixed constants in the paper; sparse partial checkerboards with only a few visible corners at the image border may be pruned as outliers (an inference from the clustering rule, not discussed in the paper).

## When to choose CCDN over CCS

CCS and CCDN address related but distinct problems. CCDN is a standalone per-pixel corner detector: it takes a grayscale image and produces a corner response map, post-processed with adaptive thresholding + NMS + k-means++ to yield a sparse corner set. CCS is a complete calibration pipeline: it takes a chessboard image, applies CNN distortion correction, runs a UNet heatmap detector with SVD-based Gaussian surface fitting for sub-pixel refinement, and feeds the result directly into a RANSAC-stabilised Zhang calibration. The comparison is relevant when choosing a foundation for a new calibration system rather than a drop-in detector.

| Axis | CCS | CCDN |
|---|---|---|
| Scope | Full calibration pipeline (detection + correction + estimation) | Standalone corner detector only |
| Detection output | Sub-pixel $(x, y)$ coordinates; per-corner $\sigma$ used for outlier rejection | Per-pixel response map; integer-grid accuracy without external refinement |
| Sub-pixel refinement | SVD-based 2D Gaussian surface fit (§III-B) | None built in; requires separate saddle-point or gradient step |
| Distortion correction | CNN stage corrects radial distortion before detection | None; detector handles distorted inputs via training augmentation |
| Parameter estimation | Built-in RANSAC + Zhang calibration | Not included |
| Framework / license | PyTorch / MIT (per repo README) | TensorFlow |
| Published detection accuracy (Table III synthetic) | 0.78 / 0.51 / 0.71 px (noise / lighting / distortion) | Not benchmarked by CCS (the 0.93 / 1.21 / 0.94 px baseline is Chen et al. 2021) |
| Published $E_{IP}$ (Table I distortion level 1 / 2) | 0.60 px / 1.12 px | Not benchmarked by CCS (Table I baseline is Chen et al. 2021) |

Editorial comparison (neither paper evaluates the other): choose CCS when the goal is end-to-end intrinsic calibration with sub-pixel accuracy — particularly when the lens has significant radial distortion that would otherwise degrade corner localisation and the training distribution of the distortion CNN can be matched to the target camera. CCS does not benchmark CCDN; its Table I and Table III baseline is Chen et al. 2021 (ICME), where CCS reports $E_{IP}$ 0.60 vs 1.16 (level 1) and 1.12 vs 2.69 (level 2). Choose CCDN when only a corner detector is needed — for example, as the detection front-end in a calibration system that provides its own parameter estimation — or when the checkerboard's size is unknown (no prior knowledge of the pattern dimensions is needed), or when an explicit three-stage post-processing pipeline (adaptive threshold + NMS + k-means++) with tunable thresholds is preferred over the Gaussian heatmap formulation.

# Remarks

- Compared with MATE: see [When to choose MATE over CCDN](/atlas/mate-checkerboard-detector#when-to-choose-mate-over-ccdn) on the [MATE](/atlas/mate-checkerboard-detector) page, which hosts the comparison per the older-paper-hosts rule. CCDN doubles MATE's depth (six vs three convolutions), replaces MSE with positive-negative-balanced cross-entropy, enforces stride-1 max-pools to preserve input resolution, and adds adaptive-threshold + NMS + k-means++ post-processing.

# References

1. B. Chen, C. Xiong, Q. Zhang. *CCDN: Checkerboard Corner Detection Network for Robust Camera Calibration.* arXiv 2302.05097, 2023. [arXiv](https://arxiv.org/pdf/2302.05097)
2. S. Donné, J. De Vylder, B. Goossens, W. Philips. *MATE: Machine Learning for Adaptive Calibration Template Detection.* Sensors 16(11):1858, 2016. [MDPI](https://www.mdpi.com/1424-8220/16/11/1858)
3. S. Bennett, J. Lasenby. *ChESS — Quick and Robust Detection of Chess-board Features.* Computer Vision and Image Understanding 118:197–210, 2014. [arXiv](https://arxiv.org/pdf/1301.5491v1)
4. S. Placht, P. Fürsattel, E. Mengue, H. Hofmann, C. Schaller, M. Balda, E. Angelopoulou. *ROCHADE: Robust Checkerboard Advanced Detection for Camera Calibration.* ECCV 2014, 766–779.
5. M. Rufli, D. Scaramuzza, R. Siegwart. *Automatic Detection of Checkerboards on Blurred and Distorted Images.* IROS 2008, 3121–3126.
6. Y. Zhang, X. Zhao, D. Qian. *Learning-Based Distortion Correction and Feature Detection for High Precision and Robust Camera Calibration.* IEEE Robotics and Automation Letters 7(4):10470–10477, 2022. [arXiv](https://arxiv.org/pdf/2202.00158)
