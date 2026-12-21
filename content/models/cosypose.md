---
title: "CosyPose"
date: 2026-12-13
summary: "Multi-view, multi-object 6D pose from RGB images with unknown cameras: a DeepIM-style render-and-compare refiner gives per-view candidates, RANSAC-style matching of candidate pairs recovers relative camera poses and groups candidates into objects, and an object-level bundle adjustment refines the whole scene."
tags: ["deep-learning", "pose-estimation", "robust-estimation", "optimization"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: cnn
prerequisites: [object-pose-estimation, pose-estimation, bundle-adjustment, ransac, pinhole-camera-model]
failureModes: []
relations:
  - type: extended_by
    target: megapose
    confidence: medium
    caution: "MegaPose extends CosyPose's detect/coarse/render-and-compare pipeline to objects unseen in training, with a new coarse classifier, a 4-view rendered refiner and data."
sources:
  primary: labbe2020-cosypose
  references:
    - xiang2018-posecnn
    - peng2019-pvnet
    - hodan2018-bop
    - schonberger2016-colmap
    - ren2015-faster
    - lin2017-retinanet
  notes: |
    Setting and stages: Sections 3.1-3.4 (Fig. 2). Eqs. 1-2: Section 3.2. Eqs. 3-4: Section 3.3 A. Eqs. 5-6: Section 3.4.
    Pose update, rotation parametrisation, network, loss (Eqs. 7-17), training data and schedule: Appendix A. Scene-refinement initialisation: Appendix C.
    Metrics (Eqs. 18-19): Appendix D.2. Results: Tables 1-3 (Sections 4.1, 4.2); COLMAP comparison and runtime: Section 4.2. Limitations: Appendix E.3.
    Cache is the arXiv v1 preprint (2008.08465v1); the page follows the preprint.
implementations:
  - role: official
    repo: https://github.com/yannlabb/cosypose
    commit: c90a04f434b1e89f02341cc03899eb63ea8facba
    framework: pytorch
    license: MIT
draft: false
---

# Motivation

Recovers the 6D poses of several known rigid objects in a scene seen by a set of RGB images whose camera poses are unknown. Inputs are the images, a 3D model with a label for every object, and the intrinsics of every camera; nothing is known about the number or type of objects present, objects may be absent from some views, and depth is not used. The output is a scene model: the number of objects of each type, their 6D poses (each a $4\times4$ homogeneous matrix $T\in SE(3)$) and the relative camera poses (Abstract, §3.1, §3.2). Single-view methods treat objects independently and suffer from depth ambiguity; combining views is hard because the hypotheses of different images cannot be expressed in a common frame when the relative camera poses are unknown, and because the single-view hypotheses contain false positives and missed detections (§1). The page follows the arXiv preprint (v1).

# Architecture

**Family & shape.** Three stages (§3.1, Fig. 2): (1) single-view object candidates from a detector and a render-and-compare pose network; (2) matching of candidates across views, which gives relative camera poses and groups candidates into physical objects; (3) a global refinement of all object and camera poses. Stages 2 and 3 are not learned. The approach is stated to be agnostic to the particular detector and single-view pose method used (§3.2).

**Stage 1: object candidates (§3.2, App. A).** A detector (Faster R-CNN or RetinaNet are named as examples; see [Faster R-CNN](/atlas/faster-rcnn) and [RetinaNet](/atlas/retinanet)) proposes a label $l$ and a 2D box for each object, and a single-view single-object estimator gives the pose $T_{C_aO_{a,\alpha}}$ of candidate $\alpha$ in the frame of camera $C_a$. Detections use a score threshold of 0.3 (§4.2).

The estimator is a render-and-compare refiner "building on the idea of DeepIM". An EfficientNet-B3 takes a crop of the real image concatenated with a rendering of the object at the current pose estimate, at $320\times240$ resolution, and outputs 9 values: an image-plane shift $(v_x,v_y)$ and a depth factor $v_z$ for translation, and two 3-vectors $\mathbf e_1,\mathbf e_2$ for rotation (App. A). Run with a canonical input pose (the object rendered at 1 m, centred in the 2D box), the same architecture, trained separately with its own weights (canonical pose used in both training and testing), acts as a coarse estimator; this is how the coarse poses on T-LESS are obtained (§3.2, App. A). The differences from DeepIM that the paper lists are: the EfficientNet-B3 backbone and no auxiliary signals; the 6D rotation parametrisation of Zhou et al. instead of quaternions; a loss that disentangles depth and translation and handles symmetries explicitly instead of a point-matching loss; the focal lengths of the cropped camera used instead of a fixed value of 1; one million rendered training images per dataset; and colour data augmentation (§3.2).

:::definition[Pose update]
With $(x^k,y^k,z^k)$ the current object translation, $f^C$ the focal lengths of the cropped camera and $R^k$ the current rotation, the update is (Eqs. 7-10)

$$x^{k+1}=\Big(\tfrac{v_x}{f^C_x}+\tfrac{x^k}{z^k}\Big)z^{k+1},\quad y^{k+1}=\Big(\tfrac{v_y}{f^C_y}+\tfrac{y^k}{z^k}\Big)z^{k+1},\quad z^{k+1}=v_z\,z^k,\quad R^{k+1}=R\,R^k.$$
:::

Here $(v_x,v_y)$ is the shift, in pixels, of the rendered object centre and $v_z$ a multiplicative depth factor. The depth update is linear instead of DeepIM's $z^{k+1}=z^ke^{-v_z}$, which the paper reports to be more stable to train (App. A). The rotation $R$ is built from $\mathbf e_1,\mathbf e_2$ by orthogonalisation (Eqs. 11-13):

$$\mathbf e_1'=\frac{\mathbf e_1}{\|\mathbf e_1\|_2},\qquad \mathbf e_3'=\frac{\mathbf e_1'\times\mathbf e_2}{\|\mathbf e_1'\times\mathbf e_2\|_2},\qquad \mathbf e_2'=\mathbf e_3'\times\mathbf e_1',$$

so that $\mathbf e_1',\mathbf e_2',\mathbf e_3'$ are orthonormal. The paper reports this 6D parametrisation to be better than quaternions for regression with a network (App. A). The paper does not state the order in which the three vectors are assembled into the columns of $R$.

Symmetries. The set of symmetries of object $l$, with $\mathcal R(l,T)$ the rendering of $l$ at pose $T$, is (Eq. 1)

$$\mathcal S(l)=\{S\in SE(3)\ :\ \forall T\in SE(3),\ \mathcal R(l,T)=\mathcal R(l,TS)\},$$

and the symmetric distance between two poses of object $l$, with $\mathcal X_l$ the set of 3D model points, is (Eq. 2)

$$D_l(T_1,T_2)=\min_{S\in\mathcal S(l)}\frac1{|\mathcal X_l|}\sum_{x\in\mathcal X_l}\|T_1Sx-T_2x\|_2.$$

For objects with an infinite symmetry the set is discretised into 64 rotation angles around each symmetry axis (§3.2). The paper does not say where the per-object symmetry annotations come from.

**Loss.** Training uses the distance $D_l$ with its $L_2$ norm replaced by $L_1$, applied to three predictions in which all but one group of outputs are replaced by ground truth (hats), so that each term isolates one group (Eqs. 15-17, App. A):

$$\mathcal L=D_l\big(F(T^k,[v_x,v_y,\hat v_z],\hat R),\hat T\big)+D_l\big(F(T^k,[\hat v_x,\hat v_y,v_z],\hat R),\hat T\big)+D_l\big(F(T^k,[\hat v_x,\hat v_y,\hat v_z],R),\hat T\big),$$

where $F$ is the closed-form update of Eqs. 7-10 (Eq. 14). The three terms act on the image-plane translation, the depth and the rotation respectively. The loss is thus disentangled and, through the minimum over $\mathcal S(l)$ inside $D_l$, symmetry aware.

**Stage 2: candidate matching (§3.3).** Candidates from two views are paired using RANSAC-style sampling (see [RANSAC](/atlas/ransac)): two candidate pairs are sampled, the first pair $(\alpha,\beta)$ is used to hypothesise the relative camera pose and the second $(\gamma,\delta)$ to disambiguate symmetries (Eqs. 3-4),

$$T_{C_aC_b}=T_{C_aO_{a,\alpha}}\,S^{*}\,T_{C_bO_{b,\beta}}^{-1},\qquad S^{*}=\arg\min_{S\in\mathcal S(l)}D_l\big(T_{C_aO_{a,\gamma}},\ (T_{C_aO_{a,\alpha}}ST_{C_bO_{b,\beta}}^{-1})\,T_{C_bO_{b,\delta}}\big).$$

For every candidate $\alpha$ in view $a$, the same-label candidate $\beta$ in view $b$ that minimises $D_l\big(T_{C_aO_{a,\alpha}},\,T_{C_aC_b}T_{C_bO_{b,\beta}}\big)$ is found, and the pair is an inlier if this distance is below a 3D threshold $C=2$ cm; the number of inliers scores the hypothesis and the hypothesis with the most inliers is kept; the paper states that this low threshold ensures no outliers are considered while associating candidates. A hypothesis with fewer than three inliers is discarded. If the sampled objects together have a symmetry (for example two spheres) the computed pose may be wrong, but it would not be verified by a third pair and is discarded (§3.3 A). Sampling is limited to 2000 iterations per view pair; the limit is reached only in the most complex T-LESS scenes with tens of detections; with six different object candidates in each of two views, 15 iterations enumerate all the hypotheses (§4.2). A graph is then built over all candidates with an edge for every validated pair; isolated vertices are dropped and each connected component becomes one physical object $P_n$ (§3.3 B). The same hyper-parameters are used on both datasets (§4.2).

**Stage 3: global scene refinement (§3.4, App. C).** This is an object-level analogue of [bundle adjustment](/atlas/bundle-adjustment): instead of 3D points the unknowns are the object poses $T_{P_n}$ and the camera poses $T_{C_a}$ in a world frame, and the "measurements" are the single-view candidate poses of stage 1, entering through the projections of the model points under those poses. For candidate $(a,\alpha)$ assigned to object $P_n$ the loss is (Eq. 5)

$$\mathcal L\big(T_{P_n},T_{C_a}\mid T_{C_aO_{a,\alpha}}\big)=\min_{S\in\mathcal S(l)}\frac1{|\mathcal X_l|}\sum_{x\in\mathcal X_l}\big\|\pi_a\big(T_{C_aO_{a,\alpha}}Sx\big)-\pi_a\big(T_{C_a}^{-1}T_{P_n}x\big)\big\|,$$

where $\pi_a$ is the projection through the intrinsics of camera $a$ and $\|\cdot\|$ is a truncated $L_2$ loss; the paper does not give the truncation value. The objective sums this loss over all objects and all their candidates (Eq. 6):

$$\min_{T_{P_1},\dots,T_{P_N},\,T_{C_1},\dots,T_{C_V}}\ \sum_{n=1}^{N}\ \sum_{(a,\alpha)\in P_n}\mathcal L\big(T_{P_n},T_{C_a}\mid T_{C_aO_{a,\alpha}}\big).$$

It is minimised with Levenberg-Marquardt for 100 iterations, and the paper reports that it typically converges in fewer than 10 (§4.2). Initialisation (App. C): a random camera defines the world frame, the other cameras are placed from the stage-2 relative poses to an already placed camera, and each object is initialised from a random candidate of a random view. Rotations use the same 6D parametrisation as the network.

**Training (App. A).** One million synthetic images per dataset, each with 3 to 9 objects in a 50 cm box, half of them generated with physics simulation; Adam with learning rate $3\cdot10^{-4}$, 32 GPUs with 32 images each (batch 1024), a 5k-iteration warm-up, 80k iterations on synthetic data only and then 80k on real plus synthetic data with real images about 25% of each batch. On T-LESS the real training data are single-object images on a black background, and the synthetic camera distances use the distance range of the test set, as the BOP guidelines allow.

**Results (§4, Tables 1-3).** Metrics are the area under the accuracy curve of ADD-S or ADD(-S) on YCB-Video, and evsd $<0.3$, ADD-S $<0.1d$, the AUC of ADD-S and mAP at ADD-S $<0.1d$ on T-LESS (Eqs. 18-19, App. D.2; BOP protocol, see [Hodan et al.](https://arxiv.org/pdf/1808.08319)). On YCB-Video the method refines the detections and coarse poses supplied by [PoseCNN](/atlas/posecnn), the same inputs as DeepIM, with two refinement iterations on the 2949 keyframes of the 12 test scenes, so Table 1a measures the added refiner; on T-LESS it runs its own coarse network.

| dataset, task, metric | views | input | baselines as printed | CosyPose |
|---|---|---|---|---|
| YCB-Video, single view, AUC of ADD-S (Table 1a) | 1 | RGB | MCN 75.1, DeepIM 88.1 | 89.8 |
| YCB-Video, single view, AUC of ADD(-S) (Table 1a) | 1 | RGB | PoseCNN 61.3, [PVNet](/atlas/pvnet) 73.4, DeepIM 81.9 | 84.5 |
| T-LESS, single view, single object, evsd $<0.3$ (Table 1b) | 1 | RGB | Implicit 26.8, Pix2Pose 29.5 | 63.8 |
| YCB-Video, AUC of ADD-S (Table 2a) | 1 / 5 | RGB | Li et al. (known cameras) 75.1 / 80.2 | 89.8 / 93.4 |
| T-LESS ViVo, 1000 images, AUC of ADD-S (Table 2b) | 1 / 4 / 8 | RGB | none | 72.1 / 76.0 / 78.9 |
| T-LESS ViVo, ADD-S $<0.1d$ (Table 2b) | 1 / 4 / 8 | RGB | none | 68.0 / 72.6 / 76.6 |
| T-LESS ViVo, evsd $<0.3$ (Table 2b) | 1 / 4 / 8 | RGB | none | 62.6 / 67.6 / 71.6 |
| T-LESS ViVo, mAP at ADD-S $<0.1d$ (Table 2b) | 1 / 4 / 8 | RGB | none | 55.0 / 61.6 / 69.0 |

The single-view ablation on T-LESS (Table 1b, evsd $<0.3$): with a point-matching $L_1$ loss instead of the symmetric disentangled loss 60.1, with a pre-trained FlowNet backbone instead of EfficientNet-B3 59.5, with quaternions instead of the 6D rotation parametrisation 61.0, and without colour data augmentation 37.0, against 63.8 for the full model. YCB-Video has at most one instance of each object per scene and limited viewpoint variety (App. D.1); multi-instance scenes are tested on T-LESS only.

In multi-view evaluation (§4.2) object poses are scored in each camera frame, and the initial single-view candidates are added to the predictions with confidence scores strictly below those of the reconstructed objects, so that objects which cannot be verified across views do not cost recall.

Effect of the scene refinement (Table 3), mean ADD-S error in mm of the inlier candidates before and after stage 3: YCB-Video 6.40 and 5.05; T-LESS 4.43 and 3.19 (the paper describes an improvement of around 20%). Only predictions with ADD-S below half the object diameter are counted (App. D.2).

Camera recovery against COLMAP (§4.2). The paper runs COLMAP ([COLMAP](/atlas/colmap)) on the same image groups: it recovers the cameras for 67% of the groups of 5 YCB-Video views against 95% for the stage-2 recovery, and for 4% of the groups of 8 T-LESS views against 74%. Replacing the recovered cameras with ground truth changes the results by 1% or less for T-LESS (4 views) and YCB-Video (5 views) and by up to 3% for T-LESS (8 views).

**Complexity.** For 4 views with 6 detections each the full pipeline takes about 320 ms: about 190 ms for stage 1 (one coarse and one refinement iteration), 40 ms for stage 2 and 90 ms for stage 3 (§4.2). The paper does not state the hardware used for this timing; parameter count and FLOPs are not reported.

# Implementations

The authors' release (linked from the project page as github.com/ylabbe/cosypose, now github.com/yannlabb/cosypose) is under the MIT licence.

# Assessment

**Novelty.**

- Combines a learned single-view render-and-compare refiner with non-learned multi-view matching and a global refinement to reconstruct a single consistent scene (§1, §5).
- Matches object-level pose hypotheses across views without known camera poses, handling symmetries, missing or wrong hypotheses and an unknown number of objects (Abstract, §3.3).
- Poses the scene refinement as an object-level bundle adjustment with a symmetry-aware reprojection loss (§3.4).
- Refiner changes relative to DeepIM: EfficientNet-B3, 6D rotation parametrisation, a disentangled symmetric loss and a linear depth update (§3.2, App. A).

**Strengths.**

- T-LESS single view, evsd $<0.3$: 63.8 against 29.5 for Pix2Pose (Table 1b).
- YCB-Video AUC of ADD-S rises from 89.8 with one view to 93.4 with five (Table 2a).
- Camera recovery on textureless T-LESS: 74% of the groups of 8 views against 4% for COLMAP (§4.2).
- About 320 ms for 4 views with 6 detections per view (§4.2).

**Limitations.**

- Requires 3D models of all objects, known intrinsics and a stage-1 detector and pose estimator trained on the target object set (§3.1, §3.2, App. A).
- Consistent mistakes (Limitation I): if two incorrect candidates agree across at least two views, an incorrect object enters the scene, typically when two viewpoints are similar. The paper suggests more views and requiring more associated candidates per object (App. E.3).
- Missing objects (Limitation II): a correct candidate seen in one view only is dropped from the reconstruction (App. E.3).
- Incorrect camera pose (Limitation III): a view with at least three object candidates is needed, two to position the camera and one to validate it; with two visible objects, or three with one inconsistent, the camera cannot be positioned (App. E.3).
- Visually similar T-LESS objects can give several consistent label hypotheses at one 3D location; the visualised output applies a 3D non-maximum suppression, keeping the object with the highest summed 2D detection score (App. E.2).
- The truncation value of the loss in Eq. 5 and the source of the symmetry annotations are not stated.
- For the choice between this model and PoseCNN, see [When to choose PoseCNN over CosyPose](/atlas/posecnn#when-to-choose-posecnn-over-cosypose).
- For the choice between this model and PVNet, see [When to choose PVNet over CosyPose](/atlas/pvnet#when-to-choose-pvnet-over-cosypose).

# References

1. Y. Labbé, J. Carpentier, M. Aubry, J. Sivic. *CosyPose: Consistent Multi-view Multi-object 6D Pose Estimation.* ECCV, 2020. [arXiv:2008.08465](https://arxiv.org/pdf/2008.08465)
2. Y. Xiang, T. Schmidt, V. Narayanan, D. Fox. *PoseCNN.* RSS, 2018. (detections and coarse poses on YCB-Video; baseline)
3. S. Peng, Y. Liu, Q. Huang, X. Zhou, H. Bao. *PVNet.* CVPR, 2019. (baseline)
4. T. Hodan et al. *BOP: Benchmark for 6D Object Pose Estimation.* ECCV, 2018. (T-LESS protocol and metrics)
5. J. L. Schönberger, J.-M. Frahm. *Structure-from-Motion Revisited.* CVPR, 2016. (COLMAP, camera-recovery baseline)
6. S. Ren, K. He, R. Girshick, J. Sun. *Faster R-CNN.* NIPS, 2015. (named detector)
7. T.-Y. Lin, P. Goyal, R. Girshick, K. He, P. Dollar. *Focal Loss for Dense Object Detection.* ICCV, 2017. (named detector)
