---
title: "Visual Anomaly Detection"
date: 2026-08-06
updated: 2027-01-02
summary: "Finding and localising defects in images from a model of normal appearance: the settings and who may see what, the ways to represent normality, logical anomalies, the metrics, and how to choose a method."
tags: ["survey", "deep-learning", "dense-prediction"]
author: "Vitaly Vorobyev"
domain: anomaly-detection
difficulty: intermediate
prerequisites:
  - convolutional-neural-network
sources:
  references:
    - bergmann2019-mvtec-ad
    - bergmann2021-mvtec-ad-journal
    - bergmann2022-mvtec-loco
    - zou2022-visa
    - bertoldo2024-aupimo
    - cohen2020-spade
    - defard2021-padim
    - roth2022-patchcore
    - yu2021-fastflow
    - bergmann2020-uninformed-students
    - rudolph2023-ast
    - batzner2023-efficientad
    - deng2022-reverse-distillation
    - you2022-uniad
    - guo2025-dinomaly
    - li2021-cutpaste
    - zavrtanik2021-draem
    - liu2023-simplenet
    - jeong2023-winclip
    - zhou2023-anomalyclip
    - sugawara2024-puad
    - zhang2026-logico
    - baitieva2024-segad
    - zhang2025-superad
    - gao2026-uniadet
    - fucka2026-anomalyvfm
    - mokhtar2025-velm
    - li2024-mulsen-ad
  notes: |
    Survey of visual anomaly detection. Method facts follow the cited papers
    and the model pages. Metric definitions follow Bergmann et al. (IJCV 2021
    and 2022) and Bertoldo et al. The small synthetic examples (one large
    against nine small defects, a false patch on normal images) are computed
    for this page.

    No column of the decision table ranks accuracies across papers. Latencies
    are quoted only within one measurement.
---

# Definition

Visual anomaly detection finds images, and places in images, that depart from the normal appearance of a product. The input is an image $I$ with pixel grid $\Omega$. The output is an anomaly map $A_I$ and an image score $s(I)$. Larger values mean more anomalous.

:::definition[Anomaly map and image score]
$t$ is the decision threshold.

$$
A_I:\Omega\to\mathbb R,\qquad s(I)\in\mathbb R,\qquad \text{reject } I \text{ if } s(I)>t
$$
:::

Often $s(I)=\max_p A_I(p)$. Some methods differ: [SPADE](/atlas/spade) scores the image from a pooled descriptor, [PatchCore](/atlas/patchcore) reweights its largest patch distance, [Dinomaly](/atlas/dinomaly) averages the top 1 % of pixels, and zero-shot [WinCLIP](/atlas/winclip) takes its score from the feature of the whole image, not from the map.

In the basic case the model of normality comes from defect-free images alone. No list of defect types exists, so the method has to react to defects it has never seen.

:::definition[Structural and logical anomalies]
A **structural** anomaly is a new local structure that normal images do not contain, such as a scratch, a dent or contamination. A **logical** anomaly breaks a rule of the normal image as a whole: a permitted part in a wrong place, a missing part, or one part too many. Each local region can look normal [3].
:::

A white image that should show exactly one black circle illustrates both. A circle with a discoloured region is structural. A second, correct circle is logical [3]. The border is not sharp, and the authors of the distinction expect corner cases.

Three benchmarks recur on this site. MVTec AD has 15 categories, 3629 training and 1725 test images and 73 defect types [1, 2]. Of its 1258 anomalous test images, only 37 count as logical [3]. MVTec LOCO adds 5 categories with both kinds [3]. VisA has 12 objects and 10,821 images [4].

## Settings: who may see what

| Setting | Seen of the target product before test | Defective images used | Examples |
|---|---|---|---|
| One model per class | normal images of that class | no real ones; some methods synthesise defects | most methods below |
| One model for all classes | normal images of all classes, no class label | none | UniAD, Dinomaly |
| Few normal images | a handful | none | WinCLIP+ with 1 to 4; PatchCore, tested with 1 to 50 |
| Zero-shot, no auxiliary anomalies | no image; its name, or the word "object", in prompts | none | WinCLIP |
| Zero-shot with auxiliary data | nothing, or a few normal images | labelled anomalies of other products, real or generated | AnomalyCLIP, UniADet, AnomalyVFM |
| Supervised | normal images and some defective ones | real ones of the product | SegAD |

