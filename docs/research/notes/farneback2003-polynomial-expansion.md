---
paper_id: farneback2003-polynomial-expansion
title: "Two-Frame Motion Estimation Based on Polynomial Expansion"
authors: ["G. Farnebäck"]
year: 2003
url: http://www.ida.liu.se/ext/WITAS-ev/Computer_Vision_Technologies/Papers/scia03_farneback.pdf
created: 2027-01-01
relevant_atlas_pages: [optical-flow, lucas-kanade, black-anandan-robust-flow, image-pyramid, convolution]
---

Cache edition note: the cached PDF has 8 unnumbered pages (PDF title "displacement.dvi"). Page numbers below are positions in that file. It was not compared with the published proceedings version. The paper has no appendix. Bracketed numbers such as [6] are the paper's own reference numbers.

# Setting

Dense displacement (motion) estimation from two frames. The motivating case is a helicopter-mounted camera in the WITAS project: vibrations give large, quickly varying, hard to predict displacements between successive frames, so temporal consistency of the motion field cannot be assumed (§1, p. 1).

Input: two images $f_1$, $f_2$. Output: a displacement field $d(x)$ and, for each pixel, a residual $e(x)$ usable as a reversed confidence (§3.2, pp. 3-4).

**Flow sign and direction.** The translation model is $f_2(x) = f_1(x - d)$ (Eq. 3). Content at $x$ in the first signal is at $x + d$ in the second, so $d$ is the forward displacement from image 1 to image 2; with an a priori estimate, the polynomial at $x$ in image 1 is compared with the polynomial at $x + \tilde d(x)$ in image 2 (§3.4, Eq. 23).

# Core idea

Approximate a neighbourhood of every pixel in both frames by a quadratic polynomial (polynomial expansion). A translation leaves the quadratic coefficient unchanged and shifts the linear coefficient by $-2A d$, so each pixel gives a linear constraint on $d$. The constraints are solved in weighted least squares over a neighbourhood, optionally under a parametric motion model, and refined by feeding the estimate back as an a priori displacement, at one scale or from coarse to fine.

# Claimed contributions

- C1: "a novel two-frame motion estimation algorithm" (Abstract; §1 "a novel method to estimate displacement").
- C2: a way to estimate displacement fields from polynomial expansion coefficients, derived from how an exact polynomial transforms under translation (Abstract, §3).
- C3: after "a series of refinements" the result is "a robust algorithm" (Abstract; the refinements are §3.1-3.5).
- C4: "Evaluation on the Yosemite sequence shows good results" (Abstract).

# Polynomial expansion (§2, pp. 1-2)

Local signal model in a local coordinate system:

$$
f(x) \sim x^{T} A x + b^{T} x + c \qquad (1)
$$

with $A$ a symmetric matrix, $b$ a vector, $c$ a scalar. Only quadratic polynomials are used.

The coefficients come from a weighted least squares fit to the signal values in the neighbourhood. The weighting has two components, with the names used in normalized convolution [4-6], on which polynomial expansion is based:

- **Certainty**: coupled to the signal values. "It is generally a good idea" to set it to zero outside the image, so that neighbourhood points outside the image have no effect on the coefficients.
- **Applicability**: the relative weight of a point by its position in the neighbourhood. Typically most weight at the centre, decreasing radially. Its width "determines the scale of the structures" captured by the coefficients.

