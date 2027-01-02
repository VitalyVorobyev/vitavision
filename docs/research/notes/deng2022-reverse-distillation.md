---
paper_id: deng2022-reverse-distillation
title: "Anomaly Detection via Reverse Distillation from One-Class Embedding"
authors: ["H. Deng", "X. Li"]
year: 2022
url: https://arxiv.org/pdf/2201.10703
created: 2027-01-02
relevant_atlas_pages: [visual-anomaly-detection, knowledge-distillation, uninformed-students, resnet, convolutional-neural-network]
---

Cache edition note: the cached PDF is arXiv:2201.10703v2 (23 Mar 2022), 10 pages: pages 1-8 the paper, pages 9-10 references. The paper refers to a Supplementary Material (decoder design, novelty-detection details, more examples); it is not part of the cached PDF, of arXiv v1 or of the arXiv sources of v1 and v2, and was not read: the CVF open-access site answered every automated request with 403 (2027-01-02). The registry gives the venue as CVPR 2022; the published conference version was not compared. Bracketed numbers such as [4] are the paper's reference numbers. No code link appears in this edition; the authors' repository is described apart from the paper in "Repository facts".

# Setting

Unsupervised (one-class) anomaly detection and localisation. A set of anomaly-free images $\mathcal I^t=\{I^t_1,\dots,I^t_n\}$ is available for training; a query set $\mathcal I^q$ holds normal and anomalous images; normal samples of both sets follow the same distribution (§3, Problem formulation). Output: a pixel-wise anomaly score map and one score per image (§3.3).

- Training data: normal images only. No synthetic anomalies and no auxiliary anomaly data appear in the method (§3).
- One model per category: "anomaly detection and localization are performed on one category at a time" (§4.1, Experimental settings).
- Use of test or anomalous images for early stopping, epoch choice or hyper-parameter choice: not stated. The paper gives a fixed 200 epochs (§4.1) and mentions no validation set.
- Decision threshold: none is chosen; the reported metrics are threshold-free (§4.1).
- Few-shot and zero-shot settings: not addressed.

# Core idea

A frozen ImageNet-pretrained encoder is the teacher $E$. The student $D$ is a decoder that mirrors the teacher in reverse and does not see the image: its input is a compact code $\phi$, produced from the teacher's multi-scale features by a trainable one-class bottleneck embedding (OCBE) module. $D$ learns on normal images to restore the teacher's feature maps at several levels, deepest first; the loss is one minus the cosine similarity per spatial position. At test time the teacher still responds to anomalies and the decoder is expected not to restore that response, so the per-position cosine distance is the anomaly map (§3, Fig. 3).

The paper gives two reasons for "reverse" (§1): the encoder-decoder pair is not of similar architecture, which avoids the "non-distinguishing filters" problem attributed to [33]; and the low-dimensional input of the decoder acts as an information bottleneck that hinders anomaly "perturbations" from reaching the student.

# Claimed contributions

