---
paper_id: fitzgibbon1999-ellipse
title: "Direct least square fitting of ellipses"
authors: ["A. W. Fitzgibbon", "M. Pilu", "R. B. Fisher"]
year: 1999
url: https://microsoft.com/en-us/research/wp-content/uploads/2016/02/ellipse-pami.pdf
created: 2026-12-13
relevant_atlas_pages: [svd-null-space, ransac]
---

# Setting

**Problem class:** fitting an ellipse (not a general conic) to scattered 2D points, by least squares on the algebraic distance. Source: Abstract, §1.

**Inputs:** N segmented data points x_i = [x_i, y_i]. The paper calls them "segmented data" (§1) and "scattered data" (Abstract). No image-level preconditions. No noise model is assumed beyond the isotropic Gaussian noise used in the experiments (§4.2, §4.3).

**Outputs:** the six-vector a = [a b c d e f]^T of the conic F(a; x) = a·x = ax² + bxy + cy² + dx + ey + f = 0, with x = [x² xy y² x y 1]^T (Eq. 1, §2). The parameters are determined only up to a nonzero scale (any multiple represents the same conic, §2); the constraint aᵀCa = 1 fixes the scale up to sign. The returned conic is always an ellipse (Theorem 1, §3). The coefficients refer to the input coordinate frame (note's remark). The paper gives no geometric (semi-axes, centre, angle) conversion formulas.

# Core idea

The ellipse constraint is b² − 4ac < 0. The paper says this inequality is hard to impose directly, because Kuhn-Tucker conditions do not guarantee a solution (§3). Because a conic's parameters have free scale, the scaling is absorbed into an equality constraint 4ac − b² = 1 (§3). This is a quadratic form aᵀCa = 1 (Eq. 4), where C is a 6×6 matrix with only three nonzero entries: C(1,3) = C(3,1) = 2 and C(2,2) = −1 (Eq. 4).

The problem becomes: minimise E = ‖Da‖² subject to aᵀCa = 1 (Eq. 5). D is the N×6 design matrix with rows x_iᵀ. The Lagrangian conditions are 2DᵀDa − 2λCa = 0 and aᵀCa = 1 (Eq. 6). With S = DᵀD (the scatter matrix) they become the generalised eigenproblem Sa = λCa (Eq. 7) with aᵀCa = 1 (Eq. 8). For each eigenpair (λ_i, u_i), the scale μ_i = sqrt(1 / (u_iᵀ C u_i)) = sqrt(1 / (u_iᵀ S u_i)) (Eq. 9) gives a candidate â_i = μ_i u_i. As printed, the second form of Eq. 9 has 1 in the numerator; since u_iᵀSu_i = λ_i u_iᵀCu_i (Eq. 7), the consistent form is sqrt(λ_i / (u_iᵀ S u_i)), which the paper's next sentence ("the square root exists if λ_i > 0") relies on (note's derivation).

The paper proves (Lemma 1, Theorem 1) that exactly one generalised eigenvalue is positive. The elliptical solution is the corresponding eigenvector, and it minimises the algebraic distance under the constraint. It is a single closed-form eigensolve, with no iteration and no initial estimate (§3, §5).

# Claimed contributions

The Introduction lists four advantages (§1). The paper's own labels are:

- C1: "ellipse-specificity, providing useful results under all noise" and occlusion conditions (§1, item 1). The Abstract says the method "will always return an ellipse".
- C2: "invariance to affine transformation of the data;" (§1, item 2). Argued at the end of §3 through the Rayleigh-quotient form.
- C3: "high robustness to noise" (§1, item 3). Supported by Figs. 2 and 3, §4.3.
- C4: "high computational efficiency." (§1, item 4). Fig. 4 gives a six-line Matlab implementation (§5).
- C5: a direct, non-iterative, ellipse-specific least-squares solution, where "we have not been able to locate any reference" to minimising a quadratic form under the inequality constraint (§3), and "there has been until now no computationally efficient ellipse-specific fitting algorithm" (§1, with citations [14], [5]). Stated as the paper's own claim, not confirmed here.
- C6: a "low eccentricity bias" property, in which the minimiser is pulled away from the parabola singularity of the normalisation, so the solution tends toward low eccentricity (§3 properties, §4.2). The paper itself calls this a property of the method. It does not call it a defect.
- C7: the uniqueness theorem (Theorem 1, §3).

# Assumptions

