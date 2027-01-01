---
paper_id: kukelova2008-minimal-solvers
title: "Automatic Generator of Minimal Problem Solvers"
authors: ["Z. Kukelova", "M. Bujnak", "T. Pajdla"]
year: 2008
url: https://doi.org/10.1007/978-3-540-88690-7_23
created: 2027-01-01
relevant_atlas_pages: [nister-five-point, epipolar-geometry, pose-estimation, ransac]
---

Cache edition note: the cached PDF has 14 pages, the same count as the published ECCV 2008 chapter (LNCS, pp. 302-315, DOI record). Title and the three authors agree with the bibliographic record. The PDF carries no running heads, page numbers or copyright line, so it is not the publisher's file; page numbers below are PDF pages 1-14. The drawing of Fig. 1 (block diagram of the generator, p. 7) does not render: only its caption is present.

# Setting

Systems of polynomial equations with a finite number of solutions, as they arise in minimal problems of camera geometry. Input of the generator: the system $f_1(\mathbf{x}) = \ldots = f_m(\mathbf{x}) = 0$ (Eq. 1) in $n$ variables over $\mathbb{C}$, written as $\mathtt{M}X = 0$ with $X$ the vector of monomials (Eq. 2). Output: Matlab or C code that computes the solutions of this system for concrete real coefficients (Abstract, §5). The generator runs once, offline; only the generated solver runs online.

# Core idea

For the vision problems considered, the leading monomials of the Gröbner basis and the monomials of the quotient-ring basis $B$ are generally the same for all non-degenerate data, so the elimination can be planned once with random coefficients in a finite prime field $\mathbb{Z}_p$. The generator finds which monomial multiples of the input equations must be added so that one Gauss-Jordan elimination of one matrix (the elimination template) yields every polynomial needed to fill the action matrix of a chosen variable, then removes superfluous equations. The online solver fills the template with measured coefficients, eliminates, reads the action matrix and takes its eigenvectors.

# Claimed contributions

- C1: Automation of solver construction, including for non-experts. "In this paper we propose an automatic procedure for gener-" (Abstract; the word continues on the next line).
- C2: Generated solvers are efficient and numerically stable, "comparable or outperform" (Abstract) manually constructed ones.
- C3: Elimination templates that are smaller than or the same size as those of the original solvers on all tested problems (§6.3). "we have obtained comparable or" "quite smaller elimination templates than those used in the original solvers." (§6).
- C4: Availability of the generator at `http://cmp.felk.cvut.cz/minimal` (Abstract, §7).

# Algorithm

## Gröbner basis and action matrix (§3)

The polynomials $F = \{f_1, \ldots, f_m\}$ define the ideal

$$
I = \left\{ \textstyle\sum_{i=1}^m f_i\, p_i \;\middle|\; p_i \in \mathbb{C}[x_1, \ldots, x_n] \right\} \quad (3).
$$

Division by a Gröbner basis $G$ of $I$ has a uniquely determined remainder. The paper states that lexicographic order gives a triangular system but is too expensive for most problems, so the graded reverse lexicographic order (grevlex) is used. The quotient ring is $A = \mathbb{C}[x_1, \ldots, x_n]/I$; if $I$ is a radical ideal and $F$ has $N$ solutions, $\dim(A) = N$. Multiplication by a polynomial $f$ is a linear map $T_f$ of $A$, with matrix $\mathtt{M}_f$ in a monomial basis $B$; the solutions follow from its eigenvalues and eigenvectors.

## Which polynomials the action matrix needs (§4)

The paper credits to its reference [11] (Kukelova and Pajdla, CVPR 2007) the observation that a complete Gröbner basis is not needed. With $B = \{\mathbf{x}^{\alpha(1)}, \ldots, \mathbf{x}^{\alpha(N)}\}$, one needs, for every basis monomial whose product with $f$ leaves the basis,

