---
paper_id: edstedt2024-roma
title: "RoMa: Robust Dense Feature Matching"
authors: ["J. Edstedt", "Q. Sun", "G. Bökman", "M. Wadenbäck", "M. Felsberg"]
year: 2024
url: https://arxiv.org/pdf/2305.15404
created: 2027-01-01
relevant_atlas_pages: [feature-matching, loftr, lightglue, superglue, dinov2, vgg, transformer, positional-encoding]
---

Cache edition note: the cached PDF is arXiv:2305.15404v2 [cs.CV], 11 Dec 2023, 14 pages: main text on pp. 1-8, references on pp. 9-11, supplementary material on PDF pp. 12-14 (paginated 1-3, sections A-F). The index entry names CVPR 2024; that version was not compared. Locators below are "§x, p. N" for the main text and "supp. §X, PDF p. N" for the supplement. Bracketed numbers such as [17] are the paper's own reference numbers.

# Setting

Dense feature matching of two images $I^{\mathcal A}$, $I^{\mathcal B}$: estimate a dense warp $W^{\mathcal A\to\mathcal B}$, mapping coordinates $x^{\mathcal A}$ in $I^{\mathcal A}$ to $x^{\mathcal B}$ in $I^{\mathcal B}$, and a matchability score $p(x^{\mathcal A})$ for each pixel (§3.1, p. 3). Probabilistically, $p(W^{\mathcal A\to\mathcal B}) = p(x^{\mathcal B}\mid x^{\mathcal A})$ is the conditional matching distribution and $p(x^{\mathcal B}\mid x^{\mathcal A})\,p(x^{\mathcal A})$ the joint distribution (§3.1). The marginal is written $p^{\mathcal A\to\mathcal B}$ in DKM; this paper drops the $\mathcal B$ (footnote 1, p. 3). The text also calls the score the "certainty" or "confidence" (§3.1, p. 4; Fig. 1). The model's distribution is $p_\theta$, its deterministic warp $\hat W^{\mathcal A\to\mathcal B}$. The authors describe the warp view as natural at high resolution and the probabilistic view as more natural at coarse scales, because of multimodality (§3.1).

Training needs supervised correspondences: warps derived from dense depth maps (§4.2, p. 7).

# Core idea

A one-shot coarse global matching stage followed by convolutional warp refinement, with DKM [17] as the baseline (§3.1). RoMa takes coarse features from a frozen DINOv2 and fine features from a separate VGG19 ConvNet (§3.2); a Transformer without position encodings decodes the coarse matches as probabilities over $64\times64$ anchors in the other image (§3.3); the coarse stage is trained by regression-by-classification and the refiners by a robust (generalised Charbonnier) regression loss (§3.4).

# Claimed contributions

From §1, p. 2, items (a)-(d).

- C1: "We integrate frozen features from the foundation model DINOv2 [37] for dense feature matching. We combine the coarse features from DINOv2 with specialized fine features from a ConvNet to produce a precisely localizable yet robust feature pyramid." (a, §3.2)
- C2: "We propose a Transformer-based match decoder, which predicts anchor probabilities instead of coordinates." (b, §3.3)
- C3: "We improve the loss formulation. In particular, we use a regression-by-classification loss for coarse global matches, while we use robust regression loss for the refinement stage, both of which we motivate from a theoretical analysis." (c, §3.4)
- C4: "We conduct an extensive ablation study over our contributions, and SotA experiments on a set of diverse and competitive benchmarks, and find that RoMa sets a new state-of-the-art. In particular, achieving a gain of 36% on the difficult WxBS benchmark." (d, §4)

# What is taken over from DKM and what changes

Taken over:

- The two-stage structure and notation: feature encoder, global matcher (match encoder then match decoder), refiners (§3.1, Eqs. 1-4).
- The Gaussian Process match encoder with exponential cosine kernel (§3.1, p. 4; supp. §B).
- The refiner architecture: "We use the same architecture as in the baseline", with gradients detached between refiners and bilinear upsampling of the warp (§3.1, p. 4); 5 refiners at five strides (supp. §B).
- The weighting $\lambda$ of the marginal term (§3.4) and a binary cross-entropy on the marginal, stated as consistent with previous works [17, 52] (§3.4).
- The training setup, learning rates, training split and joint training (§4.2).
- Balanced sampling of matches for estimation and for InLoc (§4.3, §4.4, supp. §F).

Changed (Fig. 2; §3; Table 2):

| Part | DKM baseline as described here | RoMa |
|---|---|---|
| Coarse features | one RN50 encoder shared with the fine features (§3.2; ablation Setup II) | frozen DINOv2 ViT-L/14 |
| Fine features | the same network | separate VGG19 |
| Match decoder | ConvNet regressing the warp | Transformer predicting anchor probabilities |
| Coarse loss | non-robust regression, "L2 regression" (§1; Fig. 2) | regression-by-classification |
| Refinement loss | non-robust regression, "Clipped L2 regression" (§1; Fig. 2) | robust regression |

# Pipeline

Feature pyramids (Eq. 1):

