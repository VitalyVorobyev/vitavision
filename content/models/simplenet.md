---
title: "SimpleNet"
date: 2027-01-02
summary: "Anomaly detection and localisation with a frozen ImageNet CNN, a linear feature adaptor and a small discriminator trained to tell adapted features of normal images from the same features with Gaussian noise added."
tags: ["deep-learning", "dense-prediction", "local-descriptors"]
domain: anomaly-detection
tasks: [anomaly-detection, anomaly-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
params: "2.36 M adaptor weights (derived from a 1536 x 1536 linear layer) and a two-layer discriminator of unstated width, on a frozen WideResNet-50."
prerequisites:
  - visual-anomaly-detection
  - convolutional-neural-network
sources:
  primary: liu2023-simplenet
  references:
    - roth2022-patchcore
    - bergmann2019-mvtec-ad
    - batzner2023-efficientad
  notes: |
    Eqs. 1-11 and Sections 3-4 of Liu et al. (arXiv:2303.15140v2).
    Detection and localisation from Table 1, levels from Table 2,
    adaptor and loss from Table 3, running time from Section 4.6.
    Independent measurements from Tables 1, 2 and 12 of Batzner et al.
implementations:
  - role: official
    repo: https://github.com/DonaldRR/SimpleNet
    commit: 351a2b8d4e8cfc944dbccbf9bc6ceda930c6f26b
    framework: pytorch
    license: MIT
---
# Motivation

SimpleNet detects and localises anomalies after training on normal images of one category. Input: an RGB image. Output: a score map over patch positions and one score per image. It takes the patch features of [PatchCore](/atlas/patchcore), but replaces the memory bank and the nearest-neighbour search with a trained linear adaptor and a two-layer discriminator. The negative examples for the discriminator are made in feature space, by adding Gaussian noise to the adapted features. No synthetic images are used.

# Architecture

**Family & shape.** Per-position classifier on frozen CNN features. The backbone is a WideResNet-50 pretrained on ImageNet. Images are resized to $256 \times 256$ and centre-cropped to $224 \times 224$. At that size the feature grid is $28 \times 28$ for the standard layout of the network; the paper does not print it.

**Blocks.** The features of levels 2 and 3 are averaged over $3 \times 3$ neighbourhoods, resized to the larger map and concatenated into 1536 channels, giving $o_{h,w}$ at each position. The adaptor $G_\theta$ is one linear layer from 1536 to 1536 channels without bias. The discriminator $D_\psi$ is a linear layer, batch normalisation, a leaky ReLU with slope 0.2 and a linear layer with one output. Its output is a normality score: positive means normal.

Noise is added to the adapted features during training only, independently per position and channel:

$$
q_{h,w}=G_\theta(o_{h,w}),\qquad q^-_{h,w}=q_{h,w}+\epsilon,\quad \epsilon\sim\mathcal N(0,\sigma^2 I),\ \sigma=0.015
$$

:::definition[Truncated L1 loss]
The loss of one position asks for a score of at least $th^+$ on the adapted feature and at most $th^-$ on the noisy one:

$$
l_{h,w}=\max\big(0,\,th^+-D_\psi(q_{h,w})\big)+\max\big(0,\,-th^-+D_\psi(q^-_{h,w})\big),\qquad th^+=0.5,\ th^-=-0.5
$$

It is averaged over the positions and summed over the training images:

$$
\min_{\theta,\psi}\ \sum_{x^i\in\mathcal X_{train}}\frac{1}{H_0W_0}\sum_{h,w} l^i_{h,w}
$$
:::

Noise, discriminator batch and loss in NumPy. The mean over all positions of the batch is the loss above divided by the batch size.

```python
import numpy as np


def discriminator(x, p):
    """x [N, C] -> [N]. Batch normalisation uses the statistics of x."""
    h = x @ p["w1"] + p["b1"]
    h = (h - h.mean(axis=0)) / np.sqrt(h.var(axis=0) + 1e-5)
    h = p["gamma"] * h + p["beta"]
    return np.where(h > 0, h, 0.2 * h) @ p["w2"] + p["b2"]


def truncated_l1(s_normal, s_noisy, th_pos=0.5, th_neg=-0.5):
    normal = np.maximum(0.0, th_pos - s_normal)
    noisy = np.maximum(0.0, -th_neg + s_noisy)
    return (normal + noisy).mean()


def training_loss(q, p, rng, sigma=0.015):
    """q [B, H, W, C]: adapted features of normal images."""
    q = q.reshape(-1, q.shape[-1])
    q_noisy = q + rng.normal(0.0, sigma, q.shape)
    s = discriminator(np.concatenate([q, q_noisy]), p)  # one batch
    return truncated_l1(s[: len(q)], s[len(q) :])
```

The two ends of the loss, and one call on random features and weights:

```python
assert truncated_l1(np.array([0.5, 2.0]), np.array([-0.5, -3.0])) == 0.0
assert truncated_l1(np.zeros(4), np.zeros(4)) == 1.0  # constant output costs 1
rng = np.random.default_rng(0)
p = {"w1": rng.normal(0, 0.1, (64, 32)), "b1": 0.0, "gamma": 1.0, "beta": 0.0,
     "w2": rng.normal(0, 0.1, 32), "b2": 0.0}
loss = training_loss(rng.normal(size=(4, 7, 7, 64)), p, rng)
assert np.isfinite(loss) and loss >= 0.0
```

At test time the noise is removed and the negated discriminator output is the anomaly score:

$$
s_{h,w}=-D_\psi(q_{h,w}),\qquad S_{AD}=\max_{h,w}s_{h,w}
$$

The image score $S_{AD}$ is taken on the feature grid. The map is $s$ upsampled to the input size and smoothed by a Gaussian with $\sigma = 4$ pixels. This smoothing width is unrelated to the noise scale.

The following are implementation conventions:

- Pass normal and noisy features through the discriminator in one batch, as the official code does. The paper's Algorithm 1 writes two calls, with which batch normalisation standardises each half by its own statistics and removes the difference in spread that the noise creates.
- Stop the gradient at the backbone output. Score with the discriminator in evaluation mode.
- Use an odd neighbourhood size; for an even size the paper's neighbourhood formula is not a window of that size.
- Choose the epoch without test images: train a fixed number of epochs and keep the final weights.

**Training.** Only normal images are used, one model per category. Settings: Adam, learning rate 0.0001 for the adaptor and 0.0002 for the discriminator, weight decay 0.00001, batch 4, no augmentation. The paper trains for 160 epochs and does not say how the reported epoch was chosen. The official code (commit 351a2b8, settings of `run.sh`) evaluates the model on the test images after every 4 epochs and keeps the weights and scores with the highest image AUROC. Batzner et al. (EfficientAD, §4 and Appendix B.6) used an earlier commit of it. They state that they reproduce the official results, that the code reports the maximum of repeated evaluations on all test images, and that they therefore evaluate the final trained model instead. Their value is 98.2% image AUROC on MVTec AD, against 99.6% in the SimpleNet paper. The paper's values on MVTec AD, mean over 15 categories with a $224 \times 224$ crop, are 99.6% image AUROC and 98.1% pixel AUROC (Table 1). The paper reports no PRO.

**Complexity.** The adaptor has 2.36 M weights, derived from its size. The authors report 77 FPS on an RTX 3080 Ti; input size and batch size are not stated. Batzner et al. measured 12 ms per image, and 194 images per second at batch 16, on an RTX A6000 (Table 1).

# Implementations

The repository is the one named in the paper. It differs from the paper at the pinned commit:

- `run.sh` resizes to 329, crops to 288 and uses batch 8.
- The 1536 entries come from two average poolings along the flattened channels and neighbourhood positions, half from each level, not from joining the 512 and 1024 channels of the two levels.
- The adaptor has a bias and is trained with AdamW. The discriminator has a hidden width of 1024.
- Its PRO dilates the prediction by $5 \times 5$ pixels, so the value is not comparable with other PRO values.

# Assessment

**Novelty.**

- Keeps the patch features of PatchCore and replaces memory bank, coreset and nearest-neighbour search with a trained adaptor and discriminator.
- Makes negatives as noise on adapted features instead of drawing defects into images.
- Trains the discriminator with a truncated L1 loss with two thresholds, not with cross-entropy.

**Strengths.**

- Test time needs one pass through backbone, adaptor and discriminator, with no search over stored features: 12 ms per image on an RTX A6000 (Batzner et al., Table 1).
- In the paper's MVTec AD ablations, under the same unstated epoch choice, the default reaches 99.6% image AUROC, against 99.2% without the adaptor, 98.3% with a nonlinear adaptor and 99.4% with a cross-entropy loss (Table 3).
- In the same ablations, levels 2 and 3 together give 99.6% image AUROC, level 3 alone 99.2% (Table 2).

**Limitations.**

- The paper does not say how its reported epoch was chosen. The final model, measured by Batzner et al., has image AUROC 98.2% on MVTec AD, 87.9% on VisA and 77.6% on MVTec LOCO (Table 2), and 89.6% AU-PRO on MVTec AD up to a 30% false-positive rate (Table 12).
- One noise scale serves all categories and channels. Screw is the category whose image AUROC changes most with it (Fig. 5).
- The segmentation masks shown in the paper use a threshold chosen by F1 score for each category, which needs labelled test data (§4.7).
- For synthetic defects in image space as the alternative to feature noise, see [When to choose DRAEM over SimpleNet](/atlas/draem#when-to-choose-draem-over-simplenet).

# References

1. Liu, Z., Zhou, Y., Xu, Y., & Wang, Z. *SimpleNet: A Simple Network for Image Anomaly Detection and Localization.* CVPR, 2023. [arxiv](https://arxiv.org/abs/2303.15140)
2. Roth, K., Pemula, L., Zepeda, J., Schölkopf, B., Brox, T., & Gehler, P. *Towards Total Recall in Industrial Anomaly Detection.* CVPR, 2022. [arxiv](https://arxiv.org/abs/2106.08265)
3. Bergmann, P., Fauser, M., Sattlegger, D., & Steger, C. *MVTec AD: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [cvf](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
4. Batzner, K., Heckler, L., & König, R. *EfficientAD: Accurate Visual Anomaly Detection at Millisecond-Level Latencies.* WACV, 2024. [arxiv](https://arxiv.org/abs/2303.14535)
