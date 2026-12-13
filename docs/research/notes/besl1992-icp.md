---
paper_id: besl1992-icp
title: "A method for registration of 3-D shapes"
authors: ["P. J. Besl", "N. D. McKay"]
year: 1992
url: https://graphics.stanford.edu/courses/cs164-09-spring/Handouts/paper_icp.pdf
created: 2026-12-13
relevant_atlas_pages: [pose-estimation, epnp, ransac, fischler-bolles-ransac, bundle-adjustment, svd-null-space]
---

# Setting

IEEE TPAMI 14(2), pp. 239-256, February 1992 (18-page scan, no text layer; equations and tables below were read on the page images, the OCR text was used only as a locator). Problem: given a "data" shape P and a "model" shape X, possibly in different geometric representations, estimate the rotation and translation that registers P to X by minimising a mean-square distance (Sec. I). Full six degrees of freedom. The model X may be any of seven representations: point set, line-segment set (polyline), implicit curve, parametric curve, triangle set, implicit surface, parametric surface; "Other representations are handled by providing a procedure for evaluating the closest point on the given shape to a given digitized point" (Sec. I). The data shape is reduced to a point set (vertices and endpoints of a line/triangle approximation if it is not one already) (Sec. IV).

Preconditions stated by the paper: no feature extraction, no curve or surface derivatives, no preprocessing "except for the removal of statistical outliers" (Sec. I); unequal point uncertainties and outlier removal are explicitly not treated (Sec. I). Main application: registering digitised data from unfixtured rigid objects to an ideal geometric model prior to shape inspection (abstract, Sec. I). Output: unit quaternion plus translation (7-vector state) and the final mean-square error.

# Core idea

ICP alternates two steps whose individual effect is to reduce the mean-square distance: (a) for every data point find the closest point on the model (operator C, eq. 29), (b) compute the least-squares rigid motion for those fixed correspondences in closed form (quaternion method of Horn, operator Q, eqs. 21-27, 30), and apply it to the original data points P0. Because (b) can only lower the error for fixed correspondences and (a) can only lower the distance of each point, the mean-square error is non-increasing and bounded below, giving the convergence theorem (Sec. IV-B, eqs. 31-35). Closest-point routines per representation are in Sec. III (eqs. 1-20). Convergence is slow near the minimum, so Sec. IV-C adds a line-search extrapolation along the direction of the last registration-vector differences (eqs. 36-41). Convergence is only to a local minimum; global matching is obtained by running ICP from a set of initial rotations (Sec. V).

## Closest-point computations (Sec. III, eqs. 1-20)

