---
paper_id: steger1996-curvilinear-report
title: "An unbiased detector of curvilinear structures"
authors: ["C. Steger"]
year: 1996
url: https://iuks.in.tum.de/_media/members/steger/publications/1996/fgbv-96-03-steger.pdf
created: 2026-12-26
relevant_atlas_pages: []
---

Source: Technical Report FGBV-96-03 (July 1996), Informatik IX, TU München. This is the report, not the journal article `steger1998-curvilinear`; statements here are traced to the report only. Page numbers below are the printed ones (PDF page = printed page + 2).

# Setting

Extraction of curvilinear structures ("lines") from a gray-value image: sub-pixel line points, their normal direction, linking into lines and junctions, sub-pixel width, and removal of the position and width bias caused by different contrast on the two sides of a line (abstract, p.1; §1, p.3).

- Input: a gray-value image; a smoothing scale σ chosen from the expected line width; salience thresholds. For the discrete masks, gray values in [0, 255] are the stated design range for the mask truncation error (§2.3, p.8).
- Output per line point: sub-pixel position (p_x, p_y), unit normal (n_x, n_y), strength (second directional derivative along the normal); per line: ordered points with consistently oriented normals, junctions, left and right widths (§3.1, §4).
- Applications named: roads, rivers and similar features in aerial and satellite imagery, blood vessels and bones in medical images, optical character recognition (§1 p.1; §6 p.26).
- The report does not treat laser stripes, triangulation, camera geometry, light-plane calibration, speckle, occlusion or scanning.

# Core idea

Model the line profile across the line, analyse what Gaussian smoothing and differentiation do to it, and detect the line where the first directional derivative along the Hessian's principal direction vanishes while the second directional derivative is large in magnitude. The sub-pixel position comes from the second-order Taylor polynomial at each pixel. Edges on both sides are located as gradient-magnitude maxima along the normal; their distance and gradient ratio are then mapped back through the model to the true half-width w and asymmetry a, which gives the position bias.

## Line profile models (1D, §2.1-2.2)

w is the half-width (the line has width 2w), h the height.

Bar profile, eq. (1):

$$f_b(x)=\begin{cases}h, & |x|\le w\\ 0, & |x|>w\end{cases}$$

Parabolic profile, eq. (2):

$$f_p(x)=\begin{cases}h\,(1-(x/w)^2), & |x|\le w\\ 0, & |x|>w\end{cases}$$

Asymmetric bar profile, eq. (14), with a ∈ [0, 1] (height scaled to 1; h cancels in all calculations):

$$f_a(x)=\begin{cases}0, & x<-w\\ 1, & |x|\le w\\ a, & x>w\end{cases}$$

The source states that sampling effects mean real lines often do not look like a flat bar (Fig. 1, an aerial-image profile with a parabolic approximation). The algorithm is developed for the parabolic profile, then analysed on bar profiles; the asymmetric bar is adopted as the basic line model (p.3, p.7).

## Detection in 1D (§2.2)

Noise-free parabolic line: find z'(x) = 0; salient lines have |z''(x)| large there (z'' ≪ 0 bright on dark, z'' ≫ 0 dark on bright). For f_p, f_p'' = −2h/w² for all |x| ≤ w (p.4).

With noise, derivatives are estimated by convolution with Gaussian derivative kernels, eqs. (3)-(5):

$$g_\sigma(x)=\frac{1}{\sqrt{2\pi}\,\sigma}e^{-x^2/2\sigma^2},\quad g'_\sigma(x)=\frac{-x}{\sqrt{2\pi}\,\sigma^3}e^{-x^2/2\sigma^2},\quad g''_\sigma(x)=\frac{x^2-\sigma^2}{\sqrt{2\pi}\,\sigma^5}e^{-x^2/2\sigma^2}$$