Implementation: a hierarchical scheme of separable convolutions; details are left to [6] (the author's 2002 PhD thesis).

Derived (none of this is written in the paper). The usual normalized-convolution form of the fit at $x$ is
$$
\min_{r} \sum_{u} a(u)\,\mathrm{cert}(x+u)\,\bigl[f(x+u) - r^{T}\beta(u)\bigr]^2 ,
$$
with applicability $a$, certainty $\mathrm{cert}$ and basis $\beta(u) = (1, u_x, u_y, u_x^2, u_y^2, u_x u_y)^{T}$. Then $c = r_1$, $b = (r_2, r_3)^{T}$, $A = \begin{pmatrix} r_4 & r_6/2 \\ r_6/2 & r_5 \end{pmatrix}$. With constant certainty the $6\times6$ normal matrix is the same at every pixel and, for a separable applicability such as a Gaussian, the coefficients are separable correlations of the image; where the certainty varies (near the border) the normal matrix varies per pixel. The symbol $c$ in Eq. 1 is the constant coefficient; §3.2 also uses $c(\cdot)$ for a certainty weight.

# Displacement estimation (§3-3.1, pp. 2-3)

For an exact quadratic $f_1(x) = x^{T}A_1x + b_1^{T}x + c_1$ (Eq. 2) and a global translation (Eq. 3), equating coefficients gives

$$
A_2 = A_1,\quad b_2 = b_1 - 2A_1 d,\quad c_2 = d^{T}A_1 d - b_1^{T} d + c_1 \qquad (4\text{-}6)
$$

and, if $A_1$ is non-singular,

$$
2A_1 d = -(b_2 - b_1),\qquad d = -\tfrac{1}{2}A_1^{-1}(b_2 - b_1) \qquad (7, 8)
$$

The author notes that this holds for any signal dimensionality.

**Local form (§3.1).** Both images are expanded, giving $A_i(x), b_i(x), c_i(x)$. Since $A_1 = A_2$ does not hold in practice:

$$
A(x) = \frac{A_1(x) + A_2(x)}{2},\qquad \Delta b(x) = -\tfrac{1}{2}\bigl(b_2(x) - b_1(x)\bigr),\qquad A(x)\,d(x) = \Delta b(x) \qquad (9\text{-}11)
$$

The constant coefficient $c$ is not used by the displacement estimate (derived from Eqs. 9-23).

# Averaging over a neighbourhood (§3.2, pp. 3-4)

Solving Eq. 11 pointwise is "too noisy". Assuming a slowly varying field, $d(x)$ minimises over a neighbourhood $I$ of $x$, with weight $w(\Delta x)$:

$$
\sum_{\Delta x \in I} w(\Delta x)\,\bigl\|A(x+\Delta x)\,d(x) - \Delta b(x+\Delta x)\bigr\|^2 \qquad (12)
$$

$$
d(x) = \Bigl(\sum w A^{T}A\Bigr)^{-1}\sum w A^{T}\Delta b \qquad (13)
$$

$$
e(x) = \Bigl(\sum w\,\Delta b^{T}\Delta b\Bigr) - d(x)^{T}\sum w A^{T}\Delta b \qquad (14)
$$

Order of computation: form $A^{T}A$, $A^{T}\Delta b$ and $\Delta b^{T}\Delta b$ pointwise, average each with $w$, then solve. $e(x)$ is the minimum value; small values indicate high confidence. The solution "exists and is unique unless the whole neighborhood is exposed to the aperture problem".

A certainty weight $c(x+\Delta x)$ may be added to Eq. 12; the paper says this is most easily done "by scaling $A$ and $\Delta b$ accordingly". Derived: to obtain weight $c$ in the squared norm, both are multiplied by $\sqrt{c}$.

# Parameterized displacement fields (§3.3, p. 4)

For motion models linear in their parameters (affine, eight-parameter). Eight-parameter model in 2-D:

$$
\begin{aligned}
d_x(x,y) &= a_1 + a_2x + a_3y + a_7x^2 + a_8xy,\\
d_y(x,y) &= a_4 + a_5x + a_6y + a_7xy + a_8y^2 .
\end{aligned} \qquad (15)
$$

$$
d = Sp,\qquad S = \begin{pmatrix}1&x&y&0&0&0&x^2&xy\\0&0&0&1&x&y&xy&y^2\end{pmatrix},\qquad p = (a_1,\dots,a_8)^{T} \qquad (16\text{-}18)
$$

$$
\sum_i w_i \|A_i S_i p - \Delta b_i\|^2,\qquad p = \Bigl(\sum_i w_i S_i^{T}A_i^{T}A_iS_i\Bigr)^{-1}\sum_i w_i S_i^{T}A_i^{T}\Delta b_i \qquad (19, 20)
$$

$i$ indexes the coordinates in a neighbourhood. $S^{T}A^{T}AS$ and $S^{T}A^{T}\Delta b$ can be computed pointwise and then averaged with $w$. For the constant model Eq. 20 reduces to Eq. 13. The affine model is the case $a_7 = a_8 = 0$ (derived).

Derived: pointwise precomputation requires $x, y$ in $S$ to be measured from an origin that does not move with the neighbourhood; the fitted $p$ then has to be evaluated at the centre pixel as $d(x) = S(x)\,p$. The paper does not state the coordinate origin.

# A priori displacement (§3.4, pp. 4-5)

The constraint compares local polynomials at the same coordinates, which vary in space; the error grows with the displacement. With an a priori field, compare image 1 at $x$ with image 2 at $\tilde x$, where $\tilde d(x)$ is the a priori displacement **rounded to integer values**:

$$
A(x) = \frac{A_1(x) + A_2(\tilde x)}{2},\qquad
\Delta b(x) = -\tfrac{1}{2}\bigl(b_2(\tilde x) - b_1(x)\bigr) + A(x)\,\tilde d(x),\qquad
\tilde x = x + \tilde d(x) \qquad (21\text{-}23)
$$

The first two terms of $\Delta b$ give the remaining displacement, the last adds back the rounded a priori displacement; with $\tilde d = 0$ Eqs. 21-22 reduce to Eqs. 9-10. So the solution of Eqs. 11-20 with these $A$, $\Delta b$ is the total displacement, not an increment (derived).

Derived: no image is warped or interpolated. Only the expansion coefficients of image 2 are read at integer positions $\tilde x$.

# Iterative and multi-scale estimation (§3.5, p. 5)

The estimate of one step is the a priori field of the next. The first a priori field is usually zero, unless actual knowledge is available.

- **Iterative, one scale.** The same expansion coefficients are used in all iterations and are computed once. Weak spot: the first iteration. If the displacements relative to the a priori field are too large, the output cannot be expected to improve and iterating "will be meaningless".
- **Coarser scale.** A larger applicability for the expansion and/or a lowpass filter applied first. Larger displacements can be handled, "but at the same time the accuracy decreases".
- **Multi-scale.** Start at a coarse scale and propagate the estimate to finer scales. The expansion coefficients must be recomputed per scale; the cost "can be reduced by subsampling between scales".

No pyramid factor, number of levels, lowpass kernel or iteration count per level is given, and the multi-scale version is not evaluated in this paper (§4 uses one scale).

# Experiments (§4, pp. 6-7)

**Implementation.** Matlab with some parts as C mex files; source code announced at http://www.isy.liu.se/~gf. No running time is reported.

**Data.** Lynn Quam's Yosemite sequence (cited as [7], Heeger 1987), synthetic, generated from a digital terrain map, so the motion field has depth variation and discontinuities at occlusion boundaries (Fig. 1).

**Error measure.** Average spatiotemporal angular error $\arccos(\hat v_{est}^{T}\hat v_{true})$, cited as [8] (Barron, Fleet and Beauchemin 1994). The paper does not define $\hat v$. The sky region is excluded: the changing cloud textures induce an image flow quite different from the ground truth, which is computed from the camera motion alone.

**Frames.** "We have estimated the displacement from the center frame and the frame before." The paper does not say which of the two is $f_1$, nor how the sign is matched to the ground-truth velocity.

**Settings.**

| Setting | Value |
|---|---|
| Neighbourhood weight $w$ (Eq. 19) | $39\times39$ Gaussian, standard deviation 6 |
| Expansion applicability | $11\times11$ Gaussian, standard deviation 1.5 |
| Certainty in the expansion | zero off the image border |
| Certainty in the averaging (§3.2) | reduced for pixels close to the borders, because the coefficients are assumed less reliable there; the values are not given |
| Motion models | constant and affine |
| Iterations | 1 and 3, at the same scale |

The affine model is fitted per neighbourhood, since $w$ of Eq. 19 is the $39\times39$ window (derived).

**Table 1** (Yosemite, sky excluded for all rows; average error and standard deviation in degrees; density = share of pixels with an estimate).

This paper:

| Variant | Average error | Std. dev. | Density |
|---|---|---|---|
| Constant motion, 1 iteration | 3.94 | 4.23 | 100% |
| Constant motion, 3 iterations | 2.60 | 2.27 | 100% |
| Affine motion, 1 iteration | 4.19 | 6.76 | 100% |
| Affine motion, 3 iterations | 2.08 | 2.45 | 100% |

Rows for other methods, as listed by the paper (the sources of the numbers are not described beyond the reference next to each name):

| Technique | Average error | Std. dev. | Density |
|---|---|---|---|
| Lucas & Kanade [9] | 2.80 | 3.82 | 35% |
| Uras et al. [10] | 3.37 | 3.37 | 14.7% |
| Fleet & Jepson [11] | 2.97 | 5.76 | 34.1% |
| Black & Anandan [12] | 4.46 | 4.21 | 100% |
| Szeliski & Coughlan [13] | 2.45 | 3.05 | 100% |
| Black & Jepson [14] | 2.29 | 2.25 | 100% |
| Ju et al. [15] | 2.16 | 2.0 | 100% |
| Karlholm [16] | 2.06 | 1.72 | 100% |
| Lai & Vemuri [17] | 1.99 | 1.41 | 100% |
| Bab-Hadiashar & Suter [18] | 1.97 | 1.96 | 100% |
| Mémin & Pérez [19] | 1.58 | 1.21 | 100% |
| Farnebäck, constant motion [1, 6] | 1.94 | 2.31 | 100% |
| Farnebäck, affine motion [1, 6] | 1.40 | 2.57 | 100% |
| Farnebäck, segmentation [2, 6] | 1.14 | 2.14 | 100% |

The three "Farnebäck" rows with references are the author's earlier orientation-tensor methods, not the algorithm of this paper.

**Author's reading.** The algorithm "cannot compete with the most accurate ones", which the author expects because those use spatio-temporal consistency over several frames; the results are "good for a two-frame algorithm". A more thorough evaluation is referred to [6].

From the table (not commented in the paper): with one iteration the affine model is worse than the constant model (4.19 against 3.94), with three it is better (2.08 against 2.60).

# Assumptions

1. Each neighbourhood is well approximated by a quadratic polynomial (Eq. 1).
2. The two local polynomials differ only by the displacement; violated as soon as the coefficients vary over the displacement (§3.1, §3.4). Soft: errors grow with displacement.
3. The displacement field varies slowly within the averaging neighbourhood (§3.2). Violated at motion boundaries.
4. The displacement relative to the a priori field is small at the scale used (§3.5). Hard: otherwise iterating does not help.
5. The matrix $\sum wA^{T}A$ is invertible, i.e. the neighbourhood is not entirely subject to the aperture problem (§3.2). Derived: a pixel where the intensity is locally linear has $A = 0$ and adds nothing to the matrix, although its gradient $b$ is not zero.
6. Derived from Eqs. 2-3: brightness of a point is the same in both frames; an additive brightness change alters only $c$, which the estimate does not use, while a gain change scales $A_i$ and $b_i$.

# Failure regime

- Motion discontinuities are smoothed out. The author calls the slowly varying field assumption "the main weakness" and says it can be solved by a simultaneous segmentation such as that of [2]; this is not done here (§4).
- Large displacements relative to the a priori field at a single scale (§3.5).
- Neighbourhoods subject to the aperture problem (§3.2).
- Near the image border the expansion coefficients are less reliable (§4).
- Pointwise solution without averaging is too noisy (§3.2).

# Numerical sensitivity

- Eq. 8 needs a non-singular $A$; the averaged system of Eq. 13 is the one to solve.
- Rounding $\tilde d$ to integers means a remaining sub-pixel part is always estimated from Eqs. 21-23 (derived).
- Handling of $\tilde x = x + \tilde d(x)$ outside the image is **not stated**.
- Derived: with image-wide coordinates the $x^2$, $xy$ terms of $S$ make the parametric normal matrix badly scaled; centred or normalised coordinates are an implementer's choice, not from the paper.

# Applicability

- Use when: a dense two-frame displacement field is wanted and temporal consistency across frames cannot be assumed (§1).
- Don't use when: sharp motion boundaries are required (§4); several temporally consistent frames are available and accuracy matters most (the author's own multi-frame methods score lower errors in Table 1).
- Compared against: the methods of Table 1.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| lucas-kanade | Table 1 row "Lucas & Kanade [9]": 2.80 deg, density 35% (§4) | none | high | Table row only, no positioning text and no guidance for choosing between the two; densities differ. The paper cites the 1981 DARPA Image Understanding Workshop version, not the registered lucas1981-lucas-kanade entry. |
| black-anandan-robust-flow | Table 1 row "Black & Anandan [12]": 4.46 deg, 100% (§4) | none | high | Table row only, no positioning text. [12] is the CVIU 1996 article. |
| orientation-tensor methods [1, 2] (not registered) | "A limitation of those, however, is that the estimation of the spatiotemporal orientation tensors requires the motion field to be temporally consistent" (§1) | none (no id) | high | Shared first step (polynomial expansion) and shared use of parametric motion models (§1). |
| normalized convolution [4-6] (not registered) | polynomial expansion "is based on" normalized convolution (§2) | none (no id) | high | Building block of the expansion. |
| optical-flow | problem class (§1, §4) | none (shared concept) | high | Candidate `prerequisites` entry. |
| image-pyramid | subsampling between scales (§3.5) | none (shared concept) | medium | Candidate `prerequisites` entry. The paper does not use the word "pyramid". |