$$
\{\varphi^{\mathcal A}_{\rm coarse},\varphi^{\mathcal A}_{\rm fine}\} = F_\theta(I^{\mathcal A}),\qquad \{\varphi^{\mathcal B}_{\rm coarse},\varphi^{\mathcal B}_{\rm fine}\} = F_\theta(I^{\mathcal B}).
$$

Global matcher $G_\theta$, a match encoder $E_\theta$ and a match decoder $D_\theta$ (Eq. 2):

$$
\big(\hat W^{\mathcal A\to\mathcal B}_{\rm coarse},\,p^{\mathcal A}_{\theta,{\rm coarse}}\big) = G_\theta(\varphi^{\mathcal A}_{\rm coarse},\varphi^{\mathcal B}_{\rm coarse}),\qquad G_\theta = D_\theta\big(E_\theta(\varphi^{\mathcal A}_{\rm coarse},\varphi^{\mathcal B}_{\rm coarse})\big).
$$

Refiners $R_\theta$ (Eq. 3), decomposed recursively over stride $2^i$ (Eq. 4):

$$
\big(\hat W^{\mathcal A\to\mathcal B},\,p^{\mathcal A}_\theta\big) = R_\theta\big(\varphi^{\mathcal A}_{\rm fine},\varphi^{\mathcal B}_{\rm fine},\hat W^{\mathcal A\to\mathcal B}_{\rm coarse},p^{\mathcal A}_{\theta,{\rm coarse}}\big),
$$

$$
\big(\hat W^{\mathcal A\to\mathcal B}_i,\,p^{\mathcal A}_{i,\theta}\big) = R_{\theta,i}\big(\varphi^{\mathcal A}_i,\varphi^{\mathcal B}_i,\hat W^{\mathcal A\to\mathcal B}_{i+1},p^{\mathcal A}_{\theta,i+1}\big).
$$

In probabilistic notation, $p_\theta(x^{\mathcal A}_{\rm coarse},x^{\mathcal B}_{\rm coarse}) = G_\theta(\varphi^{\mathcal A}_{\rm coarse},\varphi^{\mathcal B}_{\rm coarse})$ (Eq. 5), and a refiner at scale $s = c\,2^i$ models $p_\theta(x^{\mathcal A}_i,x^{\mathcal B}_i\mid\hat W^{\mathcal A\to\mathcal B}_{i+1}) = R_{\theta,i}(\dots)$ (Eq. 6).

# Feature encoders (§3.2, pp. 4-5; supp. §B, PDF p. 12)

$F_\theta$ is decoupled into $\{F_{{\rm coarse},\theta},F_{{\rm fine},\theta}\}$ with $F_{{\rm coarse},\theta}$ = DINOv2 (Eq. 7), because DINOv2 has only stride-14 features.

**Coarse.** DINOv2 ViT-L/14: patch size 14, dimension 1024, patch tokens only (no `cls` token), linearly projected with batchnorm to 512 (supp. §B). Frozen throughout training (§3.2). Stated benefits: the main one is less overfitting to the training set and so more robustness; also cheaper computation and less memory (§3.2).

**Fine.** VGG19 (§3.2; Table 2). Features at strides $\{1,2,4,8\}$, taken from the layer before each $2\times2$ maxpool, with dimensions $\{64,128,256,512\}$, projected by a linear layer plus batchnorm to $\{9,64,256,512\}$ (supp. §B).

Derived: at the training resolutions $448\times448$ and $560\times560$, stride 14 gives $32\times32$ and $40\times40$ coarse grids (assuming the whole image is fed to DINOv2 at that size).

## Evidence for the choice

**Frozen-feature probe** (§3.2; Table 1, p. 4; supp. §A, PDF p. 12), MegaDepth. A single linear layer is trained on top of each frozen backbone, followed by a kernel nearest-neighbour matcher. Kernel: exponential cosine, inverse temperature 10. Same training split and learning rates as the main experiments; regression-by-classification loss (supp. §A). Metrics: average end-point error (EPE) at a standardised $448\times448$, and "Robustness %", the percentage of matches with error below 32 px. The authors call it robustness because such matches, while not necessarily accurate, are typically sufficient for the refinement to correct.

| Backbone | EPE (lower better) | Robustness % (higher better) |
|---|---|---|
| VGG19 | 87.6 | 43.2 |
| RN50 | 60.2 | 57.5 |
| DINOv2 | 27.1 | 85.6 |

The authors conclude that DINOv2 features are significantly more robust to viewpoint change than ResNet or VGG19, and note that VGG19 is worse than ResNet for coarse matching (§3.2). Fig. 5 (PDF p. 13) shows the warps qualitatively for one pair.

**Specialisation.** Not sharing weights between coarse and fine encoders, even with the same network, improves the ablation (Setup I to II); the authors attribute this to each extractor specialising in its task (§3.2, §4.1).

**Fine backbone.** Replacing RN50 fine features by VGG19 (Setup III) improves 100 − PCK further at 1 px and 3 px (16.0 to 14.5, 6.1 to 5.4) and leaves it unchanged at 5 px (4.5), although VGG19 is the worst coarse feature in Table 1; the authors read this as an inherent tension between fine localisability and coarse robustness (§3.2).

# Match encoder (§3.1; supp. §B)

