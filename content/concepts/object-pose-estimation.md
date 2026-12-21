---
title: "Object Pose Estimation (6-DoF)"
date: 2026-12-21
summary: "Estimating the rigid pose of an object in the camera frame: instance-level, category-level and novel-object settings, input modalities, pose-error metrics and symmetry handling, and the registration, keypoint-PnP, dense-correspondence and render-and-compare back-ends of eleven methods."
tags: ["pose-estimation", "survey"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites:
  - pose-estimation
  - pinhole-camera-model
  - ransac
  - feature-descriptors
  - bundle-adjustment
failureModes: []
sources:
  primary: hodan2018-bop
  references:
    - besl1992-icp
    - rusu2009-fpfh
    - drost2010-ppf
    - xiang2018-posecnn
    - peng2019-pvnet
    - wang2019-densefusion
    - tremblay2018-dope
    - wang2019-nocs
    - labbe2020-cosypose
    - labbe2022-megapose
    - wen2024-foundationpose
  notes: |
    Survey of eleven object-pose methods, drafted from the verified research notes of their
    papers; the BOP benchmark paper supplies the pose-error metrics. Each statement about a
    method is that method's own paper's. Accuracy figures are left to the method pages.
---

# Definition

Object pose estimation recovers the rigid transform of an object relative to the camera: three rotation and three translation parameters (6 DoF). It is the object-side counterpart of the camera-pose problems in [pose-estimation](/atlas/pose-estimation), which covers PnP and the essential matrix. Here the quantity of interest is the pose of the object in the camera frame, an $SE(3)$ element.

The surveyed methods differ in how much they know about the object at test time.

- **Instance-level, known model.** A 3D model of each object is available, and the set of objects is fixed ([PoseCNN](/atlas/posecnn), [PVNet](/atlas/pvnet), [DenseFusion](/atlas/densefusion), [CosyPose](/atlas/cosypose)). [DOPE](/atlas/dope) requires only the dimensions of each object's 3D bounding cuboid at test time.
- **Category-level.** The test instance is unseen, no CAD model of it is available at training or test time, and only the category is known ([NOCS](/atlas/nocs)). The output includes the object's size.
- **Novel objects.** The object was not seen in training and is specified at inference by a CAD model ([MegaPose](/atlas/megapose)) or by a CAD model or about 16 reference images with ground-truth poses ([FoundationPose](/atlas/foundationpose)).
- **Geometric registration.** No learning is involved: a model shape and a scene or data shape are aligned from geometry alone ([ICP](/atlas/icp-registration), [point-pair-feature matching](/atlas/point-pair-feature-matching)). [FPFH with SAC-IA](/atlas/fpfh-sac-ia) aligns two overlapping partial views of a scene and so gives a rigid transform between views, not a pose of a named object.

The input modality is the second axis: RGB only (PoseCNN, PVNet, DOPE, CosyPose), RGB-D (DenseFusion, NOCS, FoundationPose), RGB or RGB-D (MegaPose), and point sets (ICP, FPFH with SAC-IA, point-pair-feature matching).

# Decision table

| Method | Input | Object knowledge at test time | Pose back-end | Learned parts | Training data | Output |
|---|---|---|---|---|---|---|
| [ICP](/atlas/icp-registration) | data points; model as points, segments, triangles, or an implicit or parametric curve or surface | model shape with a closest-point procedure | alternating closest-point matching and closed-form least-squares rigid motion (unit quaternion) | none | none | rigid motion $(\mathbf R, \mathbf t)$, local minimum of the mean-square distance |
| [FPFH with SAC-IA](/atlas/fpfh-sac-ia) | two point clouds with estimated surface normals | none; two overlapping partial views | FPFH histograms of Darboux-frame angles, sample consensus over descriptor-similar correspondences, Huber penalty, Levenberg-Marquardt refinement | none | none | rough rigid transform, 6 DoF |
| [Point-pair feature matching](/atlas/point-pair-feature-matching) | model and scene as oriented point sets | model as oriented points | hash table of quantised point-pair features; voting in a 2D (model reference point, angle) accumulator; pose clustering | none | none | one or more rigid poses |
| [PoseCNN](/atlas/posecnn) | RGB; depth only in optional ICP refinement | fixed class set with 3D models; known intrinsics | per-pixel centre direction and depth with Hough voting for the 2D centre and $T_z$; quaternion per class from RoI-pooled features | backbone, three branches | real images of the dataset plus 80,000 synthetic images | class, quaternion, translation per object |
| [PVNet](/atlas/pvnet) | RGB | 3D model with keypoints chosen by farthest point sampling | per-pixel unit vectors to keypoints, RANSAC-like voting, uncertainty-weighted PnP | encoder-decoder | real training images plus, per object, 10000 rendered and 10000 "Cut and Paste" images | $(R; \mathbf t)$ |
| [DenseFusion](/atlas/densefusion) | RGB-D and intrinsics; masks from a segmentation network | 3D models | per-pixel fusion of colour and geometric features, one pose and confidence per pixel, learned refinement | embeddings, fusion, refinement | YCB-Video videos plus PoseCNN's synthetic images; LineMOD without synthetic data | $[R\,|\,t]$ per instance |
| [DOPE](/atlas/dope) | RGB | dimensions of the 3D bounding cuboid; known intrinsics | belief maps of projected cuboid vertices and centroid, vector fields, EPnP | six-stage fully convolutional network | synthetic only: domain-randomised and photorealistic | translation and rotation per instance |
| [NOCS](/atlas/nocs) | RGB for the network; depth for the fit | category only; no CAD model of the instance | per-pixel coordinates in a normalised category frame, then Umeyama alignment inside RANSAC | Mask R-CNN with three coordinate heads | mixed-reality CAMERA set, COCO, REAL | class, mask, 6D pose and size |
| [CosyPose](/atlas/cosypose) | one or more RGB views, camera poses unknown | 3D model of each object; known intrinsics | render-and-compare refiner per view, cross-view candidate matching, object-level global refinement | detector and refiner | real training images plus one million synthetic images per dataset | object poses and relative camera poses |
| [MegaPose](/atlas/megapose) | RGB or RGB-D, a 2D detection | CAD model supplied at inference | classification of pose hypotheses for the coarse stage, render-and-compare refiner | coarse model and refiner, ResNet-34 each | 2 million photorealistic synthetic images | 6D pose |
| [FoundationPose](/atlas/foundationpose) | RGB-D, a 2D detection | CAD model, or about 16 posed reference images | neural object field (model-free setup only), 504 initial hypotheses, transformer refiner, hierarchical ranker | refiner, ranker; field fitted per object when no CAD model is given | about 600K synthetic scenes, 1.2M images | rigid pose; tracking by the refiner alone |

# Mathematical Description

## Pose and frames

The BOP benchmark writes a pose as a $4 \times 4$ matrix $P = [R, t; 0, 1]$ with $R$ a $3 \times 3$ rotation and $t$ a $3 \times 1$ translation. It maps a homogeneous model point $x_m$ to the camera frame:

$$
x_c = P\,x_m .
$$

PoseCNN states the same transform as the rigid $SE(3)$ transform from the object frame $O$ to the camera frame $C$, with $\mathbf T$ the coordinate of the origin of $O$ in $C$. [MegaPose](/atlas/megapose) writes it $\mathcal{T}_{CO}$. These conventions agree; the symbols differ between papers and this page keeps each paper's own.

## Translation from the image

With focal lengths $f_x, f_y$ and principal point $(p_x, p_y)$, PoseCNN relates the translation to the projected object centre by the pinhole equations:

$$
c_x = f_x \frac{T_x}{T_z} + p_x, \qquad c_y = f_y \frac{T_y}{T_z} + p_y .
$$

PoseCNN estimates $(c_x, c_y)$ and $T_z$ separately and recovers $T_x, T_y$ from these equations; the centre regression target is a unit vector toward the centre because the paper reports a unit vector as scale-invariant and easier to train.

## Pose-error metrics

PoseCNN states two distances (Eqs. 5 and 6 of that paper), adopting ADD from Hinterstoisser et al. and using its closest-point form ADD-S for symmetric objects, over the model points $\mathcal M$ ($m$ points), with $(\mathbf R, \mathbf T)$ the true and $(\tilde{\mathbf R}, \tilde{\mathbf T})$ the estimated pose:

$$
\mathrm{ADD} = \tfrac1m\sum_{\mathbf x\in\mathcal M}\|(\mathbf R\mathbf x+\mathbf T) - (\tilde{\mathbf R}\mathbf x+\tilde{\mathbf T})\|,
$$

$$
\mathrm{ADD\text{-}S} = \tfrac1m\sum_{\mathbf x_1\in\mathcal M}\min_{\mathbf x_2\in\mathcal M}\|(\mathbf R\mathbf x_1+\mathbf T) - (\tilde{\mathbf R}\mathbf x_2+\tilde{\mathbf T})\| .
$$

ADD-S is used for symmetric objects. The BOP paper describes the corresponding errors of the earlier LINEMOD work as $e_{ADD}$ (distance to the same vertex) and $e_{ADI}$ (distance to the closest vertex), with the correctness criterion that the error is at most $\theta_{AD} = 0.1\,d$, with $d$ the object diameter. BOP states that $e_{ADI}$ can be unintuitively low because of many-to-one vertex matching.

BOP uses the Visible Surface Discrepancy $e_{VSD}$ of earlier work by Hodaň et al. in a revised form with a binary per-pixel cost. The model is rendered at the estimated and ground-truth poses, giving distance maps $\hat S$ and $\bar S$; the test-image distance map gives visibility masks $\hat V$ and $\bar V$. With misalignment tolerance $\tau$:

$$
e_{VSD} = \operatorname{avg}_{p \in \hat V \cup \bar V} \begin{cases} 0 & p \in \hat V \cap \bar V,\ |\hat S(p) - \bar S(p)| < \tau \\ 1 & \text{otherwise.} \end{cases}
$$

A pose is correct if $e_{VSD} < \theta$; the benchmark's default for robotic manipulation is $\tau = 20$ mm and $\theta = 0.3$. The error is computed over the visible part of the surface only, so poses that cannot be distinguished are treated as equivalent. BOP reports recall, the fraction of test targets with a correct pose, averaged over datasets.

Other metrics appear per paper and are not interchangeable:

- PoseCNN and DenseFusion report the area under the accuracy-threshold curve of ADD or ADD-S, with a maximum threshold of 10 cm (PoseCNN) or 0.1 m (DenseFusion).
- PVNet reports a 2D projection accuracy (correct below 5 pixels) and ADD(-S) with a threshold of 10% of the model diameter.
- NOCS reports mean average precision at 3D IoU thresholds of 25% and 50% and at joint $n$ degrees, $m$ cm thresholds, since it estimates size.
- MegaPose reports BOP average recall on the seven BOP core datasets; FoundationPose reports it on three of them (LM-O, YCB-V, T-LESS) for the CAD-model setup and AUC of ADD/ADD-S or ADD-0.1d recall for the reference-image setup.

## Symmetry

Rotations that leave an object's appearance unchanged make the pose ambiguous. The surveyed methods handle this in different places.

- PoseCNN uses ShapeMatch-Loss, a closest-point rotation loss that does not penalise rotations equivalent under shape symmetry and needs no symmetry specification. DenseFusion uses the closest point in the loss for symmetric objects, which must be identified before training.
- PVNet uses a canonical pose in training for symmetric objects, following BB8. NOCS takes the minimum of its coordinate loss over a set of rotations about a symmetry axis, $L_s = \min_i L(\tilde y_i, y^*)$ with $|\theta| \le 6$.
- CosyPose defines the symmetry set $\mathcal S(l)$ of an object, discretising infinite symmetries into 64 rotation angles around each symmetry axis, and uses the symmetric distance $D_l$ below in its loss and in cross-view matching, and a symmetry-aware reprojection loss in global refinement.
- MegaPose scores hypotheses by classification, so several poses can be scored as correct and symmetry knowledge is not needed in training. The DOPE paper states no mechanism for symmetric objects and lists it as further research.

With $\mathcal X_l$ the set of 3D model points of object $l$, CosyPose's symmetric distance between two poses is

$$
D_l(T_1,T_2)=\min_{S\in\mathcal S(l)}\frac1{|\mathcal X_l|}\sum_{x\in\mathcal X_l}\|T_1Sx-T_2x\|_2 .
$$

## Registration back-ends

[ICP](/atlas/icp-registration) minimises the mean-square distance between data points $\mathbf p_i$ and matched model points $\mathbf x_i$ over a registration state $\mathbf q = [\mathbf q_R \mid \mathbf q_T]^\top$:

$$
f(\mathbf q) = \frac{1}{N_p} \sum_{i=1}^{N_p} \lVert \mathbf x_i - R(\mathbf q_R)\,\mathbf p_i - \mathbf q_T \rVert^2 .
$$

Each iteration pairs closest-point matching with this closed-form step, and the error sequence converges monotonically to a local minimum; global matching runs ICP from a set of initial rotations. [Point-pair feature matching](/atlas/point-pair-feature-matching) describes an ordered pair of oriented points by

$$
F(m_1, m_2) = \bigl(\|d\|_2,\ \angle(n_1, d),\ \angle(n_2, d),\ \angle(n_1, n_2)\bigr), \qquad d = m_2 - m_1 ,
$$

stores all model pairs in a hash table keyed by the quantised feature, and lets scene reference points vote for a model reference point and a rotation angle about its normal, which reduces six degrees of freedom to three per reference point. [FPFH with SAC-IA](/atlas/fpfh-sac-ia) uses, instead of a hash table and voting, a histogram descriptor and a sample-consensus search; it needs estimated normals and reports no pose of a named object.

## Keypoints and PnP

PVNet and DOPE predict image coordinates and lift them to a pose with a PnP solver ([EPnP](/atlas/epnp)). PVNet's per-pixel field is the unit vector from pixel $\mathbf p$ to keypoint $\mathbf x_k$:

$$
\mathbf v_k(\mathbf p)=\frac{\mathbf x_k-\mathbf p}{\|\mathbf x_k-\mathbf p\|_2}.
$$

Hypotheses from pairs of pixels are scored by a [RANSAC](/atlas/ransac)-like vote with cosine threshold $\theta = 0.99$ and kept as a weighted mean and covariance per keypoint; the pose then minimises a Mahalanobis distance, initialised by EPnP on the four keypoints with the smallest covariance traces. DOPE predicts the eight projected cuboid vertices and the centroid as belief maps, assigns vertices to centroids with vector fields, and calls EPnP when at least four vertices are found. Because the networks predict image coordinates, DOPE's authors argue the method can run on a camera with different intrinsics without retraining.

## Dense correspondence

NOCS predicts for each pixel a coordinate in the Normalized Object Coordinate Space, a unit cube in which instances of a category are scaled so that the diagonal of the tight bounding box has length 1. The metric depth points of the mask and the predicted normalised points are aligned by a 7-DoF similarity (scale, rotation, translation) estimated with the Umeyama algorithm inside RANSAC.

## Render-and-compare refinement

CosyPose, MegaPose and FoundationPose refine a pose by rendering the object at the current estimate and predicting an update from the rendering and the image crop. CosyPose's update, with $(v_x, v_y)$ the shift of the rendered object centre in pixels, $v_z$ a multiplicative depth factor and $f^C$ the focal lengths of the cropped camera, is

$$
x^{k+1}=\Big(\tfrac{v_x}{f^C_x}+\tfrac{x^k}{z^k}\Big)z^{k+1},\quad y^{k+1}=\Big(\tfrac{v_y}{f^C_y}+\tfrac{y^k}{z^k}\Big)z^{k+1},\quad z^{k+1}=v_z\,z^k,\quad R^{k+1}=R\,R^k .
$$

MegaPose states that it reuses this update and the CosyPose loss, and extends the approach to objects unseen at training time with a new coarse model, a new refiner and new training data. MegaPose's refiner receives four rendered views; FoundationPose states that a single rendered view at the current pose suffices and predicts translation and rotation updates applied separately in the camera frame. CosyPose adds multi-view matching and a global refinement that is an object-level analogue of [bundle adjustment](/atlas/bundle-adjustment): the unknowns are object and camera poses and the measurements are single-view candidate poses.

# Numerical Concerns

- **Local minima.** ICP converges to a local minimum of the starting basin, and a fixed set of initial rotations does not guarantee the global one. ICP assumes all data points lie on the model, so outliers and points from other objects must be removed first (Besl-McKay treat outlier removal as preprocessing). PoseCNN states that its ShapeMatch-Loss shares ICP's tendency toward local minima in pose space, and that its ICP refinement is not robust to local minima, so several perturbed poses are refined and the best is selected.
- **Initial pose for refiners.** MegaPose names inaccurate initial pose estimates as its most common failure; the refiner can fail if the initial error is too large. Its coarse model classifies whether a hypothesis lies within the refiner's basin of attraction, with $5 \times 104 = 520$ hypotheses at test time.
- **Depth ambiguity.** CosyPose states that single-view methods treat objects independently and suffer from depth ambiguity. MegaPose reports that a CAD model of incorrect scale gives a wrong depth.
- **Depth normalisation.** MegaPose clips observed and rendered depth to $[0,\ z^k_{\mathcal O}+1]$ and centres it as $D/z^k_{\mathcal O}-1$ so that the network becomes invariant to absolute depth.
- **Minimal point counts.** DOPE needs at least four detected vertices for PnP; CosyPose relates two views only through at least three object candidates seen in both: two pairs hypothesise the relative camera pose and a third verifies it.
- **Metric thresholds.** The same baseline is reported with different figures under different protocols. PVNet quotes PoseCNN on YCB-Video as 61.0 ADD(-S) AUC, obtained from another paper, while PoseCNN's own colour-only Table II gives 53.7 for ADD and 75.9 for ADD-S. BOP reports that raising $\tau$ from 20 to 80 mm raises scores only slightly for most methods. Numbers from different papers are not comparable without the metric, threshold and data.
- **Annotation accuracy.** PoseCNN notes that ground-truth accuracy on YCB-Video is limited by rolling shutter, model inaccuracies, RGB-depth asynchrony and uncertain intrinsics and extrinsics.
- **Discretisation.** Point-pair feature matching quantises angles into steps of $2\pi/30 = 12^\circ$ and distances in steps of $0.05$ of the model diameter by default; the poses from the accumulator are approximate and are improved by clustering and averaging.

# Where it appears

- [icp-registration](/atlas/icp-registration) — registers a data shape to a model shape by alternating closest-point matching and a closed-form rigid motion; instantiates the registration formalism with a local-minimum guarantee.
- [fpfh-sac-ia](/atlas/fpfh-sac-ia) — coarse rigid alignment of two overlapping partial views from FPFH descriptors and sample consensus; instantiates the correspondence-and-consensus pattern without a named object.
- [point-pair-feature-matching](/atlas/point-pair-feature-matching) — pose of a known free-form object in a scene by voting over point-pair features; instantiates registration without an initial pose.
- [posecnn](/atlas/posecnn) — instance-level pose from RGB by voting for the 2D centre and $T_z$ and regressing a quaternion; introduces ShapeMatch-Loss and the YCB-Video dataset.
- [pvnet](/atlas/pvnet) — keypoint voting with uncertainty-weighted PnP; instantiates the keypoints-plus-PnP back-end.
- [densefusion](/atlas/densefusion) — RGB-D pose by per-pixel fusion and learned refinement in place of ICP.
- [dope](/atlas/dope) — cuboid-vertex belief maps and EPnP, trained on synthetic data only.
- [nocs](/atlas/nocs) — category-level pose and size by dense normalised coordinates and a similarity fit.
- [cosypose](/atlas/cosypose) — render-and-compare refinement with multi-view matching and object-level global refinement.
- [megapose](/atlas/megapose) — render-and-compare for novel objects given a CAD model at inference.
- [foundationpose](/atlas/foundationpose) — novel-object pose and tracking from a CAD model or reference images, with a neural object field.

The page rests on [pose-estimation](/atlas/pose-estimation), [pinhole-camera-model](/atlas/pinhole-camera-model) and [ransac](/atlas/ransac); related concepts are [feature-descriptors](/atlas/feature-descriptors) and [bundle-adjustment](/atlas/bundle-adjustment).

# References

1. P. J. Besl, N. D. McKay. *A method for registration of 3-D shapes.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 1992. [doi:10.1109/34.121791](https://doi.org/10.1109/34.121791)
2. R. B. Rusu, N. Blodow, M. Beetz. *Fast Point Feature Histograms (FPFH) for 3D registration.* IEEE International Conference on Robotics and Automation (ICRA), 2009. [doi:10.1109/robot.2009.5152473](https://doi.org/10.1109/robot.2009.5152473)
3. B. Drost, M. Ulrich, N. Navab, S. Ilić. *Model globally, match locally: Efficient and robust 3D object recognition.* IEEE Conference on Computer Vision and Pattern Recognition (CVPR), 2010. [doi:10.1109/cvpr.2010.5540108](https://doi.org/10.1109/cvpr.2010.5540108)
4. Y. Xiang, T. Schmidt, V. Narayanan, D. Fox. *PoseCNN: A Convolutional Neural Network for 6D Object Pose Estimation in Cluttered Scenes.* Robotics: Science and Systems (RSS), 2018. [doi:10.15607/rss.2018.xiv.019](https://doi.org/10.15607/rss.2018.xiv.019)
5. J. Tremblay, T. To, B. Sundaralingam, Y. Xiang, D. Fox, S. T. Birchfield. *Deep Object Pose Estimation for Semantic Robotic Grasping of Household Objects.* Conference on Robot Learning (CoRL), 2018. [arXiv:1809.10790](https://arxiv.org/pdf/1809.10790)
6. T. Hodaň, F. Michel, E. Brachmann, W. Kehl, A. G. Buch, D. Kraft, B. Drost, J. Vidal, S. Ihrke, X. Zabulis, C. Şahin, F. Manhardt, F. Tombari, T. Kim, J. Matas, C. Rother. *BOP: Benchmark for 6D Object Pose Estimation.* European Conference on Computer Vision (ECCV), 2018. [arXiv:1808.08319](https://arxiv.org/pdf/1808.08319)
7. S. Peng, Y. Liu, Q. Huang, X. Zhou, H. Bao. *PVNet: Pixel-Wise Voting Network for 6DoF Pose Estimation.* IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR), 2019. [doi:10.1109/cvpr.2019.00469](https://doi.org/10.1109/cvpr.2019.00469)
8. C. Wang, D. Xu, Y. Zhu, R. Martín-Martín, C. Lu, L. Fei-Fei, S. Savarese. *DenseFusion: 6D Object Pose Estimation by Iterative Dense Fusion.* IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR), 2019. [doi:10.1109/cvpr.2019.00346](https://doi.org/10.1109/cvpr.2019.00346)
9. H. Wang, S. Sridhar, J. Huang, J. Valentin, S. Song, L. J. Guibas. *Normalized Object Coordinate Space for Category-Level 6D Object Pose and Size Estimation.* IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR), 2019. [doi:10.1109/cvpr.2019.00275](https://doi.org/10.1109/cvpr.2019.00275)
10. Y. Labbé, J. Carpentier, M. Aubry, J. Šivic. *CosyPose: Consistent Multi-view Multi-object 6D Pose Estimation.* European Conference on Computer Vision (ECCV), 2020. [doi:10.1007/978-3-030-58520-4_34](https://doi.org/10.1007/978-3-030-58520-4_34)
11. Y. Labbé, L. Manuelli, A. Mousavian, S. Tyree, S. T. Birchfield, J. Tremblay, J. Carpentier, M. Aubry, D. Fox, J. Šivic. *MegaPose: 6D Pose Estimation of Novel Objects via Render & Compare.* Conference on Robot Learning (CoRL), 2022. [arXiv:2212.06870](https://arxiv.org/pdf/2212.06870)
12. B. Wen, W. Yang, J. Kautz, S. T. Birchfield. *FoundationPose: Unified 6D Pose Estimation and Tracking of Novel Objects.* IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR), 2024. [doi:10.1109/cvpr52733.2024.01692](https://doi.org/10.1109/cvpr52733.2024.01692)
