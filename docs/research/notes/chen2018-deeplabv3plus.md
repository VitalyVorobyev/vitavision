---
paper_id: chen2018-deeplabv3plus
title: "Encoder-Decoder with Atrous Separable Convolution for Semantic Image Segmentation"
authors: ["L. Chen", "Y. Zhu", "G. Papandreou", "F. Schroff", "H. Adam"]
year: 2018
url: https://arxiv.org/pdf/1802.02611
created: 2026-12-12
relevant_atlas_pages: [deeplab-semantic-segmentation, unet-segmentation, fcn-semantic-segmentation, resnet, ritm-interactive-segmentation, hrnet, mobilenetv2, mobilenetv3, convolutional-neural-network]
---

# Setting

Semantic image segmentation: assign a semantic label to every pixel of an RGB image (Sec. 1). Evaluated on PASCAL VOC 2012 (20 foreground classes plus background; 1,464 train / 1,449 val / 1,456 test images, 10,582 "trainaug" images with extra annotations; metric mIOU over 21 classes) and Cityscapes (5000 finely annotated images: 2975 / 500 / 1525 for train / val / test, plus about 20000 coarsely annotated images) (Sec. 4, Sec. 4.5). Input is a single image; output is a dense label map, with a model output stride of 4 (Sec. 4.1). The backbone is initialised from ImageNet-1k pretraining (ResNet-101 or a modified Xception) (Sec. 4).

# Core idea

DeepLabv3+ keeps DeepLabv3 (atrous backbone + ASPP + image-level features) as the encoder and appends a small decoder (Fig. 2, Sec. 3.1). The encoder output (256 channels, normally at output stride 16) is bilinearly upsampled by 4, concatenated with low-level backbone features of the same spatial resolution (Conv2 before striding in ResNet-101) that have first been reduced by a 1x1 convolution, refined by a few 3x3 convolutions, then bilinearly upsampled by 4 again (Sec. 3.1, "Proposed decoder"). The selected configuration is [1x1, 48] channel reduction followed by two [3x3, 256] convolutions on Conv2 only (Sec. 4.1, Tables 1-2). Atrous convolution (Eq. 1) lets the encoder output stride be chosen at train and test time (Sec. 3.1). Depthwise separable convolution with the atrous rate applied inside the depthwise step ("atrous separable convolution", Fig. 3) is used in ASPP and the decoder, cutting Multiply-Adds by 33% to 41% at similar mIOU (Sec. 4.3, Table 5); the Xception backbone is also modified (Sec. 3.2, Fig. 4).

Equation (Eq. 1, Sec. 3.1), stated for two-dimensional signals (i and k are 2-D index vectors, bold in the paper), for output location i, filter w, input x, atrous rate r:

$$y[i] = \sum_k x[i + r\cdot k]\, w[k]$$

Standard convolution is the case r = 1 (Sec. 3.1).

Output stride is defined as the ratio of input image spatial resolution to the final output resolution before global pooling or the fully-connected layer; classification networks have output stride 32; segmentation uses 16 (or 8) by removing striding in the last one (or two) blocks and applying atrous convolution; for output stride 8, rate 2 and rate 4 are applied to the last two blocks (Sec. 3.1).

Modified Aligned Xception (Sec. 3.2, Fig. 4): (1) deeper, as in the MSRA aligned Xception except the entry flow is left unmodified; (2) all max pooling replaced by strided depthwise separable convolution; (3) extra batch normalization and ReLU after each 3x3 depthwise convolution, as in MobileNet. Fig. 4 shows the middle flow repeated 16 times, with 728-channel 3x3 separable convolutions.

