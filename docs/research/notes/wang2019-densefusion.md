---
paper_id: wang2019-densefusion
title: "DenseFusion: 6D Object Pose Estimation by Iterative Dense Fusion"
authors: ["C. Wang", "D. Xu", "Y. Zhu", "R. Martín-Martín", "C. Lu", "L. Fei-Fei", "S. Savarese"]
year: 2019
url: https://arxiv.org/pdf/1901.04780
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, resnet, ransac, epnp]
---

# Setting

Estimation of the 6D pose of a set of *known* objects (3D models available) in a cluttered RGB-D image. Poses are homogeneous transforms $p = [R|t] \in SE(3)$, $R \in SO(3)$, $t \in \mathbb{R}^3$, defined in the camera frame (§3).

- Input: one RGB-D frame with known camera intrinsics (intrinsics are used to lift the segmented depth pixels to a point cloud and to project points back onto the image, §3.3–3.4). Object segmentation is the first stage (§3.1, §3.2).
- Output: per object instance, one pose $[R|t]$ (the pose of the highest-confidence per-pixel prediction, §3.5), optionally refined by a learned residual network (§3.6).
- Training data: YCB-Video (80 training videos plus the same 80,000 synthetic images released with PoseCNN) and LineMOD (same split as prior learning-based work, no synthetic data) (§4.1).

# Core idea

Two-stage pipeline (§3.1, Fig. 2). Stage 1 is semantic segmentation (an existing network from PoseCNN is reused, §3.2); for each segmented object the masked depth pixels (converted to a 3D point cloud) and an image crop of the mask's bounding box go to stage 2.

Stage 2 has four parts (§3.1): (a) a fully convolutional network maps each pixel of the crop to a colour embedding; (b) a PointNet-based network maps each point of the masked cloud to a geometric embedding; (c) a pixel-wise fusion network combines both and outputs a pose with a per-prediction confidence; (d) an iterative refinement module.

Dense fusion (§3.4): each point's geometric feature is paired, through projection with the known intrinsics, with the colour feature of its pixel; the pairs are concatenated, passed through another network and reduced by a symmetric function to a fixed-size global feature, and "each dense pixel-feature" is enriched with this global feature. A final network predicts one pose per fused per-pixel feature, giving $P$ predicted poses, plus a confidence $c_i$ per prediction. The prediction with the highest confidence is the output (§3.5).

Loss (§3.5). Per dense-pixel pose loss, asymmetric objects (Eq. 1):
$$L^{p}_{i} = \frac{1}{M}\sum_j \left\| (R x_j + t) - (\hat R_i x_j + \hat t_i) \right\|$$
with $x_j$ one of $M$ randomly selected 3D model points, $[R|t]$ the ground truth, $[\hat R_i|\hat t_i]$ the pose predicted from the $i$-th dense pixel. Symmetric objects (Eq. 2): each point under the ground-truth pose is matched to the closest point of the model under the predicted pose,
$$L^{p}_{i} = \frac{1}{M}\sum_j \min_{0<k<M} \left\| (R x_j + t) - (\hat R_i x_k + \hat t_i) \right\|.$$
The surrounding prose states the reverse direction (each estimated-model point to the closest ground-truth point); the equation, followed here, takes the min over predicted-pose points for each ground-truth point.
Total loss (Eq. 3), confidence-weighted with a log regulariser:
$$L = \frac{1}{N}\sum_i \left( L^{p}_{i} c_i - w \log(c_i) \right)$$
$N$ = number of randomly sampled dense-pixel features out of the $P$ elements of the segment, $w$ a balancing hyper-parameter (0.01, §4.3). The paper's stated intuition: "low confidence will result in low pose estimation loss but would incur high penalty from the second term, and vice versa."

