---
title: "DROID-SLAM"
date: 2026-12-13
summary: "Deep visual SLAM for monocular, stereo and RGB-D video: a RAFT-style recurrent update operator whose state is camera poses and per-pixel inverse depth, with a differentiable dense bundle adjustment layer that turns predicted flow revisions into Gauss-Newton pose and depth updates."
tags: ["deep-learning", "optimization", "pose-estimation", "optical-flow"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
arch_family: hybrid
prerequisites: [visual-slam, bundle-adjustment, optical-flow, pose-estimation, convolutional-neural-network, pinhole-camera-model]
failureModes: []
implementations:
  - role: official
    repo: https://github.com/princeton-vl/DROID-SLAM
    commit: 2dfd39f0dcad44012ca7bbb8aa70b55edbfa9c99
    framework: pytorch
    license: BSD-3-Clause
sources:
  primary: teed2021-droid-slam
  references:
    - teed2020-raft
    - campos2021-orb-slam3
  notes: |
    §3.1 feature network (6 residual blocks, 3 downsampling layers, 1/8
    resolution), context network, correlation volume (Eq. 1) in a 4-level
    pyramid with radius-r lookup. §3.2 correspondence field (Eq. 3), ConvGRU
    update giving revision flow, confidence and damping, DBA cost (Eq. 4),
    Schur-complement solve (Eq. 5), retraction (Eq. 2). §3.3 training: 7-frame
    clips, 8-96 px adjacent-frame flow, gamma=0.9, gauge fixing. §3.4 system:
    initialization, frontend, backend, stereo, RGB-D. §4 Tables 1-4, Fig. 4
    table, timing and memory; App. A Table 5; App. B ablations; App. C
    Jacobians.
---

# Motivation

Input is an ordered video sequence from a monocular, stereo or RGB-D camera with known pinhole intrinsics $c=(f_x,f_y,c_x,c_y)$; output is, for every frame $t$, a camera pose $\mathbf G_t\in SE(3)$ and a dense inverse depth map $\mathbf d_t\in\mathbb R_+^{H\times W}$. The model keeps [RAFT](/atlas/raft)'s recurrent update operator and all-pairs correlation volume, but the iterated state is no longer a two-frame flow field: it is the set of poses and per-pixel inverse depths of many frames, updated jointly by a differentiable dense [bundle adjustment](/atlas/bundle-adjustment) (DBA) layer. Monocular output is defined only up to a similarity transform (§3.3). Dense 3D reconstruction quality is not evaluated (§4).

# Architecture

**Family & shape.** Hybrid: a learned recurrent update operator plus a classical Gauss-Newton solver inside the network. Frames are connected by a dynamic co-visibility frame graph $(\mathcal V,\mathcal E)$ (§3). A feature network (6 residual blocks, 3 downsampling layers) produces $1/8$-resolution feature maps $g_\theta(I)$ (§3.1), and a separate context network produces features fed to the update operator. For each edge $(i,j)$ the 4D correlation volume is

$$
C^{ij}_{u_1v_1u_2v_2}=\big\langle g_\theta(I_i)_{u_1v_1},\,g_\theta(I_j)_{u_2v_2}\big\rangle\tag{1}
$$

average-pooled into a 4-level pyramid and read out by a bilinear radius-$r$ lookup $L_r$ (§3.1).

**Blocks.** Current estimates define a dense correspondence field from frame $i$ into frame $j$ (Eq. 3), with $\Pi_c$ the pinhole projection $\Pi_c(X,Y,Z)=(f_xX/Z+c_x,\ f_yY/Z+c_y)$ and $\Pi_c^{-1}$ its inverse with inverse depth:

$$
\mathbf p_{ij}=\Pi_c\big(\mathbf G_{ij}\circ\Pi_c^{-1}(\mathbf p_i,\mathbf d_i)\big),\qquad \mathbf G_{ij}=\mathbf G_j\circ\mathbf G_i^{-1}
$$

$\mathbf p_{ij}$ indexes the correlation volumes. The network also receives the camera-induced flow $\mathbf p_{ij}-\mathbf p_j$ and the residual of the previous BA solution (§3.2). A $3\times3$ ConvGRU (hidden size 128, App. D Fig. 9), with a globally spatially averaged hidden-state feature as extra input, outputs a revision flow $\mathbf r_{ij}\in\mathbb R^{H\times W\times2}$, a confidence $\mathbf w_{ij}\in\mathbb R_+^{H\times W\times2}$ (corrected correspondence $\mathbf p^*_{ij}=\mathbf r_{ij}+\mathbf p_{ij}$), a pixelwise damping $\lambda$ made positive by a softplus, and an $8\times8$ mask for upsampling inverse depth. The global pooling is motivated by incorrect correspondences, for example from large moving objects, that the network must recognise and reject (§3.2).

The DBA layer does Gauss-Newton on

:::definition[Dense bundle adjustment cost]
$$
E(\mathbf G',\mathbf d')=\sum_{(i,j)\in\mathcal E}\Big\|\mathbf p^*_{ij}-\Pi_c\big(\mathbf G'_{ij}\circ\Pi_c^{-1}(\mathbf p_i,\mathbf d'_i)\big)\Big\|^2_{\Sigma_{ij}},\qquad\Sigma_{ij}=\mathrm{diag}\,\mathbf w_{ij}\tag{4}
$$
:::