The first row is often called unsupervised, or one-class. Its protocol also estimates thresholds and other parameters without any anomalous image [1]. Test images and their labels must not choose the epoch, the threshold or a hyperparameter. A number obtained that way answers a different question.

# Mathematical Description

Below, $f(p)$ is the feature vector of the test image at position $p$ of a feature grid, usually from a frozen network pretrained on ImageNet. $f_n(p)$ is the same for normal training image $n=1,\dots,N$. The map $A(p)$ is computed on the grid and upsampled to pixels.

## Decision table

| Method | Normality is held as | Trained on the target | Setting | Use when | Not when |
|---|---|---|---|---|---|
| [SPADE](/atlas/spade) | features of retrieved normal images | nothing | per class | a training-free baseline with localisation is wanted | test-time search is too slow |
| [PaDiM](/atlas/padim) | one Gaussian per position | nothing; statistics only | per class | pose is fixed and model size must not grow with $N$ | poses are not controlled, or image sizes vary |
| [PatchCore](/atlas/patchcore) | coreset of patch features | nothing | per class, few images | categories are added often, or normal images are few | position matters, or tens of milliseconds are too slow |
| [FastFlow](/atlas/fastflow) | density of features | a flow | per class | one pass has to give the map, without a search over stored features | categories must be added without training |
| [CutPaste](/atlas/cutpaste) | classifier against pasted patches, then a Gaussian | a CNN | per class | features must be learned from the product images, without ImageNet weights | parts are missing or displaced |
| [DRAEM](/atlas/draem) | boundary against painted-in textures | two networks | per class | ImageNet weights are not wanted, or the mask is needed at input resolution | no texture data set is available, or parts can be missing |
| [SimpleNet](/atlas/simplenet) | boundary against noisy features | adaptor and discriminator | per class | fast inference on frozen features is wanted | categories must be added without training |
| [Uninformed Students](/atlas/uninformed-students) | what students can imitate | three students at each of three scales | per class | an ensemble with its own disagreement signal is wanted | training and running nine students is too costly |
| [AST](/atlas/asymmetric-student-teacher) | what a student can imitate of a flow | flow and student | per class | aligned depth accompanies RGB | fine pixel localisation is the product |
| [EfficientAD](/atlas/efficientad) | student-teacher and autoencoder | student and autoencoder | per class | milliseconds count and logical anomalies occur | each scenario cannot afford about 20 minutes of training |
| [Reverse distillation](/atlas/reverse-distillation) | what a decoder can rebuild from a code | bottleneck and decoder | per class | a single teacher-student pass without a memory bank is wanted | one model has to serve many classes |
| [UniAD](/atlas/uniad) | reconstruction of CNN features | a small transformer | all classes | one small learned model serves many classes | classes absent from training must be inspected |
| [Dinomaly](/atlas/dinomaly) | reconstruction of DINOv2 features | bottleneck and decoder | all classes | many classes share one model and a GPU is available | compute is tight, or defects sit at the cropped border |
| [WinCLIP](/atlas/winclip) | prompts, plus a few image features | nothing | zero-shot, few | there are no or very few normal images | a full normal training set exists |
| [AnomalyCLIP](/atlas/anomalyclip) | two learned prompts | nothing; prompts on auxiliary data | zero-shot | suitable auxiliary data with masks exists | normal images of the target exist and should be used |

The rows are starting points, read from each method's scope and stated limits. They are not a ranking.

## Nearest neighbours and memory banks

Normality is a set $\mathcal M$ of stored features. A test feature is as anomalous as it is far from the closest one.

$$
A(p)=\min_{m\in\mathcal M}\lVert f(p)-m\rVert_2
$$

[PatchCore](/atlas/patchcore) fills $\mathcal M$ with patch features of all normal images and keeps a subset that covers them, a coreset. [SPADE](/atlas/spade), the earlier form, first retrieves the normal images closest to the test image and searches only their features. It uses the squared distance, which with its one neighbour orders the pixels in the same way. Neither bank records positions, so a normal patch in the wrong place can pass.

## A Gaussian per position

