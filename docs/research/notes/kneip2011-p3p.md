---
paper_id: kneip2011-p3p
title: "A Novel Parametrization of the Perspective-Three-Point Problem for a Direct Computation of Absolute Camera Position and Orientation"
authors: ["L. Kneip", "D. Scaramuzza", "R. Siegwart"]
year: 2011
url: https://rpg.ifi.uzh.ch/docs/CVPR11_kneip.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, epnp, fischler-bolles-ransac, ransac, svd-null-space]
---

# Setting

Perspective-Three-Point (P3P): absolute camera pose from three 2D-3D correspondences with known intrinsics (§1, §2). Inputs: world coordinates of three points P1, P2, P3 in the world frame (O, X, Y, Z), and the three unit bearing vectors f1, f2, f3 in the camera frame, "pointing towards the three considered feature points from the camera frame" (§2, p.2). Outputs: camera centre C and orientation matrix R in the world frame, up to four solutions, disambiguated with a fourth point (Abstract; §2 closing procedure list). The paper's pipeline context: P3P inside RANSAC to remove outliers, then PnP on inliers, optionally nonlinear refinement (§1, p.2).

# Core idea

All earlier P3P solvers first recover the distances ||CPi|| from the triangle constraints, express the Pi in the camera frame, then align the two point sets with a closed-form step (quaternions or SVD) (§1, p.2). This paper instead parametrizes the camera pose relative to two intermediate frames and solves directly for [R|t] (§2).

1. Intermediate camera frame tau = (C, t_x, t_y, t_z) built from f1, f2: t_x = f1, t_z = (f1 x f2)/||f1 x f2||, t_y = t_z x t_x (unnumbered eqs., p.2). T = [t_x, t_y, t_z]^T maps f_i to tau: f_i^tau = T f_i (Eq. 1).
2. Intermediate world frame eta = (P1, n_x, n_y, n_z) built from P1, P2, P3: n_x = P1P2/||P1P2||, n_z = n_x x P1P3 / ||n_x x P1P3||, n_y = n_z x n_x (unnumbered, p.3). N = [n_x, n_y, n_z]^T gives P_i^eta = N (P_i - P1) (Eq. 2). Existence of eta requires P1, P2, P3 not collinear (§2, p.3).
3. The relative pose of tau and eta has two free parameters: alpha in [0, pi], the angle angle(P2 P1 C), and theta, the rotation of the half-plane Pi (containing P1, P2, C) about n_x. In Pi the triangle (P1, P2, C) has known side d12 = ||P1P2|| and known apex angle beta (cos beta = f1 . f2). Only cot beta is needed: b = cot beta (Eq. 3), with the sign of b equal to the sign of cos beta.
4. By the sine law, ||CP1||/d12 = sin(pi - alpha - beta)/sin beta (p.3); the camera centre inside Pi is C^Pi(alpha) = (d12 cos(alpha)(sin(alpha) b + cos(alpha)), d12 sin(alpha)(sin(alpha) b + cos(alpha)), 0)^T (Eq. 4). Rotating by theta about n_x gives C^eta(alpha, theta) = R_theta C^Pi (Eq. 5), with R_theta = [[1,0,0],[0,cos(theta),-sin(theta)],[0,sin(theta),cos(theta)]] (p.4). The eta-to-tau transform is Q(alpha, theta) = [R_theta (t_x^Pi t_y^Pi t_z^Pi)]^T (Eq. 6), with t_x^Pi = (-cos(alpha), -sin(alpha), 0)^T, t_y^Pi = (sin(alpha), -cos(alpha), 0)^T, t_z^Pi = (0,0,1)^T (p.4).
5. Two conditions come from requiring the direction of P3 transformed into tau to equal f3^tau. With P3^eta = (p1, p2, 0)^T: P3^tau = Q (P3^eta - C^eta) (Eq. 7). Define phi1 = f3,x^tau / f3,z^tau and phi2 = f3,y^tau / f3,z^tau (Eq. 8). Eliminating gives cot(alpha) = (phi1/phi2 p1 + cos(theta) p2 - d12 b) / (phi1/phi2 cos(theta) p2 - p1 + d12) (Eq. 9). Substituting into the second condition (Eq. 10) and expanding yields a quartic in cos(theta): a4 cos^4 + a3 cos^3 + a2 cos^2 + a1 cos + a0 = 0 (Eq. 11), coefficients listed below.
6. Up to four real cos(theta) roots by Ferrari's closed form; each gives exactly one cot(alpha) via Eq. 9. Back-substitute into Eqs. 5-6, then C = P1 + N^T C^eta (Eq. 12) and R = N^T Q^T T (Eq. 13); R maps camera-frame vectors to the world frame, so f_i ∝ R^T (P_i - C) (verifier's numerical check).

