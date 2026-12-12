---
paper_id: chen2017-deeplabv3
title: "Rethinking Atrous Convolution for Semantic Image Segmentation"
authors: ["L. Chen", "G. Papandreou", "F. Schroff", "H. Adam"]
year: 2017
url: https://arxiv.org/pdf/1706.05587
created: 2026-12-12
relevant_atlas_pages: [deeplab-semantic-segmentation, pointrend, fcn-semantic-segmentation, unet-segmentation, resnet, fpn, mobilenetv3, convolution, image-pyramid, convolutional-neural-network]
---

# Setting

Semantic image segmentation (per-pixel class labels) with a fully convolutional DCNN. Input: an RGB image; the experiments use an ImageNet-pretrained ResNet (50 or 101) backbone and crops of 513 x 513 on PASCAL VOC 2012 (Sec. 4, 4.1). Output: per-pixel class logits (21 classes on VOC, 19 on Cityscapes), upsampled to input resolution (Sec. 4.1 "Upsampling logits"). Two stated challenges: reduced feature resolution from pooling/striding, and objects at multiple scales (Sec. 1).

# Core idea

The paper revisits atrous (dilated) convolution as the tool both to keep feature resolution and to enlarge the field of view without extra parameters. Eq. (1), stated for two-dimensional signals (bold vector indices $\mathbf{i}$, $\mathbf{k}$): $y[i] = \sum_k x[i + r\cdot k]\,w[k]$, with atrous rate $r$ equal to the stride at which the input is sampled; $r=1$ is standard convolution (Sec. 3.1). "Output stride" is the ratio of input to final feature resolution; classification ResNets have output stride 32, and setting the last strides to 1 and replacing later convolutions with atrous ones (rate 2 after the first removed stride, doubled for each further one: at output stride 8, block3/block4 use rates 2 and 4, Sec. 4) gives denser features with no new parameters (Sec. 3.1).

Two multi-scale designs are studied. (1) Cascade (Sec. 3.2): replicate the last ResNet block (block4) as block5-block7 in series, using atrous rates set by the target output stride (e.g. output stride 16 gives rates 2, 4, 8, 16 for blocks 4-7, Fig. 3b). A multi-grid variant (Sec. 3.2.1) gives the three 3x3 convolutions in each such block unit rates $(r_1,r_2,r_3)$ that multiply the base rate; with output stride 16 and $(1,2,4)$ the rates in block4 are $2\cdot(1,2,4)=(2,4,8)$. (2) Parallel ASPP (Sec. 3.3): one 1x1 convolution plus three 3x3 atrous convolutions with rates $(6,12,18)$ at output stride 16 (rates doubled at output stride 8), all with 256 filters and batch normalization, plus an image-level branch (global average pooling, then 1x1 conv with 256 filters and BN, bilinearly upsampled); branches are concatenated, passed through a 1x1 conv (256 filters, BN), then a final 1x1 conv for logits (Sec. 3.3, Fig. 5). Motivation for the image-level branch: as the rate approaches the feature-map size a 3x3 filter degenerates to a 1x1 filter because only the centre weight lands on valid (non-padded) positions (Sec. 3.3, Fig. 4). No DenseCRF post-processing is used (Abstract, Sec. 1).

# Claimed contributions

The paper has no enumerated contribution list; the following are the claims made in the Introduction and Conclusion.

- C1: Revisit atrous convolution for dense features and field-of-view control, applied in cascade and in parallel. ("we revisit applying atrous convolution ... in the framework of both cascaded modules and spatial pyramid pooling", Sec. 1)
- C2: Modules use atrous convolution with various rates and batch normalization layers, which are "found important to be trained as well". (Sec. 1)
- C3: Identifies that a 3x3 atrous convolution with a very large rate "fails to capture long range information due to image boundary effects, effectively simply degenerating to 1 x 1 convolution", and proposes adding image-level features to ASPP. (Sec. 1, Sec. 3.3)
- C4: Implementation and training details, including a "simple yet effective bootstrapping method for handling rare and finely annotated objects" (duplicate images containing hard classes). (Sec. 1, Sec. 4.3)
- C5: The resulting "DeepLabv3" improves over previous DeepLab versions "without DenseCRF post-processing" and reaches 85.7% mIOU on the PASCAL VOC 2012 test set (86.9% with JFT-300M pretraining). (Abstract, Sec. 1, Table 7)

# Assumptions

1. Backbone is an ImageNet-pretrained classification network (ResNet) whose last blocks can be converted to atrous form; the framework is "general in the sense that it could be applied to any network" (Sec. 2) - the evidence is ResNet-50/101 only. (soft)
2. Large crop size at training: with large atrous rates, a small crop makes weights fall mostly on padded zeros; 513 is used, and 321 drops val mIOU from 77.21 to 67.22 (Sec. 4.1, Appendix A, Table 8). (hard in practice)
3. Batch normalization parameters are trained, which requires a large batch (16 with output stride 16); batch size 4 gives 64.43 vs 77.21 at 16 (Sec. 4.1, Table 9). (hard)
4. Ground truth is kept at full resolution and logits are upsampled (Sec. 4.1); downsampling the ground truth lowers val mIOU to 76.01 (Table 8). (soft)

