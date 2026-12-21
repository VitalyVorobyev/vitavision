---
title: "PVNet"
date: 2026-12-13
summary: "Single-RGB-image 6DoF pose network for known rigid objects: a fully convolutional net predicts per-pixel unit vectors to object keypoints, weighted voting yields a mean and covariance per keypoint, and an uncertainty-driven PnP recovers the pose."
tags: ["deep-learning", "pose-estimation", "voting", "dense-prediction"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: intermediate
arch_family: cnn
prerequisites: [object-pose-estimation, pose-estimation, ransac, pinhole-camera-model]
failureModes: []
relations:
  - type: compared_with
    target: cosypose
    confidence: medium
    caution: "CosyPose's Table 1a compares only its single-view refiner, started from PoseCNN's coarse poses, with PVNet; its multi-view stages have no PVNet counterpart."
sources:
  primary: peng2019-pvnet
  references:
    - fischler1981-ransac
    - lepetit2009-epnp
    - he2016-resnet
    - xiang2018-posecnn
    - labbe2020-cosypose
  notes: |
    Eq. 1 (unit vector), Eq. 2 (voting score, theta = 0.99), Eqs. 3-4 (weighted mean and covariance), FPS keypoints: Section 3.1.
    Eq. 5 (Mahalanobis objective), EPnP initialisation, Levenberg-Marquardt: Section 3.2. Architecture, Eq. 6, data, schedule: Sections 4, 4.1.
    Metrics: Section 5.2. Results: Tables 1-7 (Sections 5.3, 5.4); runtime: Section 5.5.
    Cache is the arXiv v1 preprint (1812.11788v1); the page follows the preprint.
implementations:
  - role: official
    repo: https://github.com/zju3dv/pvnet
    commit: e5c74f73c31f2b3f50bb10f02292a4dcb01e649a
    framework: pytorch
    license: Apache-2.0
draft: false
---

# Motivation

Takes one RGB image of a known rigid object with a 3D model and outputs its 6DoF pose $(R;\mathbf t)$ from the object frame to the camera frame, including under occlusion and truncation by the image border (Abstract, §1, §3). The distinguishing property is the keypoint representation: instead of regressing keypoint coordinates or heatmaps, every object pixel predicts a unit vector pointing to each 2D keypoint, so a keypoint that is occluded or outside the image is still located from the directions estimated at the visible pixels (§1, §3.1). The page follows the arXiv preprint (v1).

# Architecture

**Family & shape.** Fully convolutional encoder-decoder with two heads, followed by a non-learned voting and PnP stage. The input is an $H\times W\times 3$ image; for $C$ object classes and $K$ keypoints per class the network outputs an $H\times W\times(K\times 2\times C)$ tensor of unit vectors and an $H\times W\times(C+1)$ tensor of class probabilities (the semantic segmentation) (§4). The encoder is a pretrained ResNet-18 (see [ResNet](/atlas/resnet)) with three revisions: once the feature map is $H/8\times W/8$ no further downsampling is applied (the subsequent pooling layers are discarded); the following convolutions are replaced by dilated convolutions so the receptive fields are unchanged; the fully connected layers are replaced by convolutions. The decoder applies skip connections, convolution and upsampling until the feature map reaches $H\times W$, and a final $1\times1$ convolution produces the vectors and class probabilities (§4).

**Blocks.**

:::definition[Unit-vector field]
For a pixel $\mathbf p$ and keypoint $\mathbf x_k$, the target is the unit vector pointing from the pixel to the keypoint (Eq. 1).

$$\mathbf v_k(\mathbf p)=\frac{\mathbf x_k-\mathbf p}{\|\mathbf x_k-\mathbf p\|_2}$$
:::

Keypoints are defined on the 3D model by farthest point sampling (FPS): the keypoint set is initialised with the object centre, and the surface point farthest from the current set is added repeatedly (§3.1). Bounding-box corners are avoided because they lie far from the object pixels, which gives larger localisation errors when hypotheses are generated from vectors that start at object pixels (§3.1). The paper suggests $K=8$ from the ablation; the evaluated "FPS 8" configuration uses 8 surface keypoints plus the object centre, i.e. 9 points (§3.1, §5.3, Table 1 caption).

Voting for one keypoint (§3.1). The object pixels $O$ come from the semantic labels. Two of them are chosen at random and the intersection of their vectors is a hypothesis $\mathbf h_{k,i}$ for $\mathbf x_k$. The step is repeated $N$ times; the paper does not state a value for $N$. All object pixels then vote for each hypothesis with the score (Eq. 2)

$$w_{k,i}=\sum_{\mathbf p\in O}\mathbb I\!\left(\frac{(\mathbf h_{k,i}-\mathbf p)^{T}}{\|\mathbf h_{k,i}-\mathbf p\|_2}\,\mathbf v_k(\mathbf p)\ge\theta\right),\qquad \theta=0.99,$$

where $\mathbb I$ is the indicator and $\theta=0.99$ in all experiments. For unit vectors this is a cosine threshold, $\arccos 0.99\approx 8.1^\circ$. At test time the network output need not be unit length, since the voting uses only the directions of the vectors (§4.1). The scheme is RANSAC-like (see [RANSAC](/atlas/ransac)): a minimal sample of two pixels, and consensus counted over object pixels. It differs in keeping all $N$ weighted hypotheses instead of selecting a single winner; they define a spatial distribution per keypoint through the weighted mean and covariance (Eqs. 3, 4):

$$\boldsymbol\mu_k=\frac{\sum_{i=1}^N w_{k,i}\,\mathbf h_{k,i}}{\sum_{i=1}^N w_{k,i}},\qquad \boldsymbol\Sigma_k=\frac{\sum_{i=1}^N w_{k,i}(\mathbf h_{k,i}-\boldsymbol\mu_k)(\mathbf h_{k,i}-\boldsymbol\mu_k)^T}{\sum_{i=1}^N w_{k,i}}.$$

Multiple instances are handled by generating hypotheses of object centres, taking the modes as instance centres, and assigning each pixel to the nearest instance centre it votes for (§3.1); no multi-instance experiment is reported.

Uncertainty-driven PnP (§3.2). With $\mathbf X_k$ the 3D keypoint and $\pi$ the perspective projection, the pose minimises the Mahalanobis distance (Eq. 5)

$$\min_{R,\mathbf t}\ \sum_{k=1}^K(\tilde{\mathbf x}_k-\boldsymbol\mu_k)^T\boldsymbol\Sigma_k^{-1}(\tilde{\mathbf x}_k-\boldsymbol\mu_k),\qquad \tilde{\mathbf x}_k=\pi(R\mathbf X_k+\mathbf t).$$

$R$ and $\mathbf t$ are initialised by [EPnP](/atlas/epnp) on the four keypoints whose covariance matrices have the smallest traces, then Eq. 5 is solved with the Levenberg-Marquardt algorithm. The paper's motivation is that common PnP solvers ignore that different keypoints have different confidences. The implementation uses OpenCV for the EPnP initialisation, Ceres for Eq. 5, and CUDA for hypothesis generation, voting and density estimation (§4). Camera intrinsics are needed for $\pi$; the paper does not describe how they enter.

**Training.** Loss (Eq. 6): smooth $\ell_1$ (as in Fast R-CNN) on the $x$ and $y$ components of the vector error $\Delta\mathbf v_k=\tilde{\mathbf v}_k-\mathbf v_k$, summed over keypoints and over object pixels $O$ only; the semantic labels use softmax cross-entropy, and the relative weight of the two losses is not stated (§4.1).

$$\ell(\mathbf w)=\sum_{k=1}^K\sum_{\mathbf p\in O}\ell_1(\Delta\mathbf v_k(\mathbf p;\mathbf w)|_x)+\ell_1(\Delta\mathbf v_k(\mathbf p;\mathbf w)|_y)$$

Data: per object 10000 rendered images with uniform viewpoints plus 10000 "Cut and Paste" images, with SUN397 backgrounds; online augmentation by random cropping, resizing, rotation and colour jittering. Learning rate 0.001, halved every 20 epochs, 200 epochs. For symmetric objects a canonical pose is used during training, following BB8 (§4). The paper does not state the optimiser, batch size, training input resolution or how much real LINEMOD data is used, and gives no training details for the YCB-Video model. Occlusion LINEMOD and Truncation LINEMOD are test-only; the models evaluated on them are trained on LINEMOD only (§5.1).

Metrics (§5.2): 2D projection, correct when the mean distance between model points projected under the estimated and ground-truth poses is below 5 pixels; ADD, correct when the mean distance between model points transformed by the two poses is below 10% of the model diameter, with the closest-point variant (ADD-S) for symmetric objects (eggbox, glue), written ADD(-S); on YCB-Video the ADD(-S) AUC, the area under the accuracy-threshold curve. Truncation LINEMOD is built by randomly cropping LINEMOD images so that 40% to 60% of the target object remains (§5.1).

Results, accuracy in % (§5.3, §5.4). Averages over objects:

| dataset and metric | compared | PVNet |
|---|---|---|
| LINEMOD, 2D projection (Table 2) | BB8 83.9, Tekin 90.37, BB8 refined 89.3 | 99.00 |
| LINEMOD, ADD(-S) (Table 3) | BB8 43.6, SSD-6D 2.42, Tekin 55.95, BB8 refined 62.7, SSD-6D refined 79 | 86.27 |
| Occlusion LINEMOD, 2D projection (Table 4) | Tekin 6.16, PoseCNN 17.2, Oberweger 60.9 | 61.06 |
| Occlusion LINEMOD, ADD(-S) (Table 5) | Tekin 6.42, PoseCNN 24.9, Oberweger 30.4 | 40.77 |
| Truncation LINEMOD, 2D projection / ADD(-S) (Table 6) | no baseline reported | 58.06 / 31.48 |
| YCB-Video, 2D projection (Table 7) | PoseCNN 3.72, Oberweger 39.4 | 47.4 |
| YCB-Video, ADD(-S) AUC (Table 7) | PoseCNN 61.0, Oberweger 72.8 | 73.4 |

The PoseCNN numbers on YCB-Video were obtained from Oberweger et al. (§5.4). Without refinement PVNet exceeds the other LINEMOD ADD(-S) methods by at least 30.32 points, and exceeds SSD-6D with refinement by 7.27 points (§5.4). On Occlusion LINEMOD it exceeds Oberweger by 10.37 points of ADD(-S) (§5.4). On Truncation LINEMOD the released model of Tekin et al. gives no reasonable results, as it is not designed for that case (§5.4).

Ablation on Occlusion LINEMOD, ADD(-S) average (Table 1): Tekin 6.42; BBox 8 (the same pipeline with 8 bounding-box corners plus the object centre) 33.88; FPS 4 17.96; FPS 8 39.76; FPS 12 39.92; FPS 8 with the uncertainty-driven PnP 40.77, the final configuration. The columns without the uncertainty-driven PnP use EPnP. The gap between FPS 8 and FPS 12 is negligible. The uncertainty-driven PnP raises the average by 1.01 points but is not uniformly better per object: ape 15.81 against 17.44 and duck 25.24 against 26.12 are lower, driller 65.65 against 62.19 and eggbox 50.17 against 44.96 are higher. No ablation of $\theta$, $N$ or the segmentation is reported.

**Complexity.** Runtime for a $480\times640$ image on a desktop with an Intel i7 3.7 GHz CPU and a GTX 1080 Ti: 10.9 ms data loading, 3.3 ms network forward pass, 22.8 ms voting, 3.1 ms uncertainty-driven PnP, 40.1 ms in total, about 25 fps (§5.5). Parameter count and FLOPs are not reported.

# Implementations

The repository is the authors' release; its README points to a separate "clean-pvnet" repository for custom-dataset training.

# Assessment

**Novelty.**

- Represents each keypoint by a per-pixel unit-vector field and localises it by voting, in contrast to direct regression of coordinates and fixed-size heatmaps (§1, §2).
- Treats the voting as RANSAC-like but retains all weighted hypotheses, giving a mean and covariance per keypoint instead of a single point estimate (§3.1).
- Uses the per-keypoint covariances in a Mahalanobis PnP objective, initialised by EPnP on the four lowest-trace keypoints (§3.2).
- The paper notes that PoseCNN ([PoseCNN](/atlas/posecnn)) "proposed a similar idea to detect objects", which PVNet uses to localise keypoints (§1).

**Strengths.**

- LINEMOD ADD(-S) average 86.27 against 79 for SSD-6D with refinement and 55.95 for Tekin et al. (Table 3).
- Occlusion LINEMOD ADD(-S) average 40.77 against 30.4 for Oberweger et al. (Table 5, 2018).
- Real-time: about 25 fps on a GTX 1080 Ti for a $480\times640$ image (§5.5).
- Pixel-wise voting is more robust to occlusion than the regression of Tekin et al. when both use the same bounding-box keypoints (Table 1, Tekin 6.42 against BBox 8 33.88).

**Limitations.**

- Requires a 3D model of each object, per-pixel semantic labels for training, known camera parameters and RGB input of the object; depth is not used (§3.1, §5.4).
- Failure cases on Truncation LINEMOD occur where the visible parts are too ambiguous, obvious for small objects such as duck (ADD(-S) 12.36) and ape (12.78) (Fig. 5, §5.4, Table 6).
- Per-object results on Occlusion LINEMOD fall below Oberweger et al. on some objects: eggbox 2D projection 8.43 against 13.1, and ape ADD(-S) 15.81 against 17.6 (Tables 4, 5); the paper's claim is for the averages.
- The paper does not discuss near-singular covariances $\boldsymbol\Sigma_k$ in Eq. 5, gives no sensitivity study for $\theta$, and has no limitations section.
- For the choice between this model and PoseCNN, see [When to choose PoseCNN over PVNet](/atlas/posecnn#when-to-choose-posecnn-over-pvnet).

## When to choose PVNet over CosyPose

On YCB-Video the CosyPose paper's Table 1a reports AUC of ADD(-S) 73.4 for PVNet against 84.5 for CosyPose, single view; 73.4 is also PVNet's own Table 7 value. CosyPose is ahead on that table. Its figure starts from PoseCNN's detections and coarse poses on YCB-Video, so it measures a refiner applied to another network's output.

CosyPose's multi-view stages (object matching across views, scene refinement) have no PVNet counterpart and need at least three inlier candidate pairs per view pair (CosyPose paper, §3.3). PVNet is single-view.

The reasons to choose PVNet come from its own paper: keypoint voting is built for occlusion and truncation, with ADD(-S) 40.77 on Occlusion LINEMOD (Table 5) and 31.48 on Truncation LINEMOD (Table 6), and the paper reports about 25 fps on a 480x640 image on an Intel i7 3.7 GHz CPU with a GTX 1080 Ti GPU. CosyPose's paper reports about 320 ms for 4 views with 6 detections per view and states no hardware. The two timings are not comparable: the settings and the hardware reporting differ.

PVNet's runtime breakdown (data loading, network forward pass, voting, uncertainty-driven PnP) lists no rendering step, whereas CosyPose's refiner compares a rendering with the image. The CosyPose paper reports no LINEMOD results; it evaluates on YCB-Video and T-LESS.

# References

1. S. Peng, Y. Liu, Q. Huang, X. Zhou, H. Bao. *PVNet: Pixel-Wise Voting Network for 6DoF Pose Estimation.* CVPR, 2019. [arXiv:1812.11788](https://arxiv.org/pdf/1812.11788)
2. M. A. Fischler, R. C. Bolles. *Random Sample Consensus.* Commun. ACM, 1981. (RANSAC)
3. V. Lepetit, F. Moreno-Noguer, P. Fua. *EPnP: An Accurate O(n) Solution to the PnP Problem.* IJCV, 2009. (EPnP)
4. K. He, X. Zhang, S. Ren, J. Sun. *Deep Residual Learning for Image Recognition.* CVPR, 2016. (ResNet-18 encoder)
5. Y. Xiang, T. Schmidt, V. Narayanan, D. Fox. *PoseCNN.* RSS, 2018. (similar idea for object detection; YCB-Video benchmark)
6. Y. Labbé, J. Carpentier, M. Aubry, J. Šivic. *CosyPose: Consistent Multi-View Multi-Object 6D Pose Estimation.* ECCV, 2020. [arXiv:2008.08465](https://arxiv.org/pdf/2008.08465)
