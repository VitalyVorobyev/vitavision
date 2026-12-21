---
title: "PoseCNN"
date: 2026-12-13
summary: "Single-image 6D object pose network that decouples translation from rotation: a Hough voting layer on per-pixel centre directions and depths gives the 2D centre and Tz, and a quaternion branch trained with ShapeMatch-Loss handles symmetric objects; 53.7 / 75.9 ADD / ADD-S AUC on YCB-Video from colour alone."
tags: ["deep-learning", "pose-estimation", "voting", "dense-prediction"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
prerequisites: [object-pose-estimation, pose-estimation, pinhole-camera-model]
failureModes: []
relations:
  - type: compared_with
    target: dope
    confidence: medium
    caution: "DOPE's PoseCNN figures, on five YCB-Video objects, agree with PoseCNN's colour-only results without ICP; DOPE trains on synthetic data only."
  - type: compared_with
    target: cosypose
    confidence: medium
    caution: "On YCB-Video CosyPose refines PoseCNN's own detections and coarse poses, so Table 1a measures the added refiner; its 61.3 is PoseCNN's Table II averaged under ADD(-S)."
  - type: compared_with
    target: densefusion
    confidence: medium
    caution: "PoseCNN estimates pose from colour alone and uses depth only for ICP refinement; DenseFusion requires RGB-D input."
  - type: compared_with
    target: pvnet
    confidence: medium
    caution: "PVNet's PoseCNN figures on YCB-Video are taken from Oberweger et al., not from the PoseCNN paper's own tables."
sources:
  primary: xiang2018-posecnn
  references:
    - wang2019-densefusion
    - peng2019-pvnet
    - tremblay2018-dope
    - labbe2020-cosypose
  notes: |
    Eq. 1 pinhole projection of T; Eq. 2 per-pixel target (unit direction to the centre, Tz) (§III-C).
    Eq. 3 PLoss and Eq. 4 SLoss, each with 1/(2m) (§III-D). Eq. 5 ADD and Eq. 6 ADD-S, each with 1/m (§V-B).
    YCB-Video statistics: Table I, §IV-B, §V-A. Table II (YCB-Video AUC, ADD / ADD-S) p. 7; Table III (OccludedLINEMOD) p. 8.
    Colour-only comparison with Tekin et al. [29]: Fig. 8(b), §V-G.
implementations:
  - role: official
    repo: https://github.com/yuxng/PoseCNN
    commit: 9f3dd7b7bce21dcafc05e8f18ccc90da3caabd04
    framework: tensorflow
    license: MIT
draft: false
---

# Motivation

PoseCNN takes one RGB image and, for each detected object of a fixed set of known classes with available 3D models, outputs a class, a rotation quaternion and a translation $\mathbf T = (T_x, T_y, T_z)$: the rigid SE(3) transform from the object frame $O$ to the camera frame $C$, with $\mathbf T$ the coordinate of the origin of $O$ in $C$ (§III). Scenes are cluttered, objects occlude one another, and some are texture-less or symmetric. The named distinction is the decoupling of the two pose components: translation determines an object's location and scale in the image and rotation determines its appearance, so "these two parameters have distinct visual properties" and each is estimated by a branch suited to it (§III). Camera intrinsics are assumed known for the translation recovery; depth is optional and only used by a separate ICP refinement stage (§I, §V-D).

# Architecture

**Family & shape.** CNN with a shared backbone and three task branches (Fig. 2, §III). Input: an RGB image. Outputs: per-pixel class scores, per-pixel centre regression, and one quaternion per class for each detected object.

**Blocks.** The first stage has 13 convolutional layers and 4 max-pooling layers and produces feature maps at several resolutions shared by all tasks; its 13 convolutional layers are VGG16's, initialised from ImageNet weights ([VGG](/atlas/vgg), §III-A, §V-C); VGG16 itself has five max-pooling layers to this stage's four. The second stage embeds these high-dimensional features into low-dimensional task-specific features. All formulas below are as transcribed in the paper (§III).

- **Semantic labelling.** Two feature maps with 512 channels, at 1/8 and 1/16 of the image size, are reduced to 64 channels by two convolutions. The 1/16 map is doubled in resolution by a deconvolution, the two maps are summed, another deconvolution upsamples by 8x to the original size, and a final convolution outputs $n$ channels, one per class. The branch design follows the fully convolutional network ([FCN](/atlas/fcn-semantic-segmentation), §III-B). Training uses softmax cross-entropy.
- **Translation.** The centre branch has the same architecture but embeds to 128 dimensions, and its last convolution has $3 \times n$ channels (direction $x$, direction $y$, distance, per class). Training uses a smoothed L1 loss as in Fast R-CNN (§III-C). The pose of the object centre is recovered through the pinhole projection of $\mathbf T$ (Eq. 1), with focal lengths $f_x, f_y$ and principal point $(p_x, p_y)$:

$$c_x = f_x \frac{T_x}{T_z} + p_x, \qquad c_y = f_y \frac{T_y}{T_z} + p_y$$

If the object origin is the object centroid, $\mathbf c = (c_x, c_y)$ is called the 2D centre. For a pixel $\mathbf p = (x, y)^T$, the regression target is not the displacement $\mathbf c - \mathbf p$ but (Eq. 2)

$$(x, y) \;\to\; \left(n_x = \frac{c_x - x}{\|\mathbf c - \mathbf p\|},\; n_y = \frac{c_y - y}{\|\mathbf c - \mathbf p\|},\; T_z\right)$$

because the unit vector is "scale-invariant and therefore easier to be trained (as we verified experimentally)" (§III-C).

- **Hough voting layer.** Its inputs are the pixel-wise semantic labels and the centre regression. For each class it computes a voting score at every image location: each pixel of that class adds votes at the locations along the ray predicted by the network (Fig. 4), and the centre is the location of maximum score. For multiple instances of one class, non-maximum suppression is applied to the voting scores and locations above a threshold are kept; the threshold value is not given. The pixels that voted for a centre are its inliers. $T_z$ is the mean of the inlier depth predictions, $T_x$ and $T_y$ then follow from Eq. 1, and the 2D rectangle bounding all inliers is the object's bounding box (§III-C). The layer is implemented on the GPU following van den Braak et al.; no gradient is back-propagated through it (§V-C).
- **Rotation.** The inlier bounding box defines two RoI pooling layers (as in Fast R-CNN) that crop and pool backbone features. The pooled maps are added and fed to three fully connected layers: two of dimension 4096 and a last one of dimension $4 \times n$, one quaternion per class (§III-D).

:::definition[PoseLoss (PLoss, Eq. 3)]
With $\mathcal M$ the set of $m$ 3D model points and $R(\tilde{\mathbf q})$, $R(\mathbf q)$ the rotation matrices of the estimated and ground-truth quaternions, PLoss is the point-wise squared distance between the two rotated copies of the model:

$$\mathrm{PLoss}(\tilde{\mathbf q}, \mathbf q) = \frac{1}{2m} \sum_{\mathbf x \in \mathcal M} \left\| R(\tilde{\mathbf q})\mathbf x - R(\mathbf q)\mathbf x \right\|^2$$

The paper states that this is "very similar to a regression loss on the quaternions, as we have verified experimentally", and uses it "for consistency with the other loss" (footnote 1, §III-D).
:::

:::definition[ShapeMatch-Loss (SLoss, Eq. 4)]
SLoss replaces the point-wise correspondence with a closest-point one: each point of the estimated orientation is compared with the nearest point of the ground-truth model, the minimum sitting inside the sum:

$$\mathrm{SLoss}(\tilde{\mathbf q}, \mathbf q) = \frac{1}{2m} \sum_{\mathbf x_1 \in \mathcal M} \min_{\mathbf x_2 \in \mathcal M} \left\| R(\tilde{\mathbf q})\mathbf x_1 - R(\mathbf q)\mathbf x_2 \right\|^2$$

The paper says that, "just like ICP", this loss measures the offset between each point of the estimated orientation and the closest point of the ground-truth model, and that it "is minimized when the two 3D models match each other" (§III-D). Rotations that are equivalent under the object's shape symmetry therefore are not penalised, with no symmetry specification needed. The paper's own caveat is that SLoss "sometimes results in local minimums in the pose space similar to ICP" (§VI).
:::

**Training.** Training data are the real images of the dataset plus 80,000 synthetic images (§V-A). The first 13 convolutional layers and the first two fully connected layers of the rotation branch are initialised from ImageNet-trained VGG16. Optimisation is SGD with momentum, implemented in TensorFlow (§V-C). The paper gives no further training detail: the weighting of the three branch losses, which rotation loss (PLoss or SLoss) is used for which objects in Tables II and III (§V-G only states that ShapeMatch-Loss was used for training on OccludedLINEMOD), the synthetic-image rendering protocol beyond randomly placing objects in a scene, and the RoI pooling output size are not stated.

**Datasets and metrics.** The paper introduces YCB-Video: 21 YCB objects, 92 videos and 133,827 frames at $640 \times 480$, with an object count of 3 to 9 (mean 4.47) (Table I, §IV-B). Twelve videos are held out for testing, 80 are used for training, and 2,949 key frames from the held-out videos are evaluated (§V-A). OccludedLINEMOD is one video of 1,214 frames with eight objects; it is trained from the eight LINEMOD sequences plus the synthetic images (§V-A). Two metrics are used (§V-B):

$$\mathrm{ADD} = \frac{1}{m} \sum_{\mathbf x \in \mathcal M} \left\| (\mathbf R\mathbf x + \mathbf T) - (\tilde{\mathbf R}\mathbf x + \tilde{\mathbf T}) \right\|$$

$$\mathrm{ADD\text{-}S} = \frac{1}{m} \sum_{\mathbf x_1 \in \mathcal M} \min_{\mathbf x_2 \in \mathcal M} \left\| (\mathbf R\mathbf x_1 + \mathbf T) - (\tilde{\mathbf R}\mathbf x_2 + \tilde{\mathbf T}) \right\|$$

ADD (Eq. 5 in the paper; ADD-S is Eq. 6; neither squares the distance) is the mean distance between model points under the true and estimated pose; ADD-S uses the closest point; on OccludedLINEMOD it is used for the symmetric objects, while on YCB-Video both ADD and ADD-S are reported for every object. On YCB-Video the reported figure is the area under the accuracy-threshold curve with a maximum threshold of 10 cm; on OccludedLINEMOD the accuracy is measured at a fixed threshold of 10% of the model diameter (§V-B, §V-F).

**Results.** Table II, YCB-Video, area under the accuracy-threshold curve, "ALL" row, ADD / ADD-S. Columns marked RGB use colour only; columns marked RGB-D use depth: the two "+ICP" columns through ICP refinement (§V-D), while the paper does not say how depth enters the plain 3D Coordinate RGB-D column.

| Method (Table II, ALL) | Input | ADD | ADD-S |
|---|---|---|---|
| 3D Coordinate baseline | RGB | 15.1 | 29.8 |
| PoseCNN | RGB | 53.7 | 75.9 |
| 3D Coordinate baseline | RGB-D | 64.6 | 83.7 |
| 3D Coordinate + ICP | RGB-D | 74.5 | 90.1 |
| PoseCNN + ICP | RGB-D | 79.3 | 93.0 |

Table III, OccludedLINEMOD, accuracy under ADD at 10% of the model diameter (ADD-S for the symmetric Eggbox and Glue), mean over eight objects. All methods use depth except "PoseCNN Color".

| Method (Table III, MEAN) | Input | Accuracy |
|---|---|---|
| Michel et al. | RGB-D | 76.7 |
| Hinterstoisser et al. | RGB-D | 76.3 |
| Krull et al. | RGB-D | 70.3 |
| Brachmann et al. | RGB-D | 56.6 |
| PoseCNN Color | RGB | 24.9 |
| PoseCNN + ICP | RGB-D | 78.0 |

The two tables use different metrics, thresholds and data, so their numbers are not comparable with each other. The paper attributes the largest improvement on OccludedLINEMOD to the symmetric Eggbox and Glue "By using our ShapeMatch-Loss" (§V-G). PoseCNN+ICP is not the best on every object, for example Ape (Hinterstoisser 81.4 against 76.2) and Driller (Michel 94.7 against 90.3).

# Implementations

Official TensorFlow release by the first author, who created it at the RSE-Lab (University of Washington) and NVIDIA Research.

# Assessment

**Novelty.**

- Decouples translation from rotation, recovering the 2D centre and $T_z$ from per-pixel direction-and-depth votes aggregated by a Hough voting layer integrated into the network, and estimating rotation from features pooled inside the voted bounding box (§III).
- Introduces ShapeMatch-Loss, a closest-point rotation loss that does not penalise rotations equivalent under an object's shape symmetry and needs no symmetry specification (§I, §III-D).
- Contributes the YCB-Video dataset, with 6D annotations for 21 YCB objects (§I).
- The paper positions the work against template-based methods, which cannot handle occlusion well because the template similarity score drops, and against 3D object-coordinate regression, which it says encounters ambiguities with symmetric objects (§I, §II).

**Strengths.**

- Colour-only PoseCNN reaches 53.7 ADD and 75.9 ADD-S area under the curve on YCB-Video, against 15.1 and 29.8 for the in-paper 3D-coordinate baseline of the same architecture (Table II).
- With ICP refinement from depth, PoseCNN reaches 79.3 ADD and 93.0 ADD-S on YCB-Video (Table II) and a mean accuracy of 78.0 on OccludedLINEMOD, above the four RGB-D methods compared (Table III).
- SLoss resolves the symmetry confusion seen under PLoss: for the wood block and large clamp, PLoss rotation errors spread from 0 to 180 degrees, whereas SLoss errors concentrate at 180 degrees (wood block) and at 0 and 180 degrees (large clamp), which are the symmetry rotations (§V-E, Fig. 7).
- Voting for the 2D centre is independent of object scale (§VI).

**Limitations.**

- The paper's state-of-the-art claim for colour-only estimation on OccludedLINEMOD rests on reprojection-error accuracy curves against Tekin et al. on seven objects (Fig. 8(b)). On the ADD criterion at 10% of the model diameter, colour-only accuracy in Table III is 24.9 against 78.0 with ICP; the paper notes the threshold "is usually smaller than 2cm" and that it is very challenging for colour-based methods to reach it under occlusion (§V-G).
- A 3D model of every object and a fixed, known class set are required, since the outputs are per class ($3n$ and $4n$ channels) and the rotation losses use the model points; known camera intrinsics are required for translation (§III).
- Small or low-texture objects and objects with the same appearance are harder: the tuna fish can is among the difficult objects, and the large and extra large clamps are confused (ADD with ICP 52.6 and 28.7, Table II; §V-F).
- ICP refinement is not robust to local minima, so several perturbed poses are refined and the best is selected by an alignment metric (§V-D). SLoss shares this weakness, and the paper lists more efficient handling of symmetry as future work (§VI).
- Ground-truth annotation accuracy on YCB-Video is limited by rolling shutter, model inaccuracies, RGB-depth asynchrony and uncertain intrinsics and extrinsics (§IV-B).

## When to choose PoseCNN over DenseFusion

The deciding input is depth. PoseCNN estimates pose from a colour image and uses depth only in its optional ICP refinement; DenseFusion requires an RGB-D input. Without a depth sensor, PoseCNN is the applicable one of the two. DenseFusion also depends on PoseCNN: it reuses PoseCNN's segmentation architecture as its first stage.

When depth is available, the DenseFusion paper's Table 1 compares the two on YCB-Video (all methods using PoseCNN's segmentation masks, mean over 21 objects) against PoseCNN+ICP, the only PoseCNN variant it includes. Mean ADD-S AUC is tied: 93.0 for PoseCNN+ICP and 93.1 for DenseFusion with iterative refinement. DenseFusion leads on the ADD-S under 2 cm metric, 96.8 against 93.2; the DenseFusion paper's text states a 3.5% lead on that metric, while the table figures differ by 3.6 points. Without iterative refinement DenseFusion (per-pixel) scores 95.3 under 2 cm but 91.2 AUC, below PoseCNN+ICP's 93.0.

