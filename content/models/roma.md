---
title: "RoMa"
date: 2027-01-01
summary: "Dense feature matcher that returns a warp and a certainty for every pixel of an image pair, from frozen DINOv2 coarse features, VGG19 fine features, anchor-classification coarse matching and convolutional warp refinement."
tags: ["deep-learning", "dense-prediction"]
domain: features
tasks: [local-feature-matching]
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
prerequisites: [feature-matching, attention-mechanism]
failureModes: []
sources:
  primary: edstedt2024-roma
  references:
    - oquab2023-dinov2
    - sun2021-loftr
  notes: |
    §3.1 warp and matchability, GP match encoder, refiners. §3.2 and
    Table 1 encoders and frozen-feature probe. §3.3 Eqs. 8-9 anchors and
    decoding. §3.4 Eqs. 10-19 losses, alpha = 0.5, c = 0.03. §4 and
    Tables 2-8 ablation and benchmarks; §4.5 run time; §5 limitations.
    Supp. §B architecture, §D metrics, §F balanced sampling.
implementations:
  - role: official
    repo: https://github.com/Parskatt/RoMa
    commit: 77f8d68803526dcddfd9b7a46bc76125bdc25f15
    framework: pytorch
    license: MIT
---

# Motivation

RoMa takes two images $I^{\mathcal A}$, $I^{\mathcal B}$ of a scene and returns a dense warp from $\mathcal A$ to $\mathcal B$ with a certainty for every pixel of $\mathcal A$. It addresses [feature matching](/atlas/feature-matching) under large changes of scale, illumination, viewpoint and texture. Coarse features come from a frozen foundation model, [DINOv2](/atlas/dinov2), and fine features from a separate convolutional network. The coarse match is predicted as probabilities over anchor positions, so one pixel can keep several candidates. This differs from detector-free matching on a coarse grid, as in [LoFTR](/atlas/loftr), which returns a selected list of matches.

:::definition[Warp with certainty]
The warp $W^{\mathcal A\to\mathcal B}$ maps a position $x^{\mathcal A}$ of image $\mathcal A$ to its position $x^{\mathcal B}$ in image $\mathcal B$. The certainty $p(x^{\mathcal A})$, also called the matchability score, states whether $x^{\mathcal A}$ has a match. Probabilistically, the two form the joint matching distribution:

$$
p(x^{\mathcal A},x^{\mathcal B}) = p(x^{\mathcal B}\mid x^{\mathcal A})\,p(x^{\mathcal A}).
$$
:::

# Architecture

**Family & shape.** Hybrid of a frozen ViT ([DINOv2](/atlas/dinov2)), a [VGG](/atlas/vgg) CNN, a Gaussian Process, a [Transformer](/atlas/transformer) decoder and ConvNet refiners. Input: an image pair. Output: $\hat W^{\mathcal A\to\mathcal B}$ and $p(x^{\mathcal A})$ at full resolution. The two-stage layout of coarse global matching and warp refinement is taken from the DKM dense matcher.

**Blocks.** The pipeline runs from coarse to fine. Repository statements refer to the official code at commit `77f8d68` unless another commit is named.

| Stage | Input | Stride | Output |
|---|---|---|---|
| Coarse encoder: DINOv2 ViT-L/14, frozen | each image | 14 | patch tokens, 1024-d, projected to 512-d |
| Fine encoder: VGG19 | each image | 1, 2, 4, 8 | 64, 128, 256, 512 channels, projected to 9, 64, 256, 512 |
| Match encoder: Gaussian Process | coarse features of both images | 14 | 512-d posterior embedding of coordinates in $\mathcal B$ |
| Match decoder: Transformer | projected DINOv2 features and GP output | 14 | 4096 anchor probabilities and a certainty per location |
| Decoding to a warp | anchor probabilities | 14 | coarse warp |
| 5 refiners | features of both images, previous warp and certainty | 14, 8, 4, 2, 1 | offsets to the warp and to the certainty logit |

The match encoder uses an exponential cosine kernel. The paper gives its inverse temperature as 10. The official code uses a temperature of 0.2, which is an inverse temperature of 5.

The decoder has 5 ViT blocks with 8 heads, hidden size 1024 and MLP size 4096. Its [attention](/atlas/attention-mechanism) layers use no position encoding. The authors report from early experiments that ConvNet coarse decoders overfitted to the training resolution and relied too much on locality. They found the model more robust when it could propagate only by feature similarity. The paper does not say which image's DINOv2 features enter the decoder; the official code uses those of $\mathcal A$.

