---
title: "Photometric Visual Servoing"
date: 2026-12-13
summary: "Drives a 6-DOF camera to a stored desired image by using the luminance of every pixel as the visual feature vector, with an analytic image interaction matrix and a modified Levenberg-Marquardt control law."
tags: ["optimization", "classical"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-servoing, image-gradient, optical-flow]
failureModes: []
sources:
  primary: collewet2011-photometric
  references: [horn1981-horn-schunck, chaumette2006-visual-servo-control-1]
  notes: |
    Conventions follow the paper: feature s = I_x(p) (Eq. 1), error e = I_x(p) - I_x(p*) (Eq. 13),
    camera-frame velocity v = (v, omega) (Eq. 2), control v = -lambda (H + mu diag(H))^-1 L^T e (Eq. 22).
    Interaction matrix under luminance constancy: L_I = -grad(I)^T L_x (Eq. 5), with the
    point interaction matrix L_x of Eq. 6. The Hessian at the desired pose has rank 4 for
    parallel planes (Eq. 17). Mu is about 1 first and about 1e-2 afterwards (§III-B).
---

# Goal

Move a camera with six degrees of freedom, the task of [visual servoing](/atlas/visual-servoing), so that the image it observes becomes a stored desired image $\mathbf I_{\mathbf x}(\mathbf p^*)$. Input: the current grey-level image at camera pose $\mathbf p$, the desired image acquired at $\mathbf p^*$, and one coarse constant depth $Z^*$. Output: a camera velocity $\mathbf v = (\boldsymbol v, \boldsymbol\omega)$ at each control step. The visual feature vector is the set of all pixel luminances itself, so no feature extraction, tracking or matching is required; the only image processing is the spatial gradient $\nabla I$. This distinguishes the method from feature-based [image-based visual servoing](/atlas/image-based-visual-servoing) and from servoing on other geometric features (points, lines, pose, homography), whose pipelines depend on detection and matching.

# Algorithm

Symbols:

- $\mathbf I_{\mathbf x}(\mathbf p) = (\mathbf I_{1\bullet}, \dots, \mathbf I_{N\bullet})$: the image at pose $\mathbf p$, stacked into a vector of size $k = N \times M$ (76800 for a $320\times240$ image).
- $\mathbf x = (x, y)$: normalised image coordinates of a pixel; $\nabla I$: spatial image gradient at that pixel.
- $\mathbf L_{\mathbf x}$: the $2\times 6$ interaction matrix of an image point, with $\dot{\mathbf x} = \mathbf L_{\mathbf x}\mathbf v$.
- $\mathbf L_{I_{\mathbf x}}$: the $k \times 6$ interaction matrix of the image, with $\dot{\mathbf I}_{\mathbf x} = \mathbf L_{I_{\mathbf x}} \mathbf v$.
- $\mathbf H = \mathbf L_{I_{\mathbf x}}^\top \mathbf L_{I_{\mathbf x}}$: the Gauss-Newton Hessian of the cost.
- $\lambda, \mu > 0$: control gains.

The error is $\mathbf e = \mathbf I_{\mathbf x}(\mathbf p) - \mathbf I_{\mathbf x}(\mathbf p^*)$ and the control velocity is expressed in the camera frame.

:::definition[Luminance feature]
The feature is the intensity at a fixed pixel location, for all pixels.

$$
\mathbf s(\mathbf p) = \mathbf I_{\mathbf x}(\mathbf p), \qquad \mathbf s^* = \mathbf I_{\mathbf x}(\mathbf p^*).
$$
:::

:::definition[Point interaction matrix]
Image-point velocity as a linear function of camera velocity, at depth $Z$.

$$
\mathbf L_{\mathbf x} =
\begin{bmatrix}
-1/Z & 0 & x/Z & xy & -(1+x^2) & y \\
0 & -1/Z & y/Z & 1+y^2 & -xy & -x
\end{bmatrix}.
$$
:::

:::definition[Image interaction matrix, luminance constancy]
Differentiating $I(\mathbf x(t), t)$ gives $\dot I = \nabla I^\top \dot{\mathbf x} + \dot I_{\mathbf x}$. Setting $\dot I = 0$ (Lambertian scene, light source motionless with respect to the scene) yields one row per pixel.

