---
paper_id: jeong2023-winclip
title: "WinCLIP: Zero-/Few-Shot Anomaly Classification and Segmentation"
authors: ["J. Jeong", "Y. Zou", "T. Kim", "D. Zhang", "A. Ravichandran", "O. Dabeer"]
year: 2023
url: https://arxiv.org/pdf/2303.14814
created: 2027-01-02
relevant_atlas_pages: [visual-anomaly-detection, clip, patchcore, anomalyclip, vit]
---

Cache edition note: the cached PDF is arXiv:2303.14814v1 (26 Mar 2023), 21 pages. Pages 1-8 are the main paper, pages 9-11 references, pages 12-21 the supplementary material (§§A-D, cited as "Supp. A" etc.). The registry gives the venue as CVPR 2023; the published conference version was not compared. Bracketed numbers such as [31] are the paper's reference numbers. Table numbers are the paper's; "Table 8" occurs twice and is cited here as "Table 8 (main)" and "Table 8 (Supp.)".

# Setting

Visual anomaly classification (AC, one score per image) and segmentation (AS, one score per pixel) for industrial inspection (§1, §3). The paper follows the one-class protocol (training data are normal only) and studies two extreme cases (§3):

- **Zero-shot:** no image of the target product. A pretrained CLIP model and text prompts only.
- **Few-normal-shot:** $K = 1$ to 4 normal reference images of the target product (8 also in Tables 5-6). No segmentation annotation (§1).

No parameter is trained or fine-tuned (Abstract, §1: the zero-shot models "do not require any tuning for individual cases"). The method uses no auxiliary anomaly data set. A "list of task-specific texts tags, e.g., for objects and relevant defects" is assumed to be available (§3): the object name of each benchmark class replaces `[o]` (Supp. A), and task-specific defect words are optional (§4.1, Table 7).

Use of test or anomalous images: there is no training, no early stopping and no epoch choice. The reported F1-max takes "the optimal threshold" (§5, Supp. A), that is, a threshold chosen on the scored data (derived). How the state words and templates were selected is not stated beyond "we curate a template list" (§4.1).

# Core idea

A two-way CLIP zero-shot classifier is built between a "normal" and an "anomalous" text prototype, each the average of the text embeddings of many state-phrase and template combinations (§4.1). For segmentation, the image encoder is applied to sliding windows of the image at two window sizes, so that each window gets a class-token embedding in the joint image-text space; window scores are combined per pixel by a harmonic mean and merged with the whole-image score (§4.2). With a few normal images, WinCLIP+ adds a nearest-neighbour map against memories of reference features at three levels and fuses it with the language-guided result (§4.3).

# Claimed contributions