Quartic coefficients (Eq. 11, p.4-5; read on the rendered page; symbols: phi1, phi2 from Eq. 8, p1, p2 from P3^eta, d12 and b from Eq. 3). Verbatim transcription of the product structure:

- a4 = -phi2^2 p2^4 - phi1^2 p2^4 - p2^4
- a3 = 2 p2^3 d12 b + 2 phi2^2 p2^3 d12 b - 2 phi1 phi2 p2^3 d12
- a2 = -phi2^2 p1^2 p2^2 - phi2^2 p2^2 d12^2 b^2 - phi2^2 p2^2 d12^2 + phi2^2 p2^4 + phi1^2 p2^4 + 2 p1 p2^2 d12 + 2 phi1 phi2 p1 p2^2 d12 b - phi1^2 p1^2 p2^2 + 2 phi2^2 p1 p2^2 d12 - p2^2 d12^2 b^2 - 2 p1^2 p2^2
- a1 = 2 p1^2 p2 d12 b + 2 phi1 phi2 p2^3 d12 - 2 phi2^2 p2^3 d12 b - 2 p1 p2 d12^2 b
- a0 = -2 phi1 phi2 p1 p2^2 d12 b + phi2^2 p2^2 d12^2 + 2 p1^3 d12 - p1^2 d12^2 + phi2^2 p1^2 p2^2 - p1^4 - 2 phi2^2 p1 p2^2 d12 + phi1^2 p1^2 p2^2 + phi2^2 p2^2 d12^2 b^2

(The `.txt` extraction and the rendered page agree on all five coefficients. In a0 the terms phi2^2 p2^2 d12^2 and phi2^2 p2^2 d12^2 b^2 both appear, as printed.)

Sign condition on theta (p.4): theta in [0, pi] if f3,z^tau < 0, and theta in [-pi, 0] if f3,z^tau > 0 — "f3 and P3 need to lie on the same side of Pi".

Implementation remarks stated by the paper (p.5): all trigonometric forms of alpha and theta can be derived from cot(alpha) and cos(theta) "using the restricted domains", so no expensive trigonometric functions are needed; with noise, complex roots with small imaginary parts occur and the authors retain the real part.

