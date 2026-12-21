---
title: "NOCS"
date: 2026-12-13
summary: "Category-level 6D pose and size estimation of unseen object instances from one RGB-D image: a Mask R-CNN network with three added heads predicts a Normalized Object Coordinate Space (NOCS) map per instance, and a similarity fit (Umeyama with RANSAC) between that map and the masked depth points gives rotation, translation and scale."
tags: ["deep-learning", "pose-estimation", "dense-prediction"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
prerequisites: [object-pose-estimation, pose-estimation, ransac]
failureModes: []
sources:
  primary: wang2019-nocs
  references:
    - he2017-maskrcnn
    - lin2017-fpn
    - xiang2018-posecnn
    - fischler1981-ransac
  notes: |
    NOCS definition: §3. Soft-L1 loss and symmetric loss L_s: §5.1.1. Pose fitting: §5.2.
    CAMERA and REAL data: §4.1, §4.2, Appendix B. Metrics and baseline: §6. Tables 1 and 2: pp. 7-8.
    Occluded LINEMOD: §6.3. Runtime: Appendix A.
implementations:
  - role: official
    repo: https://github.com/hughw19/NOCS_CVPR2019
    commit: dd58dbf68feede04c3d7bbafeb9212af1a43422f
    framework: tensorflow
    license: MIT
draft: false
---

# Motivation

NOCS takes one RGB-D image and, for each detected object of a known category, outputs a class, an instance mask, and the object's 6D pose together with its size: three rotation, three translation and three scale parameters, visualised as a tight oriented bounding box (§3). The problem is category-level. Instance-level methods such as [PoseCNN](/atlas/posecnn) need the exact CAD model of every test object; here the test instance is unseen, no CAD model of it is available at training or test time, and only the category is known. The named distinction is the Normalized Object Coordinate Space, a shared reference frame in which all instances of a category are aligned, so that a network can predict per-pixel coordinates in it and a similarity fit to the depth points (Umeyama inside RANSAC) recovers the metric pose and size.

# Architecture

**Family & shape.** The CNN is built on the Mask R-CNN framework ([Mask R-CNN](/atlas/mask-rcnn)) with a ResNet50 ([ResNet](/atlas/resnet)) and FPN ([FPN](/atlas/fpn)) backbone; it keeps the class, box and mask heads and adds three heads that predict the $x$, $y$ and $z$ components of the NOCS map, each with a $28 \times 28 \times N$ output per region (§5.1.1). The input is a $640 \times 360$ RGB image; the network does not see depth, which lets RGB-only datasets such as COCO contribute training images (§3, Appendix A). Pose and size do not come from the network: they come from a separate similarity fit that uses the depth map (§5.2).

**Blocks.**

- **NOCS.** A unit cube $\{x, y, z\} \in [0, 1]$. For each category, instances are uniformly scaled so that the diagonal of the tight bounding box has length 1, and are centred in the cube. Orientation is consistent across a category because the paper uses ShapeNetCore models, which are already canonicalised for scale, position and orientation; the paper defines no per-category axis convention of its own (§3, Fig. 2). Each object vertex becomes an $(x, y, z)$ tuple, visualised as an RGB colour, and the NOCS map is the 2D perspective projection of these colours: dense pixel-to-NOCS correspondences, or equivalently a reconstruction of the visible part of the object in the shared frame (§3).
- **Regression versus classification.** The heads either regress the coordinates directly or classify each coordinate into $B$ bins. The paper reports that classification with $B = 32$ performed better than direct regression (§5.1.1). It also expresses an a-priori concern that larger bin counts such as $B = 128, 256$ could introduce more parameters and make training even more challenging; in Table 2, 128 bins still beats regression on REAL275, and the paper finds 32 bins best for pose estimation and 128 bins better on detection (§6.2).
- **Losses.** The class, box and mask heads keep Mask R-CNN's losses. For the NOCS heads the classification variant uses a standard softmax loss and the regression variant the soft-L1 loss below; the symmetric loss $L_s$ is defined as a variant of it (§5.1.1).

:::definition[Soft-L1 NOCS loss]
For $y \in \mathbb{R}^3$ the ground-truth NOCS pixel value, $y^*$ the predicted value and $n$ the number of mask pixels inside the region of interest,

$$L(y, y^*) = \frac{1}{n} \begin{cases} 5\,(y - y^*)^2 & |y - y^*| \le 0.1 \\ |y - y^*| - 0.05 & |y - y^*| > 0.1 \end{cases}$$

The two branches meet at $|y - y^*| = 0.1$, where both equal $0.05$ and both have slope 1.
:::

:::definition[Symmetric loss $L_s$]
The NOCS representation does not itself account for symmetry. The paper defines a symmetry axis for each training category and a set $\theta$ of pre-defined rotations about it ($\theta = \{0^\circ\}$ alone for non-symmetric objects); the ground-truth NOCS map is rotated $|\theta|$ times about that axis, giving maps $\tilde y_1, \dots, \tilde y_{|\theta|}$, and the loss is the minimum over them,

$$L_s = \min_{i = 1, \dots, |\theta|} L(\tilde y_i, y^*), \qquad |\theta| \le 6.$$

For a square-topped cuboid the paper's rotations are $\theta \in \{0, 90, 180, 270\}$ degrees. The paper does not say which categories are treated as symmetric in training (§5.1.1).
:::

**Pose and size recovery.** At test time the instance mask applied to the depth map gives a metric point cloud $P_m$; the predicted NOCS map gives the normalised points $P_n$ for the same pixels. The scale, rotation and translation that map $P_n$ to $P_m$, a 7-degree-of-freedom similarity, are estimated with the Umeyama algorithm, with [RANSAC](/atlas/ransac) for outlier removal (§5.2). The paper gives no RANSAC threshold, iteration count or inlier criterion, and does not say how the three box dimensions are obtained from Umeyama's single uniform scale.

**Training.** The network is initialised from COCO (ResNet50, RPN and FPN). Optimisation is SGD with batch size 2, initial learning rate 0.001, momentum 0.9 and weight decay $10^{-4}$, in three stages: 10K iterations for the heads, RPN and FPN only; then 3K iterations with ResNet50 layers below level 4 frozen; then 70K iterations with layers below level 3 frozen; the learning rate is divided by 10 at each stage switch (§5.1.1). Minibatches are sampled 60% from CAMERA, 20% from COCO and 20% from REAL; COCO images carry no NOCS loss and give weak supervision to the class, box and mask heads only (§6.1).

**Datasets.** The paper introduces a mixed-reality data generation technique: synthetic ShapeNetCore objects are composited into real tabletop images, placed on detected supporting planes so that they appear in plausible context (§4.1). This yields the CAMERA dataset of 300K composited images, 25K of them for validation, built from 1085 object instances of six categories (bottle, bowl, camera, can, laptop, mug) plus a distractor category, 184 of the instances held out for validation. The REAL dataset has 8K real frames (4300 train, 950 validation, 2750 test) in 18 scenes (7, 5 and 6 per split) with 42 object instances, captured with a Structure Sensor (§4.2, Appendix B). The evaluation sets are named CAMERA25 and REAL275 in the paper's tables.

**Metrics.** Mean average precision (mAP) at 3D IoU thresholds of 25% and 50% (3D25, 3D50) and at joint $n$ degrees, $m$ cm thresholds, with a detection threshold of 10% box overlap (§6). For symmetric categories (bottle, bowl, can) the predicted box may rotate freely about the vertical axis without penalty. A mug is treated as symmetric in evaluation when its handle is not visible, determined by an external handle-detection method on CAMERA data and by manual annotation on real data (§6, Metrics).

**Results.** Baseline: a Mask R-CNN trained on the same data without the NOCS heads, whose masked point cloud is aligned by ICP to one randomly chosen model of the same category; it reaches 43.8 mAP at 3D50 and 0.8 mAP at $(5^\circ, 5\,\mathrm{cm})$ on REAL275 (§6, Baselines; §6.1). The following are Table 2 values (mAP; columns 3D25, 3D50, $(5^\circ, 5\,\mathrm{cm})$, $(10^\circ, 5\,\mathrm{cm})$, $(10^\circ, 10\,\mathrm{cm})$). Table 2 names its rows only by head and loss: Reg. is the regression network trained with the soft-L1 loss, Reg. w/o Sym. the same without the symmetric loss, and 32 or 128 bins the classification networks; neither the caption nor §6.2 states the training data.

| Dataset | Table 2 row (head, loss) | 3D25 | 3D50 | $5^\circ$, 5 cm | $10^\circ$, 5 cm | $10^\circ$, 10 cm |
|---|---|---|---|---|---|---|
| REAL275 | 32 bins | 84.8 | 78.0 | 10.0 | 25.2 | 25.8 |
| REAL275 | 128 bins | 84.9 | 80.5 | 9.5 | 26.7 | 26.7 |
| REAL275 | Regression, without symmetric loss | 82.7 | 73.8 | 1.3 | 9.1 | 9.3 |
| CAMERA25 | 32 bins | 91.1 | 83.9 | 40.9 | 64.6 | 65.1 |
| CAMERA25 | Regression, without symmetric loss | 86.6 | 79.9 | 14.7 | 38.5 | 40.0 |

Table 1 gives the regression network trained on CAMERA, COCO and REAL on REAL275: 79.6 (3D25), 72.4 (3D50), 8.1 $(5^\circ, 5\,\mathrm{cm})$ and 23.4 $(10^\circ, 5\,\mathrm{cm})$. The same regression network trained on CAMERA only (Table 1, first row) reaches 3.4 at $(5^\circ, 5\,\mathrm{cm})$ on REAL275, On CAMERA25, §6.1 reports 83.9 at 3D50 and 40.9 at $(5^\circ, 5\,\mathrm{cm})$ for the network trained on CAMERA only; these are the figures of Table 2's CAMERA25 32-bin row.

**Occluded LINEMOD.** To test instance-level pose, the paper uses Occluded LINEMOD (9 instances with CAD models, 1214 images). Following the protocol of earlier work, the network is trained on a random 15% of the dataset plus 15000 synthetic images generated by the §4 technique. The 32-bin network reaches a detection rate of 94.7%, 88.4 mAP at 3D50, 13.9 at $(5^\circ, 5\,\mathrm{cm})$ and 33.5 at $(10^\circ, 5\,\mathrm{cm})$, and the paper reports 30.2% for its network on the 2D projection metric at 5 pixels (§6.3). The PoseCNN figures in this comparison (1.7% mAP without iterative refinement; 17.2% on the 2D projection metric) are quoted from the DeepIM paper, not re-run by the NOCS authors.

**Complexity.** The paper reports about 4 frames per second on an Intel Xeon Gold 5122 with a Titan Xp, as 210 ms for the network plus 34 ms for the Umeyama alignment, in Keras/TensorFlow on Matterport's Mask R-CNN (Appendix A).

# Implementations

Official TensorFlow release by the paper's authors.

# Assessment

**Novelty.**

- Defines category-level 6D pose and size estimation of unseen instances and solves it with a shared canonical coordinate space, the NOCS, rather than per-instance CAD models (§1, §3).
- Adds three coordinate heads to Mask R-CNN so that one network jointly predicts class, mask and NOCS map for multiple objects (§5.1.1).
- Introduces a symmetry-aware loss $L_s$ that takes the minimum over rotations about a symmetry axis (§5.1.1).
- Contributes the CAMERA mixed-reality dataset and the annotated REAL dataset (§4).

**Strengths.**

- Recovers metric size as well as pose for unseen instances, with an Umeyama similarity fit inside RANSAC on top of a single forward pass (§5.2).
- The symmetric loss matters on real data: REAL275 mAP at $(5^\circ, 5\,\mathrm{cm})$ is 1.3 without it for the regression network, against 8.1 with it (Table 2; Table 1).
- On Occluded LINEMOD, trained as described above, the 32-bin network reaches 13.9 mAP at $(5^\circ, 5\,\mathrm{cm})$ and 33.5 at $(10^\circ, 5\,\mathrm{cm})$, which the paper contrasts with the 1.7% mAP it quotes from the DeepIM paper for PoseCNN without iterative refinement (§6.3).

**Limitations.**

- Depth is required for metric pose and size; the paper lists estimating them from RGB alone as future work (§6).
- Pose estimation is conditioned on the detected region and predicted category, which may be wrong (§6).
- Categories must have consistent canonical frames across instances; the method relies on ShapeNetCore's canonicalisation (§3).
- Strict thresholds remain hard on real data: 10.0 mAP at $(5^\circ, 5\,\mathrm{cm})$ on REAL275 for the 32-bin network, against 40.9 on CAMERA25 (Table 2).
- Failure modes reported on real data are missed detections, wrong classification and inconsistent predicted coordinate maps (Appendix C).
- The paper gives no RANSAC parameters, so the fitting stage cannot be reproduced from the text alone.

# References

1. H. Wang, S. Sridhar, J. Huang, J. Valentin, S. Song, L. J. Guibas. *Normalized Object Coordinate Space for Category-Level 6D Object Pose and Size Estimation.* CVPR, 2019. [arXiv 1901.02970](https://arxiv.org/abs/1901.02970)
2. K. He, G. Gkioxari, P. Dollár, R. Girshick. *Mask R-CNN.* ICCV, 2017. [arXiv 1703.06870](https://arxiv.org/abs/1703.06870)
3. T.-Y. Lin, P. Dollár, R. Girshick, K. He, B. Hariharan, S. Belongie. *Feature Pyramid Networks for Object Detection.* CVPR, 2017. [arXiv 1612.03144](https://arxiv.org/abs/1612.03144)
4. Y. Xiang, T. Schmidt, V. Narayanan, D. Fox. *PoseCNN: A Convolutional Neural Network for 6D Object Pose Estimation in Cluttered Scenes.* RSS, 2018. [arXiv 1711.00199](https://arxiv.org/abs/1711.00199)
5. M. A. Fischler, R. C. Bolles. *Random Sample Consensus: A Paradigm for Model Fitting with Applications to Image Analysis and Automated Cartography.* Communications of the ACM, 1981. [dl.acm.org](https://dl.acm.org/doi/pdf/10.1145/358669.358692)
