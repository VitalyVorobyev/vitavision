---
paper_id: zavrtanik2021-draem
title: "DRÆM – A discriminatively trained reconstruction embedding for surface anomaly detection"
authors: ["V. Zavrtanik", "M. Kristan", "D. Skočaj"]
year: 2021
url: https://arxiv.org/pdf/2108.07610
created: 2027-01-02
relevant_atlas_pages: [visual-anomaly-detection, unet-segmentation, uninformed-students]
---

Cache edition note: the cached PDF is arXiv:2108.07610v2 (27 Sep 2021), 10 pages (pp. 8-10 include the references). It has no appendix. Footnote 1 (p. 8) refers to supplementary material for more qualitative results; that material is not in the cached file and was not read: CVF open access lists a supplement, but its server refused the download (HTTP 403, 2 January 2027). Neither the arXiv source nor the authors' copy at data.vicos.si contains it. The registry gives the venue as ICCV 2021; the authors' copy (10 pages, 3 August 2021) was compared with v2 and differs in wording and layout only, apart from two claims in §4.3 that v2 states less strongly ("by far outperforms" became "outperforms", "significantly more accurate" became "more accurate"). Bracketed numbers such as [11] are the paper's reference numbers.

# Setting

Surface anomaly detection and localisation: find local image regions that deviate from normal appearance, where anomalies cover a small fraction of the pixels (§1).

- Training data: anomaly-free images of the target data set, plus an unrelated "anomaly source" image set used only as texture for synthetic anomalies (§3.3, §4.1). No real anomaly and no anomaly annotation is used.
- Output: a per-pixel anomaly score map $M_o$ of the input size and an image score $\eta$ (§3.2, §3.4).
- Data sets: MVTec AD [3], 15 classes (§4.1); DAGM [28], 10 textured classes (§4.3).
- Whether one model is trained per class or one for all classes is not stated (the repository trains one per class; see Repository facts).
- No validation set, early stopping or epoch selection is described; the schedule is fixed at 700 epochs (§4.1). AUROC and AP need no threshold. The threshold behind the DAGM TPR, TNR and accuracy (Table 4) is not stated.
- Ablations (Table 3, Fig. 9) are reported in benchmark metrics (derived: measured on the test sets).

# Core idea

Two networks trained together (§3, Fig. 3). A reconstructive encoder-decoder receives a synthetically corrupted image and must output the clean image. A U-Net-like discriminative network receives the input and the reconstruction concatenated channel-wise and segments the corrupted pixels. Because the ground-truth mask of the corruption is known, both are trained with ordinary supervised losses. The authors argue that learning the distance between a region and its reconstruction generalises to real anomalies better than learning the look of synthetic anomalies (§1, Fig. 2).

# Claimed contributions

No numbered list; one main contribution is named.

- C1: "we propose, as our main contribution, a new deep surface anomaly detection network, discriminatively trained in an end-to-end manner on synthetically generated just-out-of-distribution patterns, which do not have to faithfully represent the target-domain anomalies." (§1, p. 2)
- Further claims: direct localisation without "additional complicated post-processing of the network output" (Abstract); it "outperforms the recent, more complex, state-of-the-art methods by a large margin" (§1, p. 2; on MVTec AD at that time).

# How the synthetic anomaly is made (§3.3, Figs. 4-5)

The authors' aim is not realism but "just-out-of-distribution appearances", from which a distance function to normality can be learned.

1. Shape. A noise image $P$ from a Perlin noise generator [18] is binarised by a threshold "sampled uniformly at random" into the mask $M_a$. The threshold interval, the noise frequency or scale and the noise resolution are not stated.
2. Texture. A source image $A$ is sampled from an anomaly source data set unrelated to the input distribution. The data set used is the Describable Textures Dataset (DTD) [9] (§4.1). The number of images and how $A$ is resized or cropped are not stated.
3. Augmentation of the texture. Inspired by RandAugment [10], 3 functions are sampled from {posterize, sharpness, solarize, equalize, brightness change, color change, auto-contrast} and applied to $A$. Their magnitudes are not stated.
4. Blending (Eq. 4):
$$
I_a = \overline{M}_a \odot I + (1-\beta)\,(M_a \odot I) + \beta\,(M_a \odot A)
$$
$I$ is the anomaly-free image, $\overline{M}_a$ the inverse of $M_a$, $\odot$ element-wise product, and the opacity $\beta$ is uniform on $[0.1, 1.0]$. $\beta = 1$ replaces the masked pixels by the texture; small $\beta$ leaves a faint change (derived). The mask boundary is not feathered (derived from Eq. 4 with binary $M_a$).

