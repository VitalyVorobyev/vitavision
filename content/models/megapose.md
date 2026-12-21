---
title: "MegaPose"
date: 2026-12-13
summary: "6D pose of objects unseen in training from a CAD model given only at test time: a coarse network scores rendered pose hypotheses, a render-and-compare refiner fed with four rendered views of the CAD model updates the best one, both trained on 2 million synthetic images; RGB or RGB-D input."
tags: ["deep-learning", "pose-estimation"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: cnn
prerequisites: [object-pose-estimation, pose-estimation]
failureModes: []
relations:
  - type: compared_with
    target: foundationpose
    confidence: medium
    caution: "FoundationPose needs RGB-D; it beats MegaPose-RGBD 83.3 vs 58.6 mean AR on LM-O, T-LESS, YCB-V (Mask R-CNN detections). MegaPose also runs on RGB alone, so not a generalisation."
sources:
  primary: labbe2022-megapose
  references:
    - labbe2020-cosypose
    - drost2010-ppf
    - hodan2018-bop
    - wen2024-foundationpose
  notes: |
    Setting, coarse model, refiner, network: §3, §3.1, Fig. 2. Training data and perturbation: §3.2. Pose update: App. A. Loss: App. B. Depth normalisation: App. C.
    Hypothesis generation: App. D. Training hardware: App. E. Results: Tables 1-4 (§4.2, §4.3, App. F). Runtimes: §4.2, §4.4, App. F. Failure modes: §4.4, App. H, App. I.
    Cache is the arXiv v1 preprint (2212.06870v1, CoRL 2022); the page follows it.
implementations:
  - role: official
    repo: https://github.com/megapose6d/megapose6d
    commit: f3b8e1247f133f3d098833a251b8f2d744c03e1f
    framework: pytorch
    license: Apache-2.0
draft: false
---

# Motivation

Estimates the 6D pose $\mathcal{T}_{CO}$ of an object, the pose of the object frame $O$ expressed in the camera frame $C$, when the object is **novel**: unseen during training and known only through a CAD model that arrives at inference time. Inputs are one RGB or RGB-D image, a 2D detection of the object and its CAD model; if depth is present, the RGB and depth images are concatenated before entering the network. The output is a 6D pose, and no category information is used. Camera intrinsics are known (App. A, D), and detection is left to an external detector (§3). Object symmetries are not assumed known (§1, App. B).

The paper's argument is that per-object training is unaffordable when CAD models arrive only at test time, and that methods with non-learned stages (hypothesis generation, PnP, ICP) cannot benefit from large-scale training (§1). The pipeline follows [CosyPose](/atlas/cosypose) and DeepIM: detection, coarse pose estimation, then iterative render-and-compare refinement. The paper states that it extends this approach to objects unseen at training time, reusing CosyPose's pose update and loss (without symmetry information) and its RGB augmentation, with a new coarse model, a new refiner and new training data (§1, §3.2, App. A, B). The page follows the arXiv v1 preprint (CoRL 2022).

# Architecture

**Family & shape.** Two networks, a coarse model and a refiner, each a ResNet-34 backbone followed by spatial average pooling and one fully connected layer (§3.1; see [ResNet](/atlas/resnet)). The pose of a novel object depends on its shape and on its CAD coordinate system, so these are given to the networks as input, by rendering the CAD model, instead of being absorbed in the weights (§3.1, Fig. 2).

**Refiner.** The input is the observed crop $I_o$ and renderings of the object: one at the current pose estimate $\mathcal{T}^k_{CO}$ and three further viewpoints, four views in total, chosen so that "the anchor point O projects to the image center"; from the rays through the image centres the network can infer the anchor point (§3.1, Fig. 2(b), §4.3). Optionally, depth and surface-normal channels are rendered, in addition to colour (§3.1). The network outputs 9 values: $v_x, v_y, v_z$ for the translation update and two 3-vectors $e_1, e_2$ for the rotation update. With $f^C_x, f^C_y$ the focal lengths of the virtual camera of the cropped image, the update is the one of DeepIM and CosyPose (App. A, Eq. 1-4):

$$x^{k+1}_{\mathcal O} = \Big(\tfrac{v_x}{f_x^C} + \tfrac{x^k_{\mathcal O}}{z^k_{\mathcal O}}\Big) z^{k+1}_{\mathcal O},\quad y^{k+1}_{\mathcal O} = \Big(\tfrac{v_y}{f_y^C} + \tfrac{y^k_{\mathcal O}}{z^k_{\mathcal O}}\Big) z^{k+1}_{\mathcal O},\quad z^{k+1}_{\mathcal O} = v_z\, z^k_{\mathcal O},\quad R^{k+1}_{CO} = R(e_1,e_2)\,R^{k}_{CO}$$

$R(e_1,e_2)$ is obtained by orthogonalising the basis defined by $e_1, e_2$, a parametrisation that follows reference [68] of the paper (App. A). The depth update is multiplicative, so $v_z$ is a depth ratio. Observed and rendered depth are clipped to $[0,\ z^k_{\mathcal O}+1]$ and centred as $D/z^k_{\mathcal O}-1$ (App. C, Eq. 18-19), so that the network becomes invariant to absolute depth.

**Loss.** The refiner is trained with $K=3$ iterations and no gradient through rendering or across iterations. The distance between two poses uses 2000 points sampled uniformly on the CAD surface with an L1 norm, and the loss disentangles the image-plane translation, the depth and the rotation terms (App. B, Eq. 13-17).

**Coarse model.** Posed as classification instead of regression. Given $I_o$ and renderings of $M$ pose hypotheses, the network outputs a score $\xi_j$ per hypothesis that classifies "whether the pose hypothesis is within the basin of attraction of the refiner"; the hypothesis with the highest score initialises refinement (§3.1). Training uses binary cross-entropy. Positives are poses sampled from the same perturbation distribution that the refiner is trained to correct, and sufficiently distinct poses are negatives (§3.2, App. D). As several poses can be scored as correct, symmetries are handled implicitly and symmetry knowledge is not needed in training (§3.1).

**Hypotheses (App. D).** In training, 26 cameras are placed on a cube of size $2 z^0_{\mathcal O}$ (corners, half-sides, face centres), each with in-plane rotations of 90, 180 and 270 degrees besides the original: $26 \times 4 = 104$ hypotheses, 1 positive and 103 negatives per sample; positives are about 30% of a mini-batch. At test time the depth is guessed at 1 m, the anchor $x, y$ come from the detection centre and the depth is updated from the ratio of box sizes; with $P=5$ orientations this gives $5 \times 104 = 520$ hypotheses.

**Training data and perturbation.** The training set is 2 million photorealistic images rendered with BlenderProc, depicting over 20K models from ShapeNet and Google Scanned Objects dropped on a plane with a physics simulator, with randomised materials, backgrounds, lighting and cameras (§1, §3.2). The refiner is trained on pose perturbations with Gaussian translation standard deviations of "(0.02, 0.02, 0.05) centimeters", as printed in the paper (§3.2, repeated in App. D), and random Euler-angle rotations with a standard deviation of 15 degrees per axis. Depth is augmented with blur, ellipse dropout and correlated and uncorrelated noise (App. E). Training takes 32 hours for the coarse model and 48 hours for the refiner on 32 V-100 GPUs (App. E). No fine-tuning is applied to novel objects at test time.

**Benchmarks.** The 7 BOP core datasets (LM-O, T-LESS, TUD-L, IC-BIN, ITODD, HB, YCB-V; 132 objects) with the BOP average recall (AR), and ModelNet with 7 classes (§4.1).

**Results, BOP (Table 1, mean AR over the 7 datasets).** For the complete set of results (Table 1, rows 8-13: CosyPose coarse estimates and MegaPose's own rows) the detections come from Mask-RCNN networks trained on the synthetic PBR data of the target objects; the Zephyr comparison rows use PPF and SIFT detections and pose hypotheses, as in Zephyr (§4.2).

| method | mean AR |
|---|---|
| CosyPose (RGB; trained on the target objects) | 57.0 |
| SurfEmb | 65.0 |
| SurfEmb + ICP | 75.2 |
| CosyPose coarse | 42.3 |
| CosyPose coarse + MegaPose refiner (RGB) | 59.6 |
| CosyPose coarse + MegaPose refiner (RGB-D) | 66.0 |
| MegaPose coarse only | 16.2 |
| MegaPose coarse + refiner (RGB) | 54.5 |
| MegaPose coarse + refiner (RGB-D) | 57.2 |

Per dataset (LM-O, T-LESS, TUD-L, IC-BIN, ITODD, HB, YCB-V), the full RGB pipeline gives 53.7, 62.2, 58.4, 43.6, 30.1, 72.9, 60.4 and the RGB-D pipeline 58.3, 54.3, 71.2, 37.1, 40.4, 75.7, 63.3. Against Zephyr, with PPF and SIFT hypotheses, MegaPose coarse + refiner scores 57.0 on LM-O and 62.3 on YCB-V, where Zephyr scores 59.8 and 51.6. The paper states that its RGB refiner performs better on average than the CosyPose refiner while not having seen the BOP objects in training, and that SurfEmb performs better than MegaPose but relies on training on the target objects (§4.2).

**Results, ModelNet (Table 2, refiner only, mean AR over 7 classes).** Initial poses are the ground truth with added noise (§4.1), and the overlapping ShapeNet categories are removed from training (§4.2). Columns are AR at (5 degrees, 5 cm), ADD (0.1d) and Proj2D (5 px).

| method | (5°, 5 cm) | ADD | Proj2D |
|---|---|---|---|
| DeepIM (RGB-D) | 64.3 | 83.6 | 73.3 |
| Multi-Path | 84.8 | 90.1 | 81.6 |
| LatentFusion (RGB-D) | 85.5 | 94.3 | 94.7 |
| MegaPose, RGB | 88.6 | 90.5 | 88.9 |
| MegaPose, RGB-D | 97.6 | 98.9 | 97.5 |

**Ablations (Table 3, RGB-only refiner, §4.3).** BOP5 is the mean AR of LM-O, T-LESS, TUD-L, IC-BIN and YCB-V. With 1, 2 and 4 rendered views and normals, BOP5 AR is 52.0, 59.0 and 61.7; four views without normals give 59.1. The corresponding ModelNet ADD (0.1d) values listed in the paper are 83.3, 90.4, 96.1 and 83.1. With the number of training objects (GSO + ShapeNet) at 10 + 100, 100 + 1000, 250 + 2000, 500 + 10000 and 1000 + 20000, BOP5 AR is 47.9, 49.3, 56.9, 59.3 and 61.7 and ModelNet ADD (0.1d) is 28.7, 80.3, 82.0, 89.3 and 96.1; training on 1000 GSO objects gives 62.2 and 95.7, and on the 132 BOP objects 62.6 and 93.4.

**Coarse model with PPF (Table 4, App. F).** PPF hypotheses ([point-pair features](/atlas/point-pair-feature-matching), from the Halcon 20.05 implementation, the same as Zephyr's) re-scored by the MegaPose coarse model give AR on YCB-V / LM-O of 61.6 / 52.1, against 52.7 / 34.4 for PPF alone and 59.8 / 45.8 for PPF with Zephyr. Raising the number of hypotheses from $M=104$ to $M=520$ adds 11.4 BOP5 AR, and 4608 hypotheses add only 0.9 more (App. F).

**Complexity.** One refiner iteration takes about 50 ms on an RTX 2080 GPU, and the refiner runs at 20 Hz (§4.2, §4.4). The paper states 5 refiner iterations for the PPF/SIFT-hypothesis results (Table 1 row 7) and the qualitative results of Fig. 3 (§4.2); it gives no count for the other rows; the 20 Hz tracking mode runs the coarse model on the first frame and one refiner iteration per subsequent frame (Appendix, introduction). The coarse model takes around 2.5 seconds per object for $M=520$ hypotheses (§4.4); Appendix F gives 1.6 s for $M=520$ and 0.3 s for $M=120$, with no GPU named for the coarse timings. Parameter count and FLOPs are not reported.

# Implementations

The authors' PyTorch repository, under the Apache License, Version 2.0 (the LICENSE file at the pinned commit is the Apache-2.0 notice; the README states that the code is released under Apache 2.0). Pretrained-weight licences were not verified for this page.

# Assessment

**Novelty.**

- A refiner that receives the CAD shape and coordinate system through four rendered views, so one network serves objects not seen in training (§3.1).
- A coarse model posed as classification of whether a hypothesis lies within the refiner's basin of attraction, which needs no symmetry knowledge in training (§1, §3.1).
- A large synthetic training set whose diversity the paper reports as crucial for generalisation (Abstract, Table 3).

**Strengths.**

- No training on the target objects, yet 54.5 (RGB) and 57.2 (RGB-D) mean AR on the BOP datasets, close to CosyPose's 57.0 trained on them (Table 1).
- The MegaPose refiner raises CosyPose's coarse estimates from 42.3 to 59.6 (RGB) and 66.0 (RGB-D) (Table 1).
- It re-scores PPF hypotheses better than Zephyr on both datasets of Table 4 (App. F).
- The paper reports that the approach can be applied when the CAD model does not exactly match the real object, with qualitative low-fidelity CAD examples (App. I, Fig. 8).

**Limitations.**

- A CAD model, a 2D detection and the camera intrinsics are required (§3, App. A, D).
- "The most common failure mode" is "due to inaccurate initial pose estimates"; the refiner "can fail if the initial error is too large" (§4.4).
- Appendix H (YCB-V, per-object analysis) names three failure modes: objects of similar appearance under different viewpoints, such as a textureless bowl upright or flipped; asymmetric objects needing fine detail, such as scissors with slightly different handles (in both cases the refiner "gets stuck into a local minimal due to an inaccurate coarse estimate"); and a CAD model of incorrect scale, which gives a wrong depth, as for the YCB-V wooden block whose public CAD dimensions differ from the real object used for the ground truth.
- AR is lower on ITODD and IC-BIN than on other datasets (Table 1); the paper gives no explanation.
- A CosyPose-like regression coarse network with six views at the poles of a sphere "collapsed during training"; the authors suggest symmetric training objects or the difficulty of reading 3D geometry from six distant views (App. F).
- A method trained on the target objects can be more accurate, as SurfEmb is on the BOP datasets (§4.2).

## When to choose MegaPose over FoundationPose

Both estimate the pose of objects unseen in training by render-and-compare. FoundationPose requires RGB-D input; MegaPose runs on RGB or RGB-D.

On reported accuracy FoundationPose leads. Its Table 3 gives mean average recall over LM-O, T-LESS and YCB-V with Mask R-CNN detections: 83.3 for FoundationPose against 58.6 for MegaPose-RGBD, as the FoundationPose paper reports. MegaPose's own paper reports a mean of 57.2 over the seven BOP datasets for its full RGB-D pipeline (MegaPose coarse model + RGB-D refiner) and 54.5 for RGB (its Table 1); the 58.6 is the mean of that same RGB-D row on LM-O, T-LESS and YCB-V (58.3, 54.3, 63.3). MegaPose's paper names inaccurate coarse estimates as its most common failure (§4.4); its refiner started from CosyPose's object-specific coarse estimates reaches 66.0 over the seven datasets (Table 1), a setting FoundationPose's table does not cover.

FoundationPose also supports a model-free setup from about 16 posed reference images; MegaPose needs a CAD model. Both have a tracking mode, but only FoundationPose benchmarks it (YCBInEOAT, YCB-Video; about 32 Hz), while MegaPose describes one refiner iteration per frame at 20 Hz without a tracking benchmark (§4.4, Appendix). Neither paper reports a head-to-head timing: FoundationPose gives about 1.3 s per object for estimation on its own hardware, MegaPose's coarse stage about 2.5 s for 520 hypotheses (§4.4) and about 50 ms per refiner iteration on an RTX 2080.

What remains for MegaPose: it works without a depth sensor, and its official code is under Apache-2.0, while the FoundationPose repository carries a non-commercial NVIDIA licence (the repositories' licences, not the papers').

# References

1. Y. Labbé, L. Manuelli, A. Mousavian, S. Tyree, S. T. Birchfield, J. Tremblay, J. Carpentier, M. Aubry, D. Fox, J. Šivic. *MegaPose: 6D Pose Estimation of Novel Objects via Render & Compare.* CoRL, 2022. [arXiv:2212.06870](https://arxiv.org/pdf/2212.06870)
2. Y. Labbé, J. Carpentier, M. Aubry, J. Sivic. *CosyPose: Consistent Multi-View Multi-Object 6D Pose Estimation.* ECCV, 2020.
3. B. Drost, M. Ulrich, N. Navab, S. Ilic. *Model Globally, Match Locally: Efficient and Robust 3D Object Recognition.* CVPR, 2010. (PPF)
4. T. Hodan et al. *BOP: Benchmark for 6D Object Pose Estimation.* ECCV, 2018.
5. B. Wen, W. Yang, J. Kautz, S. T. Birchfield. *FoundationPose: Unified 6D Pose Estimation and Tracking of Novel Objects.* CVPR, 2024. [arXiv:2312.08344](https://arxiv.org/pdf/2312.08344)
