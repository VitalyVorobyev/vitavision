---
title: "Mei–Rives Omnidirectional Camera Calibration"
date: 2026-12-13
summary: "Calibrate a central catadioptric, wide-angle or spherical-mirror camera from a few planar-grid views with the unified sphere projection model plus radial and tangential distortion, initialised from four clicked grid corners and refined by non-linear least squares."
tags: ["camera-model"]
domain: calibration
tasks: [camera-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pinhole-camera-model, camera-distortion-models, bundle-adjustment]
failureModes: []
sources:
  primary: mei2007-omnidirectional
  notes: |
    Page follows the ICRA 2007 paper: §II unified projection (Eq. 1-2,
    Tables I-II), §III distortion and camera stages (Eq. 4-7), §IV-V
    initialisation and calibration steps (Eq. 9-12), §VI experiments.
    The paper's 18-parameter vector is 7 extrinsic + 1 mirror + 5
    distortion + 5 generalised-camera parameters.
---

# Goal

Estimate the intrinsic parameters of a single-viewpoint omnidirectional camera (parabolic or hyperbolic catadioptric sensor, wide-angle lens, or approximately central spherical-mirror sensor) and the pose of each calibration grid, from several images of a planar grid with known square size. The model is the unified sphere projection with a mirror parameter $\xi$, followed by radial and tangential distortion in the normalised plane and a generalised camera matrix. The mirror parameters need not be known. The input per image is four clicked grid corners, optionally a mirror centre and border point, and the grid corners subsequently refined at subpixel level; the output is the 11 intrinsic parameters ($\xi$, five distortion coefficients, five generalised-camera parameters) and the 7 extrinsic parameters of each grid, jointly minimising pixel reprojection error.

# Algorithm

Let $X$ be a 3-D point in the mirror frame, $\xi$ the mirror parameter, $(k_1,\dots,k_5)$ the distortion coefficients, $\alpha$ the skew, $\gamma_1,\gamma_2$ the generalised focal lengths, and $(u_0,v_0)$ the principal point.

:::definition[Unified projection]
$X$ is projected onto the unit sphere, the origin is shifted along the optical axis by $\xi$, and the shifted point is projected onto the normalised plane:

$$
X_s = \frac{X}{\|X\|} = (X_s, Y_s, Z_s), \qquad m = \Bigl(\frac{X_s}{Z_s+\xi},\ \frac{Y_s}{Z_s+\xi},\ 1\Bigr) = h(X_s).
$$
:::

:::definition[Generalised camera matrix]
The normalised point is mapped to pixels by

$$
K = \begin{bmatrix} \gamma_1 & \gamma_1\alpha & u_0 \\ 0 & \gamma_2 & v_0 \\ 0 & 0 & 1 \end{bmatrix}, \qquad \gamma_i = f_i\,\eta .
$$

The focal length $f_i$ and the mirror factor $\eta$ cannot be estimated independently, so only $\gamma_i$ is estimated. $\alpha$ models skew; $\gamma_1 \neq \gamma_2$ models the aspect ratio.
:::

:::definition[Lifting]
For a normalised-plane point $(x,y)$ the inverse of $h$ is

$$
h^{-1}(m) = \Bigl[\ s\,x,\ \ s\,y,\ \ s-\xi\ \Bigr]^T, \qquad s = \frac{\xi + \sqrt{1+(1-\xi^2)(x^2+y^2)}}{x^2+y^2+1}.
$$
:::

Table I lists $\xi$ and $\eta$ per mirror type, where $d$ is the distance between the mirror's focal points and $4p$ its latus rectum (Table I).

| Mirror | $\xi$ | $\eta$ |
|---|---|---|
| Parabola | $1$ | $-2p$ |
| Hyperbola | $\dfrac{d}{\sqrt{d^2+4p^2}}$ | $\dfrac{-2p}{\sqrt{d^2+4p^2}}$ |
| Ellipse | $\dfrac{d}{\sqrt{d^2+4p^2}}$ | $\dfrac{2p}{\sqrt{d^2+4p^2}}$ |
| Planar | $0$ | $-1$ |

The mirror equations of Table II use $a = \tfrac12\bigl(\sqrt{d^2+4p^2} \pm 2p\bigr)$ and $b = \sqrt{p\bigl(\sqrt{d^2+4p^2} \pm 2p\bigr)}$, with the sign $-$ for a hyperbola and $+$ for an ellipse. For a wide-angle lens $\xi$ has no simple interpretation. With $\xi = 1$ the unified model coincides with the division model for fisheye lenses.

