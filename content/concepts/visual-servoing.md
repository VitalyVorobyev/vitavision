---
title: "Visual Servoing"
date: 2026-12-13
summary: "Closed-loop control of a camera or robot motion by regulating an error between current and desired visual features, built on the interaction matrix that maps camera velocity to feature velocity."
tags: ["classical", "optimization"]
author: "Vitaly Vorobyev"
domain: geometry
difficulty: advanced
prerequisites:
  - pinhole-camera-model
  - pose-estimation
sources:
  primary: chaumette2006-visual-servo-control-1
  references:
    - chaumette2007-visual-servo-control-2
    - hutchinson1996-tutorial
    - espiau1992-visual-servoing
    - chaumette1998-potential-problems
    - corke2001-partitioned
    - flandin2000-eye-in-hand-eye-to-hand
    - collewet2011-photometric
---

# Definition

Visual servoing is the use of visual measurements in the feedback loop of a robot, so that the pose of a camera (or of an end-effector) relative to a target is driven to a desired value. A vector of visual features $\mathbf s(\mathbf m(t), \mathbf a)$ is computed from image measurements $\mathbf m(t)$ and auxiliary parameters $\mathbf a$ (coarse intrinsics, a 3-D model). The task is posed as the regulation of an error

$$\mathbf e(t) = \mathbf s(\mathbf m(t), \mathbf a) - \mathbf s^*,$$

where $\mathbf s^*$ is the desired feature value. The controller outputs a camera spatial velocity $\mathbf v_c = (\mathbf v_c, \boldsymbol\omega_c)$, expressed in the camera frame, and the robot controller realises it.

Conventions used on this page follow Chaumette and Hutchinson (Part I): error $\mathbf e = \mathbf s - \mathbf s^*$, control $\mathbf v_c = -\lambda\,\widehat{\mathbf L_e^+}\,\mathbf e$, camera-frame velocity. The tutorial of Hutchinson, Hager and Corke writes the error as $\mathbf f_d - \mathbf f$ and derives its image Jacobian for a velocity expressed relative to a fixed camera, so every column of its single-point Jacobian (their Eq. 47, focal length $\lambda$) is the negative of the interaction matrix given below: it maps the velocity of the observed point relative to the camera, which is minus the camera velocity. Part I states its scope as a constant desired feature vector and a motionless target; Part II and Hutchinson et al. also treat moving targets (see Redundancy and moving targets).

## Choosing a scheme

The table collects the statements the sources make about each family. "Needs" lists what must be known or estimated; "Typical failure" lists the failure modes the sources report.

| Scheme | Feature $\mathbf s$ | Needs | Typical failure |
|---|---|---|---|
| Image-based (IBVS) | Image coordinates of points, lines, other primitives | Depth of each point (or its desired value) and coarse intrinsics; no 3-D model of the object | Local minima for $k>6$ features; interaction-matrix singularities; camera retreat; features may leave the image (constant matrix, distant start); poor depth estimate can destabilise |
| Position-based (PBVS) | Camera pose parameters $(\mathbf t, \theta\mathbf u)$ | Camera intrinsics and a 3-D object model (pose estimation in the loop) | Pose-estimation noise enters $\mathbf e$ and $\mathbf L_e$; features may leave the field of view; no image-space control |
| Hybrid (2 1/2 D) | Part pose (rotation, from a homography or epipolar geometry), part image | A partial pose estimate (rotation $\theta\mathbf u$ and depth ratio $Z/Z^*$); one unknown constant, the desired depth $Z^*$ | Epipolar geometry degenerates near convergence; homography decomposition has two solutions (resolved with knowledge of the desired pose) |
| Partitioned | Image features, with the optic-axis motion split off | Point features and a goal image; no explicit 3-D information | Features can leave the field of view; the feature error is not monotonic |
| Direct (photometric) | All pixel intensities | A desired image, a coarse constant depth $Z^*$, the image gradient | Cost nearly flat along two directions; only local convergence; assumes luminance constancy or a lighting model |

Chaumette and Hutchinson summarise the IBVS/PBVS choice as a set of trade-offs without a definitive answer: IBVS with a monocular camera is robust to calibration error and image noise but is unreliable for large displacements; PBVS lets the camera follow, in theory, an optimal Cartesian trajectory (a straight line for $\mathbf s = ({}^{c^*}\mathbf t_c, \theta\mathbf u)$) when the pose estimate is good, but is sensitive to pose error.

