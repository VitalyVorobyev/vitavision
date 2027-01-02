---
title: "U-Net"
date: 2026-05-11
summary: "Symmetric encoder-decoder fully-convolutional network for dense pixel-wise biomedical image segmentation — contracting path with channel-doubling 3×3 convs and max-pool downsampling, expansive path with up-convs and skip concatenation of cropped encoder features, trained from scratch on tens of images via heavy elastic-deformation augmentation and a distance-weighted cross-entropy loss that learns inter-instance separation borders."
tags: ["dense-prediction", "deep-learning"]
domain: segmentation
tasks: [image-segmentation]
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: encoder-decoder
params: "~31M (milesial PyTorch port at v4.0, 1-channel input, 2-class)"
prerequisites: []
failureModes: []
relations:
  - type: feeds_into
    target: mvsnet
    confidence: medium
    caution: "MVSNet describes its 3D regularisation network only as similar to a 3D version of U-Net."
  - type: feeds_into
    target: udis-plus-plus
    confidence: medium
    caution: "Composition network only; skip connections carry feature differences of a shared encoder."
  - type: feeds_into
    target: draem
    confidence: medium
    caution: "Only the second of two networks, the one that outputs the mask; the paper calls it U-Net-like."
sources:
  primary: ronneberger2015-unet
  references:
    - long2015-fcn
  notes: |
    Architecture: 23 conv layers (Section 2, Fig. 1). Contracting path =
    2×(3×3 unpadded conv + ReLU) + 2×2 max-pool stride 2, channel-doubling
    64→128→256→512→1024 at bottleneck. Expansive path = 2×2 up-conv (halving
    channels) + concatenation with cropped encoder feature map + 2×(3×3 conv
    + ReLU). Final 1×1 conv maps 64-channel features to K class scores.
    Cropping is required because of unpadded convs. Input 572×572 → output
    388×388 (Fig. 1). Overlap-tile strategy with mirror-padding for
    arbitrarily large images (Fig. 2).

    Loss (Section 3, Eq. 1 & 2): weighted cross-entropy
    E = Σ_x w(x) log p_ℓ(x)(x); weight map
    w(x) = w_c(x) + w_0 · exp(-(d_1(x)+d_2(x))² / (2σ²)),
    with paper values w_0=10, σ≈5 px. d_1, d_2 are distances to nearest
    and second-nearest cell borders.

    Training (Section 3, 3.1): SGD momentum 0.99 (high to compensate for
    effective batch size of 1), Gaussian He-style weight init with stddev
    √(2/N), example N = 9×64 = 576 for a 3×3 conv on 64 channels.
    Random elastic deformations from a 3×3 grid, displacement stddev
    10 px. Training ~10 hours on NVidia Titan 6 GB (Section 5).

    Headline numbers — ISBI 2012 EM (Table 1): warping error 0.0003529 (rank 1, Table 1 sorted by warping error),
    rand error 0.0382 (not best in rand error). ISBI 2015 cell-tracking (Table 2): IoU
    92.03% on PhC-U373 (second-best 83%), IoU 77.5% on DIC-HeLa (second-
    best 46%).
implementations:
  - role: official
    repo: https://github.com/lmb-freiburg/Unet-Segmentation
    commit: 870e50366fcdabd7401e7936d1f2a6294dba488d
    framework: caffe
    license: GPL-3.0
  - role: community
    repo: https://github.com/milesial/Pytorch-UNet
    commit: bf69aa7655c99c77b51c9c0cee7a6cc4efb85c83
    framework: pytorch
    license: GPL-3.0
    weights_url: https://github.com/milesial/Pytorch-UNet/releases/tag/v3.0
    weights_license: GPL-3.0
draft: false
---

# Motivation

