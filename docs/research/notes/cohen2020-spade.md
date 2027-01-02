---
paper_id: cohen2020-spade
title: "Sub-Image Anomaly Detection with Deep Pyramid Correspondences"
authors: ["N. Cohen", "Y. Hoshen"]
year: 2020
url: https://arxiv.org/pdf/2005.02357
created: 2027-01-02
relevant_atlas_pages: [visual-anomaly-detection, uninformed-students, patchcore, resnet]
---

Cache edition note: the cached PDF is arXiv:2005.02357v3 (3 Feb 2021), 17 pages. There is no appendix or supplement; pages 16-17 are references. Bracketed numbers such as [4] are the paper's reference numbers.

# Setting

Image-level anomaly detection and pixel-level anomaly segmentation. At training time only normal images are observed; the authors call this the "normal-only training setting" and set aside the fully supervised one (§1, p. 2). Input: a test image $y$ and a set of normal training images $x_i$. Output: an image-level distance $d(y)$ with a normal/anomalous decision (§3.2), and a per-pixel distance $d(y,p)$ (§3.3).

No network is trained or fine-tuned: the feature extractor is an ImageNet-pretrained ResNet, used as it is (§3.1, §3.5; §5 "do not attempt to modify them"). There are no losses, no optimiser, no learning rate, no batch size, no epochs, and no augmentation is described. The abstract says "virtually no training time".

Anomalous or test images in fitting: the MVTec training sets contain normal images only and "no anomalous images are used in training" (§4.1, p. 8). No validation split is described. How $K$, $\kappa$, $\sigma$, the layer set and the thresholds were chosen is not stated. The layer-set ablation (Table 6) is on MVTec results with ground truth, and the default configuration is the best of its four columns on the class average (derived reading of Table 6).

One gallery per class: the paper reports per class and trains on the class's normal images (§4.1), but does not say in words that retrieval is restricted to the class of the test image. Derived from Table 7: ten images chosen "randomly from the dataset" still give an average of 89.2 against 91.4 for the ten nearest. Ten images drawn from all 3629 MVTec AD training images (count from `bergmann2019-mvtec-ad`) would contain none of the test class in about half of the cases, so the small drop fits only a gallery per class. For STC, whether retrieval is per scene or over all scenes is not stated.

# Core idea

Two k-nearest-neighbour stages on frozen ImageNet features. Stage 1 compares a global-pooled descriptor of the test image with those of all normal training images; the mean distance to the $K$ nearest is the image score, and the same $K$ images are kept. Stage 2 describes every pixel location by features from several levels of the ResNet pyramid, pools the pixel features of the $K$ retrieved images into one gallery, and scores each test pixel by the mean distance to its $\kappa$ nearest gallery features (§3.1-3.4). The search over the gallery is not restricted to the same image position (the gallery is over all $p\in P$, §3.3), so no explicit image alignment is needed (§3.4). The method is named SPADE, Semantic Pyramid Anomaly Detection (Abstract).

## Stage 0: features (§3.1)

$$
f_i = F(x_i) \qquad \text{(Eq. 1)}
$$

$F$ gives the feature vector "obtained after global-pooling the last convolutional layer" of the ResNet. It is 2048-dimensional (§5, "Optimizing runtime performance"). The $f_i$ of all training images are computed and stored at initialisation; at inference only the test image's features are extracted (§3.1).

## Stage 1: image retrieval and image score (§3.2)

The stage is DN2, deep nearest-neighbour anomaly detection (§3.2; §4.1 "identical with DN2 [3]").

$$
d(y) = \frac{1}{K}\sum_{f\in N_K(f_y)} \lVert f-f_y\rVert^2 \qquad \text{(Eq. 2)}
$$

$N_K(f_y)$ are the $K$ nearest normal training images of $y$. The metric is Euclidean (§3.2); the score as written averages squared distances. An image is labelled anomalous if the kNN distance exceeds a threshold $\tau$ (§3.2). No value or rule for $\tau$ is given.

The image score is this global-descriptor distance. It is not derived from the pixel map.

## Stage 2: pixel correspondences and pixel score (§3.3)

Pixel-level features $F(x_i,p)$ at every pixel location $p\in P$. Gallery from the $K$ retrieved images $x_1,\dots,x_K$:

$$
G = \{F(x_1,p)\mid p\in P\}\cup\{F(x_2,p)\mid p\in P\}\cup\dots\cup\{F(x_K,p)\mid p\in P\}
$$

