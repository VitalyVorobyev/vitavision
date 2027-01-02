---
paper_id: liu2023-simplenet
title: "SimpleNet: A Simple Network for Image Anomaly Detection and Localization"
authors: ["Z. Liu", "Y. Zhou", "Y. Xu", "Z. Wang"]
year: 2023
url: https://arxiv.org/pdf/2303.15140
created: 2027-01-02
relevant_atlas_pages: [patchcore, visual-anomaly-detection, resnet, efficientad, convolutional-neural-network]
---

Cache edition note: the cached PDF is arXiv:2303.15140v2 (28 Mar 2023), 10 pages: pages 1-8 the paper, pages 9-10 references. No appendix. The registry gives the venue as CVPR 2023; the published conference version was not compared. Bracketed numbers such as [22] are the paper's reference numbers. Code: https://github.com/DonaldRR/SimpleNet (Abstract; licence not stated in the paper). What the code does is recorded apart from the paper in "Repository facts".

# Setting

One-class ("cold-start") image anomaly detection and localisation (§4.1). Training set $\mathcal X_{train}$ of normal images; test set $\mathcal X_{test}$ with normal and defective images. Output: one anomaly score per image and a pixel-wise score map (§3.6).

- Training data: normal images only; anomalies are synthesised as noise in feature space (§3.3). No auxiliary data beyond ImageNet pretraining.
- One classifier per category, trained on that category's normal samples (§4.1).
- Use of test images for early stopping or for choosing the reported epoch: not stated. The paper gives 160 epochs (§4.3). The official code selects the epoch on the test images; see "Statements by another paper" and "Repository facts".
- Threshold: the image and pixel metrics are threshold-free (§4.2). For the qualitative segmentation results the threshold "is obtained by calculating the F1-score for all anomaly scores of each sub-class" (§4.7, Qualitative Results). Derived: an F1 score needs labels, so this uses annotated test data.
- Few-shot and zero-shot settings: not addressed.

# Core idea

Patch features from a frozen ImageNet-pretrained backbone, built as in PatchCore, pass through a single trainable linear layer (the feature adaptor). Anomalous features are made during training by adding Gaussian noise to the adapted features. A small two-layer perceptron (the discriminator) learns, position by position, to score adapted features high and noisy ones low, under a truncated L1 loss. At test time the noise generator is removed and the negated discriminator output is the anomaly score (§3, Fig. 3).

# Claimed contributions

The paper has no enumerated list. Its claims, from the Abstract and §1.

