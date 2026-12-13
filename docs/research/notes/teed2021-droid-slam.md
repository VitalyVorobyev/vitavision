---
paper_id: teed2021-droid-slam
title: "DROID-SLAM: Deep Visual SLAM for Monocular, Stereo, and RGB-D Cameras"
authors: ["Z. Teed", "J. Deng"]
year: 2021
url: https://arxiv.org/pdf/2108.10869
created: 2026-12-13
relevant_atlas_pages: [raft, bundle-adjustment, optical-flow, pose-estimation, colmap, convolutional-neural-network, pinhole-camera-model, feature-matching]
---

# Setting

Visual SLAM from a monocular, stereo or RGB-D video stream: "(1) build a map of the
environment and (2) localize the agent within the environment" (§1). Input: an ordered image
sequence $\{I_t\}_{t=0}^N$ (§3); for the RGB-D case a sensor depth map is an additional
measurement (§3.4); camera intrinsics $c=(f_x,f_y,c_x,c_y)$ of a pinhole model are assumed
known (App. C, Eq. 7). Output: per-frame camera pose $G_t\in SE(3)$ and per-frame dense
inverse depth $d_t\in\mathbb{R}_+^{H\times W}$ (§3, "Representation"); a trajectory evaluated
by Absolute Trajectory Error (ATE) (§4). Monocular output is defined only up to a similarity
transform (§3.3, "Removing gauge freedom"); the stereo setting recovers the trajectory "up to
scale"? (App. A reads "In the stereo setting, it is possible to recover the trajectory of the
camera up to scale" -- as printed; a stereo baseline normally fixes metric scale; recorded as
printed, likely a typo for "with scale"?). Dense 3D reconstruction quality is explicitly not
evaluated (§4).

# Core idea

DROID-SLAM ("Differentiable Recurrent Optimization-Inspired Design", §1) is a RAFT-style
recurrent update operator whose state is camera poses and per-pixel inverse depth rather than
a 2D flow field. For every edge $(i,j)$ of a dynamic co-visibility "frame graph" $(\mathcal V,\mathcal E)$
(§3), a 4D all-pairs correlation volume $C^{ij}_{u_1v_1u_2v_2}=\langle g_\theta(I_i)_{u_1v_1},g_\theta(I_j)_{u_2v_2}\rangle$
(Eq. 1), average-pooled into a 4-level pyramid, is read out by a radius-$r$ bilinear lookup
$L_r$ (§3.1). Current poses/depths give a dense correspondence field (Eq. 3)

$$\mathbf p_{ij}=\Pi_c\big(\mathbf G_{ij}\circ\Pi_c^{-1}(\mathbf p_i,\mathbf d_i)\big),\qquad \mathbf G_{ij}=\mathbf G_j\circ\mathbf G_i^{-1}$$

which indexes the correlation volumes; the network also receives the camera-induced flow
$\mathbf p_{ij}-\mathbf p_j$ and the residual of the previous BA solution (§3.2, "Inputs"). A
$3\times3$ ConvGRU with hidden state $h$ (with a globally spatially-averaged hidden-state
feature as extra input) outputs a revision flow $\mathbf r_{ij}\in\mathbb R^{H\times W\times2}$ and
confidence $\mathbf w_{ij}\in\mathbb R_+^{H\times W\times2}$ (corrected correspondence
$\mathbf p^*_{ij}=\mathbf r_{ij}+\mathbf p_{ij}$), plus a pixelwise damping $\lambda$ (softplus) and
an $8\times8$ upsampling mask for inverse depth (§3.2). A differentiable Dense Bundle Adjustment
(DBA) layer converts the flow revisions into pose and depth updates by Gauss-Newton on

$$E(\mathbf G',\mathbf d')=\sum_{(i,j)\in\mathcal E}\big\|\mathbf p^*_{ij}-\Pi_c(\mathbf G'_{ij}\circ\Pi_c^{-1}(\mathbf p_i,\mathbf d'_i))\big\|^2_{\Sigma_{ij}},\quad\Sigma_{ij}=\mathrm{diag}\,\mathbf w_{ij}\tag{Eq. 4}$$

Because each residual contains one depth variable, the Hessian is block-diagonal in depth and
is solved by Schur complement with $\lambda$ added to the depth block (Eq. 5):

