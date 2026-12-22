---
title: "MATE"
date: 2026-05-02
summary: "Three-layer convolutional network with 2,929 parameters that maps a grayscale image to a dense checkerboard-corner response map; trained with a class-balanced one-sided squared loss and read out by non-maximum suppression and a 0.5 threshold."
tags: ["deep-learning"]
domain: calibration
tasks: [corner-detection, chessboard-detection]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
noPublicImpl: true
params: "2,929"
prerequisites: [image-gradient]
failureModes: []
relations:
  - type: compared_with
    target: ccdn-checkerboard-detector
    confidence: high
  - type: compared_with
    target: ccs-camera-calibration
    confidence: medium
    caution: "Different scope: MATE is a detector, CCS is a full calibration pipeline; comparison is at the corner-detection level."
  - type: learned_alternative_of
    target: chess-corners
    confidence: high
sources:
  primary: donne2016-mate
  references:
    - chen2023-ccdn
    - zhang2022-learning-based
    - placht2014-rochade
    - bennett2013-chess
    - rufli2008-blurred
  notes: |
    Architecture: §2, Fig. 3, Eq. (1)-(3) — 13x13 conv (16 channels), 1x1
    conv (8 channels), 3x3 conv (1 channel), ReLU after each, no pooling.
    Parameters: 16(d^2+1) + 8(16+1) + (8*3^2+1) = 2720 + 136 + 73 = 2929 at
    d = 13 (§2). Cost: §2.1, (16d^2+191)N additions and multiplications,
    25N comparisons. Multi-channel first layer: Eq. (4).
    Loss: Eq. (5) one-sided squared difference, Eq. (6) with 1/N_P and 1/N_N
    weights; borders and corner neighbourhoods are ignored (§3.1).
    Read-out: non-maximum suppression, then threshold 0.5 (§3.1, §3.3).
    Data: 85 captured images, rotations and intensity inversion (P_clean),
    added lens distortion and noise (P_full) (§3.1). MATE* = trained on
    P_clean, MATE = trained on P_full (§3.2).
    Benchmarks: Table 3 (uEye), Table 4 (GoPro at half resolution); Tables
    1-2 are the training sets. Skew: Fig. 8. Kernel radius: §3.5, Fig. 10-12.
    CCDN Table 2 prints the MATE GoPro missed rate as 4.566; MATE Table 4
    has 4.556. CCDN §2.1 prints 2939 parameters; MATE §2 has 2929.
---

# Motivation

Detect the inner corners of a planar checkerboard as peaks of a learned per-pixel response, without the number of squares as an input. Input: grayscale image. Output: a single-channel response map, reduced by non-maximum suppression and a threshold to integer-pixel corner candidates. The defining property is that the corner score is trained rather than designed: the three layers have the same structure as circular-boundary corner responses (local filters, combinations of filter outputs, a final score), with every weight estimated from annotated images. Retraining on images of another target adapts the detector to it.

# Architecture

**Family & shape.** Fully convolutional CNN. Input: grayscale image $X$. Output: response map $L_3(X)$ with one value per pixel. There is no pooling and no subsampling. The receptive field is $15 \times 15$ pixels, so a $640 \times 480$ image gives $626 \times 466 = 291{,}716$ responses once border pixels are discounted (§2).

**Blocks.** Three convolutions, each followed by a ReLU (§2, Fig. 3): $13 \times 13$ with 16 channels, $1 \times 1$ with 8 channels, and $3 \times 3$ with 1 channel.

$$
\begin{aligned}
L_{1,i}(X) &= \max\bigl(W_{1,i} * X + b_{1,i},\, 0\bigr), & i &= 1 \ldots 16 \\
L_{2,j}(X) &= \max\Bigl(\textstyle\sum_{i=1}^{16} a_{i,j}\, L_{1,i}(X) + b_{2,j},\, 0\Bigr), & j &= 1 \ldots 8 \\
L_3(X) &= \max\Bigl(\textstyle\sum_{j=1}^{8} W_{3,j} * L_{2,j}(X) + b_3,\, 0\Bigr)
\end{aligned}
$$

The first kernel has a radius of 6 pixels, chosen to cover the corner under moderate focal blur. For an input with $C$ channels, the first layer sums over $C$ kernels per output channel and the other layers are unchanged (Eq. 4).

:::definition[Class-balanced one-sided squared loss]
Squared shortfall below 1 at corner pixels and squared excess above 0 elsewhere, each normalised by the number of ground-truth positives $N_P$ or negatives $N_N$ (Eq. 6).

$$
\begin{aligned}
\Phi(p) = {} & \frac{1}{N_P} \sum_{G(x,y)=1} \max\bigl(1 - L_3(X)(x,y),\, 0\bigr)^2 \\
 & + \frac{1}{N_N} \sum_{G(x,y)=0} \max\bigl(L_3(X)(x,y),\, 0\bigr)^2