- C1: "transforming pre-trained features to target-oriented features helps avoid domain bias" (Abstract).
- C2: "generating synthetic anomalies in feature space is more effective, as defects may not have much commonality in the image space" (Abstract).
- C3: "a simple discriminator is much efficient and practical" (Abstract) than the statistical scoring of embedding-based methods (§1).
- C4: 99.6% image AUROC on MVTec AD at 77 FPS on a 3080ti GPU, "reducing the error by 55.5% compared to the next best performing model" (Abstract; authors' claim at the time of the paper).
- C5: "significant improvements" on one-class novelty detection (Abstract); see Table 5 below.

# Pipeline

## Feature extractor (§3.1)

"Feature Extractor acquires local feature as in [22]" (PatchCore). The authors' restatement:

- A pretrained backbone $\phi$; a subset $L$ of hierarchy levels. Level $l$ gives $\phi^{l,i}\in\mathbb R^{H_l\times W_l\times C_l}$ for image $x^i$.
- Neighbourhood of position $(h,w)$ with patch size $p$:

$$
\mathcal N_p^{(h,w)}=\{(h',y')\mid h'\in[h-\lfloor p/2\rfloor,\dots,h+\lfloor p/2\rfloor],\ y'\in[w-\lfloor p/2\rfloor,\dots,w+\lfloor p/2\rfloor]\}\qquad\text{(Eq. 1)}
$$

- Aggregation by adaptive average pooling:

$$
z^{l,i}_{h,w}=f_{agg}\big(\{\phi^{l,i}_{h',y'}\mid(h',y')\in\mathcal N_p^{h,w}\}\big)\qquad\text{(Eq. 2)}
$$

- All maps are linearly resized to $(H_0,W_0)$, the size of the largest one, and concatenated along channels:

$$
o^i=f_{cat}\big(resize(z^{l',i},(H_0,W_0))\big)\,\big|\,l'\in L\qquad\text{(Eq. 3)},\qquad o^i=F_\phi(x^i)\qquad\text{(Eq. 4)}
$$

Settings (§4.3, §4.7): WideResNet50 by default, levels 2 and 3, $p=3$, feature dimension $C=1536$. Derived: 1536 equals the 512 + 1024 channels of those two stages, so read from the paper alone the concatenation needs no further projection (the repository reaches 1536 differently, see Repository facts); at a $224\times224$ input with the usual stride 8 of level 2, $H_0=W_0=28$ (map size not stated in the paper).

What is shared with PatchCore (derived from §3.1 and the roth2022-patchcore note): the mid-level levels 2 and 3 of a WideResNet50 and neighbourhood pooling of patch features. What is not used: the memory bank, coreset subsampling and nearest-neighbour scoring; a learned adaptor and discriminator take their place (§3, §2).

## Feature adaptor (§3.2, §4.3)

$$
q^i_{h,w}=G_\theta(o^i_{h,w})\qquad\text{(Eq. 5)}
$$

A single fully connected layer without bias, with equal input and output dimension (§4.3). Purpose given: the industrial images have a different distribution from the pretraining data, and the adaptor transfers the features to the target domain (§3.2). Derived: at $1536\times1536$ it has 2,359,296 weights; applied per position.

## Anomalous feature generator (§3.3, training only)

$$
q^{i-}_{h,w}=q^i_{h,w}+\epsilon\qquad\text{(Eq. 6)}
$$

$\epsilon\in\mathbb R^C$ with i.i.d. entries from $\mathcal N(\mu,\sigma^2)$; by default $\mathcal N(0,\sigma^2)$ with $\sigma=0.015$ (§4.3). The noise is added to the **adapted** features. Fig. 3 indexes it $\epsilon_{ijc}$, that is, independent per position and channel. Algorithm 1 draws it inside the training loop.

## Discriminator (§3.4, §4.3)

$D_\psi(q_{h,w})\in\mathbb R$, a two-layer perceptron: linear layer, batch normalisation, leaky ReLU (slope 0.2), linear layer. Positive output is expected for normal features and negative for anomalous ones (§3.4). The hidden width is not stated. No output activation is listed.

# Loss (§3.5)

$$
l^i_{h,w}=\max\big(0,\ th^+-D_\psi(q^i_{h,w})\big)+\max\big(0,\ -th^-+D_\psi(q^{i-}_{h,w})\big)\qquad\text{(Eq. 7)}
$$

"$th^+$ and $th^-$ are truncation terms preventing overfitting. They are set to 0.5 and -0.5 by default." (§3.5)

$$
\mathcal L=\min_{\theta,\psi}\sum_{x^i\in\mathcal X_{train}}\sum_{h,w}\frac{l^i_{h,w}}{H_0*W_0}\qquad\text{(Eq. 8)}
$$

So: sum over images, mean over positions, normal and anomalous terms with equal weight. Derived: with the §3.5 values the loss is zero when normal features score at least $+0.5$ and anomalous ones at most $-0.5$, a two-sided hinge. §4.3 and Algorithm 1 give the threshold signs differently; see the misprint list.

Gradients: the backbone is not updated (Algorithm 1, comment "stop gradient"); $G_\theta$ and $D_\psi$ are updated. Derived: since $q^-=q+\epsilon$ and no detach is shown on $q$, both terms also train the adaptor.

## Training procedure (Algorithm 1, pseudo-code)

`F` pretrained, `G` and `D` randomly initialised. Per batch: `o = F(x)`; `q = G(o)`; `q_ = q + random(N)`; `loss = loss_func(D(q), D(q_)).mean()`; backward; Adam update of `G`, `D`. As written, normal and noisy features go through `D` in two separate calls. The repository concatenates them into one call. This matters for batch normalisation (derived): with separate calls each half is standardised by its own statistics, which removes the difference in spread that the noise creates. In a toy problem (64-dimensional features near a 6-dimensional subspace, 3 to 5 seeds) the joint call separated off-subspace defects (AUROC 0.88 to 1.0) and separate calls did not (about 0.5, loss stays near 1).

# Inference and scoring (§3.6)

The anomalous feature generator is discarded. Kept: the pretrained feature extractor, the adaptor $G_\theta$ and the discriminator $D_\psi$, which "can be stacked into an end-to-end network".

$$
s^i_{h,w}=-D_\psi(q^i_{h,w})\qquad\text{(Eq. 9)}
$$
$$
S_{AL}(x_i):=\{s^i_{h,w}\mid(h,w)\in W_0\times H_0\}\qquad\text{(Eq. 10)}
$$

$S_{AL}$ is "interpolated to have the spatial resolution of input sample and Gaussian filtered with $\sigma=4$ for smooth boundaries" (§3.6). Interpolation method and filter size are not stated. This $\sigma$ is a pixel smoothing width, not the noise scale.

$$
S_{AD}(x_i):=\max_{(h,w)\in W_0\times H_0}s^i_{h,w}\qquad\text{(Eq. 11)}
$$

Eq. 11 takes the maximum over the $W_0\times H_0$ grid, that is, before upsampling and smoothing; the sentence before it says "the maximum score of the anomaly map". The repository takes the maximum on the grid. Derived: higher is more anomalous; a position that meets the training margins has $s\le-0.5$ if normal.

# Training settings (§4.1, §4.3)

| Item | Value |
|---|---|
| Image size | resized to $256\times256$, center cropped to $224\times224$ ("As in [6, 22]") |
| Data augmentation | none |
| Backbone pretraining | ImageNet [8] |
| Optimiser | Adam |
| Learning rate, adaptor / discriminator | 0.0001 / 0.0002 |
| Weight decay | 0.00001 |
| Epochs | 160 per data set |
| Batch size | 4 |
| Noise | $\mathcal N(0, 0.015^2)$ per entry |
| $th^+$, $th^-$ | 0.5, $-0.5$ (§3.5; see misprint list) |

Not stated: input normalisation, learning-rate schedule, Adam betas, discriminator hidden width, number of seeds or runs, training time.

# Evaluation

Data: MVTec AD, 5 texture and 10 object categories, 5,354 images (§4.1). Metrics (§4.2): image AUROC from $S_{AD}$ ("I-AUROC") and pixel AUROC from $S_{AL}$ ("P-AUROC"), averaged over categories. PRO / AU-PRO, AP and F1-max are not reported.

## MVTec AD, image / pixel AUROC, % (Table 1)

| | AE-SSIM | RIAD | DRAEM | CutPaste | CS-Flow | PaDiM | RevDist | PatchCore | SimpleNet |
|---|---|---|---|---|---|---|---|---|---|
| Textures | 78/56.7 | 95.1/93.9 | 99.1/97.9 | 97.5/96.3 | 99.8/- | 95.5/96.9 | 99.5/97.7 | 99.0/97.5 | 99.8/97.5 |
| Objects | 91/75.8 | 89.9/94.3 | 97.4/97.0 | 95.5/95.8 | 98.2/- | 96.0/97.8 | 98/97.9 | 99.2/98.4 | 99.5/98.4 |
| All | 87/69.4 | 91.7/94.2 | 98.0/97.3 | 96.1/96.0 | 98.7/- | 95.8/97.5 | 98.5/97.8 | 99.1/98.1 | 99.6/98.1 |

The PaDiM image-AUROC summary entries do not match the PaDiM paper's values as quoted elsewhere; see the misprint list before using them.

SimpleNet per category (image / pixel): carpet 99.7/98.2, grid 99.7/98.8, leather 100/99.2, tile 99.8/97.0, wood 100/94.5, bottle 100/98.0, cable 99.9/97.6, capsule 97.7/98.9, hazelnut 100/97.9, metal nut 100/98.8, pill 99.0/98.6, screw 98.2/99.3, toothbrush 99.7/98.5, transistor 100/97.6, zipper 99.9/98.9.

Origin of baseline numbers: the caption says P-AUROC for CS-Flow "is not recorded in [24]", so that column is taken from its paper; for the others the paper does not say. Derived: the RevDist column equals the values of Tables 1 and 2 of deng2022-reverse-distillation, which were obtained at $256\times256$ with no crop stated, while SimpleNet uses a $224\times224$ crop. The PatchCore column equals the PatchCore-25% rows of Tables S1 and S2 of roth2022-patchcore. The PaDiM pixel AUROC column equals Table III of defard2021-padim. The two numbers of the AE-SSIM column are pixel AUROC and PRO, not image and pixel AUROC (misprint 11).

Authors' readings of Table 1 (§4.4-4.5): highest image AUROC on 9 of 15 classes (derived check: 9, ties included); error reduced from 0.9% (PatchCore, same backbone) to 0.4%, that is, by 55.5%; 98.1% pixel AUROC, which ties PatchCore in the table; "new SOTA of 98.4% P-AUROC for objects", which also ties PatchCore. Which PatchCore configuration (coreset ratio) the PatchCore column reports is not stated; its entries are those of PatchCore-25% (derived).

## Running time (§4.6, Fig. 2)

Hardware: Nvidia GeForce GTX 3080ti GPU and Intel Xeon E5-2680 v3 at 2.5 GHz; "All the methods are measured on the same hardware". SimpleNet: 77 FPS (Abstract, §1), "nearly 8× faster than PatchCore" (§4.6). Approximate points read from the plot (FPS, image AUROC %): SimpleNet 77, 99.6; DRAEM 67, 98.0; CS-Flow 47, 98.7; Reverse distillation 32, 98.5; PatchCore-WRN50-1024-1% 15, 99.0; PatchCore-WRN50-1024-10% 11, 99.1; PaDiM-RN18-100d 1, 96.7; PaDiM-WRN50-550d 1, 97.5. Derived from these readings, the ratio to PatchCore is about 7 (10% coreset) or 5 (1% coreset).

Not stated: input size and batch size of the timing, whether pre- and post-processing (upsampling, smoothing) are included, memory use, parameter count.

## Ablations (§4.7, MVTec AD averages)

Patch size $p$ (Fig. 6, read from the plot, image / pixel): 1: 98.85/97.6; 2: 99.4/97.8; 3: 99.6/98.1; 4: 99.6/97.9; 5: 99.2/97.9; 6: 99.0/97.55. Default $p=3$.

Levels of WideResNet50, indices 1-3 being its first three blocks (Table 2):

| Levels | 1 | 2 | 3 | 1+2 | 2+3 | 1+2+3 |
|---|---|---|---|---|---|---|
| Image AUROC, % | 93.0 | 98.4 | 99.2 | 96.7 | 99.6 | 99.1 |
| Pixel AUROC, % | 94.2 | 96.7 | 97.5 | 96.7 | 98.1 | 98.1 |

Adaptor and loss (Table 3):

| Variant | Image AUROC | Pixel AUROC |
|---|---|---|
| Ours | 99.6 | 98.1 |
| complex adaptor (one MLP layer with nonlinearity) | 98.3 | 97.2 |
| no adaptor (identity) | 99.2 | 97.9 |
| cross-entropy loss | 99.4 | 97.8 |

The authors suggest that the complex adaptor overfits (§4.7, "one possible reason"). Fig. 7 plots the training loss over 2,000 iterations, mean over classes: the complex adaptor converges fastest, the model without adaptor slowest.

Backbone (Table 4): ResNet18 98.3/95.7, ResNet50 99.6/98.0, ResNet101 99.2/97.6, WideResNet50 99.6/98.1 (image / pixel AUROC, %). The choice of WideResNet50 is made "to be comparable with PaDiM [6] and PatchCore [22]".

Noise scale (§4.7, Fig. 5, $\sigma$ from 0.010 to 0.035). The authors' account: a large $\sigma$ gives a loose decision bound and many false negatives; a tiny $\sigma$ makes training unstable and the discriminator "cannot generalize to normal features well"; $\sigma=0.015$ is the balance. Mean image AUROC read from the plot: about 99.4, 99.5, 99.4, 99.3, 99.1, 99.1; mean pixel AUROC stays near 98.0. The screw category falls from about 97.1 to about 92.8 image AUROC over the range.

Feature statistics (Fig. 4, §3.3): histograms of the per-dimension standard deviation for screw, bottle, carpet and tile; the adapted features are concentrated in a narrow range compared with the local features, which the authors read as a more compact feature space.

## One-class novelty detection (§4.8, Table 5)

CIFAR-10 (50K training, 10K test images, $32\times32$, 10 classes): one class is normal, the others are novel, one model per class, all methods ImageNet-pretrained. Score: "the max score in the similarity map". Image AUROC, %: LSA 64.1, DSVDD 64.8, OCGAN 65.6, HRN 71.3, DAAD 75.3, DisAug CLR 80.0, IGD 83.68, MKD 84.5, RevDist 86.5, SimpleNet 86.5. IGD and DisAug CLR reach 91.25% and 92.4% "when boosted by self-supervised learning". Network input size for this experiment is not stated.

# Statements by another paper (not statements of this paper)

Batzner et al. (batzner2023-efficientad, evaluation section) write that "SimpleNet tunes the training duration on the test images of a scenario. During training, the model is repeatedly evaluated on all test images and the maximum of all obtained test scores is reported after training", and that they disable this in their comparison. The SimpleNet paper does not describe such a procedure. The released code does it, at the commit cited by Batzner et al. (`35bf3229`) and at the head (Repository facts). Batzner et al. say that they reproduce the official results with it, and then evaluate the final trained model: 98.2% image AUROC and 89.6% AU-PRO (30% limit) on MVTec AD, 87.9% and 68.9% on VisA, 77.6% and 64.6% on MVTec LOCO (their Tables 2, 10 and 12), 12 ms latency and 194 images per second on an RTX A6000 (their Table 1). They do not say that epoch selection is the only cause of the difference to 99.6%.

# Assumptions

1. Training images are normal (§4.1). Hard.
2. Isotropic Gaussian offsets of adapted features are useful stand-ins for defect features (§3.3). Soft; the authors argue it from results.
3. One noise scale fits all categories and all feature channels (§4.3, §4.7). Soft; derived: $\sigma$ is an absolute number, tied to the scale of the adapted features, which the adaptor can change during training.
4. One category per model (§4.1).

# Failure regime

- The paper has no limitations section.
- Sensitivity to $\sigma$ differs by category; screw is the most sensitive for image AUROC (Fig. 5).
- A nonlinear adaptor lowers both metrics (Table 3).
- Derived from Table 1: capsule (97.7) and screw (98.2) are the lowest image AUROC; wood (94.5) the lowest pixel AUROC.
- Logical anomalies and data sets other than MVTec AD and CIFAR-10 are not evaluated.

# Numerical sensitivity

- The margins $\pm0.5$ and the noise scale 0.015 act together on the scale of the discriminator output and of the features (derived); no ablation of $th^+, th^-$ is given.
- The image score is a single maximum (Eq. 11), so it depends on the most extreme position (derived).
- Patch size: 98.85 to 99.6 image AUROC over $p=1..6$ (Fig. 6).
- Single-level choice: level 1 alone gives 93.0, level 3 alone 99.2 image AUROC (Table 2).

# Applicability

- Use when (the authors' case): industrial inspection with only normal samples per category, and test speed matters (§1, §5).
- Don't use when (derived): no per-category training is possible; one model has to cover many categories (not evaluated).
- Compared against: AE-SSIM, RIAD, DRAEM, CutPaste, CS-Flow, PaDiM, reverse distillation, PatchCore (Table 1, Fig. 2); cross-entropy loss and adaptor variants (Table 3).

# Stated relations

Targets are Atlas slugs on disk or ids registered in `docs/papers/index.yaml`. All proposals; none confirmed. CS-Flow [24], CFLOW-AD [12], DifferNet [23] and RIAD [31] have no page or registry entry; the paper's statement about the flow methods is that they are "memory consuming" (§2).

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| patchcore | "Feature Extractor acquires local feature as in [22]" (§3.1) and layers 2 and 3 "as in [22]" (§4.3); nearest-neighbour search in the memory bank "limits the real-time performance" (§2) | feeds_into (authored on patchcore) | high | PatchCore's feature construction is a named component; also compared in Table 1 and Fig. 2. |
| deng2022-reverse-distillation | distillation methods [4, 7]: "The computational complexity is doubled as an input image should pass through both the teacher and the student" (§2); Table 1, Fig. 2 | compared_with | low | Accuracy entries are copied from the other paper; only the speed in Fig. 2 is measured on the same hardware. Too thin for a hosted section; prose is enough. |
| defard2021-padim | PaDiM computes "the inverse of covariance", which limits real-time performance (§2); Table 1, Fig. 2 | compared_with | low | The image-AUROC entries for PaDiM are wrong (misprint 4); do not build a comparison on Table 1. |
| zavrtanik2021-draem | image-space synthesis: "Instead of synthesizing anomalies on images, with the proposed SimpleNet, negative samples are synthesized in the feature space" (§2); Table 1, Fig. 2 | compared_with | low | Target page planned as `draem`. |
| li2021-cutpaste | "the appearance of the synthetic anomalies does not closely match the real anomalies" (§2); Table 1 | compared_with | low | Target page planned as `cutpaste`. |
| uninformed-students | cited as a distillation method [4] (§2) | none | - | Not compared. |
| resnet | WideResNet50 / ResNet backbones (§4.3, Table 4) | none | - | Backbone only, exchangeable (Table 4). |
| efficientad | not cited in this paper. Batzner et al. run both methods in one protocol: image AUROC 87.9 against 95.4 (S) and 96.0 (M), AU-PRO 74.4 against 92.5 and 93.3, averages over MVTec AD, VisA and MVTec LOCO; 12 ms against 2.2 and 4.5 ms (their Table 1) | compared_with (author on one side) | medium | Same problem, both first posted on arXiv in March 2023. All evidence comes from the EfficientAD paper. |

# Connections

- Builds on: roth2022-patchcore (feature extractor), he2016-resnet (backbones), bergmann2019-mvtec-ad (data).
- Enables: not stated.
- Refutes / supersedes: none.

# Suspected misprints and inconsistencies

1. Threshold signs. §3.5 sets $th^+=0.5$, $th^-=-0.5$. §4.3 says "$th^+$ and $th^-$ are both set to 0.5 in Equation 7"; with Eq. 7 that would let anomalous features score up to $+0.5$. Algorithm 1 writes `th_ = -th = 0.5` with `max(0, th-s) + max(0, th_+s_)`; taken literally (`th = -0.5`, `th_ = 0.5`) it asks normal scores only to exceed $-0.5$. Settled in favour of §3.5, Eq. 7 with $+0.5$ and $-0.5$: (a) the repository computes `clip(-s+th, 0) + clip(s_+th, 0)` with `th = 0.5`; (b) the other two readings put both thresholds at the same value, so a constant output $D=0.5$ (§4.3) or $D=-0.5$ (Algorithm 1) has zero loss, while with §3.5 a constant output between the thresholds costs 1.0; (c) with $D\approx0$ the loss is 1.0 for §3.5 and 0.5 for the others, and the curves of Fig. 7 start above 1. In a toy problem (5 seeds) §3.5 gave mean outputs of $+0.50$ for normal and $-0.85$ for noisy features; the §4.3 reading gave $0.49$ and $0.48$ and no useful detector (AUROC 0.56).
2. Algorithm 1 places `F = F.detach()` after `loss.backward()`, where it would not stop a gradient.
3. Eq. 1 with $\lfloor p/2\rfloor$ on both sides gives the same window for $p=2$ and $p=3$ (and for 4 and 5), but Fig. 6 reports different results for them. The repository unfolds $p\times p$ windows with padding $\lfloor(p-1)/2\rfloor$, so an even $p$ has its own window and a map one cell smaller; Eq. 1 describes odd $p$ only.
4. Table 1, PaDiM image AUROC for the ten object categories (99.1, 97.1, 87.5, 99.4, 96.2, 90.1, 97.5, 100, 94.4, 98.6) equals the MetaFormer column, not the PaDiM column, of Table 1 of the reverse distillation paper; PaDiM's object values there are 99.9, 92.7, 91.3, 92.0, 98.7, 93.3, 85.8, 96.1, 97.4, 90.3. The texture average 95.5 also equals MetaFormer's, while the five texture entries are PaDiM's and average 98.8; the total 95.8 equals MetaFormer's total. PaDiM pixel AUROC values agree in both papers. Confirmed entry by entry on the rendered tables. The 15 printed entries average to 96.9, not 95.8. The PaDiM paper gives 95.3 for WR50-Rd550 and 97.9 for EfficientNet-B5 (defard2021-padim, Table V).
5. Table 1, SimpleNet objects image AUROC "Avg. Obj." 99.5; the ten entries average to 99.4 (derived).
6. §4.5 says the highest pixel AUROC on 4 of 15 classes. The table entries give 3 (capsule, pill, transistor); zipper 98.9 is set in bold although CutPaste has 99.3. Carpet PatchCore 99.0 is bold although PaDiM has 99.1.
7. Fig. 5 at $\sigma=0.015$ does not reproduce Table 1: read from the plot, screw is about 96.5 (Table 1: 98.2), the mean image AUROC about 99.5 (Table 1: 99.6), and the lowest pixel-AUROC curve about 93.8 (lowest Table 1 entry: 94.5). The paper does not say whether the figure comes from other runs.
8. Fig. 2 plots PaDiM-WRN50-550d at 97.5 image AUROC; Table 1 gives PaDiM 95.8 (97.5 is its pixel AUROC there).
9. §4.8 lists VAE and AnoGAN among the baselines; Table 5 has neither. It says the method "outperforms these comparison methods", while Table 5 ties it with RevDist at 86.5.
10. §3.1 writes $o^i\in\mathbb R^{H_0\times H_0\times C}$ for $H_0\times W_0\times C$.
11. Table 1, AE-SSIM (all: 87/69.4) is labelled image / pixel AUROC. The same pairs stand in Table III of defard2021-padim as pixel AUROC / PRO (wood 60.5 there, 60.3 here).

# Not stated

In the paper; the next section gives what the repository does on several of these points.

- Map sizes; resize and interpolation modes; discriminator hidden width; whether the discriminator's linear layers have biases.
- Whether the image score is taken before or after upsampling and smoothing in the implementation (Eq. 11 suggests before).
- Input normalisation, learning-rate schedule, seeds, training time.
- Whether test images are used to choose the reported epoch.
- Origin of most baseline numbers; PatchCore configuration in Table 1.
- Timing protocol, memory, parameter count.
- Licence of the code.
- Limitations.

# Repository facts (not statements of the paper)

Read at commit `351a2b8d4e8cfc944dbccbf9bc6ceda930c6f26b` (2023-12-20, head of `main`) of https://github.com/DonaldRR/SimpleNet, the repository named in the Abstract. Not a fork, not archived, no releases, MIT `LICENSE`; the file headers say that the script is based on the PatchCore code. The code was read, not run. Settings are those of `run.sh`.

- Input: resize 329, centre crop 288, batch 8. The paper states 256, 224 and 4. At 288 the map is $36\times36$ (derived). ImageNet normalisation; no augmentation is switched on.
- Features: for each of the two levels the flattened $C_l\times3\times3$ patch is reduced to 1536 numbers by one-dimensional adaptive average pooling; the two vectors are joined and pooled again to 1536. Derived: half of the 1536 entries come from each level, so this is not the plain concatenation of $512+1024$ channels in Eq. 3. Level 3 is resized bilinearly after patch extraction.
- Adaptor: one linear layer **with** bias (the paper: without), AdamW, learning rate 0.0001, default weight decay. Discriminator: hidden width 1024, output layer without bias, Adam, learning rate 0.0002, weight decay 0.00001. Xavier-normal initialisation. Learning-rate schedule off by default.
- Loss: $\max(0,0.5-s)$ for normal and $\max(0,0.5+s)$ for noisy features, each averaged over all positions of the batch. Both halves go through the discriminator in one call. No detach on the adapted features, so both terms train the adaptor.
- Epochs: 40 rounds of 4 epochs, 160 in total.
- **Epoch selection on test images:** after each round the model is evaluated on the whole test set. The weights and scores of the round with the highest image AUROC are kept, saved and returned; on a tie in image AUROC the higher pixel AUROC wins. The returned pixel AUROC is therefore that of the selected round, not its own maximum. The same lines are in commit `35bf32292995842a4277a7c93431430129efccb5`, the one cited by Batzner et al. That the paper's tables were produced this way is not stated in the paper.
- Score: maximum over the grid for the image; bilinear upsampling and `gaussian_filter` with $\sigma=4$ for the map.

# Atlas update plan

A model page is warranted: a discriminative feature-space method (adaptor, noise negatives, per-position classifier) described on no current page. Verified relation proposals: feeds_into from patchcore (high); compared_with efficientad (medium). No `Relations:` line is recorded.

## NEW: simplenet
Type: model
Category: domain `anomaly-detection` (family `anomaly-detectors` in `content/families.yaml`, added in the same change)
Primary source: this paper
- Motivation: domain bias of pretrained features, unrealistic image-space synthetic defects, cost of statistical scoring (authors' positioning, §1).
- Architecture: PatchCore-style features (levels 2+3, $p=3$, 1536-d); bias-free linear adaptor; two-layer discriminator.
- Training objective: noise in feature space ($\sigma=0.015$), Eq. 7 with $th^+=0.5$, $th^-=-0.5$, Adam settings; normal and noisy features in one discriminator call.
- Inference: noise generator removed; Eq. 9; upsampling and Gaussian $\sigma=4$; maximum as image score.
- Assessment: Table 1 with input size and metric (no PRO); ablations; timing conditions; the evaluation-protocol statement of Batzner et al., attributed.
- Implementations: the repository named in the Abstract (MIT, commit in Repository facts).
- Prerequisite candidates: visual-anomaly-detection, convolutional-neural-network, patchcore is a relation and not a prerequisite.
- References: this paper; roth2022-patchcore; bergmann2019-mvtec-ad; batzner2023-efficientad.

## UPDATE: visual-anomaly-detection
Section: method families
- Add the discriminative feature-space family member: synthetic negatives as feature noise, learned per-position classifier, no memory bank.
- Any comparison row quoting 99.6 has to carry the protocol statement already on the page (Evaluation-protocol validity).
- Do not copy the PaDiM image-AUROC summary from this paper's Table 1 (misprint 4).

## UPDATE: patchcore
Section: relations
- Candidate `feeds_into` simplenet (high), after confirmation.

## UPDATE: efficientad
Section: relations
- Candidate `compared_with` simplenet (medium), authored on one side, after confirmation.

The narrative `foundation-models-for-vision` holds SimpleNet as a paper node; it can point to the page slug once the page exists.

# Provenance

- Abstract, Figs. 1-2, introduction: pp. 1-2. Related work: §2, pp. 2-3.
- Fig. 3, Eq. 1: §3.1, p. 3. Eqs. 2-4: §3.1, p. 4.
- Adaptor Eq. 5, noise Eq. 6, Fig. 4, discriminator, Eqs. 7-8: §3.2-3.5, p. 4.
- Eqs. 9-11, Algorithm 1: §3.6, p. 5.
- Data, metrics, implementation: §4.1-4.3, p. 5.
- Table 1, Table 2, §4.4-4.7: p. 6. Figs. 5-7, Tables 3-5: p. 7.
- Qualitative threshold, Fig. 8, novelty detection, conclusion: p. 8.
- Batzner et al. quotation: batzner2023-efficientad, cached text, and the corresponding research note.
