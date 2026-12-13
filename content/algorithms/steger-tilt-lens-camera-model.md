---
title: "Steger Camera Model for Tilt Lenses"
date: 2026-12-13
summary: "Calibrate cameras whose lens is tilted against the sensor, for entocentric and telecentric lenses, by inserting a tilt homography after the lens distortion and fitting all parameters from planar circular-mark images."
tags: ["camera-model"]
domain: calibration
tasks: [camera-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pinhole-camera-model, camera-distortion-models, homography]
failureModes: []
sources:
  primary: steger2017-tilt-lens
  references:
    - heikkila2000-circular
  notes: |
    Page follows Steger, IJCV 123:121-159 (2017): Sect. 4 (lens types and
    pupils), Sects. 6-7 (camera models, tilt homography, Eqs. 10-32),
    Sect. 7.2 (degeneracies, Propositions 3-6, Remarks 6-15), Sect. 9
    (calibration, Eq. 58) and Sects. 10-11 (Table 1, Tables 2-3). Stereo
    rectification (Sect. 12), the projective-geometry theorems (Sect. 8)
    and bias removal (Sect. 10) are not covered in depth.
---

# Goal

Calibrate a camera whose lens is tilted with respect to the sensor, as in a Scheimpflug adapter or a tilt/shift lens, for any of the four common lens types: entocentric (perspective), image-side telecentric, object-side telecentric and bilateral telecentric. The input is images of a planar calibration object carrying circular control marks, taken from several poses by one or more cameras. The output is the interior orientation of each camera, including the two tilt angles, the per-image object poses and the relative poses of cameras 2 to $n_c$ with respect to camera 1.

The pinhole model is correct for entocentric and image-side telecentric lenses only while the image plane is perpendicular to the optical axis. A tilted sensor breaks that condition. For lenses perspective in image space (entocentric and object-side telecentric) the model then needs an extra ingredient, the distance $d$ of the exit pupil from the image plane, in addition to the principal distance or magnification; lenses telecentric in image space have their exit pupil at infinity and need no such distance.

# Algorithm

## Why the pinhole model is not enough

The projection centres of a real lens are the centres of its entrance and exit pupils. Object-side and image-side ray angles generally differ; with $w$ the object-side and $w'$ the image-side angle to the optical axis, the pupil magnification $m_p$ relates them by