\end{aligned}
$$

$G$ is the binary corner mask and $p$ the parameter vector. Responses above 1 at a corner are not penalised.
:::

Pixels near the image border and pixels close to a ground-truth corner are excluded from the loss (§3.1). Inference applies non-maximum suppression to $L_3(X)$ and keeps the maxima above $0.5$. Raising the threshold favours precision; lowering it favours recall (§3.1, Fig. 12).

**Training.** Dataset: 85 images captured with a Logitech C930e webcam and resized to $960 \times 540$, plus their $90/180/270°$ rotations, half of them with inverted intensities. This clean set trains the variant MATE$^*$. The variant MATE is trained on the full set, which adds radial and tangential distortion, with five parameters drawn uniformly from $[0, 0.1]$, and Gaussian noise with standard deviation $0.1$. Ground truth: the four outer board corners are marked by hand, the inner corners are interpolated, converged to the local saddle point, and checked manually. Optimiser: SGD with momentum. Results on two external sets, with a detection counted as correct within 5 pixels of a ground-truth corner (Tables 3–4):

| Method | uEye error / missed / double | uEye FP | GoPro error / missed / double | GoPro FP |
|---|---|---|---|---|
| MATE$^*$ | 0.886 px / 3.497 % / 0.009 % | 12 | 1.323 px / 10.556 % / 0.000 % | 12 |
| MATE | 1.009 px / 3.065 % / 0.809 % | 492 | 0.835 px / 4.556 % / 4.556 % | 389 |
| ChESS | 0.946 px / 3.398 % / 0.000 % | 11 | 1.389 px / 5.481 % / 0.222 % | 56 |
| ROCHADE | 1.510 px / 2.895 % / 0.000 % | 1 | 1.807 px / 5.593 % / 0.000 % | 3 |
| OCamCalib | 0.319 px / 0.000 % / 0.000 % | 0 | 0.458 px / 0.537 % / 0.000 % | 0 |

The uEye images are used at $1280 \times 1024$ and the GoPro images at half of $4000 \times 3000$. No sub-pixel refinement is applied to the detections.

**Complexity.** 2,929 parameters ($2{,}720 + 136 + 73$). For a first kernel of size $d \times d$ and $N$ pixels, the paper counts $(16d^2 + 191)N$ additions and multiplications and $25N$ comparisons (§2.1). Reported time is 529 ms per uEye image and 1,205 ms per half-resolution GoPro image (Tables 3–4).

# Implementations

The paper describes an implementation in the Quasar language and links no code.

## Limitations

- The paper gives no code or weights location, and the CCDN authors had public implementations only of ChESS, ROCHADE and OCamCalib (CCDN §4), so no licence or pinned commit can be recorded.

# Assessment

**Novelty.**