[PaDiM](/atlas/padim) fits a mean $\mu_p$ and a covariance $\Sigma_p$ to $f_1(p),\dots,f_N(p)$ and scores by the Mahalanobis distance.

$$
A(p)=\sqrt{(f(p)-\mu_p)^{\mathrm T}\,\Sigma_p^{-1}\,(f(p)-\mu_p)}
$$

The model does not grow with $N$. Each patch is compared with its own position only, so a position should show similar content in every image. On MVTec AD with random rotations and crops, its authors still measure a smaller loss of pixel AUROC than for SPADE, 5.3 against 8.8 points [7].

## A density by normalizing flow

An invertible network $g_\theta$ maps features to a standard normal variable $z=g_\theta(f)$, which gives an exact density.

$$
\log p(f)=\log\mathcal N\big(g_\theta(f);0,I\big)+\log\left|\det\frac{\partial g_\theta(f)}{\partial f}\right|
$$

Low density means anomalous. [FastFlow](/atlas/fastflow) builds the flow from convolutions, so $z$ keeps the image layout. Its paper sums the "two-dimensional probabilities" of the channels into the map, without a formula. A common convention, not from the paper, takes $\tfrac12\sum_c z_c(p)^2$ over channels $c$ and leaves out the determinant.

## Teacher and student

A student $S$ learns to reproduce the output of a fixed teacher $T$ on normal images. Where it fails, the input is unfamiliar.

$$
A(p)=\lVert T(p)-S(p)\rVert_2^2
$$

The weak point is that a student may imitate the teacher on anomalies too, and the EfficientAD authors note that more training images can make this worse [12]. Four designs act against that ([knowledge distillation](/atlas/knowledge-distillation) gives the background).

- [Uninformed Students](/atlas/uninformed-students) trains an ensemble. It compares the students' mean with the teacher and adds the variance among students.
- [AST](/atlas/asymmetric-student-teacher) makes the teacher a bijective flow and the student a conventional CNN.
- [EfficientAD](/atlas/efficientad) keeps equal architectures. It trains on the hardest features and penalises the student's output on unrelated images.
- [Reverse distillation](/atlas/reverse-distillation) feeds the student, a decoder, with a narrow code computed from the teacher's features instead of the image. The distance is one minus the cosine, summed over levels.

## Feature reconstruction and the identical shortcut

A network $R_\theta$ rebuilds the frozen features, $\hat f=R_\theta(f)$, and the error is the map.

$$
A(p)=d\big(f(p),\hat f(p)\big)
$$

$d$ is a Euclidean norm in [UniAD](/atlas/uniad) and one minus the cosine in [Dinomaly](/atlas/dinomaly). The identity $R_\theta(f)=f$ has zero error on every input, defective ones included. This is the identical shortcut, and UniAD observes that training on many classes magnifies it [14]. UniAD answers with query embeddings in every decoder layer, masked attention and input noise. Dinomaly uses a dropout bottleneck, linear attention, comparison of layer groups and a smaller gradient for positions already well rebuilt, on [DINOv2](/atlas/dinov2) features.

One model for all classes and one model per class are different tasks. Their numbers belong in different columns.

## Synthetic anomalies

A classifier or segmenter $D_\theta$ needs negatives, so they are made from normal samples $u$ by a corruption $\mathcal C$ with label $y_{\mathcal C}$. $\ell$ is the loss of the method.

$$
\min_\theta\ \mathbb E_u\Big[\ell\big(D_\theta(u),0\big)+\ell\big(D_\theta(\mathcal C u),\,y_{\mathcal C}\big)\Big]
$$

- [CutPaste](/atlas/cutpaste) pastes a patch of an image elsewhere on it. The score is not the classifier output but a Gaussian density on its features.
- [DRAEM](/atlas/draem) blends a foreign texture into an irregular mask. One network restores the image. A second compares input and restoration and predicts the mask $y_{\mathcal C}$.
- [SimpleNet](/atlas/simplenet) adds Gaussian noise to adapted features, so no anomalous image is drawn. Its map is the negated discriminator output.

The decision boundary is learned against the corruption. Nothing guarantees that a real defect falls on the same side.

## Language

