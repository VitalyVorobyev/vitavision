---
paper_id: li2021-cutpaste
title: "CutPaste: Self-Supervised Learning for Anomaly Detection and Localization"
authors: ["C.-L. Li", "K. Sohn", "J. Yoon", "T. Pfister"]
year: 2021
url: https://arxiv.org/pdf/2104.04015
created: 2027-01-02
relevant_atlas_pages: [visual-anomaly-detection, self-supervised-learning, resnet, uninformed-students]
---

Cache edition note: the cached PDF is arXiv:2104.04015v1 (8 Apr 2021), 28 pages. Pages 1-8 are the main paper, 9-11 references, 12-13 Appendix A and B, 14-28 localisation figures (Figs. 7-21). The registry gives the venue as CVPR 2021; the published version was not compared. Bracketed numbers such as [61] are the paper's reference numbers.

# Setting

One-class defect detection and localisation in high-resolution images (§1). The authors call the protocol one-class classification or semi-supervised anomaly detection (§4, footnote 2).

- Training data: normal images of one category only; one one-class classifier per category (§4).
- Output: an image-level anomaly score; with a second, patch-level model, a pixel-level map (§2.3, §2.4, Fig. 1b).
- Data set: MVTec AD [5], 10 object and 5 texture categories, 60 to 391 training images per category, pixel masks for defective test images (§4).
- The same training hyperparameters and augmentations are used for all categories (§4, A.1). The patch-level scoring strategy differs by category (A.5; see Localisation).
- No anomalous or test image is used in any training loss. No validation split, early stopping or decision threshold is described; the metric is threshold-free. A.3 says "early stopping is particularly difficult" in this setting; the reported schedule is fixed. Hyperparameter studies (Tables 7, 8) report detection AUC on the benchmark.

# Core idea

Two stages (§2). First, a network is trained to tell a normal image from the same image with a rectangle cut out of it and pasted elsewhere (CutPaste); the pretext label needs no anomaly data. Second, a Gaussian density is fitted to the network's features of normal training images, and the (negative) log-density of a test image's feature scores it (Eq. 2). For localisation the same pretext task is trained on patches and the Gaussian is evaluated densely (§2.4).

# Claimed contributions

No numbered list; the claims are in the Abstract and §1.

- C1: a new proxy task for self-supervised representation learning. "Our innovation is at designing a novel proxy task for self-supervised learning of representations." (§1, p. 1)
- C2: image-level detection from scratch. "we achieve 95.2 AUC on image-level anomaly detection, which outperforms existing works [25, 61] by at least 3.1 AUC." (§1, p. 2) The 3.1 is the distance to Patch SVDD (92.1), which is also learned from scratch; over Uninformed Students (92.5 in Table 1, pretrained teacher) the distance is 2.7 (derived).
- C3: transfer learning. "we report state-of-the-art 96.6 image-level AUC by transfer learning from an ImageNet pretrained model." (§1, p. 2)
- C4: localisation by a patch model. "a simple patch model extension can achieve 96.0 pixel-level localization AUC, which improves upon previous state-of-the-art [61] (95.7 AUC)." (§1, p. 2)
- C5: a study of augmentations and proxy tasks (§1; §5).

# How the synthetic anomaly is made

## The three steps (§2.1, p. 3)

1. Cut a small rectangle of variable size and aspect ratio from a normal training image.
2. "Optionally, we rotate or jitter pixel values in the patch."
3. Paste the patch back into an image at a random location.

The texture source is the training image itself (the same image: §3.1 says the scar variant is filled "by a patch from the same image", and Fig. 1a shows it). No external texture set and no mask noise field is used. The paste replaces pixels; no blending, feathering or opacity is described.

## CutPaste, large patch (A.2, p. 12)

