---
paper_id: wang2019-nocs
title: "Normalized Object Coordinate Space for Category-Level 6D Object Pose and Size Estimation"
authors: ["H. Wang", "S. Sridhar", "J. Huang", "J. Valentin", "S. Song", "L. J. Guibas"]
year: 2019
url: https://arxiv.org/pdf/1901.02970
created: 2026-12-13
relevant_atlas_pages: [mask-rcnn, resnet, fpn, posecnn, icp-registration, fischler-bolles-ransac, pose-estimation]
---

# Setting

Category-level 6D pose and size estimation of unseen object instances from one RGB-D image. The task is 3 rotation, 3 translation and 3 scale (dimension) parameters per instance; the solution can be visualized as a tight oriented bounding box around an object (§3, Fig. 1). Objects come from known categories seen in training, but no exact CAD model of the test instance is available at training or test time (Abstract, §3).

- Inputs: an RGB image plus a depth map aligned to it using the camera intrinsics and extrinsics (§5.2). The CNN itself sees only RGB; the paper does not feed depth to it so as to reuse RGB-only datasets such as COCO (§3).
- Network input resolution is 640x360 (Appendix A).
- Outputs per detected object: class label, instance mask, NOCS map (CNN, §5.1), then metric 6D pose and 3 scales (pose fitting, §5.2).
- Six hand-scale tabletop categories: bottle, bowl, camera, can, laptop, mug, plus a distractor category (§4.1).

# Core idea

Define a Normalized Object Coordinate Space (NOCS): a unit cube `{x, y, z} in [0, 1]` (§3). For every category, CAD instances are uniformly scaled so the diagonal of the tight bounding box has length 1, centred in the cube, and consistently oriented across the category (§3, Fig. 2; the paper uses ShapeNetCore models already canonicalized for scale, position, and orientation (paraphrase)). Each object vertex becomes an `(x, y, z)` tuple in the NOCS, visualised as an RGB colour.

A Mask R-CNN-derived CNN predicts, per detected instance, the 2D perspective projection of these colour-coded coordinates: a NOCS map, interpretable as dense pixel-to-NOCS correspondences (paraphrase) or as a shape reconstruction of the visible part (§3). At test time the instance mask applied to the depth map gives a metric 3D point cloud `P_m`; the NOCS map gives a normalised 3D point set `P_n` for the same pixels. The scale, rotation and translation mapping `P_n` to `P_m` (7 DoF) are estimated with the Umeyama algorithm, with RANSAC for outlier removal (§5.2). The recovered scale is the metric size (note's inference: because the NOCS box diagonal is 1, the fitted scale gives the metric diagonal of the instance's box; the paper states only that the fit yields "scales, rotation, and translation").

Two training-time pieces carry the method: a soft-L1 NOCS regression loss (or per-coordinate classification into bins), and a symmetry-aware loss `L_s` taking the minimum over rotations about a pre-defined symmetry axis (§5.1.1).

Equations as stated (alt-text from the ar5iv rendering, §5.1.1):

- Soft L1 NOCS loss (unnumbered): `L(y, y*) = (1/n) * { 5 (y - y*)^2  if |y - y*| <= 0.1 ;  |y - y*| - 0.05  if |y - y*| > 0.1 }`, `y in R^3` the ground-truth NOCS pixel value, `y*` the predicted value, `n` the number of mask pixels inside the ROI. The paper writes the domain as for all y in N, y* in N_p (as typeset) and then defines I and I_p (as typeset) as the ground-truth and predicted NOCS maps; the symbols N and I are used inconsistently (the same pair of maps). Provenance: §5.1.1 "Loss Function".
- Symmetric loss (unnumbered): `L_s = min_{i=1..|theta|} L(y~_i, y*)`, where `{y~_1, ..., y~_|theta|}` are ground-truth NOCS maps rotated `|theta|` times about the symmetry axis. Provenance: §5.1.1 "Object Symmetry".
- NOCS definition (unnumbered): `{x, y, z} in [0, 1]`. Provenance: §3.

# Claimed contributions

From the Introduction's contribution list (§1, p. 2):