Horn-Schunck is not cited.

# Connections

- Builds on: Farnebäck 2000 [1], Farnebäck 2001 [2], Farnebäck PhD thesis 2002 [6]; normalized convolution, Knutsson and Westin 1993 [4], Westin 1994 [5]. None is registered.
- Enables: not stated.
- Refutes / supersedes: none stated.

# Atlas update plan

The paper warrants an algorithm page: a two-frame dense method with a compact core (Eqs. 1, 9-13, 21-23) described on no current page. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: farneback-optical-flow
Type: algorithm
Category: features domain, tag optical-flow (as the existing flow pages)
Primary source: this paper
- Goal: dense displacement from two frames; sign $f_2(x) = f_1(x-d)$.
- Algorithm: Eq. 1 with certainty and applicability (mark the weighted least-squares formula and coefficient mapping as derived); Eqs. 7-11; Eqs. 12-14; Eqs. 15-20; Eqs. 21-23; one-scale iteration and coarse-to-fine.
- Implementation: pointwise $A^TA$, $A^T\Delta b$, averaging, $2\times2$ solve; state that border handling of $\tilde x$, pyramid factor, levels and iterations per level are not given by the paper, so defaults of any library implementation must not be attributed to it.
- Remarks: smoothing across motion boundaries; integer a priori shift, no image warping (derived); multi-scale described but not evaluated; Table 1 numbers only with the Yosemite qualifiers and without attributing the [1, 2, 6] rows to this method.
- Prerequisite candidates: optical-flow, image-pyramid, convolution.
- References: this paper.