A Gaussian Process [38] as in DKM. Exponential cosine kernel, inverse temperature 10. It predicts a posterior over embedded coordinates in the other image; embedding dimension 512 (supp. §B). The kernel formula, the coordinate embedding function and the GP noise term are not given.

# Transformer match decoder (§3.3, p. 5)

## Anchors

Regression by classification: the output space is discretised (Eq. 8),

$$
p_{{\rm coarse},\theta}(x^{\mathcal B}\mid x^{\mathcal A}) = \sum_{k=1}^{K}\pi_k(x^{\mathcal A})\,\mathcal B_{m_k},
$$

with $K$ the quantisation level, $\pi_k$ the probability of component $k$, $\mathcal B$ a 2-D base distribution and $m_k$ the anchor coordinates. In practice $K = 64\times64$ anchors, placed uniformly as a tight cover of the image grid, and $\mathcal B = \mathcal U$ (uniform), so that anchor bins neither overlap nor leave holes (§3.3; footnote 2). Derived: $K = 4096$.

## Architecture and why no position encoding

- 5 ViT blocks, 8 heads, hidden size 1024, MLP size 4096.
- Input: concatenation of the projected DINOv2 features (dimension 512) and the 512-dimensional GP output. Derived: 1024, the hidden size.
- Output: $B\times H\times W\times(K+1)$; $K$ values parameterise $p(x^{\mathcal B}\mid x^{\mathcal A})$ and the extra one is the matchability score $p^{\mathcal A}(x^{\mathcal A})$.
- When the decoder is used for regression (ablation), $K = 2$ and the decoding to a warp is the identity (footnote 3).
- No position encodings. The stated reasons: in early experiments ConvNet coarse decoders overfitted to the training resolution and tended to be over-reliant on locality, which is a strong cue for refinement but over-smooths the coarse warp. "By restricting the model to only propagate by feature similarity, we found that the model became significantly more robust." No experiment isolating position encodings is tabulated. Fig. 2 calls the decoder "coordinate agnostic".

## From coarse distribution to warp (Eq. 9)

Take $k^*(x) = {\rm argmax}_k\,\pi_k(x)$, then a local adjustment that "can be seen as a local softargmax":

$$
{\rm ToWarp}\big(p_{{\rm coarse},\theta}(x^{\mathcal B}_{\rm coarse}\mid x^{\mathcal A}_{\rm coarse})\big) = \frac{\sum_{i\in N_4(k^*(x^{\mathcal A}_{\rm coarse}))}\pi_i\,m_i}{\sum_{i\in N_4(k^*(x^{\mathcal A}_{\rm coarse}))}\pi_i} = \hat W^{\mathcal A\to\mathcal B}_{\rm coarse}.
$$

$N_4(k^*)$ is $k^*$ and its four closest anchors: left, right, top, bottom (§3.3). Derived: the set has five members for an interior anchor. Behaviour at the border of the anchor grid is not stated.

# Warp refiners (§3.1, p. 4; supp. §B, PDF p. 12)

- A sequence of ConvNets. Each predicts a residual offset for the warp and a logit offset for the certainty.
- Conditioned on the previous refiner: the previous warp is used to (a) stack feature maps from the two images and (b) build a local correlation volume around the previous target (§3.1).
- Gradients are detached between refiners; the warp is upsampled bilinearly to the next finer stride; repeated until full resolution (§3.1).
- Supplement: 5 refiners at strides $\{1,2,4,8,14\}$, each of 8 convolutional blocks; internal dimensions $\{24,144,569,1137,1377\}$; local correlation size $\{0,0,5,7,15\}$; inputs are the stacked feature maps, the local correlation and a linear encoding of the previous warp; output $B\times H_s\times W_s\times(2+1)$ (warp and certainty logit offset).
- Derived (reading "size" as window side length, and taking the stride-14 features as the 512-dimensional projected DINOv2 features, which the paper does not state): internal dimension $= 2d + w^2 + e$ with projected feature dimension $d = \{9,64,256,512,512\}$, window side $w = \{0,0,5,7,15\}$ and a remainder $e = \{6,16,32,64,128\}$, which would be the size of the warp encoding. The paper does not give $e$.

# Loss (§3.4, pp. 5-6)

## Theoretical model of matchability (Eq. 10)

$$
q(x^{\mathcal A},x^{\mathcal B};s) = \mathcal N(0,s^2\mathbf I) * p(x^{\mathcal A},x^{\mathcal B};0),
$$

with $p(x^{\mathcal A},x^{\mathcal B};0)$ the exact mapping at infinite resolution and $s$ the scale: a diffusion of the match localisation over scales. At motion boundaries (discontinuities of the matches) the diffusion makes the conditional distribution multimodal, which is the argument for a coarse matcher that can represent multimodal distributions (Fig. 3). Given an initial choice of $(x^{\mathcal A},x^{\mathcal B})$, as in refinement, the conditional is locally unimodal; if that choice is far outside the support of the distribution a non-robust loss is problematic, which is the argument for robust regression (§3.4). Supp. §E relates Eq. 10 to Gaussian scale-space (Eqs. 20-21): applying $g(x;s) = \frac{1}{2\pi s^2}\exp\!\big(-\frac{1}{2s^2}\lVert x\rVert^2\big)$ jointly on the matching distribution gives the diffusion.

