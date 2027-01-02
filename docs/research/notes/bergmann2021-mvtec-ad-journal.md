---
paper_id: bergmann2021-mvtec-ad-journal
title: "The MVTec Anomaly Detection Dataset: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection"
authors: ["P. Bergmann", "K. Batzner", "M. Fauser", "D. Sattlegger", "C. Steger"]
year: 2021
url: https://mediatum.ub.tum.de/download/1625454/1625454.pdf
created: 2027-01-02
relevant_atlas_pages: [visual-anomaly-detection, uninformed-students]
---

Cache edition note: the cached PDF is the published Springer article, International Journal of Computer Vision 129:1038-1059 (2021), 22 pages, received 15 April 2020, accepted 2 November 2020, online 6 January 2021, CC BY 4.0 (p. 1054). Appendix A (additional tables and figures) is on pp. 1054-1057. Page numbers below are journal pages. The conference version (CVPR 2019) has its own note, `bergmann2019-mvtec-ad.md`.

# Setting

A data set and benchmark paper; it proposes no detection method. The authors are at MVTec Software GmbH, P. Bergmann also at TU Munich (p. 1038).

- The authors separate two problems (§1, pp. 1038-1039): **novelty detection**, image-level classification where inlier and outlier distributions differ significantly, and **anomaly detection**, finding and ideally segmenting anomalies in images very close to the training data.
- **Training:** defect-free images only (§3, p. 1043). One data category at a time (§6.1 describes training "for each dataset category", pp. 1047-1048). This is the one-class setting (§2.1.2, p. 1041).
- **Validation:** 10% of the defect-free training images of each category, split off at random; the same split for all methods (§6.1, p. 1047).
- **Test:** defect-free and defective images of the same category, pixel-precise ground truth for the defects (§3, pp. 1043-1044).
- **Output that is evaluated:** a real-valued score $A_i(p)$ for each pixel $p$ of test image $I_i$, larger meaning more likely anomalous (§4, p. 1044). The binary prediction is $A_i(p) > t$. Ground truth is $G_i(p)\in\{0,1\}$.
- **Use of anomalous data:** none in training and none for threshold estimation (§5, p. 1046: a threshold estimated on anomaly-free data is preferred even if some anomalous samples were available, because they cannot cover all defect types). The thresholds used only for the qualitative Fig. 7 are set from the test set (FPR 0.01). Early stopping and epoch selection are not stated.

No image-level metric is defined or reported in this version: every table and curve is pixel-level or region-level, and no image score is defined.

# Core idea

A 15-category industrial data set (5 textures, 10 objects; 5354 images; 73 defect types; 1888 annotated regions) with normal-only training data, together with an evaluation protocol for anomaly segmentation: pixel-level and region-level metrics, areas under four kinds of curve with a limit on the false positive rate, and four ways to fix a threshold from anomaly-free validation images (§3-§5). Seven methods are run on it (§6). The authors' findings are that methods using descriptors of ImageNet-pretrained networks are ahead of methods that learn from the anomaly-free data from scratch, and that threshold selection from anomaly-free data is hard (Abstract; §6; §7).

# Claimed contributions

