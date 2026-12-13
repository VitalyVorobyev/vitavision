---
paper_id: dornaika1998-robot-world
title: "Simultaneous robot-world and hand-eye calibration"
authors: ["F. Dornaika", "R. Horaud"]
year: 1998
url: https://arxiv.org/pdf/2311.11818
created: 2026-12-13
relevant_atlas_pages: [tsai-lenz-handeye, daniilidis-dual-quaternion-handeye, pose-estimation, svd-null-space]
---

# Setting

Problem class: calibrate, from n robot stations, both the hand-eye transform X (gripper to camera) and the robot-world transform Z (world frame to robot base frame), from the homogeneous matrix equation AX = ZB (Eq. 1, §II). Figures 1 and 2 give two configurations: a camera mounted on the gripper observing a calibration pattern whose frame is the world frame (Fig. 1), and a tool mounted on the gripper observed by a fixed camera, where the world frame is the camera frame (Fig. 2, robot/eye (Z) and hand/tool (X)). The paper names Z both ways: 'from world frame to robot base frame' (Abstract) and 'the robot-to-world rigid transformation' (§I); X is gripper-to-camera in both. Simulated hand poses are B_i = Z^-1 A_i X (§IV).

Inputs (§II): A is obtained by calibrating the camera against a fixed calibration object and its associated frame (called the calibration frame); B is computed from the manipulator's kinematics, with kinematic parameters supposed known. Both are 4x4 homogeneous matrices with rotation R and translation t blocks.

Outputs: R_X, t_X, R_Z, t_Z (§III intro). Uniqueness (§I, p.1): the closed-form and non-linear methods, like the linear method of Zhuang et al., yield a unique solution provided the robot performs two motions with distinct rotation axes (verbatim fragment: "robot performs two motions with distinct rotation").

The paper notes two ways to proceed (§I): estimate X first with any hand-eye method and then Z from AX = ZB, or estimate X and Z simultaneously with both unknown.

# Core idea

Decomposition (Eq. 2, 3, §II): R_A R_X = R_Z R_B and R_A t_X + t_A = R_Z t_B + t_Z. Eq. 3 is linear in t_X, t_Z once R_Z is known.

Linear solution (baseline attributed to Zhuang et al. [1], §II-A). With unit quaternions, Eq. 2 becomes q_A * q_X = q_Z * q_B (Eq. 4), giving a scalar and a vector constraint (Eq. 5, 6). If a_0 != 0, x_0 is eliminated via Eq. 7 and the vector part gives J u = z_0 (b - (b_0/a_0) a) (Eq. 8), with J a 3x6 matrix and u = [x^T, z^T]^T; each measurement gives 3 linear constraints on 6 unknowns, so several measurements are needed. After solving for u, q_X and q_Z are recovered with the unit-norm constraints. The translations then follow from three linear equations per hand position in the six unknowns (t_X, t_Z).

Closed-form method (§III-A, this paper). Write the quaternion products in matrix form, q_Ai * q_X = Q(q_Ai) q_X and q_Z * q_Bi = W(q_Bi) q_Z, with 4x4 matrices Q(q) and W(q) (definitions on p.2). Both are orthogonal for unit q (Q^T Q = W^T W = q^T q I = I). The squared error ||Q(q_Ai) q_X - W(q_Bi) q_Z||^2 = v^T S_i v with v = [q_X^T, q_Z^T]^T and S_i = [[I, C_i],[C_i^T, I]], C_i = -Q(q_Ai)^T W(q_Bi) (Eq. 9; an orthogonal matrix of rank 4). Summing over n positions gives f = v^T S v with S = [[nI, C],[C^T, nI]], C = sum C_i (Eq. 10). Minimising with two Lagrange multipliers for the unit-norm constraints (Eq. 11) gives (n - l1) q_X + C q_Z = 0 (Eq. 12) and (n - l2) q_Z + C^T q_X = 0 (Eq. 13). Then q_X = C q_Z / (l1 - n) (Eq. 14) and C^T C q_Z = (l1 - n)(l2 - n) q_Z (Eq. 15), so q_Z is an eigenvector of C^T C (four real positive eigenvalues alpha_i, eigenvectors e_i). The error at the stationary point is l1 + l2. Requiring q_X^T q_X = 1 forces l1 = l2 = l with (l - n)^2 = alpha_i, i.e. l = n +/- sqrt(alpha_i); one selects the alpha_i for which n +/- sqrt(alpha_i) is the smallest positive. Translations are then a linear least-squares problem (§III-A, last paragraph). The paper states that the matrix C has full rank in general and assumes this ("without loss of generality").

