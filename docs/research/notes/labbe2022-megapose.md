---
paper_id: labbe2022-megapose
title: "MegaPose: 6D Pose Estimation of Novel Objects via Render & Compare"
authors: ["Y. Labbé", "L. Manuelli", "A. Mousavian", "S. Tyree", "S. T. Birchfield", "J. Tremblay", "J. Carpentier", "M. Aubry", "D. Fox", "J. Šivic"]
year: 2022
url: https://arxiv.org/pdf/2212.06870
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, epnp, icp-registration, point-pair-feature-matching, posecnn, pvnet, densefusion, resnet, mask-rcnn, ransac]
---

# Setting

Estimate the 6D pose $\mathcal{T}_{CO}$ (pose of object frame $O$ expressed in camera frame $C$: a 3D rotation and a 3D translation) of a **novel object**, i.e. one unseen during training and available only at inference time (§1, §3). Inputs at inference: one RGB or RGB-D image, a 2D region of interest / detection of the object, and a CAD model of the object; if depth is available the RGB and D images are concatenated before entering the network (§3, Abstract). Output: a 6D pose; no category information is used (§2). Camera intrinsics $f_x, f_y$ are assumed known (Appendix A, D). Object detection is out of scope: the paper assumes an external detector (§3). Symmetries of the objects are not assumed known (§1, App. B).

The pipeline follows DeepIM and CosyPose: (1) detection, (2) coarse pose estimation, (3) iterative render & compare refinement (§3). The paper contributes (2) and (3) and a training dataset.

# Core idea

Two networks, both a ResNet-34 backbone followed by spatial average pooling and one fully-connected layer (§3.1). The pose of a novel object depends on its shape and on its CAD coordinate system, so those must be given to the network as input rather than absorbed in weights: the object is rendered from several viewpoints (§3.1, Fig. 2).

**Refiner.** Given an observed crop $I_o$ and the current pose estimate $\mathcal{T}^k_{CO}$, the object is rendered at $\mathcal{T}^k_{CO}$ plus three additional viewpoints (four views in total, Fig. 2(b), §4.3) such that "the anchor point O projects to the image center"; from the intersection of camera rays through the image centres the network can infer the anchor point (§3.1). Optionally depth and surface-normal channels are rendered (§3.1). The network outputs 9 values: $v_x, v_y, v_z$ (anchor-point translation update) and two 3-vectors $e_1, e_2$ for the rotation update (App. A). The update, written as in the paper (Appendix A, Eq. 1-4), is

$$x^{k+1}_{\mathcal O} = \Big(\tfrac{v_x}{f_x^C} + \tfrac{x^k_{\mathcal O}}{z^k_{\mathcal O}}\Big) z^{k+1}_{\mathcal O},\quad y^{k+1}_{\mathcal O} = \Big(\tfrac{v_y}{f_y^C} + \tfrac{y^k_{\mathcal O}}{z^k_{\mathcal O}}\Big) z^{k+1}_{\mathcal O},\quad z^{k+1}_{\mathcal O} = v_z\, z^k_{\mathcal O},\quad R^{k+1}_{CO} = R(e_1,e_2)\,R^{k}_{CO}$$

where $f^C_x, f^C_y$ are the focal lengths of the virtual camera of the cropped image and $R(e_1,e_2)$ is recovered by orthogonalising the basis defined by $e_1, e_2$ (App. A). This parameterisation is "We use the same pose update as DeepIM [20] and CosyPose [4]" (App. A).

**Coarse model.** Posed as classification, not regression: given $I_o$ and renderings $\{I_r(\mathcal{T}^j_{CO})\}_{j=1}^M$ of $M$ pose hypotheses, the network outputs a score $\xi_j$ per hypothesis that classifies "whether the pose hypothesis is within the basin of attraction of the refiner"; the best hypothesis $j^*=\operatorname{argmax}_j \xi_j$ initialises refinement (§3.1). Training uses binary cross-entropy; positives are poses sampled from the same perturbation distribution the refiner is trained to correct, and sufficiently distinct poses are negatives (§3.2, App. D). Because several poses may be scored as correct, symmetries are handled implicitly (§3.1).

