---
title: "LoFTR"
date: 2026-05-10
summary: "Detector-free dense feature matcher: shared CNN backbone produces coarse and fine feature maps, a Linear Transformer with interleaved self- and cross-attention establishes confidence-thresholded mutual nearest-neighbour correspondences, and a fine module refines each match to sub-pixel accuracy."
tags: ["deep-learning", "dense-prediction"]
domain: features
tasks: [local-feature-matching]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: hybrid
prerequisites: [feature-matching, attention-mechanism]
failureModes: []
relations:
  - type: compared_with
    target: xfeat
    confidence: medium
    caution: "XFeat is a lightweight local-feature extractor (CPU-fast); LoFTR is a heavier detector-free matcher, more accurate on hard pairs."
  - type: compared_with
    target: lightglue
    confidence: high
    caution: "Different paradigm: LoFTR is detector-free dense; LightGlue is detector-based sparse with adaptive depth. LoFTR wins in textureless regions; LightGlue on speed (~8× faster, Lindenberger Fig. 1)."
  - type: compared_with
    target: roma
    confidence: medium
    caution: "LoFTR returns matches selected on a coarse grid and refined; RoMa returns a warp and a certainty for every pixel. Run times were not measured together."
sources:
  primary: sun2021-loftr
  references:
    - sarlin2020-superglue
    - detone2018-superpoint
    - potje2024-xfeat
    - lindenberger2023-lightglue
    - edstedt2024-roma
    - he2016-resnet
    - katharopoulos2020-linear-attention
  notes: |
    §3 four sub-modules: (1) FPN-ResNet backbone → coarse maps at 1/8,
    fine maps at 1/2; (2) Local Feature Transformer with $N_c$ interleaved
    self/cross attention layers, ELU+1 Linear Transformer kernel
    $\phi(x) = \text{elu}(x) + 1$ for $O(N)$ complexity; (3) coarse
    matching via dual-softmax (LoFTR-DS) or Sinkhorn (LoFTR-OT, 3 iters)
    + MNN + confidence threshold; (4) fine refinement: $w \times w$
    correlation window → sub-pixel expectation. §3.3 score matrix
    $\mathcal{S}(i,j) = (1/\tau) \langle \tilde{F}^A_{tr}(i),
    \tilde{F}^B_{tr}(j) \rangle$. §4.1 HPatches homography SOTA AUC@3px
    /5px/10px. §4.2 MegaDepth (Table 3) pose AUC@10° improves SuperGlue by 13%, DRC-Net
    by 61%. §3.6 runtime 116 ms (DS) / 130 ms (OT) per 640×480 pair on
    RTX 2080Ti. §3.6 training: 64 GTX 1080Ti GPUs, 24 h (ScanNet); ScanNet
    640×480, MegaDepth 840 long-side training / 1200 long-side eval.
implementations:
  - role: official
    repo: https://github.com/zju3dv/LoFTR
    commit: df7ca80f917334b94cfbe32cc2901e09a80e70a8
    framework: pytorch
    license: Apache-2.0
    weights_url: https://drive.google.com/drive/folders/1DOcOPZb3-5cWxLqn256AhwUVjBPifhuf?usp=sharing
    weights_license: "not stated separately (repository: Apache-2.0)"
---

# Motivation