Dense pixel-level semantic segmentation of 2D biomedical images — electron microscopy, phase-contrast, and DIC microscopy — assigns a class label to every pixel of an input tile of 572×572 pixels and produces a segmentation probability map at 388×388 pixels per forward pass; the spatial reduction arises directly from unpadded 3×3 convolutions applied throughout the network. The defining constraint at design time was extreme training-data scarcity: the benchmarks contain only 20–35 training images (30 fully annotated EM images; 35 and 20 partially annotated light-microscopy images), far below the thousands of annotated images typical for deep networks; the earlier sliding-window approach (Ciresan et al.) worked around this by training on patches. The central architectural contribution is a symmetric contracting–expansive U-shape in which skip connections carry the full (cropped) encoder feature maps into the decoder by concatenation — in contrast to FCN-8s, which fuses class-score maps by summation with learned 2× upsampling but has no per-stage convolutional decoder block on high-channel features. The design produces both a rich decoder that recovers fine cell-boundary detail through those concatenated feature maps and a pixel-distance-weighted cross-entropy loss that forces the network to learn separation between touching cell instances.

# Architecture

**Family & shape.** Encoder-decoder fully convolutional CNN trained from scratch on the target domain; no ImageNet pretraining is used. Weight initialisation follows a Gaussian with standard deviation $\sqrt{2/N}$ (He-style). Input tensor: 572×572×1 (single-channel grayscale tile; generally $H \times W \times C$). Output tensor: 388×388×$K$ per-pixel class probability map ($K$ = number of classes). The H/W mismatch between input and output is a direct consequence of unpadded 3×3 convolutions throughout; each such convolution reduces each spatial dimension by 2 pixels, and the overlap-tile strategy compensates at inference.

**Blocks.** The network contains 23 convolutional layers (Section 2, Figure 1) organised into three structural parts.

*Contracting path.* Four symmetric resolution levels, each consisting of 2× (3×3 unpadded conv + ReLU) followed by 2×2 max-pool with stride 2. At each downsampling step the channel count doubles: 64 → 128 → 256 → 512 → 1024 at the bottleneck. The contracting path ends at the 1024-channel bottleneck; dropout is applied at the end of the contracting path (Section 3.1).

*Expansive path.* Four symmetric levels, each consisting of an upsampling followed by a 2×2 convolution ("up-convolution", halving channels) followed by concatenation with the correspondingly cropped feature map from the contracting path, then 2× (3×3 unpadded conv + ReLU). Cropping is necessary because the unpadded convolutions in the contracting path reduce spatial size before the skip is formed; the decoder crop aligns the tensors for concatenation.

*Final layer.* A 1×1 convolution maps the 64-channel feature vector at the output resolution to $K$ class scores.

**Overlap-tile strategy** (Section 2, Figure 2): for images larger than a single tile, prediction proceeds in overlapping input tiles; missing border context is filled by mirroring the input at the boundary, making the network applicable to arbitrarily large images without retraining. The input tile size must be chosen so that every 2×2 max-pool is applied to an even-sized layer (e.g. 572 px; Section 2).

The U-Net topology as a PyTorch forward-pass outline (shapes given for the canonical 572×572 input, K=2):

```python
def unet_forward(x, enc1, enc2, enc3, enc4, bottleneck,
                 dec4, dec3, dec2, dec1, final_conv, crop):
    # Contracting path — channel-doubling at each level
    s1 = enc1(x)          # 2x conv3x3 ReLU  -> (B, 64,  568, 568)
    s2 = enc2(pool(s1))   # 2x conv3x3 ReLU  -> (B, 128, 280, 280)
    s3 = enc3(pool(s2))   # 2x conv3x3 ReLU  -> (B, 256, 136, 136)
    s4 = enc4(pool(s3))   # 2x conv3x3 ReLU  -> (B, 512,  64,  64)

    # Bottleneck + dropout
    b  = bottleneck(pool(s4))   # 2x conv3x3 ReLU  -> (B, 1024, 28, 28)

    # Expansive path — 2x2 up-conv, concat cropped skip, 2x conv3x3 ReLU
    d4 = dec4(upconv(b),  crop(s4))  # -> (B, 512,  52,  52)
    d3 = dec3(upconv(d4), crop(s3))  # -> (B, 256, 100, 100)
    d2 = dec2(upconv(d3), crop(s2))  # -> (B, 128, 196, 196)
    d1 = dec1(upconv(d2), crop(s1))  # -> (B, 64,  388, 388)

    # Final 1x1 conv -> K class scores
    return final_conv(d1)            # -> (B, K,   388, 388)
```