$$
q_i = f\,\mathbf{x}^{\alpha(i)} + h_i \quad (4), \qquad h_i = \sum_{j=1}^N c_{ji}\,\mathbf{x}^{\alpha(j)}, \quad q_i \in I,
$$

so that $T_f(\mathbf{x}^{\alpha(i)}) = -h_i$. Where $f\,\mathbf{x}^{\alpha(i)} = \sum_j d_{ji}\,\mathbf{x}^{\alpha(j)}$ already lies in the span of $B$, nothing is needed. Column $i$ of $\mathtt{M}_f$ is then $-c_{\cdot i}$ in the first case and $d_{\cdot i}$ in the second (Eq. 5).

Reading of this note, not stated in the paper: with this column convention the row vector of the basis monomials evaluated at a solution is a left eigenvector of $\mathtt{M}_f$, with eigenvalue $f$ at that solution.

## Generator (§5)

1. **Parser (§5.1).** Split the equations into coefficients and monomials; give each known parameter a random value in $\mathbb{Z}_p$ and each coefficient a unique identifier. §4 takes $p$ "with p >> 7".
2. **Basis and solution count (§5.2).** Check that the ideal is zero-dimensional, count the solutions, compute $G$ (grevlex) and $B$ with Macaulay 2 or Maple. §4 states that if $B$ is stable over many random choices it is generically the basis of the original system (citing Traverso 1988).
3. **Template (§5.3).** The action polynomial is one variable, $f = x_k$, and the targets are $q_i = x_k \mathbf{x}^{\alpha(i)} + \sum_j c_{ji} \mathbf{x}^{\alpha(j)} \in I$. Loop: (1) generate all monomial multiples $\mathbf{x}^\alpha f_i$ of degree $\le d$, sorted by leading term in grevlex; (2) write them as $\mathtt{M}X = 0$; (3) Gauss-Jordan elimination of $\mathtt{M}$; (4) stop if all needed $q_i$ appear; (5) else $d = d+1$.
4. **Reduction (§4, §5.4).** Basic form: starting with the last (highest-degree) row, drop a row if elimination without it still yields all $q_i$. This costs almost $o(n^4)$ (as printed) in the number $n$ of polynomials. Speed-ups: sparse elimination; if $k$ rows could be removed, try $2k$ next, otherwise only $k/4$; reuse of previous eliminations, since rows are ordered by the degree of their leading monomials.
5. **Action matrix (§5.5).** Record which rows and columns of the eliminated matrix give $\mathtt{M}_{x_k}$. The structure is the same for all instances.
6. **Online solver (§5.6).** Build the coefficient matrix from the template, Gauss-Jordan elimination, extract the action matrix, extract solutions from its eigenvectors. To produce this code the generator keeps, beside the matrix over $\mathbb{Z}_p$, an index matrix of coefficient identifiers and applies the same row operations to it; the online code only puts the input coefficients in the recorded places.

Generating all multiples at once and eliminating one matrix, rather than alternating multiplication and elimination, follows Byröd et al. (ICCV 2007), where it was observed to be numerically more stable (§4).

# Reported results

## Template sizes (Table 1, p. 13)

| Problem | Original solver | Generated solver |
|---|---|---|
| 5-point relative pose | 1 elimination, $10\times20$ | 1 elimination, $10\times20$ |
| 6-point unknown focal length | 3 eliminations, $12\times33$, $16\times33$, $18\times33$; or 1 elimination, $34\times50$ | 1 elimination, $31\times46$ |
| 6-point radial distortion (calibrated) | 1 elimination, $320\times363$ | 1 elimination, $238\times290$ |
| 8-point radial distortion (uncalibrated) | 3 eliminations, $8\times22$, $11\times30$, $36\times50$ | 1 elimination, $32\times48$ |
| 9-point radial distortion (two parameters) | 1 elimination, $393\times390$ | 1 elimination, $179\times203$ |

