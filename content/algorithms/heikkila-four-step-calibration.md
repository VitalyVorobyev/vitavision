---
title: "Heikkilä–Silvén Four-Step Camera Calibration"
date: 2026-12-13
summary: "Calibrate a camera with radial and tangential distortion from a known 3-D target in four steps: DLT initialisation, nonlinear refinement, correction of the circular-control-point bias, and a fitted eight-parameter implicit inverse of the distortion."
tags: ["camera-model"]
domain: calibration
tasks: [camera-calibration]
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pinhole-camera-model, camera-distortion-models]
failureModes: []
sources:
  primary: heikkila1997-four-step
  references:
    - heikkila2000-circular
  notes: |
    Page follows Heikkilä and Silvén (CVPR 1997): forward model Eq. 2-6,
    objective Eq. 10, implicit inverse Eq. 21-24 on a 40 x 40 tie-point grid.
    Section "Later treatment" follows Heikkilä (TPAMI 2000), Sec. 2-5.
---

# Goal

Estimate the physical parameters of a camera — focal length $f$, scale factor $s_u$, principal point $(u_0, v_0)$, two radial coefficients $k_1, k_2$, two tangential coefficients $p_1, p_2$, and per-view extrinsics — from observed image coordinates of control points with known 3-D positions. The control points may be circular dots whose projections are larger than one pixel. In addition to the forward model, the procedure fits an empirical inverse (image-correction) model with eight coefficients $a_1, \ldots, a_8$ that maps distorted image coordinates to undistorted ones without iteration. The paper presents it as an extension of the two-step scheme (linear initial values, then nonlinear minimisation) attributed there to Weng 1992 and Melen 1994.

# Algorithm

Image coordinates $(u, v)$ are in pixels; camera-plane coordinates $(\tilde u, \tilde v)$ are in millimetres on the image plane. $D_u, D_v$ convert millimetres to pixels and are taken from camera and frame-grabber data sheets; their exact values are not needed because they are linearly dependent on $f$ and $s_u$.

:::definition[Forward model]
The pinhole projection gives $(\tilde u_i, \tilde v_i) = (f / z_i)(x_i, y_i)$ for a point $(x_i, y_i, z_i)$ in the camera frame. With $r_i^2 = \tilde u_i^2 + \tilde v_i^2$, the radial and tangential displacements are

$$
\begin{aligned}
\begin{bmatrix} \delta u^{(r)} \\ \delta v^{(r)} \end{bmatrix} &= \begin{bmatrix} \tilde u \\ \tilde v \end{bmatrix}\bigl(k_1 r^2 + k_2 r^4 + \cdots\bigr), \\
\begin{bmatrix} \delta u^{(t)} \\ \delta v^{(t)} \end{bmatrix} &= \begin{bmatrix} 2 p_1 \tilde u \tilde v + p_2 (r^2 + 2\tilde u^2) \\ p_1 (r^2 + 2\tilde v^2) + 2 p_2 \tilde u \tilde v \end{bmatrix},
\end{aligned}
$$

and the observed pixel coordinates are

$$
\begin{bmatrix} u \\ v \end{bmatrix} =
\begin{bmatrix} D_u s_u(\tilde u + \delta u^{(r)} + \delta u^{(t)}) \\ D_v(\tilde v + \delta v^{(r)} + \delta v^{(t)}) \end{bmatrix} +
\begin{bmatrix} u_0 \\ v_0 \end{bmatrix}.
$$
:::

With two radial coefficients this map is a fifth-order polynomial in $(\tilde u, \tilde v)$ and has no analytic inverse. Linear distortion (non-orthogonal image axes) is dropped, the paper arguing that it is typically negligible for modern CCD arrays.

:::definition[Nonlinear objective]
With $N$ control points, observed pixel coordinates $(U_i, V_i)$ and predicted $(u_i, v_i)$ from the forward model,

$$
F = \sum_{i=1}^{N} \bigl[(U_i - u_i)^2 + (V_i - v_i)^2\bigr].
$$

Eight intrinsic parameters ($f, s_u, u_0, v_0, k_1, k_2, p_1, p_2$) and six extrinsic parameters per view are estimated.
:::

