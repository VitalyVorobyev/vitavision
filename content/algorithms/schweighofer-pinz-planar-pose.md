---
title: "Schweighofer–Pinz Planar Pose"
date: 2026-12-26
summary: "Pose from a planar target with the two-fold ambiguity resolved: locate the second local minimum of the object-space error by a one-angle quartic, refine both, keep the lower."
tags: ["pose-estimation", "classical", "optimization"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pinhole-camera-model, pose-estimation]
failureModes: []
sources:
  primary: schweighofer2006-planar-pose
  references:
    - lu2000-orthogonal-iteration
    - lepetit2009-epnp
  notes: |
    Schweighofer and Pinz, TPAMI 28(12), 2006. Object-space error and
    optimal translation (Eqs. 3, 4); seven-step algorithm (Sec. 4) with the
    frame change (Eqs. 14-21, 28, 29); one-angle error, half-angle
    substitution and quartic (Eqs. 22-26). The explicit quartic coefficients
    on the page are an expansion of Eq. 26. The two-minima bound is
    numerical evidence (Sec. 3, 5.1), not a proof. Experiments synthetic.
---

# Goal

Estimate the pose of a calibrated camera from $n \geq 4$ coplanar, non-collinear model points and their image points. Input: model points $\mathbf{p}_i = (p_{ix}, p_{iy}, 0)^\top$ with the origin at the model centre, and lines of sight $\hat{\mathbf{v}}_i$ in camera coordinates. Output: one rotation $\hat R$ and translation $\hat{\mathbf{t}}$ with $\hat{\mathbf{v}}_i \propto \hat R\,\mathbf{p}_i + \hat{\mathbf{t}}$. The defining property is that the error function of a planar target often has two local minima, and both are computed and compared instead of returning whichever one an iterative solver reaches.

# Algorithm

Let $\hat{\mathbf{v}}_i$ denote the observed image point of $\mathbf{p}_i$ in normalised homogeneous coordinates.
Let $\hat V_i = \hat{\mathbf{v}}_i \hat{\mathbf{v}}_i^\top / (\hat{\mathbf{v}}_i^\top \hat{\mathbf{v}}_i)$ denote the projector onto its line of sight.
Let $R_x, R_y, R_z$ denote elementary rotations about the coordinate axes.
Let $\hat P_1 = (\hat R_1, \hat{\mathbf{t}}_1)$ denote the pose returned by an iterative solver.
A tilde marks quantities in the rotated camera frame and re-rotated model frame defined below.

:::definition[Object-space error]
The summed squared distance of the transformed model points from their lines of sight.

$$
E_{os}(\hat R, \hat{\mathbf{t}}) = \sum_{i=1}^{n} \bigl\| (I - \hat V_i)(\hat R\,\mathbf{p}_i + \hat{\mathbf{t}}) \bigr\|^2 .
$$
:::

:::definition[Optimal translation]
For a fixed rotation, $E_{os}$ is quadratic in the translation and has the closed-form minimiser

$$
\hat{\mathbf{t}}_{opt} = G \sum_{j=1}^{n} (\hat V_j - I)\,\hat R\,\mathbf{p}_j, \qquad
G = \frac{1}{n}\Bigl(I - \frac{1}{n}\sum_{j=1}^{n} \hat V_j\Bigr)^{-1}.
$$
:::

## Change of frame

A camera rotation $R_t$ puts the model centre on the optical axis,

$$
R_t\,\hat{\mathbf{t}}_1 = (0, 0, \lVert\hat{\mathbf{t}}_1\rVert)^\top, \qquad \tilde{\mathbf{v}}_i = R_t \hat{\mathbf{v}}_i, \qquad \tilde R_1 = R_t \hat R_1 .
$$

A rotation $R_z(\phi)$ about the model normal then removes the $x$-angle of $\tilde R_1$. With $r_{kl}$ the entries of $\tilde R_1$,

$$
\phi = \arctan\frac{r_{32}}{r_{31}}, \qquad \tilde{\mathbf{p}}_i = R_z(\phi)^{-1}\mathbf{p}_i, \qquad \tilde R_1 R_z(\phi) = R_z(\tilde\gamma_1)\,R_y(\tilde\beta_1).
$$

:::definition[One-angle error]
With $\tilde\gamma = \tilde\gamma_1$ held fixed, the only unknown rotation is the tilt $\tilde\beta$; the translation is eliminated by $\tilde{\mathbf{t}}_{opt}(\tilde\beta)$.