The architecture adds three independent axes. A camera is mounted on the end-effector (eye-in-hand) or fixed in the workspace (eye-to-hand). The controller is hierarchical (dynamic look-and-move: vision supplies set-points to a joint controller) or computes joint inputs itself (direct visual servo); Hutchinson et al. adopt look-and-move, as do nearly all implementations they survey. A system is endpoint open-loop (EOL) when only the target is observed and endpoint closed-loop (ECL) when both target and end-effector are observed; ECL is less sensitive to calibration but needs the end-effector to remain in the field of view.

# Mathematical Description

## Interaction matrix and control law

:::definition[Interaction matrix]
The interaction matrix $\mathbf L_s \in \mathbb R^{k \times 6}$ relates the feature velocity to the camera velocity,

$$\dot{\mathbf s} = \mathbf L_s\,\mathbf v_c.$$

With constant $\mathbf s^*$, $\dot{\mathbf e} = \mathbf L_e \mathbf v_c$ with $\mathbf L_e = \mathbf L_s$. The same object is called the image Jacobian by Hutchinson et al. and was introduced by Espiau, Chaumette and Rives as the interaction matrix, derived as the differential of a sensor signal viewed as a map from the camera-scene relative pose to $\mathbb R^p$.
:::

Imposing the exponential decrease $\dot{\mathbf e} = -\lambda \mathbf e$ gives

$$\mathbf v_c = -\lambda\,\mathbf L_e^+\,\mathbf e, \qquad \mathbf L_e^+ = (\mathbf L_e^\top \mathbf L_e)^{-1}\mathbf L_e^\top \ \text{ for full column rank 6}.$$

Because $\mathbf L_e$ cannot be known exactly, the implemented law is $\mathbf v_c = -\lambda\,\widehat{\mathbf L_e^+}\,\mathbf e$. For $k<6$ features the right inverse $\mathbf J^\top(\mathbf J\mathbf J^\top)^{-1}$ is used and motions in the null space of the Jacobian are unobserved; for $k=6$ with a nonsingular matrix the plain inverse applies (Hutchinson et al.).

## Point features

For a point with normalised image coordinates $x = X/Z$, $y = Y/Z$ in a perspective camera, using $\dot{\mathbf X} = -\mathbf v_c - \boldsymbol\omega_c \times \mathbf X$,

$$\mathbf L_{\mathbf x} = \begin{bmatrix} -1/Z & 0 & x/Z & xy & -(1+x^2) & y \\ 0 & -1/Z & y/Z & 1+y^2 & -xy & -x \end{bmatrix}.$$

The same matrix appears in Espiau et al. (the "optical flow" matrix with focal length 1) and in Chaumette 1998. It depends on the unknown depth $Z$ through the translational columns. Stacking points gives $\mathbf L_s$; at least three points are needed for six degrees of freedom. Three points admit configurations where $\mathbf L_s$ is singular, and the same image of three points can be produced from four camera poses, so more than three points are normally used.

For a stereo pair, stacking the left and right point matrices (after a spatial-motion transform to a common sensor frame) gives a $4\times 6$ matrix of rank 3, because a 3-D point has three independent parameters and the two observations obey the epipolar constraint ([epipolar-geometry](/atlas/epipolar-geometry)). Two points give rank 5.

Other primitives have their own interaction matrices (Espiau et al.): straight lines, parameterised by $(\rho, \theta)$ with the angle error taken modulo $2\pi$; ellipses, whose matrix has rank 5 and drops to rank 3 for a centred circle; and spheres, rank 3.

## Choice of the estimate $\widehat{\mathbf L_e^+}$

Chaumette and Hutchinson compare three estimates for points.

- $\mathbf L_e^+$ at the current features and depths: needs the current depth of every point each iteration; image trajectories are almost straight, and the 3-D behaviour is reported as unsatisfactory.
- $\mathbf L_{e^*}^+$ at the desired pose (constant): needs only the desired depths and no 3-D estimation during the servo; converges for large displacements but with poor behaviour far from convergence.
- $\bigl(\tfrac12(\mathbf L_e + \mathbf L_{e^*})\bigr)^+$: reported to perform well in practice.

