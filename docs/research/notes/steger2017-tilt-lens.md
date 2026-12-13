---
paper_id: steger2017-tilt-lens
title: "A comprehensive and versatile camera model for cameras with tilt lenses"
authors: ["C. Steger"]
year: 2017
url: https://link.springer.com/content/pdf/10.1007%2Fs11263-016-0964-8.pdf
created: 2026-12-13
relevant_atlas_pages: [pinhole-camera-model, camera-distortion-models, homography, zhang-planar-calibration, sturm-plane-based-calibration, kumar-generalized-rac, bundle-adjustment]
---

# Setting

Cameras whose lens can be tilted in an arbitrary direction with respect to the sensor ("Scheimpflug optics", tilt/shift lenses, Scheimpflug adapters). The paper gives one camera model per lens type that is in common use (entocentric/perspective, image-side telecentric, object-side telecentric, bilateral telecentric; Sect. 4, Figs. 8-11), a calibration procedure for any mix of such cameras (Sect. 9), a bias-removal step for circular control points (Sect. 10), and a stereo-rectification geometry for a perspective + telecentric pair (Sect. 12).

Inputs to calibration (Sect. 9): `n_o` images of a planar calibration object with a hexagonal layout of circular control points and five finder patterns (Fig. 17), from `n_c >= 1` cameras; known 3D control-point coordinates `p_j`; a visibility function `v_jkl`; control points extracted by fitting ellipses (Fitzgibbon et al. 1999) to subpixel edges (Sect. 9). Outputs: per-image object poses (6 parameters each), relative poses of cameras 2..n_c w.r.t. camera 1 (6 each), per-camera interior orientation (Sect. 6.1, list after Eq. 14; Sect. 9). Units: metres for `c`, `d`, `kappa` (m^-2), `K_i` (m^-(2i)), `P_j` (m^-2) and pixel pitch `s_x, s_y` in um/pixel (Tables 1-4).

# Core idea

All four models share one pipeline (Sects. 6-7, text around Eqs. 22-30 and Fig. 15): pose (Eqs. 3-5) -> projection to an *untilted virtual image plane* perpendicular to the optical axis (Eq. 6 or 8) -> lens distortion inside that untilted plane (Eqs. 10-12) -> **tilt homography** from the untilted plane to the tilted physical sensor plane -> pixel transform (Eq. 13). The tilt step is inserted "between the distortion (10)-(12) and the transformation to the image coordinate system (13)" (Sect. 7.1, after Eqs. 24 and 30). The paper's justification for distorting before tilting: the distortion models "essentially model distortions of ray angles with respect to the optical axis" and the optical axis is unaffected by tilting the image plane (Sect. 7.1, p. 133).