Special configurations (§III-A-1): the linear method fails when z_0 = 0 or a_0 = 0. For a_0 = 0 (purely imaginary quaternions) the rank of S_i is unaffected, but q = [0, a^T]^T and [0, -a^T]^T describe the same rotation, giving two candidate matrices S_i^+ = [[I, C_i],[C_i^T, I]] and S_i^- = [[I, -C_i],[-C_i^T, I]]; one then has two distinct solutions and picks the one with the smallest minimum.

Non-linear method (§III-B). Estimate all unknowns together: 24 parameters (two rotation matrices, 18; two translation vectors, 6). Minimise f(R_X, R_Z, t_X, t_Z) = mu1 sum ||R_Ai R_X - R_Bi R_Z||^2 + mu2 sum ||R_Ai t_X + t_Ai - R_Z t_Bi - t_Z||^2 + mu3 ||R_X R_X^T - I||^2 + mu4 ||R_Z R_Z^T - I||^2 (unnumbered, p.4); the rotation term is printed R_Ai R_X - R_Bi R_Z, but Eq. 2 and Eq. 16 give R_Z R_Bi, so the consistent residual is R_Ai R_X - R_Z R_Bi (apparent typo in the print), as a non-linear least-squares problem min f(x) = 1/2 sum_j Phi_j(x)^2 over x in R^24. The last two terms are penalty functions forcing R_X, R_Z to be rotations. Solved with Levenberg-Marquardt, with a closed-form or linear solution as initialisation (§III-B, §VI).

# Claimed contributions

- C1: two new solutions to AX = ZB, "(i) a closed-form method which uses quaternion algebra and a positive" quadratic error function associated with this representation (Abstract).
- C2: "a method based on non-linear constrained minimization and which" simultaneously solves for rotations and translations (Abstract).
- C3: the closed-form method solves "directly for two unit quaternions and hence the" constraint that they represent rotations is built into the resolution (§I, bulleted comparison with the linear method).
- C4: the closed-form method remains feasible in special configurations where the linear method is not (§I, p.1 right column; wording paraphrased because the sentence is split across cache lines). Treated as a paper-stated claim (§III-A-1 gives the mechanism).
- C5: a sensitivity analysis (simulation) comparing the linear, closed-form and non-linear methods (§I, §IV), plus experiments on two real data sets with 17 and 7 positions (§V).
- C6: "solves simultaneously for two rotations in closed form while the" methods developed in the past solved for one rotation in closed form (§III intro, p.2; the continuation is on the next line of the cache).

# Assumptions