Espiau et al. use the constant model $\widehat{\mathbf L} = \mathbf L|_{\mathbf s = \mathbf s^*}$ in all experiments. Numerically estimated matrices (least squares over $N>6$ known motions, or Broyden updates) are possible for IBVS but admit no stability analysis (Chaumette and Hutchinson, Part II).

## Position-based features

With the pose as feature, $\mathbf s = (\mathbf t, \theta\mathbf u)$, where $\theta\mathbf u$ is the axis-angle rotation. For $\mathbf t = {}^c\mathbf t_o$ the error matrix is

$$\mathbf L_e = \begin{bmatrix} -\mathbf I_3 & [{}^c\mathbf t_o]_\times \\ \mathbf 0 & \mathbf L_{\theta\mathbf u} \end{bmatrix}, \qquad \mathbf L_{\theta\mathbf u} = \mathbf I_3 - \frac{\theta}{2}[\mathbf u]_\times + \Bigl(1 - \frac{\operatorname{sinc}\theta}{\operatorname{sinc}^2\frac{\theta}{2}}\Bigr)[\mathbf u]_\times^2,$$

with $\mathbf L_{\theta\mathbf u}$ non-singular for $\theta \ne 2k\pi$ (Chaumette and Hutchinson, Part I; the expression for $\mathbf L_{\theta\mathbf u}$ is attributed there to Malis et al.). Choosing $\mathbf t = {}^{c^*}\mathbf t_c$ makes $\mathbf L_e$ block-diagonal. With a perfect pose estimate this choice gives a straight Cartesian path of the camera; the pose itself comes from a pose-estimation step ([pose-estimation](/atlas/pose-estimation)) whose output enters both $\mathbf e$ and $\mathbf L_e$.

Hutchinson et al. give the corresponding Cartesian formulation: a kinematic error function on the task space $SE(3)$ and a proportional law, for example $\mathbf u_3 = -k\,\mathbf E_{pp}$ for a point-to-point error, lifted to a full velocity screw through a right inverse.

## Hybrid, partitioned and direct schemes

**Hybrid (2 1/2 D).** The feature is split into a translational part $\mathbf s_t$ and a rotation $\theta\mathbf u$, so that $\dot{\mathbf s}_t = \mathbf L_v \mathbf v_c + \mathbf L_\omega \boldsymbol\omega_c$. With $\boldsymbol\omega_c = -\lambda\theta\mathbf u$ the translation is $\mathbf v_c = -\mathbf L_v^+(\lambda \mathbf e_t + \mathbf L_\omega\boldsymbol\omega_c)$. For the 2 1/2 D scheme $\mathbf s_t = (\mathbf x, \log Z)$, $\mathbf L_v$ is triangular and always invertible, the ratio $Z/Z^*$ comes from a partial pose estimate, and the scheme is globally asymptotically stable in perfect conditions with $k=6$ (Chaumette and Hutchinson, Part II, which attributes the 2 1/2 D partitioning to Malis, Chaumette and Boudet). The rotation and depth ratio are obtained from a homography $\mathbf H = \mathbf R + \mathbf t\,\mathbf n^{*\top}/d^*$ whose decomposition has two solutions, resolved with knowledge of the desired pose; four coplanar matches suffice ([homography](/atlas/homography)).

**Partitioned.** Corke and Hutchinson isolate the optic-axis motion, $\dot{\mathbf f} = \mathbf J_{xy}\dot{\mathbf r}_{xy} + \mathbf J_z \dot{\mathbf r}_z$, and solve $\dot{\mathbf r}_{xy} = \mathbf J_{xy}^+(\dot{\mathbf f} - \mathbf J_z\dot{\mathbf r}_z)$. The optic-axis motion $\dot{\mathbf r}_z = (T_z, \omega_z)$ is computed from two scalar features: $\omega_z = \gamma_{\omega_z}(\theta^*_{ij} - \theta_{ij})$, with $\theta_{ij}$ the in-image angle of the segment joining points $i$ and $j$, and $T_z = \gamma_{T_z}(\sigma^* - \sigma)$ with $\sigma = \sqrt{\text{area}}$ of the polygon of the feature points. No explicit 3-D information is used. A repulsive potential at the image border, mapped to $T_z$, keeps the features in view. In contrast, the hybrid methods they discuss use the epipolar geometry and a homography decomposition for the rotation and require coplanar points. The area and angle features work best when the target normal is within about $\pm 40^\circ$ of the optical axis; otherwise perspective shrinks the apparent area, so the camera first approaches the target, and alters the segment angle.