The result is the triplet $(I, I_a, M_a)$. The mask $M_a$ is the segmentation target whatever the value of $\beta$ (derived).

Probability of corrupting a training sample: not stated. Neither a fraction of clean training samples nor the number of Perlin regions is given.

Separately, the anomaly-free images are augmented by rotation in $(-45, 45)$ degrees "to alleviate overfitting due to the relatively small anomaly-free training set size" (§4.1). No per-class exception is mentioned.

Checked by implementation: Eq. 4 leaves every pixel outside $M_a$ unchanged and equals $I + \beta(A - I)$ inside. With Perlin noise scaled to about $[-1, 1]$, the masked share of the image depends strongly on the threshold (8 by 8 cells: about 50% at 0, 26% at 0.2, 6% at 0.5, 0.5% at 0.7), so the unstated threshold interval matters.

# Networks (§3.1, §3.2, Fig. 3)

## Reconstructive sub-network

An encoder-decoder "that converts the local patterns of an input image into patterns closer to the distribution of normal samples"; it is trained to output $I$ from $I_a$. Fig. 3 draws it without skip connections. Depth, channel widths, activations and normalisation layers are not stated.

## Discriminative sub-network

"U-Net [21]-like"; Fig. 3 shows skip connections. Input $I_c$: channel-wise concatenation of the reconstruction $I_r$ and the input image. In training the input is the corrupted image (Fig. 3); the text calls it $I$ (§3.2). Derived: 6 input channels for RGB. Output: anomaly score map $M_o$, same size as the input. The output activation (softmax or sigmoid) is not stated. Depth and widths are not stated.

## What is trained and what is pretrained

Both sub-networks are trained jointly, "end-to-end" (§1, §5). No pretrained weights, backbone or frozen part is described; derived: both are trained from scratch. ImageNet appears only as an alternative texture source in the ablation (§4.2). No stop-gradient is stated: the reconstructive network also receives a training signal from the segmentation loss (§3.1).

# Losses (§3.1, §3.2)

$$
L_{SSIM}(I, I_r) = \frac{1}{N_p}\sum_{i=1}^{H}\sum_{j=1}^{W} 1 - SSIM(I, I_r)_{(i,j)} \qquad \text{(Eq. 1)}
$$

$H, W$ image height and width, $N_p$ number of pixels, $SSIM(\cdot)_{(i,j)}$ the SSIM [27] of the patches of $I$ and $I_r$ centred at $(i,j)$.

$$
L_{rec}(I, I_r) = \lambda\, L_{SSIM}(I, I_r) + l_2(I, I_r) \qquad \text{(Eq. 2)}
$$

$$
L(I, I_r, M_a, M) = L_{rec}(I, I_r) + L_{seg}(M_a, M) \qquad \text{(Eq. 3)}
$$

$L_{seg}$ is the focal loss [14] on the discriminative output against $M_a$ (§3.2), used "to increase robustness towards accurate segmentation of hard examples". $M$ in Eq. 3 is the output mask, written $M_o$ elsewhere. The two terms are added with unit weight.

Not stated: the value of $\lambda$; the SSIM window size and constants; whether $l_2$ is a norm, squared norm or mean; focal-loss $\gamma$ and $\alpha$.

# Training (§4.1)

| Item | Value |
|---|---|
| Epochs (MVTec AD) | 700 |
| Learning rate | $10^{-4}$, multiplied by 0.1 after 400 and after 600 epochs |
| Anomaly-free image augmentation | rotation in $(-45, 45)$ degrees |
| Anomaly source | DTD [9] |
| DAGM | "the same parameters as in previous experiments" (§4.3) |

Not stated: optimiser, batch size, input resolution, cropping, weight initialisation, framework, hardware.

# Anomaly map and image score (§3.4)

