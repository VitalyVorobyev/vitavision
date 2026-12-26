---
paper_id: schweighofer2006-planar-pose
title: "Robust Pose Estimation from a Planar Target"
authors: ["G. Schweighofer", "A. J. Pinz"]
year: 2006
url: https://doi.org/10.1109/tpami.2006.252
created: 2026-12-26
relevant_atlas_pages: [pose-estimation, lu-orthogonal-iteration, epnp]
---

Cache edition note: the cached PDF is the journal version (IEEE TPAMI 28(12), pp. 2024-2030, seven pages).

# Setting

Pose of a calibrated camera from $n$ coplanar, non-collinear model points $p_i = [p_{ix}, p_{iy}, 0]^\top$ and their measured image points, given as directions $\hat v_i$ in camera coordinates, with $v_i \propto R p_i + t$ (Eq. 1). The model coordinate system sits at the model centre (§2). Theory allows a unique pose from four or more such points; the paper is about the fact that the error function nevertheless often has two local minima, so iterative solvers return the wrong pose (§1, §4).

Outputs: one pose $(\hat R, \hat t)$, the candidate with the lowest object-space error.

# Core idea

Planar pose has a second local minimum that corresponds, roughly, to the target tilted the other way. Take any iterative solver's answer as the first minimum. Change coordinates so that the model centre lies on the optical axis and the two tilts differ only by a rotation about one axis. Along that axis the object-space error is a rational function whose stationary points are the roots of a quartic. Refine every minimum with the iterative solver and keep the one with the lower error.

# Claimed contributions

The paper has no enumerated list; these are the claims of the abstract, §1 and §6.

- C1: An investigation of planar pose ambiguity under full perspective, showing two distinct local minima "for cases with wide angle lenses and close range targets" (Abstract, paraphrase of the sentence).
- C2: A numerical method that finds all minima of the object-space error for a given configuration (§1, §3).
- C3: An interpretation of the two minima and an analytic solution that locates the second (Abstract; §4).
- C4: A robust pose algorithm that the authors report outperforms four other pose estimators on synthetic data (Abstract; §5).

# Algorithm

## Error functions (§2)

Image-space error (Eq. 2), used in bundle adjustment:
$$E_{is}(\hat R, \hat t) = \sum_{i=1}^{n} \left[ \left( \frac{\hat v_{ix}}{\hat v_{iz}} - \frac{R_x^t p_i + t_x}{R_z^t p_i + t_z} \right)^2 + \left( \frac{\hat v_{iy}}{\hat v_{iz}} - \frac{R_y^t p_i + t_y}{R_z^t p_i + t_z} \right)^2 \right]$$
with $R_x^T, R_y^T, R_z^T$ the rows of $R$. Object-space error (Eq. 3), as used by Lu, Hager and Mjolsness and by Wunsch and Hirzinger (1996):
$$E_{os}(\hat R, \hat t) = \sum_{i=1}^{n} \left\| (I - \hat V_i)(\hat R p_i + \hat t) \right\|^2, \qquad \hat V_i = \frac{\hat v_i \hat v_i^t}{\hat v_i^t \hat v_i}.$$
The paper works with $E_{os}$ because it is easier to parameterise. In its example the two functions have very similar minima.

Optimal translation for a fixed rotation (Eq. 4, from Lu et al.):
$$\hat t_{opt} = \frac1n \Big(I - \frac1n \sum_j \hat V_j\Big)^{-1} \sum_j (\hat V_j - I)\hat R p_j = G \sum_j (\hat V_j - I)\hat R p_j,$$
so that (Eq. 5)
$$E_{os}(\hat R) = \sum_{i=1}^{n} \Big\| (I - \hat V_i)\Big(\hat R p_i + G \sum_j (\hat V_j - I)\hat R p_j\Big) \Big\|^2.$$

## Analysis tool: all minima numerically (§3)

Not part of the fast algorithm; used to count minima.