1. Hard. The cost is the algebraic distance D_A(a) = Σ F(x_i)² (Eq. 2), not the geometric (orthogonal) distance. The result is a minimiser of that quantity under 4ac − b² = 1 (Conclusion, §5).
2. Hard. The normalisation is the specific constraint 4ac − b² = 1. The paper says this fixes the scale, and the result is a single ellipse (§3).
3. Soft. Data should be "minimally represented by an elliptical 'blob'" (Conclusion). The paper says the stability properties "widen the scope of application of the algorithm" to cases where the data are not strictly elliptical (§5).
4. Soft. The scatter matrix S = DᵀD is assumed positive definite (§3, after Eq. 9: "In general, S is positive definite"). Lemma 1 requires it. What happens when S is only semidefinite (e.g. degenerate point sets) is not discussed (note's inference: the proof would no longer apply as written).
5. Isotropic Gaussian noise is stated for the Fig. 1b and Fig. 2b experiments (§4.2, §4.3); the noise distribution of the Fig. 2a and Fig. 3 experiments is not specified. No claim is made for other noise models.

# Failure regime

- The paper's stated failure of the competing methods is "they often yield unbounded fits to hyperbolae" when data are non-strictly elliptical, occluded or noisy (§1). The method is designed to avoid that failure (Theorem 1).
- Low-eccentricity bias. On noisy parabolic data (three noise realisations, Fig. 1b), the fit is "biased towards low eccentricity" (§3 properties; Fig. 1b, §4.2). Sampson's iterative fit gave a qualitatively similar low-eccentricity ellipse (§4.2).
- Shrinkage. "the fitted ellipses shrink with increasing levels of noise" on elliptical-arc data with high noise (§4.3, Fig. 2b). The authors report that the shrinkage is smooth with the noise level, and "presents itself more erratically" for the other methods (§4.3).
- For precise elliptical data at low noise, the paper says all methods perform similarly (§4.3, "At low noise levels (σ < 0.5)" for the centre-error test, Fig. 2a; and for arcs, "the performance of the three algorithms is substantially the same at low noise level of precise elliptical data"). In the Fig. 2a centre-error test, hyperbolae returned by the other algorithms were included in their statistics (§4.3).
- When "more accurate results are required", the method is recommended as an initial estimate for a better algorithm (§5), implying it is not the most accurate option (§5, "the best trade-off" between speed and accuracy).
- Failure of the generalised eigensolve itself (e.g. when D has fewer than 5 independent points, or the points are collinear) is not discussed in the paper.

# Numerical sensitivity

- The paper presents Eq. 7 as the solution "readily" obtained from generalised eigenvectors of the pair (S, C) (§3). The paper's experiments solve the eigensystem with Matlab's "underlying EISPACK routines" (§4).
- The paper does not discuss conditioning, data normalisation (centring/scaling), or any finite-precision behaviour of S = DᵀD. The only normalisation-like statement is affine invariance: under an affine map H, the conic matrix becomes A' = HᵀAH and |A'| = |H'|²|A|, so the new error measure is a scalar multiple of the original and the minimiser transforms with H (§3 properties).
- (note's inference) Because S = DᵀD squares the condition number of D and C is singular (three zero eigenvalues, Theorem 1 proof), numerical issues are plausible in practice. The paper itself reports none. The repo registers a numerically stable variant (index year 1998; not cited by this paper) only by reference: see paper id `halir1998-ellipse` (registered in `docs/papers/index.yaml`, no readable copy and no note).

# Applicability

- Use when (as the paper presents it): a fast, closed-form ellipse fit is wanted, one that must always return an ellipse even for noisy, occluded or only roughly elliptical data (§1, §5). Also as an initial estimate for refinement (§5).
- Don't use when (as the paper says): "more accurate results are required" without refinement (§5). Strictly this paper says to use it as an initial estimate in that case.
- Compared against (§4): LIN (linear method), BOOK (Bookstein [1]), TAUB (Taubin [17]), GAND (Gander et al. [5]), BIAS (Kanatani bias-corrector [8]). Also Sampson's iterative method [16] on the parabolic data of Fig. 1b.

# Stated relations

The paper has a Previous Methods section (§2) but no "contributions vs related work" prose. Rows below are its own positioning statements. All targets are cited works with no Atlas page, so there are no Atlas edges. Papers are named in the notes column, not as slugs.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Bookstein 1979 [1] (no registered id) | "In a seminal work, Bookstein [1] showed that if a quadratic" constraint is set on the parameters, the minimisation (2) can be solved as a rank-deficient generalised eigenproblem (§2). The paper's §3 then says it follows Bookstein [1] in reducing the constrained problem to Eq. 5 (paraphrase). | none (no registered paper, no Atlas page) | n/a | The paper builds on Bookstein's generalised-eigenvalue formulation with a different constraint. Also an experimental baseline (BOOK, §4). |
| Rosin 1993 [14], Gander et al. 1994 [5] (no registered ids) | "there has been until now no computationally effi-" cient ellipse-specific fitting algorithm [14], [5] (§1). | none (no registered paper, no Atlas page) | n/a | The paper positions itself against these. Gander et al. is also the GAND baseline (§4). |
| Hough-based clustering [9], [19] | "clustering (such as Hough-based methods [9], [19]) and least-" squares fitting are the two broad techniques in the literature (§2). | none | n/a | The paper categorises Hough methods but does not compare against them. Pointer: sibling note `duda1972-hough` (note being written alongside, if produced). No edge from this paper. |
| Taubin 1991 [17], Sampson 1982 [16], Kanatani 1994 [8] | Taubin's and Sampson's methods are described in §2. The paper plans to incorporate its method "into a bias-correction algorithm based on that of Kanatani [8]" (§5). Compared experimentally in §4. | none (no registered paper, no Atlas page) | n/a | Peer methods without Atlas pages. Not referenced beyond the paper. |
| `halir1998-ellipse` | not mentioned in this paper (index year 1998). | none | n/a | Pointer only, for the update plan: a registered numerically stable variant, no readable copy. This paper does not mention it. |

# Connections

- Builds on: Bookstein 1979 (generalised eigenvalue formulation, §2-3), cited as [1]; Sampson 1982, Taubin 1991, Gander et al. 1994, Kanatani 1994 as comparison baselines. None registered as paper ids in the sense of this repo unless the index says otherwise (not checked here beyond the ids listed in the brief).
- Enables: see pointer `halir1998-ellipse` (registered, no readable copy). The paper does not itself state this relation.
- Refutes / supersedes: none stated.

# Atlas update plan

Candidate pages checked on disk: `content/concepts/svd-null-space.md`, `content/algorithms/fischler-bolles-ransac.md`, `content/concepts/ransac.md`. Not found as on-disk pages: any ellipse, conic, circle-fit or Hough page. A grep over `content/{algorithms,models,concepts}` for "ellipse" matched only `image-based-visual-servoing`, `visual-servoing`, `ni-generalized-fast-radial-symmetry` and `superpoint`, none about ellipse fitting.

## NEW: fitzgibbon-direct-ellipse-fit
Type: algorithm
domain: geometry
Primary source: this paper
Criterion: met for an algorithm page. It is a clear novel method with substantive technical content already in the paper: the constraint 4ac − b² = 1, the generalised eigenproblem, the uniqueness theorem and the six-line listing (Eqs. 1-9, Lemma 1, Theorem 1, Fig. 4).
Bullets per section:
- Goal: fit an ellipse to scattered 2D points by minimising the algebraic distance Σ F(x_i)² (Eq. 2) subject to the ellipse-specific normalisation. Output the conic coefficient vector a (Eq. 1).
- Algorithm: design matrix D with rows [x² xy y² x y 1]; scatter matrix S = DᵀD; constraint matrix C (Eq. 4: C(1,3) = C(3,1) = 2, C(2,2) = −1, all else 0); solve Sa = λCa (Eq. 7); take the eigenvector with the single positive eigenvalue; scale with μ = 1/sqrt(uᵀCu) so aᵀCa = 1 (Eq. 9).
- Implementation: the Fig. 4 Matlab listing uses a negated C (entries C(1,3) = −2, C(2,2) = 1, C(3,1) = −2 as printed) and selects the single negative generalised eigenvalue, with no μ rescaling. It also discards infinite generalised eigenvalues (`find(geval<0 & ~isinf(geval))`), which arise because C is singular. This is consistent with Eq. 4 under negation of C, which flips the sign of the eigenvalue (note's inference; the paper does not comment on the sign convention). Draft the page from the equations and flag the sign convention.
- Remarks: ellipse-specificity (Theorem 1), affine invariance, low-eccentricity bias and shrinkage with noise (§3, §4.2, §4.3), and the paper's own statement that, where more accurate results are required, the algorithm provides an excellent initial estimate (§5, paraphrase; the line break splits the word in the cache) and a hyperbola-specific or parabola variant is conceivable (§5: "trivially converted to a hyperbola-specific fitter").
- Do not bring in numerical-stability remarks from `halir1998-ellipse` (no readable copy). Mention that registered paper only by id as a pointer if the page's references list it, after verifying the page criteria.
- Relations: none confirmed. Candidate peers (Rule C) cannot be proposed because no Atlas pages exist for Bookstein/Taubin/Gander/Kanatani. `halir1998-ellipse` would be a `extended_by` or `generalized_by` candidate only after it has a note and a page, and the orchestrator confirms it.

## UPDATE: svd-null-space
Section: related methods (if any). Optional: this paper solves a rank-deficient generalised eigenproblem (Eq. 3, Eq. 7) in the same family as null-space problems. The paper does not mention SVD or null-space methods itself (note's inference: relevance is by analogy only). No edit recommended unless the page already discusses constrained algebraic fits.

# Provenance

All locators are to the journal pagination (IEEE TPAMI 21(5), pp. 476-480). The PDF cache has 5 pages (476-480). Page 476 begins with the tail of another article's reference list, which was ignored.

- Setting, title, abstract, Index Terms: p. 476.
- §1 Introduction, list of four advantages, "no computationally efficient ellipse-specific fitting algorithm [14], [5]": p. 476.
- §2 Previous Methods: Eq. 1 (conic), Eq. 2 (algebraic distance), Eq. 3 (Bookstein generalised eigensystem DᵀDa = λCa), discussion of Bookstein, Sampson, Taubin, Porrill, Ellis, Rosin, Haralick: p. 477.
- §3 Direct Ellipse-Specific Fitting: Eq. 4 (constraint matrix), Eq. 5 (problem), Eq. 6 (Lagrange system), Eq. 7 (Sa = λCa), Eq. 8 (aᵀCa = 1), Eq. 9 (μ_i), footnote 1 on Lagrange multipliers: p. 477. Lemma 1, Theorem 1 and proof, eigenvalues of C = {−2, −1, 2, 0, 0, 0}, low eccentricity bias, affine invariance: p. 478.
- §4 Experimental results: abbreviations LIN, BOOK, TAUB, GAND, BIAS, B2AC, Matlab/EISPACK: p. 479. Fig. 1 (hand-input data fits; noisy parabolic data after Sampson; BOOK dotted, GAND dashed, TAUB dash-dot, B2AC solid): p. 478. Fig. 2 (centre error vs noise; arc fits with increasing noise, σ = 0.03...0.13): p. 478. Fig. 3 (stability, σ = 0.10, five runs, 10% of data spread): p. 479. Fig. 4 (six-line Matlab listing): p. 479.
- §4.3 experiment constants: ellipse with semi-axes 1 and 0.5, rotated by 40 degrees, noise from 2^-3 to 2^3 (text; the Fig. 2a axis runs 0.25 to 32), 100 runs, 90th percentile of the centre error (Fig. 2a axis label: "Noise standard deviation (pixels/20)", 0.25 to 32): p. 479 and Fig. 2a. Fig. 1b noise σ = 7% of data spread: p. 479. Arc experiment noise from 3% to 20% of data spread: p. 479.
- §5 Conclusion: "best trade-off" between speed and accuracy, excellent initial estimate (paraphrase), future work with Kanatani bias correction, hyperbola/parabola variants, Java demo URL: p. 480.

Counts: equations 9 numbered (Eqs. 1-9) plus Lemma 1, Theorem 1 and the Rayleigh-quotient / affine-invariance relation (unnumbered). Constants: 4ac − b² = 1; C entries (2, −1, 2); eigenvalues of C {−2, −1, 2, 0, 0, 0}; 6-vector parameters; 6×6 matrices; experiment constants (semi-axes 1 and 0.5, 40 degrees, 100 runs, 2^-3 to 2^3, σ = 0.1, 3% to 20%, 7% and 10% of data spread).

Verbatim quotes used (each verified on a single line of the cache `.txt`):
- "ellipse-specificity, providing"
- "invariance to affine transformation of the data;"
- "high computational efficiency."
- "they often yield unbounded fits to hyperbolae."
- "we have not been able to locate any reference"
- "In a seminal work, Bookstein [1] showed that if a quadratic"
- "clustering (such as Hough-based methods [9], [19]) and least-"
- "the unique elliptical solution tends to be biased towards"
- "bias-correction algorithm based on that of Kanatani [8]. We note"
- "also that the algorithm can be trivially converted to a hyperbola-"
- "In our view, the method presented here offers the best trade-off"
- "Its simplicity is demonstrated by the inclusion in Fig. 4 of a com-"
- "which is specific to ellipses and direct at the same time"