- Map: the network output $M_o$ itself, at input size. No upsampling step and no Gaussian smoothing is described.
- Image score (Eq. 5):
$$
\eta = \max\big(M_o * f_{s_f\times s_f}\big),
$$
$f_{s_f\times s_f}$ a mean filter of size $s_f\times s_f$, $*$ convolution; Fig. 3 draws it as local average pooling followed by global max pooling. The value of $s_f$ and the padding are not stated.
- The mean filter is introduced for the image score; whether the pixel metrics use $M_o$ raw or filtered is not stated (derived reading: raw).
- The authors tried a classification network for the image score in a preliminary study and "did not observe improvements" over Eq. 5.

# Reported results

## Metrics (§4.1)

Image-level AUROC for detection, pixel-level AUROC for localisation, and pixel-wise average precision (AP), in percent. The authors add AP because with few anomalous pixels the false-positive rate stays low despite false positives, so pixel AUROC does not reflect localisation accuracy well. Averages are over the 15 classes. No seeds or standard deviations are reported. No AU-PRO. How AP is aggregated over images is not stated.

## MVTec AD detection, image AUROC (Table 1, p. 5)

[1] GANomaly, [26] dual auto-encoder GAN, [4] Uninformed Students, [31] RIAD, [20] Rippel et al. (Gaussian on pretrained features), [11] PaDiM. Which baseline columns the authors ran and which they took from the papers is not stated.

| Class | [1] | [26] | [4] | [31] | [20] | [11] | DRÆM |
|---|---|---|---|---|---|---|---|
| bottle | 79.4 | 98.3 | 99.0 | 99.9 | 100 | 99.9 | 99.2 |
| capsule | 72.1 | 68.7 | 86.1 | 88.4 | 92.3 | 91.3 | 98.5 |
| grid | 74.3 | 86.7 | 81.0 | 99.6 | 92.9 | 96.7 | 99.9 |
| leather | 80.8 | 94.4 | 88.2 | 100 | 100 | 100 | 100 |
| pill | 67.1 | 76.8 | 87.9 | 83.8 | 83.4 | 93.3 | 98.9 |
| tile | 72.0 | 96.1 | 99.1 | 98.7 | 97.4 | 98.1 | 99.6 |
| transistor | 80.8 | 79.4 | 81.8 | 90.9 | 95.9 | 97.4 | 93.1 |
| zipper | 74.4 | 78.1 | 91.9 | 98.1 | 97.9 | 90.3 | 100 |
| cable | 71.1 | 66.5 | 86.2 | 81.9 | 94.0 | 92.7 | 91.8 |
| carpet | 82.1 | 90.3 | 91.6 | 84.2 | 95.5 | 99.8 | 97.0 |
| hazelnut | 87.4 | 100 | 93.1 | 83.3 | 98.7 | 92.0 | 100.0 |
| metal nut | 69.4 | 81.5 | 82.0 | 88.5 | 93.1 | 98.7 | 98.7 |
| screw | 100 | 100 | 54.9 | 84.5 | 81.2 | 85.8 | 93.9 |
| toothbrush | 70.0 | 95.0 | 95.3 | 100 | 95.8 | 96.1 | 100 |
| wood | 92.0 | 97.9 | 97.7 | 93.0 | 97.6 | 99.2 | 99.1 |
| avg (as printed) | 78.2 | 87.3 | 87.7 | 91.7 | 94.4 | 95.5 | 98.0 |

The authors state the highest AUROC in 9 of 15 classes (derived: counting ties; strictly highest in 5) and a margin of 2.5 percentage points over the previous best (§4.1).

## MVTec AD localisation, pixel AUROC / AP (Table 2, p. 6)

US = Uninformed Students [4].

