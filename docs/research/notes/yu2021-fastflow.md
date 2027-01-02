---
paper_id: yu2021-fastflow
title: "FastFlow: Unsupervised Anomaly Detection and Localization via 2D Normalizing Flows"
authors: ["J. Yu", "Y. Zheng", "X. Wang", "W. Li", "Y. Wu", "R. Zhao", "L. Wu"]
year: 2021
url: https://arxiv.org/pdf/2111.07677
created: 2027-01-02
relevant_atlas_pages: [visual-anomaly-detection, patchcore, resnet, vit, deit]
---

Cache edition note: the cached PDF is arXiv:2111.07677v2 (16 Nov 2021), 11 pages. Pages 1-7 are the main paper (§§1-5), pages 8-11 carry the supplementary material (§§6-8, Figs. 5-8, Tables 7-8) interleaved with the references. Citations in this paper are author-year. The registry gives the venue as arXiv 2021; no other published version was compared.

# Setting

Unsupervised anomaly detection and localisation (§3.1). Training sees normal images only; at test time the method decides per image whether it is abnormal and gives a score per pixel (§3.1, §4.1).

- One model per category: "we train our model for each category with its respective normal images" (§4.1).
- No anomalous image is described as used in training. No validation split, early stopping, choice of epoch or decision threshold is described. The only metric is AUROC, which needs no threshold (§4.1).
- A frozen ImageNet-pretrained backbone provides features; only the flow is trained (§4.7).

# Core idea

A normalizing flow maps the feature map of a frozen pretrained network to a standard normal distribution, with convolutional subnets in place of fully connected ones, so that the tensor keeps its two spatial dimensions (§3.3, Fig. 2). It is trained on features of normal images; at test time, features of low likelihood mark anomalies, and the per-location values form the anomaly map directly, with no patch-wise sliding window and no nearest-neighbour search (§1, §3.3, §4.2).

# Claimed contributions

