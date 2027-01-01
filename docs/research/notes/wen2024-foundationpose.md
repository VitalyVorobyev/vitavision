---
paper_id: wen2024-foundationpose
title: "FoundationPose: Unified 6D Pose Estimation and Tracking of Novel Objects"
authors: ["B. Wen", "W. Yang", "J. Kautz", "S. T. Birchfield"]
year: 2024
url: https://arxiv.org/pdf/2312.08344
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, densefusion, posecnn, pvnet, icp-registration, point-pair-feature-matching, mask-rcnn, transformer, resnet, vit]
---

# Setting

Rigid 6D object pose (object-to-camera transform) from RGBD images, for objects not seen at training time ("novel" objects), with no per-object fine-tuning. Two test-time setups: **model-based** (a textured 3D CAD model is given) and **model-free** (a small set of posed reference images, about 16, is given). Two tasks: single-frame **pose estimation** and video **pose tracking**. Four task combinations in total (§4.1).

Inputs: an RGBD frame; a 2D detection/mask of the object from an off-the-shelf detector (Mask R-CNN or CNOS, §3.3); the CAD model or reference images with ground-truth poses (§4.1, Suppl. "Creating Reference Images"). Camera intrinsics are needed for projecting the object origin and cropping (§3.3; ?, intrinsics are implicit in "project the object origin to the image space"). Output: a pose $[R|t] \in SE(3)$ in the camera frame (§3.3). Pose estimation: about 1.3 s per object; tracking about 32 Hz (§4.5, "Running time").

# Core idea

A render-and-compare pipeline with three learned/optimised components trained only on synthetic data. (1) For model-free input, a per-object neural field (SDF geometry + colour, hash-encoded) is fitted in seconds from the reference images and used to render RGBD views like a CAD model would (§3.2). (2) Pose hypotheses are initialised from a uniform icosphere of viewpoints times in-plane rotations around the median-depth translation (§3.3), then each is refined by a network that compares a rendering at the hypothesis against a pose-conditioned crop of the observation and predicts a disentangled translation update $\Delta t$ and rotation update $\Delta R$ (Eqs. 8–10). (3) A hierarchical ranking network embeds each refined hypothesis, runs self-attention over all $K$ embeddings, and outputs scores $\mathbf{S} \in \mathbb{R}^K$; the highest-scoring pose is returned (§3.4), trained with a pose-conditioned triplet loss (Eqs. 11–14). Tracking reuses only the refinement network, seeded with the previous frame's pose (Suppl. "Pose Tracking"). Training data are about 1.2M synthetic images with LLM-prompted diffusion texture augmentation (§3.1, Suppl. "Synthetic Data"). During training, renderings from per-asset neural fields (pretrained on a random number of synthetic reference images) are mixed with OpenGL model-based renderings so one network covers both setups (Suppl. §5.2).

Equations (symbols as in the paper; all from §3.2–3.4 unless noted):

