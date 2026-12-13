---
paper_id: hartley1997-triangulation
title: "Triangulation"
authors: ["R. I. Hartley", "P. F. Sturm"]
year: 1997
url: https://users.cecs.anu.edu.au/~hartley/Papers/triangulation/triangulation.pdf
created: 2026-12-13
relevant_atlas_pages: [epipolar-geometry, fundamental-matrix-eight-point, svd-null-space, dlt-normalisation, pinhole-camera-model, bundle-adjustment, colmap, pose-estimation, stereo-rectification]
---

# Setting

Two-view point triangulation. Inputs: two known camera matrices $P$, $P'$ (hence a known fundamental matrix $F$) and one matched, noisy image-point pair $\mathbf{u} \leftrightarrow \mathbf{u}'$ (homogeneous 3-vectors). Output: the space point $\mathbf{x}$ (Abstract; §1; §3). The paper stresses that the cameras need only be known in an affine or projective frame, not a metric one: "No knowledge of camera calibration is needed." (§1). The noise model is Gaussian displacement of the image coordinates (§3). The camera matrices, and hence $F$, are assumed exact or "great accuracy compared with a pair of matching points in the" two images (§3).

# Core idea

Triangulation is posed as finding the corrected image points $\hat{\mathbf{u}} \leftrightarrow \hat{\mathbf{u}}'$ closest to the measurements that satisfy the epipolar constraint exactly; once found, any triangulation method gives $\mathbf{x}$ because the two rays meet (§3). The cost is the sum of squared image distances (Eq. 2). Any pair of points satisfying the epipolar constraint lies on a pair of corresponding epipolar lines, and for given lines the best points are the feet of the perpendiculars from $\mathbf{u}$, $\mathbf{u}'$, so the cost becomes the sum of squared point-to-line distances over corresponding epipolar-line pairs (Eq. 3, §4.1). The pencil of epipolar lines is parametrised by a scalar $t$, which turns the problem into 1-D minimisation of a rational function $s(t)$ (Eq. 4); setting $s'(t)=0$ gives a degree-6 polynomial $f(t)$ (Eq. 6), and the global minimum is obtained by evaluating $s(t)$ at its roots (and at $t=\infty$). The method is non-iterative, is called the "Polynomial method", and is invariant under projective transformations of space because the cost is expressed purely in image quantities (§2, §3, §4). The paper also benchmarks six other methods (Linear-Eigen, Linear-LS, Iterative-Eigen, Iterative-LS, Mid-point, Poly-Abs) in §5–§9.

Equations (PDF page numbers equal printed page numbers; read from the rendered pages):

