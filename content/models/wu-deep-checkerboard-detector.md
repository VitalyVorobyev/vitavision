---
title: "Wu-Wan Deep Checkerboard Corner Detector"
date: 2026-12-13
summary: "Small CNN that scores every 15×15 grayscale patch for the confidence that its centre is a checkerboard corner, trained entirely on synthetic images rendered with exact sub-pixel corner ground truth, and converted to detections by a 7×7 non-maximum suppression."
tags: ["deep-learning", "chessboard"]
domain: calibration
tasks: [corner-detection, chessboard-detection]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
noPublicImpl: true
prerequisites: [chessboard-x-corner-detection, convolutional-neural-network]
failureModes: []
relations:
  - type: compared_with
    target: ccdn-checkerboard-detector
    confidence: medium
    caution: "Wu-Wan's only head-to-head reports CCDN at CDR 0 on real data, unexplained; CCDN's own paper reports 0.9% missed corners on the same GoPro set."
  - type: compared_with
    target: mate-checkerboard-detector
    confidence: low
    caution: "Cited as prior work only; the paper reports no head-to-head result against MATE."
sources:
  primary: wu2021-highly
  references:
    - chen2023-ccdn
    - donne2016-mate
    - zhang2000-flexible
  notes: |
    Imaging model: Eq. (1)-(5) — corner c' = Ph(Rt(c)), c = [m, n, z0],
    z0 = 6; pixel-centre Eq. (2); Gaussian-weighted resampling Eq. (3)-(4)
    with sigma = w_p / 6; full pipeline Eq. (5). Network: 64-channel 3x3
    conv, 64-channel 3x3 residual block, FC(255), FC(1), sigmoid, leaky ReLU
    slope 0.1; 15x15 patch; (H-7) x (W-7) confidence map; 7x7 NMS at 0.2.
    Training: 2000 images (1800/100/100), N = 360, batch 16, Adam, L2 loss,
    cosine annealing 1e-3 to 1e-6. Metrics: CDR and MELE defined on a 3x3
    neighbourhood. Benchmarks: Table 1 (MELE 0.024/0.029/0.039/0.057 px at
    sigma_n 0/2/4/8), Tables 2-4 (synthetic comparisons), Table 6 (MERE) and
    Table 7 (CDR) on real datasets.
---

# Motivation

Detect checkerboard inner corners from a single grayscale image of arbitrary size by classifying every 15×15 patch as corner or not, with the classifier trained only on synthetic images whose corner positions are known exactly. Input: grayscale image. Output: a confidence map over patch centres, reduced by non-maximum suppression to a binary detection image of integer-pixel corner positions. The distinguishing choice is the training data: a geometric and radiometric imaging simulation replaces manually labelled real images, which the paper holds responsible for labelling error in earlier learned detectors (MATE, CCDN and Raza et al.), of which only CCDN is evaluated.

# Architecture

**Family & shape.** Patch-classification CNN applied with stride 1. Input: a $15 \times 15$ grayscale patch. Output: a scalar confidence that the patch centre is a checkerboard corner. Over an $H \times W$ image the sliding window yields a confidence map of size $(H-7) \times (W-7)$.

**Blocks.** One $3 \times 3$ convolution with 64 channels, one $3 \times 3$ residual block with 64 channels, two linear layers with 255 and 1 nodes, and a sigmoid. Fig. 3 of the paper also shows batch normalisation after each convolution. Activations are leaky ReLU with slope $0.1$. Inference applies $7 \times 7$ non-maximum suppression to the confidence map and sets every surviving pixel above $0.2$ to $1.0$. The paper reports no ablation of either constant.

:::definition[Synthetic imaging model]
An ideal analog checkerboard with corners $c = [m, n, z_0]$, $m, n \in \mathbb{Z}$, $z_0 = 6$, is moved by a rigid transform $\mathrm{Rt}(\cdot)$ and projected by the pinhole operator $\mathrm{Ph}(\mathbf{p}) = [x/z,\, y/z,\, 1]$. The exact image corner is $c' = \mathrm{Ph}(\mathrm{Rt}(c))$ (Eq. 1). Pixels are formed by Gaussian-weighted resampling of the analog image with $\sigma = w_p / 6$, $w_p = 1/N$ (Eq. 3–4). Blur and noise follow.

$$
I_2 = \mathrm{Ph}(\mathrm{Rt}(I_0)), \qquad I = \mathrm{Blur}\bigl(G_i(I_2)\bigr) + \mathrm{Noise}
$$