Iterative refinement (§3.6, Fig. 3). The previous pose estimate is treated as an estimate of the object's canonical frame; the input point cloud is transformed into this estimated canonical frame, so the transformed cloud "implicitly encodes the estimated pose". The transformed cloud is fed back to the network, which predicts a residual pose. The image feature embedding of the main network is reused; dense fusion is redone with geometric features computed on the transformed cloud; the residual estimator takes a global feature from the set of fused pixel features. After $K$ iterations the final pose is the composition (Eq. 4):
$$\hat p = [R_K|t_K]\cdot[R_{K-1}|t_{K-1}]\cdots[R_0|t_0].$$
The residual estimator can be trained jointly with the main network, but joint training starts only after the main network has converged, because early predictions are too noisy (§3.6).

# Claimed contributions

The paper says "the contributions of this work are two-fold" (§1):

- C1: "a principled way to combine color and depth information from the RGB-D input": each 3D point is augmented with 2D information from a task-learned embedding space, and that colour-depth space is used to estimate the pose (§1).
- C2: "an iterative refinement procedure within the neural network architecture", removing "the dependency of previous methods of a post-processing ICP step" (§1).
- Quantitative claims in the introduction (§1): outperforms PoseCNN after ICP refinement by 3.5% in pose accuracy and is 200x faster in inference; robust in highly cluttered scenes; shown on a real robot clearing a table. (Not on the numbered list; stated in the §1 paragraph above it.)

# Assumptions

1. Hard: the objects are known and have 3D models (points $x_j$ are sampled from the model in the loss, §3.5).
2. Hard: depth is available and the camera intrinsics are known (cloud lifting, pixel-to-point association, §3.3–3.4).
3. Hard: a segmentation stage supplies the object masks. The paper uses PoseCNN's segmentation network (§3.2) and, for the comparisons, "the same segmentation masks as in PoseCNN" (§4.5). Soft: the paper claims dense fusion reduces dependence on segmentation accuracy because the poses come from the visible part (§4.5, Qualitative evaluation).
4. Hard: for symmetric objects the training loss must be switched to the closest-point form of Eq. 2, so symmetric objects must be identified ahead of training (§3.5). The symmetric YCB objects are the bold names of Table 1 (PDF p. 6): 024 bowl, 036 wood block, 051 large clamp, 052 extra large clamp, 061 foam brick (5 of 21); 011 banana is not marked symmetric although §4.5 groups it with the "texture-less symmetric" objects.
5. Soft: the refinement starts from a reasonable initial estimate (joint training begins after the main network converges, §3.6).

# Failure regime

Stated by the paper:

