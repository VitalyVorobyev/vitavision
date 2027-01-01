---
title: "Feature Matching"
date: 2026-05-16
summary: "Establishing keypoint correspondences between two images by comparing descriptors and resolving them into a consistent partial assignment — from the ratio test to learned optimal-transport matchers."
tags: ["local-descriptors"]
author: "Vitaly Vorobyev"
domain: features
difficulty: intermediate
prerequisites:
  - feature-descriptors
  - attention-mechanism
sources:
  primary: lowe2004-sift
  references:
    - sarlin2020-superglue
    - lindenberger2023-lightglue
    - sun2021-loftr
    - detone2018-superpoint
    - mikolajczyk2005-descriptors
    - edstedt2024-roma
---

# Definition

Feature matching establishes correspondences between keypoints or image regions across two images by comparing their local descriptors and resolving those comparisons into a consistent partial assignment. Given two images $A$ and $B$, let $\mathcal{F}^A = \{(p_i, d_i)\}_{i=1}^{M}$ and $\mathcal{F}^B = \{(p_j, d_j)\}_{j=1}^{N}$ be the sets of detected keypoints with positions $p$ and descriptor vectors $d$. The output is a correspondence set together with unmatched designations for points that have no reliable counterpart.

:::definition[Nearest-neighbour feature matching]
Given descriptor sets $\{d_i\}_{i=1}^{M}$ and $\{d_j\}_{j=1}^{N}$, the nearest-neighbour correspondence for keypoint $i \in A$ is

$$\hat{j}(i) = \underset{j \in \mathcal{B}}{\arg\min}\; \|d_i - d_j\|,$$

where $\|\cdot\|$ is an appropriate distance metric. The correspondence $(i, \hat{j}(i))$ is accepted into the match set $\mathcal{M}$ only when it satisfies an additional filtering criterion; otherwise keypoint $i$ is left unmatched. Input: two finite descriptor sets and a distance metric. Output: a partial map $\mathcal{M} \subseteq \mathcal{A} \times \mathcal{B}$; it is injective (and $|\mathcal{M}| \leq \min(M, N)$) only when the filter enforces one-to-one matching, e.g. the mutual check or an assignment-based matcher.
:::

Matching by a distance threshold alone accepts every pair closer than $t$, so a descriptor can have several matches and the result is not an assignment. Mikolajczyk and Schmid use it in their main descriptor comparison, arguing that nearest-neighbour techniques are difficult to apply when searching a large database.

The partial-assignment constraint — each keypoint matched to at most one counterpart — distinguishes feature matching from dense correspondence, where every pixel participates. Three paradigms govern how the assignment is formed: hand-crafted filtering of nearest-neighbour distances; learned optimal-transport over context-enriched descriptors; and detector-free matching on dense feature maps, in which keypoint positions are not fixed beforehand.

# Mathematical Description

## Nearest-neighbour matching and the ratio test

The simplest filter is a threshold on the nearest-neighbour distance. The ratio test rejects ambiguous matches instead. For each keypoint $i \in A$, the two nearest neighbours in $B$ are retrieved — the closest $d_{j_1}$ and the second closest $d_{j_2}$ — and the match is accepted if

$$\frac{\|d_i - d_{j_1}\|}{\|d_i - d_{j_2}\|} < \rho,$$

with $\rho = 0.8$ on 128-dimensional $L_2$-normalised SIFT descriptors. At this threshold, in Lowe's object-recognition experiment (40,000-keypoint database), roughly 90% of false matches are eliminated with less than 5% loss of correct matches. The ratio test exploits the geometry of descriptor space: a distinctive match has a uniquely close neighbour and a well-separated runner-up; an ambiguous match has two similarly close candidates and a ratio near 1. An alternative, parameter-free filter is mutual (cross-check) consistency: $(i, j)$ is retained only when each is the other's nearest neighbour.

## Matching strategies

The descriptor evaluation of Mikolajczyk and Schmid defines three strategies. Each compares a descriptor $D_A$ of the reference image with the descriptors of the other image and has one threshold $t$, which is swept to trace a curve.

- **Threshold.** $D_A$ and $D_B$ are matched if $\|D_A - D_B\| < t$. A descriptor can have several matches.
- **Nearest neighbour.** $D_A$ is matched to its nearest neighbour $D_B$ if $\|D_A - D_B\| < t$. A descriptor has at most one match.
- **Nearest-neighbour distance ratio.** With $D_B$ the nearest and $D_C$ the second nearest neighbour of $D_A$, the pair $(D_A, D_B)$ is matched if $\|D_A - D_B\| / \|D_A - D_C\| < t$.