Each refiner is a ConvNet of 8 convolutional blocks. It reads stacked feature maps, a local correlation volume around the previous target and an encoding of the previous warp. The correlation size is 0, 0, 5, 7, 15 at strides 1, 2, 4, 8, 14. The warp is upsampled bilinearly between refiners, and gradients are detached. The paper sums the refinement loss over strides 1, 2, 4 and 8. The official code also applies it to the stride-14 refiner, with scale $16c$.

DINOv2 supplies only coarse features, because its stride of 14 is too coarse for precise localisation. It is frozen. The stated main benefit is less overfitting to the training set; lower compute and memory cost are the others. The paper compares frozen backbones on MegaDepth at $448\times448$, each with one trained linear layer and a kernel nearest-neighbour matcher (Table 1):

| Frozen backbone | Average end-point error, px | Matches within 32 px, % |
|---|---|---|
| VGG19 | 87.6 | 43.2 |
| ResNet-50 | 60.2 | 57.5 |
| DINOv2 | 27.1 | 85.6 |

:::definition[Anchor classification]
For regression-by-classification, the coarse conditional is a mixture over $K = 64\times64$ anchors $m_k$ that tile the other image. $\mathcal B_{m_k}$ is the uniform distribution on the bin of anchor $m_k$, and bins neither overlap nor leave holes.

$$
p_{{\rm coarse},\theta}(x^{\mathcal B}\mid x^{\mathcal A}) = \sum_{k=1}^{K}\pi_k(x^{\mathcal A})\,\mathcal B_{m_k}.
$$
:::

:::definition[Decoding to a position]
With $k^* = \arg\max_k \pi_k(x^{\mathcal A})$, the set $N_4(k^*)$ holds $k^*$ and its left, right, top and bottom neighbours. The coarse warp is the probability-weighted mean of these anchors.

$$
\hat W^{\mathcal A\to\mathcal B}_{\rm coarse}(x^{\mathcal A}) = \frac{\sum_{i\in N_4(k^*)}\pi_i(x^{\mathcal A})\,m_i}{\sum_{i\in N_4(k^*)}\pi_i(x^{\mathcal A})}.
$$
:::

The loss design rests on a model of matching at scale $s$: the exact mapping $p(x^{\mathcal A},x^{\mathcal B};0)$ blurred by a Gaussian.

$$
q(x^{\mathcal A},x^{\mathcal B};s) = \mathcal N(0,s^2\mathbf I) * p(x^{\mathcal A},x^{\mathcal B};0).
$$

At motion boundaries $q$ is multimodal, which calls for a coarse matcher that can express several modes. During refinement, given an initial estimate, the conditional is locally unimodal. A distant initial estimate then calls for a robust loss. Training replaces $q$ by known correspondences.

:::definition[Coarse loss]
For a correspondence $(x^{\mathcal A},x^{\mathcal B})$, $k^\dagger$ is the anchor nearest to $x^{\mathcal B}$ and $y\in\{0,1\}$ is the matchability label. BCE is the binary cross-entropy. The paper gives no value for the weight $\lambda$. The official code uses 0.01 on MegaDepth batches and 0 on ScanNet batches.

$$
\ell_{\rm coarse} = -\log\pi_{k^\dagger}(x^{\mathcal A}) + \lambda\,{\rm BCE}\big(p_{{\rm coarse},\theta}(x^{\mathcal A}),\,y\big).
$$
:::

:::definition[Robust refinement loss]
A generalised Charbonnier loss with $\alpha = 0.5$ on the residual length $r = \lVert\mu_\theta - x^{\mathcal B}\rVert$, where $\mu_\theta$ is the refined position. The scale is $s_i = 2^i c$ at stride $2^i$.

$$
\ell_i(r) = \big(r^2+s_i^2\big)^{1/4},\qquad \frac{d\ell_i}{dr} = \frac{r}{2}\,\big(r^2+s_i^2\big)^{-3/4}.
$$
:::

The gradient is linear in $r$ for $r\ll s_i$, peaks at $r=\sqrt2\,s_i$ and falls as $\tfrac12 r^{-1/2}$ for $r\gg s_i$. The paper gives $c = 0.03$ and no unit, and prints $s_i$ without the square. The square is needed for $s_i$ to be a length, and the official code has it. The official code uses $c = 10^{-4}$ in coordinates normalised to $[-1,1]$. At 560 px this is 0.028 px (derived), so 0.03 reads as pixels at the training resolution. A certainty cross-entropy of the same scale is added; the official code weights it like the coarse one. The total loss is $\mathcal L_{\rm coarse} + \mathcal L_{\rm fine}$, with no tuned weight between them.