with φ_σ(x) = ∫_{−∞}^{x} e^{−t²/2σ²} dt as printed, eq. (9). (Derived here, not in source: eqs. (6)-(8) agree with numerical convolution, and eq. (10) is the integral of g_σ over the bar, when φ_σ includes the factor 1/(√(2π)σ), i.e. φ_σ is the integral of g_σ; the printed eq. (9) omits it.)

Parabolic-line responses, eqs. (6)-(8). Write Δ[F] = F(x+w) − F(x−w).

$$r_p=\tfrac{h}{w^2}\Big((w^2-x^2-\sigma^2)\Delta[\phi_\sigma]-2\sigma^2x\,\Delta[g_\sigma]-\sigma^4\Delta[g'_\sigma]\Big)$$

$$r'_p=\tfrac{h}{w^2}\Big(-2x\,\Delta[\phi_\sigma]+(w^2-x^2-3\sigma^2)\Delta[g_\sigma]-2\sigma^2x\,\Delta[g'_\sigma]-\sigma^4\Delta[g''_\sigma]\Big)$$

$$r''_p=\tfrac{h}{w^2}\Big(-2\Delta[\phi_\sigma]-4x\,\Delta[g_\sigma]+(w^2-x^2-5\sigma^2)\Delta[g'_\sigma]-2\sigma^2x\,\Delta[g''_\sigma]-\sigma^4\Delta[g'''_\sigma]\Big)$$

For the parabolic line, r_p' = 0 ⇔ x = 0 and r_p'' is most negative at x = 0 for all σ, so the position is exact at every scale. The response flattens as σ grows, so salience thresholds must be lowered for larger σ (p.5; read from Fig. 2 for w = h = 1).

Bar-line responses, eqs. (10)-(12):

$$r_b=h\,\Delta[\phi_\sigma],\quad r'_b=h\,\Delta[g_\sigma],\quad r''_b=h\,\Delta[g'_\sigma]$$

r_b' vanishes only at x = 0 for all σ > 0. r_b'' does not peak at x = 0 for small σ: for σ ≤ 0.2w it is near zero there and has two distinct minima inside [−w, w] (p.6).

## Scale condition

For r_b'' to have a clearly defined minimum at x = 0, eq. (13):

$$\sigma \ge \frac{w}{\sqrt{3}}$$

and the response at the line centre is maximal in magnitude over scale at σ = w/√3 (p.6). The derivation is not printed ("after some lengthy calculations").

Edges in scale space: the edge positions (from (11), (12)) need numerical root finding. They can never move closer than σ to the line centre, so narrow lines appear significantly too wide; the map is invertible (p.6, Fig. 4).

## Asymmetric profile and position bias

Responses, eqs. (15)-(17):

$$r_a=\phi_\sigma(x+w)+(a-1)\phi_\sigma(x-w),\quad r'_a=g_\sigma(x+w)+(a-1)g_\sigma(x-w),\quad r''_a=g'_\sigma(x+w)+(a-1)g'_\sigma(x-w)$$

Position found by the detector (zero of r_a'), eq. (18); the true centre is x = 0, so this is the bias:

$$l=-\frac{\sigma^2}{2w}\ln(1-a)$$

The estimate stays inside the true line boundaries as long as, eq. (19):

$$a\le 1-e^{-2w^2/\sigma^2}$$

As a grows, line and edge positions are pushed toward the weak side, the side with the smaller edge gradient (p.7, Fig. 5, w = σ = 1). (Derived here, not in source: eq. (18) gives l = 0 for a = 0, grows with σ² and 1/w, and diverges as a → 1.)

## Discrete 1D (§2.3)

Integrated Gaussian masks (image regarded as piecewise constant on pixels), eqs. (20)-(22):

$$g_{n,\sigma}=\phi_\sigma(n+\tfrac12)-\phi_\sigma(n-\tfrac12),\quad g'_{n,\sigma}=g_\sigma(n+\tfrac12)-g_\sigma(n-\tfrac12),\quad g''_{n,\sigma}=g'_\sigma(n+\tfrac12)-g'_\sigma(n-\tfrac12)$$

Mask approximation error is set to 10⁻⁴. Reasons given: the scale-space analysis carries over directly, masks are normalized automatically, and there is a direct criterion for mask length. A discrete analogue of the Gaussian or recursive filters are also usable, with a slightly modified analysis at small σ.

Sub-pixel position: with r, r', r'' the mask responses at pixel n, eqs. (23)-(24):

$$p(x)=r+r'x+\tfrac12 r''x^2,\qquad x=-\frac{r'}{r''}$$

