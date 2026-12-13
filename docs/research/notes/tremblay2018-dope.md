---
paper_id: tremblay2018-dope
title: "Deep Object Pose Estimation for Semantic Robotic Grasping of Household Objects"
authors: ["J. Tremblay", "T. To", "B. Sundaralingam", "Y. Xiang", "D. Fox", "S. T. Birchfield"]
year: 2018
url: https://arxiv.org/pdf/1809.10790
created: 2026-12-13
relevant_atlas_pages: [posecnn, pvnet, densefusion, pose-estimation, epnp, vgg, convolutional-neural-network]
---

# Setting

6-DoF pose of known rigid household objects (21 YCB objects in the synthetic training data, §2.3) in clutter, from a single RGB image, in near real time, for robotic manipulation (§1). Inputs: an RGB image of size $w \times h \times 3$ ($w = 640$, $h = 480$ in the experiments, §2.1), the camera intrinsics and the object (3D bounding-cuboid) dimensions (§2.2, §5). Output: the translation and rotation of each detected object instance with respect to the camera (§2.2). Multiple instances of the same object type in one frame are handled (§2.1, §3.1). The paper states it allows a prior training time to learn appearance and shape of the objects (§1). Depth is not used.

# Core idea

A two-step solution (§2). First, a fully convolutional multistage network, "inspired by convolutional pose machines" (§2.1), predicts from the RGB image nine belief maps (the 8 projected vertices of each object's 3D bounding cuboid plus the centroid) and eight vector fields (direction from each vertex to the centroid). Second, local peaks above a threshold in the belief maps are extracted, vertices are greedily assigned to centroids by comparing the vector field at the vertex with the vertex-to-centroid direction (within an angular threshold), and a standard PnP algorithm (reference [12] of the paper is EPnP) recovers the pose from the detected vertices, the intrinsics and the object dimensions, using all detected vertices as long as at least four are found (§2.2). The second ingredient is the training data: the network is trained only on synthetic images, a mixture of non-photorealistic domain-randomized (DR) images and photorealistic images, both made with an Unreal Engine 4 plugin (NDDS), with no real images and no post-refinement (§2.3, §3.2, §4). The paper contains no numbered equations (note's inference: confirmed by reading the full text; the only formulas are the inline feature-dimension sum $128 + 16 + 9 = 153$ and the Gaussian width $\sigma$ values below).

Network, as stated (§2.1): features from the first ten layers of VGG-19 (ImageNet-pretrained), then two $3 \times 3$ convolutions reducing the dimension from 512 to 256 and from 256 to 128. The first stage has three $3 \times 3 \times 128$ layers and one $1 \times 1 \times 512$ layer, followed by either a $1 \times 1 \times 9$ (belief maps) or a $1 \times 1 \times 16$ (vector fields) layer. The remaining five stages are identical to the first except that they take a 153-dimensional input ($128 + 16 + 9 = 153$) and consist of five $7 \times 7 \times 128$ layers and one $1 \times 1 \times 128$ layer before the $1 \times 1 \times 9$ or $1 \times 1 \times 16$ layer. All stages have size $w/8 \times h/8$, with ReLU activations. Total six stages (first plus "remaining five").

# Claimed contributions

- C1: "A one-shot, deep neural network-based system that infers, in near real time, the 3D poses of" known objects in clutter from a single RGB image, "without requiring post-alignment" — a simple network that infers 2D image coordinates of projected 3D bounding boxes, followed by PnP; named DOPE (§1, first bullet).
- C2: "Demonstration that combining both non-photorealistic (domain randomized) and photo-" realistic synthetic data bridges the reality gap, with performance comparable to state-of-the-art networks trained on real data (paraphrase of the §1 second bullet) (§1, second bullet).
- C3: "An integrated robotic system that shows the estimated poses are of sufficient accuracy to" "solve real-world tasks such as pick-and-place, object handoff, and path following" (§1, third bullet; §3.6).
- Abstract-level claim (stated, not calibrated here): "To our knowledge, this is the first deep network trained only on synthetic data that is able to achieve state-of-the-art performance on 6-DoF object pose estimation" (Abstract).

# Assumptions