Produce dense, sub-pixel 2D-to-2D correspondences between an image pair without any keypoint detector. Input: a pair of images $(I^A, I^B)$. Output: a set of matched positions $\mathcal{M}_f = \{(\hat{i}, \hat{j}')\}$, where only the image-$B$ position $\hat{j}'$ is refined to sub-pixel accuracy (the image-$A$ position stays on the $1/2$-resolution fine grid), consumed by pose estimators, SfM pipelines, or visual localisation engines. The defining property is a **coarse-to-fine, detector-free** design: both images are encoded by a shared CNN backbone; the resulting coarse feature maps are processed by a stack of interleaved self- and cross-attention layers using the Linear Transformer approximation, which gives every position a global receptive field and context-aware representation; a differentiable matching layer then selects confident mutual nearest-neighbour pairs; and a fine-level module refines each selected match to sub-pixel accuracy on image $B$. The global attention mechanism allows the model to establish correspondences in low-texture and homogeneous regions where repeatability-based keypoint detectors fail to find interest points.

# Architecture

**Family & shape.** CNN (FPN) feature extractor followed by Transformer encoder layers with self- and cross-attention. Input: image pair $(I^A, I^B)$. Stage 1 extracts coarse feature maps $\tilde{F}^A$, $\tilde{F}^B$ at $1/8$ resolution and fine feature maps $\hat{F}^A$, $\hat{F}^B$ at $1/2$ resolution via a shared CNN backbone (ResNet-like with FPN structure). Stages 2–4 operate on the flattened coarse maps, culminating in the final correspondence set $\mathcal{M}_f$.

**Blocks.** Four sub-modules executed in sequence:

1. **Local feature CNN.** A shared ResNet-like backbone with FPN structure extracts two feature-map pairs per image: coarse maps at $1/8$ resolution ($\tilde{F}^A$, $\tilde{F}^B$) and fine maps at $1/2$ resolution ($\hat{F}^A$, $\hat{F}^B$). 2D sinusoidal positional encoding (DETR-style) is added once to the coarse maps at backbone output.

2. **Coarse-level Local Feature Transformer (LoFTR module).** The coarse maps are flattened to 1D sequences and processed by $N_c$ interleaved self-attention and cross-attention layers. To reduce complexity from $O(N^2)$ to $O(N)$, each attention operation uses the linear-attention kernel $\phi(\cdot) = \mathrm{elu}(\cdot) + 1$ introduced by Katharopoulos et al. (the derivation is on [attention-mechanism](/atlas/attention-mechanism)):

:::definition[Linear attention]
The ELU+1 kernel substitutes vanilla softmax attention with a non-negative kernel that admits the associativity trick, reducing per-sequence complexity from $O(N^2)$ to $O(N)$ when the feature dimension $D \ll N$.

$$
\mathrm{Attention}(Q, K, V)_i = \frac{\phi(Q_i)^\top\bigl(\phi(K)^\top V\bigr)}{\phi(Q_i)^\top \sum_j \phi(K_j)},
$$

where the key–value product $\phi(K)^\top V \in \mathbb{R}^{D \times D}$ is computed once and shared across all queries. The denominator is the per-query normaliser of Katharopoulos et al. (eq. 5); LoFTR's Fig. 3(c) omits the scale factor for simplicity.
:::

   Self-attention layers aggregate context within one image; cross-attention layers aggregate context across the image pair. Outputs are context- and position-dependent representations $\tilde{F}^A_{tr}$, $\tilde{F}^B_{tr}$.

3. **Coarse matching module.** A score matrix is formed as:

$$
\mathcal{S}(i, j) = \frac{1}{\tau} \cdot \langle \tilde{F}^A_{tr}(i),\, \tilde{F}^B_{tr}(j) \rangle,
$$

where $\tau$ is a temperature parameter. Two matching variants are offered: (a) **dual-softmax** (LoFTR-DS) — applies row-wise and column-wise softmax and multiplies pointwise to form the confidence matrix $\mathcal{P}_c$; (b) **optimal transport** (LoFTR-OT) — applies the Sinkhorn algorithm with 3 iterations. Coarse matches $\mathcal{M}_c$ are selected by a confidence threshold combined with a mutual-nearest-neighbour (MNN) criterion.

   A simplified single-head linear attention (normaliser and feed-forward sublayer omitted; the paper's encoder layer, Fig. 3(a), is multi-head attention, Cat&Linear&Norm, concatenation with the input, and Feed-Forward&Norm):

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

class LinearAttention(nn.Module):
    """Self- or cross-attention layer with ELU+1 Linear Transformer kernel."""
    def __init__(self, dim: int):
        super().__init__()
        self.to_qkv = nn.Linear(dim, 3 * dim, bias=False)
        self.to_out = nn.Linear(dim, dim)

    def forward(self, x: torch.Tensor, source: torch.Tensor) -> torch.Tensor:
        # x: (B, N, D)  source: (B, M, D) — same as x for self-attention
        q, _, _ = self.to_qkv(x).chunk(3, dim=-1)
        _, k, v = self.to_qkv(source).chunk(3, dim=-1)
        phi = lambda t: F.elu(t) + 1.0          # ELU+1 kernel
        q, k = phi(q), phi(k)
        # O(N) associativity: compute KV once, then Q·(KV)
        kv = torch.einsum("bmd,bme->bde", k, v)  # (B, D, D)
        out = torch.einsum("bnd,bde->bne", q, kv) # (B, N, D)
        return x + self.to_out(out)              # residual
```

4. **Fine-level refinement.** For each coarse match $(\tilde{i}, \tilde{j}) \in \mathcal{M}_c$, a $w \times w$ window is cropped from the fine feature maps $\hat{F}^A$, $\hat{F}^B$. A smaller LoFTR module ($N_f = 1$) transforms both windows; the centre feature of the $A$ window is correlated with every feature of the $B$ window to give a $w \times w$ heatmap ($w = 5$), whose expectation gives the refined position $\hat{j}'$ on image $B$, yielding $\mathcal{M}_f$. Refinement only corrects within this window around the coarse match; a wrong coarse match stays wrong (§3.5, §3.6).

**Training.** The indoor model is trained on ScanNet; the outdoor model on MegaDepth — the same protocol as SuperGlue. Ground-truth coarse matches $\mathcal{M}_c^{gt}$ are derived from camera poses and depth maps: mutual nearest neighbours of the $1/8$-resolution grids projected through known depth. The coarse loss is negative log-likelihood on $\mathcal{P}_c$ over $\mathcal{M}_c^{gt}$ (NLL for dual-softmax; same formulation as SuperGlue for OT). The fine loss is an $\ell_2$ loss on the refined position $\hat{j}'$, weighted by the inverse total variance $1/\sigma^2(\hat{i})$ of the heatmap so uncertain predictions contribute less. Training runs end-to-end from random initialisation on 64 GTX 1080Ti GPUs, converging in 24 hours on ScanNet. Images are resized to 840 long-side for training on MegaDepth and to $640 \times 480$ for ScanNet; MegaDepth evaluation uses 1200 long-side. Headline results: on MegaDepth outdoor relative pose estimation (Table 3), LoFTR improves AUC@10° by 13% over SuperGlue and by 61% over DRC-Net. On HPatches homography estimation, LoFTR-DS achieves state-of-the-art AUC across the @3 px, @5 px, and @10 px corner-error thresholds.

**Complexity.** Runtime: 116 ms per 640×480 image pair for LoFTR-DS, 130 ms for LoFTR-OT (3 Sinkhorn iterations), measured on RTX 2080Ti. The LoFTR module operates on sequences of length $N = (H/8)(W/8)$; at 640×480, $N = 4800$, and the $O(N)$ linear attention avoids the $O(N^2)$ cost of full softmax attention. The paper does not report a parameter count.

# Implementations

Official PyTorch release under Apache-2.0; the README links the pretrained weights without stating a separate license for them. Indoor and outdoor weights are distributed separately.

# Assessment

**Novelty.**

- Replaces the conventional detect-describe-match pipeline (SIFT/ORB/SuperPoint → matcher) with an end-to-end dense matching architecture that requires no keypoint detector at any stage.
- Cross-attention in the LoFTR module provides every position a global receptive field, enabling matches to be established in textureless regions where CNN-based detectors find no repeatable interest points — a persistent blind spot of classical and learned detector-based methods since SIFT.
- Coarse-to-fine refinement combines Transformer-style global reasoning at $1/8$ resolution with sub-pixel correlation-based refinement at $1/2$ resolution, independently from any detector's localisation quality.

**Strengths.**

- On MegaDepth outdoor relative pose estimation, LoFTR improves AUC@10° by 13% over SuperGlue and by 61% over DRC-Net (§4.2, Table 3). On HPatches homography estimation, LoFTR-DS achieves state-of-the-art AUC at @3 px, @5 px, and @10 px corner-error thresholds (§4.1).
- Strong in precisely the scenarios where detector-based methods fail: low-texture surfaces, wide-baseline indoor scenes (ScanNet), and outdoor landmark scenes with illumination variation (MegaDepth).
- Apache-2.0 repository license. The LoFTR-OT variant additionally needs SuperGlue's optimal-transport code, which the repository omits because of its strict license.

**Limitations.**

- Coarse matching forms a full $N_A \times N_B$ score matrix ($N = HW/64$), so memory grows quadratically with image area even though the linear-attention layers are $O(N)$. At 640×480 the coarse sequence length is 4800.
- Slower per pair than sparse SuperPoint+SuperGlue at modest keypoint counts: 116 ms (LoFTR-DS) or 130 ms (LoFTR-OT) per 640×480 pair on RTX 2080Ti, whereas SuperGlue at 512 keypoints runs at approximately 69 ms on GTX 1080. The newer SuperPoint+[LightGlue](/atlas/lightglue) widens this gap further — Lindenberger et al. Fig. 1 reports accuracy approaching LoFTR at about 8× the speed in typical outdoor conditions.
- Two separate model weights exist for indoor (ScanNet) and outdoor (MegaDepth) scenes; inference-time domain mismatch between trained weights and scene type degrades performance.

## When to choose LoFTR over RoMa

[RoMa](/atlas/roma) (Edstedt 2024) is a dense matcher. It returns a warp and a certainty for every pixel, and a sparse set is sampled from them for pose estimation. LoFTR selects its matches itself: mutual nearest neighbours on the coarse grid above a confidence threshold, each refined in image $B$.

| | LoFTR (2021) | RoMa (2024) |
|---|---|---|
| Output | selected list of matches | warp and certainty for every pixel |
| Feature encoders | one shared CNN with FPN, for coarse and fine maps | frozen DINOv2 ViT-L/14 for coarse, VGG19 for fine |
| MegaDepth-1500 pose AUC at 5° / 10° / 20° | 52.8 / 69.2 / 81.2 | 62.6 / 76.7 / 86.3 |
| ScanNet-1500 pose AUC at 5° / 10° / 20° | 22.1 / 40.8 / 57.6 | 31.8 / 53.4 / 70.9 |
| IMC2022 mAA@10 | 78.3 | 88.0 |
| WxBS mAA at 10 px | 55.4 | 80.1 |

The four benchmark rows are all reported in the RoMa paper (Tables 3 to 6). Its two LoFTR pose rows equal the LoFTR-DS results of the LoFTR paper (Tables 2 and 3). The RoMa paper does not say how the LoFTR values on IMC2022 and WxBS were obtained, and gives no test image sizes for these tables. The LoFTR indoor model is trained on ScanNet. For RoMa, the paper names the ScanNet training set, and the first author states in [issue 114](https://github.com/Parskatt/RoMa/issues/114) of the repository that the ScanNet-1500 results come from a model trained on MegaDepth and ScanNet. Neither paper measures the two run times together, so speed is not ranked here.

Choose LoFTR when (1) a thresholded match list is wanted directly from the network, without a sampling step; (2) one CNN encoder is preferred to a frozen foundation model plus a second network. Choose RoMa when (1) pose accuracy on the benchmarks above decides; (2) a position and a certainty are needed at every pixel.

# References

1. J. Sun, Z. Shen, Y. Wang, H. Bao, X. Zhou. *LoFTR: Detector-Free Local Feature Matching with Transformers.* CVPR, 2021. [arXiv 2104.00680](https://arxiv.org/pdf/2104.00680)
2. P. Sarlin, D. DeTone, T. Malisiewicz, A. Rabinovich. *SuperGlue: Learning Feature Matching with Graph Neural Networks.* CVPR, 2020. [arXiv 1911.11763](https://arxiv.org/pdf/1911.11763)
3. D. DeTone, T. Malisiewicz, A. Rabinovich. *SuperPoint: Self-Supervised Interest Point Detection and Description.* CVPR Workshops, 2018. [arXiv 1712.07629](https://arxiv.org/abs/1712.07629)
4. G. Potje, F. Cadar, A. Araujo, R. Martins, E. R. Nascimento. *XFeat: Accelerated Features for Lightweight Image Matching.* CVPR, 2024. [arXiv 2404.19174](https://arxiv.org/pdf/2404.19174)
5. P. Lindenberger, P. Sarlin, M. Pollefeys. *LightGlue: Local Feature Matching at Light Speed.* ICCV, 2023. [arXiv 2306.13643](https://arxiv.org/pdf/2306.13643)
6. J. Edstedt, Q. Sun, G. Bökman, M. Wadenbäck, M. Felsberg. *RoMa: Robust Dense Feature Matching.* CVPR, 2024. [arXiv 2305.15404](https://arxiv.org/pdf/2305.15404)