$$
E_{os}(\tilde\beta) = \sum_{i=1}^{n} \bigl\| (I - \tilde V_i)\bigl(R_z(\tilde\gamma)\,R_y(\tilde\beta)\,\tilde{\mathbf{p}}_i + \tilde{\mathbf{t}}_{opt}(\tilde\beta)\bigr) \bigr\|^2 .
$$
:::

Because the model centre lies on the optical axis, $R_z(\tilde\gamma)$ only rotates about that axis and leaves the geometry between image plane and model plane unchanged.

## Quartic

The half-angle substitution $b = \tan(\tilde\beta/2)$ makes the rotation rational,

$$
R_y(b) = \frac{1}{1+b^2}
\begin{bmatrix} 1-b^2 & 0 & 2b \\ 0 & 1+b^2 & 0 \\ -2b & 0 & 1-b^2 \end{bmatrix},
$$

so each residual is a vector quadratic in $b$ over $1 + b^2$, and

$$
E_{os}(b) = \frac{N(b)}{(1+b^2)^2}, \qquad N(b) = \sum_{k=0}^{4} n_k b^k .
$$

:::definition[Stationarity quartic]
Setting $dE_{os}/db = 0$ gives a polynomial of degree four. The paper does not print its coefficients; expanding $N'(b)\,(1+b^2) - 4b\,N(b)$, where the fifth-degree terms cancel, gives

$$
\begin{aligned}
q(b) = {} & -n_3 b^4 + (4n_4 - 2n_2)\,b^3 + 3(n_3 - n_1)\,b^2 \\
& {} + (2n_2 - 4n_0)\,b + n_1 = 0 .
\end{aligned}
$$
:::

The minima are the real roots with positive second derivative, equivalently $q'(b) > 0$; at most two occur.

## Procedure

:::algorithm[Planar pose with ambiguity resolution]
::input[Coplanar model points $\mathbf{p}_i$ centred at the origin; calibrated lines of sight $\hat{\mathbf{v}}_i$; an iterative object-space pose solver.]
::output[The pose $(\hat R, \hat{\mathbf{t}})$ with the lowest $E_{os}$.]

1. Run the iterative solver, for example [orthogonal iteration](/atlas/lu-orthogonal-iteration), to obtain $\hat P_1$.
2. Rotate the camera frame by $R_t$ so that $\tilde{\mathbf{t}}_1$ lies on the optical axis.
3. Rotate the model frame by $R_z(\phi)$ so that $\tilde R_1 R_z(\phi)$ has no $x$-angle, and extract $\tilde\gamma_1$.
4. Solve the quartic for all local minima of $E_{os}(\tilde\beta)$.
5. Undo both rotations, which by steps 2 and 3 means $\hat R = R_t^\top R_z(\tilde\gamma_1)\,R_y(\tilde\beta)\,R_z(\phi)^\top$ and $\hat{\mathbf{t}} = R_t^\top \tilde{\mathbf{t}}_{opt}(\tilde\beta)$.
6. Refine every candidate with the iterative solver.
7. Return the refined pose with the lowest $E_{os}$.
:::

# Implementation

Steps 2 to 5 in Rust, returning the candidate poses; the quartic is evaluated in $\sin$ and $\cos$ of $\tilde\beta/2$, so that a tilt angle of $180°$ (model normal facing the camera) needs no special case:

```rust
use nalgebra::{Matrix3, Rotation3, Vector3};
use std::f64::consts::PI;

/// All local minima of E_os over the tilt. v: projectors V_i; p: model points
/// (z = 0, centred); (r1, t1): first pose. Returns candidate poses (R, t).
fn candidates(v: &[Matrix3<f64>], p: &[Vector3<f64>], r1: Matrix3<f64>, t1: Vector3<f64>)
    -> Vec<(Matrix3<f64>, Vector3<f64>)>
{
    let (id, n, z) = (Matrix3::identity(), p.len() as f64, Vector3::z_axis());
    let rt = Rotation3::rotation_between(&t1, &z).unwrap().into_inner();
    let v: Vec<_> = v.iter().map(|vi| rt * vi * rt.transpose()).collect();
    let m = rt * r1;
    let rzp = Rotation3::from_axis_angle(&z, m[(2, 1)].atan2(m[(2, 0)])).into_inner();
    let m = m * rzp;                                     // R_z(gamma) R_y(beta)
    let rz = Rotation3::from_axis_angle(&z, (-m[(0, 1)]).atan2(m[(1, 1)])).into_inner();
    let p: Vec<_> = p.iter().map(|pi| rzp.transpose() * pi).collect();
    let g = (id - v.iter().sum::<Matrix3<f64>>() / n).try_inverse().unwrap() / n;
    // (1 + b^2) R_y(b) = a[0] + a[1] b + a[2] b^2
    let a = [id, Matrix3::new(0., 0., 2.,  0., 0., 0.,  -2., 0., 0.),
             Matrix3::from_diagonal(&Vector3::new(-1., 1., -1.))];
    let t = a.map(|ak| g * v.iter().zip(&p)
        .map(|(vi, pi)| (vi - id) * (rz * ak * pi)).sum::<Vector3<f64>>());
    let mut nb = [0.0; 5];                               // N(b)
    for (vi, pi) in v.iter().zip(&p) {
        let r: [_; 3] = std::array::from_fn(|k| (id - vi) * (rz * a[k] * pi + t[k]));
        for i in 0..3 { for j in 0..3 { nb[i + j] += r[i].dot(&r[j]); } }
    }
    let q = [nb[1], 2.0 * nb[2] - 4.0 * nb[0], 3.0 * (nb[3] - nb[1]),
             4.0 * nb[4] - 2.0 * nb[2], -nb[3]];
    let f = |h: f64| (0..5).map(|k| q[k] * h.sin().powi(k as i32) * h.cos().powi(4 - k as i32))
        .sum::<f64>();                                   // q(tan h) cos^4 h, h = beta / 2
    (0..720).filter_map(|i| {                            // minima: f goes from - to +
        let h = |j: f64| PI * (j / 720.0 - 0.5);          // half-step offset: beta = 0, 180 deg
        let (mut lo, mut hi) = (h(i as f64 + 0.5), h(i as f64 + 1.5)); // fall inside a cell
        if !(f(lo) < 0.0 && f(hi) >= 0.0) { return None; }
        for _ in 0..50 { let mid = 0.5 * (lo + hi); if f(mid) < 0.0 { lo = mid } else { hi = mid } }
        let (s, c) = lo.sin_cos();
        let ry = Rotation3::from_axis_angle(&Vector3::y_axis(), 2.0 * lo).into_inner();
        let tb = t[0] * (c * c) + t[1] * (s * c) + t[2] * (s * s);
        Some((rt.transpose() * rz * ry * rzp.transpose(), rt.transpose() * tb))
    }).collect()
}
```

The first pose must place the model points in front of the camera. The paper applies this filter in its exhaustive search (Sec. 3). It is needed here because reflecting a planar target through the camera centre, $(\hat R, \hat{\mathbf{t}}) \to (\hat R\,\mathrm{diag}(-1,-1,1), -\hat{\mathbf{t}})$, leaves $E_{os}$ unchanged, and a mirrored first pose leads to mirrored candidates.

# Remarks

- The second minimum depends on tilt, distance, noise and point layout, and occurs under full perspective. Without noise the authors report one solution up to about $15°$ of tilt, although their own plot already shows two-solution cases below that; with 2-pixel noise more than 35 % of near-frontal cases still have two. Their exhaustive search at the same noise finds two in about 80 % of cases below $20°$ (Fig. 4a, read from the figure); the paper does not reconcile the two counts.
- The bound of two minima is numerical evidence, not a proof: an exhaustive search found no case with more.
- Selection by lowest error assumes that the correct minimum has the lower $E_{os}$. Noise breaks this: on synthetic data the correct-pose rate falls from 100 % without noise to 83.7 % at 6 pixels. Iterative solvers without the second search, orthogonal iteration included, stay at just above 50 %.
- At 2-pixel noise the success rate drops below 95 % between $10°$ and $20°$ of tilt, where the change from one minimum to two takes place.
- Counting steps 1 and 6, the cost is two or three runs of the iterative solver plus one quartic. The method requires coplanar points and known intrinsics, and does not treat outliers or lens distortion.
- It is the method that [EPnP](/atlas/epnp)'s authors combine with orthogonal iteration for tilted planar targets.

# References

1. G. Schweighofer, A. J. Pinz. *Robust Pose Estimation from a Planar Target.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 28(12):2024–2030, 2006. [doi:10.1109/tpami.2006.252](https://doi.org/10.1109/tpami.2006.252)
2. C. Lu, G. D. Hager, E. Mjolsness. *Fast and Globally Convergent Pose Estimation from Video Images.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 22(6):610–622, 2000. [doi:10.1109/34.862199](https://doi.org/10.1109/34.862199)
3. V. Lepetit, F. Moreno-Noguer, P. Fua. *EPnP: An Accurate O(n) Solution to the PnP Problem.* International Journal of Computer Vision, 2009. [hdl/2117/10327](http://hdl.handle.net/2117/10327)