Key reported numbers (all mIOU unless stated):
- Naive decoder (bilinear x16) DeepLabv3, ResNet-101, OS 16: 77.21% VOC val; "1.2% better than not using this naive decoder during training" (Sec. 4.1, Table 3).
- Decoder 1x1 channel reduction on Conv2 with [3x3, 256]: 8 / 16 / 32 / 48 / 64 channels give 77.61 / 77.92 / 78.16 / 78.21 / 77.94 (Table 1).
- Decoder structure, VOC val: [3x3,256] 78.21; [3x3,256]x2 78.85; [3x3,256]x3 78.02; [3x3,128] 77.25; [1x1,256] 78.07; Conv2+Conv3 with [3x3,256] 78.61 (Table 2, with [1x1, 48] reduction fixed; all six rows use Conv2 features, and only the last row, 78.61%, also uses Conv3; PDF p. 9).
- ResNet-101, train OS 16, eval OS 16: 77.21% (81.02B Multiply-Adds) without decoder, 78.85% (101.28B) with decoder; eval OS 8: 78.51% (276.18B) without, 79.35% (297.92B) with (Table 3).
- Train OS 32 with decoder, eval OS 32: 77.37% (74.20B), versus 75.43% (52.43B) without decoder (Table 3).
- ImageNet-1K validation single-model error: reproduced ResNet-101 Top-1 22.40% / Top-5 6.02%; modified Xception 20.19% / 5.17% (Table 4). Omitting the extra BN+ReLU after depthwise convs costs 0.75% Top-1 and 0.29% Top-5 (Sec. 4.3).
- Xception, train OS 16 / eval OS 16, no decoder: 79.17% (68.00B); with decoder 79.93% (89.76B); with decoder and separable convolution in ASPP and decoder: 79.79% (54.17B) (Table 5; the 79.79% row has only Decoder and SC checked, PDF p. 12). Text: separable convolution cuts Multiply-Adds "by 33% to 41%" at similar mIOU (Sec. 4.3).
- Pretraining on COCO gives "about extra 2%", JFT "extra 0.8% to 1%" (Sec. 4.3). Best VOC val row in Table 5: 84.56% (3055.35B) at eval OS 8 with MS, Flip, SC, COCO, JFT (train OS 16, eval OS 8, with Decoder, MS, Flip, SC, COCO and JFT all checked; PDF p. 12).
- VOC test: DeepLabv3+ (Xception) 87.8%; (Xception-JFT) 89.0% (Table 6; Sec. 4.3). Compared in the same table: DeepLabv3 85.7, DeepLabv3-JFT 86.9, PSPNet 85.4.
- Trimap boundary experiment: improvement of 4.8% (ResNet-101) and 5.4% (Xception) mIOU at the smallest trimap width relative to bilinear upsampling (train OS = eval OS = 16, VOC val) (Sec. 4.4, Fig. 5).
- Cityscapes val (fine only): X-65 + ASPP + image-level 77.33%; with decoder 78.79% (+1.46); removing image-level features 79.14%; X-71 79.55% (X-71 adds layers to the entry flow, as MSRA [31] did, unlike the X-65 backbone of Sec. 3.2) (Sec. 4.5, Table 7a). Cityscapes test with coarse data: DeepLabv3+ 82.1%, DeepLabv3 81.3%, PSPNet 81.2%, ResNet-38 80.6%, Mapillary 82.0% (Table 7b).

# Claimed contributions

- C1: "We propose a novel encoder-decoder structure which employs DeepLabv3 as a powerful encoder module and a simple yet effective decoder module." (Sec. 1, contribution list)
- C2: "In our structure, one can arbitrarily control the resolution of extracted encoder features by atrous convolution to trade-off precision and runtime, which is not possible with existing encoder-decoder models." (Sec. 1, contribution list)
- C3: "We adapt the Xception model for the segmentation task and apply depthwise separable convolution to both ASPP module and decoder module, resulting in a faster and stronger encoder-decoder network." (Sec. 1, contribution list)
- C4: "Our proposed model attains a new state-of-art performance on PASCAL VOC 2012 and Cityscapes datasets. We also provide detailed analysis of design choices and model variants." (Sec. 1, contribution list)
- C5: "We make our Tensorflow-based implementation of the proposed model publicly available" at github.com/tensorflow/models/tree/master/research/deeplab (Sec. 1, contribution list; also Abstract).

# Assumptions

1. Hard: a strong ImageNet-1k pretrained backbone is available; ResNet-101 or the modified Xception pretrained under a protocol like [26] (Sec. 4, Sec. 4.3).
2. Hard: the backbone exposes a low-level feature map at 1/4 resolution (Conv2 before striding for ResNet-101) to feed the decoder (Sec. 3.1, Sec. 4.1).
3. Soft: output stride 16 for the encoder is "the best trade-off between speed and accuracy"; OS 8 gives marginal gain at extra cost (Sec. 3.1, Table 3).
4. Soft: training follows the DeepLabv3 protocol: "poly" learning rate policy, initial learning rate 0.007, crop 513x513, batch-norm fine-tuning when OS = 16, random scale augmentation, end-to-end training (Sec. 4).
5. Soft: the benchmark results assume extra data (COCO, JFT-300M) and frozen batch-norm parameters with OS 8 for the best test numbers (Sec. 4.3).
6. The decoder output is bilinearly upsampled, so the final resolution is bounded below by output stride 4; denser outputs were not pursued "given the limited GPU resources" (Sec. 4.1).

