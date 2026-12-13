---
title: "2 1/2 D Visual Servoing"
date: 2026-12-13
summary: "Hybrid visual servoing that recovers the rotation between the current and desired views from a plane homography and regulates it together with the extended image coordinates of one reference point, giving a block-triangular interaction matrix and a decoupled control law without a 3-D model."
tags: ["classical", "linear-algebra"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [pinhole-camera-model, visual-servoing, homography, pose-estimation]
failureModes: []
sources:
  primary: malis1999-2-5d-visual-servoing
  references:
    - espiau1992-visual-servoing
    - hutchinson1996-tutorial
    - chaumette1998-potential-problems
  notes: |
    Malis, Chaumette, Boudet, IEEE T-RA 15(2):238-250, 1999. Euclidean
    homography H = A^-1 G A = R + t/d* n*^T (Eqs. 5-6); r = det(H),
    rho1 = Z/d*, rho2 = Z/Z* (Eqs. 7-9). Extended coordinates
    m_e = [X/Z Y/Z log Z] (Eq. 14); task e = [(m_e - m_e*), theta u]
    (Eq. 19); interaction matrix (Eq. 21); law v = -lambda L_hat^-1 e
    (Eqs. 22-23), L_omega^-1 theta u = theta u (Eq. 24). Stability
    statements Eqs. 34-51; the proofs of Theorems 1-2 and Corollary 1
    are in Malis's thesis, not in the article. Sign convention follows
    the primary paper: e = s - s*, v = -lambda L_hat^-1 e, camera-frame
    velocity screw (v, omega).
---

# Goal

Bring an eye-in-hand camera back to a pose defined by a learned image, with all six degrees of freedom controlled, from two images of a target and without a 3-D model of it. Input: matched image points in the current and desired images (at least four coplanar points, or eight points of which three define a reference plane, for a non-planar target), the camera intrinsics (possibly coarse), and a rough value of the distance from the reference plane to the desired camera pose. Output: a camera velocity screw. The defining property is that the controlled vector is partly Cartesian and partly image-based: the rotation between the two views is estimated from a homography and regulated directly, while the translation is controlled through the extended image coordinates of a single point.

# Algorithm

Let $\mathcal F$ and $\mathcal F^*$ denote the current and desired camera frames. Let $\mathbf A$ denote the intrinsic matrix and $\mathbf G$ the projective homography of a reference plane $\pi$, with $\mathbf p_i = \mathbf G\,\mathbf p_i^*$ for matched pixels, estimated from at least four points of $\pi$ for a planar target, or from at least eight points (three defining $\pi$, five off it) for a non-planar target. Let $\mathbf n^*$ denote the unit normal of $\pi$ in $\mathcal F^*$, $d^*$ the distance from $\pi$ to the desired optical centre, $\mathbf R$ the rotation between the two frames with axis $\mathbf u$ and angle $\theta$, and $\mathbf t$ the translation between them. Let $\mathbf m = (X/Z,\,Y/Z,\,1)^\top$ denote the normalised coordinates of the reference point, with starred quantities taken in the desired view. Let $\lambda > 0$ denote the gain and $\mathbf v = (\mathbf v, \boldsymbol\omega)$ the camera velocity screw in the camera frame. Hatted quantities are estimates computed with the approximate intrinsics $\widehat{\mathbf A}$ and the approximate distance $\widehat d^*$. This page follows the paper's convention: error $\mathbf e = \mathbf s - \mathbf s^*$ and $\mathbf v = -\lambda\,\widehat{\mathbf L}^{-1}\mathbf e$.

:::definition[Euclidean homography]
The homography expressed in normalised coordinates, decomposed into the rotation and a scaled translation,

$$
\mathbf H = \mathbf A^{-1}\mathbf G\,\mathbf A = \mathbf R + \frac{\mathbf t}{d^*}\,\mathbf n^{*\top}.
$$

The decomposition yields $\mathbf R$ (hence $\mathbf u$, $\theta$), the ratio $r = d/d^* = \det(\mathbf H)$ with $d$ the distance from $\pi$ to the current optical centre, and, for a reference point on $\pi$, the depth ratios $\rho_1 = Z/d^*$ and $\rho_2 = Z/Z^*$, where $\rho_1 = r/(\mathbf n^\top\mathbf m)$ and $\rho_2 = \rho_1\,\mathbf n^{*\top}\mathbf m^*$ with $\mathbf n = \mathbf R\mathbf n^*$.
:::

:::definition[Hybrid task function]
With the extended image coordinates of the reference point $\mathbf m_e = (X/Z,\; Y/Z,\; \log Z)^\top$,

$$
\mathbf e = \begin{bmatrix} \mathbf m_e - \mathbf m_e^* \\ \theta\mathbf u \end{bmatrix}.
$$

The last component of $\mathbf m_e - \mathbf m_e^*$ equals $\log\rho_2$, so it is available from the homography without knowing $Z$.
:::

Differentiating gives $\dot{\mathbf e} = \mathbf L\,\mathbf v$ with a block-triangular interaction matrix:

:::definition[Interaction matrix]

$$
\mathbf L = \begin{bmatrix} \tfrac{1}{d^*}\mathbf L_v & \mathbf L_{v\omega} \\ \mathbf 0 & \mathbf L_\omega \end{bmatrix},\quad
\mathbf L_v = \frac{1}{\rho_1}\begin{bmatrix} -1 & 0 & x \\ 0 & -1 & y \\ 0 & 0 & -1 \end{bmatrix},\quad
\mathbf L_{v\omega} = \begin{bmatrix} xy & -(1+x^2) & y \\ 1+y^2 & -xy & -x \\ -y & x & 0 \end{bmatrix},
$$

with $(x, y)$ the normalised coordinates of the reference point, and

$$
\mathbf L_\omega = \mathbf I_3 - \frac{\theta}{2}[\mathbf u]_\times + \Big(1 - \frac{\operatorname{sinc}\theta}{\operatorname{sinc}^2(\theta/2)}\Big)[\mathbf u]_\times^2,\qquad \det\mathbf L_\omega = \frac{1}{\operatorname{sinc}^2(\theta/2)}.
$$
:::

$\mathbf L_\omega$ is singular only for $\theta = 2k\pi$, $k \in \mathbb Z^*$, and $\mathbf L_\omega^{-1}\,\theta\mathbf u = \theta\mathbf u$. Imposing $\dot{\mathbf e} = -\lambda\mathbf e$ gives the control law, in which the rotational block is the identity on $\theta\mathbf u$:

$$
\mathbf v = -\lambda\,\widehat{\mathbf L}^{-1}\mathbf e = -\lambda\begin{bmatrix} \widehat d^*\,\mathbf L_v^{-1} & -\widehat d^*\,\mathbf L_v^{-1}\mathbf L_{v\omega} \\ \mathbf 0 & \mathbf I_3 \end{bmatrix}\begin{bmatrix} \mathbf m_e - \mathbf m_e^* \\ \theta\mathbf u \end{bmatrix}.
$$

The angular velocity is therefore $\boldsymbol\omega = -\lambda\,\theta\mathbf u$, independent of the translation, and the translational velocity is computed from $\mathbf m_e - \mathbf m_e^*$ corrected by the rotation term.

:::algorithm[2 1/2 D visual servoing step]
::input[Matched points in the current and desired images; $\widehat{\mathbf A}$; $\widehat d^*$; gain $\lambda$.]
::output[Camera velocity screw $(\mathbf v, \boldsymbol\omega)$.]

1. Estimate $\mathbf G$ from the matched points (at least four on the reference plane for a planar target; otherwise at least eight, three of them defining the plane) and form $\mathbf H = \widehat{\mathbf A}^{-1}\mathbf G\,\widehat{\mathbf A}$.
2. Decompose $\mathbf H$ into $\mathbf R$ and $\mathbf t/d^*$; extract $\mathbf u$, $\theta$ and $r = \det\mathbf H$.
3. Compute $\rho_1$ and $\rho_2$ for the reference point; form $\mathbf m_e - \mathbf m_e^*$ with last entry $\log\rho_2$.
4. Compute $\boldsymbol\omega = -\lambda\,\theta\mathbf u$.
5. Compute $\mathbf v = -\lambda\,\widehat d^*\,\mathbf L_v^{-1}\big[(\mathbf m_e - \mathbf m_e^*) - \mathbf L_{v\omega}\,\theta\mathbf u\big]$.
6. Send $(\mathbf v, \boldsymbol\omega)$ to the robot and repeat at the video rate.
:::

# Implementation

The control step given the quantities of steps 1–3 ($\mathbf L_v^{-1} = \rho_1\,\mathbf M^{-1}$ with $\mathbf M^{-1}$ the inverse of the constant matrix in $\mathbf L_v$):

```rust
/// v = -lambda * d_hat * Lv^-1 * (dm - Lvw * theta_u),  w = -lambda * theta_u.
/// dm = m_e - m_e* (last entry log(rho2)); (x, y) = normalised reference point.
fn control_step(
    dm: [f64; 3], theta_u: [f64; 3], x: f64, y: f64,
    rho1: f64, d_hat: f64, lambda: f64,
) -> ([f64; 3], [f64; 3]) {
    let lvw = [
        [x * y, -(1.0 + x * x), y],
        [1.0 + y * y, -x * y, -x],
        [-y, x, 0.0],
    ];
    let mut b = [0.0; 3]; // dm - Lvw * theta_u
    for i in 0..3 {
        b[i] = dm[i] - (0..3).map(|j| lvw[i][j] * theta_u[j]).sum::<f64>();
    }
    // Lv^-1 = rho1 * [[-1,0,-x],[0,-1,-y],[0,0,-1]]
    let lv_inv_b = [
        rho1 * (-b[0] - x * b[2]),
        rho1 * (-b[1] - y * b[2]),
        rho1 * (-b[2]),
    ];
    let v = lv_inv_b.map(|c| -lambda * d_hat * c);
    let w = theta_u.map(|c| -lambda * c);
    (v, w)
}
```

# Remarks

- The estimation step needs no 3-D model: the homography of a reference plane gives the rotation and the scaled translation $\mathbf t/d^*$, and the only unmeasurable quantity in the law is $d^*$, replaced by an off-line value $\widehat d^*$. The paper reports this value as having a small influence on stability, but it changes the convergence time of the translational velocity and the tracking error caused by rotational motion. The target is assumed motionless.
- The matrix $\mathbf L$ is singular when the optical centre lies on $\pi$ ($d = r = \rho_1 = 0$), and at the other degenerate cases listed for Eq. 21 ($Z = 0$, $1/Z = 0$, $1/d = 0$, $\theta = \pm 2\pi$); the singularity-free workspace is the half-space in front of $\pi$. The reference point is kept in the image in the nominal case, but this does not ensure that the other target points remain visible.
- Stability under intrinsic-calibration error ($\widehat{\mathbf A} \neq \mathbf A$) is analysed in closed form because $\mathbf L$ is triangular: $\theta$, $r$ and $\rho_2$ are unaffected, so $\widehat{\mathbf e}$ is linear in $\mathbf e$. The analysis assumes the intrinsic parameters do not change after the desired image is acquired. Theorem 1 gives necessary and sufficient conditions for local asymptotic stability, $\widehat\alpha_u/\alpha_u > 0$, $\widehat\alpha_v/\alpha_v > 0$, $\widehat d^*/d^* > 0$ (Eq. 34). Theorem 2 and Corollary 1 give sufficient conditions for global asymptotic stability (Eqs. 35–42); the bounds on the skew-angle error and on the principal-point error follow from Eqs. 43–47. The article states these results without proof; the proofs are in Malis's thesis. The conditions are sufficient only, and convergence can occur for larger errors. They ensure that $\|\mathbf e\|$ decreases at each iteration, not that the target stays in view: under calibration errors even the reference point may leave the image. The skew-angle bound is given here by its equation (Eq. 45), not by a numerical angle.
- For perfect intrinsics, Eq. 51 bounds the distance ratio; for a $20^\circ$ vision angle it gives $0.24 < \widehat d^*/d^* < 4.22$, that is $12$ to $211$ cm for $d^* = 50$ cm. With a $50\%$ error on both pixel lengths, a skew-angle error of $5^\circ$ and a principal-point error of norm $0.0875$, the bound narrows to $0.45 < \nu < 1.7$ (Example 2), where $\nu = \widehat Z/Z$ and $\nu \approx \widehat d^*/d^*$ if $\mathbf n^* \approx (0, 0, 1)^\top$.
- The experiments use an end-effector-mounted camera on a seven-d.o.f. industrial arm and on a six-d.o.f. Cartesian robot, and $12$ white marks on three planes at $25$ Hz. In the compared pair of views, position-based servoing loses the target from the field of view, image-based servoing loses a point through coupling, and the 2 1/2 D scheme converges under coarse and bad calibration. The paper reports rotation and translation-direction errors of about $5^\circ$ with coarse calibration, and of about $7^\circ$ (rotation) and $9^\circ$ (translation direction) with bad calibration, about $100$ s with constant gain against about $30$ s with an adaptive gain, and failures when points are occluded or leave the image. It reports greater sensitivity to image noise than [image-based visual servoing](/atlas/image-based-visual-servoing), since image-based servoing feeds the visual features to the law directly, without the homography-estimation step.
- The law requires point correspondences (not treated), at least four coplanar points or eight points otherwise, and is stated for a motionless target. A hand-eye error is handled experimentally; its sufficient conditions are given in the thesis. The paper also adds an adaptive gain that keeps the reference point in the image; its proof is likewise in the thesis.
- Choosing between this scheme and image-based servoing: see [When to choose image-based over 2 1/2 D servoing](/atlas/image-based-visual-servoing#when-to-choose-image-based-over-2-12-d-servoing).

# References

1. E. Malis, F. Chaumette, S. Boudet. *2 1/2 D visual servoing.* IEEE Transactions on Robotics and Automation, 15(2):238–250, 1999. [HAL inria-00352542](https://inria.hal.science/inria-00352542/document)
2. B. Espiau, F. Chaumette, P. Rives. *A new approach to visual servoing in robotics.* IEEE Transactions on Robotics and Automation, 1992. [doi:10.1109/70.143350](https://doi.org/10.1109/70.143350)
3. S. Hutchinson, G. Hager, P. Corke. *A tutorial on visual servo control.* IEEE Transactions on Robotics and Automation, 1996.
4. F. Chaumette. *Potential problems of stability and convergence in image-based and position-based visual servoing.* In The Confluence of Vision and Control, 1998.
