---
title: "MVSNet"
date: 2027-01-01
summary: "Multi-view stereo network that takes a reference image, source images and calibrated cameras, builds a variance cost volume by warping shared CNN features with homographies, and regresses a reference depth map with a probability map."
tags: ["deep-learning", "stereo", "dense-prediction"]
domain: depth
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
prerequisites: [dense-stereo-matching, homography, convolutional-neural-network]
failureModes: []
relations:
  - type: learned_alternative_of
    target: pixelwise-view-selection-mvs
    confidence: medium
    caution: "Compared only on Tanks and Temples and on run time, not called a replacement. MVSNet weights all views equally, without per-pixel view selection, and outputs no normals."
sources:
  primary: yao2018-mvsnet
  references:
    - schonberger2016-mvs
    - kendall2017-gcnet
    - ronneberger2015-unet
  notes: |
    §3.1 eight-layer shared 2D CNN, 32 channels, 1/4 size. §3.2 homography
    warping (Eq. 1, written here as K_i (R + t e_3^T / d) K_1^-1 with
    x_cam = R X + t), variance cost (Eq. 2), four-scale 3D encoder-decoder.
    §3.3 soft argmin (Eq. 3), four-hypothesis probability map, residual
    refinement. §3.4 L1 loss (Eq. 4), lambda = 1.0. §4.1 DTU training and
    view selection score. §4.2 filtering and fusion. §5.1 Table 1 (DTU),
    §5.2 Table 2 (Tanks and Temples), §5.3 ablations, §5.4 run time and memory.
implementations:
  - role: official
    repo: https://github.com/YoYo000/MVSNet
    commit: 3ae2cb2b72c6df58ebcb321d7d243d4efd01fbc5
    framework: tensorflow
    license: MIT
draft: false
---

# Motivation

Estimate the depth map of a reference image from several images with known cameras and a known depth range. Input: a reference image $I_1$, source images $I_2, \dots, I_N$, cameras $\{K_i, R_i, \mathbf{t}_i\}$ and an interval $[d_{min}, d_{max}]$. Output: a depth map and a probability map of the reference view, both at a quarter of the input width and height. The distinction from volumetric learned multi-view stereo is the domain of the cost volume. It lies on the frustum of the reference camera and yields one depth map per view, instead of filling a regular Euclidean grid of the scene. Depth maps of all views are then filtered and fused into a point cloud.

# Architecture

**Family & shape.** A 2D CNN, a plane sweep without learned weights, a 3D encoder-decoder and a small 2D refinement network, trained end to end. With $D$ depth hypotheses and $F = 32$ feature channels, each view gives a feature volume of size $\frac{W}{4} \times \frac{H}{4} \times D \times F$. The input width and height must be divisible by 32.

The forward pass has six stages:

1. Extract features from every image with shared weights.
2. Warp the features of every view onto $D$ fronto-parallel planes of the reference camera.
3. Merge the $N$ feature volumes into one cost volume by their variance.
4. Regularise the cost volume with 3D convolutions and apply softmax along depth.
5. Take the expected depth and record its probability.
6. Add a learned residual guided by the reference image.

**Blocks.**

*Features (§3.1).* Eight convolutional layers; layers 3 and 6 have stride 2. Each layer except the last is followed by batch normalisation and ReLU. The output has 32 channels at a quarter of the width and height.

*Differentiable homography (§3.2).* Pixel $\mathbf{x}$ of the warped map of view $i$ at depth $d$ samples the feature map $F_i$ at $\mathbf{x}' \sim H_i(d)\,\mathbf{x}$ with bilinear interpolation. The plane-induced [homography](/atlas/homography) is:

:::definition[Homography of the depth plane]
For cameras $\mathbf{x}_{cam} = R_i \mathbf{X} + \mathbf{t}_i$, with $d$ the depth in the reference camera (plane $z = d$) and $\mathbf{e}_3 = (0, 0, 1)^T$:

$$
\begin{aligned} H_i(d) &= K_i \left( R + \frac{\mathbf{t}\,\mathbf{e}_3^T}{d} \right) K_1^{-1}, \\ R &= R_i R_1^T, \qquad \mathbf{t} = \mathbf{t}_i - R\,\mathbf{t}_1. \end{aligned}
$$

