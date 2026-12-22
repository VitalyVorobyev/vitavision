---
title: "DLT Normalisation"
date: 2026-05-02
summary: "A two-line similarity transform — translate the point centroid to the origin, isotropically scale so the average distance is √2 — that conditions the design matrix of any DLT-based estimator (homography, fundamental matrix, Moving DLT) — by ~10⁸ in Hartley's F-matrix experiment — and is the difference between unusable and reliable linear solutions."
tags: ["linear-algebra"]
author: "Vitaly Vorobyev"
domain: geometry
difficulty: intermediate
prerequisites: [ransac, svd-null-space]
sources:
  references:
    - hartley1997-eight-point
    - zaragoza2013-apap
    - zhang2000-flexible
---

# Definition

DLT normalisation is a similarity preconditioning of point sets before solving any Direct Linear Transform (DLT) problem — fundamental matrix, homography, Moving-DLT cell. The recipe (Hartley 1997) is two lines:

1. **Translate** so the centroid of the points is at the origin.
2. **Isotropically scale** so the average distance from the origin is $\sqrt{2}$.

Apply the same recipe independently to each image's point set. The transform is encoded as a $3 \times 3$ similarity matrix $T$:

$$
T = \begin{bmatrix} s & 0 & -s\,\bar u \\ 0 & s & -s\,\bar v \\ 0 & 0 & 1 \end{bmatrix}, \qquad s = \frac{\sqrt{2}}{\bar d},
$$

where $(\bar u, \bar v)$ is the centroid and $\bar d$ the mean distance to the centroid. After normalisation, a typical point is of the form $(1, 1, 1)^T$ — every entry of the DLT design matrix is $O(1)$, and the condition number of $A^T A$ drops by approximately $10^8$ (Graph 1 of Hartley 1997).

The transform is invertible: solve in normalised coordinates, then recover the original-coordinate solution by denormalisation. The normalised least-squares problem is a different problem, though: its denormalised solution is not the unnormalised solution, because $\|F\|=1$ is not equivalent to $\|\hat F\|=1$ (Hartley §3). For a fundamental matrix $F = T'^T \hat F\,T$; for a homography $H = T'^{-1} \hat H\,T$.

# Mathematical Description

## Why the design matrix needs conditioning

