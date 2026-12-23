---
title: "Bundle Adjustment"
date: 2026-05-16
summary: "Joint refinement of all camera parameters — and, in structure-from-motion, all 3-D points — that minimises a cost on the reprojection errors, classically their sum of squares."
tags: ["optimization"]
author: "Vitaly Vorobyev"
domain: calibration
difficulty: advanced
quality: canonical
prerequisites:
  - pinhole-camera-model
sources:
  primary: triggs2000-bundle-adjustment
  references:
    - zhang2000-flexible
    - tsai1987-versatile
    - weng1992-camera
    - schonberger2016-colmap
---

# Definition

Bundle adjustment is the joint refinement of all camera parameters — intrinsics, lens-distortion coefficients, and per-view extrinsics — and, in the general structure-from-motion case, all 3-D point positions, that minimises a cost on the reprojection errors across every observed image point. Triggs et al. define it by this joint optimality of structure and camera parameters under a cost that need not be least squares (§1, p.1–2; Glossary, p.61); nonlinear least squares of the total reprojection error is the common case and the one developed below.

:::definition[Bundle-adjustment objective]
Given $n$ views and $N$ 3-D points, with $m_{ij}$ the observed image coordinates of point $j$ in view $i$, the bundle-adjustment problem is

$$
\min_{K,\,k,\,\{R_i, t_i\},\,\{M_j\}} \sum_i \sum_j \bigl\| m_{ij} - \hat{m}(K, k, R_i, t_i, M_j) \bigr\|^2,
$$

where $\hat{m}(\cdot)$ is the predicted pixel position obtained by projecting $M_j$ through the pinhole model. Input: initial parameter estimates and observed correspondences. Output: the maximum-likelihood parameter set under i.i.d. Gaussian image noise.
:::

In camera calibration the 3-D point positions $M_j$ are fixed by the target geometry and only the camera parameters are free; in structure-from-motion the points are unknown and refined jointly. With a fixed target the maximum-likelihood property holds only if the target geometry is exact; systematic target non-planarity biases the solution.

# Mathematical Description

## Reprojection-error objective

Under i.i.d. zero-mean Gaussian image noise of equal variance in both pixel coordinates, the maximum-likelihood estimate of all parameters is exactly the minimiser of the sum of squared Euclidean reprojection errors,

$$
\min \sum_i \sum_j \bigl\| m_{ij} - \hat{m}(K, k, R_i, t_i, M_j) \bigr\|^2.
$$

Zhang's final calibration stage minimises this jointly over the five intrinsic parameters, the two radial-distortion coefficients, and the per-view extrinsics — a full bundle adjustment restricted to the camera variables. Weng et al. minimise the identical pixel-residual sum over the extrinsics, the non-distortion intrinsics and the five distortion coefficients.

## Levenberg-Marquardt solver

The standard solver is a damped Gauss-Newton method: practically all bundle implementations use the Gauss-Newton approximation (Triggs et al. §4.3, p.16), and Schönberger and Frahm call Levenberg-Marquardt the method of choice for solving bundle-adjustment problems. Triggs et al. treat Levenberg-Marquardt as one heuristic damping choice beside trust-region methods (§4.2, p.16; Glossary, p.63). With residual $r(\theta) = z(\theta) - \underline{z}$ (prediction minus observation), Jacobian $J = \partial r/\partial\theta$, gradient $g = J^\top W r$ and a symmetric positive definite weight $W$ ($W = I$ for i.i.d. noise), one iteration solves the damped normal equations

$$
\bigl(J^\top W J + \lambda D\bigr)\,\delta = -J^\top W r,
$$

