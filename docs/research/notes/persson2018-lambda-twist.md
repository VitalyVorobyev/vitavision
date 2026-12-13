---
paper_id: persson2018-lambda-twist
title: "Lambda Twist: An Accurate Fast Robust Perspective Three Point (P3P) Solver"
authors: [M. Persson, K. Nordberg]
year: 2018
url: https://openaccess.thecvf.com/content_ECCV_2018/papers/Mikael_Persson_Lambda_Twist_An_ECCV_2018_paper.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, epnp, ransac, pinhole-camera-model]
---

# Setting

Minimal calibrated absolute-pose problem (P3P). Inputs: three 3D points $\mathbf{x}_i$ and three image observations as homogeneous coordinates $\mathbf{y}_i \sim (u_i, v_i, 1)$ with $|\mathbf{y}_i| = 1$ (calibrated pinhole camera, i.e. bearing vectors) (§2, Eq. 1). Outputs: up to four poses $[\mathbf{R}_k, \mathbf{t}_k]$, $\mathbf{R}\in SO(3)$, with all three signed distances $\lambda_i$ positive and real (§2, §2.1). The paper motivates the setting with latency- and accuracy-critical odometry and AR/VR on low-power hardware, with markers placed close together so near-degenerate configurations are common (§1).

$$\lambda_i \mathbf{y}_i = \mathbf{R}\mathbf{x}_i + \mathbf{t},\quad i \in \{1,2,3\} \qquad (1)$$

Necessary condition for a finite solution set: neither the 3D points nor the 2D points are collinear (§2.1).

# Core idea

The solver is a "triangulating" P3P method (§1): it first eliminates $\mathbf{R}$ and $\mathbf{t}$, leaving the three signed distances $\lambda_i$ as unknowns, then solves for pose. Instead of finding the four roots of a quartic, it finds one real root of a cubic that diagonalises a pencil of two quadratic forms, giving up to four solutions without ever producing geometrically invalid or duplicate ones (Abstract, §3). Steps (all Eq. numbers from the paper):

