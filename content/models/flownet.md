---
title: "FlowNet"
date: 2027-01-01
summary: "CNN that takes two frames and regresses dense optical flow at a quarter of the input resolution, trained end to end on the synthetic Flying Chairs set; the FlowNetC variant adds a correlation layer without weights."
tags: ["deep-learning", "optical-flow", "dense-prediction"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: encoder-decoder
params: "38.67M FlowNetS, 39.17M FlowNetC (PWC-Net paper, Table 7)"
prerequisites: [optical-flow, convolutional-neural-network]
failureModes: []
relations:
  - type: feeds_into
    target: pwc-net
    confidence: high
    caution: "PWC-Net takes FlowNetC's correlation as matching cost and the multi-scale loss; pyramid and warping come from classical flow."
sources:
  primary: dosovitskiy2015-flownet
  references:
    - long2015-fcn
    - sun2018-pwc-net
  notes: |
    arXiv 1504.06852v2. §3 architectures, Eq. 1 correlation layer,
    refinement and variational step. §4 data sets, Flying Chairs (also
    Suppl. §2), augmentation. §5.1 layer rules, correlation values,
    training schedule, test scale. §5.2 Table 2 results and timings.
    §5.3 ablations and large displacements. Parameter counts are from
    Table 7 of the PWC-Net paper. Statements on released code refer to
    release 1.2 of the authors' archive and to the pinned repository.
implementations:
  - role: official
    repo: https://github.com/lmb-freiburg/dispnet-flownet-docker
    commit: 43c6e40fd1f8125c4dc1bbc15447afc031e914f1
    framework: caffe
    license: GPL-3.0
  - role: community
    repo: https://github.com/ClementPinard/FlowNetPytorch
    commit: d5f3292a738209d5f3ea450cf714265034fd033a
    framework: pytorch
    license: MIT
---

# Motivation

FlowNet takes two images and returns a dense [optical flow](/atlas/optical-flow) field, regressed by a [convolutional network](/atlas/convolutional-neural-network) that is trained end to end on pairs with ground-truth flow. The methods it is compared with, such as DeepFlow and EpicFlow, rely on handcrafted matching, aggregation or interpolation. FlowNet learns these from data, and the authors state that no earlier work estimated optical flow with CNNs. There are two variants. FlowNetSimple (FlowNetS) reads both images as one input. FlowNetCorr (FlowNetC) processes them separately and then compares their features in a correlation layer.

# Architecture

**Family & shape.** Encoder-decoder CNN without fully connected layers, so it accepts images of arbitrary size. A contracting part reduces the resolution by 64. An expanding part of "upconvolutional" layers brings the flow back to $1/4$ of the input resolution. The $x$ and $y$ flow maps are then upsampled bilinearly, or refined by a variational method. The paper does not state the direction of the flow. The data generator and the correlation layer imply flow from the first image to the second, and the run script of the authors' group states it.

**Blocks.** The contracting part of FlowNetS has nine convolutional layers, six of them with stride 2, each followed by a ReLU. Sizes below are height × width for a $384\times512$ input.

| Layer | Filter | Output size | Channels |
|---|---|---|---|
| input, two RGB images stacked | | $384\times512$ | 6 |
| conv1 | 7×7 | $192\times256$ | 64 |
| conv2 | 5×5 | $96\times128$ | 128 |
| conv3, conv3_1 | 5×5, 3×3 | $48\times64$ | 256 |
| conv4, conv4_1 | 3×3 | $24\times32$ | 512 |
| conv5, conv5_1 | 3×3 | $12\times16$ | 512 |
| conv6 | 3×3 | $6\times8$ | 1024 |

FlowNetC runs conv1 to conv3 on each image in two identical streams. The correlation of the two conv3 maps has 441 channels. It is concatenated with a 32-channel $1\times1$ convolution of the first image's conv3 map, and the 473 channels enter conv3_1. The figure also draws a square root on the correlation output, which the text does not explain.

:::definition[Correlation layer]
$f_1$ and $f_2$ are feature maps with $c$ channels. The layer compares a patch of side $K = 2k+1$ at $x_1$ in the first map with a patch at $x_2$ in the second. It has no trainable weights and costs $cK^2$ multiplications per pair.

$$
c(x_1, x_2) = \sum_{o\in[-k,k]^2} \big\langle f_1(x_1+o),\, f_2(x_2+o) \big\rangle. \tag{1}
$$
:::

Comparing all pairs of patches is ruled out as too expensive. The second position is limited to a maximum displacement $d$ around $x_1$, and strides $s_1$ and $s_2$ subsample the positions $x_1$ and the offsets. The network uses $k = 0$, $d = 20$, $s_1 = 1$ and $s_2 = 2$. Each value is then a scalar product of two 256-vectors. The offsets per axis are $-20, -18, \dots, 20$, which gives $(2\lfloor d/s_2\rfloor+1)^2 = 441$ channels (derived). The paper states the output size as $w\times h\times D^2$ with $D = 2d+1$, which is the count without a stride.

The offsets are in conv3 cells of 8 input pixels. The range is therefore $\pm160$ px of the network input in steps of 16 px (derived). FlowNetC is tested on images enlarged by 1.25, where this is $\pm128$ px of the original image in steps of 12.8 px.

The following NumPy sketch computes the volume. The zero padding and the channel order are choices of the sketch.

```python
import numpy as np

def correlation(f1, f2, d=20, s1=1, s2=2):
    """Eq. 1 with patch radius k = 0. f1, f2: (H, W, C).
    Returns the volume (h, w, n*n) and the n offsets of one axis."""
    H, W, _ = f1.shape
    r = d // s2                        # offset steps to each side
    offs = s2 * np.arange(-r, r + 1)   # offsets in feature cells
    p = s2 * r
    f2p = np.pad(f2, ((p, p), (p, p), (0, 0)))   # zeros outside the map
    a = f1[::s1, ::s1]
    out = np.empty(a.shape[:2] + (offs.size ** 2,), dtype=a.dtype)
    for i, dy in enumerate(offs):
        for j, dx in enumerate(offs):
            b = f2p[p + dy:p + dy + H, p + dx:p + dx + W][::s1, ::s1]
            out[..., i * offs.size + j] = (a * b).sum(axis=-1)
    return out, offs                   # channel i*n + j is (x, y) = (offs[j], offs[i])
```

A test with random 256-channel unit features, where the second map is a circular shift of the first, shows the limits of the sampled range. Only positions whose target lies inside the map are counted.

- An even shift inside the range peaks at its own channel at every such position.
- A shift of 22 cells has no peak.
- An odd shift falls between two channels. Random features give no peak at all. Smoothed features put the maximum on one of the two neighbouring offsets.

**Expanding part.** An upconvolutional layer is unpooling followed by a convolution. Each of four steps upconvolves the feature maps and concatenates them with the contracting-path map of the same size and, where there is one, with the upsampled coarser flow. Each step doubles the resolution.

| Upconvolution | Channels | Concatenated with | Size for $384\times512$ |
|---|---|---|---|
| deconv5, from conv6 | 512 | conv5_1 | $12\times16$ |
| deconv4 | 256 | conv4_1, flow5 | $24\times32$ |
| deconv3 | 128 | conv3_1, flow4 | $48\times64$ |
| deconv2 | 64 | conv2 (first-image stream in FlowNetC), flow3 | $96\times128$ |

A flow prediction is made from each concatenated block: flow5, flow4, flow3 and the final output. The text gives no filter sizes for this part.

**Variational refinement (+v).** As an alternative to bilinear upsampling, a variational method of Brox and Malik without its matching term takes the network output. It runs 20 coarse-to-fine iterations starting at $1/4$ resolution and 5 more at full resolution. The smoothness weight is reduced at image boundaries:

$$
\alpha = \exp\!\big(-\lambda\, b(x,y)^{\kappa}\big),
$$

where $b$ is the boundary strength from a separate detector. The values of $\lambda$ and $\kappa$ are not given.

**Training.** The loss is the endpoint error (EPE), the Euclidean distance between predicted and true flow vectors, averaged over all pixels. The paper says nothing on losses for the coarser predictions. The optimiser is Adam ($\beta_1 = 0.9$, $\beta_2 = 0.999$) with 8 image pairs per batch. The learning rate is $10^{-4}$, halved every 100k iterations after the first 300k. FlowNetC had exploding gradients at that rate, so it starts at $10^{-6}$ and rises to $10^{-4}$ over 10k iterations. The total number of iterations is not given.

Existing data sets with ground truth were too small (8 pairs in Middlebury, 194 in KITTI, 1,041 in Sintel), so the authors made the Flying Chairs set.

| Flying Chairs | |
|---|---|
| Backgrounds | 964 Flickr images of $1024\times768$ (city, landscape, mountain) |
| Foreground | renderings of 809 chair types in 62 views each |
| Scene | a $1024\times768$ pair with 16 to 24 chairs, cut into four $512\times384$ pairs |
| Motion | affine (zoom, rotation, translation), for the background and for each chair relative to it |
| Labels | dense flow and occlusion maps, rendered |
| Size and split | 22,872 pairs; 22,232 training, 640 test |

The motion parameters are drawn from distributions more peaked around zero than Gaussians, chosen to roughly match the displacements of Sintel. Augmentation is applied online: a strong geometric transformation of both images (translation up to 20 % of the width, rotation up to 17°, scaling 0.9 to 2.0), a smaller relative one between them, additive noise, and changes of brightness, contrast, colour and gamma. Without augmentation the EPE on Sintel rises by roughly 2 px.

Fine-tuning (+ft) uses the Sintel Clean and Final training sets together, at a learning rate of $10^{-6}$ for several thousand iterations. The iteration count is chosen on 133 validation pairs, with 908 for training, and then applied to the whole set.

EPE in pixels, from Table 2. Train and test are the benchmark splits, and "Chairs test" is the 640-pair split. KITTI is KITTI 2012 (derived). FlowNetC is run on inputs enlarged by 1.25, FlowNetS on the original size. The networks below are trained on Flying Chairs only:

| Method | Sintel Clean train / test | Sintel Final train / test | KITTI train / test | Chairs test | s per frame |
|---|---|---|---|---|---|
| EpicFlow | 2.40 / 4.12 | 3.70 / 6.29 | 3.47 / 3.8 | 2.94 | 16 (CPU) |
| FlowNetS | 4.50 / 7.42 | 5.45 / 8.43 | 8.26 / not reported | 2.71 | 0.08 |
| FlowNetS+v | 3.66 / 6.45 | 4.76 / 7.67 | 6.50 / not reported | 2.86 | 1.05 |
| FlowNetC | 4.31 / 7.28 | 5.87 / 8.81 | 9.35 / not reported | 2.19 | 0.15 |
| FlowNetC+v | 3.57 / 6.27 | 5.25 / 8.01 | 7.45 / not reported | 2.61 | 1.12 |

The same networks after Sintel fine-tuning:

| Method | Sintel Clean test | Sintel Final test | KITTI train / test | Chairs test | s per frame |
|---|---|---|---|---|---|
| FlowNetS+ft | 6.96 | 7.76 | 7.52 / 9.1 | 3.04 | 0.08 |
| FlowNetS+ft+v | 6.16 | 7.22 | 6.07 / 7.6 | 3.03 | 1.05 |
| FlowNetC+ft | 6.85 | 8.51 | 8.79 / not reported | 2.27 | 0.15 |
| FlowNetC+ft+v | 6.08 | 7.88 | 7.31 / not reported | 2.67 | 1.12 |

A network trained on Sintel alone has roughly 1 px higher EPE on Sintel than the one trained on Flying Chairs and then fine-tuned.

**Complexity.** The PWC-Net paper lists 38.67M parameters for FlowNetS and 39.17M for FlowNetC (its Table 7). These counts fit the released ten-layer layout (38.68M and 39.18M, derived), not the nine-layer network of the FlowNet paper. The times in the tables are for an NVIDIA GTX Titan, except EpicFlow. They were measured on Sintel, and the table gives no image size. The paper reports no FLOPs or memory use.

# Implementations

The paper names no code repository. The authors' group publishes the code as an archive, [dispflownet-release-1.2.tar.gz](https://lmb.informatik.uni-freiburg.de/resources/binaries/dispflownet/dispflownet-release-1.2.tar.gz) (1.1 GB, January 2017), linked from its [software page](https://lmb.informatik.uni-freiburg.de/resources/software.php). It is a modified Caffe under Caffe's BSD 2-clause licence, with no separate licence statement for the models, and it contains training files and weights for both variants. The Caffe repository listed here comes from the same group but holds only a Dockerfile, run scripts and sample images. Its GPL-3.0 licence covers these files, not the network code, which the Dockerfile downloads as an archive with the BSD 2-clause text. The PyTorch repository is a third-party reimplementation of both variants. The group's `flownet2` repository is FlowNet 2.0, a different model, and permits research use only.

The FlowNetC training file in release 1.2 differs from the paper. Its readme says that the papers used other loss schedules and sometimes started from earlier experiments. These are conventions of the release:

- A tenth layer conv6_1 ($3\times3$, 1024 channels) and a flow prediction at $1/64$ resolution.
- ReLUs have a slope of 0.1 for negative inputs, and the correlation output passes through one instead of a square root.
- Upconvolutions are $4\times4$, predictions $3\times3$, and the flow is upsampled by learned $4\times4$ layers.
- Five levels are supervised with an L2 distance per location. The weights from $1/64$ to $1/4$ are 0.32, 0.08, 0.02, 0.01 and 0.005.
- Ground truth is divided by 20 and the output multiplied by 20.
- The correlation is divided by the number of channels, and the feature map is padded by 20 so that offsets outside the map exist.
- The learning rate of $10^{-4}$ is halved at 300k, 400k and 500k iterations, and training stops at 600k.

The run script of the release resizes inputs to multiples of 64 and rescales the flow components by the resize ratio. The same applies to the 1.25 test enlargement: the predicted flow has to be divided by 1.25. The paper states neither step.

# Assessment

**Novelty.**

- Regresses dense flow from an image pair with a CNN trained end to end.
- Introduces a correlation layer that matches the features of two images without trainable weights.
- Takes the idea of upconvolutional refinement from [FCN](/atlas/fcn-semantic-segmentation) and from an earlier network that generates chair images. Unlike FCN it upconvolves whole feature maps, and it concatenates contracting-path features and coarser flow.
- Trains on Flying Chairs, a synthetic set made for the task. [PWC-Net](/atlas/pwc-net) later takes FlowNetC's correlation as its matching cost.

**Strengths.**

- On the held-out Flying Chairs pairs, FlowNetC (2.19 px) and FlowNetS (2.71 px) are below EpicFlow (2.94 px) without fine-tuning.
- A raw network takes 0.08 s (FlowNetS) or 0.15 s (FlowNetC) per frame on a GTX Titan.
- Trained on synthetic data only, both raw networks have lower error than LDOF, a variational method with a matching term, on Sintel Clean test, Sintel Final train and test, and KITTI train. LDOF is lower on Sintel Clean train (4.29 px against 4.50 and 4.31) and on Middlebury train (0.45 px against 1.09 and 1.15).
- FlowNetS+ft is below EPPM, the real-time baseline, on Sintel Final test (7.76 against 8.38 px) and KITTI test (9.1 against 9.2 px), at 0.08 s against 0.2 s per frame. The paper does not state the hardware behind the EPPM time.

**Limitations.**

- Error on the Sintel and KITTI benchmarks is higher than that of EpicFlow in every row of the tables above. EPPM is also lower on Sintel Clean test (6.49 px) than every network without +v.
- Small motions are inaccurate without the variational step. On the Middlebury training set FlowNetS and FlowNetC have 1.09 and 1.15 px, 0.33 and 0.34 px with +v, against 0.31 px for EpicFlow.
- The raw output is noisy in large smooth background regions.
- Large displacements are harder for FlowNetC: for motions of at least 40 px on Sintel Final, FlowNetS+ft has 43.3 px and FlowNetC+ft 48 px (split not stated). The limited correlation range is one explanation the authors offer.
- Flying Chairs has no motion blur or fog, and FlowNetC is better than FlowNetS on Sintel Clean but worse on Sintel Final. The authors read this as FlowNetC overfitting slightly more to the training data.
- The best test-time input scale depends on the data set.

# References

1. A. Dosovitskiy, P. Fischer, E. Ilg, P. Häusser, C. Hazırbaş, V. Golkov, P. van der Smagt, D. Cremers, T. Brox. *FlowNet: Learning Optical Flow with Convolutional Networks.* ICCV, 2015. [arXiv 1504.06852](https://arxiv.org/pdf/1504.06852)
2. J. Long, E. Shelhamer, T. Darrell. *Fully Convolutional Networks for Semantic Segmentation.* CVPR, 2015. [arXiv 1411.4038](https://arxiv.org/pdf/1411.4038)
3. D. Sun, X. Yang, M.-Y. Liu, J. Kautz. *PWC-Net: CNNs for Optical Flow Using Pyramid, Warping, and Cost Volume.* CVPR, 2018. [arXiv 1709.02371](https://arxiv.org/pdf/1709.02371)
