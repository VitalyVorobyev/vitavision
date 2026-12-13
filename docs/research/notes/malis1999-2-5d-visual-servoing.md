---
paper_id: malis1999-2-5d-visual-servoing
title: "2 1/2 D visual servoing"
authors: [E. Malis, F. Chaumette, S. Boudet]
year: 1999
url: https://inria.hal.science/inria-00352542/document
created: 2026-12-13
relevant_atlas_pages: [homography, pose-estimation, epipolar-geometry, pinhole-camera-model]
---

# Setting

Eye-in-hand positioning: after the image at the desired camera pose has been learned, the camera and/or target is moved and the camera must return to the desired pose, six degrees of freedom (Abstract; §I). The paper classifies vision-based control into position-based ("3D visual servoing") and image-based ("2D visual servoing") and proposes a hybrid, "2 1/2 D visual servoing", whose input is "expressed in part in the 3D Cartesian space and in part in the 2D image space" (§I).

Inputs: current and desired images of a target; matched image points (a reference plane `π` defined by three target points, plus further points; §IV-A); camera intrinsics `A` (assumed known for the nominal law, possibly wrong, `Â`, for the robustness analysis; §IV-A, §V). No 3D model of the target (Abstract; §I). Output: camera velocity screw `v = [v^T ω^T]^T` (§III, eq. 22/23). The only unmeasurable quantity in the control law is the distance `d*` from the reference plane to the desired camera pose; an approximate `d̂*` is chosen off-line (§IV-B).

Test setting: a Mitsubishi PA10 (7 d.o.f.) and an AFMA Cartesian 6-d.o.f. robot with the camera on the end-effector; 12 white marks on three planes; loop at video rate, 25 Hz (§VI, Table I text).

# Core idea

Estimate from the two images the homography of a reference plane, `G` with `p_i = G p_i*` (§IV-A), form the Euclidean homography `H = A^{-1} G A` (eq. 5), and decompose it as `H = R + t_{d*} n*^T` (eq. 6) with `t_{d*} = t/d*`. From `H` take the rotation `R` (axis `u`, angle `θ`) and the scalars `r = d/d*` (eq. 7), `ρ1 = Z/d*` (eq. 8), `ρ2 = Z/Z*` (eq. 9). The task function stacks the "extended image coordinates" of a reference point `m_e = [x y log Z]^T` (eq. 14) against the desired value, and `uθ` (eq. 19): `e = [(m_e − m_e*)^T  θu^T]^T`. Its Jacobian `L` (eq. 21) is upper triangular, so the rotation loop is decoupled from the translation loop; with `ė = −λ e` the control law is `v = −λ L̂^{-1} e` (eq. 22, 23). The last component of `m_e − m_e*` is `log(ρ2)` (§IV-B, after eq. 19). Because `L` is triangular, a closed-form analysis of stability under intrinsic-calibration error is possible (§V, Theorems 1, 2, Corollary 1).

Equations (numbering as printed in the journal article; read on the page images):

