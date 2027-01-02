---
title: "WinCLIP"
date: 2027-01-02
summary: "Zero-shot and few-normal-shot anomaly detection on a frozen CLIP: text prompts for normal and anomalous states score the whole image and sliding windows, and one to four normal images add a nearest-neighbour map. Nothing is trained."
tags: ["deep-learning", "multi-scale", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: vit
params: "No trained parameters. Frozen CLIP ViT-B/16+ pretrained on LAION-400M."
prerequisites:
  - visual-anomaly-detection
  - clip
  - vit
relations:
  - type: compared_with
    target: anomalyclip
    confidence: high
    caution: "AnomalyCLIP learns two object-agnostic prompts on labelled auxiliary data; WinCLIP trains nothing but uses the object name in its prompts and many window passes."
sources:
  primary: jeong2023-winclip
  references:
    - radford2021-clip
    - roth2022-patchcore
    - zhou2023-anomalyclip
  notes: |
    Eqs. 1-6 and Section 4 of Jeong et al. (arXiv:2303.14814v1); prompt lists
    from Fig. 6 (Supp. A). Classification from Table 1, segmentation from
    Table 4, prompt ablation from Table 3, few-shot score ablation from
    Table 5, timing and map ablation from Table 8 (main), failure cases from
    Supp. C.

    Derived, not printed: the prompt counts (154 and 88), the window counts
    (196 and 169), and the remark that the image-scale term does not change
    the order of pixels inside one image.

    The paper gives no formula for the cross-scale average or for the fusion
    of the two maps. Both are labelled as conventions on the page.

    This page hosts the `## When to choose WinCLIP over AnomalyCLIP`
    comparison; the older paper hosts. Its table is Table 1 of Zhou et al.
implementations:
  - role: community
    repo: https://github.com/open-edge-platform/anomalib
    commit: 9d1753d9a040190fd83d941fe401f8d1f0d888d4
    framework: pytorch
    license: Apache-2.0
  - role: community
    repo: https://github.com/caoyunkang/WinClip
    commit: a2ee822d77d01fb7beaed54314e61fe34d5027a4
    framework: pytorch
    license: MIT
  - role: community
    repo: https://github.com/zqhang/Accurate-WinCLIP-pytorch
    commit: eef4f8cce6a80eddfa07415b503c22c6c3427351
    framework: pytorch
    license: MIT
  - role: community
    repo: https://github.com/mala-lab/WinCLIP
    commit: 39ae3673965332035d0403f2866978cb333c54cb
    framework: pytorch
    license: GPL-3.0
---
# Motivation

WinCLIP scores images and pixels of a product for anomalies without training. Input: an RGB image and the name of the object, or the word "object" when no name is available; in the few-normal-shot variant, WinCLIP+, also $K$ normal reference images. Output: an image anomaly score and a pixel anomaly map, larger meaning more anomalous. The zero-shot setting uses no image of the product, and neither setting uses auxiliary anomaly data. A plain normal-against-anomalous prompt pair classifies poorly, and CLIP's patch tokens give poor maps. WinCLIP therefore averages many state prompts, and takes local features from the class token of masked image windows.

# Architecture

**Family & shape.** A frozen CLIP with image encoder $f$ and text encoder $g$, ViT-B/16+ pretrained on LAION-400M through OpenCLIP. The shorter image edge is resized to 240 pixels (bicubic), which gives $15\times15$ patches of 16 pixels on a square input. Non-square images are cut into overlapping square tiles, with stride at most 0.8 of the shorter edge, and the tile predictions are averaged. One frozen model serves all products. The text prototypes are built per object name, and WinCLIP+ keeps reference memories per product.

**Blocks.** The two-way classifier of CLIP compares an image embedding with a normal and an anomalous text prototype.

:::definition[Language-guided anomaly score]
The probability of the class $s_i$ in the set $S$ under cosine similarity $\langle\cdot,\cdot\rangle$ and temperature $\tau$, whose value the paper does not state.

$$
p(\mathbf{s}=s_i \mid \mathbf{x}) = \frac{\exp(\langle f(\mathbf{x}), g(s_i)\rangle/\tau)}{\sum_{s\in S}\exp(\langle f(\mathbf{x}), g(s)\rangle/\tau)}.
$$

$\text{ascore}_0$ is this probability for the anomalous prototype. The paper implies that identification and does not write it.
:::

Each prototype is the average of the text embeddings of all combinations of state phrases and 22 templates:

- Normal states (7): `[o]`, `flawless [o]`, `perfect [o]`, `unblemished [o]`, `[o] without flaw`, `[o] without defect`, `[o] without damage`.
- Anomalous states (4): `damaged [o]`, `[o] with flaw`, `[o] with defect`, `[o] with damage`.
- Templates include `a photo of a [c].`, `a blurry photo of the [c].` and `a photo of a [c] for visual inspection.`, where `[c]` is the state phrase.

This gives 154 normal and 88 anomalous prompts per object name `[o]`.

A window $\mathbf{w}_{ij}$ is a binary mask of $k\times k$ patches. The patches outside it are dropped before the transformer, and the window feature is the class token of that pass:

$$
\mathbf{F}^{W}_{ij} = f(\mathbf{x}\odot\mathbf{w}_{ij}).
$$

Windows of $2\times2$ and $3\times3$ patches (32 and 48 pixels) move with a stride of one patch. Without padding that is 196 and 169 windows. Each window receives a zero-shot score $\mathbf{M}^{W}_{0,ij}$ against the two prototypes.

:::definition[Harmonic window aggregation]
The score of a pixel $(i,j)$ is the harmonic mean of the scores of all windows $(u,v)$ that cover it. Low, normal scores weigh more than in an arithmetic mean.

$$
\bar{\mathbf{M}}^{W}_{0,ij} = \left(\frac{1}{\sum_{u,v}(\mathbf{w}_{uv})_{ij}}\sum_{u,v}\frac{(\mathbf{w}_{uv})_{ij}}{\mathbf{M}^{W}_{0,uv}}\right)^{-1}.
$$
:::

A pixel covered by windows scoring 0.1, 0.9, 0.9 and 0.9 gets 0.30, where the arithmetic mean gives 0.70. A NumPy version on the patch grid:

```python
import numpy as np


def window_map(scores: np.ndarray, grid: int, k: int, eps: float = 1e-6) -> np.ndarray:
    """Eq. 3 on the patch grid: harmonic mean over the windows covering a patch.

    scores: one anomaly score per k x k window, stride 1, windows inside the grid.
    A corner patch lies in one window only, an interior patch in up to k * k.
    """
    n = grid - k + 1
    if not 1 <= k <= grid or scores.shape != (n, n):
        raise ValueError("need one score per window inside the grid")
    count = np.zeros((grid, grid))
    inverse = np.zeros((grid, grid))
    for i in range(n):
        for j in range(n):
            count[i : i + k, j : j + k] += 1.0
            inverse[i : i + k, j : j + k] += 1.0 / max(scores[i, j], eps)  # eps: guard
    return count / inverse


scores = np.full((3, 3), 0.05)  # 4 x 4 patches, 2 x 2 windows
scores[0, 0] = 0.9              # only the top-left window looks anomalous
out = window_map(scores, grid=4, k=2)
print(out[0, 0], out[0, 1], out[1, 1])  # 0.9, 0.095, 0.066: covered 1, 2, 4 times
```

The example shows a border effect of windows that stay inside the grid: a corner patch has one window, so nothing averages its score down. The paper does not state how borders are padded.

The small-window map, the mid-window map and the score of the whole image are combined, again by harmonic averaging. The image-scale term comes from the class token of the whole image, not from the patch tokens. It is one number per image, so it changes the order of pixels between images but not inside one image. The paper gives no formula for this step. The natural reading is $3/(1/M_s + 1/M_m + 1/\text{ascore}_0)$.

WinCLIP+ compares query features $\mathbf{F}$ with a memory $\mathbf{R}$ of features from the normal references:

:::definition[Reference association]
The distance of a query feature to its nearest reference feature under cosine similarity, in $[0,1]$.

$$
\mathbf{M}_{ij} = \min_{r\in\mathbf{R}} \tfrac{1}{2}\left(1-\langle\mathbf{F}_{ij}, r\rangle\right).
$$
:::

Three separate memories hold penultimate patch tokens, small-window features and mid-window features. Their maps average to one reference map:

$$
\mathbf{M}^{W} = \tfrac{1}{3}\left(\mathbf{M}^{P} + \mathbf{M}^{W}_{s} + \mathbf{M}^{W}_{m}\right).
$$

The pixel output fuses $\mathbf{M}^{W}$ with $\bar{\mathbf{M}}^{W}_0$; the paper does not write the operator. The image score of WinCLIP+ is

$$
\text{ascore}_W(\mathbf{x}) = \tfrac{1}{2}\left(\text{ascore}_0(f(\mathbf{x})) + \max_{ij}\mathbf{M}^{W}_{ij}\right).
$$

The zero-shot image score is $\text{ascore}_0(f(\mathbf{x}))$ alone; the zero-shot map does not enter it.

The paper leaves further choices open. An implementation has to fix them by convention:

- A lower bound on window scores before $1/\mathbf{M}$, since a score of zero divides by zero.
- L2 normalisation of features, and clipping of the reference distance at zero against rounding.
- Whether text embeddings are normalised before averaging, or only the prototype after it.
- The temperature $\tau$, which changes the spread of $\text{ascore}_0$ and so its weight against $\max\mathbf{M}^{W}$. Public code uses 0.07 (anomalib, zqhang) or 0.01 (mala-lab).
- The upsampling of patch-grid maps, the fusion of the two maps, and the way WinCLIP+ window distances become a pixel map.

**Training.** None: no weight is trained or fine-tuned, and no normal training set is fitted. WinCLIP+ only stores features of $K$ = 1, 2 or 4 normal images (8 in two ablations). The object name of each benchmark class fills the prompts. F1-max uses the optimal threshold on the scored data, and the paper does not say whether benchmark results guided the choice of state words and templates. Zero-shot WinCLIP reaches 91.8 % image AUROC and 85.1 % pixel AUROC on MVTec AD (Tables 1 and 4).

**Complexity.** The paper reports no parameter count or MACs. Besides the full image, the two window scales add 365 masked passes per square tile on the $15\times15$ grid. Zero-shot inference takes 389.4±18.5 ms per image on Amazon EC2 G4dn instances (Table 8); the GPU and batch size are not stated. No time is given for WinCLIP+.

# Implementations

The paper links no code for WinCLIP; the listed repositories are community re-implementations. At the pinned commit anomalib differs from the paper: its templates give 147 normal and 84 anomalous prompts, it has no multi-crop prediction, it squeezes non-square images to $240\times240$ instead of tiling them, it averages text embeddings without normalising them first, and it uses $\tau = 0.07$. The zqhang repository reports 93.7 % image and 93.6 % pixel AUROC for one-shot MVTec AD in its README, so the paper's 95.2 % pixel value is not reached there. The mala-lab code is under GPL-3.0, a copyleft licence.

# Assessment

**Novelty.**

- Replaces a single "normal" or "anomalous" prompt with a compositional ensemble of state phrases and templates. On MVTec AD, zero-shot image AUROC rises from 74.0 % (two plain prompts) to 90.8 % with both ensembles (Table 3).
- Takes local language-aligned features from the class token of masked windows. Scoring the patch tokens instead gives 22.4 % pixel AUROC against 85.1 % (Table 8).
- Combines overlapping windows by a harmonic mean. With an arithmetic mean, MVTec AD pixel AUROC drops from 85.1 % to 81.5 % (Table 8).
- Adds a reference memory at three scales for WinCLIP+, and averages its maximum with the language score.

**Strengths.**

- Zero-shot, MVTec AD: 91.8 % image AUROC, 85.1 % pixel AUROC, 64.6 % PRO and 31.7 % pixel F1-max (Tables 1 and 4). The image value includes multi-crop prediction; without it, 90.8 % (Table 3).
- Zero-shot, VisA: 78.1 % image AUROC, 79.6 % pixel AUROC, 56.8 % PRO and 14.8 % pixel F1-max.
- One normal image, mean and standard deviation over 5 seeds: 93.1±2.0 image and 95.2±0.5 pixel AUROC on MVTec AD; 83.8±4.0 and 96.4±0.4 on VisA. Four images: 95.2±1.3 and 96.2±0.3; 87.3±1.8 and 97.2±0.2.
- The authors ran [PatchCore](/atlas/patchcore) with the same number of images at 240 pixels: 83.4±3.0 (1 image) and 88.8±2.6 (4 images) image AUROC on MVTec AD (Table 1).

**Limitations.**

- Needs a normal reference for defects defined only against a normal sample, such as a missing component or a misplaced part. Tiny defects are missed, and harmless deviations such as dots on pills are scored as anomalous (Supp. C, curated examples).
- Pixel F1-max is low: 14.8 % zero-shot on VisA. It stays below 60 % on both data sets even for WinCLIP+.
- The paper does not state the false-positive-rate limit of PRO, the temperature $\tau$, the border padding, the cross-scale formula or the fusion operator.
- With a full set of normal training images the setting changes: PatchCore reports 99.6 % image AUROC on MVTec AD when fitted on the full training set (Table 2).

## When to choose WinCLIP over AnomalyCLIP

The first difference is what each method needs. WinCLIP trains nothing: it needs CLIP and hand-written prompts, which name the object in all reported results. [AnomalyCLIP](/atlas/anomalyclip) learns two object-agnostic prompts on auxiliary data with image labels and pixel masks from other products. Neither uses an image of the target product in the zero-shot setting.

The second difference is the number of passes. WinCLIP adds 365 short window passes per square tile to the full one. AnomalyCLIP gets the image score and the map from one forward pass, but of a larger encoder on a larger input. It reports no latency, so the two papers do not settle which is faster.

AnomalyCLIP measured the following on industrial data sets (Zhou et al., Table 1).

| Data set | Image AUROC, AP: WinCLIP | Image AUROC, AP: AnomalyCLIP | Pixel AUROC, AUPRO: WinCLIP | Pixel AUROC, AUPRO: AnomalyCLIP |
|---|---|---|---|---|
| MVTec AD | 91.8, 96.5 | 91.5, 96.2 | 85.1, 64.6 | 91.1, 81.4 |
| VisA | 78.1, 81.2 | 82.1, 85.4 | 79.6, 56.8 | 95.5, 87.0 |
| MPDD | 63.6, 69.9 | 77.0, 82.0 | 76.4, 48.9 | 96.5, 88.7 |
| BTAD | 68.2, 70.9 | 88.3, 87.3 | 72.7, 27.3 | 94.2, 74.8 |
| SDD | 84.3, 77.4 | 84.7, 80.0 | 68.8, 24.2 | 90.6, 67.8 |
| DAGM | 91.8, 79.5 | 97.5, 92.3 | 87.6, 65.7 | 95.6, 91.0 |
| DTD-Synthetic | 93.2, 92.6 | 93.5, 97.0 | 83.9, 57.8 | 97.9, 92.3 |

The MVTec AD and VisA values of WinCLIP are copied from the WinCLIP paper. The other five rows are runs by the AnomalyCLIP authors, who state that they keep the parameters of the WinCLIP paper. Neither paper states the false-positive-rate limit of PRO. AnomalyCLIP prompts for MVTec AD are tuned on VisA test data, and for the other sets on MVTec AD test data. The two methods also differ in backbone and input size (ViT-B/16+ at 240 pixels, ViT-L/14 at 518), so the table does not isolate the prompt design. On every pixel value, and on every image value outside MVTec AD, AnomalyCLIP is higher. On MVTec AD images WinCLIP is higher by 0.3 points in both AUROC and AP.

Choose WinCLIP when no auxiliary data with masks is available or usable, and the prompts can name the object. Choose it, as WinCLIP+, when one to four normal images of the product exist and should be used; the AnomalyCLIP paper describes no mode with reference images. Choose AnomalyCLIP when suitable auxiliary data exists and localisation matters, or when the object has no usable name.

# References

1. Jeong, J., Zou, Y., Kim, T., Zhang, D., Ravichandran, A., & Dabeer, O. *WinCLIP: Zero-/Few-Shot Anomaly Classification and Segmentation.* CVPR, 2023. [arxiv](https://arxiv.org/abs/2303.14814)
2. Radford, A. et al. *Learning Transferable Visual Models From Natural Language Supervision.* ICML, 2021. [arxiv](https://arxiv.org/abs/2103.00020)
3. Roth, K., Pemula, L., Zepeda, J., Schölkopf, B., Brox, T., & Gehler, P. *Towards Total Recall in Industrial Anomaly Detection.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2106.08265)
4. Zhou, Q., Pang, G., Tian, Y., He, S., & Chen, J. *AnomalyCLIP: Object-agnostic Prompt Learning for Zero-shot Anomaly Detection.* ICLR, 2024. [arxiv](https://arxiv.org/abs/2310.18961)