$H_1(d)$ is the identity.
:::

Eq. 1 of the paper looks different: $K_i R_i \big( I - (\mathbf{t}_1 - \mathbf{t}_i)\,\mathbf{n}_1^T / d \big) R_1^T K_1^T$, with $\mathbf{n}_1$ the principal axis of the reference camera and no stated convention for $\mathbf{t}_i$. The form above follows from $\mathbf{x}_{cam} = R_i \mathbf{X} + \mathbf{t}_i$. Eq. 1 gives the same map if $\mathbf{t}_i$ is read as the negative camera centre in world coordinates, $\mathbf{n}_1$ is a world vector and the last factor is $K_1^{-1}$, which $H_1 = I$ requires. The matrices $K_i$ belong to the feature maps, that is, the image calibration scaled to a quarter. An implementation has to move the principal point correctly through this scaling and any crop.

*Variance cost (§3.2).* The $N$ volumes $V_i$ are merged element-wise, with one mean $\overline{V}$ over all views:

$$
C = \frac{1}{N} \sum_{i=1}^{N} \left( V_i - \overline{V} \right)^2
$$

The reference view gets no special weight. $C$ is defined for any $N$, does not depend on view order and is zero for equal features. It equals the sum of squared differences over all ordered pairs of views divided by $2N^2$.

The homography, the warp and the variance in NumPy, with integer pixel coordinates at pixel centres:

```python
import numpy as np

def homography(K1, R1, t1, Ki, Ri, ti, d):   # x_cam = R X + t, plane z = d
    R = Ri @ R1.T
    t = ti - R @ t1
    return Ki @ (R + np.outer(t, [0, 0, 1]) / d) @ np.linalg.inv(K1)

def warp(F, H, tol=1e-6):                    # sample F (h, w, c) at H x, d > 0
    h, w = F.shape[:2]
    v, u = np.mgrid[0:h, 0:w]
    q = np.stack([u, v, np.ones_like(u)], -1) @ H.T
    front = q[..., 2] > 0
    xy = q[..., :2] / np.where(front, q[..., 2], 1)[..., None]
    x, y = xy[..., 0], xy[..., 1]
    ok = front & (x >= -tol) & (x <= w-1+tol) & (y >= -tol) & (y <= h-1+tol)
    x, y = np.clip(x, 0, w-1), np.clip(y, 0, h-1)
    x0, y0 = np.minimum(x.astype(int), w-2), np.minimum(y.astype(int), h-2)
    a, b = (x - x0)[..., None], (y - y0)[..., None]
    top = (1-a) * F[y0, x0] + a * F[y0, x0+1]
    bot = (1-a) * F[y0+1, x0] + a * F[y0+1, x0+1]
    return (1-b) * top + b * bot, ok

def variance_cost(V, ok):                    # V (N, h, w, c), ok (N, h, w)
    m = ok[..., None]
    n = np.maximum(m.sum(0), 1)
    mean = (V * m).sum(0) / n
    return ((V - mean)**2 * m).sum(0) / n, ok.sum(0) >= 2
```

The mask is a convention of this code: the paper does not say what happens to samples outside a source image or behind its camera. The variance is taken over the valid views. One valid view alone gives zero variance, which looks like a perfect match, so the second return value flags cells with at least two views.

*Regularisation (§3.2).* A four-scale 3D encoder-decoder with skip connections, which the paper calls similar to a 3D version of [U-Net](/atlas/unet-segmentation). The first 3D convolution reduces the 32-channel cost volume to 8 channels, and each scale has two convolution layers. The last layer has one channel. Softmax along depth turns it into a probability volume $P$. The softmax acts on the network output, not on $C$, so the network learns the sign.

*Soft argmin (§3.3).* The depth hypotheses are uniform in $[d_{min}, d_{max}]$, and the estimate is their expectation. The paper writes it $D$, the same letter as the number of hypotheses:

$$
D = \sum_{d = d_{min}}^{d_{max}} d \cdot P(d)
$$