# Failure regime

- Rate too large relative to feature map: filter degenerates to 1x1 (Sec. 3.3, Fig. 4). Adding a fourth ASPP branch with rate 24 reduced val mIOU by 0.12% (Sec. 4.3, Table 5: 76.58 vs 76.46, which is a 0.12 difference; the paper does not attribute this drop to the degeneration effect).
- The 85.7% VOC 2012 test result depends on the full recipe: MS-COCO pretraining, fine-tuning on trainval at output stride 8, bootstrapping on hard images, with batch normalization frozen (Sec. 4.3, Table 7); the test-time inference setting is not stated (multi-scale + flip inference is reported for the 82.7% COCO-pretrained val result).
- The final DeepLabv3 is the ASPP model (multi-grid (1,2,4), 79.77% on val), not the cascade model (Sec. 4.3).
- The 81.3% Cityscapes test result uses the coarse annotations in training and output-stride-4 inference (Appendix C, Table 13).
- Excess output stride: output stride 256 (no atrous) gives 20.29 mIOU vs 75.18 at stride 8 with ResNet-50 block7 (Table 1).
- Qualitative failures on VOC: sofa vs chair, dining table vs chair, rare views of objects (Sec. 4.3 "Failure mode", Fig. 6).
- Training with output stride 8 under a fixed memory budget limits batch size (6) and gives 74.45 (Appendix A, Table 10); output stride 32 training loses detail (75.90 at eval stride 16).
- Cascade depth: ResNet-50 with block7 is slightly worse than block6 (73.88 vs 74.29, Table 2). Plain doubling of the multi-grid unit rates (2,2,2) is not effective (Table 3).

# Numerical sensitivity

- Poly learning rate: initial rate times $(1-\mathrm{iter}/\mathrm{max\_iter})^{\mathrm{power}}$ with power 0.9 (Sec. 4.1).
- BN decay 0.9997; batch size 16 for BN statistics (Sec. 4.1).
- Training schedule on VOC: 30K iterations on trainaug at initial rate 0.007 (output stride 16), then freeze BN, output stride 8, 30K iterations on trainval at base rate 0.001 (Sec. 4.1). After MS-COCO pretraining, fine-tuning on VOC 2012 uses initial rate 0.0001 (Sec. 4.3).
- Augmentation: random scale 0.5 to 2.0, left-right flip (Sec. 4.1).
- Evaluation at output stride 8 after training at 16 gives +1.39 (cascade) and +1.3 (ASPP) mIOU on val (Sec. 4.2, 4.3); multi-scale {0.5, 0.75, 1.0, 1.25, 1.5, 1.75} and flip add more (Tables 4, 6).
- Output stride 8 costs more memory; output stride 16 training is "several times faster" (Sec. 4.1, Table 1 caption).

# Applicability

- Use when: dense per-pixel prediction where resolution loss from striding hurts and multi-scale context is needed, with a pretrained classification backbone.
- Don't use when: memory/latency are tight at output stride 8 (stated cost, Sec. 4.1); no efficiency claims are made in the paper beyond the training-time figures (Appendix B: 3.65 days on one K80 baseline, 2.74 hours with 32 replicas).
- Compared against (paper's own tables): DeepLabv2-CRF 79.7, PSPNet 85.4, RefineNet 84.2, DIS 86.8 etc. on VOC test (Table 7); PSPNet 81.2, DeepLabv3 81.3 on Cityscapes test with coarse data (Table 13).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| chen2018-deeplab / deeplab-semantic-segmentation | "our proposed model, 'DeepLabv3' improves over our previous works [10, 11] and attains performance of 85.7% ... without DenseCRF post-processing." (§1); "Both our best cascaded model ... and ASPP model ... already outperform DeepLabv2 (77.69% with DenseCRF and pretrained on MS-COCO ...) on the PASCAL VOC 2012 val set." (§4.3) | extended_by (from the DeepLab page's side) | medium | Same authors' same method line; ASPP is "revisited" and augmented, not replaced. DeepLabv3 is also compared on results with the v2 numbers, so Rule A (generalized_by) might apply, but the paper does not claim v2 is obsolete; propose `extended_by` with a caution. Confirm against chen2018-deeplab note. |
| long2015-fcn / fcn-semantic-segmentation | "deployed in fully convolutional fashion [74, 60] have shown to be effective for the task of semantic segmentation" (§3.1); "we discuss four types of Fully Convolutional Networks (FCNs) [74, 60]" (§2) | none (existing edge already on the FCN page) | low | Framing/foundation only; no direct comparison. |
| ronneberger2015-unet / unet-segmentation | "U-Net [71] adds skip connections from the encoder features to the corresponding decoder activations" (§2, encoder-decoder category) | none (related-work mention only) | low | Only a one-line description of a competing family (Fig. 2b); no head-to-head result. |
| he2016-resnet / resnet | "we duplicate several copies of the original last block in ResNet [32] and arrange them in cascade" (§2); "We adapt the ImageNet-pretrained [72] ResNet [32] to the semantic segmentation" (§4) | feeds_into (resnet → the DeepLabv3 host page) | medium | ResNet is the named backbone the model is built on; the paper also says the framework "could be applied to any network". Unconfirmed proposal. |
| lin2017-fpn / fpn | "RefineNet [54] and [70, 68, 39] ... encoder-decoder ... also explored in the context of object detection [56, 77]" (§2; [56] is FPN) | none (Rule B) | low | FPN is only cited as an encoder-decoder example in detection. |
| Pyramid Scene Parsing Net [95] (Zhao et al., arXiv:1612.01105; not registered, ingest before use) | "Pyramid Scene Parsing Net (PSP) [95] performs spatial pooling at several grid scales" (§2); image-level features "similar to [58, 95]" (§3.3); PSPNet 85.4 vs DeepLabv3 85.7 (Table 7) | compared_with | low | No PSPNet entry exists in docs/papers/index.yaml and no page exists. |

