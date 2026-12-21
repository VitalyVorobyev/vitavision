---
title: "FoundationPose"
date: 2026-12-13
summary: "Unified RGB-D 6D pose estimation and tracking for novel objects from either a CAD model or about 16 posed reference images: a neural object field renders the object when no CAD model exists, a transformer refiner updates each of 504 initial hypotheses, and a hierarchical ranker trained with a pose-conditioned triplet loss picks the output; trained on synthetic data only."
tags: ["deep-learning", "pose-estimation"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
prerequisites: [object-pose-estimation, pose-estimation]
failureModes: []
sources:
  primary: wen2024-foundationpose
  references:
    - xiang2018-posecnn
    - labbe2022-megapose
  notes: |
    Setups and tasks: §1, §4.1. Neural object field: §3.2, Eqs. 1-7; constants in Suppl. "Neural Object Field". Hypotheses: §3.3 and Suppl. "Pose Hypothesis Generation". Refiner: §3.3, Eqs. 8-10, Suppl. §5.3. Ranker: §3.4, Eqs. 11-14, Suppl. "Pose Selection".
    Training data: §3.1, Suppl. "Synthetic Data", Suppl. §5.2. Results: Tables 1-6, §4.3-4.5. Runtime: §4.5. Limitations: Suppl. §5.4, Fig. 11.
    Cache is the arXiv preprint (2312.08344) with supplementary material; the page follows it, not the CVPR 2024 camera-ready.
implementations:
  - role: official
    repo: https://github.com/NVlabs/FoundationPose
    commit: a1b694b83e633c2cb6115b9063d940a687759392
    framework: pytorch
    license: "NVIDIA Source Code License (non-commercial: research or evaluation only)"
draft: false
---

# Motivation

Takes an RGB-D frame, a 2D detection (bounding box) of the object, and either a textured CAD model (model-based setup) or about 16 reference images with ground-truth object poses (model-free setup), and outputs the rigid pose $[R|t] \in SE(3)$ of the object in the camera frame. The object is novel: it was not seen in training and no per-object fine-tuning is done. The same system performs single-frame pose estimation and video pose tracking, giving four task combinations (§1, §4.1). The distinguishing property is unification: a neural object field renders RGB-D views of a reference-image object as a CAD model would, so one refinement network and one ranking network serve both setups, and the refiner alone serves tracking (§1, §3.2). The page follows the arXiv preprint.

# Architecture

**Family & shape.** Render-and-compare pipeline with three components (§3); the two networks are trained on synthetic data only, while the neural field is optimised per object at test time. (1) For model-free input, a per-object neural field fitted in seconds from the reference images. (2) Hypothesis generation followed by a transformer-based refinement network. (3) A hierarchical pose-ranking network that scores all refined hypotheses jointly and returns the highest-scoring pose (§3.4). Network inputs are crops resized to $160 \times 160$ (Suppl. "Pose Hypothesis Generation"). Detections come from an off-the-shelf detector, Mask R-CNN or CNOS (§3.3; see [Mask R-CNN](/atlas/mask-rcnn)). The paper does not list camera intrinsics as an input, but projecting the object origin and cropping require them (an inference; the paper does not state it).

**Blocks.**

*Neural object field (§3.2).* Geometry is a signed-distance function $\Omega: x \mapsto s$ with $x \in \mathbb{R}^3$, $s \in \mathbb{R}$; appearance is $\Phi: (f_{\Omega(x)}, n, d) \mapsto c$ with geometry feature $f_{\Omega(x)}$, normal $n$, view direction $d$ and colour $c \in \mathbb{R}^3_+$. The surface is $S = \{x \mid \Omega(x) = 0\}$. Volume rendering is restricted to a truncated region near the surface, using the depth $z(r)$ along ray $r$ (Eq. 1), with a bell-shaped weight peaking at the surface (Eq. 2; $\alpha$ sets the softness, weighting cited to NeuS):

$$c(r) = \int_{z(r)-\lambda}^{z(r)+0.5\lambda} w(x_i)\, \Phi\big(f_{\Omega(x_i)}, n(x_i), d(x_i)\big)\, dt, \qquad w(x_i) = \frac{1}{1+e^{-\alpha\Omega(x_i)}} \cdot \frac{1}{1+e^{\alpha\Omega(x_i)}}$$

The losses are the colour loss, an empty-space loss, a near-surface loss and an eikonal term (Eqs. 3-7):

$$\mathcal{L}_c = \frac{1}{|\mathcal{R}|}\sum_{r\in\mathcal{R}} \|c(r)-\bar c(r)\|_2, \qquad \mathcal{L}_e = \frac{1}{|\mathcal{X}_e|}\sum_{x\in\mathcal{X}_e} |\Omega(x)-\lambda|$$

$$\mathcal{L}_s = \frac{1}{|\mathcal{X}_s|}\sum_{x\in\mathcal{X}_s} \big(\Omega(x)+d_x-d_D\big)^2, \qquad \mathcal{L}_{eik} = \frac{1}{|\mathcal{X}_s|}\sum_{x\in\mathcal{X}_s} \big(\|\nabla\Omega(x)\|_2 - 1\big)^2$$

$$\mathcal{L} = w_c\mathcal{L}_c + w_e\mathcal{L}_e + w_s\mathcal{L}_s + w_{eik}\mathcal{L}_{eik}$$

Here $\bar c(r)$ is the observed colour, $\lambda$ the truncation distance, and $d_x$, $d_D$ the distances from the ray origin to the sample point and to the observed depth point. The field follows the hybrid SDF model and truncated near-surface volume rendering of BundleSDF, without its free-space loss (§3.2). The geometry network is a 2-layer MLP with hidden size 64 and feature dimension 16; the appearance network is a 3-layer MLP with hidden size 64 and a sigmoid output; both sit on a multi-resolution hash encoding (4 levels, 16 to 128 feature vectors, feature dimension 2 per level, table size $2^{22}$). Objects are normalised into $[-1, 1]$, rays are batched in 2048, and fitting takes about 2k steps, often within seconds. Meshes are extracted with marching cubes and rendered by rasterisation (Suppl. "Neural Object Field", §3.2). The paper prints $\lambda$ as "1 cm" and separately normalises the object into $[-1, 1]$ without relating the two scales, and it gives weights $w_e = 1$, $w_s = 1000$, $w_c = 100$ but no value for $w_{eik}$.

*Pose hypothesis generation (§3.3).* Translation is initialised at the 3D point at the median depth inside the detected box. Rotations come from $N_s = 42$ viewpoints sampled on an icosphere around the object, each combined with $N_i = 12$ in-plane rotations, giving $42 \times 12 = 504$ initial poses (the product is arithmetic, not printed by the paper; Suppl. "Pose Hypothesis Generation").

*Refinement network (§3.3).* Each hypothesis is rendered, and the rendering is compared with a crop of the observation that is conditioned on the hypothesis pose. The network encodes the RGBD rendering and the RGBD crop with one shared CNN encoder, concatenates the two feature maps, passes them through residual blocks (from ResNet-34) and tokenises them into patches with position embedding; Δt and ΔR are each predicted by a separate transformer encoder (embedding 512, 4 heads, feed-forward 512) and a linear projection (§3.3, Fig. 2, Suppl. Fig. 9; see [ResNet](/atlas/resnet), [Vision Transformer](/atlas/vit), [Transformer](/atlas/transformer)), predicts a translation update $\Delta t$ and a rotation update $\Delta R$ that are applied separately in the camera frame (disentangled update, Eqs. 8-9), with rotation as axis-angle:

$$t^+ = t + \Delta t, \qquad R^+ = \Delta R \otimes R, \qquad \mathcal{L}_{refine} = w_1\|\Delta t - \Delta\bar t\|_2 + w_2\|\Delta R - \Delta\bar R\|_2$$

where $\otimes$ is the update on $SO(3)$ and $w_1 = w_2 = 1$ (Eq. 10). The disentangled form removes the dependence of $\Delta t$ on the updated orientation, in contrast to a homogeneous update $x' = \Delta T x = \Delta R x + \Delta t$ whose translation acts in the rotated local frame (Suppl. §5.3). A single rendered view at the current pose suffices; the paper contrasts this with MegaPose, which renders multiple views around the coarse pose to find the anchor point (§3.3). Test-time refinement uses 5 iterations for estimation and 1 for tracking.

*Pose selection network (§3.4).* Each refined hypothesis is embedded as $\mathcal{F} \in \mathbb{R}^{512}$ by comparing its rendering with the pose-conditioned crop. The embeddings are stacked into $\mathbf{F} \in \mathbb{R}^{K\times 512}$ and passed through self-attention, giving scores $\mathbf{S} \in \mathbb{R}^K$. This is the two-level comparison: first each hypothesis against its observation, then hypotheses against one another. It replaces the per-hypothesis similarity scoring used by prior render-and-compare methods such as MegaPose. The ranker is trained with a pose-conditioned triplet loss with margin $\alpha$ (a symbol reused from Eq. 2; Eqs. 11-14):

$$\mathcal{L}(i^+, i^-) = \max\big(\mathbf{S}(i^-) - \mathbf{S}(i^+) + \alpha,\, 0\big), \qquad \mathcal{L}_{rank} = \sum_{i^+\in\mathbb{V}^+,\; i^-\in\mathbb{V}^-,\; i^+\neq i^-} \mathcal{L}(i^+, i^-)$$

with $\mathbb{V}^+ = \{i : D(R_i, \bar R) < d\}$, $\mathbb{V}^- = \{0, \dots, K-1\}$, and $D(\cdot)$ the geodesic rotation distance. Within a pair, $i^+$ and $i^-$ are labelled by the ADD metric against ground truth; $\mathbb{V}^+$ only filters the pairs to those whose positive lies within rotation distance $d$ of ground truth. Unlike a standard triplet loss the anchor is not shared, because each hypothesis has its own pose-conditioned crop (§3.4). Because self-attention is length-agnostic, the paper says it generalises to varying $K$ (§3.4).

*Tracking.* Only the refinement network is used, seeded with the previous frame's pose and run for 1 iteration (Suppl. "Pose Tracking").

**Training.** Data are about 600K scenes and 1.2M synthetic images, rendered with Isaac Sim path tracing from Objaverse-LVIS (more than 40K objects in 1156 categories) and Google Scanned Objects (§3.1, Suppl. "Synthetic Data"). Texture diversity is increased by LLM-aided prompting of a diffusion-based texture-augmentation method (TexFusion), which the paper contrasts with random-UV texture augmentation that "yields artifacts such as seams". During training, renderings from per-asset neural fields (pretrained on a random number of synthetic reference images) are mixed with OpenGL model-based renderings, so one network covers both setups (Suppl. §5.2). The refiner is trained with translation noise up to 0.02 / 0.02 / 0.05 m and rotation noise up to 20 degrees for 50 epochs. The ranker uses $\alpha = 0.1$, $d = 10$ degrees and $K = 5$ hypotheses per sample for 25 epochs, then end-to-end fine-tuning for 5 epochs; the paper does not print the number of hypotheses ranked at test time (implied $N_s N_i = 504$, never stated). Training took about a week on 4 NVIDIA V100 GPUs (Suppl. §5.2).

**Complexity.** Pose estimation takes about 1.3 s per object (initialisation 4 ms, refinement 0.88 s, selection 0.42 s); tracking runs at about 32 Hz, on an i9-10980XE CPU and an RTX 3090 GPU (§4.5, "Running time"). Parameter count, FLOPs and numeric precision are not reported.

Results (ADD and ADD-S as in [PoseCNN](/atlas/posecnn)). Model-free, YCB-Video (Table 1, AUC of ADD-S / ADD, 16 reference images for every method, all methods given the perturbed ground-truth bounding box as 2D detection, baseline numbers taken from FS6D): PREDATOR 71.0 / 24.3, LoFTR 52.5 / 26.2, FS6D-DPM 88.4 / 42.1 (fine-tuned), FoundationPose 97.4 / 91.5 (not fine-tuned). In these model-free benchmarks the reference images come from the dataset's training split and are picked greedily for viewpoint coverage: each next view maximises its minimum geodesic rotation distance to the views already chosen (Suppl. Eq. 15, following FS6D). Model-free, LINEMOD (Table 2, ADD-0.1d average): OnePose 63.6 (200 reference images), OnePose++ 76.9 (200), LatentFusion 87.1 (16), FS6D 88.9 (16), FS6D + ICP 91.5 (16), FoundationPose 99.9 (16). Model-based, BOP (Table 3, average recall on LM-O / T-LESS / YCB-V / mean; all methods use Mask R-CNN detections): SurfEmb + ICP 75.8 / 82.8 / 80.6 / 79.7 (not a novel-object method), MegaPose-RGBD 58.3 / 54.3 / 63.3 / 58.6, FoundationPose 78.8 / 83.0 / 88.0 / 83.3. Tracking, YCBInEOAT (Table 4, model-based, ground-truth initial pose except for FoundationPose$^\dagger$, "All", ADD-S / ADD): se(3)-TrackNet 95.53 / 92.66, BundleSDF 93.77 / 86.95, FoundationPose 96.42 / 93.09, FoundationPose$^\dagger$ (estimated initial pose) 96.40 / 93.22. Tracking, YCB-Video (Table 5, "All Frames", ADD / ADD-S): DeepIM 82.3 / 91.9, se(3)-TrackNet 93.0 / 95.7, ICG 86.4 / 96.5, FoundationPose 96.0 / 97.9, FoundationPose$^\dagger$ (model-free, reference images, ground-truth initial pose) 93.7 / 97.5. No re-initialisation after tracking loss is applied except for DeepIM (290 times) and PoseRBPF + SDF (2 times, PoseCNN-initialised); all other entries are initialised from ground truth.

# Implementations

The authors' PyTorch repository is the only implementation listed; its licence file is a non-commercial NVIDIA licence.

# Assessment

**Novelty.**

- One framework for model-based and model-free setups and for estimation and tracking, bridged by an object-centric neural implicit representation (§1).
- LLM-aided synthetic data generation that scales the variety of training assets through diverse texture augmentation (§1, §3.1).
- A transformer-based refiner and a ranker with a pose-conditioned triplet loss, which together generalise from synthetic data alone (§1, §3.3-3.4).
- A single rendered view per hypothesis in the refiner, against MegaPose's multiple views, and joint hierarchical ranking in place of per-hypothesis similarity scoring (§3.3-3.4). The paper also claims rendering that is significantly faster than previous render-and-compare methods with about 16 reference images; no timing comparison against those methods appears in its tables (§1).

**Strengths.**

- Table 1: 91.5 ADD AUC on YCB-Video, model-free, against 42.1 for the fine-tuned FS6D-DPM; Table 2: 99.9 on LINEMOD against 91.5 for FS6D + ICP, with no fine-tuning on the target dataset and no ICP (§4.3).
- BOP model-based mean recall 83.3 against 58.6 for MegaPose-RGBD (Table 3); the paper reports first place on the BOP leaderboard for unseen-object 6D localisation at submission, 0.03 ahead of the previous best on the ARCore column (Suppl. §5.1; the leaderboard entry uses CNOS detections).
- Ablations on YCB-Video, model-free (Table 6, ADD / ADD-S): full 91.52 / 97.40; without LLM texture augmentation 90.83 / 97.38; without the transformer 90.77 / 97.33; without hierarchical comparison 89.05 / 96.67; InfoNCE in place of the triplet loss 89.39 / 97.29.
- The gain saturates at about 12 reference images, and with 4 images the paper reports a result above FS6D with 16 (Fig. 6, §4.5); training-data gain saturates around 1M images (Fig. 7).

**Limitations.**

- Requires an RGB-D sensor; no RGB-only mode is presented. Requires an external 2D detection, and false or missing detections frequently bottleneck the method (Suppl. §5.4).
- Model-free mode requires reference images with ground-truth object poses; the paper defers the in-the-wild case (SLAM-supplied poses) to a supplementary video.
- Handles a single rigid object; state estimation beyond a single rigid object is left to future work (§5).
- Weaker objects in Table 1 (ADD): `007_tuna_fish_can` 73.7, `025_mug` 75.8, `010_potted_meat_can` 82.3, `004_sugar_box` 87.2, against a mean of 91.5. A failure case on a texture-less, severely occluded object with limited edge cues gets the orientation wrong (Fig. 11).
- Tracking the model-free object (GT initial pose) is slightly below the model-based result, also GT-initialised: 93.7 against 96.0 ADD (Table 5).
- Pose estimation takes about 1.3 s per object (§4.5).
- The repository is released under a non-commercial NVIDIA licence (research or evaluation only), and the repository's README states that the released weights are the version trained without diffusion-augmented data because of legal restrictions on Stable Diffusion (trained on LAION), with slight performance degradation expected. No weights licence was verified, so no weights entry is listed.
- For the choice between this model and MegaPose, see [When to choose MegaPose over FoundationPose](/atlas/megapose#when-to-choose-megapose-over-foundationpose).

# References

1. B. Wen, W. Yang, J. Kautz, S. T. Birchfield. *FoundationPose: Unified 6D Pose Estimation and Tracking of Novel Objects.* CVPR, 2024. [arXiv:2312.08344](https://arxiv.org/pdf/2312.08344)
2. Y. Xiang, T. Schmidt, V. Narayanan, D. Fox. *PoseCNN: A Convolutional Neural Network for 6D Object Pose Estimation in Cluttered Scenes.* RSS, 2018. (ADD / ADD-S metrics, YCB-Video)
3. Y. Labbé, L. Manuelli, A. Mousavian, S. Tyree, S. T. Birchfield, J. Tremblay, J. Carpentier, M. Aubry, D. Fox, J. Šivic. *MegaPose: 6D Pose Estimation of Novel Objects via Render & Compare.* CoRL, 2022. (contrast in §3.3-3.4)