This is differentiable and gives continuous depth, unlike argmax.

*Probability map (§3.3).* The quality of an estimate is the sum of $P$ over the four hypotheses nearest to it. The paper does not say how this window is placed at the ends of the depth range; clamping it is an implementation choice. The expectation can fall where no hypothesis is probable. With 256 hypotheses from 425 to 935 mm, two equal narrow modes at 500 and 800 mm give $D = 650$ mm and a probability of zero. The probability map exposes this case.

*Refinement (§3.3).* The initial depth map, scaled to $[0, 1]$, is concatenated with the resized reference image into four channels. Three 32-channel 2D convolution layers and one 1-channel layer predict a residual. The last layer has no batch normalisation or ReLU, so the residual can be negative. The sum is converted back to depth.

*View selection (§4.1).* Each image pair is scored over the sparse points $\mathbf{p}$ tracked in both views, with camera centres $\mathbf{c}_i$:

:::definition[View selection score]
$$
s(i, j) = \sum_{\mathbf{p}} \mathcal{G}\big(\theta_{ij}(\mathbf{p})\big), \qquad \theta_{ij}(\mathbf{p}) = \frac{180}{\pi} \arccos \frac{(\mathbf{c}_i - \mathbf{p}) \cdot (\mathbf{c}_j - \mathbf{p})}{\lVert \mathbf{c}_i - \mathbf{p} \rVert \, \lVert \mathbf{c}_j - \mathbf{p} \rVert}
$$

$\mathcal{G}(\theta) = \exp\!\big(-(\theta - \theta_0)^2 / (2\sigma^2)\big)$ with $\theta_0 = 5^\circ$, $\sigma = 1^\circ$ for $\theta \le \theta_0$ and $\sigma = 10^\circ$ above. The paper writes the arccos argument without the two lengths; they are needed for an angle.
:::

The depth range and the source views come from a sparse reconstruction. The paper does not state how the $N - 1$ sources are chosen from the scores.

*Filtering and fusion (§4.2).* These steps run after the network:

- Photometric filter: pixels with probability below 0.8 are outliers.
- Geometric filter: a reference pixel $p_1$ with depth $d_1$ is projected into another view and reprojected with the depth found there. The depth is two-view consistent if $\lvert p_{reproj} - p_1 \rvert < 1$ pixel and $\lvert d_{reproj} - d_1 \rvert / d_1 < 0.01$. It is kept if it is at least three-view consistent.
- Fusion: visibility-based depth map fusion. The final depth of a pixel is the average of the reprojected depths over its visible views, and the fused maps are reprojected to 3D points.

**Training.** DTU with 79 training, 18 validation and 22 evaluation scans (§4.1). Ground-truth depth maps are rendered from meshes reconstructed from the DTU point clouds. Training uses $N = 3$, $640 \times 512$ crops, 256 depths from 425 to 935 mm and 27097 samples, for about 100,000 iterations in TensorFlow on one Tesla P100. The paper does not state the optimiser, learning rate or batch size.

:::definition[MVSNet loss]
An L1 loss over the pixels with valid ground truth $d$, applied to the initial depth $\hat{d}_i$ and to the refined depth $\hat{d}_r$, with $\lambda = 1.0$ (Eq. 4):

$$
\mathcal{L} = L_1(d, \hat{d}_i) + \lambda \, L_1(d, \hat{d}_r)
$$
:::

Headline results:

- DTU, 22 evaluation scans, $N = 5$, $1600 \times 1184$, 256 depths (Table 1). Mean accuracy is 0.396 mm, mean completeness 0.527 mm and their average, called overall, 0.462 mm; lower is better. Accuracy and completeness are mean distances computed with the benchmark code. Gipuma has the better accuracy, 0.283 mm.
- DTU, same setting, f-score of the percentage metrics, higher is better (Table 1). MVSNet has 75.69 at 1 mm and 80.25 at 2 mm. The next highest values in the table are 70.64 (Gipuma, 1 mm) and 74.4 (SurfaceNet, 2 mm). The authors implement this metric after Tanks and Temples and do not state how it is averaged.
- Tanks and Temples, intermediate set, $N = 5$, $1920 \times 1056$, 256 depths, DTU model without fine-tuning (Table 2). The mean f-score of the benchmark over eight scenes, higher is better, is 43.48, against 42.14 for COLMAP. This was first among submissions before 18 April 2018.