:::definition[Implicit inverse model]
Let $(\tilde u', \tilde v') = ((u - u_0)/(D_u s_u),\ (v - v_0)/D_v)$ be the distorted coordinates in millimetres and $r'^2 = \tilde u'^2 + \tilde v'^2$. The undistorted coordinates are

$$
\begin{aligned}
\begin{bmatrix} \tilde u \\ \tilde v \end{bmatrix} &= \frac{1}{G}
\begin{bmatrix}
\tilde u' + \tilde u'(a_1 r'^2 + a_2 r'^4) + 2 a_3 \tilde u' \tilde v' + a_4 (r'^2 + 2\tilde u'^2) \\
\tilde v' + \tilde v'(a_1 r'^2 + a_2 r'^4) + a_3 (r'^2 + 2\tilde v'^2) + 2 a_4 \tilde u' \tilde v'
\end{bmatrix}, \\
G &= (a_5 r'^2 + a_6 \tilde u' + a_7 \tilde v' + a_8)\, r'^2 + 1.
\end{aligned}
$$

The coefficients $a_1, \ldots, a_4$ are the counterparts of $k_1, k_2, p_1, p_2$; $a_5, \ldots, a_8$ have no forward-model counterpart.
:::

## Procedure

:::algorithm[Four-step calibration]
::input[Observed image coordinates of $N$ control points in one or more views; their known 3-D coordinates; $D_u, D_v$.]
::output[Intrinsics $f, s_u, u_0, v_0, k_1, k_2, p_1, p_2$; per-view extrinsics; inverse-model coefficients $a_1, \ldots, a_8$.]

1. **Linear estimation.** Estimate the $3 \times 4$ DLT matrix from the control points, normalised either by $a_{34} = 1$ or by $a_{31}^2 + a_{32}^2 + a_{33}^2 = 1$; the first is singular when the true $a_{34}$ is near zero, the second is singularity free. Extract the physical parameters by Melen's decomposition (an RQ-based method that yields eleven parameters). The paper does not reproduce the parameter recovery and defers to Melen 1994. For a coplanar target the $3 \times 4$ matrix is singular and a $3 \times 3$ matrix with nine unknowns is used, so only a subset of the parameters is recoverable from one view.
2. **Nonlinear estimation.** Minimise $F$ over the full model, including radial and tangential distortion, by Levenberg–Marquardt, starting from the step 1 values. The paper warns that without proper initial values the search may stick in a local minimum, and that a coplanar target requires multiple views.
3. **Asymmetric-projection correction.** The centre of the ellipse into which a circle projects differs from the projection of the circle's centre. Using the step 2 parameters, compute the offset between the two for every circular control point (Eq. 11-17) and correct the observed centres, then re-estimate the parameters. The step is not iterated: the paper judges the remaining error small enough that no further iterations are needed. The paper notes that the re-estimated parameters are not optimal in a least-squares sense; including the correction in the camera model would be optimal but slows convergence considerably.
4. **Image correction.** Using the step 3 parameters, generate a dense grid of tie-points covering the image and a small margin outside it. Compute their distorted positions with the forward model. Fit $a_1, \ldots, a_8$ by linear least squares, $\hat p = (T^\top T)^{-1} T^\top e$ (Eq. 24). Interpolate for arbitrary $(u, v)$.
:::

# Implementation

The forward model and the implicit inverse, for coordinates in millimetres on the image plane:

```rust
/// Forward model, Eq. 4-5: ideal (u, v) in mm -> distorted (u', v').
fn distort(u: f64, v: f64, k: [f64; 2], p: [f64; 2]) -> (f64, f64) {
    let r2 = u * u + v * v;
    let rad = k[0] * r2 + k[1] * r2 * r2;
    (
        u + u * rad + 2.0 * p[0] * u * v + p[1] * (r2 + 2.0 * u * u),
        v + v * rad + p[0] * (r2 + 2.0 * v * v) + 2.0 * p[1] * u * v,
    )
}

/// Implicit inverse model, Eq. 21-22: distorted (u', v') in mm -> ideal (u, v).
fn correct(ud: f64, vd: f64, a: [f64; 8]) -> (f64, f64) {
    let r2 = ud * ud + vd * vd;
    let g = (a[4] * r2 + a[5] * ud + a[6] * vd + a[7]) * r2 + 1.0;
    let rad = a[0] * r2 + a[1] * r2 * r2;
    (
        (ud + ud * rad + 2.0 * a[2] * ud * vd + a[3] * (r2 + 2.0 * ud * ud)) / g,
        (vd + vd * rad + a[2] * (r2 + 2.0 * vd * vd) + 2.0 * a[3] * ud * vd) / g,
    )
}
```

With small distortion the first-order inverse is $a_{1..4} \approx -(k_1, k_2, p_1, p_2)$ and $a_{5..8} \approx 0$; for $k = (-3\times10^{-3}, 5\times10^{-5})$, $p = (-3\times10^{-5}, -1.5\times10^{-5})$ and the point $(1.2, -0.8)$ mm, distorting and then correcting with these values returns the point to within about $1.5\times10^{-4}$ mm ($1.52\times10^{-4}$ mm).

# Remarks

- The tie-point grid is generated from the already known physical parameters, so step 4 needs no further image measurements; the paper reports that about 1000 to 2000 points, for example $40 \times 40$, suffice.
- The coefficients $a_3, a_4$ occupy the same positions as $p_1, p_2$ in the tangential term, with opposite sign at first order. Coefficient values are therefore not interchangeable between the forward and inverse models.
- The step 3 correction is derived only for circular features and matters when the projected control points are larger than one pixel. For a cubic target with two perpendicular visible faces the paper finds no viewing angle that removes the asymmetry; the bias is about 0.14 pixels peak to peak on a real image and is systematic, so it biases the camera parameters.
- The paper's accuracy figures for the inverse model are synthetic checks of how closely the fitted inverse reproduces the forward model, using parameters from its Table 1; they are not calibration accuracies on images. The fit residual over the tie-points is below 0.0005 pixels, the error on 2000 random points is of the order of $10^{-4}$ pixels, and for stronger distortion the error stays below 0.01 pixels. For comparison the paper reports about 0.1 pixels for Melen's two-iteration inverse and for a third-order implicit polynomial in the style of Wei and Ma.
- The paper's experiments concentrate on step 4; experiments on explicit calibration are deferred to the authors' earlier work.

## Later treatment

Heikkilä's 2000 TPAMI paper (a single-author article on the same family of calibration problems) revisits the same problem with the following changes, each attributed to that paper:

- **Two-way camera model.** The distortion is written as a correction from distorted to corrected coordinates, and the reverse direction uses a nonrecursive first-order Taylor inverse with denominator $4k_1 r^2 + 6 k_2 r^4 + 8 p_1 \bar v + 8 p_2 \bar u + 1$ for two radial and two decentering terms. The backward coefficients are then refit on a grid (about 1000 to 2000 points, extending 5 to 10 percent beyond the image) by pseudoinverse.
- **Circle bias via the conic.** The ellipse centre is obtained from the conic $\mathbf S$ of the projected circle, $\lambda[\mathbf e_c; 1] = \mathbf S^{-1}[0, 0, 1]^\top$, and the model is fitted to the observed ellipse centres.
- **Variants.** Method A omits the circle geometry; method B includes it with equal weights; method C also weights by the covariance of the ellipse centres. The paper notes that the weighting can be omitted (method B) while keeping the bias correction, and that estimating the covariance needs many repeated images.
- **Inverse accuracy.** On 10,000 random points corrected with the refit backward model and distorted again with the forward model, the root-mean-square error stays below 0.005 pixels for almost all tested $k_1$, compared against a three-iteration recursion and a separately parameterised model.

# References

1. J. Heikkilä, O. Silvén. *A four-step camera calibration procedure with implicit image correction.* IEEE CVPR, 1997. [PDF](http://robots.stanford.edu/cs223b04/JeanYvesCalib/papers/heikkila97.pdf)
2. J. Heikkilä. *Geometric camera calibration using circular control points.* IEEE TPAMI 22(10), 2000. [DOI](https://doi.org/10.1109/34.879788)
