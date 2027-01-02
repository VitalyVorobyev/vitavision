---
title: "Lin Smoothly Varying Affine Stitching"
date: 2026-05-02
summary: "Stitch two images under moderate parallax by replacing the global affine with a per-feature deviation field, regularised to be smooth via a Gaussian-kernel CPD-style EM that jointly estimates correspondence and warp — the contemporary affine-model competitor to APAP's per-cell projective grid."
tags: ["two-view-geometry"]
domain: stitching
tasks: [image-stitching]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [homography, ransac, image-stitching, spatially-varying-image-stitching]
failureModes: []
relations:
  - type: compared_with
    target: apap-image-stitching
    confidence: high
    caution: "APAP is more accurate and faster on APAP's benchmark; SVA also estimates correspondences jointly from unmatched features."
sources:
  primary: lin2011-svastitching
  references:
    - zaragoza2013-apap
    - gao2011-dual-homography
    - igarashi2005-arap
  notes: |
    SVA replaces the global affine with a per-feature deviation field
    a_i = a_global + Δa_i, smoothness-regularised via a Gaussian Fourier
    weight (Eq. 4-5), giving Ψ(A) = tr(ΔAᵀ G⁻¹ ΔA) (Appendix A).
    Joint estimation: Coherent Point Drift (Myronenko 2007) likelihood
    -Σⱼ log( Σᵢ g(t'ⱼ - bᵢ, σ_t) + 2κπσ_t² ) + λΨ(A) (Eq. 6). Outer loop
    anneals σ_t from 1.0 to 0.1 by factor 0.97 (~75 levels), with an inner
    E/M loop run to convergence at each level (Fig. 4); M-step (Eq. 8):
    CG + 2λ(ΔA^{k+1})ᵀ = 0, linear equations solved for A^{k+1}. Stitching field at
    query point: v(z) = Σᵢ wᵢ g(z - b⁰ᵢ, γ), W = G⁺ ΔA (Eq. 9). §3
    defaults: λ=10, γ=1, κ=0.5, normalised coords. ~8 min for 1200
    SIFT features in MATLAB; APAP reports ~15 min on temple pair.
    Stated limitation (§6): "violation of affine coherence at depth
    boundaries."
---

# Goal

Stitch two overlapping images $I$ and $I'$ given two unmatched sets of SIFT features $\{b^0_i\}_{i=1}^{M}$ and $\{t'_j\}_{j=1}^{N}$ (plus a global affine estimated by RANSAC from putative matches), **without** requiring the views to be relatable by a single global parametric warp. Output: a per-pixel warp from $I$ to $I'$ defined as a **smoothly varying affine field** $v(z): \mathbb{R}^2 \to \mathbb{R}^6$ that interpolates over the source feature positions and extrapolates smoothly into non-overlapping regions. Joint estimation of the field and the soft correspondence assignments is performed by an EM-style loop derived from the Coherent Point Drift (CPD) framework.

# Algorithm

Let $\{b^0_i\}_{i=1}^{M}$ be SIFT feature vectors in the base image and $\{t'_j\}_{j=1}^{N}$ in the target; each vector stacks the 2D image coordinates with the SIFT descriptor (descriptors normalised to magnitude $10\sigma_t$, §3), and only the coordinates enter $G$ and the affine map (Eq. 2). The global affine $a_\text{global} \in \mathbb{R}^6$ is RANSAC-initialised from corresponding pairs. Each base feature $i$ carries its own affine

$$
a_i = a_\text{global} + \Delta a_i,
$$

where $\Delta a_i \in \mathbb{R}^6$ is regularised to be smooth across the image. The matrix $\Delta A \in \mathbb{R}^{M \times 6}$ collects all deviations.

:::definition[Smoothness regulariser]
The Gaussian-Fourier weight on the deviation field is shown to reduce (Appendix A of paper) to the closed form

$$
\Psi(A) = \mathrm{tr}\bigl(\Delta A^T\,G^{-1}\,\Delta A\bigr),
$$

where $G \in \mathbb{R}^{M \times M}$ is the Gaussian affinity matrix $G(i, j) = g(b^0_i - b^0_j, \gamma)$ between feature positions. This is a Tikhonov-style penalty: deviations correlated by spatial proximity (high $G$) are inexpensive; high-frequency deviations are heavily penalised.
:::

:::definition[Coherent Point Drift likelihood]
The alignment cost is a Gaussian mixture between warped base features $b_i$ and target features $t'_j$, with a uniform-component for outlier handling:

$$
\mathcal{L}(A) = -\sum_{j=1}^{N} \log\!\biggl( \sum_{i=1}^{M} g(t'_j - b_i, \sigma_t) + 2\kappa\pi\sigma_t^2 \biggr).
$$

Total objective: $E(A) = \mathcal{L}(A) + \lambda\Psi(A)$ (Eq. 6 of paper).
:::

:::algorithm[SVA — joint warp + correspondence]
::input[Source SIFT positions $\{b^0_i\}$, target SIFT positions $\{t'_j\}$, global affine $a_\text{global}$ from RANSAC; hyperparameters $\lambda = 10$, $\gamma = 1$, $\kappa = 0.5$.]
::output[Per-feature deviations $\Delta A \in \mathbb{R}^{M \times 6}$, evaluated as a per-pixel warp via the kernel interpolation field $v(z)$.]

1. **Initialise.** $\Delta A \leftarrow 0$, $\sigma_t \leftarrow 1.0$.
2. **Outer annealing loop:** for each $\sigma_t \in \{1.0, 0.97 \cdot 1.0, 0.97^2 \cdot 1.0, \dots, 0.1\}$, repeat the following E-step and M-step until convergence (Fig. 4), then anneal $\sigma_t$:
   1. **E-step.** Compute soft assignment weights $\phi_{ij} = g(t'_j - b_i, \sigma_t) / \bigl(\sum_k g(t'_j - b_k, \sigma_t) + 2\kappa\pi\sigma_t^2\bigr)$ from the current $A$ (Eq. 7).
   2. **M-step.** Solve Eq. 8, $C G + 2\lambda (\Delta A^{k+1})^T = 0$, where $C$ depends linearly on $A^{k+1}$ through $b_i^{k+1}$; these $M \times 6$ linear equations are solved for $A^{k+1}$.
3. **Stitching field at query point** $z$ in the source image:
   $$
   v(z) = \sum_{i=1}^{M} w_i\,g(z - b^0_i,\,\gamma), \qquad W = G^+\,\Delta A. \quad \text{(Eq. 9)}
   $$
4. **Compose** $v(z)$ with the global affine to produce the warped pixel position; render via [Poisson blending](/atlas/poisson-image-editing) with optimal seam finding.
:::

```mermaid
flowchart TB
    A["SIFT correspondences"] --> B["RANSAC<br/>global affine"]
    B --> C["Init ΔA = 0, σ_t = 1"]
    C --> D["E-step: soft assign φ_ij"]
    D --> E["M-step: solve Eq. 8<br/>linear system"]
    E --> E2{"converged?"}
    E2 -- "no" --> D
    E2 -- "yes" --> F{"σ_t < 0.1?"}
    F -- "no" --> G["σ_t ← 0.97 · σ_t"]
    G --> D
    F -- "yes" --> H["Field v(z)<br/>via Gaussian kernel"]
    H --> I["Poisson blend +<br/>seam find"]
```

# Remarks

- **Affine vs projective extrapolation.** SVA's affine field interpolates correctly within the overlap region but extrapolates as a smoothly varying affine map. APAP argues that an affine model lacks the degrees of freedom of a perspective warp, so extrapolation should follow a global projective trend. APAP Figs. 4-5 (second row) show SVA's distorted extrapolation on real images; APAP Fig. 1(b) is only a 1D analogy with an as-affine-as-possible (MLS) warp. This is APAP's stated motivation for upgrading the local model from affine to projective.
- **Primary limitation: depth discontinuities.** The smoothness regulariser $\Psi(A)$ cannot represent a step change in motion; depth boundaries are the paper's primary stated limitation (§6), though the errors are often small enough to be blended over. Fig. 5 in the paper: 1.92 px mean error at 26.9 px mean flow (smooth scene) vs 4.57 px at 70.87 px mean flow (depth-discontinuity scene) on 500×500 synthetic.
- **Coordinate normalisation.** §3 normalises feature positions to zero mean and unit variance before EM, making $\lambda, \gamma, \sigma_t, \kappa$ approximately image-size-invariant. Scene-to-scene depth variation is not normalised; tuning is still required for novel scenes.
- **Scaling with keypoint count.** APAP reports that SVA scales badly with the number of keypoints (15 min for temple, 1 h for railtracks). APAP instead solves a separate $2N \times 9$ SVD per cell, each $O(N)$ — closed-form, no iteration.
- **Annealing schedule.** $\sigma_t$ decreases by factor 0.97 from 1.0 to 0.1, giving $\approx 75$ levels. Each level warm-starts from the previous one, and at each level the E-step and M-step are iterated until convergence (Fig. 4).
- **Best matcher use.** §5.3 of the paper shows that the joint EM also produces ~40% more correct matches than SIFT nearest-neighbour and beats A-SIFT on hard pairs — useful as a downstream matcher even when the warp itself is replaced by a different stitching method.

## When to choose Lin SVA over APAP

[APAP](/atlas/apap-image-stitching) (Zaragoza 2013) replaces SVA's affine field with a per-cell projective Moving-DLT homography. The two papers are contemporary entries in the spatially-varying-warp family; APAP improves on SVA on every test in its benchmark.

| | Lin SVA (2011) | APAP (2013) |
|---|---|---|
| Local model | affine (6 DOF) | homography (8 DOF, projective) |
| Per-cell solve | iterative EM (CPD-style) over the global field | closed-form weighted DLT per cell |
| Extrapolation | affine | projective |
| Runtime | ~15 min for 1024×768 (MATLAB) | "tens of seconds" same hardware |
| Scaling cost | scales badly with keypoint count (APAP: 15 min temple, 1 h railtracks) | $O(N)$ per cell, parallelisable |
| Test RMSE on APAP's temple pair (Table 1; train 12.30 / 1.36) | 12.21 px | 2.04 px |

Choose Lin SVA when (1) the scene's depth variation is genuinely smooth and the affine extrapolation is adequate (gentle parallax, no large foreground objects; SVA's residual does not vanish as camera translation goes to 0, APAP Fig. 6, so even near-rotational pairs keep an affine-model error); (2) the joint EM's correspondence-refinement side-effect is itself useful — SVA produces ~40% more matches than SIFT-NN and outperforms A-SIFT on hard pairs (§5.3); (3) the outer algorithm is compact (Fig. 4). Choose APAP when accuracy or runtime is the gating requirement — APAP outperforms SVA on every test in its 5-pair benchmark, and the per-cell DLT structure is much cheaper at large feature counts. The runtime gap (15 min vs sub-minute) makes APAP the practical default whenever both are available.

# References

1. W.-Y. Lin, S. Liu, Y. Matsushita, T.-T. Ng, L.-F. Cheong. *Smoothly Varying Affine Stitching.* IEEE CVPR 2011, pp. 272–279. [pdf](https://www.ece.nus.edu.sg/stfpage/eleclf/Lin_CVPR11.pdf)
2. J. Zaragoza, T.-J. Chin, M. S. Brown, D. Suter. *As-Projective-As-Possible Image Stitching with Moving DLT.* IEEE CVPR 2013. (Direct successor; replaces affine with projective per cell.)
3. A. Myronenko, X. Song, M. Carreira-Perpinan. *Non-rigid point set registration: Coherent Point Drift.* NIPS 2007. (CPD framework that SVA's EM adapts to image stitching.)
4. J. Gao, S. J. Kim, M. S. Brown. *Constructing Image Panoramas Using Dual-Homography Warping.* IEEE CVPR 2011. (Contemporary alternative; two-cluster RANSAC instead of smoothly varying field.)
5. T. Igarashi, T. Moscovich, J. F. Hughes. *As-Rigid-As-Possible Shape Manipulation.* ACM Transactions on Graphics, 2005. (Conceptual ancestor for smooth-field warps.)