where $\lambda > 0$ is the damping parameter and $D$ a positive definite weight matrix, often the identity (Triggs et al. §4.2, p.16). Large $\lambda$ shortens the step and turns it toward the steepest-descent direction; small $\lambda$ approaches the Gauss-Newton step (§4.2, p.16). Levenberg-Marquardt sets $\lambda$ by a simple rescaling heuristic that shortens the step when the quadratic model predicts the cost poorly, whereas trust-region methods bound the step length directly (§4.2, p.16; Glossary, p.63). Triggs et al. find that second-order (Newton-like) methods need significantly fewer iterations than first-order ones even far from the minimum, and converge quadratically near it, in about 5–6 iterations to double precision (§4.1, p.15); linearly convergent methods need about 16, 350 or 3700 iterations to reduce the error from $O(1)$ to $O(10^{-16})$ when each iteration removes a fraction 0.9, 0.1 or 0.01 of it (§7, p.27). The Gauss-Newton approximation is accurate near the minimum for well-parametrised, outlier-free, small-residual problems (§4.3, p.17). Zhang reports convergence in three to five iterations from a closed-form linear initialisation; Tsai's stage-2 refinement over three unknowns ($f$, $T_z$, $\kappa_1$), solved by a standard scheme such as steepest descent, usually needs only one or two iterations.

## Sparse block structure

In the full structure-from-motion case each scalar residual depends only on the parameters of one camera and one point. The resulting $J^\top J$ is block-sparse — camera-camera and point-point diagonal blocks with camera-point off-diagonal blocks; calibration parameters shared between images add off-diagonal blocks to the camera part (Triggs et al. §5, p.20). Split the damped normal equations $H\delta = -g$, with $H = J^\top W J + \lambda D$, into camera variables $C$ and point variables $S$:

$$
\begin{bmatrix} H_{CC} & H_{CS} \\ H_{SC} & H_{SS} \end{bmatrix}
\begin{bmatrix} \delta_C \\ \delta_S \end{bmatrix}
= -\begin{bmatrix} g_C \\ g_S \end{bmatrix}.
$$

:::definition[Reduced camera system]
Eliminating the points gives a system in the cameras alone; the points follow by back-substitution. $H_{SS}$ is block diagonal, so the sums run over individual points $p$ and only one small block per point is inverted ($3 \times 3$ for Euclidean points).

$$
\begin{aligned}
\Bigl(H_{CC} - \sum_p H_{Cp} H_{pp}^{-1} H_{pC}\Bigr)\,\delta_C &= -\Bigl(g_C - \sum_p H_{Cp} H_{pp}^{-1} g_p\Bigr), \\
\delta_p &= -H_{pp}^{-1}\bigl(g_p + H_{pC}\,\delta_C\bigr).
\end{aligned}
$$
:::

The reduced matrix is the Schur complement of the point block (Triggs et al. §6.1, eq. 20, p.22; the structure blocks are block diagonal and couple only to cameras, §5, p.20); for very large problems an iterative (preconditioned-conjugate-gradient) solve of the reduced system is used instead of factorising it (COLMAP; Triggs et al. support conjugate gradients for the Newton step when exact sparse factorisation is impractical, §12, p.50). In uncalibrated structure-from-motion some intrinsics (typically the principal point) are held fixed because they are poorly constrained. In the calibration-only case the 3-D points are fixed and there are no point blocks; the normal matrix is block-diagonal in the per-view extrinsics, bordered by the shared intrinsics (arrowhead), and small enough to solve directly.

## Initialisation from linear estimates

The objective is non-convex and Levenberg-Marquardt converges only to a local minimum, so a sufficiently accurate initial estimate is required to place the solver in the basin of the global minimum; in the calibration methods of Zhang, Tsai and Weng it comes from a closed-form linear solve. Zhang's linear stage solves a homogeneous system for the image of the absolute conic, extracts the intrinsics in closed form, and recovers per-view extrinsics from the homographies — the seed for the nonlinear refinement. Tsai's radial-alignment-constraint linear stage and Weng's central-point linear solve play the same role. Zhang's final refinement is a joint bundle adjustment; Weng alternates between the distortion and non-distortion parameter groups, and Tsai refines only $f$, $T_z$, $\kappa_1$ — restricted or alternating forms of the same idea, all seeded by a linear estimate. Triggs et al. regard alternation over groups of variables as mainly of historical interest (App. A, p.53; Glossary, p.61) and slow, only linearly convergent, when the groups are strongly coupled (§7.1–7.2), though resection–intersection is competitive for larger problems on strongly convergent geometry — a setting they call atypical of large-scale bundle problems; on a weakly connected strip it failed to converge within 3000 iterations for 16 or more images (§7.4, p.31).

