---
paper_id: stewenius2006-relative-orientation
title: "Recent developments on direct relative orientation"
authors: ["H. Stewénius", "C. Engels", "D. Nistér"]
year: 2006
url: https://doi.org/10.1016/j.isprsjprs.2006.03.005
created: 2027-01-01
relevant_atlas_pages: [nister-five-point, fundamental-matrix-eight-point, epipolar-geometry, pose-estimation, fischler-bolles-ransac]
---

Cache edition note: the cached PDF is an author manuscript, not the typeset journal version. It is 17 A4 pages and its first page reads "Preprint submitted to Elsevier Science", dated 9 January 2006. The published article is ISPRS Journal of Photogrammetry and Remote Sensing 60(4), pp. 284-294, 2006 (11 pages, DOI record). Title and the three authors agree with the bibliographic record. The two texts have not been compared. Page, section, equation and figure numbers below refer to the manuscript.

# Setting

Relative orientation of two calibrated views from point correspondences: estimate the relative rotation and the translation direction (§1). The minimal number of correspondences is five; the solver returns up to ten real solutions for five points and also accepts more points (Abstract). Input correspondences $q \leftrightarrow q'$ are homogeneous image points; the epipolar constraint is $q'^\top F q = 0$ (Eq. 1), and in calibrated coordinates $F$ specialises to the essential matrix $E$ (§2). The paper does not spell out the recovery of $R$ and $t$ from $E$; it calls it a standard operation and cites the Manual of Photogrammetry (§2).

# Core idea

A new version of Nistér's five-point solver. The five-point family $E = xE_1 + yE_2 + zE_3 + E_4$ and the ten cubic constraints are the same; after Gauss-Jordan elimination of the $10 \times 20$ coefficient matrix the ten rows are a Gröbner basis of the constraint ideal, so a $10 \times 10$ action matrix for multiplication by $x$ can be read off from them. Its eigenvectors give $(x, y, z)$ at all solutions at once. This replaces the construction and root finding of a degree-ten univariate polynomial.

# Claimed contributions

- C1: A new version of the five-point algorithm, derived with Gröbner bases. "This paper presents a novel version of the five-point relative orientation algorithm" (Abstract).
- C2: Better numerical stability than the previous version. "We compare it to the previous version and show that the new version" "is more numerically stable." (§1).
- C3: Comparison with the other direct methods (previous five-point, two six-point, seven-point, eight-point). "It is shown that the five-point method is" "superior in most cases among the direct methods." (Abstract).
- C4: An explanation that is easier to implement, with Matlab code. The conclusions call it "a systematic and straight-forward and easily explained" solution (§7; Abstract).

# Algorithm

## Constraints (§2)

Rank constraint (Theorem 1, Eq. 2), a necessary condition for a fundamental matrix:

$$
\det(F) = 0.
$$

Trace constraint (Theorem 2, Eq. 3): a real non-zero $3 \times 3$ matrix $E$ is an essential matrix if and only if

$$
2EE^\top E - \mathrm{trace}(EE^\top)E = 0.
$$

The paper adapts it from Stefanovic (1973), Demazure (1988), Maybank (1993) and Philip (1996), and states that fewer equations could be used but that this makes the problem harder and more unstable.

## Gröbner-basis tools (§3)

Monomials are ordered by degree, highest first, and within a degree lexicographically. For polynomials $\{p_i\}$ the ideal is $\{\sum \beta_i p_i \mid \beta_i \in \mathbb{C}[x_1, \ldots, x_n]\}$ (Eq. 4). A Gröbner basis $G$ is a set of polynomials in the ideal such that every leading term of the ideal is divisible by the leading term of some member of $G$. With basis monomials of the quotient ring collected in $\mathbf{u}(\mathbf{x}) = [u_1(\mathbf{x}) \ldots u_N(\mathbf{x})]^\top$ (Eq. 5), the action matrix $A_f$ of multiplication by a polynomial $f$ satisfies on the solution set $V$

$$
f(\mathbf{x})\,\mathbf{u}(\mathbf{x})^\top v = \mathbf{u}(\mathbf{x})^\top A_f v \quad \forall v,\ \forall \mathbf{x} \in V \quad (6), \qquad f(\mathbf{x})\,\mathbf{u}(\mathbf{x})^\top = \mathbf{u}(\mathbf{x})^\top A_f \quad (7).
$$

So $\mathbf{u}(\mathbf{x})$ at a solution is a left eigenvector of $A_f$ with eigenvalue $f(\mathbf{x})$.

## The five-point solver (§4)