**Data.** Trained purely on synthetic images: 2 million BlenderProc images of objects from ShapeNet and Google Scanned Objects, dropped on a plane with a physics simulator, with randomised materials, backgrounds, lighting and cameras (§1, §3.2). Applied without fine-tuning to novel objects at test time (App. E).

# Claimed contributions

From the Abstract and the Introduction ("Contributions" paragraph):

- C1: A 6D pose refiner based on render & compare for novel objects; the shape and coordinate system of the novel object are provided to the network by "rendering multiple synthetic views" of its CAD model (Abstract; §1).
- C2: A coarse pose estimator formulated as classification of whether a rendered pose hypothesis lies in the refiner's basin of attraction, which "does not require knowledge of the object symmetries during training" (Abstract; §1).
- C3: A large-scale synthetic dataset: "2 million photorealistic [31] images depicting over 20K models in physically plausible configurations" (§1); the paper shows that this diversity "is crucial to obtain good generalization" (Abstract).
- C4 (results claim): state of the art on ModelNet and YCB-Video (refiner), and "performance competitive with existing approaches" ... "require access to the target objects during training" on the 7 BOP core datasets (Abstract; §1).
- C5: code, dataset and trained models released (Abstract; §1).

# Assumptions

1. A CAD model of the object is available at inference time (hard; Abstract, §1). Textured and untextured CADs both appear in the benchmarks (§4.1).
2. A 2D detection / region of interest is supplied by an external detector (hard; §3). In the BOP experiments of Table 1 rows 8-13 the detections come from Mask-RCNN networks trained on the synthetic PBR data of the target objects (§4.2); rows 6-7 use the detections and pose hypotheses of PPF and SIFT, as in Zephyr (§4.2).
3. Camera intrinsics are known (hard; App. A, App. D).
4. The coarse hypothesis must fall inside the refiner's range: the refiner is trained on perturbations with Gaussian translation std (0.02, 0.02, 0.05) and rotation as random Euler angles with std 15 degrees per axis (§3.2). The paper writes the translation unit as "centimeters"; the unit is as printed (identically in §3.2 and App. D); reading it as metres is the note's inference, which the paper does not confirm.
5. The anchor point $O$ must be inferable from the rendered views (soft; the 1-to-4 view ablation is Table 3(a)).
6. Metric scale comes from the CAD model's units; depth is normalised using the current estimate $z^k_{\mathcal O}$ (App. C).

# Failure regime

