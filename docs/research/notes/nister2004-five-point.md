---
paper_id: nister2004-five-point
title: "An efficient solution to the five-point relative pose problem"
authors: ["D. Nistér"]
year: 2004
url: https://doi.org/10.1109/tpami.2004.17
created: 2026-12-26
relevant_atlas_pages: [epipolar-geometry, pose-estimation, fundamental-matrix-eight-point, longuet-higgins-eight-point, fischler-bolles-ransac, ransac, vins-mono, ptam]
---

Cache edition note: the cached PDF is the author's manuscript (17 A4 pages, two columns) of the TPAMI article, not the typeset journal version (the identification comes from the repository's download record; the PDF itself names no journal). Section, equation, figure and table numbers below refer to the cached manuscript.

# Setting

Relative pose of two calibrated perspective views from point correspondences. Inputs: at least five corresponding image points $q \leftrightarrow q'$ (homogeneous 3-vectors) in two views whose calibration matrices $K_1, K_2$ are known, so that the points can be premultiplied by $K_1^{-1}$ and $K_2^{-1}$ (§2). Outputs: every essential matrix consistent with five points (up to ten), and for each the rotation $R$ and a unit-length translation $t$ of the second camera $[R \mid t]$ relative to the first $[I \mid 0]$ (§3.1). The overall scale "can never be recovered solely from images" (§1).

Conventions (§2): camera matrices $K_1 [I \mid 0]$ and $K_2 [R \mid t]$; $[t]_\times$ is the skew-symmetric matrix with $[t]_\times x = t \times x$ (Eq. 1); $F \equiv K_2^{-\top} [t]_\times R K_1^{-1}$ (Eq. 2); $q'^\top F q = 0$ (Eq. 3); for calibrated points $q'^\top E q = 0$ with $E \equiv [t]_\times R$ (Eq. 4).

# Core idea

The five epipolar equations leave a four-dimensional linear family of candidate matrices, $E = xX + yY + zZ + W$. Requiring that the member of the family be a real essential matrix gives ten cubic equations in $(x, y, z)$. Gauss-Jordan elimination and a $3 \times 3$ determinant reduce them to one polynomial of degree ten in $z$, whose real roots give the candidate essential matrices. The paper's main use for the solver is as a hypothesis generator inside RANSAC (§1).

History as the paper gives it (§1): Kruppa showed at most eleven solutions; later work showed at most ten, with ten in general counting complex ones; Triggs builds a $60 \times 60$ sparse matrix reduced to a $20 \times 20$ eigenproblem; Philip derives a thirteenth-degree polynomial whose roots include the solutions; this paper refines Philip's elimination so that it "leads directly" to the tenth-degree polynomial.

# Claimed contributions

The paper has no enumerated list; these are the claims of the abstract, §1 and §7.

- C1: A five-point solver that computes the coefficients of a tenth-degree polynomial in closed form and then finds its roots (Abstract).
- C2: "It is the first algorithm well suited for numerical im-" plementation that also corresponds to the inherent complexity of the problem (Abstract).
- C3: A study of numerical precision, and of noise behaviour in minimal and over-determined cases, against 8-point, 7-point and 6-point methods (Abstract; §6).
- C4: Use in a preemptive-RANSAC structure-and-motion system over two or three views that runs in real time with low delay (Abstract; §5; §6.5).
- C5: A closed-form three-view (trifocal) Sampson approximation for scoring hypotheses, for which the paper says no such expression had been given before (§5; Appendix D).
- C6: A calibrated three-view RANSAC scheme that keeps working on planar scenes without detecting the degeneracy (§1; §5; §7).

# Algorithm

## Constraints

- Theorem 1 (§2): a real non-zero $3 \times 3$ matrix $F$ is a fundamental matrix iff $\det(F) = 0$ (Eq. 5).
- Theorem 2 (§2): a real non-zero $3 \times 3$ matrix $E$ is an essential matrix iff
$$E E^\top E - \tfrac{1}{2}\,\mathrm{trace}(E E^\top)\,E = 0 \qquad \text{(Eq. 6)}.$$
Its two non-zero singular values are equal.
- Both Eq. 5 and Eq. 6 are used. The Acknowledgement records that Eq. 5 contributes a constraint that is in general linearly independent of those from Eq. 6, despite the algebraic dependency expressed by Theorem 2. One equation from Eq. 5 plus nine from Eq. 6 gives the ten cubic constraints.