**Direct (photometric).** Collewet and Marchand take the whole image as the feature, $\mathbf s = \mathbf I(\mathbf p)$, a vector of $k = N\times M$ pixel intensities, and $\mathbf e = \mathbf I(\mathbf p) - \mathbf I(\mathbf p^*)$. Under temporal luminance constancy ($\dot I = 0$) the interaction matrix row of a pixel is $\mathbf L_I = -\nabla I^\top \mathbf L_{\mathbf x}$, with $\mathbf L_{\mathbf x}$ the point matrix above and a single coarse constant depth $Z^*$. A Phong reflection model adds terms for non-Lambertian scenes and moving lights. No tracking or matching is required, only the spatial image gradient (the constraint is the optical-flow constraint equation, see [optical-flow](/atlas/optical-flow)). The cost $\tfrac12\|\mathbf e\|^2$ is minimised with a Levenberg-Marquardt form $\mathbf v = -\lambda(\mathbf H + \mu\,\mathrm{diag}(\mathbf H))^{-1}\widehat{\mathbf L}_I^\top \mathbf e$, with $\mu$ about 1 at the start and about $10^{-2}$ later.

## Eye-to-hand and joint-space control

For a fixed camera the feature depends on the robot joints $\mathbf q$: $\dot{\mathbf s} = \mathbf J_s\dot{\mathbf q} + \partial\mathbf s/\partial t$ with $\mathbf J_s = \mathbf L_s\,{}^c\mathbf V_N\,\mathbf J(\mathbf q)$ for eye-in-hand and $\mathbf J_s = -\mathbf L_s\,{}^c\mathbf V_N\,{}^N\mathbf J(\mathbf q)$ for eye-to-hand, where ${}^c\mathbf V_N$ is a spatial-motion transform between the camera frame and the end-effector frame. The control law is $\dot{\mathbf q} = -\lambda\widehat{\mathbf J_e^+}\mathbf e - \widehat{\mathbf J_e^+}\widehat{\partial\mathbf e/\partial t}$ (Chaumette and Hutchinson, Part II). Flandin, Chaumette and Marchand write the eye-to-hand Jacobian as $-\mathbf L$ composed with the camera-to-control-frame transform, and combine a fixed camera that controls the three translations with an on-board camera that centres a target by rotation; the coupling between the two tasks is set to zero, and the resulting tracking error is compensated.

## Stability

With the Lyapunov function $\mathcal L = \tfrac12\|\mathbf e\|^2$, $\dot{\mathcal L} = -\lambda\,\mathbf e^\top \mathbf L_e\widehat{\mathbf L_e^+}\mathbf e$, so the sufficient condition for global asymptotic stability is $\mathbf L_e\widehat{\mathbf L_e^+} > 0$ for $k=6$, with both matrices of full rank 6 and approximations not too coarse (Chaumette and Hutchinson, Part I; the same positivity condition on $\widehat{\mathbf L_e^+}\mathbf L_e$ appears in Espiau et al. and Chaumette 1998). It is sufficient, not necessary, and with the constant model $\mathbf L|_{\mathbf s=\mathbf s^*}$ it often holds only near the goal. For $k>6$, $\mathbf L_e\widehat{\mathbf L_e^+}$ is $k\times k$ of rank at most 6 and cannot be positive definite; only local asymptotic stability follows, from a condition on $\widehat{\mathbf L_e^+}\mathbf L_e$, and the size of the stable neighbourhood is stated to be an open issue though large in practice. Global asymptotic stability of PBVS is established only under the hypothesis of perfect pose parameters (Part I); beyond that it cannot be demonstrated, because the true task Jacobian factors into the Jacobian of the pose estimator with respect to the features and the feature Jacobian, and the first factor depends on the estimator and is analytically unknown (Chaumette 1998).

## Redundancy and moving targets