Acceptance: x ∈ [−1/2, 1/2] and r'' larger than a user threshold (in magnitude, per §2.2 and §3.3). r itself is not needed.

## Detection in 2D (§2.4)

A line is a curve s(t) with the 1D profile across it, normal n(t). No assumption is made on derivatives along the line (a curved line has a non-zero second derivative along it). Kernels, eqs. (25)-(29):

$$g_{x}=g_\sigma(y)g'_\sigma(x),\ g_{y}=g'_\sigma(y)g_\sigma(x),\ g_{xx}=g_\sigma(y)g''_\sigma(x),\ g_{xy}=g'_\sigma(y)g'_\sigma(x),\ g_{yy}=g''_\sigma(y)g_\sigma(x)$$

(all at scale σ). The normal (n_x, n_y), ‖·‖₂ = 1, is the eigenvector of the Hessian, eq. (30),

$$H=\begin{pmatrix}r_{xx}&r_{xy}\\r_{xy}&r_{yy}\end{pmatrix}$$

for the eigenvalue of maximum absolute value, computed stably with one Jacobi rotation. Sub-pixel point, eqs. (31)-(32):

$$(p_x,p_y)=(t\,n_x,\;t\,n_y),\qquad t=-\frac{r_xn_x+r_yn_y}{r_{xx}n_x^2+2r_{xy}n_xn_y+r_{yy}n_y^2}$$

Acceptance: (p_x, p_y) ∈ [−1/2, 1/2] × [−1/2, 1/2]; the maximum eigenvalue selects salient lines. The source states that the sub-pixel locations give a single response per line, so no thinning is needed, even though the accepted pixels may look multiple in an 8-neighbourhood (§2.5, p.10).

## Linking and thresholds (§3)

- Start at the pixel with maximum second derivative. Examine three neighbours compatible with the line direction; take the one minimizing d + cβ, with d = ‖p₂ − p₁‖₂ the sub-pixel distance, β = |α₂ − α₁| ∈ [0, π/2] the angle difference, c = 1 (p.11).
- Stop when no line point is left in the neighbourhood or the best candidate already belongs to another line; then mark a junction and split that line.
- Hysteresis: new lines start above a user upper threshold on the second directional derivative; points are added while above a lower threshold.
- Normals are oriented to point to the right of the traversal direction, propagated by minimal angle change (p.11-12).
- Threshold selection (§3.3, p.12-13): choose σ by eq. (13), then insert σ, w, h into eq. (12) to get the upper threshold. Example: w = 3.5 gives σ ≥ 2.0207; σ = 2.2 used; h ≥ 70 gives a second derivative ≈ −5.17893; upper threshold 5, lower 0.8 (Fig. 8, aerial image, 1 m ground resolution).
- Other example settings: σ = 1.1 (Fig. 6, 2 m ground resolution); upper threshold zero in Fig. 7.

## Width extraction (§4)

- For each line point, find the closest gradient-magnitude maxima to the left and right, searching only along n(t) (modified Bresenham traversal). Ideal search length √3σ; the implementation uses 2.5σ (p.13-14).
- Gradient image, eqs. (33)-(34): e = sqrt(f_x² + f_y²), f = g_σ * z.
- Exact Taylor coefficients of e, eqs. (35)-(39), use third derivatives of f:

$$e_x=\frac{f_xf_{xx}+f_yf_{xy}}{e},\quad e_y=\frac{f_xf_{xy}+f_yf_{yy}}{e}$$

$$e_{xx}=\frac{f_xf_{xxx}+f_yf_{xxy}+f_{xx}^2+f_{xy}^2-e_x^2}{e},\quad e_{xy}=\frac{f_xf_{xxy}+f_yf_{xyy}+f_{xx}f_{xy}+f_{xy}f_{yy}-e_xe_y}{e},\quad e_{yy}=\frac{f_xf_{xyy}+f_yf_{yyy}+f_{xy}^2+f_{yy}^2-e_y^2}{e}$$

- These are not used: about twice the load, noise-sensitive third derivatives, undefined at e = 0 (avoidable by multiplying by e). Running the Gaussian line detector on the gradient image is also rejected, because extra smoothing would destroy the correlation between line and edge positions. Instead a facet-model line detector with 3 × 3 masks is applied to the gradient image; its Taylor coefficients can differ significantly from the exact ones, but edge positions on salient lines change only slightly (p.15, Fig. 10).
- Missing edge points (weak broad gradient, junctions with width beyond 2.5σ): linear interpolation along the line, eq. (40), w_k = ((b − a)/b) w_i + (a/b) w_j, where a is the arc length from i to k and b from i to j (here a is a length, not the asymmetry). At a line end the last defined width is copied (p.16).

## Bias removal (§5)

- Edges e_l, e_r are the zeros of r_a'' (numerical). Left and right widths v_l = l − e_l, v_r = e_r − l; total v = v_l + v_r.
- Proposition 1 (p.18): scaling σ and w by c scales l, e_l, e_r by c. So only normalized w_σ = w/σ, v_σ = v/σ need analysis. (Derived here, not in source: the intermediate identity printed in the proof, (a − 1)(e − w)/(e + w) = exp(−2ew/σ²), should carry the factor (1 − a) in place of (a − 1) to follow from r_a'' = 0; the scale-invariance conclusion is unaffected.)
- v_σ ∈ [2, ∞], unbounded as w_σ → 0 or a → 1.
- Observables: v_σ, and the gradient ratio of weak to strong side r = |r_a'(e_r)| / |r_a'(e_l)| ∈ [0, 1], independent of h and of common scaling. For large w_σ, r ≈ 1 − a; for small w_σ it drops to near zero for all a (p.18-19, Fig. 13).
- Map f : (w_σ, a) → (v_σ, r). Invertibility is argued graphically from the contour lines (Fig. 14). f⁻¹ is precomputed as a table with v_σ step 0.1 and r step 0.05 and linearly interpolated; per-point root finding is rejected as expensive and needing very good starting values. Useful range v_σ ∈ [0, 6] (p.19-20, Fig. 15). Table values are not printed.
- With w and a known, eq. (18) gives the shift that moves the line back (p.7). §5 does not write out the final corrected-position and corrected-edge formulas.
- v_σ < 2 (facet multiple responses, very close lines): f⁻¹ undefined; width left undefined and filled as in §4.2 (p.20).

# Claimed contributions

No enumerated contribution list; the claims in the abstract and §1 (p.3) and §6 are:

- C1: explicit models for lines and their surroundings, with a scale-space analysis of each (§1).
- C2: line position and width with sub-pixel accuracy, with a single response at arbitrary widths through Gaussian masks (§1).
- C3: the bias from asymmetric lines in line and edge position is predicted analytically and removed (abstract, §1, §5).
- C4: efficiency: only first and second image derivatives for line points; edge search local, "using five very small masks" (§6, p.26).

# Assumptions