| Class | US [4] | RIAD [31] | PaDiM [11] | DRÆM |
|---|---|---|---|---|
| bottle | 97.8 / 74.2 | 98.4 / 76.4 | 98.2 / 77.3 | 99.1 / 86.5 |
| capsule | 96.8 / 25.9 | 92.8 / 38.2 | 98.6 / 46.7 | 94.3 / 49.4 |
| grid | 89.9 / 10.1 | 98.8 / 36.4 | 97.1 / 35.7 | 99.7 / 65.7 |
| leather | 97.8 / 40.9 | 99.4 / 49.1 | 99.0 / 53.5 | 98.6 / 75.3 |
| pill | 96.5 / 62.0 | 95.7 / 51.6 | 95.7 / 61.2 | 97.6 / 48.5 |
| tile | 92.5 / 65.3 | 89.1 / 52.6 | 94.1 / 52.4 | 99.2 / 92.3 |
| transistor | 73.7 / 27.1 | 87.7 / 39.2 | 97.6 / 72.0 | 90.9 / 50.7 |
| zipper | 95.6 / 36.1 | 97.8 / 63.4 | 98.4 / 58.2 | 98.8 / 81.5 |
| cable | 91.9 / 48.2 | 84.2 / 24.4 | 96.7 / 45.4 | 94.7 / 52.4 |
| carpet | 93.5 / 52.2 | 96.3 / 61.4 | 99.0 / 60.7 | 95.5 / 53.5 |
| hazelnut | 98.2 / 57.8 | 96.1 / 33.8 | 98.1 / 61.1 | 99.7 / 92.9 |
| metal nut | 97.2 / 83.5 | 92.5 / 64.3 | 97.3 / 77.4 | 99.5 / 96.3 |
| screw | 97.4 / 7.8 | 98.8 / 43.9 | 98.4 / 21.7 | 97.6 / 58.2 |
| toothbrush | 97.9 / 37.7 | 98.9 / 50.6 | 98.8 / 54.7 | 98.1 / 44.7 |
| wood | 92.1 / 53.3 | 85.8 / 38.2 | 94.1 / 46.3 | 96.4 / 77.7 |
| avg | 93.9 / 45.5 | 94.2 / 48.2 | 97.4 / 55.0 | 97.3 / 68.4 |

The pixel AUROC average of DRÆM (97.3) is 0.1 below that of PaDiM (97.4); the AP average is 13.4 points higher, with a better AP in 11 of 15 classes (§4.1). Fig. 7 shows maps from "our implementation" of Uninformed Students and PaDiM; whether Table 2 uses those implementations is not stated.

## Ablation (Table 3, p. 7), MVTec AD: image AUROC; pixel AUROC / AP

Components: R reconstructive net, D discriminative net, Aug texture augmentation, $\beta$ random opacity, shape and source as listed.

| Variant | R | D | Aug | $\beta$ | Source / shape | Det. | Loc. |
|---|---|---|---|---|---|---|---|
| Disc. | | x | x | x | DTD, Perlin | 93.9 | 92.7 / 62.5 |
| Recon.-AE (SSIM map) | x | | x | x | DTD, Perlin | 83.9 | 89.7 / 47.5 |
| Recon.-AE (MS-GMS map [31]) | x | | x | x | DTD, Perlin | 90.7 | 93.4 / 50.9 |
| Božič et al. [6] network, re-trained on simulated anomalies | | | x | x | DTD, Perlin | 92.8 | 93.9 / 60.7 |
| ImageNet as source | x | x | x | x | ImageNet, Perlin | 97.9 | 97.0 / 67.9 |
| Homogeneous random colour | x | x | | x | colour, Perlin | 96.2 | 92.6 / 56.5 |
| Rectangular masks | x | x | x | x | DTD, rectangles | 96.9 | 96.8 / 65.1 |
| No augmentation, no $\beta$ | x | x | | | DTD, Perlin | 97.4 | 94.5 / 64.3 |
| Augmentation only | x | x | x | | DTD, Perlin | 97.4 | 95.0 / 64.5 |
| $\beta$ only | x | x | | x | DTD, Perlin | 97.9 | 97.1 / 68.4 |
| DRÆM | x | x | x | x | DTD, Perlin | 98.0 | 97.3 / 68.4 |

The value of $\beta$ in the variants without random opacity is not stated.

The authors' readings (§4.2): the discriminative net alone overfits to the simulated anomalies; both parts are needed; the anomaly shape need not be realistic; opacity randomisation narrows most of the localisation gap between no augmentation and the full method.

Fig. 9 (read from the plot; AUROC for detection and localisation against the number of source images, plotted at 1, 2, 16, 64 and the full set of some thousands): with augmentation, one source image already gives about 97 detection and 96 localisation; without it, about 77 and 56.

## DAGM (Table 4, p. 8), image-level