1. **Null space.** The five epipolar constraints are linear in the entries of $E$. An orthogonal basis $E_1, \ldots, E_4$ of the four-dimensional null space is computed by SVD. With more than five points, the four singular vectors of the four smallest singular values are used. (The paper does not give the layout of the linear system. With row-major $\mathrm{vec}(E)$, the row of one correspondence is the row-major vector of $q' q^\top$; this is a convention of this note.)
2. **Parameterisation** (Eq. 8), with $w = 1$:

$$
E = xE_1 + yE_2 + zE_3 + wE_4 .
$$

3. **Ten cubic equations.** Insert $E$ into Eq. 2 (one equation) and Eq. 3 (nine). The monomial vector, as printed (Eq. 9, called GrLex with $x > y > z$), is

$$
X = [x^3, x^2y, x^2z, xy^2, xyz, xz^2, y^3, y^2z, yz^2, z^3,\; x^2, xy, xz, y^2, yz, z^2, x, y, z, 1]^\top,
$$

and the equations are $MX = 0$ with $M$ of size $10 \times 20$ (Eq. 10). The rows are linearly independent in general.

4. **Gauss-Jordan elimination** (Eq. 11):

$$
[\,I \;\; B\,]\,X = 0,
$$

with $I$ the $10 \times 10$ identity and $B$ a $10 \times 10$ matrix. These ten equations are a Gröbner basis: only ten monomials are not divisible by any leading monomial.

5. **Action matrix.** For multiplication by $x$. The solutions are read from the eigenvectors of $A_x^\top$ after normalising the last element to 1. The paper prints the Matlab code (p. 9):

```matlab
B = M(:,1:10)\M(:,11:20);
At = zeros(10);
At = -B([1 2 3 5 6 8], :);
At(7,1) = 1;
At(8,2) = 1;
At(9,4) = 1;
At(10,7) = 1;
[V,D] = eig(At);
SOLS =   V(7:9,:)./(ones(3,1)*V(10,:));
```

6. **Back-substitution.** Each column of `SOLS` is $(x, y, z)$; $E$ follows from Eq. 8 with $w = 1$.

## Print inconsistency between Eq. 9 and the Matlab code

In the manuscript the code does not match the monomial order of Eq. 9. The analysis here is this note's, not the paper's; whether the published article has the same text has not been checked.

- The row selection `[1 2 3 5 6 8]` and the entry `At(9,4)` are correct when the columns of $M$ are in **graded reverse lexicographic** order:
  $x^3, x^2y, xy^2, y^3, x^2z, xyz, y^2z, xz^2, yz^2, z^3,\; x^2, xy, y^2, xz, yz, z^2,\; x, y, z, 1$.
  The basis is then $(x^2, xy, y^2, xz, yz, z^2, x, y, z, 1)$, and $x$ times its first six elements gives the leading monomials of rows 1, 2, 3, 5, 6, 8.
- With the order printed in Eq. 9 (basis $x^2, xy, xz, y^2, yz, z^2, x, y, z, 1$), the code must instead read `At = -B([1 2 3 4 5 6], :)`, `At(7,1) = 1`, `At(8,2) = 1`, `At(9,3) = 1`, `At(10,7) = 1`; the read-out line is unchanged.
- Eq. 9 with the printed code does not solve the problem. Either of the two consistent pairs does (checked numerically on random exact correspondences while writing this note).

## The other methods compared (§5)

Each method parameterises the null space of the $N$ linear constraints as $F = x_0 F_0 + \sum_{i=1}^{8-N} x_i F_i$ (Eq. 12). The manuscript says "x0 is set to zero"; this appears to be a slip for one, since $x_0 = 0$ would remove $F_0$ (not checked in the published article).

- Previous five-point (Nistér 2004): tenth-degree polynomial, roots by eigen-decomposition of a companion matrix. The paper states this is more reliable than the faster Sturm-sequence bracketing of that paper.
- Six-point of Pizarro et al. (2003): nine equations of Eq. 3 composed into a $9 \times 10$ matrix, four rows for the four largest singular values selected, sixth-degree polynomial; up to six solutions (§1).
- Linear six-point of Philip (1998): the same $9 \times 10$ matrix solved linearly.
- Seven-point: Eq. 2 gives a cubic; up to three solutions.
- Eight-point: linear solve.

# Reported results

## Numerical precision, noise-free (§6.1)

Error measure (Eq. 13), over the estimates $\hat E_i$ against the true $E$:

$$
\min_i \min\left( \left\| \frac{\hat E_i}{\|\hat E_i\|} - \frac{E}{\|E\|} \right\|,\ \left\| \frac{E}{\|E\|} + \frac{\hat E_i}{\|\hat E_i\|} \right\| \right).
$$

Setup: 50000 minimal sets per case, double precision. First camera at the origin, scene points uniform in a block in front of it; scene distance 2, scene width 2 (field of view about 53 degrees), scene depth 2 for non-planar scenes, baseline 0.2, second camera oriented towards the centroid of the points.

- Sideways motion, non-planar (Fig. 2): median error $1.9466\cdot10^{-14}$ previous, $1.6351\cdot10^{-14}$ new.
- Sideways motion, planar (Fig. 3) and forward motion, non-planar (Fig. 4): histograms only.
- The text states that the previous method has a tail of a small number of substantial errors which the new method eliminates; the largest error "in that set" is below $10^{-5}$ for the new method; mean error about $10^{-5}$ for the previous method and below $10^{-10}$ for the new one. The text does not say which of Figs. 2-4 these mean values belong to.

## Under noise (§6.2)

Default: the geometry above plus Gaussian noise of standard deviation one pixel in a $2000 \times 2000$ image. Measure: angle of translational error; each data point is the median of 5000 samples (the error distributions of Fig. 6 use 10000 samples, sideways motion; Figs. 6 and 7 are sideways motion only). Minimal sets (5, 6, 7 or 8 points) and sets of 50 points.

- Number of points (Fig. 5): five-point, six-point and eight-point benefit most from additional points, seven-point somewhat. The seven-, eight- and linear six-point methods have a bias towards forward motion, which partly accounts for their improvement there. The linear six-point solver does not use additional points well and is dropped from the later non-minimal tests.
- Failure rate (Fig. 7) is the percentage of instances that give no solution with translational error below a threshold. In the minimal case the five-point method is "clearly the best choice" for RANSAC hypotheses; with 50 points the five-, six- and eight-point methods are comparable.
- Noise level (Fig. 8, up to one pixel): the five-point method is generally least affected; the seven- and eight-point forward bias is most visible in the forward non-minimal case.
- Scene depth (Fig. 9): five- and six-point remain stable, seven- and eight-point fail for a planar scene; in the sideways 50-point case the six-point method is unstable in the near-planar range.
- Baseline (Fig. 10): five-point generally gives the least translational error, except in the forward non-minimal case. Differences shrink at larger base-to-depth ratios. The other experiments use about 0.1 to 1; the paper says many photogrammetric applications aim for 0.5 to 1.

## Real example (§6.3)

One turntable sequence; the five-point method inside RANSAC followed by local bundle adjustment recovers the circular camera path without a circularity constraint (Fig. 11). No quantitative figures.

## Timing

The paper reports no run times.

# Assumptions

1. Calibrated pinhole cameras: correspondences in calibrated coordinates (hard).
2. At least five correspondences; outliers are handled outside the solver by hypothesise-and-test (§1) (hard).
3. $w \neq 0$ in Eq. 8, i.e. the solution has a non-zero component along $E_4$. The paper names this a weakness of the scheme.
4. The ten rows of $M$ are linearly independent ("in general", §4), so that the leading $10 \times 10$ block can be eliminated.

# Failure regime

- $w = 0$ at a solution: the parameterisation cannot express it. The paper's remedy is to normalise the solution to 1 instead, which doubles the number of solutions (§4).
- Planar and critical-surface scenes do not defeat the five-point method: it returns its usual set of solutions with the true one among them (§1). It does not by itself single out the true one.
- The translation-error results are synthetic; in the forward-motion non-minimal case the five-point method is not the most accurate (Fig. 10).
- The paper does not discuss zero baseline (pure rotation).

# Numerical sensitivity

- The initial SVD null space is described as numerically stable; additional points affect only this step (§6.1).
- All precision figures are in double precision. Single precision is not discussed.
- Relative to the companion-matrix form of the previous solver, the gain is mainly in the tail of the error distribution; the median differs little in the one case where both are printed (Fig. 2).
- Pivoting and eigen-solver choices are not discussed beyond the Matlab code.

# Applicability

- Use when: calibrated relative pose from five points, in particular as a RANSAC hypothesis generator, including planar or near-planar scenes; an eigen-solver is available.
- Don't use when: intrinsics are unknown (seven- or eight-point methods need only a pinhole model).
- Compared against: Nistér 2004 five-point, six-point methods of Pizarro et al. and Philip, seven-point, eight-point.
- The paper recommends bundle adjustment as the final stage unless constraints such as real time forbid it (§1).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| nister-five-point | "We compare it to the previous version and show that the new version" "is more numerically stable." (§1) | none (same algorithm, reference on the page) | high | Would be `alternative_formulation_of` (same problem, different solving step) if this version had its own page. |
| fundamental-matrix-eight-point | "find that the five-point method is superior among all the direct meth-" (§1; the sentence continues "ods for minimal cases") and "method provides the" "most consistent results among the direct methods also at using many points." (§1) | compared_with (the edge already exists on that page) | medium | Corroborates the existing `compared_with` → `nister-five-point`. Limit: in the forward non-minimal case the five-point method is not the most accurate (Fig. 10). |
| longuet-higgins-eight-point | "eight points lead" "to a linear solve for a unique solution" (§1) | none | medium | Historical page; comparison goes through the normalised eight-point page. |
| fischler-bolles-ransac | "They" "have also proven very effective as hypothesis generators" (§1) | none (data-flow) | high | RANSAC wraps the solver. |
| Pizarro et al. 2003, Philip 1996/1998, Kruppa 1913 (not registered) | "To the best of" "our knowledge, there is only one other direct method apart from the five-point" (§1, on the six-point method of Pizarro) | none (no id, no page) | high | No Atlas page. |

# Connections

- Builds on: nister2004-five-point, longuet-higgins1981-eight-point, fischler1981-ransac, triggs2000-bundle-adjustment (all cited); Kruppa 1913, Faugeras and Maybank 1990, Philip 1996 and 1998, Demazure 1988, Pizarro et al. 2003, Cox et al. (cited, not registered).
- Enables: action-matrix solver generation; kukelova2008-minimal-solvers takes this five-point solver as the original solver in its template-size comparison.
- Refutes / supersedes: none stated. The paper presents an improved version of the five-point solver, not a different problem solution.

# Atlas update plan

**Judgement: reference on existing pages, no page of its own.** Reasons: problem, inputs, outputs, null-space parameterisation and constraints are those already on `nister-five-point`; the difference is confined to how the eliminated system is solved (action matrix instead of a degree-ten polynomial), with a numerical-precision comparison. A separate page would duplicate the Goal and most of the Algorithm section. The paper can also serve as one of the sources of a concept page on Gröbner-basis minimal solvers (proposed in the note on kukelova2008-minimal-solvers).

No relation is confirmed, so no `Relations:` line is recorded.

## UPDATE: nister-five-point
Section: Algorithm, Elimination; Remarks; References
- Add the action-matrix root extraction as an alternative to the determinant polynomial: $[I\ B]X = 0$, $10 \times 10$ action matrix of multiplication by $x$, eigenvectors give $(x, y, z)$.
- If the Matlab lines are reused, use a monomial order and row indices that agree (see the section on the print inconsistency above).
- Remarks: in noise-free double-precision tests the paper reports that the action-matrix version eliminates the larger errors of the companion-matrix version of the original (§6.1); state the setup, and do not extend the $10^{-5}$ bound to all three test cases, since the text does not say which set it describes.
- Remarks: limitation $w \neq 0$.
- Add this paper to `sources.references` and References.

## UPDATE: fundamental-matrix-eight-point
Section: When to choose Eight-Point over Five-Point
- Optional second source for the comparison: minimal case, five-point is best; 50 points, five-, six- and eight-point comparable (Figs. 6-7, sideways); forward non-minimal, five-point not the most accurate (Fig. 10). Same research group as the existing evidence, so not independent.

## UPDATE: epipolar-geometry
Section: Mathematical Description, Estimation
- No change needed in the five-point sentence; optionally mention that the ten solutions can also be obtained from an action matrix.

# Provenance

- Edition, date: p. 1. Published page range and volume: DOI record for 10.1016/j.isprsjprs.2006.03.005, not the PDF.
- Problem statement, history of solution counts (Kruppa: at most eleven; Faugeras and Maybank: at most ten; Philip: degree thirteen; Nistér: degree ten): §1, pp. 2-4.
- Eqs. 1-3, Theorems 1-2: §2, pp. 5-6.
- Eqs. 4-7: §3, pp. 6-7.
- Eqs. 8-11, Matlab code, $w \neq 0$ weakness: §4, pp. 7-9.
- Eq. 12 and method list: §5, pp. 9-10.
- Eq. 13, setup, Figs. 2-4: §6.1, pp. 10-12.
- Noise experiments, Figs. 5-10: §6.2, pp. 12-14.
- Real example, Fig. 11, conclusions: §6.3, §7, p. 15.
- Print inconsistency: derived in this note from Eq. 9 and the code on p. 9.