```mermaid
flowchart LR
    IN["572x572x1"] --> E1["enc1<br/>64ch"]
    E1 --> E2["enc2<br/>128ch"]
    E2 --> E3["enc3<br/>256ch"]
    E3 --> E4["enc4<br/>512ch"]
    E4 --> BN["bottleneck<br/>1024ch"]
    BN --> D4["dec4<br/>512ch"]
    E4 -- "crop+concat" --> D4
    D4 --> D3["dec3<br/>256ch"]
    E3 -- "crop+concat" --> D3
    D3 --> D2["dec2<br/>128ch"]
    E2 -- "crop+concat" --> D2
    D2 --> D1["dec1<br/>64ch"]
    E1 -- "crop+concat" --> D1
    D1 --> OUT["388x388xK"]
```

**Training.** Datasets: ISBI 2012 EM segmentation challenge (30 fully annotated 512×512 images, augmented by random elastic deformations); ISBI 2015 cell-tracking challenge (PhC-U373, 35 partially annotated images; DIC-HeLa, 20 partially annotated images). Loss: pixel-wise weighted cross-entropy (Section 3, Eq. 1–2); see the definition block below. Optimizer: SGD with momentum 0.99 (Section 3); the high momentum value means each weight update is dominated by the accumulated gradient history rather than the single-image gradient — this compensates for the effective batch size of 1. Effective batch size 1: training processes one large tile per update (Section 3). Weight initialisation: Gaussian with standard deviation $\sqrt{2/N}$, where for a 3×3 convolution on 64 input channels $N = 9 \times 64 = 576$ (Section 3). Data augmentation: random elastic deformations sampled from a 3×3 grid with displacements drawn from a Gaussian (standard deviation 10 px), bicubic interpolation; dropout at the end of the contracting path (Section 3.1). Training time approximately 10 hours on an NVidia Titan GPU with 6 GB memory (Section 5).

Headline metrics (paper tables):

- ISBI 2012 EM segmentation: warping error **0.0003529** (rank 1; Table 1 is sorted by warping error), rand error **0.0382** (not best in rand error) (Table 1); averaged over 7 rotated versions of the input (Section 4).
- ISBI 2015 cell-tracking — PhC-U373: IoU **92.03%** (second-best method: 83%) (Table 2).
- ISBI 2015 cell-tracking — DIC-HeLa: IoU **77.5%** (second-best method: 46%) (Table 2).

:::definition[Weighted cross-entropy loss]
Pixel-wise weighted softmax cross-entropy that simultaneously balances class frequencies and penalises mis-labelling of the narrow gaps between touching cell instances (Section 3, Eq. 1–2):

$$E = -\sum_{\mathbf{x} \in \Omega} w(\mathbf{x}) \log p_{\ell(\mathbf{x})}(\mathbf{x})$$

Written with the sign that makes it a loss to minimise; the paper prints Eq. 1 without the minus sign.

$$
w(\mathbf{x}) = w_c(\mathbf{x}) + w_0 \cdot \exp\!\left(-\frac{(d_1(\mathbf{x}) + d_2(\mathbf{x}))^2}{2\sigma^2}\right)
$$

$w_c(\mathbf{x})$ is the class-frequency balancing term; $d_1(\mathbf{x})$ and $d_2(\mathbf{x})$ are the distances to the borders of the nearest and second-nearest cell, respectively. The exponential term rises sharply in the gap between touching cells, forcing the network to predict inter-instance separation background precisely. Paper values: $w_0 = 10$, $\sigma \approx 5\text{ px}$.
:::