- Neural field: geometry $\Omega: x \mapsto s$, $x \in \mathbb{R}^3$, $s \in \mathbb{R}$ (signed distance); appearance $\Phi: (f_{\Omega(x)}, n, d) \mapsto c$ with feature $f_{\Omega(x)}$, normal $n$, view direction $d$, colour $c \in \mathbb{R}^3_+$. Surface $S = \{x \in \mathbb{R}^3 \mid \Omega(x)=0\}$ (§3.2 "Field Representation", unnumbered).
- Eq. 1: $c(r)=\int_{z(r)-\lambda}^{z(r)+0.5\lambda} w(x_i)\,\Phi(f_{\Omega(x_i)},n(x_i),d(x_i))\,dt$, with $z(r)$ the depth along ray $r$ from the depth image and $\lambda$ the truncation distance.
- Eq. 2: $w(x_i)=\frac{1}{1+e^{-\alpha\Omega(x_i)}}\cdot\frac{1}{1+e^{\alpha\Omega(x_i)}}$, a bell-shaped density peaking at the surface; $\alpha$ sets softness (§3.2).
- Eq. 3: $\mathcal{L}_c=\frac{1}{|\mathcal{R}|}\sum_{r\in\mathcal{R}}\|c(r)-\bar c(r)\|_2$.
- Eq. 4: $\mathcal{L}_e=\frac{1}{|\mathcal{X}_e|}\sum_{x\in\mathcal{X}_e}|\Omega(x)-\lambda|$ (empty-space loss; the paper's sentence introduces Eqs. 4–6 together with "eikonal regularization to the near-surface SDF").
- Eq. 5: $\mathcal{L}_s=\frac{1}{|\mathcal{X}_s|}\sum_{x\in\mathcal{X}_s}(\Omega(x)+d_x-d_D)^2$ (near-surface loss); $d_x$, $d_D$ are the distances from ray origin to the sample point and to the observed depth point.
- Eq. 6: $\mathcal{L}_{eik}=\frac{1}{|\mathcal{X}_s|}\sum_{x\in\mathcal{X}_s}(\|\nabla\Omega(x)\|_2-1)^2$.
- Eq. 7: $\mathcal{L}=w_c\mathcal{L}_c+w_e\mathcal{L}_e+w_s\mathcal{L}_s+w_{eik}\mathcal{L}_{eik}$.
- Eqs. 8–9 (refinement update): $t^+=t+\Delta t$, $R^+=\Delta R\otimes R$, with $\otimes$ "update on SO(3)". Rotation parameterised as axis-angle (a 6D representation "achieves similar results", §3.3).
- Eq. 10: $\mathcal{L}_{refine}=w_1\|\Delta t-\Delta\bar t\|_2+w_2\|\Delta R-\Delta\bar R\|_2$.
- Pose ranking: embedding $\mathcal{F}\in\mathbb{R}^{512}$ per hypothesis; stacked $\mathbf{F}=[\mathcal{F}_0,\ldots,\mathcal{F}_{K-1}]^\top\in\mathbb{R}^{K\times 512}$; scores $\mathbf{S}\in\mathbb{R}^K$ (§3.4, unnumbered).
- Eq. 11: $\mathcal{L}(i^+,i^-)=\max(\mathbf{S}(i^-)-\mathbf{S}(i^+)+\alpha,0)$, margin $\alpha$ (reused symbol; distinct from the softness $\alpha$ of Eq. 2).
- Eqs. 12–14: $\mathbb{V}^+=\{i : D(R_i,\bar R)<d\}$, $\mathbb{V}^-=\{0,\dots,K-1\}$, $\mathcal{L}_{rank}=\sum_{i^+,i^-}\mathcal{L}(i^+,i^-)$ over $i^+\in\mathbb{V}^+$, $i^-\in\mathbb{V}^-$, $i^+\neq i^-$; $D(\cdot)$ is the geodesic rotation distance, $d$ a threshold. Within a pair, $i^+$ and $i^-$ are labelled by the ADD metric against ground truth [73]; unlike a standard triplet loss the anchor is not shared, since each hypothesis has its own pose-conditioned crop (§3.4).
- Eq. 15 (Suppl. "Creating Reference Images"): $i^*=\arg\max_{i\in\mathbb{S}_t,\,i\notin\mathbb{S}_r}\big(\min_{j\in\mathbb{S}_r}D(R_i,R_j)\big)$, greedy farthest-rotation selection of reference images from the training split $\mathbb{S}_t$, starting from the image with the largest mask.
- Suppl. §5.3 contrast: homogeneous update $x'=\Delta T x=\Delta R x+\Delta t$, where the translation is applied in the rotated local frame; the disentangled form keeps both updates in the camera frame.

# Claimed contributions

The introduction's own list (§1, "Our contributions can be summarized as follows"):

- C1: "We present a unified framework for both pose estimation" and tracking of novel objects, supporting both model-based and model-free setups; an object-centric neural implicit representation for novel view synthesis "bridges the gap between the two setups" (§1, bullet 1).
- C2: "We propose a LLM-aided synthetic data generation" pipeline which scales up the variety of 3D training assets by diverse texture augmentation (§1, bullet 2; §3.1).
- C3: "Our novel design of transformer-based network architectures and" a contrastive learning formulation "leads to strong generalization when trained solely on synthetic data" (§1, bullet 3; wording from the PDF, line-wrapped in the cache text).
- C4: "Our method outperforms existing methods specialized" for each task by a large margin across multiple public datasets, and "It even achieves comparable results to instance-" level methods despite reduced assumptions (§1, bullet 4; Abstract).
- Also claimed (§1, para 5): rendering speeds significantly faster than "previous render-and-compare" methods [32, 36, 67] (quote fragment; the sentence wraps in the cache) with about 16 reference images. No timing comparison against those methods appears in the paper's tables; the only timing is FoundationPose's own (§4.5).

# Assumptions

1. Hard: an RGBD sensor. Depth enters the neural field losses (Eqs. 1, 5), rendering, refinement inputs and translation initialisation (median depth, §3.3). No RGB-only mode is presented; Fig. 1 marks the method as RGBD.
2. Hard: an external 2D detection or mask of the novel object is available; the paper names Mask R-CNN and CNOS (§3.3) and states "external 2D detection" as a limitation (Suppl. §5.4).
3. Hard (model-free): reference images with ground-truth object poses (Suppl. "Creating Reference Images"). For "applications in the wild" the paper says off-the-shelf SLAM can supply poses from video, deferring to a supplemental video (not in the cache).
4. Hard (model-based): a textured CAD model (§1, §4.1).
5. Soft: translation initialised from the 3D point at median depth inside the detected box (§3.3); refinement is trained with translation noise up to 0.02/0.02/0.05 m and rotation noise up to 20 degrees (Suppl. "Pose Hypothesis Generation"). The refiner is trained on perturbations of those magnitudes (note's inference: coarser initialisations lie outside its training distribution).
6. Soft: objects normalised into the volume $[-1,1]$ for the neural field (Suppl. "Neural Object Field").
7. Tracking assumes (note's inference) the previous-frame pose is close enough for one refinement pass (Suppl. "Pose Tracking"; 1 iteration at test time).
8. Rigid single objects only: state estimation "beyond single rigid object" is left to future work (§5).

# Failure regime

- Missed or wrong detections: the paper states that "external 2D detection" is obtained from methods such as CNOS or Mask R-CNN and that false or missing detections frequently bottleneck 6D pose estimation (Suppl. §5.4; the cache text splits the sentence across lines, so the quote is paraphrased).
- Combined difficulty: Fig. 11 shows a failure on an object that is texture-less, severely occluded and has limited edge cues, where the method "fails to estimate the correct orientation" (Suppl. Fig. 11 caption).
- Per-object weak spots in Table 1 (model-free, YCB-Video, ADD): `007_tuna_fish_can` 73.7, `025_mug` 75.8, `010_potted_meat_can` 82.3, `004_sugar_box` 87.2, versus a mean ADD of 91.5 (Table 1).
- Tracking the model-free object (Ours†, reference images, GT initial pose) is slightly below the model-based result, also GT-initialised, on YCB-Video (93.7 vs 96.0 ADD, "All Frames", Table 5).
- Correspondence-based baselines: the paper says reliance on correspondences "becomes fragile when applied to textureless objects or under severe occlusion" (§2, discussing OnePose/OnePose++/FS6D). This is a claim about others; the paper does not claim immunity for itself beyond Fig. 5 (glue object) and Fig. 11.
- Ablations show degradation without hierarchical comparison, e.g. ADD 91.52 to 89.05 (Table 6).

# Numerical sensitivity

- Rotation parameterisation: axis-angle in the main experiments; the 6D representation "achieves similar results" (§3.3). Rotation error measured by the geodesic distance on SO(3) in ranking pair selection (Eq. 12) and reference selection (Eq. 15).
- Translation/rotation disentanglement is motivated by removing dependence of $\Delta t$ on the updated orientation (Eqs. 8–9; Suppl. §5.3, Fig. 10).
- Neural field: truncation distance $\lambda$ = 1 cm over a normalised $[-1,1]$ volume; weights $w_e=1$, $w_s=1000$, $w_c=100$ (Suppl. "Neural Object Field"); $w_{eik}$ is not given. The units of $\lambda$ relative to the normalised volume are not spelled out (?).
- Depth: denoising by erosion and bilateral filtering (Warp) is applied to depth images (Suppl. §5.2).
- Network inputs are cropped and resized to 160x160 (Suppl. "Pose Hypothesis Generation"). Crop size is derived from the projected, slightly enlarged object diameter (§3.3).
- Precision (fp16/fp32) is not stated.

# Applicability

- Use when: a novel object must be posed from RGBD, with either a CAD model or about 16 posed reference images, with no time for per-object training; or when pose tracking from a pose-estimation initialisation is wanted from one system (§1, §4.4).
- Don't use when: only RGB is available (Fig. 1 labels the method RGBD); no detector/mask is available (Suppl. §5.4); the scene needs more than one rigid object's state (§5); the application needs more than the ~1.3 s per-object estimation time (§4.5; tracking is ~32 Hz).
- Compared against (results, all from the paper's tables):
  - Model-free, YCB-Video (Table 1, AUC, mean ADD-S / ADD): PREDATOR 71.0 / 24.3; LoFTR 52.5 / 26.2; FS6D-DPM 88.4 / 42.1; Ours 97.4 / 91.5. All methods use 16 reference images; FS6D-DPM is fine-tuned ("Finetune-free" row), Ours is not. All methods are given the perturbed ground-truth bounding box as 2D detection; baseline numbers are taken from [22] (§4.3).
  - Model-free, LINEMOD (Table 2, ADD-0.1d, average): OnePose 63.6 (200 ref. images); OnePose++ 76.9 (200); LatentFusion 87.1 (16); FS6D 88.9 (16); FS6D + ICP 91.5 (16); Ours 99.9 (16).
  - Model-based, BOP (Table 3, AR, columns LM-O / T-LESS / YCB-V / mean): SurfEmb + ICP (not novel-object) 75.8 / 82.8 / 80.6 / 79.7; MegaPose-RGBD 58.3 / 54.3 / 63.3 / 58.6; GCPose 65.2 / 67.9 / - / -; Ours 78.8 / 83.0 / 88.0 / 83.3. Further rows: OSOP + ICP 48.2 / - / 57.2 / -; (PPF, Sift) + Zephyr 59.8 / - / 51.6 / -; OVE6D 49.6 / 52.3 / - / -. All methods use Mask R-CNN detections (§4.3); the BOP leaderboard entry uses CNOS (Suppl. §5.1).
  - Tracking, YCBInEOAT (Table 4, model-based, GT initial pose except Ours†, "All", ADD-S / ADD): se(3)-TrackNet 95.53 / 92.66; RGF 39.90 / 29.98; Bundle-Track 92.53 / 87.34; BundleSDF 93.77 / 86.95; Wüthrich 89.18 / 78.28; Ours 96.42 / 93.09; Ours† (estimated initial pose) 96.40 / 93.22.
  - Tracking, YCB-Video (Table 5, "All Frames", ADD / ADD-S): DeepIM 82.3 / 91.9; se(3)-TrackNet 93.0 / 95.7; PoseRBPF 87.5 / 95.2; Wüthrich 78.0 / 90.2; RGF 59.2 / 74.3; ICG 86.4 / 96.5; Ours 96.0 / 97.9; Ours† (model-free) 93.7 / 97.5. No re-initialization after tracking loss except DeepIM (290) and PoseRBPF + SDF (2, PoseCNN-initialised); all others GT-initialised (Table 5, §4.4).
  - Ablations (Table 6, YCB-Video model-free 16 refs, ADD / ADD-S): proposed 91.52 / 97.40; without LLM texture augmentation 90.83 / 97.38; without transformer 90.77 / 97.33; without hierarchical comparison 89.05 / 96.67; InfoNCE instead of Eq. 14 89.39 / 97.29.
  - Reference-count study (Fig. 6): "saturates at 12 images"; with 4 images the paper says it exceeds FS6D with 16 (§4.5). Training-data study (Fig. 7): "The gain saturates around 1M" (§4.5).
  - BOP leaderboard "6D localization of unseen objects": "at the time of submission" ranked first, 0.03 ahead of the previous best on the ARCore column (Suppl. §5.1, Fig. 8).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| MegaPose (`labbe2022-megapose`, no page; paper [32]) | "which renders multiple views around" the coarse pose to find the anchor point; "we observed ren-dering a single view corresponding to the coarse pose suf-fices" (§3.3, quote wrapped across lines in the cache) | none (no page; relation to be decided from the MegaPose note) | low | Positioning of the refiner design against MegaPose. Table 3 also lists MegaPose-RGBD as a baseline (58.3 mean AR vs 83.3). MegaPose is grouped with OSOP as instant novel-object methods that need a CAD model at test time [32, 55] (§2), listed among "previous render-and-compare methods [32, 36, 67]" (§1), and its per-hypothesis similarity scoring ("as typically done [2, 32, 46]") is what the hierarchical ranker replaces (§3.4). |
| FS6D (paper [22], not registered) | FS6D "requires fine-" tuning on the target dataset (§4.3); FS6D's texture augmentation "yields artifacts such as seams" because of "random UV mapping" (§3.1) | none (target has no page) | medium | Paper's claim; FS6D is the main model-free RGBD baseline (Tables 1, 2). |
| Gen6D, OnePose, OnePose++ (papers [40], [58], [19], not registered) | Gen6D "requires fine-tuning" to avoid out-of-distribution difficulties; "reliance on cor-respondences becomes fragile when applied to textureless objects or under severe occlusion" (§2) | none (no page) | medium | Positioning only; baselines in Table 2. |
| Instant-NGP (`muller2022-instant-ngp`, page `instant-ngp`; paper [45]) | "In practice, we apply multi-resolution hash encoding [45] to x before forwarding to the network" (§3.2); 4 levels (Suppl. "Neural Object Field") | feeds_into, authored on `instant-ngp` | medium | Only the encoding is reused, in the neural object field. |
| NeRF-Pose (paper [35]) and NeRF (paper [44]) | "Differently, we" "introduce the neural object field" built on top of an SDF representation for RGB and depth rendering (§2; two fragments, the sentence wraps); "Compared to NeRF [44], the SDF representation" gives "higher" quality depth rendering and removes the density-threshold choice (§3.2) | none with `nerf` (a contrast, not a component) | medium | If a neural-field concept page is created, the SDF-vs-density point is the paper's own contrast. NeuS-style weighting is cited as [65] (NeuS) (Eq. 2 "bell-shaped probability density function [65]"); BundleSDF [71] is the source of the hybrid SDF losses (§3.2). |
| BundleSDF (paper [71], not registered) | field learning follows "the volumetric rendering over truncated near-surface regions [71]"; "we adopt the hybrid SDF model [71]"; "We do not use the uncertain free-space loss [71]" (§3.2) | none (target has no page) | high | Direct reuse of its loss design; BundleSDF is also a tracking baseline in Table 4 (BundleSDF row). |
| PoseCNN (`posecnn`) | PoseCNN [73] is cited for "direct regression [37, 73]" under instance-level methods (§2); for the ADD / ADD-S metrics and the YCB-Video dataset (§4.1, §4.2) | none (data/metric reuse, not a method positioning) | high | PoseRBPF's initial pose in Table 5 is listed as "PoseCNN". |
| DenseFusion, PVNet (`densefusion`, `pvnet`) | not cited by name; only grouped by the intro as instance-level methods "[20, 21, 31, 50, 68]" that "only work on the specific object instance determined at" training time (§1) | none (not named in the paper) | low | The cited instance-level methods [20] PVN3D, [21] FFB6D, [31] CosyPose, [50] Pix2Pose, [68] are not these pages. Do not attribute a relation to the two pages from this paper. |
| CosyPose (`labbe2020-cosypose`, no page; paper [31]) | grouped with instance-level methods that need a textured CAD model at training time (§1, "Classic meth-ods [20, 21, 31, 50, 68]") | none | low | Grouping only. |
| ICP, PPF (`icp-registration`, `point-pair-feature-matching`) | no positioning statement. ICP appears as a refinement added to baselines (SurfEmb + ICP, OSOP + ICP, FS6D + ICP) and the paper says its own result is "without fine-tuning on the target dataset or ICP refinement" (§4.3). "(PPF, Sift) + Zephyr [48]" is a Table 3 baseline row | none (no stated relation) | high | Mention only as comparison context. |
| DeepIM, se(3)-TrackNet, PoseRBPF, ICG, RGF, Wüthrich (papers [36], [67], [8], [56], [29], [72], not registered) | §4.4 (paraphrase, text wraps in the cache): DeepIM, se(3)-TrackNet and PoseRBPF need training on the same object instances, while Wüthrich et al., RGF, ICG and the paper's method can be applied to novel objects given a CAD model | none (no pages) | medium | Positioning of the tracking claim. |

No `generalized_by` / supersession claim over any Atlas page is made by the paper (Rule A not triggered). Cross-domain pairs are omitted (Rule B).

# Connections

- Builds on: [labbe2022-megapose, he2017-maskrcnn, he2016-resnet, dosovitskiy2020-vit, vaswani2017-attention, xiang2018-posecnn, muller2022-instant-ngp] (MegaPose as the render-and-compare novel-object predecessor named in §3.3; Mask R-CNN as detector §3.3; ResNet-34 ResBlock in Fig. 9; patch tokenisation after ViT [9], transformer encoder [62] in §3.3; PoseCNN for the ADD/ADD-S metric and YCB-Video dataset, §4.1–4.2; the multi-resolution hash encoding of Instant-NGP [45] in the neural object field, §3.2). Registered, contrasted in §3.2: `mildenhall2020-nerf` [44]. Not registered, named in the paper: BundleSDF [71], NeuS [65], FS6D [22], CNOS [47], Objaverse [6], TexFusion [4].
- Enables: [] (nothing in the cache cites it; no claims about later work).
- Refutes / supersedes: [] (the paper does not frame itself as superseding a specific registered paper).

# Atlas update plan

Candidate pages checked on disk: `pose-estimation` (concept), `densefusion`, `posecnn`, `pvnet` (models), `icp-registration`, `point-pair-feature-matching` (algorithms), `mask-rcnn`, `resnet`, `vit`, `transformer`. No NeRF / neural-field / SDF page existed at ingestion (`ls content/models content/concepts | grep -i -E 'nerf|neural|gauss|sdf'` returned only `convolutional-neural-network`); `nerf`, `instant-ngp` and `radiance-fields` were added on 2027-01-01.

## NEW: foundationpose
Type: model
Category: pose estimation, render-and-compare, novel-object (arch_family: hybrid; ?, confirm schema value).
Primary source: this paper (`wen2024-foundationpose`).
- Motivation / what it introduced: C1 to C4 above; the unification of model-based and model-free setups and of estimation and tracking (§1).
- Architecture: neural object field (Eqs. 1–7); hypothesis generation (Ns=42 viewpoints x Ni=12 in-plane rotations, §3.3 and Suppl.); refiner (Eqs. 8–10); hierarchical ranker (Eqs. 11–14); tracking mode.
- Training data: about 600K scenes / 1.2M images, Objaverse-LVIS (40K+ objects, 1156 categories) and GSO, LLM-prompted TexFusion texture augmentation, Isaac Sim path tracing (§3.1, Suppl.).
- Assessment: Tables 1–6, Fig. 6–7, running time; limitations from Suppl. §5.4 and Fig. 11.
- Implementations: the paper says "Code and data developed in this work will be released" (§1). Repository and licence are not in the cache; `deep-model-page` must verify them before listing any (the model-page contract requires verified implementations).
- Page criterion: a model page fits the register (deep model, single primary paper, strongly evidenced by this note). Draft only after verification and after MegaPose / CosyPose notes exist, so any `relations[]` is decided from their notes; this note proposes none.

## UPDATE: pose-estimation
Section: Where it appears (or equivalent).
- Add FoundationPose as an example of learned, RGBD, render-and-compare pose estimation for novel objects with a refine-then-rank structure (§3.3–3.4), one-line link to the new model page once it exists. No existing claim on the page needs correction.

## UPDATE: densefusion / posecnn / pvnet
Section: Remarks / See also (optional, low priority).
- The paper does not discuss these methods (only PoseCNN's ADD/ADD-S metric and YCB-Video dataset, §4.1–4.2). No edit is justified by this paper alone; if desired, a Remarks bullet may state that later novel-object methods evaluate on the same YCB-Video protocol, but that claim must come from the new model page, not from here.

## Not proposed
- A neural-field / SDF concept page: this paper uses the representation but cites NeRF [44], NeuS [65], Instant-NGP [45], IDR [74] and BundleSDF [71] as sources, of which only NeRF and Instant-NGP are registered. The neural-field part is the page `radiance-fields`; an SDF page is deferred until the other papers are ingested.
- A hand-eye-style survey or comparison page: pairwise comparison pages are prohibited by the Atlas policy.

# Provenance

- Setting, setups and four tasks: §1 paras 2–4; §4.1 (datasets LINEMOD, Occluded-LINEMOD, YCB-Video, T-LESS, YCBInEOAT).
- Contribution list: §1 (four bullets after "Our contributions can be summarized as follows").
- Neural field representation, Eqs. 1–7, marching cubes, rasterised rendering: §3.2. Constants $\lambda$ = 1 cm; $w_e=1$, $w_s=1000$, $w_c=100$; geometry MLP 2 layers, hidden 64, feature dim 16; appearance MLP 3 layers, hidden 64, sigmoid output; hash encoding 4 levels, 16 to 128 feature vectors, level feature dim 2, table size $2^{22}$; ray batch 2048; about 2k steps "often within seconds"; bound $[-1,1]$: Suppl. §5.2 "Neural Object Field".
- Hypothesis generation: §3.3. $N_s=42$, $N_i=12$ (Suppl. "Pose Hypothesis Generation"; product 504 is the note's arithmetic and is not stated by the paper; the number of hypotheses $K$ fed to the ranker at test time is not stated in the cache (implied $N_s N_i=504$ at test time, never printed) ?; $K=5$ is the training value, Suppl. "Pose Selection").
- Refiner: §3.3, Eqs. 8–10; transformer encoder embedding 512, 4 heads, feed-forward 512; perturbation noise 0.02/0.02/0.05 m and 20 degrees; crop 160x160; $w_1=w_2=1$; 50 epochs; refinement iterations 1 for training and 5 (estimation) / 1 (tracking) at test time: Suppl. "Pose Hypothesis Generation". Disentanglement rationale: Suppl. §5.3, Fig. 10.
- Ranker: §3.4, Eqs. 11–14, Fig. 4; $\mathcal{F}\in\mathbb{R}^{512}$; $\alpha=0.1$ margin, $d=10$ degrees, $K=5$, 25 epochs, end-to-end fine-tune 5 epochs: Suppl. "Pose Selection" and §5.2. InfoNCE comparison: §3.4 end and Table 6.
- Training: about a week on 4 NVIDIA V100 GPUs (Suppl. §5.2). Synthetic data: 70 to 90 objects per scene, scale 5 to 30 cm, platform 1 to 1.5 m, 0 to 5 lights, $N_c=2$ cameras at radius 0.2 to 3.0 m, 662 HDR backgrounds, 3 to 5 texture seeds per Objaverse object, about 600K scenes and 1.2M images (Suppl. "Synthetic Data"). Objaverse-LVIS: more than 40K objects in 1156 categories (§3.1).
- Reference images: 16 typical (Suppl. "Creating Reference Images", Eq. 15; §1 "~16").
- Metrics: AUC of ADD and ADD-S, ADD-0.1d, BOP AR of VSD, MSSD, MSPD (§4.2).
- Results: Table 1 (YCB-Video model-free), Table 2 (LINEMOD model-free), Table 3 (BOP model-based AR), Table 4 (YCBInEOAT tracking, "All" row), Table 5 (YCB-Video tracking, "All Frames" row), Table 6 (ablation), Fig. 6 and 7 (§4.5), Fig. 8 and Suppl. §5.1 (BOP leaderboard). All numbers copied from the HTML rendering of the tables (`wen2024-foundationpose.html`) and cross-read against the `.txt`; Table 1 and Table 2 were column-interleaved in the `.txt`.
- Running time: §4.5 "Running time": i9-10980XE + RTX 3090; about 1.3 s per object (initialisation 4 ms, refinement 0.88 s, selection 0.42 s); tracking about 32 Hz.
- Limitations: Suppl. §5.4, Fig. 11.
- Cache quality: the `.txt` is a two-column interleaved extraction (equations appear as raw LaTeX fragments, tables split across columns); the `.html` (ar5iv/LaTeXML) was used for equations and table values. Quotes above were checked as single-line fragments of the `.txt` where possible; the quotes marked "wrapped" are joined across a hyphenated line break.