(note's inference) Eq. 10 as printed uses "f_2" where the surrounding equations use phi2 (rendered p.4: "sin^2(theta) . f_2^2 p_2^2"). This looks like a notation slip for phi2; the printed coefficients a4..a0 are consistent with phi-based notation. Any page that reproduces Eq. 10 should write phi2 and flag the source's typography: sin^2(theta) phi2^2 p2^2 = sin^2(alpha)(p1 - cot(alpha) cos(theta) p2)^2, i.e. (1 - cos^2(theta))(1 + cot^2(alpha)) phi2^2 p2^2 = p1^2 - 2 cot(alpha) cos(theta) p1 p2 + cot^2(alpha) cos^2(theta) p2^2. Re-derived by the verifier: Eq. 9 substituted into this form, times the squared Eq. 9 denominator, reproduces a4..a0 exactly.

# Claimed contributions

- C1: first direct computation of [R|t] in P3P: "To the best of our knowledge, this" (§1, p.2, "is the first work in this endeavor"); closed-form, "as a function of the image coordinates and the coordinates of the reference points in the world frame" (§1, p.2).
- C2: new parametrization via intermediate camera and world frames, relative pose expressed "using only two parameters" (Abstract), leading to a quartic (Eq. 11) and up to four solutions.
- C3: speed: "15 times faster" than Gao's solver, 2 microseconds on a 2.8 GHz dual-core laptop (§1; §3.2, p.6).
- C4: accuracy and precision comparable to Gao's under pixel noise (§3.3, Fig. 7).
- C5: improved numerical stability and robustness to degenerate configurations relative to Gao's (§3.1, §3.3; Conclusion).
- C6: well suited to RANSAC hypothesis generation (Abstract; §3.2; Conclusion).

# Assumptions

1. Calibrated camera: intrinsics known, bearing vectors f1, f2, f3 are unit vectors (§2, p.2). Hard.
2. P1, P2, P3 not collinear, checked by P1P2 x P1P3 != 0 (§2, p.3). Hard (frame eta undefined otherwise).
3. A fourth correspondence is needed to select among up to four solutions (Abstract; procedure list p.5). Hard for uniqueness.
4. Single-viewpoint (central) camera: bearing vectors from one centre C; the paper notes a different approach for non-single-viewpoint cameras by Nister and Stewenius (§1, p.2).
5. Also required for f1, f2 non-parallel so t_z is defined (note's inference: t_z = f1 x f2 / ||f1 x f2||, Eq. in §2, divides by zero when f1 parallel f2).

# Failure regime

- Collinear world points: frame eta does not exist (§2, p.3).
- Noise: complex roots with small imaginary parts occur; paper keeps the real part rather than discarding (§2, p.5).
- Gao's baseline shows occasional single high-error outliers, visible as peaks in translation mean and std. dev. at higher noise (§3.3, Fig. 7), attributed in the text to "single outlier results with very high error" (§3.3); the paper concludes its own method is "more stable in degenerate configurations" (§3.3). The paper does not characterize which degenerate configurations beyond collinearity.
- The experiments use random triplets from a cloud in a 4x4x4 volume viewed from a downlooking camera at distance 6 (§3); no tests with real images, planar configurations or outliers in the data are reported (note's inference from the absence of such experiments in §3).

# Numerical sensitivity

- Reported stability test: 50'000 noise-free runs; the distribution of numerical errors is more concentrated near the smallest errors for the proposed method than for Gao's; the x-axis of Fig. 5 is on a 10^-13 scale and the paper states the proposed solution's peak "lies around 8'000" counts (§3.1, Fig. 5). Error metric on the x-axis is "error in x" (position).
- No precision (float vs double) recommendation is given in the paper.
- Noise test: 1'000 runs per noise level, 0 to 5 px; mean and std. dev. of position and roll/pitch/yaw errors grow almost linearly with noise for both methods (§3.3, Fig. 7).

# Applicability

- Use when: minimal solver needed inside RANSAC, calibrated camera, three known 3D points (§1, Conclusion).
- Don't use when: more than three points and a single non-minimal estimate is wanted (the paper itself says the standard practice is P3P-RANSAC then PnP on inliers, §1); collinear points.
- Compared against: Gao et al. 2003 (Complete solution classification for P3P) extended with Arun's SVD alignment so both return absolute pose (§3). Gao's implementation is described as "one of the most popular and robust P3P solvers" (§1). Not compared against EPnP or iterative methods.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Gao et al. 2003 (no paper id in index) | "which is one of the most popular and" robust P3P solvers; compared in §3; the proposed method is 15x faster and "superior numerical stability and robustness with respect to" Gao's (§1, p.2) | none (no page; would be compared_with if a Gao page existed; same problem class, practitioner choice) | medium | Peer comparison, not supersession: accuracy "comparable" (Abstract), speed and stability better. Gao's page does not exist. |
| fischler1981-ransac / fischler-bolles-ransac | "The standard approach" is P3P in a RANSAC scheme, then PnP on inliers (§1, p.2); Fischler and Bolles 1981 also summarised the P3P problem (§1) | none | high | Usage statement, data-flow only; Rule C forbids feeds_into. |
| lepetit2009-epnp / epnp | EPnP is listed among methods handling arbitrary n, "this last one, in particular, also works for deformable objects" (§1, p.2); P3P is "the most basic case of the PnP problem" (§1) | none | medium | Paper positions P3P as the minimal case that PnP includes; the stated standard pipeline is P3P-RANSAC then PnP. Not a lineage edge. |
| Arun 1987, Horn 1987/1988, Umeyama (aligning transformation, no pages in index) | alignment "can be found in closed-form solution using quaternions [18] or singular value decomposition" (§1, p.2) | none | high | Prior stage the method eliminates; no page. |
| Grunert 1841, Finsterwalder 1903, Haralick 1991, Quan-Lan 1999 | "All existing P3P algorithms cited above first estimate the" distances; "In contrast to all previous approaches" (§1) | none | high | Historical lineage statements; none has an Atlas page. |

# Connections

- Builds on: none (the paper cites fischler1981-ransac for the RANSAC loop and lepetit2009-epnp as a PnP method; neither is a component of its construction; Gao 2003 and Grunert 1841 are cited prior P3P solutions and are not in the index)
- Enables: none stated (persson2018-lambda-twist is a later peer P3P solver; any compared_with edge must be sourced from that paper, not this one)
- Refutes / supersedes: none stated

# Atlas update plan

## NEW: kneip-p3p
Type: algorithm
Category: geometry (pose estimation, minimal solver)
Primary source: this paper (kneip2011-p3p)
Criterion: clear novel method with a distinct technical contribution (direct two-parameter parametrization, quartic in cos(theta), single-stage absolute pose); no existing page covers P3P.
- Goal: minimal absolute pose from three 2D-3D correspondences, calibrated camera; up to four solutions, fourth point disambiguates.
- Algorithm: frames tau and eta (Eqs. 1-2), b = cot(beta) (Eq. 3), C^Pi, C^eta, Q (Eqs. 4-6), phi1, phi2 (Eq. 8), cot(alpha) (Eq. 9), quartic (Eq. 11) with coefficients, back-substitution (Eqs. 12-13), 12-step procedure list (p.5).
- Implementation: the real-part-of-small-imaginary-roots remark and avoiding trigonometric functions (p.5); Ferrari closed-form quartic.
- Remarks: results vs Gao (15x, 2 us, stability; synthetic only); use as RANSAC hypothesis generator then PnP on inliers (§1, Conclusion). Do not add personal benchmarks.
- References: this paper; Gao 2003 and Grunert/Finsterwalder as cited prior art only if registered.
- Relations: none confirmed. Candidate `compared_with` a Gao page only if one is later authored (Rule C peer choice, hosted per tiebreaker on the older paper's page).

## UPDATE: pose-estimation
Section: Numerical Concerns (paragraph "Minimal vs overdetermined solvers", line "The minimal calibrated absolute-pose solver is P3P")
- Link to the new P3P page once authored; the paper states that up to four solutions arise and a fourth point disambiguates (Abstract, §1).

## UPDATE: epnp
Section: Remarks
- Paper's standard pipeline statement: P3P in RANSAC, then PnP on inliers, then optional nonlinear refinement (§1, p.2). No edge.

# Provenance

- Metadata: docs/papers/index.yaml stanza kneip2011-p3p (CVPR 2011, DOI 10.1109/cvpr.2011.5995464). Cache: proceedings-version PDF, 8 pages; text from .txt, equations from rendered PDF pages 2-5 (checked symbol by symbol).
- Frame definitions (t_x, t_y, t_z; n_x, n_y, n_z), Eq. 1: p.2-3. Eq. 2: p.3. Eq. 3 and sine law: p.3. Eq. 4: p.3-4. R_theta, Eqs. 5-6, theta sign condition: p.4. Eqs. 7-10: p.4. Eq. 11 and coefficients: p.4-5. Eqs. 12-13: p.5. Procedure list: p.5.
- Experimental constants (§3, p.5-6): 1'000 3D points uniform in a 4x4x4 volume centred at the world origin; camera C = (0, 0, 6)^T; R = diag(1, -1, -1) ("perfectly downlooking"); 640x480, principal point (320, 240), f_u = f_v = 800; white Gaussian noise 0 to 5 px; features reprojected on the unit sphere. §3.1: 50'000 noise-free runs. §3.2: 1'000 runs of 1'000 evaluations each; 15x faster; 2 microseconds on a 2.8 GHz dual-core laptop; Fig. 6 axes: proposed solution on a roughly 1.5-3 x 10^-6 s axis, Gao's on a roughly 3-5 x 10^-5 s axis (axis ranges read from the plot, not reported numbers). §3.3: 1'000 runs per noise level, Fig. 7.
- Historical remarks (§1, p.1-2): P3P first investigated in 1841 by Grunert and in 1903 by Finsterwalder, "up to four solutions".
- Cache sanity: the .txt is two-column and interleaves columns and plot text; Eq. 10 and the coefficient block extract acceptably but should be read from the PDF.