Black intensities are drawn from $[0, 0.3]$ and white from $[0.7, 1]$. Blur is a $5 \times 5$ Gaussian with $\sigma_b \in [0, 1.6]$; noise is Gaussian with $\sigma_n \in [0, 8]$ (Eq. 5).
:::

**Training.** Dataset: 2,000 synthetic images at $N = 360$ (about 160 corners each), split 1,800 / 100 / 100 into train, validation and test. Training patches are drawn in four classes of 25% each: centre on a corner, centre adjacent to a corner, centre on a border line, centre in a smooth region. Objective: $L_2$ loss. Optimiser: Adam, batch size 16, cosine-annealing learning rate from $10^{-3}$ to $10^{-6}$ with warm-restart period $10^6$ batches, $4 \times 10^6$ batches in total. Headline result: mean Euclidean location error (MELE) 0.024 px at $\sigma_n = 0$ rising to 0.057 px at $\sigma_n = 8$ on the 100-image synthetic test set (16,511 corners), with corner detection rate (CDR) 1.0 at every noise level (Tables 1–4). On the real datasets, mean reprojection error (MERE) is 0.4028 px on Mono (1072×712) and 0.3713 px on GoPro resampled to $400 \times 300$, with CDR 1.0 on all real datasets (Tables 6–7).

**Complexity.** Parameter count, FLOPs and inference memory are not reported by the paper. The patch size is fixed at 15×15, chosen for low computational cost.

# Implementations

No implementation is cited. The paper links no code, and no public repository for it was found.

## Limitations

- No public implementation of the paper was found by repository search, and the paper states no code location, so no licence or pinned commit can be recorded.

# Assessment

**Novelty.**

- Replaces manually labelled real images, used for training by MATE and CCDN, with a rendered pipeline that yields exact sub-pixel corner positions for every training image.
- Uses a single 15×15 patch classifier with a residual block, slid with stride 1, where CCDN is a six-layer fully convolutional network that outputs a full-size per-pixel corner-score map.
- Supplies exact synthetic ground truth so detectors can be compared by location error, using MELE (after CCDN) and CDR (after Ha et al.); real data has no ground truth, so only MERE and CDR are available there.

**Strengths.**

- MELE 0.024 px at $\sigma_n = 0$ on the synthetic test set, against 0.044 px for the Matlab calibration toolbox, with competitor outputs rounded to integer pixels for the comparison (Tables 1–2).
- CDR 1.0 with zero false positives and zero failed detections at $\sigma_n = 8$, where the Ha et al. detector falls to CDR 0.7798 with 22 failed detections (Table 4).
- CDR 1.0 on the Mono and three GoPro datasets, whose resolutions run from 1200×900 down to 400×300 (Tables 6–7).

**Limitations.**

- The synthetic test set comes from the same generator as the training set, so the synthetic results are in-distribution for this method only.
- Real data has no ground truth: only MERE and CDR are reported there, and MELE is synthetic-only.
- CCDN scores CDR 0 and MERE infinite on every real dataset in the comparison; the paper gives no explanation for this result (Tables 6–7). CCDN's own paper reports 0.907% missed corners on the same GoPro dataset at half resolution, whereas Wu and Wan test at 1200×900 and below; neither paper reconciles the two results. Its only related remark, that deep detectors trained on real images introduce labelling error, is general and is not tied to this outcome.
- Output is integer-pixel; the paper contains no sub-pixel refinement stage, and competitor sub-pixel outputs are rounded before comparison.
- The image model is a pinhole projection without lens distortion, and corners within 7 pixels of the border are excluded from evaluation.
- MATE is cited but not evaluated in any experiment, so no head-to-head result against MATE exists.

# References

1. H. Wu, Y. Wan. *A highly accurate and robust deep checkerboard corner detector.* Electronics Letters, 2021. [DOI](https://doi.org/10.1049/ell2.12056)
2. B. Chen, C. Xiong, Q. Zhang. *CCDN: Checkerboard Corner Detection Network for Robust Camera Calibration.* arXiv 2302.05097, 2023; first published in Intelligent Robotics and Applications (ICIRA 2018), pp. 324–334, the version Wu and Wan evaluate. [arXiv](https://arxiv.org/pdf/2302.05097)
3. S. Donné, J. De Vylder, B. Goossens, W. Philips. *MATE: Machine Learning for Adaptive Calibration Template Detection.* Sensors 16(11):1858, 2016. [MDPI](https://www.mdpi.com/1424-8220/16/11/1858)
4. Z. Zhang. *A flexible new technique for camera calibration.* IEEE Trans. PAMI 22(11):1330–1334, 2000.