- Banana in the grasp experiment: 7 of 12 grasps succeeded. Paper's stated possible reason: "our banana model is not exactly the same as in the dataset – ours is plain yellow", which hinders the estimate, "especially of the orientation", leading to failed grasps along the longer axis (§4.7).
- Large and extra-large clamp are the two lowest AUC rows of Table 1 for every variant (on <2cm they are the two lowest only for Ours (iterative)) (Ours (iterative): AUC 72.9 and 69.8; ADD-S<2cm 79.2 and 76.3). The paper does not discuss this; it is a table observation (note's inference: the clamps are the weakest objects).
- Refinement matters most for "texture-less symmetric object, e.g., bowl (29%), banana (6%), and extra large clamp (6%) which suffer from orientation ambiguity" (§4.5). Table 1: bowl ADD-S<2cm 69.5 (per-pixel) to 98.8 (iterative).
- The paper has no limitations section. No claim is made about untested conditions (unknown objects, category-level, RGB-only).

# Numerical sensitivity

- $w = 0.01$ chosen "by empirical evaluation" (§4.3); no sensitivity study is reported.
- Confidence $c_i$ appears inside $\log(c_i)$ (Eq. 3), so it must stay positive; how the network parameterises it is not stated in the paper.
- Number of sampled model points $M$, number of sampled dense pixels $N$, crop size, optimiser, learning rate and epochs are not stated in the paper or its supplement (checked §3, §4.3, §6).
- Occlusion test (Fig. 5): accuracy of Ours (per-pixel) and Ours (iterative) "only decrease by 2% overall" as occlusion increases, vs a significant degradation for PointFusion and PoseCNN+ICP (§4.5). The invisible-surface percentage uses a depth margin $h = 20$ mm (Supplement §6.1).

# Applicability

- Use when (per the paper's evaluation): known objects with models, RGB-D input, heavy occlusion or clutter, real-time need (about 16 FPS for about 5 objects per frame, §4.5).
- Don't use when (note's inference from the assumptions): no depth sensor, no object model, unknown or category-level objects, no segmentation available.
- Compared against: PointFusion (Xu et al.), PoseCNN+ICP (Xiang et al.) on YCB-Video; BB8, PoseCNN+DeepIM, Implicit [Sundermeyer et al.]+ICP, SSD-6D (Kehl et al.)+ICP, PointFusion on LineMOD.

## Architecture and training settings (§4.3)

- Image embedding: ResNet-18 encoder followed by 4 up-sampling layers as the decoder; maps $H \times W \times 3$ to $H \times W \times d_{rgb}$ (§3.3, §4.3).
- Geometric embedding: an MLP followed by average-pooling as the symmetric reduction (the paper says a variant of PointNet "that uses average-pooling as opposed to the commonly used max-pooling", §3.3, §4.3).
- Both embeddings have dimension 128 ($d_{rgb} = d_{geo} = 128$) (§4.3).
- Refinement module: 4 fully connected layers that directly output the pose residual from the global dense feature; 2 refinement iterations for all experiments (§4.3).
- $w = 0.01$ (§4.3).
- Model variants (§4.4): PointFusion (global fusion by concatenation), Ours (single) (dense fusion, one prediction from the global feature), Ours (per-pixel), Ours (iterative) (per-pixel plus refinement).

## Metrics (§4.2)

- ADD-S (average closest point distance, ambiguity-invariant): mean distance from each 3D model point transformed by the estimated pose to its closest neighbour on the target model transformed by the ground-truth pose. Reported as area under the ADD-S curve (AUC) with maximum threshold 0.1 m, and as the percentage with ADD-S < 2 cm ("the minimum tolerance for robot manipulation (2cm for most of the robot grippers)").
- LineMOD: ADD for non-symmetric objects, ADD-S for the two symmetric objects (eggbox and glue).

## Results

YCB-Video (Table 1; all methods use the same segmentation masks as PoseCNN; 21 objects; 2,949 test key frames from 12 videos). MEAN row, AUC / <2cm:

| method | AUC | <2cm |
|---|---|---|
| PointFusion | 83.9 | 74.1 |
| PoseCNN+ICP | 93.0 | 93.2 |
| Ours (single) | 88.2 | 87.9 |
| Ours (per-pixel) | 91.2 | 95.3 |
| Ours (iterative) | 93.1 | 96.8 |

Selected rows (AUC / <2cm; PoseCNN+ICP vs Ours (per-pixel) vs Ours (iterative)): 024 bowl 81.0/54.9, 86.6/69.5, 88.2/98.8; 011 banana 97.1/99.7, 91.5/93.9, 96.6/100.0; 052 extra large clamp 64.4/48.8, 69.0/69.5, 69.8/76.3; 051 large clamp 75.2/74.9, 71.6/78.5, 72.9/79.2; 036 wood block 87.6/80.2, 85.5/93.4, 89.7/94.6. Per-object rows for all 21 objects are in Table 1 (p. 6); PoseCNN+ICP beats Ours (iterative) on AUC for several objects (e.g. 004 sugar box 98.2 vs 97.5, 006 mustard bottle 98.6 vs 97.2, 035 power drill 98.2 vs 96.0, 051 large clamp 75.2 vs 72.9).

Paper's text: "Ours (Iterative) outperforms PoseCNN + ICP by 3.5% on the ADD-S<2cm metric" (§4.5). Table arithmetic: 96.8 − 93.2 = 3.6 points (note's inference: the text's 3.5% is a rounded or differently computed figure; mean AUC difference is 0.1 point, 93.1 vs 93.0). The paper also says "Our method is able to outperform PoseCNN + ICP even without iterative refinement" (§4.5); Table 1 supports this on <2cm (95.3 vs 93.2) but not on mean AUC (91.2 vs 93.0) (note's inference).