$$\begin{bmatrix}\mathbf B&\mathbf E\\\mathbf E^T&\mathbf C\end{bmatrix}\begin{bmatrix}\Delta\xi\\\Delta\mathbf d\end{bmatrix}=\begin{bmatrix}\mathbf v\\\mathbf w\end{bmatrix},\quad \Delta\xi=[\mathbf B-\mathbf E\mathbf C^{-1}\mathbf E^T]^{-1}(\mathbf v-\mathbf E\mathbf C^{-1}\mathbf w),\quad\Delta\mathbf d=\mathbf C^{-1}(\mathbf w-\mathbf E^T\Delta\xi)$$

with $\mathbf C$ diagonal, $\mathbf C^{-1}=1/\mathbf C$. The paper does not name the blocks: by structure B is the pose-pose block, E the pose-depth block, C the diagonal depth block (with $\lambda$ added), and v, w the pose and depth parts of the gradient (this w is not the confidence map $\mathbf w_{ij}$). The paper says only that $\lambda$ is added to the depth block; the exact damping form is not given. Updates are applied by retraction on SE(3) and vector
addition (Eq. 2): $\mathbf G^{(k+1)}=\mathrm{Exp}(\Delta\xi^{(k)})\circ\mathbf G^{(k)}$, $\mathbf d^{(k+1)}=\Delta\mathbf d^{(k)}+\mathbf d^{(k)}$.
The system runs as two asynchronous threads (§3.4): a frontend (tracking, keyframe selection,
local BA over a window) and a backend (global BA over all keyframes, with the frame graph
rebuilt from an $N\times N$ flow-distance matrix). Stereo and RGB-D reuse the same network
(§3.4): RGB-D adds a squared inverse-depth-difference term to Eq. 4; stereo doubles the frames
and fixes the left-right relative pose in the DBA layer.

# Claimed contributions

No numbered list; the introduction states two "key innovations" over RAFT and three advantages.

- C1: "unlike RAFT, which iteratively updates optical flow, we iteratively update camera poses
  and depth ... our updates are applied to an arbitrary number of frames, enabling joint global
  refinement of all camera poses and depth maps" (§1).
- C2: a differentiable Dense Bundle Adjustment layer computing "a Gauss-Newton update to camera
  poses and dense per-pixel depth so as to maximize their compatibility with the current
  estimate of optical flow" (§1; Eq. 4-5).
- C3 (High accuracy): TartanAir SLAM competition "reduce error by 62% over the best prior result
  on the monocular track and 60% on the stereo track"; "We rank 1st on the" ETH-3D RGB-D SLAM leaderboard, "outperforming the second place by 35% under the AUC metric"; EuRoC mono "we reduce error by 82% among methods with zero failures"; "by 43% over ORB-SLAM3 considering only the 10"; EuRoC stereo "71% over ORB-SLAM3"; TUM-RGBD "83% among
  the methods with zero failures" (§1).
- C4 (High robustness): "On TartanAir, EuRoC, and TUM-RGBD, we have zero failures."; ETH-3D: 30 of 32 RGB-D datasets tracked vs 19/32 for the next best (§1) (§1).
- C5 (Strong generalization): "Our system, trained only with monocular input, can directly use" stereo or RGB-D input "without any retraining"; "All of our results across 4 datasets and 3 modalities are achieved by a single model" (§1) (§1).

# Assumptions

1. Known pinhole intrinsics $(f_x,f_y,c_x,c_y)$; the camera model enters via $\Pi_c,\Pi_c^{-1}$
   and Jacobians (App. C). Hard. (The paper notes in §1 that other camera models are supported by
   other systems; it does not claim them for DROID-SLAM.)
2. Co-visible frames: edges $(i,j)$ mean overlapping fields of view; the frame graph must connect
   frames that share points (§3). During training, frame pairs with <50% overlap are assigned
   infinite distance (§3.3). Soft.
3. Inverse-depth parameterization with positive depth, $d_t\in\mathbb R_+^{H\times W}$ (§3). Hard.
4. Mostly static scene, implicitly: the global-context pooling is motivated by "Global context is important in SLAM because incorrect" which the network must "recognize
   and reject" (§3.2). The paper does not state a hard static-world assumption (note's inference). The paper names "large moving objects" as a source of incorrect correspondences (§3.2).
