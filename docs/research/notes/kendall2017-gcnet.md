---
paper_id: kendall2017-gcnet
title: "End-to-End Learning of Geometry and Context for Deep Stereo Regression"
authors: ["A. Kendall", "H. Martirosyan", "S. Dasgupta", "P. Henry", "R. Kennedy", "A. Bachrach", "A. Bry"]
year: 2017
url: https://arxiv.org/pdf/1703.04309
created: 2027-01-01
relevant_atlas_pages: [stereo-rectification, convolutional-neural-network, resnet, attention-mechanism]
---

Cache edition note: the cached PDF is arXiv:1703.04309v1 (stamp "13 Mar 2017"), 10 pages with printed page numbers 1-10, no appendix. The ICCV 2017 proceedings version was not compared. Page numbers below are the printed ones.

# Setting

Per-pixel disparity from a single rectified stereo image pair (§1). Input: two images of size $H \times W \times C$ (Table 1). Output: a disparity map $H \times W$ with sub-pixel values, obtained without post-processing or regularisation after the network (Abstract, §2). Training is supervised with ground-truth disparity, which may be sparse, as LiDAR labels are (§3.5). The authors are at Skydio Inc. (p. 1). The model is named GC-Net, Geometry and Context Network (Fig. 1).

# Core idea

A 2D CNN with weights shared between the two views produces half-resolution unary features. For every disparity level the feature of one view is concatenated with the correspondingly shifted feature of the other, which gives a 4D volume (disparity, height, width, feature). A 3D convolutional encoder-decoder regularises this volume down to one cost per disparity and pixel at full resolution. A "soft argmin", the expectation of the disparity under the softmax of the negated costs, turns the cost curve into a disparity value that can be trained with an absolute-error loss (§3).

# Claimed contributions

- C1: An end-to-end method. "The main contribution of this paper is an end-to-end deep learning method to estimate per-pixel disparity from a single rectified image pair." (§1)
- C2: Learned context by 3D convolutions that regularise the cost volume "over height × width × disparity dimensions" (§1, first key idea).
- C3: A differentiable soft argmin that regresses sub-pixel disparity from the cost volume (§1, second key idea). §3.4 notes that a similar function was introduced before as soft attention (reference [4], Bahdanau et al.).
- C4: "on KITTI we set a new state-of-the-art benchmark, while being significantly faster than competing approaches" (Abstract). The runtime part holds against most but not all methods in Table 3, see "Suspected misprints".

# Algorithm

## Layer table (Table 1, p. 3)

Each 2D or 3D convolution is a block of convolution, batch normalisation and ReLU unless stated otherwise (Table 1 caption). $F = 32$ (§4); $D$ is the number of disparity values of the table, set to 192 (§4).

| Layer | Description | Output |
|---|---|---|
| input | image | $H \times W \times C$ |
| 1 | $5\times5$ conv, 32, stride 2 | $H/2 \times W/2 \times F$ |
| 2 | $3\times3$ conv, 32 | as printed $H/2 \times W/4 \times F$, see misprints |
| 3 | $3\times3$ conv, 32 | as printed $H/2 \times W/4 \times F$ |
| (add) | add features of layers 1 and 3 (residual) | $H/2 \times W/2 \times F$ |
| 4-17 | layers 2, 3 and the residual connection repeated 7 times | $H/2 \times W/2 \times F$ |
| 18 | $3\times3$ conv, 32, no ReLU, no BN | $H/2 \times W/2 \times F$ |
| cost volume | §3.2 | $D/2 \times H/2 \times W/2 \times 2F$ |
| 19 | $3\times3\times3$ conv, 32 | $D/2 \times H/2 \times W/2 \times F$ |
| 20 | $3\times3\times3$ conv, 32 | $D/2 \times H/2 \times W/2 \times F$ |
| 21 | "From 18": $3\times3\times3$ conv, 64, stride 2 | $D/4 \times H/4 \times W/4 \times 2F$ |
| 22, 23 | $3\times3\times3$ conv, 64 | $D/4 \times H/4 \times W/4 \times 2F$ |
| 24 | From 21: $3\times3\times3$ conv, 64, stride 2 | $D/8 \times H/8 \times W/8 \times 2F$ |
| 25, 26 | $3\times3\times3$ conv, 64 | $D/8 \times H/8 \times W/8 \times 2F$ |
| 27 | From 24: $3\times3\times3$ conv, 64, stride 2 | $D/16 \times H/16 \times W/16 \times 2F$ |
| 28, 29 | $3\times3\times3$ conv, 64 | $D/16 \times H/16 \times W/16 \times 2F$ |
| 30 | From 27: $3\times3\times3$ conv, 128, stride 2 | $D/32 \times H/32 \times W/32 \times 4F$ |
| 31, 32 | $3\times3\times3$ conv, 128 | $D/32 \times H/32 \times W/32 \times 4F$ |
| 33 | transposed 3D conv, $3\times3\times3$, 64, stride 2; add layer 29 | $D/16 \times H/16 \times W/16 \times 2F$ |
| 34 | transposed, 64, stride 2; add layer 26 | $D/8 \times H/8 \times W/8 \times 2F$ |
| 35 | transposed, 64, stride 2; add layer 23 | $D/4 \times H/4 \times W/4 \times 2F$ |
| 36 | transposed, 32, stride 2; add layer 20 | $D/2 \times H/2 \times W/2 \times F$ |
| 37 | $3\times3\times3$ transposed conv, 1 feature, no ReLU, no BN (stride 2 per §3.3) | $D \times H \times W \times 1$ |
| soft argmin | §3.4 | $H \times W$ |