A [vision-language model](/atlas/vision-language-models) such as [CLIP](/atlas/clip) compares an image feature with text embeddings $t_n$ for "normal" and $t_a$ for "anomalous", with cosine similarity $\langle\cdot,\cdot\rangle$ and temperature $\tau$.

$$
q_a(f)=\frac{\exp(\langle f,t_a\rangle/\tau)}{\exp(\langle f,t_n\rangle/\tau)+\exp(\langle f,t_a\rangle/\tau)}
$$

[WinCLIP](/atlas/winclip) averages many hand-written prompts that name the object, and scores the whole image and sliding windows. [AnomalyCLIP](/atlas/anomalyclip) learns two prompts without object names on auxiliary data and applies them to the image and patch features.

## Logical anomalies

A feature that sees only a small neighbourhood cannot count parts. The bias depends on the design. On MVTec LOCO, as mean area under the sPRO curve up to a false-positive rate of 0.05, structural then logical: Student-Teacher 0.756 and 0.497, SPADE 0.368 and 0.536, the memory autoencoder MNAD 0.412 and 0.266, and GCAD, the benchmark authors' local-plus-global baseline, 0.692 and 0.711, all run by the benchmark authors [3].

[EfficientAD](/atlas/efficientad) adds an autoencoder $R$ that compresses the whole image to a short code and predicts teacher features. A second student head $S'$ learns to predict the autoencoder's output.

