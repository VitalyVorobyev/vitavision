---
title: "SPADE"
date: 2027-01-02
summary: "Anomaly detection and localisation without training: a test image is scored by its distance to the nearest normal images in pooled ImageNet features, and each pixel by its distance to multi-level features of those retrieved images."
tags: ["deep-learning", "local-descriptors", "dense-prediction"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
params: "No trained parameters. Frozen ImageNet-pretrained Wide-ResNet-50-2; stored features grow with the number of normal images."
prerequisites:
  - visual-anomaly-detection
  - convolutional-neural-network
relations:
  - type: feeds_into
    target: padim
    confidence: medium
    caution: "PaDiM takes over SPADE's multi-level patch embedding, layers and preprocessing; it replaces the nearest-neighbour search by one Gaussian per position."
  - type: extended_by
    target: patchcore
    confidence: medium
    caution: "Same kNN memory-bank idea; PatchCore drops the image retrieval, pools neighbourhoods and subsamples the bank. Its authors say 'most related', not 'extends'."
sources:
  primary: cohen2020-spade
  references:
    - defard2021-padim
    - roth2022-patchcore
    - bergmann2019-mvtec-ad
  notes: |
    Eqs. 1-3 and Sections 3.1-3.5 of Cohen and Hoshen (arXiv:2005.02357v3).
    Image AUROC from Table 1, pixel AUROC from Table 2, PRO from Table 3,
    ShanghaiTech Campus from Tables 4-5, feature levels from Table 6,
    random against nearest retrieval from Table 7.

    Time and memory are not reported by the primary paper. They come from
    Defard et al. (Tables VII and VIII) and Roth et al. (Table 5).

    One reference set per class is not stated in words in the paper; it is
    read from the Table 7 experiment.
implementations:
  - role: community
    repo: https://github.com/byungjae89/SPADE-pytorch
    commit: 077c67be21d68a38b4442db7311c87e708728286
    framework: pytorch
    license: Apache-2.0
---
# Motivation

SPADE (Semantic Pyramid Anomaly Detection) detects and localises anomalies using only normal images of an object or scene. Input: a test image and a set of normal training images. Output: an image-level anomaly score and a per-pixel score map. A deep nearest-neighbour detector on pooled image features (DN2) scores a whole image but gives no location. SPADE keeps that detector as its first stage and adds a second one: it compares every test pixel with multi-level features from the $K$ normal images that the first stage retrieved. No network is trained or fine-tuned.

# Architecture

**Family & shape.** Two k-nearest-neighbour stages on a frozen ImageNet-pretrained Wide-ResNet-50-2. On MVTec AD the images are resized to $256 \times 256$ and cropped to $224 \times 224$. On ShanghaiTech Campus (STC) they are resized to $256 \times 256$. Output: one scalar per image and one score per pixel location.

**Blocks.** Stage 1 describes each image by the globally pooled output of the last convolutional layer, a vector of 2048 values:

$$
f_i = F(x_i).
$$

Stage 2 describes each pixel location $p \in P$ by features from the ends of the first, second and third residual blocks ($56 \times 56$, $28 \times 28$ and $14 \times 14$), concatenated with equal weights. Earlier levels keep resolution and later levels add context.

:::definition[SPADE image score, gallery and pixel score]
$N_K(f_y)$ are the $K$ normal training images with descriptors nearest to that of the test image $y$. The image score is the mean squared distance to them:

$$
d(y) = \frac{1}{K}\sum_{f\in N_K(f_y)} \lVert f-f_y\rVert^2.
$$

The gallery holds the features at all positions of the $K$ retrieved images:

$$
G = \bigcup_{k=1}^{K}\{F(x_k,p)\mid p\in P\}.
$$

The pixel score is the mean squared distance to the $\kappa$ nearest gallery features:

$$
d(y,p) = \frac{1}{\kappa}\sum_{f\in N_\kappa(F(y,p))} \lVert f-F(y,p)\rVert^2.
$$
:::

$K$ counts images and $\kappa$ counts pixel features. The paper uses $K = 50$ on MVTec AD, $K = 1$ on STC, and $\kappa = 1$ everywhere. The pixel map is smoothed by a Gaussian filter with $\sigma = 4$. The search is not restricted to the same position, so the images need not be aligned explicitly. The image score comes from the pooled descriptor, not from the pixel map.

The two stages in NumPy, on features that are already extracted. Limiting $K$ and $\kappa$ to the size of the set is a choice of this sketch.

```python
import numpy as np


def sq_dists(a, b):
    """Squared Euclidean distances between the rows of a [n, d] and b [m, d]."""
    d2 = (a * a).sum(1)[:, None] + (b * b).sum(1)[None, :] - 2.0 * a @ b.T
    return np.maximum(d2, 0.0)  # rounding can give tiny negative values


def spade(test_global, test_pixels, train_global, train_pixels, K=50, kappa=1):
    """test_global [g], test_pixels [P, d], train_global [N, g],
    train_pixels [N, P, d]. Returns image score, pixel scores [P], indices."""
    if min(K, kappa, len(train_global)) < 1:
        raise ValueError("K, kappa and the training set must not be empty")

    # Stage 1: retrieve images by their pooled descriptors.
    d2 = sq_dists(test_global[None], train_global)[0]
    nearest = np.argsort(d2, kind="stable")[:K]
    image_score = d2[nearest].mean()

    # Stage 2: all positions of the retrieved images form one gallery.
    gallery = train_pixels[nearest].reshape(-1, train_pixels.shape[-1])
    pd2 = sq_dists(test_pixels, gallery)
    k = min(kappa, len(gallery))
    pixel_scores = np.partition(pd2, k - 1, axis=1)[:, :k].mean(axis=1)
    return image_score, pixel_scores, nearest
```

The paper does not fix the following points, so an implementation has to choose them:

- How the $28 \times 28$ and $14 \times 14$ maps are resampled before concatenation, and the size of the grid $P$.
- How the score map is upsampled, and whether the Gaussian filter runs before or after that.
- How the border outside the $224 \times 224$ crop is scored when metrics are computed at $256 \times 256$.
- The values of the image threshold $\tau$ and the pixel threshold $\theta$. No value or rule is given.
- The pixel scores of images that stage 1 passes as normal. The paper describes stage 2 for images labelled anomalous, so an implementation that reports pixel metrics can compute the map for every image.

**Training.** There is no loss, optimiser or epoch. Fitting extracts and stores the features of every normal training image; at test time only the test image passes through the network. The reference set is the normal training set of one class of MVTec AD. For STC the paper does not say whether there is one set or one per scene. No anomalous image is used. No validation split is described, and the paper does not say how $K$, $\kappa$, $\sigma$ and the layers were chosen. The layer choices are compared on MVTec AD test results (Table 6).

On MVTec AD, class average, with $K = 50$ and $\kappa = 1$: image AUROC 85.5 % (Table 1), pixel AUROC 96.0 % (Table 2) and PRO 91.7 %, integrated up to a false-positive rate of 0.3 (Table 3).

**Complexity.** Stage 1 grows linearly with the number of normal images. Stage 2 searches $K \cdot |P|$ features for each test location; restricting it to the retrieved images limits that cost. On a $56 \times 56$ grid, an implementation choice, $K = 50$ gives 156,800 gallery vectors. The paper reports no running time or memory. Defard et al. measure 7.10 s per image on an Intel i7-4710HQ CPU (serial implementation, MVTec AD), with 1.4 GB of memory on MVTec AD and 37.0 GB on STC (Tables VII and VIII). Roth et al. measure 0.66 s per image on their GPU (Table 5). The two times come from different hardware and cannot be compared.

# Implementations

The paper names no code repository. The listed repository is a community implementation that differs from the paper at the pinned commit: the default `top_k` is 5 instead of 50, distances are not squared, and each feature level gives its own score map instead of one concatenated feature.

# Assessment

**Novelty.**

- Adds localisation to image-level nearest-neighbour detection (DN2): pixel features of the test image are matched to pixel features of the retrieved normal images.
- Matches against a gallery pooled from $K$ images instead of aligning the test image to one normal image. The paper argues that one image may not match every normal part of a complex object.
- Concatenates three levels of the ResNet pyramid for each pixel, combining resolution with context.

**Strengths.**

- Needs no training: a frozen backbone and two nearest-neighbour searches.
- PRO on MVTec AD is 91.7 % with all three levels, against 89.4 % ($14 \times 14$), 89.6 % ($28 \times 28$) and 87.7 % ($56 \times 56$) with one level (Table 6, class average).
- Retrieving near images matters, more so on a class with much variation between images. Ten nearest images give 91.4 against 89.2 for ten random ones on the MVTec AD average, and 86.3 against 73.2 on Grid (Table 7; the paper does not name the metric).
- On STC, trained on about 5000 images and tested on every fifth frame with $K = 1$, pixel AUROC is 89.9 % and image AUROC 71.9 % (Tables 4 and 5). The ITAE baseline has 72.5 % at image level.

**Limitations.**

- The pixel stage is an exhaustive nearest-neighbour search and is slow. The paper says so and names PatchMatch as a possible speed-up, which it does not implement.
- The gallery carries no position. An anomaly that resembles a normal patch elsewhere, such as a misplaced part, can score low.
- The best level differs between classes: in 8 of 15 MVTec AD classes one single level gives a higher PRO than the combination (Table 6).
- On MVTec AD with random rotation and random crop, a protocol of Defard et al., SPADE has pixel AUROC 87.2 % and PRO 69.0 % (Table VI of that paper). Its own paper reports 96.0 % and 91.7 % without these changes.

# References

1. Cohen, N., & Hoshen, Y. *Sub-Image Anomaly Detection with Deep Pyramid Correspondences.* arXiv 2005.02357, 2020. [arxiv](https://arxiv.org/abs/2005.02357)
2. Defard, T., Setkov, A., Loesch, A., & Audigier, R. *PaDiM: a Patch Distribution Modeling Framework for Anomaly Detection and Localization.* ICPR Workshops, 2021. [arxiv](https://arxiv.org/abs/2011.08785)
3. Roth, K., Pemula, L., Zepeda, J., Schölkopf, B., Brox, T., & Gehler, P. *Towards Total Recall in Industrial Anomaly Detection.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2106.08265)
4. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *MVTec AD: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [cvf](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