The "original" five-point solver is that of Stewénius, Engels and Nistér (2006). Observation of this note: where the original uses three eliminations, the single generated matrix is larger than some of the three: than all of them for the 6-point focal-length problem, and than the first two for the 8-point problem. Only template sizes are compared for all five problems; numerical accuracy is compared for two (§6.1, §6.2).

## Six-point unknown focal length (§6.1)

15 solutions. $F = F_0 + xF_1 + yF_2$; ten polynomial equations of third and fifth order in $x$, $y$ and $w = f^{-2}$.

- Action variable $w$: multiples up to total degree eight give $236\times165$; after reduction 41 polynomials in 60 monomials.
- Action variables $x$, $y$: multiples up to degree seven give $125\times120$; 94 rows are removed, leaving $31\times50$, of which $31\times46$ suffices.
- Noise-free accuracy of the focal length over 10000 runs (Fig. 2): the generated solver is "a little bit more accurate" than the original solver of Stewénius et al. (2005). Against the solver of Byröd et al., for which no code was available, the authors compare with published numbers and report very similar results (relative errors around $10^{-13}$ to $10^{-14}$; the text words these as "log10 relative errors", while Fig. 2 plots the logarithm).

## Nine-point, two radial distortions (§6.2)

Uncalibrated cameras, 24 solutions; the ten equations in ten unknowns are simplified to four in four. Multiples up to degree eight give 497 equations; the generator removes 318, leaving $179\times212$ ($179\times203$ suffices); the original reduces to $393\times390$. Over 1000 noise-free runs (Fig. 3) the original solver with basis selection is the most accurate. The generated solver is very similar to the original without basis selection, with errors around $10^{-6}$. The authors say it could be improved with the same basis-selection technique.

## Experimental setup and timing

- Synthetic noise-free scenes of 1000 points in a cube, two cameras with the same focal length, different radial distortions for the distortion problem (§6).
- No tests with noise, outliers or real images: "there is no point in testing the" behaviour there, because the generated solvers solve the same equations by the same algebraic method (§6).
- The generator is implemented in Matlab; its running time "was from" "nine seconds to two minutes" on several tested problems; the generated online solvers run "in milliseconds" (§6.4). No hardware or language of the timed online solvers is stated.

# Assumptions

1. The system has finitely many solutions (zero-dimensional ideal) (hard).
2. The monomials in the input equations, and hence the leading monomials of $G$ and the monomials in $B$, do not depend on the concrete non-degenerate coefficients (hard; §4).
3. The elimination path found with one random coefficient set is valid for all non-degenerate data (hard; §1).
4. $I$ radical, for $\dim(A)$ to equal the number of solutions (§3).
5. Random coefficients represent the "regular" instances of the problem; the paper says this holds for many problems with almost any random choice (§5.2).

# Failure regime

- Degenerate configurations can need a very different elimination path; they are not considered (§1).
- No claim for general polynomial systems: the paper states that the general problem is NP-complete and EXPSPACE-complete and that there is no hope of an efficient robust solver for it (§1).
- A generated solver can be less accurate than a hand-tuned one that selects its basis (nine-point problem, §6.2).
- Behaviour under noise, outliers and real data is not tested.

# Numerical sensitivity

- Planning in $\mathbb{Z}_p$ avoids coefficient growth (§1) and the difficulty of deciding with floating point whether a coefficient is zero (§4).
- The online solver works in floating point; its accuracy depends on the template and on the choice of $B$. The generator does not perform the basis selection of Byröd et al.
- The paper does not discuss pivoting, conditioning or precision of the online elimination.

# Applicability