Reading of this note from the "From" annotations: the strided layers 21, 24, 27 and 30 form the downward path (each starts from the previous strided layer, layer 21 from the input of layer 19), and the two stride-1 layers after each of them, like layers 19-20, form a side branch whose output is used as the skip connection.

## Unary features (§3.1)

A $5\times5$ convolution with stride 2, then eight residual blocks of two $3\times3$ convolutions, then the plain convolution of layer 18. The left and right towers share parameters "to more effectively learn corresponding features".

## Cost volume (§3.2, p. 3-4)

For each stereo image a volume of dimensionality $\text{height} \times \text{width} \times (\text{max disparity} + 1) \times \text{feature size}$ is formed "by concatenating each unary feature with their corresponding unary from the opposite stereo image across each disparity level". The feature dimension is kept, unlike a dot-product or correlation layer that reduces it. Table 1 gives the volume as $D/2 \times H/2 \times W/2 \times 2F$, that is 64 channels. The authors state that concatenation performs better than subtracting features or using a distance metric (§3.2); no table or number for that comparison is given. Their intuition: concatenation lets the network carry absolute feature representations, and so semantics, into the volume, while a distance metric keeps only relative ones.

Fig. 1 draws two cost volumes, two 3D networks with "Shared Weights" and two disparity maps, one per view.

## 3D regularisation (§3.3, p. 4)

- Motivation: a matching cost from unaries alone is flat or multi-modal in regions of uniform intensity, such as sky.
- Four levels of sub-sampling inside the 3D network, two $3\times3\times3$ convolutions in series at each encoder level; with the factor 2 of the unaries the total sub-sampling is 32.
- The stride of the unary tower reduces the 3D cost volume by a factor of eight.
- The decoder uses 3D transposed convolutions and adds the higher-resolution encoder map before each up-sampling, to keep high-frequency detail.
- A last transposed convolution with stride 2 and one output feature gives the regularised cost volume $H \times W \times D$ at input resolution.

## Soft argmin (§3.4, p. 4-5)

Argmin over disparity is discrete (no sub-pixel values) and not differentiable. With predicted costs $c_d$ and $\sigma$ the softmax over the disparity dimension:

$$
\text{soft argmin} := \sum_{d=0}^{D_{max}} d \times \sigma(-c_d) \qquad (1)
$$

Limits stated by the authors:

- The output is influenced by all values, so on a multi-modal distribution it returns a weighted average of the modes, not the most likely one.
- They rely on the network's regularisation to produce a predominantly unimodal distribution, and on the network pre-scaling the costs, which sets the peakiness (temperature) of the softmax.
- Fig. 2 illustrates this on example cost curves over 0-64 px: (a) unimodal, soft argmin agrees with argmin; (b) one peak and one flat region, argmin at about 22 px and soft argmin at about 15 px (both read from the plot); (c) the same curve pre-scaled, the two agree.
- Footnote 1: to learn probabilities instead of costs the operation can be turned into a soft argmax.