Trained on anomaly-free samples only with the MVTec settings (§4.3). CA is read as classification accuracy (the paper does not expand TPR, TNR or CA). Localisation is not measured because the anomalies are only coarsely labelled (ellipses).

| Method | Supervision | AUROC | TPR | TNR | CA |
|---|---|---|---|---|---|
| RIAD [31] | none | 78.6 | 79.2 | 69.1 | 70.4 |
| US [4] | none | 72.5 | 72.6 | 65.3 | 66.2 |
| MAD [20] | none | 82.4 | 78.7 | 85.7 | 66.2 |
| PaDiM [11] | none | 95.0 | 83.3 | 97.5 | 95.7 |
| DRÆM | none | 99.0 | 96.5 | 99.4 | 98.5 |
| CADN [32] | weak | - | - | - | 89.1 |
| Rački et al. [19] | full | 99.6 | 99.9 | 99.5 | - |
| Lin et al. [15] | full | 99.0 | 99.4 | 99.9 | - |
| Božič et al. [6] | full | 100 | 100 | 100 | 100 |

## Running time and memory

Not reported: no inference or training time, memory, parameter count or hardware.

# Assumptions

1. Training images are anomaly-free (§3). Hard.
2. A corrupted region can be restored to normal appearance by a network trained on normal images, so that input and reconstruction differ there (§3.2). Soft.
3. Real anomalies differ from their reconstruction in a way that resembles how synthetic corruptions do (§1, §3.3; derived). Soft.
4. The anomaly source set is unrelated to the input distribution (§3.3).

# Failure regime

From §4.1 and Figs. 6 and 11; the paper has no limitations section.

- Missing parts of an object are "especially difficult to detect", because the region left behind contains common background features. Example: a cut transistor lead, where only a small region of the lead is marked (Fig. 6).
- Anomalies close to the normal distribution reduce performance in some classes (§4.1, no class named for this).
- Ambiguous ground truth: for a pill whose mask covers the whole object although only yellow dots are anomalous, the map marks the dots (Fig. 6). The authors say such ambiguities "also impact the AP score of the evaluated methods".
- Table 1: lowest DRÆM classes are cable 91.8, transistor 93.1, screw 93.9. Table 2: lowest AP are toothbrush 44.7, pill 48.5, capsule 49.4.

# Numerical sensitivity

- Opacity and texture augmentation: Table 3 and Fig. 9; their effect is largest on localisation and with few source images.
- Class imbalance in pixels is addressed with the focal loss (§3.2).
- The balance of $L_{SSIM}$, $l_2$ and focal loss depends on $\lambda$ and the reductions, which are not stated (derived).
- The image score depends on $s_f$, which is not stated.

# Applicability