From §1, p. 2 (the authors' claims).

- C1: "a 2D normalizing flow denoted as FastFlow for anomaly detection and localization with fully convolutional networks and two-dimensional loss function to effectively model global and local distribution".
- C2: "a lightweight network structure for FastFlow with the alternate stacking of large and small convolution kernels for all steps. It adopts an end-to-end inference phase and has high efficiency."
- C3: usable "as a plug-in model with various different feature extractors"; the authors state that on MVTec AD it "outperforms the previous state-of-the-art anomaly detection methods in both accuracy and reasoning efficiency".

# Feature extractor (§3.2, §4.7, Table 6)

| Backbone | Input size | Block index | Feature-map side | Flow steps |
|---|---|---|---|---|
| CaiT-M48-distilled | 448 | 40 | 28 | 20 |
| DeiT-base-distilled | 384 | 7 | 24 | 20 |
| ResNet18 | 256 | [1, 2, 3] | [64, 32, 16] | 8 |
| Wide-ResNet50-2 | 256 | [1, 2, 3] | [64, 32, 16] | 8 |

- All backbones are initialised with ImageNet-pretrained weights and frozen (§4.7).
- Vision transformers: the feature of one block only. The authors' reason is that ViT captures the relation between local patches and the global feature (§3.2).
- ResNets: the features of the last layer of each of the first three blocks go into three separate FastFlow models; each gives its own detection and localisation result, and the average is the final result (§3.2, §4.7). What exactly is averaged (log-likelihood, probability, upsampled map) is not stated.
- Channel numbers of the features are not stated. Whether the block index counts from 0 or 1 is not stated.

# 2D flow (§3.3)

## Change of variables

A bijection $f_\theta: X\to Z$ with $z=f_\theta(x)$, $x=f_\theta^{-1}(z)$, and $z\sim\mathcal N(0, I)$ (the paper prints $\mathcal N(o,I)$):

$$
p_X(x) = p_Z(z)\,\Big|\det\frac{\partial z}{\partial x}\Big| \qquad \text{(Eq. 1)}
$$

$$
\log p_X(x) = \log p_Z(z) + \log\Big|\det\frac{\partial z}{\partial x}\Big|
= \log p_Z(f_\theta(x)) + \log\Big|\det\frac{\partial f_\theta(x)}{\partial x}\Big| \qquad \text{(Eq. 2)}
$$

The paper writes neither the Gaussian density with its constants nor a training loss. Derived, for a $C\times H\times W$ feature tensor with $D=CHW$ under $\mathcal N(0,I)$:

$$
\log p_Z(z) = -\tfrac D2\log(2\pi) - \tfrac12\lVert z\rVert_2^2 ,
$$

so maximising the likelihood of normal features means minimising, up to the constant $\tfrac D2\log 2\pi$, $\tfrac12\lVert z\rVert_2^2 - \log\lvert\det \partial z/\partial x\rvert$. The text says training transforms the feature distribution into a standard normal "in a 2D manner" (§1) and that the loss function is adjusted to the 2D subnets (§3.3), without giving it.

## Stack

$X \xrightarrow{f_1} H_1 \xrightarrow{f_2} H_2 \to\cdots\xrightarrow{f_K} Z$, with the inverse run from $Z$ back to $X$. Each transformation block $f_i$ "consists of multiple steps" (§3.3). The step counts of §4.7 (20 or 8) are given per backbone; how steps group into blocks is not stated.

## Coupling step

The authors cite Dinh, Krueger and Bengio 2014 (NICE) for the affine coupling layers (§3.3):

$$
\begin{aligned}
y_a, y_b &= \mathrm{split}(y) \\
y'_a &= y_a \\
y'_b &= s(y_a)\odot y_b + b(y_a) \\
y' &= \mathrm{concat}(y'_a, y'_b)
\end{aligned}
\qquad \text{(Eq. 3)}
$$

Split and concatenation are along the channel dimension; $s(\cdot)$ and $b(\cdot)$ are outputs of neural networks (§3.3).

Fig. 2(b), "one flow step", differs from Eq. 3 (read from the figure):

1. ActNorm and a channel permutation come before the split into halves of $C/2$ channels. Neither is mentioned in the text.
2. The first subnet (Conv2d, ReLU, Conv2d, then a split into $b_1$, $s_1$) reads one half and transforms the other as $y\odot\exp(s_1)+b_1$.
3. A second subnet of the same shape reads the transformed half and transforms the first half as $y\odot\exp(s_2)+b_2$.
4. Both transformed halves are concatenated.

So the figure has an exponential on the scale and two couplings per step; Eq. 3 has neither. Which form produced the results is not stated. Derived: for Eq. 3 as printed the log-determinant of one coupling is $\sum\log\lvert s(y_a)\rvert$; with $\exp(s)$ it is $\sum s$, summed over all transformed elements. ActNorm adds its own term; the paper does not define ActNorm.

## Subnet kernels

- Subnets are fully convolutional, "in which 3×3 convolution and 1×1 convolution appear alternately" (§3.3). In Fig. 2(a) the flow alternates a "3×3 flow" step and a "1×1 flow" step; both convolutions inside one step have the step's kernel size (Fig. 2 caption). This arrangement is called "3-1" in Table 5; "3-3" uses only 3×3.
- Experiments: 3-1 for CaiT, DeiT and Wide-ResNet50-2; 3-3 for ResNet18 (§4.4).
- Hidden width of the subnets, as a "channel ratio" to "the number of channels in the input and output layers for subnet" (Table 7 caption): 0.16 for CaiT, 1.0 for Wide-ResNet50-2 (§6.1). The ratios for DeiT and ResNet18 are not stated. The authors say DifferNet and CFLOW use 2.

Derived consistency check (an inference, not a statement of the paper; it takes the Wide-ResNet50-2 stage widths 256, 512, 1024 from the usual network definition): 8 steps per scale alternating 3×3 and 1×1, one coupling per step, hidden width $C/2$, output $C$, with biases and a per-channel ActNorm, gives 41.34 M parameters for 3-1 and 74.37 M for 3-3; Table 5 has 41.3 M and 74.4 M. The same reading gives 4.66 M for ResNet18 3-3 (widths 64, 128, 256), against 4.9 M in the table, and 7.07 M for CaiT and DeiT 3-1 (width 768, 20 steps, ratio 0.16), against 14.8 M: about half. The transformer rows fit two couplings per step, as Fig. 2 draws them, with a hidden width of 64, one sixth of $C/2$ (14.81 M for 3-1, 26.61 M for 3-3), or one coupling with a hidden width of 128, one sixth of $C$ (14.79 M and 26.59 M). Two couplings per step at ratio 1.0 would give 82.65 M for Wide-ResNet50-2. No single reading of the ratio and of the number of couplings reproduces all rows, so the counts do not settle the Fig. 2 against Eq. 3 question.

# Anomaly map and image score

- Map: "we sum the two-dimensional probabilities of each channel to get the final probability map and upsample it to the input image resolution using bilinear interpolation" (§3.3). Likelihood "can be used as the anomaly score", anomalous features having lower likelihood (§3.3).
- Not stated: whether probabilities or log-probabilities are summed over channels, how low likelihood is turned into a high anomaly value (in Fig. 4 the "probability map" is drawn bright at the anomaly), any smoothing (no sigma appears), and how the image score is obtained from the map.

# Training (§4.7, §6.2)

| Item | Value |
|---|---|
| Optimiser | Adam |
| Learning rate | 1e-3 |
| Weight decay | 1e-5 |
| Epochs | 500 |
| Batch size | 32 |
| Backbone | frozen, ImageNet weights |

- Augmentation (§6.2): random horizontal flip, vertical flip and rotation "with probabilities of 0.5, 0.3 and 0.7, respectively". The authors note that some categories are not suited to strong augmentation, for example the transistor cannot be flipped upside down or rotated. The per-category choice is not listed, nor is the rotation angle.
- Learning-rate schedule, input normalisation, resizing and cropping are not stated.

Table 8 (MVTec AD, image / pixel AUROC in %):

| Backbone | without augmentation | with augmentation |
|---|---|---|
| CaiT | 99.3 / 98.4 | 99.4 / 98.5 |
| Wide-ResNet50-2 | 98.9 / 98.2 | 99.3 / 98.1 |

# Reported results

## Metric and data

AUROC at image level and pixel level (§4.1). No AU-PRO, AP or F1. No seeds or repeated runs are reported. MVTec AD (Bergmann et al. 2019): 15 categories, 10 objects and 5 textures, 5,354 images (§4.3). BTAD: 3 categories, 2,540 images (§4.3). CIFAR-10 (§4.1, §4.3).

## MVTec AD by backbone, with speed (Table 1, p. 5)

Machine used for testing: Intel Xeon E5-2680 V4 @ 2.4 GHz and NVIDIA GeForce GTX 1080 Ti (§4.2). FPS is the total rate. "A.d. time" and "A.d. params" are the inference time and parameters added on top of the backbone (§4.2, Table 1 caption). Batch size and numerical precision are not stated; input sizes are those of Table 6.

| Backbone + method | FPS | A.d. time (ms) | A.d. params (M) | Image AUROC | Pixel AUROC |
|---|---|---|---|---|---|
| CaiT-M48 + PatchCore | 2.39 | 107 | 0 | 97.9 | 96.5 |
| CaiT-M48 + CFlow | 2.76 | 42 | 10.5 | 97.7 | 96.2 |
| CaiT-M48 + FastFlow | 3.08 | 9 | 14.8 | 99.4 | 98.5 |
| DeiT-B + PatchCore | 15.45 | 39 | 0 | 96.5 | 97.9 |
| DeiT-B + CFlow | 16.91 | 34 | 10.5 | 95.6 | 97.9 |
| DeiT-B + FastFlow | 30.14 | 8 | 14.8 | 98.7 | 98.1 |
| ResNet18 + SPADE | 3.92 | 250 | 0 | - | - |
| ResNet18 + CFlow | 20.3 | 44 | 5.5 | 96.8 | 98.1 |
| ResNet18 + FastFlow | 30.8 | 27 | 4.9 | 97.9 | 97.2 |
| WRN50-2 + SPADE | 0.67 | 1481 | 0 | 96.2 | 96.5 |
| WRN50-2 + PatchCore | 5.88 | 159 | 0 | 99.1 | 98.1 |
| WRN50-2 + CFlow | 14.9 | 56 | 81.6 | 98.3 | 98.6 |
| WRN50-2 + FastFlow | 21.8 | 34 | 41.3 | 99.3 | 98.1 |

The authors claim (§4.2) "up to 10×" faster than other methods; against CFlow "1.5× speedup and 2× parameter reduction"; additional time up to 4× lower than CFlow and 10× lower than PatchCore. Read against the table (derived): in FPS only SPADE on WRN50-2 is more than 10× slower (32.5×; 7.9× on ResNet18), PatchCore is at most 3.7× slower; the additional time is 4.7× (CaiT) and 1.6× (both ResNets) below CFlow, and 11.9× (CaiT), 4.9× (DeiT) and 4.7× (WRN50-2) below PatchCore. The FPS ratio to CFlow is 1.12 (CaiT), 1.78 (DeiT), 1.52 (ResNet18) and 1.46 (WRN50-2); FastFlow has about half of CFlow's added parameters on WRN50-2 and slightly fewer on ResNet18 (4.9 against 5.5), but more on CaiT and DeiT (14.8 against 10.5). On ResNet18 and WRN50-2 CFlow has the higher pixel AUROC.

Whether the accuracy figures of the other methods in Tables 1 and 2 were produced by the authors or taken from the original papers is not stated.

## MVTec AD per category (Table 2, p. 6), FastFlow column (image, pixel)

| Category | Image | Pixel | Category | Image | Pixel |
|---|---|---|---|---|---|
| carpet | 100.0 | 99.4 | hazelnut | 100.0 | 99.1 |
| grid | 99.7 | 98.3 | metal nut | 100.0 | 98.5 |
| leather | 100.0 | 99.5 | pill | 99.4 | 99.2 |
| tile | 100.0 | 96.3 | screw | 97.8 | 99.4 |
| wood | 100.0 | 97.0 | toothbrush | 94.4 | 98.9 |
| bottle | 100.0 | 97.7 | transistor | 99.8 | 97.3 |
| cable | 100.0 | 98.4 | zipper | 99.5 | 98.7 |
| capsule | 100.0 | 99.1 | mean | 99.4 | 98.5 |

Means of the other columns as printed (image, pixel): PatchSVDD 92.1 / 95.7, SPADE* 96.2 / 96.5, DifferNet 94.9 / -, PaDiM 97.9 / 97.5, CutPaste 97.1 / 96.0, PatchCore 99.1 / 98.1, CFlow 98.3 / 98.6. The backbone behind the FastFlow column is not named in the table; 99.4 / 98.5 equals the CaiT row of Table 1 (derived).

## BTAD, pixel AUROC (Table 3)

| Category | AE MSE | AE MSE+SSIM | VT-ADL | FastFlow |
|---|---|---|---|---|
| 0 | 0.49 | 0.53 | 0.99 | 0.95 |
| 1 | 0.92 | 0.96 | 0.94 | 0.96 |
| 2 | 0.95 | 0.89 | 0.77 | 0.99 |
| mean | 0.78 | 0.79 | 0.90 | 0.97 |

The three comparison columns are "reported in VT-ADL" (§4.3). The backbone used by FastFlow on BTAD is not stated.

## CIFAR-10, AUROC in % (Table 4)

OC-SVM 58.6, KDE 61.0, l2-AE 53.6, VAE 58.3, Pixel CNN 55.1, LSA 64.1, AnoGAN 61.8, DSVDD 64.8, OCGAN 65.6, FastFlow 66.7. Backbone and input size for CIFAR-10 are not stated, nor is the origin of the comparison numbers. The protocol is described in two opposite ways (see misprints).

## Kernel ablation (Table 5), MVTec AD

| Backbone | Subnet | A.d. params (M) | Image AUROC | Pixel AUROC |
|---|---|---|---|---|
| DeiT | 3-1 | 14.8 | 98.7 | 98.1 |
| DeiT | 3-3 | 26.6 | 98.7 | 98.3 |
| CaiT | 3-1 | 14.8 | 99.4 | 98.5 |
| CaiT | 3-3 | 26.6 | 98.9 | 98.5 |
| ResNet18 | 3-1 | 2.7 | 97.3 | 96.8 |
| ResNet18 | 3-3 | 4.9 | 97.9 | 97.2 |
| WRN50-2 | 3-1 | 41.3 | 99.3 | 98.1 |
| WRN50-2 | 3-3 | 74.4 | 98.2 | 97.6 |

The authors read it as: alternating kernels help the large backbones (CaiT, WRN50-2), 3×3 only helps the small ones (DeiT, ResNet18) (§4.4).

## Hidden width (Table 7), MVTec AD

| Backbone | Ratio | Params (M) | Image AUROC | Pixel AUROC |
|---|---|---|---|---|
| CaiT | 0.16 | 14.8 | 99.4 | 98.5 |
| CaiT | 0.33 | 29.6 | 98.9 | 98.4 |
| WRN50-2 | 0.25 | 10.9 | 98.9 | 98.0 |
| WRN50-2 | 0.5 | 20.7 | 99.1 | 98.1 |
| WRN50-2 | 1.0 | 41.3 | 99.3 | 98.1 |
| WRN50-2 | 2.0 | 82.6 | 99.4 | 98.1 |

## Perturbed test set (§8)

The authors expand the MVTec AD test set fourfold with random zoom in/out (ratio 0.85), rotation (±15, unit not printed) and translation (ratio 0.15). FastFlow with CaiT reports 99.2 image and 98.1 pixel AUROC. No other method is run on this set.

## Invertibility illustration (§4.5, Fig. 4)

For one leather image the authors add noise to a region of the probability map and run the inverse flow; a new anomaly appears at that place in the generated feature map (one channel shown). Qualitative only.

# Assumptions

1. Training images are all normal (§3.1). Hard.
2. Normal and anomalous features of a frozen ImageNet backbone differ enough in likelihood under a flow fitted to normal ones (§3.1, §3.3). Hard.
3. One flow per category; no experiment trains one flow over several MVTec AD categories (§4.1).
4. Test images need not be aligned as closely as MVTec AD, on the evidence of §8 only (one backbone, synthetic perturbations). Soft.

# Failure regime

From §7, Figs. 5-7.

- Missed detections: small, unobtrusive anomalies (Fig. 5; examples on pill, toothbrush, capsule, screw). The caption says all of the method's missed detections are shown in that figure.
- False detections in background areas, for example hair and dirt (§7, Fig. 6). Some panels of Fig. 6 show defective images (read from the figure): on zipper and bottle a contour covers most of the labelled region and further contours lie in the background; on cable the map marks only a small part of the labelled region.
- Label ambiguity: the authors point to areas they judge abnormal but unlabelled ("scratch neck" for screw, "fabric interior" for zipper) and to hazelnut "print" defects labelled finely in one image and coarsely in another (§7, Fig. 7).
- Lowest per-category image AUROC: toothbrush 94.4, screw 97.8 (Table 2).
- The paper has no separate limitations section.

# Numerical sensitivity

- Eq. 3 as printed is invertible only where $s(y_a)\neq 0$; Fig. 2 uses $\exp(s)$, which is always non-zero (derived). No clamping of $s$ is stated.
- A likelihood over hundreds of channels must be handled in log space; exponentiating a sum of that size under- or overflows. How the "probabilities" of §3.3 are computed is not stated (derived).
- The input size is tied to the backbone (Table 6); the flow is convolutional, but no other resolution is tested.

# Applicability

- Use when (the authors' case): a model per product category trained from normal images, where inference speed matters and localisation is needed (§1, §4.2).
- Don't use when (derived): one model must cover many categories (not evaluated); no GPU (no CPU-only timing is given).
- Compared against: SPADE, PatchSVDD, DifferNet, PaDiM, CutPaste, PatchCore, CFlow (MVTec AD); convolutional auto-encoders and VT-ADL (BTAD).

# Stated relations

Targets are existing Atlas slugs or ids registered in `docs/papers/index.yaml`. DifferNet, CFLOW-AD, NICE, Real-NVP, Glow, CaiT, PatchSVDD, PANDA and VT-ADL have no registry entry and are named in prose. The paper positions FastFlow against DifferNet as keeping the spatial dimensions that DifferNet flattens, so that localisation becomes exact, and against CFLOW-AD as avoiding hard-coded position embeddings and window-wise testing (§2.3, §4.2).

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| patchcore | "SPADE and Patch Core perform KNN clustering between each test feature of each image patch and the gallery features of normal image patches" (§4.2); compared in Tables 1-2 | compared_with | medium | Same task and data, same backbones in Table 1. PatchCore is the older of the two, so it would host a comparison section. |
| cohen2020-spade (planned page `spade`) | same sentence (§4.2); Tables 1-2 | compared_with | low | Page not on disk yet. Table 2 attributes "SPADE*" to Reiss et al. 2021. |
| defard2021-padim (planned page `padim`) | "they estimated the multidimensional Gaussian distribution ... by calculating the mean and variance for features" (§1) | compared_with | low | Page not on disk yet. Table 2 only. |
| li2021-cutpaste (planned page `cutpaste`) | listed among "the state-of-the-art anomaly detection works" (§4.3) | none | - | Table 2 only. |
| resnet | "For ResNet, we directly use the features of the last layer in the first three blocks" (§3.2) | none | - | One of several interchangeable backbones; backbone use is not the method's idea. |
| vit, deit | "when using vision transformer (ViT) ... as the feature extractor, we only use the feature of one certain layer" (§3.2) | none | - | Same reason. |

# Connections

- Builds on: normalizing flows (Rezende and Mohamed 2015; NICE 2014; Real-NVP 2016; Glow 2018) and their use for anomaly detection in DifferNet and CFLOW-AD (§2.3); `he2016-resnet`, `dosovitskiy2020-vit`, `touvron2020-deit` as feature extractors.
- Enables: not stated.
- Refutes / supersedes: none claimed formally.

# Suspected misprints and inconsistencies

1. Fig. 2(b) against Eq. 3: exponential on the scale, ActNorm, channel permutation and a second coupling in the figure only.
2. §3.3: "$f_{2d}=f_1\circ f_2\circ f_3\circ\cdots\circ f_K$" composes in the reverse order of the arrow chain $X\xrightarrow{f_1}H_1\cdots$, which is $f_K\circ\cdots\circ f_1$ in the usual notation.
3. §3.3 prints $z\sim\mathcal N(o,I)$; the mean is evidently 0.
4. §4.1 (CIFAR-10): "we choose one of the categories as normal, and the rest as abnormal". §4.3: "one category is regarded as anomaly and other categories are used as normal data". The two protocols are opposite.
5. Table 2, "SPADE*": cited as Reiss et al. 2021, which the reference list gives as PANDA; SPADE is Cohen and Hoshen 2020, cited elsewhere for sub-image work. The asterisk is not explained.
6. Table 2, SPADE* pixel column: the 15 printed values average 96.0, the mean row says 96.5 (derived).
7. Table 2, DifferNet image column: the 15 printed values average 95.2, the mean row says 94.9 (derived). The value 99.1 in the hazelnut row is 91.1 in `rudolph2023-ast`, which gives 94.7.
8. §4.3 says the BTAD gain is "as high as 7% AUC", while VT-ADL is above FastFlow on category 0 (0.99 against 0.95); the 7 points are a difference of means.
9. §4.4 groups DeiT with the backbones where 3×3 only "has higher performance"; in Table 5 the image AUROC is equal (98.7) and the pixel AUROC differs by 0.2, and the experiments use 3-1 for DeiT.
10. §3.3 attributes the affine coupling layers to the NICE paper. NICE (arXiv:1410.8516) names an affine coupling law $a\odot b_1+b_2$, $b_1\neq 0$, as an option and uses additive coupling in its model; the affine coupling layer with $\exp(s)$, the form of Fig. 2, is that of Real-NVP (arXiv:1605.08803), which §2.3 cites. Both papers were read for this point only.
11. §4.4 announces a comparison of the kernels "under the AUC and inference speed"; Table 5 gives parameters and AUROC, no speed.
12. Table 2, row labels of three baseline columns (image AUROC): the values of CFlow and Cut Paste stand in alphabetical order of the categories and those of DifferNet in the order grid, leather, tile, carpet, wood, bottle, capsule, pill, transistor, zipper, cable, hazelnut, metal nut, screw, toothbrush, while the rows are labelled carpet, grid, leather, and so on. Checked against Table 2 of `rudolph2023-ast` (CFlow 14 of 14 compared values agree after reordering, DifferNet 13 of 14; the other is 99.1 for 91.1) and against the class table of `li2021-cutpaste`. The per-category baseline values of this table must not be quoted; the means are not affected by the order.

# Not stated

Training loss; Gaussian constants; channel numbers of the features; definition of ActNorm and of the permutation; whether one or two couplings per step and whether $\exp$ is used (text and figure differ); clamping; initialisation; hidden widths for DeiT and ResNet18; grouping of steps into blocks; how the three ResNet outputs are averaged; sign and log of the anomaly map; smoothing; image score; resizing, cropping and input normalisation; rotation angle and per-category augmentation; learning-rate schedule; how the reported epoch was chosen; random seeds; timing batch size and precision; memory use; training time; source of the baseline numbers (except BTAD); code repository.

# Atlas update plan

A model page is warranted (`fastflow`, planned for this wave). The relations above are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: fastflow
Type: model
Category: anomaly detection (the family in `content/families.yaml` that holds `patchcore`)
Primary source: this paper
- Motivation: flows for anomaly detection flatten the feature map or score windows one at a time; a convolutional flow keeps positions and scores the whole image in one pass (authors' positioning).
- Architecture: frozen backbone table (Table 6); coupling step, stating that Eq. 3 and Fig. 2 differ; alternating 3×3 and 1×1 subnets; one flow per ResNet scale.
- Training objective: Eqs. 1-2; give the negative log-likelihood as a derivation, not as the paper's formula.
- Inference: channel-wise sum and bilinear upsampling; say that sign, image score and smoothing are not given.
- Assessment: Table 1 with hardware and the meaning of "additional"; Table 5; per-category setting; failure cases of §7.
- Implementations: no repository is named in the paper. A third-party implementation needs its own licence check.
- Prerequisite candidates: visual-anomaly-detection, convolutional-neural-network, vit.

## UPDATE: visual-anomaly-detection
Section: density-estimation / flow family, decision table
- FastFlow: 2D normalizing flow on frozen CNN or ViT features, one model per category; 99.4 image / 98.5 pixel AUROC on MVTec AD with CaiT-M48 at 448 (Tables 1-2).

## UPDATE: patchcore
Section: relations
- Candidate `compared_with` fastflow (medium), after confirmation.

# Provenance

- Abstract, positioning, contributions: Abstract, §1, pp. 1-2.
- Related work: §2, pp. 2-3. Fig. 2: p. 3. Problem definition: §3.1, p. 3.
- Feature extractor: §3.2, p. 4. Eqs. 1-3, map, subnets: §3.3, p. 4.
- Data, metrics, complexity setup: §§4.1-4.2, p. 4. Table 1 and §§4.2-4.4 text: p. 5.
- Tables 2-5, §§4.4-4.5: p. 6. Figs. 3-4, Table 6, §4.7, §5: p. 7.
- Tables 7-8, §§6-8: p. 8. Figs. 5-8: pp. 9-11.