Derived: the output is a convex combination of $0, \ldots, D_{max}$, so it cannot leave that interval.

## Loss (§3.5, Eq. 2, p. 5)

$$
\text{Loss} = \frac{1}{N} \sum_{n=1}^{N} \left\lVert d_n - \hat d_n \right\rVert_1 \qquad (2)
$$

$d_n$ ground-truth disparity, $\hat d_n$ prediction, $N$ the number of labelled pixels. The whole model is trained from random initialisation. The authors remark that a regression output would also allow unsupervised photometric reprojection losses (reference [13]); they do not use them.

## Training (§4, p. 5; §4.2, p. 8)

- TensorFlow; RMSProp; constant learning rate $1\times10^{-3}$; batch size 1.
- Random crops of $256\times512$.
- Each image normalised so that intensities range from $-1$ to $1$.
- Scene Flow: from random initialisation, about 150k iterations, two days on a single NVIDIA Titan-X GPU.
- KITTI: the Scene Flow model is fine-tuned for a further 50k iterations; 40 image pairs are held out for validation (§4.2).
- Settings: Scene Flow $F=32$, $H=540$, $W=960$, $D=192$; KITTI $F=32$, $H=388$, $W=1240$, $D=192$.

# Reported results

## Scene Flow (Table 2, p. 6)

Data: 35,454 training and 4,370 test images of $960\times540$ synthetic scenes (§4.1). Columns: $>1$, $>3$, $>5$ px (read here as the percentage of pixels with disparity error above the threshold; the table header gives only the thresholds), MAE (px), RMS error (px), parameters, time (printed unit ms, see misprints).

| Model | >1 px | >3 px | >5 px | MAE | RMS | Param. | Time |
|---|---|---|---|---|---|---|---|
| Unaries only (no layers 19-36), regression loss | 97.9 | 93.7 | 89.4 | 36.6 | 47.6 | 0.16M | 0.29 |
| Unaries only, classification loss | 51.9 | 24.3 | 21.7 | 13.1 | 36.0 | 0.16M | 0.29 |
| Single-scale 3D context (no layers 21-36) | 34.6 | 24.2 | 21.2 | 7.27 | 20.4 | 0.24M | 0.84 |
| Hierarchical 3D context (all layers) | 16.9 | 9.34 | 7.22 | 2.51 | 12.4 | 3.5M | 0.95 |
| GC-Net + classification loss | 19.2 | 12.2 | 10.4 | 5.01 | 20.3 | 3.5M | 0.95 |
| GC-Net + soft classification loss [32] | 20.6 | 12.3 | 10.4 | 5.40 | 25.1 | 3.5M | 0.95 |
| GC-Net + regression loss (final) | 16.9 | 9.34 | 7.22 | 2.51 | 12.4 | 3.5M | 0.95 |

- Hard classification: cross-entropy against a one-hot disparity. Soft classification (Luo et al.): the target is a Gaussian centred on the correct disparity (§4.1).
- Fig. 3 (validation curve): the classification losses converge faster, the regression loss ends highest. The plotted quantity behaves as the percentage of pixels within 1 px (higher is better); the GC-Net curve ends near 82% at about 120k iterations, the two classification curves stop at about 88k (read from the plot).

Derived check of the parameter column from Table 1 (3D kernels 27 weights per channel pair, $C=3$, convolution weights only): unary tower 159,072; with layers 19, 20 and 37 added 242,880; all layers 2,841,792. Bias and batch-normalisation parameters add only a few thousand. The first two agree with 0.16M and 0.24M; the full model comes to about 2.85M, not 3.5M. Taking layer 21 from layer 20 instead of from the cost volume gives 2.79M, and concatenated instead of added skips give 3.12M. One reading reproduces all three printed values: $4\times4\times4$ kernels in the five transposed convolutions 33-37 (convolution weights 3,524,960 for the full model; the two small variants still round to 0.16M and 0.24M). This is an inference from the counts; the paper prints $3\times3\times3$ for these layers and does not comment.

## KITTI 2012 test set (Table 3a, p. 8)

194 training and 195 test grey-scale pairs. Percentage of erroneous pixels at 2, 3 and 5 px, and mean error; Non-Occ / All.