1. Hard: the robot performs at least two motions with distinct rotation axes (§I). The paper states this only as a sufficient condition (note's inference: with fewer such motions the solution is not unique).
2. Hard: A (camera calibration against a fixed object) and B (forward kinematics) are available at each station with known kinematic parameters (§II).
3. Soft: C = sum C_i is assumed full rank; such rank-deficient configurations are described as very rare in practice, so one may assume C has full rank (§III-A). Rank-deficient configurations exist in principle.
4. Soft (linear method): a_0 != 0 and z_0 != 0 (§II-A, §III-A-1). Closed-form handles both: z_0 = 0 directly, a_0 = 0 via the S_i^+ / S_i^- case split (§III-A-1).
5. Non-linear method: reasonably close initialisation; the paper initialises from either of the two other methods (§III-B, §VI). Whether it can be initialised arbitrarily is not stated (?).
6. Weights mu1..mu4 are user-chosen; the paper uses mu1 = mu2 = 1 and mu3 = mu4 = 10^6 in all its experiments (§III-B).
7. Simulated noise is additive on the components of rotation quaternions and translation vectors (§IV); the real-robot errors do not obey the simulation noise models (paraphrase) (§V).

# Failure regime

- Linear method of Zhuang et al.: fails when z_0 = 0 or a_0 = 0 (§III-A-1: two configurations defeat the linear method).
- Sequential estimation (§III-B list): the unknowns are estimated in sequence, rotations then translations, so errors from the first stage propagate to the second ("Errors from the first stage propagate") This is stated as a disadvantage of the linear and closed-form methods; the non-linear method avoids it.
- Closed-form and linear solutions do not allow a characterisation of the quality of the solution ("do not allow a characterization of both the quality of"), unlike non-linear minimisation (§III-B, point 3; "the depth of the global minimum" and "the width of the global minimum").
- Real data (§V): the robot's kinematic chain "is not perfectly calibrated", so errors in the translation parameters do not follow the noise model; the non-linear method gives better translation estimates at the cost of slightly larger rotation errors is the paper's reading (paraphrase; §V last paragraph, p.5-6).
- Simulation (Fig. 3-5): plotted errors grow with the noise level (1% to 6%) and broadly fall as n goes from 3 to 8 positions; Fig. 3 and Fig. 5 plot only the linear and non-linear methods, the closed-form method appears only in Fig. 4.

# Numerical sensitivity

- The closed-form step reduces to an eigen-decomposition of the 4x4 symmetric positive semi-definite matrix C^T C (Eq. 15) and a choice of eigenvalue by the rule above; no iterative scheme is used. The paper does not discuss conditioning of C or of the eigenvalue selection beyond the rank assumption (note's inference: nothing else is stated).
- The non-linear method enforces orthogonality by penalty with mu3 = mu4 = 10^6 versus mu1 = mu2 = 1 (§III-B); the paper does not analyse the effect of this ratio (?).
- Noise model (§IV): noise level is a ratio, in percent, of the random-number amplitude C (uniform on [-C/2, +C/2]) or 2 sigma (Gaussian) to the nominal value; rotation vectors (quaternions) have modulus 1; for translations the nominal value is ||t_nominal|| = sum(||t_Ai|| + ||t_Bi||) / (2n).
- Simulation set-up (§IV): N = 500 trials, ||t_X|| = 229 mm, ||t_Z|| = 768 mm. Noise ratio fixed at 6% (rotation) and 2% (translation) for the study as a function of n (Fig. 5, n from 3 to 8, sqrt(n) from 1.732 to 2.828).
- The paper reports no floating-point precision discussion.

# Applicability

- Use when: both the hand-eye X and the robot-to-world Z are unknown, e.g. a calibration board is fixed in the workspace and the robot base to board transform is not known (Fig. 1), or a camera observes a tool on the gripper (Fig. 2).
- Use when (paper's recommendation): accuracy matters; the non-linear method "yields the most accurate results and outperforms both the linear and"  closed-form methods (§VI; §I says this holds in the light of both simulated and real experiments, but in Tables I-II the non-linear method has the smallest E_t and a larger E_R than the closed-form method, §V).
- Don't use when: the robot executes fewer than two motions with distinct rotation axes (§I); kinematic parameters of the robot are unreliable (the paper reports such errors degrade real-data results, §V).
- Compared against (inside the paper): the linear method of Zhuang et al. [1]; the closed-form and non-linear methods of this paper.
- Other methods are cited only as hand-eye (AX = XB) solvers: Tsai-Lenz [2], Wang [3], Park-Martin [4], Shiu-Ahmad [5], Horaud-Dornaika [6] (§I). No quantitative comparison with them.

Experimental results (§V, Tables I and II; E_R = sum ||R_A R_X - R_Z R_B||^2 (Eq. 16), E_t = (sum ||(R_A t_X + t_A - R_Z t_B - t_Z)||^2 / sum ||R_A t_X + t_A||^2)^(1/2) (Eq. 17)):

| Data set | Method | E_R | E_t |
|---|---|---|---|
| Table I (17 positions, PPPRRR robot) | Linear | 0.00031 | 0.00068 |
| Table I | Closed-form | 0.00026 | 0.00075 |
| Table I | Non-linear | 0.00071 | 0.00021 |
| Table II (7 positions, RRRRRR robot) | Linear | 0.12174 | 0.00738 |
| Table II | Closed-form | 0.00068 | 0.00515 |
| Table II | Non-linear | 0.00109 | 0.00451 |

The paper says the real-data experiments "do not allow one to conclude that the" closed-form solution outperforms the linear solution (paraphrase continued); the linear solution had a smaller translation error than closed-form in Table I. The camera was calibrated with the classical method of Faugeras & Toscani (§V).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| zhuang1994-axyb (no readable copy, no note) | "Recently, Zhuang et al. [1] proposed a method that allows the" simultaneous estimation of the two transformations (§I); "the closed-form method slightly outperforms" the linear method of Zhuang et al., "This is most probably" due to "the Euclidean nature of the error function suggested in" Section III-A, and one can conclude the two methods have comparable performances on real data (§VI paraphrase) | none for now (peer comparison would need both notes, CLAUDE.md "Both research notes required"); if later confirmed, `compared_with` (§VI: comparable performances); not `extended_by`, since the paper reuses Zhuang's AX = ZB formulation, not his linear solution | low | The paper positions its closed-form method as a new solution to Zhuang's AX = ZB formulation and states mixed results; the "slightly outperforms" claim is hedged by the paper itself. Zhuang et al. is not in the Atlas and has no note. |
| tsai-lenz-handeye / tsai1989-handeye | "closed-form solutions were proposed in the past to solve for X" [2]-[5] (§I; cites Tsai-Lenz [2]) | none (Rule B-like: AX = XB hand-eye vs AX = ZB with an additional unknown Z; the paper does not claim to supersede) | low | Paper treats [2]-[5] as prior hand-eye solvers; the option X estimated first with any hand-eye method and Z then from AX = ZB (§I) is a pipeline statement, not a relation. |
| daniilidis-dual-quaternion-handeye | not mentioned in this paper | none | n/a | Paper cites no dual-quaternion method. |
| horaud1995-hand-eye (sibling note) | cited as [6] "Hand-eye calibration" (§I) as "a non-linear optimization method" for AX = XB | none | low | Only a citation in a list of prior solvers; the paper does not state a derivation relation. Whether the AX = ZB non-linear formulation builds on [6] is not stated (?). |
| "similar but not equivalent" 3-D rigid motion estimation | "the closed-form method is similar but not equivalent to the" problem of optimally estimating rigid motion from 3-D to 3-D point or line correspondences [8], [9] (§III) | none (no Atlas page for [8], [9]) | low | Walker-Shao-Volz and Faugeras are cited by reference number only. |

# Connections

- Builds on: [zhuang1994-axyb, tsai1989-handeye, shiu1989-calibration, park1994-axxb, horaud1995-hand-eye]  # cited as [1]-[6]; registered `cites:` in index.yaml lists only shiu1989-calibration and tsai1989-handeye
- Enables: [?]  # no downstream statement in the paper beyond may be useful to other problems (§VI paraphrase) of the form AX = ZB (§VI)
- Refutes / supersedes: []  # none stated

# Atlas update plan

## NEW: dornaika-robot-world-handeye
Type: algorithm
Category: calibration (domain), task hand-eye-calibration
Primary source: this paper
Page-criterion check: a distinct method (closed-form quaternion + non-linear solver for AX = ZB, with Z as an explicit second unknown) not described on any existing page: `tsai-lenz-handeye` and `daniilidis-dual-quaternion-handeye` both solve the AX = XB problem. Substantive technical contribution is the simultaneous (X, Z) closed form, so the criterion is met. Caveat: the baseline it improves on (zhuang1994-axyb) has no readable copy, so no comparison prose can be authored for it; `sources.references` may list it by paper id only.
- Goal: given n station pairs (A_i, B_i), recover X (hand-eye) and Z (robot-world) from A_i X = Z B_i (Eq. 1); two configurations (Fig. 1, 2); uniqueness needs two motions with distinct rotation axes.
- Algorithm: rotation/translation split (Eq. 2, 3); quaternion form (Eq. 4); Q(q), W(q); the 8x8 form S_i (Eq. 9, 10); Lagrange stationarity (Eq. 11-15) and eigenvalue selection l = n +/- sqrt(alpha_i); linear least squares for translations; special case S_i^+/S_i^-; the non-linear 24-parameter formulation with penalty weights mu = (1, 1, 10^6, 10^6), solved by Levenberg-Marquardt.
- Implementation: eigen-decomposition of a 4x4 symmetric matrix C^T C; LM refinement. No code is given in the paper.
- Remarks: report the paper's own results as stated (simulation: non-linear best; closed-form slightly better than linear; real data: mixed, Tables I-II); do not add personal benchmarks.
- Relations: none to commit now (see # Stated relations); orchestrator decides after a Zhuang note exists.

## UPDATE: tsai-lenz-handeye
Section: Remarks (optional)
- A single sentence that AX = XB hand-eye methods leave Z unknown-free only when the robot-world transform is known; AX = ZB estimates both. Only if the new page is created; link by slug, no relation edge.

## UPDATE: pose-estimation / svd-null-space
No update: the paper uses quaternion eigen-decomposition (4x4) rather than an SVD null space in a way that the existing concepts describe; nothing to add (note's inference).

# Provenance

Cache: `docs/papers/.cache/dornaika1998-robot-world.pdf` and `.txt`. The first page header reads IEEE Transactions on Robotics and Automation, Vol. 14, No. 4, August 1998, with the arXiv stamp "arXiv:2311.11818v1 [cs.RO] 20 Nov 2023" in the margin. The cache is therefore the arXiv copy (2311.11818) of the journal article (page numbering 1-6, same title and authors, journal volume line preserved); it is not a separate edition (note's inference: the arXiv submission reproduces the published layout).

The `.txt` is two-column pdftotext output, with columns interleaved on each line; quotes in this note are fragments that each sit on a single line. Equations were read from the PDF page images, not the `.txt`.

Locators:
- Abstract, §I: p.1; Fig. 1, 2: p.1.
- §II, Eq. 1-8: p.2. Eq. 4: q_A * q_X = q_Z * q_B; Eq. 7: x_0 = (a/a_0).x + (b_0/a_0).z_0 ... as printed; Eq. 8: J u = z_0 (b - (b_0/a_0) a).
- §III, §III-A: p.2-3. Q(q), W(q) definitions and orthogonality: p.2. Eq. 9-15: p.3; stationary error value l1 + l2 and the l = n +/- sqrt(alpha_i) selection: p.3. §III-A-1 (configurations defeating the linear method; S_i^+, S_i^-): p.3.
- §III-B (non-linear method; 24 parameters; error function; mu values; LM refs [12], [11]): p.3 (disadvantages list), p.4 (formulation).
- §IV (set-up: nominal values, noise definitions, ||t_nominal||, N = 500, ||t_X|| = 229 mm, ||t_Z|| = 768 mm, 6% / 2%): p.4. Figs. 3-5: p.5-6. Figure captions: Fig. 3 uniform noise on rotation axes (caption names only full curves = method of [1] and dashed = non-linear; the text says the dotted curves are the closed-form method and "Figures 3 and 4 correspond to three positions (n = 3)"; the printed Fig. 3 shows only full and dashed curves, consistent with its caption, so the closed-form method is absent from Fig. 3 although the text says Figs. 3-4 are obtained with the three methods); Fig. 4 Gaussian noise (full = [1], dotted = closed-form, dashed = non-linear); Fig. 5 noise Gaussian, n from 3 to 8 (caption lists full and dashed only).
- §V: Table I (p.5), Table II (p.6); Eq. 16, 17 (p.5). Data sets: 17 positions PPPRRR robot (Table I), 7 positions RRRRRR robot (Table II).
- §VI discussion: p.6.
- Reference list: p.6, [1]-[12].

Counts: numbered equations: 17 (Eq. 1-17). Unnumbered displayed equations: about 7 (Q(q), W(q), orthogonality identities, squared-norm expansion, f at the stationary point, lambda relations, f(R_X, R_Z, t_X, t_Z) and the 1/2 sum form, ||t_nominal||). Numerical constants: mu1 = mu2 = 1, mu3 = mu4 = 10^6; 24 = 18 + 6 parameters; N = 500; ||t_X|| = 229 mm; ||t_Z|| = 768 mm; noise 1%-6% (6% rotation, 2% translation in Fig. 5); n = 3 to 8; 17 and 7 positions; the 12 table entries above.
