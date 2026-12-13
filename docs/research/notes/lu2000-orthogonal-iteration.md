---
paper_id: lu2000-orthogonal-iteration
title: "Fast and Globally Convergent Pose Estimation from Video Images"
authors: [C. Lu, G. D. Hager, E. Mjolsness]
year: 2000
url: https://www.cs.jhu.edu/~hager/Public/Publications/PoseLuPAMI98.pdf
created: 2026-12-13
relevant_atlas_pages:
  - pose-estimation
  - epnp
  - bundle-adjustment
  - svd-null-space
  - icp-registration
  - ransac
---

# Setting

**Problem class.** Calibrated absolute pose from point correspondences (the Perspective-n-Point problem; the paper calls it "pose estimation" and uses the photogrammetry term "exterior orientation" only in references). Provenance: §1, §2.1.

**Inputs.** $n \ge 3$ noncollinear 3-D reference points $\mathbf{p}_i = (x_i, y_i, z_i)^t$ in an object frame, and their observed image points $\hat{\mathbf{v}}_i = (\hat u_i, \hat v_i, 1)^t$ on the normalised image plane $z' = 1$ of the camera frame (centre of projection at the origin, optical axis along $+z$). Camera internal calibration (lens distortion and metric-to-pixel mapping) is assumed known (footnote 1, p. 611). Provenance: §2.1, Eq. (1)–(3), Fig. 1, footnote 1.

**Outputs.** $R \in SO(3)$ and $\mathbf{t} \in \mathbb{R}^3$ with $\mathbf{q}_i = R\mathbf{p}_i + \mathbf{t}$ (camera-space coordinates). Provenance: §2.1, Eq. (1)–(2).

**Position stated by the paper.** For three or four points exact solutions exist via fourth/fifth-degree polynomial systems; for more than four points "closed form solutions do not exist" and photogrammetry uses nonlinear least squares (Gauss-Newton); approximate methods relax orthogonality and/or simplify the camera model (§1). The paper's pitch: a fast, globally convergent iteration that keeps $R$ exactly orthogonal at every step (abstract, §1).

# Core idea

Instead of the usual image-space collinearity error (Eq. 8, minimised over Euler angles by Gauss-Newton or Levenberg-Marquardt), the paper minimises an **object-space collinearity error**: the camera-frame point $R\mathbf{p}_i + \mathbf{t}$ should equal its own orthogonal projection onto the line of sight of the observed image point (Eq. 5, Fig. 2). With the observed line-of-sight projection matrix

$$\hat V_i = \frac{\hat{\mathbf v}_i \hat{\mathbf v}_i^t}{\hat{\mathbf v}_i^t \hat{\mathbf v}_i} \tag{18}$$

(a symmetric idempotent projector, properties Eq. 7a–c), the error vector is $\mathbf e_i = (I - \hat V_i)(R\mathbf p_i + \mathbf t)$ (Eq. 17) and the objective is

$$E(R,\mathbf t) = \sum_{i=1}^n \|(I - \hat V_i)(R\mathbf p_i + \mathbf t)\|^2 \tag{19}$$

Provenance: §2.1 Eq. (5)–(7), §3.2 Eq. (17)–(19).

For fixed $R$, $E$ is quadratic in $\mathbf t$ and the optimal translation is closed-form (setting $\partial E/\partial\mathbf t = 0$ with Eq. 7b-c gives Eq. 20; checked at verification),

$$\mathbf t(R) = \frac1n\Big(I - \frac1n\sum_j \hat V_j\Big)^{-1}\sum_j(\hat V_j - I)R\mathbf p_j. \tag{20}$$

The matrix $I - \frac1n\sum_i \hat V_i$ is shown positive definite (Eq. 21, "generally strictly greater than zero"; it degenerates only if all scene points project to the same image point). Provenance: §3.2 Eq. (20)–(21), p. 613–614.