# Failure regime

- Observed failures: "difficulty in segmenting (a) sofa vs. chair, (b) heavily occluded objects, and (c) objects with rare view" (Sec. 4.3, Fig. 6 last row).
- Dense atrous feature extraction in the backbone is costly: for ResNet-101, OS 16 dilates the last 3 residual blocks (9 layers) and OS 8 affects 26 residual blocks (78 layers) (Sec. 1). Multiply-Adds at OS 8 with multi-scale and flip inference reach 5247.07B for ResNet-101 (Table 3).
- Output stride 32 training loses accuracy: "always about 1% to 1.5% below" the OS 16 training case (Sec. 4.2).
- The multi-grid method did not help: "does not improve the performance" (Sec. 4.3).
- On PASCAL VOC the image-level feature is reported helpful, while on Cityscapes removing it raised val mIOU from 78.79% to 79.14% (Sec. 4.5; the paper's wording "showing that in DeepLab model, the image-level features are more effective on the PASCAL VOC 2012 dataset" is the stated interpretation).
- Adding a Conv3 skip (U-Net/SegNet-like) gave no gain: "we have not observed significant improvement" (Sec. 4.1; Table 2: 78.61% with Conv2+Conv3 vs 78.85% with Conv2 only).
- No cross-domain or robustness analysis is reported; evaluation is limited to PASCAL VOC 2012 and Cityscapes (Sec. 4, Sec. 4.5).

# Numerical sensitivity

- Batch-norm handling: BN parameters are fine-tuned when OS = 16 (Sec. 4); for the test-set model, frozen batch normalization at OS 8 is used (Sec. 4.3). BN is also included in the decoder (Sec. 4).
- Channel balance in the decoder: low-level features are reduced from "256 or 512" channels to 48 so they do not "outweigh the importance of the rich encoder features (only 256 channels in our model) and make the training harder" (Sec. 3.1, Table 1: 78.21% at 48 versus 77.61% at 8).
- Gain from the decoder depends on output stride at evaluation: about 0.8% with Xception at eval OS 16, less at eval OS 8 (Sec. 4.3).
- Floating-point precision, normalisation constants and input preprocessing are not discussed in the paper; the only stated input handling is 513x513 crops and random scale augmentation (Sec. 4).
- Batch size, optimizer and iteration counts of the segmentation fine-tuning are deferred to DeepLabv3 [23] ("refer the interested readers to [23]", Sec. 4) and are not given here.
- Xception ImageNet pretraining: Nesterov momentum 0.9, initial learning rate 0.05, decay 0.94 every 2 epochs, weight decay 4e-5, 50 GPUs asynchronous, batch size 32 per GPU, image size 299x299 (Sec. 4.3).

# Applicability

- Use when: dense per-pixel labelling where sharp object boundaries matter and a compute budget can be traded via output stride (Sec. 1, Sec. 4.2); when a faster Xception-based variant with atrous separable convolution is wanted (Sec. 4.3).
- Don't use when: the decoder-free DeepLabv3 is sufficient for the accuracy target, since the paper reports about 20B extra Multiply-Adds for ResNet-101 (Sec. 4.2); when 32x-downsampled features at ultra-low cost are required ? (the paper's cheapest evaluated settings are ResNet-101 train/eval OS 32 without decoder, 52.43B at 75.43%, Table 3, and Xception with decoder and separable convolution at train/eval OS 16, 54.17B at 79.79%, Table 5; the cheapest ResNet-101 decoder setting is train/eval OS 32, 74.20B).
- Compared against (in the paper): DeepLabv3 and DeepLabv3-JFT, PSPNet, Deep Layer Cascade, TuSimple, Large Kernel Matters, Multipath-RefineNet, ResNet-38, IDW-CNN, CASIA IVA SDN, DIS (Table 6); ResNet-38, PSPNet, Mapillary, DeepLabv3 (Table 7b).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| chen2017-deeplabv3 (DeepLabv3; no Atlas page; the Atlas DeepLab page `deeplab-semantic-segmentation` is the older DeepLab line, chen2018-deeplab) | "our proposed model, DeepLabv3+, extends DeepLabv3 by adding a simple yet effective decoder module to refine the segmentation results especially along object boundaries" (Abstract; Sec. 1 says '...decoder module to recover the object boundaries') | extended_by (on the DeepLab side; same method family improved, DeepLabv3 reused wholesale as the encoder) | high for DeepLabv3; medium if attached to `deeplab-semantic-segmentation`, which documents the CRF-based DeepLab, not v3 | Proposal only. Whether the existing DeepLab page also covers v3 should be checked against that page before any edge. |
| deeplab-semantic-segmentation (chen2018-deeplab, DeepLab TPAMI) | The paper attributes ASPP jointly to DeepLab [39,23] (Sec. 2) and to DeepLabv3 [23] (Sec. 1), without saying which introduced it: "apply several parallel atrous convolution with different rates (called Atrous Spatial Pyramid Pooling, or ASPP)" attributed to "PSPNet [24] or DeepLab [39,23]" (Sec. 2); refers readers to [39] for atrous convolution details (Sec. 3.1) | extended_by | medium | Lineage through DeepLabv3 [23]. Not a data-flow edge. |
| unet-segmentation (U-Net [21]) and SegNet [22] | "The whole decoding procedure is then similar to the U-Net/SegNet design [21,22]. However, we have not observed significant improvement." (Sec. 4.1); [21,22] cited as encoder-decoder "that lend themselves to faster computation (since no features are dilated)" (Sec. 1) | compared_with | low | The paper compares only a variant of its own decoder (Conv2+Conv3) with the U-Net/SegNet style, not the original networks. Positioning is partly critical ("not possible with existing encoder-decoder models", Sec. 1 C2). Confirm against the U-Net page's stance. |
| fcn-semantic-segmentation (FCN [8,11]) | "Deep convolutional neural networks ... based on the Fully Convolutional Neural Network [8,11] show striking improvement over systems relying on hand-crafted features" (Sec. 1); "Models based on Fully Convolutional Networks (FCNs) [8,11] have demonstrated significant improvement" (Sec. 2) | none (indirect lineage; the existing DeepLab page already carries the FCN link) | low | Background citation, no method-level positioning. |
| resnet (ResNet-101 [25]) | "We employ ImageNet-1k pretrained ResNet-101 [25] or modified aligned Xception [26,31] to extract dense feature maps by atrous convolution." (Sec. 4) | feeds_into | medium | Backbone used as a named component; chronology OK (ResNet 2016, this paper 2018). Interchangeable with Xception, so the edge is weaker than for a mandatory component. |
| Xception [26] / MSRA aligned Xception [31] (no Atlas page; no registered paper id, checked in docs/papers/index.yaml) | "we explore the Xception model [26], similar to [31] for their COCO 2017 detection challenge submission" (Sec. 2); changes listed in Sec. 3.2 | none (no target page) | n/a | Candidate for a future ingest if an Xception page is wanted. |
| PSPNet [24] (no Atlas page) | "PSPNet [24] performs pooling operations at different grid scales" (Sec. 1); compared in Table 6 (85.4) and Table 7b (81.2) | none (no target page) | n/a | Peer spatial-pyramid-pooling alternative; would be compared_with if a PSPNet page exists. |
| mobilenetv2 / MobileNet [29] | "extra batch normalization [75] and ReLU activation are added after each 3 x 3 depthwise convolution, similar to MobileNet design [29]" (Sec. 3.2) | none | n/a | [29] is MobileNet v1 (arXiv 1704.04861), not the registered MobileNetV2 page. |
| fpn (FPN [54]) | listed among encoder-decoder uses for "object detection [54,55,56]" (Sec. 2) | none | n/a | Citation in a list only. |