| Method | >2 px | >3 px | >5 px | Mean error (px) | Runtime (s) |
|---|---|---|---|---|---|
| SPS-st | 4.98 / 6.28 | 3.39 / 4.41 | 2.33 / 3.00 | 0.9 / 1.0 | 2 |
| Deep Embed | 5.05 / 6.47 | 3.10 / 4.24 | 1.92 / 2.68 | 0.9 / 1.1 | 3 |
| Content-CNN | 4.98 / 6.51 | 3.07 / 4.29 | 2.03 / 2.82 | 0.8 / 1.0 | 0.7 |
| MC-CNN | 3.90 / 5.45 | 2.43 / 3.63 | 1.64 / 2.39 | 0.7 / 0.9 | 67 |
| PBCP | 3.62 / 5.01 | 2.36 / 3.45 | 1.62 / 2.32 | 0.7 / 0.9 | 68 |
| Displets v2 | 3.43 / 4.46 | 2.37 / 3.09 | 1.72 / 2.17 | 0.7 / 0.8 | 265 |
| GC-Net | 2.71 / 3.46 | 1.77 / 2.30 | 1.12 / 1.46 | 0.6 / 0.7 | 0.9 |

## KITTI 2015 test set (Table 3b, p. 8)

200 training and 200 test colour pairs. D1 error, defined in the caption as "the percentage of pixels which have greater than three pixels or 5% disparity error from all 200 test images"; bg = background (static), fg = dynamic object pixels, all = both.

| Method | All: bg / fg / all | Non-occluded: bg / fg / all | Runtime (s) |
|---|---|---|---|
| MBM | 4.69 / 13.05 / 6.08 | 4.33 / 12.12 / 5.61 | 0.13 |
| ELAS | 7.86 / 19.04 / 9.72 | 6.88 / 17.73 / 8.67 | 0.3 |
| Content-CNN | 3.73 / 8.58 / 4.54 | 3.32 / 7.44 / 4.00 | 1.0 |
| DispNetC | 4.32 / 4.41 / 4.34 | 4.11 / 3.72 / 4.05 | 0.06 |
| MC-CNN | 2.89 / 8.88 / 3.89 | 2.48 / 7.64 / 3.33 | 67 |
| PBCP | 2.58 / 8.74 / 3.61 | 2.27 / 7.71 / 3.17 | 68 |
| Displets v2 | 3.00 / 5.56 / 3.43 | 2.73 / 4.95 / 3.09 | 265 |
| GC-Net | 2.21 / 6.16 / 2.87 | 2.02 / 5.58 / 2.61 | 0.9 |

The authors claim state of the art on both benchmarks at that time and an improvement of 9% (KITTI 2015) and 22% (KITTI 2012) (§4.2). On foreground pixels DispNetC and Displets v2 have lower error than GC-Net (Table 3b).

## Qualitative and saliency (§4.3, Figs. 4-5)