1. The cross-section follows the asymmetric bar model: constant intensity inside the line, constant (different) background on each side, background not brighter than the line (a ∈ [0, 1]); dark lines are handled by sign (§2.2, eq. 14). Hard for bias removal.
2. σ ≥ w/√3, so the second derivative peaks at the centre (eq. 13). Hard.
3. Lines are isolated: neighbouring lines or edges do not interact within the smoothing and search range (§5.3 p.23; §6 p.27).
4. Both edges are findable as gradient maxima within 2.5σ along the normal (§4.1). Soft: gaps are interpolated.
5. The Gaussian is applied as smoothing for noisy derivative estimation; no noise model or noise level is specified (§2.2).

# Failure regime

- Widths outside the usable range: detection covers widths "between 0 and 2.5σ" (§6, p.27). (?) The source does not say there whether "width" means half-width w or full width 2w.
- Large σ: neighbouring lines influence each other and the model fails; small narrow lines can be smoothed away if not salient (p.27).
- Nearby edges or lines: edges cannot move outward as far as predicted; widths are corrected to almost zero, because for v_σ near 2 small width errors cause large corrections. In the reported example (Fig. 18) line positions remain close to the true ones (p.23).
- Strong gradients next to a line (vegetation in Fig. 11) make the width too large (p.16).
- Bias removal can worsen one edge while improving the other; line position affected only slightly (Fig. 16, p.21).
- Junctions: widths grow beyond the search range and are interpolated (§4.2).
- Very asymmetric profiles: beyond eq. (19) the uncorrected position falls outside the true line.
- A ridge detector without a surroundings model gives biased results on asymmetric lines (p.27).

# Numerical sensitivity

- Noise: the report contains no noise analysis, noise-propagation formula, synthetic noise experiment or precision figure. Statements on noise are qualitative: Gaussian derivative kernels are used because differentiating noisy data is ill-posed (p.4); third derivatives are very susceptible to noise (p.15); facet-model masks enlarged beyond 5 × 5 to suppress noise tend to give multiple responses (p.2).
- Thresholds are on the second directional derivative, which depends on σ, w and h (eq. 12); they are not contrast thresholds by themselves (§3.3, §6).
- Mask truncation error 10⁻⁴ for gray values in [0, 255] (p.8).
- Hessian eigen-decomposition by one Jacobi rotation (p.9).
- Width correction is ill-conditioned near v_σ = 2 (p.23); f is ill-behaved for small w_σ while f⁻¹ is described as well-behaved (p.19-20).

Experimental conditions for the reported figures: real aerial images (1 m or 2 m ground resolution), one MR head image and one X-ray coronary angiogram. Accuracy is judged visually against higher-resolution versions of the aerial images; there is no ground truth in numbers. Fig. 16 (lines extracted at 1 m, compared on the 0.25 m original): with bias removal edges are for most of the line well within one pixel of the edge at the larger resolution; without it about 2-4 pixels off. Fig. 17: line within one pixel of the road centre markings in the high-resolution image for a very large part of the road. Run time about 1.7 s for the 256 × 256 MR image on an HP 735 (p.26-27).

# Applicability

- Use when: sub-pixel centre lines (and optionally widths) of bright or dark curvilinear structures of a limited width range are needed, including structures with unequal backgrounds on the two sides.
- Don't use when: line widths vary greatly within one image (a single σ cannot cover them without losing narrow weak lines), or neighbouring structures lie within the smoothing range.
- Compared against: local gray-value criteria with perceptual grouping; parallel-edge filters; contour-curvature and principal-curvature ridge definitions; facet-model ridge detectors; Gaussian ridge detectors without a surroundings model; third-order facet line-and-edge extraction (§1).

# Stated relations