- $\hat R(\alpha,\beta,\gamma) = R_x(\alpha) R_y(\beta) R_z(\gamma)$ (Eq. 6).
- Each angle $\phi$ is replaced by a half-angle-tangent variable $\phi_t$ (Eq. 7) with $\cos\phi = s_\phi (1-\phi_t^2)/(1+\phi_t^2)$, $\sin\phi = s_\phi 2\phi_t/(1+\phi_t^2)$, $s_\phi \in \{-1, 1\}$ (Eq. 8). Eq. 7 as printed puts the square root over the numerator only, which is not $\tan(\phi/2)$; it is a misprint relative to Eq. 8.
- Example (Eq. 9): $R_{x,s_\alpha}(\alpha_t) = \frac{1}{1+\alpha_t^2}\begin{bmatrix}1+\alpha_t^2 & 0 & 0\\ 0 & s_\alpha(1-\alpha_t^2) & s_\alpha(-2\alpha_t)\\ 0 & s_\alpha(2\alpha_t) & s_\alpha(1-\alpha_t^2)\end{bmatrix}$.
- With the symmetry $\hat R(\alpha,\beta,\gamma) \equiv \hat R(\alpha+\pi, 3\pi-\beta, \gamma+\pi)$ and $s_\gamma = 1$, four sign combinations remain, each (Eq. 10) $E_{s_\alpha,s_\beta} = P_{s_\alpha,s_\beta}(\alpha_t,\beta_t,\gamma_t) / \big[(1+\alpha_t^2)^2 (1+\beta_t^2)^2 (1+\gamma_t^2)^2\big]$, with $P$ a polynomial the paper calls "of order five".
- Stationary points: $\frac{\partial P}{\partial \phi_t}(1+\phi_t^2) - 4\phi_t P = 0$ for $\phi_t = \alpha_t, \beta_t, \gamma_t$ (Eq. 11-12).
- Solve by interval subdivision with Bernstein-expansion bounds, starting from $[-\pi/2, \pi/2]$ for each variable, at most 20 subdivisions per variable (the paper states an interval size of $1/2^{20} \approx 2\cdot10^{-6}$ rad). Classify each interval with interval bounds on the eigenvalues of the $3\times3$ Hessian (Eq. 13); keep minima with all model points in front of the camera.

## Robust Pose Estimation Algorithm for Planar Targets (§4)

Assumption: $E_{os}$ has either one minimum (the correct one) or two, and with two the correct one has the lower error.

1. Estimate a first pose $\hat P_1 = (\hat R_1, \hat t_1)$ with any iterative pose algorithm (the experiments use Lu et al.). It is one local minimum.
2. Rotate the camera frame by $R_t$ such that $R_t \hat t_1 = [0, 0, \|\hat t_1\|]^\top$ (Eq. 14-16): $\tilde v_i = R_t \hat v_i$, $\tilde t_1 = R_t \hat t_1$, $\tilde R_1 = R_t \hat R_1$. The model centre now projects onto the optical axis. The error function keeps its shape (Appendix A, rotation invariance, Eq. 27).
3. Pick a rotation $\tilde R_z$ about the model normal and set $\tilde p_i = \tilde R_z^{-1} p_i$ (still planar, $z = 0$), so that $\tilde R_1 \tilde R_z = R_z(\tilde\gamma_1) R_y(\tilde\beta_1) R_x(\tilde\alpha_1)$ has $\tilde\alpha_1 = 0$ (Eq. 17-19). Appendix B: the element $(\tilde R_1 R_z(\phi))_{32}$ must vanish, $R_{32}\cos\phi - R_{31}\sin\phi = 0$, so $\phi = \arctan(R_{32}/R_{31})$ (Eq. 28-29).
4. Fix $\tilde\gamma = \tilde\gamma_1$ and find all local minima over $\tilde\beta$ and $\tilde t$ of $E_{os} = \sum_i \|(I - \tilde V_i)(R_z(\tilde\gamma) R_y(\tilde\beta) \tilde p_i + \tilde t)\|^2$ (Eq. 20). Justification (Eq. 21): since $\tilde t_1$ is on the optical axis, $R_z(\tilde\gamma)\tilde t_1 = \tilde t_1$, so $R_z(\tilde\gamma)$ only rotates about the optical axis and leaves the geometry between image plane and model plane unchanged.
5. Undo the transformations for all local minima to get poses $\hat P_i$ (printed as "Steps 1 and 2"; the transformations are those of steps 2 and 3).
6. Refine every $\hat P_i$ with the iterative algorithm of Lu et al. to get $P_i^\star$.
7. Return the pose with the lowest $E_{os}$.