- Use when: a new minimal problem of moderate size needs a Gröbner-basis solver and its monomial structure is the same for all generic data.
- Don't use when: the system has infinitely many solutions, or degenerate configurations are the case of interest.
- Compared against: hand-made templates (Stewénius and co-authors; Kukelova and Pajdla; Byröd et al.).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| stewenius2006-relative-orientation | Five-point template: "1 elimination" / $10\times20$ for original and generated (Table 1) | none (no page) | high | The generator reproduces the template size of that solver. The paper's words "we have obtained comparable or" "quite smaller elimination templates" cover all tested problems (§6). |
| nister-five-point | "classical 5 point problem for estimating the essential" (§1), citing Nistér 2004 and Stewénius et al. 2006 | none (different kind of work) | high | The generator is not a competing pose method; Rule B does not permit an edge from a solver generator to a pose solver as peers. |
| kneip-p3p, lambda-twist-p3p | not mentioned (the paper cites its P4P paper, not these) | none | high | Later or unrelated; no claim. |
| Byröd et al. 2007, 2008; Kukelova and Pajdla 2007; Stewénius et al. 2005 (not registered) | "This method was used" "in [2] and it was observed to be numerically more stable." (§4) | none (no id, no page) | high | Direct building blocks; none has a page. |

# Connections

- Builds on: nister2004-five-point, stewenius2006-relative-orientation (cited); Buchberger 1965, Faugère F4 1999, Cox, Little and O'Shea, Traverso 1988, Kukelova and Pajdla 2007, Byröd et al. 2007-2008, Stewénius et al. 2005 (cited, not registered).
- Enables: the paper names solving one's own new minimal problems (§7).
- Refutes / supersedes: none stated.

# Atlas update plan

**Judgement: no algorithm page; primary source of a concept page.** Reasons: the input is a system of polynomial equations, not image data, so the Goal of an algorithm page in the atlas (a vision task with inputs and outputs) does not fit; the content that matters to readers (Gröbner basis, quotient ring, action matrix, elimination template) is shared by several minimal solvers and is not described on any current page. That is a cross-cutting concept, and at least three registered sources with notes are available: this paper, stewenius2006-relative-orientation and nister2004-five-point, with kneip2011-p3p (a quartic) and persson2018-lambda-twist (one real root of a cubic and a $3 \times 3$ eigendecomposition) as examples of minimal solvers whose notes describe no Gröbner basis.

No relation is confirmed, so no `Relations:` line is recorded.

## NEW: minimal-solvers
Type: concept
Category: geometry
Primary source: this paper
- Definition: minimal problem; solver for a zero-dimensional polynomial system with data-dependent coefficients; role as hypothesis generator in RANSAC (the last point from nister2004-five-point and stewenius2006, not from this paper, which only says such solvers can be used in RANSAC-based estimation, §6).
- Mathematical Description: ideal (Eq. 3), Gröbner basis, quotient ring, action matrix (Eqs. 4-5); elimination template; offline planning over $\mathbb{Z}_p$.
- Worked example: five-point, where the template is the $10 \times 20$ matrix itself (stewenius2006).
- Numerical Concerns: template size, single against repeated elimination, basis selection, degenerate configurations.
- Where it appears: five-point relative pose, P3P, six-point focal length, radial-distortion problems.
- Do not add a comparison of solver speed: the paper gives only orders of magnitude.

## UPDATE: nister-five-point
Section: Remarks
- One sentence: an automatic generator reproduces the single $10 \times 20$ elimination of the action-matrix five-point solver (Table 1). Add to `sources.references` only if the sentence is used.

## UPDATE: ransac
Section: none required
- No edit proposed.

# Provenance

- Page range 302-315: DOI record for 10.1007/978-3-540-88690-7_23, not the PDF.
- Claims, problem list, three-step description of earlier solvers, complexity statement: Abstract, §1, pp. 1-3.
- Eqs. 1-2: §2, p. 3. Eq. 3, grevlex, radical ideal, action matrix: §3, pp. 4-5.
- $\mathbb{Z}_p$, Eqs. 4-5, reduction loop: §4, pp. 5-6. Generator modules and heuristics: §5, pp. 7-10.
- Experiments, Figs. 2-3, Table 1, template sizes, timing: §6, pp. 10-13. Conclusion: §7, pp. 13-14. References: p. 14.
