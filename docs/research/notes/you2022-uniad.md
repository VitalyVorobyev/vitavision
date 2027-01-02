---
paper_id: you2022-uniad
title: "A Unified Model for Multi-class Anomaly Detection"
authors: ["Z. You", "L. Cui", "Y. Shen", "K. Yang", "X. Lu", "Y. Zheng", "X. Le"]
year: 2022
url: https://arxiv.org/pdf/2206.03687
created: 2027-01-02
relevant_atlas_pages: [visual-anomaly-detection, uninformed-students, transformer, attention-mechanism, resnet]
---

Cache edition note: the cached PDF is arXiv:2206.03687v3 (25 Oct 2022), 19 pages, with the NeurIPS 2022 footer. Pages 1-10 are the main paper, pp. 11-13 the references, pp. 13-19 the appendix (§§A-D, Tables A1-A7, Figs. A1-A3). Bracketed numbers such as [53] are the paper's reference numbers. The method is called UniAD.

# Setting

Anomaly detection and localisation from normal training images, with one model for many object classes (§1, Fig. 1).

- **Unified case** (introduced by the paper, §4.1): one model is trained on the normal samples of all categories and applied to all of them without fine-tuning. The class label is unavailable at both training and inference (§1, §5).
- **Separate case** (the earlier convention): one model per category (§4.1, Fig. 1c).
- Both cases train the reconstruction model from scratch; the backbone stays frozen (§3.3, §4.2).
- No anomalous image is used in the training loss. The paper plots test AUROC every 10 epochs and says of this: "the periodic evaluation is impractical since anomalies are not available during training" (§3.1). Which epoch gives the reported numbers, and whether any test metric informed the choice of epoch or hyper-parameters, is not stated. The ablations of Table 5 and Tables A1-A6 are all measured on the MVTec AD test data under the unified case (§4.6, §C); no validation split is described.
- No decision threshold is chosen; the metric is AUROC.

On CIFAR-10 the unified case is "many-versus-many": five classes are normal, the other five anomalous (§4.4, §A).

# Core idea

Features of a frozen ImageNet network are reconstructed by a small transformer; the distance between input and reconstruction is the anomaly score (§3). A reconstruction network can instead learn to copy its input, anomalies included. UniAD counters that with three changes: a learnable query embedding in every decoder layer, attention masks that stop a token from seeing itself and its 2D neighbours, and Gaussian noise added to the input tokens (§3.2).

# Claimed contributions