:::definition[Distortion and camera stages]
Distortion acts on the normalised point $(x,y)$ after the mirror map, with $\rho^2 = x^2+y^2$. The model assumes the mirror–camera assembly errors are small: misalignment between mirror and camera, and the distortion of a telecentric lens in parabolic sensors, are absorbed into these distortion terms rather than modelled explicitly.

$$
\begin{aligned}
L(\rho) &= 1 + k_1\rho^2 + k_2\rho^4 + k_5\rho^6, \\
\delta &= \begin{bmatrix} 2k_3\,xy + k_4(\rho^2 + 2x^2) \\ k_3(\rho^2 + 2y^2) + 2k_4\,xy \end{bmatrix}, \\
(x_d, y_d) &= L(\rho)\,(x,y) + \delta, \\
\text{pixel} &= \begin{bmatrix} \gamma_1(x_d + \alpha\,y_d) + u_0 \\ \gamma_2\,y_d + v_0 \end{bmatrix}.
\end{aligned}
$$

The paper states $L$ and $\delta$ (Eq. 4–5) but not their composition; the form above is the standard one of the five-parameter model it cites (Heikkilä–Silvén).

Applying distortion before the collineation induced by $\eta$ is equivalent, since it is only a change of variable.
:::

:::definition[Parameter vector and cost]
$V = [V_1\ V_2\ V_3\ V_4]$ with extrinsics $V_1$ (quaternion and translation, 7), mirror parameter $V_2 = \xi$ (1), distortion $V_3 = [k_1,\dots,k_5]$ (5) and generalised camera $V_4 = [\alpha,\gamma_1,\gamma_2,u_0,v_0]$ (5): 18 parameters in total. With $G$ the composition of grid transform, mirror map, distortion and camera, $g_i$ the grid points and $e_i$ the observed pixels,

$$
F(x) = \tfrac12 \sum_i \bigl\|G(V, g_i) - e_i\bigr\|^2 .
$$
:::

:::definition[Generalised focal length from a line image]
At $\xi=1$ the image of a 3-D line lies on a conic whose constraint, in pixel coordinates $(u_c,v_c)$ relative to the principal point, is

$$
n_x u_c + n_y v_c + \frac{a}{2} - \frac{b}{2}\,(u_c^2+v_c^2) = 0, \qquad a = \gamma n_z,\ \ b = \frac{n_z}{\gamma}.
$$

Stacking $n \geq 4$ points gives an $n\times 4$ matrix $P$ with rows $[\,u_{c},\ v_{c},\ \tfrac12,\ -\tfrac12(u_c^2+v_c^2)\,]$. With $c$ the right singular vector of the smallest singular value: $t = c_1^2 + c_2^2 + c_3c_4$ (required $t>0$), $d=\sqrt{1/t}$, $n_x = c_1 d$, $n_y = c_2 d$, $n_z=\sqrt{1-n_x^2-n_y^2}$, $\gamma = c_3 d / n_z$.
:::

:::algorithm[Mei–Rives calibration]
::input[Several images of a planar grid with known square size; four clicked corners per grid; optionally a mirror centre and border point; at least four clicked points on a non-radial line image.]
::output[Intrinsics $V_2, V_3, V_4$ (11 parameters) and the extrinsics $V_1$ (7 parameters) of each grid.]

1. Initialise $k_1,\dots,k_5\approx 0$, $\alpha\approx 0$, $\gamma_1\approx\gamma_2$ and $\xi=1$.
2. Initialise the principal point $(u_0,v_0)$ from the mirror border (circle fit by random sampling and medians) or, without a visible border, from the image centre.
3. Estimate $\gamma$ from at least four points on a non-radial line image by the SVD above. The line must not be radial: a radial line image passes through the principal point, has $n_z = 0$ and leaves $\gamma$ undetermined, so lines with $n_z$ close to zero are rejected.
4. Estimate the extrinsics of each grid from its four clicked corners, reproject the full grid, and refine each reprojected corner at subpixel level by fitting a saddle point (hyperbolic paraboloid) $F(x,y)=ax^2+bxy+cy^2+dx+ey+f$, whose stationary point solves $2ax+by+d=0$, $bx+2cy+e=0$.
5. Minimise $F$, summed over all grids, over the 11 intrinsic parameters and the 7 extrinsic parameters of every grid, for example by Levenberg–Marquardt.
:::

# Implementation

Forward projection with $\xi$, the five distortion coefficients and the generalised camera, and the closed-form lifting for the distortion-free case, in Rust:

```rust
/// Intrinsics: xi, distortion [k1, k2, k3, k4, k5], camera [alpha, g1, g2, u0, v0].
pub struct Omni {
    pub xi: f64,
    pub k: [f64; 5],
    pub cam: [f64; 5],
}

/// Forward projection: 3D point in the mirror frame -> pixel.
/// Valid for points with z_s + xi > 0; no visibility check is made.
pub fn project(m: &Omni, p: [f64; 3]) -> [f64; 2] {
    let n = (p[0] * p[0] + p[1] * p[1] + p[2] * p[2]).sqrt();
    let (xs, ys, zs) = (p[0] / n, p[1] / n, p[2] / n); // unit sphere
    let (x, y) = (xs / (zs + m.xi), ys / (zs + m.xi)); // normalised plane
    let r2 = x * x + y * y;
    let l = 1.0 + m.k[0] * r2 + m.k[1] * r2 * r2 + m.k[4] * r2 * r2 * r2; // Eq. (4)
    let dx = 2.0 * m.k[2] * x * y + m.k[3] * (r2 + 2.0 * x * x); // Eq. (5)
    let dy = m.k[2] * (r2 + 2.0 * y * y) + 2.0 * m.k[3] * x * y;
    let (xd, yd) = (l * x + dx, l * y + dy);
    let [alpha, g1, g2, u0, v0] = m.cam;
    [g1 * (xd + alpha * yd) + u0, g2 * yd + v0] // Eq. (6)
}

/// Lifting (distortion-free): pixel -> point on the unit sphere, Eq. (2).
/// Inverse of `project` (zero distortion) for points with z_s > -min(xi, 1/xi); for xi > 1 the square-root argument is negative, and the result NaN, when x^2 + y^2 > 1/(xi^2 - 1).
pub fn lift(m: &Omni, u: [f64; 2]) -> [f64; 3] {
    let [alpha, g1, g2, u0, v0] = m.cam;
    let y = (u[1] - v0) / g2;
    let x = (u[0] - u0) / g1 - alpha * y;
    let r2 = x * x + y * y;
    let s = (m.xi + (1.0 + (1.0 - m.xi * m.xi) * r2).sqrt()) / (r2 + 1.0);
    [s * x, s * y, s - m.xi]
}
```

# Remarks

- The paper reports that the sensor was calibrated even when the mirror parameters used during corner extraction were wrong by 40 %: the share of correctly extracted points fell from 99.7 % (0 % error in $(\xi,\eta)$) to 76 % (40 % error).
- The single-viewpoint assumption holds exactly for the parabolic and hyperbolic sensors. A spherical mirror is not single-viewpoint and is handled by approximation; the mirror-border extraction was not effective on it, so the image centre initialised the principal point.
- The paper states that approaches based on polynomial approximation of the projection are impractical, because initial values are hard to obtain and every grid point must be selected by hand, and that such polynomials are often valid only locally and approximate the projection poorly near the image edges. It reports no experimental comparison.
- Distortion matters unequally by sensor. On the parabolic sensor with a telecentric lens the mean absolute error was $[0.18, 0.31]$ px with distortion and $[0.74, 0.82]$ px without; on the hyperbolic sensor it rose only from $[0.29, 0.30]$ to $[0.31, 0.31]$ px.
- Reported experiments (mean absolute pixel error, initial to final): parabolic S80 mirror with telecentric lens, 2048 × 1016 px, 5 × 7 grid of 42 mm squares, $[1.92, 2.02]$ to $[0.18, 0.31]$ px; hyperbolic mirror, 800 × 600 px, 7 × 9 grid of 30 mm squares, 6 images, $\xi = 0.780$, $[1.02, 1.24]$ to $[0.29, 0.30]$ px; wide-angle lens (about 70°), 320 × 240 px, 21 images, $\xi = 1.40$, $[0.73, 0.69]$ to $[0.13, 0.14]$ px, with $\gamma$ moving from 448 to $[635.91, 641.02]$; spherical-mirror webcam setup, 352 × 264 px, 7 images, $\xi = 0.945$, $[0.65, 0.62]$ to $[0.16, 0.15]$ px, with an error distributed uniformly over the image.
- Choosing between this method and Scaramuzza's polynomial model: see [When to choose Scaramuzza over Mei-Rives](/atlas/scaramuzza-omni-calibration#when-to-choose-scaramuzza-over-mei-rives).
- The unified-model theory is taken from the cited Geyer–Daniilidis and Barreto–Araujo works; the contribution here is the distortion stage, the initialisation, and the calibration procedure.

# References

1. C. Mei, P. Rives. *Single view point omnidirectional camera calibration from planar grids.* IEEE International Conference on Robotics and Automation (ICRA), 2007. [HAL PDF](https://inria.hal.science/hal-00767674v1/file/omni_calib.pdf)