$$
\mathbf L_{I_{\mathbf x}} = -\nabla I^\top \mathbf L_{\mathbf x}.
$$
:::

For scenes where this assumption fails, the paper replaces the constancy constraint with the Phong reflection model (ambient, diffuse and specular terms, with specular parameters $K_s$ and $\eta$). The interaction matrix then gains two additional terms, one from the specular and one from the diffuse component, each depending on how the surface normal and the light direction move relative to the camera. For a light source mounted on the camera, a directional source and a planar object parallel to the image plane at the desired pose, the paper gives a closed form with a single constant depth $Z^*$ (Eq. 12 of the paper).

:::definition[Cost function]
$$
\mathcal C(\mathbf p) = \tfrac12 \|\mathbf e\|^2 .
$$
:::

## Shape of the cost near the optimum

A first-order expansion at $\mathbf p^*$ gives $\widehat{\mathcal C}(\mathbf p) = \tfrac12 (\mathbf v\Delta t)^\top \mathbf H^* (\mathbf v\Delta t)$ with $\mathbf H^* = \mathbf L_{I^*_{\mathbf x}}^\top \mathbf L_{I^*_{\mathbf x}}$. For an object plane parallel to the image plane, $\mathbf H^*$ has rank 4 whatever the image content, so 0 is a double eigenvalue. Its kernel is spanned by two compensating motions: a translation along $x$ paired with a rotation about the $y$ axis, and a translation along $y$ paired with a rotation about the $x$ axis. For a non-parallel plane the rank stays 4 and the kernel is spanned by two vectors of the same compensating structure with image-dependent coefficients. The cost therefore varies slowly along two directions. Near $\mathbf p^*$ the gradient $\nabla\mathcal C$ is orthogonal to the kernel and is taken as the steepest descent direction.

## Modified Levenberg-Marquardt control

:::definition[MLM control law]
A Levenberg-Marquardt form in which each gradient component is scaled by the Hessian diagonal.

$$
\mathbf v = -\lambda \bigl(\mathbf H + \mu\,\mathrm{diag}(\mathbf H)\bigr)^{-1} \widehat{\mathbf L}_{I_{\mathbf x}}^{\top}\,\mathbf e .
$$
:::

With $\mu$ large the law behaves like steepest descent, and with $\mu$ small like Gauss-Newton. The paper starts with $\mu$ high (typically 1) and then lowers it (typically $10^{-2}$) to explore the two-dimensional subspace left by the steepest-descent phase.

:::algorithm[Photometric visual servoing]
::input[Desired image $\mathbf I_{\mathbf x}(\mathbf p^*)$; depth $Z^*$; gains $\lambda$, $\mu$; speed $v_c$.]
::output[Camera velocity $\mathbf v$ at each iteration; the camera reaches $\mathbf p^*$.]

1. Acquire the initial image and compute $\mathbf e$ and $\mathcal C(\mathbf p_{init})$.
2. Move with constant norm $v_c$ along $-\nabla\mathcal C(\mathbf p_{init}) / \|\nabla\mathcal C(\mathbf p_{init})\|$, open loop, until the minimum of $\mathcal C$ along that direction is roughly detected (the paper uses third-order polynomial filtering of $\mathcal C$).
3. Set $\mu \approx 1$. At each iteration acquire the image, compute $\nabla I$, assemble $\widehat{\mathbf L}_{I_{\mathbf x}}$ row by row from $-\nabla I^\top \mathbf L_{\mathbf x}$ with depth $Z^*$, and form $\mathbf H$.
4. Apply $\mathbf v = -\lambda(\mathbf H + \mu\,\mathrm{diag}(\mathbf H))^{-1}\widehat{\mathbf L}_{I_{\mathbf x}}^\top \mathbf e$.
5. Lower $\mu$ to about $10^{-2}$ and continue until $\mathbf e$ is at the noise floor.
:::

# Implementation