$$
d(y,p) = \frac{1}{\kappa}\sum_{f\in N_\kappa(F(y,p))} \lVert f-F(y,p)\rVert^2 \qquad \text{(Eq. 3)}
$$

A pixel is anomalous if $d(y,p)>\theta$. No value or rule for $\theta$ is given. With $\kappa=1$ (§3.5), $d(y,p)$ is the squared distance to the single nearest gallery feature (derived).

Gating: stage 2 is described for images "labelled as anomalous at the image-level stage" (§3.3), and for a falsely flagged image the stated aim is to mark no pixels. How pixels of images that stage 1 passes as normal are scored in the pixel ROCAUC and PRO evaluation is not stated.

Reasons given for a multi-image gallery over alignment to one normal image (§3.3): an object may have several normal parts, so alignment to a particular image may fail; on small data sets or complex objects no single training image may match in every respect; an image difference depends strongly on the loss used.

## Feature pyramid (§3.4, §3.5)

Features from several levels of the ResNet are concatenated per location: earlier levels have higher resolution and less context, later ones lower resolution and more context (§3.4). Default: the outputs at the end of the first block ($56\times56$), second block ($28\times28$) and third block ($14\times14$), "all with equal weights" (§3.5, p. 7). The fourth block is used only through the pooled descriptor of stage 1 (derived from §3.1 and §3.5).

Not stated: how the three maps are brought to a common grid, the size of that grid (the set $P$), any feature normalisation, and the channel counts. Derived from the standard Wide-ResNet-50-2 architecture, not from the paper: the three stages have 256, 512 and 1024 channels, 1792 when concatenated.

# Claimed contributions

The paper has no enumerated list. The authors' claims, from the Abstract, §1 and §6:

- C1: "a novel anomaly segmentation approach based on alignment between an anomalous image and a constant number of the similar normal images", using correspondences on a multi-resolution feature pyramid (Abstract).
- C2: no extended training stage; "fast, robust and achieves state of the art performance" (§1, p. 2) on MVTec and ShanghaiTech Campus, at image and pixel level. On STC image level the paper's own Table 4 has ITAE above SPADE (see below).
- C3: "more accurate, faster, more stable than previous methods" (§2, p. 4). No timing or stability experiment is reported.
- C4: "much simpler" and easy to deploy (§6).

# Implementation settings (§3.5)

| Item | Value |
|---|---|
| Backbone | Wide-ResNet50×2, pretrained on ImageNet, all experiments |
| MVTec preprocessing | resize to $256\times256$, crop to $224\times224$ (the kind of crop is not stated) |
| STC preprocessing | resize to $256\times256$ (no crop mentioned) |
| STC data | training data subsampled to "roughly 5000 images"; test set subsampled by a factor of 5, "to be comparable with [31]" (how the subsets are picked is not stated) |
| Resolution of all metrics | $256\times256$, resizing with "cv2.INTERAREA" when needed |
| Feature levels | blocks 1, 2, 3 ($56^2$, $28^2$, $14^2$), equal weights |
| $K$ | 50 (MVTec), 1 (STC, "due to the runtime considerations") |
| $\kappa$ | 1, all experiments |
| Smoothing | Gaussian filter on the pixel-wise score, $\sigma=4$ |

Not stated: the resolution at which the Gaussian is applied, the upsampling from the feature grid to the evaluation resolution, how a $224\times224$ crop is scored against $256\times256$ evaluation (the outer band of the image), and the ImageNet weight release.

# Experiments

## Data sets and metrics

- MVTec AD [5]: 15 classes, 5 textures and 10 objects ("mostly rigid"); normal-only training sets; test sets with normal and anomalous images; pixel masks (§4.1). No data set version is named.
- ShanghaiTech Campus (STC) [23]: surveillance video, "12 scenes" (§4.2); anomalies are non-standard activities such as fighting and moving objects other than pedestrians.
- Image-level ROCAUC, average over the 15 classes on MVTec (§4.1). Averaging unit on STC is not stated.
- Per-pixel ROCAUC, anomalous as the positive class (§4.1).
- PRO as described in §4.1 after Bergmann et al. [6]: ground-truth masks are split into connected components; at each false-positive rate the fraction of each region's pixels detected is averaged over regions; the curve is integrated over FPR 0 to 0.3 and normalised.
- No seeds or repeated runs are reported.

## Which numbers are whose