Positioning claims only; no comparison is measured numerically. None of the compared line detectors has an Atlas slug or an index id, so they are named in the notes column.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| canny1986-edge | linking thresholds: "This is similar to a hysteresis threshold operation [35]" (§3.1, p.11) | none (different problem: line linking reuses a thresholding technique) | high | Reference [35] is Canny 1986. |
| none | facet-model ridge detection "usually leads to multiple responses to a single line" and "does not scale well" (§1, p.2) | none | high | Refs [20-25]; the report's detector is described as a modification of the differential-geometric approach. |
| none | with Gaussian ridge detectors "the extracted line position becomes progressively inaccurate as σ increases" because surroundings are not modeled (§1, p.2) | none | high | Refs [26, 27, 15]. |
| none | parallel-edge filter approaches are "computationally expensive" since the filters are not separable (§1, p.1) | none | high | Refs [11-13]. |

# Connections

- Builds on: differential-geometric ridge detection with Gaussian derivatives (§1); an earlier conference paper by the author, ECCV 1996 (ref. [34], not in the index); facet-model extraction for the edge step (§4.1).
- Enables: the journal article `steger1998-curvilinear` carries the same title; the relation between the two texts is not stated in this report (it is a fact of the index, not of the source).
- Refutes / supersedes: none stated.

# Atlas update plan

## NEW: laser-triangulation
Type: concept
This report is a supporting source for the stripe-extraction part only; it does not mention laser stripes or triangulation. Applying its detector to a laser stripe is an editorial step that the page must not attribute to the report.

- Definition: no content from this source (nothing on camera or light-plane geometry, calibration or scanning).
- Mathematical Description (sub-pixel stripe centre):
  - Profile models: bar (1), parabolic (2), asymmetric bar (14); half-width w.
  - 1D estimator x = −r′/r″ with Gaussian-derivative responses, accepted if x ∈ [−1/2, 1/2] and |r″| above threshold.
  - 2D: Hessian eigenvector of largest absolute eigenvalue gives the normal; offset t by eq. (32) with the pixel-square acceptance test.
  - Scale condition σ ≥ w/√3.
  - Assumption and bias: exact centre for symmetric parabolic and bar profiles; shift l = −(σ²/2w) ln(1 − a) for unequal backgrounds, toward the weak side.
- Numerical Concerns:
  - Bias removal needs edge positions and the gradient ratio, a precomputed inverse table, and becomes ill-conditioned for v_σ near 2.
  - One σ serves a limited width range; neighbouring structures within the smoothing range break the model.
  - No noise performance figures can be cited from this source.
  - (Derived here, not in source, for the page author) The asymmetric model describes different background levels on the two sides of a uniform line. It does not model a change of reflectance inside the stripe, so the report gives no bias formula for that case.
- Where it appears: the report names aerial imagery, medical imaging and character recognition; it offers no laser-scanning example.
- References: cite as the technical report FGBV-96-03, distinct from `steger1998-curvilinear`.

# Provenance

- Line models: eqs. (1), (2) p.3; eq. (14) p.6-7; Fig. 1 p.4.
- Gaussian kernels and responses: eqs. (3)-(5) p.4; (6) p.4; (7)-(9) p.5; (10)-(12) p.6.
- Scale condition: eq. (13), p.6. Edge behaviour: p.6, Fig. 4 p.7.
- Bias: eqs. (15)-(19) p.7; Fig. 5 p.8.
- Discrete case: eqs. (20)-(23) p.8; (24) p.9.
- 2D detection: eqs. (25)-(31) p.9; (32) p.10; §2.5 p.10.
- Linking, orientation, thresholds: p.10-13.
- Width extraction: p.13-15, eqs. (33)-(39) p.14; missing points eq. (40) p.16; examples p.16-17.
- Bias removal: §5.1 p.18 (Proposition 1); §5.2 p.19-20; Figs. 13-15.
- Examples and accuracy statements: §5.3 p.20-23, Figs. 16-20.
- Limitations, run time: §6 p.26-27.
- Checked against rendered pages: all equations above. Checks done here, not in source: numerical convolution of f_p against eqs. (6)-(8); the sign in the Proposition 1 proof identity; the example values 2.0207 and −5.17893 (both reproduce).