§1, pp. 1039-1040 (the authors' claims).

- C1: "a novel and comprehensive dataset for the task of unsupervised anomaly detection in natural image data": 5354 high-resolution images of five textures and ten objects, 73 anomaly types, pixel-accurate ground truth (1888 regions).
- C2: "a thorough evaluation of current state-of-the-art methods as well as more traditional methods for unsupervised anomaly segmentation"; the methods do not perform equally well across categories; those leveraging descriptors of pretrained networks outperform all others evaluated; generative methods trained from scratch "show considerable room for improvement".
- C3: "a thorough discussion on various evaluation metrics and threshold estimation techniques" and of runtime and memory consumption.

# What the journal version adds over CVPR 2019

Stated by the paper (§1, p. 1039): multiple performance measures with a discussion of their advantages and shortcomings; threshold estimation techniques; updated implementations of the methods of the preceding version; one additional recent deep method (Student-Teacher, Bergmann et al. 2020); a discussion of execution time and memory.

Comparison made for this note against the CVPR PDF (`bergmann2019-mvtec-ad`, §4, pp. 9596-9598). The data set counts of Table 1 are the same in both.

| Item | CVPR 2019 | IJCV 2021 |
|---|---|---|
| Image-level results | accuracy on defect-free and on defective images (Table 2) | none |
| Region measure | relative per-region overlap at one estimated threshold | PRO, its curve over FPR, areas up to several limits |
| Threshold-free measure | ROC AUC (no FPR limit mentioned) | AU-PR (full), AU-ROC, AU-PRO, AU-IoU (FPR up to 0.3) |
| Threshold | one rule (the GMM model brings its own threshold): raise $t$ until the largest region on validation images is just below a user-defined minimum defect area, per category | maximum, p-quantile, k-sigma, max-area (0.1% of image area) |
| GAN | AnoGAN (third-party code), latent 64, 128×128, 300 latent-search iterations | f-AnoGAN (authors' code), latent 128, 64×64, encoder |
| Autoencoders | latent 100; texture stride 30 | latent 128; texture stride 64 |
| Feature dictionary | 10 centres; 16×16 patches; stride 4; objects at 256×256, textures at 512×512 | 50 centres; 128×128 patches; stride 8; original resolution |
| Texture inspection | textures only; 10 training images | textures and objects; up to 50 images |
| Variation model | subset of objects; 30 images; grayscale | all categories in the tables; all training images; per channel |
| Student-Teacher | not included | included |
| Data description | Table 1 | adds grayscale column, Fig. 3 (defect sizes), Table 8 (images per defect type), annotation rules |

Because of the FPR limit, the journal's AU-ROC values (Table 5) are not comparable with the CVPR ROC AUC values (derived).

# Data set (§3, pp. 1043-1044)

## Totals

- 15 categories; 3629 training images; 1725 test images (467 defect-free, 1258 defective); 5354 in all (Table 1, p. 1042; §3).
- 73 defect types, on average five per category; 1888 annotated anomalous regions (§3).
- Only 2.7% of all test-set pixels are labelled anomalous (§4.3, p. 1046).

## Per category (Table 1, p. 1042; defect types from Table 8, p. 1057, number of images in brackets)

"Median size" is the median area of a connected ground-truth component divided by the number of pixels of the image. It is **read from the box plot of Fig. 3** (p. 1043, logarithmic axis) and approximate.

| Category | Train | Test good | Test defective | Defect groups | Defect regions | Side (px) | Gray | Median size | Defect types (images) |
|---|---|---|---|---|---|---|---|---|---|
| Carpet | 280 | 28 | 89 | 5 | 97 | 1024 | | 1.2e-2 | color (19), cut (17), hole (17), metal contamination (17), thread (19) |
| Grid | 264 | 21 | 57 | 5 | 170 | 1024 | yes | 1.8e-3 | bent (12), broken (12), glue (11), metal contamination (11), thread (11) |
| Leather | 245 | 32 | 92 | 5 | 99 | 1024 | | 4e-3 | color (19), cut (19), fold (17), glue (19), poke (18) |
| Tile | 230 | 33 | 84 | 5 | 86 | 840 | | 7.5e-2 | crack (17), glue strip (18), gray stroke (16), oil (18), rough (15) |
| Wood | 247 | 19 | 60 | 5 | 168 | 1024 | | 7e-3 | color (8), combined (11), hole (10), liquid (10), scratch (21) |
| Bottle | 209 | 20 | 63 | 3 | 68 | 900 | | 5e-2 | broken large (20), broken small (22), contamination (21) |
| Cable | 224 | 58 | 92 | 8 | 151 | 1024 | | 2e-2 | bent wire (13), cable swap (12), combined (11), cut inner insulation (14), cut outer insulation (10), missing cable (12), missing wire (10), poke insulation (10) |
| Capsule | 219 | 23 | 109 | 5 | 114 | 1000 | | 3.5e-3 | crack (23), faulty imprint (22), poke (21), scratch (23), squeeze (20) |
| Hazelnut | 391 | 40 | 70 | 4 | 136 | 1024 | | 6e-3 | crack (18), cut (17), hole (18), print (17) |
| Metal nut | 220 | 22 | 93 | 4 | 132 | 700 | | 2e-2 | bent (25), color (22), flip (23), scratch (23) |
| Pill | 267 | 26 | 141 | 7 | 245 | 800 | | 4e-3 | color (25), combined (17), contamination (21), crack (26), faulty imprint (19), pill type (9), scratch (24) |
| Screw | 320 | 41 | 119 | 5 | 135 | 1024 | yes | 3e-3 | manipulated front (24), scratch head (24), scratch neck (25), thread side (23), thread top (23) |
| Toothbrush | 60 | 12 | 30 | 1 | 66 | 1024 | | 2e-3 | defective (30) |
| Transistor | 213 | 60 | 40 | 4 | 44 | 1024 | | 1.8e-2 | bent lead (10), cut lead (10), damaged case (10), misplaced (10) |
| Zipper | 240 | 32 | 119 | 7 | 177 | 1024 | yes | 1.4e-2 | broken teeth (19), combined (16), fabric border (17), fabric interior (16), rough (17), split teeth (18), squeezed teeth (16) |
| **Total** | **3629** | **467** | **1258** | **73** | **1888** | | | | |

Derived: the Table 8 counts add up to the defective test images of Table 1 in every category, and the number of types listed equals the "defect groups" column. "Combined" is counted as a type. Derived: 1258 of 1725 test images (73%) are defective.

Fig. 3 spans relative sizes from roughly 2e-5 (hazelnut, lower whisker) to about 0.5 (outliers of metal nut and transistor), read from the plot.

## Categories and acquisition

- Textures: carpet and grid are regular; leather, tile and wood are random. Objects: some rigid with fixed appearance (bottle, metal nut), one deformable (cable), some with natural variation (hazelnut) (§3, p. 1044).
- Pose: a subset roughly aligned (e.g. toothbrush, capsule, pill), others at random rotation (e.g. metal nut, screw, hazelnut).
- Anomaly kinds: surface defects (scratches, dents), structural ones (distorted parts), and absent parts. The defects were "manually generated with the aim to produce realistic anomalies".
- Camera: 2048×2048 industrial RGB sensor with two bilateral telecentric lenses, magnification 1:5 and 1:1; images then cropped to between 700×700 and 1024×1024.
- Each image shows a unique physical sample; no extra images by re-posing the same object.
- Illumination highly controlled, intentionally altered for some object classes.
- Grid, screw and zipper are single-channel only.

## Annotation rules (§3, p. 1044)

- Annotated and reviewed by the authors; defects were made local to ease labelling.
- Border pixels and ambiguous pixels were preferably labelled anomalous.
- Locally deformed parts: both the deformed area and the region where the part is expected are labelled.
- Missing parts: the expected location is labelled.

Public download: https://www.mvtec.com/company/research/datasets (footnote 1; Data Availability Statement). The licence of the data set is not stated in the paper.

# Metrics (§4, pp. 1044-1046)

## Pixel level (§4.1, Eqs. 1-8)

Counts are summed over all pixels of all $n$ test images:

$$
\mathrm{TP}=\sum_{i=1}^n \big|\{p\mid G_i(p)=1\}\cap\{p\mid A_i(p)>t\}\big| \qquad \text{(Eq. 1)}
$$

FP uses $G_i=0$ and $A_i>t$ (Eq. 2); TN uses $G_i=0$ and $A_i\le t$ (Eq. 3); FN uses $G_i=1$ and $A_i\le t$ (Eq. 4).

$$
\mathrm{TPR}=\frac{\mathrm{TP}}{\mathrm{TP}+\mathrm{FN}},\qquad \mathrm{FPR}=\frac{\mathrm{FP}}{\mathrm{FP}+\mathrm{TN}},\qquad \mathrm{PRC}=\frac{\mathrm{TP}}{\mathrm{TP}+\mathrm{FP}} \qquad \text{(Eqs. 5-7)}
$$

PRC is the paper's symbol for precision. Intersection over union for the class "anomalous", with $P$ all anomalous predictions and $G$ all anomalous ground-truth pixels:

$$
\mathrm{IoU}=\frac{|P\cap G|}{|P\cup G|}=\frac{\mathrm{TP}}{\mathrm{TP}+\mathrm{FP}+\mathrm{FN}} \qquad \text{(Eq. 8)}
$$

The authors' account: these are easy and cheap to compute, but treating pixels independently biases them towards large regions, and one large detected defect can make up for many missed small ones (§4.1, p. 1045). Defect sizes vary greatly (Fig. 3), hence region-level measures.

## Region level: per-region overlap, PRO (§4.2, Eq. 9)

The ground truth of each test image is split into connected components. $C_{i,k}$ is the pixel set of component $k$ in image $i$, $P_i$ the pixels of image $i$ predicted anomalous at threshold $t$, $N$ the total number of ground-truth components in the evaluated data:

$$
\mathrm{PRO}=\frac1N\sum_i\sum_k\frac{|P_i\cap C_{i,k}|}{|C_{i,k}|} \qquad \text{(Eq. 9)}
$$

- The paper's statement of the difference from TPR: PRO averages the TPR over each ground-truth region instead of over all pixels. It is meant for applications where detecting small anomalies matters as much as detecting large ones.
- Precision and IoU are not easily carried over to the per-region case, because they use false positives, and a false positive cannot be assigned to a particular ground-truth region (§4.2, p. 1045; the text says "make use of the FPR").
- So PRO is a mean per-region recall, not an IoU: false positives do not enter it (derived from Eq. 9). They enter only through the FPR axis of the PRO curve.
- The paper does not claim PRO as new: it "has previously been used" (Napoletano et al. 2018; Bergmann et al. 2020).
- The CVPR 2019 paper calls its region measure "relative per-region overlap" and gives no formula (CVPR §4.3, p. 9597). The journal does not use that phrase.
- Derived: components of all images are pooled with equal weight; there is no prior average per image. Defect-free images add nothing to PRO but add pixels to FPR.
- Connectivity (4 or 8) is not stated.

## Threshold-independent measures (§4.3)

Curves, each evaluated over thresholds:

| Curve | Axes |
|---|---|
| ROC | FPR against TPR |
| PR | TPR (recall) against precision |
| PRO curve | FPR against PRO |
| IoU curve | FPR against IoU |

The area under a curve is the measure (AU-ROC, AU-PR, AU-PRO, AU-IoU). Tables give areas per category and their mean over the 15 categories (Table 3, caption).

**False positive rate limit.** The reasons given (§4.3, p. 1046): anomalous pixels are rare (2.7% of test pixels), so thresholds with a large FPR give segmentations that are no longer meaningful; in industry a large FPR would mean many good parts rejected. Fig. 4 (one metal nut image, thresholds set to FPR 1, 3, 10, 30, 50 and 100% on that image) is the example: at 1% the colour defect is well detected, and at 30% the result is already degenerate. Therefore the area is computed only up to a given FPR and **normalized** so that the largest attainable value is 1. The PR curve, which does not use the FPR, is always integrated completely.

- Default limit: **0.3** for ROC, PRO and IoU curves (§6.2, p. 1049; Table 3 caption).
- The limit of 30% and the normalisation to 1 are older than this paper: Bergmann et al. 2020 (`bergmann2020-uninformed-students`, Table 1 and the evaluation paragraph) already integrates the PRO curve up to an average per-pixel FPR of 30%. This paper cites that work for PRO but not for the limit.
- AU-PRO is also reported for limits 0.01, 0.05 and 1.00 (Table 3).
- The authors' advice (§6.2, p. 1050): the limit changes rankings and must be chosen according to the application; where low FPR is crucial one might prefer small limits.
- No further argument is given for the value 0.3 itself. The number of thresholds, the integration rule and the interpolation at the limit are not stated.

Derived: the normalisation is division by the limit $L$, since the mean height of the zipper curves in Fig. 6 over FPR 0 to 0.3 reproduces the zipper rows of Tables 5-7. A score that is random with respect to the ground truth has TPR = PRO = FPR in expectation, so its normalised AU-ROC and AU-PRO up to $L$ are $L/2$, that is **0.15** at $L=0.3$, not 0.5. Chance AU-PR equals the fraction of anomalous pixels. Several entries of Tables 5 and 6 are close to 0.15 (e.g. SSIM autoencoder on tile, variation model on carpet).

Properties the paper states for the IoU curve (§6.2, p. 1050): IoU is bounded by the maximum precision attained, so low-precision methods have low IoU at every threshold; at large FPR it tends to the fraction of anomalous pixels. Derived: since IoU falls with FPR even for a perfect ranking, AU-IoU up to 0.3 cannot come near 1 when anomalous pixels are rare (about 0.23 for a perfect ranking with 2.7% anomalous pixels and division by the limit), so the small values of Table 7 are not on the scale of the other areas.

On when the measures agree (§6.2, p. 1050): for zipper, whose defect sizes vary less than in other categories, the ROC and PRO curves are similar (Fig. 6).

# Threshold estimation (§5, pp. 1046-1047; evaluation §6.3, pp. 1052-1053)

All four use anomaly-free validation images only. The goal stated: separate the distribution of anomaly-free data from the rest so that even subtle deviations are detected.

| Estimator | Definition (§5) | Setting used (§6.3) | Authors' remarks |
|---|---|---|---|
| Maximum | $t$ = maximum of all validation anomaly scores | none | often highly conservative: one outlier pixel can spoil it |
| p-quantile | $t$ such that a fraction $p$ of validation pixels is classified anomaly-free | $p=0.99$ (1% of validation pixels anomalous) | more robust to outliers |
| k-sigma | $t=\mu+k\sigma$, with $\mu,\sigma$ over all validation scores | $k$ such that, for normally distributed scores, the quantile 0.99 is reached | if scores are not Gaussian, the validation FPR can differ significantly |
| Max-area | allow connected components on validation images whose area does not exceed a predefined maximum | components smaller than 0.1% of the image area | uses spatial layout; the other three are insensitive to the size of false positive regions |

Derived: the $k$ of a one-sided Gaussian 0.99 quantile is about 2.33; the paper does not print $k$. 0.1% of a 1024×1024 image is about 1049 pixels, of a 700×700 image 490 pixels. The resolution at which the areas are measured is not stated.

**Experiment:** categories bottle, pill and wood; for each, the three methods with the best AU-PRO; the FPR and PRO reached on the test set are plotted (Fig. 8, p. 1052).

**Findings (§6.3, authors):**

- Maximum is the most conservative and gives the lowest test FPR, but in some cases produces no true positives at all, because of outliers on the validation set.
- The other estimators permit some false positives on validation images and so give higher FPR on test images.
- p-quantile and k-sigma aim at 1% FPR but give a significantly higher FPR, which the authors attribute to the inaccurate segmentations of each method.
- The p-quantile and k-sigma points of one method are often far apart, indicating that the Gaussian assumption often does not hold.
- Max-area is for many methods only slightly less conservative than maximum: lowering the maximum threshold a little already yields false positive components large enough to count as anomalies.
- Conclusion: choosing a threshold from anomaly-free images alone is highly challenging; one estimator behaves very differently across methods and categories; for applications needing very low FPR one risks a threshold that detects nothing, and allowing many false positives gives useless segmentations.

**Fig. 8 values, read from the plot** (approximate, about ±0.005 in FPR and ±0.02 in PRO), written as FPR / PRO on the test set:

| Category, method | Maximum | p-quantile | k-sigma | Max-area |
|---|---|---|---|---|
| Bottle, Student-Teacher | 0.01 / 0.52 | 0.08 / 0.96 | 0.12 / 0.99 | 0.01 / 0.63 |
| Bottle, Feature Dictionary | 0.02 / 0.61 | 0.09 / 0.94 | 0.12 / 0.95 | 0.025 / 0.74 |
| Bottle, SSIM autoencoder | 0.00 / 0.00 | 0.01 / 0.27 | 0.05 / 0.53 | 0.00 / 0.06 |
| Pill, Student-Teacher | 0.01 / 0.58 | 0.05 / 0.95 | 0.08 / 0.99 | 0.01 / 0.64 |
| Pill, Feature Dictionary | 0.01 / 0.21 | 0.04 / 0.76 | 0.08 / 0.88 | 0.01 / 0.36 |
| Pill, l2 autoencoder | 0.00 / 0.02 | 0.01 / 0.54 | 0.015 / 0.57 | 0.00 / 0.25 |
| Wood, Student-Teacher | 0.025 / 0.76 | 0.19 / 0.99 | 0.28 / 0.99 | 0.05 / 0.90 |
| Wood, Texture Inspection | 0.00 / 0.29 | 0.045 / 0.78 | 0.03 / 0.75 | 0.01 / 0.57 |
| Wood, Feature Dictionary | 0.10 / 0.77 | 0.18 / 0.91 | 0.245 / 0.95 | 0.11 / 0.79 |

Derived from these readings: at a nominal 1% the p-quantile threshold gave test FPRs from about 1% to about 19%. The maximum threshold, which admits no false positive on the validation images, gave about 10% on wood with the Feature Dictionary.

# Methods compared and their settings (§6.1, pp. 1047-1049)

All numbers in the tables come from the authors' own runs; no figures quoted from other papers appear in them. Code sources differ per method as listed.

| Method | Code | Input | Training | Anomaly map |
|---|---|---|---|---|
| f-AnoGAN (Schlegl et al. 2019) | public code of the original authors | grayscale; all images zoomed to 256×256; 64×64 patches | 50 000 random training patches; latent 128; GAN 100 epochs, Adam, lr 1e-4, batch 64; encoder 50 000 iterations, RMSProp, lr 5e-5, batch 64 | per-pixel l2 between input and output; test patches at stride 64 |
| l2 and SSIM autoencoder (CAE of Bergmann et al. 2019b) | built on that architecture | 128×128 patches; extra convolution layer for 256×256 | latent 128; SSIM window 11×11; 100 epochs, Adam, lr 2e-4, batch 128; 10 000 augmented samples per category | objects: whole image reconstructed and compared (l2 or SSIM); textures: patches at stride 64, maps averaged |
| CNN Feature Dictionary (Napoletano et al. 2018) | own implementation | original resolution; 128×128 patches; grayscale replicated to 3 channels | ResNet-18, ImageNet, 512-d average pooling layer; PCA keeping 95% variance; k-means, 50 centres, the descriptor nearest to each centre stored; 100 000 patches | stride 8 |
| Student-Teacher (Bergmann et al. 2020) | architectures of that paper | 256×256 | 3 teachers with receptive fields 17, 33, 65, pretrained on ImageNet with only the feature matching and correlation losses; 3 students per teacher; 100 epochs, Adam, lr 1e-4, batch 1 | dense per-pixel scores (combination rule not restated) |
| GMM texture inspection (Böttger and Ulrich 2016) | HALCON | grayscale, zoomed to 400×400; 4-level pyramid; 7×7 patches | dense-covariance GMM per level; at most 50 random training images | negative log-likelihood per level, normalised to mean 0 and standard deviation 1 on the validation set, then averaged over levels |
| Variation model (Steger et al. 2018, §3.4.1.4) | HALCON | original size | per-pixel mean and standard deviation over all available training images of the category | see below |

Notes on settings:

- **Augmentation** (autoencoder paragraph): textures, random patches cropped evenly across the training images; objects, random translation and rotation of the whole image, then zoom to the input size, plus mirroring where the object permits. SSIM autoencoder trains and tests on grayscale.
- **Variation model alignment** (p. 1049): bottle and metal nut by shape-based matching (Steger 2001, 2002); grid and transistor by normalised cross-correlation template matching; capsule and screw by thresholding followed by a rigid transform from geometric features of the segmented region; other categories not aligned. Score: distance of the test gray value from the mean divided by a multiple of the standard deviation (multiple not stated); per channel, then the pixelwise maximum. Pixels that a transform leaves without overlap get score 0, the smallest value.

Not given for any method: upsampling or smoothing of the anomaly map (no $\sigma$), number of seeds or repeated runs, how hyperparameters were chosen beyond remarks such as "we find ... to work well". The GAN and distillation losses are not written out here.

Number of model parameters is in the table below (Table 4).

# Results

## Means over the 15 categories (Table 3, p. 1048; rank in brackets)

Areas up to FPR 0.3 except AU-PR (full) and the suffixed rows. Best: Student-Teacher in every row.

| Metric | f-AnoGAN | Feature dict. | Student-Teacher | l2-AE | SSIM-AE | Texture insp. | Variation model |
|---|---|---|---|---|---|---|---|
| AU-PR | 0.136 (7) | 0.466 (2) | 0.599 (1) | 0.241 (4) | 0.148 (6) | 0.299 (3) | 0.234 (5) |
| AU-ROC | 0.472 (7) | 0.836 (2) | 0.922 (1) | 0.590 (4) | 0.584 (5) | 0.656 (3) | 0.526 (6) |
| AU-PRO | 0.528 (7) | 0.803 (2) | 0.924 (1) | 0.632 (4) | 0.617 (5) | 0.741 (3) | 0.556 (6) |
| AU-IoU | 0.073 (7) | 0.168 (2) | 0.190 (1) | 0.099 (4) | 0.091 (6) | 0.100 (3) | 0.095 (5) |
| AU-PRO 0.01 | 0.113 (6) | 0.201 (4) | 0.432 (1) | 0.218 (3) | 0.075 (7) | 0.263 (2) | 0.197 (5) |
| AU-PRO 0.05 | 0.249 (7) | 0.459 (3) | 0.734 (1) | 0.372 (4) | 0.279 (6) | 0.488 (2) | 0.328 (5) |
| AU-PRO 1.00 | 0.784 (7) | 0.931 (2) | 0.974 (1) | 0.838 (5) | 0.840 (4) | 0.890 (3) | 0.796 (6) |

Authors' reading (§6.2): rankings are fairly consistent at limit 0.3; changing the limit changes some of them (Feature Dictionary is second at 1.00 and fourth at 0.01). Lowering the limit reduces AU-PRO "within factors of 2 (Student-Teacher) and 11 (SSIM-Autoencoder)", which the authors read as many methods detecting anomalies only when many false positive pixels are allowed. Derived: 2 and 11 match the ratios of the 1.00 row to the 0.01 row (2.25 and 11.2).

The categories are not dominated by one method. The authors' summary is that none of the methods excels on the whole data set (§6, p. 1047).

## AU-PRO up to FPR 0.3 per category (Table 6, p. 1055)

Column order: f-AnoGAN, Feature dictionary, Student-Teacher, l2-AE, SSIM-AE, Texture inspection, Variation model.

| Category | fAG | FD | ST | l2 | SSIM | TI | VM |
|---|---|---|---|---|---|---|---|
| Carpet | 0.253 | 0.895 | 0.914 | 0.306 | 0.392 | 0.855 | 0.165 |
| Grid | 0.626 | 0.757 | 0.973 | 0.798 | 0.847 | 0.857 | 0.545 |
| Leather | 0.584 | 0.819 | 0.971 | 0.519 | 0.389 | 0.981 | 0.394 |
| Tile | 0.252 | 0.873 | 0.949 | 0.251 | 0.166 | 0.472 | 0.425 |
| Wood | 0.517 | 0.778 | 0.929 | 0.520 | 0.530 | 0.827 | 0.455 |
| Bottle | 0.440 | 0.906 | 0.942 | 0.567 | 0.703 | 0.636 | 0.659 |
| Cable | 0.428 | 0.815 | 0.840 | 0.507 | 0.368 | 0.597 | 0.405 |
| Capsule | 0.447 | 0.791 | 0.971 | 0.771 | 0.830 | 0.834 | 0.802 |
| Hazelnut | 0.872 | 0.913 | 0.961 | 0.922 | 0.897 | 0.958 | 0.849 |
| Metal nut | 0.482 | 0.701 | 0.943 | 0.607 | 0.501 | 0.384 | 0.562 |
| Pill | 0.700 | 0.872 | 0.958 | 0.847 | 0.803 | 0.606 | 0.834 |
| Screw | 0.808 | 0.725 | 0.948 | 0.864 | 0.875 | 0.864 | 0.701 |
| Toothbrush | 0.809 | 0.718 | 0.946 | 0.891 | 0.841 | 0.786 | 0.774 |
| Transistor | 0.494 | 0.590 | 0.664 | 0.657 | 0.602 | 0.542 | 0.554 |
| Zipper | 0.202 | 0.897 | 0.955 | 0.457 | 0.515 | 0.923 | 0.221 |
| **Mean** | 0.528 | 0.803 | 0.924 | 0.632 | 0.617 | 0.741 | 0.556 |

## AU-PR per category (Table 2, p. 1046; full curve)

| Category | fAG | FD | ST | l2 | SSIM | TI | VM |
|---|---|---|---|---|---|---|---|
| Carpet | 0.025 | 0.679 | 0.711 | 0.042 | 0.035 | 0.568 | 0.017 |
| Grid | 0.050 | 0.213 | 0.512 | 0.252 | 0.081 | 0.179 | 0.096 |
| Leather | 0.156 | 0.276 | 0.490 | 0.089 | 0.037 | 0.603 | 0.072 |
| Tile | 0.093 | 0.692 | 0.789 | 0.093 | 0.077 | 0.187 | 0.218 |
| Wood | 0.159 | 0.421 | 0.617 | 0.196 | 0.086 | 0.529 | 0.213 |
| Bottle | 0.160 | 0.814 | 0.775 | 0.308 | 0.309 | 0.285 | 0.536 |
| Cable | 0.098 | 0.617 | 0.592 | 0.108 | 0.052 | 0.102 | 0.084 |
| Capsule | 0.033 | 0.157 | 0.377 | 0.276 | 0.128 | 0.071 | 0.226 |
| Hazelnut | 0.526 | 0.404 | 0.585 | 0.590 | 0.312 | 0.689 | 0.485 |
| Metal nut | 0.273 | 0.760 | 0.940 | 0.416 | 0.359 | 0.153 | 0.384 |
| Pill | 0.121 | 0.724 | 0.734 | 0.255 | 0.233 | 0.207 | 0.274 |
| Screw | 0.062 | 0.017 | 0.358 | 0.147 | 0.050 | 0.052 | 0.138 |
| Toothbrush | 0.133 | 0.477 | 0.567 | 0.367 | 0.183 | 0.140 | 0.416 |
| Transistor | 0.130 | 0.364 | 0.346 | 0.381 | 0.191 | 0.108 | 0.309 |
| Zipper | 0.027 | 0.369 | 0.588 | 0.095 | 0.088 | 0.611 | 0.038 |
| **Mean** | 0.136 | 0.466 | 0.599 | 0.241 | 0.148 | 0.299 | 0.234 |

## AU-ROC up to FPR 0.3 (Table 5, p. 1054) and AU-IoU up to FPR 0.3 (Table 7, p. 1055)

Same column order; each cell is AU-ROC ; AU-IoU.

| Category | fAG | FD | ST | l2 | SSIM | TI | VM |
|---|---|---|---|---|---|---|---|
| Carpet | 0.251 ; 0.025 | 0.943 ; 0.139 | 0.927 ; 0.139 | 0.287 ; 0.030 | 0.365 ; 0.034 | 0.874 ; 0.123 | 0.162 ; 0.015 |
| Grid | 0.550 ; 0.030 | 0.872 ; 0.057 | 0.974 ; 0.075 | 0.741 ; 0.050 | 0.820 ; 0.046 | 0.878 ; 0.058 | 0.488 ; 0.032 |
| Leather | 0.574 ; 0.035 | 0.819 ; 0.051 | 0.976 ; 0.072 | 0.491 ; 0.027 | 0.356 ; 0.019 | 0.975 ; 0.074 | 0.381 ; 0.020 |
| Tile | 0.180 ; 0.057 | 0.854 ; 0.315 | 0.946 ; 0.361 | 0.174 ; 0.055 | 0.156 ; 0.044 | 0.314 ; 0.113 | 0.304 ; 0.106 |
| Wood | 0.392 ; 0.089 | 0.720 ; 0.171 | 0.895 ; 0.228 | 0.417 ; 0.096 | 0.404 ; 0.081 | 0.723 ; 0.188 | 0.408 ; 0.096 |
| Bottle | 0.422 ; 0.115 | 0.953 ; 0.327 | 0.943 ; 0.321 | 0.528 ; 0.159 | 0.624 ; 0.187 | 0.454 ; 0.142 | 0.667 ; 0.218 |
| Cable | 0.453 ; 0.080 | 0.797 ; 0.172 | 0.866 ; 0.179 | 0.510 ; 0.087 | 0.302 ; 0.043 | 0.512 ; 0.081 | 0.423 ; 0.069 |
| Capsule | 0.362 ; 0.024 | 0.793 ; 0.061 | 0.952 ; 0.086 | 0.732 ; 0.061 | 0.799 ; 0.061 | 0.698 ; 0.047 | 0.843 ; 0.070 |
| Hazelnut | 0.825 ; 0.141 | 0.911 ; 0.150 | 0.959 ; 0.168 | 0.879 ; 0.150 | 0.847 ; 0.134 | 0.955 ; 0.172 | 0.802 ; 0.133 |
| Metal nut | 0.435 ; 0.188 | 0.862 ; 0.423 | 0.979 ; 0.505 | 0.572 ; 0.262 | 0.539 ; 0.239 | 0.135 ; 0.059 | 0.462 ; 0.217 |
| Pill | 0.504 ; 0.099 | 0.911 ; 0.220 | 0.955 ; 0.231 | 0.690 ; 0.142 | 0.698 ; 0.142 | 0.440 ; 0.100 | 0.666 ; 0.141 |
| Screw | 0.814 ; 0.020 | 0.738 ; 0.013 | 0.961 ; 0.032 | 0.867 ; 0.023 | 0.885 ; 0.021 | 0.877 ; 0.021 | 0.697 ; 0.017 |
| Toothbrush | 0.749 ; 0.080 | 0.916 ; 0.123 | 0.971 ; 0.137 | 0.837 ; 0.104 | 0.846 ; 0.097 | 0.712 ; 0.076 | 0.775 ; 0.099 |
| Transistor | 0.372 ; 0.095 | 0.527 ; 0.153 | 0.566 ; 0.157 | 0.657 ; 0.182 | 0.562 ; 0.143 | 0.363 ; 0.088 | 0.601 ; 0.166 |
| Zipper | 0.201 ; 0.018 | 0.921 ; 0.148 | 0.964 ; 0.168 | 0.474 ; 0.062 | 0.564 ; 0.073 | 0.928 ; 0.162 | 0.209 ; 0.026 |
| **Mean** | 0.472 ; 0.073 | 0.836 ; 0.168 | 0.922 ; 0.190 | 0.590 ; 0.099 | 0.584 ; 0.091 | 0.656 ; 0.100 | 0.526 ; 0.095 |

# Time and memory (§6.4, p. 1053)

The authors give **no exact times or memory figures**, because both depend heavily on implementation details (libraries, parallelisation, freeing of intermediate feature maps); they describe qualitative differences. Hardware, batch size and the image size behind the time ranges are not stated.

| Method | Parameters (Table 4) | Inference time as described (§6.4) |
|---|---|---|
| f-AnoGAN | 24.57 M | several hundred ms (multiple forward passes) |
| CNN Feature Dictionary | 11.46 M | several seconds per image (one score per patch; a larger stride is faster and coarser) |
| Student-Teacher | 26.07 M | each model tens of ms, total several hundred ms |
| l2-autoencoder | 1.20 M | objects (one evaluation, on the GPU): a few ms; textures (strided): several hundred ms |
| SSIM-autoencoder | 1.20 M | as l2-autoencoder |
| Texture inspection (HALCON, CPU) | not counted | hundreds of ms |
| Variation model (HALCON, CPU) | not counted (two parameters per pixel) | tens of ms |

Memory: the parameter count is offered only as a lower bound on inference memory. The variation model's parameter count is in the range of one of the deep models, but it allocates no additional memory, and the deep methods are expected to use much more during inference because of intermediate feature maps.

# Assumptions

1. Training data are free of defects (§3). Hard, as a condition of the protocol.
2. One category per model; categories are evaluated separately and then averaged (§6.1, Table 3 caption).
3. Threshold estimation assumes the anomaly-free validation images represent the anomaly-free test images; the observed rise of FPR from validation to test shows this transfer is imperfect (§6.3).
4. k-sigma as a quantile assumes Gaussian scores; the authors report that this often does not hold (§6.3).
5. Max-area assumes an application in which only anomalies above a minimum size are expected (§5).
6. The variation model requires aligned objects (§2.2.4, §6.1).
7. Studio acquisition with telecentric lenses and controlled illumination (§3).

# Failure regime

Per method, from §6.2 (pp. 1050-1052) and Fig. 7 (thresholds at FPR 0.01 on the test set):

- **f-AnoGAN:** imperfect reconstructions give many false positives at object edges and reflections; misses the structural anomaly on carpet, because removing it by reconstruction does not change the image much. Derived from Figs. 5-6: on zipper its PRO stays near 0 up to an FPR of about 0.11.
- **Feature Dictionary:** random subsampling of patches raises scores in rare normal regions (the imprint on the capsule); limited k-means capacity approximates the feature distribution poorly; no global context, so a wrong-coloured cable insulation is missed.
- **Student-Teacher:** slightly raised scores on the reflective transistor legs; no global context, so a missing transistor leg is not detected.
- **Autoencoders:** blurry reconstructions raise scores on hard normal detail (hazelnut boundary, toothbrush bristles); l2 comparison fails where the gray-value difference is small (transparent colour defect on tile); SSIM on grayscale misses colour defects (red stroke on leather).
- **Texture inspection:** works on uniform textures such as leather; misses colour defects (pill) since it is grayscale; raises scores on object boundaries, which are rare in the training data.
- **Variation model:** good for rigid alignable objects (metal nut); non-overlapping background pixels have no meaningful score; fails entirely where alignment is impossible (carpet), where high gray-value variance makes almost any value likely.

For the metrics: pixel-level measures can be carried by a few large regions (§4.1); areas with a high FPR limit can hide poor low-FPR behaviour (§6.2); a threshold-free area says nothing about whether a usable threshold can be found from normal data (§5, §6.3).

# Numerical sensitivity

- AU-PRO depends strongly on the integration limit (Table 3, rows 0.01 to 1.00), and so do some ranks.
- AU-ROC, AU-PRO and AU-IoU limited to FPR 0.3 are normalised areas; compare only at equal limits.
- The maximum threshold is set by a single validation pixel.
- Quantile and k-sigma thresholds with the same nominal 1% give different test operating points (Fig. 8).
- All thresholds depend on a validation split of 10% of the training images; derived: for toothbrush (60 training images) that is about 6 images. One split is used; variation over splits is not reported.

# Applicability

- Use when: describing MVTec AD, its per-category counts and defect sizes; defining PRO and limited-FPR areas; discussing threshold selection from normal data only; giving an early baseline for anomaly segmentation.
- Don't use when: an image-level (classification) figure or protocol is needed (none here); a multi-class, few-shot or zero-shot setting is meant; logical anomalies are the topic (not treated as a separate class here); measured latency on named hardware is needed.
- Compared against: f-AnoGAN, l2 and SSIM autoencoders, CNN Feature Dictionary, Student-Teacher, GMM texture inspection, variation model.

Dataset limitations: the paper has no section on them.

# Stated relations

The paper has no page of its own, so these rows describe its positioning and propose no `relations[]` edge.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| bergmann2019-mvtec-ad | "The present work is an extension of Bergmann et al. (2019a)" (§1) | none (same work, journal version) | high | note only, no page |
| uninformed-students | "This method exhibited the best overall performance in our benchmark." (§6.2) | none (evaluation on the data set) | high | descriptors-of-pretrained-network family |
| shape-based-matching | "Bottle and metal nut are aligned using shape-based matching (...)" (§6.1) | none (data-flow) | high | preprocessing of the variation model only |
| resnet | "features from the 512-dimensional average pooling layer of a ResNet-18 pretrained on ImageNet" (§6.1) | none (data-flow) | high | backbone of one baseline |

# Connections

- Builds on: bergmann2019-mvtec-ad (conference version); bergmann2020-uninformed-students (added baseline).
- Uses: he2016-resnet (ResNet-18 in the Feature Dictionary); steger2001-similarity (shape-based matching for alignment).
- Related data sets the paper names (§2.1, pp. 1040-1041): MNIST, CIFAR10, ImageNet adapted for outlier detection; Saleh et al. 2013; NanoTWICE; the Wieler and Hahn texture set; Huang et al. magnetic tiles; Song and Yan steel surface; Fishyscapes; CAOS (StreetHazards, BDD-Anomaly).

# Atlas update plan

## UPDATE: visual-anomaly-detection
Section: Mathematical Description → Evaluation metrics
- Cite this source for the PRO definition (Eq. 9) and for the limited, normalised AU-PRO with limit 0.3 (the limit itself is already in `bergmann2020-uninformed-students`); the paragraph saying the AU-PRO definition is not covered by any note behind the page can be replaced. The paper says PRO was used before (Napoletano et al. 2018; Bergmann et al. 2020), so do not present PRO as introduced here.
- State PRO as mean per-region recall over connected components; contrast with pixel TPR and with IoU.
- State the reason for the FPR limit (2.7% anomalous test pixels; high-FPR segmentations are meaningless; good parts rejected) and that rankings change with the limit (Table 3: Feature Dictionary 2nd at 1.00, 4th at 0.01).
- If chance level is mentioned, label 0.15 at limit 0.3 as derived.

Section: Numerical Concerns → Threshold portability
- Four estimators (maximum, p-quantile 0.99, k-sigma, max-area 0.1%) on a 10% anomaly-free validation split; outcomes of §6.3. Values from Fig. 8 only as "read from the plot".

Section: Definition or a data-set paragraph
- MVTec AD counts: 15 categories, 3629 / 1725 train / test, 73 defect types, 1888 regions, 2.7% anomalous test pixels.

Section: References
- Add `bergmann2021-mvtec-ad-journal` to `sources.references` and update `sources.notes`.

## UPDATE: uninformed-students
Section: Assessment (optional)
- A later run on MVTec AD than the CVPR 2020 one (teachers trained with only the feature matching and correlation losses) gives mean AU-PRO 0.924 up to FPR 0.3 (Table 6) and mean AU-PR 0.599 over the full curve (Table 2). The authors of the method are among the authors of this paper, so it is not third-party evidence.

# Suspected misprints and inconsistencies

- §3, p. 1044: "three object categories (grid, screw, and zipper)"; grid is a texture (Table 1, Fig. 2). The same wording is in the CVPR version.
- Eq. 8 text, p. 1045: $P=\bigcup_{i}\{p\mid A_i(p)>t\}$ and the analogous $G$ unite pixel positions across images; the equality with TP/(TP+FP+FN) needs pixels of different images to be distinct (pairs $(i,p)$).
- §6.2, p. 1050: "When integrating up to a false positive rate of 30%, (first three rows)". The first three rows of Table 3 are AU-PR (full area, §4.3), AU-ROC and AU-PRO; AU-IoU, also limited to 30%, is the fourth.
- §6.2, p. 1050: "f-AnoGAN performs worst for all evaluated metrics", but in the AU-PRO 0.01 row of Table 3 the SSIM autoencoder is last (0.075) and f-AnoGAN sixth (0.113). The sentence may refer only to the limit-0.3 rows.
- §6.2: "factors of 2 ... and 11" fits the 1.00-to-0.01 ratios (2.25, 11.2); from the default 0.3 the ratios are 2.14 and 8.23 (derived).
- Table 3 caption: "best-performing method for each dataset category is highlighted", while the table holds means over categories.
- §5, p. 1046: "we consider three threshold estimation techniques", but four are defined (pp. 1046-1047) and evaluated (§6.3).
- §6.3, p. 1052: the p-quantile and k-sigma thresholds are said to give "a significantly higher FPR" than 1% for each method; in Fig. 8 the l2 autoencoder on pill (both) and the SSIM autoencoder on bottle (p-quantile) stay near 1%.
- Appendix A, p. 1054: areas "normalized with respect to the maximum attainable value". For the IoU curve the largest attainable area depends on the share of anomalous pixels; Table 7 uses division by the limit 0.3, not by that area (derived from Fig. 6, zipper).
- Appendix A, p. 1054: "Tables 5, 6 and 7 report the area under the ROC, IoU, and PR curves, respectively"; Table 6 is the PRO curve, Table 7 the IoU curve, and the PR areas are in Table 2.
- §4.2, p. 1045: precision and IoU are said to "make use of the FPR"; Eqs. 7 and 8 use the count FP, not the rate.
- p. 1041: "Pereraet and Patel 219" (garbled citation of Perera and Patel 2019). p. 1049: "Steger2001 2001".

# Not stated

- Image-level metric, image score, or any classification result.
- Resolution at which anomaly maps and ground truth are compared (methods work at 256, 400 and original sizes) and the resampling used.
- Map upsampling and smoothing; interpolation of the strided Feature Dictionary map; its distance to the dictionary.
- Resize applied to texture images before the autoencoder patches.
- Connectivity of the connected components; number of thresholds and integration rule for the curves.
- Value of $k$ in k-sigma.
- Whether the variation model's "all available training images" include the 10% validation images.
- Whether the 100 epochs of the Student-Teacher paragraph refer to the students, the teachers or both.
- Early stopping, epoch choice, hyperparameter selection data.
- Seeds, repeated runs, variation over validation splits.
- Timing hardware, batch size, image size; measured memory.
- Licence of the data set; release of evaluation code.

# Provenance

- Abstract, p. 1038: 5354 images, over 70 defect types, main findings.
- §1, pp. 1038-1040: problem terms; statement of the extension; contribution list.
- §2.1, pp. 1040-1041: related data sets. §2.2, pp. 1041-1043: method families.
- Table 1, p. 1042: per-category counts, image side, grayscale flags.
- Fig. 3, p. 1043: relative defect sizes (values read from the plot).
- §3, pp. 1043-1044: split, categories, acquisition, annotation rules.
- Fig. 4 and §4, p. 1044: notation, thresholding.
- §4.1, Eqs. 1-8, p. 1045: pixel measures and IoU. §4.2, Eq. 9, p. 1045: PRO.
- §4.3, pp. 1045-1046: curves, 2.7% imbalance, FPR limit and normalisation.
- Table 2, p. 1046: AU-PR. §5, pp. 1046-1047: the four threshold estimators.
- §6.1, pp. 1047-1049: protocol and method settings, 10% validation split.
- Fig. 5 and Table 3, p. 1048: PRO curves, means and ranks.
- §6.2, pp. 1049-1052, Figs. 6-7: analysis and failure cases.
- §6.3, pp. 1052-1053, Fig. 8: threshold experiment (values read from the plot).
- §6.4 and Table 4, p. 1053: time and parameters.
- §7, pp. 1053-1054: conclusions.
- Appendix A: Tables 5-7, pp. 1054-1055; Figs. 9-10, p. 1056; Table 8, p. 1057.
- CVPR comparison rows: `bergmann2019-mvtec-ad` PDF, §4.1-4.3, pp. 9596-9598.
