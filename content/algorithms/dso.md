---
title: "DSO (Direct Sparse Odometry)"
date: 2026-12-13
summary: "Monocular visual odometry that jointly minimises a photometric error over poses, intrinsics, affine brightness parameters and per-point inverse depths in a sliding window of keyframes, with no keypoints and no geometry prior."
tags: ["classical", "optimization", "probabilistic", "pose-estimation", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, bundle-adjustment, pose-estimation, image-pyramid, epipolar-geometry]
failureModes: []
sources:
  primary: engel2018-dso
  references: [engel2014-lsd-slam, murartal2015-orb-slam, forster2014-svo]
  notes: |
    Engel, Koltun and Cremers, IEEE TPAMI 2018 (locators refer to arXiv v2,
    7 Oct 2016). Photometric model Eqs. 2-3; residual Eqs. 4-7; energy
    Eqs. 8-9; Gauss-Newton with First Estimate Jacobians Eqs. 10-14;
    Schur-complement marginalisation Eqs. 15-19; keyframe distance score
    Eq. 20. Constants: 8-pixel pattern, N_f = 7, N_p = 2000, 32 x 32 blocks
    with g_th = 7, T_kf = 1, at most 6 Gauss-Newton iterations. The paper
    gives no values for c (Eq. 7), the Huber threshold gamma, or the
    keyframe weights w_f, w_ft, w_a.
---

# Goal

Estimate the trajectory of a single moving camera and a sparse set of 3D points from an image stream by minimising a photometric error on pixel intensities, not a geometric error on extracted keypoints. The method is direct (intensities enter the cost) and sparse (a few thousand independent points, no smoothness or geometry prior between them). The output is a pose $T_i\in SE(3)$ per keyframe, per-frame affine brightness parameters $(a_i,b_i)$, global camera intrinsics $c$, and one inverse depth $d_p$ per point in its host frame. Camera poses, intrinsics, brightness parameters and all inverse depths are optimised jointly, which makes the method the photometric equivalent of windowed sparse bundle adjustment. It is a pure visual odometry: it has no loop closure and no relocalisation.

# Algorithm

## Notation and conventions

A pinhole camera is assumed and radial distortion is removed in a preprocessing step; other invertible camera models are possible at higher cost. $\Pi_c$ projects a 3D point to pixel coordinates with intrinsics $c$, and $\Pi_c^{-1}(p,d_p)$ back-projects pixel $p$ with inverse depth $d_p$ to a 3D point in the camera frame of the frame hosting $p$. Poses act as world-to-camera transforms: the relative transform $\begin{bmatrix}R&t\\0&1\end{bmatrix}:=T_jT_i^{-1}$ (Eq. 6) takes a point in the camera frame of $i$ to the camera frame of $j$. Pose updates are left-multiplicative (Eq. 1),

$$
x_i\boxplus T_i := e^{\hat{x}_i}\cdot T_i,\qquad x_i\in\mathfrak{se}(3)\ \text{written as a vector in }\mathbb{R}^6 .
$$

## Photometric camera model

An observed image value is $I_i(x)=G\bigl(t_iV(x)B_i(x)\bigr)$ (Eq. 2), where $B_i$ is the scene irradiance, $t_i$ the exposure time of frame $i$, $V:\Omega\to[0,1]$ the lens vignetting and $G:\mathbb{R}\to[0,255]$ the non-linear response function. When $G$, $V$ and $t_i$ are known, every frame is corrected as the very first step, and $I_i$ then denotes the corrected image (Eq. 3):

$$
I'_i(x):=t_iB_i(x)=\frac{G^{-1}\bigl(I_i(x)\bigr)}{V(x)} .
$$