# Numerical Concerns

**Initialisation dependence.** The reprojection-error objective is non-convex; solution quality depends critically on the initial estimate. Zhang notes that the closed-form linear estimate of the first distortion coefficient can carry the wrong sign, because the linear distortion estimate compensates for intrinsics fitted without distortion; the joint maximum-likelihood refinement recovers the correct shape. Weng et al. warn that distortion and projection parameters are strongly coupled and that joint refinement from a poor start can reach false minima, hence both a good initial estimate of the extrinsics and non-distortion intrinsics and alternation between the two parameter groups.

**Rotation parameterisation.** Rotations lie on the three-dimensional manifold $SO(3)$; adding an unconstrained perturbation to a rotation matrix breaks orthogonality. The Rodrigues 3-vector keeps the nine matrix entries consistent and the Jacobian unconstrained; a unit quaternion is the alternative, whose norm must be restored after each update (Triggs et al. §2.2, p.6–7). Triggs et al. note that the first-order update $R(1 + [r]_\times)$ is not in general an exact rotation matrix and recommend a local (residual) rotation or quaternion parametrisation over Euler angles, which are numerically problematic near their singularities (§2.2, p.6–7; §12, p.49).

**Distant points.** Euclidean $XYZ$ coordinates suit points near the cameras but behave badly for distant ones; those need a normalised homogeneous 4-vector (Triggs et al. §2.2, p.6; §12, p.49).

**Gauge freedom.** In unconstrained structure-from-motion the coordinate frame is unobservable — any 3-D similarity applied to all points and cameras (3 translation + 3 rotation + 1 scale = 7 degrees of freedom; 15 for projective reconstruction) leaves every reprojection error unchanged (Triggs et al. §9.1, p.37) — so $J^\top J$ has rank deficiency at least 7 (§9.2, p.38) and a gauge-fixing convention is required; parameter covariances depend on the chosen gauge (§9.1, p.38). With a known calibration target the point positions are fixed and gauge freedom does not arise, but degenerate view configurations (pure translation, parallel planes) still leave intrinsics unobservable.

**Jacobian conditioning.** Parameters of very different scale — focal lengths in pixels ($\sim 10^3$) versus radial-distortion coefficients in normalised coordinates ($\sim 10^{-1}$ to $10^{-2}$) — produce $J$ columns of very different norm and a poorly scaled $J^\top J$. Newton and Gauss-Newton steps are invariant to a linear rescaling of the parameters, but damping, pivot choice and gauge choice are not (Triggs et al. §4.5, p.19); choose parameter scalings that make unit errors comparable across parameter types.

**Schur-complement cost.** Eliminating point blocks introduces fill-in in the reduced camera matrix whenever two cameras share a point; for large problems the reduced system's sparsity must be analysed before choosing a direct Cholesky or a preconditioned-conjugate-gradient solver.