1. Objects are rigid and known: a per-object network is trained (note's inference: one DR dataset per object, "The networks" plural, class-agnostic 9-channel output; §2.1, §3.2), and the cuboid dimensions are given at test time (§2.2, §5). Hard.
2. Camera intrinsics are known at test time for PnP (§2.2, §5); the paper argues this lets the method run on a different camera without retraining (§4). Hard for the PnP step.
3. At least four of the projected cuboid vertices must be detected for a pose to be computed (§2.2). Hard.
4. The synthetic data must cover the object's real appearance; the paper states that its synthetic data "does not properly model the highly reflective metallic material" of the potted meat can top (§3.3). Soft (degrades the detection of that object).
5. Symmetry is not handled: "Further research should be aimed at increasing the" number of objects, "handling symmetry" (§5; spans lines). The paper states no mechanism for symmetric objects.
6. Evaluation assumes a single RGB camera; robot grasp trials additionally assume a camera-to-robot calibration (§3.6).

# Failure regime

- Severe occlusion with a material the synthetic data does not model: potted meat can, "severely occluded frames in which only the top of the can is visible" (§3.3). Its AUC is 39.38 versus PoseCNN's 59.55 (Fig. 2 legend, p. 6).
- Extreme-lighting videos: all objects detected "except the severely occluded soup can (2nd column) and three dark cans (3rd column)" (Fig. 3 caption).
- Round objects under top-down grasps: soup can succeeded in 7 of 12 trials, 9 when lying on its side (§3.6).
- Domain randomization alone or photorealistic data alone is far below the mix on the sugar box: 66.64 AUC (DR, best at 300k), 62.94 AUC (photo, best at 600k) versus 77.00 AUC (mix, 120k) (§3.5). Note the Fig. 2 legend gives 75.69 for DR+photo on the sugar box, whereas §3.5 says 77.00 (discrepancy in the paper; not explained there; Fig. 4's 6-stage sugar-box value is also 75.69).
- Grasp errors: sources are "the pose estimation algorithm, mis-calibration between the camera and robot, and imprecise robot control"; the authors say imprecise robot control "appears to play a disproportionate role" (§3.6, anecdotal per the paper).
- The vertex-to-centroid assignment is greedy with an angular threshold and a peak threshold (§2.2); the values of these thresholds are not stated in the paper.

# Numerical sensitivity

- Training loss: L2 on belief maps and vector fields at the output of every stage "to avoid the vanishing gradients problem" (§3.2).
- Ground-truth belief maps: 2D Gaussians at vertex locations with $\sigma = 2$ pixels; ground-truth vector fields: normalized x- and y-components of the vector toward the object centroid, set only within a 3-pixel radius of each ground-truth vertex, zero elsewhere; if more than one vertex lies in the radius, one is chosen at random (§3.2).
- Outputs are at $w/8 \times h/8$ (§2.1), i.e. 80 x 60 for 640 x 480 input (note's inference: arithmetic only); the paper does not discuss sub-pixel peak localization or the resulting PnP sensitivity (?).
- The paper does not discuss PnP conditioning, reprojection-error weighting or the minimal-vertex (four) case beyond using all detected vertices (§2.2).
- Accuracy versus number of stages (Fig. 4 table, p. 7): 1 stage 57 ms / 46.44 AUC; 2: 88 / 59.61; 3: 124 / 67.52; 4: 165 / 70.59; 5: 202 / 73.98; 6: 232 / 75.69. Times include object extraction and PnP; the Fig. 4 plot panel is titled "004_sugar_box" (PDF p. 7), so these are sugar-box AUCs; the 6-stage 75.69 equals the sugar-box DR+photo value in Fig. 2.
- Training details: ~60k DR frames mixed with ~60k photorealistic frames; augmentation Gaussian noise ($\sigma = 2.0$), random contrast ($\sigma = 0.2$) and brightness ($\sigma = 0.2$); 60 epochs, batch size 128, Adam with learning rate 0.0001; PyTorch v0.4; trained on 4 P100 or V100 GPUs (DGX), tested on a Titan X (§3.2).

# Applicability

- Use when (as the paper positions it): known household objects with 3D models, one RGB camera, no real labelled data, a need for robustness to lighting and camera changes, real-time pick-and-place (§1, §3.4, §3.6).
- Don't use when (per the paper's own limitations): symmetric objects (§5), objects with materials not modelled in the synthetic data (§3.3), novel/unseen objects (a network is trained per known object, §3.2), tasks needing refinement beyond PnP accuracy (the paper does no closed-loop refinement, §5).
- Compared against: PoseCNN (xiang2018-posecnn) on YCB-Video, on 5 objects (§3.3); qualitatively on a self-collected extreme-lighting set (§3.4). BB8, Tekin et al. and SSD-6D are discussed but not run (§3, §4). PoseCNN's real training images come from other YCB-Video sequences, captured by the same camera under similar conditions as the test data (§3.3).

Results (§3.3, Fig. 2 legend, p. 6; ADD accuracy-threshold curve AUC, YCB-Video test set of 2,949 frames, §3.1). Columns: DOPE DR+photo / DR / photo / PoseCNN (real+synthetic) / PoseCNN trained on the paper's synthetic data ("syn").

| object | DR+photo | DR | photo | PoseCNN | PoseCNN (syn) |
|---|---|---|---|---|---|
| 003 cracker box | 55.92 | 10.37 | 16.94 | 51.51 | 0.00 |
| 004 sugar box | 75.69 | 63.22 | 52.73 | 68.53 | 2.82 |
| 005 tomato soup can | 76.06 | 70.20 | 49.72 | 66.07 | 23.16 |
| 006 mustard bottle | 81.94 | 24.28 | 58.36 | 79.70 | 6.23 |
| 010 potted meat can | 39.38 | 24.84 | 34.95 | 59.55 | 10.05 |

The text says DOPE achieves higher AUC "for 4 of the 5 objects" and better results at thresholds below 2 cm, about the graspability error limit of the Baxter gripper (§3.3, §3.6); the table agrees (potted meat can is the exception). The PoseCNN column equals PoseCNN's own RGB-only ADD AUC without ICP (xiang2018-posecnn Table II: 51.7, 68.6, 66.0, 79.9, 59.6); DOPE does not say whether ICP was used, but the values fix it as colour-only (note's inference). The values above are read from the figure legends on PDF page 6 (the .txt does not contain them); the legend text was re-read from a 900-dpi render of PDF p. 6.

Robot grasping (§3.6): 12 trials per object (4 locations x 3 orientations, top-down grasp, no closed-loop servoing, Baxter robot); successes: 10 (cracker), 10 (meat), 11 (mustard), 11 (sugar), 7 (soup; 9 with soup lying on its side).

Dataset size (§3.5, sugar box, DR only): 2k images 0.25 AUC; 10k 54.22; saturates around 100k (60.6); best at 300k (66.64). Photorealistic only: best at 600k (62.94). Mixing percentages: comparable "as long as at least 40% of either dataset was included".

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| posecnn (xiang2018-posecnn) | "the primary focus of the leading method for" 6-DoF pose estimation, namely PoseCNN [5] (§3); "our synthetic-only approach achieves higher area under the curve (AUC) for 4 of the 5 objects" (§3.3) | compared_with | medium | Peer practitioner choice on YCB objects: both RGB-only, single image. Different design: PoseCNN segments, then regresses translation and rotation (the paper says "BB8 [4] and PoseCNN [5] first segment the objects, then estimate the object pose", §4); DOPE is single-shot keypoint belief maps plus PnP. Comparison is on 5 of 21 objects and the paper's own training regime differs (PoseCNN real+synthetic, DOPE synthetic only). The host page of a comparison would be the older paper (both 2018 in the index, so the scope tiebreak applies: PoseCNN, evaluated on all 21 YCB-Video objects and OccludedLINEMOD, has the more general scope and hosts). |
| epnp (lepetit2009-epnp) | "a standard perspective-n-point (PnP) algorithm [12]" (§2); reference [12] is EPnP (reference list) | feeds_into (epnp → dope) | medium | PnP [12] is the named second step of DOPE's two-step design (§2) and of contribution 1 (§1); §4 credits PnP for intrinsics-independence. Same pattern as `epnp` feeds_into `pvnet`. The text names no solver variant, RANSAC or refinement. |
| vgg (simonyan2014-vgg) | "Image features are computed by the first ten layers from VGG-19 [15] (pretrained on ImageNet)" (§2.1) | feeds_into (vgg → dope) | medium | VGG-19's first ten layers, ImageNet-pretrained (torchvision weights, §3.2), are DOPE's named feature extractor; same pattern as `vgg` feeds_into `posecnn` (medium). |
| convolutional pose machines (Wei et al., no registered id) | "Inspired by convolutional pose machines (CPMs) [13, 14], our one-shot fully convolutional deep" (§2.1) | none (no target) | n/a | Paper [13] (CPM) and [14] (part affinity fields) are not registered in docs/papers/index.yaml, so no edge is possible; vector fields are described as "similar to [5]" (§2.1), where [5] is PoseCNN. |
| posecnn (xiang2018-posecnn) | "there are eight vector fields indicating" the direction from each vertex to the centroid, "similar to [5]" (§2.1, spans lines) | none (no edge; mechanism borrowed) | low | The paper says the vector-field mechanism is similar to PoseCNN's. Whether this is "building on" is not stated beyond "similar to"; feeds_into is not proposed. |
| tekin2018, rad2017-bb8, kehl2017-ssd6d (no registered ids) | "Our approach differs from these" "methods in the following ways: 1) We train only on synthetic data, 2) our single-shot belief map" network architecture is simpler, and 3) real-world robotic manipulation (§4, spans lines) | none (no target) | n/a | None of these papers is registered in docs/papers/index.yaml. |
| tobin2017 (no registered id), domain randomization | "While domain randomization has yielded promising results on several tasks, it has not yet been shown to produce state-of-the-art results compared with real-world data." (§4) | none (no target) | n/a | Positioning claim about prior DR work; no registered target. |

