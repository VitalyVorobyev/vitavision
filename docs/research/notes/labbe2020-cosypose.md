---
paper_id: labbe2020-cosypose
title: "CosyPose: Consistent Multi-view Multi-object 6D Pose Estimation"
authors: ["Y. Labbé", "J. Carpentier", "M. Aubry", "J. Šivic"]
year: 2020
url: https://arxiv.org/pdf/2008.08465
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, bundle-adjustment, ransac, posecnn, pvnet, densefusion, faster-rcnn, retinanet, colmap, icp-registration]
---

Source read: arXiv v1 (2008.08465v1, 19 Aug 2020) via the ar5iv HTML cache (equations) and the `.txt` / PDF pages (tables). The ECCV 2020 version is registered in the index; page numbers below are the arXiv v1 pages. The cache is complete (41 pages including the appendix).

# Setting

Recover the 6D poses of multiple known rigid objects in a scene captured by a set of RGB images whose camera viewpoints are unknown (Abstract, §1). Inputs: images {I_a}; 3D models each with an object label l; known intrinsics of every camera C_a ("We assume the intrinsic param-" [eters of camera C_a ... are known], §3.2; sentence wraps over two lines); "We assume that we know the 3D models of objects of interest" (§3.1). No information on the number or type of objects in the scene is given, objects may be absent from some views, and relative camera poses are unknown (§3.1). Depth is not used (Abstract). Outputs: a scene model giving the number of objects of each type, their 6D poses and the relative poses of the cameras (§3.1). A 6D pose is T in SE(3), a 4x4 homogeneous matrix (§3.2). Evaluated on YCB-Video and T-LESS (§4).

# Core idea

Three stages (§3.1, Fig. 2).

1. Object candidate generation (§3.2). An object detector (Faster R-CNN, RetinaNet named as examples) plus a single-view single-object pose estimator give per-view candidates O_{a,alpha} with a label l and a pose T_{C_a O_{a,alpha}}. The paper's own estimator is a render-and-compare refiner "building on the idea of DeepIM": an EfficientNet-B3 takes the cropped real image and a rendering of the object at the current pose estimate, outputs a pose update (App. A). The same architecture, trained separately with its own weights, serves as a coarse estimator by feeding a canonical input pose (object rendered at 1 m, centred in the 2D box; §3.2, App. A).
2. Object candidate matching (§3.3). For each pair of views, RANSAC hypothesises a relative camera pose from two candidate pairs (the second pair disambiguates symmetries), Eq. 3-4, and counts inlier candidate pairs under the symmetric distance D_l (Eq. 2) with threshold C. A graph over candidates, with edges from validated pairs, is built; isolated vertices are dropped and each connected component becomes one physical object P_n (§3.3 B).
3. Global scene refinement (§3.4). An object-level bundle adjustment: unknown object poses T_{P_n} and camera poses T_{C_a} in a world frame are fitted to the single-view candidate poses by minimising a symmetry-aware reprojection loss (Eq. 5-6) with Levenberg-Marquardt.

Equations (as typeset in the ar5iv LaTeX; symbols per §3):