**Complexity.** The paper reports neither a parameter count nor FLOPs. Memory grows with image size and $D$. By arithmetic, one float32 feature volume at $1600 \times 1184$ and $D = 256$ has about $9.7 \times 10^8$ elements, or 3.9 GB. DTU training and validation fit on a GTX 1080 Ti (11 GB); Tanks and Temples at original resolution uses a Tesla P100 (16 GB). Run time on the DTU evaluation set is about 4.7 s per view, about 230 s per scan (§5.4). All compared methods ran on the same machine, whose hardware is not stated.

# Implementations

The paper names no repository; the one listed carries the first author's MIT copyright, asks for this paper to be cited, targets TensorFlow on Python 2.7 and also covers R-MVSNet. It lacks the authors' own depth map filter and fusion code: its README offers a script built on `fusibile` instead, with "similar but quantitatively worse" results. Its DTU training command uses 128 depth samples, not the 256 of the paper. At the listed commit the feature extractor is a 2D U-Net with group normalisation instead of the eight-layer CNN of §3.1 (the README dates this change to March 2019), and the depth refinement is off by default.

# Assessment

**Novelty.**

- Differentiable homography warping builds the cost volume from 2D features on the reference frustum, which puts the camera geometry inside the network. The volumetric learned method SurfaceNet works on a Euclidean grid.
- A variance over views replaces a mean over views, which carries no information about feature differences. With the mean, the paper's validation loss is higher and converges more slowly (§5.3).
- 3D CNN regularisation and soft argmin, as used for stereo in GC-Net, are applied to multi-view depth.

**Strengths.**

- Higher completeness and overall quality on DTU than Camp, Furu, Tola, Gipuma and SurfaceNet (Table 1).
- One set of weights accepts any number of views; validation loss falls from 2 to 3 to 5 views for a model trained with 3 (§5.3).
- About 100 times faster than COLMAP, 5 times faster than Gipuma and 160 times faster than SurfaceNet in the authors' DTU timing (§5.4).

**Limitations.**

- Requires known cameras and a depth range. The output is a weighted mean of the hypotheses, so it cannot leave that range, and the cost volume limits resolution through memory.
- The network models no occlusion or per-view visibility. Background and occluded pixels still receive a depth and must be filtered out. Incomplete ground-truth meshes also put surfaces behind the foreground into the training depth as valid (§5.4).
- The large receptive field over-smooths boundaries. Refinement changes the validation loss little and raises the DTU f-score only from 75.58 to 75.69 (1 mm) and from 79.98 to 80.25 (2 mm) (§5.3).
- Not ahead everywhere: Gipuma is more accurate on DTU, and COLMAP scores higher on four of the eight Tanks and Temples scenes (Horse, Lighthouse, Playground, Train).

# References

1. Y. Yao, Z. Luo, S. Li, T. Fang, L. Quan. *MVSNet: Depth Inference for Unstructured Multi-view Stereo.* ECCV, 2018. [arXiv 1804.02505](https://arxiv.org/abs/1804.02505)
2. J. L. Schönberger, E. Zheng, J.-M. Frahm, M. Pollefeys. *Pixelwise View Selection for Unstructured Multi-View Stereo.* ECCV, 2016. [DOI](https://doi.org/10.1007/978-3-319-46487-9_31)
3. A. Kendall, H. Martirosyan, S. Dasgupta, P. Henry, R. Kennedy, A. Bachrach, A. Bry. *End-to-End Learning of Geometry and Context for Deep Stereo Regression.* ICCV, 2017. [arXiv 1703.04309](https://arxiv.org/abs/1703.04309)
4. O. Ronneberger, P. Fischer, T. Brox. *U-Net: Convolutional Networks for Biomedical Image Segmentation.* MICCAI, 2015. [arXiv 1505.04597](https://arxiv.org/abs/1505.04597)
