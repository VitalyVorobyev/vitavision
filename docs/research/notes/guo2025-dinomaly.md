---
paper_id: guo2025-dinomaly
title: "Dinomaly: The Less Is More Philosophy in Multi-Class Unsupervised Anomaly Detection"
authors: ["J. Guo", "S. Lu", "W. Zhang", "F. Chen", "H. Li", "H. Liao"]
year: 2025
url: https://arxiv.org/pdf/2405.14325
created: 2027-01-02
relevant_atlas_pages: [visual-anomaly-detection, dinov2, vit, patchcore, knowledge-distillation, attention-mechanism, transformer]
---

Cache edition note: the cached PDF is arXiv:2405.14325v5 (2 Apr 2025), 24 pages. It is marked "Accepted by CVPR 2025". Pages 1-8 are the main paper, pages 9-11 references, pages 12-24 the supplementary material (§§A-G, cited as "App. A" etc.; tables A1-A19). The supplementary pages carry their own page numbers 1-12; locators below use PDF page numbers. The published conference version was not compared. Bracketed numbers such as [14] are the paper's reference numbers.

# Setting

Unsupervised anomaly detection and localisation: training images are normal only (§1). Main setting **multi-class** (MUAD): one model for all classes of a data set (§1, Fig. 1b). Also reported: **class-separated**, one model per class (§4.3, Table 2). Code: https://github.com/guojiajeremy/Dinomaly (Abstract; licence not stated in the paper).

Use of anomalous or test images:

- No anomalous images, real or synthetic, are used in training (§3.2). Exception of the data, not the method: the BTAD training set "contains anomalous samples" (App. D).
- Iteration counts are fixed (§4.1, App. B). No validation split, early stopping or best-epoch selection is described.
- All hyper-parameter ablations (dropout rate, constraint, foundation, input size, mixer) are reported on MVTec-AD or VisA test metrics (Tables 3, 5, A1-A10). Dropout is set to 0.4 instead of 0.2 for Real-IAD and Uni-Medical (§4.1, App. D); the selection criterion is not stated.
- The F1-max threshold is the optimal one on the scored data (§4.1).

Scope stated by the authors: "sensory" anomaly detection (regional or structural defects on the same object), not semantic anomaly detection (App. A, App. G).

# Core idea

A frozen self-supervised Vision Transformer gives features at eight middle layers; a dropout-perturbed MLP bottleneck and an eight-block Transformer decoder learn to reconstruct them on normal images; the anomaly map is the cosine distance between encoder and decoder features (§3.1). Four choices limit the decoder's ability to copy anomalies (the "identity mapping" problem, reframed by the authors as over-generalisation, §3.2): dropout as noise in the bottleneck, linear attention in the decoder, reconstruction of sums of layer groups instead of single layers, and a loss that scales down the gradient of already well reconstructed positions (§3.2-3.4).

# Claimed contributions