- Use when (the authors' case): only anomaly-free images exist, pixel-accurate localisation matters, and defects are local surface anomalies (§1, §5).
- Don't use when (derived): defects are mainly missing parts (§4.1); a method with no training per data set is required.
- Compared against: GANomaly [1], the dual auto-encoder GAN [26], Uninformed Students [4], RIAD [31], Rippel et al. [20], PaDiM [11]; supervised and weakly supervised networks on DAGM.

# Stated relations

Slugs checked on disk, ids in `docs/papers/index.yaml`. RIAD [31] (an earlier method of the same authors), GANomaly [1], [26], Rippel et al. [20], AE-SSIM [5], Patch SVDD [30], Božič et al. [6], RandAugment [10], Perlin noise [18] and DTD [9] have no page and no registry entry found, and are named in prose.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| uninformed-students | "DRÆM achieves a significant improvement in anomaly segmentation accuracy" against "Uninformed Students [4] and PaDim [11]" (§4.1, Fig. 7) | compared_with (authored on draem) | medium | Tables 1, 2, 4. |
| defard2021-padim | same sentence (§4.1); "comparable results ... in terms of AUROC" and higher AP than the previous best-performing methods (§4.1) | compared_with (authored on draem; page `padim` planned in wave 15) | medium | PaDiM's average pixel AUROC is 0.1 higher in Table 2. |
| unet-segmentation | "The discriminative sub-network uses U-Net [21]-like architecture" (§3.2) | feeds_into (authored on unet-segmentation) | medium | One of the two sub-networks. |
| retinanet | "Focal Loss [14] (L_seg) is applied on the discriminative sub-network output" (§3.2) | none | - | Only the loss of [14] is used; the detector is not involved. Link in prose. |
| li2021-cutpaste | not cited | none | - | Neither paper names the other. |
| bergmann2019-mvtec-ad | "DRÆM is evaluated on the recent challenging MVTec anomaly detection dataset [3]" (§4.1) | none | - | Data set, not a method relation. |

# Connections

- Builds on: ronneberger2015-unet; focal loss [14]; SSIM reconstruction losses [5, 31]; Perlin noise [18]; RandAugment-style sampling [10]; DTD [9].
- Enables: not stated.
- Refutes / supersedes: none claimed formally.

# Suspected misprints and inconsistencies

1. The AP margin is 13.4 percentage points in §4.1 and 13.5 in §5; Table 2 gives $68.4 - 55.0 = 13.4$.
2. Table 1, PaDiM column [11]: the 15 printed values average 95.42, the printed average is 95.5 (derived). With 95.4 the margin would be 2.6, not the stated 2.5.
3. §4.2 says Recon.-AE outperforms AE-SSIM [5] "(see results in Table 2)"; Table 2 has no AE-SSIM column.
4. Table 4, MAD [20]: CA 66.2 lies below both TPR 78.7 and TNR 85.7, which one set of decisions pooled over images cannot give (derived; per-class averaging could in principle), and it equals the CA of US [4].
5. §4.1 says DRÆM achieves state-of-the-art results "across all MVTec classes for surface anomaly detection as well as localization"; Tables 1 and 2 show other methods higher in several classes.
6. The Abstract and §5 say DRÆM outperforms the supervised methods in localisation accuracy on DAGM; §4.3 says localisation accuracy is not measured there. The support is visual (Fig. 11).
7. §4.2 says the colour variant "still achieves state-of-the-art results"; its pixel AUROC (92.6) is below PaDiM's and RIAD's averages in Table 2, while its detection AUROC (96.2) and AP (56.5) are above them (derived).
8. The loss is $L_{seg}$ in the text and $L_{focal}$ in Fig. 3; the output mask is $M_o$ in the text and $M$ in Eq. 3.
9. Table 1: DRÆM's 100.0 on hazelnut is bold, the equal 100 of [26] is not.
10. Table 2, leather: PaDiM's pixel AUROC 99.0 is bold, but RIAD's 99.4 is higher.

# Repository facts (not in the paper)

Source: the authors' repository github.com/VitjanZ/DRAEM, head commit 2dbf67397ab5c10a1494e5ae70ab59a25d7c35ef (12 October 2021), MIT licence, not a fork; read, not run. The paper does not name it. These values describe the released code, not necessarily the runs behind the tables.

| Item | Repository | Paper |
|---|---|---|
| Input | image, mask and whole texture image resized to $256\times256$, range $[0,1]$, no mean/std normalisation | not stated |
| Models | one per class | not stated |
| Optimiser | Adam; README example: learning rate $10^{-4}$, batch size 8, 700 epochs | learning rate and 700 epochs only |
| Schedule | factor 0.2 at 80% and 90% of the epochs (560 and 630 of 700) | factor 0.1 after 400 and 600 |
| Losses | mean squared error + (1 - mean SSIM) + focal loss, all weights 1 ($\lambda = 1$); SSIM window 11, Gaussian $\sigma$ 1.5; focal $\gamma = 2$, no class weight | $\lambda$, window, $\gamma$ not stated |
| Perlin mask | cells per axis $2^k$, $k$ uniform in 0..5, independent per axis; noise rotated by up to 90 degrees; fixed threshold 0.5 | random threshold |
| Opacity of the texture | uniform on about $[0.2, 1.0]$ (code: $1-b$, $b\in[0, 0.8)$) | $[0.1, 1.0]$ |
| Texture augmentation | 3 of 10 functions; adds gamma contrast, invert and rotation to the paper's list | 3 of 7 |
| Clean training samples | probability 0.5 | not stated |
| Rotation of normal images | within 90 degrees, probability 0.3 | within 45 degrees |
| Networks | reconstructive: base width 128, 4 poolings, no skips; discriminative: base width 64, 5 poolings, skips, 6 input channels, 2-class softmax; batch normalisation; convolution weights from $N(0, 0.02^2)$ | not stated |
| Image score | $s_f = 21$, stride 1, zero padding | $s_f$ not stated |
| Pixel metrics | unfiltered map, pixels of all test images of a class pooled, then mean over classes | not stated |

- Test set and epoch: `train_DRAEM.py` reads only `train/good` and the texture set; it computes no metric, and overwrites one checkpoint after every epoch, so the last epoch is kept. `test_DRAEM.py` evaluates one given checkpoint. The code therefore contains no selection of an epoch on the test set. How the number of epochs was chosen is not documented: the released checkpoints are named with 800 epochs, the paper and the README example say 700.
- The README reports 98.1 image AUROC, 97.5 pixel AUROC and 68.9 pixel AP for the released checkpoints (paper: 98.0, 97.3, 68.4).

# Not stated

Repository values for several of these are in the section above.

- Data and input: image resolution and cropping; handling of texture images; DTD image count.
- Synthetic anomalies: Perlin parameters; threshold interval; probability of leaving a sample clean; augmentation magnitudes.
- Networks: depth, widths, activations, normalisation, output activation, initialisation, parameter count.
- Training: optimiser, batch size, framework, hardware; one model per class or not.
- Losses: $\lambda$, SSIM window and constants, reductions, focal $\gamma$ and $\alpha$.
- Scoring: $s_f$; whether pixel metrics use the filtered map.
- Evaluation: AP aggregation; seeds; which baseline numbers were rerun; DAGM decision threshold.
- Running time, memory, code repository (none is named in the cached file).

# Atlas update plan

A model page `draem` is planned (wave 15). The relations above are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: draem
Type: model
Category: domain `anomaly-detection` (add to family `anomaly-detectors` in `content/families.yaml` in the same change); tasks anomaly-detection, anomaly-segmentation
Primary source: this paper
- Motivation: reconstruction methods need hand-made comparison functions; segmentation trained on synthetic defects overfits to their look (§1).
- Architecture: reconstructive encoder-decoder and U-Net-like discriminative net on the concatenation; trained jointly from anomaly-free images (no pretraining described).
- Synthetic anomaly: Perlin mask, DTD texture, 3 of 7 augmentations, Eq. 4 with $\beta\in[0.1,1.0]$.
- Training objective: Eqs. 1-3; schedule of §4.1; list what is missing.
- Inference: $M_o$; Eq. 5.
- Assessment: Tables 1, 2, 4 with metrics; ablation Table 3; missing-part failure; no timing reported.
- Implementations: none named in the paper; official repository in Repository facts.
- Prerequisite candidates: visual-anomaly-detection, unet-segmentation or convolutional-neural-network.
- References: this paper; `ronneberger2015-unet`, `lin2017-retinanet`, `bergmann2019-mvtec-ad`, `defard2021-padim`, `bergmann2020-uninformed-students`.

## UPDATE: visual-anomaly-detection
Section: method families and metrics
- Synthetic-anomaly plus reconstruction family, trained end to end on normal images and a texture set.
- Metrics: the authors' argument for pixel AP beside pixel AUROC (§4.1), with the DRÆM/PaDiM pair of Table 2 (AUROC 97.3 vs. 97.4, AP 68.4 vs. 55.0) as an example.

## UPDATE: unet-segmentation
Section: relations / Where it appears
- Candidate `feeds_into` draem (medium), after confirmation.

# Provenance

- Abstract, Fig. 1, positioning, contribution: Abstract, §1, pp. 1-2, Fig. 2. Related work: §2, pp. 2-3.
- Overview and reconstructive net, Eqs. 1-2: §3, §3.1, p. 3. Discriminative net, Eq. 3: §3.2, p. 3.
- Synthetic anomalies: §3.3, pp. 3-4, Eq. 4, Figs. 3-5. Scoring, Eq. 5: §3.4, p. 4.
- Metrics, schedule, DTD, Table 1: §4.1, p. 5. Failure discussion: §4.1, pp. 5-6, Fig. 6. Table 2, Fig. 7: p. 6.
- Ablation: §4.2, pp. 6-7, Table 3, Figs. 9-10 (Fig. 9 on p. 8).
- DAGM: §4.3, pp. 7-8, Table 4, Fig. 11. Conclusion: §5, p. 8.