- Replaces the hand-designed circular-boundary score of [ChESS](/atlas/chess-corners) with trained filters. ChESS's sum, difference and mean responses can be mapped onto the three layers (§2.2).
- Handles the imbalance between corner and background pixels (the paper's example: 48 positives among 291,716 samples in a $640 \times 480$ image) by normalising the loss per class (§2, Eq. 6).
- Uses the same architecture for another target: with a multi-channel first layer, it is retrained to detect the corners of a CMYK hexagonal board, shown qualitatively (§3.6, Fig. 13).

**Strengths.**

- On the distorted GoPro set, mean error is 0.835 px and the missed rate 4.556 %, against 1.389 px and 5.481 % for ChESS and 1.807 px and 5.593 % for [ROCHADE](/atlas/rochade) (Table 4).
- Detects the complete board at a 70° viewing angle, where MATE$^*$, ChESS and ROCHADE already miss corners (§3.3, Fig. 8).
- On its own distorted and noisy training set the missed rate is 0.62 %, against 0.842 % for ChESS, 54.899 % for ROCHADE and 30.967 % for OCamCalib, which was run only on the non-inverted half (Table 2, §3.3).
- Needs neither the board dimensions nor a white border, both of which OCamCalib requires (§3.3).

**Limitations.**

- MATE has the most false positives and the most double detections of the five methods in all four tables. On uEye it gives 492 false positives, against 12 for MATE$^*$ and 11 for ChESS (Table 3).
- OCamCalib is more accurate and misses fewer corners on both external sets, by using the known board dimensions (Tables 3–4).
- Execution is faster than ROCHADE but slower than ChESS in all four tables. Cost grows with the square of the first-kernel size.
- The first kernel must cover the blurred corner. GoPro images are halved because the required kernel would otherwise be too large. Radii of 2–3 pixels produce an excessive number of false positives; larger radii suppress them at some cost in recall (§3.5, Fig. 10).
- Output is a set of corner candidates. Sub-pixel refinement and board assembly are separate steps (§3).
- Learning rate, momentum coefficient, suppression window and timing hardware are not reported.

## When to choose MATE over CCDN

[CCDN](/atlas/ccdn-checkerboard-detector) keeps the per-pixel response formulation and deepens the network. The CCDN paper did not retrain MATE: it quotes the published MATE figures (CCDN §4), so the two methods were trained on different data. The quoted figures are those of the variant trained on distorted and noisy images.

| | MATE (2016) | CCDN (2023) |
|---|---|---|
| Convolutional layers | 3 | 6 |
| First kernel | $13 \times 13$ | $9 \times 9$ |
| Pooling | none | two $2 \times 2$ max-pools, stride 1 |
| Parameters | 2,929 | 16,301 ($\sim 5.6\times$) |
| Loss | class-balanced one-sided squared | class-balanced cross-entropy + $L_2$ |
| Training images | 85 captured, plus altered copies | 8,000 including altered copies, plus 900 for validation |
| Threshold | fixed 0.5 | $0.5 \times$ image maximum |
| Other post-processing | non-maximum suppression | non-maximum suppression, $k$-means++ cluster pruning |
| uEye error / missed / double / FP | 1.009 px / 3.065 % / 0.809 % / 492 | 0.812 px / 1.169 % / 0 % / 93 |
| GoPro error / missed / double / FP | 0.835 px / 4.556 % / 4.556 % / 389 | 0.576 px / 0.907 % / 0 % / 0 |

Choose CCDN by default. It has lower error, fewer missed corners and fewer false positives than MATE on both sets, and its [training code](https://github.com/benchen4395/CCDN_code) is public. Two cases favour MATE:

- **Parameter budget.** The network has $5.6\times$ fewer weights, and its read-out has no clustering step.
- **Few false positives on low-distortion images.** MATE$^*$ gives 12 false positives on uEye, against 93 for CCDN, but misses 3.497 % of corners against 1.169 %.

## When to choose MATE over CCS

[CCS](/atlas/ccs-camera-calibration) is a calibration pipeline, not only a detector: a CNN corrects distortion, a UNet predicts corner heatmaps that are refined to sub-pixel positions, and RANSAC over views stabilises the calibration. Neither paper evaluates the other; CCS cites MATE among detectors that are robust to noise but limited to pixel-level accuracy (CCS §II).

| | MATE (2016) | CCS (2022) |
|---|---|---|
| Scope | Corner detector | Distortion correction, detection and calibration |
| Detection output | Per-pixel response map; integer-pixel candidates | UNet Gaussian heatmap; sub-pixel coordinates from a Gaussian surface fit |
| Lens distortion | Distorted training images | CNN-regressed radial correction before detection |
| Outlier handling | Non-maximum suppression and threshold | Rejection by fitted $\sigma$, then RANSAC over views |
| Parameter estimation | Not included | Zhang calibration |
| Implementation | No public implementation | Official PyTorch release (MIT) with detection weights |

Choose MATE when only a small corner detector is needed and the calling system already provides refinement, board assembly and calibration. Choose CCS when the goal is camera parameters with sub-pixel corners and the correction network can be trained for the camera's distortion.

# References

1. S. Donné, J. De Vylder, B. Goossens, W. Philips. *MATE: Machine Learning for Adaptive Calibration Template Detection.* Sensors 16(11):1858, 2016. [doi:10.3390/s16111858](https://doi.org/10.3390/s16111858)
2. B. Chen, C. Xiong, Q. Zhang. *CCDN: Checkerboard Corner Detection Network for Robust Camera Calibration.* arXiv 2302.05097, 2023. [arXiv](https://arxiv.org/pdf/2302.05097)
3. S. Placht, P. Fürsattel, E. Mengue, H. Hofmann, C. Schaller, M. Balda, E. Angelopoulou. *ROCHADE: Robust Checkerboard Advanced Detection for Camera Calibration.* ECCV 2014, 766–779.
4. S. Bennett, J. Lasenby. *ChESS — Quick and Robust Detection of Chess-board Features.* Computer Vision and Image Understanding 118:197–210, 2014. [arXiv](https://arxiv.org/pdf/1301.5491v1)
5. M. Rufli, D. Scaramuzza, R. Siegwart. *Automatic Detection of Checkerboards on Blurred and Distorted Images.* IROS 2008, 3121–3126.
6. Y. Zhang, X. Zhao, D. Qian. *Learning-Based Distortion Correction and Feature Detection for High Precision and Robust Camera Calibration.* IEEE Robotics and Automation Letters 7(4):10470–10477, 2022. [arXiv](https://arxiv.org/pdf/2202.00158)