A match is correct when its two regions have an [overlap error](/atlas/feature-descriptors#evaluating-descriptors) below 0.5 under the ground-truth homography. Recall is the number of correct matches divided by the number of correspondences, and 1-precision is the number of false matches divided by the number of all matches. Raising $t$ only adds matches, so recall never falls, while precision generally drops.

On one structured viewpoint pair with Hessian-Affine regions, nearest-neighbour matching gave higher precision than a distance threshold, and the distance ratio improved it further; the ranking of the descriptors stayed similar. The authors explain that the nearest neighbour is mostly correct, while the distance between similar descriptors varies strongly with the image transformation, and that the ratio also penalises descriptors with many similar matches. A nearest-neighbour strategy returns at most one match per descriptor, so any further correct partner that a threshold would accept is lost. Recall is also counted against different totals, 3708 correspondences for threshold matching and 926 for the other two strategies on that pair, so the recall values of the two groups are not comparable.

## Assignment as an optimal-transport problem

Nearest-neighbour matching treats each keypoint independently, ignoring the global structure of the assignment. SuperGlue reframes matching as a partial optimal-transport problem on an $(M+1) \times (N+1)$ cost matrix, whose extra row and column form a "dustbin" absorbing unmatched keypoints. Each descriptor is first enriched by an attentional graph neural network with $L = 9$ alternating self-attention (intra-image) and cross-attention (inter-image) layers, each applying a residual update

$$x_i^{(\ell+1)} = x_i^{(\ell)} + \mathrm{MLP}\!\left(x_i^{(\ell)} \,\|\, \textstyle\sum_{j} \alpha_{ij} v_j\right), \quad \alpha_{ij} = \mathrm{Softmax}_j(q_i^\top k_j),$$

with per-layer query/key/value projections. Pairwise scores $S_{ij} = \langle f_i^A, f_j^B \rangle$ are formed from the final matching descriptors, and the augmented score matrix is passed to the Sinkhorn algorithm for $T = 100$ iterations, yielding a soft partial assignment $P \in [0,1]^{M \times N}$; a confidence threshold $\tau = 0.2$ converts it to discrete correspondences.

LightGlue keeps the graph-attention framework but replaces the Sinkhorn solver with a dual-softmax gated by a per-point matchability score $\sigma_i = \mathrm{Sigmoid}(\mathrm{Linear}(x_i))$:

$$P_{ij} = \sigma_i^A \cdot \sigma_j^B \cdot \mathrm{Softmax}_{k \in A}(S_{kj})_i \cdot \mathrm{Softmax}_{k \in B}(S_{ik})_j.$$

A per-point confidence head drives an early-exit mechanism: when enough points are confident, computation halts before all 9 layers run. On MegaDepth the average stopping layer is 5.7 of 9; together with pruning of confidently unmatchable points, adaptive depth and width cut run time by about a third.

## Detector-free and dense matching

LoFTR discards the detect-then-match pipeline. A shared CNN backbone extracts coarse feature maps at $1/8$ resolution and fine maps at $1/2$ resolution; interleaved self- and cross-attention layers — using a linear-attention approximation to reduce cost from $O(N^2)$ to $O(N)$ — transform the coarse maps into context-dependent representations. The pairwise score is

$$\mathcal{S}(i, j) = \tfrac{1}{\tau} \langle \tilde{F}^A_{\mathrm{tr}}(i),\, \tilde{F}^B_{\mathrm{tr}}(j) \rangle,$$

with temperature $\tau$. Coarse matches are selected by a confidence threshold plus mutual-nearest-neighbour criterion, then each is refined by a correlation-based module that crops a local window from the fine maps to produce a sub-pixel correspondence. Because no detector fires, matches emerge even in low-texture regions where keypoint repeatability collapses.

RoMa's authors separate such detector-free methods, which match on a coarse grid, keep mutual nearest neighbours and refine those, from dense methods, which estimate a warp for every pixel and a score for whether the pixel has a match. [RoMa](/atlas/roma) is of the dense kind, so it belongs to dense correspondence in the sense of the definition above. Its coarse features come from a frozen [DINOv2](/atlas/dinov2), its fine features from a separate ConvNet, VGG19. A Transformer decoder predicts the coarse match by classification over anchors $m_k$ that tile image $B$:

$$
p_{\text{coarse}}(x^B \mid x^A) = \sum_{k=1}^{K} \pi_k(x^A)\, \mathcal{B}_{m_k}(x^B), \qquad K = 64 \times 64,
$$

where $\mathcal{B}_{m_k}$ is the uniform distribution on the bin of anchor $m_k$. One pixel can therefore keep several candidate positions, as occur near motion boundaries. The distribution is then decoded to a single warp, which convolutional refiners improve by regression with a robust loss. The output is the warp together with a certainty for every pixel. A robust pose solver needs a sparse set, so matches are sampled from the warp, with weights that even out their density.

# Numerical Concerns

**Ratio-threshold selection.** The value $\rho = 0.8$ was measured for SIFT descriptors and should be re-tuned for other descriptors. Tightening $\rho$ generally raises precision at the cost of recall; it must be re-swept when the descriptor changes.

**Distance metric choice.** Lowe matches SIFT descriptors by Euclidean distance; the distance metric must be appropriate to the descriptor type.

**Descriptor ambiguity in repetitive texture.** Periodic textures generate descriptors that are mutually similar across repetition periods; when several competitors are equidistant the ratio approaches 1 and the ratio test rejects most candidates, so few matches survive. Attention-based matchers partially mitigate this by propagating global scene context, but precision still degrades under severe repetition.

**Cost-matrix conditioning.** The Sinkhorn algorithm operates on the exponential of the score matrix, which grows rapidly with score magnitude; SuperGlue's released code runs the iterations in log space for numerical stability (an implementation choice the paper does not state). SuperGlue's matching descriptors are deliberately not $L_2$-normalised — their magnitude encodes confidence — so scores are unbounded.

**Unmatched handling.** SuperGlue's dustbin is a single learned scalar filling the augmented row and column; LightGlue notes that the dustbin entangles the similarity scores of all points and yields suboptimal training dynamics. LightGlue's explicit matchability score decouples unmatchability from similarity, which is easier to predict and gives cleaner gradients.

**Coarse-to-fine alignment.** LoFTR cannot recover a coarse match whose predicted position error exceeds its fine refinement window; such errors in the coarse stage are fatal. RoMa instead refines the warp over five strides, and its authors treat a coarse error below 32 px as typically correctable. In classical pipelines, correspondence accuracy is the detector's keypoint accuracy; SIFT, for example, interpolates each keypoint's location and scale to sub-sample accuracy by fitting a 3D quadratic to the difference-of-Gaussian function.

# Where it appears

Feature matching is the shared middle-end linking keypoint/descriptor front-ends to geometric estimation back-ends such as RANSAC and pose solvers.

- [sift](/atlas/sift) — the reference implementation of nearest-neighbour matching with the ratio test; Lowe's $\rho = 0.8$ on 128-D descriptors eliminates roughly 90% of false matches with under 5% correct-match loss.
- [superglue](/atlas/superglue) — replaces the ratio test with an optimal-transport assignment over GNN-enriched descriptors; the Sinkhorn matching layer jointly assigns correspondences and rejects unmatched keypoints via the dustbin.
- [lightglue](/atlas/lightglue) — an adaptive-depth successor that swaps Sinkhorn for dual-softmax with matchability gating and early exit, reaching comparable accuracy at over twice the speed.
- [loftr](/atlas/loftr) — the detector-free paradigm: correspondences emerge from transformer-enriched dense feature maps; a detector-free matcher for low-texture scenes.
- [roma](/atlas/roma) — dense matching: a warp and a certainty for every pixel, from frozen DINOv2 coarse features and ConvNet fine features; a sparse set is sampled from them for pose estimation.

The learned front-end [superpoint](/atlas/superpoint) supplies the repeatable keypoints and descriptors that both SuperGlue and LightGlue consume, and [xfeat](/atlas/xfeat) pairs standard mutual-nearest-neighbour search with its own lightweight match-refinement module.

# References

1. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* International Journal of Computer Vision, 60(2):91–110, 2004.
2. P.-E. Sarlin, D. DeTone, T. Malisiewicz, A. Rabinovich. *SuperGlue: Learning Feature Matching with Graph Neural Networks.* IEEE CVPR, 2020.
3. P. Lindenberger, P.-E. Sarlin, M. Pollefeys. *LightGlue: Local Feature Matching at Light Speed.* IEEE ICCV, 2023.
4. J. Sun, Z. Shen, Y. Wang, H. Bao, X. Zhou. *LoFTR: Detector-Free Local Feature Matching with Transformers.* IEEE CVPR, 2021.
5. D. DeTone, T. Malisiewicz, A. Rabinovich. *SuperPoint: Self-Supervised Interest Point Detection and Description.* IEEE CVPR Workshops, 2018.
6. K. Mikolajczyk, C. Schmid. *A Performance Evaluation of Local Descriptors.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 27(10):1615–1630, 2005.
7. J. Edstedt, Q. Sun, G. Bökman, M. Wadenbäck, M. Felsberg. *RoMa: Robust Dense Feature Matching.* IEEE CVPR, 2024.