The training objective is the Kullback-Leibler divergence between $q$ and the model distribution at each scale.

## Coarse loss (Eqs. 11-14)

With non-overlapping bins, dropping terms constant in $\theta$:

$$
D_{\rm KL}\big(q(x^{\mathcal B},x^{\mathcal A};s)\,\Vert\,p_{{\rm coarse},\theta}(x^{\mathcal B},x^{\mathcal A})\big) = \mathbb E_{x^{\mathcal A},x^{\mathcal B}\sim q}\big[-\log p_{{\rm coarse},\theta}(x^{\mathcal B}\mid x^{\mathcal A})\,p_{{\rm coarse},\theta}(x^{\mathcal A})\big],
$$

and, after adding the weight $\lambda$ of the marginal following DKM (Eq. 14, as printed),

$$
-\int_{x^{\mathcal A},x^{\mathcal B}}\log\pi_{k^\dagger}(x^{\mathcal A}) + \lambda\log p_{{\rm coarse},\theta}(x^{\mathcal A})\,dq,
$$

where $k^\dagger(x) = {\rm argmin}_k\lVert m_k - x\rVert$ is the index of the closest anchor to $x$. Derived: the argument of $k^\dagger$ in Eqs. 13-14 must be the ground-truth $x^{\mathcal B}$, and the minus sign applies to both terms.

In practice $q$ is replaced by a discrete set of known correspondences $\{x^{\mathcal A},x^{\mathcal B}\}$, and a binary cross-entropy is used on $p_{{\rm coarse},\theta}(x^{\mathcal A})$. The result is $\mathcal L_{\rm coarse}$. Neither the value of $\lambda$ nor a coarse-stage value of $s$ is given. Derived: with known correspondences and a closest-anchor target, no $s$ enters the coarse loss as described.

## Refinement loss (Eqs. 15-19)

The refiner output at scale $i$ is modelled as a generalised Charbonnier [3] distribution with $\alpha = 0.5$, whose mean $\mu_\theta$ the refiner estimates. It behaves locally like a normal distribution but has a flatter tail; as a loss its gradients behave like L2 locally and decay towards 0 (§3.4), globally as $\lvert x\rvert^{-1/2}$ (Fig. 4 caption). Ignoring terms without gradient, and up to scale (Eqs. 15-16):

$$
\log p_\theta(x^{\mathcal B}_i\mid x^{\mathcal A}_i,\hat W^{\mathcal A\to\mathcal B}_{i+1}) = -\big(\lVert\mu_\theta(x^{\mathcal A}_i,\hat W^{\mathcal A\to\mathcal B}_{i+1}) - x^{\mathcal B}_i\rVert^2 + s\big)^{1/4},
$$

with $s = 2^i c$ and $c = 0.03$. Derived: for the loss to have $s$ as a length, as in Eq. 10, $s$ must enter squared, $(\lVert\mu_\theta - x^{\mathcal B}_i\rVert^2 + s^2)^{1/4}$ (see misprints). Its derivative in the residual length $r$ is $\tfrac12 r\,(r^2+s^2)^{-3/4}$: linear for $r\ll s$, largest at $r=\sqrt2\,s$, and close to $\tfrac12 r^{-1/2}$ for $r\gg s$. The curve of Fig. 4 agrees with $4\,(x^2+1)^{1/4}$. Fine scales $i\in\{0,1,2,3\}$. The divergence as printed (Eqs. 17-18):

$$
D_{\rm KL}\big(q(x^{\mathcal B}_i,x^{\mathcal A}_i;s=2^ic)\,\Vert\,p_{i,\theta}(x^{\mathcal B}_i,x^{\mathcal A}_i\mid\hat W_{i+1})\big) = \mathbb E_{q}\big[-(\lVert\mu_\theta - x^{\mathcal B}_i\rVert^2+s)^{1/4}\big] + \mathbb E_{q}\big[-\log p_{i,\theta}(x^{\mathcal A}_i\mid\hat W_{i+1})\big].
$$

Derived: from Eqs. 15-16, $-\log p_\theta(x^{\mathcal B}\mid x^{\mathcal A})$ is $+(\lVert\mu_\theta - x^{\mathcal B}\rVert^2+s)^{1/4}$, so the sign of the first term of Eq. 18 is reversed (see misprints). The loss an implementation minimises is the positive power of the residual plus the certainty cross-entropy.

$q$ is again a discrete set of known correspondences, with binary cross-entropy on the marginal; the sum over all fine scales is $\mathcal L_{\rm fine}$.

## Total

$$
\mathcal L = \mathcal L_{\rm coarse} + \mathcal L_{\rm fine}\qquad\text{(Eq. 19).}
$$

No scaling between the two is tuned: the coarse and fine stages are decoupled because gradients are cut in the matching and the encoders are not shared (§3.4).

# Training (§4.2, p. 7)