Pose estimators take a sparse set, so matches are sampled from the warp. The paper weights samples by the reciprocal of a kernel density estimate of the matches and draws 10,000. This shifts samples towards less certain regions. The official code first sets certainties above 0.05 to 1 and draws four times the target number by certainty. It then resamples by inverse density. Its MegaDepth-1500 script uses 5,000 matches and a 0.5 px threshold on images with a long side of 1200. The paper states 10,000 matches and gives no unit for its threshold of 0.5.

The following NumPy sketch covers decoding and the refinement loss.

```python
import numpy as np

def to_warp(pi):                      # pi: (n, n) anchor probabilities for one pixel
    n = pi.shape[0]
    c = -1 + (2 * np.arange(n) + 1) / n                   # anchor centres in [-1, 1]
    r, q = np.unravel_index(pi.argmax(), pi.shape)        # row, column of k*
    nb = [(r, q), (r - 1, q), (r + 1, q), (r, q - 1), (r, q + 1)]
    nb = [(i, j) for i, j in nb if 0 <= i < n and 0 <= j < n]  # no wrap at borders
    w = np.array([pi[i, j] for i, j in nb])
    m = np.array([(c[j], c[i]) for i, j in nb])           # (x, y)
    return w @ m / w.sum()

def robust_loss(mu, x, s):            # mu, x: (..., 2); s > 0, same units
    d = mu - x
    v = np.sum(d * d, axis=-1) + s**2
    return v**0.25, 0.5 * d * v[..., None]**-0.75         # loss, d loss / d mu

def bumps(*modes, n=64):              # (weight, row, column) of Gaussian blobs
    i, j = np.mgrid[0:n, 0:n]
    p = sum(w * np.exp(-((i - r)**2 + (j - q)**2) / 2) for w, r, q in modes)
    return p / p.sum()

print(to_warp(bumps((1, 20, 40.25))))                    # [ 0.2684 -0.3594]
print(to_warp(bumps((0.6, 20, 10), (0.4, 20, 50))))      # [-0.6719 -0.3594], first mode
for r in (0.001, np.sqrt(2) * 0.03, 3.0):                # |gradient|: 0.096 1.791 0.289
    print(np.linalg.norm(robust_loss(np.array([r, 0.0]), np.zeros(2), 0.03)[1]))
```

In the bimodal case a mean over all anchors gives $x = -0.17$, between the modes. The paper does not define $N_4$ at the grid border, and dropping outside neighbours is a convention of this sketch. The official code offsets a flat anchor index and clamps only at the ends of the array. A right-border anchor therefore takes an anchor of the next row as its right neighbour.

**Training.** The paper trains on random pairs from MegaDepth and ScanNet, without the test scenes, with warps derived from dense depth. Learning rates at batch size 8 are $10^{-4}$ for the decoder and $5\cdot10^{-6}$ for the encoders. Resolution is $560\times560$ for the final model and $448\times448$ for the ablation. For the indoor model two statements differ:

- Paper: the model evaluated on ScanNet-1500 is trained on the ScanNet training set. All other evaluations use a model trained only on MegaDepth.
- Repository: the indoor script alternates MegaDepth and ScanNet batches. The first author states in [issue 114](https://github.com/Parskatt/RoMa/issues/114) that the ScanNet-1500 results come from a model trained on both.

The repository also fixes what the paper leaves open. It uses AdamW and 250,000 steps of batch 32. The fine encoder is VGG19 with batch normalisation, initialised from ImageNet weights and trained. At the pinned commit the indoor script warns that the code is not tested for training.

The ablation uses the authors' validation pairs from MegaDepth scenes 0015 and 0022 at $448\times448$ (Table 2). These are also the MegaDepth-1500 test scenes. Values are the percentage of correspondences with an error above the threshold; lower is better. Each row adds one change to the row above, except the last.

| Setup | 1 px | 3 px | 5 px |
|---|---|---|---|
| DKM, retrained | 17.0 | 7.3 | 5.8 |
| ResNet-50 coarse and fine, weights not shared | 16.0 | 6.1 | 4.5 |
| VGG19 fine | 14.5 | 5.4 | 4.5 |
| Transformer decoder, regression | 14.4 | 5.4 | 4.1 |
| DINOv2 coarse | 14.3 | 4.6 | 3.2 |
| Anchor classification loss | 13.6 | 4.1 | 2.8 |
| Robust refinement loss (RoMa) | 13.1 | 4.0 | 2.7 |
| RoMa with a ConvNet match decoder | 14.0 | 4.9 | 3.5 |

**Complexity.** The paper reports 198.8 ms per pair against 186.3 ms for DKM, at $560\times560$, batch 8, on an RTX6000 GPU (§4.5). It gives no parameter count, FLOPs or memory use. Test-time sizes are repository facts. At commit `a274747` of October 2023, the outdoor model ran at $672\times672$ and then ran the refiners of strides 8 to 1 again at $1344\times1344$. The indoor model ran at $560\times560$ without a second pass. At the pinned commit the default is 560 followed by 864, and the evaluation script sets 672 and 1344. The official code also matches in both directions. The paper does not mention the second pass. At $448\times448$ and $560\times560$ the coarse grid has $32\times32$ and $40\times40$ locations (derived).

# Implementations

Official PyTorch release by the first author. The README states MIT for all code except DINOv2, which is Apache 2.0, and gives no separate licence for the released RoMa weights.

# Assessment

**Novelty.**

- Replaces the single ResNet-50 encoder of DKM with frozen DINOv2 for coarse features and a separate VGG19 for fine features.
- Predicts anchor probabilities with a Transformer decoder, where DKM regresses the warp with a ConvNet.
- Trains the coarse stage by regression-by-classification and the refiners by a robust loss, in place of non-robust regression losses.
- The choice between the two matchers is treated in [When to choose LoFTR over RoMa](/atlas/loftr#when-to-choose-loftr-over-roma).

**Strengths.**

The paper does not say whether rows of other methods in Tables 3 to 8 were re-run or copied. It states that all WxBS rows use MAGSAC++ in OpenCV. The pose error of a pair is the larger of the rotational and translational angle errors. AUC at a threshold integrates recall up to it and divides by it.

- Reported in the RoMa paper: MegaDepth-1500 pose AUC at 5° / 10° / 20° of 62.6 / 76.7 / 86.3, against 61.4 / 75.7 / 85.7 for PMatch, the next best row, 60.4 / 74.9 / 85.1 for DKM and 52.8 / 69.2 / 81.2 for LoFTR, with a RANSAC threshold of 0.5 and a model trained on MegaDepth (Table 5).
- Reported in the RoMa paper: ScanNet-1500 pose AUC at 5° / 10° / 20° of 31.8 / 53.4 / 70.9, against 29.4 / 50.7 / 68.3 for DKM and 22.1 / 40.8 / 57.6 for LoFTR (Table 6).
- Reported in the RoMa paper: on the hidden IMC2022 test set of street-view images, [fundamental-matrix](/atlas/epipolar-geometry) mAA@10 of 88.0, where the best earlier method in the table, ASpanFormer, has 83.8 (Table 3). On WxBS version 1.1, mAA at 10 px of 80.1, against 58.9 for DKM and 55.4 for LoFTR (Table 4).
- Reported in the RoMa paper: on InLoc, 60.6 / 79.3 / 89.9 % of DUC1 and 66.4 / 83.2 / 87.8 % of DUC2 queries are localised within (0.25 m, 2°) / (0.5 m, 5°) / (1 m, 10°) (Table 8). DKM has the same 87.8.

**Limitations.**

- Training needs supervised correspondences, which the authors name as a limit on usable data. Frozen foundation-model features are their partial remedy (§5).
- Dense matching is an indirect training target for two-view geometry, localisation and 3-D reconstruction, as the authors note (§5).
- The paper analyses no failure cases of the model.
- The released weights carry no separately stated licence.

# References

1. J. Edstedt, Q. Sun, G. Bökman, M. Wadenbäck, M. Felsberg. *RoMa: Robust Dense Feature Matching.* CVPR, 2024. [arXiv 2305.15404](https://arxiv.org/pdf/2305.15404)
2. M. Oquab, T. Darcet, T. Moutakanni, et al. *DINOv2: Learning Robust Visual Features without Supervision.* TMLR, 2024. [arXiv 2304.07193](https://arxiv.org/abs/2304.07193)
3. J. Sun, Z. Shen, Y. Wang, H. Bao, X. Zhou. *LoFTR: Detector-Free Local Feature Matching with Transformers.* CVPR, 2021. [arXiv 2104.00680](https://arxiv.org/pdf/2104.00680)