When no photometric calibration is available, $t_i=1$ and the brightness-parameter prior weights $\lambda_a=\lambda_b=0$ (below). The brightness change between a host frame $i$ and a target frame $j$ is modelled as an affine transfer with the multiplicative factor parametrised as $e^{a}$. The logarithmic parametrisation of $e^{-a_i}$ prevents the factor from becoming negative and avoids numerical problems from multiplicative drift. The maximum-likelihood estimator of a multiplicative factor is biased when both variables are noisy, which makes $a$ drift in the unconstrained case $\lambda_a=0$; this generally has little effect on the estimated poses, but may introduce a bias when the scene has only few, weak intensity variations.

## Photometric error and energy

:::definition[Photometric error of a point]
For a point $p$ hosted in frame $i$ and observed in frame $j$, with $\mathcal{N}_p$ the residual pattern of 8 pixels around $p$ (Fig. 4 of the paper), $p'$ the projection of a pattern pixel into frame $j$, $b_i,b_j$ the brightness offsets, $a_i,a_j$ the log brightness factors, $w_p$ a per-pixel weight and $\|\cdot\|_\gamma$ the Huber norm with threshold $\gamma$:

$$
E_{pj}:=\sum_{p\in\mathcal{N}_p} w_p\,\Bigl\|\bigl(I_j[p']-b_j\bigr)-\frac{t_je^{a_j}}{t_ie^{a_i}}\bigl(I_i[p]-b_i\bigr)\Bigr\|_\gamma .
$$

The projection is, with $d_p$ the inverse depth of the point,

$$
p'=\Pi_c\bigl(R\,\Pi_c^{-1}(p,d_p)+t\bigr) .
$$
:::

:::definition[Gradient weight]
The weight down-weights pixels with high gradient (Eq. 7):

$$
w_p:=\frac{c^2}{c^2+\|\nabla I_i(p)\|_2^2} .
$$
:::

The paper states no numeric value for the constant $c$ of Eq. 7 and none for the Huber threshold $\gamma$; neither is given in the text, captions or footnotes. Because each point has a single unknown (its inverse depth) and no regulariser is used, the pattern must have $|\mathcal{N}_p|>1$ pixels for all model parameters to be well-constrained when optimising over only two frames (Fig. 4 caption).

:::definition[Total energy]
With $F$ the set of active keyframes, $\mathcal{P}_i$ the points hosted in frame $i$ and $\mathrm{obs}(p)$ the frames in which $p$ is observed (Eq. 8):

$$
E_{\mathrm{photo}}:=\sum_{i\in F}\ \sum_{p\in\mathcal{P}_i}\ \sum_{j\in\mathrm{obs}(p)}E_{pj} .
$$

When exposure times are known, a prior on the brightness parameters is added (Eq. 9):

$$
E_{\mathrm{prior}}:=\sum_{i\in F}\bigl(\lambda_aa_i^2+\lambda_bb_i^2\bigr) .
$$
:::

A residual depends on two frames, the host and the target. This adds off-diagonal entries to the pose-pose block of the Hessian but does not affect the sparsity pattern after the Schur complement is applied. The model allows some observations (pixel values) to be used several times and others not at all; the authors argue the effect is negligible.

## Windowed Gauss-Newton with First Estimate Jacobians

The state is optimised by Gauss-Newton on $E_{\mathrm{photo}}$ over the sliding window of keyframes. With residual vector $r$, Jacobian $J$ and diagonal weight matrix $W$ (Eq. 10),

$$
H=J^\top WJ,\qquad b=-J^\top Wr,\qquad \delta=H^{-1}b,\qquad x_{\mathrm{new}}\leftarrow\delta+x \quad(\text{Eq. 14}).
$$

The residual is evaluated at the current state $\zeta=x\boxplus\zeta_0$ (Eq. 11),

$$
r_k=r_k(x\boxplus\zeta_0)=\bigl(I_j[p'(T_i,T_j,d,c)]-b_j\bigr)-\frac{t_je^{a_j}}{t_ie^{a_i}}\bigl(I_i[p]-b_i\bigr),
$$

and the Jacobian is taken with respect to an additive increment (Eq. 12), $J_k=\partial r_k\bigl((\delta+x)\boxplus\zeta_0\bigr)/\partial\delta$. It factors as (Eq. 13)

$$
J_k=\bigl[\,J_IJ_{\mathrm{geo}},\ J_{\mathrm{photo}}\,\bigr],\qquad
J_I=\frac{\partial I_j}{\partial p'},\ \ J_{\mathrm{geo}}=\frac{\partial p'}{\partial\delta_{\mathrm{geo}}},\ \ J_{\mathrm{photo}}=\frac{\partial r_k}{\partial\delta_{\mathrm{photo}}},
$$

with $\delta_{\mathrm{geo}}=(T_i,T_j,d,c)$ and $\delta_{\mathrm{photo}}=(a_i,a_j,b_i,b_j)$. Two approximations are made. First, $J_{\mathrm{photo}}$ and $J_{\mathrm{geo}}$ are evaluated at $x=0$ (First Estimate Jacobians), while $J_I$ is evaluated at the current $x$; this keeps the linearisation consistent and prevents spurious information from accumulating, since the non-linear null-spaces of the energy (absolute pose and scale) would otherwise be corrupted by linearising at different evaluation points. Second, $J_{\mathrm{geo}}$ is the same for all residuals of one point and is evaluated only at the centre pixel. Image derivatives are centred differences at integer positions, bilinearly interpolated. With First Estimate Jacobians the multiplicative and the additive update give the same Jacobian, so $x_{\mathrm{new}}\leftarrow\log(\delta\boxplus e^{x})$ is equally valid.

After each update, $\zeta_0\leftarrow x\boxplus\zeta_0$ and $x\leftarrow0$ for all variables not in the marginalisation term (in practice all depths and the newest keyframe pose); variables in the marginalisation term keep a fixed tangent space for all later steps. No Levenberg-Marquardt damping is used, justified by the optimisation never starting far from the minimum. Each new keyframe triggers up to 6 Gauss-Newton iterations, with an early break when $\delta$ is small. Each point contributes $|\mathcal{N}_p|=8$ residuals.

Linearisation of $I$ is valid only within a 1-2 pixel radius, so all parameters involved in computing $p'$ must be initialised accurately enough that $p'$ is off by no more than 1-2 pixels; the energy is highly non-convex.

## Marginalisation

Old keyframes and points that leave the field of view are removed from the window by marginalisation, in a manner inspired by Leutenegger et al. The quadratic approximation of the energy at the evaluation point $x_0$ (Eq. 15), with $c$ the constant term, is

$$
\begin{aligned}
E'(x\boxplus\zeta_0)&\approx 2(x-x_0)^\top b+(x-x_0)^\top H(x-x_0)+c\\
&=2x^\top(b-Hx_0)+x^\top Hx+\bigl(c+x_0^\top Hx_0-x_0^\top b\bigr),
\end{aligned}
$$

so that $b':=b-Hx_0$ and $c':=c+x_0^\top Hx_0-x_0^\top b$. Split the variables into $\beta$ (to marginalise) and $\alpha$ (to keep) (Eq. 16):

$$
\begin{bmatrix}H_{\alpha\alpha}&H_{\alpha\beta}\\H_{\beta\alpha}&H_{\beta\beta}\end{bmatrix}
\begin{bmatrix}x_\alpha\\x_\beta\end{bmatrix}=\begin{bmatrix}b'_\alpha\\b'_\beta\end{bmatrix}.
$$

:::definition[Schur-complement marginalisation]
The Schur complement removes $\beta$ (Eqs. 17-19):

$$
\hat H_{\alpha\alpha}=H_{\alpha\alpha}-H_{\alpha\beta}H_{\beta\beta}^{-1}H_{\beta\alpha},\qquad
\hat b'_\alpha=b'_\alpha-H_{\alpha\beta}H_{\beta\beta}^{-1}b'_\beta,
$$

$$
E'(x_\alpha\boxplus(\zeta_0)_\alpha)=2x_\alpha^\top\hat b'_\alpha+x_\alpha^\top\hat H_{\alpha\alpha}x_\alpha ,
$$

a quadratic function that is added to $E_{\mathrm{photo}}$ in later optimisations.
:::

Order of marginalisation: when frame $i$ is marginalised, all points in $\mathcal{P}_i$ and all points not observed in the last two keyframes are marginalised first; the remaining observations of still-active points in frame $i$ are dropped, since they would change the sparsity pattern of $H$ (about half of all residuals in practice, §3.1 Step 3). Because the geometry-geometry block (one inverse depth per point) is diagonal, the Schur complement over the points is cheap.

## Front end

The window holds up to $N_f=7$ active keyframes and about $N_p=2000$ active points. Candidate points are selected on the raw images, before photometric correction.

:::algorithm[DSO, per input frame]
::input[New image; active keyframes with their points and the marginalisation term; photometric calibration $(G,V,t_i)$ if available.]
::output[Pose of the frame; updated window of keyframes, points, brightness parameters and intrinsics.]

1. Track the new frame against the latest keyframe by two-frame direct image alignment on a multi-scale image pyramid, initialised with a constant-motion model. The depth map used is built by projecting all active points into the keyframe and slightly dilating them. If the final RMSE is more than twice that of the previous frame, try up to 27 small rotations on the coarsest pyramid level (about 0.5 ms per try).
2. Decide whether the frame becomes a keyframe: a keyframe is taken if $w_ff+w_{f_t}f_t+w_aa>T_{kf}$ (definitions below).
3. Track existing candidates in each subsequent frame by a discrete search along the epipolar line that minimises the photometric error of Eq. 4, and, for a new keyframe, select new candidate points; the resulting depth and variance only initialise a point once it is activated.
4. Activate candidates so that they maximise the distance to the points already projected into the keyframe, then run the windowed Gauss-Newton optimisation (up to 6 iterations).
5. Marginalise: drop a keyframe with fewer than 5% of its points visible in the newest keyframe; if more than $N_f$ keyframes remain active, remove the one maximising the score of Eq. 20. The two newest keyframes are always kept. Remove outlier points.
:::

**Keyframe criterion.** With $f:=\bigl(\tfrac1n\sum_i\|p-p'\|^2\bigr)^{1/2}$ the mean-square optical flow from the last keyframe to the latest frame, $f_t$ the same quantity with the warped point $p_t$ computed with $R=I_{3\times3}$ (translation-only flow), and $a:=\bigl|\log\bigl(e^{a_j-a_i}t_jt_i^{-1}\bigr)\bigr|$ the relative brightness factor, a keyframe is created when the weighted sum above exceeds $T_{kf}$. With $T_{kf}=1$ about 8 keyframes per second result; the system initially takes around 5-10 keyframes per second and sparsifies them afterwards through marginalisation. The paper gives no values for the weights $w_f$, $w_{f_t}$, $w_a$.

:::definition[Keyframe distance score]
Used to choose which keyframe to marginalise, with $d(i,j)$ the Euclidean distance between keyframes $i$ and $j$ and $\epsilon$ a small constant (Eq. 20):

$$
s(I_i)=\sqrt{d(i,1)}\sum_{j\in[3,n]\setminus\{i\}}\bigl(d(i,j)+\epsilon\bigr)^{-1} .
$$
:::

**Candidate selection.** $N_p$ candidates are chosen per new keyframe, evenly over the image, with a region-adaptive gradient threshold: the image is split into $32\times32$ blocks, and for each block the threshold is the median absolute gradient plus $g_{th}$, with $g_{th}=7$ (and $g_{th}=3$ for ICL-NUIM). Second and third passes use block sizes $2d$ and $4d$ and a decreased threshold. Restricting candidates to FAST corners significantly reduces accuracy and robustness (Fig. 17 caption).

**Outliers.** A candidate is removed when the minimum of the epipolar search is not sufficiently distinct, and a point is removed when its photometric error of Eq. 4 exceeds a threshold that adapts to the median residual of the frame.

# Implementation

Marginalisation of the point block, page's own illustration of Eqs. 17-18 for a diagonal $H_{\beta\beta}$ (one inverse depth per point, as in the geometry-geometry block above); here $H_{\beta\alpha}=H_{\alpha\beta}^\top$.

```rust
/// Eqs. 17-18 with diagonal H_bb: updates h_aa and b_a in place.
/// h_ab[i][k]: H_alpha,beta; h_bb[k]: diagonal of H_beta,beta; b_b[k]: b'_beta.
fn schur_marginalise_points(
    h_aa: &mut [Vec<f64>], b_a: &mut [f64],
    h_ab: &[Vec<f64>], h_bb: &[f64], b_b: &[f64],
) {
    for k in 0..h_bb.len() {
        let inv = 1.0 / h_bb[k];                       // H_bb^{-1} (diagonal)
        for i in 0..b_a.len() {
            b_a[i] -= h_ab[i][k] * inv * b_b[k];       // b'_a - H_ab H_bb^{-1} b'_b
            for j in 0..b_a.len() {
                h_aa[i][j] -= h_ab[i][k] * inv * h_ab[j][k]; // H_aa - H_ab H_bb^{-1} H_ba
            }
        }
    }
}
```

The photometric residual of one pattern pixel (Eq. 11) and its gradient weight (Eq. 7), page's own illustration; the sampled values and $c$ are inputs, since the paper gives no value for $c$.

```rust
/// Eq. 11: residual of one pattern pixel.
/// i_j_at_pp = I_j[p'], i_i_at_p = I_i[p]; (t, a, b) per frame.
fn residual(i_j_at_pp: f64, i_i_at_p: f64, ti: f64, ai: f64, bi: f64,
            tj: f64, aj: f64, bj: f64) -> f64 {
    (i_j_at_pp - bj) - (tj * aj.exp()) / (ti * ai.exp()) * (i_i_at_p - bi)
}

/// Eq. 7: w_p = c^2 / (c^2 + |grad I_i(p)|^2).
fn gradient_weight(c: f64, grad_x: f64, grad_y: f64) -> f64 {
    c * c / (c * c + grad_x * grad_x + grad_y * grad_y)
}
```

# Remarks

- Evaluation protocol (§4): TUM monoVO (50 sequences, 105 minutes, 190'000 frames), EuRoC MAV (11 sequences, 19 minutes) and ICL-NUIM (8 sequences, 4.5 minutes), with 500, 220 and 80 runs, the 220 for EuRoC MAV, forwards and backwards. No photometric calibration is applied on EuRoC MAV and ICL-NUIM. Most results are non-real-time: the video is played to ORB-SLAM at 20% speed, and DSO is run sequentialised and single-threaded, about 4x slower than real time, with the same parameters as in the real-time runs; hard real-time results (Intel i7-4910MQ) are shown separately as dashed lines. Explicit loop-closure detection and relocalisation were disabled for ORB-SLAM; local and global BA were kept, so ORB-SLAM could still close incremental loops found through its co-visibility graph. Under these conditions the direct sparse approach clearly outperforms [ORB-SLAM](/atlas/orb-slam) on TUM monoVO and ICL-NUIM in accuracy and robustness, while on EuRoC MAV ORB-SLAM is more accurate but less robust. The paper gives two reasons: no photometric calibration is available there, and the sequences contain many small loops and back-tracking segments that ORB-SLAM's local mapping implicitly closes, whereas the visual-odometry formulation permanently marginalises points and frames that leave the field of view; with ORB-SLAM restricted to keypoints seen within the last 10 s, it performs similar to DSO in accuracy but is less robust. ORB-SLAM is a full SLAM system with loop closure and relocalisation, whereas DSO is a pure odometry; the keyframe policy (many keyframes, then early marginalisation) is stated to be similar to ORB-SLAM.
- Other direct methods: [LSD-SLAM](/atlas/lsd-slam) and SVO consistently failed on most sequences of these benchmarks; the paper names as a major reason that they assume brightness constancy (ignoring exposure changes) while both real-world datasets contain heavy exposure variations; this is a statement about those open-source implementations on these datasets. The candidate-point tracking of §3.2 is stated to be inspired by LSD-SLAM, and the paper contrasts its sparse, prior-free formulation with dense and semi-dense methods that add a geometry prior.
- Settings and scaling: with reduced settings ($N_p=800$ points, $N_f=6$ keyframes, $424\times320$ images, at most 4 Gauss-Newton iterations after a keyframe is created) the system runs at 5x real-time speed (§4.1). The benefit of more points flattens after $N_p=500$, active keyframes have little influence beyond $N_f=7$, and increasing $N_f$ increases the runtime quadratically. Fewer than 4 keyframes per second reduces robustness (strong occlusions and dis-occlusions, such as walking through doors); more than 15 per second decreases accuracy because keyframes are marginalised earlier at less accurate linearisation points (Fig. 18). Marginalising the oldest keyframe instead of using the distance score performs significantly worse.
- Failure regime: the direct model assumes an accurate geometric camera model. Rolling-shutter distortion of a standard rolling-shutter camera easily surpasses a geometric-noise level $\delta_g=3$, and for $\delta_g>1.5$ there likely exists no state for which all residuals lie within the linearisation radius of $I$, so optimisation fails. This can be alleviated by a coarser pyramid level, and the direct model is more susceptible to inaccurate intrinsic calibration than the indirect one; the paper names integrating the rolling shutter into the model as a remedy. In the geometric-versus-photometric noise study (§4.3) the indirect model is much more robust to geometric noise, while the direct model is only slightly more robust to photometric noise (Fig. 21); the paper recommends direct methods for data captured with dedicated machine-vision cameras. Initial alignment can fail on fast or shaky motion (hence the rotation recovery above, only rarely invoked) and, in the real-time parallelised mode where frames are tracked against the second-latest keyframe, during strong exposure changes.
- Ablations (§4.2): brightness constancy (no photometric model) performs worst; known exposure times have little effect on accuracy once vignetting and response are handled; using all points instead of only corners gives a real gain, and more data does not increase tracking accuracy. The paper notes that the energy is strongly non-convex, which is likely to restrict the model to video processing (§5).
- Scope: radial distortion is removed beforehand, which costs field of view on wide-angle cameras; the paper's stereo and IMU remarks (stereo eases initial depth, an IMU can significantly robustify initialisation and would likely make the rotation recovery unnecessary) are not part of the method. The energy can be combined with other optimisation frameworks such as double-windowed bundle adjustment or incremental smoothing and mapping (§5).
- For the choice between this method and ORB-SLAM, see [When to choose ORB-SLAM over DSO](/atlas/orb-slam#when-to-choose-orb-slam-over-dso).

# References

1. J. Engel, V. Koltun, D. Cremers. *Direct Sparse Odometry.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 2018. [arXiv:1607.02565](https://arxiv.org/abs/1607.02565)
2. J. Engel, T. Schöps, D. Cremers. *LSD-SLAM: Large-Scale Direct Monocular SLAM.* European Conference on Computer Vision, 2014.
3. R. Mur-Artal, J. M. M. Montiel, J. D. Tardós. *ORB-SLAM: A Versatile and Accurate Monocular SLAM System.* IEEE Transactions on Robotics, 2015.
4. C. Forster, M. Pizzoli, D. Scaramuzza. *SVO: Fast Semi-Direct Monocular Visual Odometry.* IEEE International Conference on Robotics and Automation, 2014.