LineMOD (Table 2, ADD; the accuracy threshold behind these percentages is not stated in the paper; columns BB8 w ref. / PoseCNN+DeepIM / Implicit+ICP / SSD-6D+ICP / PointFusion / Ours (per-pixel) / Ours (iterative); the first two are RGB methods, the rest RGB-D). MEAN: 62.7 / 88.6 / 64.7 / 79 / 73.7 / 86.2 / 94.3. Per object, Ours (iterative): ape 92.3, bench vi. 93.2, camera 94.4, can 93.1, cat 96.5, driller 87.0, duck 92.3, eggbox 99.8, glue 100.0, hole p. 92.1, iron 97.0, lamp 95.3, phone 92.8. Ours (per-pixel): 79.5, 84.2, 76.5, 86.6, 88.8, 77.7, 76.3, 99.9, 99.4, 79.0, 92.1, 92.3, 88.0. Text: "Even without the iterative refinement step, our method can outperform 7% over the state-of-the-art depth refinement method. After processing the iterative refinement approach, the final result has another 8% improvement" (§4.6). Table arithmetic: 86.2 − 79 = 7.2; 94.3 − 86.2 = 8.1. Note: PoseCNN+DeepIM (88.6) exceeds Ours (per-pixel) (86.2) but is below Ours (iterative); the paper's "depth refinement" comparison is to the ICP-refined columns (§4.6). LineMOD iterative refinement improves "by an average of 0.8 cm (ADD) after 2 refinement iterations" (§4.6, Fig. 6; Fig. 6 shows rows with ADD per iteration, e.g. 0.029, 0.022, 0.018, 0.018 m).

Runtime (Table 3, s/frame on YCB-Video): PoseCNN+ICP: Seg 0.03, PE 0.17, ICP 10.4, ALL 10.6. Ours: Seg 0.03, PE 0.02, Refine 0.01, ALL 0.06. "approximately 200x faster than PoseCNN+ICP"; "16 FPS, about 5 objects in each frame" (§4.5). (Table arithmetic: 10.6 / 0.06 is about 177; the paper says approximately 200x.)

Robot grasping (§4.7, Supplement §6.2): Toyota HSR with Asus Xtion RGB-D sensor, holonomic base, two-finger gripper; model trained on YCB-Video "without finetuning" (the training camera was a Kinect-v2). Five YCB objects: 005 tomato soup can, 006 mustard bottle, 007 tuna fish can, 011 banana, 021 bleach cleanser. Five objects placed in four random locations, at three random orientations, including partial occlusion; configurations with objects lying on top of each other were excluded (picking order not optimised); 12 grasps per object, 60 attempts; gripper alignment computed from the estimated orientation to the object's narrower dimension. Success 73%; banana 7 of 12. Following the procedure of Tremblay et al. (the paper's ref [34]).