1. Pairwise differences of Eq. (1) eliminate $\mathbf{t}$; using $\mathbf{R}\in SO(3)$ and $|\mathbf{y}_i|=1$ (§3.1, Eqs. 2–3). With $a_{ij} \stackrel{def}{=} |\mathbf{x}_i-\mathbf{x}_j|^2$ and $b_{ij} \stackrel{def}{=} \mathbf{y}_i^T\mathbf{y}_j$ the constraints are
$$\boldsymbol\Lambda^\top \mathbf{M}_{12}\boldsymbol\Lambda = a_{12},\quad \boldsymbol\Lambda^\top \mathbf{M}_{13}\boldsymbol\Lambda = a_{13},\quad \boldsymbol\Lambda^\top \mathbf{M}_{23}\boldsymbol\Lambda = a_{23}\qquad (4)$$
with $\boldsymbol\Lambda=(\lambda_1,\lambda_2,\lambda_3)^T$ and (§3.2) $\mathbf{M}_{12}=\begin{pmatrix}1&-b_{12}&0\\-b_{12}&1&0\\0&0&0\end{pmatrix}$, $\mathbf{M}_{13}=\begin{pmatrix}1&0&-b_{13}\\0&0&0\\-b_{13}&0&1\end{pmatrix}$, $\mathbf{M}_{23}=\begin{pmatrix}0&0&0\\0&1&-b_{23}\\0&-b_{23}&1\end{pmatrix}$. Each is an elliptic cylinder in "lambda-space"; $\boldsymbol\Lambda$ and $-\boldsymbol\Lambda$ both solve them (§3.2).
2. Linear combinations remove the right-hand sides, giving two homogeneous quadratics (§3.3):
$$\mathbf{D}_1 = \mathbf{M}_{12}a_{23}-\mathbf{M}_{23}a_{12},\quad \mathbf{D}_2=\mathbf{M}_{13}a_{23}-\mathbf{M}_{23}a_{13},\quad \boldsymbol\Lambda^\top\mathbf{D}_i\boldsymbol\Lambda=0,\ i\in\{1,2\}\qquad (5)\text{–}(7)$$
These are two elliptic double cones intersecting in at most four lines; the scale of $\boldsymbol\Lambda$ is restored by substituting back into one of Eq. (4) (§3.3, §3.4).
3. A degenerate member of the pencil $\mathbf{D}_0=\mathbf{D}_1+\gamma\mathbf{D}_2$ (rank 2, i.e. a pair of planes each containing two of the lines) is found from $\det(\mathbf{D}_1+\gamma\mathbf{D}_2)=0$, a cubic $c_3\gamma^3+c_2\gamma^2+c_1\gamma+c_0$ (Eqs. 8–9) with coefficients as printed in Eq. (10) (the printed $c_2$ and $c_1$ expressions are swapped; see Numerical sensitivity item 6)
$$c_3=\det\mathbf{D}_2,\ c_2=\mathbf{d}_{21}^T(\mathbf{d}_{12}\times\mathbf{d}_{13})+\mathbf{d}_{22}^T(\mathbf{d}_{13}\times\mathbf{d}_{11})+\mathbf{d}_{23}^T(\mathbf{d}_{11}\times\mathbf{d}_{12}),$$
$$c_1=\mathbf{d}_{11}^T(\mathbf{d}_{22}\times\mathbf{d}_{23})+\mathbf{d}_{12}^T(\mathbf{d}_{23}\times\mathbf{d}_{21})+\mathbf{d}_{13}^T(\mathbf{d}_{21}\times\mathbf{d}_{22}),\ c_0=\det\mathbf{D}_1.$$
Only one real root $\gamma_0$ is needed; the paper says the other roots (three ways to split four lines into two planes) provide extra constraints but one is sufficient for all P3P solutions (§3.4).
4. Eigen-decompose $\mathbf{D}_0=\mathbf{E}\mathbf{S}\mathbf{E}^\top$ (Eq. 11) with $\mathbf{S}=\mathrm{diag}(\sigma_1,-\sigma_2,0)$, $\sigma_1>0,\ \sigma_2\ge 0$ (Eq. 12); a fast closed-form $3\times3$ eigendecomposition that exploits the known zero eigenvalue is given as Algorithm 2 (§3.5).
5. With $\mathbf{p}=\mathbf{E}^T\boldsymbol\Lambda$, the equation $\mathbf{p}^T\mathbf{S}\mathbf{p}=0$ gives $p_1=s\,p_2$ with the paper's $s=\pm\sqrt{-\sigma_2/\sigma_1}$ (§3.6, Alg. 1 line 9; see sign remark under Numerical sensitivity). Each $s$ gives a linear relation
$$\lambda_1=\underbrace{\tfrac{e_3-s e_4}{s e_1-e_0}}_{w_0}\lambda_2+\underbrace{\tfrac{e_6-s e_7}{s e_1-e_0}}_{w_1}\lambda_3\qquad(13)$$
(entries $e_0\ldots e_8$ of $\mathbf{E}$ as in Eq. 11).
6. Set $\lambda_3=\tau\lambda_2$ ($\tau>0$ required); inserting into the quadratic constraints gives $a\tau^2+b\tau+c=0$ (Eq. 14–15), so each $s$ yields two $\tau$, up to four solutions; complex or negative $\tau$ are discarded (§3.6). $\lambda_{2k}$ follows from Eq. (16), $\lambda_{3k}=\tau_k\lambda_{2k}$, $\lambda_{1k}$ from Eq. (13); $\boldsymbol\Lambda_k$ with $\lambda_{1k}<0$ is discarded (§3.6).
7. Pose recovery (§3.7): the cross product $\mathbf{z}_1\times\mathbf{z}_2=\mathbf{R}\big((\mathbf{x}_1-\mathbf{x}_2)\times(\mathbf{x}_2-\mathbf{x}_3)\big)$ with $\mathbf{z}_1=\lambda_1\mathbf{y}_1-\lambda_2\mathbf{y}_2$, $\mathbf{z}_2=\lambda_2\mathbf{y}_2-\lambda_3\mathbf{y}_3$ (Eq. 17) lifts the rank-2 system to rank 3: $\mathbf{Y}=\mathbf{R}\mathbf{X}$, $\mathbf{Y}=(\mathbf{z}_1,\mathbf{z}_2,\mathbf{z}_1\times\mathbf{z}_2)$, $\mathbf{X}=(\mathbf{x}_1-\mathbf{x}_2,\ \mathbf{x}_2-\mathbf{x}_3,\ (\mathbf{x}_1-\mathbf{x}_2)\times(\mathbf{x}_2-\mathbf{x}_3))$, $\mathbf{R}=\mathbf{Y}\mathbf{X}^{-1}$ (Eqs. 18–21), and $\mathbf{t}=\lambda_i\mathbf{y}_i-\mathbf{R}\mathbf{x}_i$ (Eq. 22). Appendix A.2 gives an alternative extracting a unit quaternion from the two difference correspondences via $\mathbf{K}\mathbf{q}=0$, $\mathbf{K}$ having exactly one zero singular value. As printed, the chain defines $\mathbf{Z}_i$ through $(\mathbf{A}_i-\mathbf{B}_i)\mathbf{q}^c$ but then writes $\mathbf{Z}_i\mathbf{q}=0$; the null vector of that $\mathbf{K}$ is the conjugate $\mathbf{q}^c$, from which $\mathbf{q}$ follows by conjugation (verifier, numerically checked).
8. Implementation details (§3.8): $\gamma_0$ found by Newton–Raphson from a "simple heuristic" initialisation (the heuristic itself is not specified in the paper); each $\boldsymbol\Lambda_k$ is refined with "a few verified steps" of Gauss–Newton on the sum of squares of Eq. (4); "Note that for both algorithms the accuracy rarely improves" after 2 iterations (§3.8). Algorithm 1 (p. 9) lists the whole procedure including the refine step (line 14).