§1, p. 2 (the authors' claims; the paper has no numbered list).

- C1: "a minimalist reconstruction-based UAD framework built exclusively by pure Transformer blocks", specifically self-attention and MLPs.
- C2: an empirical study of "the scaling law of self-supervised pre-trained Vision Transformers" as encoders.
- C3: activating the built-in dropout of an MLP, instead of designed pseudo anomalies and feature noise.
- C4: using the "side effect" of Linear Attention, which "impedes focus on local regions", against identity mapping.
- C5: loosening the reconstruction constraint by grouping layers and discarding well-reconstructed regions during optimisation.
- C6: image AUROC 99.6 / 98.7 / 89.3 on MVTec-AD / VisA / Real-IAD with the base-size model in the multi-class setting, above previous methods "by a large margin", and 99.8 / 98.9 / 90.1 with the large model (claims on those benchmarks at that time).

# Architecture (§3.1, Fig. 2, App. B)

## Encoder

- ViT-Base/14 (patch 14), 12 layers, pretrained with DINOv2 with registers (DINOv2-R [7], 4 register tokens, App. C), frozen ("frozen backbone", App. C; lock symbol in Fig. 2).
- Used: "the middle 8 layers" of the 12. The indices are not given for ViT-Base or ViT-Small. Derived from Fig. 2 (two layers before, deeper layers discarded after): layers 2-9 counting from 0; the repository has the same indices (see "Repository facts").
- ViT-Large (24 layers): layers [4, 6, 8, ..., 18], counting from 0 (App. B).
- Input $448^2$ resize, then centre crop $392^2$; feature map $28 \times 28$ (§4.1). Feature dimension is not stated in the paper.
- Handling of the class and register tokens is not stated.

## Noisy bottleneck (§3.2, Fig. 2)

One MLP (feed-forward network) that takes the features of the 8 layers; Fig. 2 shows them added before the MLP. Fig. 2 draws the MLP as Linear, GELU, Linear with "+Dropout if noisy" at three places: on the input, after the GELU and on the output. Dropout rate 0.2 (0.4 on Real-IAD and Uni-Medical). Hidden width not stated. The authors read the dropped activations as pseudo feature anomalies, as in a denoising autoencoder [52, 53]: the decoder must restore normal features from a perturbed input.

## Decoder (§3.1, §3.3, Fig. 2)

8 Transformer blocks for every encoder size (App. B). Block (Fig. 2): LayerNorm, multi-head **linear** attention, residual add, LayerNorm, MLP, residual add. Fig. 3a averages 12 heads. Initialisation and MLP ratio are not stated.

## Linear attention (§3.3, Eqs. 1-3)

With $\mathbf X \in \mathbb R^{N\times d}$:

$$
\mathbf Q = \mathbf X\mathbf W^Q,\quad \mathbf K = \mathbf X\mathbf W^K,\quad \mathbf V = \mathbf X\mathbf W^V \qquad \text{(Eq. 1)}
$$

$$
\mathrm{Attention}(\mathbf Q,\mathbf K,\mathbf V) = \mathrm{Softmax}(\mathbf Q\mathbf K^T)\mathbf V \qquad \text{(Eq. 2; footnote 1: } 1/\sqrt d \text{ and heads omitted)}
$$

$$
\mathrm{LA}(\mathbf Q,\mathbf K,\mathbf V) = (\phi(\mathbf Q)\phi(\mathbf K^T))\mathbf V = \phi(\mathbf Q)(\phi(\mathbf K^T)\mathbf V) \qquad \text{(Eq. 3)}
$$

$\phi$ is an activation, "usually" $\phi(x) = \mathrm{elu}(x) + 1$. Cost $\mathcal O(Nd^2)$ instead of $\mathcal O(N^2 d)$. Eq. 3 contains no normalising denominator.

Argument (§3.3): attention, like a convolution kernel, can pass a position straight to itself (identity attention map); without the softmax, linear attention "cannot concentrate" on the query's region and so uses more long-range information. Evidence shown: attention maps of the two decoder variants (Fig. 3a) and mean attention weight against query-key distance (Fig. 3b; read from the plot, about 0.014 at distance 0 for softmax and about 0.003 for linear).

## Loose constraint (§3.4, Fig. 4)

Instead of layer-to-layer targets, the feature maps of a group of layers are added and the sums are compared. Default: **2 groups**, a low-semantic and a high-semantic group (Fig. 4e), 4 layers each (Fig. 2). Derived from Figs. 2 and 4e: the decoder runs in the opposite direction, so the shallow encoder group is matched with the last four decoder blocks and the deep encoder group with the first four.

## Loose loss (§3.4, Eqs. 4-6)

Taken from the hard-mining global cosine loss of ReContrast [14]. $f_E, f_D$: grouped encoder and decoder feature maps; $\mathcal F$: flatten.

$$
\mathcal L_{global-hm} = \mathcal D_{cos}\big(\mathcal F(f_E), \mathcal F(\hat f_D)\big) \qquad \text{(Eq. 4)}
$$

$$
\hat f_D(h,w) = \begin{cases} sg(f_D(h,w))_{0.1}, & \text{if } \mathcal D_{cos}(f_D, f_E) < k\%_{batch} \\ f_D(h,w), & \text{else} \end{cases} \qquad \text{(Eq. 5)}
$$

$$
\mathcal D_{cos}(a,b) = 1 - \frac{a^T \cdot b}{\lVert a\rVert\,\lVert b\rVert} \qquad \text{(Eq. 6)}
$$

- $sg(\cdot)_{0.1}$ keeps the value and **shrinks the gradient to one tenth**. It is not a full stop-gradient, because that "causes optimization instability occasionally" (footnote 2).
- The condition is meant per position: $\mathcal D_{cos}(f_D(h,w), f_E(h,w)) < k\%_{batch}$ selects the $k\%$ of feature points with the smallest cosine distance within a batch (§3.4, text).
- $k$ ("discarding rate") rises linearly from 0 to 90 % over the first 1,000 iterations (500 in the class-separated setting) (App. B). Derived: after warm-up, only the 10 % worst-reconstructed positions of a batch get full gradient; the rest get one tenth.
- Total loss: the average of $\mathcal L_{global-hm}$ over the encoder-decoder pairs (§3.4), two with 2 groups. No other loss term or weight.
- The flattened cosine is one value per tensor, not a mean of per-position cosines. Whether flattening is per image or over the batch, and whether the threshold is computed per pair, are not stated.
- The encoder is frozen, so the target side needs no stop-gradient (derived).

# Inference (§4.1, App. B, App. C)

1. Point-wise cosine distance between encoder and decoder feature maps for each group, averaged over the groups, then upsampled: the anomaly map. The interpolation method is not stated.
2. **No smoothing** is mentioned.
3. Image score: the mean of the top 1 % of pixels of the anomaly map.
4. Localisation metrics are computed "in a unified size of $256 \times 256$" for all experiments (App. C). Whether the ground truth is centre-cropped like the input is not stated; the authors note that the crop "can also cause unreachable anomalies at the edge of images" (App. C).

Whether dropout is disabled at test time is not stated.

# Training (§4.1, App. B)

| Item | Value |
|---|---|
| Optimiser | StableAdamW [56] with AMSGrad [41] |
| Learning rate | warm-up 0 to $2\times10^{-3}$ in 100 iterations, then cosine annealing to $2\times10^{-4}$ |
| $\beta$, weight decay, eps | (0.9, 0.999), $10^{-4}$, $10^{-10}$ |
| Iterations, multi-class | 10,000 (MVTec-AD, VisA); 50,000 (Real-IAD) |
| Iterations, class-separated | 5,000 per class |
| "Dinomaly↑" schedule | 20,000 / 20,000 / 100,000 (Table 1) |
| Dropout | 0.2; 0.4 on Real-IAD, Uni-Medical |
| $k$ warm-up | 0 to 90 % over 1,000 iterations (500 class-separated) |
| Seed | 1, CUDA deterministic |
| Software, GPU | Python 3.8, PyTorch 1.12.0, CUDA 11.3; NVIDIA RTX 3090 (24 GB) |

**Training batch size is not stated.** Data augmentation and input normalisation are not mentioned.

# Data and metrics (§4.1, App. D)

| Data set | Classes | Train (normal) | Test normal / anomalous |
|---|---|---|---|
| MVTec-AD | 15 (5 textures, 10 objects) | 3,629 | 467 / 1,258 |
| VisA (official split) | 12 | 8,659 | 962 / 1,200 |
| Real-IAD (official split, all views; 5 views per class, §4.2) | 30 | 36,465 | 63,256 / 51,329 |

Also MPDD (6 categories, "more than 1346 images"), BTAD (3 products, 2,830 images), Uni-Medical (brain CT, liver CT, retinal OCT; 13,339 train, 7,013 test; the authors call it not entirely suitable for 2D methods).

Seven metrics: image AUROC, AP, F1-max; pixel AUROC, AP, F1-max and AUPRO (Area Under the Per-Region-Overlap). **The false-positive-rate limit of AUPRO is not stated.** A data-set value is the average over its classes.

Origin of the compared numbers: "Most results of compared MUAD SoTAs are directly drawn from a benchmark paper ADer [66]" (App. B, p. 12-13); the per-class values of compared methods are "drawn from MambaAD [17]" (App. E). RD4AD† in Table A9 is the authors' reproduction in their framework. The source of the class-separated numbers of Table 2 is not stated.

# Reported results

## Multi-class (Table 1, p. 6), %

Order per cell: image AUROC / AP / F1-max ; pixel AUROC / AP / F1-max / AUPRO.

| Method | MVTec-AD | VisA | Real-IAD |
|---|---|---|---|
| RD4AD | 94.6/96.5/95.2 ; 96.1/48.6/53.8/91.1 | 92.4/92.4/89.6 ; 98.1/38.0/42.6/91.8 | 82.4/79.0/73.9 ; 97.3/25.0/32.7/89.6 |
| SimpleNet | 95.3/98.4/95.8 ; 96.9/45.9/49.7/86.5 | 87.2/87.0/81.8 ; 96.8/34.7/37.8/81.4 | 57.2/53.4/61.5 ; 75.7/2.8/6.5/39.0 |
| DeSTSeg | 89.2/95.5/91.6 ; 93.1/54.3/50.9/64.8 | 88.9/89.0/85.2 ; 96.1/39.6/43.4/67.4 | 82.3/79.2/73.2 ; 94.6/37.9/41.7/40.6 |
| UniAD | 96.5/98.8/96.2 ; 96.8/43.4/49.5/90.7 | 88.8/90.8/85.8 ; 98.3/33.7/39.0/85.5 | 83.0/80.9/74.3 ; 97.3/21.1/29.2/86.7 |
| ReContrast | 98.3/99.4/97.6 ; 97.1/60.2/61.5/93.2 | 95.5/96.4/92.0 ; 98.5/47.9/50.6/91.9 | 86.4/84.2/77.4 ; 97.8/31.6/38.2/91.8 |
| DiAD | 97.2/99.0/96.5 ; 96.8/52.6/55.5/90.7 | 86.8/88.3/85.1 ; 96.0/26.1/33.0/75.2 | 75.6/66.4/69.9 ; 88.0/2.9/7.1/58.1 |
| ViTAD | 98.3/99.4/97.3 ; 97.7/55.3/58.7/91.4 | 90.5/91.7/86.3 ; 98.2/36.6/41.1/85.1 | 82.7/80.2/73.7 ; 97.2/24.3/32.3/84.8 |
| MambaAD | 98.6/99.6/97.8 ; 97.7/56.3/59.2/93.1 | 94.3/94.5/89.4 ; 98.5/39.4/44.0/91.0 | 86.3/84.6/77.0 ; 98.5/33.0/38.7/90.5 |
| **Dinomaly** | 99.6/99.8/99.0 ; 98.4/69.3/69.2/94.8 | 98.7/98.9/96.2 ; 98.7/53.2/55.7/94.5 | 89.3/86.8/80.2 ; 98.8/42.8/47.1/93.9 |
| Dinomaly↑ | 99.7/99.8/99.2 ; 98.4/69.3/69.2/94.7 | 98.9/99.0/96.4 ; 98.8/53.8/55.8/94.5 | 89.5/86.9/80.4 ; 98.9/43.3/47.4/94.2 |

## Class-separated (Table 2), %, image AUROC / pixel AUROC / pixel AUPRO

| Method | MVTec-AD | VisA | Real-IAD |
|---|---|---|---|
| Dinomaly, multi-class (for reference) | 99.6/98.4/94.8 | 98.7/98.7/94.5 | 89.3/98.8/93.9 |
| Dinomaly | 99.7/99.9/95.0 | 98.9/98.9/95.1 | 92.0/99.1/95.1 |
| RD4AD | 98.5/97.8/93.9 | 96.0/90.1/70.9 | 87.1/n/a/93.8 |
| PatchCore | 99.1/98.1/93.5 | 94.7/98.5/91.8 | 89.4/n/a/91.5 |
| SimpleNet | 99.6/98.1/90.0 | 97.1/98.2/90.7 | 88.5/n/a/84.6 |

## Other data sets, multi-class (Table A13), Dinomaly

MPDD 97.2/98.4/96.0 ; 99.1/59.5/59.4/96.6. BTAD 95.4/98.4/95.6 ; 97.8/70.1/68.0/76.5. Uni-Medical 84.9/84.1/81.0 ; 96.8/51.7/52.1/85.5. Not best on every metric: e.g. BTAD AUPRO (RD4AD 79.9), Uni-Medical image F1-max and AUPRO (MambaAD 81.9, 88.2).

## Ablation of the four elements

NB = noisy bottleneck, LA = linear attention, LC = loose constraint (2 groups), LL = loose loss. Baseline: noiseless MLP, softmax attention, dense layer-to-layer targets, global cosine loss; "very similar to ViTAD and the ViT version of RD4AD" (§4.4). Image AUROC / pixel AP / AUPRO, MVTec-AD (Table 3) and VisA (Table A4):

| NB | LA | LC | LL | MVTec-AD | VisA |
|---|---|---|---|---|---|
| | | | | 98.41 / 62.96 / 92.95 | 95.81 / 47.88 / 93.43 |
| x | | | | 99.06 / 66.22 / 93.71 | 97.38 / 50.42 / 93.71 |
| | x | | | 98.54 / 62.94 / 93.09 | 95.74 / 47.89 / 93.34 |
| | | x | | 98.35 / 61.05 / 92.60 | 96.39 / 46.80 / 92.75 |
| | | | x | 99.03 / 64.10 / 93.34 | 96.93 / 49.52 / 94.11 |
| x | x | | | 99.27 / 67.36 / 94.16 | 97.52 / 51.49 / 93.75 |
| x | | x | | 99.50 / 68.16 / 94.23 | 98.06 / 51.43 / 93.94 |
| x | | x | x | 99.52 / 68.25 / 94.17 | 98.57 / 52.29 / 94.28 |
| x | x | x | | 99.57 / 67.93 / 94.50 | 98.22 / 53.11 / 94.24 |
| x | x | x | x | 99.60 / 69.29 / 94.79 | 98.73 / 53.23 / 94.50 |

Authors' reading: NB and LL help on their own; LA and LC help in the presence of NB; LC alone makes reconstruction too easy without noise.

## Further ablations, MVTec-AD (image AUROC / pixel AP / AUPRO)

- Dropout rate (Table A5): 0: 99.19/63.11/93.33; 0.1: 99.54/69.46/94.53; 0.2: 99.60/69.29/94.79; 0.3: 99.65/68.46/94.63; 0.4: 99.64/67.95/94.57; 0.5: 99.56/67.43/94.64.
- Constraint (Table A6): layer-to-layer dense 99.39/68.55/94.28; every 2nd 99.52/68.89/94.40; every 4th 99.54/66.69/94.07; layers to concatenated layers 99.48/62.29/93.16; 1 group 99.64/64.79/93.96; 2 groups 99.60/69.29/94.79.
- Spatial mixer (Table A7): convolution $3\times3$ 99.45/65.35/94.17; $7\times7$ 99.42/67.57/94.45; softmax attention 99.52/68.25/94.17; linear 99.60/69.29/94.79; linear with neighbour mask $n=3$ 99.60/69.65/94.70.
- Noise type (Table A8): patch masking at best 99.27 image AUROC ($p=0.1$); feature jitter at best 99.59/67.93/94.40 (scale 20).
- NB and LL on RD4AD (Table A9): 97.8/58.0/91.9 to 98.5/59.6/93.0 with both.
- Five seeds (Table A12): image AUROC 99.60±0.03, pixel AUROC 98.33±0.01, pixel AP 68.88±0.25, AUPRO 94.65±0.09. Headline numbers are seed 1.

## Encoder size, cost and speed (Table 4; Table A3)

Im/s on an NVIDIA RTX 3090 with batch size 16; precision and what the timing includes are not stated.

| Encoder | Params | MACs | Im/s | MVTec image AUROC / AUPRO | VisA | Real-IAD |
|---|---|---|---|---|---|---|
| ViT-Small | 37.4M | 26.3G | 153.6 | 99.26 / 94.36 | 97.94 / 93.71 | 89.10 / 94.08 |
| ViT-Base | 148.0M | 104.7G | 58.1 | 99.60 / 94.79 | 98.73 / 94.50 | 89.33 / 93.86 |
| ViT-Large | 275.3M (sic) | 413.5G (sic) | 24.2 | 99.77 / 95.09 | 98.85 / 94.76 | 90.07 / 94.37 |

The two ViT-Large values are swapped in the paper: counting layers gives 412.9M parameters and 275G MACs (derived; see the misprint list). The same count reproduces the other two rows (37.2M / 26.2G and 147.6M / 104.6G) when the parameters include the whole frozen encoder and the MACs only the encoder blocks up to the last one used.

No memory footprint or training time is given. For comparison the paper lists params / MACs of DiAD 1331M / 451.5G, ReContrast 154.2M / 67.4G, RD4AD 126.7M / 32.1G, ViTAD 39.0M / 9.7G (Table A11).

## Input size and pretraining

Table A2 (MVTec-AD, ViT-B; image AUROC / pixel AP / AUPRO): resize $512^2$ crop $448^2$ 99.67/69.24/94.76; $448^2$ no crop 99.59/68.09/95.60; default $448^2 \to 392^2$ 99.60/69.29/94.79; $392^2$ no crop 99.48/67.02/95.34; $320^2 \to 280^2$ 99.62/65.21/93.57; $280^2$ no crop 99.46/63.28/94.47. Without the crop AUPRO is higher at $448^2$, $392^2$ and $280^2$.

Table A1 (MVTec-AD, ViT-B foundations, image AUROC): feature map kept at $28^2$, DeiT 98.19, MAE 96.27, D-iGPT 98.75, MoCo v3 98.47, DINO 98.97, iBOT 99.22, DINOv2 99.55, DINOv2-R 99.60; at resize 256 crop 224: 97.65, 97.25, 99.21 (D-iGPT), 98.74, 99.20, 99.31, 99.26, 99.34, and BEiTv2 97.70. Figure 5 plots each backbone at one of these sizes and the authors relate the result to ImageNet linear-probing accuracy.

# Assumptions

1. The training images of all classes are normal (§1). Hard; noisy training sets are excluded from the study (App. G).
2. Anomalies are local deviations on otherwise normal objects ("sensory" AD) (App. A, G). Hard.
3. The frozen foundation features separate normal from anomalous regions (§3.1, §4.4). Soft.
4. The relevant content lies inside the centre crop (App. C). Hard for edge defects.
5. A decoder trained on normal features does not reconstruct unseen ones (epistemic assumption, §3.1, App. A). Soft; the four elements are there to keep it true.

# Failure regime

The paper shows no failure cases; Figs. A1-A3 show randomly chosen maps.

- Stated limitations (App. G): the compute cost of Vision Transformers; not suitable for semantic anomaly detection; zero-shot, few-shot and noisy-training settings are not covered.
- Anomalies at the image border can be lost by the centre crop (App. C).
- Lower values on Real-IAD than on the other two data sets; per class, image AUROC 72.3 (toy brick) and 73.1 (mint) (Table A18). Pixel AP is far below pixel AUROC, e.g. VisA macaroni2 99.7 / 24.7 (Table A17).
- The multi-class model loses little against class-separated models on MVTec-AD and VisA image AUROC (0.1, 0.2) and more on Real-IAD (2.7) (Table 2; differences derived).

# Numerical sensitivity

- Cosine distance ignores feature magnitude (Eq. 6).
- A complete stop-gradient on easy positions sometimes destabilised training; 0.1 is used (§3.4, footnote 2).
- AdamW was less stable than StableAdamW with AMSGrad "in training" (§4.1).
- Linear attention without the usual denominator (Eq. 3 as printed) would scale the output with $N$; whether the implementation normalises is not stated (derived).
- The image score averages the top 1 % of pixels; other pooling is not compared.

# Applicability

- Use when (the authors' case): many product classes served by one model, normal images only, a GPU available.
- Don't use when: semantic anomaly detection (App. G); tight compute budgets (App. G).
- Compared against: RD4AD, SimpleNet, DeSTSeg, UniAD, ReContrast, DiAD, ViTAD, MambaAD (multi-class); RD4AD, PatchCore, SimpleNet (class-separated).

# Stated relations

Slugs checked on disk. `reverse-distillation`, `uniad` and `simplenet` are planned pages (registered ids `deng2022-reverse-distillation`, `you2022-uniad`, `liu2023-simplenet`). ReContrast [14], ViTAD [65], MambaAD [17] have no registry entry found and are named in prose.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| dinov2 | "we adopt ViT-Base/14 pretrained by DINOv2-Register [7] as the encoder" (§3.1) | feeds_into (authored on dinov2) | high | Frozen encoder; the register variant. |
| deng2022-reverse-distillation | baseline "very similar to ViTAD [64] and the ViT version of RD4AD [10]" (§4.4); compared in Tables 1-2 | compared_with | medium | Encoder-decoder feature reconstruction in both. NB and LL are also applied to RD4AD (Table A9). |
| you2022-uniad | "UniAD [60] first introduced multi-class anomaly detection" (§2) | compared_with | medium | Same setting. Its feature jitter and neighbour mask are tried as ablations only. |
| patchcore | "Dinomaly is also compared with class-separated SoTAs" (§4.3) | compared_with | low | Class-separated setting, Table 2; not a reconstruction method. |
| liu2023-simplenet | Tables 1-2 | compared_with | low | Planned page. |
| jeong2023-winclip | cited as zero-shot UAD, "not included in this work" (App. G) | none | - | Different setting. |
| knowledge-distillation | feature reconstruction and distillation methods "are inspired by knowledge distillation [20]" (§3.4) | none | - | Prerequisite candidate, not a relation. |

ReContrast: the loose loss is "borrow[ed]" from it (§3.4); no edge until it is registered.

# Connections

- Builds on: oquab2023-dinov2 with registers [7], ViT [12], ReContrast's hard-mining global cosine loss [14], linear attention [26], dropout [21].
- Enables: not stated.
- Refutes / supersedes: none claimed formally. The authors contest the reports that anomaly-detection networks do not follow a scaling law (§4.4, citing RD4AD and ViTAD).

# Suspected misprints and inconsistencies

1. §4.2, Real-IAD margins "3.0/2.2/3.2" (image) and ".../3.4" (AUPRO) are differences to MambaAD, not to the best previous value per metric. Against Table 1's best, the image AUROC, F1-max and AUPRO margins are 2.9, 2.8 and 2.1 (derived).
2. Table A19 lists the row "phone battery" twice (31 rows for 30 classes).
3. Table A16, RD4AD macaroni1: image AP 1.5 with AUROC 75.9 is not plausible with twice as many anomalous as normal images over the test set. The class mean is 87.4 against the printed 92.4; a value of about 61.5 would close the gap (derived).
4. Table A15: the printed means for RD4AD (pixel AP, F1-max) and UniAD (AUROC, AP, F1-max) do not equal the mean of the class rows; e.g. UniAD pixel AUROC 92.4 computed, 96.8 printed (derived). Table A17: DeSTSeg pixel F1-max 40.9 computed, 43.4 printed. The Dinomaly means agree. These class values are taken from other papers.
5. Table 5, Dinomaly at $280^2$: image F1-max 99.3; the row's other values match the $320^2 \to 280^2$ run of Table A2, whose F1-max is 99.07 (99.27 belongs to the uncropped $280^2$ run). RD4AD at $256^2$: image F1-max 96.1 here, 95.2 in Table 1.
6. Eq. 5 writes $\mathcal D_{cos}(f_D, f_E)$ without the position index that the text uses.
7. Table 2: Dinomaly class-separated MVTec pixel AUROC 99.9 stands far from the 98.4 of the multi-class run and from the other methods, while AUPRO differs by only 0.2. There are no per-class values to check it. Versions 1 and 2 of the preprint print pixel AP instead of pixel AUROC in this table, with the same image AUROC and AUPRO: 68.9 class-separated against 69.3 multi-class. An AUROC gain of 1.5 points together with a lower AP is not plausible (derived). Do not quote 99.9.
8. Table 2: RD4AD class-separated on VisA (pixel AUROC 90.1, AUPRO 70.9) is much lower than RD4AD multi-class in Table 1 (98.1, 91.8). The two come from different sources; not explained.
9. MACs of Dinomaly-Small at $392^2$: 26.3G (Table 4) and 26.2G (Table A11).
10. Table 4, ViT-Large: parameters and MACs are swapped (275.3M / 413.5G printed; about 413M / 275G by counting layers, derived).
11. UniAD on VisA: Table 1 gives 88.8/90.8/85.8 ; 98.3/33.7/39.0/85.5, the Mean rows of Tables A16 and A17 give 85.5/85.5/84.4 ; 95.9/21.0/27.0/75.6. The class rows agree with the appendix means. The tables name different sources (ADer, MambaAD).

# Not stated

- Training batch size; augmentation; input normalisation.
- Layer indices for ViT-Base and ViT-Small; feature dimension; class and register token handling.
- Bottleneck hidden width; decoder MLP ratio, initialisation; whether the layer sums are divided by the layer count.
- The normalisation and $\phi$ actually used in linear attention.
- Flattening scope of Eq. 4 and the scope of the $k\%$ threshold.
- Map interpolation; ground-truth preprocessing; AUPRO limit; whether F1 thresholds are per class.
- What the parameter and MAC counts include (derived above); memory; training time; timing precision.
- Code licence.

# Repository facts

Not statements of the paper. Read in https://github.com/guojiajeremy/Dinomaly at commit 1f252be03a918789b19848f0ca37166e7c28dada (Apache-2.0).

- ViT-Base and ViT-Small: `target_layers = [2, ..., 9]`; ViT-Large: `[4, 6, ..., 18]` (blocks counted from 0). Groups `[[0, 1, 2, 3], [4, 5, 6, 7]]` for encoder and decoder, with the decoder list reversed first: encoder blocks 2-5 are matched with the last four decoder blocks, 6-9 with the first four.
- Features are averaged, not added, for the bottleneck input and the groups. Class and register tokens pass through bottleneck and decoder and are dropped before the loss and the map.
- Bottleneck hidden width and decoder MLP ratio: 4. Linear attention uses $\mathrm{elu}(x)+1$ **and divides by** $\phi(\mathbf Q)\sum\phi(\mathbf K)$.
- Loss: one flattened cosine per image, averaged over the batch; the threshold is taken over all positions of the batch, separately for each group. The loss value does not change, only the gradient (times 0.1).
- Batch size 16; ImageNet mean and standard deviation; gradient norm clipped at 0.1, which the paper does not mention.
- **The anomaly map is smoothed** with a $5\times5$ Gaussian kernel, $\sigma = 4$, at $256\times256$, before the pixel metrics and the top-1 % image score. Bilinear upsampling.
- AUPRO is integrated up to a false-positive rate of 0.3. The ground truth is resized and centre-cropped like the image, so defects outside the crop are not counted.
- Differences from App. B: the class-separated scripts raise $k$ over 1,000 iterations (paper: 500).

# Atlas update plan

## NEW: dinomaly
Type: model
Category: anomaly detection (family per `content/families.yaml`, added in the same change)
Primary source: this paper
- Motivation: one model for all classes; decoders over-generalise and reconstruct anomalies.
- Architecture: frozen DINOv2-R ViT-B/14, 8 middle layers; noisy bottleneck; 8-block linear-attention decoder; 2 layer groups.
- Training objective: Eqs. 4-6, gradient scale 0.1, $k$ 0 to 90 %; optimiser table; batch size not given.
- Inference: cosine map, no smoothing stated in the paper (the repository smooths), top-1 % image score, 256 evaluation size, centre crop.
- Assessment: Tables 1-2 with the setting labelled; Table 3 and A4; Table 4 speed; App. G limitations; AUPRO limit not stated; compared numbers mostly taken from ADer.
- Implementations: the repository named in the Abstract (licence to be checked).
- Prerequisite candidates: vit, transformer, attention-mechanism, knowledge-distillation, visual-anomaly-detection.
- References: this paper; oquab2023-dinov2; deng2022-reverse-distillation; you2022-uniad.

## UPDATE: visual-anomaly-detection
Section: settings / families / decision table
- Multi-class setting (one model for all classes) beside class-separated; Dinomaly as the reconstruction-based example with Table 1 and Table 2 numbers, kept in separate columns by setting.
- Note the seven-metric protocol and that pixel AUROC near 98 coexists with pixel AP of 43 to 69 (Table 1).

## UPDATE: dinov2
Section: relations
- Candidate `feeds_into` dinomaly (high), after confirmation.

## UPDATE: patchcore
Section: relations
- Candidate `compared_with` dinomaly (low), after confirmation; likely left to the survey page.

# Provenance

- Abstract, §1, Fig. 1: pp. 1-2. Related work §2: pp. 2-3.
- Framework §3.1, Fig. 2: p. 3. Noisy bottleneck §3.2: pp. 3-4. Linear attention §3.3, Eqs. 1-3, Fig. 3: pp. 4-5.
- Loose constraint and loss §3.4, Fig. 4, Eqs. 4-6, footnote 2: p. 5.
- Table 1: p. 6. §4.1: p. 6. Tables 2-3: p. 7. Tables 4-5, Fig. 5, §5: p. 8.
- App. A, B: p. 12. Tables A1-A2, App. C: p. 13. Tables A3-A4, input size: p. 14. Tables A5-A7: p. 15. Tables A8-A10: p. 16.
- Tables A11-A12, App. D: p. 17. Table A13, App. E-G: p. 18. Tables A14-A16: p. 19. Tables A17-A18: p. 20. Table A19: p. 21. Figs. A1-A3: pp. 22-24.