Ablation findings (§4.5): both dense-fusion variants (single, per-pixel) outperform PointFusion "by a large margin" (mean AUC 88.2 and 91.2 vs 83.9; <2cm 87.9 and 95.3 vs 74.1); per-pixel prediction improves on single (<2cm 95.3 vs 87.9); iterative refinement improves per-pixel (<2cm 95.3 to 96.8; AUC 91.2 to 93.1). No ablation of $w$, number of iterations, or embedding dimension is reported.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| xiang2018-posecnn | "However, these methods require elaborate post-hoc refinement steps to fully utilize the 3D information, such as a highly customized Iterative Closest Point (ICP) [2]" ... "procedure in PoseCNN" (§1); "In comparison, our method fuses 3D data to 2D appearance feature while retaining the geometric structure of the input space, and we show that it outperforms [40] on the YCB-Video dataset [40] without the post-processing step." (§2) | compared_with (no page yet; PoseCNN has no page) | low | Peer comparison on the same benchmark and masks. PoseCNN's segmentation network is reused by DenseFusion (§3.2), which is a dependency, not supersession (Rule A not met: PoseCNN works from colour alone, which DenseFusion cannot; PoseCNN+ICP is also ahead on several per-object AUCs). Edge only if both pages exist. |
| besl1992-icp | "The iterative closest point algorithm (ICP) [2] is a powerful refinement approach used by many 6D pose estimation methods [14, 30, 40]. However, the best-performing ICP implementations are often not efficient enough for real-time applications." (§3.6) | none (Rule C: refinement module replaces ICP post-step functionally, but is a different method; no listed type fits) | low | Learned replacement for the ICP post-processing step; no `learned_alternative_of` target page exists (besl1992-icp is a paper id; a page may arrive in wave 6). |
| Xu et al. PointFusion (no page, not registered) | "Our method is most related to PointFusion [41], in which geometric and appearance information are fused in a heterogeneous architecture." (§2); "significantly outperforms PointFusion's naive fusion-by-concatenation method" (§2) | none (no page) | high | Closest prior work by the paper's own account. The per-pixel self-supervised confidence is described as "inspired by the work by Xu et al. [41]" (§3.4). |
| Qi et al. PointNet (no page, not registered) | "We implement a variant of PointNet architecture that uses average-pooling as opposed to the commonly used max-pooling" (§3.3) | none (no page) | high | Building block (geometry encoder). If a PointNet page appears, `feeds_into` candidate (named internal component, chronology 2017 to 2019). |
| he2016-resnet | "a Resnet-18 encoder followed by 4 up-sampling layers" (§4.3) | none (data/component use; `resnet` page exists) | medium | ResNet-18 is the image-encoder backbone; ResNet-18 is named only in §4.3 implementation details as an off-the-shelf encoder, with no lineage framing, so no `feeds_into`; at most a prerequisite. |
| Li et al. MCN (no page, not registered) | "Li et al. [16] further fuses the depth input as an additional channel to a CNN-based architecture. However, these approaches rely on expensive post-processing steps" (§2) | none (no page) | medium | Positioning only. |

# Connections

- Builds on: [xiang2018-posecnn (segmentation network, YCB-Video dataset, ADD-S metric), besl1992-icp (the refinement step it replaces), he2016-resnet (image encoder)]; PointNet, PointFusion and Frustum PointNets (Xu, Qi et al.) are not registered paper ids.
- Enables: ? (the paper makes no statement about later work; sibling wave-6 notes may cite it).
- Refutes / supersedes: none stated. Closest positioning: outperforms PoseCNN+ICP and PointFusion on YCB-Video; outperforms the ICP-refined methods on LineMOD.
- Dataset: LineMOD, which this paper cites as Hinterstoisser et al. ICCV 2011 [12] (not registered); the registered hinterstoisser2012-linemod is its ref [13], cited for the ADD metric (no cache copy).

# Atlas update plan