Also stated, as comparative claim against direct-regression methods: "directly regressing to the pose bakes the camera intrinsics directly into the network weights, causing additional errors when applying the network to a different camera" and "our use of PnP allows the method to operate on different camera intrinsics without retraining" (§4). Does not name a single counterpart (applies to the BB8, PoseCNN, Tekin and Kehl group, §4); PoseCNN's page treats camera intrinsics as known for its translation recovery, so this claim should be checked against that note before use (note's inference).

# Connections

- Builds on: [lepetit2009-epnp, simonyan2014-vgg, xiang2018-posecnn]   # PnP stage, VGG-19 backbone, vector-field and YCB-Video setup (the paper's wording on PoseCNN is "similar to [5]", not "builds on")
- Enables: []   # the paper makes no downstream claim; later papers are not asserted here
- Refutes / supersedes: []   # compares with xiang2018-posecnn; does not claim supersession

# Atlas update plan

Page criterion (deep-model page): the model is a distinct method with a substantive technical contribution (belief-map keypoint network plus PnP; synthetic-only DR+photo training recipe) not described on an existing page, and it sits in the same family as the three existing wave-6 pages posecnn, pvnet, densefusion. The criterion is met.

## NEW: dope
Type: model
Category: deep-learning, pose estimation (arch_family: cnn)
Primary source: this paper (tremblay2018-dope)
Suggested frontmatter: prerequisites `[pose-estimation, epnp, pinhole-camera-model, convolutional-neural-network]` (all exist on disk); `sources.primary: tremblay2018-dope`, references `[xiang2018-posecnn, lepetit2009-epnp, simonyan2014-vgg]`. Slug suggestion alternative: `dope` (check naming convention of sibling `posecnn`, `pvnet`, `densefusion`: short names; `dope` is preferable).
- Motivation: single-RGB known-object 6-DoF pose for grasping; reality gap; no real data; no post-refinement (§1, §2).
- Architecture: VGG-19 first ten layers, two reduction convs (512 to 256 to 128), six stages, 9 belief maps + 16 vector-field channels, 153-dimensional stage input, w/8 x h/8 outputs (§2.1); peak extraction, greedy vertex-to-centroid assignment, PnP on at least four vertices (§2.2).
- Training: DR (~60k per object) plus photorealistic (~60k, shared over 21 YCB objects), NDDS/UE4, loss per stage, Gaussian sigma 2 px, 3 px vector-field radius, Adam 1e-4, 60 epochs, batch 128 (§2.3, §3.2); Falling Things dataset (FAT) as the photorealistic source (§2.3; reference [11], not a registered paper id).
- Assessment: Fig. 2 per-object AUC table above; ablations on data size, mix, and stages (§3.5, Fig. 4); grasping 12 trials per object (§3.6); stated limitations (symmetry, metallic materials, no refinement) (§3.3, §5). Calibrate the "first ... state-of-the-art" abstract claim against the 5-of-21-object comparison; the paper compares only against PoseCNN (§3) and reports 4 of 5 objects won.
- Relations (proposals only, to be confirmed): `compared_with` -> `posecnn`, confidence medium, with a caution that the comparison is on 5 YCB objects, against PoseCNN's RGB-only (no ICP) results, with differing training data. Also author `feeds_into` from `epnp` (medium) and from `vgg` (medium) to `dope`: both are named components of the design (§2, §2.1), as in the `epnp`→`pvnet` and `vgg`→`posecnn` precedents.
- Where it sits: in the Remarks/comparison text, contrast with posecnn (segment-then-regress, uses real+synthetic data), pvnet (per-pixel voting, uncertainty-aware PnP), densefusion (RGB-D); only statements those pages and papers support. The `## When to choose X over Y` host would follow CLAUDE.md tiebreaker; both research notes exist (xiang2018-posecnn, this note), so comparison prose is permitted.