- Eq. 1: S(l) = { S in SE(3) s.t. for all T in SE(3), R(l,T) = R(l,TS) }, the set of symmetries of object l, R(l,X) the rendering of l at pose X (§3.2).
- Eq. 2: D_l(T_1,T_2) = min_{S in S(l)} (1/|X_l|) sum_{x in X_l} || T_1 S x - T_2 x ||_2 (§3.2).
- Eq. 3-4: T_{C_a C_b} = T_{C_a O_{a,alpha}} S* T_{C_b O_{b,beta}}^{-1}, with S* = argmin_{S in S(l)} D_l( T_{C_a O_{a,gamma}}, (T_{C_a O_{a,alpha}} S T_{C_b O_{b,beta}}^{-1}) T_{C_b O_{b,delta}} ) (§3.3 A).
- Eq. 5: L(T_{P_n}, T_{C_a} | T_{C_a O_{a,alpha}}) = min_{S in S(l)} (1/|X_l|) sum_{x in X_l} || pi_a( T_{C_a O_{a,alpha}} S x ) - pi_a( T_{C_a}^{-1} T_{P_n} x ) ||, where ||.|| is a truncated L2 loss and pi_a the projection through camera a's intrinsics (§3.4).
- Eq. 6: min over T_{P_1..P_N}, T_{C_1..C_V} of sum_{n=1}^{N} sum_{(a,alpha) in P_n} L(T_{P_n}, T_{C_a} | T_{C_a O_{a,alpha}}) (§3.4).
- Eq. 7-10 (pose update, App. A): x^{k+1} = (v_x / f_x^C + x^k / z^k) z^{k+1}; y^{k+1} = (v_y / f_y^C + y^k / z^k) z^{k+1}; z^{k+1} = v_z z^k; R^{k+1} = R R^k. (v_x, v_y) is an image-plane shift in pixels of the rendered object centre, v_z a multiplicative depth factor, f^C the focal lengths of the cropped camera.
- Eq. 11-13 (rotation from two 3-vectors e_1, e_2, App. A): e_1' = e_1 / ||e_1||_2; e_3' = (e_1' ^ e_2) / ||e_2||_2; e_2' = e_3' ^ e_1' (^ = cross product). The ar5iv source normalises e_3' by ||e_2||_2, as printed; a conventional Gram-Schmidt would normalise by the norm of the cross product, and the printed form gives |e_3'| = sin(angle(e_1,e_2)), not a unit vector, so it contradicts the stated orthogonalisation following [41]: read the denominator as ||e_1' ^ e_2||_2 (typo in the paper; PDF p. 20 prints the same ||e_2||_2). The column order of R is not stated.
- Eq. 14: T^{k+1}_{CO} = F(T^k_{CO}, [v_x,v_y,v_z], R), F the closed form of Eq. 7-10 (App. A).
- Eq. 15-17 (disentangled symmetric loss, App. A): L = D_l(F(T^k,[v_x,v_y,v^_z],R^), T^_CO) + D_l(F(T^k,[v^_x,v^_y,v_z],R^), T^_CO) + D_l(F(T^k,[v^_x,v^_y,v^_z],R), T^_CO), hats = ground truth; D_l with the L2 norm replaced by L1. The three terms isolate xy translation, depth and rotation respectively.
- Eq. 18-19 (App. D.2): ADD(l,T,T^) = (1/H_l) sum_h || T^ X_l^h - T X_l^h ||_2; ADD-S(l,T,T^) = (1/H_l) sum_h min_g || T^ X_l^h - T X_l^g ||_2.

Stage-1 differences from DeepIM that the paper lists (§3.2): EfficientNet-B3 backbone and no auxiliary signals; the 6D rotation parametrisation of Zhou et al. (paper's ref. [41]) instead of quaternions; depth/translation disentangled in the loss and symmetries handled explicitly instead of a point-matching loss; focal lengths of the cropped camera instead of fixed to 1; one million rendered training images per dataset; colour data augmentation. Appendix A adds a linear depth update (Eq. 9) instead of DeepIM's z^{k+1} = z^k e^{-v_z}, and a 320x240 input instead of 640x480.

# Claimed contributions

- C1: the main contribution is to combine learnable 6D pose estimation with robust multi-view matching and global refinement; the Conclusion says this is done "to reconstruct a single consistent scene." (§5, Conclusion; the quoted tail is verbatim, the first half is a paraphrase of a line-broken sentence)
- C2: A single-view single-object 6D pose estimator, built on DeepIM, with state-of-the-art results on YCB-Video and T-LESS; "achieving a significant 34.2% absolute" improvement over the state of the art on T-LESS (§1; Table 1).
- C3: A robust method for matching individual 6D object pose hypotheses across views that jointly estimates camera viewpoints and object poses, handles symmetries, needs no depth, tolerates missing or incorrect hypotheses and recovers the number of objects (Abstract; §3.3).
- C4: A global scene refinement posed as an object-level bundle adjustment minimising reprojection error in all views (Abstract; §3.4).
- C5: Outperforms prior single-view and multi-view results by a large margin on YCB-Video and T-LESS (Abstract; Tables 1-2); the multi-view approach "does not assume the camera poses to be known" and outperforms [20] "despite requiring less information" (§2).

# Assumptions

1. Hard: 3D models of all objects of interest are known (§3.1).
2. Hard: intrinsics of every camera are known (§3.2).
3. Hard: a pose estimator and object detector trained on the target objects (stage 1) supply the candidates; the paper trains its own networks on synthetic plus real images per dataset (App. A).
4. Hard for camera placement: at least three inlier candidate pairs per view pair; "Note that we discard the hypothesis which have fewer than three inliers" (§3.3 A); Limitation III says a camera needs at least three object candidate inliers in the view (two to position it, one to validate; App. E.3).
5. Hard: a candidate must be matched with a candidate in at least one other view to survive (Limitation II, App. E.3).
6. Soft: the object symmetry set S(l) is supplied per object model and is discretised to 64 rotation angles around each symmetry axis (§3.2). Where the paper gets the symmetry annotations is not stated anywhere in the paper (main text or appendix).
7. Soft: no temporal continuity between views is required (§2).

# Failure regime

Stated by the paper (App. E.3, Figs. 16-18):

- Limitation I, consistent mistakes: if two incorrect 6D object candidates are consistent across at least two views, an incorrect object appears in the reconstructed scene, typically when two viewpoints are similar; the paper suggests a higher number of views and requiring more associated candidates per physical object.
- Limitation II, missing objects: a correct candidate seen in one view only, with no match in other views, is absent from the reconstruction.
- Limitation III, incorrect camera pose: a view with only two visible objects, or three with one inconsistent, cannot be positioned.
- Duplicate objects (App. E.2, Fig. 14): visually similar T-LESS objects can yield several consistent label hypotheses at the same 3D location; the visualised output applies a 3D non-maximum suppression keeping the object with the highest summed 2D detection score; the paper shows one correct and one incorrect outcome.
- Symmetric union of the two sampled objects: with "e.g. two spheres, the pose computed may be incorrect" but it would not be verified by a third pair and the hypothesis is discarded (§3.3 A).
- T-LESS training (synthetic plus real single-object images on a black background) without colour data augmentation: evsd < 0.3 of 37.0 against 63.8 with it (Table 1b; App. A).
- COLMAP baseline fails more often than the proposed camera recovery on textureless scenes (§4.2, see Numerical sensitivity).

# Numerical sensitivity

- Inlier threshold: RANSAC 3D inlier threshold C = 2 cm, "This low threshold ensures that no outliers are considered while associating" object candidates (§4.2). Same hyper-parameters on both datasets (§4.2).
- RANSAC budget: max 2000 iterations per view pair (reached only on the most complex T-LESS scenes); with six candidates in each of two views, 15 iterations enumerate all relative camera pose hypotheses (§4.2).
- Detection score threshold 0.3 in stage 1 (§4.2).
- Refinement: 100 Levenberg-Marquardt iterations; "typically converges in less than 10 iterations" (§4.2). Initialisation (App. C): a random camera defines the world frame; other cameras are placed from RANSAC relative poses to an already-placed random camera; each object is initialised from a random candidate of a random view. Loss uses a truncated L2 norm (Eq. 5); the truncation value is not given anywhere in the paper (main text or App. C). Rotation uses the same 6D parametrisation as the network (App. C).
- Symmetries: discretised 64 angles per axis (§3.2), so D_l is a minimum over a discretised set for objects with infinite symmetry.
- Rotation parametrisation: 6D vector orthogonalised (Eq. 11-13) is said to be better than quaternions for regression with a neural network (App. A).
- Depth update is linear (Eq. 9), "more stable to train" than the exponential form (App. A).
- Training: Adam, learning rate 3e-4, 32 GPUs x 32 images = batch 1024, 80k iterations synthetic-only then 80k on real plus synthetic (real around 25% of each batch), 5k-iteration warm-up (App. A).
- Runtime: 4 views, 6 detections per view: about 320 ms total = 190 ms (stage 1, one coarse and one refinement iteration) + 40 ms (stage 2) + 90 ms (stage 3) (§4.2).

# Applicability

- Use when: several RGB views of a cluttered scene of known (CAD-modelled) objects, camera positions unknown, texture-poor or symmetric parts, and an accurate consistent scene is wanted (§1, §4.2).
- Don't use when: single image only (no multi-view gain; the single-view refiner alone remains); objects without 3D models; views too similar or too few visible objects per view (App. E.3); scenes where the object database is open-ended (stage 1 is trained per object set).
- Compared against (paper's own): PoseCNN, MCN, PVNet, DeepIM on YCB-Video; Implicit [12] and Pix2Pose on T-LESS; Li et al. [20] and COLMAP for multi-view (Tables 1-2, §4.2).

Reported numbers (Table 1, p. 10; Tables 2-3, p. 12):

- Table 1a, YCB-Video single view (AUC of ADD-S / AUC of ADD(-S)): PoseCNN - / 61.3; MCN 75.1 / -; PVNet - / 73.4; DeepIM 88.1 / 81.9; Ours 89.8 / 84.5. Evaluation: 2949 keyframes from the 12 test scenes; same detections and coarse estimates as DeepIM (from PoseCNN); two refinement iterations (§4.1).
- Table 1b, T-LESS SiSo, evsd < 0.3: Implicit 26.8; Pix2Pose 29.5; Ours 63.8; w/o loss 60.1; w/o network 59.5; w/o rot. 61.0; w/o data augm. 37.0. (63.8 - 29.5 = 34.3 points from the rounded table values; the paper quotes 34.2, §1, §4.1.)
- Table 2a, YCB-Video AUC of ADD-S, 1 view / 5 views: [20] 75.1 / 80.2; Ours 89.8 / 93.4. YCB-Video has at most one instance of each object per scene and limited viewpoint variety (App. D.1); multi-instance scenes are tested on T-LESS only.
- Table 2b, T-LESS ViVo task, 1000 images, 1 / 4 / 8 views: AUC of ADD-S 72.1 / 76.0 / 78.9; ADD-S < 0.1d 68.0 / 72.6 / 76.6; evsd < 0.3 62.6 / 67.6 / 71.6; mAP@ADD-S<0.1d 55.0 / 61.6 / 69.0.
- Multi-view evaluation (§4.2): object poses are scored in each camera frame; the initial single-view candidates are added to the predictions with confidence strictly below the reconstructed objects, so that objects which cannot be verified across views do not cost recall.
- Table 3, mean ADD-S error of inlier candidates before / after scene refinement (mm): YCB 6.40 / 5.05; T-LESS 4.43 / 3.19 (§4.2 describes "around 20%" relative improvement). Only predictions with ADD-S below half the object diameter count (App. D.2).
- COLMAP vs the paper's camera recovery (§4.2): 67% vs 95% of groups of 5 YCB-Video views; 4% vs 74% on groups of 8 T-LESS views. Ground-truth cameras improve results only slightly: within 1% for T-LESS (4 views) and YCB-Video (5 views), within 3% for T-LESS (8 views).
- Note the YCB-Video baselines mix sources (the paper does not say whether baseline rows were re-measured; PVNet's 73.4 equals PVNet's own Table 7, while PoseCNN's 61.3 appears neither in the PoseCNN paper (ADD-S AUC 75.9, RGB) nor in PVNet's quote (61.0)) (note's inference).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| posecnn | "Table 1: Single-view 6D pose estimation. Comparisons with state-of-the-art" (Table 1a lists PoseCNN 61.3 AUC of ADD(-S) against Ours 84.5); PoseCNN also supplies YCB-Video detections and coarse poses (§4.1) | compared_with (peer single-view RGB baseline, Table 1a; detections/coarse-pose supply is data-flow, not feeds_into) | medium | CosyPose does not extend PoseCNN's method; its refiner builds on DeepIM (no Atlas page). Mention PoseCNN in prose only. Caution: On YCB-Video CosyPose refines PoseCNN's own detections and coarse poses, so Table 1a measures the added refiner; on T-LESS it runs its own coarse network. |
| pvnet | Table 1a lists PVNet [5] at 73.4 AUC of ADD(-S) against Ours 84.5 (§4.1); PVNet [5] also cited among CNNs that directly find 2D-to-3D correspondences (§2) | compared_with (peer, single-view RGB pose) | medium | Only a table row; different mechanisms (keypoint voting vs render-and-compare + multi-view). Per the host tiebreaker the older paper (PVNet, 2019) would host any `## When to choose` section; confirm against peng2019-pvnet before committing. Caution: CosyPose's Table 1a compares only its single-view refiner with PVNet; its multi-view matching and scene refinement have no PVNet counterpart. |
| densefusion | "improved using depth sensors [10,11,18], but in this work we focus on the most" challenging scenario where only RGB images are available (§2; [11] is DenseFusion per the reference list); refinement is also cited as common practice [8,11] (§2) | none (no comparison in the paper, which cites DenseFusion only as a depth-using method and scopes RGB-D out; not Rule B — same problem class) | medium | No result comparison in the paper. |
| bundle-adjustment (concept) | "We draw inspiration from bundle adjustment [37], but the optimiza-" (§3.1, continues on the next line: optimisation at the level of objects); §3.4 says that instead of working at the level of points as in the bundle adjustment setting, the paper introduces a reconstruction loss that operates at the level of objects | none as `relations[]`; use `prerequisites` on the new page | high | The concept page's primary source is zhang2000-flexible; the paper's [37] is Triggs et al. (not registered, so no paper id). A `feeds_into` edge from a concept would overstate the lineage (Rule C: build-on of a named component is paper-to-paper). |
| ransac (concept) | the paper describes a RANSAC procedure over relative camera pose hypotheses (§3.3 A; the sentence wraps lines in the cache, so no verbatim quote) | none as `relations[]`; `prerequisites` on the new page | high | Method component, not a lineage edge. |
| faster-rcnn, retinanet | detector "(e.g. FasterRCNN [38], RetinaNet [39])" (§3.2); RetinaNet used for T-LESS detections, PoseCNN's detections used on YCB-Video (§4.1, App. E) | none (data-flow) | high | Swappable stage-1 input; §3.2 states that the approach is agnostic to the particular method used for detections and single-view poses (quote wraps lines). |
| colmap | COLMAP [45,46] "a popular feature-based SfM soft-" ware is run to recover camera poses as an alternative (§4.2) | none (Rule B: SfM tool is a baseline for camera recovery, different problem class from object pose) | medium | Mention in prose with the 67% vs 95% and 4% vs 74% figures. |
| icp-registration | Not cited. Prior object-level SLAM is described as using depth with "ICP [28]" for camera hypotheses (§2) | none | high | Paper contrasts its RGB-only method with depth-based object-level SLAM; no direct statement about the Atlas ICP page. |
| DeepIM (Li et al. 2018, no registered id) | "builds on DeepIM [10]" (§2); "a new render-and-compare approach inspired by DeepIM [10]" (§1) | n/a (no page, not registered) | high | Name in prose only; do not invent a slug. |
| Li et al. [20] multi-view (no registered id) | "In contrast, our work" "does not assume the camera poses to be known" (§2) | n/a (no page) | high | Prose only. |

# Connections

- Builds on: DeepIM (Li et al., ECCV 2018; not registered), EfficientNet (Tan and Le 2019; not registered here), Zhou et al. 2019 rotation representation (not registered), Pitteri et al. 2019 symmetry framework (not registered), Wang et al. 2019 NOCS (wang2019-nocs; explicit symmetry enumeration and 64-angle discretisation, [9]), Simonelli et al. 2019 loss disentanglement ([42], not registered), bundle adjustment (Triggs et al., not registered), RANSAC (uncited in the paper; the ransac concept page carries fischler1981-ransac).
- Uses as input / baseline: xiang2018-posecnn (detections and coarse poses on YCB-Video; baseline), peng2019-pvnet (baseline), ren2015-faster / lin2017-retinanet (named detectors), schonberger2016-colmap (camera-recovery baseline), hodan2018-bop (T-LESS protocol and metrics, §4.2, App. D.2).
- Enables: none stated (labbe2022-megapose is a later work by the same first author; check it from the MegaPose side).
- Refutes / supersedes: none stated.

# Atlas update plan

Role: new page candidate (model).

## NEW: cosypose
Type: model
Category: pose-estimation (arch_family: cnn; render-and-compare refiner plus non-learned RANSAC matching and bundle adjustment)
Primary source: labbe2020-cosypose
Criterion: a published, widely used end-to-end system with a distinct three-stage architecture (render-and-compare refiner, symmetry-aware RANSAC camera/object matching, object-level BA) not covered by any existing page; neighbouring pages posecnn and pvnet cover single-view networks only. It needs a `implementations[]` entry; the paper only says code and pre-trained models are stated to be available on the project webpage (Abstract) — the repo URL, pinned commit and licence must be verified at drafting time, not taken from this note.
Suggested frontmatter: `prerequisites: [pose-estimation, ransac, bundle-adjustment, pinhole-camera-model]`; sources.references: xiang2018-posecnn, peng2019-pvnet, hodan2018-bop, schonberger2016-colmap, ren2015-faster, lin2017-retinanet.
Sections:
- Motivation: single-view methods treat objects independently and suffer depth ambiguity; multi-view with unknown cameras needs cross-view object association (§1).
- Architecture: three stages (§3.1, Fig. 2). Refiner (App. A): EfficientNet-B3 on concatenated real crop and render at 320x240, 9 outputs (v_x,v_y,v_z + e_1,e_2), Eq. 7-13; symmetric disentangled loss Eq. 15-17. Matching: Eq. 3-4, inlier threshold 2 cm, >= 3 inliers, connected components (§3.3). Refinement: Eq. 5-6 with LM (§3.4, App. C).
- Training: one million synthetic images per dataset (3-9 objects in a 50 cm box, half with physics), Adam 3e-4, batch 1024, 80k + 80k iterations (App. A). On T-LESS the synthetic camera distances use the test set's distance range, as BOP guidelines allow (App. A).
- Assessment: Tables 1-3 numbers above; COLMAP comparison; limitations I-III; runtime 320 ms for 4 views x 6 detections (§4.2).
- Relations: no edges proposed beyond the optional medium-confidence `compared_with` pvnet below (needs user confirmation and the PVNet note).
  Relations: (none confirmed; `compared_with` -> pvnet, confidence medium; `compared_with` -> posecnn, confidence medium)

## UPDATE: pose-estimation
Section: Where it appears / further reading.
Add one bullet: multi-object multi-view pose via object-level matching and bundle adjustment (CosyPose, §3), pointing to the new model page once it exists. No change to the PnP content.

## UPDATE: bundle-adjustment
Section: Where it appears.
Add one bullet: CosyPose Eq. 5-6 is a bundle adjustment whose "points" are object poses and whose residual is the symmetry-aware reprojection of the object's model points (§3.4); minimised by Levenberg-Marquardt. Do not alter the page's primary source or maximum-likelihood statements: the paper uses a truncated L2 loss, not a Gaussian-noise ML argument.

No update for posecnn / pvnet pages beyond an optional Remarks link; the paper's PVNet and PoseCNN figures are copied from other papers and must not be cited as those pages' own results.

# Provenance

- Setting, assumptions: Abstract; §1; §3.1; §3.2 (intrinsics, 3D models).
- Eq. 1-2: §3.2 p. 7. Eq. 3-4: §3.3 A p. 8. Eq. 5-6: §3.4 p. 9. Eq. 7-14: App. A pp. 19-21. Eq. 15-17: App. A p. 21. Eq. 18-19: App. D.2 pp. 26-27. Eq. 11-13 transcription (including the ||e_2||_2 denominator) taken from the ar5iv LaTeX.
- 64 discretised angles: §3.2 p. 7. Inlier count >= 3, C = 2 cm, 2000 RANSAC iterations, 15 iterations example, score threshold 0.3, 100 LM iterations, <10 to converge: §3.3 A, §4.2 "Implementation details" p. 11.
- Network: 320x240, EfficientNet-B3, 9 outputs, cropping, loss: App. A pp. 19-21. Training data and schedule (3-9 objects, 50 cm box, roll -10..10 deg, VOC background probability 0.3, Adam 3e-4, 32 GPUs x 32, 80k + 80k, warm-up 5k, ~25% real, 37% vs 64% augmentation effect): App. A pp. 21-22.
- Table 1: p. 10. Tables 2-3: p. 12 (checked on the PDF page image). COLMAP comparison: pp. 12-13. Runtime: p. 13.
- Limitations: App. E.3 pp. 35-41; duplicate objects and 3D NMS: App. E.2 p. 31-36.
- Scene-refinement initialisation: App. C p. 24.
- Cache note: the paper itself (App. A, PDF p. 19) cites "EfficientNet-B3 [41]", a citation slip ([41] is Zhou et al.) while the main text cites [40] for EfficientNet and [41] for the rotation parametrisation; the main-text numbering is used here. pdftotext breaks Table 1 into interleaved columns (read from the PDF page 10). The ECCV camera-ready may differ from arXiv v1 (?).