- (1) `ṡ = L(s,Z) v`; (2) `e = C(s − s*)`, with the condition `C L(s,Z) > 0` for global stability and the "optimal choice" `C = L(s,Z)^+` (§III).
- (3) `A = [[f k_u, f k_u cot φ, u0],[0, f k_v / sin φ, v0],[0,0,1]] = [[α_u, α_uv, u0],[0, α_v, v0],[0,0,1]]`; (4) `p = A m`; (5) `H = A^{-1} G A`.
- (6) `H = R + t_{d*} n*^T`, `t_{d*} = t/d*`, `R = H_∞`, `n*` unit normal of `π` in `F*` (§IV-A).
- (7) `r = d/d* = 1 + n^T t_{d*} = det(H)`, with `n = R n*` "the vector normal to π, expressed in F". (8) `ρ1 = Z/d* = r/(n^T m)`. (9) `ρ2 = Z/Z* = r (n*^T m*)/(n^T m) = ρ1 n*^T m*`.
- (10) `d(uθ)/dt = [0  L_ω] v`. (11) `L_ω(u,θ) = I_3 − (θ/2)[u]_× + (1 − sinc(θ)/sinc²(θ/2)) [u]_×²`, `sinc(θ) = sin θ/θ`. (12) `det(L_ω) = 1/sinc²(θ/2)`, "singular only for θ = 2kπ, ∀k ∈ Z*"; `L_ω ≈ I_3` for small `θ`.
- (13) `ẋ = [−I_3  [x]_×] v`. (14) `m_e = [x y z]^T = [X/Z  Y/Z  log Z]^T`. (15) `ṁ_e = (1/Z)[[1,0,−X/Z],[0,1,−Y/Z],[0,0,1]] ẋ = −(1/d*) L_v ẋ`. (16) `L_v = (1/ρ1) [[−1,0,x],[0,−1,y],[0,0,−1]]`. (17) `ṁ_e = [(1/d*) L_v  L_(v,ω)] v`. (18) `L_(v,ω) = [[xy, −(1+x²), y],[1+y², −xy, −x],[−y, x, 0]]`.
- (19) `e = [(m_e − m_e*)^T  θ u^T]^T`; (20) `ė = L v`; (21) `L = [[(1/d*) L_v, L_(v,ω)],[0, L_ω]]`, singular only if the optical centre lies on `π` (then `d = r = ρ1 = 0`); other degenerate cases listed: `Z = 0, 1/Z = 0, 1/d = 0` or `θ = ±2π` (§IV-B).
- (22) `v = −λ L̂^{-1} e`; (23) `v = −λ [[d̂* L_v^{-1}, −d̂* L_v^{-1} L_(v,ω)],[0, I_3]] [m_e − m_e*; uθ]`, using `L_ω^{-1} uθ = uθ` (24) (the paper sets `L_ω^{-1} = I_3` because of this identity).
- Calibration error (§V): (25) `p̂ = Â m = δA p`, `δA = Â^{-1} A`; (26) `Ĥ = Â^{-1} G Â = δA H δA^{-1}`; (27) `Ĥ = Ĥ_∞ + t̂_{d*} n̂*^T` with `Ĥ_∞ = δA R δA^{-1}`, `t̂_{d*} = ‖n*^T δA^{-1}‖ δA t_{d*}`, `n̂*^T = n*^T δA^{-1}/‖n*^T δA^{-1}‖`; (28) `θ̂ = θ`, `û = δA u / ‖δA u‖`; (29) `r̂ = det(Ĥ) = det(H) = r`, `ρ̂2 = ρ2` ("computed without error"); (30) `ρ̂1 = r/(n̂^T p̂) = ‖δA^{-T} n*‖ ρ1`, with `n̂ = R̂^{-T} n̂* = δA^{-T} n / ‖δA^{-T} n*‖`.
- (31) `ê = diag(E_v, E_ω) e`, `E_v = [[δA_11, 0],[0, 1]]`, `E_ω = μ δA = μ [[δA_11, δp0],[0, 1]]`, `μ = 1/‖δA u‖`; (32) `ė = f(e) = −λ Q(e) e = −λ L L̂^{-1} E e`. (33) `det Q = ν³ μ³ α_u² α_v² / (α̂_u² α̂_v² sinc²(θ/2))`, `ν = Ẑ/Z = (d̂*/d*) ‖δA^{-T} n*‖`.
- Proposition 1: the only equilibrium of `f` is `e° = 0`. Theorem 1 (local asymptotic stability, iff) (34): `α̂_u/α_u > 0`, `α̂_v/α_v > 0`, `d̂*/d* > 0`; also necessary and sufficient for global asymptotic stability of the orientation subsystem. Theorem 2 (global, sufficient): conditions (35)–(38), with `σ`, `σ1`, `σ2`, `g²(γ̄)` (39), `γ̄ = tan ψ` the tangent of the vision angle `ψ`. Corollary 1: conditions (40)–(42) with constants `σ'`, `k1..k4` (printed after (42)); (43)–(45) reduce (40) to a bound on `δφ = φ̂ − φ` with `φ̂ = π/2`; as printed, (45) reads `tan²(δφ) < 4 (α̂_u/α̂_v)(α_v/α_u)`; the article then gives an arctan bound on `|δφ|` (not transcribed here; see p. 244); (46)–(47) bound `‖δp0‖`; (48)–(49) are the quadratic `c2 ν² + c1 ν + c0 < 0` and its root interval; (50)–(51) the perfect-calibration case `1 + 2(1 − sqrt(g²(γ̄)+1))/g²(γ̄) < d̂*/d* < 1 + 2(1 + sqrt(g²(γ̄)+1))/g²(γ̄)`.
- Adaptive gain (§VII): (52) `ė = −λ D e` with positive diagonal `D` (53) `D = diag(1, f_u(u), f_u(u) f_v(v), I_3 f_u(u) f_v(v) f_w(w))`, bell curve (54) `f(x) = exp(−(x − x_m)^{2n} / ((x − x_1)^m (x_2 − x)^m))` for `x_1 < x < x_2`, else 0, `x_m = (x_1+x_2)/2`; (55) constraints `u ∈ [u_min,u_max]`, `v ∈ [v_min,v_max]`, `w ∈ [w_min,w_max]`, `uθ ∈ SO_3`.