## UPDATE: optical-flow
Section: Mathematical Description (dense methods)
- One short entry: local quadratic models of both frames turn a translation into $A d = \Delta b$ (Eq. 11), solved over a neighbourhood; a route to the flow that does not start from the brightness-constancy derivative constraint (the comparison with that constraint is editorial, not the paper's).

# Suspected misprints and inconsistencies

1. §3.5: "relative the a priori displacements" (a "to" is missing).

No numerical or algebraic error was found: Eqs. 3-8, 13-14, 17 and 22 were re-derived.

# Not stated

- The weighted least squares formula, the basis and the normal equations of the polynomial expansion; truncation and normalisation of the Gaussian applicability and of $w$ beyond their sizes and standard deviations.
- The reduced border certainty used in the averaging: width and values.
- Treatment of $x + \tilde d(x)$ outside the image; the rounding rule.
- Pyramid or scale factor, number of scales, lowpass filter, iterations per scale; any multi-scale result.
- Coordinate origin of the parametric model.
- Definition of the unit vectors $\hat v$ in the error measure; which frame is $f_1$ in the experiment.
- Running time, hardware and memory use.
- Colour images; data sets other than Yosemite.
- A threshold or use for the confidence $e(x)$ in the experiments.

# Provenance

- Motivation, relation to the orientation-tensor methods: §1, p. 1.
- Eq. 1, certainty, applicability, separable convolutions: §2, pp. 1-2.
- Eqs. 2-8: §3, p. 2. Eqs. 9-11: §3.1, p. 3. Eqs. 12-14: §3.2, p. 3; confidence, uniqueness, certainty weight: p. 4.
- Eqs. 15-20: §3.3, p. 4. Eqs. 21-23: §3.4, pp. 4-5. Iteration and multi-scale: §3.5, p. 5.
- Implementation, data, error measure, settings, discussion: §4, p. 6. Fig. 1 and Table 1: p. 7. References: pp. 6 and 8.