Substituting $\mathbf t(R)$ and defining $\mathbf q_i(R) = \hat V_i(R\mathbf p_i + \mathbf t(R))$, $E(R) = \sum_i \|R\mathbf p_i + \mathbf t(R) - \mathbf q_i(R)\|^2$ (Eq. 22–23), which resembles the absolute-orientation problem (Eq. 10) except that the "target" points $\mathbf q_i(R)$ depend on $R$, so $R$ cannot be solved in closed form. The iteration freezes them at the current estimate: with $\mathbf q_i^{(k)} = R^{(k)}\mathbf p_i + \mathbf t^{(k)}$,

$$R^{(k+1)} = \arg\min_R \sum_i \|R\mathbf p_i + \mathbf t - \hat V_i \mathbf q_i^{(k)}\|^2 = \arg\max_R \operatorname{tr}\big(R^t M(R^{(k)})\big), \tag{25, 26}$$

$$\mathbf t^{(k+1)} = \mathbf t(R^{(k+1)}), \tag{27}$$

with $M(R) = \sum_i \mathbf q_i'(R)\,\mathbf p_i'^{\,t}$, $\mathbf p_i' = \mathbf p_i - \bar{\mathbf p}$, $\mathbf q_i'(R) = \mathbf q_i(R) - \bar{\mathbf q}(R)$ (Eq. 24). Each step is an SVD absolute-orientation solve, so $R^{(k+1)}$ is always exactly orthogonal; no Euler-angle parameterisation. (Verification: a noise-free numerical run of Eq. 18-27 with the SVD step read as $R = UV^t$ converged to the true pose with monotonically decreasing $E$.) A *solution* is a fixed point $R^*$ of Eq. (28). Provenance: §3.2, Eq. (22)–(28).

**Absolute-orientation sub-step** (reviewed in §3.1). Centroids $\bar{\mathbf p}, \bar{\mathbf q}$ (Eq. 11), centred points (Eq. 12), $M = \sum_i \mathbf q_i' \mathbf p_i'^{\,t}$ (Eq. 13); optimal $R^* = \arg\max_R \operatorname{tr}(R^tM)$ (Eq. 14), $\mathbf t^* = \bar{\mathbf q} - R^*\bar{\mathbf p}$ (Eq. 15); with SVD $U^tMV = \Sigma$, "$R^* = VU^t$" (Eq. 16, as printed). Uniqueness of the optimal $R$ under the SVD's non-uniqueness is argued in Appendix A. (Note's inference: as printed, Eq. 13 ($M=\sum \mathbf q'\mathbf p'^t$) and Eq. 16 ($R^*=VU^t$) look mutually transposed — the maximiser of $\operatorname{tr}(R^tM)$ for $M = U\Sigma V^t$ is $UV^t$. Confirmed at verification by algebra and a numerical run: with $M$ as in Eq. 13/24 the iteration converges to the true pose only with $R = UV^t$; with $VU^t$ as printed it fails. A page should write $R^* = UV^t$ for $M = \sum_i \mathbf q_i'\mathbf p_i'^{\,t} = U\Sigma V^t$ (equivalently $VU^t$ if $M$ is defined as $\sum_i \mathbf p_i'\mathbf q_i'^{\,t}$), noting that Eq. 16 and Appendix A print $VU^t$.) Provenance: §3.1 Eq. (9)–(16), Appendix A, Eq. (47).

**Global convergence** (§3.3). Via Luenberger's Global Convergence Theorem [39] the paper shows: (1) the map $\mathbf{OI}: SO(3)\to SO(3)$ is closed (composition of the continuous map $F$ computing $M^{(k)}$, the point-to-set SVD map, closed by Appendix B, and the continuous map $G$ of Eq. 16); (2) iterates lie in the compact set $SO(3)$; (3) $E$ strictly decreases unless a fixed point is reached, via the chain Eq. (29)–(33), with the key inequality $E(R^{(k+1)}) \le E(R^{(k)}) - \sum_i \|\hat V_i\mathbf q_i^{(k+1)} - \hat V_i\mathbf q_i^{(k)}\|^2$ (Eq. 32). (Verification check: Eq. 31-32 hold when $\mathbf q_i^{(k+1)}$ is formed with the absolute-orientation translation solved jointly in Eq. 25; with $\mathbf t(R^{(k+1)})$ of Eq. 27 they can fail numerically, but Eq. 33 still follows because $\mathbf t(R)$ minimises $E(R,\cdot)$. A page should state the monotone decrease, not Eq. 32 verbatim.) Stated scope: convergence to a fixed point ("a solution, or a fixed point") from an arbitrary starting point; the paper explicitly says this does not guarantee the true pose. Provenance: §3.3, Eq. (29)–(33), Appendix B.