On runtime, the DenseFusion paper's Table 3 reports 10.6 seconds per frame for PoseCNN+ICP, of which 10.4 is ICP, against 0.06 for DenseFusion; these timings are that paper's measurements, not PoseCNN's.

On reported YCB-Video accuracy and speed with depth, DenseFusion is not worse; PoseCNN's reasons to be chosen are colour-only operation and the absence of a depth requirement.

## When to choose PoseCNN over PVNet

Both take a single RGB image. They differ in how pose is recovered: PoseCNN regresses a quaternion per object and votes only for the object centre, whereas PVNet votes for several keypoints and solves an uncertainty-weighted PnP stage. The PVNet paper presents its pixel-wise direction voting as PoseCNN's centre-voting idea applied to keypoints (PVNet paper, Section 1). PVNet therefore needs keypoints selected on the object's 3D model and a PnP solver; PoseCNN needs neither keypoints nor a PnP stage, though both methods need a 3D model of each object (PoseCNN's rotation losses are computed over the model points). For symmetric objects PoseCNN treats symmetry in the loss through its ShapeMatch-Loss, while PVNet uses a canonical pose in training, following BB8 (PVNet paper, Section 4).

On reported accuracy the comparison favours PVNet. The PVNet paper reports, on Occlusion LINEMOD, 2D projection 17.2 for PoseCNN against 61.06 for PVNet (Table 4) and ADD(-S) 24.9 against 40.77 (Table 5). The 24.9 is colour-only PoseCNN's mean in the PoseCNN paper's own Table III. The PoseCNN paper has no 2D-projection table for this dataset, only reprojection-error curves for seven objects (Fig. 8(b)), and the PVNet paper does not give the source of its 17.2. On YCB-Video it reports 2D projection 3.72 against 47.4 and ADD(-S) AUC 61.0 against 73.4 (Table 7). The PVNet authors took the YCB-Video PoseCNN figures from Oberweger et al.; 61.0 is not a figure from the PoseCNN paper's own tables, which give 53.7 ADD AUC and 75.9 ADD-S AUC for colour-only PoseCNN, so the two papers' numbers should not be mixed.

PoseCNN is not the better choice on those RGB-only figures. What remains is that PoseCNN can take depth for ICP refinement within its own pipeline, reaching 79.3 ADD and 93.0 ADD-S AUC on YCB-Video (PoseCNN paper, Table II), whereas the PVNet paper is RGB only.

## When to choose PoseCNN over DOPE

Both take a single RGB image. PoseCNN segments, votes for the object centre and regresses a quaternion; DOPE predicts belief maps of projected cuboid vertices and solves PnP on their peaks.

On reported accuracy DOPE mostly leads. The DOPE paper's Fig. 2 gives ADD AUC on five YCB-Video objects, DOPE trained on domain-randomised plus photorealistic synthetic data against its PoseCNN baseline: cracker box 55.92 against 51.51, sugar box 75.69 against 68.53, tomato soup can 76.06 against 66.07, mustard bottle 81.94 against 79.70, potted meat can 39.38 against 59.55. DOPE leads on four objects and trails on the potted meat can. Those PoseCNN values agree to within 0.2 with the colour-only, no-ICP values in PoseCNN's own Table II; this follows from the numbers and is not stated by the DOPE paper. The DOPE paper never compares against PoseCNN+ICP.

The training data differ: DOPE uses synthetic data only, while its PoseCNN baseline uses synthetic plus real images from the same camera as the test data. PoseCNN retrained on DOPE's synthetic data falls to 0.00 to 23.16 AUC on these objects (DOPE paper, Fig. 2).

What remains for PoseCNN is coverage: the PoseCNN paper evaluates all 21 YCB-Video objects and treats symmetric objects in its loss through ShapeMatch-Loss, whereas the DOPE paper reports five objects. None of the five is among the objects PoseCNN's Table II marks symmetric, and the DOPE paper lists handling symmetry as future work. DOPE's official code is released under a non-commercial NVIDIA licence (the repository, not the paper).

## When to choose PoseCNN over CosyPose

In the CosyPose paper's YCB-Video evaluation the two are stages of one pipeline, although CosyPose describes itself as agnostic to the coarse estimator. CosyPose takes PoseCNN's detections and coarse poses and refines them with a render-and-compare network, so its Table 1a row measures the added refiner: AUC of ADD(-S) 61.3 for PoseCNN against 84.5 for CosyPose, single view, as the CosyPose paper prints them. The 61.3 is not printed in the PoseCNN paper, but it follows from it: it is the mean over the 21 objects of PoseCNN's colour-only Table II values, taking ADD-S for the five objects that table marks symmetric and ADD for the others, which is how CosyPose defines ADD(-S). The ALL row of that table, pooled differently, gives 53.7 ADD and 75.9 ADD-S AUC. On accuracy CosyPose is the better choice there.

CosyPose also adds multi-view object matching and scene refinement; PoseCNN is single-view. It needs a 3D model of each object, as PoseCNN does, and a renderer in the loop at test time, because its refiner compares a rendering with the image (CosyPose paper, §3.2).

With depth, PoseCNN's own ICP variant reaches 79.3 ADD and 93.0 ADD-S AUC on YCB-Video (PoseCNN paper, Table II). CosyPose is RGB only. CosyPose's Table 1a also gives AUC of ADD-S, the metric of PoseCNN's ADD-S column, computed with the YCB-Video evaluation code on the same 2,949 key frames: 89.8 for CosyPose from RGB, against 93.0 for PoseCNN+ICP from RGB-D and 75.9 for colour-only PoseCNN (PoseCNN paper, Table II). These figures come from two papers, not one head-to-head run.

On T-LESS CosyPose runs its own coarse network, so PoseCNN is not required there.

# References

1. Xiang, Y., Schmidt, T., Narayanan, V., & Fox, D. *PoseCNN: A Convolutional Neural Network for 6D Object Pose Estimation in Cluttered Scenes.* Robotics: Science and Systems (RSS), 2018. [arxiv](https://arxiv.org/abs/1711.00199)
2. Wang, C., Xu, D., Zhu, Y., Martín-Martín, R., Lu, C., Fei-Fei, L., & Savarese, S. *DenseFusion: 6D Object Pose Estimation by Iterative Dense Fusion.* IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR), 2019. [arxiv](https://arxiv.org/abs/1901.04780)
3. Peng, S., Liu, Y., Huang, Q., Zhou, X., & Bao, H. *PVNet: Pixel-Wise Voting Network for 6DoF Pose Estimation.* IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR), 2019. [arxiv](https://arxiv.org/abs/1812.11788)
4. J. Tremblay, T. To, B. Sundaralingam, Y. Xiang, D. Fox, S. T. Birchfield. *Deep Object Pose Estimation for Semantic Robotic Grasping of Household Objects.* CoRL, 2018. [arXiv:1809.10790](https://arxiv.org/pdf/1809.10790)
5. Y. Labbé, J. Carpentier, M. Aubry, J. Šivic. *CosyPose: Consistent Multi-View Multi-Object 6D Pose Estimation.* ECCV, 2020. [arXiv:2008.08465](https://arxiv.org/pdf/2008.08465)
