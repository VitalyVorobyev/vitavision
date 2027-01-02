---
title: "PaDiM"
date: 2027-01-02
summary: "Anomaly detection and localisation without network training: one multivariate Gaussian of multi-level ImageNet features is fitted at every patch position, and a test patch is scored by its Mahalanobis distance to the Gaussian of its position."
tags: ["deep-learning", "probabilistic", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
params: "No trained network weights. One mean and covariance per patch position on a frozen ImageNet-pretrained CNN."
prerequisites:
  - visual-anomaly-detection
  - convolutional-neural-network
relations:
  - type: compared_with
    target: patchcore
    confidence: medium
    caution: "PatchCore leads on MVTec AD in its authors' tests. PaDiM's model size does not grow with the training set, but one Gaussian per position relies on aligned images of one size."
sources:
  primary: defard2021-padim
  references:
    - cohen2020-spade
    - roth2022-patchcore
    - bergmann2019-mvtec-ad
  notes: |
    Eqs. 1-2 and Sections III-V of Defard et al. (arXiv:2011.08785v1).
    Layer study from Table I, dimension reduction from Table II,
    localisation from Tables III-IV, detection from Table V, non-aligned
    data from Table VI, time and memory from Tables VII-VIII.

    The grid of 56x56 positions is derived, not printed in the paper.

    This page hosts the `## When to choose PaDiM over PatchCore`
    comparison; the older paper hosts. Its table is Table 5 of Roth et al.
implementations:
  - role: community
    repo: https://github.com/open-edge-platform/anomalib
    commit: 9d1753d9a040190fd83d941fe401f8d1f0d888d4
    framework: pytorch
    license: Apache-2.0
  - role: community
    repo: https://github.com/xiahaifeng1995/PaDiM-Anomaly-Detection-Localization-master
    commit: 616004b9b7fa6a507d196dd3eeeba9e0a93f160f
    framework: pytorch
    license: Apache-2.0
---
# Motivation

PaDiM (Patch Distribution Modeling) detects and localises anomalies using only normal images of an object or scene. Input: a test image. Output: an anomaly map over patch positions and an image-level score. Where SPADE searches stored normal features at test time, PaDiM replaces them with one multivariate Gaussian per patch position, so test cost and model size do not grow with the number of normal images. The features come from a frozen ImageNet-pretrained CNN, and no network is trained.

# Architecture

**Family & shape.** Parametric density model on frozen CNN features. Backbones: ResNet18, Wide-ResNet-50-2 (WR50) or EfficientNet-B5. On MVTec AD the images are resized to $256 \times 256$ and centre-cropped to $224 \times 224$; on ShanghaiTech Campus (STC) they are resized to $256 \times 256$. Positions form the grid of the largest activation map used. For a 224-pixel input that grid is $56 \times 56$ by the layer strides; the paper does not print the number.

**Blocks.** The embedding $x_{ij}$ at grid position $(i,j)$ concatenates the activations of the chosen layers at that location. ResNet18 and WR50 use the first three layers. That gives 448 values for ResNet18 and, by the channel counts of the standard architecture, 1792 for WR50. EfficientNet-B5 uses layers 7, 20 and 26. A random subset of the dimensions can replace the full vector: 100 for ResNet18 (Rd100) and 550 for WR50 (Rd550). In its study of the dimensions the paper averages the evaluation scores of 10 models with different random subsets.

:::definition[PaDiM Gaussian and anomaly map]
At each position, $\mu_{ij}$ is the sample mean of the embeddings of the $N$ normal training images, and the covariance is regularised with $\epsilon = 0.01$:

$$
\Sigma_{ij} = \frac{1}{N-1}\sum_{k=1}^{N}\big(x_{ij}^k-\mu_{ij}\big)\big(x_{ij}^k-\mu_{ij}\big)^{\mathrm T} + \epsilon I.
$$

The anomaly map is the Mahalanobis distance of the test embedding to the Gaussian of its position:

$$
M(x_{ij}) = \sqrt{(x_{ij}-\mu_{ij})^{\mathrm T}\,\Sigma_{ij}^{-1}\,(x_{ij}-\mu_{ij})}.
$$
:::

The image score is the maximum of the map. The map is upsampled with bicubic interpolation and smoothed by a Gaussian filter with $\sigma = 4$.

Fitting and scoring in NumPy. The Cholesky factor and the triangular system are a choice of this sketch; the paper does not say whether the covariance or its inverse is stored.

```python
import numpy as np


def fit_padim(train, eps=0.01):
    """train [N, H, W, d]. One Gaussian per position.
    Returns means [H, W, d] and Cholesky factors [H, W, d, d]."""
    n, d = train.shape[0], train.shape[-1]
    if n < 2:
        raise ValueError("the sample covariance needs at least two images")
    mean = train.mean(axis=0)
    diff = train - mean
    cov = np.einsum("nhwi,nhwj->hwij", diff, diff) / (n - 1)
    cov += eps * np.eye(d)  # makes cov invertible when n - 1 < d
    return mean, np.linalg.cholesky(cov)


def padim_map(test, mean, chol):
    """test [H, W, d]. Mahalanobis distance at every position."""
    diff = (test - mean)[..., None]
    z = np.linalg.solve(chol, diff)[..., 0]  # L z = x - mu
    return np.sqrt((z * z).sum(axis=-1))  # |z|^2 = diff^T cov^-1 diff
```

The paper does not fix the following points, so an implementation has to choose them:

- How the coarser feature maps are resampled to the largest grid.
- How the random dimensions are drawn, for example one index set for all positions, fixed by a seed.
- Whether the maximum is taken before or after upsampling and smoothing.
- Any feature normalisation. None is described.

**Training.** No network is trained. Fitting estimates a mean and a covariance at every position from the normal training images, one model per MVTec AD class or STC scene. No anomalous or test image enters the fit. No threshold is set, because every reported metric is threshold-independent. No validation split is described, and the paper does not say how $\epsilon$, $\sigma$, the layers and the reduced dimensions were chosen; its ablations of layers and dimensions use MVTec AD test results. The sample covariance has rank at most $N-1$. MVTec AD classes have 60 to 391 training images, so at 448 or 550 dimensions the term $\epsilon I$ is what makes the matrix invertible.

On MVTec AD, class average, 256 resize and 224 centre crop: WR50-Rd550 reaches pixel AUROC 97.5 % and PRO 92.1 % (Table III) and image AUROC 95.3 % (Table V). ResNet18-Rd100 reaches pixel AUROC 96.7 % and PRO 90.1 % (Table III). EfficientNet-B5 reaches image AUROC 97.9 % (Table V; its number of dimensions is not stated).

**Complexity.** Memory depends on the grid size and grows with the square of the embedding dimension, not with $N$. Table VIII gives 0.17 GB for ResNet18-Rd100 and 3.8 GB for WR50-Rd550 on MVTec AD, and 0.21 GB and 5.2 GB on STC. Time per image is 0.23 s and 0.95 s on an Intel i7-4710HQ CPU, serial implementation (Table VII). Fitting WR50-Rd550 takes 150 s per MVTec AD class on a CPU, serial.

# Implementations

The paper names no code repository. Both listed repositories are community implementations. At the pinned commit the second one upsamples bilinearly, where the paper says bicubic, and takes the image maximum after smoothing, an order the paper leaves open.

# Assessment

**Novelty.**

- Describes normality by one Gaussian per patch position, with a full covariance, instead of a nearest-neighbour search over stored features as in SPADE.
- The covariance covers concatenated layers and so includes correlations between semantic levels. With ResNet18 on MVTec AD, concatenation gives pixel AUROC 97.1 % and PRO 90.8 %, against 96.0 % and 89.0 % for summed maps of one model per layer (Table I).
- Reduces the dimension by random selection instead of PCA. At 200 dimensions, ResNet18 on MVTec AD, random selection gives pixel AUROC 97.0 % and PRO 90.5 %, PCA 95.7 % and 89.3 % (Table II). This is an ablation on one backbone and one data set.

**Strengths.**

- Test cost and model size are independent of the number of normal images.
- Needs no network training: fitting is the estimation of means and covariances.
- Pixel AUROC on STC is 91.2 % for ResNet18-Rd100 against 89.9 % for SPADE (Table IV). The frames used to fit PaDiM are not stated.

**Limitations.**

- The model assumes that a position shows comparable content across images. With random rotation (up to 10 degrees) and random crop on train and test, WR50-Rd550 has pixel AUROC 92.2 % and PRO 73.1 %, against 87.2 % and 69.0 % for SPADE (Table VI, average of five data versions). Compared with the aligned data, PRO falls by 19.0 points for PaDiM and by 22.7 for SPADE.
- A full covariance per position is costly. On MVTec AD, WR50-Rd550 needs 3.8 GB against 1.4 GB for SPADE with the same backbone; on STC the order reverses, 5.2 GB against 37.0 GB (Table VIII).
- The embeddings at a position are assumed to follow one Gaussian. No test of that assumption is reported.

## When to choose PaDiM over PatchCore

Both methods use frozen ImageNet features of image patches. PaDiM keeps a separate Gaussian for each position. PatchCore keeps one bank of patch features shared by all positions, reduces it by coreset selection, and searches it for the nearest neighbour.

PaDiM is the earlier method. The figures below were measured by the authors of PatchCore, who re-implemented PaDiM and ran both methods on MVTec AD with a WR50 backbone and 224-pixel crops, on the same GPU type (Roth et al., Table 5). They do not state the embedding dimension of their PaDiM. For WR50-Rd550 the PaDiM paper reports 95.3 %, 97.5 % and 92.1 %.

| Method | Image AUROC | Pixel AUROC | PRO | Time per image |
|---|---|---|---|---|
| PaDiM | 95.4 % | 97.3 % | 91.8 % | 0.19 s |
| PatchCore, 1 % coreset | 99.0 % | 98.0 % | 93.1 % | 0.17 s |
| PatchCore, 10 % coreset | 99.0 % | 98.1 % | 93.5 % | 0.22 s |
| PatchCore, no subsampling | 99.1 % | 98.0 % | 93.3 % | 0.6 s |

In this test PatchCore with a 1 % coreset is higher on all three metrics and takes slightly less time; with a 10 % coreset it takes slightly more. The gap at image level depends on the backbone: the PaDiM paper reports 97.9 % with EfficientNet-B5 (Table V), which the PatchCore authors did not run themselves. The shared bank also accepts images of differing sizes: Roth et al. apply PatchCore to the Magnetic Tile Defects data set, where PaDiM cannot be applied directly (§4.6). Roth et al. also describe the shared bank as less reliant on image alignment, but report no test in which the alignment is varied. The PaDiM paper has such a test, where PaDiM loses less than SPADE (Table VI); it predates PatchCore.

PaDiM has its own advantages. Its model size is fixed by the image resolution and the embedding dimension, while a PatchCore bank keeps a fraction of all patch features and so grows with the number of normal images. Fitting needs a mean and a covariance, with no coreset selection. Each patch is compared with the statistics of its own position, so a normal texture in the wrong place is not excused by its occurrence elsewhere; this follows from the construction, and the figures above do not isolate it. A small variant exists: ResNet18-Rd100 needs 0.17 GB and 0.23 s per image on a CPU, with pixel AUROC 96.7 % and PRO 90.1 % (Defard et al., Tables III, VII and VIII). Roth et al. report no PatchCore figure with ResNet18 or on a CPU.

Choose PaDiM when objects sit in a fixed pose and images have one size, and when the model must stay the same size as normal images accumulate. Choose PatchCore when detection accuracy on MVTec AD style data has priority, when image sizes vary, or when poses are less controlled.

# References

1. Defard, T., Setkov, A., Loesch, A., & Audigier, R. *PaDiM: a Patch Distribution Modeling Framework for Anomaly Detection and Localization.* ICPR Workshops, 2021. [arxiv](https://arxiv.org/abs/2011.08785)
2. Cohen, N., & Hoshen, Y. *Sub-Image Anomaly Detection with Deep Pyramid Correspondences.* arXiv 2005.02357, 2020. [arxiv](https://arxiv.org/abs/2005.02357)
3. Roth, K., Pemula, L., Zepeda, J., Schölkopf, B., Brox, T., & Gehler, P. *Towards Total Recall in Industrial Anomaly Detection.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2106.08265)
4. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *MVTec AD: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [cvf](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