Notation: d(p, .) is the minimum Euclidean distance; the closest point satisfies d(p, y) = d(p, shape).
- Point set A = {a_i}, N_a points: d(p,A) = min_i d(p,a_i) (eq. 1).
- Line segment l with end points r1, r2: d(p,l) = min over u in [0,1], v in [0,1] of ||u r1 + v r2 - p|| (eq. 2; the min is printed over u + v = 1, and the text adds u in [0,1], v in [0,1]). the paper calls the required computations straightforward (closed form). Segment set L: min over segments (eq. 3).
- Triangle t with vertices r1, r2, r3: d(p,t) = min over u,v,w in [0,1] of ||u r1 + v r2 + w r3 - p|| (eq. 4; the min is printed over u + v + w = 1, with u, v, w in [0,1] in the text); triangle set T: min over triangles (eq. 5). Closed form.
- Parametric entity (curve u in R^1, surface u = (u,v) in R^2): d(p,E) = min over r(u) in E of d(p, r(u)) (eq. 6); set of entities: min over entities (eq. 7). Not closed form. Start from a simplex approximation (polyline L(C, delta) or triangle set T(S, delta) deviating by at most a prespecified delta, vertices tagged with their parameter values) to get an initial u_a; then Newton minimisation of f(u) = ||r(u) - p||^2 (eq. 8) with gradient components f_u = 2 r_u^t (r - p), f_v likewise (eqs. 10-11), Hessian entries f_uu = 2 r_uu^t (r - p) + 2 r_u^t r_u, f_vv, f_uv analogously (eqs. 12-14; Hessian matrix eq. 9), update u_{k+1} = u_k - [grad grad^t f(u_k)]^{-1} grad f(u_k) (eq. 15), u_0 = u_a. The curve case needs only f_u and f_uu. Paper: with a reasonably small delta, Newton's method for computing "the closest point generally converges in one to five iterations" and, in the paper's words, typically in three.
- Implicit entity g(r) = 0: d(p,I) = min over g(r)=0 of ||r - p|| (eq. 16); set of entities (eq. 17). Constrained problem: minimise f(r) = ||r - p||^2 subject to g(r) = 0 (eq. 18), via the augmented Lagrange multiplier system grad f(r) + lambda^t grad g(r) = 0, g(r) = 0 (eq. 19); three equations and unknowns for planar curves, four for surfaces and five for implicitly defined space curves (Sec. III-B); continuation methods can handle algebraic entities without a good starting point. Taubin's approximate-distance update r_{k+1} = r_k - grad g(r_k) g(r_k) / ||grad g(r_k)||^2 (eq. 20) is quoted as a reviewed alternative; the paper says "this result cannot be used if precise distance results are" required. The implemented system handles implicit surfaces only via special cases (e.g. spheres) or a parametric form; "point of view, no industrial CAD systems store free-form" curves or surfaces in implicit form.

## Quaternion least-squares registration (Sec. III-C, eqs. 21-27)

- Unit rotation quaternion q_R = [q0 q1 q2 q3]^t, q0 >= 0, q0^2+q1^2+q2^2+q3^2 = 1; translation q_T = [q4 q5 q6]^t; state q = [q_R | q_T]^t.
- Rotation matrix (eq. 21, printed at the foot of p. 243), rows: [q0^2+q1^2-q2^2-q3^2, 2(q1q2 - q0q3), 2(q1q3 + q0q2)]; [2(q1q2 + q0q3), q0^2+q2^2-q1^2-q3^2, 2(q2q3 - q0q1)]; [2(q1q3 - q0q2), 2(q2q3 + q0q1), q0^2+q3^2-q1^2-q2^2].
- Objective for corresponding sets (N_x = N_p, p_i corresponds to x_i): f(q) = (1/N_p) sum_i ||x_i - R(q_R) p_i - q_T||^2 (eq. 22).
- Centres of mass mu_p = (1/N_p) sum p_i, mu_x = (1/N_x) sum x_i (eq. 23).
- Cross-covariance Sigma_px = (1/N_p) sum [(p_i - mu_p)(x_i - mu_x)^t] = (1/N_p) sum [p_i x_i^t] - mu_p mu_x^t (eq. 24).
- A_ij = (Sigma_px - Sigma_px^T)_ij; Delta = [A23 A31 A12]^T; 4x4 symmetric matrix Q(Sigma_px) = [[tr(Sigma_px), Delta^T], [Delta, Sigma_px + Sigma_px^T - tr(Sigma_px) I_3]] (eq. 25).
- q_R is the unit eigenvector of the maximum eigenvalue of Q(Sigma_px) (Sec. III-C text after eq. 25); translation q_T = mu_x - R(q_R) mu_p (eq. 26). Cost O(N_p); written (q, d_ms) = Q(P, X) with d_ms the mean-square matching error (eq. 27).
- Positioning (Sec. III-C): quaternion method preferred over SVD in 2-D and 3-D because reflections are not desired; the SVD method on the cross-covariance matrix generalises to n dimensions and would be the choice for n > 3. The paper attributes the basic solution to Horn [31], says Faugeras [18] is equivalent, and says (single-line fragment) "of Faugeras [18] is equivalent. Our summary stresses the role" of the SVD cross-covariance matrix.

## ICP iteration (Sec. IV, eqs. 28-30 and Sec. IV-A)