For a fundamental-matrix DLT, each correspondence $(\mathbf{u}_i, \mathbf{u}'_i)$ contributes one row

$$
A_i = \bigl[\, u_i u'_i,\; u_i v'_i,\; u_i,\; v_i u'_i,\; v_i v'_i,\; v_i,\; u'_i,\; v'_i,\; 1\,\bigr].
$$

For typical $\sim 1000$-pixel image coordinates, the entries of $A_i$ span $\sim 1$ to $\sim 10^6$. The diagonal of $A^T A$ spans the fourth power of the coordinate magnitude ($\sim 10^{12}$ for 1000-pixel coordinates); Hartley's interlacing bound guarantees only $\kappa \gtrsim$ coordinate$^2$, and in practice $\kappa$ is far larger (§4). When $\kappa$ is large, small changes in the data (noise) cause large changes in the solution $\mathbf{f}$ (Hartley §4).

A homography DLT is structurally identical: each row of the $2N \times 9$ design matrix has entries up to $\sim u_i u'_i$, so $\kappa(A^T A) \sim u_{\max}^4$ on un-normalised data. The same conditioning argument and the same fix apply.

## Why the rank-2 SVD truncation is the most-perturbed step

Hartley's §5 insight: the entries of $F$ multiplied by the **largest** point coordinates are the **smallest** entries of $F$. The rank-2 truncation perturbs all entries by roughly the same absolute amount, so these smallest entries suffer the largest relative perturbation. Normalisation makes all entries of $F$ comparable in magnitude, so the rank-2 projection perturbs all of them about equally instead of catastrophically perturbing the load-bearing ones. This is the structural reason normalisation matters for the **F-matrix specifically**, not just a generic conditioning argument.

## Isotropic vs anisotropic normalisation

Hartley's §6.2 tested an alternative non-isotropic normalisation — translate to origin, scale to unit principal moments via an affine transformation — and reported the results "were little different from those obtained using the isotropic scaling method." The isotropic version is one parameter ($s$) instead of three (an affine matrix), simpler to implement, and gives equivalently good results. Use isotropic.

## Reuse in Moving-DLT (APAP)

[APAP](/atlas/apap-image-stitching) (Zaragoza 2013) normalises the data before the DLT (APAP §2.1). Since each Moving-DLT cell reweights the same $A$, the normalisation carries over to the per-cell weighted SVDs (an inference; APAP states it only for the global DLT). Without it, each per-cell SVD would face the same ill-conditioning. With normalisation, each per-cell SVD operates on a numerically well-scaled $A$ and a remaining numerical concern is the floor $\gamma$ on the Gaussian weights (which prevents data-poor cells from going singular).

## What normalisation is *not*

- **Not a choice of solver (Cholesky, QR, SVD).** Those factor the same system; Hartley normalisation changes the data so the resulting linear system is well-conditioned regardless of solver.
- **Not RANSAC.** RANSAC handles **outliers** by sampling. Normalisation handles **noise** by conditioning. Use both, as APAP does: RANSAC removes the mismatches first (Zaragoza 2013, §3); the data are normalised before the DLT and the estimate is denormalised after it (§2.1).
- **Not iterative refinement.** The normalised linear DLT is *almost* the gold-standard estimator. For higher accuracy, a nonlinear refinement can follow, initialised from the normalised DLT result, as Zhang (2000, App. A) does for the plane-to-image homography with Levenberg–Marquardt.

# Numerical Concerns

**Floating-point precision.** The normalised DLT operates on coordinates of magnitude $\sim 1$. As an implementation recommendation (not from the cited sources), use 64-bit double precision for the SVD.

**Centroid degeneracy.** If all points coincide ($\bar d = 0$), the normalisation transform is undefined. This is a trivial degeneracy — no estimator works on coincident points — and the implementation should reject it explicitly rather than divide by zero.

**Mean vs median distance.** The recipe says "mean distance from origin." Hartley's experiments use the mean; a median variant is an unsourced implementation option. The $\sqrt{2}$ target is what matters: it ensures a typical homogeneous point is $(1, 1, 1)^T$.

**Independent per-image normalisation.** In multi-view problems, each image gets its own $T_k$. Compute $T$ separately for each image; a shared $T$ helps only when the point sets have similar centroid and spread.

**Denormalisation order.** For the F-matrix, denormalise as $F = T'^T \hat F\,T$. For the H-matrix, as $H = T'^{-1} \hat H\,T$. Mixing up transpose vs inverse is a silent bug — both forms are valid invertible $3 \times 3$ matrices, so the result still "looks like" a matrix but encodes wrong geometry.

**Composability.** Normalisation can be composed with other preconditioners (e.g., a unit conversion on millimetre-coordinate data). The composition is a $3 \times 3$ similarity matrix; apply once, denormalise once.

# Where it appears

- [fundamental-matrix-eight-point](/atlas/fundamental-matrix-eight-point) — the canonical use case; the algorithm is essentially "DLT + Hartley normalisation + rank-2 enforcement."
- [homography](/atlas/homography) — same recipe applied to the 9-vector homography DLT. The reuse is direct: same $T$, same denormalisation pattern with $H = T'^{-1} \hat H\,T$.
- [apap-image-stitching](/atlas/apap-image-stitching) — Hartley pre-conditioning is applied before the Moving-DLT per-cell solves so the per-cell SVDs operate on a numerically well-scaled design matrix (carry-over from the global DLT is an inference).
- [epipolar-geometry](/atlas/epipolar-geometry) — the concept page that documents the F-matrix estimation pipeline; the "Numerical Concerns" section there describes Hartley normalisation as non-optional for reliable F-matrix recovery.

# References

1. R. Hartley. *In Defense of the Eight-Point Algorithm.* IEEE TPAMI 19(6):580–593, 1997. [pdf, ICCV 1995 version](https://users.cecs.anu.edu.au/~hartley/Papers/fundamental/ICCV-final/fundamental.pdf) (The original normalisation argument; §5 specifically on why F-matrix entries are differentially perturbed.)
2. J. Zaragoza, T.-J. Chin, M. S. Brown, D. Suter. *As-Projective-As-Possible Image Stitching with Moving DLT.* IEEE CVPR 2013. (Hartley normalisation before the DLT, §2.1; per-cell carry-over is an inference.)
3. Z. Zhang. *A Flexible New Technique for Camera Calibration.* IEEE TPAMI 22(11):1330–1334, 2000. (App. A: normalised linear estimate, then Levenberg–Marquardt refinement.)