- Invariance definition (§2, p.2): $\mathbf{x} = \tau(\mathbf{u},\mathbf{u}',P,P')$; $\tau$ is invariant under $H$ if $\tau(\mathbf{u},\mathbf{u}',P,P') = H^{-1}\tau(\mathbf{u},\mathbf{u}',PH^{-1},P'H^{-1})$.
- Eq. 1 (§3, p.3): $\mathbf{u}'^\top F \mathbf{u} = 0$.
- Eq. 2 (§3, p.3): minimise $d(\mathbf{u},\hat{\mathbf{u}})^2 + d(\mathbf{u}',\hat{\mathbf{u}}')^2$ subject to $\hat{\mathbf{u}}'^\top F \hat{\mathbf{u}} = 0$; $d(\cdot,\cdot)$ is Euclidean distance.
- Eq. 3 (§4.1, p.4): minimise $d(\mathbf{u},\boldsymbol{\lambda})^2 + d(\mathbf{u}',\boldsymbol{\lambda}')^2$ over all pairs of corresponding epipolar lines $\boldsymbol{\lambda},\boldsymbol{\lambda}'$.
- Canonical frame (§4.2, p.4–5): after a rigid transformation of each image, $\mathbf{u} = \mathbf{u}' = (0,0,1)^\top$ and the epipoles are $(1,0,f)^\top$ and $(1,0,f')^\top$; $f=0$ means the epipole is at infinity. Because $F(1,0,f)^\top = (1,0,f')F = 0$,
$$F = \begin{pmatrix} ff'd & -f'c & -f'd \\ -fb & a & b \\ -fd & c & d \end{pmatrix}.$$
The paper does not write out the transforms or the recovery of $\hat{\mathbf{u}},\hat{\mathbf{u}}'$. (note's inference, verified numerically: translate each point to the origin with $T, T'$; rotate with $R, R'$ so the epipoles, scaled to $e_1^2+e_2^2=1$, become $(1,0,f)^\top, (1,0,f')^\top$; replace $F$ by $R'T'^{-\top}FT^{-1}R^\top$ and read $a,b,c,d$ from its lower-right block; $\hat{\mathbf{u}}$ is the foot of the perpendicular from the origin to $\boldsymbol{\lambda} = \boldsymbol{\lambda}(t_{\min})$, $(-\lambda_1\lambda_3, -\lambda_2\lambda_3, \lambda_1^2+\lambda_2^2)^\top$, likewise $\hat{\mathbf{u}}'$ on $\boldsymbol{\lambda}'$; map back with $T^{-1}R^\top$, $T'^{-1}R'^\top$.)
- Epipolar line through $(0,t,1)^\top$ and the epipole (p.5): $\boldsymbol{\lambda}(t) = (0,t,1)^\top \times (1,0,f)^\top = (tf, 1, -t)^\top$, with $d(\mathbf{u},\boldsymbol{\lambda}(t))^2 = t^2/(1+(tf)^2)$.
- Corresponding line (p.5): $\boldsymbol{\lambda}'(t) = F(0,t,1)^\top = (-f'(ct+d),\; at+b,\; ct+d)^\top$, with $d(\mathbf{u}',\boldsymbol{\lambda}'(t))^2 = (ct+d)^2 / \big((at+b)^2 + f'^2(ct+d)^2\big)$.
- Eq. 4 (p.5): $s(t) = \dfrac{t^2}{1+f^2t^2} + \dfrac{(ct+d)^2}{(at+b)^2 + f'^2(ct+d)^2}$.
- Eq. 5 (p.5): $s'(t) = \dfrac{2t}{(1+f^2t^2)^2} - \dfrac{2(ad-bc)(at+b)(ct+d)}{\big((at+b)^2+f'^2(ct+d)^2\big)^2}$.
- Eq. 6 (p.5): $f(t) = t\big((at+b)^2 + f'^2(ct+d)^2\big)^2 - (ad-bc)(1+f^2t^2)^2(at+b)(ct+d) = 0$. The paper gives this sextic only in this factored form; it does not list expanded coefficients, and it does not give an explicit root-finding procedure beyond finding the roots of $f(t)$ "and evaluating the function s(t) given by (4) at" each root (§4.2, p.6). It states the polynomial has degree 6 (p.6). (note's inference: the degree-6 term comes from the second product, $(1+f^2t^2)^2 (at+b)(ct+d)$, of degree $4+2$, with leading coefficient $-(ad-bc)f^4ac$; the first term has degree $1+4=5$. The degree is lower when $f=0$, $a=0$, $c=0$ or $ad=bc$.)
- Asymptote (§4.2, p.6): also check 'the asymptotic value of s(t) as t → ∞', printed as the epipolar line '$-fu = 1$'. (note's inference: $\boldsymbol{\lambda}(t)/t \to (f,0,-1)^\top$, the line $fu = 1$ through the epipole $(1/f,0)$, so the printed sign is a slip, and a page should write $fu = 1$; $s(\infty) = 1/f^2 + c^2/(a^2 + f'^2c^2)$, infinite when $f = 0$.)
- Eq. 7 (§5.1, p.8): $u\,\mathbf{p}_3^\top\mathbf{x} = \mathbf{p}_1^\top\mathbf{x}$, $v\,\mathbf{p}_3^\top\mathbf{x} = \mathbf{p}_2^\top\mathbf{x}$, from $w\mathbf{u}=\ldots$: $wu = \mathbf{p}_1^\top\mathbf{x}$, $wv = \mathbf{p}_2^\top\mathbf{x}$, $w = \mathbf{p}_3^\top\mathbf{x}$ (p.7), where $\mathbf{p}_i^\top$ is the $i$-th row of $P$. Two views give four linear equations $A\mathbf{x}=\mathbf{0}$, $A$ a $4\times 4$ matrix.
- Linear-Eigen (p.8): minimise $\|A\mathbf{x}\|$ subject to $\|\mathbf{x}\|=1$; solution is the unit eigenvector of $A^\top A$ for its smallest eigenvalue (the paper's wording is "smallest eigenvector"). Linear-LS (p.8): set $\mathbf{x}=(x,y,z,1)^\top$, giving 4 non-homogeneous equations in 3 unknowns, solved by least squares.
- Non-invariance argument (p.8): replacing $P,P'$ by $PH^{-1},P'H^{-1}$ turns $A$ into $AH^{-1}$; neither $\|\mathbf{x}\|=1$ nor $\mathbf{x}=(x,y,z,1)^\top$ is preserved under projective $H$; $\mathbf{x}=(x,y,z,1)^\top$ is preserved under affine $H$.
- Iterative weights (§5.2, p.9): the algebraic error of the first equation of (7) is $\epsilon = u\,\mathbf{p}_3^\top\mathbf{x} - \mathbf{p}_1^\top\mathbf{x}$ and the image error is $\epsilon' = \epsilon/\mathbf{p}_3^\top\mathbf{x} = u - \mathbf{p}_1^\top\mathbf{x}/\mathbf{p}_3^\top\mathbf{x}$, so equations of view 1 are scaled by $1/w_i$ with $w_i = \mathbf{p}_3^\top\mathbf{x}_{i-1}$ and equations of view 2 by $1/w'_i$ with $w'_i = \mathbf{p}'^\top_3\mathbf{x}_{i-1}$; start $w_0 = w'_0 = 1$.
- Mid-point (§5.3, p.10): $P = (M \mid -M\mathbf{c})$; a point on the ray is $\mathbf{c} + \alpha M^{-1}\mathbf{u}$; solve $\alpha M^{-1}\mathbf{u} - \alpha' M'^{-1}\mathbf{u}' = \mathbf{c}' - \mathbf{c}$ (3 equations, 2 unknowns) by linear least squares; the estimate is $(\mathbf{c} + \alpha M^{-1}\mathbf{u} + \mathbf{c}' + \alpha' M'^{-1}\mathbf{u}')/2$.
- Poly-Abs (§5.4, p.10): $s_2(t) = \dfrac{|t|}{\sqrt{1+f^2t^2}} + \dfrac{|ct+d|}{\sqrt{(at+b)^2+f'^2(ct+d)^2}}$; $s_2'(t) = \omega_1 \dfrac{1}{(1+f^2t^2)^{3/2}} - \omega_2 \dfrac{(ad-bc)(at+b)}{\big((at+b)^2+f'^2(ct+d)^2\big)^{3/2}}$, with $\omega_1,\omega_2 \in \{-1, 1\}$ depending on the signs of $t$ and $ct+d$. Setting $s_2' = 0$, separating and squaring gives $\dfrac{1}{(1+f^2t^2)^3} = \dfrac{(ad-bc)^2(at+b)^2}{\big((at+b)^2+f'^2(ct+d)^2\big)^3}$ (p.11), which "leads to a polynomial of degree 8 in t" (paraphrase of p.11); the paper then evaluates $s_2$ at its roots only. (note's inference, checked numerically: $s_2$ has kinks at $t=0$ and $t=-d/c$ where its global minimum usually lies, so a correct implementation must also evaluate $s_2(0)$, $s_2(-d/c)$ and $s_2(\infty)$; at such a minimum only one of the two image points is corrected.)
- Worked example 1 (§4.3, p.6): $f=f'=1$, $F = \begin{pmatrix} 4&-3&-4\\-3&2&3\\-4&3&4\end{pmatrix}$ gives $s(t) = \dfrac{t^2}{1+t^2} + \dfrac{(3t+4)^2}{(2t+3)^2+(3t+4)^2}$, with three minima (Fig. 1). (note's inference: reading $a=2,b=3,c=3,d=4$ off this $F$ in the canonical form reproduces this $s(t)$.)
- Worked example 2 (§4.3, p.6–7): $f=f'=1$, $F = \begin{pmatrix} 0&-1&0\\1&2&-1\\0&1&0\end{pmatrix}$ gives $s(t) = \dfrac{t^2}{t^2+1} + \dfrac{t^2}{t^2+(2t-1)^2}$, an exact match at $t=0$ plus a second local minimum at $t=1$ (Fig. 2).

# Claimed contributions

- C1: a non-iterative algorithm that finds the global minimum of the image-space squared-error cost (Eq. 2): "In this paper a non-iterative solution is given that" finds a global minimum (Abstract, line 20 of the text).
- C2: the method is invariant to projective (and affine) transformations of space and needs no camera calibration (Abstract; §1 "No knowledge of camera calibration is needed."; §2; §3).
- C3: local minima of the cost exist, "are avoided by the new method" (Abstract; §4.3 examples with three minima and with a spurious minimum despite a perfect match).
- C4: an extensive comparison against several other methods in which the new method "consistently gives superior results" (Abstract; §6–§9).
- C5: a variant, Poly-Abs, minimising the sum of absolute (not squared) image distances, solved via a degree-8 polynomial (§5.4).
- C6: a simple iterative reweighting scheme for the linear methods (Iterative-LS, Iterative-Eigen) that is cheaper than the Polynomial method but may fail to converge (§5.2).

# Assumptions

1. Camera matrices $P$, $P'$, hence $F$, are known exactly or very accurately relative to the point-pair error (hard; §3 "We assume that the camera matrices, and hence the fundamental matrix, are know").
2. Image-coordinate noise is zero-mean Gaussian displacement of the measured points; optimality ("provably optimal") holds only under this model (hard for the optimality claim; §3, §4).
3. Exactly two views. The paper says the Polynomial methods are "not especially easily generalizable to more" than two images (§9, p.19).
4. Neither image point lies at an epipole (hard for the derivation; §4.2): if both do, the point's position on the baseline cannot be determined; if only one does, the space point coincides with the other camera centre.
5. A rigid transformation can be applied to each image to bring the point to the origin and the epipole to the $x$-axis without changing the cost (§4.2; exact under Euclidean distance on the image plane).
6. The cameras are related by a fundamental matrix with a finite $f$ or $f=0$ (epipole at infinity is allowed, §4.2).
7. Image coordinates are the measurement frame of the noise: Eq. 2 is an unweighted Euclidean sum, so optimality needs isotropic, equal-variance Gaussian noise in both images, and only rigid image transforms leave the cost unchanged (§4.2). The projective invariance is with respect to 3D transformations $H$ of the cameras, not image-plane transformations (note's inference from §2-§4).

# Failure regime

- The paper's own limiting cases (§4.2): both points at the epipoles leaves the position along the baseline undetermined; one point at an epipole forces the space point onto the other camera centre.
- Multiple local minima of $s(t)$ can occur (up to three; Fig. 1), and one can occur even for a perfect match (Fig. 2). The paper concludes that an iterative search for the minimum of (2), or equivalently (3), started from an arbitrary initial point can end in a local minimum, "in the case of perfect point matches." (§4.3, p.7; paraphrase, the quote is the end of the sentence).
- For other methods, the paper reports: Iterative-LS/Eigen "sometimes fails to converge" near the epipoles (perhaps "5% of the time", §5.2; "about 1% of trials" with noise above 2 pixels for Iterative-Eigen in the near-point configuration, Graph 4, p.14 — the two figures are as printed and refer to different conditions). The paper used the Polynomial method as a fallback after 10 iterations without convergence (§5.2).
- Mid-point is by far the worst under affine or projective transformation (§5.3); Linear-LS fails for points at infinity because of the $(x,y,z,1)^\top$ parametrisation (§5.1).
- In real-image experiments the error is large for higher noise levels, "because there is little movement between the images" (Graph 10 caption, p.18).

# Numerical sensitivity

- The reduction to a single-variable problem needs a sextic root-finder (§4.2); the paper checks $s(t)$ at the real part of every root, real or complex, to avoid deciding which are real, and also checks $t \to \infty$ (§4.2, p.6).
- Euclidean-frame accuracy: Mid-point and linear methods perform about as well in 3D error for Euclidean reconstruction but "may be orders of magnitude inferior" for affine or projective reconstruction (§9, p.20). In the paper's graphs the Mid-point 3D error goes off scale at 1 pixel noise for projective reconstruction (Graph 8, p.16).
- 2D and 3D errors are "not well correlated" (Graph 3, p.14): the Polynomial method is optimal in 2D error and marginally worse in 3D error for Euclidean reconstruction near points (Graph 1, p.13).
- Linear-LS and Iterative-LS are affine-invariant; Linear-Eigen is not, and Iterative-Eigen is not but "almost" so (§5.1, §5.2, Graph 9).
- Relative timing (§8, p.18; headed "approximate relative relative speeds" but larger = slower, so these are relative costs; "relative measurements only", no units; §9's "factor of 2 or 3" and Iterative-LS "about 3 times as fast" do not match the table ratios 28/4–28/10 and 28/6): Poly 28, Linear-Eigen 6, Iterative-Eigen 10, Mid-point 4, Poly-Abs 60, Linear-LS 4, Iterative-LS 6. All algorithms "will process several thousands of points per second".
- The paper does not discuss floating-point precision, root-finder conditioning, or the case $f$ very large.

# Applicability

- Use when (paper's recommendation): two images, a known $F$ (or camera pair), and time is not an issue: "Poly This is the method of choice when there are only two images and time is not an" issue (§9, p.19). "In summary, the Polynomial or Poly-Abs method is the method of choice for almost" all applications (§9, p.20).
- For Euclidean reconstruction: "For Euclidean reconstruction, the linear methods are a possible alternative choice, as long" as 2D error is not important (§9, p.20).
- Don't use: Mid-point — "Mid-point This is not a method that one could recommend in any circumstances. Even" for Euclidean reconstruction (§9, p.19). Linear-LS "should not be used for projective reconstruction" (§9, p.19).
- The iterative linear methods require a backup in unstable configurations: if such a method is used there must be a back-up method such as the polynomial method (§9, p.19; paraphrase).
- Compared against: Linear-Eigen, Linear-LS, Iterative-Eigen, Iterative-LS, Mid-point, Poly-Abs (§5–§9).

Experimental setup (for page-drafting; all from §6–§7):

- Config. 1 (robot moving down a corridor, epipoles near the image centre; §6, p.11): camera separation 1 unit; point-sphere radius 0.05; sphere centre on the baseline at 0.15 (near) or 0.55 (far) units from the second (front) camera's projection centre (§6 bullets, Fig. 3; p.12 says "first camera", a slip); same calibration matrix $K = \mathrm{diag}(700, 700, 1)$ for both cameras.
- Config. 2 (nearly parallel cameras, aerial case): a "fairly benign" configuration for which most methods worked relatively well (§6, p.11).
- Protocol (§6, p.11–12): 50 random points in the common field of view; Gaussian noise of 1 to 10 pixels standard deviation in a $700\times700$ image; each point reconstructed 100 times; "Every data point in the graph is the result of 5000 trials" (p.12). Affine/projective invariance tested by transforming the cameras so one has the form $(I\mid 0)$ (p.12).
- Real images (§7, p.17–18): the image pair of Beardsley et al. [2]; points corrected by an average of 0.02 pixels to match a Euclidean model; 10 runs per noise level; error unit is the side of one dark square. The projective frame was computed once with noiseless data. Result (Graph 10): Polynomial beats Mid-point; Linear-LS, Linear-Eigen, Iterative-LS and Iterative-Eigen "gave results close to the" Polynomial method. In this pair the epipoles are distant from the images; the paper expects the Polynomial methods' advantage to be 'more pronounced' when the epipoles are close (§7, p.18).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Mid-point method (Beardsley et al. ECCV 1994, ref [2]; no paper id in `docs/papers/index.yaml`) | "The importance of a good method for triangulation is clearly shown by Beardsley et. al." (§1); the Mid-point method is "not a method that one could recommend in any circumstances" (§9) | none (no Atlas page and no registered id; Rule B does not apply, same problem class; cover it inline as a baseline) | n/a | Beardsley et al. is not registered; do not invent an id. |
| `epipolar-geometry` | "The solution relies on the concepts of epipolar correspondence and the fundamental" matrix (§1, lines 52–53) | none (prerequisite, not a relation) | n/a | belongs in `prerequisites` of any triangulation page. |
| `fundamental-matrix-eight-point` | the cost uses $F$ and the constraint $\hat{\mathbf{u}}'^\top F\hat{\mathbf{u}}=0$ (§3); the paper does not cite the eight-point method | none | n/a | Paper does not position against it. Shared Hartley authorship is not a stated relation. |
| `colmap` | none stated (1997 paper) | none | n/a | COLMAP §4.3 Eq. 2 uses "the DLT method [26]" as its two-view triangulation (Linear-Eigen-style, §5.1 here) and cites this paper as [27] among triangulation methods (`schonberger2016-colmap`); no `feeds_into`, since COLMAP is not built on the Polynomial method. |

# Connections

- Builds on: [longuet-higgins1981-eight-point] (cited as [10] for $\mathbf{u}'^\top F\mathbf{u}=0$, §3). Other cited works ([2] Beardsley et al., [5] Hartley–Gupta–Chang for Linear triangulation, [6] Hartley for computing $F$ from cameras, [4] Faugeras) have no paper id in the index.
- Enables: [schonberger2016-colmap] cites this paper as [27] but uses DLT for its two-view triangulation; [triggs2000-bundle-adjustment] (note's inference only: it does not cite this paper).
- Refutes / supersedes: none stated. The paper argues against Mid-point and the linear methods for projective reconstruction (§9).

# Atlas update plan

Role: new page candidate (algorithm `hartley-sturm-triangulation` now; concept `triangulation` later, gated). No existing page cites this paper (`hartley1997-eight-point` is a different paper). The algorithm page needs only this primary source: Goal = optimal two-view triangulation given F under Gaussian image noise; Algorithm = Eq. 2-6 plus the t = ∞ check; baselines Linear-Eigen/LS, Iterative, Mid-point, Poly-Abs inline from §5 and §9; prerequisites epipolar-geometry, pinhole-camera-model, svd-null-space; no relations[] (eight-point and colmap: no build-on; Kneip P3P, Lambda Twist, Lu-Hager-Mjolsness: different problem, Rule B).

## NEW: triangulation
Type: concept
Category: geometry
Primary source: this paper (`hartley1997-triangulation`).
Criterion check: triangulation is a fundamental cross-cutting CV concept (used by stereo, SfM, calibration, multi-view reconstruction) and can support well over 500 words (definition, linear DLT formulation, mid-point, optimal two-view reprojection-error minimisation, projective invariance, conditioning near the baseline). Source diversity (≥3 distinct sources) is NOT yet met within registered papers: only this paper and `schonberger2016-colmap` §4.3 cover triangulation directly; `nister2004-five-point` and `triggs2000-bundle-adjustment` are registered but not verified to treat triangulation. Gate: author only after one or more additional triangulation sources are ingested (for example Hartley–Zisserman's treatment or Lindstrom 2010; neither is registered, so do not invent ids).
- Definition: given $P,P'$ and $\mathbf{u}\leftrightarrow\mathbf{u}'$, find $\mathbf{x}$; trivial without noise, ill-defined with noise (Abstract, §1).
- Mathematical Description: invariance condition (§2); Gaussian-optimal cost Eq. 2 and its epipolar-line reformulation Eq. 3; canonical frame and $F$ form (§4.2); $s(t)$, $s'(t)$, $f(t)$ (Eq. 4–6); linear methods Eq. 7 and Linear-Eigen / Linear-LS (§5.1); iterative weights (§5.2); mid-point (§5.3); Poly-Abs (§5.4).
- Numerical Concerns: local minima and the sextic (§4.3, Figs 1–2); non-invariance of linear methods (§5.1); non-convergence of iterative methods and need for a fallback (§5.2); 2D vs 3D error mismatch (Graph 3).
- Decision table (Polynomial / Poly-Abs / Iterative-LS / Iterative-Eigen / Linear-LS / Linear-Eigen / Mid-point) from §9 with invariance, convergence and relative-time columns from §5, §8.
- Where it appears: stereo/SfM pipelines; link `colmap`, `epipolar-geometry`, `bundle-adjustment`.
- Keep the scope to what the paper states; do not add claims about later methods (optimal $N$-view triangulation, midpoint refinements) without their own sources.

## UPDATE: epipolar-geometry
Section: Mathematical Description (essential-matrix decomposition, where a triangulated point resolves the 4-fold ambiguity)
- Add `hartley1997-triangulation` to `sources.references` only if a sentence is added about optimal two-view triangulation given $F$ (Eq. 2–3 of this paper). Do not add otherwise.

## UPDATE: colmap
Section: Algorithm / Remarks
- No change warranted from this paper alone; optionally add a Remarks bullet that the DLT (Linear-Eigen-style, Eq. 7 here) is the baseline that this paper's §6 evaluates as non-invariant under projective transformation but adequate for Euclidean 3D error. Only if the `colmap.md` Eq. 2 is confirmed to be the same linear system (check against `schonberger2016-colmap` note first).

# Provenance

- Source: author preprint of the CVIU 1997 paper (see Cache issues), 21 pages; local PDF `docs/papers/.cache/hartley1997-triangulation.pdf` (dvips from `triangulation.dvi`, Acrobat Distiller, created 2001) and text `docs/papers/.cache/hartley1997-triangulation.txt`. Equations were read symbol by symbol from rendered PDF pages 3, 5, 6, 7, 8, 10 and 11 (and p.11, which carries the Poly-Abs squared stationary condition and the §6 setup); prose from the `.txt`. Printed page numbers equal PDF page numbers.
- Abstract: p.1. §1 problem: p.1–2 (Mid-point and Beardsley discussion, lines 35–49 of text). §2 invariance: p.2–3. §3 criterion, Eq. 1–2: p.3. §4.1 Eq. 3 and strategy: p.4. §4.2 canonical form, Eq. 4–6: p.4–6. §4.3 local minima, Figs 1–2, two worked examples: p.6–7. §5.1 Eq. 7, Linear-Eigen/LS: p.7–8. §5.2 iterative: p.9–10. §5.3 mid-point: p.10. §5.4 Poly-Abs: p.10–11. §6 experiments: p.11–17 (Graphs 1–9). §7 real images, Graph 10: p.17–18. §8 timing table: p.18. §9 discussion: p.19–20. References: p.20–21.
- Verbatim quotes used above are each on a single line of the `.txt`; where a quotation ends mid-sentence it is because the next line begins with a ligature glyph (the `.txt` renders "fi", "ff", "ffi" as single ligature characters, so plain-ASCII grep fails on those words).

# Cache issues

- The cache is the author preprint (`triangulation.dvi` via dvips, hosted at the author's page), not the journal layout of Computer Vision and Image Understanding, 1997 (doi 10.1006/cviu.1997.0547 per `docs/papers/index.yaml`). Pagination (21 pages), figure numbering and typography will differ from the journal version; cite sections and equation numbers, not page numbers, when referring to the published paper. No journal page numbers can be recovered from this cache.
- No `.html`; math in the `.txt` is garbled (primes and hats are dropped, matrices flattened) and ligature glyphs ("ﬁ", "ﬀ", "ﬃ") break ASCII grep on many words. Equations here were taken from the PDF render.
- The graphs (Graphs 1–10) are line charts whose values are not recoverable from the text; only the captions' qualitative statements are recorded. Figure 1 and 2 tick labels are illegible in the render but survive in the `.txt`: the horizontal axis is θ from −1.5 to 1.5 with $t=\tan\theta$ (footnote 1); the vertical axis spans 0.8–1.6 (Fig. 1) and 0.2–1.2 (Fig. 2).
- Typographical slips in the source, recorded as printed: "smallest eigenvector" (for eigenvalue, §5.1); "sqared" (§4.2); "know" for "known" (§3); the §9 Iterative-LS entry reads "This method is similar in performance and properties to Linear-Eigen" as printed; its other properties (affine-invariant, points at infinity) are Linear-LS's, and the §9 prose compares Iterative-LS with Iterative-Eigen and calls it nearly projective-invariant, so a page should describe Iterative-LS from §5.2/§9 prose (affine-invariant, quite insensitive to projective transformation, about 3 times as fast as Poly, occasional non-convergence) and not repeat the pairing. "$-fu = 1$" for $fu = 1$ (§4.2, p.6). The 5% (§5.2) versus 1% (Graph 4) non-convergence figures are both as printed.