**Complexity.** Parameter count is not stated in the paper; `milesial/Pytorch-UNet` at v4.0 has approximately 31M parameters in a 1-channel input / 2-class configuration. Input/output sizes: 572×572 → 388×388 per Figure 1. The contracting path's four 2×2 max-pool stages accumulate a large effective receptive field at the bottleneck. FLOPs are not reported in the paper.

# Implementations

Official Fiji/ImageJ plugin with Caffe backend from the authors' lab; `milesial/Pytorch-UNet` is a widely used PyTorch port with weights trained on the Carvana car-masking dataset.

# Assessment

**Novelty.**

- Symmetric encoder-decoder with channel-doubling contracting path and channel-halving expansive path, in contrast to FCN-8s's asymmetric design that fuses class-score maps by summation with learned 2× upsampling but has no per-stage convolutional decoder block on high-channel features.
- Skip connections carry the full (cropped) encoder feature tensors into the decoder by concatenation, propagating fine-grained spatial detail (cell boundaries, membrane locations) across all resolutions — distinct from FCN's element-wise sum of low-channel ($K$-class) score maps, which carries much less fine-scale feature information into the upsampling path.
- Pixel-distance-weighted cross-entropy with $w_0 = 10$, $\sigma \approx 5\text{ px}$ (Eq. 2) to force the network to learn the narrow separation background between touching cell instances — a loss regime absent from FCN.
- Overlap-tile inference with mirror-padding allowing application to arbitrarily large images without retraining or architectural change.

**Strengths.**

- State-of-the-art on ISBI 2012 EM segmentation at publication: warping error 0.0003529, rand error 0.0382 (Table 1), a significant margin over the prior sliding-window ConvNet of Ciresan et al. (headline numbers obtained by averaging over 7 rotated versions of the input).
- Trained from scratch on 20–35 annotated images per task via heavy elastic-deformation augmentation — demonstrates the design is effective in extreme data-scarcity regimes, unlike FCN, which fine-tunes ImageNet classifiers.
- Per-tile inference covers a 388×388 output region per forward pass; tiles compose seamlessly to any image size via the overlap-tile scheme.
- Architecture transfers across imaging modalities: PhC-U373 (phase contrast), DIC-HeLa (differential interference contrast), and EM, with the best warping error on EM (Table 1) and the best IoU on PhC-U373 and DIC-HeLa (Table 2).

**Limitations.**

- Unpadded convolutions force an input/output size mismatch (572 → 388) and require the overlap-tile strategy at inference.
- A 2D network (Fig. 1 shows a single-channel input); it processes single 2D images.
- Both public implementations cited here — the official Fiji/ImageJ Caffe plugin (`lmb-freiburg/Unet-Segmentation`) and the milesial PyTorch port — carry **GPL-3.0** licenses; distributing a product that incorporates either one brings it under the GPL-3.0 terms.
- The Carvana pretrained weights distributed with `milesial/Pytorch-UNet` v3.0 are for natural-image car silhouettes and are not transferable to biomedical targets without retraining.

# References

1. O. Ronneberger, P. Fischer, T. Brox. *U-Net: Convolutional Networks for Biomedical Image Segmentation.* MICCAI, 2015. [arXiv 1505.04597](https://arxiv.org/abs/1505.04597)
2. J. Long, E. Shelhamer, T. Darrell. *Fully Convolutional Networks for Semantic Segmentation.* IEEE CVPR, 2015. [arXiv 1411.4038](https://arxiv.org/abs/1411.4038) (Immediate antecedent: U-Net inherits the fully-convolutional dense-prediction framing and extends it with a symmetric decoder and skip concatenation.)
3. K. He, X. Zhang, S. Ren, J. Sun. *Delving Deep into Rectifiers: Surpassing Human-Level Performance on ImageNet Classification.* ICCV, 2015. [arXiv 1502.01852](https://arxiv.org/abs/1502.01852) (He weight initialisation $\sqrt{2/N}$ used in U-Net training.)
