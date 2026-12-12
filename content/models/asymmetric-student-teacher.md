---
title: "Asymmetric Student-Teacher (AST)"
date: 2026-12-12
summary: "Image-level industrial anomaly detection from defect-free images only, scoring each position by the distance between a conventional CNN student and a bijective normalizing-flow teacher whose outputs it regresses, on RGB and/or depth input."
tags: ["deep-learning", "dense-prediction", "probabilistic"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
prerequisites:
  - visual-anomaly-detection
  - convolutional-neural-network
relations:
  - type: compared_with
    target: patchcore
    confidence: high
    caution: "Peer choice. PatchCore leads on MVTec AD objects and pixel-level AUROC; AST leads on MVTec 3D-AD image-level detection."
sources:
  primary: rudolph2023-ast
  references:
    - bergmann2020-uninformed-students
    - roth2022-patchcore
    - bergmann2019-mvtec-ad
  notes: |
    Equations 1-5 (coupling block, change of variables, teacher NLL, student
    loss, masked loss), Tables 2-7 and Section 4.2 hyperparameters are from the
    paper as recorded in the research note.

    Latency evidence is limited to Table 6 (student depth sweep on an RTX
    1080 Ti); the paper reports no single end-to-end throughput figure and
    makes no comparison to EfficientAD.

    The official repository (marco-rudolph/ast) ships no LICENSE file, so its
    licence is recorded as unlicensed (verified: no LICENSE in the repository
    root listing, GitHub API reports no licence).
implementations:
  - role: official
    repo: https://github.com/marco-rudolph/ast
    commit: 8c243ad9adac68e874f87edc6618aa5ea2827228
    framework: pytorch
    license: unlicensed
---
# Motivation

Detect anomalies in industrial images, and secondarily localize them, from defect-free training images only. Input: an RGB image resized to $768\times768$, optionally paired with a per-pixel depth channel from an aligned 3D scan. Output: an image-level anomaly score and a per-pixel score map at feature-map resolution ($24\times24$). The defining property is architectural asymmetry within the student-teacher pair: the teacher is a bijective normalizing flow trained by maximum likelihood, the student is a conventional non-bijective residual CNN trained to regress the teacher's output, and the anomaly score is their per-pixel L2 distance. A student with the same architecture as the teacher generalizes to out-of-distribution inputs and reproduces the teacher's output there; the bijective teacher is forced to diverge on such inputs and the student is structurally unable to follow (Abstract, §1).

# Architecture

**Family & shape.** Two-stage feature-map model on frozen ImageNet-pretrained EfficientNet-B5 features (layer 36), giving $24\times24\times304$ maps for a $768\times768$ input (§4.2.1). Depth, when used, is concatenated as extra channels after pixel-unshuffling with factor $d=8$ and conditioned by a 32-channel sinusoidal positional encoding $c$ (§3, §4.2.3). The teacher $f_t$ is a conditional Real-NVP flow of 4 coupling blocks; the student $f_s$ is a fully convolutional residual network with 4 residual blocks between a first convolution that raises the feature dimension to the hidden width and a last convolution that lowers it back, so the output matches the teacher's output shape (§4.2.3, §4.2.4). Training is two-phase: teacher first, then student with the teacher fixed (§3).

**Blocks.** Each coupling block splits the channels, after a random permutation that stays fixed, into $x_1, x_2$ and applies affine transforms conditioned on $c$ (Eq. 1). Each $(s_i, t_i)$ pair is one shallow convolutional subnetwork with a single hidden layer and ReLU (§4.2.3). Training stabilizers are alpha-clamping of the scale coefficients and the gamma-trick (§3.1). Student residual blocks are two sequences of $3\times3$ conv, batch normalization and leaky-ReLU with slope 0.2 (§3.2, §4.2.4).

:::definition[Coupling block]
Affine coupling with static positional condition $c$; $\odot$ is the element-wise product and $[\cdot,\cdot]$ concatenation. Dimensionality is preserved and the map is invertible by construction.

$$
\begin{aligned}
y_2 &= x_2 \odot e^{s_1([x_1,c])} + t_1([x_1,c]) \\
y_1 &= x_1 \odot e^{s_2([x_2,c])} + t_2([x_2,c])
\end{aligned}
$$
:::

:::definition[Teacher loss]
Per-pixel negative log-likelihood from the change-of-variables formula $p_X(x)=p_Z(z)\,\lvert\det(\partial z/\partial x)\rvert$ with $p_Z=\mathcal{N}(0,I)$, averaged over (foreground) pixels $(i,j)$.

$$
L^t_{ij} = -\log p_X(x_{ij}) = \tfrac{1}{2}\lVert z_{ij}\rVert_2^2 - \log\left\lvert\det\frac{\partial z_{ij}}{\partial x_{ij}}\right\rvert
$$
:::

:::definition[Student loss and anomaly score]
Squared L2 distance between student and teacher outputs at each pixel; the same quantity is the test-time anomaly score. The image-level score is the maximum over pixels when a foreground mask is available and the mean otherwise (RGB-only).

$$
L^s_{ij} = \lVert f_s(x)_{ij} - f_t(x)_{ij}\rVert_2^2
$$
:::

When a 3D foreground mask $M$ is available, both losses are zeroed on background pixels, $L^{\text{masked}}_{ij} = L_{ij}$ if $f_\downarrow(M)_{ij}>0$ and $0$ otherwise (Eq. 5).

The coupling step and the distance score:

```python
import torch


def coupling_forward(x, c, subnet1, subnet2):
    """One affine coupling block (Eq. 1). x: [B, C, H, W] after a fixed
    channel permutation; c: [B, 32, H, W] positional encoding.
    subnetK maps [B, C/2+32, H, W] -> [B, C, H, W] (scale, shift halves)."""
    x1, x2 = x.chunk(2, dim=1)
    s1, t1 = subnet1(torch.cat([x1, c], 1)).chunk(2, dim=1)
    y2 = x2 * torch.exp(s1) + t1
    s2, t2 = subnet2(torch.cat([x2, c], 1)).chunk(2, dim=1)
    y1 = x1 * torch.exp(s2) + t2
    return torch.cat([y1, y2], dim=1)


def anomaly_map(student_out, teacher_out):
    """Per-pixel squared L2 distance (Eq. 4), summed over channels."""
    return ((student_out - teacher_out) ** 2).sum(dim=1)  # [B, H, W]
```

**Training.** Teacher: Adam ($\beta_1=0.9$, $\beta_2=0.999$), learning rate $2\cdot10^{-4}$, weight decay $10^{-5}$, 240 epochs on MVTec AD and 72 on MVTec 3D-AD; student epochs and optimizer are inherited from the teacher (§4.2.3, §4.2.4). Hyperparameters differ by dataset: clamping $\alpha=3$ (MVTec AD) and $1.9$ (MVTec 3D-AD), hidden width 1024 and 64 respectively for the teacher, 1024 for the student (§4.2.3, §4.2.4). For 3D input the foreground mask comes from a background plane fitted through the four depth-image corner pixels with a 7 mm threshold (§4.2.2). Headline results: image-level AUROC 99.2 % on MVTec AD (Table 2) and 83.3 % (3D), 88.0 % (RGB), 93.7 % (3D+RGB) on MVTec 3D-AD (Table 3). Foreground masking is load-bearing on 3D-only input: AST reaches 67.2 % without the mask and 83.3 % with it (Table 7).

**Complexity.** Table 6 (MVTec 3D-AD, 3D+RGB, NVIDIA RTX 1080 Ti) reports student depth against cost. The default 4 residual blocks give 93.7 % AUROC, 82.6 M parameters and 10.4 ms inference; 1 block gives 92.8 %, 26.0 M and 3.4 ms; 12 blocks give 93.8 %, 233.6 M and 29.4 ms. The teacher alone gives 90.9 %, 3.8 M and 4.5 ms. No end-to-end throughput figure is reported.

# Implementations

Official PyTorch release by the paper's authors.

# Assessment

**Novelty.**

- Enforces student-teacher asymmetry architecturally, with a bijective normalizing-flow teacher and a non-bijective CNN student, in contrast to the identical conventional networks used by Uninformed Students (Bergmann et al. 2020) and STFPM (§2.1).
- Scores with the student-teacher distance rather than the flow's own likelihood; the paper argues the student compensates for teacher misestimation in both directions, and the teacher-only likelihood scores 90.9 % against 93.7 % for AST on 3D+RGB (Table 5).
- Handles RGB, depth, or both in one pipeline through channel concatenation, a foreground mask and a positional-encoding condition (§3, §4.2.2).

**Strengths.**

- 99.2 % mean image-level AUROC on MVTec AD against 93.2 % for Uninformed Students (Table 2); the paper reports a 6 % gain over that method and 3.6 % over STFPM (§4.4.1).
- Leads on MVTec 3D-AD image-level detection: 93.7 % on 3D+RGB against 86.5 % for PatchCore+FPFH, and 88.0 % on RGB against 77.0 % for PatchCore (Table 3). The PatchCore figures on MVTec 3D-AD are taken by the paper from Horwitz & Hoshen (2022), not from the PatchCore paper.
- Asymmetry is necessary rather than incidental: a symmetric NF student scores 81.8 / 76.0 / 88.9 % (3D / RGB / 3D+RGB) against 83.3 / 88.0 / 93.7 % for AST (Table 5).
- Student depth saturates at about 4 blocks, so cost scales predictably against accuracy (Table 6).

**Limitations.**

- Localization is secondary: pixel-level AUROC is 95.0 % on MVTec AD against 98.4 % for PatchCore, and 97.6 % on MVTec 3D-AD against 99.2 % for PatchCore+FPFH (Table 4). The score map has $24\times24$ resolution.
- PatchCore is ahead on the MVTec AD object average, 99.2 % against 99.1 % (Table 2).
- Per-category variance is large and modality-dependent: RGB-only Potato scores 61.3 % and 3D-only Cable Gland 57.6 % (Table 3). The 3D pipeline assumes a static or planar background and uses absolute physical constants (7 mm threshold, depth fill iterations) whose sensitivity to other sensors is not studied (§3, §4.2.2).
- Clamping value and teacher width are tuned per dataset with no stated selection rule (§4.2.3).
- The official repository carries no LICENSE file, so the code is under default copyright and grants no reuse rights.

# References

1. Rudolph, M., Wehrbein, T., Rosenhahn, B., & Wandt, B. *Asymmetric Student-Teacher Networks for Industrial Anomaly Detection.* WACV, 2023. [arxiv](https://arxiv.org/abs/2210.07829)
2. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *Uninformed Students: Student-Teacher Anomaly Detection With Discriminative Latent Embeddings.* CVPR, 2020. [arxiv](https://arxiv.org/abs/1911.02357)
3. Roth, K., Pemula, L., Zepeda, J., Schölkopf, B., Brox, T., & Gehler, P. *Towards Total Recall in Industrial Anomaly Detection.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2106.08265)
4. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *MVTec AD — A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [cvf](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