## Step 1: null space of the $5 \times 9$ matrix

Each correspondence gives $\tilde q^\top \tilde E = 0$ (Eq. 7) with
$$\tilde q = [q_1 q'_1,\; q_2 q'_1,\; q_3 q'_1,\; q_1 q'_2,\; q_2 q'_2,\; q_3 q'_2,\; q_1 q'_3,\; q_2 q'_3,\; q_3 q'_3]^\top \quad \text{(Eq. 8)},$$
$$\tilde E = [E_{11}, E_{12}, E_{13}, E_{21}, E_{22}, E_{23}, E_{31}, E_{32}, E_{33}]^\top \quad \text{(Eq. 9)}.$$
Stacking five rows gives a $5 \times 9$ matrix. Four vectors spanning its right null space correspond to $3 \times 3$ matrices $X, Y, Z, W$, and
$$E = xX + yY + zZ + wW \quad \text{(Eq. 10)}, \qquad w = 1.$$
SVD is the usual way; the paper calls a tailored QR factorisation much more efficient (§3.2.1): orthogonalise the five input vectors with pivoting, append the $9 \times 9$ identity, $[\tilde q_1 \cdots \tilde q_5 \mid I]^\top$ (Eq. 18), and continue the pivoted orthogonalisation until nine orthogonal vectors exist; the last four rows are the null-space basis.

With more than five points, $X, Y, Z, W$ are the four singular vectors with the four smallest singular values (§3).

## Step 2: expand the cubic constraints

Implementation device (§3.2.2): a function $o_1(p_i, p_j)$ multiplying two degree-one polynomials in $x, y, z$, and $o_2(p_i, p_j)$ multiplying a degree-two by a degree-one polynomial.
$$\det(E) = o_2(o_1(E_{12},E_{23}) - o_1(E_{13},E_{22}), E_{31}) + o_2(o_1(E_{13},E_{21}) - o_1(E_{11},E_{23}), E_{32}) + o_2(o_1(E_{11},E_{22}) - o_1(E_{12},E_{21}), E_{33}) \quad \text{(Eq. 19)}$$
$$(EE^\top)_{ij} = \sum_{k=1}^{3} o_1(E_{ik}, E_{jk}) \quad \text{(Eq. 20)}, \qquad \Lambda \equiv EE^\top - \tfrac{1}{2}\mathrm{trace}(EE^\top) I \quad \text{(Eq. 21)}$$
$$\Lambda_{ij} = (EE^\top)_{ij} - \tfrac{1}{2}\sum_{k=1}^{3}(EE^\top)_{kk}\ \ (i=j), \qquad \Lambda_{ij} = (EE^\top)_{ij}\ \ (i \neq j) \quad \text{(Eq. 22)}$$
$$(\Lambda E)_{ij} = \sum_{k=1}^{3} o_2(\Lambda_{ik}, E_{kj}) \quad \text{(Eq. 23)}$$
Eq. 6 is $\Lambda E = 0$; only the upper triangle of the symmetric $EE^\top$ and $\Lambda$ is needed.

## Step 3: Gauss-Jordan elimination of the $10 \times 20$ matrix

Gauss-Jordan elimination with partial pivoting on the ten equations gives a system $A$ (§3) with rows $\langle a\rangle \ldots \langle j\rangle$, each with a leading 1 in one of
$$x^3,\; y^3,\; x^2y,\; xy^2,\; x^2z,\; x^2,\; y^2z,\; y^2,\; xyz,\; xy$$
(in this column order), followed by the columns $x\,[2]$, $y\,[2]$, $1\,[3]$, where $[N]$ denotes a polynomial of degree $N$ in $z$. Rows $\langle a\rangle$ to $\langle d\rangle$ still have entries to the right of their pivot among the ten leading columns; the paper says elimination can be stopped four rows early (§3, §3.2.3).

## Step 4: the tenth-degree polynomial

$$\langle k\rangle \equiv \langle e\rangle - z\langle f\rangle,\qquad \langle l\rangle \equiv \langle g\rangle - z\langle h\rangle,\qquad \langle m\rangle \equiv \langle i\rangle - z\langle j\rangle \quad \text{(Eq. 11-13)}$$
These three rows form a $3 \times 3$ polynomial matrix $B(z)$ with columns $x\,[3]$, $y\,[3]$, $1\,[4]$. The vector $[x\; y\; 1]^\top$ is a null vector of $B$, so
$$\langle n\rangle \equiv \det(B) \quad \text{(Eq. 14)},$$
a polynomial of degree ten in $z$. Expansion by minors (§3.2.4):
$$p_1 = B_{12}B_{23} - B_{13}B_{22},\quad p_2 = B_{13}B_{21} - B_{11}B_{23},\quad p_3 = B_{11}B_{22} - B_{12}B_{21} \quad \text{(Eq. 24-26)}$$
$$\langle n\rangle \equiv p_1 B_{31} + p_2 B_{32} + p_3 B_{33} \quad \text{(Eq. 27)}, \qquad x = p_1(z)/p_3(z),\quad y = p_2(z)/p_3(z) \quad \text{(Eq. 28)}$$

## Step 5: real roots

- Recommended: Sturm sequences to bracket the roots, then root polishing. The Sturm chain of the degree-ten polynomial has eleven polynomials of degree zero to ten; evaluating it recursively costs 38 floating point operations plus 10 to count sign changes, against 20 to evaluate the polynomial (§3.2.5). The experiments "simply use 30 iterations of bisection" (§3.2.5), for guaranteed precision in fixed time with almost no control overhead.
- Alternative (§3): normalise so that $n_{10} = 1$ and take the eigenvalues of the $10 \times 10$ companion matrix with first row $[-n_9, -n_8, \ldots, -n_0]$ and ones on the subdiagonal (Eq. 15).

Sturm chain (Appendix A, assuming no multiple roots and non-zero remainders): $f_n = p$, $f_{n-1} = p'$ (Eq. 31-32); divide $f_i = q_i f_{i-1} + r_i$ with $q_i = k_i z + m_i$ and set $f_{i-2} = -r_i$; $f_0 = m_0$, $f_1 = k_1 z + m_1$ (Eq. 33-34); $f_i(z) = (k_i z + m_i) f_{i-1}(z) - f_{i-2}(z)$ for $i = 2..n$ (Eq. 35). With $s(z)$ the number of sign changes, the number of real roots in $[a, b]$ is $s(a) - s(b)$.

For each real root $z$: $x, y$ from Eq. 28, then $E$ from Eq. 10.

## Step 6: recover $R$ and $t$

With $D = \begin{bmatrix}0&1&0\\-1&0&0\\0&0&1\end{bmatrix}$ (Eq. 16), Theorem 3 (§3.1): let $E \sim U\,\mathrm{diag}(1,1,0)\,V^\top$ with $\det U > 0$ and $\det V > 0$; then $t \sim t_u = [u_{13}, u_{23}, u_{33}]^\top$ and $R = R_a = UDV^\top$ or $R = R_b = UD^\top V^\top$. The four candidates for the second camera are $P_A = [R_a \mid t_u]$, $P_B = [R_a \mid -t_u]$, $P_C = [R_b \mid t_u]$, $P_D = [R_b \mid -t_u]$. $P_C$ is the twisted pair of $P_A$ (one view rotated 180 degrees about the baseline), via
$$H_t = \begin{bmatrix} I & 0 \\ (-2v_{13}, -2v_{23}, -2v_{33}) & -1 \end{bmatrix} \quad \text{(Eq. 17)},$$
and $P_B$, $P_D$ are the reflections, via $H_r = \mathrm{diag}(1,1,1,-1)$.

Cheirality test on one triangulated point $Q$ from $([I \mid 0], P_A)$: $c_1 = Q_3 Q_4$, $c_2 = (P_A Q)_3 Q_4$. If $c_1 > 0$ and $c_2 > 0$, take $P_A$ and $Q$. If both are negative, apply $H_r$ (result $P_B$). If $c_1 c_2 < 0$, apply $H_t$ (giving $P_C$ and $H_t Q$); if then $Q_3 (H_t Q)_4 > 0$ stop, otherwise apply $H_r$ (result $P_D$). One point is enough to resolve the ambiguity.

Fast SVD of a true essential matrix (Appendix B): write $E = [e_a\; e_b\; e_c]^\top$ with column vectors $e_a, e_b, e_c$. Of $e_a \times e_b$, $e_a \times e_c$, $e_b \times e_c$ keep the largest; assuming it is $e_a \times e_b$: $v_c = (e_a \times e_b)/|e_a \times e_b|$, $v_a = e_a/|e_a|$, $v_b = v_c \times v_a$, $u_a = Ev_a/|Ev_a|$, $u_b = Ev_b/|Ev_b|$, $u_c = u_a \times u_b$; then $V = [v_a\, v_b\, v_c]$, $U = [u_a\, u_b\, u_c]$.

Triangulation of an ideal correspondence (Appendix C): $a = E^\top q'$, $b = q \times (\mathrm{diag}(1,1,0)\,a)$, $c = q' \times (\mathrm{diag}(1,1,0)\,Eq)$; planes $A = [a^\top\, 0]^\top$, $B = [b^\top\, 0]^\top$, $C = P^\top c$. With $d = a \times b$ (equal to $q$ for an ideal correspondence),
$$Q \sim [\, d^\top C_4,\; -(d_1C_1 + d_2C_2 + d_3C_3)\,]^\top \quad \text{(Eq. 36)}.$$
For non-ideal correspondences this finds the point on the ray of $q'$ that minimises the reprojection error in the first image; it handles points at infinity and is invariant to projective transformations of world space.

## Robust estimation (§5)

- Two views: draw many samples of five point tracks, run the solver on each, score all hypotheses with a robust measure over all tracks using preemptive scoring (Nistér, ICCV 2003), polish the best one by iterative refinement.
- Three or more views (preferred): for each five-track sample run the solver on the first and last view, triangulate the five points, solve the remaining view with any three-point calibrated pose algorithm, disambiguate its up to four solutions with the other two points, and use the reprojection errors of all five points in all views to keep one hypothesis per sample. The samples' solutions are then scored preemptively. This gives a unique solution even for perfectly coplanar points.
- Three-view score (Appendix D): with $d = \mathrm{diag}(1,1,0)Fa$, $z_\perp(\tilde c) = \tilde c \times d$, $w_-(\tilde b) = [0, 1, -\tilde b_2]^\top$, $w_|(\tilde b) = [1, 0, -\tilde b_1]^\top$, the function $g = [\tilde c^\top F \tilde a;\; \tilde a^i w_-(\tilde b)_j z_\perp(\tilde c)_k T_i^{jk};\; \tilde a^i w_|(\tilde b)_j z_\perp(\tilde c)_k T_i^{jk}]$ (Eq. 39) has a $3 \times 6$ Jacobian $J$; the squared Sampson error is $g^\top (JJ^\top)^{-1} g$ (Eq. 40) and, for Cauchy-distributed errors, the robust log-likelihood contribution is $\rho = \ln(1 + g^\top(JJ^\top)^{-1}g/\sigma^2)$ (Eq. 41).

# Assumptions

1. Hard: intrinsics of both views are known. A miscalibrated focal length degrades the result (§6.4, Fig. 15).
2. Hard: central perspective cameras; scene and cameras related by one rigid motion (the epipolar constraint of §2). The rigid-scene requirement is the note's inference; the paper does not discuss moving points beyond robust estimation of mismatches.
3. Hard for the translation: a baseline is needed; the results degrade at small baselines (§6.4, Fig. 13; the paper says baseline selection is important and leaves it out of scope, §6.5). Pure rotation is not discussed in the paper.
4. Soft: the five-point solver accepts more than five points through the four smallest singular vectors (§3).
5. Soft: exact data for the closed-form steps of Appendices B and C. The triangulation scheme may assume ideal correspondences because the recovered $E$ guarantees intersection for the five pairs of rays (§3.2.6).
6. Soft: outliers are handled by the surrounding RANSAC, not by the solver.

# Failure regime

- **Multiple solutions.** Two views and five points give up to ten solutions; Fig. 6 shows a five-point example with ten distinct physically valid ones (two cases in $10^7$ random trials). Disambiguation needs more points or a third view. The paper says five points in three views "in general yield a unique solution", with or without planarity (§6.2).
- **Planar scenes, two views.** With known intrinsics there are two solutions for $E$ unless the baseline is perpendicular to the plane (then one). Cheirality resolves this unless all visible points are closer to one viewpoint than to the other; in that case the false solution is the true one with that view reflected across the plane and then twisted (§4). The solver itself is "essentially unaffected by the pla-" nar degeneracy (§4).
- **Forward motion.** For forward motion in the harder default setting the 5-point method is no longer the most accurate non-iterative method; in the least-squares case the 8-point method is clearly better (§6.4, Figs. 9, 11, 14). The paper suggests combining 5-point and 8-point methods (§6.4, §7).
- **Rotation.** The 5-point method is weaker than the others at determining rotation, though all rotation errors are hundredths of a degree (§6.4, Fig. 10).
- **Calibration error.** To gain anything over uncalibrated methods the focal length should be within 10 % (§6.4). With inaccurate calibration the uncalibrated methods do better under easy conditions (Fig. 15). Fig. 17 shows reconstructions that unfold for too small an assumed focal length and vice versa.
- **Near-planar uncalibrated alternatives.** The 6-point method, although calibrated, does not enforce the intrinsic constraints fully and fails on planar scenes (§4, §6.4).

# Numerical sensitivity

- All accuracy tests of §6.1 are in double precision. The paper reports no single-precision study.
- Root finding dominates the noise-free numerical error: 30 bisection iterations give median errors near $10^{-10}$, companion-matrix eigenvalues near $10^{-14}$; replacing QR by SVD in Step 1 barely changes anything (Figs. 1-4, table below).
- Error measure (Eq. 29): $\min_i \min\left(\left\| \hat E_i/\|\hat E_i\| - E/\|E\| \right\|, \left\| E/\|E\| + \hat E_i/\|\hat E_i\| \right\|\right)$.
- Pivoting is used in the orthogonalisation (Step 1) and in Gauss-Jordan elimination (Step 3).
- Coordinate normalisation is stated to be crucial for the 5-, 6-, 7- and 8-point algorithms in all but the minimal cases; all tests work in the calibrated coordinate system (§6.4).

# Reported results

## Numerical accuracy ($10^5$ random tests, double precision; Figs. 1-4 captions)

| Step 1 | Step 5 | median error, generic / planar | share above $10^{-6}$, generic / planar |
|---|---|---|---|
| QR | Sturm + polishing | $1.2\cdot10^{-10}$ / $1.6\cdot10^{-10}$ | 0.1 % / 0.5 % |
| SVD | Sturm + polishing | $1.2\cdot10^{-10}$ / $1.5\cdot10^{-10}$ | 0.1 % / 0.6 % |
| QR | companion matrix | $1.6\cdot10^{-14}$ / $4.4\cdot10^{-14}$ | 0.1 % / 0.6 % |
| SVD | companion matrix | $1.7\cdot10^{-14}$ / $4.5\cdot10^{-14}$ | 0.1 % / 0.6 % |

## Number of solutions (§6.2, Table 2)

| count | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| real roots (Step 5) | 0 | . | 0.12 | . | 0.50 | . | 0.36 | . | 0.15 | . | 4.9e-4 |
| hypotheses after cheirality (Step 6) | 4.2e-6 | 0.17 | 0.28 | 0.29 | 0.17 | 5.8e-2 | 2.5e-2 | 1.5e-3 | 6.6e-4 | 1.5e-6 | 2e-7 |

Values are fractions of trials, as printed ("." is as printed in the odd columns). Average real roots 4.55 ($10^5$ random configurations); average hypotheses 2.74 ($10^7$ configurations).

**The real-root row is internally inconsistent.** Its entries sum to 1.13 and imply a mean of 5.60, against the stated 4.55; rounding does not explain this. Note's inference: the 0.15 at eight roots is probably a misprint for about 0.015 (sum about 1.0, mean about 4.5), although Fig. 5 also plots 0.15. Do not quote the 0.15 without this caveat. The after-cheirality row agrees with its mean of 2.74.

## Timing

- Table 3, per step, on a 550 MHz machine with optimised platform-independent code: Step 1 8 µs, Step 2 12 µs, Step 3 23 µs, Step 4 14 µs, Step 5 6 µs per root, Step 6 8 µs per root, three-point pose 5 µs per root; mean two-view 121 µs, mean three-view 134 µs. Including overhead the two- and three-view functions take 110-140 µs and 120-180 µs; hypothesis generation for 500 RANSAC samples takes 60 ms and 67 ms.
- Table 4, system components per $720 \times 240$ video frame on a 550 MHz machine: feature detection 30 ms; matching 34 / 45 / 160 ms at disparity range 3 / 5 / 10 % of the image dimensions; structure and motion 50 ms.
- §6.3: the whole system including overhead runs at 26 frames per second on average on a 2.4 GHz machine with a 3 % disparity range, using MMX code for feature detection and matching.

## Noise experiments (synthetic, §6.4)

Default parameters (Table 5), with distance to the scene volume as the unit: depth 0.5, baseline 0.1, image $352 \times 288$ (CIF), noise standard deviation 1 pixel, field of view 45 degrees. Easy conditions: depth 2, baseline 0.3. The measured quantity is mostly the translation-direction error. Minimal cases use the smallest number of points giving a unique solution (6, 6, 8, 8 points for the 5-, 6-, 7-, 8-point methods), plot the lower quartile of the error, 1000 trials per data point; least-squares cases plot the mean, 100 trials. "5R" and "7R" are RANSAC with a robust Bayesian cost followed by iterative refinement (with intrinsic constraints for 5R, without for 7R).

- Easy conditions: all methods do well; the 5-point advantage for sideways motion is already visible (Fig. 8).
- Default conditions, sideways motion: the 5-point method "significantly outperforms" the other non-iterative methods, which are "virtually useless" (§6.4, Fig. 9). Read from Fig. 9A, approximate: minimal case at 1 pixel noise about 12 degrees for 5-point against about 40-45 degrees for the others.
- Default conditions, forward motion: the order changes (Fig. 9B, 9D).
- Varying number of points (Fig. 11), baseline (Fig. 13) and scene depth (Fig. 14): for sideways motion on shallow scenes the 5-point method is the only non-iterative method of any use.
- Real data (§6.5): turntable and handheld sequences, a 160 m corridor, aerial video; intrinsics for Fig. 16 from Zhang's method; bundle adjustment only over groups of three views (Fig. 16). These are qualitative reconstructions without ground-truth error figures.

# Applicability

- Use when: intrinsics are known and relative pose is needed from two or three views, especially inside RANSAC, for sideways motion (above all on shallow scenes) and for planar scenes.
- Don't use when: intrinsics are unknown or poor (use a 7- or 8-point method); forward motion with many clean points, where the paper finds the 8-point method better.
- Compared against: linear 8-point, 7-point, Philip's 6-point scheme, and the iterative 5R and 7R pipelines (§6.4).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| fundamental-matrix-eight-point | "forward motion. If one had to pick a winner overall between" the non-iterative methods it would be the 5-point method; the 8-point method "performs very well on forward but very" poorly on sideways motion (§7) | compared_with | medium | The paper's 8-point baseline is the linear method run on calibrated coordinates, with the essential constraints (Eq. 6) enforced by SVD (§6.4); it cites Hartley 1997 as the defence of the linear method. Synthetic tests. Rule A does not apply: the 8-point method also works uncalibrated and wins on forward motion. |
| longuet-higgins-eight-point | The 8-point method "was introduced to the computer vision community by [20]" and "yields a unique solution" (§6.4) | none | medium | That page is `quality: historical`; a `compared_with` edge is not placed on it. The comparison goes through the normalised eight-point page. |
| fischler-bolles-ransac | "rithm is as a hypothesis generator within a random sample" consensus scheme (§1) | none (data-flow) | high | RANSAC wraps the solver; the solver is not built from it. |
| Philip 1996 (not registered) | "a refinement of this. A better elimination that leads directly" to the tenth-degree polynomial (§1) | none (no id, no page) | high | Would be `extended_by` from Philip's method to this one if a Philip page ever existed. |
| kneip-p3p, lambda-twist-p3p | The third view is solved by "any 3-point calibrated perspective" pose algorithm (§5) | none (data-flow) | high | Generic component. Neither solver is cited; for the three-point problem the paper cites Haralick et al. 1994 [11]. |
| zhang-planar-calibration | Intrinsics for the Fig. 16 experiment were calibrated with Zhang's method (§6.5) | none (data-flow) | high | Upstream calibration step only. |
| hartley-sturm-triangulation | Global L2 minimisation in two views needs a sixth-degree polynomial, cited to Hartley and Zisserman (Appendix C) | none (data-flow) | medium | The paper uses its own ideal-correspondence triangulation instead. |

# Connections

- Builds on: longuet-higgins1981-eight-point, hartley1997-eight-point, fischler1981-ransac (all cited); Philip 1996, Kruppa 1913, Demazure 1988, Faugeras and Maybank 1990, Triggs 2000 (cited, not registered).
- Enables: preemptive-RANSAC visual odometry (the paper's §6.5 system). Later users recorded in their own notes: klein2007-ptam, qin2018-vins-mono.
- Refutes / supersedes: none stated.

# Atlas update plan

Relations below are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: nister-five-point
Type: algorithm
Category: geometry
Primary source: this paper (references: fischler1981-ransac, hartley1997-eight-point, longuet-higgins1981-eight-point)

- Goal: $R$ and unit $t$ between two calibrated views from five correspondences; up to ten solutions.
- Algorithm: `:::definition` of the essential-matrix constraints (Eq. 4-6); six steps as above (null space, constraint expansion, Gauss-Jordan on $10 \times 20$, $\det B(z)$, real roots, $R,t$ with cheirality).
- Implementation: the $\det B$ step and back-substitution (Eq. 24-28), or the null-space plus constraint expansion (Eq. 19-23); note the companion-matrix alternative to Sturm bisection.
- Remarks: solution-count statistics (mind the inconsistent real-root row); planar scenes; sideways against forward motion; calibration accuracy (within 10 % in focal length); 550 MHz timings with their conditions; multiple solutions need a third view or more points.
- Proposed relation (unconfirmed): `compared_with` `fundamental-matrix-eight-point`, confidence medium, caution "Synthetic tests in the five-point paper: 5-point is far better for sideways motion, above all on shallow scenes; the calibrated linear 8-point is better for forward motion." The `## When to choose` section belongs on the older page (`fundamental-matrix-eight-point`, 1997); both research notes exist.
- References: this paper.

## UPDATE: epipolar-geometry
Section: Mathematical Description, "Estimation"; Numerical Concerns, "Degenerate configurations"
- Replace the five-point sentence, which is attributed to Longuet-Higgins 1981, with: five correspondences give a four-dimensional null space; $\det E = 0$ and $EE^\top E - \tfrac12\mathrm{tr}(EE^\top)E = 0$ give ten cubic equations; elimination yields a degree-ten polynomial with at most ten real solutions (Nistér 2004).
- State that coplanar points, which defeat estimation of $F$, do not defeat the calibrated five-point solver (at most a two-fold ambiguity from two views).
- Add the paper to `sources.references`.

## UPDATE: pose-estimation
Section: Numerical Concerns; Where it appears
- Cite this paper for "the minimal relative-pose solver is the five-point algorithm", add that it returns up to ten candidates, and link the new page.

## UPDATE: fundamental-matrix-eight-point
Section: new `## When to choose` section (only if the relation is confirmed)
- Uncalibrated, or forward motion with many points: eight-point. Calibrated with sideways motion (above all on shallow scenes) or with planar scenes: five-point inside RANSAC (§4, §6.4, §7).

## UPDATE: longuet-higgins-eight-point
Section: none required
- No edit proposed; the historical page stays trimmed.

# Provenance

- Equations 1-6: §2 (Theorems 1 and 2). Eq. 7-15: §3 (matrix $A$, matrix $B$ and companion matrix are displays there). Eq. 16-17 and the cheirality test: §3.1. Eq. 18-28: §3.2.1-3.2.4. Root extraction: §3.2.5. SVD and triangulation remarks: §3.2.6. Planar degeneracy and Table 1: §4. Preemptive RANSAC: §5. Eq. 29 and Figs. 1-4: §6.1. Table 2, Fig. 5, Fig. 6: §6.2. Tables 3-4: §6.3. Table 5, Figs. 7-15, Eq. 30: §6.4. Figs. 16-23: §6.5. Appendix A: Eq. 31-35. Appendix B: fast SVD. Appendix C: Eq. 36. Appendix D: Eq. 37-41.
- 6-point baseline (§6.4, Eq. 30): with $x = 0$, the nine constraints of Eq. 6 give a $9 \times 10$ system in $[y^3, y^2z, yz^2, z^3, y^2, yz, z^2, y, z, 1]$; $y = v_8/v_{10}$, $z = v_9/v_{10}$. The 7-point baseline sets $x = y = 0$ and solves a cubic from Eq. 5; the 8-point baseline sets $x = y = z = 0$.
- Equations, tables and figure captions were read from rendered PDF pages; `pdftotext` interleaves the two columns. Quoted fragments are kept to single extraction lines.
