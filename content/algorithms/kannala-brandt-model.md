---
title: "Kannala–Brandt Generic Camera Model"
date: 2026-09-15
summary: "Single projection and planar-pattern calibration model spanning conventional, wide-angle, and fish-eye lenses, built on an odd-power polynomial in the incidence angle that stays finite as the field of view approaches and exceeds 180 degrees."
tags: ["camera-model"]
domain: calibration
tasks: [camera-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
quality: canonical
prerequisites: [pinhole-camera-model, camera-distortion-models, homography]
failureModes: []
relations:
  - type: compared_with
    target: scaramuzza-omni-calibration
    confidence: medium
    caution: "Same year, different fit: polynomial in incidence angle vs Taylor polynomial in image radius."
sources:
  primary: kannala2006-generic
  references:
    - zhang2000-flexible
    - scaramuzza2006-omni
  notes: |
    §II-A pinhole model $r=f\tan\theta$ (Eq. 1) diverges as $\theta\to\pi/2$;
    classical fish-eye projections stereographic $r=2f\tan(\theta/2)$
    (Eq. 2), equidistant $r=f\theta$ (Eq. 3), equisolid-angle
    $r=2f\sin(\theta/2)$ (Eq. 4), orthogonal $r=f\sin\theta$ (Eq. 5) are all
    approximated to sub-pixel accuracy over their working range by the odd-power polynomial $r(\theta)=k_1\theta+k_2\theta^3
    +\dots+k_5\theta^9$ (Eq. 6), truncated to 5 terms. §II-B full model
    $P_c$ (Eq. 12): radially symmetric mapping $F$ (Eq. 7) plus asymmetric
    radial/tangential distortion $\Delta_r,\Delta_t$ (Eqs. 8-9, 7
    params each) plus affine pixel map $A$ (Eq. 11) — 23 parameters total
    ($p_{23}$); reduced variants $p_9$ (radial+affine, 9 params) and $p_6$
    (2-term radial+affine, 6 params). §II-C backward model $D^{-1}$ via
    first-order Taylor approximation (Eqs. 14-16). §IV-A 4-step Zhang-style
    calibration: (1) initialise $k_1,k_2$ and affine params; (2) per-view
    homography from sphere back-projection; (3) SVD-orthogonalised
    extrinsics; (4) Levenberg-Marquardt joint refinement (Eq. 18). §IV-B
    centroid-correction integral (Eq. 19) for circular control points.
    Table I: Mičušík $M1$/$M2$ two-parameter fish-eye models reach up to
    69-90px (M1) and 13px (M2; 9.7px on orthogonal) approximation error vs
    0.1px/0.0px for the five-term polynomial $P_9$. Table II/III RMS residuals across Cosmicar/Sony/Watec/
    ORIFL190-3 lenses for $p_6$/$p_9$/$p_{23}$ vs Heikkilä's $\delta_8$.
    §V-C centroid-correction bias 0.45px without correction; backward-model
    error $10^{-3}$-$10^{-5}$ px, 40 to 9000 times below the $p_{23}$ residual.
---

# Goal

Compute a single projection model and calibration procedure that spans conventional (narrow-angle), wide-angle, and fish-eye lenses — including fields of view at and beyond 180° — from views of a planar calibration pattern alone. Input: pixel coordinates of circular control points at known planar positions, observed in $N$ views. Output: a forward model $P_c$ mapping a 3-D ray direction to pixel coordinates, and a backward model $P_c^{-1}$ mapping pixel coordinates back to a ray direction. The model is a central (single-viewpoint) camera model: rays are directions from a single projection centre. The defining property is an odd-power polynomial in the incidence angle $\theta$ (the angle between the principal axis and the incoming ray) that stays finite as $\theta \to \pi/2$, a regime where the pinhole model with additive distortion terms diverges outright.

# Algorithm

Let $\theta$ denote the incidence angle between the principal axis and an incoming ray, and $\phi$ the azimuth angle around the axis. Let $r$ denote the image-plane radius. Let $\Phi = (\theta, \phi)^T$ denote a ray direction; in the camera frame, with $Z$ along the principal axis, it is the unit vector $(\sin\theta\cos\phi, \sin\theta\sin\phi, \cos\theta)^T$. Let $(x, y)^T$ denote image coordinates on the sensor plane relative to the principal point, in the same length unit as $r$ and the focal length $f$ (the paper calls them normalised), and $(u, v)^T$ pixel coordinates. Let $m_u, m_v$ denote the number of pixels per unit distance in the horizontal and vertical directions and $(u_0, v_0)$ the principal point.

The pinhole projection $r = f\tan\theta$ (Eq. 1) diverges as $\theta \to \pi/2$; classical fish-eye lenses instead approximately follow one of several closed-form alternatives — stereographic $r = 2f\tan(\theta/2)$, equidistant $r = f\theta$, equisolid-angle $r = 2f\sin(\theta/2)$, or orthogonal $r = f\sin\theta$. Rather than selecting one of these per lens type, all five (including the pinhole) are approximated to sub-pixel accuracy over their working range by a single odd-power polynomial:

:::definition[Generic radial projection]
$$
r(\theta) = k_1\theta + k_2\theta^3 + k_3\theta^5 + k_4\theta^7 + k_5\theta^9,
$$

truncated to 5 terms, sufficient for sub-pixel approximation of all five reference projections. $r(\theta)$ is assumed monotonically increasing on $[0, \theta_\mathrm{max}]$, so recovering $\theta$ from a measured $r$ requires numerically rooting a 9th-order polynomial and selecting the real root in range.
:::

:::definition[Radially symmetric mapping]
$$
F(\Phi) = (x, y)^T = r(\theta)\,(\cos\phi, \sin\phi)^T.
$$
:::

Real lenses deviate from radial symmetry through decentering and tilted elements. Two additional terms, separable in $\theta$ and $\phi$, are added:

:::definition[Asymmetric distortion]
$$
\begin{aligned}
\Delta_r(\theta,\phi) &= (l_1\theta+l_2\theta^3+l_3\theta^5)(i_1\cos\phi+i_2\sin\phi+i_3\cos2\phi+i_4\sin2\phi), \\
\Delta_t(\theta,\phi) &= (m_1\theta+m_2\theta^3+m_3\theta^5)(j_1\cos\phi+j_2\sin\phi+j_3\cos2\phi+j_4\sin2\phi),
\end{aligned}
$$

each with 7 parameters. With the radial and tangential unit vectors $u_r(\phi) = (\cos\phi, \sin\phi)^T$ and $u_\phi(\phi) = (-\sin\phi, \cos\phi)^T$, the distorted coordinates are $x_d = r(\theta)u_r(\phi) + \Delta_r u_r(\phi) + \Delta_t u_\phi(\phi)$, and pixel coordinates follow from the affine map $\begin{bmatrix}u\\v\end{bmatrix} = \begin{bmatrix}m_u&0\\0&m_v\end{bmatrix}x_d + \begin{bmatrix}u_0\\v_0\end{bmatrix}$.
:::

Combining the radial polynomial, the asymmetric terms, and the affine map gives the full forward model with **23 parameters** ($p_{23}$): 5 radial ($k_1,\dots,k_5$) plus 7+7 asymmetric plus 4 affine. Two reduced variants — $p_9$ (radial + affine only, 9 parameters, no asymmetric distortion) and $p_6$ (2-term radial + affine, 6 parameters) — trade capacity for robustness against overfitting when control points do not cover the full image. The parameters share one scale: multiplying all $k_i$ by a constant and dividing $m_u, m_v$ by it leaves the pixel coordinates unchanged, so $p_9$ has 8 degrees of freedom.

:::definition[Backward model]
Undo the affine map to get $x_d$, remove the asymmetric shift to get $x$, then take $\phi$ from the direction of $x$ and $\theta$ from $r(\theta) = \lVert x \rVert$. Without asymmetric terms $x = x_d$. Otherwise, with the shift $S(\Phi) = \Delta_r u_r(\phi) + \Delta_t u_\phi(\phi)$ and $\Phi_d = F^{-1}(x_d)$, a first-order Taylor expansion around $x_d$ gives

$$
x \simeq x_d - \Bigl(I + \frac{\partial S}{\partial \Phi}(\Phi_d)\Bigl[\frac{\partial F}{\partial \Phi}(\Phi_d)\Bigr]^{-1}\Bigr)^{-1} S(\Phi_d).
$$
:::

:::algorithm[Kannala–Brandt calibration]
::input[Images $\{I_i\}_{i=1}^N$ of a planar pattern with circular control points at known positions; nominal manufacturer projection (for initialisation); a chosen model variant ($p_6$, $p_9$, or $p_{23}$).]
::output[Radial coefficients $k_1,\dots,k_5$; optional asymmetric-distortion coefficients; affine parameters $m_u, m_v, u_0, v_0$; per-view rotations $R_j$ and translations $t_j$ mapping pattern coordinates to camera coordinates.]

1. Initialise $k_1, k_2$ by fitting $r = k_1\theta + k_2\theta^3$ to the nominal manufacturer projection; initialise $m_u, m_v, u_0, v_0$ from the observed circular image boundary or, for full-frame lenses, from the image center and pixel pitch. For a circular image, an ellipse with semi-axes $a, b$ (pixels) fitted to its boundary gives $m_u = a / r_\mathrm{max}$, $m_v = b / r_\mathrm{max}$ with $r_\mathrm{max} = k_1\theta_\mathrm{max} + k_2\theta_\mathrm{max}^3$, and its centre gives $(u_0, v_0)$.
2. Back-project each observed point onto the unit sphere by undoing the affine map, solving $\theta$ from $k_2\theta^3 + k_1\theta - r = 0$, and forming the unit vector defined above (the paper prints its first two components in the opposite order, which does not match its own $F$), then compute a per-view homography $H_j$ between sphere points and the planar pattern by a linear algorithm with data normalisation, refined by minimising the angle between predicted and back-projected unit vectors.
3. Extract the initial pose from the columns $h_1, h_2, h_3$ of $H_j$, which equals $[r_1\;r_2\;t_j]$ up to scale because the sphere points are already calibrated rays, then orthogonalise $R_j = [r_1\;r_2\;r_3]$ by SVD:

   $$
   \lambda = \pm\frac{1}{\lVert h_1 \rVert}, \quad
   r_1 = \lambda h_1, \quad r_2 = \lambda h_2, \quad r_3 = r_1 \times r_2, \quad t_j = \lambda h_3.
   $$

   Take the sign for which the vectors $\lambda H_j \tilde x_p$, with $\tilde x_p$ the homogeneous pattern points, have positive scalar products with the back-projected unit vectors. The paper's rule $\lambda = \operatorname{sign}(H_{33})/\lVert h_1 \rVert$, which requires a positive depth $t_z$, fails when the pattern origin lies more than $90^\circ$ off the optical axis.

4. Set the parameters not yet estimated to zero, then jointly refine all internal and external parameters by Levenberg-Marquardt minimisation of the total squared reprojection error $\sum_{j=1}^N\sum_{i=1}^M d(m_j^i, \hat m_j^i)^2$. If the asymmetric terms are used, start one factor of each product in Eqs. 8-9 at small non-zero values, for example $l = m = 0$ with $i, j \neq 0$: when both factors are zero, as in the paper's initialisation, all their derivatives vanish and the solver cannot move them. For circular control points, the modelled point $\hat m$ in the cost is the projected-circle centroid computed by numerical integration over the circle (definition below, Eq. 19), not the projection of the circle center: centroids of projected circles are not the projections of the true circle centers under a nonlinear model.
:::

:::definition[Projected-circle centroid]
For a control circle with centre $(X_0, Y_0)$ and radius $\rho_0$, parameterise its interior by $X(\varrho, \alpha) = (X_0 + \varrho\sin\alpha, Y_0 + \varrho\cos\alpha, 0)^T$, let $\hat m(\varrho, \alpha)$ be the projection of $X(\varrho, \alpha)$ and $J$ its $2 \times 2$ Jacobian. The centroid is

$$
\hat m = \frac{\int_0^{\rho_0}\!\int_0^{2\pi} \hat m(\varrho, \alpha)\,|\det J(\varrho, \alpha)|\,d\alpha\,d\varrho}{\int_0^{\rho_0}\!\int_0^{2\pi} |\det J(\varrho, \alpha)|\,d\alpha\,d\varrho}.
$$
:::

# Implementation

The radially symmetric model $p_9$ in Rust: forward projection of a camera-frame point, numerical inversion of $r(\theta)$ by Newton's method (one way to find the root the paper selects), and back-projection to a unit ray:

```rust
/// Forward radial projection r(theta) = k1*theta + k2*theta^3 + ... + k5*theta^9.
fn r_of_theta(theta: f64, k: [f64; 5]) -> f64 {
    let t2 = theta * theta;
    let mut term = theta;
    let mut r = 0.0;
    for &ki in &k {
        r += ki * term;
        term *= t2; // advance theta -> theta^3 -> theta^5 -> ...
    }
    r
}

/// dr/dtheta, needed for the Newton inversion step.
fn dr_dtheta(theta: f64, k: [f64; 5]) -> f64 {
    let t2 = theta * theta;
    let mut term = 1.0;
    let mut deriv = 0.0;
    for (n, &ki) in k.iter().enumerate() {
        let power = 2 * n + 1;
        deriv += ki * power as f64 * term;
        term *= t2;
    }
    deriv
}

/// Invert r(theta) = r_target for theta via Newton's method (Eq. 6).
/// r(theta) is monotonic on [0, theta_max], so the root is unique there.
fn theta_from_r(r_target: f64, k: [f64; 5], theta0: f64, iters: usize) -> f64 {
    let mut theta = theta0;
    for _ in 0..iters {
        let residual = r_of_theta(theta, k) - r_target;
        let slope = dr_dtheta(theta, k).max(1e-12);
        theta -= residual / slope;
    }
    theta
}

/// Forward model: camera-frame point -> pixel. affine = [m_u, m_v, u0, v0].
/// atan2 keeps theta valid beyond 90 degrees, where z is negative.
fn project(p: [f64; 3], k: [f64; 5], affine: [f64; 4]) -> [f64; 2] {
    let rho = p[0].hypot(p[1]);
    let theta = rho.atan2(p[2]);
    let (cos_phi, sin_phi) = if rho > 0.0 { (p[0] / rho, p[1] / rho) } else { (1.0, 0.0) };
    let r = r_of_theta(theta, k);
    let [mu, mv, u0, v0] = affine;
    [mu * r * cos_phi + u0, mv * r * sin_phi + v0]
}

/// Backward model without asymmetric terms: pixel -> unit ray.
fn unproject(m: [f64; 2], k: [f64; 5], affine: [f64; 4]) -> [f64; 3] {
    let [mu, mv, u0, v0] = affine;
    let (x, y) = ((m[0] - u0) / mu, (m[1] - v0) / mv);
    let r = x.hypot(y);
    if r == 0.0 { return [0.0, 0.0, 1.0]; }
    let theta = theta_from_r(r, k, r / k[0], 20);
    [theta.sin() * x / r, theta.sin() * y / r, theta.cos()]
}
```

# Remarks

- Real-camera RMS reprojection residuals (conventional/wide-angle lenses): Heikkilä's $\delta_8$ model (skew-zero pinhole with four distortion parameters) reaches 0.061 px / 0.124 px; the 9-parameter $p_9$ variant reaches 0.055 px / 0.092 px despite lacking tangential terms; the full 23-parameter $p_{23}$ reaches 0.052 px / 0.057 px.
- Two-parameter fish-eye models (Mičušík's $M1$, $M2$) each fail on some projections ($M1$ on perspective and stereographic, $M2$ on orthogonal): $M1$'s approximation error reaches 69 px against the pinhole curve and 90 px against the stereographic curve, versus 0.1 px and 0.0 px for the five-term polynomial $P_9$ fitted to the same curves.
- The centroid-correction step is not optional at high accuracy: skipping it introduces a simulated 0.45 px RMS bias, larger than the reported real-data RMS residuals (0.089–0.146 px, Watec).
- The backward-model first-order Taylor approximation is negligible in practice: maximum back-project-then-reproject displacement is on the order of $10^{-3}$ to $10^{-5}$ px, 40 to 9000 times below the $p_{23}$ RMS residual of the same camera.
- Model-order selection ($p_6$ vs $p_9$ vs $p_{23}$) is a manual bias-variance trade-off: the full 23-parameter model can overfit systematic illumination-induced error when calibration images have poor corner coverage or non-uniform lighting.

## When to choose Kannala–Brandt over Scaramuzza

[Scaramuzza's omnidirectional calibration](/atlas/scaramuzza-omni-calibration) and Kannala–Brandt are same-year, independently developed generic lens models calibrated from planar-pattern views, with no paper-stated relation between them. Per the same-year tiebreaker, the broader-scope model hosts the comparison: Kannala–Brandt targets conventional, wide-angle, *and* fish-eye lenses under one parameterisation, while Scaramuzza's model is scoped to central omnidirectional cameras (catadioptric mirrors and fisheye lenses under a single-effective-viewpoint constraint).

| | Kannala–Brandt 2006 | Scaramuzza 2006 |
|---|---|---|
| Parameterisation | odd-power polynomial in incidence angle $\theta$ (Eq. 6) | Taylor polynomial in image radius $\rho''$: $f(\rho'')=a_0+a_2\rho''^2+\cdots$ |
| Lens scope | conventional, wide-angle, fish-eye up to and beyond 180° FOV | central catadioptric mirrors and fisheye lenses |
| Central-projection assumption | central (single projection centre) as well; the pinhole curve is approximated, not exactly contained | central-camera model, intended to hold approximately when the single viewpoint is not exact; $a_1=0$ from $f'(0)=0$ |
| Asymmetric distortion | optional 14-parameter generic radial and tangential terms (Eqs. 8-9) | not modelled (only an affine sensor-plane transform) |
| Model variants | $p_6$ / $p_9$ / $p_{23}$ (parameter-count trade-off) | single Taylor degree $N$, chosen by increment-and-stop ($N=4$ in the paper's simulation) |
| Calibration | homography-based initialisation with sphere back-projection, LM refinement, circular-marker centroid correction | linear extrinsic/intrinsic estimation, iterative image-center search, LM refinement |

Choose Kannala–Brandt when the sensor is a dioptric lens (no folding mirror) and asymmetric decentering distortion is expected to matter, or when circular calibration markers are used and centroid correction is needed to avoid the 0.45 px bias quantified above. Choose Scaramuzza when calibrating a catadioptric (mirror-based) omnidirectional camera, where the single-effective-viewpoint assumption applies directly and a fast-converging toolbox (roughly 3 seconds for the image-center search) is preferred.

# References

1. J. Kannala, S. S. Brandt. *A Generic Camera Model and Calibration Method for Conventional, Wide-Angle, and Fish-Eye Lenses.* IEEE Transactions on Pattern Analysis and Machine Intelligence 28(8):1335–1340, 2006. [PDF](https://web.archive.org/web/2018id_/http://www.ee.oulu.fi/~jkannala/calibration/Kannala_Brandt_calibration.pdf)
2. Z. Zhang. *A Flexible New Technique for Camera Calibration.* IEEE TPAMI 22(11):1330–1334, 2000.
3. D. Scaramuzza, A. Martinelli, R. Siegwart. *A Toolbox for Easily Calibrating Omnidirectional Cameras.* IEEE/RSJ IROS, 2006. [PDF](https://rpg.ifi.uzh.ch/docs/IROS06_scaramuzza.pdf)