# Connections

- Builds on: [chen2018-deeplab, long2015-fcn, he2016-resnet, ioffe2015-batchnorm] (the DeepLab line [10, 11]; FCN [74, 60]; ResNet [32]; BN [38])
- Enables: [chen2018-deeplabv3plus] (registered in index.yaml; its content relation not verified from this paper); DeepLabV3 is used as a base network in pointrend (content/models/pointrend.md).
- Refutes / supersedes: none stated; supersedes the authors' own DeepLabv2 numbers (Sec. 4.3) without declaring it obsolete.

# Atlas update plan

Role: supplementary update to existing pages (no page has this paper as `sources.primary`; the `deeplab-semantic-segmentation` page has `chen2018-deeplab` as primary and does not list this id). A separate `NEW: deeplabv3` model page is a possible alternative; the repo's existing DeepLab page covers v1/v2 (ASPP + CRF), so the orchestrator should decide whether DeepLabv3 deserves its own page (?).

## UPDATE: deeplab-semantic-segmentation
Section: Algorithm / Remarks / References
- Add this paper to `sources.references`.
- Add a note that the later v3 drops the dense CRF, adds batch normalization inside ASPP, adds an image-level pooling branch, uses rates (6, 12, 18) at output stride 16 (doubled at 8), and trains with large crop (513), upsampled logits, BN fine-tuning (Sec. 3.3, 4.1).
- Quote results: 85.7% VOC 2012 test without CRF (86.9% with JFT-300M); 81.3% Cityscapes test with coarse data (Table 7, Table 13). Ablation: image pooling +0.63 (76.58 to 77.21, Table 5).
- Mention atrous-degeneration-to-1x1 phenomenon (Sec. 3.3, Fig. 4) as a limit of large rates.

## UPDATE: pointrend
Section: References / base networks
- It cites DeepLabV3 as a base network (content/models/pointrend.md line 103/122). Check whether the prose citation should resolve to this paper's id; add to `sources.references` only if the page cites this paper (?).

## UPDATE: fcn-semantic-segmentation
Section: Remarks (optional)
- Resolution-preserving alternative to deconvolution: DeepLabv3 "advocate[s] the use of 'atrous convolution'" instead of deconvolutional layers (Sec. 3.1). Low priority.

# Provenance

- Setting: Sec. 1, Sec. 4 (dataset, crop 513), Sec. 4.1 "Upsampling logits".
- Eq. (1) and output stride definition: Sec. 3.1, Fig. 1. Rate doubling (r = 2) when stride is removed: Sec. 3.1.
- Cascade, block4-block7, Fig. 3: Sec. 3.2; Multi-grid, rate product example $2\cdot(1,2,4)=(2,4,8)$: Sec. 3.2.1.
- ASPP configuration (1x1 + 3x3 at 6, 12, 18; 256 filters; BN; image pooling; rates doubled at OS 8): Sec. 3.3, Fig. 5. Degeneration to 1x1: Sec. 3.3, Fig. 4.
- Training constants (poly power 0.9, crop 513, BN decay 0.9997, batch 16, 30K iterations, lr 0.007 / 0.001, scale 0.5-2.0): Sec. 4.1.
- Table 1 (OS ablation, 75.18 ... 20.29), Table 2 (block depth), Table 3 (multi-grid), Table 4/6 (inference strategies), Table 5 (ASPP ablation: 76.58, 76.46, 77.21), Table 7 (VOC test, 85.7 / 86.9), Tables 8-10 (hyper-parameters), Table 11 (async training), Tables 12-13 (Cityscapes: 77.23 val, 81.3 test): Sec. 4.2, 4.3, Appendix A-C.
- Comparison with DeepLabv2 (77.69% with DenseCRF and COCO): Sec. 4.3.
- Equations counted: 3 (numbered Eq. 1; unnumbered poly learning-rate formula, Sec. 4.1; multi-grid rate product, Sec. 3.2.1). Constants counted: about 18 (rates 6/12/18, 256 filters, power 0.9, crop 513 / 321 / 769, BN decay 0.9997, batch 16, 30K iterations, lr 0.007 / 0.001 / 0.0001, scale range 0.5-2.0, output strides 8/16/32, block count 4-7, headline mIOUs 85.7 / 86.9 / 81.3).