$$
\frac{\tan w}{\tan w'} = m_p .
$$

For a lens perspective in image space, $m_p = d/c$, where $c$ is the principal distance and $d$ the distance of the exit pupil from the image plane. Models that force equal object- and image-side ray angles ($m_p = 1$) are adequate only when $m_p$ is close to 1.

## One pipeline, four lens types

All four models share the same chain:

1. Pose: world to camera coordinates through the $4\times4$ pose $H_w$.
2. Projection onto an untilted virtual image plane perpendicular to the optical axis. Perspective in object space gives $(x_u, y_u) = (c/z_k)(x_k, y_k)$; telecentric in object space gives $(x_u, y_u) = m\,(x_k, y_k)$ with magnification $m$.
3. Lens distortion inside the untilted plane.
4. The tilt homography from the untilted plane to the tilted sensor plane.
5. The pixel transform $x_i = x_t/s_x + c_x$, $y_i = y_t/s_y + c_y$ of the tilted point $(x_t, y_t)$, with pixel pitches $s_x, s_y$ and principal point $(c_x, c_y)$ (the paper’s Eq. 13, written there for the untilted model with $(x_d, y_d)$).

Distortion comes before the tilt because the distortion models describe distortions of ray angles about the optical axis, and tilting the image plane leaves the optical axis unchanged.

The lens type is selected by the user. Hypercentric lenses are not modelled, and the perspective-in-image-space model requires $0 < d < \infty$.

With $K$ the $3\times3$ calibration matrix (pixel pitch and principal point, with $c$ or $m$ folded in as $a_x = c/s_x$ or $m/s_x$ and likewise for $y$), $P_p$ and $P_o$ the perspective and orthographic projection matrices, the camera matrices are:

| Lens type | Object space | Image space | Camera matrix | Tilt homography |
|---|---|---|---|---|
| Entocentric | perspective | perspective | $K H_p P_p H_w$ | $H_p$ |
| Image-side telecentric | perspective | orthographic | $K H_o P_p H_w$ | $H_o$ |
| Object-side telecentric | orthographic | perspective | $K H_p P_o H_w$ | $H_p$ |
| Bilateral telecentric | orthographic | orthographic | $K H_o P_o H_w$ | $H_o$ |

Here $H_p$ is the homography for a lens perspective in image space and $H_o$ the one for a lens orthographic (telecentric) in image space. Cameras telecentric in object space use $m$ in place of $c$.

## Tilt parameterisation and homographies

The tilt is a rotation of the image plane about an axis in the untilted plane through the principal point. Two angles describe it, chosen to match how tilt lenses are adjusted:

- $\rho$, with $0 \le \rho < 2\pi$, is the direction of the tilt axis $n = (\cos\rho, \sin\rho, 0)^T$. At $\rho = 0°$ the lens is tilted downwards with respect to the camera housing, at $90°$ leftwards, at $180°$ upwards and at $270°$ rightwards.
- $\tau$, with $0 \le \tau < \pi/2$, is the tilt angle.

Write $c_\theta = \cos\theta$ and $s_\theta = \sin\theta$ (not to be confused with the principal point $c_x$ and the pixel pitch $s_x$). The axes of the tilted plane in the untilted frame are the columns of

$$
R_t = \begin{pmatrix}
c_\rho^2(1-c_\tau)+c_\tau & c_\rho s_\rho(1-c_\tau) & s_\rho s_\tau\\
c_\rho s_\rho(1-c_\tau) & s_\rho^2(1-c_\tau)+c_\tau & -c_\rho s_\tau\\
-s_\rho s_\tau & c_\rho s_\tau & c_\tau
\end{pmatrix}.
$$

For a lens telecentric in image space the tilt is the affine map

$$
H_o = \begin{pmatrix}
\dfrac{c_\rho^2 c_\tau + s_\rho^2}{c_\tau} & \dfrac{c_\rho s_\rho (c_\tau - 1)}{c_\tau} & 0\\[2mm]
\dfrac{c_\rho s_\rho (c_\tau - 1)}{c_\tau} & \dfrac{s_\rho^2 c_\tau + c_\rho^2}{c_\tau} & 0\\[2mm]
0 & 0 & 1
\end{pmatrix}.
$$

For a lens perspective in image space the homography depends on the exit-pupil distance $d$:

$$
H_p = \begin{pmatrix}
c_\rho^2 c_\tau + s_\rho^2 & c_\rho s_\rho (c_\tau - 1) & 0\\
c_\rho s_\rho (c_\tau - 1) & s_\rho^2 c_\tau + c_\rho^2 & 0\\
s_\rho s_\tau / d & -c_\rho s_\tau / d & c_\tau
\end{pmatrix}.
$$

Dehomogenising $H_p$ by $c_\tau$ and letting $d \to \infty$ yields $H_o$ (Proposition 2). Internally the optimiser parameterises the tilt by the Rodrigues vector $r = n\tan(\tau/2)$, so $\rho$ need not be defined at $\tau = 0$.

## Distortion models

Two models are supported, both written as the map from the distorted point $(x_d, y_d)$ to the undistorted point $(x_u, y_u)$, with $r_d^2 = x_d^2 + y_d^2$.

The division model has one parameter $\kappa$ (in m$^{-2}$):

$$
(x_u, y_u) = \frac{(x_d, y_d)}{1 + \kappa r_d^2},
\qquad
(x_d, y_d) = \frac{2}{1 + \sqrt{1 - 4\kappa r_u^2}}\,(x_u, y_u),
$$

where the second form is its closed-form inverse.

The polynomial model is

$$
\begin{aligned}
x_u &= x_d(1 + K_1 r_d^2 + K_2 r_d^4 + K_3 r_d^6) + P_1(r_d^2 + 2x_d^2) + 2P_2 x_d y_d,\\
y_u &= y_d(1 + K_1 r_d^2 + K_2 r_d^4 + K_3 r_d^6) + 2P_1 x_d y_d + P_2(r_d^2 + 2y_d^2).
\end{aligned}
$$

It has no analytic inverse. If $c$ or $m$ is folded into the calibration matrix, the coefficients are rescaled: $\kappa$ and $K_1$ divided by $c^2$ or $m^2$, $K_2$ by $c^4$ or $m^4$, and so on.

## Calibration

The unknowns are the interior orientation of each camera, the pose of the calibration object in every image and the relative poses of cameras 2 to $n_c$. Control points are the centres of ellipses fitted to subpixel edges of the circular marks. Observations need not cover every pose in every camera, but they must form a chain connecting all cameras.

The objective is measured in the undistorted image plane:

$$
\varepsilon^2 = \sum_l \sum_k \sum_j v_{jkl}\,\bigl\| \pi_i^{-1}(p_{jkl}, i_k) - \pi_u(p_j, e_l, r_k, i_k) \bigr\|^2 ,
$$

where $\pi_u$ projects world points to the undistorted image plane and $\pi_i^{-1}$ maps pixel points back to it by inverting the pixel transform, optionally the tilt homography, and then applying the distortion map. Because both distortion models are written distorted to undistorted, no root finding is needed even for the polynomial model, and cameras with different distortion models can be mixed. Minimisation is by sparse Levenberg-Marquardt.

Initialisation: $s_x, s_y$ from the camera data sheet; $c$ or $m$ from the lens; $d$ from the exit-pupil distance if the manufacturer gives it, otherwise, for perspective lenses, $d = m_p c$ with $m_p$ estimated by eye; for object-side telecentric lenses the initial $d$ is roughly the flange focal distance; $\tau, \rho$ from the Scheimpflug principle; principal point at the image centre; distortion coefficients zero; object poses inferred from the ellipse shapes. For perspective tilt lenses the initial $d$ can usually be set to the initial $c$. The paper states that the initial values need only be within a relatively large factor of the true ones, typically more than 5.

One further step, bias removal for circular marks, extends Heikkilä's correction to distortion bias before a final recalibration; this page does not cover it.

# Implementation

A Rust sketch of the perspective-in-image-space tilt homography $H_p$ and the division model, with no external crates. It applies the pipeline from the lens-distortion step onwards: a point on the untilted plane is distorted with the closed-form inverse, then tilted.

```rust
/// Tilt homography H_p for a lens perspective in image space.
/// `rho`, `tau` in radians with 0 <= tau < pi/2 (singular at pi/2); `d` > 0 is the exit-pupil distance (m).
/// Maps the untilted image plane (metres) to the tilted sensor plane.
fn tilt_homography_perspective(rho: f64, tau: f64, d: f64) -> [[f64; 3]; 3] {
    let (cr, sr) = (rho.cos(), rho.sin());
    let (ct, st) = (tau.cos(), tau.sin());
    [
        [cr * cr * ct + sr * sr, cr * sr * (ct - 1.0), 0.0],
        [cr * sr * (ct - 1.0), sr * sr * ct + cr * cr, 0.0],
        [sr * st / d, -cr * st / d, ct],
    ]
}

/// Apply a homography to (x, y) and dehomogenise.
fn apply(h: &[[f64; 3]; 3], (x, y): (f64, f64)) -> (f64, f64) {
    let w = h[2][0] * x + h[2][1] * y + h[2][2];
    (
        (h[0][0] * x + h[0][1] * y + h[0][2]) / w,
        (h[1][0] * x + h[1][1] * y + h[1][2]) / w,
    )
}

/// Division model, distorted -> undistorted.
fn undistort_division(kappa: f64, (xd, yd): (f64, f64)) -> (f64, f64) {
    let s = 1.0 + kappa * (xd * xd + yd * yd);
    (xd / s, yd / s)
}

/// Division model, undistorted -> distorted (closed-form inverse).
/// Valid for 4*kappa*r_u^2 <= 1 (returns NaN beyond when kappa > 0); it inverts undistort_division only for |kappa|*r_d^2 < 1 (for kappa < 0, undistort_division has a pole at r_d^2 = -1/kappa).
fn distort_division(kappa: f64, (xu, yu): (f64, f64)) -> (f64, f64) {
    let f = 2.0 / (1.0 + (1.0 - 4.0 * kappa * (xu * xu + yu * yu)).sqrt());
    (f * xu, f * yu)
}
```

With $\tau = 0$ the matrix reduces to the identity, which is a quick sanity check.

# Remarks

- **Degeneracies.** The paper proves or reports several, each tied to a lens type.
  - All models (Remark 1): $c$ or $m$, $s_x$ and $s_y$ are functionally dependent and cannot all be determined, so $s_y$ is kept at the value the user specifies (the sensor's vertical pixel pitch).
  - A perspective-in-image-space lens with no tilt (Corollary 1, Remark 6): $d$ cannot be determined at $\tau = 0$, and the smaller $\tau$, the less precisely $d$ is determined. The standard perspective model should be used when there is no tilt.
  - A perspective-in-image-space lens tilted about the horizontal or vertical axis, $\rho \in \{0, \pi/2, \pi, 3\pi/2\}$ (Proposition 5): $\tau$, $d$, $s_x$ and $s_y$ cannot be determined uniquely; it is resolved if the pixel aspect ratio is known. It persists when $s_y$ is fixed (Remark 11), so $s_y$ should be excluded from calibration for such tilts (Remark 14). The paper calls this the image-space analogue of the Sturm-Maybank single-image degeneracy (Remark 15).
  - Image-side and bilateral telecentric tilt lenses (Proposition 6): $c$ or $m$, $\rho$, $\tau$, $s_x$ and $s_y$ cannot be determined uniquely, even with $s_y$ fixed; it is resolved if $s_x$ is known. The calibration excludes $s_x$ automatically.
  - Orthographic tilt (Proposition 3, Remark 9): $H_o(\rho, -\tau) = H_o(\rho, \tau)$ and $H_o(\rho + \pi, \tau) = H_o(\rho, \tau)$, so the tilt is not unique even for $\tau > 0$. Calibration usually converges to the half-space of the initial $\rho$.
  - Perspective homography (Proposition 4, Remark 10): for $0 \le \tau < \pi/2$, $0 \le \rho < 2\pi$ and $d > 0$ there are no such degeneracies.
  - Telecentric object space: the principal point is undeterminable without distortion (Remark 2); a planar object seen by one telecentric camera has a twofold rotation ambiguity, for example $\alpha = 20°$ looks the same as $\alpha = -20°$ (Remark 5). The pose translation $t_z$ cannot be determined (it is fixed at 1 m), and relative camera translations are only defined after normalising the camera origins onto a 1 m sphere (Remark 4).

  Configuration-dependent degeneracies must be handled by the user; generic ones are excluded automatically.
- **Prior tilt models.** Kumar and Ahuja's [generalized radial alignment constraint](/atlas/kumar-generalized-rac) is listed by the paper among the approaches that do not model different ray angles in object and image space.
- **Pupil magnification in practice.** The paper reports $m_p$ of about 0.3 for a Sigma 150 mm F2.8 macro lens near minimum object distance, and about 3 for a Cosmicar/Pentax C1614-M 16 mm lens. For one 50 mm macro lens it is so close to 1 that a traditional tilt model suffices.

# Reported accuracy

- **Synthetic, bias removal (Table 1).** A 20 MP camera with Canon EOS 6D sensor specifications and a 17 mm tilt/shift lens; 16 images with the object tilted up to $45°$; control-point diameter 60 to 330 px. Ground truth: $c = 0.024$ m, $d = 0.05$ m, $\tau = 15°$, $\rho = 30°$, $s_x = s_y = 6.55\,\mu$m/px. For $\kappa = +500$ the RMS error falls from 0.074351 px (biased control points) to 0.002860 px (bias removed), and $\tau$ goes from 14.99723759° to 15.00000603°. The paper states that bias removal reduces the relative errors by 2 to 4 orders of magnitude in this example.
- **Real lens, perspective tilt model (Table 2).** A Nikon D3 with a Sigma 150 mm F2.8 macro lens on a bellows, $s_x = s_y = 8.45\,\mu$m/px. With the lens tilted by $\tau$ of about $6°$ about $\rho$ of about $90°$, the perspective tilt model reaches an RMS error of 0.14296 px; the equal-ray-angle model with $s_x$ fixed reaches 0.66399 px. At a tilt of about $0°$ the fitted $d$ converges to an arbitrary value (0.000765 m) with RMS 0.12552 px, as the degeneracy predicts.
- **Real lens, image-side telecentric (Table 3).** A Nikon PC-E Nikkor 24 mm f/3.5D converged to $d \ge 10^{60}$ m when fitted as a perspective tilt lens, so it was modelled as image-side telecentric. Tilted at about $6°$ and $\rho$ of about $270°$, the RMS error is 0.17466 px against 0.43223 px for the equal-ray-angle model with $s_x$ fixed.
- **Object-side telecentric lenses (Table 4).** On a custom tilt housing with $s_x = s_y = 6.0\,\mu$m/px, the division model and a tilt of about $14°$ about the vertical axis, a Vicotar T201/0.19 gave RMS 0.03742 px and a V.S. Technologies L-VS-TC017 gave 0.12973 px.

# References

1. C. Steger. *A Comprehensive and Versatile Camera Model for Cameras with Tilt Lenses.* International Journal of Computer Vision 123:121-159, 2017. [PDF](https://link.springer.com/content/pdf/10.1007%2Fs11263-016-0964-8.pdf)
2. J. Heikkilä. *Geometric Camera Calibration Using Circular Control Points.* IEEE TPAMI 22(10), 2000.
