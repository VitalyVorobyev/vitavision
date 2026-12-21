---
title: "DOPE"
date: 2026-12-13
summary: "Single-RGB-image 6-DoF pose estimation of known household objects: a six-stage fully convolutional network predicts belief maps for the projected 3D bounding-cuboid vertices and centroid plus vertex-to-centroid vector fields, PnP recovers the pose, and training uses only synthetic domain-randomised and photorealistic images."
tags: ["deep-learning", "pose-estimation", "keypoint-detection", "dense-prediction"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
prerequisites: [object-pose-estimation, pose-estimation, pinhole-camera-model]
failureModes: []
sources:
  primary: tremblay2018-dope
  references:
    - xiang2018-posecnn
    - lepetit2009-epnp
    - simonyan2014-vgg
  notes: |
    Two-step design, network (first ten VGG-19 layers, 512 to 256 to 128 reduction, six stages, 9 belief maps, 16 vector-field channels, 153 = 128 + 16 + 9, w/8 x h/8 outputs): Sections 2, 2.1.
    Peak extraction, greedy vertex-to-centroid assignment, PnP with at least four vertices: Section 2.2. Synthetic data: Section 2.3. Loss, ground-truth maps, augmentation, schedule: Section 3.2.
    Per-object ADD AUC: Fig. 2 legends (PDF p. 6), Section 3.3. Stage ablation: Fig. 4 (PDF p. 7). Dataset-size ablation: Section 3.5. Robot trials: Section 3.6. Limitations: Sections 3.3, 5.
    Cache is the arXiv v1 preprint (1809.10790v1, CoRL 2018).
implementations:
  - role: official
    repo: https://github.com/NVlabs/Deep_Object_Pose
    commit: 035f8e75d6ab20a33425c5364a8a3481a6c99bc6
    framework: pytorch
    license: "NVIDIA Source Code License (non-commercial: research or evaluation only)"
draft: false
---

# Motivation

Takes one RGB image of a scene with known rigid household objects and outputs, for each detected instance, the translation and rotation of the object with respect to the camera, in near real time and without depth (Abstract, §1, §2.2). Camera intrinsics and the dimensions of each object's 3D bounding cuboid are required at test time (§2.2, §5). Multiple instances of one object type in a frame are handled (§2.1, §3.1). Two design decisions define the method: a two-step pipeline in which a network predicts only 2D image coordinates and a standard PnP algorithm lifts them to a pose (§2), and training on synthetic images alone, with no real images and no post-refinement (§2.3, §3.2, §4). The page follows the arXiv v1 preprint.

# Architecture

**Family & shape.** Fully convolutional multistage network "inspired by convolutional pose machines" (§2.1), followed by a non-learned extraction and PnP stage. The input is an RGB image of size $w \times h \times 3$ ($w = 640$, $h = 480$ in the experiments). Image features are the first ten layers of ImageNet-pretrained VGG-19 (see [VGG](/atlas/vgg)); two $3 \times 3$ convolutions reduce the feature dimension from 512 to 256 and from 256 to 128 (§2.1).

**Blocks.**

- **Stage 1.** Three $3 \times 3 \times 128$ layers and one $1 \times 1 \times 512$ layer, followed by either a $1 \times 1 \times 9$ layer (belief maps) or a $1 \times 1 \times 16$ layer (vector fields) (§2.1).
- **Stages 2 to 6.** Identical to the first stage except that the input has 153 channels ($128 + 16 + 9 = 153$: image features plus the previous stage's vector fields and belief maps) and each stage uses five $7 \times 7 \times 128$ layers and one $1 \times 1 \times 128$ layer before the $1 \times 1 \times 9$ or $1 \times 1 \times 16$ layer. All stages have size $w/8 \times h/8$ with ReLU activations; six stages in total (§2.1).
- **Outputs.** Nine belief maps: the 8 projected vertices of the object's 3D bounding cuboid plus the centroid. Sixteen vector-field channels, i.e. eight 2D vector fields giving the direction from each vertex to the centroid, described as similar to [PoseCNN](/atlas/posecnn)'s (§2.1). For a $640 \times 480$ input the output maps are $80 \times 60$ (arithmetic from $w/8 \times h/8$).

**Pose recovery (§2.2).** Local peaks above a threshold are extracted from the belief maps. Vertices are assigned to centroids greedily: the vector field at a detected vertex is compared with the direction from the vertex to each centroid, and the vertex is assigned to the closest centroid within an angular threshold of the vector. The paper gives no values for the peak or angular thresholds. A standard perspective-n-point algorithm, cited in the paper as [EPnP](/atlas/epnp), then recovers the pose from the detected vertices, the intrinsics and the object dimensions, using all detected vertices provided at least four are found. The paper states no RANSAC or refinement around this PnP call. Because the network predicts image coordinates and not the pose, the paper argues the method can run on a camera with different intrinsics without retraining, whereas directly regressing the pose bakes the intrinsics into the weights (§4).

**Training.**

- **Loss.** L2 on the belief maps and vector fields at the output of every stage, "to avoid the vanishing gradients problem" (§3.2).
- **Targets.** Belief maps are 2D Gaussians at the vertex locations with $\sigma = 2$ pixels. Vector fields hold the normalised $x$ and $y$ components of the vector toward the object centroid, set only within a 3-pixel radius of each ground-truth vertex and zero elsewhere; if more than one vertex lies in the radius, one is chosen at random (§3.2).
- **Data.** Synthetic only, rendered with the NDDS plugin for Unreal Engine 4: non-photorealistic domain-randomised (DR) images, a separate set of about 60k frames per object, and photorealistic images, one set of about 60k frames shared by all objects, mixed during training (about 120k images per object, §3.3). The photorealistic set covers 21 household YCB objects (§2.3, §3.2). With one dataset kept at 100% and the other reduced in 10% steps, performance is comparable as long as at least 40% of the reduced dataset is included (§3.5).
- **Augmentation and optimiser.** Gaussian noise ($\sigma = 2.0$), random contrast ($\sigma = 0.2$) and brightness ($\sigma = 0.2$); Adam with learning rate 0.0001, batch size 128, 60 epochs; PyTorch v0.4; trained on 4 P100 or V100 GPUs and tested on a Titan X (§3.2).

**Results.** ADD accuracy-threshold curve, area under the curve (AUC), on the YCB-Video test set of 2,949 frames, five objects (§3.1, §3.3). Values are read from the Fig. 2 legends (PDF p. 6) and not from the text. The PoseCNN column is the public PoseCNN model trained on real plus synthetic images; the last column is PoseCNN trained on the paper's synthetic data.

| object | DOPE DR+photo | DOPE DR | DOPE photo | PoseCNN | PoseCNN (synthetic) |
|---|---|---|---|---|---|
| 003 cracker box | 55.92 | 10.37 | 16.94 | 51.51 | 0.00 |
| 004 sugar box | 75.69 | 63.22 | 52.73 | 68.53 | 2.82 |
| 005 tomato soup can | 76.06 | 70.20 | 49.72 | 66.07 | 23.16 |
| 006 mustard bottle | 81.94 | 24.28 | 58.36 | 79.70 | 6.23 |
| 010 potted meat can | 39.38 | 24.84 | 34.95 | 59.55 | 10.05 |

DOPE trained on the DR+photo mix has higher AUC on 4 of the 5 objects and better results at thresholds below 2 cm, about the graspability error limit of the Baxter gripper (§3.3, §3.6). Two conditions qualify the comparison. The PoseCNN column agrees to within 0.2 with PoseCNN's own RGB-only ADD AUC without ICP (xiang2018-posecnn Table II: 51.7, 68.6, 66.0, 79.9, 59.6); the DOPE paper does not state whether ICP was used, so this follows from the numbers. PoseCNN's real training images come from other YCB-Video sequences, captured by the same camera under similar conditions as the test data (§3.3).

Dataset-size ablation on the sugar box (§3.5): with DR data only, 2k images give AUC 0.25, 10k give 54.22, performance saturates around 100k (60.6), and the best is at 300k (66.64); with photorealistic data only the best is at 600k (62.94). The DR+photo mix reaches 75.69 (Fig. 2 legend).

Stage ablation on the sugar box (Fig. 4, PDF p. 7), AUC and time per frame including object extraction and PnP:

| stages | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| AUC | 46.44 | 59.61 | 67.52 | 70.59 | 73.98 | 75.69 |
| time (ms) | 57 | 88 | 124 | 165 | 202 | 232 |

The plot panel is titled "004_sugar_box". The test GPU stated in §3.2 is a Titan X; the Fig. 4 table does not name its hardware.

Robot grasping (§3.6): a Baxter robot, 12 trials per object (4 locations by 3 orientations), top-down grasp, no closed-loop servoing. Successes: 10 (cracker box), 10 (potted meat can), 11 (mustard bottle), 11 (sugar box), 7 (soup can; 9 with the can lying on its side). The paper names three error sources: the pose estimation algorithm, camera-to-robot mis-calibration, and imprecise robot control, the last of which "appears to play a disproportionate role" (anecdotal per the paper).

**Complexity.** Six stages run at 232 ms per frame including extraction and PnP, one stage at 57 ms (Fig. 4). Parameter count and FLOPs are not reported.

# Implementations

Official PyTorch release from NVlabs. The `license.md` at the pinned commit is the NVIDIA Source Code License, whose use limitation (Section 3.3) restricts the Work and derivative works to non-commercial use, defined as research or evaluation purposes only; NVIDIA and its affiliates may use it commercially. The page records that licence string as read from the file, and it is not an open-source licence.

# Assessment

**Novelty.**

- Single-shot network that predicts the projected cuboid vertices and centroid as belief maps with vertex-to-centroid vector fields, followed by PnP, with no post-alignment (§1, §2).
- Trains on synthetic images only, mixing non-photorealistic domain-randomised and photorealistic data, and reports performance comparable to a network trained on real data on five YCB-Video objects (§1, §3.3).
- Uses PnP on predicted image coordinates, so that intrinsics are not baked into the network weights (§4).

**Strengths.**

- ADD AUC higher than PoseCNN on 4 of 5 YCB-Video objects, for example 75.69 against 68.53 on the sugar box and 81.94 against 79.70 on the mustard bottle (Fig. 2 legends, 2018).
- Mixing the two synthetic sources outperforms either alone on every object in the table, for example 55.92 against 10.37 (DR) and 16.94 (photo) on the cracker box (Fig. 2 legends).
- Accuracy increases with the number of stages, from 46.44 at one stage to 75.69 at six (Fig. 4).
- Grasp success of 10 or 11 of 12 top-down grasps on four objects placed amid clutter (§3.6).

**Limitations.**

- Potted meat can: AUC 39.38 against PoseCNN's 59.55; the synthetic data "does not properly model the highly reflective metallic material" of the can top, and the failures occur in severely occluded frames where only the top is visible (§3.3, Fig. 2 legend).
- Extreme-lighting videos: all objects detected except the severely occluded soup can and three dark cans (Fig. 3 caption).
- Symmetric objects are not handled; the paper states no mechanism and lists it as further research (§5).
- A pose requires at least four detected vertices, known intrinsics and known cuboid dimensions (§2.2, §5).
- Round objects under top-down grasps: soup can 7 of 12 trials (§3.6).
- No refinement beyond PnP (§5). The values of the peak and angular thresholds are not stated.
- The PoseCNN comparison covers 5 of the 21 YCB objects and is against PoseCNN results that match its RGB-only figures (the DOPE paper does not say whether ICP was used), with PoseCNN trained on real images from the test camera and DOPE on synthetic data only.
- The official code and the NVIDIA Source Code License restrict use to research or evaluation purposes.
- For the choice between this model and PoseCNN, see [When to choose PoseCNN over DOPE](/atlas/posecnn#when-to-choose-posecnn-over-dope).

# References

1. J. Tremblay, T. To, B. Sundaralingam, Y. Xiang, D. Fox, S. T. Birchfield. *Deep Object Pose Estimation for Semantic Robotic Grasping of Household Objects.* CoRL, 2018. [arXiv:1809.10790](https://arxiv.org/pdf/1809.10790)
2. Y. Xiang, T. Schmidt, V. Narayanan, D. Fox. *PoseCNN: A Convolutional Neural Network for 6D Object Pose Estimation in Cluttered Scenes.* RSS, 2018. (baseline)
3. V. Lepetit, F. Moreno-Noguer, P. Fua. *EPnP: An Accurate O(n) Solution to the PnP Problem.* IJCV, 2009. (PnP stage)
4. K. Simonyan, A. Zisserman. *Very Deep Convolutional Networks for Large-Scale Image Recognition.* ICLR, 2015. (VGG-19 backbone)