The paper's central point (Sect. 4): the pinhole model is inadequate for tilt lenses because the projection centres are the centres of the entrance and exit pupils, and object-side and image-side ray angles generally differ (`tan w / tan w' = m_p` (w object side, w' image side), Eq. 2). For lenses perspective in image space, the model therefore needs the true distance `d` of the exit pupil from the image plane in addition to the principal distance `c`; `m_p = d/c` (Eq. 33, Remark 8). Tilt direction and size are parameterised by two angles `rho` (direction of the tilt axis `n = (cos rho, sin rho, 0)^T`, Eq. 21, 0 <= rho < 2 pi) and `tau` (0 <= tau < pi/2, tilt angle), chosen to match how tilt lenses are physically adjusted (Sect. 3 end, Sect. 7.1). Internally the optimiser uses the Rodrigues parameterisation `r = n tan(tau/2)` (Eq. 51, Remark 16) so that `rho` need not be defined at `tau = 0`.

The model is also shown to be general: every affine camera is a bilateral telecentric tilt camera with square pixels and principal point (0,0) (Theorem 1), every finite projective camera is an image-side telecentric tilt camera with square pixels (Theorem 2), every general camera at infinity is an object-side telecentric tilt camera (Theorem 3), hence every projective camera is a tilt camera (Corollary 2, Sect. 8).

## Camera models per lens type (no distortion)

Notation (Sect. 8, Eqs. 52-55): `H_w` is the 4x4 pose (Eq. 4); `K` the 3x3 calibration matrix (Eq. 20) with `(a_x, a_y) = (c/s_x, c/s_y)` for cameras perspective in object space and `(m/s_x, m/s_y)` for cameras telecentric in object space; `P_p` (Eq. 16) / `P_o` (Eq. 18) the projection matrices with `c`/`m` moved into `K`.

| lens type | object space | image space | camera matrix | tilt homography | Eq. |
|---|---|---|---|---|---|
| entocentric (perspective) | perspective | perspective | `P_pp = K H_p P_p H_w` | perspective `H_p` | (52), (32) |
| image-side telecentric | perspective | orthographic | `P_po = K H_o P_p H_w` | orthographic `H_o` | (53), (31) |
| object-side telecentric | orthographic | perspective | `P_op = K H_p P_o H_w` | perspective `H_p` | (54), (32) |
| bilateral telecentric | orthographic | orthographic | `P_oo = K H_o P_o H_w` | orthographic `H_o` | (55), (31) |

Untilted counterparts: perspective in object space `(x_u,y_u) = (c/z_k)(x_k,y_k)` (Eq. 6), `P_p = [[c,0,0,0],[0,c,0,0],[0,0,1,0]]` (Eq. 7); telecentric in object space `(x_u,y_u) = m (x_k,y_k)` (Eq. 8), `P_o = [[m,0,0,0],[0,m,0,0],[0,0,0,1]]` (Eq. 9).

## Tilt rotation and homography matrix entries (read on PDF pp. 14-16, Eqs. 22-32)

Tilted-plane axes in the untilted frame (Eq. 22), `c_x = cos x`, `s_x = sin x`:

`R_t = (x_t y_t z_t) = [[c_rho^2 (1-c_tau)+c_tau, c_rho s_rho (1-c_tau), s_rho s_tau], [c_rho s_rho (1-c_tau), s_rho^2 (1-c_tau)+c_tau, -c_rho s_tau], [-s_rho s_tau, c_rho s_tau, c_tau]]`.

Orthographic (telecentric in image space) case: the inverse tilt is the affine `H_o^-1 = [[r11, r12, 0],[r21, r22, 0],[0,0,1]]` (Eq. 23), so
`H_o = (1/(r11 r22 - r12 r21)) [[r22, -r12, 0],[-r21, r11, 0],[0,0, r11 r22 - r12 r21]]` (Eq. 24; third row `(0,0,1)`). Simplified (Eq. 31):
`H_o = [[(c_rho^2 c_tau + s_rho^2)/c_tau, c_rho s_rho (c_tau - 1)/c_tau, 0],[c_rho s_rho (c_tau - 1)/c_tau, (s_rho^2 c_tau + c_rho^2)/c_tau, 0],[0,0,1]]`.

Perspective (perspective in image space) case: `H_p = T K_s R K_u^-1` (Eq. 25) with `K_u = diag(d, d, 1)` (Eq. 26), `K_s = diag(d r33, d r33, 1)` (Eq. 27), `R = R_t^T` (Eq. 28), `T = [[1,0,-d r31],[0,1,-d r32],[0,0,1]]` (Eq. 29). Result (Eq. 30):
`H_p = [[r11 r33 - r13 r31, r21 r33 - r23 r31, 0],[r12 r33 - r13 r32, r22 r33 - r23 r32, 0],[r13/d, r23/d, r33]]`. Simplified (Eq. 32):
`H_p = [[c_rho^2 c_tau + s_rho^2, c_rho s_rho (c_tau - 1), 0],[c_rho s_rho (c_tau - 1), s_rho^2 c_tau + c_rho^2, 0],[s_rho s_tau / d, -c_rho s_tau / d, c_tau]]`.
Consistency: `H_p -> H_o` as `d -> infinity` (Proposition 2; "dehomogenize `H_p` by dividing by `c_tau`"). Remark 7: lenses with `d >= 1000 m` can be regarded as telecentric in image space for all practical purposes (paraphrase).

Semantics (Sect. 7.1): rho = 0 deg: lens tilted downwards by tau w.r.t. the camera housing; rho = 90 deg: leftwards; 180 deg: upwards; 270 deg: rightwards.

## Distortion models used (Sect. 6.1, Eqs. 10-13)

Two models are supported, both defined as the map *from the distorted point to the undistorted point*:
- Division model (Fitzgibbon 2001; the paper notes it was in common use before the name): `(x_u,y_u) = (x_d,y_d)/(1 + kappa r_d^2)` (Eq. 10), analytically invertible: `(x_d,y_d) = 2/(1 + sqrt(1 - 4 kappa r_u^2)) (x_u,y_u)` (Eq. 11). Radial only.
- Polynomial (Brown 1966, 1971): `x_u = x_d(1 + K1 r_d^2 + K2 r_d^4 + K3 r_d^6) + (P1 (r_d^2 + 2 x_d^2) + 2 P2 x_d y_d)`, `y_u = y_d(1 + K1 r_d^2 + K2 r_d^4 + K3 r_d^6) + (2 P1 x_d y_d + P2 (r_d^2 + 2 y_d^2))` (Eq. 12). Not analytically invertible; the distorted-from-undistorted direction needs numerical root finding.
Pixel transform (Eq. 13-14): `x_i = x_d/s_x + c_x`, `y_i = y_d/s_y + c_y`; `K = [[1/s_x,0,c_x],[0,1/s_y,c_y],[0,0,1]]` (Eq. 14). The paper says it would be easy to add rational distortion (Claus & Fitzgibbon 2005) "should the need arise" (Sect. 6.1). If `c` or `m` is folded into `K`, distortion coefficients must be rescaled: `kappa`, `K1` divided by `c^2` or `m^2`, `K2` by `c^4` or `m^4`, etc. (Sect. 6.1, after Eq. 20).

## Calibration (Sect. 9)

Objective (Eq. 58): `eps^2 = sum_l sum_k sum_j v_jkl || pi_i^-1(p_jkl, i_k) - pi_u(p_j, e_l, r_k, i_k) ||^2` — the residual is measured in the **undistorted image plane**: `pi_u` maps world points to the undistorted image plane (Eqs. 3, 5, and 6 or 8), `pi_i^-1` maps image points back to it via inverse of Eq. 13, optionally the inverse of Eq. 24 or 30, and Eq. 10 or 12. Because Eqs. 10 and 12 map distorted -> undistorted, this avoids root-finding for the polynomial model and allows "an arbitrary mixture of distortion models" (Sect. 9, p. 141). Minimisation: sparse Levenberg-Marquardt (Hartley & Zisserman 2003, App. A6), footnote 12. Not every pose must be visible in every camera, but the observations must form a chain connecting all cameras (Sect. 9, p. 139).

Initialisation (Sect. 9, p. 140): `s_x, s_y` from the camera data sheet; `c` or `m` from the lens barrel/data sheet; `d` from the manufacturer's exit-pupil distance if given, else `d = m_p c` with `m_p` estimated by eye looking at the lens from front and back (perspective lenses); for object-side telecentric lenses `d` is roughly the flange focal distance (20-50 mm for a C mount, flange focal distance 17.526 mm); `tau, rho` from the Scheimpflug principle and Eq. 1; `(c_x,c_y)` at the image centre; distortion coefficients 0; exterior orientation of the calibration object inferred from the ellipse shapes (Lanser 1997); relative orientations from exterior orientations. The paper states the choice "is not particularly critical as long as the initial value is within a relatively large factor, typically more than 5, of the actual value", and that for perspective tilt lenses the initial `d` can usually be set to the initial `c` (Sect. 9). (Note: that sentence is split across lines in the .txt, so it is paraphrased here, not quoted.)

Parameter exclusion: any interior/exterior/relative parameter can be excluded globally or per camera, except that `rho` and `tau` can only be excluded jointly (Rodrigues parameterisation). Generic degeneracies are excluded automatically (e.g. `s_x` is excluded automatically for bilateral or image-side telecentric tilt lenses, Proposition 6); configuration-dependent degeneracies (Proposition 5, Remarks 11, 12, 14) "must be handled by the user" (Sect. 9, p. 140; paraphrase).

## Bias removal for circular control points (Sect. 10)

Two kinds of bias (Sect. 5.2): perspective bias (projected circle centre != ellipse centre) and distortion bias (circle image is not an ellipse under distortion). Approach 1 (area-scan cameras): extends Heikkila 2000 to distortion bias by transforming the extracted subpixel contours to the undistorted image plane with `pi_i^-1` using the current interior orientation, fitting ellipses there, applying Heikkila's correction, then recalibrating once (a second iteration "typically results in insignificant improvements", Sect. 10). The Heikkila correction step is applied only for lenses perspective in object space (footnote 15: no perspective bias for object-side telecentric). Approach 2 (also usable for line-scan): transforms contours back to the calibration-object plane using the current estimates, fits circles there, projects centres back; "equally accurate" as approach 1; used for line-scan cameras (Sect. 10, p. 141). Cost: without bias removal calibration 30 ms (excluding control-point extraction), bias removal adds 700 ms; contour transformation about 11 ms/image; Datta et al. 2009 / Vo et al. 2011 style rectification quoted as about 650 ms/image plus 300 ms/image extraction, "more than 20 times more efficient" (Sect. 10, p. 142).

## Stereo rectification of a perspective + telecentric pair (Sect. 12)

Geometry (Fig. 19): the baseline `b` is parallel to the optical axis `a_2` of the telecentric camera; both images are projected onto a common plane parallel to `b`. "Perspective" and "telecentric" refer here to the object side only; the construction holds whether the lenses are perspective or telecentric in image space, tilted or not (footnote 20). The rectified telecentric camera is an object-side telecentric camera whose image plane is tilted by 90 deg and shifted by `t`; this needs an extension of the tilt homography because the optical axis meets that plane at infinity (Fig. 20). With `K_t = diag(t,t,1)` (Eq. 60) and `H_90 = K_t R^T K_u^-1` (Eq. 59), two choices of `(x_t,y_t,z_t)` give (read on PDF p. 27, Eqs. 61-62):
`H_90 = [[0, 0, t],[(t/d) cos rho, (t/d) sin rho, 0],[-(1/d) sin rho, (1/d) cos rho, 0]]` (Eq. 61) and
`H_90 = [[0, 0, -t],[-(t/d) cos rho, -(t/d) sin rho, 0],[-(1/d) sin rho, (1/d) cos rho, 0]]` (Eq. 62).
(61) is used if the telecentric camera is left of the perspective camera, (62) otherwise; (62) with `t < 0` equals (61) with `t > 0`. Free parameters: `d` chosen so the rectified widths match; `t` set to the perspective camera's principal distance; `s_x, s_y` chosen so rectified pixels are about the original size; `c_y` equal in both cameras from bounding-box intersection (Sect. 12). Remark 21: inserting (61)/(62) into (54) gives a matrix in the set `D` of Lemma 2, i.e. an object-side telecentric tilt camera with `cos rho = 0`; the DIAC (Eq. 63) is independent of `rho`.

# Claimed contributions

- C1: Comprehensive tilt-lens camera models covering "all tilt lens types that are in common use for machine vision and consumer cameras" and lenses "for which the ray angles in object and image space differ" (Abstract; Sect. 7).
- C2: Versatility: the same machinery describes the rectification geometry of a perspective + telecentric stereo pair (Abstract; Sect. 12).
- C3: Analysis of model degeneracies and methods to handle them (Abstract; Sect. 6.2, 7.2).
- C4: Relation of the models to projective camera classes; all classes of projective cameras can be interpreted as tilt cameras (Abstract; Sect. 8, Theorems 1-3, Corollary 2).
- C5: A calibration algorithm for an arbitrary combination of perspective and telecentric cameras, tilted or not, using a planar object with circular control points (Abstract; Sect. 9).
- C6: Two efficient algorithms to remove the circular-control-point bias (Abstract; Sect. 10); "at least an order of magnitude faster than the existing approaches that are capable of compensating perspective and distortion bias" (Sect. 13).
- C7: An extensive experimental evaluation of the models and calibration (Abstract; Sect. 11).

# Assumptions

1. Lens is a Gaussian-optics system with an aperture stop; projection centres are the entrance/exit pupil centres, and the origin of the camera frame is the centre of the entrance pupil (Sect. 4, Sect. 6.1). Hard: wrong lens-type choice gives wrong models.
2. Distortion is a transformation within the untilted virtual image plane, i.e. a distortion of ray angles about the optical axis, using the division or Brown polynomial model (Sect. 7.1, p. 133). Soft: other image-plane distortion models (e.g. rational) are said to be easy to add (Sect. 6.1).
3. The lens type (entocentric, image-side, object-side or bilateral telecentric) is selected by the user; hypercentric lenses (Sect. 4, Fig. 12) are not modelled; the paper's perspective model requires `0 < d < infinity` (Sect. 7.1) and telecentric-in-image-space models for `d` effectively infinite (Remark 7).
4. Pixel pitch `s_y` is fixed at the user value, because camera signals are transmitted line-synchronously, so the acquired image has the sensor's vertical pitch; `s_x` may differ for analog frame-grabbed images (Remark 1).
5. For lenses telecentric in object space with no distortion, the principal point is not determinable and is fixed at the user value (Remark 2). `t_{l,z}` is set arbitrarily to 1 m for telecentric lenses (Remark 4).
6. Planar calibration object with circular control points; ellipse-fit control points are biased unless Sect. 10 is applied (Sect. 5.2, 9).
7. The tilt is physically an image-plane rotation about an axis in the untilted plane through the principal point (Sect. 7.1); `tau` restricted to `[0, pi/2)` (Eq. 21 text).

# Failure regime

Degeneracies stated or proved by the paper (Sect. 6.2 and 7.2):

- Regular lenses (Sect. 6.2): `c or m`, `s_x`, `s_y` functionally dependent; fix `s_y` (Remark 1). Principal point of telecentric-in-object-space lenses undeterminable without distortion, because `(c_x,c_y)` and `(t_{l,x}, t_{l,y})` have the same effect (affine camera) (Remark 2). Planar-object configuration degeneracies for perspective lenses (Sturm & Maybank 1999) (Remark 3). `t_{l,z}` and relative `t_k` along optical axes undeterminable for telecentric lenses, fixed by convention (1 m; sphere of radius 1 m) (Remark 4). Planar object + telecentric camera: twofold (Necker-reversal) rotation ambiguity from a single camera, e.g. `alpha = 20 deg` looks identical to `alpha = -20 deg`; in a multi-view setup resolved only up to an overall reversal that the user must resolve (Remark 5).
- Perspective-in-image-space lenses, no tilt (Corollary 1, Remark 6): `d` cannot be determined when `tau = 0`; the smaller `tau`, the less precisely `d` is determined; harmless if the RMS error is small. The user should select the standard perspective model if there is no tilt.
- Perspective-in-image-space lenses, tilt about the horizontal or vertical axis, `rho in {0, pi/2, pi, 3 pi/2}` (Proposition 5): `tau`, `d`, `s_x`, `s_y` cannot be determined uniquely; resolved if the pixel aspect ratio is known. The proof (Eqs. 40-49, case `rho = 0`) shows a one-parameter family `s_{x,2} = s_{x,1}`, `s_{y,2} = s_{y,1} cos tau_1 / cos tau_2`, `d_2 = d_1 tan tau_2 / tan tau_1`. Remark 11: still present when `s_y` is fixed, because `s_x, s_y` effects can be modelled by `c` or `m` and `s_x`. Remark 12 example: if `d` is three times `c` and `tau_1 = 5 deg`, forcing `d_2 = c` gives `tau_2 ~ 1.67 deg` and `s_{y,2}` wrong by about -0.34 %. Remark 14: the user must exclude `s_y` from calibration for tilts near horizontal/vertical. Remark 15: the paper calls this the image-space analogue of the Sturm-Maybank degeneracy (a planar object rotated about the horizontal or vertical image axis, single image).
- Consequences for models that force equal object/image ray angles (Remark 13): horizontal/vertical tilt with aspect ratio calibrated -> low RMS but wrong tilt angle and aspect ratio; horizontal/vertical tilt with aspect fixed -> large RMS and wrong tilt; other tilt directions -> large RMS and wrong tilt.
- Orthographic-in-image-space tilt (image-side and bilateral telecentric) (Proposition 3, Remark 9): `H_o(rho,-tau) = H_o(rho,tau)`, `H_o(rho+pi,tau) = H_o(rho,tau)`, `H_o(rho+pi,tau) = H_o(rho,-tau)` (Eqs. 34-36): the tilt is not unique even for `tau > 0`; resolvable with `0 <= rho < pi`, but the paper does not do so because it would confuse users (calibration usually converges to the half-space of the initial `rho`).
- Perspective homography (Proposition 4, Remark 10): `H_p(rho,-tau,d) = H_p(rho+pi,tau,d)`, `H_p(rho,tau,-d) = H_p(rho,-tau,d)`, `H_p(rho,tau,-d) = H_p(rho+pi,tau,d)` (Eqs. 37-39); no degeneracies if `0 <= tau < pi/2`, `0 <= rho < 2 pi`, `d > 0`.
- Image-side telecentric and bilateral telecentric tilt lenses (Proposition 6): `c or m`, `rho`, `tau`, `s_x`, `s_y` cannot be determined uniquely, even with `s_y` fixed; resolved if `s_x` is known. For tilts in the horizontal/vertical direction `H_o` just scales by `1/cos tau` in one axis (modelled by `c or m` and `s_x`); for other directions the claim follows from Theorems 1-2. Holds with distortion, since distortions are image-plane transforms (Remarks 18-19). Calibration excludes `s_x` automatically.
- Parameter `rho` is undefined when `tau = 0` (Remark 16); handled by the Rodrigues parameterisation, whose only singularity is `tau = +-pi` (Eq. 51).
- Decomposition of general cameras at infinity into the 10-parameter object-side telecentric tilt model: non-unique on the measure-zero set `D` (Eqs. 105-107; `sin tau = 0` (affine, handled by Theorem 1), `sin tau = 1`, `cos rho = 0`, or `sin rho = 0`); parameters from the decomposition "may not correspond to the geometric intuition" unless the principal point is known (Lemma 2, Remarks 23-24). Theorem 3 uses a finite set of maps indexed by choices of `(c_x, c_y)`.

Empirical (Sect. 11): with the perspective tilt model and tilt ~0 deg (Table 2), `d` converges to an arbitrary value (0.000765 m) while RMS stays 0.12552 px; the Nikon PC-E 24 mm lens as a perspective tilt lens converged to `d >= 10^60 m`, hence modelled as image-side telecentric (Sect. 11, p. 143).

# Numerical sensitivity

- Scale: `d` and `tau` are weakly determined at small `tau` (Remark 6); tilt-homography entries depend on `1/d`, so telecentric lenses (d -> infinity) reduce to the affine `H_o`.
- The Rodrigues parameterisation avoids the `rho` singularity at `tau = 0` (Remark 16).
- Initial values only need to be within a factor "typically more than 5" of the truth (Sect. 9; paraphrase, see above).
- The polynomial distortion model cannot be inverted analytically; the calibration objective is formulated in the undistorted plane so that no root-finding is needed during optimisation (Sect. 9, p. 141).
- Bias magnitudes in the synthetic stress test (Sect. 10): perspective bias up to 2.5 px (SD about 0.2), distortion bias up to 4.5 px (SD about 0.4), overall up to 6 px (SD about 0.5) for pincushion; barrel distortion partly cancels the perspective bias (perspective bias up to 1.5 px, distortion bias up to 1.1 px, overall up to 0.7 px).
- Precision/word length: not discussed in the paper.

# Applicability

- Use when: the lens is tilted (Scheimpflug adapter, tilt/shift lens, converging stereo with Scheimpflug tilts, sheet-of-light or fringe-projection systems) and the pupil magnification `m_p = d/c` may differ from 1 (Sect. 2, Sect. 11); when mixing perspective and telecentric cameras in one calibration (Sect. 9).
- Don't use when: the image plane is not tilted - use the standard perspective model (Corollary 1). Do not calibrate `s_y` (or aspect) with horizontal/vertical tilt on a perspective-in-image-space lens (Proposition 5, Remark 14). For image-side/bilateral telecentric tilt lenses `s_x` must be fixed (Proposition 6).
- Compared against: models forcing identical object and image ray angles (Sect. 11 experiments, Tables 2-3, "camera model with equal ray angles"), Kumar & Ahuja's pupil-centric model (Sect. 5.1), and the bias-removal methods of Heikkila 2000, Lenz 1988, Datta et al. 2009, Vo et al. 2011, Douxchamps & Chihara 2009 (Sect. 5.2, 10).

## Reported accuracy figures (with conditions)

Table 1 (synthetic; 20 MP camera with Canon EOS 6D sensor specs, 17 mm tilt/shift lens, 16 images with object tilted up to 45 deg, control-point diameter 60-330 px; Sect. 10). Ground truth `c = 0.024 m`, `d = 0.05 m`, `tau = 15 deg`, `rho = 30 deg`, `s_x = s_y = 6.55 um/px`, `c_x = 2636`, `c_y = 1874`. `kappa = +500`: RMS 0.074351 px (biased) -> 0.002860 px (unbiased); `kappa` 500.5791428 -> 499.9993895; `tau` 14.99723759 -> 15.00000603; `rho` 30.02069524 -> 29.99994620; `c_x` 2635.928262 -> 2636.000462; `c_y` 1873.942690 -> 1874.000215; max pose translation error `eps_t` 0.1871209 mm -> 0.0005827 mm; max angle error `eps_a` 0.0084054 deg -> 0.0000463 deg. `kappa = -500`: RMS 0.021138 -> 0.003161 px; `tau` 14.99988942 -> 14.99999604; `rho` 30.00203993 -> 30.00003883; `eps_t` 0.0328418 -> 0.0001116 mm; `eps_a` 0.0072942 -> 0.0000341 deg. Text: bias removal "reduces the relative errors by 2-4 orders of magnitude in this example".

Table 2 (Nikon D3, `s_x = s_y = 8.45 um/px`, Sigma 150 mm F2.8 macro on a Novoflex Balpro T/S bellows, focus near minimum object distance; perspective tilt model, columns tau ~0 / ~6 deg rho ~90 / ~6 deg rho ~135): RMS 0.12552 / 0.14296 / 0.13522 px; `c` 0.429985 / 0.431056 / 0.429849 m; `d` 0.000765 / 0.129138 / 0.138867 m; `tau` 0.00351 / 5.73583 / 6.12792 deg; `rho` 286.6215 / 87.0059 / 133.2228 deg. Pupil magnification about 0.3 (Sect. 11). Equal-ray-angle model with `s_x` fixed: RMS 0.13177 / 0.66399 / 1.73470 px; `tau` 4.17771 / 17.74642 / 14.85163 deg. With `s_x` optimised: RMS 0.12649 / 0.20292 / 1.59371 px; `tau` 2.32281 / 18.67772 / 15.53254 deg; `s_x` 8.45957 / 8.86725 / 8.28404.

Other pupil magnification factors (Sect. 11): Nikon AF-S Micro-Nikkor 105 mm f/2.8G near focus about 0.73; Cosmicar/Pentax C1614-M 16 mm about 3; Cosmicar B1214D-2 12.5 mm about 2.7; Schneider Kreuznach BK-Makro CPN-S 50 mm "so close to 1" that a traditional tilt model suffices.

Table 3 (Nikon D3, Nikon PC-E Nikkor 24 mm f/3.5D, image-side telecentric tilt model; columns tau ~0 / ~6 deg rho ~270 / ~6 deg rho ~330): RMS 0.10965 / 0.17466 / 0.17374 px; `tau` 0.76712 / 5.80991 / 5.86474 deg; `rho` 29.1497 / 268.3920 / 299.2761 deg; `c` 0.0275712 / 0.0275857 / 0.0275460 m. Equal-ray-angle, `s_x` fixed: RMS 0.11391 / 0.43223 / 0.41050 px, `tau` 1.19386 / 9.37088 / 9.51047 deg. `s_x` optimised: RMS 0.11278 / 0.19790 / 0.40034 px, `tau` 1.01722 / 0.86247 / 11.55105 deg. Other lenses found image-side telecentric: Nikon PC-E Micro Nikkor 45 mm f/2.8D and 85 mm f/2.8D, Canon TS-E 17 mm f/4L and 24 mm f/3.5L II, Pentax C815B (Sect. 11).

Table 4 (object-side telecentric lenses on a custom tilt housing, IDS uEye UI-1222LE sensor, `s_x = s_y = 6.0 um/px`, division model, tilt about vertical axis, about 14 deg): Vicotar T201/0.19 (nominal magnification 0.19): RMS 0.03742 px, `m` 0.2157109, `kappa` 199.485 m^-2, `d` 0.0432999 m, `tau` 15.11307 deg, `rho` 91.81762 deg, `c_x` 135.79, `c_y` 185.09. V.S. Technologies L-VS-TC017 (nominal 0.17): RMS 0.12973 px, `m` 0.1977478, `kappa` -2994.678, `d` 0.0298853 m, `tau` 13.38796 deg, `rho` 92.27376 deg, `c_x` 200.73, `c_y` 175.52. The paper: calibrated tilt angles "close to the expected values" and magnifications "slightly larger than the nominal values" (Sect. 11, p. 145; paraphrase).

Stereo (Sect. 12, Fig. 22): calibrated relative pose `t_x = -46.00 mm`, `t_y = 6.41 mm`, `t_z = 19.23 mm`, `alpha = 3.38 deg`, `beta = 37.39 deg`, `gamma = -2.66 deg`; perspective camera tilted about 3.5 deg, looking at the PCB at about 37 deg; no quantitative reconstruction error is reported, only qualitative ("perfectly flat" surfaces; mismatches at specular reflections).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + location) | proposed type | confidence | notes |
|---|---|---|---|---|
| kumar2014-grac / `kumar-generalized-rac` (Kumar & Ahuja 2014b in the paper's reference list) | listed among approaches for perspective lenses that "do not model different ray angles in" object and image space; also among approaches parameterising the tilt by Euler angles; none analyse degeneracies ("These degeneracies are not analyzed by any exist-ing approach", Sect. 5.1); also listed among models that "can only handle the case of horizontal and vertical tilts without excessive residual errors", whose parameters then "will not correspond to the correct values" (Sect. 5.1, p. 129) | none recommended; at most `generalized_by` (gRAC -> Steger) per Rule A weak form, medium + caution | low | Note's inference: Steger does not name gRAC as superseded, and the two use different inputs (gRAC non-coplanar 3D points per Kumar & Ahuja 2014b itself; Steger planar object with circular marks, Sect. 9). Do not commit without orchestrator confirmation. Kumar's page tilt is a 2-DoF rotation of the lens-sensor frame in Euler angles - which the paper criticises as unintuitive away from horizontal/vertical (Sect. 5.1). |
| Kumar & Ahuja 2014a, 2015 (pupil-centric; no atlas page) | "The only exception is" (Kumar and Ahuja 2014a, 2015); their model "is unnecessarily complex and" contains redundant parameters; "whereas three are sufficient, as will be described in Sect. 7" (Sect. 5.1) | none (no page; refer by reference-list entry only) | n/a | Paper also says it "requires data to be specified that few lens manufacturers provide" and that the 2014a/2015 work "only propose a calibration for the subset of parameters that model the different ray angles" (footnote 8). |
| Heikkila 2000 (`heikkila2000-circular`, sibling note) | "Therefore, we extend his" approach to correctly handle the distortion bias (Sect. 10, "The first approach is an extension of the approach by Heikkila (2000)") | `feeds_into` (heikkila2000-circular -> steger2017-tilt-lens) | low | Chronology OK (2000 <= 2017); bias removal is one named component of Steger's pipeline. Only if both pages exist. Caution: 'Heikkila's correction is one step of Steger's first (area-scan) bias-removal approach, not of the tilt camera model'; author only if the Steger page covers Sect. 10. |
| `sturm-plane-based-calibration` (Sturm & Maybank 1999) | Remark 15: the Proposition 5 degeneracy is described as the image-space analogue of the Sturm-Maybank single-image planar degeneracy; Remark 3 cites Sturm & Maybank for planar-object degeneracies | none (degeneracy analogy only) | n/a | Could be recorded as a prose pointer, not a typed edge. |
| Datta et al. 2009, Vo et al. 2011 (no pages) | approaches rely on rectifying all calibration images each outer iteration and "they are very time-consuming" (Sect. 5.2) | none | n/a | No atlas page. |
| Gerdes 1993, Gennery 2001/2006, Fournel, Louhichi, Li et al. 2007, Wang et al. 2008, Legarda, Astarita, Albers, Peng et al. 2015 and others (no pages) | "Existing approaches always deal with" a single lens type (Sect. 5.1); none handle image-side or bilateral telecentric lenses | none | n/a | Peng et al. 2015 (object-side telecentric) is the only telecentric-lens tilt approach cited. |

# Connections

- Builds on: [heikkila2000-circular (bias correction, Sect. 10), sturm2003-plane-based (Sturm-Maybank degeneracy, Remarks 3 and 15; the paper cites the 1999 paper)]. Discussed as prior tilt work: [kumar2014-grac]. Base camera model from Steger et al. 2008, Chapter 3.9 (book; no paper id) (Sect. 6.1). Zhang 2000 is not cited in this paper (grep of the .txt finds "Zhang" only inside other authors' names).
- Enables: stereo reconstruction with mixed perspective/telecentric rigs (Sect. 12); nothing else stated.
- Refutes / supersedes: none stated by name; Sect. 11 states models that force equal ray angles "cannot be modeled correctly" by them for many lenses.

# Atlas update plan

## NEW: steger-tilt-lens-camera-model
Type: algorithm (calibration; camera model + calibration procedure)
Category: calibration
Primary source: this paper (steger2017-tilt-lens)
Criterion: a distinct, citable method with its own equations, degeneracy analysis, calibration procedure and experiments; neighbouring pages `zhang-planar-calibration` covers untilted planar calibration (not cited); `kumar-generalized-rac` is an earlier tilt calibration in the same problem class (see Stated relations). Prerequisites to propose: `pinhole-camera-model`, `camera-distortion-models`, `homography`. Draft sections:
- Goal: calibrate cameras with tilted lenses of any of four types (entocentric / image-side / object-side / bilateral telecentric) from a planar circular-mark target.
- Algorithm: pipeline (pose -> untilted-plane projection -> distortion in the untilted plane -> tilt homography -> pixels); matrices (22), (31), (32); table of four camera matrices (52)-(55); objective (58) in the undistorted plane.
- Remarks: degeneracy table (Props 3, 5, 6, Remarks 6, 9, 14); `m_p = d/c` (Eq. 33); equal-ray-angle models fail at non-trivial pupil magnification (Remark 13, Tables 2-3).
- Keep the page about the algorithm only (no implementation pointers, per the project's page policy).

Optional separate concept (only if >= 3 sources exist): a Scheimpflug/tilt-lens concept page would need two more sources besides this paper and Kumar-Ahuja; do not author now.

## UPDATE: kumar-generalized-rac
Section: Remarks / Relations. Bullet: Steger 2017 (Sect. 5.1) groups gRAC with Euler-angle tilt models that do not model different object/image ray angles; relation proposal as in Stated relations (low confidence, needs orchestrator confirmation).

## UPDATE: camera-distortion-models
Section: Mathematical description. Add the division model `(x_u,y_u) = (x_d,y_d)/(1 + kappa r_d^2)` with the analytic inverse `2/(1 + sqrt(1 - 4 kappa r_u^2))` (Eqs. 10-11; paper attributes the name to Fitzgibbon 2001) if the page does not already cover it (the existing page text mentions thin-prism tilt only, no division model per a grep). Also: in a tilt model the distortion is applied in the untilted virtual image plane before the tilt homography (Sect. 7.1).

## UPDATE: pinhole-camera-model
Section: Where it appears / Remarks. Add: the pinhole model is correct for entocentric and image-side telecentric lenses only while the image plane is perpendicular to the optical axis; for tilted sensors an exit-pupil distance `d` is needed (Sect. 4, Remark 8). Verify wording against the page before editing.

## UPDATE: sturm-plane-based-calibration
Section: Remarks. Optional one-line pointer: Steger 2017 Remark 15 identifies its tilt-direction degeneracy (Proposition 5) as the image-space analogue of the Sturm-Maybank single-image degeneracy.

# Provenance

All locators refer to Int J Comput Vis 123:121-159 (2017); PDF page = article page - 120.
- Lens types and pupils: Sect. 4, Figs. 7-13, Eq. 2 (p. 124-128). Scheimpflug principle and Eq. 1: Sect. 3 (p. 123).
- Prior work: Sect. 5.1 (pp. 128-129), footnote 8; bias prior work Sect. 5.2 (pp. 129-130).
- Regular camera models Eqs. 3-20 and Remarks 1-5: Sect. 6 (pp. 130-133); Eqs. 10-14 read on PDF p. 11-12 (article pp. 131-132).
- Tilt axis Eq. 21: PDF p. 13 (article p. 133); rotation Eq. 22, `H_o` Eqs. 23-24: PDF p. 14 (article p. 134); `H_p` Eqs. 25-30: PDF p. 15-16; Eqs. 31-32, Props 1-6, Remarks 6-16, Eq. 51: Sect. 7.2, PDF pp. 16-18.
- Tilt cameras in projective geometry Eqs. 52-57, Theorems 1-3, Corollary 2, Remarks 18-20: Sect. 8 (pp. 138-139); proofs Appendix A.1-A.3 (pp. 149-157), Eqs. 64-166; Remarks 23-24 p. 157.
- Calibration Eq. 58, initialisation, parameter exclusion: Sect. 9 (pp. 139-141).
- Bias removal and Table 1: Sect. 10 (pp. 141-142), Table 1 read on PDF p. 22.
- Experiments, Tables 2-4: Sect. 11 (pp. 142-145); Tables 2-3 read on PDF p. 24, Table 4 on PDF p. 25.
- Stereo rectification Eqs. 59-63, Remarks 21-22, Figs. 19-22: Sect. 12 (pp. 145-149); Eqs. 61-62 read on PDF p. 27.
- Conclusions: Sect. 13 (p. 149).
- Counts: numbered equations 1-63 in the main text plus 64-166 in the appendices; equations transcribed in this note: 2, 6-14, 21-33, 34-39, 47-49, 51-55, 58-63.
- Verbatim fragments used (each on one line of `docs/papers/.cache/steger2017-tilt-lens.txt`): "is unnecessarily complex and", "whereas three are sufficient, as will be described in Sect. 7.", "These degeneracies are not analyzed by any exist-", "do not model different ray angles in", "solely determined by the distortions for this kind of" (Remark 2), "Every affine camera can be regarded as a bilat-" (Theorem 1), "Existing approaches always deal with", "The only exception is", "they are very time-consuming", "more than 20 times more efficient", "Therefore, we extend his".
- Cache condition: the .txt is a two-column pdftotext dump with interleaved columns and garbled math; equations above were read on rendered PDF pages (pp. 11-16, 22, 24, 25, 27) or cross-checked against them. Appendix proofs (Eqs. 64-166) were read in the .txt only and are summarised, not transcribed.