A secondary cost can be minimised in the null space of the main task (Espiau et al.): $\mathbf e_g = \widehat{\mathbf L_e^+}\mathbf e + \mathbf P_e \mathbf e_s$ with $\mathbf P_e = \mathbf I_6 - \widehat{\mathbf L_e^+}\widehat{\mathbf L_e}$. For a moving target $\dot{\mathbf e} = \mathbf L_e\mathbf v_c + \partial\mathbf e/\partial t$; the term is estimated by finite differences, $\widehat{\partial \mathbf e/\partial t} = \widehat{\dot{\mathbf e}} - \widehat{\mathbf L_e}\widehat{\mathbf v}_c$, optionally filtered, or compensated by an integral term, which cancels the tracking error only for a target moving at constant velocity. The error then converges to zero only if $\mathbf L_e\widehat{\mathbf L_e^+}\widehat{\partial\mathbf e/\partial t} = \partial\mathbf e/\partial t$; with $\dot{\mathbf e} = -\lambda\mathbf e + \mathbf b$ it converges to $\mathbf b/\lambda$.

# Numerical Concerns

**Depth and intrinsics.** $\mathbf L_{\mathbf x}$ needs the depth $Z$ and the intrinsics of the normalised coordinates. A correct 3-D estimate matters because the parameters enter the stability condition; a poor estimate can make IBVS unstable, while coarse estimates only perturb the trajectory and do not change the pose reached. Chaumette and Hutchinson report IBVS as remarkably robust to calibration error, and Hutchinson et al. cite results that a servo converges despite significant Jacobian error. The depth of a single point is hard to obtain monocularly, which is why constant matrices at the desired pose are common.

**Conditioning.** Large velocities at the start of a servo with $\mathbf L_e^+$ indicate a high condition number of $\widehat{\mathbf L_e^+}$ there. Feature selection to minimise the condition number of the Jacobian is cited by Hutchinson et al. and Chaumette 1998. A well-conditioned Jacobian does not preclude failure: in the pure-rotation example below the Jacobian is well conditioned at the start.

**Pseudo-inverse choice.** Left and right inverses apply for $k>6$ and $k<6$. Applying the pseudo-inverse in feature space or in joint space yields different solutions: with the camera-velocity law $\mathbf v_c$ is minimal, with the joint-space law $\dot{\mathbf q}$ is minimal. Pseudo-inverses recomputed at the control rate cost time, so constant matrices are common.

**Singularities and local minima.** For $k>6$, any configuration with $\mathbf e \in \ker\widehat{\mathbf L_e^+}$ is a local minimum with zero velocity and non-zero error. With four coplanar points, $\mathbf L_s$ is $8\times 6$ and both $\ker\widehat{\mathbf L_e^+}$ and $\ker\mathbf L_s^\top$ have dimension 2; Chaumette 1998 shows a convergence to such a minimum with a residual of about one pixel per coordinate, while a constant model at the desired pose from the same start reached the global minimum. The kernel of $\widehat{\mathbf L_e^+}$ is not necessarily reachable, so local minima are not proved to exist for every configuration. The ellipse matrix of a centred circle is rank-deficient (rank 3 instead of 5), and crossing such a singularity reduces the dimension of the task.

**Camera retreat and rotation about the optic axis.** With $(x, y)$ point features and straight image-plane paths, a rotation about the optic axis is combined with a translation along it. Corke and Hutchinson model the maximum retreat as $d_{\max} = d_{\mathrm{targ}}/\cos(\alpha/2)$ for a rotation of angle $\alpha$ about the optic axis, which diverges at $\alpha=\pi$. In that case ($\pi$ rad rotation, studied first by Chaumette 1998) the points travel in straight lines to the principal point, the term $\omega_z$ of the law vanishes because the contributions to rotation cancel, the camera retreats to infinity, where the Jacobian has rank 2 instead of 6, and the system "will servo forever without reaching the goal". With the constant desired-pose matrix the camera instead moves straight toward the target, toward $Z = 0$. Smaller rotations stay clear of the singularity but still give an unsatisfactory trajectory. The partitioned scheme of Corke and Hutchinson handles this case, and Chaumette 1998 names 2 1/2 D servoing as a candidate remedy.

**Field of view.** PBVS has no image-space control, so features can leave the image under large errors; the partitioned scheme needs the potential-field mechanism, which can chatter at discrete time and let points pass through at high rotation rates.