## NEW: densefusion
Type: model
Category: pose-estimation (domain: geometry or a new object-pose domain; orchestrator to select; `tasks` e.g. pose-estimation)
Primary source: this paper (wang2019-densefusion)
Criterion: a learned architecture with a distinct contribution (pixel-wise RGB-D fusion, confidence-weighted per-pixel pose, in-network residual refinement) and two result tables; fits a model page in `content/models/`. Implementations: the paper links code at a project site (§abstract) but no repository URL is given in the cache; implementations and licences must be verified separately by deep-model-page (not established here).
Bullets by section:
- Motivation: RGB-D pose methods used separate or concatenated features plus slow post-hoc ICP/multi-view verification (§1); global-fusion baselines (PointFusion) degrade under occlusion (§1, §4.5).
- Architecture: stage 1 segmentation (PoseCNN's, §3.2); ResNet-18 + 4 up-sampling layers colour embedding (128-d); PointNet-variant (MLP + average pooling) geometric embedding (128-d); projection-based pixel/point pairing; fused per-pixel features enriched with a global feature; per-pixel pose + confidence; highest-confidence pose output; refinement MLP (4 FC layers, 2 iterations) on points transformed by the current pose; Eq. 4 composition.
- Loss: Eq. 1 (asymmetric), Eq. 2 (symmetric closest-point), Eq. 3 (confidence-weighted with $-w\log c_i$, $w = 0.01$), N sampled dense pixels.
- Results: Table 1 mean row (AUC and <2cm) and ablation variants; Table 2 LineMOD means; Table 3 runtime; occlusion robustness (Fig. 5); grasping 73% (44 of 60 is the arithmetic implication, note's inference).
- Assessment: cite Table 1 caveat that PoseCNN+ICP is ahead on AUC for several objects and the mean AUC is 93.1 vs 93.0; the "3.5%" claim is on <2cm only; 200x speed claim vs 177x table arithmetic; no ablation of $w$ or iteration count; training hyper-parameters unstated; timing hardware not stated.
- Relations (proposals only, each needs orchestrator/user confirmation): see `# Stated relations`; at most a `compared_with` to a PoseCNN page if one is authored, and `feeds_into` candidates from ResNet / PointNet only if the page criterion and Rule C are accepted.
- Sources: primary wang2019-densefusion; references xiang2018-posecnn, besl1992-icp, he2016-resnet, hinterstoisser2012-linemod (once a note exists).

## UPDATE: pose-estimation
Section: Where it appears / Definition (absolute pose)
Bullets: add learned RGB-D object pose estimation (this paper) as a non-PnP route to absolute pose: no 2D-3D correspondences are formed; pose is regressed per fused pixel feature and refined by a learned residual; evaluation uses ADD / ADD-S (§4.2). Only if the page's scope is widened to learned object pose; orchestrator decides.

## UPDATE: resnet
Section: Where it appears / Remarks (if present)
Bullets: ResNet-18 used as the colour-embedding encoder in DenseFusion (§4.3). Low priority.

# Provenance

All locators refer to arXiv 1901.04780v1 (15 Jan 2019; published at CVPR 2019 per the index; the cache is the arXiv preprint, 11 pages including supplement), cache `wang2019-densefusion.html` (equations) and `.pdf`/`.txt` (tables).

- Pipeline, stages, components a)-d): §3.1, Fig. 2 (p. 3), Fig. 3 (p. 5).
- Segmentation reuse from PoseCNN: §3.2.
- Geometric (PointNet variant, average pooling) and colour embeddings: §3.3.
- Dense fusion, global feature enrichment, per-pixel confidence: §3.4.
- Eq. 1, Eq. 2, Eq. 3 (loss), $N$, $M$, $w$: §3.5; $w = 0.01$: §4.3.
- Iterative refinement, Eq. 4, joint training after convergence: §3.6.
- Architecture settings (ResNet-18, 4 up-sampling layers, 128-d, 4 FC layers, 2 iterations): §4.3.
- Datasets and splits (21 objects, 92 videos, 80 train / 12 test, 2,949 key frames, 80,000 synthetic images; LineMOD 13 objects): §4.1.
- Metrics (ADD-S, AUC to 0.1 m, <2cm, ADD): §4.2.
- Variants: §4.4.
- Table 1 (all numbers above, p. 6), §4.5 text (3.5%, bowl 29%, banana 6%, extra large clamp 6%, 2% occlusion drop, 16 FPS).
- Table 2 (p. 8), §4.6 text (7%, 8%, 0.8 cm); Fig. 6.
- Table 3 (p. 8): runtime.
- Grasping: §4.7 and Supplement §6.2; invisible-surface computation (margin 20 mm): Supplement §6.1.
- Contributions: §1 final paragraphs. Related work positioning: §1, §2, §3.4, §3.6.
- Cache observations: the `.txt` is two-column layout so many sentences wrap across lines; the `.html` (ar5iv) is clean with LaTeX; Table 1 and 2 numbers were cross-checked between `.html` and PDF page layout text and agree. Table 1 bold (symmetric) object names are lost in text extraction.