Each residual contains a single depth variable, so the depth block of the Hessian is diagonal. With pose increment $\Delta\xi$ and depth increment $\Delta\mathbf d$ the normal equations (Eq. 5) are

$$
\begin{bmatrix}\mathbf B&\mathbf E\\\mathbf E^T&\mathbf C\end{bmatrix}\begin{bmatrix}\Delta\xi\\\Delta\mathbf d\end{bmatrix}=\begin{bmatrix}\mathbf v\\\mathbf w\end{bmatrix},\quad \Delta\xi=[\mathbf B-\mathbf E\mathbf C^{-1}\mathbf E^T]^{-1}(\mathbf v-\mathbf E\mathbf C^{-1}\mathbf w),\quad \Delta\mathbf d=\mathbf C^{-1}(\mathbf w-\mathbf E^T\Delta\xi)
$$

The paper does not name the blocks: by structure $\mathbf B$ is the pose-pose block, $\mathbf E$ the pose-depth block, $\mathbf C$ the diagonal depth block, and $\mathbf v,\mathbf w$ the pose and depth parts of the right-hand side $\mathbf J^T\Sigma\mathbf r$ (the negative gradient) ($\mathbf w$ here is not the confidence map $\mathbf w_{ij}$). The damping $\lambda$ is added to the depth block; the paper gives no exact damping form beyond that. $\mathbf C^{-1}=1/\mathbf C$ elementwise. Updates are applied by retraction on $SE(3)$ and vector addition (Eq. 2):

$$
\mathbf G^{(k+1)}=\mathrm{Exp}(\Delta\xi^{(k)})\circ\mathbf G^{(k)},\qquad \mathbf d^{(k+1)}=\Delta\mathbf d^{(k)}+\mathbf d^{(k)}
$$

The following sketch is an illustration of Eq. 5, not the paper's code; `C_damped` is the diagonal of the depth block with damping already applied.

```python
def schur_solve(B, E, C_damped, v, w):
    """Solve the pose/depth normal equations of Eq. 5.
    B: (6K, 6K) pose block; E: (6K, P) pose-depth block;
    C_damped: (P,) diagonal depth block; v: (6K,); w: (P,)."""
    Cinv = 1.0 / C_damped                    # C is diagonal
    S = B - (E * Cinv) @ E.T                 # B - E C^-1 E^T
    d_xi = solve(S, v - (E * Cinv) @ w)      # pose increment
    d_d = Cinv * (w - E.T @ d_xi)            # depth increment
    return d_xi, d_d
```

Jacobians (App. C) use the local parameterisation $e^{\xi_i}\mathbf G_i$, $e^{\xi_j}\mathbf G_j$ and homogeneous 4-vector points; for the depth derivative, $\partial\mathbf p'/\partial d=\partial\Pi_c(X')/\partial X'\,(t_x,t_y,t_z,1)^T$, where $(t_x,t_y,t_z)$ is the translation of $\mathbf G_j\circ\mathbf G_i^{-1}$.

**System.** Two asynchronous threads (§3.4). *Initialization:* collect 12 frames, keeping a new frame only if the flow to the previous one exceeds 16 px, connect keyframes within 3 timesteps, run 10 iterations. *Frontend:* tracking, keyframe selection and local BA; a new frame is linked to its 3 closest keyframes by mean flow, its pose is initialised by linear motion, and keyframes are removed by flow distance, else the oldest; 5 keyframes in the experiments (App. B Fig. 6). *Backend:* global BA over all keyframes; the frame graph is rebuilt from an $N\times N$ flow-distance matrix, with neighbouring edges within Chebyshev distance 2 suppressed, using RAFT's memory-efficient correlation implementation. Non-keyframe poses come from motion-only BA. *Stereo:* the frame count is doubled and the relative pose between left and right cameras is fixed in the DBA layer. *RGB-D:* a squared difference between predicted and sensor inverse depth is added to Eq. 4; depth stays a variable because sensor depth can be noisy or missing.