- C1: "Normalized Object Coordinate Space (NOCS), a uni-" (fied) shared space giving different but related objects a common reference frame, enabling 6D pose and size estimation of unseen objects (§1 bullet 1).
- C2: "A CNN that jointly predicts class label, instance mask," (and) NOCS map of multiple unseen objects in RGB images, used with the depth map in a pose fitting algorithm for metric 6D pose and dimensions (§1 bullet 2). In §5.1.1: "Our main contribution is the addition of 3 head architec-" tures to Mask R-CNN for predicting the x, y, z components of the NOCS maps.
- C3: "Datasets: A spatially context-aware mixed reality" (technique) (CAMERA) to composite synthetic objects within real images for training data, plus fully annotated real-world training and test datasets (§1 bullet 3, §4).
- C4 (novelty claim): "is the first approach to solve the category-level 6D pose and" size estimation problem (§6, Limitations and Future Work; the Introduction claims, to the authors' knowledge, the first method for category-level 6D pose and size estimation of multiple objects (§1, paraphrase)).

# Assumptions

1. Hard: test objects belong to categories seen in training (§3).
2. Hard: category instances are canonically oriented and scaled in the NOCS; the paper relies on ShapeNetCore's canonicalisation (§3). A category without consistent canonical orientation across instances is outside the method's scope (note's inference).
3. Hard: depth is available and registered to the RGB image; the paper lists reliance on depth as a limitation (§6 Limitations).
4. Hard: the detected region proposal and category must be correct; "pose estimation is conditioned on region proposals and the category prediction, which could be incorrect (paraphrase)" (§6 Limitations).
5. Soft: symmetry is handled only through a hand-defined symmetry axis and `|theta| <= 6` discrete rotations per category; the paper says the NOCS representation itself does not take symmetries into account (§5.1.1). Whether a mug is treated as symmetric in evaluation depends on handle visibility, using an external handle-detection method for CAMERA data and manual annotation for real data (§6, Metrics). In evaluation, the predicted box of bottle, bowl and can may rotate freely about the vertical axis with no penalty (§6, Metrics).
6. Soft: planar tabletop scenes for training-data synthesis; synthetic objects are placed on detected supporting planes (§4.1).

# Failure regime

- Without the symmetry loss, pose accuracy degrades significantly, particularly for 6D pose (paraphrase) (§6.2 Symmetry Loss, Table 2). Example: REAL275 (5 deg, 5 cm) mAP 1.3 without vs 8.1 with (Table 2, regression network).
- Domain gap: synthetic-only (CAMERA*) training gives poor real-data performance; REAL275 (5 deg, 5 cm) mAP 3.4 vs 8.1 for the full mixture (Table 1 rows 1 and 6, both regression networks).
- Strict pose thresholds remain hard on real data: 10.2 mAP at (5 deg, 5 cm) on REAL275 for the final network (§6.1), against 40.9 on CAMERA25 (§6.1).
- Failure modes observed on real data: "missing detection, wrong classifica-" tion, "and inconsistency in predicted coordinate maps" (Appendix C).
- Larger numbers of classification bins are not uniformly better: 32 bins is best for pose estimation while 128 bins is better on detections (paraphrase) (§6.2).

# Numerical sensitivity

- The NOCS map is quantised for the classification variant; B = 32 bins beat direct regression, and B = 128, 256 could introduce more parameters making training even more challenging than direct regression (the paper's a-priori concern; in Table 2, 128 bins still beats regression) (§5.1.1; the paper adds "Our experiments revealed that pixel classifica" "tion with B = 32 performed better than direct regression.").
- Soft-L1 constants 5, 0.1, 0.05 (§5.1.1). The two branches meet at `|y - y*| = 0.1`: `5 * 0.1^2 = 0.05` equals `0.1 - 0.05` (note's arithmetic check, continuity holds).
- The metric lift depends on depth quality; the Umeyama fit uses a RANSAC step (§5.2). RANSAC thresholds and iteration counts are not stated in the main paper (confirmed: none in §5.2 or Appendices A-D).
- NOCS coordinates lie in `[0, 1]`, so the regression error scale is relative to the object's bounding-box diagonal (note's inference from §3).

# Applicability

- Use when: the object is an unseen instance of a known category (bottle, bowl, camera, can, laptop, mug in the paper), no CAD model is available at test time, and an RGB-D sensor is available (§3, §5.2).
- Don't use when: depth is unavailable (§6 Limitations: future work should investigate estimating 6D pose and size directly from RGB images (paraphrase)); categories lack consistent canonical frames (note's inference); an exact CAD model exists and instance-level accuracy is the aim (note's inference; the paper's only instance-level test is Occluded LINEMOD, where it claims state-of-the-art results against PoseCNN without refinement, §6.3).
- Compared against: the paper's own baseline Mask RCNN + ICP alignment (§6.1, §6, Baselines) and PoseCNN [51] on Occluded LINEMOD (§6.3).

Key measured numbers (copied from the PDF tables/text):

| Quantity | Value | Provenance |
|---|---|---|
| CAMERA25, CNN trained on CAMERA* only: mAP 3D IoU at 50% / (5 deg, 5 cm) | 83.9 / 40.9 | §6.1 (p. 6) |
| REAL275, best network: mAP 3D IoU at 50% / (5 deg, 5 cm) / (10 deg, 5 cm) | 76.4 / 10.2 / 23.1 | §6.1 (p. 7) |
| REAL275 baseline (Mask R-CNN + ICP): same three metrics | 43.8 / 0.8 / 0.8 | §6.1 (p. 7) |
| Table 1 row C + COCO + REAL* (regression): 3D25, 3D50, 5 deg 5 cm, 10 deg 5 cm, 10 deg 10 cm | 79.6, 72.4, 8.1, 23.4, 23.7 | Table 1 (p. 7) |
| Table 2 REAL275, Reg.: same columns | 79.6, 72.4, 8.1, 23.4, 23.1 | Table 2 (p. 8) |
| Table 2 REAL275, 32 bins | 84.8, 78.0, 10.0, 25.2, 25.8 | Table 2 (p. 8) |
| Table 2 REAL275, 128 bins | 84.9, 80.5, 9.5, 26.7, 26.7 | Table 2 (p. 8) |
| Table 2 REAL275, Reg. w/o Sym. | 82.7, 73.8, 1.3, 9.1, 9.3 | Table 2 (p. 8) |
| Table 2 CAMERA25, 32 bins | 91.1, 83.9, 40.9, 64.6, 65.1 | Table 2 (p. 8) |
| Table 2 CAMERA25, Reg. w/o Sym. | 86.6, 79.9, 14.7, 38.5, 40.0 | Table 2 (p. 8) |
| Occluded LINEMOD, 32-bin network: detection rate / mAP 3D IoU 50% / (5 deg, 5 cm) / (10 deg, 5 cm) | 94.7% / 88.4 / 13.9 / 33.5 | §6.3 (p. 8) |
| PoseCNN on Occluded LINEMOD, no iterative refinement (as reported in [30]): mAP | 1.7% | §6.3 (p. 8) |
| 2D projection metric at 5 pixels, ours vs PoseCNN (reported in [30]) | 30.2% vs 17.2% | §6.3 (p. 8) |
| Network inference / Umeyama alignment time | 210 ms / 34 ms | Appendix A |

Occluded LINEMOD conditions (§6.3): 9 instances with CAD models, 1214 images; trained on a random 15% (protocol of [46, 27]) plus 15000 synthetic images from the §4 technique; PoseCNN figures are quoted from [30], not re-run.

Paper-internal discrepancies (not resolved by the paper): (a) Table 1 (best row) gives 23.7 in the last column (10 deg, 10 cm) while Table 2 (REAL275, Reg.) gives 23.1 for what is presumably the same regression network and column; (b) the §6.1 REAL275 figures for the best network (76.4, 10.2, 23.1 at 3D50, (5 deg, 5 cm), (10 deg, 5 cm)) match no row of Table 1 or 2 (regression row 72.4, 8.1, 23.4; 32-bin row 78.0, 10.0, 25.2), and §6.1 does not say whether that network regresses or classifies. The Table 1 caption writes 3D25 twice where 3D25 and 3D50 are meant. Treat all as typos until checked against the supplement or code.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| mask-rcnn | "Our CNN is built upon the Mask R-CNN framework [23]" (§3); also "We build upon the region-based Mask R-CNN" (§5.1) | feeds_into (authored on the mask-rcnn page, target = the new NOCS page) | high | Chronology 2017 <= 2019 holds. Mask R-CNN is incorporated as the named backbone architecture; NOCS adds 3 heads. Needs the user's confirmation; Mask R-CNN page's existing `relations[]` has no NOCS target. |
| posecnn | "tially higher than PoseCNN [51] which only achieves an" mAP of 1.7% without iterative refinement (§6.3); PoseCNN is the compared method on Occluded LINEMOD | none (Rule B) | medium | PoseCNN is instance-level and the paper's headline problem is category-level; the comparison appears only in the instance-level experiment (§6.3). If the user wants an edge, `compared_with` low-confidence with a caution that the numbers are reported from [30]. |
| icp-registration | "We align (using ICP [4]) the masked point" cloud to one randomly chosen category model (§6 Baselines) | none (baseline, not a relation between methods) | high | ICP is used only as the paper's own baseline; it is not a building block of the method. |
| (RANSAC, fischler-bolles-ransac) | "RANSAC [16] for outlier removal" (§5.2) | none (component) | high | Used as a component of the pose fit; no atlas edge. |
| (Umeyama 1991, no atlas page) | "We use the Umeyama algorithm [47] for this" 7 dimensional rigid transformation estimation problem (§5.2) | none | high | Umeyama has no page and no registered paper id (confirmed: no umeyama entry in docs/papers/index.yaml); cite by name only. |
| (instance-level template-matching and object-coordinate methods, no pages) | "This family of techniques often suffer from" inter- and intra-object occlusions (§2); "Both the above approaches need exact 3D models of the" objects (§2); "inspired by object coordinate regression techniques, it also" differs because it no longer needs complete CAD models at test time (§2) | none (no page targets) | high | Positioning statements only; targets named in prose. |
| (category-level 4 DoF methods, no pages) | "First, these algorithms constrain the rotation prediction to" be only along the gravity direction (§2) | none (no page targets) | high | Cited works [20, 42, 19, 35, 7] have no atlas pages. |

The paper does not mention DenseFusion, PVNet or CosyPose (grep of the cache for "densefusion", "pvnet": no hits), so no relation to those pages is stated.

# Connections

- Builds on: he2017-maskrcnn (Mask R-CNN, §3, §5.1), he2016-resnet (ResNet50 backbone, §5.1.1; registered in docs/papers/index.yaml; page `resnet`), lin2017-fpn (FPN, §5.1.1; page `fpn`), besl1992-icp (baseline, §6), fischler1981-ransac (§5.2; page `fischler-bolles-ransac`), xiang2018-posecnn (comparison target, §6.3).
- Enables: not stated in this paper. (Any statement about later category-level methods requires those papers' own notes.)
- Refutes / supersedes: none.

# Atlas update plan

## NEW: nocs
Type: model
Category: deep-learning / pose-estimation (match the `tags` used on posecnn and densefusion: deep-learning, pose-estimation, dense-prediction)
Primary source: this paper (wang2019-nocs)
Criterion: a distinct method with a substantive contribution not on any existing page (category-level representation, NOCS-map heads, symmetry loss, CAMERA data). `deep-model-page` additionally requires verified implementations with licenses; the paper links only a project page, https://hughw19.github.io/NOCS_CVPR2019 (§1 footnote). Repository and license are unverified (?): verify before drafting.
- Motivation: instance-level methods need exact CAD models; category-level 3D detection gives viewpoint-dependent boxes without precise orientation (§1).
- Architecture: Mask R-CNN with ResNet50 + FPN, three added NOCS heads (x, y, z) with 28x28xN output per ROI (§5.1.1, Fig. 5); regression versus B-bin classification, B = 32 best for pose (§5.1.1, §6.2); losses (§5.1.1); symmetry loss `L_s`.
- Pose fitting: Umeyama (7 DoF) + RANSAC on `P_n` to `P_m` (§5.2).
- Training: ResNet50, RPN and FPN initialised from COCO; batch size 2, initial learning rate 0.001, SGD momentum 0.9, weight decay 1e-4; three stages: 10K iterations heads/RPN/FPN only, then ResNet50 layers below level 4 frozen for 3K, then layers below level 3 frozen for 70K; learning rate divided by 10 at each stage switch (§5.1.1 Training Protocol). Mixed minibatch sampling 60% CAMERA*, 20% COCO, 20% REAL*; 20K COCO images (§6.1). COCO images carry no NOCS loss (weak supervision, §6.1).
- Data (Assessment or Remarks): CAMERA 300K composited images, 25K for validation (§4.1); 1085 ShapeNetCore instances, 184 held out (§4.1); real data 8K frames, 18 scenes, 42 instances, 6 categories (§4.2, Appendix B).
- Assessment: Tables 1 and 2, the §6.1 numbers, Occluded LINEMOD result (§6.3). Runtime 210 ms + 34 ms, about 4 fps (Appendix A), versus the Related Work's "(0.5 s per frame)" (§2); the two are inconsistent in the paper, report both with locations.
- Limitations: depth required, conditioned on the detector's region proposals and category (§6).
- Prerequisites to propose: `pose-estimation`, `resnet`, `fpn`, `mask-rcnn`. Do not add `densefusion`/`pvnet` (not stated in the paper).
- Relations: `{ type: feeds_into, target: nocs, confidence: high }` is authored on the `mask-rcnn` page (see Stated relations), not on the new page; no relation proposed to `posecnn` (Rule B), pending user decision.

## UPDATE: pose-estimation
Section: Remarks / Variants (wherever category-level versus instance-level is distinguished)
- Add one bullet: category-level 6D pose and size estimation, defined in §3 of this paper as 3 rotation, 3 translation and 3 scale parameters of unseen instances with no CAD model at test time; link to the NOCS page once it exists.

## UPDATE: mask-rcnn
Section: Remarks
- The NOCS paper adds three coordinate heads to Mask R-CNN (28x28xN outputs per ROI) in the region-based framework (§5.1.1). Reference only the stated fact; do not generalise about other adaptations.

## UPDATE: icp-registration
Section: Remarks (optional)
- ICP serves as the instance-to-CAD alignment baseline in this paper, aligning a masked point cloud to a randomly chosen category model; the baseline reaches 43.8 mAP at 3D IoU 50% and 0.8 mAP at (5 deg, 5 cm) on REAL275 (§6.1). Only add if the page wants a category-level failure example.

# Provenance

- §1 (pp. 1-2): problem statement, "first method" claim, contribution list.
- §2 (p. 2): related work categories; object coordinate regression; 4 DoF methods; the "(0.5 s per frame)" claim (p. 2).
- §3 (p. 3): NOCS definition (`[0, 1]` cube, unit-diagonal bounding box), NOCS map interpretations, method overview, RGB-only CNN rationale, Mask R-CNN base.
- §4.1-4.2 (pp. 3-5): CAMERA (300K composited images, 25K validation; 31 backgrounds, 553 images, 4 validation scenes; 1085 instances, 184 validation; 6 categories plus distractor), real data (8K frames: 4300 train, 950 val, 2750 test; 18 scenes: 7/5/6; 42 instances; Structure Sensor).
- §5.1.1 (p. 5): NOCS heads (3, output 28x28xN), ResNet50 + FPN, regression versus classification (B = 32 vs 128, 256), soft L1 loss constants 5, 0.1, 0.05, symmetry loss (`|theta| <= 6`, theta in {0, 90, 180, 270} deg for a square-topped cuboid), training protocol (batch size 2, lr 0.001, momentum 0.9, weight decay 1e-4, 10K/3K/70K iterations).
- §5.2 (p. 6): depth alignment, `P_m`, `P_n`, Umeyama + RANSAC.
- §6 (pp. 6-8): metrics (3D IoU 50%, `m` cm and `n` deg thresholds, detection threshold 10% box overlap), baseline (Mask R-CNN + ICP), results text, Tables 1 and 2 (PDF pp. 7 and 8, checked against rendered pages), §6.3, Limitations.
- Appendix A: Keras/TensorFlow on Matterport's Mask R-CNN, input 640x360, about 4 fps, 210 ms + 34 ms on an Intel Xeon Gold 5122 and a Titan Xp. Appendix B: instance counts. Appendix C: failure modes.
- Cache: arXiv v2 (23 Jun 2019), 12 PDF pages (main text pp. 1-8; Appendices A-D, Figs. 10-13 and references pp. 9-12); pdftotext output is two-column interleaved, so equations were read from the ar5iv HTML and Tables 1-2 from the rendered PDF pages.