The implementation "closely follows that of RandomErasing [65]" (footnote 3 points to torchvision's `RandomErasing`).

| Quantity | Value |
|---|---|
| Patch area / image area | sampled from $(0.02, 0.15)$ |
| Aspect ratio | sampled from $(0.3, 1)\cup(1, 3.3)$ |
| Source and destination | random, such that the entire patch lies inside the image |
| Colour jitter before pasting | brightness, contrast, saturation, hue, applied in sequence in random order, maximum intensity 0.1 (footnote 4: torchvision `ColorJitter`) |

Derived, for a $256\times256$ image: patch area about 1,310 to 9,830 px$^2$, side lengths about 20 to 181 px.

## CutPaste-Scar (§2.2; A.2)

A long thin rectangle ("scar", after the Cutout-style scar of [16]) filled with an image patch.

| Quantity | Value |
|---|---|
| Width | sampled from $[2, 16]$ pixels |
| Length | sampled from $[10, 25]$ pixels |
| Rotation | random in $(-45, 45)$ degrees |

Derived: these ranges allow a "scar" wider than it is long (e.g. width 16, length 10). The sentence on colour jitter follows the scar sentences in A.2 and reads as applying to the pasted patch in both variants; this is a reading, not an explicit statement.

## Probabilities and classes

- Binary task (Eq. 1): every normal sample $x$ contributes one term as it is (label 0) and one with CutPaste (label 1):
$$
\mathcal L_{CP} = \mathbb E_{x\in\mathcal X}\big\{\mathbb{CE}(g(x),0) + \mathbb{CE}(g(CP(x)),1)\big\}.
$$
$g$ is a binary classifier, $\mathbb{CE}$ cross-entropy, $\mathcal X$ the normal data. "In practice, data augmentations, such as translation or color jitter, are applied before feeding $x$ into $g$ or CP" (§2.1).
- 3-way task (§2.2): classes normal, CutPaste, CutPaste-Scar. This is the main model. Its loss is not written out.
- No probability of applying CutPaste apart from the class construction is given. The distributions inside the stated ranges (uniform or log-uniform) and the choice between the two aspect intervals are not stated.

## Resemblance to real defects (§2.2, Fig. 3)

The authors call CutPaste samples "easily distinguishable from real defects" and possibly "a crude approximation of a real anomaly distribution" (§1). Their t-SNE plots (bottle, toothbrush, screw, grid, wood) show CutPaste samples almost not overlapping real defect samples (§2.2). They conclude that CutPaste is "not a perfect simulation" and that learning to find irregularity on it generalises to unseen anomalies. They relate it to outlier exposure [23] with pseudo-anomalies from the same domain (§2.2).

# Network and training

## From scratch: ResNet-18 (§4; A.1)

- ResNet-18 [22], then an MLP projection head on top of the average pooling layer, then a last linear layer (the classifier). Depth and width of the MLP are not stated.
- Trained from scratch. Input $256\times256$.
- One-class features $f$: "the top pooled features" (§4). Derived: 512-dimensional for ResNet-18; A.5 gives 512 for the patch embeddings.

| Setting (A.1) | Value |
|---|---|
| Optimiser | SGD with momentum 0.9 |
| Learning rate | 0.03, one cycle of cosine decay [33] |
| Batch size | 64 (binary), 96 (3-way) |
| Steps | 65k, i.e. 256 "epochs" of 256 parameter updates (footnote 5; derived 65,536) |
| Weight decay (L2) | 0.00003 |
| Augmentation | random translation and colour jitter, all categories |
| Framework | TensorFlow; scikit-learn for the Gaussian estimate |

Translation range and image-level jitter strength are not stated. No stop-gradient or auxiliary loss is described.

## Pretrained: EfficientNet-B4 fine-tuned (§4.3; A.4)

- EfficientNet-B4 [55] pretrained on ImageNet, fine-tuned with the 3-way task, following the Keras fine-tuning guide.
- Stage 1: train the MLP head only for 10 epochs, learning rate 0.03, backbone frozen. Stage 2: fine-tune all layers for 64 epochs, learning rate 0.0001, batch-normalisation layers frozen.
- Batch size 24, stated as the limit for single-GPU training. Other hyperparameters as in A.1.
- Two feature choices: "Pool" and "Level-7" (Table 3). The level-7 layer is not defined further and neither dimension is stated. The input size for this backbone is not stated.

# Anomaly score: Gaussian density estimate (§2.3)

$$
\log p_{gde}(x) \propto \Big\{-\tfrac12\,(f(x)-\mu)^{\top}\Sigma^{-1}(f(x)-\mu)\Big\} \qquad \text{(Eq. 2)}
$$

$\mu, \Sigma$ are learned from normal training data. The score is a log-density, so a more anomalous image has a lower value; the anomaly score is its negative, the squared Mahalanobis distance up to a factor (derived; the sign of the reported score is not stated).

- A kernel density estimator (as in [52]) is discussed and not used: the authors say it needs many examples and can be expensive, and training sets here are small (§2.3).
- A mixture of Gaussians is mentioned as a middle ground; "We do not observe significant performance gain empirically" (footnote 1).
- Covariance regularisation, feature normalisation and whether features of augmented images enter the fit are not stated. Derived: with at most 391 training images and 512 feature dimensions, the plain sample covariance of one feature per image is rank-deficient, so Eq. 2 cannot be evaluated as written and an implementation needs a regulariser or pseudo-inverse. Checked numerically with 512-dimensional Gaussian samples: 60, 209 and 391 samples give covariance rank 59, 208 and 390, and the plain numerical inverse returns negative squared distances for held-out samples. The paper names only scikit-learn for this step (A.1), not the estimator.

# Localisation

## Image-level model with GradCAM (§4.2, Fig. 1b top)

GradCAM [51] is applied to the image-level (3-way) detector to highlight the area that affects its decision. The target quantity that is differentiated and the layer are not stated. Pixel-wise AUC 88.3 (§4.2; no per-category table).

## Patch-level model (§2.4, §4.2, A.5)

Training: crop a patch at a random location, then apply the same task to the crop (3-way for the reported results, §4.2):

$$
\mathbb E_{x\in\mathcal X}\big\{\mathbb{CE}(g(c(x)),0) + \mathbb{CE}(g(CP(c(x))),1)\big\} \qquad \text{(Eq. 3)}
$$

$c(x)$ crops a patch. As written, CutPaste acts inside the crop (derived). Whether the area ratios and scar sizes of A.2 are kept relative to the crop is not stated.

Test: embeddings are extracted densely with stride 4; each gets a Gaussian anomaly score; the score map is upsampled to $256\times256$ by "receptive field upsampling via Gaussian smoothing" following FCDD [32]: a transposed convolution with stride 4 and a single kernel whose weights are Gaussian (A.5). The Gaussian's standard deviation is not stated.

Patch size is given twice, differently:

- §4.2: "We train models of $64\times64$ patches from $256\times256$ image."
- A.5: $32\times32$ patches with stride 4 give $\big(\frac{256-32}{4}+1\big)^2 = 57\times57$ positions, a $57\times57\times512$ tensor and a $57\times57$ score map; the upsampling kernel is $32\times32$.

Derived: each size is consistent with a kernel of its own size. $57$ positions with a $32\times32$ kernel, and $49$ positions with a $64\times64$ kernel, both give $256\times256$ at stride 4; $49$ positions with a $32\times32$ kernel give $224\times224$. All numbers of A.5 therefore belong to 32. Read literally, the two sentences do not exclude each other: §4.2 gives the patch size of training ("We train models of"), A.5 the patch size of dense extraction. The paper does not state that the two sizes differ, and does not say which setting produced Table 2.

Backbone of the patch model: not named. The 512-dimensional embeddings of A.5 fit ResNet-18, and no pretrained weights are mentioned for it (derived: from scratch, as in §4).

Per-location or shared Gaussian (A.5): "Depending on the category, we find different strategies for computing score improves the performance."

- One Gaussian per location: bottle, cable, capsule, metal nut, pill, toothbrush, transistor, zipper ("aligned objects"). The authors say this captures global context and helps with missing or dislocated components.
- One Gaussian for all locations: hazelnut and screw (randomly rotated objects) and the texture categories.

How this choice was made (on which data) is not stated.

Image score from the patch model: spatial max-pooling of the score map (Fig. 1 caption and Fig. 1b). The detection tables report the image-level model, not this.

# Reported results

Which results use pretrained weights: of the authors' own models only those of Table 3 (EfficientNet-B4, ImageNet). Tables 1 and 4-8 are ResNet-18 from scratch (§4, A.1); for Table 2 see Patch-level model. Among the baselines, DOCC (VGG16) and Uninformed Students (ResNet18) use ImageNet weights, and Patch SVDD is learned from scratch (§4.1).

Metric: "AUC", image-level for detection and pixel-wise for localisation, in percent. The paper does not write "ROC". No AU-PRO, AP or F1. For the authors' runs: mean and standard error over 5 random seeds (§4.1, Table 1 caption); category means are averaged for texture, object and all.

## Detection from scratch (Table 1, p. 6), MVTec AD test

DOCC [45], U-Student [6] and P-SVDD [61] are given as "those of" the cited works, without standard errors. DOCC uses a pretrained VGG16 and U-Student a pretrained ResNet18 (§4.1). The acknowledgement thanks Yang Feng "for sharing the implementation of uninformed student"; the paper does not say whether the U-Student column was rerun. The other columns are the authors' runs; standard errors are omitted below except on averages.

| Category | DOCC | U-Stud. | P-SVDD | Rotation | Cutout | Scar | CutPaste | CutPaste-scar | 3-way | Ensemble |
|---|---|---|---|---|---|---|---|---|---|---|
| carpet | 90.6 | 95.3 | 92.9 | 29.7 | 35.3 | 92.7 | 67.9 | 94.6 | 93.1 | 93.9 |
| grid | 52.4 | 98.7 | 94.6 | 60.5 | 57.5 | 74.4 | 99.9 | 95.5 | 99.9 | 100.0 |
| leather | 78.3 | 93.4 | 90.9 | 55.2 | 67.7 | 99.9 | 99.7 | 100.0 | 100.0 | 100.0 |
| tile | 96.5 | 95.8 | 97.8 | 70.1 | 71.8 | 96.7 | 95.9 | 89.4 | 93.4 | 94.6 |
| wood | 91.6 | 95.5 | 96.5 | 95.8 | 92.0 | 98.9 | 94.9 | 98.7 | 98.6 | 99.1 |
| bottle | 99.6 | 96.7 | 98.6 | 95.0 | 88.7 | 98.5 | 99.2 | 98.0 | 98.3 | 98.2 |
| cable | 90.9 | 82.3 | 90.3 | 85.3 | 80.2 | 78.3 | 87.1 | 78.8 | 80.6 | 81.2 |
| capsule | 91.0 | 92.8 | 76.7 | 71.8 | 69.5 | 82.9 | 87.9 | 95.3 | 96.2 | 98.2 |
| hazelnut | 95.0 | 91.4 | 92.0 | 83.6 | 69.7 | 98.9 | 91.3 | 96.7 | 97.3 | 98.3 |
| metal nut | 85.2 | 94.0 | 94.0 | 72.7 | 84.6 | 86.9 | 96.8 | 97.9 | 99.3 | 99.9 |
| pill | 80.4 | 86.7 | 86.1 | 79.2 | 78.7 | 82.2 | 93.4 | 85.8 | 92.4 | 94.9 |
| screw | 86.9 | 87.4 | 81.3 | 35.8 | 17.6 | 11.3 | 54.4 | 83.7 | 86.3 | 88.7 |
| toothbrush | 96.4 | 98.6 | 100.0 | 99.1 | 98.1 | 94.8 | 99.2 | 96.7 | 98.3 | 99.4 |
| transistor | 90.8 | 83.6 | 91.5 | 88.9 | 82.5 | 92.0 | 96.4 | 91.1 | 95.5 | 96.1 |
| zipper | 92.4 | 95.8 | 97.9 | 74.3 | 75.7 | 86.8 | 99.4 | 99.5 | 99.4 | 99.9 |
| texture avg. | 81.9 | 95.7 | 94.5 | 62.3±2.6 | 64.9±2.3 | 92.5±0.8 | 91.7±0.7 | 95.7±0.8 | 97.0±0.5 | 97.5 |
| object avg. | 90.9 | 90.9 | 90.8 | 78.6±1.1 | 74.5±1.3 | 81.3±1.1 | 90.5±0.6 | 92.4±0.8 | 94.3±0.6 | 95.5 |
| all | 87.9 | 92.5 | 92.1 | 73.1±1.6 | 71.3±1.6 | 85.0±1.0 | 90.9±0.7 | 93.5±0.8 | 95.2±0.6 | 96.1 |

"Ensemble" combines the anomaly scores of 5 CutPaste (3-way) models (§4.1); the combination rule is not stated.

## Localisation (Table 2, p. 7), pixel-wise AUC

FCDD [32] and P-SVDD [61] columns carry no standard errors and read as quoted (not stated). CutPaste is the patch model, 3-way.

| Category | FCDD | P-SVDD | CutPaste (3-way) |
|---|---|---|---|
| carpet | 96 | 92.6 | 98.3 |
| grid | 91 | 96.2 | 97.5 |
| leather | 98 | 97.4 | 99.5 |
| tile | 91 | 91.4 | 90.5 |
| wood | 88 | 90.8 | 95.5 |
| bottle | 97 | 98.1 | 97.6 |
| cable | 90 | 96.8 | 90.0 |
| capsule | 93 | 95.8 | 97.4 |
| hazelnut | 95 | 97.5 | 97.3 |
| metal nut | 94 | 98.0 | 93.1 |
| pill | 81 | 95.1 | 95.7 |
| screw | 86 | 95.7 | 96.7 |
| toothbrush | 94 | 98.1 | 98.1 |
| transistor | 88 | 97.0 | 93.0 |
| zipper | 92 | 95.1 | 99.3 |
| texture avg. | 93 | 93.7 | 96.3±0.1 |
| object avg. | 91 | 96.7 | 95.8±0.1 |
| all | 92 | 95.7 | 96.0±0.1 |

§4.2 also quotes 90.4 localisation AUC for DistAug contrastive learning [52]. On object categories P-SVDD's average (96.7) is above CutPaste's (95.8).

## Pretrained EfficientNet-B4 (Table 3, p. 7), detection AUC

| Average | Pool, pretrained | Pool, fine-tuned | Level-7, pretrained | Level-7, fine-tuned |
|---|---|---|---|---|
| texture | 98.9 | 99.5±0.0 | 99 | 99.7±0.0 |
| object | 92.3 | 95.2±0.1 | 95.7 | 95.8±0.1 |
| all | 94.5 | 96.6±0.1 | 96.8 | 97.1±0.0 |

Per category (pool feature): pill rises from 81.9 to 91.3; screw is 86.3 pretrained and 86 fine-tuned, and at level-7 it falls from 92.0 to 86.6; tile falls from 99.9 to 98.9 (pool). The paper does not say whether the "pretrain" columns were run by the authors or taken from [43].

The headline "96.6" is the pool feature after fine-tuning; the highest value in the table is 97.1 (level-7, fine-tuned), and the pretrained level-7 feature without fine-tuning already gives 96.8.

## Augmentation studies (§5)

Detection AUC, from scratch, MVTec AD.

| Table 4 (binary pretext) | Cutout grey | Cutout mean colour | Cutout random colour | Confetti noise [32] | CutPaste |
|---|---|---|---|---|---|
| texture | 64.9 | 65.5 | 70.5 | 80.1 | 91.7 |
| object | 74.5 | 78.1 | 78.9 | 76.7 | 90.5 |
| all | 71.3 | 73.9 | 76.1 | 77.8 | 90.9 |

| Table 5 | CutPaste | CutPaste-scar | Binary, normal vs. union of both | 3-way |
|---|---|---|---|---|
| texture | 91.7 | 95.7 | 97.3 | 97.0 |
| object | 90.5 | 92.4 | 92.8 | 94.3 |
| all | 90.9 | 93.5 | 94.3 | 95.2 |

Table 6, synthetic test anomalies (digits from MNIST [29], square, ellipse, heart [35], filled with random colour or, marked †, natural image patches). Which categories are averaged is not stated; Fig. 6 shows the pill class.

| Training | MNIST | Square | Ellipse | Heart | Square† | Ellipse† | Heart† | Avg. |
|---|---|---|---|---|---|---|---|---|
| Cutout | 52.3 | 90.6 | 89.3 | 87.5 | 86.4 | 84.0 | 80.7 | 81.5 |
| CutPaste (3-way) | 96.1 | 98.4 | 98.2 | 97.9 | 99.3 | 99.2 | 99.0 | 98.3 |

§5.4, CIFAR-10 one-class semantic anomaly detection: Cutout 60.2, CutPaste 69.4, rotation prediction 91.3 (cited to [52]). The authors conclude that semantic anomaly detection and defect detection need different designs.

## Hyperparameter studies (A.3, Tables 7-8), 3-way, all-category detection AUC

Bold defaults in A.3: learning rate 0.03, 256 epochs, jitter 0.1, maximum patch area 0.15.

| Learning rate | 0.1 | 0.03 | 0.01 | 0.003 |
|---|---|---|---|---|
| AUC | 95.3 | 95.2 | 95.2 | 94.6 |

| Epochs | 128 | 192 | 256 | 320 | 384 |
|---|---|---|---|---|---|
| AUC | 95.4 | 95.0 | 95.2 | 95.5 | 94.8 |

| Patch jitter | 0.0 | 0.1 | 0.2 | 0.3 |
|---|---|---|---|---|
| AUC | 94.9 | 95.2 | 95.5 | 95.5 |

| Maximum patch area | 0.1 | 0.15 | 0.2 | 0.3 |
|---|---|---|---|---|
| AUC | 95.3 | 95.2 | 94.8 | 95.2 |

The authors' reading: robust to learning rate and epochs, slow convergence at 0.003 and below; patch jitter and patch size matter mainly for textures (without jitter, a patch pasted into a repetitive texture is very hard to tell apart).

## Running time and memory

Not reported: no inference or training time, memory, parameter count or GPU model.

# Assumptions

1. Training images are normal; the training set is curated (footnote 2). Hard.
2. Defects are local irregularities of appearance, such that detecting a pasted rectangle teaches useful features (§1, §2.1). Soft; the authors write "with the hope that it can generalize to unseen real defects at test time" (§2.1).
3. The normal features of one category are well described by one Gaussian (Eq. 2). Soft (derived); the authors saw no significant gain from a mixture.
4. For per-location Gaussians: test objects are registered as in training (A.5). Hard for that strategy.

# Failure regime

Authors' list, from visual inspection, "not ... comprehensive" (B.1):

- Cable, missing components (Fig. 8, row 2, columns 6-8).
- Metal nut, flipped part (Fig. 11, row 1, columns 1-2).
- Screw, speckle noise in the background (Fig. 13, row 3, columns 1 and 6).
- Transistor, dislocated or missing component (Fig. 15, row 2).
- Tile, dyed tiles (Fig. 20, row 2 columns 7-8, row 3 columns 1-2).

Also:

- Rotation prediction fails on unaligned objects such as screw; Cutout and scar prediction score 17.6 and 11.3 AUC there (§4.1, Table 1).
- Semantic anomaly detection on CIFAR-10 is far behind rotation prediction (§5.4).
- The image-level model's GradCAM maps are coarse compared with the patch maps (Fig. 4; derived from the figure and 88.3 vs. 96.0).

The paper has no separate limitations section.

# Numerical sensitivity

- Gaussian estimate: covariance rank and conditioning with few images (derived above); no regulariser stated.
- The patch-level covariance per location is fitted from as many samples as there are training images (60 to 391, derived), fewer than 512 dimensions in every category. The single Gaussian over all locations has $57^2 = 3{,}249$ (correlated) samples per image (derived).
- Learning rate and schedule: Table 7. Patch jitter and size: Table 8.

# Applicability

- Use when (the authors' case): only normal images are available and defects are local; a model can be trained per category (§1, §4).
- Don't use when (derived): many categories must be served without per-category training; anomalies are semantic (§5.4) or are missing or displaced parts (B.1).
- Compared against: rotation prediction, Cutout and scar prediction, DOCC [45], Uninformed Students [6], Patch SVDD [61], FCDD [32], DistAug contrastive learning [52].

# Stated relations

Slugs checked on disk, ids in `docs/papers/index.yaml`. DOCC, Patch SVDD, FCDD, DistAug [52], rotation prediction [19, 20], Cutout [18], the scar augmentation [16], CutMix [62], RandomErasing [65], Grad-CAM [51] and EfficientNet [55] have no page and are named here in prose. CutPaste presents Cutout, scar, CutMix and RandomErasing as related augmentations (§3.1), follows the two-stage framework of [52] (§1) and takes the Gaussian upsampling of [32] (A.5).

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| uninformed-students | "better than existing works leveraging pretrained networks, including DOCC [45] (87.9 AUC) with pretrained VGG16 and Uninformed Student [6] (92.5 AUC) with pretrained ResNet18" (§4.1) | compared_with (authored on cutpaste) | medium | Same data set, image-level AUC; whether the baseline was rerun is not stated. Image-level only; U-Student's localisation is not in Table 2. |
| resnet | "we learn the representations by augmentation prediction from scratch with ResNet-18 [22]" (§4) | none | - | Interchangeable backbone: EfficientNet-B4 is used in §4.3. Link in prose. |
| zavrtanik2021-draem | not cited (later paper; DRÆM does not cite CutPaste either) | none | - | Neither paper positions the other. |
| cohen2020-spade | listed among methods "using pretrained models on ImageNet [38, 45, 6, 14, 43, 44]" (§3) | none | - | Cited only. |
| bergmann2019-mvtec-ad | "We conduct most experiments on MVTec Anomaly Detection dataset [5]" (§4) | none | - | Data set, not a method relation. |

# Connections

- Builds on: two-stage one-class framework [52]; rotation-prediction-style pretext training [19]; he2016-resnet; Gaussian upsampling [32].
- Enables: not stated.
- Refutes / supersedes: none claimed formally.

# Suspected misprints and inconsistencies

1. Patch size: §4.2 says $64\times64$; A.5 works through $32\times32$ with a $57\times57$ map and a $32\times32$ kernel.
2. §4.2 sends the reader to "the second row of Figure 4" for GradCAM; in Fig. 4 the rows are input, ground truth, GradCAM, patch heatmap, so GradCAM is the third row.
3. Fig. 2 caption speaks of "(c-h, blue)" augmented samples; the panels are (c) to (f).
4. §2 says the two-stage framework follows [54]; §1 says [52].
5. A.5 gives the second row of Fig. 15 as an example where per-location Gaussians help with missing or dislocated components; B.1 lists "Dislocated or missing components (row 2)" of the same figure as a failure case.
6. §5.2 says "It is clear that using both augmentations improve the performance" and prefers 3-way over the binary union; on textures Table 5 has the union (97.3) above 3-way (97.0).
7. §2.2 says the representation distinguishes normal samples, CutPaste samples and real defects; in Fig. 3(c), screw, normal and anomaly points overlap (read from the plot).
8. §1 says pasted rectangles have different "rotation angles"; A.2 gives a rotation range for the scar variant only.
9. §4.1 cites Uninformed Students once as [5], which is the MVTec AD paper; elsewhere, and in Table 1, it is [6].

Checked: the texture, object and overall averages of Tables 1-3 agree with the per-category values within rounding (derived).

# Not stated

- Augmentation: distributions within the ranges; rotation interpolation and fill; whether the large patch is rotated; translation range and image-level jitter; any blending.
- Network and training: MLP head; 3-way loss formula; batch composition; patch-model training settings where they differ from A.1.
- Score: covariance regularisation; feature normalisation; data used to fit the Gaussian beyond "normal training data".
- Localisation: GradCAM target and layer; Gaussian upsampling $\sigma$ and normalisation at the image border; which patch size produced Table 2; the backbone of the patch model; how the per-category scoring strategy was chosen.
- Pretrained path: input size; level-7 definition; feature dimensions.
- Evaluation: definition of AUC; ensemble rule; which baseline numbers were rerun.
- Running time, memory, hardware, code repository (none is named). Decision threshold.

# Atlas update plan

A model page `cutpaste` is planned (wave 15). The relations above are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: cutpaste
Type: model
Category: domain `anomaly-detection` (add to family `anomaly-detectors` in `content/families.yaml` in the same change); tasks anomaly-detection, anomaly-segmentation
Primary source: this paper
- Motivation: no anomaly data; geometric pretext tasks learn object semantics more than local regularity (the authors' conjecture, §2.1); rotation 73.1 vs. 3-way 95.2 (Table 1).
- Architecture: ResNet-18 + MLP head from scratch; or EfficientNet-B4 from ImageNet, fine-tuned; Gaussian on pooled features.
- Training objective: Eq. 1 and the 3-way task; exact augmentation ranges of A.2; settings of A.1 and A.4.
- Inference: Eq. 2 for the image; GradCAM (coarse) or patch model with dense Gaussian scores and Gaussian upsampling. State the 32 vs. 64 discrepancy and the category-dependent Gaussian.
- Assessment: Tables 1-3 with protocol (per-category models, 5 seeds); failure cases of B.1; no timing reported; CIFAR-10 result of §5.4.
- Implementations: none named in the paper.
- Prerequisite candidates: visual-anomaly-detection, self-supervised-learning, convolutional-neural-network.
- References: this paper; `he2016-resnet`, `bergmann2019-mvtec-ad`, `bergmann2020-uninformed-students`.

## UPDATE: visual-anomaly-detection
Section: method families
- Synthetic-anomaly pretext family: CutPaste pastes a patch of the same image and then models features with a Gaussian (§2). Quote 95.2 (from scratch) and 96.6 (fine-tuned EfficientNet-B4) image AUC and 96.0 pixel AUC with their conditions.

## UPDATE: self-supervised-learning
Section: Where it appears (optional)
- One sentence: a defect-detection pretext task, classifying pasted-patch images against originals.

# Provenance

- Abstract, contributions: Abstract, §1, pp. 1-2, Fig. 1.
- Steps of CutPaste, Eq. 1, variants, 3-way: §2.1-2.2, p. 3, Fig. 2. Similarity to real defects, Fig. 3: pp. 3-4.
- Eq. 2, KDE and mixture remarks: §2.3 and footnote 1, p. 4. Eq. 3: §2.4, p. 4. Related work: §3, §3.1, pp. 4-5.
- Data, protocol, ResNet-18: §4, p. 5. Results text: §4.1, p. 5. Table 1, Fig. 4, §4.2: p. 6. Tables 2-4, §4.3, §5.1: p. 7.
- Tables 5-6, §5.2-5.4, conclusion, acknowledgement: p. 8.
- Constants of training and augmentation: A.1-A.4, p. 12. Tables 7-8, patch localisation A.5, failure cases B.1: p. 13.
- Localisation figures: Figs. 7-21, pp. 14-28.