Consistency check of (6)–(9) (note's observation): the journal article prints (7) as `r = 1 + n^T t_{d*}` with `n = R n*`. This is consistent with the article's own (6): by the matrix determinant lemma `det(R + t_{d*} n*^T) = 1 + n*^T R^T t_{d*} = 1 + (R n*)^T t_{d*} = 1 + n^T t_{d*}`, so `r = det(H)` holds. Likewise (8) follows from `n^T X = d` on the plane (`Z n^T m = d`) and (9) from `Z* = d*/(n*^T m*)`. The article itself never prints the plane equation `n*^T X* = d*`; it is not stated in the paper (note's inference that it underlies (7)–(9)).

# Claimed contributions

The paper has no enumerated contribution list; these are the claims in the Abstract and §I, kept as stated (promotional framing is preserved, not calibrated):

- C1: a new scheme "which avoids the respective drawbacks of classical position-based and image-based visual servoing" (Abstract).
- C2: "our scheme does not need any geometric 3D model of the object" (Abstract); "the partial camera displacement estimation does not need any 3D model of the target" (§I).
- C3: "our approach ensures the convergence of the control law in the whole task space" (Abstract); in §I this is qualified: "for any initial camera position if the camera intrinsic parameters are known".
- C4: a triangular interaction matrix with "very satisfactory decoupling properties" and "no singularity in the whole task space" (§I); but §IV-B states singular when the optical centre lies on `π`, and the "workspace free of singularity is thus composed of the area in front of π".
- C5: analytic stability results under intrinsic-calibration error: necessary and sufficient conditions for local asymptotic stability and sufficient conditions for global asymptotic stability (Abstract; Theorems 1–2). The proofs of Theorems 1–2 and Corollary 1 are given in [15] (Malis's thesis), not in this article (§V). §V: "To our knowledge, theorems 1 and 2 are the first analytical results of the stability of any visual servoing scheme able to control the 6 camera d.o.f. in presence of camera calibration errors."
- C6: an adaptive-gain law that keeps the reference point in the image (§VII; "we have proved in [15]", i.e. the proof is not in this paper) and experiments on an eye-in-hand system (Abstract, §VI–VII).

# Assumptions

1. Hard: at least 4 coplanar points to estimate `G` for a planar target; for a non-planar target, "at least 8 points are available (3 to define π and 5 not belonging to π)" (§IV-A; §VIII).
2. Hard: point correspondence between current and desired images is given; "point matching ... is an important computer vision problem. This problem is not considered here" (§VI).
3. Soft: intrinsics `A` known or approximately known (analysis of error in §V; stability conditions (34)–(42)).
4. Hard for the stated law (22): the target is motionless; for a moving target the paper only points to [3], [1], [17] (§IV-B).
5. Soft: an approximate `d̂*` (distance of the reference plane at the desired pose) chosen off-line; the paper says it has "a small influence on the stability" but affects time-to-convergence of the translational velocity and tracking error from rotational motion (§IV-B).
6. Intrinsics do not change after the desired image is acquired (§V).
7. The reference point lies on `π` for (8)–(9) as printed; for other target points `ρ1`, `ρ2` have "a different form (see [15])" (§IV-B) — not given in this paper.
8. Eye-in-hand; the stability theorems cover camera-intrinsic error only. Hand-eye error is handled experimentally here; its sufficient conditions "can be found in [15]" (§V, end).

# Failure regime

- Singularities of `L` (eq. 21): optical centre on `π` (`d = r = ρ1 = 0`), `Z = 0`, `1/Z = 0`, `1/d = 0`, `θ = ±2π` (§IV-B). `L_ω` singular for `θ = 2kπ`, `k ∈ Z*` (eq. 12).
- Field of view: guaranteed only for the reference point under perfect modelling; "this property does not ensure that all the target points remain visible" (§IV-B). Decrease of `‖e‖` "does not necessarily imply the decrease of ‖m_e − m_e*‖", so even the reference point may leave (§V after Theorem 2).
- Experimental failures of the method: "It occurs when some parts of the target occlude one or more image points ... or when some points leave the image plane" (§VI-C).
- Noise: "our method is more sensitive to image noise than 2D visual servoing, since this scheme directly uses visual features as input of the control law, without any supplementary estimation step" (§VIII).
- Competitors' failures in the same experiment (Fig. 10 initial/desired views, Fig. 11): 3D servoing: the target leaves the field of view, "absolutely no control in the image" (§VI-A); 2D servoing: one point leaves the image because of coupling and a large displacement (§VI-B). The control loop was stopped as soon as one of the 12 points left the image (§VI-A).
- Slow convergence with constant gain: about 100 s (§VI-C); with adaptive `λ` about 30 s, "divided by a factor of three" (§VI-C item 3).

# Numerical sensitivity

- Quantities `θ`, `r`, `ρ2` are unaffected by intrinsic error (eq. 28, 29); `u` is mapped by `δA` (eq. 28); `ρ1` is scaled by `‖δA^{-T} n*‖` (eq. 30).
- The estimated task function `ê` is linear in the true `e` (eq. 31), so `ê = 0 ⇔ e = 0` (§V).
- Stability margin on `d̂*/d*` with perfect intrinsics: from (51), for a 20° vision angle (`γ̄ = 0.364`) `0.24 < d̂*/d* < 4.22`; with `d* = 50 cm` this means `d̂*` between 12 and 211 cm (Example 1; Fig. 7).
- Principal-point and pixel-length sensitivity, with the angle-error bounds from (45) and Fig. 5: `|δφ| < 63°` when the ratios are well estimated; worst case considered (`α̂_u/α̂_v = 1/5`, real `α_u/α_v = 5`) `|δφ| < 22°`; for `α_u/α_v = 3/4` with `α̂_u/α̂_v = 4/3`, `|δφ| < 56°` (§V) (Note's observation: the article's own eq. 45 gives 69.4°, per the verification of this note; the 56° is reported as printed.) `‖δp0‖ < 0.44` in the worst case `α_u/α̂_u = 0.5`, `α_v/α̂_v = 2` with `γ̄ = 0.364` and `δφ = 20°` (Fig. 6), described as a 3D-vector cone angle `ψ0 < 24°` (§V).
- Example 2 (50 % error on each pixel length `α_u/α̂_u = α_v/α̂_v = 1.5`, `δφ = 5°`, `‖δp0‖ = 0.0875` "a cone with a 5° angle"): `0.45 < ν < 1.7`, and with `ν ≈ d̂*/d*` `d̂*` between 23 and 85 cm for `d* = 50 cm` (Fig. 8). Example 3 (`‖δp0‖ = 0.0875`, `δφ = 5°`, `α_u/α_v = 3/4`, `α̂_u/α̂_v = 4/3`): `0.53 < ν < 1.51`, `d̂*` between 26 and 76 cm (Fig. 9). Note's observation: Example 3 describes `‖δp0‖ = 0.0875` as "a cone with a 10° angle" (the degree/angle glyphs are garbled in print), whereas Example 2 calls the same value a 5° cone; `tan 5° = 0.0875`, so the "10°" looks like a misprint in the article.
- `ν ≈ d̂*/d*` holds "if n* ≈ [0 0 1]^T ... ∀δA" (§V).
- The article's conditions are sufficient only; "the convergence can be realized even for larger errors" (§V).

# Applicability

- Use when (as stated by the paper): eye-in-hand positioning to a learned view without a 3D model, with coarse camera and hand-eye calibration (Abstract, §VI), where a large initial displacement would make 3D or 2D servoing lose the target.
- Don't use when: the reference plane passes through the optical centre; four-or-more coplanar points (or eight general points) unavailable; heavy image noise (§VIII); no point correspondences (§VI).
- Compared against (in the experiment, §VI-A/B): 3D (position-based) and 2D (image-based, classical) visual servoing. Paper's summary: "when 2D or 3D visual servoing succeeds, convergence is also reached with our scheme, but with a more satisfactory behavior. Furthermore, the convergence domain of the 2 1/2 D visual servoing is indeed more large than for the two other schemes." (§VI-C). The comparison is one pair of views (Fig. 10) with `d̂* = 50 cm`, `d* = 60 cm`; "numerous experiments" are referred to [15] without numbers.

Experimental numbers (§VI): Table I (rotation `uθ` in degrees, then `t/‖t‖`):

| calibration | `uθ` (deg) | `t/‖t‖` |
|---|---|---|
| exact | 28.1, −33.8, 96.1 | −0.11, 0.99, 0.10 |
| coarse | 33.0, −32.8, 96.3 | −0.20, 0.97, 0.13 |
| bad | 26.9, −26.6, 99.0 | −0.25, 0.96, 0.04 |

Stated errors: with coarse calibration "maximal rotational error is around 5°, as well as the angle error on the direction of translation"; with bad calibration "approximatively reach 7 and 9°" (§VI-C). Coarse calibration: manufacturer pixel and focal lengths, image centre as principal point, hand-eye transform accurate to "within 1 cm for translation and 5° for rotation"; bad calibration: "20%" error on intrinsics, 5 cm on each translation axis, 5° on each rotation axis (§VI). Adaptive-gain experiment (§VII): planar target, hand-eye error of 20 cm per axis and 20° per axis, `d̂* = 50 cm`, `d* = 60 cm`; Fig. 17 runs about 6000 iterations; gains `f_u, f_v` start at 1 and the paper reports `f_v` decreasing during the first 50 iterations, and `f_v` decreasing again to about 0.6 later.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| espiau1992-visual-servoing (ref [7]) | "an image-based control system, the input is computed in the 2D image space (for this reason, this approach can be called 2D visual servoing) [7]" (§I); `ṡ = L(s,Z) v` "by [7]" (§III) | none (the page `image-based-visual-servoing` now exists; paper-level prerequisite) | high | The paper uses the image-Jacobian formalism of [7] as its 2D baseline and its control-law form (22) "given by [7]". |
| chaumette1998-potential-problems (ref [5]) | "Once again, several examples leading to failure are given in [5]." (§III) | none (no Atlas page) | high | Source cited for failure of 2D/3D schemes, not a method. |
| hutchinson1996-tutorial (ref [13]) | classification "into two groups [19], [12], [13]: position-based and image-based" (§I) | none (no Atlas page) | high | Citation for the taxonomy only. |
| hartley1997-eight-point (ref [11]) | "Other classical, but less robust, linearized methods for computing the camera displacement through the recovery of the epipolar geometry can be found in [11] and [4]." (§IV-A; the printed line break splits this sentence, the second half "less robust, linearized methods for computing the camera" is on one OCR line) | none (Rule B / alternative estimator, not a peer method of the paper) | medium | Reference mapping [11] = Hartley eight-point inferred from the reference-list order (note's inference). [4] is Boufama and Mohr, not registered. |
| Basri, Rivlin, Shimshoni "Visual homing: surfing on the epipoles" (ref [2], not registered) | "The work described in [2], closely related to ours, will be discussed afterward." (§IV-A); Remark: "In [2], such a scheme is used where the direction of translation is obtained from the essential matrix, instead of the homography matrix." (§IV, Remark) | none (not registered; no target) | high | The Remark continues that such a control "does not ensure that the considered object will always remain in the camera field of view". |
| position-based (3D) and image-based (2D) schemes | "which avoids the respective drawbacks of classical position-based and image-based visual servoing" (Abstract) | none (category-level, no Atlas page for either side) | high | Paper positions itself between the two; no `relations[]` edge possible without target pages. |
| homography / pose-estimation (Atlas) | uses `H = R + t_{d*} n*^T` (eq. 6, cites [9], Faugeras-Lustman) and notes "Numerous methods exist to recover the pose of an object (see [6] for example)" (§I) | none (data-flow / use of a technique) | high | The paper uses homography decomposition as a building block; per `feeds_into` chronology/lineage rules this is not claimed as lineage by the paper. |

# Connections

- Builds on: [espiau1992-visual-servoing, hutchinson1996-tutorial, chaumette1998-potential-problems, hartley1997-eight-point]; unregistered in the cache: Faugeras and Lustman 1988 (homography decomposition, [9]), Basri et al. 1998 ([2]), Malis's thesis and IJCV paper on camera displacement from a homography ([15], [16]).
- Enables: papers in this wave that cite it, if any, are not stated by this paper; none claimed here.
- Refutes / supersedes: none; the paper positions itself against classical 2D and 3D schemes on convergence and stability analysis, not as a supersession of a named method.

# Atlas update plan

Existing pages that connect (slugs checked on disk): `content/concepts/homography.md` (the Euclidean homography `H = A^{-1} G A`, the `R + t n^T/d` decomposition and the invariants `det(H)`, `ρ1`, `ρ2`), `content/concepts/pose-estimation.md` (the paper's "3D visual servoing" is position-based pose estimation; the 2 1/2 D scheme needs only partial pose), `content/concepts/epipolar-geometry.md` (alternative displacement estimator, essential matrix, §IV Remark), `content/concepts/pinhole-camera-model.md` (intrinsics `A`, eq. 3).

## NEW: image-based-visual-servoing (suggestion; not for this note alone)
Type: algorithm. This paper is a secondary source for the 2D/3D taxonomy (§II, §III). The primary source for image-based servoing should be espiau1992-visual-servoing; this paper supplies the contrast and the failure examples but adds no new algorithm there. Left to the orchestrator.

## NEW: 2-5d-visual-servoing
Type: algorithm
Category: robot control / visual servoing
Primary source: this paper
- Goal: positioning an eye-in-hand camera at a learned view without a 3D model.
- Algorithm: homography of a reference plane (eq. 5–6), `R`, `r`, `ρ1`, `ρ2` (eq. 7–9), task function (14, 19), interaction matrix (21), control law (22–23). Mention that the law needs `d̂*` and `L_ω^{-1} uθ = uθ` (24).
- Remarks: singularities (eq. 12, §IV-B), stability theorems (§V) as sufficient bounds only; limitations from §VIII (eight points for non-planar targets, noise sensitivity).
- References: this paper, Espiau 1992 (the 2D formalism it builds on, §III), Hutchinson 1996, Chaumette 1998, Hartley 1997 (epipolar alternative).
- Page criterion: algorithm page is justified on its own (a named, distinct method with closed-form control law); the verification ledger and the sibling notes should be consulted before drafting. Relations: none proposed from this paper's own statements (see Stated relations); any `generalized_by` / `compared_with` between this and 2D or 3D servoing pages is not supported by a stated relation to an existing page (Rule A requires a same-problem supersession, which the paper does not claim).

## UPDATE: homography
Section: Where it appears
- Add: the Euclidean homography `A^{-1} G A` of a reference plane is used in servoing to recover `R`, the ratio `d/d* = det(H)`, and depth ratios `Z/d*`, `Z/Z*` (§IV-A, eq. 5–9) without a 3D model.

# Provenance

All locators are journal page numbers of IEEE Trans. Robotics and Automation 15(2):238–250. Verification of this mapping: the cache is the HAL author copy (inria-00352542); PDF page 1 is the HAL cover sheet and PDF pages 2–14 are the 13 pages of the article, 238–250 inclusive. This copy prints no page numbers (the citation line gives "pp.238-250"), so PDF page `k` corresponds to journal page `236 + k` by counting (note's inference); because of that, sections and equation numbers are the primary locators below and page numbers are secondary.

- p. 238 (PDF 2): Abstract, §I (position-based vs image-based, introduction of "2 1/2 D", extended image coordinates).
- p. 239 (PDF 3): organisation of the paper, §II (3D servoing, Fig. 1), §III (eq. 1, 2, Fig. 2).
- p. 240 (PDF 4): §IV-A, Fig. 3, eq. 3–9.
- p. 241 (PDF 5): §IV-B, eq. 10–24.
- p. 242 (PDF 6): Fig. 4, Remark, §V, eq. 25–29.
- p. 243 (PDF 7): eq. 30–42, Proposition 1, Theorems 1–2, Corollary 1.
- p. 244 (PDF 8): Fig. 5–6, eq. 43–50, constants `σ'`, `k1..k4`, Example 1 start.
- p. 245 (PDF 9): Fig. 7–9, eq. 51, Examples 1–3 results, start of §VI.
- p. 246 (PDF 10): Fig. 10, Table I, §VI-A, §VI-B, §VI-C start.
- p. 247 (PDF 11): §VI-C experiments 1–3, Fig. 12–13 (plots, not transcribed), start of §VII.
- p. 248 (PDF 12): Fig. 14–15, §VII, eq. 52–55.
- p. 249 (PDF 13): Fig. 16–17, adaptive-gain experiment, §VIII conclusion.
- p. 250 (PDF 14): references [3]–[20] ([1]–[2] on p. 249), author biographies. The reference numbering used above ([2], [5], [7], [11], [13], [15], [16]) was read from the OCR reference list in order (the reference list OCR is partly garbled in labels); mapping of [11] to Hartley and of [15]/[16] to Malis's thesis and IJCV paper is the note's reading of that order, consistent with the in-text uses at [19],[12],[13] and [20].

Method notes: equations and Table I were read on the page images (the cache `.txt` is OCR with unreliable math); prose quotes were checked as single-line matches in `docs/papers/.cache/malis1999-2-5d-visual-servoing.txt`. The correct-looking `0.24 < d̂*/d* < 4.22` and 12 to 211 cm were cross-checked with `50 × 0.24 = 12` and `50 × 4.22 = 211`; Example 2's 23 to 85 cm with `50 × 0.45 ≈ 23`, `50 × 1.7 = 85`; Example 3's 26 to 76 cm with `50 × 0.53 ≈ 26`, `50 × 1.51 ≈ 76`.