# Claimed contributions

The paper has no enumerated contribution list; the claims below are from the Abstract and §1 (verbatim-anchored).

- C1: A novel P3P solver that avoids the quartic: the Abstract says the solver exploits the underlying elliptic equations, solved by diagonalisation that needs a single real root of a cubic ("equations which can be solved by a fast and numerically accurate diagonalization.") (Abstract).
- C2: It never computes invalid or duplicate solutions: "Unlike the direct quartic solvers our method" never computes geometrically invalid or duplicate solutions (Abstract; §1 repeats it as discarding infeasible and duplicate solutions "at an earlier stage").
- C3: Better numerical accuracy and speed than the state-of-the-art Ke–Roumeliotis and Kneip solvers on synthetic data (Abstract; Tables 1–2, §4).
- C4: Output rotation as $\mathbf{R}\in SO(3)$ or unit quaternion without conversion: "the method lets the user select if a unit" quaternion or rotation matrix is desired (§5, Appendix A.2).
- C5: Open implementation and benchmark released at github.com/midjji/lambdatwist-p3p (§5).

# Assumptions

1. Calibrated camera; image points are converted to unit bearing vectors (hard) (§2, §3.1).
2. Non-collinear 3D points and non-collinear image points (hard: otherwise no finite solution set) (§2.1). Appendix A.1: the paper states that degeneracy of the two homogeneous equations ($\mathbf{D}_1$ a scalar multiple of $\mathbf{D}_2$) implies $\mathbf{D}_1=\mathbf{D}_2$, which holds iff $b_{12}=b_{13}=b_{23}=0$ and $a_{23}=0$ (Eq. 23), and "degeneracy requires a23 = 0, which in turn implies that the 3D points" are collinear.
3. $\mathbf{D}_1$, $\mathbf{D}_2$ indefinite; the semi-definite or zero-eigenvalue cases are handled by setting $\mathbf{D}_0=\mathbf{D}_1$ or $\mathbf{D}_2$ (§3.4).
4. Exact (noise-free) correspondences for the closed-form $\mathbf{R}=\mathbf{Y}\mathbf{X}^{-1}$: "This solution only provides R ∈ SO(3) if the correspondences are exact" (§3.7). Eq. (1) is a minimal system, so the paper argues noise has no coherent interpretation (§4.1).
5. All three $\lambda_i>0$ (points in front of the camera) is imposed as a feasibility filter (§2.1).

# Failure regime