Table 2 baselines are the results "reported by Bergmann et al. [5] as well as newer results by Venkataramanan et al. [31]". Table 3 baselines are those presented in Bergmann et al. [6]. §4.1 also says: "For each setting, we compared against the methods that reported the suitable metric." So the baseline columns of Tables 2 and 3 are taken over, not run. For the baselines of Tables 1, 4 and 5 the paper does not say whether they were run or quoted.

## MVTec, image level (Table 1, average ROCAUC %)

| Geom [11] | GANomaly [1] | AE L2 | ITAE [19] | SPADE (stage 1) |
|---|---|---|---|---|
| 67.2 | 76.2 | 75.4 | 83.9 | 85.5 |

No per-class values. SPADE here is the DN2 stage with global features (§4.1).

## MVTec, pixel ROCAUC % (Table 2) and PRO % (Table 3), SPADE columns

| Class | ROCAUC | PRO |
|---|---|---|
| Carpet | 97.5 | 94.7 |
| Grid | 93.7 | 86.7 |
| Leather | 97.6 | 97.2 |
| Tile | 87.4 | 75.9 |
| Wood | 88.5 | 87.4 |
| Bottle | 98.4 | 95.5 |
| Cable | 97.2 | 90.9 |
| Capsule | 99.0 | 93.7 |
| Hazelnut | 99.1 | 95.4 |
| Metal nut | 98.1 | 94.4 |
| Pill | 96.5 | 94.6 |
| Screw | 98.9 | 96.0 |
| Toothbrush | 97.9 | 93.5 |
| Transistor | 94.1 | 87.4 |
| Zipper | 96.5 | 92.6 |
| Average (printed) | **96.0** | **91.7** |

Derived group means: textures ROCAUC 92.9, PRO 88.4; objects ROCAUC 97.6, PRO 93.4.

Table 2 class averages of the baselines: AE SSIM 87, AE L2 82, AnoGAN 74, CNN Dict 78, TI 75, VM 77, CAVGA-$R_u$ 89. Derived: the TI average covers the five textures only and the VM average six object classes only, so they are not comparable with the 15-class averages.

Table 3 averages: Student 85.7, 1-NN 64, OC-SVM 47.9, $\ell_2$-AE 79, VAE 63.9, SSIM-AE 69.4, CNN-Dict 51.5, SPADE 91.7.

§4.1 (p. 10) says SPADE also outperforms the ensemble version of the Bergmann et al. [6] method; the ensemble number is not printed in this paper. The Table 3 "Student" column is therefore not that method's best configuration (the Atlas page `uninformed-students` records 0.857 for one scale and 0.914 for the multiscale ensemble).

## STC (Tables 4, 5)

Image-level average ROCAUC %: TSC 67.9, StackRNN 68.0, AE-Conv3D 69.7, MemAE 71.2, AE(2D) 60.9, ITAE 72.5, SPADE 71.9. Pixel-level average ROCAUC %: AE L2 74, AE SSIM 76, CAVGA-$R_u$ 85, SPADE 89.9. The authors compare with the best reported method that does not use anomaly supervision (§4.2). SPADE's STC numbers come from the subsampled training and test sets with $K=1$.

## Ablations

Feature levels, MVTec PRO % (Table 6):

| | $14^2$ only | $28^2$ only | $56^2$ only | all three |
|---|---|---|---|---|
| Average | 89.38 | 89.6 | 87.74 | 91.7 |

§4.3 reads: too high a resolution alone ($56^2$) hurts through limited context, the higher levels alone lose through lower resolution, and the combination is best. That holds for the average. Derived from Table 6: in 8 of 15 classes one of the single levels is above the combination (for example Transistor: $14^2$ 91.3 against 87.4; Pill: $56^2$ 96.3 against 94.6).

Retrieval (Table 7), 10 images chosen at random against the 10 nearest from stage 1:

| | 10 random | 10 NN |
|---|---|---|
| Grid | 73.2 | 86.3 |
| Average | 89.2 | 91.4 |

The metric of Table 7 is not named in the caption or text. Grid is shown as a class with much variation between images, where the choice matters more (§4.3).

## Figures

Figs. 1-3 show test image, retrieved nearest normal image (Figs. 1, 2), binary mask and masked pixels, on MVTec (hazelnut, metal part, cable, grid), STC (a bicycle), and, qualitatively only, flowers with insects [25] and bird species [33]. How the masks were binarised is not stated.

# Running time and memory

