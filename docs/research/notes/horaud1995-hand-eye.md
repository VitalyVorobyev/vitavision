---
paper_id: horaud1995-hand-eye
title: "Hand-Eye Calibration"
authors: ["R. Horaud", "F. Dornaika"]
year: 1995
url: https://arxiv.org/pdf/2311.12655
created: 2026-12-13
relevant_atlas_pages: [tsai-lenz-handeye, daniilidis-dual-quaternion-handeye, pose-estimation, svd-null-space, visual-servoing, tsai-versatile-calibration]
---

# Setting

Hand-eye calibration: find the rigid transformation (rotation and translation) between a sensor mounted on a robot hand and the hand itself (§1, §2). The paper treats camera-based sensors and states the framework also covers "single scan-line cameras, stereo heads, range finders, etc." (Abstract; §1).

Inputs (§2.3, §6): n + 1 positions of the hand-eye device relative to a fixed calibration frame, giving n motions. Per position, either the transform A_i from the calibration frame to the camera frame (classical formulation) or the 3x4 perspective matrix M_i (new formulation), plus the hand motions B (from robot kinematics, Eq. 4). Outputs: X (hand frame to sensor frame, classical) or Y (hand frame to calibration frame, new).

Provenance note on the source: the cache file is the authors' manuscript of the journal article posted at arXiv 2311.12655v2 (22 Nov 2023). Its running head reads "The International Journal of Robotics Research, 1995, 14(3)" but it carries no journal pagination of the published article, so every locator below is a section, equation or table number of this manuscript, not a journal page.

# Core idea

