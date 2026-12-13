---
paper_id: xiang2018-posecnn
title: "PoseCNN: A Convolutional Neural Network for 6D Object Pose Estimation in Cluttered Scenes"
authors: ["Y. Xiang", "T. Schmidt", "V. Narayanan", "D. Fox"]
year: 2018
url: https://arxiv.org/pdf/1711.00199
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, hough-transform, vgg, fcn-semantic-segmentation, faster-rcnn, ransac, pinhole-camera-model, epnp]
---

# Setting

Estimate the 6D pose of known objects (a 3D model is available and the object coordinate system is defined in the model's 3D space) from a single image. The pose is the rigid SE(3) transform from the object frame O to the camera frame C: a rotation R and a translation T, where T is the coordinate of the origin of O in C (§III). Input is an RGB image; camera intrinsics (focal lengths, principal point) are assumed known for the translation recovery (§I, §III-C). Depth is optional and used only by a separate ICP refinement stage (§V-D). Scenes are cluttered with occlusions between objects and include texture-less and symmetric objects. Output per detected object: a class, a quaternion (R) and T = (Tx, Ty, Tz).

# Core idea

The network decouples translation from rotation because "these two parameters have distinct visual properties" (§III): T determines object location and scale in the image, R determines appearance. A shared VGG16-style backbone feeds three branches (Fig. 2, §III-A).

1. Semantic labelling: per-pixel class scores (FCN-inspired, §III-B).
2. Translation: each pixel regresses a unit vector towards the 2D object centre plus the centre depth, Eq. 2. A Hough voting layer aggregates pixel votes into the 2D centre c; Tz is the mean of the inlier depth predictions; Tx, Ty follow from the pinhole Eq. 1 (§III-C).
3. Rotation: the bounding box of the voting inliers is used for two RoI pooling layers on backbone features, followed by fully connected layers that output one quaternion per class (§III-D).

Rotation is trained with PoseLoss (Eq. 3, point-wise distance between rotated model points) or ShapeMatch-Loss (Eq. 4, closest-point distance, so rotations equivalent under the object's shape symmetry are not penalised, with no symmetry specification needed).

Equations (transcribed from the paper; symbols as in the paper):

- Eq. 1 (pinhole projection of T): $c_x = f_x T_x / T_z + p_x$, $c_y = f_y T_y / T_z + p_y$, with focal lengths $f_x, f_y$ and principal point $(p_x, p_y)$. If the object origin is the object's centroid, $\mathbf c$ is called the 2D centre (§III-C).
- Eq. 2 (per-pixel regression target for pixel $\mathbf p=(x,y)^T$): $(x,y) \to \big(n_x = \tfrac{c_x - x}{\|\mathbf c - \mathbf p\|},\ n_y = \tfrac{c_y - y}{\|\mathbf c - \mathbf p\|},\ T_z\big)$. The network regresses the unit vector $\mathbf n$ rather than the displacement $\mathbf c-\mathbf p$ because it is "scale-invariant and therefore easier to be trained (as we verified experimentally)" (§III-C).
- Eq. 3 (PoseLoss): $\mathrm{PLoss}(\tilde{\mathbf q},\mathbf q) = \tfrac{1}{2m}\sum_{\mathbf x\in\mathcal M}\|R(\tilde{\mathbf q})\mathbf x - R(\mathbf q)\mathbf x\|^2$, with $\mathcal M$ the set of 3D model points, $m$ their number, $R(\tilde{\mathbf q})$ and $R(\mathbf q)$ the rotation matrices of the estimated and ground-truth quaternions (§III-D).
- Eq. 4 (ShapeMatch-Loss): $\mathrm{SLoss}(\tilde{\mathbf q},\mathbf q) = \tfrac{1}{2m}\sum_{\mathbf x_1\in\mathcal M}\min_{\mathbf x_2\in\mathcal M}\|R(\tilde{\mathbf q})\mathbf x_1 - R(\mathbf q)\mathbf x_2\|^2$. The paper says that "just like ICP" it measures the offset between each point of the estimated orientation and the closest point of the ground-truth model, and "is minimized when the two 3D models match each other" (§III-D).
- Eq. 5 (ADD): $\mathrm{ADD} = \tfrac1m\sum_{\mathbf x\in\mathcal M}\|(\mathbf R\mathbf x+\mathbf T) - (\tilde{\mathbf R}\mathbf x+\tilde{\mathbf T})\|$ (§V-B), cited to Hinterstoisser et al. (ACCV 2012, ref [13]).
- Eq. 6 (ADD-S): $\mathrm{ADD\text{-}S} = \tfrac1m\sum_{\mathbf x_1\in\mathcal M}\min_{\mathbf x_2\in\mathcal M}\|(\mathbf R\mathbf x_1+\mathbf T) - (\tilde{\mathbf R}\mathbf x_2+\tilde{\mathbf T})\|$ (§V-B), used for symmetric objects.

Details of the branches (all §III):

- Backbone: the first stage has 13 convolutional layers and 4 max-pooling layers; it extracts feature maps at several resolutions shared by all tasks (§III-A). The second stage embeds the high-dimensional features into low-dimensional task-specific features.
- Semantic branch: two feature maps with channel dimension 512, at 1/8 and 1/16 of the image size, are reduced to 64 channels by two conv layers; the 1/16 map is doubled in resolution by a deconvolution; the two maps are summed; another deconvolution upsamples by 8x to the original size; a final conv outputs n channels (n = number of classes). Training uses a softmax cross-entropy loss; at test time a softmax gives class probabilities (§III-B).
- Centre branch: same architecture as the semantic branch, but embedding to 128 dimensions instead of 64; the last conv has $3\times n$ channels (direction x, direction y, distance per class). Training uses a smoothed L1 loss "as in [11]" (Fast R-CNN) (§III-C).
- Hough voting layer: inputs are the pixel-wise semantic labels and the centre regression. For each object class it computes a voting score for every image location, each pixel of the class adds votes for locations along the ray predicted by the network (Fig. 4), and the centre is the location of maximum score. For multiple instances of a class, non-maximum suppression is applied to the voting scores and locations above "a certain threshold" are kept (the threshold value is not given). Pixels voting for a centre are its inliers; Tz = mean of inlier depth predictions; the bounding box is the 2D rectangle bounding all inliers (§III-C). Implemented on GPU as in [31] (van den Braak et al.); no gradient is back-propagated through the Hough voting layer (§V-C).
- Rotation branch: two RoI pooling layers [11] crop and pool backbone features inside the predicted boxes; the pooled maps are added and fed to three FC layers; the first two have dimension 4096, the last has $4\times n$ (one quaternion per class) (§III-D).

# Claimed contributions

From §I ("In summary, our work has the following key contributions"):

- C1: "We propose a novel convolutional neural network for 6D object pose estimation named PoseCNN" that "achieves end-to-end 6D pose estimation and is very robust to occlusions between objects" (§I, first bullet; verbatim fragments).
- C2: "We introduce ShapeMatch-Loss, a new training loss function for pose estimation of symmetric objects" (§I, second bullet).
- C3: "We contribute a large scale RGB-D video dataset for 6D object pose estimation", with 6D annotations for 21 YCB objects (§I, third bullet; verbatim fragment plus paraphrase).

Also claimed in the abstract/§I: state-of-the-art results on OccludedLINEMOD when depth is used for ICP refinement (Table III); accurate estimation from colour alone is claimed on the strength of Fig. 8(b) and Table II.

§I also claims state-of-the-art "for both color only and RGB-D pose estimation" on OccludedLINEMOD; the colour-only claim rests on reprojection-error curves vs Tekin et al. [29] on 7 objects (Fig. 8(b)), whereas the colour-only ADD accuracy in Table III is 24.9.

# Assumptions

1. Hard: a 3D model of each object is available and defines the object frame; a model is needed for both the rotation losses (set $\mathcal M$) and ICP (§III, §V-D).
2. Hard: the set of object classes is fixed and known at training time (outputs are per class, $3n$ and $4n$ channels).
3. Hard for the translation recovery: known camera intrinsics (Eq. 1; §I "Assuming known camera intrinsics").
4. The origin of O is the object centroid for "2D centre" to coincide with the centroid projection (§III-C: "If the object origin O is the centroid of the object, we call c the 2D center").
5. Soft: training data comprises real images plus 80,000 synthetic images (§V-A); generalisation across real/synthetic is flagged as a concern when motivating the dataset (§IV: "care must be taken to ensure that performance generalizes between real and rendered scenes").
6. For the ICP stage: depth image available, ICP with projective data association and a point-plane residual (§V-D); the network's semantic labels crop the observed depth points; residuals above a threshold (value not given) are rejected and the rest minimised by gradient descent (§V-D).

# Failure regime

Stated in the paper:

- Small or low-texture objects: "the tuna fish can that is small and with less texture" is among the more difficult objects (§V-F); Table II ADD AUC for PoseCNN RGB is 70.4 / ADD-S 87.9 for it, and the 3D-coordinate baseline gets 5.4 / 10.4 (Table II).
- Objects with the same appearance: "The network is also confused by the large clamp and the extra large clamp since they have the same appearance" (§V-F). PoseCNN+ICP ADD AUC: large clamp 52.6, extra large clamp 28.7 (Table II).
- Symmetric objects under PLoss: rotation error histograms span 0 to 180 degrees for the wood block and large clamp, i.e. "the network is confused by the symmetric objects" (§V-E, Fig. 7); SLoss histograms concentrate at 180 degrees (wood block) and 0 and 180 degrees (large clamp), "since they are symmetric with respect to 180 degree rotation around their coordinate axes".
- Colour-only accuracy on OccludedLINEMOD is low under the strict threshold: mean 24.9 vs 78.0 with ICP (Table III); the paper says the threshold "is usually smaller than 2cm" and "It is very challenging for color-based methods to obtain 6D poses within such small threshold when there are occlusions" (§V-G).
- ICP depends on initialisation: ICP is "not robust to local minimums", so several perturbed poses are refined and the best is selected using the alignment metric of [33] (SegICP) (§V-D).
- Conclusion: "the SLoss sometimes results in local minimums in the pose space similar to ICP", and more efficient handling of symmetry is listed as future work (§VI).
- Annotation accuracy of the YCB-Video ground truth is limited by "the rolling shutter of the RGB sensor, inaccuracies in the object models, slight asynchrony between RGB and depth sensors, and uncertainties in the intrinsic and extrinsic parameters" (§IV-B).

# Numerical sensitivity

- Quaternion output: PLoss is "very similar to a regression loss on the quaternions, as we have verified experimentally" and is used "for consistency with the other loss" (footnote 1, §III-D). The paper does not state whether predicted quaternions are normalised before computing $R(\tilde{\mathbf q})$ (not stated).
- SLoss needs, for each of the m model points, a minimum over the m points of the other model: this is $O(m^2)$ per sample as written in Eq. 4; the paper does not discuss cost or any subsampling of $\mathcal M$ or implementation (not stated).
- Direction regression is scale-invariant relative to displacement regression (§III-C); the centre vote is independent of object scale ("the center can be estimated robustly independent of scale", §VI).
- The 3D translation depends on Tz via Eq. 1, so depth errors scale Tx and Ty errors (note's inference).
- Image resolution of YCB-Video is 640 x 480 (Table I). No training hyperparameters (learning rate, schedule, batch size, momentum value, image augmentation) are given beyond "SGD with momentum" (§V-C). Also not stated: the weighting of the three branch losses, which rotation loss (PLoss or SLoss) is used for which objects in Tables II/III (§V-G only says ShapeMatch-Loss was used for training on OccludedLINEMOD), the synthetic-image rendering protocol beyond "randomly placing objects in a scene", and the RoI pooling output size.

# Applicability

- Use when: known rigid objects (textured or texture-less) must be posed in cluttered, occluded scenes from RGB alone, with optional depth-based ICP refinement; objects may have shape symmetries (§I, §V).
- Don't use when: no 3D model is available; objects are not in the closed training class set; strict sub-2 cm accuracy is needed without depth refinement (colour-only OccludedLINEMOD result, Table III); objects with identical appearance but different size (large vs extra-large clamp) must be separated (§V-F).
- Compared against (in the paper): a 3D object-coordinate regression network with pre-emptive RANSAC (an in-paper baseline built from the same architecture, §V-D); Michel et al. [21], Hinterstoisser et al. [14] (PPF "Going further with point pair features"), Krull et al. [17], Brachmann et al. [3] on OccludedLINEMOD RGB-D (Table III); Tekin et al. [29] (single-shot 6D, colour) in Fig. 8(b).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| fcn-semantic-segmentation | "The design of the semantic labeling branch is inspired by the fully convolutional network in [19]" (§III-B; verbatim; the sentence continues "for semantic labeling" and spans two .txt lines) | feeds_into (fcn-semantic-segmentation -> a PoseCNN model page) | medium | FCN (2015) precedes PoseCNN (2018), so chronology holds. The paper says only the semantic branch is inspired by FCN; it is one named component. Propose only with user confirmation; target would be the new model page. |
| vgg | Backbone: the "first 13 convolutional layers ... are initialized with the VGG16 network [27] trained on ImageNet" (§V-C; paraphrase of the passage) | feeds_into (vgg -> posecnn) | medium | The first stage (13 conv + 4 max-pool) and the rotation branch's first two FC layers (4096) are VGG16's, initialised from ImageNet VGG16 [27] (§III-A, §V-C); same pattern as the repo's VGG -> FCN example. Chronology 2014 <= 2018. Confirm with user. |
| faster-rcnn | RoI pooling and smoothed L1 loss are cited to Fast R-CNN [11] (Girshick 2015), not to Faster R-CNN (§III-C, §III-D) | none | high | The cited source is Fast R-CNN, not the `faster-rcnn` page. Do not link. |
| hough-transform | "Inspired by the traditional Implicit Shape Model (ISM) in which image patches vote for the object center for detection [18]" (§III-C); a Hough voting layer is integrated into the network (§III-C) | none | medium | The inspiration named is ISM (Leibe et al. 2004), which has no Atlas page. The existing `hough-transform` page is for lines; the paper cites no Hough or Duda-Hart paper for the method; its only Hough-transform citation is [31] (van den Braak et al. 2011, a GPU Hough-transform implementation) for the voting layer's implementation (§V-C). Mention in prose only. |
| pose-estimation | Defines 6D object pose as the SE(3) transform O to C (§III) | none (concept page, prerequisite) | high | Use as a model-page prerequisite, not a relation. |
| Michel2017 / Brachmann [3], [4] (3D object coordinate regression + RANSAC) | "regress image pixels to 3D object coordinates ... cannot handle symmetric objects" (§I); "But 3D coordinate regression encounters ambiguities in dealing with symmetric objects" (§II) | none (no Atlas page, no paper id registered) | n/a | Positioning claim only; refer by citation, not slug. |
| Tekin et al. 2018 [29] (single-shot 6D; not registered) | "Our method significantly outperforms [29] ... by a large margin, especially when the reprojection error threshold is small" (§V-G) | none (no page) | n/a | Comparison on 7 OccludedLINEMOD objects in Fig. 8(b), colour input; reprojection error metric. |
| hinterstoisser2012-linemod | Template-based methods "cannot handle occlusions between objects very well, since the template will have low similarity score if the object is occluded" (§II; refs [12, 13, 6]) | none | n/a | Registered paper without a page; Rule B/no page. PoseCNN trains on LINEMOD sequences and evaluates on OccludedLINEMOD (§V-A). |
| wang2019-densefusion / peng2019-pvnet / hodan2018-bop | not discussed (later work) | none | n/a | No claim in this paper about later work. |

# Connections

- Builds on: [Fast R-CNN (RoI pooling, smoothed L1 loss; not registered), FCN (Long et al. 2015), VGG16 (Simonyan and Zisserman 2014), Implicit Shape Model (Leibe et al. 2004), Brachmann et al. 2014/2016 (object coordinates; compared), Hinterstoisser et al. 2012 (ADD metric, LINEMOD), SegICP (Wong et al. 2017), Xiang and Fox 2017 DA-RNN]
- Enables: nothing is claimed in the paper; later pose-estimation work is not discussed. Sibling wave-6 notes in this repo: peng2019-pvnet, wang2019-densefusion, hodan2018-bop (not asserted by this paper).
- Refutes / supersedes: none.

# Atlas update plan

PoseCNN is a deep model with its own architecture, losses and dataset; it meets the model-page criterion (a named network architecture with substantial technical content). No equivalent page exists.

## NEW: posecnn
Type: model
Category: domain `pose-estimation`/`detection` (check the model schema's domain enum; `pose-estimation` is a concept slug and not necessarily a valid model domain), `arch_family: cnn` (VGG16 backbone plus FC heads).
Primary source: this paper (xiang2018-posecnn)
Prerequisites (existing slugs): `pose-estimation`, `pinhole-camera-model`.
Sections:
- Motivation: template-based methods lose against occlusion, feature-based methods need texture, 3D coordinate regression "cannot handle symmetric objects" (§I, §II); aim to combine both families in one network (§II).
- Architecture: the three-branch design above (backbone of 13 conv + 4 max-pool layers, embedding to 64 / 128 channels, 512-channel maps at 1/8 and 1/16 resolution, Hough voting layer, 2 RoI pooling layers, FC 4096-4096-$4n$). Include Fig. 2 description in prose; no diagram unless re-drawn as a generated SVG.
- Loss functions: softmax cross-entropy (labels), smoothed L1 (centre direction and depth), PLoss (Eq. 3) or SLoss (Eq. 4) for quaternion; PLoss is expressed in 3D model space; SLoss uses nearest model point and so needs no symmetry list; mention the paper's own caveat that SLoss "sometimes results in local minimums".
- Hough voting and translation recovery: Eq. 1 and Eq. 2; Tz as the mean over inliers; bounding box from inliers; NMS for multiple instances.
- Training: VGG16 ImageNet initialisation for the first 13 conv layers and first two FC layers of the rotation branch; SGD with momentum; TensorFlow; Hough layer on GPU; no gradient through the Hough layer; 80,000 synthetic images (§V-A, §V-C). Give hyperparameters as not stated.
- Dataset (YCB-Video): 21 objects, 92 videos, 133,827 frames, 640 x 480, 12 held-out videos, 80 for training, 2,949 key frames tested; object count per frame min 3, max 9, mean 4.47 (Table I, §V-A); Asus Xtion Pro Live in fast-cropping mode; annotation by manual first-frame poses, SDF refinement, depth tracking of the camera trajectory and global optimisation (§IV-A).
- Metrics: ADD (Eq. 5), ADD-S (Eq. 6), AUC of the accuracy-threshold curve with maximum threshold 10 cm on YCB-Video; 10% of model diameter fixed threshold on OccludedLINEMOD; reprojection-error curves for colour-only (§V-B, §V-F).
- Results: reproduce the "ALL" rows of Table II and Table III below, flagging that "RGB" is colour only and "+ICP" uses depth; do not compare numbers across tables.
- Assessment / limitations: from "Failure regime" above; note the paper's own statement that colour-only strictness is the reason for the low OccludedLINEMOD colour number.
- Relations (proposed, unconfirmed; the orchestrator confirms with the user): `{ type: feeds_into, ... }` from `fcn-semantic-segmentation` is a candidate only, see Stated relations. No `learned_alternative_of` edge proposed in this note: the paper does not position itself as replacing a classical page on disk; `ransac` appears only as the 3D-coordinate baseline's pre-emptive RANSAC (§V-D), and `epnp`/PnP is not mentioned in the paper.
- Implementations: paper states "Our code and dataset are available at https://rse-lab.cs.washington.edu/projects/posecnn/" (abstract); license must be verified at page-drafting time; model pages require verified implementations.

## UPDATE: pose-estimation
Section: Where it appears / Related methods
- Add a one-line pointer to the PoseCNN model page as a learned, single-image 6D object pose estimator that does not use 2D-3D correspondences; the page currently covers PnP and relative pose only (note's inference). Only after `posecnn` exists.

## No UPDATE: hough-transform, vgg, fcn-semantic-segmentation, faster-rcnn, epnp, ransac
- These pages' primary topics are not changed by this paper. `hough-transform` is about line detection; the paper's voting layer is a per-class Hough-style accumulation over rays but cites ISM, not the Hough transform. `epnp` and `ransac` are not used by PoseCNN itself.

Results tables (values copied from the PDF, p. 7 and p. 8):

Table II (YCB-Video, area under the accuracy-threshold curve, maximum threshold 10 cm). Columns: RGB (3D Coordinate; PoseCNN) and RGB-D (3D Coordinate; 3D Coordinate+ICP; PoseCNN+ICP), each as ADD / ADD-S. Symmetric objects are printed in red: bowl, wood block, large clamp, extra large clamp, foam brick. "ALL" row: RGB 3D Coordinate 15.1 / 29.8; RGB PoseCNN 53.7 / 75.9; RGB-D 3D Coordinate 64.6 / 83.7; 3D Coordinate+ICP 74.5 / 90.1; PoseCNN+ICP 79.3 / 93.0. Selected rows (ADD / ADD-S, in the same column order): master chef can 12.3/34.4, 50.9/84.0, 61.4/90.1, 72.7/95.7, 69.0/95.8; cracker box 16.8/40.0, 51.7/76.9, 57.4/77.4, 82.7/91.0, 80.7/91.8; bowl 2.7/25.4, 6.5/69.7, 8.7/67.4, 8.3/77.9, 17.5/78.3; wood block 1.2/19.6, 31.8/65.8, 14.6/76.7, 21.7/85.2, 79.2/90.5; large clamp 6.9/14.6, 25.0/49.9, 48.0/67.6, 54.6/74.9, 52.6/75.4; extra large clamp 2.7/14.0, 15.8/47.0, 22.1/49.0, 25.2/56.4, 28.7/65.3; foam brick 0.6/1.2, 40.4/87.8, 40.0/82.4, 46.5/89.9, 48.3/97.1. The remaining 14 objects are in the PDF table (the table has 21 object rows plus ALL).

Table III (OccludedLINEMOD, accuracy under ADD at 10% of the model diameter, with ADD-S for the symmetric Eggbox and Glue; all methods use depth except "PoseCNN Color"). Columns: Michel et al. [21] / Hinterstoisser et al. [14] / Krull et al. [17] / Brachmann et al. [3] / PoseCNN Color / PoseCNN+ICP.
Ape 80.7 / 81.4 / 68.0 / 53.1 / 9.6 / 76.2; Can 88.5 / 94.7 / 87.9 / 79.9 / 45.2 / 87.4; Cat 57.8 / 55.2 / 50.6 / 28.2 / 0.93 / 52.2; Driller 94.7 / 86.0 / 91.2 / 82.0 / 41.4 / 90.3; Duck 74.4 / 79.7 / 64.7 / 64.3 / 19.6 / 77.7; Eggbox 47.6 / 65.5 / 41.5 / 9.0 / 22.0 / 72.2; Glue 73.8 / 52.1 / 65.3 / 44.5 / 38.5 / 76.7; Holepuncher 96.3 / 95.5 / 92.9 / 91.6 / 22.1 / 91.4; MEAN 76.7 / 76.3 / 70.3 / 56.6 / 24.9 / 78.0.
The paper attributes the largest improvement to the symmetric Eggbox and Glue "By using our ShapeMatch-Loss" (§V-G). PoseCNN+ICP is not best on every object (e.g. Ape: Hinterstoisser 81.4; Driller: Michel 94.7).

# Provenance

- Task description, three branches, T and R definition: §I, §III, Fig. 1, Fig. 2.
- Eq. 1 and Eq. 2, centre direction, Hough voting, Tz mean, bounding box: §III-C, Fig. 3, Fig. 4.
- Architecture dimensions (13 conv + 4 max-pool, 512, 1/8 and 1/16, 64, 128, $3\times n$, 4096, $4\times n$, 2 RoI pooling layers): §III-A, §III-B, §III-C, §III-D, Fig. 2.
- Eq. 3 and footnote 1, Eq. 4: §III-D (p. 4).
- Eq. 5 and Eq. 6, thresholds (10% of the model diameter on OccludedLINEMOD; max 10 cm on YCB-Video AUC): §V-B, §V-F.
- Implementation, VGG16 initialisation, SGD with momentum, no gradient through Hough layer, TensorFlow: §V-C.
- 3D coordinate baseline with pre-emptive RANSAC (Brachmann et al. [4]), ICP refinement (projective association, point-plane residual, perturbed initial poses, best chosen by alignment metric [33]): §V-D.
- Loss comparison histograms (Fig. 7): §V-E. The Fig. 7 caption says "three symmetric objects" while the figure and the text (§V-E, "two symmetric objects") show only wood block and large clamp, each with a PLoss and an SLoss histogram (four panels; no third object appears): a caption error in the source.
- YCB-Video statistics (21 objects, 92 videos, 12 held-out videos, min / max / mean object count 3 / 9 / 4.47, 133,827 frames, 640 x 480): Table I, §IV-B. Train/test split (80 videos; 2,949 key frames from the other 12): §V-A. OccludedLINEMOD: one video, 1,214 frames, eight objects, trained from the eight LINEMOD sequences plus 80,000 synthetic images: §V-A.
- Table II: p. 7; Table III: p. 8 (read from the PDF page images; the HTML column order matches).
- Fig. 8(b): seven OccludedLINEMOD objects (ape, can, cat, driller, duck, glue, holepuncher), colour only, reprojection-error accuracy curves vs Tekin et al. [29]: §V-G, Fig. 8.
- Limitations: §V-D (ICP local minima), §V-F (tuna can, clamps), §V-G (colour-only), §VI (SLoss local minima), §IV-B (annotation error sources).
- Verbatim single-line quotes checked in the .txt: "just like ICP, this loss measures the offset"; "which is scale-invariant and therefore easier to be trained"; "very similar to a regression loss on the quaternions"; "much lower since the threshold"; "confused by the large clamp"; "confused by the symmetric objects"; "cannot handle symmetric objects." Other quoted fragments in this note are from the ar5iv HTML and may be wrapped across lines in the .txt (two-column layout).