No timing, hardware or memory figure is reported. The paper's statements on cost (§5): kNN cost grows linearly with the size of the searched set; stage 1 runs on 2048-d vectors, where speed-ups such as KD-trees can be used for large sets; pixel-level kNN is "significantly slower", limited by searching only the $K$ retrieved images; only a small share of images is expected to need stage 2, and segmentation "in many cases" is not time-critical. PatchMatch [2] is named as a possible speed-up (§5, not implemented).

Figures measured by others: Defard et al. (PaDiM, `defard2021-padim`, Tables VII and VIII) report for their reproduction of SPADE with WR50 7.10 s per image on an Intel i7-4710HQ CPU (MVTec AD, serial implementation) and 1.4 GB (MVTec AD) and 37.0 GB (STC) of memory. These are not numbers of this paper.

# Assumptions

1. (Hard) The training images are normal (§1, §4.1). What contamination does is not studied.
2. (Hard) ImageNet features give a usable similarity on the target images. The authors argue this from Bergman et al. and from their results (§3.1, §4.1, §5).
3. (Soft) Some of the $K$ retrieved images contain a close match for every normal region of the test image (§3.3). Small data sets with complex variation strain this; pooling $K$ images is the stated remedy.

# Failure regime

- The paper shows no failure cases and has no limitations section.
- Stated cost limits: linear kNN complexity and the slow pixel stage (§5).
- Lowest per-class results (Tables 2, 3): Tile (ROCAUC 87.4, PRO 75.9), Wood (88.5, 87.4), Grid PRO 86.7, Transistor PRO 87.4.
- Derived: a normal region absent from all $K$ retrieved images scores as anomalous; an anomaly that looks like some normal patch anywhere in the gallery (a part at the wrong place) can score low, since the gallery carries no position.
- On a randomly rotated and cropped MVTec, Defard et al. report lower pixel AUROC and PRO for SPADE (87.2, 69.0; their Table VI). Not from this paper.

# Numerical sensitivity

No precision or normalisation issue is discussed. Derived: Eq. 3 is an exhaustive nearest-neighbour search of every test location against $K\cdot|P|$ features; if $P$ is the $56\times56$ grid and $K=50$, that is 156,800 gallery vectors of 1792 values, about 1.1 GB in 32-bit floats. The paper does not state $|P|$.

# Applicability

- Use when: only normal images exist, no training is wanted, and segmentation may run on the flagged images only (§5).
- Don't use when: pixel maps are needed for every image at high rate, or the normal set is very large (derived from §5).
- Compared against: Geom, GANomaly, autoencoders (L2, SSIM), AnoGAN, CNN-Dict, TI, VM, CAVGA-R_u, OC-SVM, 1-NN, VAE, student-teacher (Uninformed Students), TSC, StackRNN, AE-Conv3D, MemAE, ITAE.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| uninformed-students | "used a student-teacher based autoencoder approach employing pre-trained ImageNet deep features (still requiring an expensive training stage)"; the present approach "is more accurate, faster, more stable than previous methods and does not require a dedicated training stage" (§2) | compared_with | low | Table 3 compares PRO only, with the single-scale "Student" column. "Faster" and "more stable" are not measured. |
| DN2 (Bergman et al. [3]; not registered) | "the first stage of our method is identical with DN2" (§4.1) | none (no page) | high | Stage 1 is this method. |
| Feature Pyramid Networks (slug `fpn`) | "The idea is quite similar to that in Feature Pyramid Networks [22]" (§5) | none (Rule B) | high | A similarity of idea to a detection architecture; not a stated build-on. |
| resnet | "We therefore used a ResNet feature extractor pre-trained on the ImageNet dataset" (§3.1) | none | medium | Use of a frozen backbone; the paper cites no ResNet or Wide-ResNet paper. The `patchcore` page has no such edge. |
| PatchMatch [2] (not a page) | named as a way to speed up the kNN search (§5) | none | high | Not implemented. |
| CAVGA-R_u [31], autoencoder baselines [5] (no pages) | "Our method significantly outperforms all methods" (§4.1, Table 2) | none | high | No pages. |

# Connections

