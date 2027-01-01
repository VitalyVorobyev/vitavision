---
paper_id: dosovitskiy2015-flownet
title: "FlowNet: Learning Optical Flow with Convolutional Networks"
authors: ["A. Dosovitskiy", "P. Fischer", "E. Ilg", "P. Häusser", "C. Hazırbaş", "V. Golkov", "P. van der Smagt", "D. Cremers", "T. Brox"]
year: 2015
url: https://arxiv.org/pdf/1504.06852
created: 2027-01-01
relevant_atlas_pages: [optical-flow, horn-schunck, fcn-semantic-segmentation, convolutional-neural-network, raft]
---

Cache edition note: the cached PDF is arXiv 1504.06852**v2** (4 May 2015), 13 pages: paper (pp. 1-8), references (pp. 9-10), supplementary material (pp. 11-13). It is not the ICCV 2015 proceedings file (DOI 10.1109/iccv.2015.316), and the two were not compared, so wording, numbers and numbering may differ. The author order on the cached title page is Fischer, Dosovitskiy, Ilg, Häusser, Hazırbaş, Golkov, van der Smagt, Cremers, Brox, with Fischer, Dosovitskiy and Ilg marked as equal contributors; the frontmatter follows `docs/papers/index.yaml` (proceedings order, Dosovitskiy first). Page numbers below are PDF pages. "Suppl." marks the supplement, whose section, figure and table numbers restart at 1. Bracketed numbers are the paper's own reference numbers.

# Setting

Dense two-frame optical flow as supervised learning: a CNN takes an image pair and predicts the $x$-$y$ flow field; it is trained end-to-end on pairs with ground-truth flow (§3, p. 3). The networks have no fully connected layers, which "allows the networks to take images of arbitrary size as input" (§5.1, p. 5). Training images are 3-channel 384×512 in Fig. 2 (p. 3).

Output: a flow field at 1/4 of the network input resolution, bilinearly upsampled to full resolution, or upsampled and refined by a variational method (§3 "Refinement", p. 4).

# Core idea