Note's derivation for step 5 (the paper only says to undo the transformations): $\hat R = R_t^\top R_z(\tilde\gamma_1) R_y(\tilde\beta) \tilde R_z^{-1}$ and $\hat t = R_t^\top \tilde t_{opt}(\tilde\beta)$.

## Solving for the minima (§4.1)

Optimal translation (Eq. 22-23):
$$\tilde t_{opt}(\tilde\beta) = \tilde G \sum_j (\tilde V_j - I) R_z(\tilde\gamma) R_y(\tilde\beta) \tilde p_j, \qquad \tilde G = \frac1n\Big(I - \frac1n\sum_j \tilde V_j\Big)^{-1}$$
(Eq. 22 prints $G$ without the tilde). One-variable error (Eq. 24):
$$E_{os}(\tilde\beta) = \sum_{i=1}^n \Big\| (I - \tilde V_i)\Big( R_z(\tilde\gamma) R_y(\tilde\beta)\tilde p_i + \tilde G \sum_{j=1}^n (\tilde V_j - I) R_z(\tilde\gamma) R_y(\tilde\beta) \tilde p_j \Big) \Big\|^2$$
Half-angle substitution (Eq. 25):
$$R_y(\tilde\beta_t) = \frac{1}{1+\tilde\beta_t^2}\begin{bmatrix} 1-\tilde\beta_t^2 & 0 & 2\tilde\beta_t \\ 0 & 1+\tilde\beta_t^2 & 0 \\ -2\tilde\beta_t & 0 & 1-\tilde\beta_t^2 \end{bmatrix}.$$
The text prints the substitution as $\tilde\beta_t = \tan\frac{1}{2\tilde\beta}$; Eq. 25 requires $\tilde\beta_t = \tan(\tilde\beta/2)$ (misprint).

Setting $\partial E_{os}(\tilde\beta_t)/\partial\tilde\beta_t = 0$ (Eq. 26) gives a polynomial of degree four. In general it has four solutions (extrema); the up to two minima are those with positive second derivative.

# Assumptions

1. Hard: intrinsic parameters are known (§2).
2. Hard: model points are coplanar and not collinear, at least four (Abstract, §1); the reparameterisation uses $p_{iz} = 0$.
3. Hard: the model coordinate origin is the model centre (§2); step 2 places that point on the optical axis.
4. Hard: there are at most two local minima. This is experimental evidence, not a proof: "we found not a single case with more than two local minima of E_os" (§3, paraphrase of symbols).
5. Soft: the first solver's answer is one of the two minima.
6. Soft: the correct minimum has the lower error. Under noise this fails in some cases (§5.2).

# Failure regime

- **Ambiguity depends on tilt, distance, noise and point layout** (§2, §4.1, §5). The number of minima depends on the camera pose and on the model points.
- **Illustrative noise-free example (§2, Figs. 2-3).** Square of side 2 m (points $[\pm1, \pm1, 0]$ m), focal length 800 pixels, pixel size $8\cdot10^{-6}$ m, rotation $\alpha$ about the y-axis. The paper varies one of $\|t\|$ or $\alpha$ at a time with the other parameters held fixed, so the translation is not re-optimised as in Eq. 4; the thresholds change when it is. At $\alpha = 60^\circ$: one minimum for $\|t\| < 3.06$ m (target field of view about $36.2^\circ$ as the paper states it); second minima at $\beta = -49.6^\circ, -56.0^\circ, -58.6^\circ$ for $\|t\| = 4, 6, 10$ m, more pronounced with distance; in the orthographic limit the second minimum has zero error at $\beta = -60^\circ$. At $\|t\| = 6$ m: second minima at $\beta = -30.1^\circ, -43.9^\circ, -56.0^\circ, -76.5^\circ, -78.8^\circ$ for $\alpha = 40^\circ, 50^\circ, 60^\circ, 70^\circ, 80^\circ$ (as printed; the $70^\circ$ entry breaks the progression of the others, and a recomputation of the example at verification gives about $-67.5^\circ$, so the printed value is probably a digit transposition), and none for $\alpha < 34.8^\circ$.
- **Near-frontal views.** Noise-free: one solution when the image plane is nearly parallel to the model plane ($\alpha \le 15^\circ$); for $\alpha > 20^\circ$ almost always two. The plotted noise-free curve of Fig. 7 does not fully support the $15^\circ$ statement: its one-solution rate reads about 0.93 at $7.5^\circ$, 0.86 at $10.5^\circ$ and 0.52 at $13.5^\circ$. With 2 pixel noise, more than 35 % of near-frontal cases still have two solutions (§5.2, Fig. 7).
- **Transition band.** Between $10^\circ$ and $20^\circ$ tilt the algorithm's success rate falls below 95 % because noise affects the change from one minimum to two (§5.2, Fig. 8).
- **Noise.** Correct-pose rate falls from 100 % (noise free) to 83.7 % at 6 pixels of Gaussian noise (§5.2, Fig. 5).
- **Small tilt.** The two minima have very similar errors, although $E_{os}$ of the correct one is lower in the numerical study (§5.1, Fig. 4b).
- **Outliers, lens distortion, non-planar targets** are not treated in the paper.