One MLM velocity from the luminance-constancy interaction matrix (Eqs. 5, 6, 22), with the constant depth `z` used for every pixel. `ix`, `iy` are image gradients in the coordinates of `xs`, `ys`.

```rust
use nalgebra::{Matrix2x6, Matrix6, Vector6, RowVector2, SMatrix};

fn mlm_velocity(
    xs: &[f64], ys: &[f64],      // normalised pixel coordinates (x, y)
    ix: &[f64], iy: &[f64],      // image gradient at each pixel
    e: &[f64],                   // I(p) - I(p*) at each pixel
    z: f64, lambda: f64, mu: f64,
) -> Vector6<f64> {
    let mut h = Matrix6::<f64>::zeros();
    let mut g = Vector6::<f64>::zeros();
    for i in 0..e.len() {
        let (x, y) = (xs[i], ys[i]);
        let lx = Matrix2x6::new(
            -1.0 / z, 0.0, x / z, x * y, -(1.0 + x * x), y,
            0.0, -1.0 / z, y / z, 1.0 + y * y, -x * y, -x,
        );
        let row = -(RowVector2::new(ix[i], iy[i]) * lx);   // Eq. 5
        h += row.transpose() * row;                         // H = L^T L
        g += row.transpose() * e[i];                        // L^T e
    }
    let damped = h + mu * SMatrix::<f64, 6, 6>::from_diagonal(&h.diagonal());
    -lambda * damped.lu().solve(&g).unwrap()                // Eq. 22
}
```

# Remarks

- Cost per iteration is $O(k)$ for the gradient, the $k\times 6$ matrix and the $6\times 6$ accumulation, plus one $6 \times 6$ solve; the paper evaluates $\widehat{\mathbf L}_{I_{\mathbf x}}$ at every iteration on $320\times240$ images, and notes that higher resolutions add cost without a clear control benefit.
- The method is local. Because the features are redundant ($k > 6$), only local stability can be established, as in classical visual servoing (the domain can be large in practice); far-from-optimum convergence is shown only experimentally, and no global statement is made.
- The Hessian is rank 4 at the desired pose for parallel planes, independent of image content, so two compensating motions are weakly observed; this motivates the steepest-descent phase, which moves orthogonally to that kernel before the Gauss-Newton-like phase explores it.
- A single coarse depth $Z^*$ is used for all pixels. In the paper's experiments $Z^* = 80$ cm, and convergence was also obtained on a non-planar scene with a tower about 30 cm high.
- The luminance-constancy form is valid for Lambertian scenes and a light source motionless with respect to the scene. With a moving light the paper uses the Phong-model matrix; its tracking experiments with $K_s = \eta = 200$ report failure without it, with the supporting evidence in a cited technical report.
- Experiments on a 6-DOF gantry robot report a final translation error of 0.07 mm in the SURF comparison run (Table I), against 0.87 mm and 1.28 mm for classical servoing on SURF points (plain and with a robust control law), robustness to partial occlusion and low texture, and, in the first experiment, a much longer and shakier convergence for Gauss-Newton than for MLM (the paper does not state the cause). The cost reaches only the acquisition noise floor (mean intensity error 2.2).
- Related approaches positioned against in the paper: eigenspace intensity servoing, kernel-based servoing (4 DOF) and entropy-based direct servoing. The scope here is eye-in-hand positioning and tracking of a rigid link; the tracking result covers one object degree of freedom at constant velocity, with a simple integrator added to the control law to remove the steady-state tracking error.

# References

1. C. Collewet, E. Marchand. *Photometric Visual Servoing.* IEEE Transactions on Robotics 27(4):828-834, 2011. [HAL](https://inria.hal.science/inria-00629834/document)
2. F. Chaumette, S. Hutchinson. *Visual servo control. I. Basic approaches.* IEEE Robotics & Automation Magazine, 2006. [doi](https://doi.org/10.1109/mra.2006.250573)
3. B. K. P. Horn, B. G. Schunck. *Determining optical flow.* Artificial Intelligence 17:185-203, 1981. [hdl.handle.net/1721.1/6337](http://hdl.handle.net/1721.1/6337)