- Builds on: the DN2 image-level kNN of Bergman et al. [3]; ImageNet-pretrained (Wide-)ResNet features.
- Enables: [defard2021-padim] (states its patch embedding is similar to SPADE's), [roth2022-patchcore] (states its components are most related to SPADE and PaDiM). Both are statements of the later papers.
- Refutes / supersedes: none.

# Suspected misprints and inconsistencies

1. §3.2 says stage 1 uses "DN2 [4]"; DN2 is reference [3] ("Deep nearest neighbor anomaly detection"), [4] is the classification-based method. §4.1 cites [3] for DN2.
2. §3.1 attributes to "Bergman et al. [4]" the finding that self-supervised features underperform ImageNet ResNet features; §2 gives that finding to [3].
3. §3.4 says features come from "the last $M$ blocks"; §3.5 uses the first, second and third blocks, which are not the last three of a ResNet. §3.4 also announces results "for different numbers of $M$"; Table 6 has single levels and all three together, no two-level row.
4. §4.1 says a pixel is scored "by the distance to its $K$ nearest correspondences"; by Eq. 3 and §3.5 it is $\kappa$ ($\kappa=1$), and $K$ counts retrieved images.
5. Eq. 2 sums over $N_K(f_y)$; the sentence before writes $N_k(f_y)$.
6. Eqs. 2 and 3 average squared norms, while §3.2 speaks of the Euclidean metric and §4.1 of the distance to "the nearest neighbor normal images". Ranking of neighbours is unaffected; the averaged score with $K=50$ is not the same as a mean of unsquared distances (derived).
7. §3.5: metrics at $256\times256$ after a $224\times224$ crop, with no word on the uncovered border.
8. Table 3 averages: the printed SSIM-AE 69.4 and CNN-Dict 51.5 are 69.46 and 51.59 from the column values (derived).
9. §1 claims state-of-the-art performance "both on image-level and pixel-level" after naming both data sets; on STC at image level Table 4 has ITAE at 72.5 against 71.9 for SPADE (§4.2 itself says "comparable"). The claim of §6, two sub-image data sets, holds for the baselines of Tables 2, 3 and 5.
10. §4.1: "deep features trained on ImageNet (which is very different from ImageNet dataset)"; the second "ImageNet" evidently means MVTec.
11. §1 describes three stages, §6 two. The three of §1 are feature extraction, retrieval and correspondence; the two are the kNN stages.
12. §4.2 gives STC 12 scenes; Defard et al. (`defard2021-padim` §IV-A) give 13.

# Not stated

Values or selection of $\tau$ and $\theta$; the grid $P$, the resampling of the three feature levels and any feature normalisation; the kind of crop; upsampling to $256\times256$ and the resolution of the Gaussian; scoring of images passed by stage 1 in the pixel metrics; per-class or shared galleries in words; running time, hardware, memory; code release.

# Atlas update plan

## NEW: spade
Type: model
Category: anomaly detection
Primary source: this paper

- Motivation: image-level kNN on pretrained features detects but does not localise; SPADE adds pixel correspondences to a few retrieved normal images (Abstract, §3).
- Architecture: Eq. 1-3; WRN-50-2; the two kNN stages with $K=50$ (STC: 1), $\kappa=1$; blocks 1-3; $\sigma=4$. Say that the image score comes from the global descriptor, not from the map.
- Assessment: no training; cost of the pixel stage; no timing in the paper. Quote MVTec 85.5 / 96.0 / 91.7 with their metric names and the 224 crop.
- Remarks: the method computes and stores the features of all training images before testing; at inference "only the features of the target image are extracted" (§3.1).
- Implementations: none linked in the paper.
- Prerequisites: visual-anomaly-detection, convolutional-neural-network.
- Relations proposed after verification, author on `spade`:
  - `{ type: feeds_into, target: padim, confidence: medium }`: see `defard2021-padim`, Stated relations.
  - `{ type: extended_by, target: patchcore, confidence: medium }`: Roth et al. §2 call SPADE and PaDiM the methods most related to PatchCore's components, and "similarly" use a memory bank; PatchCore drops the image retrieval and scores images from patches. They do not say that they extend SPADE.

## UPDATE: visual-anomaly-detection
Section: Mathematical Description (method families)
- Memory-bank family: SPADE precedes PatchCore as the form with image retrieval followed by pixel-level kNN on multi-level pretrained features.

# Provenance

- Setting and protocol: §1 (p. 2), §4.1 (p. 8).
- Eq. 1: §3.1 (p. 5). Eq. 2: §3.2 (p. 5). Eq. 3 and gallery: §3.3 (p. 6). Pyramid: §3.4 (p. 6).
- All settings ($K$, $\kappa$, $\sigma$, sizes, blocks, STC subsampling): §3.5 (pp. 6-7).
- Tables 1, 2 (p. 9); Tables 3, 4 (p. 10); Table 5 (p. 11); Tables 6, 7 (p. 13).
- PRO definition: §4.1 (p. 9). 2048-d descriptor and cost: §5 (pp. 13-14). Figures 1-3: pp. 7, 11, 12.