- The paper reports that every failure of Lambda Twist and of Ke et al. is "Every failure for our algorithm and the algorithm of Ke et al. are near known" degenerate cases; for Kneip et al. a "cancellation of terms causing a division by zero can occur in a nondegenerate case." (§4.4).
- Failure statistics: 32 failures in $10^7$ samples for Lambda Twist vs 4210 (Ke, 2 iters), 3895 (Ke, 10 iters), 5027 (Kneip) (Table 1, p. 12). A failure is an error above $10^{-6}$ (§4.2, "simply indicate failure" for errors above $10^{-6}$).
- The paper states (§4.4, after "We make two additional observations: First, any sample which results in a failure") that a failure of Lambda Twist is also a failure of both other methods, i.e. "we are never worse". §4.2 adds "we note that for every single sample our error is lower than the errors of both Ke and" Kneip. Duplicate statistics (§4.4) are reported for Ke only, none for Kneip.
- Kneip's implementation occasionally "returns NaN rather than any correct solution" (§4.2).
- Ke et al. failures: the paper says the most common reason is that the output matrix is not in $SO(3)$ owing to numerical noise after the quartic root (§4.4).
- The cubic can become numerically unstable when $c_3\approx 0$; the paper then solves for the root of the inverse polynomial $\mu=\gamma^{-1}$, and calls these cases "near non-existent" (§3.4).
- Noise robustness in the sense of image noise is not evaluated: the experiments are noise-free by design (§4.1); "robust" in the title refers to numerical behaviour on near-degenerate geometry (§4.1, §4.4).

# Numerical sensitivity