# Numerical sensitivity

- The quartic of step 4 has closed-form or companion-matrix roots; the paper only says it "can be easily solved" (§4.1).
- The direct solutions of Eq. 26 (all poses $\hat P_i$, not only the second) are approximate: refinement by the iterative solver changes their rotation by a mean that "is always below three degrees" (§5.2, Fig. 6) and grows with noise.
- The exhaustive minimum search of §3 needed about 60,000 inspected intervals and about 1 hour per experiment on a 2.4 GHz PC (§5.1; the paper prints "60.000"). The paper gives no run time for the robust algorithm itself.
- $I - \frac1n\sum_j \hat V_j$ must be invertible (Eq. 4). The paper does not discuss this.

# Reported results

Setup for §5 (all synthetic): 10 random points with $x_i, y_i \in [-1, 1]$, $z_i = 0$; random rotation; translation chosen so that the projections lie at a random image position with a Feret box of at most 200 pixels; Gaussian noise on image points; $f_x = f_y = 800$, principal point $(320, 240)$, image $640 \times 480$.

**Number of minima (§5.1).** 600 experiments with 2 pixel noise. Never more than two. The share with two minima decreases at low tilt, "but on average there are at least 80 percent of cases with two minima".

**Correct-pose rate against noise (§5.2, Fig. 5).** 1000 models and poses at each of 13 noise levels from 0 to 6 pixels.

| method | rate |
|---|---|
| this algorithm | 100 % at 0 px, 83.7 % at 6 px |
| Lu et al.; Araujo et al. (iterative) | just above 50 % |
| planar POSIT (Oberkampf et al.), keeps two solutions | comparable, slightly lower |
| Ansar and Daniilidis (direct) | 100 % at 0 px, then decreases significantly |

**Against tilt at 2 pixel noise (§5.2, Fig. 8).** Above 95 % for all tilt angles except $10^\circ$-$20^\circ$ (as stated in the text; in the figure two plotted points outside that band, near $32^\circ$ and $67^\circ$, read about 93-94 %). Where two solutions occur, the text says the other algorithms drop to as low as 50 %; plotted points in Fig. 8 go down to about 32 %. "algorithm performs slightly better than POSIT [12], but significantly outperforms all other algorithms" (§5.2).

**Count discrepancy.** Fig. 4a (exhaustive search, 2 pixel noise) shows roughly 80 % of low-tilt cases with two minima, read from the figure; Fig. 7 (rate of having one solution, 2 pixel noise) shows roughly 45-65 % one-solution cases below $10^\circ$ tilt, read from the figure. The paper does not reconcile the two.

**Code.** Matlab code on the Graz group page; a C++ implementation in ARToolKitPlus (footnote 5).

# Applicability