# Connections

- Builds on: [chen2017-deeplabv3, chen2018-deeplab, he2016-resnet, long2015-fcn, ronneberger2015-unet, simonyan2014-vgg, krizhevsky2012-alexnet, szegedy2015-inception, lin2017-fpn] (the `cites:` list in docs/papers/index.yaml plus chen2017-deeplabv3, which the paper cites as [23] but the index list omits; Chollet's Xception, MobileNet [29] and MSRA aligned Xception [31] are cited in the paper but have no registered id, checked in docs/papers/index.yaml)
- Enables: downstream segmentation baselines. In the Atlas, `content/models/ritm-interactive-segmentation.md` and `content/models/hrnet.md` cite or compare against DeepLabv3+ in prose; `content/models/mobilenetv2.md` and `content/models/mobilenetv3.md` mention DeepLab-family heads; whether they derive from this specific paper is not stated here (?).
- Refutes / supersedes: none stated. The paper reports improvement over DeepLabv3 and PSPNet on VOC and Cityscapes test sets (Table 6, Table 7b), which is empirical, not a supersession claim.

# Atlas update plan

Role: new page candidate (no existing page cites `chen2018-deeplabv3plus` in `sources.primary` or `sources.references`; checked across content/algorithms, content/models, content/concepts). Supplementary updates for prose citers.

## NEW: deeplabv3plus-semantic-segmentation
Type: model
Category: dense prediction / semantic segmentation (arch_family cnn)
Primary source: this paper (chen2018-deeplabv3plus)
- Motivation: ASPP/pyramid models give rich context but lose boundaries; dilating dense features is expensive (ResNet-101: 9 layers at OS 16, 78 layers at OS 8); encoder-decoder gives sharp boundaries without dilation (Sec. 1).
- Architecture: DeepLabv3 encoder (256-channel output, OS 16), bilinear x4, concat with 1x1-reduced (48 ch) low-level Conv2 features, two [3x3, 256], bilinear x4 (Sec. 3.1, 4.1, Fig. 2, Tables 1-2). Atrous Eq. 1; atrous separable convolution (Fig. 3); modified Aligned Xception (Sec. 3.2, Fig. 4).
- Assessment: Table 3 (ResNet-101 decoder gains, Multiply-Adds), Table 5 (Xception, separable convolution -33% to -41% Multiply-Adds), Table 6 (VOC test 87.8 / 89.0), Table 7 (Cityscapes val 79.55, test 82.1), trimap gains 4.8% / 5.4% (Sec. 4.4). Failure modes from Sec. 4.3.
- Implementations: the paper links the TensorFlow reference at tensorflow/models research/deeplab; licence must be verified by deep-model-page, not asserted here.
- Caution for authoring: best numbers use COCO and JFT pretraining; ablation tables are VOC val. Table 5 flag-column alignment needs the PDF before quoting individual rows.
- Prerequisites candidates (verified to exist): convolutional-neural-network, convolution.
- Sources to register for references: chen2017-deeplabv3, chen2018-deeplab, he2016-resnet, ronneberger2015-unet, long2015-fcn (all in docs/papers/index.yaml). A research note for chen2017-deeplabv3 would be needed before drawing a DeepLabv3-vs-v3+ comparison.

## UPDATE: ritm-interactive-segmentation
Section: References / complexity paragraph
- It already cites this paper in References item 2 and uses a DeepLabV3+-ResNet-34 baseline (19.17M parameters, 122.28 GFLOPs). Consider adding `chen2018-deeplabv3plus` to `sources.references` once the paper is registered as a source for that page (the note supports the architecture description only, not those RITM numbers).

## UPDATE: hrnet
Section: Remarks / semantic segmentation comparison
- The page compares HRNetV2-W48 against "DeepLabv3+-Xception-71 at 79.6 mIoU" on Cityscapes val. This paper's Table 7(a) reports X-71 at 79.55% (rounds to 79.6) on Cityscapes val (fine train set). The GFLOP figures on the HRNet page come from the HRNet paper, not this one; this paper reports Multiply-Adds only for VOC (Tables 3, 5).

## UPDATE: deeplab-semantic-segmentation
Section: Remarks / relations (proposal only, subject to the Stated-relations confirmation)
- This page is the DeepLab (TPAMI) page; a pointer to DeepLabv3+ as the encoder-decoder extension is available if a page for it is authored.

# Provenance

- Setting, datasets, protocol: Sec. 4 (opening paragraphs), Sec. 4.5.
- Eq. 1 and atrous definition, output stride, DeepLabv3 as encoder, proposed decoder: Sec. 3.1; Fig. 1, Fig. 2, Fig. 3.
- Aligned Xception changes: Sec. 3.2, Fig. 4.
- Decoder design choices and Tables 1-2: Sec. 4.1.
- ResNet-101 results and Table 3: Sec. 4.2.
- Xception pretraining, Table 4, Table 5, JFT/COCO, test set results, failure modes: Sec. 4.3; Table 6.
- Trimap analysis: Sec. 4.4, Fig. 5.
- Cityscapes: Sec. 4.5, Table 7.
- Contributions list: Sec. 1 (final bullet list). Related Work positioning: Sec. 2.
- Source file read: docs/papers/.cache/chen2018-deeplabv3plus.txt (pdftotext, arXiv v3, 22 Aug 2018). Table 5 and Table 2 check-mark columns lose their alignment in this extraction; the affected rows were checked against the PDF (pp. 9, 12).