- Claimed core numerical advantage: solving for one root of a cubic is more stable than the iterative solves for a quartic; quartic-root accuracy degrades with root multiplicity, and duplicate solutions are common (§1, §4.4).
- Accuracy metric (§4.2): total pose error $\|\mathbf{t}_{gen}-\mathbf{t}_k\|_{L1}+\|\mathbf{R}_{gen}-\mathbf{R}_k\|_{L1}$ between a returned solution and the generating pose, with matrix differences used "to avoid the angle conversion from contaminating the comparison". The paper says the ranking is unchanged under the L2 norm or delta angle (§4.2).
- Success: error $\le 10^{-6}$ (§4.2). NaNs are replaced by an error of 1 (§4.2).
- Post-processing added to Ke and Kneip outputs: discard solutions with $\lambda_i\le0$, NaN, or $|\det(\mathbf{R})-1|<10^{-6}$ and $|\mathbf{R}^T\mathbf{R}-\mathbf{I}|_{L1}<10^{-6}$ violated (the paper writes the kept condition); cost 40 ns per sample, included in timings (§4).
- Eigenvalue ordering is said to improve numerical performance: Algorithm 2 "reorders the eigenvectors to ensure that $|\sigma_1|\le|\sigma_2|$" (§3.5), but Algorithm 2 lines 16–19 return the larger-magnitude eigenvalue first (note's inference: the text and Algorithm 2 disagree on the order; correctness does not depend on the order because $s$ uses the signed ratio, and a float64 re-implementation showed no measurable accuracy difference between the two orders, so the claimed numerical benefit is unverified).
- Printed-formula issues found while reading symbol by symbol (note's inference; each checked against the paper's own definitions; items 3 and 4 were additionally checked numerically on a random synthetic instance with known $\boldsymbol\Lambda$; the paper's own text may differ in the official proceedings):
  1. Eq. (3) as printed, $\lambda_i^2+\lambda_j^2-2b_{ij}=a_{ij}$, drops the factor $\lambda_i\lambda_j$ on the cross term; the matrices $\mathbf{M}_{ij}$ of Eq. (4) are consistent with $\lambda_i^2+\lambda_j^2-2b_{ij}\lambda_i\lambda_j=a_{ij}$ (numerically confirmed).
  2. §3.6 / Alg. 1 line 9 print $s=\pm\sqrt{-\sigma_2/\sigma_1}$, while Eq. (12) writes the middle diagonal entry as $-\sigma_2$ with $\sigma_2\ge0$, which would make $\mathbf{p}^T\mathbf{S}\mathbf{p}=\sigma_1p_1^2-\sigma_2p_2^2=0$ give $s=\pm\sqrt{\sigma_2/\sigma_1}$. The two are consistent only if $\sigma_1,\sigma_2$ in the square root are the signed eigenvalues as returned by Algorithm 2 (the two roots of $\sigma^2+p_1\sigma+p_0=0$, of opposite sign); the paper never states this convention. Safe form: signed eigenvalues, $s=\pm\sqrt{-\sigma_2/\sigma_1}$; with Eq. (12)'s $\mathrm{diag}(\sigma_1,-\sigma_2,0)$, $\sigma_2\ge0$, $s=\pm\sqrt{\sigma_2/\sigma_1}$ (both verified numerically by the verifier).
  3. Eq. (15)'s $c$ coefficient as printed, $(a_{13}+a_{13}-a_{12})w_0^2-2a_{13}b_{12}w_0$, does not satisfy the quadratic for a true solution in a test: using the combination $a_{12}(\lambda_1^2+\lambda_3^2-2b_{13}\lambda_1\lambda_3)-a_{13}(\lambda_1^2+\lambda_2^2-2b_{12}\lambda_1\lambda_2)=0$ the coefficients $a$ and $b$ as printed are reproduced but $c$ comes out as $(a_{13}-a_{12})w_0^2+a_{13}-2a_{13}b_{12}w_0$ (residual about $10^{-15}$ vs about $1.5$ for the printed $c$ in the test instance). Also note this combination involves $a_{12},a_{13}$ and $b_{12},b_{13}$ only, not the $\mathbf{D}_1$ of Eq. (5)–(14) as the text says ("e.g. $\boldsymbol\Lambda\mathbf{D}_1\boldsymbol\Lambda=0$"); any implementer should rederive rather than copy Eq. (15). Safe form: $c=(a_{13}-a_{12})w_0^2-2a_{13}b_{12}w_0+a_{13}$ ($a$, $b$ as printed are correct). The combination $a_{12}\mathbf{M}_{13}-a_{13}\mathbf{M}_{12}=-(a_{13}\mathbf{D}_1-a_{12}\mathbf{D}_2)/a_{23}$ is a member of the pencil, so it has the same $\tau$ roots as Eq. (14) with $\mathbf{D}_1$ (verifier, numerically checked).
  4. §3.6 closed form $\lambda_{2k}=\sqrt{a_{23}/(\tau_k(b_{23}+\tau_k)+1)}$ is inconsistent with the matrix form printed in Eq. (16) (a quadratic form with off-diagonal $-b_{23}$ evaluates to $\lambda_{2k}^2(1-2b_{23}\tau_k+\tau_k^2)$, so the safe closed form is $\lambda_{2k}=\sqrt{a_{23}/(\tau_k^2-2b_{23}\tau_k+1)}$; the printed $\tau_k(b_{23}+\tau_k)+1$ differs in sign and a factor 2, verified numerically by the verifier). The sentence before Eq. (16) also says "$\boldsymbol\Lambda^T\mathbf{M}_{23}\boldsymbol\Lambda^T=a_{12}$" while Eq. (16) uses $a_{23}$ (the right-hand side of the $\mathbf{M}_{23}$ constraint in Eq. 4 is $a_{23}$).
  5. Algorithm 1 lines 12 and 15 build $\mathbf{X}$ and $\mathbf{Y}$ from $(\mathbf{x}_1-\mathbf{x}_2,\mathbf{x}_1-\mathbf{x}_3)$ and $(\lambda_1\mathbf{y}_1-\lambda_2\mathbf{y}_2,\lambda_1\mathbf{y}_1-\lambda_3\mathbf{y}_3)$ whereas Eqs. (19)–(20) use $(\mathbf{x}_1-\mathbf{x}_2,\mathbf{x}_2-\mathbf{x}_3)$ and the corresponding $\mathbf{z}_1,\mathbf{z}_2$; the two variants are each internally consistent (same difference vectors on both sides) (the paper does not state the equivalence; for exact $\boldsymbol\Lambda$ both give the same $\mathbf{R}$ since $\lambda_1\mathbf{y}_1-\lambda_3\mathbf{y}_3=\mathbf{R}(\mathbf{x}_1-\mathbf{x}_3)$ is the sum of the first two equations of (2); verified numerically by the verifier, so this is an alternative, not a misprint).
  6. Eq. (10) prints $\mathbf{d}_{21}^T(\mathbf{d}_{12}\times\mathbf{d}_{13})+\mathbf{d}_{22}^T(\mathbf{d}_{13}\times\mathbf{d}_{11})+\mathbf{d}_{23}^T(\mathbf{d}_{11}\times\mathbf{d}_{12})$ (one column of $\mathbf{D}_2$) as $c_2$ and $\mathbf{d}_{11}^T(\mathbf{d}_{22}\times\mathbf{d}_{23})+\mathbf{d}_{12}^T(\mathbf{d}_{23}\times\mathbf{d}_{21})+\mathbf{d}_{13}^T(\mathbf{d}_{21}\times\mathbf{d}_{22})$ (two columns of $\mathbf{D}_2$) as $c_1$; expanding $\det(\mathbf{D}_1+\gamma\mathbf{D}_2)$ by columns gives the reverse: the first is the coefficient of $\gamma$ ($c_1$), the second of $\gamma^2$ ($c_2$) (verifier: derivation and numerical check).
  7. Algorithm 2 lines 11–12 print $p_1=m_1-m_5-m_9$ and $p_0=-m_2^2-m_3^2-m_6^2+m_1m_5+m_9+m_5m_9$; for symmetric $\mathbf{M}$ with a zero eigenvalue the nonzero eigenvalues solve $\sigma^2-\mathrm{tr}(\mathbf{M})\sigma+E_2=0$ ($E_2$ the sum of principal $2\times2$ minors), so with column-major $\mathbf{m}=\mathbf{M}(:)$ the safe forms are $p_1=-(m_1+m_5+m_9)$ and $p_0=m_1m_5+m_1m_9+m_5m_9-m_2^2-m_3^2-m_6^2$; lines 2–4 (GETEIGVECTOR) and 8–9 ($\mathbf{b}_3$ from a column cross product) are correct (verifier: derivation and numerical check).
- Precision: experiments are in C++ (float type not stated in the paper); 64-bit is not stated either (?).

# Applicability

- Use when: a minimal 3-point absolute pose is needed with calibrated bearing vectors, e.g. as the hypothesis generator inside a RANSAC loop in odometry, AR/VR localisation, or unordered-image reconstruction (§1: "visual odometry and augmented reality systems", "structure from motion and reconstruction of unordered images"). Latency and accuracy critical, low-power hardware (§1).
- Don't use when: more than three correspondences should be fused in one closed-form estimate (the paper treats only $n=3$); collinear 3D points or collinear image rays; noise-aware or maximum-likelihood estimation is required (the minimal system has no noise model, §4.1).
- Compared against (paper's experiments, §4): Ke and Roumeliotis (CVPR 2017, OpenCV implementation) and Kneip, Scaramuzza, Siegwart (CVPR 2011; the public C++ implementation from Kneip's software page, ref. [11]), on $10^7$ synthetic samples; both baselines always output four solutions, so the authors added post-processing whose 40 ns cost is included in their timings (§4).
- Reported performance (Table 1, p. 12; $10^7$ samples; Intel Core i7-6700 3.40 GHz, gcc 4.4, Ubuntu 14.04, -O3 -march=native, §4):

| Method | Mean [ns] | Successes | Failures | Unique |
|---|---|---|---|---|
| Lambda Twist | 278 | 9999968 | 32 | 16934510 |
| Ke et al. 2 iters | 342 | 9995790 | 4210 | 16924141 |
| Ke et al. 10 iters | 435 | 9996105 | 3895 | 16925025 |
| Kneip et al. | 1042 | 9994973 | 5027 | 16909306 |

  Repeat of the primary comparison 1000 times (Table 2, p. 12): Lambda Twist median 277 ns, min 271, max 289; Ke et al. 2 iters median 341, min 335, max 353. Kneip is not in Table 2.
- Statements in §4.4: about 1.7 unique valid solutions per sample on average (§4); Ke et al. find "about 0.3% duplicates and 36% incorrect" with two refinement iterations; increasing iterations turns incorrect solutions into duplicates (duplicate ratio 36%); Lambda Twist finds no duplicates. "less than one hundredth the number" (§4.4; $32$ vs $3895$ to $5027$).
- Synthetic data (§4.1): rotations from a unit quaternion drawn from an isotropic Gaussian in $\mathbb{R}^4$ and normalised (uniform in $SO(3)$); $\mathbf{t}$ Gaussian with $\sigma=1$; normalised image coordinates $(u_i,v_i)$ uniform in $[-1,1]$; depth $z$ uniform in $[0.1,10]$ with $\mathbf{x}_i=\mathbf{R}^T(\mathbf{y}_iz-\mathbf{t})$; exactly collinear samples removed, near-degenerate samples kept; $10^7$ samples, 104 bytes each (about 1 GB). The text extraction shows "107" and "104Byte"; the PDF text shows $10^7$ samples (Tables 1–2 captions) and the sample size of 104 bytes; "1GB" is the paper's stated dataset size.

# Stated relations

The paper has a short Related Work section (§1.1); rows below are its own positioning statements.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| kneip2011-p3p | "Kneip et al. [8]" is listed among the more recent methods (§1.1); the paper classes Kneip's solver, with Ke's, as a direct quartic-based method ("To our knowledge, all direct methods, including state-of-the-art [6,8], are based on" finding the four roots of a quartic, §1) that outputs $\mathbf{R}\in SO(3)$; experimental comparison shows Lambda Twist fewer failures and faster (Table 1) | compared_with | medium | Peer practitioner choice (both minimal P3P). Rule A does not apply: the paper does not claim to recover strictly more. The paper contrasts Kneip's direct method with triangulating methods such as Lambda Twist: "Thus, triangulating methods have a potential advantage in terms" of numerical complexity and accuracy (§1) |
| Ke and Roumeliotis 2017 (no registered id found in docs/papers/index.yaml at this check) | "To our knowledge, all direct methods, including state-of-the-art [6,8], are based on" finding quartic roots (§1) | none (no page or id) | n/a | The strongest empirical baseline (OpenCV). Cannot propose an edge without a page; name in prose only |
| Gao et al. 2003, complete solution classification (no registered id) | "methods can be found in the work by Gao et al. [2], Kneip et al. [8], and by Ke et al. [6]." (§1.1) | none (no page or id) | n/a | Related-work pointer only |
| Grafarend, Lohse, Schaffarin 1989 technical report (no registered id) | "In this paper we present a novel P3P solver that, while it shares the projective" invariant beginnings with Grafarend et al. (§1.1), "follows a different solution path" | none (no page or id) | n/a | The paper also says Finsterwalder and Grafarend et al. "have observed that pairs of P3P" solutions can be associated with the roots of a cubic (§1.1). Note the text cites this as "[9]" but the reference list has Grafarend as [3] and Muller as [9] (paper's own numbering slip). |
| epnp | none stated | none (data-flow) | n/a | The paper never mentions EPnP or RANSAC explicitly; no relation to propose |

# Connections

- Builds on: none registered. The paper says it shares the projective-invariant starting point with Grafarend et al. 1989, and notes that Finsterwalder and Grafarend et al. associated pairs of P3P solutions with the roots of a cubic (§1.1); neither has an id at this check. [kneip2011-p3p] is a compared-against baseline (Table 1), not a building block.
- Enables: [] (the paper states no downstream method).
- Refutes / supersedes: none stated. The paper claims better accuracy and speed than Ke et al. and Kneip et al. on its benchmark (§4); it does not claim to supersede them.

Atlas context (note's inference, from reading `content/concepts/pose-estimation.md` and `content/algorithms/epnp.md`): the Atlas currently names P3P as the minimal calibrated absolute-pose solver in `pose-estimation` and positions `epnp` as the overdetermined ($n\ge4$) solver; this paper is the P3P hypothesis-generator side of that pairing. No Atlas page for P3P exists. No Atlas page cites this paper.

# Atlas update plan

Page-criterion assessment: a standalone page for Lambda Twist alone is possible (algorithm page: one clear technical contribution, a cubic-based triangulating P3P), but the sibling wave-8 notes cover `kneip2011-p3p` (another P3P solver), so a P3P family treatment fits better as one coherent unit; the orchestrator should decide between (a) one P3P algorithm page per solver or (b) a survey concept page, which per `CLAUDE.md` requires at least 3 surveyed methods with notes (only two have notes in this wave: Kneip and Lambda Twist; Ke and Gao have none). Under (b) the criterion is not met now.

## NEW: lambda-twist-p3p
Type: algorithm
Category: geometry (pose estimation)
Primary source: this paper (persson2018-lambda-twist)
- Goal: minimal calibrated absolute pose from three 3D-to-bearing correspondences; up to four real, geometrically feasible poses; Eq. (1) and §2.1 requirements.
- Algorithm: $a_{ij}$, $b_{ij}$ definitions (Eq. 3 with the $\lambda_i\lambda_j$ factor restored, flag the printed typo), $\mathbf{D}_1,\mathbf{D}_2$ (Eqs. 5–7), cubic (Eqs. 8–10), eigen-decomposition with known zero eigenvalue (Eqs. 11–12, Alg. 2), the linear relation (Eq. 13), quadratic in $\tau$ (rederive Eq. 15 rather than copying; see Numerical sensitivity), pose recovery (Eqs. 17–22), Gauss–Newton refinement (§3.8).
- Implementation: Algorithm 1 pseudo-code; Newton–Raphson on the cubic with the paper's unspecified heuristic initialisation; 2 Gauss–Newton refinement steps.
- Remarks: Table 1 and Table 2 numbers as stated; synthetic benchmark conditions (§4.1) and the limitation that there is no noise experiment; failures only in near-degenerate geometry (§4.4). Keep the page about the algorithm (no personal benchmarks, per memory feedback).
- References: this paper; Kneip 2011 (kneip2011-p3p) as the comparison method.
- Relations (proposals only, not confirmed): `compared_with` -> the Kneip P3P page if it is created, confidence medium (peer practitioner choice; to be hosted per the older-paper-hosts tiebreaker: Kneip 2011 hosts the `## When to choose` section). Both notes then exist. No `generalized_by` (Rule A not met). Prerequisites candidates (existing slugs): `pinhole-camera-model`, `pose-estimation`, `svd-null-space`? (not used by this paper; omit unless the page needs it).

## UPDATE: pose-estimation
Section: minimal vs overdetermined solvers / Where P3P appears
- The concept page states "The minimal calibrated absolute-pose solver is P3P"; once a Lambda Twist page exists, add a link to it. Facts supportable from this paper: P3P has up to four solutions (§1.1 attributing to Grunert 1841), non-collinearity is necessary (§2.1).

## UPDATE: epnp
Section: Remarks (optional)
- The paper does not mention EPnP; no update is supported by this paper. Do not add a relation between the two (no stated link; data-flow only).

# Provenance

All locators are to the CVF open-access PDF (printed page numbers = PDF page numbers; 15 PDF pages). Cache read: `docs/papers/.cache/persson2018-lambda-twist.txt` for prose and quotes; equations, algorithms and tables read on rendered PDF pages 4–10, 12, 14.

- Problem and Eq. (1): §2, p. 3; requirements: §2.1, p. 4.
- Eqs. (2)–(3): §3.1, p. 4; Eq. (4) and $\mathbf{M}_{ij}$: §3.2, pp. 4–5; Eqs. (5)–(7): §3.3, p. 5; Eqs. (8)–(10): §3.4, p. 6; Eqs. (11)–(12): §3.5, pp. 6–7; Eqs. (13)–(15): §3.6, p. 7; Eq. (16) and feasibility: §3.6, p. 8; Eqs. (17)–(22): §3.7, p. 8; Algorithm 1: p. 9; §3.8: p. 9; Algorithm 2: p. 10; Eq. (23): Appendix A.1, p. 14; quaternion chain: Appendix A.2, p. 14. Total: 23 numbered equations, plus Algorithms 1–2 and the unnumbered A.2 derivation.
- Constants and numbers: $10^7$ samples, 104 B/sample (§4.1); depth range $[0.1,10]$, $\sigma=1$, image range $[-1,1]$ (§4.1); $10^{-6}$ thresholds and 40 ns post-processing, 1.7 unique solutions per sample (§4, p. 10); i7-6700 3.40 GHz, gcc 4.4, Ubuntu 14.04 (§4, p. 10); 0.3% and 36% duplicates/incorrect (§4.4, p. 12); 1000 repeats (§4.3); Table 1 (4 methods × 4 numbers) and Table 2 (2 methods × 3 numbers), p. 12; 2 refinement iterations (§3.8, p. 9). About 40 distinct numeric constants in total (counting table cells).
- Figures: Fig. 1 P3P setup (p. 3); Fig. 2 error-likelihood and timing distributions (p. 13), read qualitatively only (axis ticks not transcribed).
- Quotes verified against single lines of the `.txt`; the key ones: "To our knowledge, all direct methods, including state-of-the-art [6,8], are based on" (§1, line 57); "we note that for every single sample our error is lower than the errors of both Ke and" (§4.2, line 536); "We make two additional observations: First, any sample which results in a failure" (§4.4, line 627); "We have presented a novel P3P method with substantially better numerical performance" (§5, line 647).
- Cache problems: pdftotext dropped superscripts ("107 samples" for $10^7$) and garbled math in Eqs. (10)–(16) and Alg. 2 indices; no missing pages (all 15 present); non-ASCII characters in the reference list are damaged by extraction.
