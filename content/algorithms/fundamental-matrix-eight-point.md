---
title: "Normalised Eight-Point Algorithm"
date: 2026-05-02
summary: "Compute the fundamental matrix from n ≥ 8 point correspondences by conditioning the linear DLT system via a similarity normalisation, recovering accuracy comparable to iterative methods at a fraction of the cost."
tags: ["stereo", "two-view-geometry"]
domain: geometry
tasks: [fundamental-matrix-estimation]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [epipolar-geometry, homography, dlt-normalisation, ransac, svd-null-space]
failureModes: []
relations:
  - type: compared_with
    target: nister-five-point
    confidence: medium
    caution: "Synthetic tests in the five-point paper: 5-point is far better for sideways motion, above all on shallow scenes; the calibrated linear 8-point is better for forward motion."
sources:
  primary: hartley1997-eight-point
  references: [longuet-higgins1981-eight-point, nister2004-five-point]
  notes: |
    Two-line fix to the Longuet-Higgins (1981) linear eight-point
    algorithm (introduced for the essential matrix, applied unchanged to
    the fundamental matrix): translate each image's points to zero centroid,
    isotropically scale so the average distance to origin is √2, then
    run the standard DLT, enforce rank 2 by SVD truncation, and
    denormalise. Without normalisation, the design matrix A^T A has
    condition number κ ~ 10^11–10^13 on the paper's 512×512 house images;
    normalisation drops κ to ~10^3–10^5 (Graph 1). Empirical finding: in
    reconstruction error against noise, the normalised linear method is
    "almost indistinguishable" from the optimal iterative algorithm
    (§7.3, Graph 4), while running about 20× faster (§8).
---

# Goal

Estimate the $3 \times 3$ rank-2 fundamental matrix $F$ satisfying $\mathbf{u}'^T F\,\mathbf{u} = 0$ for all inlier correspondences $\mathbf{u}_i \leftrightarrow \mathbf{u}'_i$ across two uncalibrated views. The contribution is **not** the linear DLT itself — that is the [Longuet-Higgins linear eight-point algorithm](/atlas/longuet-higgins-eight-point) (1981) — but a similarity normalisation step that conditions the design matrix and makes the linear solution numerically reliable.

# Algorithm

Let $\mathbf{u}_i = (u_i, v_i, 1)^T$ and $\mathbf{u}'_i = (u'_i, v'_i, 1)^T$ denote $n \geq 8$ pairs of corresponding image points in homogeneous pixel coordinates. The bilinear constraint $\mathbf{u}'^T F\,\mathbf{u} = 0$ stacks into a homogeneous linear system $A\,\mathbf{f} = \mathbf{0}$ where each row of $A$ encodes one correspondence:

$$
A_i = \bigl[\, u'_i u_i,\; u'_i v_i,\; u'_i,\; v'_i u_i,\; v'_i v_i,\; v'_i,\; u_i,\; v_i,\; 1\,\bigr],
$$

and $\mathbf{f}$ is the row-major vectorisation of $F$. On a $200 \times 200$ image (typical point $(100, 100, 1)$) the rows of $A$ span $1$ to $10^4$ and the entries of $A^T A$ span $1$ to $10^8$ (§4); the measured $\kappa(A^T A)$ on the paper's $512 \times 512$ house images is $\sim 10^{11}$–$10^{13}$ (Graph 1) — the linear least-squares solution is dominated by floating-point error.

:::definition[Hartley normalisation]
A pre-conditioning of each image's point set by a similarity transform: translate the centroid to the origin, then isotropically scale so the average distance from the origin is $\sqrt{2}$.

For the first image, let $(\bar u, \bar v)$ be the centroid and $\bar d$ the mean distance to the centroid. The normalisation transform is

$$
T = \begin{bmatrix} s & 0 & -s\,\bar u \\ 0 & s & -s\,\bar v \\ 0 & 0 & 1 \end{bmatrix}, \qquad s = \frac{\sqrt{2}}{\bar d}.
$$

Compute $T'$ analogously for the second image. After normalisation, a typical point is of the form $(1, 1, 1)^T$ — every entry of the design matrix is $O(1)$, and the condition number of $A^T A$ drops by approximately $10^8$ (Graph 1 of the paper).
:::