- Setup as in DKM. "Canonical" learning rate, for batch size 8: $10^{-4}$ for the decoder, $5\cdot10^{-6}$ for the encoder(s).
- Data: the DKM training split, randomly sampled pairs from MegaDepth and ScanNet, excluding the test scenes. Supervision: warps derived from dense depth maps, from multi-view stereo of SfM reconstructions (MegaDepth) and from RGB-D (ScanNet).
- Models: following previous work, the model used for ScanNet-1500 is trained on the ScanNet training set; all other evaluations use a model trained only on MegaDepth.
- Coarse matching and refinement are trained jointly; since gradients are detached between them they could in principle be trained in two stages.
- Resolution: $448\times448$ for the ablation, $560\times560$ for the final method.

The batch size actually used, number of steps or epochs, optimiser, schedule, augmentation, training hardware and training time are not given.

# Matches for estimation (§4.3, p. 7-8; supp. §F, PDF pp. 12-13)

The method outputs a dense warp and certainty, while most robust relative pose estimators assume a sparse set of correspondences; using all of them is called prohibitively expensive (supp. §F). As in DKM, a balanced sampling is used: a kernel density estimate (KDE) of the match distribution $p_\theta(x^{\mathcal A},x^{\mathcal B})$ rebalances the samples by reweighting them with the reciprocal of the KDE. This increases the number of matches in less certain regions, which Edstedt et al. [17] showed to improve performance (supp. §F). 10,000 matches are sampled and used for estimation (§4.3). KDE kernel and bandwidth, the size of the initial sample and any certainty threshold are not given.

Estimators per benchmark: WxBS uses MAGSAC++ in OpenCV for all methods (§4.3); MegaDepth-1500 follows the protocol of [12, 44] with a "RANSAC threshold of 0.5" (no unit given); ScanNet-1500 follows SuperGlue's evaluation; InLoc uses the HLoc pipeline [40] with DKM's way of sampling correspondences (§4.4).

# Reported results

All benchmark numbers are the paper's tables. The paper does not state, for any of Tables 3-8, whether the numbers of other methods were re-run by the authors or copied from earlier publications, nor the test image size per benchmark. For WxBS it states that all methods use MAGSAC++ from OpenCV (§4.3). In the ablation, the DKM baseline was retrained by the authors (§4.1).

## Ablation (Table 2, p. 6; §4.1)

Validation set made by the authors: random pairs from MegaDepth scenes 0015 and 0022 with overlap > 0. Metric: 100 − PCK, the percentage of ground-truth correspondences whose end-point error is not under 1, 3 or 5 px; lower is better. Resolution $448\times448$ (§4.2). Each setup adds its change to the previous one.

| Setup | 1 px | 3 px | 5 px |
|---|---|---|---|
| I: DKM baseline, retrained | 17.0 | 7.3 | 5.8 |
| II: I, coarse RN50 and fine RN50, weights not shared | 16.0 | 6.1 | 4.5 |
| III: II, fine = VGG19 | 14.5 | 5.4 | 4.5 |
| IV: III, Transformer decoder (baseline regression) | 14.4 | 5.4 | 4.1 |
| V: IV, coarse = DINOv2 | 14.3 | 4.6 | 3.2 |
| VI: V, coarse loss = regression-by-classification | 13.6 | 4.1 | 2.8 |
| VII: VI, refinement loss = robust (RoMa) | 13.1 | 4.0 | 2.7 |
| VIII: VII with ConvNet match decoder | 14.0 | 4.9 | 3.5 |

Derived: III→IV (decoder with regression) changes the three values by 0.1, 0.0, 0.4; VII versus VIII (decoder in the final setup) by 0.9, 0.9, 0.8. Derived: scenes 0015 and 0022 are also the scenes of the MegaDepth-1500 test set (§4.3).

## IMC2022 (Table 3, p. 7)

Hidden test set of Google street-view images; task: fundamental matrix. Metric mAA@10, higher is better. The mAA compares the estimated F with the hidden ground truth in rotation (degrees) and translation (metres): a pose is accurate at a threshold pair if it meets both; ten uniformly spaced threshold pairs; averaged over thresholds and over images, balanced across scenes (supp. §D).

| Method | mAA@10 |
|---|---|
| SiLK | 68.6 |
| SuperPoint + SuperGlue | 72.4 |
| LoFTR | 78.3 |
| MatchFormer | 78.3 |
| QuadTree | 81.7 |
| ASpanFormer | 83.8 |
| DKM | 83.1 |
| RoMa | 88.0 |

The authors state a 26 % relative error reduction against the previous best (§4.3). Derived: $(100-88.0)$ against $(100-83.8)$.

## WxBS (Table 4, p. 7)

WxBS version 1.1 with updated ground truth and evaluation protocol. Metric at a 10 px threshold, higher is better: the table says mAA; the text says "mean average precision on ground truth correspondences consistent with the estimated fundamental matrix".

| Method | mAA@10px |
|---|---|
| DISK | 35.5 |
| DISK + LightGlue | 41.7 |
| SuperPoint + SuperGlue | 31.4 |
| LoFTR | 55.4 |
| DKM | 58.9 |
| RoMa | 80.1 |

The authors state an improvement of 36 % over the state of the art and attribute it to robustness (§4.3). Derived: $80.1/58.9 = 1.36$, a relative increase of the score.