- Point-to-model distance d(p, X) = min over x in X of ||x - p|| (eq. 28); closest-point operator Y = C(P, X) (eq. 29); (q, d) = Q(P, Y) (eq. 30), P <- q(P). Closest-point cost O(N_x) worst case, expected log N_x; for all of P, worst case O(N_p N_x).
- Algorithm: P0 = P, q0 = [1,0,0,0,0,0,0]^t, k = 0; registration vectors are defined relative to P0 so the final one is the complete transformation. Repeat: (a) Y_k = C(P_k, X) [O(N_p N_x) worst case, O(N_p log N_x) average]; (b) (q_k, d_k) = Q(P0, Y_k) [O(N_p)]; (c) P_{k+1} = q_k(P0) [O(N_p)]; (d) stop when d_k - d_{k+1} < tau, tau > 0. A dimensionless threshold: replace tau with tau sqrt(tr(Sigma_x)) (Sec. IV-A).

## Convergence theorem (Sec. IV-B, eqs. 31-35)

Statement (Theorem): the ICP algorithm always converges monotonically to a local minimum of the mean-square distance objective. Proof outline: e_k = (1/N_p) sum ||y_ik - p_ik||^2 (eq. 31) for correspondences Y_k from P_k = q_k(P0); d_k = (1/N_p) sum ||y_ik - R(q_kR) p_i0 - q_kT||^2 (eq. 32); d_k <= e_k (else identity would beat the least-squares motion); after applying q_k with correspondences kept the error is still d_k (eq. 33); the new closest points satisfy ||y_{i,k+1} - p_{i,k+1}|| <= ||y_ik - p_{i,k+1}|| (eq. 34); hence 0 <= d_{k+1} <= e_{k+1} <= d_k <= e_k for all k (eq. 35). "is nonincreasing and bounded below, the algorithm as stated" above must converge monotonically to a minimum value
The step e_{k+1} <= d_k (eq. 34) relies on C returning the exact closest point (d_{k+1} <= e_{k+1} is the least-squares step); it follows from the proof (the paper does not discuss it) that approximate closest points are not covered.
What it guarantees: a non-increasing, bounded error sequence. What it does not: that the limit is the global minimum - Sec. V states ICP "it may or may not converge on" the desired global minimum. Written argument establishes convergence of the error sequence; it contains no separate argument that the limit is a stationary point of the registration state (note's inference). The text says least squares registration and closest-point selection "generically" reduce the error.
Empirical: "Experimentally, we find fast convergence during the first" few iterations, slowing near the local minimum; 30-50 iterations give d_k of about 0.1% of model shape size (OCR of the final percentage is noisy; read as 0.1% on the PDF page, p. 244).

## Accelerated ICP (Sec. IV-C, eqs. 36-41, Fig. 1)

- Difference vector Delta q_k = q_k - q_{k-1} (eq. 36), a direction in the 7-D registration state space; angle theta_k = arccos( Delta q_k^t Delta q_{k-1} / (||Delta q_k|| ||Delta q_{k-1}||) ) (eq. 37). Angular tolerance delta-theta sufficiently small (e.g., 10 degrees).
- Test: theta_k < delta-theta and theta_{k-1} < delta-theta (eq. 38) means good direction alignment for q_k, q_{k-1}, q_{k-2}.
- With mean-square errors d_k, d_{k-1}, d_{k-2} and arc-length arguments v_k = 0, v_{k-1} = -||Delta q_k||, v_{k-2} = -||Delta q_{k-1}|| + v_{k-1} (eq. 39), fit a line d_1(v) = c_1 v + b_1 and a parabola d_2(v) = a_2 v^2 + b_2 v + c_2 (eq. 40); candidate steps are the line zero v_1 = -b_1/c_1 > 0 (printed "-b1/a1" in eq. 41 although eq. 40 names the slope c_1 - typo in the paper, confirmed on the 600-dpi page image; the line's zero crossing is -b_1/c_1 by eq. 40) and the parabola extremum v_2 = -b_2/(2 a_2) (eq. 41).
- Update logic with a maximum allowed value v_max:
  1. if 0 < v_2 < v_1 < v_max, or 0 < v_2 < v_max < v_1: parabola update q'_k = q_k + v_2 Delta q_k / ||Delta q_k||, and P_{k+1} = q'_k(P0);
  2. if 0 < v_1 < v_2 < v_max, or 0 < v_1 < v_max < v_2, or (v_2 < 0 and 0 < v_1 < v_max): line update q'_k = q_k + v_1 Delta q_k / ||Delta q_k||;
  3. if both v_1 > v_max and v_2 > v_max: q'_k = q_k + v_max Delta q_k / ||Delta q_k||.
- v_max = 25 ||Delta q_k|| set adaptively (found experimentally); "A nominal run of more than 50 basic ICP iterations for a" given value of tau is typically accelerated to 15 or 20 iterations. An update that worsens the error can be ignored to be rigorous; the authors say that overshoot was not necessary to handle in their experience. Fig. 2 (basic) and Fig. 3 (accelerated) plot cos(delta-theta), max error, RMS error, translations, quaternion components and cumulative arc length over 50 iterations of the same free-form surface test; acceleration steps occur at V-shaped dips of cos(delta-theta). (Figures read as qualitative curves; no numeric values.)
- Sec. IV-D: any method not using explicit gradients (Powell, Nelder-Mead, simulated annealing) needs "hundreds to tens of thousands" of closest-point evaluations (from the authors' simulation tests); gradient methods need at least 7 closest-point evaluations per numerical gradient and a numerical-Hessian Newton step at least 13 per iteration. Accelerated parabolic step: "three basic ICP steps, we can get nearly quadratic convergence" for less than steepest-descent cost. Also: angles must be wrapped across 360 degrees and non-unit quaternions renormalised in generic optimisers.

## Initial states and global matching (Sec. V)

- Convergence is to the local minimum of the starting basin; state space Omega (6-D with q0 = sqrt(1 - (q1^2+q2^2+q3^2))) is a subset of [-1,1]^3 x R^3 inside the unit 3-sphere constraint (hyper-cylinder). For a non-pathological shape there is a finite set Psi(X,P) = {psi_n}, n = 1..N_m, of local minima (eq. 42) partitioning Omega into equivalence classes (eq. 43: union of classes = Omega, disjoint); finding the global minimum needs at least one initial state in the correct class. A guarantee needs an exhaustive sampling; a 20^6 hypervoxel grid requires an 8-Mbyte (64 Mb) array for a single object.
- Moments mu_p, mu_x, Sigma_p, Sigma_x. If sqrt(tr Sigma_p) is within the occlusion factor, alpha_1 sqrt(tr Sigma_x) <= sqrt(tr Sigma_p) <= sqrt(tr Sigma_x) (eq. 44) with alpha_1 = 1/sqrt(2) ~ 0.71, multiple initial translations are generally unnecessary. alpha_1 = what the paper calls the allowable occlusion percentage for global matching.
- Initial translation: either none (rotations about mu_p) or move centres of mass together; "coincide, and then apply ICP. We have found no differences" with e.g. 24 rotations; pre-translation saves 2 to 4 iterations of about 20.
- Principal-moment shortcut: with p_x >= p_y >= p_z and r_x >= r_y >= r_z the square roots of eigenvalues of Sigma_p, Sigma_x, if p_y <= alpha_2 p_x, p_z <= alpha_2 p_y (eq. 45) and r_y <= alpha_2 r_x, r_z <= alpha_2 r_y (eq. 46), alpha_2 = 1/sqrt(2) ~ 0.71, then the identity and the 180-degree rotations about the eigenvector axes (four rotations) suffice for a wide class of models. If two eigenvalues are nearly equal, only rotations about the unambiguous axis need be expanded; if all three are similar, uniformly sample the northern hemisphere of the unit 4-sphere.
- Rotation sets: 12 tetrahedral, 24 octahedral/hexahedral, 60 icosahedral/dodecahedral group states (Appendix A of [32] lists them); nested loops over q0 in {1,0}, q1..q3 in {+1,0,-1} give 40 states (first nonzero component positive); q0 in {1,0.5,0}, q1..q3 in {+1,0.5,0,-0.5,-1} gives 312; or refine the icosahedral 60 by a 1-to-4 triangle split. Rule of thumb: the more complicated the object, the more initial states.
- Counter-example (Sec. V-B): for any fixed initial rotation set a shape can be built (sphere of radius R, thin spikes of length S per initial rotation and axis, extra spikes of length S + epsilon) that ICP with that set cannot register; "sea urchins" and "planets" (near-equal covariance eigenvalues, fine-scale features).
- Local matching (Sec. V-C): not useful if the data set includes significant points not on the model; works when all of P matches a subset of X, at the price of more initial translations. Cost O(N_t N_q N_x N_p) for N_t translations and N_q rotations vs O(N_q N_x N_p) for global matching; eta = m(X)/m(P) >= 1 (eq. 47), N_t ~ c(X) eta.

# Claimed contributions

The paper has no enumerated contribution list; the following are the abstract's and Conclusions' own statements.

- C1: a a general-purpose, representation-independent method (abstract wording) for accurate, efficient registration of 3-D shapes including free-form curves and surfaces, full six DOF, requiring only a closest-point procedure (abstract).
- C2: the ICP the abstract says ICP always converges monotonically to the nearest local minimum of a mean-square distance metric (abstract; Theorem Sec. IV-B).
- C3: global minimisation by testing a set of initial rotations/translations (abstract; Sec. V).
- C4: an accelerated ICP with a line-search extrapolation (Sec. IV-C); Conclusions: "* The accelerated ICP algorithm can achieve Newton-type".
- C5: solutions for point-set matching without correspondence and free-form curve matching, generalising to n dimensions with SVD (Sec. I; Conclusions).
- C6: the explicit statement that the cross-covariance matrix links the SVD and quaternion solutions: "of Faugeras [18] is equivalent. Our summary stresses the role" (Sec. III-C).

# Assumptions

1. Hard: no gross statistical outliers in the data ("susceptible to gross statistical outliers", Conclusions); outlier removal is a preprocessing step (Sec. I).
2. Hard: for global matching every data point should correspond to a point on the model (Sec. V-C: definitely not useful (paper) otherwise); for local matching all of P matches a subset of X.
3. Hard: the data shape is a point set (or decomposed into one), and the model offers a closest-point routine.
4. Soft: equal measurement uncertainty across points (Sec. I; weighted least squares is not easily supported by the quaternion/SVD solution, Conclusions).
5. Hard for closest-point accuracy: simplex approximation must start Newton close to the true closest point (Sec. III-A).
6. Hard: starting pose must lie in the correct basin of attraction, or a sufficiently dense set of initial rotations/translations must be run (Sec. V).
7. Rigid motion, proper rotations only (reflections excluded by the quaternion method, Sec. III-C).

# Failure regime

- Local minima: ICP "it may or may not converge on" the desired global minimum (Sec. V).
- Constructed failures: "sea urchin"/"planetoid" shapes for any fixed set of initial rotations (Sec. V-B); in the limit of very complicated sea urchins, a perfect sphere with a single 1 um bump, or very localised matching (1% of object shape or less), ICP "degenerates to brute-force 3-D template matching" (Conclusions).
- Partial overlap with extraneous points, mixed segments: the registrations will be wrong and the mean-square distance large (paper) (Conclusions).
- Cost of local matching grows for small allowable occlusion, e.g. 10% or less (Conclusions).
- Deformable models with high-order deformations are not straightforward (Conclusions).
- Empirical examples: Bezier mask model with no surface where measured points existed gave 3.4 mm rms instead of the 1.2 mm expected; ignoring points whose point-to-surface vector was not within a few degrees of the surface normal removed the misregistration (Sec. VI-C-2). Noisy 138-point subset of the featureless Bezier patch gave a much less precise identity than the global case (Sec. VI-C-1).

# Numerical sensitivity

- Quaternion method: no reflection ambiguity; the 4x4 matrix Q has the maximum-eigenvalue eigenvector as solution (Sec. III-C). No conditioning analysis in the paper.
- Newton closest-point: depends on a good start from the simplex approximation (Sec. III-A).
- Generic optimisers on the 7-vector state need quaternion renormalisation inside the objective, which harms them (Sec. IV-D); ICP avoids this because Q returns a unit quaternion.
- Noise robustness demonstrated up to standard deviations of 10% of object size (Conclusions; curve noise sigma = 0.1 on a 2.3 x 2 x 1 curve, Sec. VI-B). Machine note: timings are on a 1.6 Mflops machine (Sec. VI intro).

# Applicability

- Use when: a decent approximate pose is known or a modest set of initial rotations is affordable; the data is clean (inspection against a CAD model); partial overlap on the data side only is tolerable up to a stated occlusion factor.
- Don't use when: many data points have no model counterpart; heavy outliers; feature extraction would work ("not advocate our proposed method if feature extraction", Conclusions); unequal point uncertainties are essential.
- Compared against (by the paper): generic optimisers (Powell, Nelder-Mead, steepest descent, Newton) in Sec. IV-D; brute-force correspondence enumeration (Sec. VI-A-1); Szeliski [54], Horn and Harris [33], Taubin [55], Li [38], Haralick et al. [28], Schwartz and Sharir [50], Kamgar-Parsi et al. [36], Faugeras [18], Horn [31] in the Literature Review.

# Stated relations

None of the counterpart works below is a registered paper id or Atlas page (checked on disk), so all rows are "no edge" proposals; wording is the paper's.

| target (paper-id or slug) | paper's claim (quote + section) | proposed type | confidence | notes |
|---|---|---|---|---|
| Szeliski [54] (no id) | "The steepest-descent approach is a slower" "alternative to reaching the local minima than our proposed" (Lit. review, two lines) | none (no page) | - | Promotional; paper also calls his results "unconvincing for applications". |
| Horn [31] / Faugeras [18] (no id) | "Horn [31] derived an alternative formulation of Faugeras" "method [18] of least squares quaternion matching that uses" (Lit. review) | none (no page) | - | ICP uses Horn's maximum-eigenvalue form (Sec. III-C). |
| Haralick et al. [28] (no id) | "could theoretically be substituted for" "our quaternion-based algorithm as long as the determinant of" (Lit. review) | none (no page) | - | Robust SVD alternative. |
| epnp / pose-estimation | no statement | none (Rule B) | - | Different problem (3-D to 3-D registration vs 2-D to 3-D camera pose); no edge. |

# Connections

- Builds on: Horn [31] (quaternion absolute orientation), Faugeras [18], Newton's method / line search [45] (all without paper ids).
- Enables: sibling wave-6 sources registering 3-D shapes (rusu2009-fpfh, drost2010-ppf) are positioned relative to ICP by their own papers; this paper does not mention them (it predates them). Not asserted here.
- Refutes / supersedes: none.

# Experiments (Sec. VI) - numbers copied from the PDF

Machine: single-processor 1.6 Mflops (100 x 100 double Linpack); programs in C.
1. Point set (Table I): Set 1 has 8 points, Set 2 has 11 (set 1 a subset of set 2, rigidly moved). Table I (x1,y1,z1 | x2,y2,z2): 43.89,-5.88,106.99 | 72.78,7.12,146.10; 42.02,20.52,112.52 | 70.19,24.80,148.67; 42.01,25.39,113.25 | 76.21,18.28,147.20; 44.95,4.69,112.60 | 72.71,17.69,148.09; 44.12,17.96,115.15 | 70.67,4.62,145.95; 48.26,-1.37,113.59 | 64.38,-5.40,143.59; 46.28,7.03,114.58 | 72.47,-1.16,143.85; 47.00,18.52,117.65 | 69.82,19.81,148.32; extra Set 2 points 77.00,25.00,150.00; 80.00,-10.0,140.00; 83.00,30.00,145.00. Result after six iterations (< 1 s), one initial rotation and one translation: translation (-48.078, 6.65685, 119.479), rotation axis (0.0321865, 0.998188, -0.0508331), angle 55.7188 degrees, RMS error 0.437608 mm. Brute force: N_x!/(N_x - N_p)! = 6 652 800 quaternion registrations for N_p = 8, N_x = 11; 24 initial translations x 60 rotations x 10 iterations = 14 400 operations; ratio 462:1; 1440 initial states. (14 400 x 462 = 6.65e6 matches; note's arithmetic check.)
2. African mask scale argument: N_p = 2500 and N_x = 4200 with 60 initial rotations in less than 8 min; brute force more than 1700^2500 (> 10^7500) operations (OCR-noisy exponents; read on the page image); at 10^12 op/s and 10^18 s, well over 10^250 universe lifetimes (Sec. VI-A-1, which names it the mask example of the surface section; its counts and timing differ from Sec. VI-C-2: 2546 points, 8442 triangles / 4221 quadrilaterals, 24 initial states, about 10 min).
3. Curve: B-spline space curve (2.3 x 2 x 1 units), polyline of 64 points, Gaussian noise sigma = 0.1 per coordinate (+/-3 sigma = 0.6), more than half cut off; 12 initial rotations x 6 initial translations = 72 initial states. Residual (recovered x initial) translation (0.023540, 0.006925, -0.015471); rotation matrix rows (0.999925, -0.012227, -0.001007), (0.012262, 0.998647, 0.050550), (0.000387, -0.050557, 0.998721).
4. Bezier patch (3 x 3 x 1 box, 450 triangles): 250 random points, noise sigma = 0.1 in each direction, 24 initial rotations, about 3 min. Residual translation (-0.057329, 0.013923, 0.018430); rotation rows (0.999357, 0.034041, 0.011264), (-0.033883, 0.999328, -0.013935), (-0.011731, 0.013545, 0.999840). Subset of 138 points, 24 rotations x 6 translations, about 6 min: translation (-0.166476, 0.159480, 0.128289); rotation rows (0.990806, 0.113548, 0.073548), (-0.113595, 0.993521, -0.003545), (-0.073474, -0.004842, 0.997285).
5. NRCC African mask (Hyscan laser triangulation, Hymarc): 64 x 68 grid image, 8442 triangles (4221 quadrilaterals) as model; thinned data set of 2546 points; 90-mm object; all trial positionings converged in about 10 min with 0.59 mm RMS error (six iterations on each of 24 initial states, then full iteration on the best). Parametric model of 97 cubic Bezier patches: expected about 1.2 mm rms but got 3.4 mm until points off the normal were ignored. About 30% of points deleted (1781 points, Fig. 17): locked in, slightly improved rms, less time.
6. Terrain near Tucson: model 6700 x 6840 x 1400 units, 45 900 triangles; data from 56 planar cuts, about 60% of surface area, 13 655 points; 24 initial rotations and one translation; about 1 hr. Residual translation (-11.330336, 1.404177, 0.934043); rotation rows (0.999994, 0.003308, -0.000231), (-0.003309, 0.999994, -0.000505), (0.000230, 0.000505, 1.000000).

Complexity statements (Conclusions, Sec. IV, V-C, VIII): one iteration O(N_p N_x) worst case; closest point expected log N_x with k-d trees (Future directions: the authors say they have not discussed k-d trees for the expected O(log N_x) closest-point cost); local matching worst case O(N_t N_q N_p N_x); global matching O(N_q N_x N_p); quaternion step O(N_p). Future directions: for a 1% noise level and 40% maximum allowable occlusion very low failure probabilities should be achievable (their wording, Future directions).

# Atlas update plan

Role: new page candidate (no ICP page on disk; checked `content/{algorithms,concepts,models}`; ICP is not in `sources` of any existing page).

## NEW: icp-registration
Type: algorithm
Category: geometry / 3-D registration (use the schema's closest existing category; check `docs/README.md`)
Primary source: this paper (besl1992-icp)
- Goal: register a data shape to a model shape without known correspondences, full 6-DOF, any representation with a closest-point operator.
- Algorithm: four-step loop (closest points, quaternion least squares via eqs. 21-27, apply, stop on d_k - d_{k+1} < tau); closest-point table per representation; convergence theorem with its exact scope (monotone error, local minimum only); accelerated step (eqs. 36-41) with the angle test and both update formulas.
- Implementation: initial-state sets (4 / 12 / 24 / 60 / 312 rotations), occlusion factor 0.71 test, SVD replacement for reflections-allowed or n > 3.
- Remarks: failure regime above (outliers, local minima, sea urchins, localised matching); the paper's cost model; do not copy its 1992 wall-clock numbers as performance claims. Rule: do not claim relations to later methods the paper does not make.
- References: besl1992-icp only (plus Horn via its own entry if registered).
- Relations: none confirmed (all rows above are "no edge"). No prerequisite on disk is required by the paper (its rotation step is the max-eigenvalue eigenvector of Q(Sigma_px), not a null space; `svd-null-space` and `pose-estimation` are context only); `ransac` and `fischler-bolles-ransac` only as context for outlier robustness (not stated by this paper).

## UPDATE: pose-estimation
Section: Where it appears
- After the ICP page exists, one bullet noting that 3-D to 3-D registration (this paper) is a distinct sub-problem from PnP; the paper itself uses "pose estimation" in its index terms and lists it with registration and motion estimation ("tration (pose estimation, alignment, motion estimation) of 3-D", Sec. II).

# Provenance

All locators refer to the journal pagination: Sec. I-II pp. 239-241; Sec. III pp. 241-243 (eqs. 1-8 p. 241; eqs. 9-15 p. 242; eqs. 16-20 p. 242; eqs. 21-27 p. 243, eq. 21 printed at the foot of p. 243); Sec. IV p. 243-246 (eqs. 28-30 p. 243; Algorithm and Theorem, eqs. 31-35 p. 244; eqs. 36-38 p. 244, eqs. 39-41 and Fig. 1 p. 245; Figs. 2-3 pp. 245-246); Sec. V pp. 246-248 (eqs. 42-43 p. 246; eqs. 44-46 p. 247; eq. 47 p. 248); Sec. VI pp. 248-253 (Table I p. 249; matrices pp. 250-253); Conclusions p. 253-254; Future directions pp. 254-255. Numbers and equations were read on the PDF page images (OCR garbles eqs. 21, 24, 25, 37-41, 44-46 and several numerals, e.g. the y2 value "7.12" and the iteration-count percentage). Verbatim OCR-line quotes: "which requires only a procedure to find the closest point on a" (abstract); "verges monotonically to a local minimum with respect to the" (Theorem, split "con-" / "verges"); "above must converge monotonically to a minimum value." (proof); "(SVD) method in two and three dimensions since reflections" (Sec. III-C); "relationship not discussed in other work." (Sec. III-C); "Experimentally, we find fast convergence during the first" (Sec. IV-B); "A nominal run of more than 50 basic ICP iterations for a" (Sec. IV-C); "it may or may not converge on" (Sec. V); "It is susceptible to gross statistical outliers unless a" (Conclusions); "In the limit of very complicated sea urchins or perfectly" (Conclusions); "The ICP algorithm is still useful for local matching problems" (Sec. V-C); "The steepest-descent approach is a slower" (Sec. II); "method [18] of least squares quaternion matching that uses" (Sec. II).