:::algorithm[Normalised eight-point algorithm]
::input[$n \geq 8$ correspondences $\{\mathbf{u}_i \leftrightarrow \mathbf{u}'_i\}$ in pixel coordinates.]
::output[The rank-2 fundamental matrix $F \in \mathbb{R}^{3 \times 3}$ in the original pixel coordinate system.]

1. **Normalise.** Compute $T$ and $T'$ from the two point sets. Form $\hat{\mathbf{u}}_i = T\,\mathbf{u}_i$ and $\hat{\mathbf{u}}'_i = T'\,\mathbf{u}'_i$.
2. **Linear DLT.** Build the $n \times 9$ design matrix $\hat A$ from the normalised correspondences. Compute its SVD $\hat A = U\Sigma V^T$; take $\hat{\mathbf{f}}$ as the right singular vector corresponding to the smallest singular value of $\hat A$. Reshape to $\hat F_0 \in \mathbb{R}^{3 \times 3}$.
3. **Rank-2 enforcement.** Compute the SVD $\hat F_0 = U\,\mathrm{diag}(r, s, t)\,V^T$ and zero out the smallest singular value: $\hat F = U\,\mathrm{diag}(r, s, 0)\,V^T$. This is the closest rank-2 matrix to $\hat F_0$ in Frobenius norm (Tsai-Huang 1984).
4. **Denormalise.** Recover the fundamental matrix in the original pixel coordinate system: $F = T'^T\,\hat F\,T$.
:::

The algorithm is two SVDs (one for the linear solve, one for rank-2 truncation) and no iteration. Empirically, in reconstruction error against noise, the result is "almost indistinguishable" from the optimal iterative algorithm (§7.3, Graph 4), and it runs about 20× faster (§8). With exactly 8 points the normalised method is unreliable in Hartley's experiments (Graph 3 starts at 9 points, §7.3); only the optimal algorithm performed well there.

# Implementation

The normalisation transform and the denormalisation step in Rust:

```rust
use nalgebra::{DMatrix, Matrix3, Vector2};

fn normalise(points: &[Vector2<f64>]) -> (Matrix3<f64>, Vec<Vector2<f64>>) {
    let n = points.len() as f64;
    let centroid: Vector2<f64> = points.iter().sum::<Vector2<f64>>() / n;
    let mean_dist: f64 = points
        .iter()
        .map(|p| (p - centroid).norm())
        .sum::<f64>() / n;
    let s = (2.0_f64).sqrt() / mean_dist;
    let t = Matrix3::new(
        s,   0.0, -s * centroid.x,
        0.0, s,   -s * centroid.y,
        0.0, 0.0, 1.0,
    );
    let normalised = points
        .iter()
        .map(|p| Vector2::new(s * (p.x - centroid.x), s * (p.y - centroid.y)))
        .collect();
    (t, normalised)
}

fn fundamental_matrix(
    pts1: &[Vector2<f64>],
    pts2: &[Vector2<f64>],
) -> Matrix3<f64> {
    let (t1, n1) = normalise(pts1);
    let (t2, n2) = normalise(pts2);

    // Build the design matrix from the normalised correspondences, with
    // u = p (image 1) and u' = q (image 2): row = (u'u, u'v, u', v'u, v'v, v', u, v, 1),
    // matching a row-major f so that u'^T F u = 0. Zero-padded to at least
    // 9 rows so the thin SVD below still returns all 9 right singular vectors
    // at n = 8 (zero rows leave A^T A unchanged).
    let mut a = DMatrix::<f64>::zeros(n1.len().max(9), 9);
    for (i, (p, q)) in n1.iter().zip(n2.iter()).enumerate() {
        a.row_mut(i).copy_from_slice(&[
            q.x * p.x, q.x * p.y, q.x,
            q.y * p.x, q.y * p.y, q.y,
            p.x,       p.y,       1.0,
        ]);
    }

    // Linear DLT: smallest right singular vector of A.
    let svd_a = a.svd(false, true);
    let v_t = svd_a.v_t.expect("right singular vectors");
    let f0 = v_t.row(v_t.nrows() - 1);
    let f0_mat = Matrix3::new(
        f0[0], f0[1], f0[2],
        f0[3], f0[4], f0[5],
        f0[6], f0[7], f0[8],
    );

    // Rank-2 enforcement.
    let svd_f = f0_mat.svd(true, true);
    let mut sigma = svd_f.singular_values;
    sigma[2] = 0.0;
    let f_hat = svd_f.u.unwrap()
        * Matrix3::from_diagonal(&sigma)
        * svd_f.v_t.unwrap();

    // Denormalise.
    t2.transpose() * f_hat * t1
}
```

# Remarks

- **Isotropic scaling is sufficient.** Hartley's §6.2 tested a non-isotropic alternative (translate to origin, scale to unit principal moments — an affine transformation) and reported that "the results were little different from those obtained using the isotropic scaling method." The isotropic version is simpler to implement and gives equivalently good conditioning.
- **Rank-2 enforcement is Frobenius-optimal, not geometric-optimal.** Truncating the smallest singular value of $\hat F_0$ gives the closest rank-2 matrix in Frobenius norm but not in the geometric (Sampson or gold-standard) error. Following with a geometric refinement started from the linear estimate is practitioner guidance, not a claim of the paper.
- **Why normalisation is non-optional.** Without it, errors as large as 10 px on the recovered epipolar lines are typical (Graph 2 of the paper); the prevailing pre-1997 view that the 8-point algorithm is "virtually useless for most purposes" was an artefact of poor numerical practice, not the algorithm. The §5 insight: without normalisation, the entries of $F$ that multiply the largest point coordinates in the epipolar line $F\mathbf{u}$ are the smallest in magnitude, so the rank-2 truncation perturbs them most in relative terms, and they are exactly the entries that matter most.
- **RANSAC role.** The normalised 8-point is **not** a minimal solver: $F$ has 7 degrees of freedom and the essential matrix needs five points in calibrated cameras ([five-point solver](/atlas/nister-five-point)). As practitioner guidance (not from the paper), a minimal solver can sample hypotheses inside RANSAC and the normalised 8-point can serve as the non-minimal step on the consensus set.
- **Planar-scene degeneracy.** When all scene points are coplanar, $A$ has rank $< 8$ and the linear system has no unique solution — the scene is better described by a homography and should be checked for before committing to the fundamental-matrix model (practitioner guidance; not from the cited sources). Longuet-Higgins (1981, p.134) lists further degenerate configurations, including four or more collinear points.

## When to choose Eight-Point over Five-Point

The head-to-head evidence is Nistér's synthetic study of the [five-point solver](/atlas/nister-five-point). Its eight-point baseline is the linear method run on calibrated coordinates, with the essential-matrix constraint enforced by SVD, not the uncalibrated estimator of $F$ described on this page. Errors are mostly translation-direction errors.

**Where the eight-point algorithm is ahead.** It needs no intrinsics, so it is the choice when they are unknown. The five-point paper finds that the focal length must be accurate to within 10 % for calibrated solving to pay off, and that uncalibrated methods do better under easy conditions when calibration is inaccurate (Sec. 6.4, Fig. 15). For forward motion in the harder default setting, the eight-point method is clearly better in the over-determined least-squares case (Sec. 6.4, Figs. 9, 11, 14). The five-point method is also weaker at rotation, although all rotation errors there are hundredths of a degree (Fig. 10).

**Where the five-point solver is ahead.** For sideways motion it significantly outperforms the other non-iterative methods, above all on shallow scenes. In the default setting (1-pixel noise, $352 \times 288$ image, 45° field of view, scene depth 0.5 and baseline 0.1 relative to the scene distance), the lower quartile of the minimal-case translation error is about 12° against 40–45° for the others (Fig. 9A, read from the figure); "minimal" uses the fewest points giving a unique solution, 6 for five-point and 8 for eight-point. Coplanar points defeat the estimation of $F$ but leave the five-point solver essentially unaffected (Sec. 4).

Choose this algorithm for uncalibrated or poorly calibrated cameras, and for forward motion with many clean correspondences. Choose the five-point solver inside [RANSAC](/atlas/fischler-bolles-ransac) for calibrated cameras with sideways motion or planar scenes. The paper names the five-point method as the overall winner among the non-iterative methods and suggests combining it with the eight-point method (Secs. 6.4, 7).

# References

1. R. Hartley. *In Defense of the Eight-Point Algorithm.* IEEE TPAMI 19(6):580–593, 1997. [pdf, ICCV 1995 version](https://users.cecs.anu.edu.au/~hartley/Papers/fundamental/ICCV-final/fundamental.pdf) Section and graph numbers on this page follow the ICCV version.
2. H. C. Longuet-Higgins. *A Computer Algorithm for Reconstructing a Scene from Two Projections.* Nature 293:133–135, 1981. (Original 8-point algorithm for the calibrated essential matrix.)
3. R. Y. Tsai, T. S. Huang. *Uniqueness and Estimation of Three-Dimensional Motion Parameters of Rigid Objects with Curved Surfaces.* IEEE TPAMI 6(1):13–27, 1984. (SVD rank-2 enforcement = Frobenius-closest singular matrix.)
4. R. Hartley, A. Zisserman. *Multiple View Geometry in Computer Vision*, 2nd ed. Cambridge University Press, 2004. Chapters 9 and 11 give the definitive treatment.
5. D. Nistér. *An efficient solution to the five-point relative pose problem.* IEEE TPAMI, 2004.