## MegaDepth-1500 (Table 5, p. 7)

1500 pairs from scenes 0015 (St. Peter's Basilica) and 0022 (Brandenburger Tor) (§4.3). AUC of pose error; higher is better. Metric definition (supp. §D): the essential-matrix pose error per pair is the maximum of the rotational and translational angular errors; AUC@$\tau$ integrates recall over thresholds up to $\tau$ and divides by $\tau$, by the trapezoidal rule.

| Method | @5° | @10° | @20° |
|---|---|---|---|
| LightGlue | 51.0 | 68.1 | 80.7 |
| LoFTR | 52.8 | 69.2 | 81.2 |
| PDC-Net+ | 51.5 | 67.2 | 78.5 |
| ASpanFormer | 55.3 | 71.5 | 83.1 |
| ASTR | 58.4 | 73.1 | 83.8 |
| DKM | 60.4 | 74.9 | 85.1 |
| PMatch | 61.4 | 75.7 | 85.7 |
| CasMTR | 59.1 | 74.3 | 84.8 |
| RoMa | 62.6 | 76.7 | 86.3 |

## ScanNet-1500 (Table 6, p. 7)

Indoor sequences with low-texture regions and large perspective changes; SuperGlue's evaluation; model trained on ScanNet. Same AUC metric.

| Method | @5° | @10° | @20° |
|---|---|---|---|
| SuperGlue | 16.2 | 33.8 | 51.8 |
| LoFTR | 22.1 | 40.8 | 57.6 |
| PDC-Net+ | 20.3 | 39.4 | 57.1 |
| ASpanFormer | 25.6 | 46.0 | 63.3 |
| PATS | 26.0 | 46.9 | 64.3 |
| DKM | 29.4 | 50.7 | 68.3 |
| PMatch | 29.4 | 50.1 | 67.4 |
| CasMTR | 27.1 | 47.0 | 64.4 |
| RoMa | 31.8 | 53.4 | 70.9 |

The authors state the first AUC@20° above 70 (§4.3).

## MegaDepth-8-Scenes (Table 7, p. 8)

AUC, higher is better; benchmark of [17, 28]. The eight scenes are not listed.

| Method | @5° | @10° | @20° |
|---|---|---|---|
| PDC-Net+ | 51.8 | 66.6 | 77.2 |
| ASpanFormer | 57.2 | 72.1 | 82.9 |
| DKM | 60.5 | 74.5 | 84.2 |
| RoMa | 62.2 | 75.9 | 85.3 |

## InLoc (Table 8, p. 8)

Percentage of query images localised within (0.25 m, 2°) / (0.5 m, 5°) / (1.0 m, 10°); HLoc pipeline.

| Method | DUC1 | DUC2 |
|---|---|---|
| PATS | 55.6 / 71.2 / 81.0 | 58.8 / 80.9 / 85.5 |
| DKM | 51.5 / 75.3 / 86.9 | 63.4 / 82.4 / 87.8 |
| CasMTR | 53.5 / 76.8 / 85.4 | 51.9 / 70.2 / 83.2 |
| RoMa | 60.6 / 79.3 / 89.9 | 66.4 / 83.2 / 87.8 |

On DUC2 at (1.0 m, 10°) RoMa and DKM both have 87.8.

## Run time (§4.5, p. 8)

RoMa against DKM at $560\times560$, batch size 8, on an RTX6000 GPU: from 186.3 to 198.8 ms per pair, which the authors call a modest 7 % increase. Memory use, parameter count and numerical precision are not reported.

# Assumptions

1. The two images show the same 3-D scene in part; correspondences are pixel pairs of the same 3-D point (§1). Matchability per pixel expresses where this holds (§3.1).
2. Training has supervised dense correspondences from depth (MVS or RGB-D) (§4.2; §5 limitation a).
3. Coarse features are robust enough that coarse matches fall near enough to the truth for refinement to correct them; the probe's 32 px "robustness" threshold is motivated this way (§3.2).
4. The refinement conditional is locally unimodal (§3.4). The robust loss addresses initial estimates far outside the support.
5. Relative pose estimation downstream receives a sparse sample of the dense warp (supp. §F).

# Failure regime

Limits the authors name (§5, p. 8):

- (a) The approach relies on supervised correspondences, which limits the amount of usable data; the frozen foundation-model features are their remedy for this, improving generalisation.
- (b) Training on dense matching is an indirect way of optimising for the downstream tasks (two-view geometry, localisation, 3-D reconstruction); training on them directly could improve performance.

Other statements in the paper: DINOv2 lacks fine features needed for refinement (§1, §3.2); ConvNet coarse decoders overfit to the training resolution and over-smooth the coarse warp (§3.3).

The paper has no analysis of RoMa's own failure cases.

# Numerical sensitivity

- The refinement loss has $c = 0.03$, scaled by $2^i$ per scale. The coordinate units in which $c$ applies are not stated, so the constant cannot be transferred without knowing them.
- Kernel inverse temperature 10 in the GP and in the frozen-feature probe (supp. §A, §B).
- Numerical precision (FP32 or mixed) is not stated.

# Applicability

- Use when: dense correspondences with per-pixel certainty are wanted between two images under large changes of scale, illumination, viewpoint or texture (abstract; Fig. 1), followed by two-view geometry or localisation.
- Don't use when: not stated by the paper. Derived: 198.8 ms per pair at $560\times560$ and batch 8 on an RTX6000 (§4.5) bounds throughput on comparable hardware.
- Compared against: DKM, LoFTR, ASpanFormer, PDC-Net+, PMatch, CasMTR, PATS, ASTR, QuadTree, MatchFormer, SiLK, DISK, SuperPoint + SuperGlue, LightGlue (Tables 3-8).

# Stated relations

Proposals only; none is confirmed. Row direction in the notes column gives the authoring side.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| dinov2 | "we propose such a model, leveraging frozen pretrained features from the foundation model DINOv2" (abstract) | feeds_into | high | Author on `dinov2` with target `roma`. DINOv2 is a named component (the coarse encoder). |
| vgg | "We thus use VGG19 fine features in our full approach." (§3.2) | none proposed | low | Contribution (a) claims "specialized fine features from a ConvNet", not VGG; VGG19 is the backbone choice of ablation Setup III. The paper names VGG19 but its reference list has no VGG paper. |
| loftr | "the detector-free approach [7, 12, 44, 46] replaces the keypoint detection with dense matching on a coarse scale … The dense approach [17, 34, 36, 50, 51, 63] instead estimates a dense warp" (§2.1); Tables 3-6 | compared_with | medium | [44] is LoFTR. Coarse-scale matching with refinement against a dense warp. |
| lightglue | Table 4 (WxBS) and Table 5 (MegaDepth-1500) rows; "We consistently improve compared to prior work across the board" (§4.3) | none proposed | low | Detector-based sparse matcher; benchmark rows only, not discussed in the text, and no run time is compared. |
| superglue | Table 3, 4 and 6 rows (§4.3) | none proposed | low | Benchmark rows only. |
| DKM (not registered, no page) | "We use the recent SotA dense feature matching model DKM [17] as our baseline." (§3.1) | none (no page); DKM → RoMa would be `extended_by` | high | Predecessor: global matcher, refiners, training and sampling are taken over. |
| black-anandan-robust-flow | "Robust losses have, e.g., been used as regularizers for optical flow [5, 6]" (§2.3) | none (Rule B) | high | Background citation for robust losses. |
| barath-magsac | "All methods use MAGSAC++ [2] as implemented in OpenCV." (§4.3) | none (data-flow) | high | Estimator used in one benchmark. |

# Connections

- Builds on: DKM (Edstedt et al., CVPR 2023, not registered), `oquab2023-dinov2`, the generalised robust loss of Barron (CVPR 2019, not registered), VGG19, Gaussian Process regression [38].
- Related registered notes: `sun2021-loftr`, `sarlin2020-superglue`, `lindenberger2023-lightglue`, `detone2018-superpoint`.
- Enables: nothing stated (later work is outside the paper).
- Refutes / supersedes: nothing stated.

# Where the main text and the supplement differ

- Refiner strides: §3.1 gives ConvNets "using strides {1, 2, 4, 8}" with stride $2^i$; supp. §B gives 5 refiners at strides $\{1,2,4,8,14\}$. §3.4 sums the refinement loss over $i\in\{0,1,2,3\}$ only; what supervises the stride-14 refiner is not stated.
- Refiner internal dimensions, correlation window sizes, block count and the linear warp encoding appear only in supp. §B.
- Encoder details (DINOv2 variant ViT-L/14, projection dimensions, the VGG taps) appear only in supp. §B; that paragraph does not itself name VGG19.
- Match encoder kernel, inverse temperature and 512-dimensional embedding: supp. §B; §3.1 says only "Gaussian Process".
- The frozen-feature probe's kernel, loss and learning rates appear only in supp. §A.
- KDE-based balanced sampling is explained only in supp. §F; the count of 10,000 matches only in §4.3.
- Metric definitions are only in supp. §D.

# Suspected misprints and inconsistencies

1. Eq. 18, first term: printed $\mathbb E[-(\lVert\mu_\theta - x^{\mathcal B}\rVert^2+s)^{1/4}]$. Reason: a KL divergence contributes $-\log p$, and Eqs. 15-16 give $\log p = -(\cdot)^{1/4}$, so the term should be positive; as printed, minimising it would increase the residual.
2. After Eq. 18 the binary cross-entropy is said to be on $p_{{\rm coarse},\theta}(x^{\mathcal A}_i\mid\hat W_{i+1})$. Reason: the passage defines the fine loss, and Eqs. 17-18 write $p_{i,\theta}$.
3. Eqs. 13-14: $\pi_{k^\dagger}(x^{\mathcal A})$ with $k^\dagger$ defined by "the closest anchor to $x$", without saying which $x$; it has to be $x^{\mathcal B}$. The integrand is not bracketed although the leading minus belongs to both terms.
4. Eq. 16 against Eq. 10: $s$ is the standard deviation in $\mathcal N(0,s^2\mathbf I)$ but is added unsquared to a squared distance in the Charbonnier expression, with the same value $s = 2^ic$ named in Eq. 17. Derived: only the squared form is homogeneous in the residual and $s$, and only then is $s$ the residual scale at which the loss changes from quadratic to flat.
5. $N_4(k^*)$ denotes five anchors ($k^*$ and four neighbours).
6. WxBS metric: "mAA" in Table 4 and Fig. 1, "mean average precision" in §4.3.
7. The refinement loss is $\mathcal L_{\rm refine}$ in Table 2 and $\mathcal L_{\rm fine}$ in §3.4 and Fig. 2.

# Not stated

- $\lambda$ (weight of the marginal term) and any coarse-stage scale $s$.
- For the frozen-feature probe (Table 1): which layers and strides of VGG19 and RN50 are used.
- The resolution at which the pixel thresholds of 100 − PCK are measured; what the "10" in IMC2022 mAA@10 stands for.
- Coordinate convention: range or normalisation of $x$, pixel-centre convention, units of the residual to which $c = 0.03$ applies.
- Which pixels or correspondences enter the regression loss at each scale; the threshold of the baseline's clipped L2.
- What loss or supervision the stride-14 refiner receives; the features it takes.
- Whether the VGG19 encoder is initialised from pretrained weights (and which), and whether it is trained; learning rates are given for "encoder(s)" while DINOv2 is frozen.
- Batch size used, training steps or epochs, optimiser, schedule, augmentation, training hardware and time.
- Test-time image size per benchmark; whether any test-time upsampling is used.
- Balanced sampling parameters (KDE bandwidth, initial sample size, certainty threshold).
- Provenance of the other methods' numbers in Tables 3-8.
- Parameter count, memory use, precision; the exact RTX6000 model.
- How the ConvNet decoder of Setup VIII produces anchor outputs.
- Which image's DINOv2 features enter the match decoder (the input is described only as "projected DINOv2 [37] features").

# Atlas update plan

No RoMa or DKM page exists. RoMa is a distinct model with its own architecture and loss, which warrants a model page. No relation is confirmed, so no `Relations:` line is recorded; the proposals are in the table above.

## NEW: roma
Type: model
Category: domain `features`, task `local-feature-matching` (as on `loftr`); family `local-features` in `content/families.yaml`
Primary source: this paper
- Motivation: dense warp plus certainty; supervised 3-D data is limited, so coarse features are frozen foundation-model features; DINOv2 is coarse only.
- Architecture: DINOv2 ViT-L/14 (frozen) and VGG19 pyramid with strides and channels; GP match encoder; Transformer decoder (5 blocks, 8 heads, 1024/4096, no position encoding, $64\times64$ anchors plus certainty); ToWarp (Eq. 9); refiners; losses with $\alpha = 0.5$, $c = 0.03$. Give Eq. 18's sign correctly (use Eqs. 15-16) and $s$ squared, and say that $\lambda$ is not given.
- Implementations: the paper links github.com/Parskatt/RoMa; commit and licence must be checked in the repository.
- Assessment: Tables 3-8 with metric and training set; the ablation with its steps; 198.8 against 186.3 ms; limits (a) and (b). "State of the art" as the authors' claim at the time.
- Prerequisites candidates: feature-matching, attention-mechanism, vit.
- References: this paper, `oquab2023-dinov2`, `sun2021-loftr`.

## UPDATE: feature-matching
Section: Detector-free dense matching
- One or two sentences: the dense approach estimates a warp and a matchability score for every pixel (§3.1), in contrast to coarse mutual-nearest-neighbour matching followed by refinement (§2.1). Balanced sampling turns the dense output into a sparse set for pose estimation (supp. §F).

## UPDATE: dinov2
Section: Assessment (or relations)
- Frozen DINOv2 patch features serve as RoMa's coarse encoder; frozen-feature probe Table 1 (EPE 27.1, robustness 85.6 % against RN50 60.2, 57.5 % and VGG19 87.6, 43.2 %, MegaDepth, $448\times448$). Fine localisation needs a second network.

## UPDATE: loftr
Section: Assessment
- If a relation to `roma` is confirmed: dense-warp alternative, with MegaDepth-1500 and ScanNet-1500 rows as reported in this paper.

# Provenance

- Problem statement, contributions: abstract, §1, pp. 1-2; Figs. 1-2.
- Related work: §2.1-2.3, p. 3.
- Notation, Eqs. 1-2: §3.1, p. 3. Eqs. 3-6, refiners, GP: p. 4.
- Eq. 7, encoders, Table 1: §3.2, pp. 4-5. Fig. 3: p. 5.
- Eqs. 8-9, decoder, footnotes 2-3: §3.3, p. 5.
- Eq. 10: §3.4, p. 5. Eqs. 11-19, Fig. 4: p. 6. Table 2: p. 6.
- Ablation text, training: §4.1-4.2, pp. 6-7. Tables 3-6: p. 7.
- Benchmarks, Tables 7-8, run time, conclusion, limitations: §4.3-§5, pp. 7-8.
- Supp. §A-§D (probe, architecture, WxBS figures, metrics), §E (Eqs. 20-21), §F (sampling): PDF pp. 12-14, Figs. 5-6.