From the Abstract and §1-2 (the authors' claims; the paper has no bulleted list).

- C1: revisiting fully connected, convolutional and attention layers, they "confirm the important role of query embedding (i.e., within attention layer) in preventing the network from learning the shortcut", and propose the layer-wise query decoder (Abstract, §3.1).
- C2: a neighbour masked attention module against information leak from input to output (Abstract, §3.2).
- C3: feature jittering, "inspired by Bengio et al. [3]" (§1).
- C4: the unified task setting itself: "In this paper, we introduce the unified case" (§4.1).
- C5: on MVTec AD unified, image AUROC from 88.1 to 96.5 and pixel AUROC from 89.5 to 96.8 against the second-best method for each metric (Abstract; the two are different methods, DRAEM and PaDiM).

# The identical shortcut (§1, §3.1)

Definition as the paper gives it: reconstruction networks "fall into an 'identical shortcut', where both normal and anomalous samples can be well recovered, and hence fail to spot outliers" (Abstract); also described as returning "a direct copy of the input disregarding its content" (§1). The text uses "identity shortcut" and "identical shortcut".

**Evidence offered** (Fig. 2a): an MLP, a CNN and a transformer with query embedding are trained to reconstruct the features. Training loss keeps falling while test AUROC rises and then falls. Read from the plots (approximate): MLP image AUROC peaks near 0.82 and ends near 0.73; CNN peaks near 0.91 and ends near 0.79; the transformer peaks near 0.91 and ends near 0.85; UniAD rises and stays near 0.97. The transformer drops least.

**Analysis**, which the authors call rough, with a one-layer reconstruction net trained on normal features $x^+\in\mathbb R^{K\times C}$ ($K$ tokens, $C$ channels) with MSE and applied to anomalous features $x^-$:

- Fully connected layer, $w\in\mathbb R^{C\times C}$, $b\in\mathbb R^C$:
$$y = x^+w+b \qquad \text{(Eq. 1)}$$
  The loss may drive $w\to I$, $b\to 0$, which also reconstructs $x^-$.
- Convolution: a $1\times1$ kernel equals the fully connected layer; an $n\times n$ kernel ($n>1$) can do whatever $1\times1$ can (§3.1).
- Attention with a learnable query embedding $q\in\mathbb R^{K\times C}$:
$$y = \mathrm{softmax}\big(q\,(x^+)^T/\sqrt C\big)\,x^+ \qquad \text{(Eq. 2)}$$
  For $y\to x^+$ the attention map must approach $I$, so $q$ must be closely related to $x^+$; a $q$ fitted to normal samples cannot reconstruct $x^-$ well.

Derived: this is a heuristic argument about one layer; it does not prove that a trained attention network cannot copy anomalous input, and the paper itself reports that the transformer still suffers from the shortcut (§3.1).

**Relation to the unified case** (§3.1, Fig. 4): the same MLP trained per category keeps improving as its loss falls; trained on all categories it reaches a lower reconstruction error and much worse AUROC. The authors conclude that the unified case "is more challenging and hence magnifies the 'identical shortcut' problem".

# Architecture (§3.2-3.3, §B)

## Features

- EfficientNet-b4, pretrained on ImageNet, fixed (§3.3).
- Features "from stage-1 to stage-4", a stage being the blocks with equal feature-map size; resized to one size and concatenated: $f_{org}\in\mathbb R^{C_{org}\times H\times W}$ (§3.3).
- MVTec AD: image $224\times224$, feature maps resized to $14\times14$, $C_{org}=272$ (§4.2). CIFAR-10: $224\times224$, $14\times14$, stages 1-5, $C_{org}=720$ (§B.4).
- The resize method is not stated.

## Tokens and projections

$f_{org}$ gives $H\times W$ tokens (derived: 196). A linear projection reduces $C_{org}$ to $C=256$; after encoder and decoder a second linear projection restores $C_{org}$, giving $f_{rec}$ (§3.3, §4.2). Learnable position embeddings are added in the attention modules (§3.3).

## Neighbor masked encoder

4 layers (§4.2), each a masked self-attention and a feed-forward network, as in the vanilla transformer (§3.2). Feed-forward network (Table A1): $256\to1024$, ReLU, $1024\to256$.

## Layer-wise query decoder

4 layers. Every layer has its own use of a learnable query embedding; the vanilla transformer feeds one to the first layer only (§3.1, §3.2). In each layer (§3.2, Fig. 3, Fig. A1(a)):

1. First masked attention: query = the learnable query embedding; key and value = encoder output.
2. Second masked attention: query = result of step 1; key and value = output of the previous decoder layer. For the first layer the paper calls this "self-integration" without writing out its keys and values.
3. Two-layer feed-forward network.

Residual connections are used; in Fig. 3 each addition is followed by layer normalisation. The final output of the decoder is the reconstruction. Fig. 3 draws the jitter being added to the feature tokens by the same "add followed by layer norm" symbol.

## Neighbor masked attention (NMA)

- A query does not attend to itself or to its neighbours, the neighbourhood being defined on the 2D grid (§3.2, Fig. 5). Reason given: in full attention a token sees itself and can copy; CNN features of neighbouring tokens are similar.
- Neighbourhood size $7\times7$ (§4.2, §B.4). It is applied in the encoder and in both decoder attentions (Table 5d, default "All").
- Fig. 5 illustrates a $3\times3$ neighbourhood on a $4\times4$ grid.
- Derived: on a $14\times14$ grid, $7\times7$ hides 49 of 196 keys for an interior query and 16 for a corner query.
- How the window is cut at the border and whether the mask is applied as minus infinity before the softmax are not stated.
- Derived (checked numerically on a small example): the mask removes the direct path from a token to its own output in one attention. It is not a strict blind spot for the whole network: through the residual connection of an encoder layer, or by way of a token outside the window, the output at a position still depends on the input at that position.

## Feature jittering (FJ)

Inspired by denoising auto-encoders [3, 44] (§3.2). For a token $f_{tok}\in\mathbb R^C$:

$$
D\sim N\Big(\mu=0,\ \sigma^2=\Big(\alpha\,\frac{\lVert f_{tok}\rVert_2}{C}\Big)^2\Big) \qquad \text{(Eq. 3)}
$$

$\alpha$ is the jittering scale; the disturbance is added to $f_{tok}$ with a fixed probability $p$. Defaults: $\alpha=20$, $p=1$ (§4.2).

Derived: $\sigma=\alpha\lVert f_{tok}\rVert_2/C$, and each component of $D$ is taken as independent with that $\sigma$ (the paper does not say so). Hence $\sigma=(\alpha/\sqrt C)\cdot\mathrm{rms}(f_{tok})$, and the value of $\alpha$ is tied to the token width: $1.25\,\mathrm{rms}(f_{tok})$ at 256 channels, $1.21\,\mathrm{rms}(f_{tok})$ at 272. The paper leaves the width open: Eq. 3 writes $f_{tok}\in\mathbb R^C$, and $C$ is the reduced dimension (256) in §3.3, but §3.3 calls the tokens "feature tokens" before the projection and Fig. 3 adds the perturbation to those. That jittering is switched off at test time is not stated. The official code settles both points (see Official code).

# Training objective and inference (§3.3)

$$
\mathcal L = \frac{1}{H\times W}\lVert f_{org}-f_{rec}\rVert_2^2 \qquad \text{(Eq. 4)}
$$

One loss term, weight 1. The target $f_{org}$ comes from the frozen backbone.

Anomaly map, the per-position L2 norm over channels:

$$
s=\lVert f_{org}-f_{rec}\rVert_2\in\mathbb R^{H\times W} \qquad \text{(Eq. 5)}
$$

upsampled to image size by bilinear interpolation. Image score: "the maximum value of the averagely pooled $s$". The pooling kernel and stride, and whether pooling acts on the $14\times14$ map or the upsampled one, are not stated. No Gaussian smoothing is mentioned.

# Training settings (§4.2, §B.4)

| Item | MVTec AD | CIFAR-10 |
|---|---|---|
| Image / feature size | 224 / 14×14 | 224 / 14×14 |
| Backbone stages, channels | 1-4, 272 | 1-5, 720 |
| Reduced channels | 256 | 256 |
| Encoder / decoder layers | 4 / 4 | 4 / 4 |
| Optimiser | AdamW, weight decay 1e-4 | same |
| Learning rate | 1e-4, ×0.1 after 800 epochs | same |
| Epochs | 1000 | 1000 |
| Batch size | 64 | 128 |
| Hardware | 8 × NVIDIA Tesla V100 16 GB | same |
| Neighbourhood, $\alpha$, $p$ | 7×7, 20, 1 | same |
| Seeds | 5 | 5 |

Not stated: whether the batch size is total or per GPU; attention heads; dropout; initialisation; data augmentation (none is mentioned for any class); input normalisation and cropping.

# Metrics and data

- AUROC, image level for detection and pixel level for localisation (§4.1, Tables 1-2). Reported per category and averaged over categories, also in the unified case (Tables 1-2). No AU-PRO, AP or F1.
- MVTec AD [4] (2019 paper), 15 classes (§4.1). CIFAR-10, 10 classes.
- The "±" of the UniAD columns goes with "5 random seeds" (§4.2); whether it is a standard deviation is not stated.
- Derived: because AUROC is computed within each category, the unified numbers do not test whether one threshold works across categories.

# Reported results

## Origin of the baseline numbers (§4.2-4.4)

- Separate case: taken from the baselines' own papers, except US, borrowed from the DRAEM paper [53]; FCDD from its paper.
- Unified case: US, PSVDD, PaDiM, CutPaste, MKD, DRAEM and FCDD were run by the authors with publicly available implementations. Their settings are not described.
- CIFAR-10: US, FCDD, FCDD+OE, PANDA, MKD run with publicly available implementations.
- Table 4 (InTra, VT-ADL, AnoViT): origin not stated.

## MVTec AD, mean AUROC (unified / separate), Tables 1-2

| Method | Detection | Localisation |
|---|---|---|
| US | 74.5 / 87.7 | 81.8 / 93.9 |
| PSVDD | 76.8 / 92.1 | 85.6 / 95.7 |
| PaDiM | 84.2 / 95.5 | 89.5 / 97.4 |
| CutPaste | 77.5 / 96.1 | - |
| FCDD | - | 63.3 / 92 |
| MKD | 81.9 / 87.8 | 84.9 / 90.7 |
| DRAEM | 88.1 / 98.0 | 87.2 / 97.3 |
| UniAD | 96.5 ± 0.08 / 96.6 | 96.8 ± 0.02 / 96.6 |

In the separate case DRAEM (98.0) is above UniAD (96.6) for detection, and PaDiM (97.4) and DRAEM (97.3) are above it for localisation. The authors' "superiority" claim is about the unified case.

## UniAD per class (unified / separate)

| Class | Detection | Localisation |
|---|---|---|
| Bottle | 99.7 / 100 | 98.1 / 98.1 |
| Cable | 95.2 / 97.6 | 97.3 / 96.8 |
| Capsule | 86.9 / 85.3 | 98.5 / 97.9 |
| Hazelnut | 99.8 / 99.9 | 98.1 / 98.8 |
| Metal nut | 99.2 / 99.0 | 94.8 / 95.7 |
| Pill | 93.7 / 88.3 | 95.0 / 95.1 |
| Screw | 87.5 / 91.9 | 98.3 / 97.4 |
| Toothbrush | 94.2 / 95.0 | 98.4 / 97.8 |
| Transistor | 99.8 / 100 | 97.9 / 98.7 |
| Zipper | 95.8 / 96.7 | 96.8 / 96.0 |
| Carpet | 99.8 / 99.9 | 98.5 / 98.0 |
| Grid | 98.2 / 98.5 | 96.5 / 94.6 |
| Leather | 100 / 100 | 98.8 / 98.3 |
| Tile | 99.3 / 99.0 | 91.8 / 91.8 |
| Wood | 98.6 / 97.9 | 93.2 / 93.4 |

## CIFAR-10, unified many-versus-many, detection AUROC (Table 3)

Class indices come from sorting the class names (§4.4).

| Normal classes | US | FCDD | FCDD+OE | PANDA | MKD | UniAD |
|---|---|---|---|---|---|---|
| {01234} | 51.3 | 55.0 | 71.8 | 66.6 | 64.2 | 84.4 ± 0.02 |
| {56789} | 51.3 | 50.3 | 73.7 | 73.2 | 69.3 | 80.9 ± 0.02 |
| {02468} | 63.9 | 59.2 | 85.3 | 77.1 | 76.4 | 93.0 ± 0.03 |
| {13579} | 56.8 | 58.5 | 85.0 | 72.9 | 78.7 | 90.6 ± 0.09 |
| mean | 55.9 | 55.8 | 78.9 | 72.4 | 72.1 | 87.2 ± 0.03 |

FCDD+OE additionally uses 10,000 images sampled from CIFAR-100 as outlier exposure; UniAD does not (§4.4).

## Transformer-based methods, MVTec AD (unified / separate), Table 4

InTra 65.3 / 95.0 detection, 70.6 / 96.6 localisation; VT-ADL 55.4 / 78.7, 64.4 / 82.0; AnoViT 69.6 / 78, 68.4 / 83; vanilla transformer with one query (the authors' baseline) 87.6 / 94.7, 92.8 / 95.8; UniAD 96.5 / 96.6, 96.8 / 96.6.

## Ablations (MVTec AD, unified, detection / localisation)

Query, NMA and FJ (Table A2; Table 5a is a subset):

| Query | NMA | FJ | Det. | Loc. |
|---|---|---|---|---|
| none | - | - | 69.5 | 79.4 |
| one | - | - | 87.6 | 92.8 |
| one | yes | - | 96.1 | 96.3 |
| one | - | yes | 95.0 | 95.8 |
| one | yes | yes | 96.2 | 96.6 |
| layer-wise | - | - | 95.0 | 96.5 |
| layer-wise | yes | - | 95.8 | 96.5 |
| layer-wise | - | yes | 94.9 | 96.2 |
| layer-wise | yes | yes | 96.5 | 96.8 |

- With one query, NMA alone (96.1 / 96.3) comes within 0.4 / 0.5 of the full model. The authors note that with layer-wise queries FJ alone is slightly worse than neither, and helps only together with NMA (§C.1).
- Layer counts (Table 5b; vanilla against UniAD): (4 enc, 0 dec) 69.8/79.2 against 94.9/96.0; (0, 4) 80.5/88.3 against 96.1/96.3; (2, 2) 84.7/90.6 against 95.1/96.0; (4, 4) 87.6/92.8 against 96.5/96.8; (6, 6) 86.1/91.9 against 96.5/96.7. Derived: at (4, 0) there is no decoder and hence no query embedding, and UniAD still reaches 94.9/96.0.
- Neighbourhood (5c): 1×1 94.6/96.3; 5×5 96.4/96.8; 7×7 96.5/96.8; 9×9 96.3/96.7.
- Where NMA is used (5d): encoder only 95.8/96.3; encoder + first decoder attention 96.4/96.8; encoder + second 96.5/96.7; all 96.5/96.8.
- $\alpha$ (5e): 5 → 96.1/96.7; 10 → 96.4/96.7; 20 → 96.5/96.8; 30 → 95.7/96.6.
- $p$ (5f): 0.25 → 95.6/96.5; 0.5 → 95.8/96.7; 0.75 → 96.3/96.7; 1 → 96.5/96.8.
- Decoder wiring (Fig. A1, Table A3; q = query embedding, e = encoder output, prev = previous layer; without NMA and FJ): (a) q→e, then →prev: 95.0/96.5, the chosen design (96.5/96.8 with NMA and FJ); (b) q→prev, then →e: 94.4/96.3; (c) 78.4/87.0; (d) 77.9/87.0; (e) 78.2/89.9; (f) 89.8/94.0. The authors conclude that the previous layer's output should be key and value (§C.2).
- Loss (Table A4): MSE 96.5/96.8; normalised MSE 96.4/96.9; cosine distance 96.6/96.8. MSE chosen as the most common.
- Backbone trained instead of frozen (Table A5): 65.9/65.5 against 96.5/96.8. The authors speculate that a trained backbone extracts indiscriminative, easily reconstructed features (§C.4).
- Backbone (Table A6): ResNet-18 92.4/95.8, ResNet-34 93.0/96.2, ResNet-50 92.4/96.0, ResNet-101 92.2/95.9, EfficientNet-b0 96.1/96.4, b2 96.2/97.0, b4 96.5/96.8, b6 96.0/96.7.

## Complexity (Table A7, §D.1), 224×224 input

| | US | PSVDD | PaDiM | CutPaste | FCDD | MKD | DRAEM | UniAD |
|---|---|---|---|---|---|---|---|---|
| FLOPs (G) | 60.32 | 149.74 | 23.25 | 3.65 | 13.16 | 32.11 | 245.15 | 6.46 |
| Learnable params (M) | 9.55 | 0.41 | 950.36 | 13.61 | 4.51 | 0.34 | 69.05 | 7.48 |

No running time, frame rate or memory figure is given. What "learnable params" counts for PaDiM is not explained.

# Assumptions

1. Training images of every category are normal (§1). Hard.
2. The categories at test time are among the training categories; no unseen class is evaluated (§4). Hard for the reported numbers.
3. The frozen ImageNet features separate normal from anomalous content (§3.3; Tables A5-A6). Hard.
4. Anomalous regions are not larger than what the context outside the masked neighbourhood can replace (derived from §3.2; not discussed).

# Failure regime

- The paper has no failure-case section.
- Lowest unified detection AUROC: capsule 86.9, screw 87.5 (Table 1). Lowest unified localisation: tile 91.8, wood 93.2 (Table 2). On screw, DRAEM is higher in the unified case (92.0 against 87.5).
- Training the backbone destroys performance (Table A5).
- Stated open points (§5): category labels are not used, and how to add them "should be further studied"; surveillance use may infringe privacy.

# Numerical sensitivity

- The score is an unnormalised L2 distance in backbone-feature units; it depends on the backbone and on which stages are concatenated (derived).
- $\sigma$ of the jitter scales with $\lVert f_{tok}\rVert_2/C$, so $\alpha=20$ is a different relative noise at another token width (derived).
- The $7\times7$ neighbourhood is in tokens on a $14\times14$ grid; another input or feature size changes the masked fraction (derived).

# Applicability

- Use when (the authors' case): several product classes, or one product with diverse normal appearance, are to share one model without class labels (§1, §5).
- Don't use when (derived): a single well-defined class, where Tables 1-2 show separate-case methods above UniAD.
- Compared against: US, PSVDD, PaDiM, CutPaste, FCDD, MKD, DRAEM (MVTec AD); US, FCDD, FCDD+OE, PANDA, MKD (CIFAR-10); InTra, VT-ADL, AnoViT.

# Stated relations

Targets are existing Atlas slugs or ids registered in `docs/papers/index.yaml`. PSVDD, MKD, FCDD, InTra, VT-ADL, AnoViT, ADTR [50], Shi et al. [40] and EfficientNet [41] are named in prose. The reconstruction paradigm "follows" [40, 50] (§3.1).

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| zavrtanik2021-draem (planned page `draem`) | "DRAEM [53] ceases to be effective under the unified case" (§2) | compared_with | medium | Page not on disk yet. DRAEM is older and above UniAD in the separate case. |
| defard2021-padim (planned page `padim`) | "these methods need to memorize and model all normal features, thus are computationally expensive" (§2) | compared_with | low | Page not on disk yet. Strongest unified localisation baseline. |
| li2021-cutpaste (planned page `cutpaste`) | CutPaste, "a pseudo-anomaly approach", drops 18.6 points in the unified case (§4.2) | none | - | Baseline row and one sentence only. |
| uninformed-students | "US, an important distillation-based baseline, decreases by 12.1%" (§4.3) | none | - | Baseline row and one sentence only; US run by the authors with a public implementation in the unified case. |
| deng2022-reverse-distillation (planned page `reverse-distillation`) | listed as a recent distillation direction (§2) | none | - | Not run. |
| transformer, attention-mechanism | "we base on the transformer and further design three improvements" (§2) | none | - | Prerequisites rather than relations. |
| resnet | ResNet backbones in Table A6; the CNN baseline is based on ResNet-34 (§B.1) | none | - | Not a component of UniAD. |

# Connections

- Builds on: feature reconstruction [40, 50], the transformer (`vaswani2017-attention`), denoising auto-encoders [3, 44], EfficientNet features.
- Enables: not stated.
- Refutes / supersedes: none claimed formally.

# Suspected misprints and inconsistencies

1. Eq. A3: $\mathcal L=\frac{1}{H\times W}\sum\cos(f_{org},f_{rec})$ is called a cosine distance to be minimised; as printed, minimising it drives the vectors apart. A distance would be $1-\cos$.
2. Fig. 2a against Table 5a: the transformer with query embedding peaks near 0.915 image and 0.94 pixel AUROC and ends near 0.85 and 0.91 (read from the plot), while the "1 query" transformer is 87.6 / 92.8 in the tables, which is neither. Whether the tables use another epoch or run is not stated.
3. Fig. 5 draws a $3\times3$ neighbourhood; the default is $7\times7$ (an illustration, not an error, but not the setting).
4. Table 2, FCDD separate: the mean is 92 while the printed integers average 91.6 (derived), presumably a rounded figure from the FCDD paper; the 28.7-point drop in §4.3 uses 92.

# Not stated

Number of attention heads; dropout; initialisation; shape and sharing of the query embeddings beyond $q\in\mathbb R^{K\times C}$ in the one-layer analysis; keys and values of the first decoder layer's second attention; mask border handling; feature resize method; token used in Eq. 3 (before or after projection); jitter at test time; average-pooling kernel; augmentation; normalisation and cropping; epoch used for the reported numbers; how hyper-parameters were chosen; per-GPU or total batch; running time, memory, training time; settings of the re-run baselines; meaning of "±". The official code settles some of these, see below.

The code is at https://github.com/zhiyuanyou/UniAD (Abstract).

# Official code

Facts of the repository at commit `a5b9d9d20c2aae680fa00fe5088616b611e05f3c` (2022-11-22, Apache-2.0), not statements of the paper.

- Jitter: added to the 272-channel tokens before the input projection, with $\sigma=\alpha\lVert f\rVert_2/272$, in training only; $p$ is drawn once per batch (`models/reconstructions/uniad.py`).
- Mask: window cut at the border, hidden entries set to minus infinity before the softmax. Keys and queries carry learned position embeddings, values do not.
- First decoder layer: the "previous output" is the encoder output. Each decoder layer has its own query embedding with one vector per position.
- 8 attention heads, dropout 0.1, post-norm, gradient clipping 0.1, 8 images per process, ImageNet mean and standard deviation, no flips or rotations on MVTec AD (`experiments/MVTec-AD/config.yaml`). With the 8 GPUs of §4.2 that makes 64 images in total.
- Features are resized with bilinear interpolation (`models/necks/mfcn.py`).
- Image score on MVTec AD: average pooling $16\times16$, stride 1, on the upsampled map, then the maximum. The README says that the paper uses the mean of the map, not this maximum, for CIFAR-10; §3.3 does not say so.
- Checkpoints: every 10 epochs the model is evaluated on the test set, and the checkpoint with the highest test AUROC (pixel level on MVTec AD) is kept as the best, next to the last one (`tools/train_val.py`). Which of the two gives the numbers of the paper is not stated.
- The README lists 96.7 / 96.8 for the 8-GPU checkpoint and 97.6 / 97.0 for a run on one GTX 1080 Ti (MVTec AD unified), and a CIFAR-10 mean of 86.5, against 87.2 in Table 3.

# Atlas update plan

A model page is warranted (`uniad`, planned for this wave). The relations above are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: uniad
Type: model
Category: anomaly detection (the family in `content/families.yaml` that holds `patchcore`)
Primary source: this paper
- Motivation: one model per class scales poorly; a reconstruction model trained on many classes tends to copy its input (the identical shortcut). Keep the authors' hedging: the layer analysis is rough.
- Architecture: frozen EfficientNet-b4 stages 1-4, 14×14 tokens, 272→256, 4 + 4 layers; layer-wise query decoder wiring; neighbour masked attention 7×7; feature jittering Eq. 3 with α=20, p=1.
- Training objective: Eq. 4 and the settings table.
- Inference: Eqs. 5; image score as max of the average-pooled map, pool size not given.
- Assessment: unified and separate numbers side by side; ablations (NMA carries much of the gain; frozen backbone required); no timing.
- Implementations: repository named in the Abstract; licence and commit under Official code.
- Prerequisite candidates: visual-anomaly-detection, transformer, attention-mechanism.

## UPDATE: visual-anomaly-detection
Section: settings, reconstruction family, decision table
- Define unified (multi-class, one model, no class labels) against separate (one model per class) as this paper does.
- Identical shortcut as the failure mode of feature reconstruction.
- UniAD: 96.5 image / 96.8 pixel AUROC unified on MVTec AD, 96.6 / 96.6 separate, 224×224 (Tables 1-2).

# Provenance

- Setting, contributions: Abstract, §1, Fig. 1, pp. 1-2. Related work: §2, p. 3.
- Shortcut analysis, Eqs. 1-2: §3.1, pp. 3-5; Fig. 2, p. 4; Figs. 3-5, p. 5.
- Eq. 3, NMA, decoder: §3.2, pp. 5-6. Eqs. 4-5, implementation: §3.3, p. 6.
- Data, metrics: §4.1, pp. 6-7. Settings, Table 1: §4.2, p. 7. Table 2, §4.3: p. 8.
- CIFAR-10, Tables 3-4, §§4.4-4.5: pp. 8-9. Ablations, Table 5: §4.6, pp. 9-10. Discussion: §5, p. 10.
- Unified setting discussion: §A, p. 13. Baseline architectures: §B.1, pp. 13-14. Table A1, §§B.3-B.4: p. 14.
- Tables A2-A4, Fig. A1, §§C.1-C.3: pp. 15-16. Tables A5-A7, §§C.4, D: p. 17. Figs. A2-A3: pp. 18-19.