1. Two equivalent formulations. The classical one is AX = XB (Eq. 1, Fig. 1), with A = A2 A1^-1 (Eq. 3) and B = B2^-1 B1 (Eq. 4). The new one uses Y, the hand-to-calibration-frame transform at position 1, so that X = A1 Y (Eq. 6); substituting and premultiplying by the camera intrinsic matrix C gives M2 Y = M1 Y B (Eq. 7, written MY = M'YB in Eq. 2). It uses the 3x4 matrices M_i = C A_i (Eq. 5) directly, so no decomposition into intrinsic and extrinsic parameters is needed (§2.2).
2. Common structure. The classical form splits into a rotation-axis equation n_A = R_X n_B (Eq. 18) and (R_A - I) t_X = R_X t_B - t_A (Eq. 16). For the new form, with N = N1^-1 N2 (the 3x3 block of M_i = [N_i n_i]), it splits into n_N = R_Y n_B (Eq. 23) and (N - I) t_Y = R_Y t_B - t_N, t_N = N1^-1 (n2 - n1) (Eq. 24). Both are instances of v' = R v (Eq. 25) and (K - I) t = R p - p' (Eq. 26) (§5), so one solver serves both.
3. Rotation then translation (§5.1). With a unit quaternion q, minimise f1(R) = sum ||v'_i - R v_i||^2 (Eq. 27) rewritten as f1(q) = q^T A q with A = sum A_i, A_i = (Q(v'_i) - W(v_i))^T (Q(v'_i) - W(v_i)) (Eq. 29). The minimiser is the eigenvector of A for its smallest (positive) eigenvalue (Aq = lambda q); the paper credits this closed form to Faugeras and Hebert 1986. Translation then follows from the linear least-squares problem of minimising f2 (Eq. 28).
4. Rotation and translation simultaneously (§5.2). Minimise f1 + f2 over (q, t) with a unit-norm penalty: min f(q,t) + lambda (1 - q^T q)^2 (Eq. 30), f = lambda1 f1 + lambda2 f2. f2 expands to Eq. 31 and the whole problem to Eq. 32 (7 parameters: 4 for q, 3 for t). The authors "have been unable to solve this problem in closed form" and use Levenberg-Marquardt (also naming trust-region methods) (§5.2).
5. Stability analysis (§6) compares Tsai-Lenz, the closed-form method and the non-linear method under added uniform or Gaussian noise; experiments on three real data sets are in §7.

# Claimed contributions

The Introduction (§1) and Abstract enumerate three contributions ("This paper has the following main contributions. First ... Second ... Third ..."):

- C1: Two formulations. "First we show that there are two possible formulations of the hand-eye calibration problem": the classical AX = XB and a new MY = M'YB (Eq. 2) whose advantage is that "the extrinsic and intrinsic parameters of the camera need not be made explicit" (§1; developed in §2.2, §4).
- C2: A common mathematical framework with two solution methods, both usable for either formulation, rotation as a unit quaternion: (i) closed-form rotation then translation; (ii) a non-linear technique estimating rotation and translation simultaneously (§1; §5.1, §5.2).
- C3: A stability analysis "both for our two methods and for the classical linear method developed by (Tsai and Lenz 1989)", concluding the simultaneous non-linear method "seems to be the most robust one with respect to noise and to measurement errors" (§1, Abstract; §6).

# Assumptions

1. Hard: the camera (sensor) is calibrated with respect to a fixed calibration object, once per hand position, and the calibration-frame-to-camera transforms (A_i) or perspective matrices (M_i) are available (§2.1, §2.2).
2. Hard: at least two independent hand-eye motions (three positions) are needed; all previous authors "noticed that at least three positions are necessary" and this paper states it for its own equations ("at least two such motions are necessary") (§3, §5 after Eq. 26).
3. Hard (new formulation): the intrinsic parameters are "assumed to be constant during calibration"; the authors call this "not very realistic" and say it "may cause problems in practice" (§8).
4. Hard (camera decomposition used for the derivation of §4): M_i = C A_i with the pin-hole model and an optical axis perpendicular to the image plane for the decomposition of Eq. 5; the new formulation itself is stated to avoid this decomposition (§2.2).
5. Soft: the robot hand motions B are taken from the robot's kinematic model, which is "not perfect", so both camera and hand motions are known "up to some uncertainty" (§6).
6. The unit-norm constraint on q is enforced by a penalty weight lambda = 2 x 10^6 in the authors' experiments (§5.2); the weights lambda1 = lambda2 = 1 (§5.2).

# Failure regime

- Linear, decoupled solutions. "In the presence of errors the linear problem to be solved becomes ill-conditioned and the solution available with the linear system is not valid", because "the geometric properties allowing the linearization of the rotation equation do not hold in the presence of noise" (§3). The sources of error named are camera-calibration inaccuracy and inexact knowledge of the robot's kinematic parameters (§3).
- Decoupling bias. From the simulations: Tsai-Lenz and the closed-form method "have almost the same behaviour" while the non-linear method "provides more accurate results in all the situations"; "We conclude that the decoupling of rotation and translation introduces a bias in the estimation of the hand-eye transformation" (§6, text around Fig. 3-10).
- Real data, rotation. With real data the linear and closed-form techniques "provide sometimes a better estimation of rotation" than the non-linear one; the authors attribute this to the robot's kinematic chain being imperfectly calibrated, so translation errors "do not obey the noise models used for simulations", and the decoupled methods' rotation is unaffected by translation errors (§7, after Table 3).
- Non-closed-form optimisation: the joint problem has no closed-form solution (§5.2); the paper offers no convergence analysis or initialisation advice beyond naming Levenberg-Marquardt / trust-region methods (§5.2). (note's inference: the starting point for the optimiser is not specified in this manuscript.)
- Evidence base for the new formulation: data set 1 supplied only extrinsic parameters, so the MY = M'YB vs AX = XB comparison rests on data sets 2 and 3 (7 and 6 positions) only (§7, Tables 2-3).

# Numerical sensitivity

- Unit-quaternion constraint handled by a large penalty, lambda = 2 x 10^6 (§5.2); the paper does not discuss conditioning of this penalty. (note's inference.)
- The closed-form rotation depends on the smallest eigenvalue/eigenvector of the 4x4 positive symmetric matrix A = sum A_i (Eq. 29, §5.1).
- Number of motions: in the Gaussian-noise test at the worst-case rotation noise (6 percent) and 2 percent translation noise, "for 4 motions the error in translation is of 4% for the non-linear method and of 6.5% for the other two methods" (§6, text before §7). Error figures as a function of sqrt(n), n = 2..9 (sqrt(n) from 1.414 to 3) are Fig. 11-12; the curves are not tabulated in the text, so no further numbers are extracted.
- Cost of Eq. 32: "the number of terms of this error function is constant with respect to n" (§5.2), since the sums over motions collapse into the 4x4 matrices B, C, the vectors delta, epsilon and the matrix A. CPU times (Sparc-10): see Table 3 under Provenance.
- Camera calibration (Faugeras-Toscani) accuracy: grid points 0.1 mm, point localisation 0.1 pixels, 460 points; "camera calibration errors can be neglected with respect to robot calibration errors" (§7).
- Test noise design: noise ratios 1 percent to 6 percent, J = 1000 trials per level, ||t|| = 157 mm (§6).

# Applicability

- Use when (as the paper states it): a camera (or other sensor) on a robot hand has to be related to the hand frame from several hand positions with a calibration object; use the new MY = M'YB form when the full 3x4 perspective matrices are available and decomposing them is undesirable (§2.2, §8).
- The paper's preference: "in practice we prefer the non-linear technique" (§7, last paragraph).
- Don't use when (as the paper states it): intrinsic parameters vary between positions, since constancy is assumed (§8); fewer than three hand positions (§3, §5).
- Compared against (in the paper): Tsai-Lenz 1989 (the only method implemented for comparison, §6, §7, Tables 1-3). Other methods are discussed in §3 only: Shiu and Ahmad 1989, Chou and Kamel 1991, Chen 1991, Wang 1992.

# Stated relations

The paper's own positioning toward prior work (§1, §3, §6-§8). Targets are paper ids registered in `docs/papers/index.yaml` or existing Atlas slugs; Faugeras-Hebert 1986, Horn 1987, Chen 1991 and Wang 1992 are cited but not registered, so they are named in prose only.

| target | paper's claim (quote + section) | proposed type | confidence | notes |
|---|---|---|---|---|
| tsai-lenz-handeye (paper tsai1989-handeye) | "Tsai-Lenz method" is the baseline in the stability analysis: "It is interesting to notice that the Tsai-Lenz method" and the closed-form method "have almost the same behaviour while the non-linear method provides more accurate results in all the situations" (§6); "Linear algebra techniques (the Tsai-Lenz method) and the closed-form method (using unit quaternions) are of comparable accuracy" (§8) | compared_with (from the future Horaud-Dornaika page to tsai-lenz-handeye) | medium | Peer practitioner choice on the same AX = XB problem class (same domain, neither recovers strictly more: Rule A not met: the paper applies Tsai-Lenz to both formulations, Tables 2-3, and says any method applies to both, §8; the non-linear method is also not always better on real-data rotation, §7). The paper's comparison is its own, simulated and on three data sets; confirm against the Tsai-Lenz note before committing. Hosting page per CLAUDE.md tiebreaker: the older paper (Tsai-Lenz 1989) hosts the `## When to choose` section. |
| shiu1989-calibration (no page) | "(Shiu and Ahmad 1989) cast the rotation determination" "problem into the problem of solving for 8 linear equations in 4 unknowns" (§3) | none (no page for target) | high | Described as prior art in §3; no edge possible without a page. |
| chou1991-finding (no page) | "The idea of using a unit quaternion is a good one." and "Unfortunately the authors were not aware of the closed-form" solution (§3) | none (no page for target) | high | Positioning is critical: Chou-Kamel used unit quaternions with SVD and missed the closed form of Faugeras-Hebert and Horn. Promotional framing; only a note-level relation. |
| Wang 1992, Chen 1991 (unregistered) | "(Wang 1992) suggested three methods that roughly" "correspond to the solution proposed by (Tsai and Lenz 1989)"; "(Chen 1991) showed that the hand-eye geometry can" "be conveniently described using a screw representation" (§3) | none | high | Neither has a registered id. |
| Faugeras-Hebert 1986, Horn 1987 (unregistered) | the closed-form rotation "was introduced by (Faugeras and Hebert 1986) for finding the best rotation between two sets of 3-D features" (§5.1); appendix cites (Horn 1987) alongside | none | high | Intellectual lineage for the §5.1 closed form (rotation as the eigenvector of A); no registered id or page, so no `feeds_into` edge can be authored. |
| tsai1987-versatile / tsai-versatile-calibration | decomposition of the perspective matrix is cited to "(Faugeras and Toscani 1986), (Tsai 1987), (Horaud and Monga 1993)" (§2.2) | none (Rule B / data-flow) | high | Camera calibration is a prerequisite step producing A_i or M_i, not a method this paper builds on or compares with; pipeline relation belongs on a shared concept page. |
| visual-servoing / espiau1992-visual-servoing | hand-eye calibration is needed e.g. "for visual servoing (using a sensor inside a control servo loop) (Espiau et al 1992)" (§1) | none (data-flow) | high | Application mention only. |
| daniilidis-dual-quaternion-handeye | not mentioned in the paper (it predates Daniilidis 1999) | none | high | No stated relation. |

# Connections

- Builds on: [tsai1989-handeye, shiu1989-calibration, chou1991-finding, tsai1987-versatile] (the cites list in `docs/papers/index.yaml` lacks chou1991-finding and adds espiau1992-visual-servoing, an application reference only); Faugeras-Hebert 1986 and Horn 1987 are named in the text but not registered.
- Enables: [dornaika1998-robot-world] (sibling wave-3 note; same authors, registered paper) (note's inference: no claim in this manuscript about later work).
- Refutes / supersedes: none stated; the paper claims relative accuracy over Tsai-Lenz in simulations (§6) and "much more accurate" results for the new formulation vs the classical one (§8), without claiming supersession.

# Atlas update plan

Role: primary source of a proposed new page; supplementary update for the existing hand-eye pages.

## NEW: horaud-dornaika-handeye
Type: algorithm
Category: calibration (domain `calibration`, task `hand-eye-calibration`, as on the existing hand-eye pages)
Primary source: this paper
Page criterion: met. A distinct method with two substantive technical contributions not on an existing page: the MY = M'YB formulation that avoids intrinsic/extrinsic decomposition (Eq. 2, 7, 14) and a unit-quaternion solver in two variants (closed-form rotation then translation, §5.1; simultaneous non-linear refinement, §5.2). No existing page covers these.
- Goal: estimate X (or Y) from n >= 2 hand-eye motions; define Eq. 1-4, 6-7, 13-14 and the splitting Eq. 15-18, 20-24.
- Algorithm: unified form Eq. 25-26; closed-form rotation via the eigenvector of A = sum A_i with smallest eigenvalue (Eq. 27-29); linear least-squares for t; the joint problem Eq. 30-32 with lambda1 = lambda2 = 1, lambda = 2e6 and Levenberg-Marquardt (§5.2).
- Implementation: quaternion matrices Q(.), W(.) and R from q (Appendix A, Eq. 33-34); the 4x4 matrices B_i, C_i, vectors delta_i, epsilon_i of Eq. 31 (Appendix B). The paper calls B_i, C_i 4x4 and delta_i, epsilon_i 1x4 (§5.2): 3-vectors (p_i, p'_i, t) and K_i act as pure-imaginary quaternions (zero real part, Appendix A), so the 3x3 K_i must be embedded in 4x4 form.
- Remarks: simulation and real-data results (§6, §7, Tables 1-3) with the caveat on rotation accuracy noted under Failure regime; the paper's stated preference for the non-linear method (§7).
- Relations (proposed, unconfirmed): `{ type: compared_with, target: tsai-lenz-handeye, confidence: medium, caution: "Paper's own simulation and 3-data-set comparison; the non-linear method was not always better in rotation on real data." }`. Because Tsai-Lenz is older, tsai-lenz-handeye would host the `## When to choose` section and this page carries a single Remarks bullet linking to it. No edge to daniilidis-dual-quaternion-handeye (not stated in the paper). Do not propose `generalized_by`/historical (Rule A: not strictly more general, §7 shows real-data rotation counter-example).

## UPDATE: tsai-lenz-handeye
Section: Remarks (or the host `## When to choose` section)
- Add the paper's comparison results as stated in §6-§8: Tsai-Lenz and the closed-form method behave almost identically in simulation, the non-linear method is more accurate in simulation, and the real-data Tables 1-3 (numbers under Provenance) show a mixed picture on rotation. Cite as horaud1995-hand-eye (reference, not primary). Page host decision per the tiebreaker above.

## UPDATE: daniilidis-dual-quaternion-handeye
Section: none
- No update from this paper: it neither cites nor is cited by Daniilidis 1999 (predates it). The paper's remark that the Tsai-Lenz and closed-form methods decouple rotation from translation while the non-linear method solves them simultaneously (§6) is context for the Daniilidis page's "simultaneous" framing only if the page author wants it; no relation is recorded.

# Provenance

Source: arXiv 2311.12655v2 manuscript (authors' version of IJRR 1995, 14(3)); no journal page numbers; locators are the manuscript's section, equation and table numbers.

Numbered equations in the manuscript: Eq. 1-34 (34 numbered). Unnumbered equations used in the note: A, B definitions (§2.1), M_i = C A_i matrix forms (§2.2, Eq. 5 and the explicit M after §4 start), line-of-sight Eq. 9-12 (numbered), N = N1^-1 N2 (§4), the definitions of Ai, B_i, C_i, delta_i, epsilon_i (§5.1, §5.2, Appendix B), the quaternion matrices Q(r), W(r) and identities (Appendix A), R from q (Appendix A), the error measures e_rot, e_tr (§6), and the nominal translation ||t_nominal|| (§6): roughly 12 further unnumbered equations. (The numbered equations are Eq. 1 and 2 in §1; Eq. 3-4 in §2.1; Eq. 5-14 in §2.2-§2.3; Eq. 15-19 in §3; Eq. 20-24 in §4; Eq. 25-32 in §5; Eq. 33-34 in Appendix A.) Typo noticed in Appendix B: the manuscript writes "D_i" where Eq. 31's text uses "delta_i" ("the expressions of B_i, C_i, and delta_i" then "D_i t" in the expansion); read as the same quantity. (note's inference.)

Eq. 1: AX = XB. Eq. 2: MY = M'YB. Eq. 3: A = A2 A1^-1. Eq. 4: B = B2^-1 B1. Eq. 6: X = A1 Y. Eq. 7: M2 Y = M1 Y B. Eq. 13-14: stacked sets of n - 1 equations A_{i-1,i} X = X B_{i-1,i} and M_i Y = M_1 Y B_{1i}. Eq. 15-16: R_A R_X = R_X R_B; (R_A - I) t_X = R_X t_B - t_A. Eq. 18: n_A = R_X n_B. Eq. 19 (the Tsai-Lenz form, as reported by this paper): (n_A + n_B) x n = n_A - n_B with n = tan(theta_X / 2) n_X, rank deficient so "at least two independent hand-eye motions (at least three positions)" are needed (§3). Eq. 20-24: N2 R_Y = N1 R_Y R_B; N2 t_Y + n2 = N1 R_Y t_B + N1 t_Y + n1; N R_Y = R_Y R_B; n_N = R_Y n_B; (N - I) t_Y = R_Y t_B - t_N, t_N = N1^-1 (n2 - n1). Eq. 25-26: v' = R v; (K - I) t = R p - p'. Eq. 27-28: f1(R) = sum ||v'_i - R v_i||^2; f2(R,t) = sum ||R p_i - (K_i - I) t - p'_i||^2. Eq. 29: f1(q) = q^T A q, A = sum A_i. Eq. 30: min (f(q,t) + lambda (1 - q^T q)^2). Eq. 31: f2(q,t) = q^T (sum B_i) q + t^T (sum C_i) t + (sum delta_i) t + (sum epsilon_i) Q(q)^T W(q) t. Eq. 32: min q^T (A + B) q + t^T C t + delta t + epsilon Q(q)^T W(q) t + lambda (1 - q^T q)^2, with B_i = (p_i^T p_i + p'_i^T p'_i) I - W(p_i)^T Q(p'_i) - Q(p'_i)^T W(p_i), C_i = K_i^T K_i - K_i - K_i^T + I, delta_i = 2 p'_i^T (K_i - I), epsilon_i = -2 p_i^T (R_Bi - I). Eq. 33: ||r * q||^2 = ||r||^2 ||q||^2. Eq. 34: v' = q * v * conj(q) = (Q(q) v) * conj(q) = (W(q)^T Q(q)) v.

Constants (count about 28 distinct): lambda1 = lambda2 = 1, lambda = 2 x 10^6 (§5.2); J = 1000 trials, ||t|| = 157 mm, noise 1 to 6 percent (§6); noise 6 percent (rotation) and 2 percent (translation) for the number-of-motions test, 4 percent vs 6.5 percent translation error at 4 motions (§6); n = 2 for Fig. 3-10, n from 2 to 9 for Fig. 11-12 (§6); data sets with 17, 7, 6 positions (§7); calibration grid 200 x 300 mm, grid-camera distance 600 mm to 1000 mm, grid accuracy 0.1 mm, localisation 0.1 pixels, 460 calibration points (§7); ||t_X|| = 93 mm and ||t_Y|| = 681 mm (§7); 7 unknowns (4 + 3) (§5.2); camera model: alpha_u, alpha_v, u0, v0 (Eq. 5).

Table 1 (data set 1, classical formulation, columns sum ||R_A R_X - R_X R_B||^2 and the relative translation residual): Tsai-Lenz 0.0006 / 0.032; closed-form 0.0005 / 0.029; non-linear 0.0003 / 0.019.

Table 2 (data set 2), AX = XB: Tsai-Lenz 0.0014 / 0.036; closed-form 0.0014 / 0.023; non-linear 0.0017 / 0.015. MY = M'YB: Tsai-Lenz 0.0031 / 0.0021; closed-form 0.0015 / 0.001; non-linear 0.0013 / 0.0006.

Table 3 (data set 3; last column CPU time in seconds on a Sparc-10), AX = XB: Tsai-Lenz 0.014 / 0.23 / 0.08; closed-form 0.036 / 0.223 / 0.06; non-linear 0.258 / 0.058 / 0.21. MY = M'YB: Tsai-Lenz 0.038 / 0.039 / 0.06; closed-form 0.035 / 0.037 / 0.08; non-linear 0.04 / 0.034 / 0.25.

Values were read from the PDF (page 9), not from memory. The paper's reading of them: the non-linear method "provides a better estimation of the translation vector - at the cost of a, sometimes, slightly less accurate rotation", and "the new formulation provides a better estimation of the transformation parameters than the classical formulation" (§7). (note's inference: in Table 3, AX = XB, the non-linear rotation measure 0.258 is far above Tsai-Lenz 0.014, larger than "slightly" suggests; in the same table MY = M'YB the three rotation values are 0.038, 0.035, 0.04. Fig. 3-12 are plots; no numeric values are read from them.)

Short verbatim quotes used above (each on a single line of the cached .txt): "The idea of using a unit quaternion is a good one."; "Unfortunately the authors were not aware of the closed-form"; "(Wang 1992) suggested three methods that roughly"; "(Chen 1991) showed that the hand-eye geometry can"; "(Shiu and Ahmad 1989) cast the rotation determination"; "rotation is decoupled from translation;"; "Decoupling rotation and translation is certainly a good"; "We conclude that the decoupling of rotation"; "introduces a bias in the estimation of the"; "long been recognised in computer vision research that this"; "The new formulation provides much more accurate"; "we prefer the non-linear technique."; "seems to be the most robust one with respect to noise and to measurement errors."; "We have been unable to solve this problem in closed form."; "assumption is not very realistic"; "All these authors noticed that at least three positions are"; "The advantage of the latter formulation is that the extrinsic"; "ill-conditioned and the solution available with the linear"; "It is interesting to notice that the Tsai-Lenz method"; "while the non-linear method provides more accurate results"; "Linear algebra techniques (the Tsai-Lenz method)". Multi-line quotations in the body (for example in Stated relations) join phrases from adjacent lines of the manuscript's two-column layout.