## UPDATE: posecnn
Section: Remarks / When to choose PoseCNN over PVNet (or a new inline comparison)
- Optional: a one-line Remarks bullet that DOPE's own paper compares against PoseCNN on five YCB-Video objects with higher AUC for 4 of 5 (Fig. 2) and uses PoseCNN as the baseline for its extreme-lighting qualitative test (§3.4). Only after the DOPE page exists.

## UPDATE: pose-estimation
Section: Where it appears / learned pipelines
- Optional: DOPE as an example of a network predicting 2D keypoints followed by PnP on the projected cuboid vertices (§2.2). Concept page currently covers PnP; no change needed otherwise.

# Provenance

All locators refer to the arXiv v1 preprint (1809.10790v1, CoRL 2018), cache `.txt`/`.pdf` (the `.html` has no equations to read; the paper has no numbered equations).

- Setting: §1 (goal, known rigid objects, single RGB, real time), §2.1 (image size 640 x 480), §2.2 (inputs to PnP).
- Core idea: §2 intro ("two-step solution"), §2.1 (network, with the channel counts and 153 = 128 + 16 + 9), §2.2 (peaks, greedy assignment, PnP with >= 4 vertices), §2.3 (data), Reference [12] = EPnP (Lepetit, Moreno-Noguer, Fua, IJCV 81(2), 2009).
- Claimed contributions: §1 bullets 1-3; Abstract (final claim).
- Assumptions: §2.2, §3.2, §3.3, §3.6, §4, §5.
- Failure regime: §3.3 (potted meat can), Fig. 3 caption, §3.6 (grasp counts), §3.5 (77.00 / 66.64 / 62.94 AUC), Fig. 2 legend p. 6 (sugar box DR+photo 75.69).
- Numerical details: §3.2 (training, sigma = 2 px, 3 px radius, augmentation sigma 2.0 / 0.2 / 0.2, 60 epochs, batch 128, Adam 1e-4, GPUs); Fig. 4 table p. 7 (57/88/124/165/202/232 ms; 46.44/59.61/67.52/70.59/73.98/75.69 AUC).
- Results table: Fig. 2 legends, p. 6 (read from the PDF image; values: 55.92, 10.37, 16.94, 51.51, 0.00; 75.69, 63.22, 52.73, 68.53, 2.82; 76.06, 70.20, 49.72, 66.07, 23.16; 81.94, 24.28, 58.36, 79.70, 6.23; 39.38, 24.84, 34.95, 59.55, 10.05). Test set 2,949 frames and ~133k-frame YCB-Video: §3.1. ADD metric: §3.1.
- Extreme-lighting dataset (4 videos, 5 objects, Logitech C960): §3.1, §3.4.
- Stated relations: §2.1, §3, §3.3, §4 (quotes as given in the table).
- Equations count: 0 numbered equations (inline arithmetic only); constants count: see Numerical sensitivity and Results (about 45 numerical values).