§1, p. 2 (the authors' claims).

- C1: "a compositional prompt ensemble, which improves zero-shot anomaly classification over the naïve CLIP based zero-shot classification".
- C2: WinCLIP, which can "efficiently extract and aggregate multi-scale spatial features aligned with language for zero-shot anomaly segmentation"; "As far as we know, we are the first to explore language-guided zero-shot anomaly classification and segmentation."
- C3: "a simple reference association method" applied to multi-scale feature maps; WinCLIP+ "combines the language-guided and vision-only methods for few-normal-shot anomaly recognition".
- C4: on MVTec-AD and VisA, WinCLIP and WinCLIP+ "outperform the state-of-the-art methods in zero-/few-shot anomaly classification and segmentation with large margins" (the authors' claim at the time of writing).

# Backbone and input

- CLIP implementation and weights from OpenCLIP; LAION-400M [37] CLIP with ViT-B/16+ "unless otherwise noted" (§5). The checkpoint name is not stated.
- ViT-B/16+ is described as ViT-B/16 with image embeddings of 896 instead of 768, text embeddings of 640 instead of 512, and input $240^2$ instead of $224^2$ (225 tokens instead of 196) (Supp. A). Patch size 16 (§5). The dimension $d$ of the joint space used in Eq. 1 is not stated; Eq. 1 needs the same dimension for both modalities, so 896 and 640 cannot both be it (derived).
- Patch grid $15 \times 15$ (derived from 225 tokens).
- Preprocessing (Supp. A): RGB scaled to $[0,1]$; channel-wise standardisation with mean $[0.48145466, 0.4578275, 0.40821073]$ and standard deviation $[0.26862954, 0.26130258, 0.27577711]$; then bicubic resizing (Pillow), shorter edge 240. The same resize rule is applied to the baselines, which otherwise keep their own preprocessing.
- CLIP needs a square input. For non-square images (most of VisA, e.g. $1500 \times 1000$), overlapping square tiles of side $L_s$ (the shorter edge) are slid along the longer edge, with stride at most $0.8 L_s$ (overlap at least $0.2 L_s$); image-level and pixel-level predictions of the tiles are averaged (Supp. A). Derived: a $1500 \times 1000$ image resized to $360 \times 240$ is covered by two tiles.
- No augmentation is mentioned anywhere, neither for the query nor for the reference images.

# Zero-shot classification (§3, §4.1)

CLIP's classifier over a set $S$ of texts, with image encoder $f$, text encoder $g$, cosine similarity $\langle\cdot,\cdot\rangle$ and temperature $\tau > 0$:

$$
p(\mathbf s = s_i \mid \mathbf x; \mathbf s \in S) := \frac{\exp(\langle f(\mathbf x), g(s_i)\rangle/\tau)}{\sum_{s \in S}\exp(\langle f(\mathbf x), g(s)\rangle/\tau)} \qquad \text{(Eq. 1)}.
$$

The value of $\tau$ is not stated.

- **Sign convention:** "+" means anomaly, "−" normal (§3). A larger score means more anomalous.
- **Two-class design (CLIP-AC):** prompts "normal [o]" and "anomalous [o]", `[o]` being an object label such as "bottle", or "object" (§4.1).
- **One-class alternative (rejected):** score $-\langle f(\mathbf x), g(s_-)\rangle$ with $s_-$ = "normal [o]" (§4.1, Table 3).
- The zero-shot scoring model with the prompt ensemble is written $\text{ascore}_0 : \mathbb R^d \to [0,1]$, applied to an image embedding $f(\mathbf x)$ (§4.1). That it is the anomalous-class probability of Eq. 1 with the two prototypes is implied, not written as an equation.

## Compositional prompt ensemble (§4.1, Supp. A, Fig. 6)

All combinations of (a) state phrases and (b) templates are formed; the text embeddings are averaged per label, giving one normal and one anomalous prototype. Where normalisation is applied relative to the averaging is not stated.

A state phrase fills `[c]` of a template; `[o]` inside the state phrase is the object name.

State phrases, normal (7): `[o]`, `flawless [o]`, `perfect [o]`, `unblemished [o]`, `[o] without flaw`, `[o] without defect`, `[o] without damage`.

State phrases, anomalous (4): `damaged [o]`, `[o] with flaw`, `[o] with defect`, `[o] with damage`.

Templates (22), Fig. 6(c):

- `a cropped photo of the [c].`, `a cropped photo of a [c].`
- `a close-up photo of a [c].`, `a close-up photo of the [c].`
- `a bright photo of a [c].`, `a bright photo of the [c].`
- `a dark photo of the [c].`, `a dark photo of a [c].`
- `a jpeg corrupted photo of a [c].`, `a jpeg corrupted photo of the [c].`
- `a blurry photo of the [c].`, `a blurry photo of a [c].`
- `a photo of a [c].`, `a photo of the [c].`
- `a photo of a small [c].`, `a photo of the small [c].`
- `a photo of a large [c].`, `a photo of the large [c].`
- `a photo of the [c] for visual inspection.`, `a photo of a [c] for visual inspection.`
- `a photo of the [c] for anomaly detection.`, `a photo of a [c] for anomaly detection.`

Derived: $7 \times 22 = 154$ normal and $4 \times 22 = 88$ anomalous prompts per object.

Task-specific state words, e.g. "bad soldering" for PCB, "missing part" on PCB, "burnt" on pipe fryum, can be added (§4.1, §5.4). The full list used for Table 7 is not given; the motivation given is that "both VisA and MVTec-AD release specific defect types". The headline VisA zero-shot AUROC of 78.1 is the run without them (Table 7).

## Multi-crop

Table 3 row (d) adds "multi-crop prediction [13]" and raises the MVTec-AD zero-shot AC AUROC from 90.8 to 91.8, which is the headline figure (Tables 1-3). The method section does not describe it; number, size and placement of the crops are not stated. [13] is the AlexNet paper.

# WinCLIP: dense features (§4.2, Figs. 3-4)

For an image of $h \times w$ pixels, a set of sliding windows $\{\mathbf w_{ij}\}$ is generated, each $\mathbf w_{ij} \in \{0,1\}^{h\times w}$ a binary mask active for a $k \times k$ kernel around $(i,j)$, and

$$
\mathbf F^{\mathrm W}_{ij} := f(\mathbf x \odot \mathbf w_{ij}) \qquad \text{(Eq. 2)},
$$

computed from the active area only. With a ViT the masked patches are dropped before the forward pass, as in the masked autoencoder [12]. Each $\mathbf F^{\mathrm W}_{ij}$ is a class token. The same idea is said to apply to CNNs.

Stride is 1 on the patch grid, that is 16 pixels (§5).

Scales (§4.2):

| Scale | Window | Pixels | Derived window count on $15\times15$ without padding |
|---|---|---|---|
| small | $2\times2$ patches | $32\times32$ | 196 |
| mid | $3\times3$ patches | $48\times48$ | 169 |
| image | class token of the whole image | — | 1 |

Why not the penultimate patch tokens $\mathbf F^{\mathrm P}$ (the last feature map before pooling): applying $\text{ascore}_0$ patch-wise to them gives poor maps; the authors conjecture that these tokens were never supervised by language and already carry global context through self-attention (§4.2). In Table 8 (main) the "Patch-token" variant has pixel AUROC 22.4.

## Harmonic aggregation (Eq. 3)

The zero-shot score $\mathbf M^{\mathrm W}_{0,ij}$ of window $(i,j)$ is the similarity of $\mathbf F^{\mathrm W}_{ij}$ to the ensemble text embeddings. It is given to every pixel of the window, and overlapping windows are combined by

$$
\bar{\mathbf M}^{\mathrm W}_{0,ij} := \left(\frac{1}{\sum_{u,v}(\mathbf w_{uv})_{ij}}\sum_{u,v}\frac{(\mathbf w_{uv})_{ij}}{\mathbf M^{\mathrm W}_{0,uv}}\right)^{-1} \qquad \text{(Eq. 3)}.
$$

The stated effect is to give more weight to scores near normality (value 0). Predictions of the three scales are then aggregated, again by harmonic averaging (§4.2, "We also adopt harmonic averaging for aggregation"); no formula for the cross-scale step is given. The image scale is the class token of the whole image (§4.2; Fig. 4 draws the arrow into the aggregation from the class token and sends the patch embeddings only to PatchAssociation). It is one number per image, so under harmonic averaging it leaves the order of the pixels inside one image unchanged and acts only between images (derived).

# WinCLIP+: few-normal-shot (§4.3)

Reference set $\mathcal D = \{(x_i, -)\}_{i=1}^K$. Reference association: for query features $\mathbf F \in \mathbb R^{h\times w\times d}$ and memory features $\mathbf R$ from $\mathcal D$,

$$
\mathbf M_{ij} := \min_{r \in \mathbf R} \tfrac12\left(1 - \langle \mathbf F_{ij}, r\rangle\right) \qquad \text{(Eq. 4)},
$$

$\mathbf M \in [0,1]^{h\times w}$. The whole memory is searched; no subsampling, re-weighting or position constraint is described.

Three separate memories: $\mathbf R^{\mathrm W}_{\mathrm s}$ (small-window features), $\mathbf R^{\mathrm W}_{\mathrm m}$ (mid-window features) and $\mathbf R^{\mathrm P}$ (penultimate patch tokens). The patch tokens are not aligned with language but are used here because the comparison is image to image. Their maps are averaged:

$$
\mathbf M^{\mathrm W} := \tfrac13\left(\mathbf M^{\mathrm P} + \mathbf M^{\mathrm W}_{\mathrm s} + \mathbf M^{\mathrm W}_{\mathrm m}\right) \qquad \text{(Eq. 5)}.
$$

**Segmentation output:** $\mathbf M^{\mathrm W}$ is "then fus[ed]" with the language-guided $\bar{\mathbf M}^{\mathrm W}_0$ (§4.3). The fusion operator is not written; Fig. 4 shows a $\oplus$.

**Image score:**

$$
\text{ascore}_{\mathrm W}(\mathbf x) := \tfrac12\left(\text{ascore}_0(f(\mathbf x)) + \max_{ij}\mathbf M^{\mathrm W}_{ij}\right) \qquad \text{(Eq. 6)}.
$$

For zero-shot AC the image score is $\text{ascore}_0(f(\mathbf x))$ (with multi-crop in the reported numbers, Table 3); the zero-shot segmentation map does not enter it (§4.1, Table 3; derived from Eq. 6 and Fig. 4).

# Map, upsampling, smoothing

The maps are defined on the resized image grid; window scores are spread over the window pixels (§4.2). Interpolation of the patch-grid map $\mathbf M^{\mathrm P}$ to pixels, any Gaussian smoothing, and the resolution at which pixel metrics are computed are not stated.

# Training

None. No loss, optimiser, learning rate, batch size or epochs.

# Evaluation protocol (§5, Supp. A)

- Data: MVTec-AD [3] (images $700^2$ to $1024^2$) and VisA [59] (about $1.5\text{K} \times 1\text{K}$). Data-set versions and VisA split are not stated.
- AC: image AUROC, AUPR ("Area Under the Precision-Recall curve"), F1-max ("F1-score at optimal threshold").
- AS: pixel AUROC (pAUROC), PRO (Per-Region Overlap [4], following [8, 20]), pixel F1-max. **The false-positive-rate limit of PRO is not stated anywhere in the paper.**
- F1-max is computed from precision and recall of the anomalous class at the optimal threshold (Supp. A). Whether the threshold is per class is not stated.
- Values are means over the classes (Supp. D), with mean and standard deviation over 5 random seeds (Tables 1, 4). What the seed changes is not stated; zero-shot deviations are 0.0.
- Who measured the baselines: SPADE and PaDiM are the authors' re-implementations and PatchCore is the official code, all at shorter edge 240 (Supp. A). CLIP-AC, CLIP-AC with the ImageNet prompt ensemble of [27] (80 templates, §3), Trans-MM and MaskCLIP are adaptations run by the authors (§5.1, §5.2). The many-shot entries of Table 2 are presented as results of prior works; they are not said to be rerun.

# Reported results

## Classification (Table 1), image level, mean ± std over 5 seeds

| Setup | Method | MVTec AUROC / AUPR / F1-max | VisA AUROC / AUPR / F1-max |
|---|---|---|---|
| 0-shot | CLIP-AC | 74.0 / 89.1 / 88.5 | 59.3 / 67.0 / 74.4 |
| 0-shot | CLIP-AC + prompt ens. | 74.1 / 89.5 / 87.8 | 58.2 / 66.4 / 74.0 |
| 0-shot | WinCLIP | 91.8 / 96.5 / 92.9 | 78.1 / 81.2 / 79.0 |
| 1-shot | SPADE | 81.0±2.0 / 90.6±0.8 / 90.3±0.8 | 79.5±4.0 / 82.0±3.3 / 80.7±1.9 |
| 1-shot | PaDiM | 76.6±3.1 / 88.1±1.7 / 88.2±1.1 | 62.8±5.4 / 68.3±4.0 / 75.3±1.2 |
| 1-shot | PatchCore | 83.4±3.0 / 92.2±1.5 / 90.5±1.5 | 79.9±2.9 / 82.8±2.3 / 81.7±1.6 |
| 1-shot | WinCLIP+ | 93.1±2.0 / 96.5±0.9 / 93.7±1.1 | 83.8±4.0 / 85.1±4.0 / 83.1±1.7 |
| 2-shot | PatchCore | 86.3±3.3 / 93.8±1.7 / 92.0±1.5 | 81.6±4.0 / 84.8±3.2 / 82.5±1.8 |
| 2-shot | WinCLIP+ | 94.4±1.3 / 97.0±0.7 / 94.4±0.8 | 84.6±2.4 / 85.8±2.7 / 83.0±1.4 |
| 4-shot | PatchCore | 88.8±2.6 / 94.5±1.5 / 92.6±1.6 | 85.3±2.1 / 87.5±2.1 / 84.3±1.3 |
| 4-shot | WinCLIP+ | 95.2±1.3 / 97.3±0.6 / 94.7±0.8 | 87.3±1.8 / 88.8±1.8 / 84.2±1.6 |

(2- and 4-shot rows of SPADE and PaDiM are in Table 1 and omitted here.)

## Segmentation (Table 4), pixel level

| Setup | Method | MVTec pAUROC / PRO / F1-max | VisA pAUROC / PRO / F1-max |
|---|---|---|---|
| 0-shot | Trans-MM | 57.5 / 21.9 / 12.1 | 49.4 / 10.2 / 3.1 |
| 0-shot | MaskCLIP | 63.7 / 40.5 / 18.5 | 60.9 / 27.3 / 7.3 |
| 0-shot | WinCLIP | 85.1 / 64.6 / 31.7 | 79.6 / 56.8 / 14.8 |
| 1-shot | SPADE | 91.2±0.4 / 83.9±0.7 / 42.4±1.0 | 95.6±0.4 / 84.1±1.6 / 35.5±2.2 |
| 1-shot | PaDiM | 89.3±0.9 / 73.3±2.0 / 40.2±2.1 | 89.9±0.8 / 64.3±2.4 / 17.4±1.7 |
| 1-shot | PatchCore | 92.0±1.0 / 79.7±2.0 / 50.4±2.1 | 95.4±0.6 / 80.5±2.5 / 38.0±1.9 |
| 1-shot | WinCLIP+ | 95.2±0.5 / 87.1±1.2 / 55.9±2.7 | 96.4±0.4 / 85.1±2.1 / 41.3±2.3 |
| 2-shot | PatchCore | 93.3±0.6 / 82.3±1.3 / 53.0±1.7 | 96.1±0.5 / 82.6±2.3 / 41.0±3.9 |
| 2-shot | WinCLIP+ | 96.0±0.3 / 88.4±0.9 / 58.4±1.7 | 96.8±0.3 / 86.2±1.4 / 43.5±3.3 |
| 4-shot | PatchCore | 94.3±0.5 / 84.3±1.6 / 55.0±1.9 | 96.8±0.3 / 84.9±1.4 / 43.9±3.1 |
| 4-shot | WinCLIP+ | 96.2±0.3 / 89.0±0.8 / 59.5±1.8 | 97.2±0.2 / 87.6±0.9 / 47.0±3.0 |

Per-class values: Supp. D, Tables 10-21.

## Against many-shot methods (Table 2), MVTec-AD AUROC, AC / AS

WinCLIP 0-shot 91.8 / 85.1; WinCLIP+ 1-shot 93.1 / 95.2; 4-shot 95.2 / 96.2. DifferNet (16-shot) 87.3 / –; TDG (10-shot) 78.0 / –; RegAD-L (2-shot) 81.5 / 93.3; RegAD (4-shot, aggregated) 88.2 / 95.8. Full-shot: MKD 87.7 / 90.7; P-SVDD 92.1 / 95.7; CutPaste 95.2 / 96.0; PatchCore 99.6 / 98.2.

## Ablations on MVTec-AD

Zero-shot AC (Table 3), AUROC / AUPR / F1-max: one-class 34.2 / 68.9 / 83.5; two-class 74.0 / 89.1 / 88.5; + state ensemble 89.8 / 95.6 / 92.2; + prompt ensemble 90.8 / 96.1 / 92.5; + multi-crop 91.8 / 96.5 / 92.9.

Few-shot AC (Table 5), AUROC for 1 / 2 / 4 / 8 shots: $\max \mathbf M^{\mathrm W}$ only 87.9 / 91.0 / 92.6 / 94.5; $\text{ascore}_0$ only 91.8 at every $K$; both 93.1 / 94.4 / 95.2 / 96.3.

Few-shot AS (Table 6), pAUROC for 1 / 2 / 4 / 8 shots: $\mathbf M^{\mathrm P}$ only 94.5 / 94.8 / 95.4 / 95.8; $\mathbf M^{\mathrm P} + \mathbf M^{\mathrm W}_{\mathrm m}$ 95.1 / 95.7 / 96.3 / 96.6; all three 95.2 / 96.0 / 96.2 / 96.5.

Specific state words, VisA zero-shot AC AUROC (Table 7): PCB2 51.2 to 56.5, PCB4 79.6 to 82.7, pipe fryum 69.7 to 70.4, mean 78.1 to 78.9.

## Zero-shot segmentation variants and time (Table 8 (main))

| Variant | pAUROC | PRO | F1-max | time per image (ms) |
|---|---|---|---|---|
| Patch-token | 22.4 | 2.3 | 8.0 | 95.5±18.8 |
| Image tiling (each tile resized and forwarded) | 77.9 | 57.5 | 25.5 | 1442.1±62.2 |
| WinCLIP | 85.1 | 64.6 | 31.7 | 389.4±18.5 |
| without image scale | 82.0 | 63.0 | 29.5 | 378.6±20.2 |
| without mid scale | 84.0 | 61.6 | 30.5 | 190.7±13.9 |
| without small scale | 84.7 | 63.6 | 30.6 | 265.4±15.9 |
| without harmonic averaging | 81.5 | 60.5 | 27.3 | 279.9±22.8 |

Hardware: "Amazon EC2 G4dn instances"; the GPU, batch size, image size and what the time covers are not stated. Zero-shot only; no time for WinCLIP+ and no memory figure.

## Backbones, zero-shot MVTec-AD (Table 9, Supp. B), AC AUROC / AS pAUROC

RN50 ($224^2$) 79.8 / 65.6; RN101 ($224^2$) 79.2 / 62.4; RN50x4 ($288^2$) 81.9 / 71.3; RN50x16 ($384^2$) 82.3 / 65.3; ViT-B/16 ($224^2$) 86.1 / 71.1; ViT-B/16+ ($240^2$) 90.8 / 85.1; ViT-L/14 ($224^2$) 86.1 / 64.4. For CLIP-ResNets the windows are applied to the convolutional feature map before attention pooling, where one position covers 32 pixels (Supp. B). The AC value for ViT-B/16+ equals the Table 3 value without multi-crop (derived).

## PatchCore on the CLIP backbone (Table 8 (Supp.), Supp. B)

PatchCore with ViT-B/16+ features from layers 6 and 9 ("hidden") or from the last layer ("last"), compared with PatchCore on WideResNet-50-2 and with WinCLIP+. 1-shot MVTec AC AUROC: 83.4 (WRN-50-2), 79.9 (hidden), 83.3 (last), 92.7 (WinCLIP+, this table). The authors conclude that the CLIP backbone does not improve PatchCore and that WinCLIP+ is far ahead.

# Assumptions

1. An object name is available for the prompts; "object" is the fallback (§3, §4.1). Soft.
2. Anomaly is expressible as a state in CLIP's language space, or, in the few-shot case, as a visual difference from the references (§4.3). Anomalies defined only relative to a normal sample need references (§4.3, "flipped upside-down" metal nut). Hard for zero-shot.
3. Defects are large enough for windows of 32 and 48 pixels on a 240-pixel image (§4.2; derived; tiny defects are a listed failure, Supp. C). Soft.
4. Reference images are normal (§4.3). Hard. Their selection and alignment requirements are not stated.

# Failure regime

Authors' analysis of zero-shot failures (Supp. C, "Failure cases", Fig. 11, p. 17; curated examples):

- Logical anomalies: misplaced axis in cable, missing text on capsule, missing capacitor in PCB1, bent component in PCB3. Normal references are needed; WinCLIP+ "alleviates" this.
- Tiny defects (carpet, wood, VisA capsules, macaroni1).
- Harmless deviations scored as anomalous: dots on pill and hazelnut, extra ingredient on cashew, designed holes and acceptable scratches on PCB2.
- Errors around true positives (bottle, tile, PCB4, fryum).

Also: segmentation F1-max stays below 60% on both data sets although pixel AUROC of WinCLIP+ exceeds 95%; the authors state that low-shot anomaly segmentation "is still not solved" (Supp. A). Per class, zero-shot pixel values are low on metal nut (pAUROC 61.0, PRO 31.8) and VisA macaroni2 (59.3, 21.4) (Tables 13-14, 19-20).

# Numerical sensitivity

- Eq. 3 divides by window scores; a score of exactly 0 is not guarded (derived). A softmax output is strictly positive in exact arithmetic (derived).
- The value of $\tau$ sets the spread of $\text{ascore}_0$ and hence the balance of the sums in Eq. 6 and of the segmentation fusion; it is not stated (derived).
- Eq. 4 treats $\langle\cdot,\cdot\rangle$ as cosine similarity (§4.3), so features must be L2-normalised (derived).
- The prompt design matters strongly: "anomalous" versus a one-class prompt changes AUROC from 34.2 to 74.0, and the state ensemble raises it to 89.8 (Table 3, MVTec-AD, zero-shot).

# Applicability

- Use when (the authors' case): no or very few normal images per product, no per-product training (§1).
- Don't use when (derived from Tables 1-2 and Supp. C): full normal training sets are available (PatchCore reports 99.6 image AUROC on MVTec-AD there), or defects are tiny or purely logical.
- Compared against: CLIP-AC, Trans-MM, MaskCLIP (zero-shot); SPADE, PaDiM, PatchCore (few-shot); DifferNet, TDG, RegAD, MKD, P-SVDD, CutPaste, PatchCore (Table 2).

# Stated relations

Slugs checked on disk. SPADE, PaDiM and CutPaste have no page yet (planned `spade`, `padim`, `cutpaste`; registered ids `cohen2020-spade`, `defard2021-padim`, `li2021-cutpaste`).

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| clip | "Since CLIP is one of the few open-source vision-language models, we build on top of it." (§1) | feeds_into (authored on clip) | high | Encoders used frozen. |
| patchcore | "we improve upon the state-of-the-art PatchCore [31] by 9.7% on 1-shot MVTec-AD" (§5.1) | compared_with | medium | Few-normal-shot baseline in Tables 1, 4; Supp. Table 8. The claim is about the 1-4 shot regime, not the full-shot setting. |
| defard2021-padim | baseline in Tables 1, 4 | compared_with | low | Planned page `padim`; few-shot re-implementation by the authors. |
| cohen2020-spade | baseline in Tables 1, 4 | compared_with | low | Planned page `spade`; same. |
| li2021-cutpaste | "4-shot WinCLIP+ is competitive with CutPaste [20]" (§5.3) | none | - | Quoted full-shot number, a different setting. |
| mae | masked patches are dropped "in a similar manner to masked autoencoder [12]" (§4.2) | none | - | An implementation analogy. |
| uninformed-students | cited for the PRO metric [4] (§5) | none | - | Metric source. |
| anomalyclip | not mentioned (later work) | none from this paper | - | A relation has to come from the AnomalyCLIP source. |

# Connections

- Builds on: radford2021-clip (encoders, Eq. 1), OpenCLIP weights trained on LAION-400M.
- Enables: not stated. Future work named: vision-language pretraining with industrial data (§6).
- Refutes / supersedes: none.

# Suspected misprints and inconsistencies

1. §5.1: "by 5.3% on 1-shot VisA" over PatchCore. Table 1 gives 83.8 against 79.9 AUROC, a difference of 3.9. (5.3 is the PCB2 gain of Table 7.)
2. Table 10 (MVTec AC AUROC): the fifteen PatchCore class values at $K=4$ are identical, deviations included, to those at $K=2$. Their mean is 86.3, while the Mean row and Table 1 give 88.8. The $K=4$ class column is evidently a copy.
3. Table 8 (Supp.): the column headers of the two groups are swapped. Under "Anomaly classification" stand "pAUROC, PRO", under "Anomaly segmentation" "AUROC, AUPR"; the values match the classification and segmentation rows of Tables 1 and 4 in the opposite arrangement.
4. Table 8 (Supp.) gives WinCLIP+ classification 92.7 / 94.0 / 94.8 AUROC (1 / 2 / 4 shot) against 93.1 / 94.4 / 95.2 in Table 1; F1-max and most AUPR values differ too. The segmentation values agree.
5. Table numbering: "Table 8" is used for two tables (p. 8 and p. 13).
6. Tables 11 and 17 (class-wise AUPR): several Mean entries exceed the arithmetic mean of the class values by 0.1 to 0.4 (derived; e.g. Table 17, zero-shot: classes average 81.0, printed 81.2). Cause unknown.
7. Supp. B: PatchCore "performs better with the last layer" than with hidden layers holds for classification but not for segmentation at 2 and 4 shots; "CLIP-based variants achieve no better performances" than WRN-50-2 has small exceptions (e.g. 4-shot last-layer AC AUROC 89.9 against 88.8).
8. §4.2 takes the image-scale prediction from the class token and reports that patch tokens are not aligned with language; §5.4 says "the scores from last patch embeddings of ViT" contribute to localisation in WinCLIP. The class token is the better reading: Fig. 4 feeds only the class token into the multi-scale aggregation, and the patch-token scores alone give pAUROC 22.4 (Table 8 (main)). The §5.4 sentence fits the patch-token memory of WinCLIP+.
9. The headline zero-shot AC value (91.8) includes multi-crop, which only the ablation text mentions (Table 3).
10. §5.1 and Supp. A say that WinCLIP+ is ahead "across all metrics on both benchmarks". Table 1 has one exception: VisA, 4-shot, F1-max 84.2 against 84.3 for PatchCore.

# Not stated

- $\tau$; the joint embedding dimension; the OpenCLIP checkpoint name.
- Normalisation order in the prompt ensemble; multi-crop settings.
- Window padding at image borders; the cross-scale aggregation formula; the operator fusing $\mathbf M^{\mathrm W}$ with $\bar{\mathbf M}^{\mathrm W}_0$.
- Map interpolation and smoothing; resolution of the ground truth at evaluation.
- PRO integration limit; per-class or global F1-max threshold.
- Selection of the $K$ reference images and what the five seeds vary.
- GPU type, batch size and scope of the timing; WinCLIP+ time; memory.
- Data-set versions; code release.
- How state words and templates were chosen, and whether benchmark results were used in choosing them.

# Atlas update plan

## NEW: winclip
Type: model
Category: anomaly detection (family per `content/families.yaml`, added in the same change)
Primary source: this paper
- Motivation: no training data per product; a plain "normal/anomalous" CLIP prompt is weak and CLIP's patch tokens are not language-aligned (state as the paper's findings).
- Architecture: Eq. 1, prompt ensemble (state phrases, templates), window features Eq. 2, harmonic aggregation Eq. 3, scales $2\times2$, $3\times3$, image; WinCLIP+ Eqs. 4-6.
- Training: none; state the object-name assumption.
- Assessment: Tables 1 and 4 with shot count and 5 seeds; zero-shot pixel F1-max; Table 8 (main) time with the G4dn caveat; PRO limit not stated; failure cases.
- Implementations: none named in the paper.
- Prerequisite candidates: clip, vit, visual-anomaly-detection.
- References: this paper; radford2021-clip; roth2022-patchcore.

## UPDATE: visual-anomaly-detection
Section: settings / families / decision table
- Add the zero-shot and few-normal-shot settings with language guidance: WinCLIP / WinCLIP+ as the example, with the MVTec-AD and VisA numbers of Tables 1 and 4 labelled by shot count. Do not mix them with full-shot one-class columns.
- Metric remark: a pixel AUROC above 95 coexists with pixel F1-max below 60 here (Supp. A).

## UPDATE: clip
Section: relations
- Candidate `feeds_into` winclip (high), after confirmation.

## UPDATE: patchcore
Section: relations
- Candidate `compared_with` winclip (medium; few-normal-shot regime), authored on one side, after confirmation.

# Provenance

- Abstract, Fig. 1, contributions: p. 1; §1, pp. 1-2; Fig. 2.
- Related work §2, setting §3, Eq. 1: p. 3.
- Two-class design, prompt ensemble §4.1, Eq. 2, Fig. 3: p. 4.
- Fig. 4, Eqs. 3-4, scales: p. 5. Eqs. 5-6, data, metrics, backbone, stride: §4.3, §5, p. 6.
- Tables 1-3, §5.3-5.4: p. 7. Tables 4-8 (main), §6: p. 8.
- Prompt lists Fig. 6, preprocessing, metrics: Supp. A, p. 12. ViT-B/16+, tiling, baselines; Tables 8 (Supp.), 9: p. 13.
- Backbone discussion: Supp. B, pp. 13-14. Figs. 7-10: Supp. C, pp. 14-16. Failure cases, Fig. 11: Supp. C, p. 17.
- Per-class Tables 10-21: Supp. D, pp. 18-21.