- Use when: pose of a planar target (marker, board, AR tracking target) from a single view, where pose flips and jitter between frames are a problem; as a disambiguation wrapper around an iterative PnP solver.
- Don't use when: points are not coplanar; intrinsics are unknown; correspondences contain outliers that have not been removed (not treated by the paper).
- Compared against: Lu, Hager and Mjolsness (orthogonal iteration), Araujo et al., Ansar and Daniilidis, planar POSIT (Oberkampf et al.).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| lu-orthogonal-iteration | "iterative pose estimation algorithm. In our experiments, we" used the algorithm of [3] (§4, step 1); it is also the refiner of step 6; "performance of other algorithms drops down to rates as low as 50 percent" (§5.2, paraphrase across lines) | feeds_into (from `lu-orthogonal-iteration` to the new page) | medium | The method is a wrapper that reuses the iterative solver, its object-space error and its closed-form translation. Not `extended_by`: the contribution is a different method (second-minimum search) and step 1 admits any iterative solver. Chronology 2000 <= 2006 holds. |
| planar POSIT, Oberkampf et al. (not registered) | ambiguity "neglected in the literature" except for their work (§6); POSIT for planar targets "does not analyze the perspective" situation and is an efficient heuristic (§1) | none (no id, no page) | high | The closest prior method. |
| Ansar and Daniilidis; Araujo et al. (not registered) | Experimental baselines (§5.2) | none (no id, no page) | high | |
| epnp | no statement (EPnP is later) | none from this paper | high | The EPnP paper reports the ambiguity and points to this method; that evidence is in lepetit2009-epnp. |
| apriltag, aruco-fiducial-markers | ARToolkit and other planar markers are named as applications (§1) | none (data-flow) | high | |

# Connections

- Builds on: lu2000-orthogonal-iteration (error function, optimal translation, iterative solver), fischler1981-ransac (cited in the list of pose approaches); Oberkampf et al. 1996, Garloff and Zettler 1998 (Bernstein bounds), not registered.
- Enables: pose estimation for planar fiducials; lepetit2009-epnp reports using this method with Lu et al. for tilted planar targets (from that note).
- Refutes / supersedes: none stated.

# Atlas update plan

Relations below are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: schweighofer-pinz-planar-pose
Type: algorithm
Category: geometry
Primary source: this paper (references: lu2000-orthogonal-iteration, lepetit2009-epnp)

- Goal: a unique pose from a planar target by evaluating both local minima of the object-space error.
- Algorithm: `:::definition` of $E_{os}$ (Eq. 3) and the optimal translation (Eq. 4); seven-step procedure; the quartic (Eq. 24-26) and the frame change (Eq. 14-21, Appendix B).
- Implementation: the reduction to one rotation angle and the root selection by second derivative.
- Remarks: when the ambiguity appears (tilt, distance, noise); 100 % to 83.7 % against noise on synthetic data; no outlier handling; the two-minima bound is empirical; misprints in Eq. 7 and in the half-angle substitution.
- Proposed relation (unconfirmed, to author on `lu-orthogonal-iteration`): `feeds_into` this page, confidence medium.
- References: this paper.

## UPDATE: pose-estimation
Section: Numerical Concerns, "Planar and collinear degeneracy"
- The current wording says the ambiguity "does not arise for a fronto-parallel plane" and is "proved" by Schweighofer and Pinz. From the primary source: the evidence is numerical, not a proof; noise-free, the text says one minimum for tilt up to $15^\circ$ but Fig. 7 already shows two-solution cases below that, so do not state a sharp threshold; with 2 pixel noise more than 35 % of near-frontal cases still have two solutions; the appearance of the second minimum also depends on distance and point layout.
- Say that the two minima occur under full perspective, not only in the weak-perspective limit, and that an iterative solver started in the wrong basin returns the wrong pose.
- Add the paper to `sources.references`.

## UPDATE: lu-orthogonal-iteration
Section: Remarks
- The page notes that Lu et al. do not analyse planar reference sets. Add one bullet: on planar targets the object-space error often has two minima, and Schweighofer and Pinz wrap orthogonal iteration to evaluate both (link the new page).

## UPDATE: epnp
Section: Remarks, planar ambiguity bullet
- Link the new page as the method that resolves the ambiguity.

# Provenance

- Eq. 1-3, ambiguity examples, Figs. 1-3 and footnote 1: §2. Eq. 4-13: §3. Algorithm steps 1-7 and Eq. 14-21: §4. Eq. 22-26: §4.1. Setup, Fig. 4: §5 and §5.1. Figs. 5-8: §5.2. Conclusions: §6. Eq. 27: Appendix A. Eq. 28-29: Appendix B.
- Equations 4-12 and 22-25 were checked against high-resolution renders of the PDF pages; `pdftotext` garbles them. Values "read from the figure" are approximate.