From the list in §1, p. 2 (the authors' claims).

- C1: "a simple, yet effective Reverse Distillation paradigm for anomaly detection", whose encoder-decoder structure and reverse distillation "holistically address the non-distinguishing filter problem in conventional KD models".
- C2: a "one-class bottleneck embedding module to project the teacher's high-dimensional features to a compact one-class embedding space".
- C3: "extensive experiments" showing "new SOTA performance" (on the benchmarks of §4, at the time of the paper).
- Further claim (§2): "our reverse distillation is the first to adopt an encoder and a decoder to construct the T-S model".

# Architecture

## Teacher encoder (§3.1)

- Pretrained on ImageNet; all parameters frozen during distillation, "To avoid the T-S model converging to trivial solutions" (§3.1).
- Backbone in the main experiments: WideResNet50 (§4.1). ResNet18 and ResNet50 in the ablation (Table 6).
- Three feature levels $E^1,E^2,E^3$ (Fig. 3a). Derived: with the fourth residual block used as the bottleneck block (§3.2), these are the outputs of the first three residual stages. Channel numbers and map sizes are not stated. Derived from the standard torchvision-style WideResNet-50-2 layout, which the paper does not spell out: at $256\times256$ input, $256\times64\times64$, $512\times32\times32$, $1024\times16\times16$; at $128\times128$ the sides halve (32, 16, 8). The fourth stage has stride 2, so $\phi$ is $2048\times8\times8$ at $256\times256$: 131,072 values against 1,835,008 in the three teacher maps together (layout built and run with random weights).

## One-class bottleneck embedding, OCBE (§3.2, Fig. 4)

Two trainable blocks between teacher and student.

Multi-scale feature fusion (MFF):

- $f_E^1$ passes through two $3\times3$ convolutions of stride 2, $f_E^2$ through one, $f_E^3$ through none (Fig. 4); each downsampling convolution is followed by batch normalisation and ReLU (§3.2).
- The three aligned maps are concatenated.
- A $1\times1$ convolution of stride 1 with batch normalisation and ReLU follows (§3.2).

One-class embedding (OCE):

- "we adopt the 4th residule block of ResNet [14] as the one-class embedding block" (§3.2). Its output is the code $\phi$ (Fig. 4).

The MFF convolutions and the ResBlock are "trainable and optimized jointly with the student model $D$" on normal samples (§3.2). Whether the OCE block starts from pretrained weights or from random ones is not stated (the repository initialises it randomly).

The authors' reasons for not feeding the last teacher block to the decoder directly (§3.2): the high-dimensional descriptors are likely redundant, and high-level features make low-level restoration hard. Their reason against encoder-decoder skip connections: "the skip paths leak anomaly information to the student during inference".

## Student decoder (§3.1)

- "symmetrical but reversed compared to $E$", with the same feature dimensions as the teacher at each level.
- For a ResNet teacher: "residual-like decoding blocks"; where ResNet downsamples with a convolution of kernel size 1 and stride 2, the decoding block uses a deconvolution of kernel size 2 and stride 2.
- Data flow: $\phi \to D^3 \to D^2 \to D^1$ (Fig. 3a).
- Number of layers per decoding block and other details are deferred to the Supplementary Material (§3.1).

# Distillation loss (§3.1)

With $f_E^k = E^k(I)$, $f_D^k = D^k(\phi)$, both in $\mathbb R^{C_k\times H_k\times W_k}$, the cosine distance is taken along the channel axis at each position:

$$
M^k(h,w) = 1-\frac{\big(f_E^k(h,w)\big)^{T} f_D^k(h,w)}{\lVert f_E^k(h,w)\rVert\,\lVert f_D^k(h,w)\rVert}\qquad\text{(Eq. 1)}
$$

$$
\mathcal L_{KD}=\sum_{k=1}^{K}\left\{\frac{1}{H_kW_k}\sum_{h=1}^{H_k}\sum_{w=1}^{W_k}M^k(h,w)\right\}\qquad\text{(Eq. 2)}
$$

$K$ is the number of feature levels used. Each level is averaged over its own positions and the levels are added with unit weight. This is the only loss in the paper. Gradients reach the decoder, the OCE block and the MFF block (Fig. 3a, dashed arrows); the teacher is frozen.

Reason given for cosine similarity: it "is more precisely to capture the relation in both high- and low-dimensional information" (§3.1, citing [37, 49]).

# Anomaly map and image score (§3.3)

$$
S_{AL}=\sum_{i=1}^{L}\Psi(M^i)\qquad\text{(Eq. 3)}
$$

- $\Psi$: bilinear upsampling to image size.
- Maps of the levels are combined by pixel-wise sum, without weights or per-level normalisation.
- $S_{AL}$ is smoothed by a Gaussian filter with $\sigma=4$ (§3.3; value in §4.1). Kernel size is not stated.
- Image score $S_{AD}$: the maximum of $S_{AL}$. The authors' reason: averaging is "unfair for samples with small anomalous regions" (§3.3). The text names the smoothed and unsmoothed map with the same symbol; the order of the passage implies the maximum is taken after smoothing.
- Derived: each $M^k$ lies in $[0,2]$ in general. ResNet stage outputs end in a ReLU and are non-negative; if the decoder blocks end in a ReLU too (as in the repository), each $M^k$ lies in $[0,1]$ and $S_{AL}$ with three levels in $[0,3]$. Fig. 5 plots scores on $[0,1]$; the normalisation used there is not stated.

# Training and inference settings (§4.1)

| Item | Value |
|---|---|
| Optimiser | Adam, $\beta=(0.5, 0.999)$ |
| Learning rate | 0.005 |
| Epochs | 200 |
| Batch size | 16 |
| Image size | all images resized to $256\times256$ ($128\times128$ for one comparison) |
| Smoothing | Gaussian, $\sigma=4$ |

Not stated: cropping, input normalisation, data augmentation, learning-rate schedule, weight decay, number of seeds or runs, training time, framework.

# Evaluation on MVTec AD

Data as described in §4.1: 15 categories (5 textures, 10 objects), 3,629 anomaly-free training images, 1,725 test images, pixel annotations for the test set [3].

Metrics (§4.1): image AUROC for detection; pixel AUROC and per-region overlap, "PRO [4]", for localisation, each averaged over categories. The paper gives no formula and no false-positive-rate integration limit for PRO; it refers to [4] (Uninformed Students).

Whether the baseline numbers were run by the authors or copied from the original papers is not stated. Derived: the SPADE and PaDiM columns of Table 2 equal Table III of defard2021-padim entry by entry, averages included.

## Image AUROC, % (Table 1)

| | MKD (128) | Ours (128) | GT | GANomaly | US | PSVDD | DAAD | MF | PaDiM | CutPaste | Ours (256) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Textures | 87.7 | 98.6 | 58.5 | 77.5 | 91.5 | 94.5 | 91.0 | 95.5 | 98.8 | 97.5 | 99.5 |
| Objects | 87.8 | 95.4 | 71.6 | 75.5 | 85.8 | 90.8 | 88.8 | 96.0 | 93.8 | 95.5 | 98.0 |
| All | 87.8 | 96.5 | 67.2 | 76.2 | 87.7 | 92.1 | 89.5 | 95.8 | 95.5 | 96.1 | 98.5 |

Columns GT to Ours (256) are at $256\times256$. PaDiM is the WideResNet50 variant (§4.1).

Ours at 256, per category: carpet 98.9, grid 100, leather 100, tile 99.3, wood 99.2, bottle 100, cable 95.0, capsule 96.3, hazelnut 99.9, metal nut 100, pill 96.6, screw 97.0, toothbrush 99.5, transistor 96.7, zipper 98.5.

## Localisation, pixel AUROC / PRO, % (Table 2)

| | MKD (128) | Ours (128) | US | MF | SPADE | PaDiM | RIAD | CutPaste | Ours (256) |
|---|---|---|---|---|---|---|---|---|---|
| Textures | 90.6/- | 95.8/90.7 | -/92.7 | -/88.6 | 92.9/88.4 | 96.9/93.2 | 93.9/- | 96.3/- | 97.7/95.0 |
| Objects | 90.8/- | 97.6/89.4 | -/90.8 | -/90.8 | 97.6/93.4 | 97.8/91.6 | 94.3/- | 95.8/- | 97.9/93.4 |
| All | 90.7/- | 97.0/89.9 | -/91.4 | -/90.1 | 96.5/91.7 | 97.5/92.1 | 94.2/- | 96.0/- | 97.8/93.9 |

SPADE and PaDiM are the WideResNet50 variants (§4.1).

Ours at 256, per category (pixel AUROC / PRO): carpet 98.9/97.0, grid 99.3/97.6, leather 99.4/99.1, tile 95.6/90.6, wood 95.3/90.9, bottle 98.7/96.6, cable 97.4/91.0, capsule 98.7/95.8, hazelnut 98.9/95.5, metal nut 97.3/92.3, pill 98.2/96.4, screw 99.6/98.2, toothbrush 99.1/94.5, transistor 92.5/78.0, zipper 98.2/95.4.

## Running time and memory (Table 3; §4.1 "Complexity analysis")

| Method | Inference time, s (Intel i7) | Memory, MB | Image AUROC / pixel AUROC / PRO, % |
|---|---|---|---|
| SPADE (WResNet50) | 1.40 | 1400 | 85.5/96.5/91.7 |
| PaDiM (WResNet50) | 0.95 | 3800 | 95.5/97.5/92.1 |
| Ours (WResNet50) | 0.31 | 352 | 98.5/97.8/93.9 |

Not stated: CPU model beyond "Intel i7", image size and batch size of the timing, what the time includes, what the memory figure counts, whether the authors measured the other two methods, any GPU timing.

## Ablations (§4.3, MVTec AD averages)

Bottleneck (Table 5). "Pre" is the baseline with a pretrained residual block as the bottleneck; "MFM" is the paper's column label for what the text calls MFF.

| Metric, % | Pre | Pre+OCE | Pre+OCE+MFM |
|---|---|---|---|
| Image AUROC | 96.0 | 97.9 | 98.5 |
| Pixel AUROC | 96.9 | 97.4 | 97.8 |
| PRO | 91.2 | 92.4 | 93.9 |

Backbone (Table 6):

| Metric, % | ResNet18 | ResNet50 | WResNet50 |
|---|---|---|---|
| Image AUROC | 97.9 | 98.4 | 98.5 |
| Pixel AUROC | 97.1 | 97.7 | 97.8 |
| PRO | 91.2 | 93.1 | 93.9 |

Score-map levels (Table 7):

| Metric, % | $M^1$ | $M^2$ | $M^3$ | $M^{2,3}$ | $M^{1,2,3}$ |
|---|---|---|---|---|---|
| Image AUROC | 90.1 | 97.5 | 97.2 | 98.0 | 98.5 |
| Pixel AUROC | 94.0 | 96.9 | 96.9 | 97.6 | 97.8 |
| PRO | 88.6 | 92.6 | 89.5 | 93.2 | 93.9 |

Whether the rows of Table 7 are separate trainings or one trained model scored with different subsets of maps is not stated.

# One-class novelty detection (§4.2, Table 4)

A model is trained on samples of one class and detects the other classes, following the protocol of [27]. The image score here is the **sum** of the scores in the similarity map, not the maximum (§4.2). Data: MNIST and FashionMNIST (60K training, 10K test, $28\times28$), CIFAR10 (50K training, 10K test, $32\times32$). Table 4 also has Caltech-256, described only by citation in the main text. Image AUROC, %:

| Method | MNIST | F-MNIST | CIFAR10 | Caltech-256 |
|---|---|---|---|---|
| LSA | 97.5 | 92.2 | 64.1 | - |
| OCGAN | 97.3 | 87.8 | 65.7 | - |
| HRN | 97.6 | 92.8 | 71.3 | - |
| DAAD | 99.0 | - | 75.3 | - |
| MKD | 98.7 | 94.5 | 84.5 | - |
| G2D | - | - | - | 95.7 |
| OiG | - | - | - | 98.2 |
| Ours | 99.3 | 95.0 | 86.5 | 99.9 |

Network input size and training settings for these experiments are not given in the main paper.

# Assumptions

1. Training images are anomaly-free and test-time normal images come from the same distribution (§3). Hard.
2. The ImageNet-pretrained teacher's features change at anomalous positions (§3, System overview). Hard: a defect the teacher does not respond to cannot enter Eq. 1 (derived).
3. The decoder, fed only the bottleneck code, does not restore anomalous teacher features (§3, §3.2). Soft.
4. One product or texture category per model (§4.1).

# Failure regime

- Reported by the authors (§4.1, Limitations): localisation on the transistor category is "relatively weak, despite the good AD performance". They attribute it to a difference between prediction and annotation: the method marks the misplaced region, while the ground truth covers both the misplaced and the original area. They say that alleviating it needs more features with contextual relationships.
- Same passage: using second- and third-layer features gives 94.5% AUROC, only the third layer 97.3%, and $128\times128$ input 97.6%. The passage does not name the data or the metric level; derived: these are transistor pixel AUROC (97.6 equals the transistor entry of Ours (128) in Table 2, and the passage is about transistor localisation).
- Derived from Table 2: tile (95.6/90.6) and wood (95.3/90.9) are the lowest texture entries of the method.
- Derived: Eq. 1 ignores feature magnitude, so a teacher response that changes only in norm does not raise the score.
- Logical anomalies (MVTec LOCO) and other industrial data sets are not evaluated.

# Numerical sensitivity

- Eq. 1 divides by the two feature norms; no stabilising constant is stated.
- The image score is a maximum over the smoothed map (§3.3), so it depends on $\sigma$ and on the upsampled size (derived). No $\sigma$ ablation is given.
- Level choice matters in the ablation: $M^1$ alone gives 90.1 image AUROC against 98.5 for all three (Table 7).
- Image size: 96.5 image AUROC at $128\times128$ against 98.5 at $256\times256$ (Table 1).

# Applicability

- Use when (the paper's setting): only normal images of a category are available and a per-category training run is acceptable; memory or test-time cost of feature-memory methods is a concern (§4.1, Table 3).
- Don't use when (derived): no training is possible per category; one model has to cover many categories (not evaluated).
- Compared against: MKD, GT, GANomaly, Uninformed Students, PSVDD, DAAD, MetaFormer, PaDiM, CutPaste, SPADE, RIAD (Tables 1-3); LSA, OCGAN, HRN, DAAD, MKD, G2D, OiG (Table 4).

# Stated relations

Targets are Atlas slugs on disk or ids registered in `docs/papers/index.yaml`. All proposals; none confirmed. MKD [33], MetaFormer [40], GANomaly [2], DAAD [16] and RIAD [46] have no page; they are left in prose. The paper sets itself against MKD as the closest conventional distillation design (§2, Figs. 1-2). PatchCore is not cited.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| uninformed-students | [4] is cited for the hypothesis that a student trained on normal samples only gives discrepant features on anomalies (§2, [4, 33, 39]); "though the proposed method is also based on knowledge distillation" it differs by "The heterogeneity of the teacher and student networks and reverse data flow" (§2); Tables 1-2 | feeds_into (authored on uninformed-students) | medium | The student-teacher discrepancy is the shared component; the ensemble, the variance term and the image-fed student are not taken over. The closest design in the paper is MKD [33], not [4]. Not compared_with: only table rows of unstated origin. |
| cohen2020-spade | methods that memorise anomaly-free features are "computationally expensive" (§2, about [7, 29] and [8, 30]); Tables 2-3 | compared_with | medium | Target page planned as `spade`; record once it exists. |
| defard2021-padim | Mahalanobis-distance methods [8, 30] "require memorizing all features from training samples" (§2); Tables 1-3 | compared_with | medium | Target page planned as `padim`. The quoted sentence is the authors' description of PaDiM. |
| li2021-cutpaste | pseudo-anomaly methods "are prone to bias towards pseudo outliers"; CutPaste "fails to detect and localize large defects and global structural anomalies as shown in Fig. 6" (§2); Tables 1-2 | none | - | Table rows and three example images only; mention in prose. |
| resnet | teacher backbone and the "4th residule block of ResNet" as the embedding block (§3.1-3.2); Table 6 | feeds_into (authored on resnet) | medium | Backbone and one block; the contribution is the distillation layout. |

# Connections

- Builds on: knowledge distillation (hinton2015-distillation, cited as [15]); he2016-resnet; WideResNet [44].
- Enables: not stated.
- Refutes / supersedes: none.

# Suspected misprints and inconsistencies

1. "reverse distillation" is written "reserve distillation" in several places (§3 System overview, §3.1, §4.1).
2. §3.1 names the bottleneck "OCEB"; elsewhere it is OCBE.
3. §4.3 and Table 5 write "MFM" for the MFF block; Tables 5-7 write "RPO" for PRO.
4. Eq. 2 sums over $k=1..K$, Eq. 3 over $i=1..L$ for the same set of levels; §3.3 writes both $M_k$ and $M^k$.
5. §4.3 calls Table 6 a "qualitative" comparison; it is quantitative.
6. §4.1 says the method exceeds the state of the art "by 2.5%" in image AUROC; Table 1 gives 98.5 against a next best of 96.1 (CutPaste), a difference of 2.4. Rounding does not explain it: the category entries average to 98.46 and 96.16, a difference of 2.3 (derived).
7. Table 2, SPADE pixel AUROC "All" is 96.5 (repeated in Table 3). The 15 category values in the same table average to 96.0, which also follows from its texture and object means 92.9 and 97.6 (derived). The value 96.5 is already printed in Table III of defard2021-padim; Table S2 of roth2022-patchcore gives 96.0 for the same entries.
8. Table 1, PaDiM "All" is 95.5 (repeated in Table 3); the 15 category values average to 95.4 (derived). The PaDiM paper itself gives 98.8 / 93.6 / 95.3 (textures / objects / all) for WR50-Rd550 (defard2021-padim, Table V) and no per-category image AUROC.
9. §4.2 announces "3 sematic datasets"; Table 4 has four.
10. Fig. 5 is described as a "non-overlap distribution" of normal and anomalous scores (§4.1); image AUROC below 100 for most categories (Table 1) means the two score sets overlap there (derived), and several panels of Fig. 5 show it.
11. Table 2, zipper: PaDiM's pixel AUROC 98.5 is set in bold although CutPaste has 99.3.

# Not stated

In the paper; the next section gives what the repository does on several of these points.

- Channel numbers, map sizes and layer names of the teacher levels; decoder block composition (deferred to the Supplementary Material); initialisation of the OCE block and the decoder.
- Parameter count of the model.
- Cropping, input normalisation, augmentation, learning-rate schedule, weight decay, seeds.
- Any use or non-use of test images for choosing the reported epoch.
- PRO integration limit; origin of baseline numbers.
- Timing conditions beyond "Intel i7"; GPU time; training time.
- Code availability and licence.

# Repository facts (not statements of the paper)

Read at commit `6554076872c65f8784f6ece8cfb39ce77e1aee12` (2022-06-16, head of `main`) of https://github.com/hq-deng/RD4AD, which its readme calls the official code of the CVPR 2022 paper. Not a fork, not archived, no releases, MIT `LICENSE`. The code was read, not run. It holds the MVTec AD training and test scripts; no weights are included.

- Input (`dataset.py`): resize to $256\times256$, no effective crop, ImageNet mean and standard deviation, no augmentation. Seed 111, one run per category (`main.py`).
- Teacher (`resnet.py`): torchvision-style WideResNet-50-2 with ImageNet weights, stage outputs 1-3, in evaluation mode. Its stride-2 convolution is the $3\times3$ one, not the $1\times1$ one of §3.1.
- MFF: $3\times3$ stride-2 convolutions with batch normalisation and ReLU, channels 256-512-1024 for level 1 and 512-1024 for level 2. The concatenated 3072-channel map goes straight into the OCE block: the $1\times1$ convolution of §3.2 and Fig. 4 is defined (`conv4`) but not called in `forward`.
- OCE: three bottleneck residual blocks (stage-4 layout, first one stride 2), $3072\to2048$ channels, randomly initialised.
- Decoder (`de_resnet.py`): three stages of 3, 4 and 6 bottleneck blocks with outputs $1024\times16\times16$, $512\times32\times32$, $256\times64\times64$, randomly initialised. The first block of a stage upsamples with a $2\times2$ stride-2 transposed convolution on both the residual and the shortcut path; every block ends in a ReLU.
- Derived from these layer sizes: 24.9 M teacher weights up to stage 3, 58.9 M in the bottleneck as used, 24.9 M in the decoder. The paper's 352 MB is not explained by this count (about 435 MB in 32-bit floats).
- Loss (`main.py`): each level's maps are **flattened over channels and positions** and one cosine similarity per image and level is taken; $1-\cos$ is averaged over the batch and summed over levels. This is not Eqs. 1-2, which average a cosine distance per position: with equal directions and position-dependent norms Eq. 2 is 0 and the flattened form is not (checked numerically). The anomaly map in `test.py` uses the per-position form of Eq. 1.
- Optimiser: Adam, learning rate 0.005, $\beta=(0.5,0.999)$, no schedule, no weight decay, 200 epochs, batch 16, as in the paper.
- Test images: evaluated every 10 epochs for printing. The checkpoint is overwritten each time and the values of the last evaluation (epoch 200) are returned; no best epoch is selected.
- Score: bilinear upsampling with `align_corners=True`, sum over levels, `gaussian_filter` with $\sigma=4$, then the maximum of the smoothed map.
- PRO: 200 thresholds, false-positive rate up to 0.3, normalised. It is computed **per anomalous image** and averaged over those images, so defect-free test images do not enter the false-positive rate. Whether the numbers of Tables 2-3 were produced this way is not stated.

# Atlas update plan

A model page is warranted: a distinct student-teacher design (encoder teacher, decoder student fed by a trained bottleneck) described on no current page. Verified relation proposals: feeds_into from uninformed-students (medium) and from resnet (medium); knowledge-distillation as prerequisite. No `Relations:` line is recorded.

## NEW: reverse-distillation
Type: model
Category: domain `anomaly-detection` (family `anomaly-detectors` in `content/families.yaml`, added in the same change)
Primary source: this paper
- Motivation: similar teacher and student architectures and a shared data flow can let the discrepancy on anomalies vanish (authors' argument, §1, §3.1).
- Architecture: frozen WideResNet50 teacher, three levels; MFF + OCE bottleneck (Fig. 4); mirrored decoder with $2\times2$ stride-2 deconvolutions.
- Training objective: Eqs. 1-2; Adam settings, 200 epochs, batch 16; normal images only; one model per category.
- Inference: Eq. 3, bilinear upsampling, Gaussian $\sigma=4$, maximum as image score.
- Assessment: Tables 1-3 with input size and data set; ablations 5-7; transistor limitation; CPU timing conditions incomplete; novelty-detection score differs (sum).
- Implementations: none named in the paper; official repository (MIT, commit in Repository facts). State that its loss differs from Eq. 2 and that it skips the $1\times1$ convolution.
- Prerequisites: visual-anomaly-detection, knowledge-distillation (§1 introduces the method through knowledge transfer within a teacher-student pair, [6, 15]; only the teacher-student idea is used, not soft targets or temperature), convolutional-neural-network.
- References: this paper; he2016-resnet; bergmann2019-mvtec-ad; bergmann2020-uninformed-students.

## UPDATE: visual-anomaly-detection
Section: method families (student-teacher / distillation)
- Add the reverse layout: the student decodes from a bottleneck code of the teacher features and never sees the image. Maps: per-level cosine distance, upsampled and summed.
- Decision-table figures, MVTec AD at 256: 98.5 image AUROC, 97.8 pixel AUROC, 93.9 PRO (integration limit not stated in the paper).

## UPDATE: knowledge-distillation
Section: Where it appears
- One sentence: reverse distillation uses a frozen teacher encoder and a trained decoder, with a cosine loss at each level (§3.1).

## UPDATE: uninformed-students
Section: relations
- Candidate `feeds_into` reverse-distillation (medium), after confirmation.

## UPDATE: resnet
Section: relations
- Candidate `feeds_into` reverse-distillation (medium), after confirmation.

# Provenance

- Abstract, Fig. 1: p. 1. Fig. 2, contributions: §1, pp. 1-2. Related work: §2, pp. 2-3.
- Problem formulation, system overview: §3, p. 3.
- Teacher, decoder, Eq. 1: §3.1, pp. 3-4; Fig. 3, p. 4. Eq. 2: §3.1, p. 5.
- OCBE: §3.2 and Fig. 4, p. 5. Eq. 3 and scoring: §3.3, pp. 5-6.
- Data, settings, metrics: §4.1, p. 6; Table 1, p. 6.
- Table 2, limitations, Table 3, Fig. 5, §4.2 setup: p. 7.
- Table 4, Tables 5-7, conclusion: §4.2-5, p. 8.