**Outlier sensitivity.** The least-squares objective penalises all residuals quadratically, so a single mismatch can dominate the cost and the gradient $J^\top r$. Robust costs grow sublinearly in the squared residual (slower than quadratically) for large residuals, approximating the negative log-likelihood of a realistic heavy-tailed distribution. Triggs et al. argue that the cost should model the whole inlier-plus-outlier distribution, which makes maximum likelihood naturally robust (§3.1, p.9–10): examples are a Cauchy density (used by COLMAP in local bundle adjustment), an inlier/outlier mixture such as a Gaussian peak over a uniform floor, $f = -\log(e^{-\chi^2/2} + \epsilon)$ (§3.3, p.12), or a cost tending to a constant for large residuals so that distant outliers are ignored (§3.3, p.12). The near-linear Gauss-Newton behaviour does not extend to robust costs, which add strong nonlinearity at the scale of typical residuals; Triggs et al. recommend a robustified Gauss-Newton step that keeps the robustifier's exact first and second derivatives (§4.3, eq. 10, p.17). With a non-robust cost, observations are instead repeatedly scanned for outliers, removed and refitted (§10.2, p.45), and even with a robust cost the result should be checked for outlier sensitivity (§12, p.51); COLMAP alternates robust bundle adjustment with outlier filtering.

# Where it appears

Bundle adjustment over a fixed 3-D pattern is, in full or restricted form, the final refinement step of the classical calibration pipelines below; structure from motion and SLAM apply it with the points free.

- [zhang-planar-calibration](/atlas/zhang-planar-calibration) — the nonlinear Levenberg-Marquardt refinement is the bundle-adjustment stage: all intrinsics, both distortion coefficients, and all per-view extrinsics refined jointly by minimising the total reprojection error, seeded by the closed-form IAC solve.
- [tsai-versatile-calibration](/atlas/tsai-versatile-calibration) — stage 2 is a restricted bundle adjustment: with rotation and the lateral translation fixed from the linear stage, only focal length, depth translation, and one distortion coefficient are refined.
- [scaramuzza-omni-calibration](/atlas/scaramuzza-omni-calibration) — the omnidirectional model's final nonlinear refinement minimises the same reprojection-error objective with Levenberg-Marquardt, split into two steps — first the per-view extrinsics, then the intrinsics (polynomial coefficients, affine matrix and image centre) — a sequential split rather than a joint solve, which the authors report does not change the final result.
- [colmap](/atlas/colmap) — beyond fixed-target calibration, COLMAP's structure-from-motion pipeline groups highly overlapping "unaffected" images by visibility-vector Jaccard similarity and reparameterises each group by a single group-local pose composed with each image's fixed relative pose, reducing the effective camera count and hence the cubic cost of the direct solver on dense photo collections.

- [visual-slam](/atlas/visual-slam) — keyframe SLAM runs bundle adjustment online on a subset of the variables. [ORB-SLAM](/atlas/orb-slam) refines a single camera pose against the map when tracking (motion-only), then keyframes and points around each new keyframe (local); [PTAM](/atlas/ptam) runs local and global bundle adjustment in a mapping thread separate from tracking.

Bundle adjustment is the numerical procedure that recovers the parameters of the [pinhole-camera-model](/atlas/pinhole-camera-model) to maximum-likelihood accuracy from image observations.

# References

1. B. Triggs, P. McLauchlan, R. Hartley, A. Fitzgibbon. *Bundle Adjustment — A Modern Synthesis.* In Vision Algorithms: Theory and Practice, LNCS 1883, Springer, 2000.
2. Z. Zhang. *A Flexible New Technique for Camera Calibration.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 22(11):1330–1334, 2000.
3. R. Y. Tsai. *A Versatile Camera Calibration Technique for High-Accuracy 3D Machine Vision Metrology Using Off-the-Shelf TV Cameras and Lenses.* IEEE Journal on Robotics and Automation, 3(4):323–344, 1987.
4. J. Weng, P. Cohen, M. Herniou. *Camera Calibration with Distortion Models and Accuracy Evaluation.* IEEE TPAMI, 14(10):965–980, 1992.
5. J. L. Schönberger, J.-M. Frahm. *Structure-from-Motion Revisited.* CVPR 2016. [demuc.de](https://demuc.de/papers/schoenberger2016sfm.pdf)