**Pose-estimation noise.** Single-image PBVS with noisy points can produce pose errors that affect accuracy and stability, the perspective-from-$N$-points problem is ill-conditioned for planar targets, and a non-coplanar object gives satisfactory results. Hutchinson et al. recommend smoothing the computed pose, at the cost of delay. Where the epipolar geometry supplies the partial pose, it degenerates when current and desired images are similar, so a homography is preferred near convergence.

**Latency and gain.** Delay in the visual loop destabilises the system as gain grows; Hutchinson et al. contrast 14 or 28 ms position loops with 33 or 40 ms vision. Gains are tuned empirically; the proportional law drives static error to zero without implying tracking performance on moving targets.

**Photometric scale.** The photometric feature vector has 76800 entries for a $320\times 240$ image; the interaction matrix can be recomputed each iteration on a desktop processor, and higher resolutions raise the cost without a control benefit. The Hessian $\mathbf H^* = \mathbf L_I^{*\top}\mathbf L_I^*$ at the desired pose has rank 4 for a plane parallel to the image: the cost is nearly flat along two compensating translation-rotation directions regardless of image content, which motivates the Levenberg-Marquardt form. Convergence is shown empirically and is local.

# Where it appears

The concept supplies the common framework for the servoing pages:

- [image-based-visual-servoing](/atlas/image-based-visual-servoing): the task-function control law on image features and the point interaction matrix.
- [photometric-visual-servoing](/atlas/photometric-visual-servoing): direct servoing on image luminance with a modified Levenberg–Marquardt law.
- [hybrid-2-5d-visual-servoing](/atlas/hybrid-2-5d-visual-servoing): partial pose from a homography, with decoupled rotation and translation control.
- [pose-estimation](/atlas/pose-estimation): the estimate of the camera pose is the feature vector of position-based servoing, and its noise and degeneracies carry into the control law.
- [pinhole-camera-model](/atlas/pinhole-camera-model): the perspective projection defines the normalised coordinates and the point interaction matrix.
- [epipolar-geometry](/atlas/epipolar-geometry) and [homography](/atlas/homography): hybrid and 2 1/2 D schemes obtain the partial pose from them; the stereo Jacobian rank deficiency is the epipolar constraint.
- [optical-flow](/atlas/optical-flow): the photometric interaction matrix rests on the optical-flow constraint equation.
- [tsai-lenz-handeye](/atlas/tsai-lenz-handeye): hand-eye calibration supplies the constant camera-to-effector transform ${}^c\mathbf V_N$ of the eye-in-hand Jacobian.
- [lucas-kanade](/atlas/lucas-kanade): the sum-of-squared-differences area tracker of Hutchinson et al. (their Section VI-B) leads to a normal-equation system of the same form; the tutorial does not state an equivalence.

Position-based servoing and partitioned servoing are described here only through the sources cited above and have no page of their own.

# References

1. F. Chaumette, S. Hutchinson. *Visual servo control. I. Basic approaches.* IEEE Robotics & Automation Magazine, 13(4):82-90, 2006.
2. F. Chaumette, S. Hutchinson. *Visual servo control. II. Advanced approaches.* IEEE Robotics & Automation Magazine, 14(1):109-118, 2007.
3. S. Hutchinson, G. D. Hager, P. Corke. *A tutorial on visual servo control.* IEEE Transactions on Robotics and Automation, 12(5):651-670, 1996.
4. B. Espiau, F. Chaumette, P. Rives. *A new approach to visual servoing in robotics.* IEEE Transactions on Robotics and Automation, 8(3), 1992.
5. F. Chaumette. *Potential problems of stability and convergence in image-based and position-based visual servoing.* In The Confluence of Vision and Control, LNCIS 237, pp. 66-78, 1998.
6. P. Corke, S. Hutchinson. *A new partitioned approach to image-based visual servo control.* IEEE Transactions on Robotics and Automation, 17(4):507-515, 2001.
7. G. Flandin, F. Chaumette, E. Marchand. *Eye-in-hand/eye-to-hand cooperation for visual servoing.* IEEE International Conference on Robotics and Automation, pp. 2741-2746, 2000.
8. C. Collewet, E. Marchand. *Photometric visual servoing.* IEEE Transactions on Robotics, 27(4):828-834, 2011.