A contracting convolutional part compresses the image pair; an expanding part of "upconvolutional" layers, fed by skip connections from the contracting part and by upsampled coarser flow predictions, recovers resolution (§3, Figs. 2-3). Two contracting parts are compared: FlowNetSimple (FlowNetS), which takes the two images stacked as one 6-channel input, and FlowNetCorr (FlowNetC), which processes each image in an identical stream and combines the two feature maps with a correlation layer that has no trainable weights (§3, p. 3). Both are trained on a synthetic set, Flying Chairs, made for this purpose (§4.2).

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "we propose training CNNs end-to-end to learn predicting the optical flow field from a pair of images" (§1, p. 1); the authors state there had been no work on estimating optical flow with CNNs (§3, p. 2).
- C2: two architectures, one generic and one "including a layer that correlates feature vectors at different image locations" (Abstract).
- C3: "we generate a synthetic Flying Chairs dataset" (Abstract; §4.2).
- C4: networks trained on these data "generalize very well to existing datasets such as Sintel and KITTI, achieving competitive accuracy at frame rates of 5 to 10 fps" (Abstract).
- C5: "up to 10 image pairs per second on the full resolution of the Sintel dataset, achieving state-of-the-art accuracy among real-time methods" (§1, p. 2; the authors' claim at that time).

# Architecture (§3, §5.1, Figs. 2-3)

## Common rules (§5.1, pp. 5-6)

Nine convolutional layers, stride 2 in six of them ("the simplest form of pooling"), ReLU after each layer. Filters 7×7 in layer 1, 5×5 in layers 2 and 3, 3×3 from layer 4. The number of feature maps roughly doubles after each stride-2 layer.

## FlowNetS (Fig. 2 top)

Sizes are height × width, for a 384×512 input. Stride is derived from the sizes.

| Layer | Filter | Output size | Channels | Stride (derived) |
|---|---|---|---|---|
| input (two RGB images stacked) | | 384×512 | 6 | 1 |
| conv1 | 7×7 | 192×256 | 64 | 2 |
| conv2 | 5×5 | 96×128 | 128 | 4 |
| conv3 | 5×5 | 48×64 | 256 | 8 |
| conv3_1 | 3×3 | 48×64 | 256 | 8 |
| conv4 | 3×3 | 24×32 | 512 | 16 |
| conv4_1 | 3×3 | 24×32 | 512 | 16 |
| conv5 | 3×3 | 12×16 | 512 | 32 |
| conv5_1 | 3×3 | 12×16 | 512 | 32 |
| conv6 | 3×3 | 6×8 | 1024 | 64 |

Skip connections to the refinement part leave conv2, conv3_1, conv4_1 and conv5_1 (Figs. 2-3).

## FlowNetC (Fig. 2 bottom)

- Two identical streams, one per image: conv1 (7×7, 64), conv2 (5×5, 128), conv3 (5×5, 256).
- `corr` between the two conv3 maps: 441 channels. Fig. 2 draws a `sqrt` arrow on the correlation output; the text does not explain it.
- `conv_redir`: a 1×1 convolution on the conv3 map of the first image, 32 channels.
- Concatenation: 441 + 32 = 473 channels.
- conv3_1 (3×3, 256), conv4 (512), conv4_1 (512), conv5 (512), conv5_1 (512), conv6 (1024).
- Skip connections leave conv2 of the first-image stream, conv3_1, conv4_1 and conv5_1.

The number of parameters of the two networks is "virtually the same" (§5.3, p. 7); no count is given.

## Correlation layer (§3, pp. 3-4)

For feature maps $\mathbf{f}_1, \mathbf{f}_2 : \mathbb{R}^2 \to \mathbb{R}^c$ of width $w$, height $h$ and $c$ channels, the correlation of two patches centred at $\mathbf{x}_1$ in the first map and $\mathbf{x}_2$ in the second is

$$
c(\mathbf{x}_1, \mathbf{x}_2) = \sum_{\mathbf{o}\in[-k,k]\times[-k,k]} \big\langle \mathbf{f}_1(\mathbf{x}_1 + \mathbf{o}),\, \mathbf{f}_2(\mathbf{x}_2 + \mathbf{o}) \big\rangle \tag{1}
$$

for a square patch of size $K := 2k+1$. It is "one step of a convolution" of data with other data, so it has no trainable weights, and costs $c \cdot K^2$ multiplications. Comparing all patch pairs takes $w^2 h^2$ such computations, which the paper calls intractable. Therefore:

- a maximum displacement $d$: for each $\mathbf{x}_1$, only $\mathbf{x}_2$ in a neighbourhood of size $D := 2d+1$ around $\mathbf{x}_1$;
- strides $s_1$ (quantises $\mathbf{x}_1$ globally) and $s_2$ (quantises $\mathbf{x}_2$ within the neighbourhood).

The relative displacements are arranged as channels; the paper gives the output size as $w \times h \times D^2$ (see "Suspected misprints", item 2). The authors implemented the backward pass.

**Values (§5.1, p. 6):** $k = 0$, $d = 20$, $s_1 = 1$, $s_2 = 2$.

Derived: $k=0$ makes each term a scalar product of two single 256-vectors. With $s_2 = 2$ the offsets per axis are $-20, -18, \dots, 20$, that is 21 values and $21^2 = 441$ channels (also Suppl. Fig. 5: 21×21 patches, centre = zero displacement). The offsets are in conv3 pixels (stride 8), so the range is ±160 input pixels with a 16-pixel step. With the 1.25 test upscaling of FlowNetC this is ±128 pixels of the original image.

## Refinement part (§3 "Refinement", p. 4; Fig. 3)

An "upconvolutional" layer is unpooling followed by a convolution (footnote 1: often called deconvolution, technically convolution). Each step upconvolves the feature maps and concatenates the result with the corresponding feature map of the contracting part and with the upsampled coarser flow prediction, if there is one. Each step doubles the resolution; it is repeated 4 times.

| Step | Upconvolution channels | Concatenated with | Flow prediction made from the block |
|---|---|---|---|
| deconv5 (from conv6) | 512 | conv5_1 | flow5 |
| deconv4 | 256 | conv4_1, upsampled flow5 | flow4 |
| deconv3 | 128 | conv3_1, upsampled flow4 | flow3 |
| deconv2 | 64 | conv2, upsampled flow3 | final `prediction` |

Filter sizes are only drawn, in Fig. 3: on the first concatenated block one 5×5 box feeds the flow5 prediction and another 5×5 box is what deconv5 writes from a 1×1 position of conv6. The text states no filter size for the refinement part, and the released FlowNetC uses others (see "Code and data repositories"). Fig. 3 does not say how the flow is upsampled ("*: upsampled").

Derived, from the channel numbers of Figs. 2-3 (flow has 2 channels): the four concatenated blocks have 512+512 = 1024, 256+512+2 = 770, 128+256+2 = 386 and 64+128+2 = 194 channels.

The final prediction is at 1/4 of the input resolution. Further refinement from there "does not significantly improve the results, compared to a computationally less expensive bilinear upsampling to full image resolution" (p. 4).

## Variational refinement, "+v" (§3, p. 4)

An alternative to bilinear upsampling: the variational method of Brox and Malik [6] without its matching term. Start at the 4× downsampled resolution, use the coarse-to-fine scheme with 20 iterations to bring the flow to full resolution, then run 5 more iterations at full resolution. Image boundaries are computed with the method of Leordeanu et al. [26] and respected by replacing the smoothness coefficient with

$$
\alpha = \exp\!\big(-\lambda\, b(x,y)^{\kappa}\big),
$$

where $b(x,y)$ is the thin boundary strength resampled at the respective scale and between pixels. The values of $\lambda$ and $\kappa$, the energy itself, the pyramid factor and the split of the 20 iterations over levels are not given. The authors' description: more expensive than bilinear upsampling, gives smooth and subpixel-accurate fields. Fig. 4: on a small-motion frame the prediction changes strongly (EPE 0.89 → 0.42); on a large-motion frame large errors remain but the field is smoothed (8.11 → 6.54).

# Conventions (what is and is not fixed)

- **Flow direction and sign:** not stated. The networks "predict the $x$-$y$ flow fields directly from the images" (§3). The generator applies transformations to make "the second image in a pair and the flow field" (Suppl. §2), and the correlation takes $\mathbf{x}_1$ in the first map and $\mathbf{x}_2$ in the second. Derived reading: flow from the first image to the second. Axis orientation is not stated; the colour code is the Sintel tool's (Suppl. §1, Fig. 1).
- **Error measure:** endpoint error (EPE), "the Euclidean distance between the predicted flow vector and the ground truth, averaged over all pixels" (§5.1, p. 6), in pixels. Middlebury columns of Table 2 are headed AEE and AAE (average angular error); the paper gives no definition of the angular error and no unit for it.
- **Pyramid, warps, iterations:** no image pyramid, warping or iteration inside the networks. Only "+v" is coarse-to-fine (above).
- **Displacements leaving the image:** not stated, neither for the correlation neighbourhood at the border nor for the loss. The generator also renders occlusion regions (§4.2), and the text does not say that they are used in training.

# Training data (§4)

## Existing sets (§4.1, Table 1)

| Data set | Frame pairs | Pairs with ground truth | Density per frame | Paper's remarks |
|---|---|---|---|---|
| Middlebury [2] | 72 | 8 | 100% | displacements typically below 10 px |
| KITTI [14] | 194 | 194 | ~50% | large displacements, one special motion type; laser ground truth assumes a rigid scene; no sky |
| Sintel [7] | 1,041 | 1,041 | 100% | rendered; Clean and Final (motion blur, fog) versions, 1,041 pairs each |
| Flying Chairs | 22,872 | 22,872 | 100% | this paper |

## Flying Chairs (§4.2, Suppl. §2)

- **Backgrounds:** 964 Flickr images of 1024×768, categories city (321), landscape (129), mountain (514), non-commercial public licence, code framework of Hays and Efros [18].
- **Foreground:** chair renderings of Aubry et al. [1]; very similar chairs removed, leaving 809 chair types with 62 views each (31 azimuth × 2 elevation angles).
- **First image:** number of chairs uniform in [16; 24]; types and viewpoints uniform; locations uniform over the whole image; size in pixels Gaussian with mean 200 and standard deviation 200, clamped to [50, 640].
- **Motion:** affine transformations, a composition of zoom, rotation and translation, for the background and for the chairs; the chair transformations are relative to the background's (interpretable as camera and object motion). The second image, the flow and the occlusion map are rendered from these.
- **Crops:** images are cut into 4 quarters of 512×384 (Suppl. §2: each generated image is cut, giving 4 pairs; see "Suspected misprints", item 3).
- **Total:** 22,872 pairs, backgrounds re-used; "this size is chosen arbitrarily" (§4.2). Split: 22,232 training, 640 test (§5.1).

**Parameter distributions (Suppl. §2, Table 1).** Gaussian sampling gave too few small displacements, so each parameter is drawn from a mixture more peaked at zero. With $\gamma \sim \mathcal{N}(\mu,\sigma)$ and $\beta$ Bernoulli with $P(\beta=1)=p$,

$$
\xi = \beta \cdot \max\!\big(\min(\mathrm{sign}(\gamma)\cdot|\gamma|^{k},\, b),\, a\big) + (1-\beta)\cdot \mu ,
$$

written $G(k,\mu,\sigma,a,b,p)$. Here $k$ is an exponent, not the patch radius of Eq. 1.

| Parameter | $k$ | $\mu$ | $\sigma$ | $a$ | $b$ | $p$ |
|---|---|---|---|---|---|---|
| Translation, background | 4 | 0 | 1.3 | −40 | 40 | 1 |
| Rotation, background | 2 | 0 | 1.3 | −10 | 10 | 0.3 |
| Zoom, background | 2 | 1 | 0.1 | 0.93 | 1.07 | 0.6 |
| Translation, chairs | 3 | 0 | 2.3 | −120 | 120 | 1 |
| Rotation, chairs | 2 | 0 | 2.3 | −30 | 30 | 0.7 |
| Zoom, chairs | 2 | 1 | 0.18 | 0.8 | 1.2 | 0.7 |

Units are not given. The aim was to "roughly match the displacement distribution of Sintel" (Suppl. Fig. 2; histograms cut at 150 px, Sintel's maximum flow about 450 px). With all parameters drawn from plain Gaussians the networks "still work, but are less accurate"; the dataset parameters were not studied in detail (Suppl. §2).

## Augmentation (§4.3, p. 5)

Online, on the GPU. The authors found it "crucial to avoid overfitting". The same strong geometric transformation is applied to both images, plus a smaller relative transformation between them; the flow field is adapted accordingly.

| Augmentation | Range |
|---|---|
| translation ($x$ and $y$) | [−20%, 20%] of the image width |
| rotation | [−17°, 17°] |
| scaling | [0.9, 2.0] |
| additive Gaussian noise | sigma uniform in [0, 0.04] |
| contrast | [−0.8, 0.4] |
| multiplicative colour change per RGB channel, per image | [0.5, 2] |
| gamma | [0.7, 1.5] |
| additive brightness | Gaussian with sigma 0.2 |

The ranges of the relative transformation, the intensity scale and the definition of the contrast change are not given.

# Training procedure (§5.1, p. 6)

- Loss: EPE. No formula, and no statement on losses or weights for flow5, flow4 and flow3.
- Framework: modified Caffe [20]. Optimiser: Adam, $\beta_1 = 0.9$, $\beta_2 = 0.999$. Mini-batch 8 image pairs.
- Learning rate: $10^{-4}$, divided by 2 every 100k iterations after the first 300k.
- FlowNetC showed exploding gradients at $10^{-4}$: start at $10^{-6}$, increase slowly to $10^{-4}$ over 10k iterations, then the schedule above.
- The total number of iterations is not given.
- Splits: Flying Chairs 22,232 train / 640 test; Sintel training set 908 train / 133 validation.
- Test-time input upscaling, fixed once per network: none for FlowNetS, factor 1.25 for FlowNetC.
- Fine-tuning ("+ft"): on Sintel Clean and Final together, learning rate $10^{-6}$, "several thousand iterations"; the iteration count is chosen on the validation split, then the whole training set is used for the same number of iterations. KITTI is not used for fine-tuning (small, sparse ground truth).

# Reported results

## Table 2 (p. 7), all rows

EPE in pixels, except the AAE columns. Values in parentheses are on data the network was trained on. "train"/"test" are the benchmark splits; "Chairs test" is the 640-pair split. Time is per frame in seconds.

| Method | Sintel Clean train | Sintel Clean test | Sintel Final train | Sintel Final test | KITTI train | KITTI test |
|---|---|---|---|---|---|---|
| EpicFlow [30] | 2.40 | 4.12 | 3.70 | 6.29 | 3.47 | 3.8 |
| DeepFlow [35] | 3.31 | 5.38 | 4.56 | 7.21 | 4.58 | 5.8 |
| EPPM [3] | - | 6.49 | - | 8.38 | - | 9.2 |
| LDOF [6] | 4.29 | 7.56 | 6.42 | 9.12 | 13.73 | 12.4 |
| FlowNetS | 4.50 | 7.42 | 5.45 | 8.43 | 8.26 | - |
| FlowNetS+v | 3.66 | 6.45 | 4.76 | 7.67 | 6.50 | - |
| FlowNetS+ft | (3.66) | 6.96 | (4.44) | 7.76 | 7.52 | 9.1 |
| FlowNetS+ft+v | (2.97) | 6.16 | (4.07) | 7.22 | 6.07 | 7.6 |
| FlowNetC | 4.31 | 7.28 | 5.87 | 8.81 | 9.35 | - |
| FlowNetC+v | 3.57 | 6.27 | 5.25 | 8.01 | 7.45 | - |
| FlowNetC+ft | (3.78) | 6.85 | (5.28) | 8.51 | 8.79 | - |
| FlowNetC+ft+v | (3.20) | 6.08 | (4.83) | 7.88 | 7.31 | - |

| Method | Middlebury train AEE | Middlebury train AAE | Middlebury test AEE | Middlebury test AAE | Chairs test | CPU time | GPU time |
|---|---|---|---|---|---|---|---|
| EpicFlow | 0.31 | 3.24 | 0.39 | 3.55 | 2.94 | 16 | - |
| DeepFlow | 0.21 | 3.04 | 0.42 | 4.22 | 3.53 | 17 | - |
| EPPM | - | - | 0.33 | 3.36 | - | - | 0.2 |
| LDOF | 0.45 | 4.97 | 0.56 | 4.55 | 3.47 | 65 | 2.5 |
| FlowNetS | 1.09 | 13.28 | - | - | 2.71 | - | 0.08 |
| FlowNetS+v | 0.33 | 3.87 | - | - | 2.86 | - | 1.05 |
| FlowNetS+ft | 0.98 | 15.20 | - | - | 3.04 | - | 0.08 |
| FlowNetS+ft+v | 0.32 | 3.84 | 0.47 | 4.58 | 3.03 | - | 1.05 |
| FlowNetC | 1.15 | 15.64 | - | - | 2.19 | - | 0.15 |
| FlowNetC+v | 0.34 | 3.92 | - | - | 2.61 | - | 1.12 |
| FlowNetC+ft | 0.93 | 12.33 | - | - | 2.27 | - | 0.15 |
| FlowNetC+ft+v | 0.33 | 3.81 | 0.50 | 4.52 | 2.67 | - | 1.12 |

**Hardware (§5.2 "Timings", p. 7):** networks trained and tested on an NVIDIA GTX Titan. DeepFlow and EpicFlow CPU times are taken from [30]; LDOF was timed on one 2.66 GHz core. The hardware behind the EPPM and LDOF GPU times and the image size of the timings are not stated in that section; §1 speaks of full Sintel resolution. The network layers used exist only for GPU.

Derived: the "+v" rows take 0.97 s longer than the raw network; 0.08 s and 0.15 s are 12.5 and 6.7 frames per second.

The supplement's video runs both networks on a notebook with a GeForce GTX 980M on 640×480 webcam images (Suppl. §4).

## The authors' reading of Table 2 (§5.2)

- Trained only on Flying Chairs, the networks perform "very well on real optical flow datasets, beating for example the well-known LDOF". From Table 2 (derived) this holds for the raw networks on Sintel Clean test, Sintel Final and KITTI train. It does not hold on Sintel Clean train (4.50 and 4.31 against 4.29) or Middlebury train (1.09 and 1.15 against 0.45).
- After Sintel fine-tuning they can outperform the real-time method EPPM on Sintel Final and KITTI at twice the speed.
- FlowNetC is better than FlowNetS on Sintel Clean, worse on Sintel Final; FlowNetS+ft+v is on par with DeepFlow on Final (7.22 against 7.21).
- "While the error rates of the networks are below the state of the art, they are the best among real-time methods" (see "Suspected misprints", item 10).
- Average EPE often favours over-smoothed solutions; the raw outputs are noisy in large smooth background regions (Fig. 7), which "+v" partly compensates.
- KITTI: strong projective motion unlike Flying Chairs; FlowNetS beats FlowNetC; Sintel fine-tuning improves KITTI, "probably because the images and motions in Sintel are more natural than in Flying Chairs".
- Flying Chairs test: FlowNetC beats FlowNetS and the raw networks beat all compared methods; the only set where "+v" makes results worse.

## Analysis (§5.3, pp. 7-8)

- A network trained only on Sintel (with augmentation, validation split held out) has roughly 1 px higher EPE on Sintel than the Chairs-trained, Sintel-fine-tuned one.
- Training on Flying Chairs without augmentation raises EPE on Sintel by roughly 2 px.
- FlowNetS generalises better to Sintel Final, FlowNetC does better on Chairs and Clean. Flying Chairs has no motion blur or fog. The authors suggest FlowNetC "slightly more overfits to the training data", in the sense of adapting to the kind of data.
- FlowNetC has more trouble with large displacements: s40+ (EPE on pixels displaced by at least 40 px) on Sintel Final is 43.3 px for FlowNetS+ft and 48 px for FlowNetC+ft (not in the tables; split not stated). One explanation offered: the maximum displacement of the correlation. The range can be increased at the cost of efficiency.

Fig. 6 (Chairs) and Fig. 7 (Sintel) are qualitative with per-frame EPE. The authors note the networks often keep fine details better than EpicFlow although their EPE is usually higher.

# Code and data repositories

The paper names **no code or data repository**. It mentions a modified Caffe [20] and gives a demo video at http://goo.gl/YmMOkR (Suppl. §4).

Outside the paper (checked 2027-01-01): the authors' group (LMB, University of Freiburg) publishes the code as an archive, not as a repository: `dispflownet-release-1.2.tar.gz` on https://lmb.informatik.uni-freiburg.de/resources/software.php, a modified Caffe whose readme calls it the release of "the ICCV 2015 versions of FlowNet and FlowNetC". Version 1.2 contains training files and weights for FlowNetS and FlowNetC, and weights for a small-displacement FlowNetS; the LICENSE file is Caffe's BSD 2-clause text. https://github.com/lmb-freiburg/dispnet-flownet-docker (not a fork, GPL-3.0, head 43c6e40fd1f8125c4dc1bbc15447afc031e914f1) holds only a Dockerfile and run scripts that download such an archive. The Flying Chairs page of the group offers the data and the train/validation splits.

The released FlowNetC training file differs from the paper: a tenth layer conv6_1 and a flow prediction at 1/64 resolution, 4×4 upconvolutions, learned 4×4 flow upsampling, 3×3 prediction filters, no `sqrt` layer. It supervises five levels with weights 0.32, 0.08, 0.02, 0.01, 0.005 from coarse to fine and divides the ground truth by 20; the paper states none of this. Derived: that layout has 39.18 M parameters, and the FlowNetS training file of the same release 38.68 M, which matches the 39.17 M and 38.67 M in sun2018-pwc-net (Table 7); the nine-layer network as drawn has fewer.

# Assumptions

1. Supervised training with dense ground-truth flow (§3-4). Hard.
2. Synthetic affine motion of rigid 2-D layers (background plus chairs) is enough to learn a flow estimator that transfers; shown empirically on Sintel and KITTI (§6).
3. For FlowNetC, true displacements within the correlation range are matched directly; larger ones are outside it (§5.3).
4. Test images statistically close enough to augmented training data; motion blur and fog are absent from Flying Chairs (§5.3).

# Failure regime

- Noisy, non-smooth output in large smooth background regions (§5.2).
- Small motions: raw Middlebury errors are several times those of the variational methods (Table 2).
- Large displacements, more for FlowNetC (§5.3).
- Data unlike Flying Chairs (KITTI projective motion; Sintel Final blur and fog) (§5.2-5.3).
- Without augmentation, overfitting (§4.3, §5.3).

# Numerical sensitivity

- FlowNetC training is unstable at the initial learning rate without warm-up (§5.1).
- Test-time input scale changes accuracy; "the optimal scale depends on the specific dataset" (§5.1).
- Average EPE favours over-smoothed fields (§5.2).

# Parameters

| Parameter | Value | Where |
|---|---|---|
| correlation $k$, $d$, $s_1$, $s_2$ | 0, 20, 1, 2 | §5.1 |
| correlation channels / redirect channels | 441 / 32 | Fig. 2 |
| contracting layers / stride-2 layers | 9 / 6 | §5.1 |
| output stride of the network | 4 | §3 |
| Adam $\beta_1$, $\beta_2$ | 0.9, 0.999 | §5.1 |
| batch | 8 pairs | §5.1 |
| learning rate | 1e−4, halved every 100k after 300k | §5.1 |
| FlowNetC warm-up | 1e−6 → 1e−4 over 10k iterations | §5.1 |
| fine-tuning rate | 1e−6 | §5.1 |
| test upscaling | FlowNetS 1, FlowNetC 1.25 | §5.1 |
| "+v" iterations | 20 coarse-to-fine, then 5 at full resolution | §3 |

# Applicability

- Use when: dense flow is needed at several frames per second on a GPU and moderate accuracy is acceptable (the paper's positioning, §5.2).
- Don't use when: sub-pixel accuracy on small motions is needed without variational refinement (Table 2, Middlebury, derived).
- Compared against: EpicFlow, DeepFlow, EPPM, LDOF (Table 2).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| fcn-semantic-segmentation | "Our approach integrates ideas from both works" (Long et al. [28] and Dosovitskiy et al. [9]); "Unlike Long et al., we 'upconvolve' not just the coarse prediction, but the whole coarse feature maps" (§3) | feeds_into (authored on fcn-semantic-segmentation, target this model) | medium | Intellectual lineage of the expanding part. [9] has no page and is not registered. |
| horn1981-horn-schunck / horn-schunck | "Variational approaches have dominated optical flow estimation since the work of Horn and Schunck [19]" (§2) | none | high | Named only as the origin of the variational line; the paper does not run, compare with or replace Horn-Schunck itself. |
| brox2004-warping | listed among "Many improvements have been introduced" [29, 5, 34] (§2) | none | high | The "+v" step uses Brox and Malik [6], another paper, and is optional post-processing. |
| LDOF, Brox and Malik [6] (not registered) | "we use the variational approach from [6] without the matching term" (§3); compared in Table 2 | none (no id) | high | Component of "+v" and baseline. |
| DeepFlow [35], EpicFlow [30] (not registered) | DeepFlow "does not perform any learning and all parameters are set manually"; the paper's networks "do not require any handcrafted methods for aggregation, matching and interpolation" (§2) | none (no id) | high | Baselines. |
| EPPM [3] (not registered) | "the competing real-time method" (§5.2) | none (no id) | high | Baseline. |
| butler2012-sintel | training/validation and evaluation data (§4.1, §5) | none (data set) | high | |
| AlexNet, Krizhevsky et al. [24] | CNNs "shown to perform well on large-scale image classification" (§3) | none (background mention) | high | Page `alexnet` exists; not a named component. |

# Connections

- Builds on: Long et al. [28] (FCN), Dosovitskiy et al. [9] (upconvolution); Brox and Malik [6] and Leordeanu et al. [26] for "+v"; Aubry et al. [1] chairs; Adam [22]; Caffe [20].
- Enables: not stated. The authors find it "interesting to see how future networks perform as more realistic training data becomes available" (§6), and say that with a more realistic training set the networks "might also perform even better on other data" (§5.2).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Figs. 2-3 show flow maps of 17×40, 34×80, 68×160 and 136×320 next to a 384×512 input. For that input the strides give 12×16, 24×32, 48×64 and 96×128 (derived). The drawn sizes correspond to a 544×1280 input (derived), which is Sintel's 436×1024 enlarged by FlowNetC's test factor 1.25 (545×1280).
2. §3 gives the correlation output as $w \times h \times D^2$ with $D = 2d+1$, which is $41^2 = 1681$ channels for $d = 20$; Fig. 2 shows 441 because $s_2 = 2$. The formula omits the stride.
3. §4.2 says the Flickr images are cut into quadrants and the crops used as background, then chairs added; Suppl. §2 says pairs are generated on the 1024×768 image and then cut into 4. The chair count of 16-24 is stated for the supplement's procedure.
4. §3 "compare each patch from f1 with each path from f2": "patch".
5. §5.2 says Flying Chairs is the only set where "+v" "does not improve performance but makes things worse". In Table 2, FlowNetS+ft goes from 3.04 to 3.03.
6. §5.2 "the nets outperform all state-of-the-art methods" on Chairs holds for all FlowNet rows except FlowNetS+ft (3.04) and FlowNetS+ft+v (3.03), which are above EpicFlow (2.94).
7. §5.2 "our networks can outperform ... EPPM on Sintel Final and KITTI while being twice as fast": holds for FlowNetS+ft (7.76 and 9.1 against 8.38 and 9.2, 0.08 s against 0.2 s), not for FlowNetC+ft on Sintel Final (8.51); FlowNetC has no KITTI test value.
8. The Table 2 caption says "Average endpoint errors (in pixels)"; the two AAE columns are angular errors.
9. The `sqrt` operation in Fig. 2 is not described in the text.
10. §5.2 "error rates of the networks are below the state of the art": read literally this says the errors are lower; Table 2 shows them higher than EpicFlow on Sintel and KITTI, so accuracy below the state of the art is presumably meant. "The best among real-time methods" does not hold on Sintel Clean test, where EPPM (6.49) is below every network without "+v" (lowest 6.85), nor on Middlebury test (EPPM 0.33).

# Not stated

- Total training iterations; number of fine-tuning iterations.
- Whether intermediate predictions (flow5, flow4, flow3) are supervised, and with what weights. sun2018-pwc-net (§3) attributes a multi-scale loss to this paper; the cached version does not describe one, the released training file has one.
- Filter sizes of the refinement part (only read from Fig. 3), method of unpooling and of flow upsampling inside the network.
- Weight initialisation, input normalisation, padding.
- Handling of correlation offsets outside the feature map; any normalisation of the features or of the correlation.
- Flow sign and axis convention; unit of ground truth during training (no scaling is mentioned).
- Parameter counts, memory use, training time.
- Which KITTI edition is used. Derived: KITTI 2012, from the 194 training pairs and because EpicFlow's 3.8 on the test set is the KITTI 2012 value in sun2018-pwc-net (Table 3).
- $\lambda$, $\kappa$ and the remaining settings of the variational refinement.
- Definition of the angular error.
- How input sizes not divisible by the total stride are handled (derived: the stride of conv6 is 64).
- Whether predicted flow is divided by 1.25 after FlowNetC test upscaling.

# Atlas update plan

No learned flow model page precedes RAFT (`content/models/raft.md`). This paper warrants a model page: the first CNN for dense flow by the authors' account, two distinct architectures and a training set. No relation is confirmed, so no `Relations:` line is recorded; the proposals are in "Stated relations".

## NEW: flownet
Type: model
Category: optical flow (family `optical-flow` in `content/families.yaml`)
Primary source: this paper
- What it introduced: end-to-end supervised flow CNN; FlowNetS and FlowNetC; correlation layer (Eq. 1, $k=0$, $d=20$, $s_2=2$, 441 channels); refinement part with quarter-resolution output; Flying Chairs.
- Architecture: layer table; refinement table; label filter sizes of the refinement as read from Fig. 3.
- Assessment: Table 2 rows with splits and GTX Titan times; state that raw networks trail EpicFlow on Sintel and KITTI and lead on the Chairs test split; the two §5.3 ablations ("roughly" 1 px and 2 px).
- Implementations: the paper names no repository; the group's release is an archive (see "Code and data repositories").
- Relations (proposed): `fcn-semantic-segmentation` feeds_into (authored there); `pwc-net` feeds_into, from `sun2018-pwc-net`; no edge to `horn-schunck` or `brox-warping-flow`.
- Prerequisites candidates: optical-flow, convolutional-neural-network.

## UPDATE: optical-flow
Section: learned estimators (or equivalent)
- One or two sentences: flow regressed by a CNN from an image pair, trained on synthetic data; correlation layer as an explicit matching operation (Eq. 1).

## UPDATE: fcn-semantic-segmentation
Section: frontmatter only
- Only if the feeds_into proposal is confirmed.

# Provenance

- Title page, edition: p. 1. Introduction, claims: §1, pp. 1-2. Related work: §2, p. 2; §3 opening, pp. 2-3.
- Fig. 2, architectures; Eq. 1, correlation: p. 3. Striding, output size, refinement, Fig. 3, "+v", Fig. 4, Table 1: §3-4, p. 4.
- Data sets, Flying Chairs, augmentation: §4.1-4.3, p. 5. Network and training details: §5.1, pp. 5-6; Fig. 5, p. 6.
- Fine-tuning, results: §5.1-5.2, p. 6. Table 2, Fig. 6, timings, analysis: p. 7. Fig. 7, s40+, conclusion: pp. 8-9.
- Colour code, generator, Suppl. Table 1, Suppl. Figs. 1-2: p. 11-12. Filters, video: Suppl. §3-4, Suppl. Figs. 3-5, pp. 12-13.