Occluding parts of the input and watching the predicted disparity of one pixel (method of Zeiler and Fergus, reference [51], with the occluder shifted by the point's disparity in the other image) shows dependence on a wide region, for example on the car and the road below it, beyond the $9\times9$ patches of earlier patch-similarity networks. The authors take this as evidence that the model uses context.

# Assumptions

1. The pair is rectified, so that correspondence is a search along one disparity dimension (hard; §1).
2. The true disparity lies in $[0, D_{max}]$ with $D_{max}$ fixed when the network is built (hard; derived from Eq. 1 and Table 1).
3. The disparity cost curve of a pixel is predominantly unimodal after regularisation and pre-scaling; otherwise the estimate averages the modes (§3.4).
4. Ground-truth disparity is available for supervised training; sparse labels are allowed (§3.5).
5. A large training set exists, or a synthetic set for pre-training: the authors observe over-fitting on the 200 KITTI training images (§4.1, §4.2).

# Failure regime

- Multi-modal disparity distributions give a value between the modes (§3.4, Fig. 2b).
- Without the 3D layers the unaries fail as a stereo matcher, especially with the regression loss (Table 2, first two rows).
- The paper's introduction names textureless areas, reflective surfaces, thin structures and repetitive patterns as difficulties of stereo algorithms; Fig. 4 shows qualitative examples of GC-Net on reflective, thin and texture-less surfaces and large occlusions. No quantitative breakdown by these categories is given.
- Generalisation to a domain without fine-tuning is not evaluated.

# Numerical sensitivity

- The softmax temperature is not a separate parameter: it is the scale of the network's costs. §3.4 says batch normalisation is omitted from the final convolution layer of the unary tower (layer 18) so that the network can learn it. In Table 1 layer 37, which produces the costs, also has no BN and no ReLU.
- Memory and time of the 3D convolutions are the stated burden of the design (§3.3). Derived, for one cost volume in 32-bit floats: $96\times128\times256\times64$ values (about 0.8 GB) for the training crop and $96\times194\times620\times64$ (about 3.0 GB) for the KITTI size of §4.
- Precision, initialisation scheme and gradient clipping are not discussed.

# Applicability

- Use when: dense sub-pixel disparity from rectified pairs is needed, training data with ground truth from the target domain (or synthetic data plus fine-tuning) exists, and a GPU can hold a 4D volume at half resolution.
- Don't use when: the disparity range is large or unknown compared with the built-in $D$, or memory does not allow 3D convolutions over the volume.
- Compared against: MC-CNN, Content-CNN, Deep Embed, PBCP, Displets v2, SPS-st, MBM, ELAS, DispNetC (Table 3).

# Not stated

- The direction of the shift in the cost volume (sign of $d$ between left and right), and what fills positions that fall outside the other image.
- Which of the two volumes of Fig. 1 enters the loss and the reported numbers.
- The number of input channels $C$, and how grey-scale KITTI 2012 images are fed.
- Padding or cropping for sizes that are not divisible by 32 (none of 540, 388 and 1240 is).
- Hardware, image size and framework settings of the runtimes in Tables 2 and 3 (the Titan-X is named for training).
- Memory use.
- Scene Flow subsets and rendering pass, and the treatment of pixels with disparity above 192 in training and evaluation.
- Separate settings for the KITTI fine-tuning (§4 gives one learning rate for "All models" and one crop size), and whether one model serves both KITTI benchmarks.
- Data augmentation (only random cropping is mentioned).
- Standard deviations over repeated runs.
- A code repository or released weights.

# Suspected misprints and contradictions

1. Table 1, layers 2 and 3: output $H/2 \times W/4 \times F$. Reason: the layers have no stride, and the residual sum with layer 1 and all following rows are $H/2 \times W/2 \times F$.
2. Table 2, "Time (ms)": values 0.29-0.95. Reason: Table 3 gives 0.9 s for GC-Net; the unit is most likely seconds (derived: 0.95 on $540\times960$ against 0.9 s on $388\times1240$, for 1.08 times the pixels).
3. Table 2, 3.5M parameters against about 2.85M derived from Table 1, while the two smaller variants reproduce. The excess sits in layers 21-36 or in the kernel size of the transposed convolutions (see the derived check after Table 2).
4. §3.2 says (max disparity + 1) levels and "feature size"; Table 1 has $D/2$ levels and $2F$ channels. With Eq. 1 summing $d = 0 \ldots D_{max}$ ($D_{max}+1$ terms) and Table 1 outputting $D$ values, the relation between $D$ and $D_{max}$ is not fixed.
5. Fig. 1 labels the last stage "Soft ArgMax"; the text and Eq. 1 define a soft argmin (the two differ by the sign of the input, footnote 1).
6. Fig. 3: the axis label is "% < 1 px Disparity Error" and the caption calls it validation error, but the values rise during training and match $100 - (>1\text{ px})$ of Table 2.
7. §3.4: the temperature argument refers to the last unary layer (18), while the costs that enter the softmax come from layer 37, after the whole 3D network.
8. §4.2: "9%" improvement on KITTI 2015 does not follow from Table 3b (derived: against the best listed earlier D1-all, 3.43 to 2.87 for all pixels and 3.09 to 2.61 for non-occluded, both about 16%). The 22% for KITTI 2012 matches the >2 px, All column (4.46 to 3.46).
9. Table 3b caption: "greater than three pixels or 5%". The KITTI 2015 benchmark page (cvlibs.net, `eval_scene_flow.php?benchmark=stereo`, read 2027-01-01; not quoted in this paper) calls a pixel correct "if the disparity or flow end-point error is <3px or <5%", so an outlier exceeds both bounds. The caption's "or" must not be repeated as the definition of D1.
10. "significantly faster than competing approaches" (Abstract): DispNetC (0.06 s), MBM (0.13 s) and ELAS (0.3 s) in Table 3b are faster, as is Content-CNN in Table 3a (0.7 s).
11. Content-CNN runtime is 0.7 s in Table 3a and 1.0 s in Table 3b (may reflect the two data sets; not explained).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| resnet (he2016-resnet) | "we append eight residual blocks [21]" (§3.1) | resnet `feeds_into` the new gc-net page | medium | Residual blocks are the body of the unary tower; ResNet's year precedes. The edge would be authored on `resnet`. |
| attention-mechanism (bahdanau2014-align) | "a similar function was first introduced by [4] and referred to as a soft-attention mechanism" (§3.4) | none (concept, not a method edge) | high | Worth a sentence on the model page, not a relation. |
| hirschmuller2008-sgm (no page) | "These regularization steps are severely limited because they are hand-engineered, shallow functions" (§1, naming semi global block matching); SGM is "A popular and effective approximation to global optimization" (§2) | none (no page) | high | If an SGM page appears, this is a learned replacement of the hand-engineered regularisation. |
| DispNetC (Mayer et al. 2016, not registered) | "The closest method to our architecture is DispNetC" (§4.2); "our work does not collapse the feature dimension when computing the cost volume" (§2) | none (no id, no page) | high | Main contrast of the paper: full cost volume against 1D correlation. |
| MC-CNN, Content-CNN (not registered) | Patch-based methods "produce noisy unary potentials and are unable to predict with sub-pixel accuracy" (§4.2) | none (no page) | high | The authors' wording. |

# Connections

- Builds on: he2016-resnet (residual blocks), bahdanau2014-align (cited for a similar soft-argmax operation). Also cited: scharstein2002-taxonomy (the taxonomy whose stages the layers mirror, §3), hirschmuller2008-sgm, SegNet (encoder-decoder, §3.3).
- Enables: lipson2021-raft-stereo describes GC-Net as "one of the first papers to propose this approach" of 3D convolutions over a cost volume (its §2). Not stated in this paper.
- Refutes / supersedes: none stated.

# Atlas update plan

No stereo-matching page exists in `content/`. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: gc-net
Type: model
Category: depth (stereo)
Primary source: this paper
- Motivation: learn the whole stereo pipeline on a rectified pair, with geometry kept as an explicit cost volume (§1, §3).
- Architecture: shared 2D tower (Table 1, layers 1-18) → concatenation volume (§3.2) → 3D encoder-decoder (layers 19-37) → soft argmin (Eq. 1). Prerequisites: `convolutional-neural-network`, `stereo-rectification`.
- Training: Eq. 2; RMSProp, $10^{-3}$, batch 1, $256\times512$ crops; Scene Flow then KITTI fine-tuning (§4).
- Assessment: Table 2 ablation (one data set); KITTI test results (Table 3) with the foreground and runtime qualifications; soft argmin's limit on multi-modal curves (§3.4). Write the parameter count as "3.5M as reported (Table 2)" and note the Table 1 count.
- References: this paper; `he2016-resnet`.

## UPDATE: resnet
Section: relations (only if confirmed)
- Residual blocks as the unary tower of GC-Net (§3.1).

## UPDATE: stereo-rectification
Section: Where it appears
- One sentence: a rectified pair is the input assumption of cost-volume stereo networks such as GC-Net (§1). No edit to the mathematics.

# Provenance

- Problem statement, claims, key ideas: Abstract, §1, pp. 1-2; Fig. 1, p. 2.
- Related-work positioning: §2, pp. 2-3.
- Layer table: Table 1, p. 3. Unaries and cost volume: §3.1-3.2, pp. 3-4.
- 3D network: §3.3, p. 4. Soft argmin, Eq. 1, footnote 1: §3.4, pp. 4-5; Fig. 2, p. 5.
- Loss Eq. 2: §3.5, p. 5. Training and sizes: §4, p. 5.
- Ablations: §4.1, Table 2, Fig. 3, p. 6. Qualitative: Fig. 4, p. 7.
- KITTI: §4.2, Table 3, p. 8. Saliency: §4.3, pp. 8-9, Fig. 5, p. 9. Conclusions and future work: §5, p. 9. References: pp. 9-10.
