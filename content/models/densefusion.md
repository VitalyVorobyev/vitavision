---
title: "DenseFusion"
date: 2026-12-13
summary: "RGB-D 6D pose estimator for known objects: per-pixel colour and point-cloud embeddings are fused with a global feature, each fused pixel regresses a pose and a confidence, and a learned residual network refines the highest-confidence pose without ICP."
tags: ["deep-learning", "pose-estimation"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: hybrid
prerequisites: [object-pose-estimation, pose-estimation]
failureModes: []
sources:
  primary: wang2019-densefusion
  references:
    - xiang2018-posecnn
    - besl1992-icp
  notes: |
    Pipeline: §3.1, Fig. 2 (p. 3); Fig. 3 (p. 5). Losses: Eq. 1, Eq. 2, Eq. 3 (§3.5), w = 0.01 (§4.3).
    Refinement composition Eq. 4 (§3.6); 2 iterations in all experiments (§4.3).
    Embeddings 128-d, ResNet-18 + 4 up-sampling layers, 4 FC refinement layers (§4.3).
    Results: Table 1 (YCB-Video, p. 6), Table 2 (LineMOD, p. 8), Table 3 (runtime, p. 8); grasping §4.7.
    Cache is the arXiv preprint (v1, 11 pages with supplement).
implementations:
  - role: official
    repo: https://github.com/j96w/DenseFusion
    commit: f7af2d99a38890183fe1c97d84f6bf1488a175f5
    framework: pytorch
    license: MIT
draft: false
---

# Motivation

Takes one RGB-D frame of a scene containing objects with known 3D models, and the camera intrinsics, segments the objects with a first-stage segmentation network (§3.1–3.2), and outputs one 6D pose $[R|t] \in SE(3)$ per object instance in the camera frame. The distinguishing property is dense, pixel-wise fusion: each 3D point of the masked depth cloud is paired with the colour feature of its pixel, every fused pair is enriched with a global feature of the segment, and every pair regresses its own pose together with a confidence score. Refinement is a second network inside the model instead of an ICP post-processing step (§1, §3).

# Architecture

**Family & shape.** Two-stage pipeline (§3.1, Fig. 2). Stage 1 is semantic segmentation; the paper reuses the segmentation network of [PoseCNN](/atlas/posecnn) (§3.2). For each segmented object, the masked depth pixels converted to a point cloud and an image crop of the mask's bounding box enter stage 2. Stage 2 has four parts: (a) a fully convolutional colour embedding network, (b) a PointNet-based geometric embedding network, (c) a pixel-wise fusion network that outputs a pose and a confidence per fused feature, and (d) an iterative refinement module. The image encoder is a ResNet-18 followed by 4 up-sampling layers (§4.3; see [ResNet](/atlas/resnet)).

**Blocks.**

- Colour embedding: maps each pixel of the $H \times W \times 3$ crop to a $d_{rgb}$-dimensional feature (§3.3).
- Geometric embedding: a PointNet variant, an MLP followed by average pooling in place of the usual max pooling, maps each point of the masked cloud to a $d_{geo}$-dimensional feature. Both embeddings are 128-dimensional (§3.3, §4.3).
- Dense fusion (§3.4): the intrinsics associate each point with its pixel; the geometric and colour features of each pair are concatenated, passed through a further network and reduced by a symmetric function to a fixed-size global feature. Each dense pixel feature is enriched with this global feature. A final network predicts one pose per fused pixel feature, giving $P$ predicted poses and a confidence $c_i$ for each. The output is the pose with the highest confidence (§3.5).
- Refinement (§3.6, Fig. 3): the previous pose estimate is treated as an estimate of the object's canonical frame and the input cloud is transformed into it, so the transformed cloud implicitly encodes the estimated pose. The network, reusing the image feature embedding of the main network and redoing dense fusion with geometric features of the transformed cloud, predicts a residual pose from a global feature of the fused pixel features, using 4 fully connected layers (§4.3). After $K$ iterations the final pose is the composition (Eq. 4)

$$\hat p = [R_K|t_K]\cdot[R_{K-1}|t_{K-1}]\cdots[R_0|t_0].$$

The residual estimator can be trained jointly with the main network, but joint training starts only after the main network has converged, because early predictions are too noisy (§3.6). All experiments use 2 refinement iterations (§4.3).

:::definition[Per-pixel pose loss]
For the pose $[\hat R_i|\hat t_i]$ predicted from the $i$-th dense pixel, with $x_j$ one of $M$ randomly selected model points and $[R|t]$ the ground truth, the loss for asymmetric objects is the mean distance between corresponding model points under the two poses (Eq. 1).

$$L^{p}_{i} = \frac{1}{M}\sum_j \left\| (R x_j + t) - (\hat R_i x_j + \hat t_i) \right\|$$
:::

For symmetric objects the loss uses the closest point instead (Eq. 2), so the objects must be identified before training (§3.5).

$$L^{p}_{i} = \frac{1}{M}\sum_j \min_{0<k<M} \left\| (R x_j + t) - (\hat R_i x_k + \hat t_i) \right\|$$

:::definition[Confidence-weighted loss]
Over $N$ randomly sampled dense-pixel features out of the $P$ elements of the segment, with a balancing weight $w$ (Eq. 3). A low confidence lowers the pose term but is penalised by $-w \log c_i$, and the reverse holds for a high confidence.

$$L = \frac{1}{N}\sum_i \left( L^{p}_{i}\, c_i - w \log(c_i) \right), \qquad w = 0.01$$
:::

**Training.** Datasets: YCB-Video, with 80 training videos plus the 80,000 synthetic images released with PoseCNN, tested on 2,949 key frames from 12 videos (21 objects); and LineMOD (13 objects) with the split of prior learning-based work and no synthetic data (§4.1). $w = 0.01$ was chosen by empirical evaluation (§4.3). The paper does not state the optimiser, learning rate, number of epochs, $M$, $N$, crop size, or how the network keeps $c_i$ positive inside the logarithm, and gives no sensitivity study for $w$.

Metrics (§4.2): ADD-S, the mean distance from each model point under the estimated pose to its closest point on the model under the ground-truth pose, reported as the area under the ADD-S curve (AUC, maximum threshold 0.1 m) and as the percentage of predictions with ADD-S below 2 cm. On LineMOD, ADD is used for non-symmetric objects and ADD-S for the two symmetric objects, eggbox and glue. The symmetric YCB objects are the bold names of Table 1: bowl, wood block, large clamp, extra large clamp and foam brick (5 of 21).

Results on YCB-Video (Table 1), mean over 21 objects with the same segmentation masks as PoseCNN for all methods, AUC / ADD-S below 2 cm:

| method | AUC | below 2 cm |
|---|---|---|
| PointFusion | 83.9 | 74.1 |
| PoseCNN+ICP | 93.0 | 93.2 |
| Ours (single) | 88.2 | 87.9 |
| Ours (per-pixel) | 91.2 | 95.3 |
| Ours (iterative) | 93.1 | 96.8 |

"Single" is dense fusion with one prediction from the global feature, "per-pixel" adds a pose per fused pixel, and "iterative" adds refinement; PointFusion is global fusion by concatenation (§4.4). Per-object rows show PoseCNN+ICP ahead of Ours (iterative) on AUC for several objects, for example sugar box 98.2 against 97.5 and mustard bottle 98.6 against 97.2. Refinement helps most on bowl, where ADD-S below 2 cm rises from 69.5 (per-pixel) to 98.8 (iterative) (Table 1). The paper's text states that Ours (iterative) outperforms PoseCNN+ICP by 3.5% on the ADD-S below 2 cm metric; the table gives 96.8 against 93.2, and the mean AUC differs by 0.1 point (§4.5).

On LineMOD (Table 2), ADD, with the accuracy threshold behind these percentages not stated in the paper, the means over 13 objects are 62.7 (BB8 with refinement), 88.6 (PoseCNN+DeepIM), 64.7 (Implicit+ICP), 79 (SSD-6D+ICP), 73.7 (PointFusion), 86.2 (Ours, per-pixel) and 94.3 (Ours, iterative). The first two are RGB-only methods, the others use depth (§4.6).

**Complexity.** Runtime on YCB-Video (Table 3, seconds per frame, hardware not stated): PoseCNN+ICP takes 0.03 for segmentation, 0.17 for pose estimation and 10.4 for ICP, 10.6 in total; DenseFusion takes 0.03 for segmentation, 0.02 for pose estimation and 0.01 for refinement, 0.06 in total. The paper states a speed-up of approximately 200 times and about 16 FPS for about 5 objects per frame (§4.5); the table totals give a ratio of about 177. Parameter count and FLOPs are not reported.

# Implementations

The authors' PyTorch repository provides the DenseFusion and iterative refinement models and a vanilla SegNet segmentation model; the ROS code of the grasping experiment is not included.

# Assessment

**Novelty.**

- Fuses colour and geometry per pixel through a learned embedding space instead of a single global concatenation (contrast to PointFusion, the closest prior work by the paper's account).
- Predicts a pose and a self-supervised confidence for every fused pixel feature and outputs the most confident one; the confidence mechanism is stated to be inspired by PointFusion (§3.4).
- Replaces the ICP post-processing step with a refinement network inside the model that can be trained jointly with the main network (§3, §3.6; ICP as in the paper's reference to Besl and McKay).

**Strengths.**

- Mean ADD-S below 2 cm of 96.8 on YCB-Video against 93.2 for PoseCNN+ICP under the same masks, and 94.3 mean ADD on LineMOD against 88.6 for PoseCNN+DeepIM (Tables 1 and 2).
- Runtime 0.06 s per frame against 10.6 s for PoseCNN+ICP (Table 3).
- Under increasing occlusion (Fig. 5) the accuracy of the per-pixel and iterative variants decreases by about 2% overall, against a larger drop for PointFusion and PoseCNN+ICP (§4.5).
- Grasping on a Toyota HSR with an Asus Xtion RGB-D sensor, with the model trained on YCB-Video without fine-tuning (the training camera was a Kinect v2): 73% of 60 grasp attempts on five YCB objects succeeded, 12 attempts per object; banana succeeded 7 of 12 times. The objects were placed in four random locations and three random orientations, including partial occlusion; configurations with objects lying on top of each other were excluded (picking order not optimised). The paper offers as one possible reason for the banana failures that the physical banana used was plain yellow and not exactly the dataset object, which hinders orientation estimation (§4.7, §6.2).

**Limitations.**

- Requires depth, known camera intrinsics, a 3D model of every object and a separate first-stage semantic segmentation (PoseCNN's architecture; on YCB-Video, PoseCNN's masks) whose masks bound the input; symmetric objects must be identified before training (§3.5).
- Large clamp and extra large clamp are the two lowest AUC rows of Table 1 for every variant (Ours (iterative): 72.9 and 69.8).
- No ablation of $w$, the number of refinement iterations or the embedding dimension is reported, and the paper has no limitations section.
- The paper compares only on YCB-Video and LineMOD; unknown objects, category-level estimation and RGB-only input are not tested.
- For the choice between this model and PoseCNN, see [When to choose PoseCNN over DenseFusion](/atlas/posecnn#when-to-choose-posecnn-over-densefusion).

# References

1. C. Wang, D. Xu, Y. Zhu, R. Martín-Martín, C. Lu, L. Fei-Fei, S. Savarese. *DenseFusion: 6D Object Pose Estimation by Iterative Dense Fusion.* CVPR, 2019. [arXiv:1901.04780](https://arxiv.org/pdf/1901.04780)
2. Y. Xiang, T. Schmidt, V. Narayanan, D. Fox. *PoseCNN: A Convolutional Neural Network for 6D Object Pose Estimation in Cluttered Scenes.* RSS, 2018. (segmentation network, YCB-Video benchmark, ADD-S)
3. P. J. Besl, N. D. McKay. *A Method for Registration of 3-D Shapes.* IEEE TPAMI, 1992. (ICP)