5. Gauge fixed by fixing the first two poses in the frontend (§3.4; the backend's gauge handling is not stated) and in training
   (§3.3: "Fixing the first pose removes the 6-dof gauge freedom." "Fixing the second pose resolves the scale freedom.").
6. Network must generalise from synthetic monocular training (TartanAir) to the test domain;
   the paper reports no fine-tuning (§4, ETH3D: "Without any finetuning").
7. Compute: real-time needs two GPUs (see Applicability); memory is the stated main limitation (§4).

# Failure regime

- Real-time operation not achieved on fast-motion data: "On TartanAir, due to much faster camera
  motion, we are unable to run in real-time, averaging 8fps" (§4, Timing and Memory).
- Memory: frontend runs on 8 GB; backend "is more memory intensive"; EuRoC, TartanAir and ETH-3D
  (video up to 5000 frames) "requires a GPU with 24GB memory" (§4); paper states memory and resource requirements "are currently the biggest limitation of our system" (§4).
- Training without the DBA layer: "We find that the SLAM system is unstable and prone to failure if the DBA is not used during training." (App. B, Fig. 7 right: RAFT + BA vs. DROID-SLAM).
- Without global spatial pooling in the GRU, accuracy degrades (App. B, Fig. 7 left; only
  plotted, no numbers).
- Failures in the results tables: on EuRoC monocular, ORB-SLAM3 fails (X) on V203 (Table 3);
  DROID-SLAM has no X entries in Tables 1, 3, 4, 5. On ETH3D test, 2 of 32 RGB-D datasets are not
  tracked (30/32; §4); "dark" datasets without image data are not submitted.
- Odometry-only variant is notably worse than full SLAM on EuRoC mono: avg 0.186 m vs 0.022 m
  (Table 3).
- Per-sequence weak spots in the tables (as printed): TartanAir mono MH005 1.31 and MH006 0.30
  (Table 1); TUM fr1 360 0.111 is not better than DeepTAM's 0.111 (tie; Table 4); EuRoC stereo
  MH03 0.035 is worse than ORB-SLAM2's 0.028 and ORB-SLAM3's 0.024 (Table 5).

# Numerical sensitivity

- Depth is inverse depth; the diagonal block $\mathbf C$ of the Schur system is inverted
  elementwise ($\mathbf C^{-1}=1/\mathbf C$) with a learned, per-pixel, softplus-positive damping $\lambda$
  added to it (§3.2, Eq. 5). Positivity of $\lambda$ is the stated reason for softplus.
- Gauge freedom degrades conditioning of the linear system and gradient stability during
  training, hence first two GT poses are fixed (§3.3).
- Pose update uses Lie-group retraction; training uses the LieTorch extension for "backprogation
  in the tangent space of all group elements" (§3.3, citing [50] in the paper's reference list).
- Training implements DBA in PyTorch autodiff; inference uses a custom CUDA kernel exploiting
  block-sparse structure, then "sparse Cholesky decomposition on the reduced camera block" (§3.4).
- Full 4D correlation volumes for thousands of frames would exceed video memory; the backend uses
  "the memory efficient implementation proposed in RAFT" (§3.4). Precision (fp16/fp32) is not
  stated in the paper.
- Jacobian formulas (App. C, Eqs. 8-14) use local parameterization $e^{\xi_i}G_i$, $e^{\xi_j}G_j$ and
  homogeneous 4-vector points; $\partial p'/\partial d$ equals the projection Jacobian times
  $(t_x,t_y,t_z,1)^T$ of $G_j\circ G_i^{-1}$ (Eq. 14; the middle equality in Eq. 14 is a misprint).
- Typos in the paper as printed (cross-check against the PDF): Eq. 7 prints
  $\Pi_c(X)=(f_xX/Z+c_y,\ f_yY/Z+c_y)$, first row should read $c_x$ (note's inference; same equation
  defines $c=(f_x,f_y,c_x,c_y)$). §2 says "the greater modeling capacity of indirect approaches"
  where "direct" is evidently meant (note's inference).

# Applicability

- Use when: robustness on hard monocular/stereo/RGB-D video is the priority (TartanAir, EuRoC,
  TUM-RGBD fr1, ETH3D-SLAM results above); a single model for several sensor modalities is wanted;
  GPU resources (a 24 GB GPU or two 3090s for real-time) are available.
- Don't use when: GPU memory is limited and long videos need a global backend (§4); strict
  real-time on fast camera motion is required (8 fps on TartanAir, §4). IMU fusion is not part of
  the system (the paper mentions IMU only as ORB-SLAM3's capability, §1).
- Timing (§4): real-time on 2 RTX-3090s, tracking and local BA on the first GPU, global BA and
  loop closure on the second; EuRoC ~20 fps at $320\times512$ skipping every other frame; TUM-RGBD
  ~30 fps at $240\times320$ skipping every other frame; TartanAir 8 fps, "a 16x speedup over the top 2
  submissions" (which rely on COLMAP and "run 40x slower than real-time", §4). All TUM-RGBD results
  fit one 1080Ti (§4). Table 3 (EuRoC) and Table 4 (TUM-RGBD) results were obtained in these downsampled, frame-skipping real-time settings (§4).
- Compared against (Tables 1-5, Fig. 4): ORB-SLAM / ORB-SLAM2 / ORB-SLAM3, DSO, SVO, DSM,
  VINS-Fusion, D3VO+DSO, DeepV2D, DeepFactors, TartanVO, DeepTAM, OV2SLAM, VOLDOR+COLMAP,
  SuperGlue+SuperPoint+COLMAP, BundleFusion, ElasticFusion, RFusion, DVO-SLAM, BAD-SLAM.

# Stated relations

Quotes are verbatim from the `.txt` (single lines). Types are proposals only.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| `raft` (model page; paper teed2020-raft) | "building upon RAFT [49] for optical flow but introducing two key innovations" (§1); "Key components of this stage are" "borrowed from RAFT[49]" (§3.1) | feeds_into (raft -> droid-slam) | high | Intellectual lineage: RAFT's feature/context encoders, 4D correlation pyramid, lookup, ConvGRU update and memory-efficient correlation are incorporated as named components (§3.1, §3.4). Chronology OK (2020 <= 2021). Same first author. Not `extended_by`: the target is a different problem (SLAM) |
| DeepV2D (no paper id registered) | "DeepV2D alternates between updating depth and updating camera poses, instead of bundle adjustment." (§1) | none (no page; name in prose) | -- | Closest prior deep architecture per paper; compared experimentally on TartanAir, EuRoC, TUM (Tables 1, 3, 4). |
| BA-Net (no paper id registered) | "BA-Net has a bundle adjustment layer, but their layer is substantially different: it is not" (§1) "dense" ... "we optimize over per-pixel depth directly" | none (no page) | -- | Difference stated: depth basis vs. per-pixel depth; photometric feature-space error vs. geometric error. |
| DeepFactors (no paper id registered) | "In contrast, we do not rely on a learned basis, but instead optimize pixelwise depth." (§2) | none (no page) | -- | Paper says pixelwise depth "allows our network to better generalize to new datasets". |
| `bundle-adjustment` | "A key element for accuracy has been full Bundle Adjustment (BA), which jointly optimizes the camera poses and the 3D map in a single optimization problem." (§1) | none (concept prerequisite, not an edge) | -- | DBA is BA over flow-revised correspondences with dense inverse depth (Eq. 4). Concept belongs in `prerequisites`. |
| murartal2015-orb-slam / murartal2017-orb-slam2 / campos2021-orb-slam3 | "Indirect approaches [31, 32, 5, 38] first process the image into an intermediate representation by detecting points of interest and attaching feature descriptors." (§2) | none yet (no Atlas page; same problem class, so Rule B does not apply; candidate compared_with once orb-slam2/orb-slam3 pages exist) | -- | ORB-SLAM3 is the principal baseline (§1, Tables 3, 5). Paper claims to borrow from both direct and indirect: "we minimize reprojection error similar to indirect methods" (§2). No edge proposed; at most a Remarks bullet. |
| engel2018-dso / engel2014-lsd-slam | "Direct approaches model the image formation process and define an objective function over photometric error [16, 15, 61]." (§2) | none (no Atlas page; baseline only; same problem class, Rule B not applicable) | -- | DSO is a Table 3 baseline; LSD-SLAM cited in [16]-group. Paper: "Our method does not clearly fit into either of the categories." (§2) |
| colmap | "The top two submissions use systems built on top of COLMAP [41] and run 40x slower than real-time." (§4) | none (baseline comparison, different class) | -- | Competition entries (VOLDOR+COLMAP, SuperGlue+SuperPoint+COLMAP) are the Table 2 baselines. |
| Dusmanu et al. [14] (no page / no paper id) | "Our network also draws inspiration from Dusmanu et al[14], which builds a neural network into the SfM pipeline to improve keypoint localization accuracy." (§2) | none | -- | Inspiration statement only. |

# Connections

- Builds on: [teed2020-raft]  (RAFT explicitly, §1/§3.1). Bundle adjustment is invoked as a
  concept (§1); Triggs et al. does not appear in the paper's text or reference list (grep of the `.txt`),
  so it is not a cited source of this paper.
- Also uses (named in text): LieTorch [50] (tangent-space backprop), TartanAir [55] (training
  data), all without registered ids here.
- Enables: none stated in the paper.
- Refutes / supersedes: none stated. It is reported to outperform ORB-SLAM3, DSO, DeepV2D and
  others on benchmarks (Tables 1-5); this is a benchmark claim, not a supersession claim
  (Rule A not triggered).

# Atlas update plan

## NEW: droid-slam
Type: model (deep-model-page)
Category: arch_family `hybrid` (learned recurrent update + classical Gauss-Newton BA layer; as
for `raft`). Page criterion: a deep-learning system with an official open-source implementation
(`https://github.com/princeton-vl/DROID-SLAM`, §abstract; licence and commit to be verified at
page time, not by this note), 6 benchmark tables (Tables 1-5 and the Fig. 4 table), a named architecture and distinct technical
contribution (DBA layer over per-pixel inverse depth) not covered by any existing page. Criterion met.
Prerequisites to propose: `bundle-adjustment`, `optical-flow`, `pose-estimation`,
`convolutional-neural-network`, `pinhole-camera-model`. Relations: `raft` as `feeds_into`
(raft -> droid-slam) pending user confirmation; no `learned_alternative_of` edge since no atlas
SLAM algorithm page exists yet (revisit when ORB-SLAM pages land; the paper does not call
itself a replacement for them).
- Goal: joint estimation of camera pose and dense inverse depth from video; mono/stereo/RGB-D with
  one monocular-trained model (§1, §3.4).
- Architecture: Eqs. 1-5 above; feature net 6 residual blocks + 3 downsampling to 1/8 resolution,
  separate context net (§3.1); update operator 3x3 ConvGRU (§3.2, App. D Fig. 9, hidden 128).
- Training (§3.3, §4): 7-frame clips; average flow between adjacent frames sampled in 8-96 px;
  250k steps, batch 4, resolution 384x512, 15 unrolled iterations, losses with exponentially
  increasing weight $\gamma=0.9$; $L_{pose}=\sum_i\|\mathrm{Log}_{SE3}(T_i^{-1}G_i)\|_2$; flow loss = mean l2 between
  GT-induced and predicted-induced flow on adjacent pairs; 1 week on 4 RTX-3090s.
- System (§3.4): init 12 frames (keep prev frame only if flow >16 px; edges within 3 timesteps; 10
  iterations); frontend adds 3 nearest neighbours by mean flow, linear-motion pose init,
  keyframe removal by flow distance else oldest; backend rebuilds graph, Chebyshev suppression
  radius 2; non-keyframe poses by motion-only BA.
- Assessment: headline numbers below (Provenance table); caveats: GPU memory, 8 fps on TartanAir.
- Remarks: do not use the paper's "borrows the best of both approaches" sentence verbatim (it contains a
  typo, see Numerical sensitivity); Remarks stay about the algorithm.

## UPDATE: raft
Section: Remarks / Where it is used (optional)
- One bullet: the RAFT recurrent update-operator design is reused in DROID-SLAM with state changed
  from flow to poses+inverse depth through a differentiable DBA layer (§1). Only if the drafted
  `droid-slam` page links back; do not duplicate prose.

## UPDATE: bundle-adjustment
Section: Where it appears (optional)
- Bullet: a learned, differentiable, dense (per-pixel inverse depth) BA layer solved by Gauss-Newton
  with Schur complement and pixelwise damping (Eqs. 4-5). Cite as paper id `teed2021-droid-slam`.

# Provenance

Section / equation / table / page citations (arXiv 2108.10869v2; page numbers are the printed
NeurIPS pages).

- Eq. 1 correlation volume (§3.1, p.4). Eq. 2 retraction update (§3.2, p.4). Eq. 3 correspondence
  (§3.2, p.4). Eq. 4 DBA cost (§3.2, p.5). Eq. 5 Schur-complement solve (§3.2, p.5). Eq. 6-7 warp
  and pinhole projection (App. C, p.14). Eq. 8 Jacobians of projection / inverse projection.
  Eq. 9-10 pose perturbation and adjoint. Eq. 11-12 $\partial X'/\partial\xi_j$, $\partial X'/\partial\xi_i$ generator
  matrices (the latter with $\mathrm{Adj}_{G_jG_i^{-1}}$). Eq. 13-14 chain rule and $\partial p'/\partial d$ (App. C,
  p.14). Total numbered equations: 14 (5 in main text, 9 in appendix). Unnumbered: $L_{pose}$ (§3.3),
  Chebyshev distance (§3.4), $L_r$ signature (§3.1: output $\mathbb R^{H\times W\times(r+1)^2}$ per the
  ar5iv LaTeX).
- Fig. 8 caption: feature encoder output dimension "D=128" and context encoder "D=256" (App. D,
  p.15, read from the `.txt` caption; the ar5iv and PDF figure should be rechecked).
  Note RAFT uses D=256 for the feature encoder (see `docs/research/notes/teed2020-raft.md`).
- Constants (all from §3.3, §3.4, §4 unless stated): 7-frame training clips; overlap <50%
  -> distance infinity; flow 8-96 px between adjacent frames; $\gamma=0.9$; 250k steps; batch 4;
  384x512; 15 iterations; 1 week on 4 RTX-3090; 4-level correlation pyramid (§3.1); 8x8 upsample
  mask; 1/8 resolution; init: 12 frames, 16 px, 3 timesteps, 10 iterations; 3 nearest
  neighbours; Chebyshev suppression radius 2; 5 keyframes in experiments (Fig. 6 caption);
  speed 20 fps EuRoC at 320x512, 30 fps TUM at 240x320, 8 fps TartanAir; 8 GB / 24 GB / 1080Ti
  memory (§4). About 30 constants.
- Table 1 (TartanAir mono, ATE, p.7): Ours MH000-MH007 = 0.08, 0.05, 0.04, 0.02, 0.01, 1.31, 0.30,
  0.07; avg 0.24. ORB-SLAM fails (X) on MH004, MH005; TartanVO avg 1.92; DeepV2D avg 5.03.
- Table 2 (TartanAir test, competition score, p.8): Mono/Stereo Ours 0.129/0.047; SuperGlue+
  SuperPoint+COLMAP 0.340/0.119; VOLDOR+COLMAP 0.440/0.177; OV2SLAM 0.510/0.182.
- Table 3 (EuRoC mono ATE [m], p.8): Ours avg 0.022; Ours odometry-only 0.186; DSM 0.126; DSO 0.601;
  ORB-SLAM3 fails on V203 (no average). Ours per-sequence MH01-V203: 0.013, 0.014, 0.022, 0.043,
  0.043, 0.037, 0.012, 0.020, 0.017, 0.013, 0.014.
- Table 4 (TUM-RGBD fr1, ATE, p.9): Ours 360 0.111, desk 0.018, desk2 0.042, floor 0.021, plant 0.016,
  room 0.049, rpy 0.026, teddy 0.048, xyz 0.012, avg 0.038; DeepFactors avg 0.233; DeepV2D avg
  0.375; ORB-SLAM2/3 fail on most. All methods get monocular video except DeepTAM (RGB-D) and TartanVO (ground-truth scale) (Table 4 footnotes).
- Fig. 4 table (ETH3D-SLAM RGB-D, AUC train/test, p.9): Ours 340.42 / 207.79; BAD-SLAM 280.05 / 153.47;
  ORB-SLAM2 156.10 / 104.28; DVO-SLAM 193.89 / 71.83; RFusion 17.37 / 51.94; BundleFusion 84.10 /
  33.84; ElasticFusion 89.06 / 34.02. Ours tracks 30/32 on test vs next best 19/32 (§4).
- Table 5 (EuRoC stereo ATE [m], App. A, p.13): Ours avg 0.024; ORB-SLAM3 avg 0.084; ORB-SLAM2 avg
  not given (V203 absent); SVO avg 0.159. Text: "we reduce the average ATE by 71%" vs ORB-SLAM3
  (0.024 vs 0.084 -> 71.4%, consistent).
- Percent claims checked against tables: mono EuRoC "43% over ORB-SLAM3" is a restricted-subset
  figure; recomputed from the per-sequence columns (10 sequences without V203): 0.0234 vs 0.0414 -> 43.5%, consistent; TartanAir
  "62%" and "60%": (0.340-0.129)/0.340=62.1%, (0.119-0.047)/0.119=60.5%, consistent with Table 2.
- Ablations: App. B, Fig. 6 (mono/stereo x local/full BA; keyframe count), Fig. 7 (global pooling;
  DBA-in-training vs RAFT+BA). Qualitative curves only.
- Related-work positioning: §1 paragraphs 4-6, §2.
- Cache note: `.html` (ar5iv) used for equations; `.txt` used for quotes. Table 1 header row in the
  `.txt` is mangled in places; tables above were read from the `.txt` rows (not re-rendered from PDF
  images, so rechecking against the PDF pages is advised for Tables 3-5 before drafting).