$$
A_{\mathrm{AE}}(p)=\frac1C\sum_{c=1}^{C}\big(R(I)_c(p)-S'(I)_c(p)\big)^2
$$

The head learns the autoencoder's habitual errors on normal images, which cancel. The result is normalised and averaged with the student-teacher map. Its authors report image AUROC on the logical anomalies of LOCO of 85.8 and 86.8 % (small and medium model), against 98.8 and 99.1 % on MVTec AD [12].

A wrong count may leave no pixel wrong. PUAD adds to EfficientAD a Mahalanobis distance on the feature vector averaged over the whole image. On MVTec LOCO this raises mean image AUROC from 89.0 to 93.1 % over the authors' own EfficientAD-S implementation, and the added score gives no map [21].

LogiCo names the components of the product with text prompts and replaces each patch feature by the mean of its component. Networks rebuild the original features from this map, and a further branch trains on synthesised component errors. On LOCO it reports 96.3 % mean image AUROC and a mean sPRO of 72.9, against 83.4 and 64.8 for Dinomaly as re-run by the LogiCo authors [22].

A dimensional deviation is a different problem. For a screw that is two millimetres too long, the EfficientAD authors point to metrology [12].

## Metrics

Test images are $i=1,\dots,n$. $A_i(p)$ is the map, $G_i(p)\in\{0,1\}$ the ground truth and $P_i(t)=\{p: A_i(p)>t\}$ the predicted set. **Image AUROC** is the area under the ROC curve of the image scores against the image labels.

Pixel rates pool the pixels of all test images, normal and anomalous.

$$
\mathrm{TPR}(t)=\frac{\sum_i|P_i(t)\cap\{G_i=1\}|}{\sum_i|\{G_i=1\}|},\qquad \mathrm{FPR}(t)=\frac{\sum_i|P_i(t)\cap\{G_i=0\}|}{\sum_i|\{G_i=0\}|}
$$

**Pixel AUROC** is the area under TPR against FPR. **AU-PR** is the area under precision against recall. Anomalous pixels are rare, 2.7 % of the MVTec AD test pixels [2], and then AUROC can look good while precision is poor. In a constructed case at 1 anomalous to 1,000 normal pixels, one model has AUROC 99.5 % with AU-PR 10.5 %, another 98.5 % with 90.6 % [4]. In the DRAEM tables, PaDiM and DRAEM have pixel AUROC 97.4 and 97.3 % but pixel AP, a form of AU-PR, of 55.0 and 68.4 % [17].

**PRO**, per-region overlap, gives every defect the same weight whatever its size. $C_{i,k}$ is the $k$-th of $N$ connected ground-truth components.

$$
\mathrm{PRO}(t)=\frac1N\sum_i\sum_k\frac{|P_i(t)\cap C_{i,k}|}{|C_{i,k}|}
$$

It is a mean recall per region, not an intersection over union. False positives enter only through the FPR axis. The area is taken up to a limit $L$ and normalised.

$$
\mathrm{AU\text{-}PRO}_L=\frac1L\int_0^L\mathrm{PRO}\,d\,\mathrm{FPR}
$$

A random map scores $L/2$, that is 0.15 at the usual $L=0.3$, not 0.5. Per-region overlap was already in use [1, 9]. Its area up to a false-positive rate of 0.3 appears in [9] and is discussed in [2].

**sPRO** saturates each region. A defect $C_j$ counts as fully found once $s_j$ of its pixels are in the predicted set $P$ [3].

$$
\mathrm{sPRO}(P)=\frac1m\sum_{j=1}^m\min\!\left(\frac{|C_j\cap P|}{s_j},\,1\right)
$$

For a structural defect $s_j=|C_j|$, and sPRO equals PRO. For a missing object, $C_j$ is the whole area where it could be and $s_j$ the size of one object. LOCO integrates up to $L=0.05$. A random map has no fixed level under sPRO, because it depends on the $s_j$.

**AUPIMO** gives one score per anomalous image $y$ [5]. $Y^0$ is the set of normal test images, $\mathrm{FPR}_y$ the false-positive rate inside one image and $T^y_i$ the recall of image $y$.

$$
F_{sh}(t)=\frac1{|Y^0|}\sum_{y\in Y^0}\mathrm{FPR}_y(t),\qquad \mathrm{AUPIMO}^y=\frac1{\log(U/L)}\int_{\log L}^{\log U}T^y_i\big(F_{sh}^{-1}(z)\big)\,d\log z
$$

The bounds are $L=10^{-5}$ and $U=10^{-4}$. Thus the operating range is fixed by normal images alone, and almost no false alarms are allowed. It measures recall, not segmentation quality.

The metrics can disagree. A synthetic example computed for this page has ten 200×200 images, one 60×60 defect and nine 4×4 defects on random background scores. Detector A finds the large defect and misses the small ones. Detector B finds all small ones and half of the large one.

| Detector | Pixel AUROC | AUROC to FPR 0.3 | AU-PRO to FPR 0.3 | AU-PR |
|---|---|---|---|---|
| A | 0.98 | 0.97 | 0.23 | 0.96 |
| B | 0.76 | 0.59 | 0.96 | 0.53 |

AUROC and AU-PR prefer A, and AU-PRO prefers B. AU-PR corrects for rare pixels, not for region size. AU-PRO in turn hides where false alarms fall. In a second synthetic case, with five normal and five anomalous 512×512 images, a detector finds every defect but scores a 20×20 patch on every normal image higher still. Its AU-PRO to 0.3 is 0.997 and its mean AUPIMO is 0.

# Numerical Concerns

- **Thresholds from normal images.** AUROC and the curve areas need no threshold, but an inspection line does. Four rules on held-out normal images are the maximum, a quantile, mean plus $k$ standard deviations and a largest allowed false region [2]. The maximum is conservative and can miss everything because of one outlier. The quantile and the deviation rule, aimed at a 1 % pixel false-positive rate, often land far above it on test data: read from a plot, about 1 to 19 % across the cases shown for the 0.99 quantile. No rule behaved the same across methods and categories, so false alarms have to be measured on further normal parts. F1-max uses the best threshold on the scored data and says nothing about deployment.
- **Crop and resolution.** A centre crop removes the border, with any defect in it. PatchCore reports 99.1 % image AUROC on MVTec AD with its crop [8]. EfficientAD's authors, who disable such crops, measure 98.7 % for PatchCore, in a setup that also differs in backbone and subsampling [12].
- **Integration limit.** In one benchmark on MVTec AD, Student-Teacher has mean AU-PRO 0.432, 0.734, 0.924 and 0.974 for $L=0.01$, 0.05, 0.3 and 1 [2]. Ranks can change with $L$.
- **Epoch chosen on test images.** The SimpleNet paper trains for 160 epochs and does not say how the reported epoch was chosen. The official code (commit 351a2b8) evaluates the model on the test images after every 4 epochs and keeps the weights and scores with the highest image AUROC. Batzner et al. describe the same, switch it off and score the final model: 98.2 % image AUROC on MVTec AD, against 99.6 % in the SimpleNet paper [12, 18]. UniAD's paper does not state which epoch gives its numbers; its official code evaluates on the test set every 10 epochs and keeps the checkpoint with the best test pixel AUROC beside the last one.
- **Ensembles.** CutPaste reports 95.2 % image AUROC for one model and 96.1 % for an ensemble of five [16]. Later tables may quote either.
- **Copied baselines.** Comparison tables often take values from other papers or benchmarks. For UniAD on VisA, two tables of one paper give 88.8 and 85.5 % image AUROC, from different sources [15].
- **Evaluation code.** Pixel connectivity (4 or 8), the threshold grid, the choice of test images and interpolation at the limit change AU-PRO. In one synthetic case, connectivity alone moved it from 0.554 to 0.511. A number needs its $L$, map resolution and connectivity.
- **Covariance.** A sample covariance from $N$ vectors has rank at most $N-1$. MVTec AD classes have 60 to 391 training images, fewer than PaDiM's 448 or 550 dimensions, so it adds $0.01\,I$. The same applies to other Gaussian scores on long feature vectors.
- **Adding maps.** Scores of different branches or scales have different ranges. EfficientAD maps the 0.9 and 0.995 quantiles of each map on normal validation images to 0 and 0.1. Using mean and variance instead lowers its small model from 95.4 to 94.7 % mean image AUROC over three data sets [12]. Uninformed Students and PUAD normalise by mean and deviation.
- **Memory and time.** A PatchCore bank grows with $N$; its authors measure 99.1, 99.0 and 99.0 % image AUROC with 25, 10 and 1 % of it [8]. PaDiM is fixed in $N$: with a Wide ResNet-50 it needs 3.8 GB on MVTec AD against 1.4 GB for SPADE, but 5.2 against 37.0 GB on the larger ShanghaiTech Campus set [7]. Latencies compare only within one measurement. EfficientAD's authors measure, on one RTX A6000 at batch size 1, 2.2 ms per image for EfficientAD-S, 12 ms for SimpleNet, 17 ms for FastFlow and 32 ms for PatchCore [12].
- **Backbone.** Frozen features carry what ImageNet taught, and materials far from natural images may be poorly described. PatchCore finds middle layers better than shallow or deep ones. Across three backbones, mean image AUROC on MVTec LOCO runs from 88.3 to 90.7 % for EfficientAD-M and from 76.5 to 80.3 % for PatchCore [12]. In UniAD's one-model setting on MVTec AD, training the backbone instead of freezing it lowers image AUROC from 96.5 to 65.9 % [14].

# Where it appears

- [SPADE](/atlas/spade) retrieves normal images, then compares pixel features with theirs [6].
- [PaDiM](/atlas/padim) fits one Gaussian per position [7].
- [PatchCore](/atlas/patchcore) searches a coreset of patch features [8].
- [FastFlow](/atlas/fastflow) scores by the density of a 2D flow [10].
- [CutPaste](/atlas/cutpaste) learns features by detecting pasted patches [16].
- [DRAEM](/atlas/draem) reconstructs and segments synthetic defects [17].
- [SimpleNet](/atlas/simplenet) separates adapted features from noisy copies [18].
- [Uninformed Students](/atlas/uninformed-students) scores student error and disagreement [9].
- [AST](/atlas/asymmetric-student-teacher) uses a flow as teacher, with optional depth [11].
- [EfficientAD](/atlas/efficientad) combines a student-teacher branch and an autoencoder branch [12].
- [Reverse distillation](/atlas/reverse-distillation) decodes teacher features from a bottleneck [13].
- [UniAD](/atlas/uniad) reconstructs features for all classes with one transformer [14].
- [Dinomaly](/atlas/dinomaly) does so with DINOv2 features and linear attention [15].
- [WinCLIP](/atlas/winclip) scores windows against prompts without training [19].
- [AnomalyCLIP](/atlas/anomalyclip) learns object-agnostic prompts [20].

**Further work without a page here.**

- **Supervised.** SegAD turns the maps of one or more one-class detectors into statistics per image segment and classifies them with boosted trees [23]. On the VAD data set it reports 96.5 % image AUROC with 1000 defective training images, where a plain classifier, also one of its inputs, reaches 95.0 % and the best single detector tested without defects 89.1 %.
- **Small memory bank.** SuperAD, a challenge entry on the MVTec AD 2 data set, keeps DINOv2 features of 16 images per category, selected from all normal training images [24].
- **Zero-shot without language.** UniADet learns the two class vectors directly, without a text encoder, from auxiliary data with real anomalies [25]. AnomalyVFM adapts a vision backbone on generated images with generated defects, and reports 94.1 % mean image AUROC over nine industrial data sets [26].
- **Naming the defect.** VELM shows a multimodal language model a normal reference and the image with the detected region outlined, and asks for the defect class from a given list [27].
- **Several sensors.** MulSen-AD combines colour, infrared thermography and point clouds. Its authors report object AUROC of 91.1 % for colour alone and 96.1 % for all three [28]. The rest of this page concerns single images.

# References

1. P. Bergmann, M. Fauser, D. Sattlegger, C. Steger. *MVTec AD: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* CVPR, 2019. [PDF](https://openaccess.thecvf.com/content_CVPR_2019/papers/Bergmann_MVTec_AD_--_A_Comprehensive_Real-World_Dataset_for_Unsupervised_Anomaly_CVPR_2019_paper.pdf)
2. P. Bergmann, K. Batzner, M. Fauser, D. Sattlegger, C. Steger. *The MVTec Anomaly Detection Dataset: A Comprehensive Real-World Dataset for Unsupervised Anomaly Detection.* IJCV, 2021. [PDF](https://mediatum.ub.tum.de/download/1625454/1625454.pdf)
3. P. Bergmann, K. Batzner, M. Fauser, D. Sattlegger, C. Steger. *Beyond Dents and Scratches: Logical Constraints in Unsupervised Anomaly Detection and Localization.* IJCV, 2022. [PDF](https://mediatum.ub.tum.de/download/1782820/1782820.pdf)
4. Y. Zou, J. Jeong, L. Pemula, D. Zhang, O. Dabeer. *SPot-the-Difference Self-Supervised Pre-training for Anomaly Detection and Segmentation.* ECCV, 2022. [arXiv](https://arxiv.org/abs/2207.14315)
5. J. P. C. Bertoldo, D. Ameln, A. Vaidya, S. Akçay. *AUPIMO: Redefining Anomaly Localization Benchmarks with High Speed and Low Tolerance.* BMVC, 2024. [arXiv](https://arxiv.org/abs/2401.01984)
6. N. Cohen, Y. Hoshen. *Sub-Image Anomaly Detection with Deep Pyramid Correspondences.* arXiv, 2020. [arXiv](https://arxiv.org/abs/2005.02357)
7. T. Defard, A. Setkov, A. Loesch, R. Audigier. *PaDiM: a Patch Distribution Modeling Framework for Anomaly Detection and Localization.* ICPR Workshops, 2021. [arXiv](https://arxiv.org/abs/2011.08785)
8. K. Roth, L. Pemula, J. Zepeda, B. Schölkopf, T. Brox, P. Gehler. *Towards Total Recall in Industrial Anomaly Detection.* CVPR, 2022. [arXiv](https://arxiv.org/abs/2106.08265)
9. P. Bergmann, M. Fauser, D. Sattlegger, C. Steger. *Uninformed Students: Student-Teacher Anomaly Detection With Discriminative Latent Embeddings.* CVPR, 2020. [arXiv](https://arxiv.org/abs/1911.02357)
10. J. Yu, Y. Zheng, X. Wang, W. Li, Y. Wu, R. Zhao, L. Wu. *FastFlow: Unsupervised Anomaly Detection and Localization via 2D Normalizing Flows.* arXiv, 2021. [arXiv](https://arxiv.org/abs/2111.07677)
11. M. Rudolph, T. Wehrbein, B. Rosenhahn, B. Wandt. *Asymmetric Student-Teacher Networks for Industrial Anomaly Detection.* WACV, 2023. [arXiv](https://arxiv.org/abs/2210.07829)
12. K. Batzner, L. Heckler, R. König. *EfficientAD: Accurate Visual Anomaly Detection at Millisecond-Level Latencies.* WACV, 2024. [arXiv](https://arxiv.org/abs/2303.14535)
13. H. Deng, X. Li. *Anomaly Detection via Reverse Distillation from One-Class Embedding.* CVPR, 2022. [arXiv](https://arxiv.org/abs/2201.10703)
14. Z. You, L. Cui, Y. Shen, K. Yang, X. Lu, Y. Zheng, X. Le. *A Unified Model for Multi-class Anomaly Detection.* NeurIPS, 2022. [arXiv](https://arxiv.org/abs/2206.03687)
15. J. Guo, S. Lu, W. Zhang, F. Chen, H. Li, H. Liao. *Dinomaly: The Less Is More Philosophy in Multi-Class Unsupervised Anomaly Detection.* CVPR, 2025. [arXiv](https://arxiv.org/abs/2405.14325)
16. C.-L. Li, K. Sohn, J. Yoon, T. Pfister. *CutPaste: Self-Supervised Learning for Anomaly Detection and Localization.* CVPR, 2021. [arXiv](https://arxiv.org/abs/2104.04015)
17. V. Zavrtanik, M. Kristan, D. Skočaj. *DRÆM: A Discriminatively Trained Reconstruction Embedding for Surface Anomaly Detection.* ICCV, 2021. [arXiv](https://arxiv.org/abs/2108.07610)
18. Z. Liu, Y. Zhou, Y. Xu, Z. Wang. *SimpleNet: A Simple Network for Image Anomaly Detection and Localization.* CVPR, 2023. [arXiv](https://arxiv.org/abs/2303.15140)
19. J. Jeong, Y. Zou, T. Kim, D. Zhang, A. Ravichandran, O. Dabeer. *WinCLIP: Zero-/Few-Shot Anomaly Classification and Segmentation.* CVPR, 2023. [arXiv](https://arxiv.org/abs/2303.14814)
20. Q. Zhou, G. Pang, Y. Tian, S. He, J. Chen. *AnomalyCLIP: Object-agnostic Prompt Learning for Zero-shot Anomaly Detection.* ICLR, 2024. [arXiv](https://arxiv.org/abs/2310.18961)
21. S. Sugawara, R. Imamura. *PUAD: Frustratingly Simple Method for Robust Anomaly Detection.* ICIP, 2024. [arXiv](https://arxiv.org/abs/2402.15143)
22. X. Zhang, M. Xu, X. Zhou. *LogiCo: A Unified Framework for Logical and Structural Anomaly Detection.* ECCV, 2026. [arXiv](https://arxiv.org/abs/2606.28688)
23. A. Baitieva, D. Hurych, V. Besnier, O. Bernard. *Supervised Anomaly Detection for Complex Industrial Images.* CVPR, 2024. [arXiv](https://arxiv.org/abs/2405.04953)
24. H. Zhang, H. Chen, Y. Cheng, S. Wu, L. Sun, L. Han, Z. Shi, L. Qi. *SuperAD: A Training-free Anomaly Classification and Segmentation Method for CVPR 2025 VAND 3.0 Workshop Challenge Track 1: Adapt & Detect.* arXiv, 2025. [arXiv](https://arxiv.org/abs/2505.19750)
25. B. Gao, C. Wang. *One Language-Free Foundation Model Is Enough for Universal Vision Anomaly Detection.* arXiv, 2026. [arXiv](https://arxiv.org/abs/2601.05552)
26. M. Fučka, V. Zavrtanik, D. Skočaj. *AnomalyVFM: Transforming Vision Foundation Models into Zero-Shot Anomaly Detectors.* CVPR, 2026. [arXiv](https://arxiv.org/abs/2601.20524)
27. S. Mokhtar, A. Mousakhan, S. Galesso, J. Tayyub, T. Brox. *Detect, Classify, Act: Categorizing Industrial Anomalies with Multi-Modal Large Language Models.* VAND Workshop at CVPR, 2025. [arXiv](https://arxiv.org/abs/2505.02626)
28. W. Li, B. Zheng, X. Xu, J. Gan, F. Lu, X. Li, N. Ni, Z. Tian, X. Huang, S. Gao, Y. Wu. *Multi-Sensor Object Anomaly Detection: Unifying Appearance, Geometry, and Internal Properties.* CVPR, 2025. [arXiv](https://arxiv.org/abs/2412.14592)