**Training.** Monocular synthetic TartanAir video only, 7-frame clips sampled so that adjacent-frame flow averages 8 to 96 px; pairs with under 50% overlap get infinite distance (§3.3). 250k steps, batch 4, $384\times512$, 15 unrolled iterations, 1 week on 4 RTX-3090 GPUs (§4). Loss: a pose term $\sum_i\|\mathrm{Log}_{SE3}(\mathbf T_i^{-1}\mathbf G_i)\|_2$ over ground-truth poses $\mathbf T_i$ plus a flow term, the mean $\ell_2$ distance between ground-truth-induced and predicted-induced flow on adjacent pairs; each iteration's output is supervised with exponentially increasing weight, $\gamma=0.9$. The first two ground-truth poses are fixed: the first removes the 6-dof gauge freedom, the second the scale freedom, which otherwise degrades conditioning and gradient stability (§3.3). Gradients through poses use the LieTorch tangent-space backpropagation.

**Complexity.** Training implements DBA with PyTorch autodiff; inference uses a custom CUDA kernel exploiting block-sparse structure, then sparse Cholesky on the reduced camera block (§3.4). The frontend runs on an 8 GB GPU; the backend is more memory intensive, and EuRoC, TartanAir and ETH3D (videos up to 5000 frames) need a 24 GB GPU (§4). Real time uses two RTX-3090 GPUs, tracking and local BA on one, global BA and loop closure on the other.

# Implementations

Official PyTorch release by the authors, BSD-3-Clause, pinned at the commit in the frontmatter.

# Assessment

**Novelty.**

- Replaces RAFT's iterated two-frame flow state with poses and per-pixel inverse depth over an arbitrary number of frames, so poses and depth maps are refined jointly and globally (§1).
- A differentiable DBA layer solving Eq. 4 by Gauss-Newton with a Schur complement and a learned per-pixel damping, optimising pixelwise depth rather than a learned depth basis (§3.2, §2).
- One network trained on monocular synthetic video is used for monocular, stereo and RGB-D input without retraining (§1).
- DeepV2D alternates between updating depth and updating poses instead of bundle adjustment; BA-Net has a BA layer that is substantially different (§1).

**Strengths.**

- TartanAir monocular, Table 1 (ATE): average 0.24, against 1.92 for TartanVO and 5.03 for DeepV2D; ORB-SLAM fails on MH004 and MH005. Competition score, Table 2: 0.129 monocular and 0.047 stereo, against 0.340 and 0.119 for SuperGlue+SuperPoint+COLMAP, a 62% and 60% error reduction.
- EuRoC monocular, Table 3 (ATE in metres, $320\times512$, every other frame skipped): average 0.022 with no failures; the best other zero-failure method, DSM, scores 0.126 (82% lower); the odometry-only variant averages 0.186. Over the 10 sequences where ORB-SLAM3 does not fail (it fails on V203), the means are 0.0234 against 0.0414, 43.5% lower.
- EuRoC stereo, Table 5 (App. A, ATE in metres): average 0.024 against 0.084 for ORB-SLAM3, 71% lower.
- TUM-RGBD fr1 monocular, Table 4 (ATE, unit not stated, $240\times320$, every other frame skipped): average 0.038 against 0.233 for DeepFactors, 83% lower. All methods get monocular video except DeepTAM (RGB-D) and TartanVO (ground-truth scale), per the table footnotes. No failures on TartanAir, EuRoC or TUM-RGBD.
- ETH3D-SLAM RGB-D, Fig. 4 table (AUC, higher is better): 340.42 train and 207.79 test against 280.05 and 153.47 for BAD-SLAM, first on the leaderboard; 30 of 32 test datasets tracked against 19 of 32 for the next best.

**Limitations.**

- Memory and resource needs are the paper's stated main limitation; the global backend needs 24 GB on long videos (§4).
- Not real time on fast motion: 8 fps on TartanAir. Real-time settings are 20 fps on EuRoC and 30 fps on TUM-RGBD, in the downsampled, frame-skipping configurations of Tables 3 and 4; all TUM-RGBD results fit one 1080Ti (§4).
- Per-sequence weak spots: TartanAir MH005 1.31 and MH006 0.30 (Table 1); TUM fr1 360 0.111, level with DeepTAM's 0.111 (Table 4); EuRoC stereo MH03 0.035 against 0.028 for ORB-SLAM2 and 0.024 for ORB-SLAM3 (Table 5).
- Training without the DBA layer makes the SLAM system unstable and prone to failure (App. B Fig. 7). Intrinsics are assumed known, no IMU is used, and 2 of 32 ETH3D test datasets are not tracked.

# References

1. Z. Teed, J. Deng. *DROID-SLAM: Deep Visual SLAM for Monocular, Stereo, and RGB-D Cameras.* NeurIPS 2021. [arXiv](https://arxiv.org/pdf/2108.10869)
2. Z. Teed, J. Deng. *RAFT: Recurrent All-Pairs Field Transforms for Optical Flow.* ECCV 2020. [arXiv](https://arxiv.org/pdf/2003.12039)
3. C. Campos et al. *ORB-SLAM3: An Accurate Open-Source Library for Visual, Visual-Inertial, and Multimap SLAM.* IEEE T-RO 2021. [arXiv](https://arxiv.org/pdf/2007.11898)
