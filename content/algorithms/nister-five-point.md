---
title: "Nistér Five-Point Relative Pose"
date: 2026-12-26
summary: "Minimal solver for calibrated two-view relative pose: from five point correspondences, compute up to ten essential matrices as the real roots of a tenth-degree polynomial."
tags: ["two-view-geometry", "pose-estimation", "classical"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [epipolar-geometry, pose-estimation, svd-null-space, ransac, minimal-solvers]
failureModes: []
relations:
  - type: feeds_into
    target: nister-visual-odometry
    confidence: high
    caution: "Used in the monocular scheme only; that paper cites the CVPR 2003 version of the solver."
sources:
  primary: nister2004-five-point
  references:
    - longuet-higgins1981-eight-point
    - hartley1997-eight-point
    - fischler1981-ransac
    - stewenius2006-relative-orientation
  notes: |
    Nistér, TPAMI 2004; section and equation numbers follow the author's
    manuscript. Constraints det E = 0 and E E^T E - tr(E E^T) E / 2 = 0
    (Eqs. 5, 6); null space of the 5×9 system (Eqs. 7-10); Gauss-Jordan on
    the 10×20 system, B(z) and det B(z) of degree ten (Eqs. 11-14, 24-28);
    R, t from the SVD of E with a cheirality test (Sec. 3.1). Experiments
    cited for behaviour are synthetic (Sec. 6).
---

# Goal

Compute the relative pose of two calibrated views from five point correspondences. Input: five pairs $\mathbf{q}_i \leftrightarrow \mathbf{q}'_i$ of homogeneous image points, premultiplied by the inverse intrinsic matrices $K_1^{-1}$ and $K_2^{-1}$. Output: up to ten essential matrices $E$ satisfying $\mathbf{q}_i'^{\top} E\,\mathbf{q}_i = 0$, each with a rotation $R$ and a unit-length translation $\mathbf{t}$ of the second camera $[R \mid \mathbf{t}]$ relative to the first $[I \mid 0]$. The solver is minimal: five correspondences match the five degrees of freedom of relative pose up to scale, and the problem reduces to the roots of one polynomial of degree ten.

# Algorithm

Let $\mathbf{q}_i, \mathbf{q}'_i \in \mathbb{R}^3$, $i = 1, \ldots, 5$, denote the calibrated homogeneous points in the first and second view.
Let $E \in \mathbb{R}^{3 \times 3}$ denote the essential matrix, $E = [\mathbf{t}]_\times R$.
Let $\tilde E = [E_{11}, E_{12}, E_{13}, E_{21}, \ldots, E_{33}]^\top$ denote the row-major vector of its entries.
Let $X, Y, Z, W$ denote four basis matrices of a null space, and $x, y, z$ their unknown coefficients.
Let $[N]$ denote a polynomial of degree $N$ in $z$.

## Constraints

:::definition[Essential-matrix constraints]
A real non-zero $3 \times 3$ matrix is an essential matrix exactly when it satisfies the nine cubic trace equations; it then also has zero determinant.

$$
E E^\top E - \tfrac{1}{2}\,\mathrm{tr}(E E^\top)\,E = 0, \qquad \det E = 0.
$$
:::

The determinant equation follows algebraically from the trace equations but is in general linearly independent of them, so all ten are used.

## Null-space parameterisation

Each correspondence gives one linear equation $\tilde{\mathbf{q}}_i^\top \tilde E = 0$, with

$$
\tilde{\mathbf{q}}^\top = [\,q'_1 q_1,\; q'_1 q_2,\; q'_1 q_3,\; q'_2 q_1,\; q'_2 q_2,\; q'_2 q_3,\; q'_3 q_1,\; q'_3 q_2,\; q'_3 q_3\,].
$$

:::definition[Four-dimensional solution family]
$X, Y, Z, W$ span the right null space of the stacked $5 \times 9$ matrix, computed by SVD or a pivoted QR factorisation.

$$
E = x X + y Y + z Z + W.
$$
:::

## Elimination

Substituting the family into the ten constraints gives ten cubic equations in $(x, y, z)$ over twenty monomials, ordered as

$$
\begin{aligned}
&x^3,\; y^3,\; x^2y,\; xy^2,\; x^2z,\; x^2,\; y^2z,\; y^2,\; xyz,\; xy, \\
&x\,[2],\; y\,[2],\; 1\,[3].
\end{aligned}
$$

Gauss-Jordan elimination with partial pivoting leaves rows $\langle a\rangle, \ldots, \langle j\rangle$, each with a leading one in one of the first ten columns, in order. Only the last six rows are needed, and they combine into three equations free of the leading monomials:

$$
\langle k\rangle = \langle e\rangle - z\langle f\rangle, \quad
\langle l\rangle = \langle g\rangle - z\langle h\rangle, \quad
\langle m\rangle = \langle i\rangle - z\langle j\rangle.
$$

:::definition[Determinant polynomial]
The three rows form a $3 \times 3$ matrix $B(z)$ with column degrees $[3], [3], [4]$ and null vector $(x, y, 1)^\top$. Its determinant $n(z)$ has degree ten.

$$
\begin{aligned}
p_1 &= B_{12}B_{23} - B_{13}B_{22}, \\
p_2 &= B_{13}B_{21} - B_{11}B_{23}, \\
p_3 &= B_{11}B_{22} - B_{12}B_{21}, \\
n(z) &= p_1 B_{31} + p_2 B_{32} + p_3 B_{33}.
\end{aligned}
$$
:::

Each real root $z$ of $n$ gives $x = p_1(z)/p_3(z)$, $y = p_2(z)/p_3(z)$, and one essential matrix. The roots are bracketed with Sturm sequences and refined by bisection, or taken as the real eigenvalues of the $10 \times 10$ companion matrix.

## Pose from an essential matrix

Take the SVD $E \sim U\,\mathrm{diag}(1,1,0)\,V^\top$ with $\det U > 0$ and $\det V > 0$, and let

$$
D = \begin{bmatrix} 0 & 1 & 0 \\ -1 & 0 & 0 \\ 0 & 0 & 1 \end{bmatrix}.
$$

The translation is $\mathbf{t} = \pm\mathbf{u}_3$, the third column of $U$. The rotation is $R_a = U D V^\top$ or $R_b = U D^\top V^\top$. Triangulating one correspondence selects the candidate, among the four, that places the point in front of both cameras.

## Procedure

:::algorithm[Five-point relative pose]
::input[Five calibrated correspondences $\mathbf{q}_i \leftrightarrow \mathbf{q}'_i$ in general position.]
::output[Up to ten triples $(E, R, \mathbf{t})$ with $\lVert\mathbf{t}\rVert = 1$.]

1. Stack the five rows $\tilde{\mathbf{q}}_i^\top$ and compute the null-space basis $X, Y, Z, W$.
2. Expand $\det E = 0$ and the trace equations into the $10 \times 20$ coefficient matrix.
3. Apply Gauss-Jordan elimination with partial pivoting to the first ten columns.
4. Form $B(z)$ from rows $\langle e\rangle$ to $\langle j\rangle$ and expand $n(z) = \det B(z)$.
5. Find the real roots of $n(z)$.
6. For each root, recover $x$ and $y$, assemble $E$, and decompose it into the cheirality-consistent $(R, \mathbf{t})$.
:::

# Implementation

Steps 1 to 3 in Python, with the cubic constraints expanded as coefficient tensors:

```python
import numpy as np

# Columns of the 10x20 matrix as exponents of (x, y, z).
MONOMIALS = [(3,0,0), (0,3,0), (2,1,0), (1,2,0), (2,0,1), (2,0,0), (0,2,1), (0,2,0),
             (1,1,1), (1,1,0), (1,0,2), (1,0,1), (1,0,0), (0,1,2), (0,1,1), (0,1,0),
             (0,0,3), (0,0,2), (0,0,1), (0,0,0)]

def reduced_system(q, qp):
    """q, qp: (5, 3) calibrated points. Returns the basis X, Y, Z, W and rows <e>..<j>."""
    Q = np.einsum('ni,nj->nij', qp, q).reshape(5, 9)
    B = np.linalg.svd(Q)[2][5:].reshape(4, 3, 3)
    levi = np.fromfunction(lambda i, j, k: (i - j) * (j - k) * (k - i) / 2, (3, 3, 3))
    det = np.einsum('ijk,ai,bj,ck->abc', levi, B[:, 0], B[:, 1], B[:, 2])
    eete = np.einsum('aij,bkj,ckl->abcil', B, B, B)          # E E^T E
    tre = np.einsum('akj,bkj,cil->abcil', B, B, B)           # tr(E E^T) E
    trace = (eete - 0.5 * tre).reshape(4, 4, 4, 9)
    coeff = np.concatenate([det[..., None], trace], axis=-1)
    M = np.zeros((10, 20))
    for abc in np.ndindex(4, 4, 4):                          # index 3 is the constant W
        M[:, MONOMIALS.index(tuple(abc.count(v) for v in range(3)))] += coeff[abc]
    return B, np.linalg.solve(M[:, :10], M[:, 10:])[4:]
```

Step 4 and the back-substitution of step 6 in Rust, taking the last ten columns of rows $\langle e\rangle$ to $\langle j\rangle$:

```rust
/// Coefficients of a polynomial in z, in ascending powers.
type Poly = Vec<f64>;

fn mul(a: &[f64], b: &[f64]) -> Poly {
    let mut c = vec![0.0; a.len() + b.len() - 1];
    for (i, x) in a.iter().enumerate() {
        for (j, y) in b.iter().enumerate() { c[i + j] += x * y; }
    }
    c
}

/// a + s b, for equal lengths.
fn axpy(a: &[f64], s: f64, b: &[f64]) -> Poly {
    a.iter().zip(b).map(|(x, y)| x + s * y).collect()
}

/// <e> - z <f>. Row layout: x z^2, x z, x | y z^2, y z, y | z^3, z^2, z, 1.
fn b_row(e: &[f64; 10], f: &[f64; 10]) -> [Poly; 3] {
    let col = |start: usize, len: usize| {
        let mut p = vec![0.0; len + 1];
        for k in 0..len {
            p[len - 1 - k] += e[start + k];
            p[len - k] -= f[start + k];
        }
        p
    };
    [col(0, 3), col(3, 3), col(6, 4)]
}

/// rows = <e>, <f>, <g>, <h>, <i>, <j>. Returns n(z) = det B(z) and [p1, p2, p3].
fn det_b(rows: &[[f64; 10]; 6]) -> (Poly, [Poly; 3]) {
    let b: [[Poly; 3]; 3] = std::array::from_fn(|r| b_row(&rows[2 * r], &rows[2 * r + 1]));
    let minor = |i: usize, j: usize|
        axpy(&mul(&b[0][i], &b[1][j]), -1.0, &mul(&b[0][j], &b[1][i]));
    let p = [minor(1, 2), minor(2, 0), minor(0, 1)];
    let t: [Poly; 3] = std::array::from_fn(|k| mul(&p[k], &b[2][k]));
    (axpy(&axpy(&t[0], 1.0, &t[1]), 1.0, &t[2]), p)
}

/// x and y at one real root z of n.
fn xy(p: &[Poly; 3], z: f64) -> (f64, f64) {
    let v: [f64; 3] = std::array::from_fn(|k| p[k].iter().rev().fold(0.0, |s, c| s * z + c));
    (v[0] / v[2], v[1] / v[2])
}
```

# Remarks

- Five points in two views generally leave several solutions, up to ten. Random synthetic configurations average 4.55 real roots and 2.74 hypotheses after cheirality. Further correspondences or a third view select one; five points in three views in general give a unique solution. An action-matrix variant replaces the degree-ten polynomial: it orders the twenty monomials by degree before the elimination, reads the $10 \times 10$ matrix of multiplication by $x$ from the reduced rows, and takes $(x, y, z)$ from the left eigenvectors. In noise-free double-precision tests it is reported to remove the large errors that the companion-matrix form shows in a few trials, while still assuming a non-zero coefficient of $W$.
- Coplanar scene points do not defeat the solver. With known intrinsics, two views of a plane admit two essential matrices, or one when the baseline is perpendicular to the plane. Cheirality separates the two unless all visible points are closer to one viewpoint than to the other.
- Both intrinsic matrices are required. In synthetic tests, the focal length had to be accurate to within 10 % for calibrated solving to pay off over uncalibrated methods.
- The translation is recovered only as a direction and requires a baseline; accuracy degrades as the baseline shrinks.
- The solver does not reject outliers. It serves as the hypothesis generator inside [RANSAC](/atlas/fischler-bolles-ransac); with more than five points, $X, Y, Z, W$ are the singular vectors of the four smallest singular values.
- For the choice against the linear method, see [When to choose Eight-Point over Five-Point](/atlas/fundamental-matrix-eight-point#when-to-choose-eight-point-over-five-point).

# References

1. D. Nistér. *An efficient solution to the five-point relative pose problem.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 2004. [doi:10.1109/tpami.2004.17](https://doi.org/10.1109/tpami.2004.17)
2. H. C. Longuet-Higgins. *A computer algorithm for reconstructing a scene from two projections.* Nature, 293:133–135, 1981. [doi:10.1038/293133a0](https://doi.org/10.1038/293133a0)
3. R. Hartley. *In Defense of the Eight-Point Algorithm.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 19(6):580–593, 1997.
4. M. A. Fischler, R. C. Bolles. *Random Sample Consensus: A Paradigm for Model Fitting with Applications to Image Analysis and Automated Cartography.* Communications of the ACM, 24(6):381–395, 1981. [dl.acm.org](https://dl.acm.org/doi/pdf/10.1145/358669.358692)
5. H. Stewénius, C. Engels, D. Nistér. *Recent developments on direct relative orientation.* ISPRS Journal of Photogrammetry and Remote Sensing, 60(4):284–294, 2006. [doi:10.1016/j.isprsjprs.2006.03.005](https://doi.org/10.1016/j.isprsjprs.2006.03.005)