**Initialisation by weak perspective** (§3.4). Treat the image points $\hat{\mathbf v}_i$ themselves as the first hypothesised scene points (coplanar 3-D points), which gives an absolute-orientation problem between $\mathbf p_i$ and $\hat{\mathbf v}_i$. Under weak perspective $u_i \approx \frac1s(\mathbf r_1^t\mathbf p_i + t_x)$, $v_i \approx \frac1s(\mathbf r_2^t\mathbf p_i + t_y)$ (Eq. 34); with the scale $s$ decoupled from $t_z$, the objective becomes $\sum_i\|R\mathbf p_i + \mathbf t - s\hat{\mathbf v}_i\|^2$ (Eq. 37), the scale solution is $s = \sqrt{\sum\|\mathbf p_i'\|^2 / \sum\|\mathbf q_i'\|^2}$ (Eq. 39, where $\mathbf q_i'$ here denotes the centred image points — the paper reuses the symbol; minimising Eq. 38 over $s$ gives Eq. 39, checked at verification), and $\mathbf t = s\bar{\mathbf v} - R\bar{\mathbf p}$ (Eq. 40). The OI initial translation is instead Eq. (20); the paper relates the two (Eq. 41–43): they agree approximately when scene points are near the optical axis (Eq. 42) and distributed like a plane parallel to the image plane (Eq. 43). Provenance: §3.4, Eq. (34)–(43).

**Depth-dependent bias and weighting** (§3.5). Because the error is measured in object space, OI weights far points more heavily under homogeneous image noise; the paper says global convergence "is attained at the expense of being biased". A covariance-weighted objective (Eq. 44) has no closed-form rotation solution under the orthogonality constraint, but a scalar weighting is possible: with $\boldsymbol\Lambda_i^{(k)} \approx (d_i^{(k-1)})^2 aI$ (Eq. 45; $d_i$ = depth of $\mathbf q_i$) the sub-problem becomes $\sum_i (d_i^{(k)})^{-2}\|R\mathbf p_i + \mathbf t - \hat V_i(R^{(k)}\mathbf p_i + \mathbf t^{(k)})\|^2$ (Eq. 46), which the same SVD machinery handles. The paper presents this only as an easily incorporated modification; it reports no experiment with it. Provenance: §3.5, Eq. (44)–(46).

# Claimed contributions

The paper has no enumerated contribution list; these are the claims made in the abstract and §1 (the abstract's phrases are on one line each in the `.txt`).

- C1: Formulating pose estimation as minimising an object-space (not image-space) collinearity error. "In our approach, we reformulate the pose estimation" (§1; abstract; §3.2 Eq. 17–19).
- C2: An iterative algorithm that "directly computes orthogonal rotation matrices" (abstract), enforcing orthogonality by SVD rather than parameterising rotations (§1: "using singular value decomposition, not from specific" parameterisation).
- C3: A proof that the algorithm is globally convergent (abstract; §1 "prove that the proposed algorithm is globally convergent"; §3.3).
- C4: Empirical efficiency, typically five to ten iterations, and accuracy no worse than Levenberg-Marquardt (§1; §4.2.2; conclusion "efficient and no less accurate than the classical Levenberg-").
- C5: Better robustness to outliers than LM on the tested synthetic data (Figs. 13-14 plot only OI, LM and the initial guess, not the linear method; Fig. 14 shows the initial-guess translation error below OI's for PO >= 10 % and below LM's at every PO, and Fig. 13 its rotation error below LM's at PO = 25 %, read from figures) ("it outperforms all tested methods in robustness to outliers", abstract; §4.2.2 "It significantly outperforms LM in" the presence of outliers, Figs. 13–14).
- C6: A weak-perspective initialisation and an analysis of how it relates to the OI translation (§3.4).

Note (note's inference): "globally convergent" is used in the sense of §3.3 — convergence to a fixed point from any starting rotation — not convergence to the true pose; the paper says so itself.

# Assumptions

1. **Known intrinsics, distortion-free normalised coordinates (hard).** Footnote 1 (p. 611); the algorithm works on normalised image points $\hat{\mathbf v}_i$.
2. **$n \ge 3$ noncollinear reference points (hard for the problem definition).** §2.1. For uniqueness of the noiseless solution the paper cites "more than six point correspondences" (§4.1.1, citing [43]).
3. **Not all scene points project to one image point (hard for Eq. 20).** Needed for positive definiteness of $I - \frac1n\sum\hat V_i$ (Eq. 21, §3.2).
4. **Starting rotation must not place the object behind the camera (empirical, soft).** §3.3 and §4.1.1: the "only constraint on $R^{(0)}$" observed is that it "does not result in translation with negative z component,"; §4.1.1 reports that even then OI "seems to be able to reach the true pose" (stated for the tested cases). Verification run: the only noise-free trials that stopped at a spurious fixed point started with $t_z < 0$ and converged to a mirrored pose behind the camera.
5. **Image noise treated as equal for each coordinate (soft).** The unweighted objective ignores the depth-dependent covariance of Eq. 44; the paper states the bias consequence in §3.5.
6. **Equal weighting of points.** Eq. 19 weights all points equally; heteroscedastic noise is outside the base algorithm (§3.5).

# Failure regime

- **Spurious fixed points / wrong pose.** The theorem guarantees a fixed point, which "does not necessarily correspond to the" correct pose (§3.3). §4.1.1: "Although in noisy cases there may be a few spurious fixed" points; the conclusion says the results suggest "that there are few, if any, spurious local minima" and that conditions for uniqueness are not yet determined (§5). Provenance: §3.3, §4.1.1, §5.
- **Object close to camera relative to its depth extent.** Translation bias; "the bias is noticeable only when the ratio between the size of" the object along the optical axis and its distance to the camera is below 3.5 (so printed in §3.5; §4.1.1 and the Fig. 5 axis give the ratio as distance to camera over object size in $z$, the physically meaningful reading: the bias matters when that ratio is below 3.5), where "unbiased methods like Levenberg-Marquardt may be preferable" (§3.5, §4.1.1, Figs. 4–5). Rotation error is "almost not affected by the bias" in the experiment (Fig. 4: roughly 3° at all distances, read from figure at SNR = 70 dB).
- **Poor initialisation.** The paper's own wording on the guarantee: §3.4 says OI, though globally convergent, "it will efficiently or eventually converge to the correct" solution is not guaranteed (the preceding clause is "it does not guarantee that"); random initialisation costs more iterations (Fig. 3: about 10 vs about 3–8 for weak-perspective initialisation, read from figure) but not rotation accuracy; with random initialisation the average translation error varies within a range of 2 percent of the true translation (§4.1.1, Figs. 5, 8; in Fig. 5 it sits about 1-2 points above the weak-perspective curve, read from figure).
- **Outliers.** OI and LM both degrade as the outlier percentage grows (Figs. 13–14, 5–25 %); the paper reports OI better than LM but did not test any robust (IRLS/RANSAC) wrapper; it lists IRLS as a possible extension (§5).
- **Planar/degenerate configurations.** The paper does not analyse planar targets or the pose ambiguity (not stated; tests use a 3-D box, §4.1; uniform points in a 3-D box, §4.2). (Note's inference: no evidence in this paper about planar reference sets.)

# Numerical sensitivity

- **Orthogonality** is exact at every iteration because $R^{(k+1)}$ comes from an SVD (Eq. 16), not from a post-hoc projection (§1 criticises the two-step "linear then closest orthogonal" approach, citing [27]). The paper's $SO(3)$ is defined as the set of $3\times3$ orthogonal matrices (§3.3) and Eq. 16 has no $\det R = +1$ guard; a page should present the reflection guard $R = U\,\mathrm{diag}(1,1,\det(UV^t))\,V^t$ as an implementation convention, not as part of the paper.
- **SVD non-uniqueness** does not affect the result (Appendix A).
- **Translation step** needs the $3\times3$ inverse in Eq. (20); well-defined when Eq. (21) holds.
- **Convergence speed**: the paper infers from experiments ("This leads us to believe that the proposed method has quadratic-like local convergence similar to that of the" Gauss-Newton method, §4.2.2); it is an empirical statement, not a proved rate. Early text also claims "five to 10 iterations" from "very general geometrical configurations" (§1); Fig. 10 (read from figure) shows OI about 10–14 iterations over N = 10–50 against LM about 15–55.
- **Rotation and translation error metrics** in the figures are averages over 1,000 trials; Fig. 13 uses a quaternion error, Figs. 11, 15 use degrees (§4.2.2).
- The paper does not discuss floating-point precision.

# Applicability

- Use when: a good-accuracy iterative PnP refinement is wanted that never leaves $SO(3)$, starts from weak-perspective initialisation or any rotation, and converges in a handful of iterations on moderate $n$ (§1, §3.4, §4.2.2).
- Don't use when: the object is very close to the camera relative to its depth extent (ratio < 3.5, §3.5) and unbiased translation matters; the paper then suggests LM. (§3.5)
- Compared against in the paper: a linear full-perspective method (Abdel-Aziz and Karara, ref. [18]) and Levenberg-Marquardt (MINPACK-2 LMDIF), both over synthetic data (§4.2.2).
- Experimental protocols (all synthetic): §4.1 — 8 box corners $[-5,5]^3$, $t_x = t_y = 5$ with $t_z/10$ from 1.5 to 50 (D1), or $t_x = 5$, $t_z = 200$ with $t_y/10$ from 1.5 to 50 (D2), Gaussian noise SNR = 70 dB, SNR $= -20\log(\sigma t_z/10)$ dB, 1,000 uniform random rotations per point. §4.2 — $N$ points uniform in $[-5,5]^3$; $t_x, t_y \in [5,15]$, $t_z \in [20,50]$; outliers: a fraction PO of the 3-D reference points is replaced by random 3-D points in the same box; tests C1 ($N=20$, PO = 0, SNR 30–70 dB in 10 dB steps), C2 ($N=20$, SNR 60 dB, PO 5–25 % in 5 % steps), C3 (PO = 0, SNR 50 dB, $N$ = 10–50 in steps of 10), 1,000 trials per point. The text says "four standard tests" but lists only C1–C3 (note's observation: only C1–C3 appear, on pp. 619–620 of the rendered PDF).
- Results read from the figures: C1 (Figs. 11–12): OI and LM curves coincide, the linear method is worse (e.g. at 30 dB roughly 2.5° OI vs roughly 14° linear in rotation, read from figure). C3 (Figs. 15–16): OI and LM close, linear much worse at small $N$. Timing (Fig. 9, SGI IRIS Indigo, MIPS R4400, SNR = 60 dB, PO = 0): LM about 0.4–0.9 s, OI of order 0.02–0.05 s (read from figure). The paper states that OI "is clearly much more efficient than LM, having" about the same accuracy without outliers (§4.2.2). The paper qualifies the speed gap: LM starts from OI's own initial solutions, the configurations are chosen so that weak perspective is poor (LM then behaves like steepest descent), and “the proposed method is as fast as LM when both are initialized with appropriate values” (§4.2.2).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Haralick et al. 1989 [28] (no id registered; no page) | "algorithm seems to be globally convergent, although a" complete proof was not given; "However, this algorithm has not received much attention," "probably due its slow local convergence rate (hundreds of" iterations (§1) | none (no page) | n/a | Paper says its developments were originally motivated by [28]; the extension is of an unregistered source. Cite by reference number only. |
| Levenberg-Marquardt / Gauss-Newton (no atlas page) | "on a good initial guess to converge to the correct solution." (§1, about Gauss-Newton and similar methods); LM compared in §4.2 | none (no page) | n/a | Experimental comparator only. |
| `pose-estimation` (concept) | Problem addressed throughout (§1–§2.1) | none (concept membership; goes in `prerequisites`/page body, not `relations[]`) | n/a | Applies Rule C: not a lineage edge. |
| `epnp` | Not mentioned here (EPnP is 2009). EPnP's paper benchmarks this method as “LHM”: “only slightly less accurate than the LHM iterative algorithm.” (lepetit2009-epnp §5.1.1) | compared_with | high | Peer practitioner choice on calibrated PnP (Rule C): not generalized_by (EPnP is less accurate), not feeds_into (EPnP is not built on OI; chronology would allow it). Symmetric, so author it once, on this older page, which hosts `## When to choose OI over EPnP` (CLAUDE.md tiebreaker 1); the EPnP page gets one Remarks bullet. Both notes exist. |
| `svd-null-space` | Uses SVD for the absolute-orientation step (§3.1), not for a null space | none | n/a | Usage of SVD, not a relation of the kind in `relations[]`. |
| `icp-registration` | Not mentioned. Both use SVD-based absolute orientation (note's inference). | none | n/a | No positioning statement in this paper. |

# Connections

- Builds on: Haralick et al. 1989 [28] (stated as the original motivation, §1); Horn, Hilden and Negahdaripour 1988 [27] and Arun et al. 1987 [38] for the SVD absolute-orientation solution (cited at §3.1: "closed form using quaternions [36], [37] or singular value decomposition (SVD) [27], [38], [36], [37]"); Luenberger's Global Convergence Theorem [39] (§3.3). None of these is registered in `docs/papers/index.yaml` (checked: no id for them; `lepetit2009-epnp` and `fischler1981-ransac` are registered but not cited here as building blocks).
- Enables: (not stated in this paper; note's inference) later PnP comparisons — the `lepetit2009-epnp` note lists Lu et al. 2000 as the iterative comparator "LHM".
- Refutes / supersedes: none.

# Atlas update plan

Role: **new page candidate / supplementary update**. No existing page cites `lu2000-orthogonal-iteration` in `sources` (grepped `content/`; zero hits for `lu2000`).

## NEW: lu-orthogonal-iteration
Type: algorithm
Category: geometry (pose estimation / PnP refinement)
Primary source: this paper (`lu2000-orthogonal-iteration`)
Criterion: a distinct method with a substantive technical contribution (object-space collinearity error, SVD-based iteration, convergence proof) not described on any existing page; EPnP's note already uses it as the iterative reference solver, and the pose-estimation concept page names no iterative PnP method.
- Goal: pose from $n \ge 3$ noncollinear 2-D/3-D correspondences with known intrinsics; output $R \in SO(3)$, $\mathbf t$. (Eq. 1–3)
- Algorithm: Eq. (17)–(20) objective and translation; iteration Eq. (25)–(27) with SVD step (Eq. 11–16, state the SVD step as $R = UV^t$ for $M = \sum \mathbf q'\mathbf p'^t$; Eq. 16 as printed is transposed (confirmed at verification)); weak-perspective initialisation Eq. (34)–(40) or random $R^{(0)}$ not placing the object behind the camera (§3.3).
- Implementation: no sample claims beyond what §3 states; keep convergence statement to "converges to a fixed point" (§3.3) and quote that this need not be the true pose.
- Remarks: bias toward far points and the ratio < 3.5 threshold (§3.5, §4.1.1); scalar-weighted variant Eq. (45)–(46) (not experimentally tested in the paper); IRLS and uncertainty extensions are only suggested (§5); reported experiments are synthetic only (§4, p.616 says the implementations were "tested in both simulation and on real data" but no real-data results are shown). Do not add personal benchmarks.
- References: Lu, Hager, Mjolsness, TPAMI 22(6):610–622, 2000. Cited items [27], [28], [38] have no research notes or index entries; ingest them first if the page is to cite them as `sources.references`.
- Relations: `compared_with epnp` (confidence high), supported by EPnP's own benchmarks of LHM (lepetit2009-epnp §1, §5.1); host `## When to choose OI over EPnP` here, citing EPnP's numbers (n = 6: EPnP about 10× faster than LHM; EPnP + GN about a twentieth of LHM's time at similar accuracy; planar n = 10, tilt 30°: about 30× faster, unoptimised MATLAB LHM; EPnP slightly less accurate than LHM; LHM's weak-perspective start unstable when points project to a small region on the side of the image) and this paper's own properties (§3.3–3.5). No `feeds_into`.

## UPDATE: pose-estimation
Section: Nonlinear refinement / Where it appears
- Optionally add a sentence that iterative PnP can alternatively minimise an object-space collinearity error with SVD-constrained rotation updates (Eq. 17–19, 25–27), linking the new algorithm page once it exists. Provenance: §3.2.
- The existing "Rotation parameterisation" paragraph can note that the SVD-based update keeps $R$ in $SO(3)$ without Euler or Rodrigues parameters (§1, §3.1). Provenance: §1.

## UPDATE: epnp
Section: Remarks (only if a comparison bullet is wanted)
- Add one Remarks bullet linking to the `## When to choose OI over EPnP` anchor on the new page; no duplicated prose (numbers come from EPnP's own source).

# Provenance

- Metadata: `docs/papers/index.yaml` stanza `lu2000-orthogonal-iteration` (TPAMI 22(6), pp. 610–622, DOI 10.1109/34.862199). The cached PDF is 13 pages in the published TPAMI layout; all equations in this note were read on the rendered PDF pages (the `.txt` garbles math symbols; the PDF is born-digital).
- Camera model, Eq. (1)–(7): §2.1, pp. 611–612, Figs. 1–2. Image-space objective Eq. (8): §2.2, p. 612. Gauss-Newton and LM description and the "10 percent of scale ... 15o" initialisation tolerance (attributed to [29], "It has been empirically observed [29]"): §2.2, p. 612.
- Absolute orientation Eq. (9)–(16): §3.1, p. 613. Algorithm Eq. (17)–(28): §3.2, pp. 613–614. Convergence Eq. (29)–(33) and Definitions 3.1–3.2: §3.3, pp. 614–615. Weak perspective and initialisation Eq. (34)–(43): §3.4, pp. 615–616. Depth-dependent noise Eq. (44)–(46): §3.5, p. 616. Appendices A, B (Eq. 47): p. 621.
- Experiments: §4.1 (Figs. 3–8, pp. 617–618), §4.2 (Figs. 9–16, pp. 619–620). Figure-derived numbers (iteration counts, timings, error magnitudes) are approximate readings from the plots.
- Verbatim quotes used above, each checked on a single line of the `.txt`: abstract ("which directly computes orthogonal rotation matrices and"; "it outperforms all tested methods in robustness to outliers"); §1; §3.3 ("Note that a solution does not necessarily correspond to the" / "correct true pose."; "does not result in translation with negative z component,"); §3.5 ("The global convergence of the OI algorithm is attained at" / "the expense of being biased when the observed image"; "the bias is noticeable only when the ratio between the size of"); §4.1.1 ("points to which OI converges, our experiments show that,"); §4.2.2 ("It significantly outperforms LM in", "has quadratic-like local convergence similar to that of the"); §5 ("suggesting that there are few, if any, spurious local minima.").
- Counts: numbered equations (1)–(47) all read on the PDF; 46 in the main text plus (47) in Appendix A.
- Quirks: pdftotext emits `Ð`, `ª`/`º` for dashes and quotes; the §4.2.1 text announces "four standard tests" but lists C1–C3; the cached text reproduces the paper's reuse of $\mathbf q_i'$ for centred image points in Eq. (38)–(39) and Fig. 13 uses a "quaternion error" while the text of §4.2.1 speaks of rotation error.