- "The most common failure mode" ... "is due to inaccurate initial pose estimates" ... "can fail if the initial error is too large" (§4.4).
- Coarse-model runtime: $M = 520$ hypotheses take "around 2.5 seconds" (§4.4); the Appendix F gives 1.6 s for $M=520$ versus 0.3 s for $M=120$ and says the code has since been sped up ("1.6s for M=520 compared to the 4s mentioned in line 276", App. F). The paper prints three figures for M = 520: 2.5 s (§4.4, per object, rendering plus scoring), 4 s (attributed to a "line 276" this arXiv main text does not contain) and 1.6 s (App. F); no GPU is named for the coarse timings.
- A regression-style coarse network (CosyPose-like, six views at the poles of a sphere) "collapsed during training", performance near zero on BOP; the authors hypothesise symmetric objects in the training set cause ambiguous gradients, or the difficulty of interpreting 3D geometry from six distant views (App. F).
- Lower AR on ITODD and IC-BIN than on other datasets (Table 1, rows 12-13); the paper gives no explanation (note's inference: not stated).
- Appendix H (per-object analysis on YCB-V, Fig. 6, threshold 15 degrees / 5 cm; failure cases Fig. 7) names three failure modes. (i) Orientation wrong for objects of "similar visual appearance under different viewpoint", e.g. the textureless red bowl upright vs flipped. (ii) Asymmetric objects needing fine detail, e.g. scissors with slightly different handles. In both, the refiner "gets stuck into a local minimal due to an inaccurate coarse estimate". (iii) A CAD model of incorrect scale gives a wrong depth through scale/depth ambiguity; the YCB-V wooden block shows systematically large translation error because the publicly available CAD dimensions differ from the real object used to annotate ground truth.
- Appendix I: the approach "can be applied even if the 3D model of the object does not exactly matches the real" object (qualitative examples with low-fidelity CAD, Fig. 8).

# Numerical sensitivity

- Depth input is clipped to $[0,\ z^k_{\mathcal O}+1]$ and centred: $D \leftarrow \operatorname{clip}(D^k, 0, z^k_{\mathcal O}+1)$ (Eq. 18), $D \leftarrow D/z^k_{\mathcal O} - 1$ (Eq. 19), so the network is invariant to absolute depth (App. C).
- Rotation is parameterised by two 3-vectors and orthogonalised following [68] (App. A; "similar to" CosyPose).
- Translation update is multiplicative in depth ($z^{k+1} = v_z z^k$, Eq. 3), so the predicted $v_z$ is a depth ratio (App. A).
- Training depth is augmented with blur, ellipse dropout, correlated and uncorrelated noise (App. E).
- The loss uses 2000 points uniformly sampled on the CAD surface and an L1 distance (Eq. 13, App. B).
- Hypothesis count $M$ trades time for accuracy: +11.4 AR (BOP5) from $M=104$ to $M=520$; only +0.9 AR for 4608 hypotheses (App. F).

# Applicability

- Use when: the object's CAD model exists only at test time and per-object training is unaffordable (§1); a 2D detection is available; RGB-only or RGB-D (§3). The refiner alone runs at about 50 ms per iteration on an RTX 2080 GPU and "the refiner which runs at 20Hz", so can serve for tracking after one coarse step (§4.2, §4.4).
- Don't use when: no CAD model is available (the paper cites reference-view methods as a different setting, §2); the coarse pose may be grossly wrong and only the refiner is available (§4.4); a method trained on the target objects is acceptable and maximal accuracy is needed: "The recent SurfEmb [3] performs better than our" ... "heavily relies on the knowledge of the objects for training" (§4.2).
- Compared against (all with numbers in Table 1, 2 or 4): CosyPose, SurfEmb, OSOP, Zephyr (PPF, SIFT hypotheses), DeepIM, Multi-Path, LatentFusion, PPF.

# Stated relations

Paper ids registered in `docs/papers/index.yaml`: labbe2020-cosypose (CosyPose), drost2010-ppf (PPF), hodan2018-bop (BOP), wang2019-densefusion, xiang2018-posecnn, peng2019-pvnet, besl1992-icp [25], lepetit2009-epnp [24], wang2019-nocs [9], tremblay2018-dope [42], bay2006-surf [36], hinterstoisser2012-linemod [63]. Other cited works (DeepIM, ZePHyR, OSOP, SurfEmb, MP-AAE, LatentFusion) are named in prose only; they are not registered.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| labbe2020-cosypose | "We take inspiration" from CosyPose [4] and [5], which split the problem into detection, coarse estimation and render & compare refinement (§1); "Similar to DeepIM [20] and CosyPose [4], our method consists of three components" (§3); refiner "trained similarly to [4]", same pose update and loss (§3.2, App. A, B). The stated aim is to extend this approach to objects "unseen at training time" (§1). | extended_by (CosyPose -> MegaPose), to author on the cosypose page once it exists; not feeds_into (MegaPose reuses CosyPose's pose update, loss and RGB augmentation but no CosyPose network as a component) | medium | MegaPose keeps CosyPose's pipeline, pose update and loss, and changes the refiner inputs (multi-view renders), the coarse model (classification) and the data. same method improved (`extended_by`) vs different method using CosyPose as a component (`feeds_into`) is an author call at page time; chronology 2020 <= 2022 holds. Confirm against the CosyPose note. |
| CosyPose refiner (same paper) | the RGB-only refiner "performs better than the CosyPose refiner (row 1) on average, while not having seen" the BOP objects during training (§4.2) | none | n/a | A result statement, not a relation. |
| point-pair-feature-matching / drost2010-ppf | PPF is named among components that "rely on non-learning" stages for "generating pose hypotheses" (§1); the paper uses PPF hypotheses as input to its coarse scorer: "We find the best hypothesis using the score" ... "of our coarse network" (§1, §4.2, Table 4) | none (data-flow) | n/a | PPF supplies hypotheses that MegaPose's coarse network can rank; not intellectual lineage (`feeds_into` forbidden for data-flow). |
| icp-registration | PnP and ICP are named under "pose refinement [17]" among components that inherently "cannot benefit from being trained on large amount of data" (§1) | none (MegaPose uses no ICP and is not built on it; ICP appears in Table 1 only inside SurfEmb and OSOP rows) | n/a | A motivating critique; MegaPose's refiner is a learned alternative on the refinement step. Related-concept link only (note's inference). |
| posecnn / pvnet / densefusion | Cited among learning-based methods [47], [44] that "use non-learning stages relying on PnP+Ransac ... or ... ICP"; DenseFusion is listed among "trainable refinement networks" (§2) | none | n/a | Positioning-by-citation; no head-to-head numbers in this paper. |
| OSOP / ZePHyR (no page, no registered id) | OSOP "solves for the pose using PnP or Kabsch" ... "which makes inference slower and less" ... "directly predicting refinement transforms"; ZePHyR "strongly relies on the depth modality" and MegaPose can also take RGB only (§2) | none (no page) | n/a | Named only in prose. |
| DeepIM (no page, not registered) | "significantly outperforms DeepIM [20]" ... "when tested on novel object instances" (§2; Table 2: 64.3 vs 88.6 / 97.6 AR (5 deg, 5 cm)) | none (no page) | n/a | Promotional comparison on the ModelNet protocol. |

# Connections

- Builds on: [labbe2020-cosypose] (pipeline, pose update, loss, augmentation; per the quotes above), [hodan2018-bop] (benchmark; hodan2018-bop is [62], cited for the synthetic data and datasets; the evaluation protocol is cited to [2], BOP Challenge 2020, not registered)
- Cites as prior work (non-learning stages it argues against): [drost2010-ppf], [besl1992-icp], [lepetit2009-epnp]
- Cites as known-object learned pose methods: [xiang2018-posecnn], [peng2019-pvnet], [wang2019-densefusion]
- Enables: [wen2024-foundationpose] (registered in the index; this paper does not mention it, so no relation is claimed from this paper)
- Refutes / supersedes: none stated

# Atlas update plan

## NEW: megapose
Type: model
Category: pose estimation / geometry (novel-object 6D pose, render & compare), arch_family: cnn (ResNet-34 backbone, two networks)
Primary source: this paper (labbe2022-megapose)
Criterion: a distinct learned pose estimator with its own architecture, losses, data and benchmark results, in the same family as `posecnn`, `pvnet`, `densefusion` already on disk.
- Motivation: per-object training is unaffordable when CADs arrive only at test time (§1); the three listed challenges: object-dependent anchor/coordinate information baked into weights, symmetry-aware losses, object diversity (§1).
- Architecture: coarse classifier (score per hypothesis, argmax) and refiner (4 rendered views, 9 outputs), each ResNet-34 + average pool + 1 FC (§3.1); Fig. 2. Link [ResNet](/atlas/resnet).
- Maths: Eq. 1-4 pose update, Eq. 13-17 loss with $K=3$ iterations, Eq. 18-19 depth normalisation, Eq. 20-22 test-time hypothesis generation (App. A-D).
- Training: 2M synthetic images, 32 and 48 hours on 32 V-100 GPUs for coarse and refiner (App. E).
- Assessment: Table 1 (mean AR 16.2 coarse, 54.5 RGB refined, 57.2 RGB-D refined; CosyPose 57.0, SurfEmb 65.0 and 75.2 with ICP), Table 2 (ModelNet), Table 3 (ablations), Table 4 (PPF+coarse); failure regime from §4.4. Keep the paper's own caveat that SurfEmb is higher.
- Relations (proposals only, pending confirmation): none authored until a CosyPose page exists. If one does, `extended_by` from CosyPose or `feeds_into` (see table). `compared_with` posecnn / densefusion / pvnet is not supported by this paper (no comparison numbers); do not add from this note alone.
- Prerequisites: pose-estimation.
- Implementations: official project page megapose6d.github.io is cited (Abstract); repo URL and licence not in the cache and must be verified at page time.

## UPDATE: pose-estimation
Section: Where it appears / further reading (concept page).
- One bullet: render-and-compare refinement as a learned alternative to the non-learned refinement stages (PnP, ICP) that MegaPose §1 criticises (Table 1 still shows ICP adding accuracy after a learned method: SurfEmb 65.0 -> 75.2 mean AR), with MegaPose as the novel-object instance; cite only §1-§2 statements above.

## UPDATE: point-pair-feature-matching
Section: Remarks (optional).
- A sentence that PPF hypotheses can be ranked by a learned scorer: PPF 52.7 / 34.4 (YCB-V / LM-O AR) versus PPF + MegaPose coarse 61.6 / 52.1 (Table 4, App. F). Cross-link only; no relation edge. The hypotheses are Halcon 20.05 Progress PPF outputs, the same as Zephyr's (App. F; the paper cites [22] there, apparently meaning [23]).

# Provenance

- Setting, inputs and outputs: Abstract; §1; §3 ("Our goal is to detect").
- Coarse model, score $\xi_j$, argmax: §3.1 "Coarse pose estimation". Symmetry handled implicitly: §3.1.
- Refiner inputs, four views, anchor point at image centre: §3.1 "Pose refinement model", Fig. 2(b); ablation Table 3(a) (1 view 52.0, 2 views 59.0, 4 views 61.7 BOP5 AR with normals; 4 views without normals 59.1; ModelNet ADD(0.1d) 83.3 / 90.4 / 96.1 / 83.1). BOP5 = mean AR of LM-O, T-LESS, TUD-L, IC-BIN and YCB-V; Table 3 ablates the RGB-only refiner (§4.3).
- Network: §3.1 "Network architecture" (ResNet-34, one FC; refiner outputs 9 values).
- Training data: §3.2 (2 million images, ShapeNet + GSO, BlenderProc); §1 (over 20K models).
- Refiner training perturbation: §3.2, std (0.02, 0.02, 0.05) "centimeters" as printed, 15 deg Euler std; repeated in App. D.
- Pose update Eq. 1-4: Appendix A, with Eq. 5-12 the anchor-point dependence derivation (rotation updates independent of object frame choice, Eq. 12; translation depends on anchor point, Eq. 11 and the closing formula).
- Loss: Appendix B, Eq. 13 (distance $D_O$, 2000 surface points, L1), Eq. 14 (update function $F$), Eq. 15-17 (disentangled xy, depth, rotation terms), $K=3$ iterations, no gradient through rendering and iterations.
- Depth normalisation: Appendix C, Eq. 18-19.
- Coarse hypotheses: Appendix D. Training: cube of size $2 z^0_{\mathcal O}$, 26 cameras (corners, half-sides, face centres), in-plane rotations of 90/180/270 degrees: $26 \times 4 = 104$ cameras, 1 positive and 103 negatives; positives about 30% of a mini-batch. Test: depth guess 1 m, Eq. 20-22 (anchor x, y from detection centre; depth update from the box-size ratio) (Eq. 22 as printed carries f_x, f_y factors on the ratios, dimensionally inconsistent; copy only with that caveat), $P=5$ orientations, $5 \times 104 = 520$ hypotheses.
- Training hardware and time: Appendix E: 32 h (coarse), 48 h (refiner), 32 V-100 GPUs.
- Benchmarks: §4.1 (7 BOP core datasets: LM-O, T-LESS, TUD-L, IC-BIN, ITODD, HB, YCB-V; 132 objects; ModelNet 7 classes).
- Table 1 (BOP AR; columns LM-O, T-LESS, TUD-L, IC-BIN, ITODD, HB, YCB-V, Mean), copied from the text layer of the PDF: row 11 (Ours, coarse only) 18.7, 19.7, 20.5, 15.3, 8.00, 18.6, 13.9, mean 16.2; row 12 (Ours + refiner, RGB) 53.7, 62.2, 58.4, 43.6, 30.1, 72.9, 60.4, mean 54.5; row 13 (RGB-D) 58.3, 54.3, 71.2, 37.1, 40.4, 75.7, 63.3, mean 57.2; row 1 CosyPose 57.0 mean; row 2 SurfEmb 65.0; row 3 SurfEmb + ICP 75.2; rows 9, 10 (CosyPose coarse + our refiner) 59.6 (RGB) and 66.0 (RGB-D); row 8 CosyPose coarse 42.3; rows 6, 7 Zephyr vs PPF/SIFT + our coarse + our refiner: LM-O 59.8 vs 57.0, YCB-V 51.6 vs 62.3. §4.2 text: +10.7 AR on YCB-V over Zephyr, +41.0 mean AR from refiner (RGB-D), +23.7 average (RGB-D, row 10 vs row 8; the RGB row 9 gives +17.3). Note: §4.2 says "CosyPose [4] (row 11)" for the coarse estimates while the table lists them in row 8 (paper's own inconsistency). The Table 1 caption also says "With the exception of Zephyr (row 11), all approaches are trained purely on synthetic data", though Zephyr is row 6.
- Table 2 (ModelNet mean AR over 7 classes; columns (5 deg, 5 cm), ADD (0.1d), Proj2D (5px)): DeepIM 64.3 / 83.6 / 73.3 (RGB-D marked); Multi-Path 84.8 / 90.1 / 81.6; LatentFusion 85.5 / 94.3 / 94.7 (RGB-D marked); Ours RGB 88.6 / 90.5 / 88.9; Ours RGB-D 97.6 / 98.9 / 97.5. Table 2 is refiner-only, from initial poses made by adding noise to the ground truth (§4.1), with the overlapping ShapeNet categories removed from training (§4.2). RGB-D ticks (PDF p.7): DeepIM, LatentFusion and the second Ours row; Multi-Path and the first Ours row (RGB) are unticked.
- Table 3(b) (refiner vs number of training objects; BOP5 AR / ModelNet ADD(0.1d)): GSO+ShapeNet 10+100: 47.9 / 28.7; 100+1000: 49.3 / 80.3; 250+2000: 56.9 / 82.0; 500+10000: 59.3 / 89.3; 1000+20000: 61.7 / 96.1; GSO 1000: 62.2 / 95.7; BOP 132: 62.6 / 93.4.
- Table 4 (App. F, coarse model, AR YCB-V / LM-O): PPF 52.7 / 34.4; PPF+Zephyr 59.8 / 45.8; PPF+Our coarse 61.6 / 52.1.
- Speed: §4.2 (one refiner iteration about 50 ms on RTX 2080; five iterations 5 times faster than SurfEmb's object-specific refiner at about 1 s per crop); §4.4 (coarse 2.5 s for $M=520$; refiner 20 Hz); App. F ($M$ study, 1.6 s vs 0.3 s).
- Failure modes: Appendix H (Fig. 6, Fig. 7); CAD fidelity: Appendix I (Fig. 8); robotic grasp demo: App. F (Franka Panda, RealSense D415, Mask-RCNN detections from CosyPose; qualitative only).
- Quotes in this note were checked against single-line matches in `docs/papers/.cache/labbe2022-megapose.txt` only where the txt layout keeps the phrase on one line; Appendix equations were read from the ar5iv LaTeX in `docs/papers/.cache/labbe2022-megapose.html`.
