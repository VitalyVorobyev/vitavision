---
title: "KinectFusion"
date: 2026-12-13
summary: "Real-time dense tracking and mapping of room-sized scenes from a handheld depth camera: each frame is aligned by a coarse-to-fine point-to-plane ICP against a surface raycast from a fused truncated signed distance volume, then fused into that volume by a weighted running average."
tags: ["classical", "optimization", "real-time", "multi-scale"]
domain: depth
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, icp-registration, pose-estimation]
failureModes: []
sources:
  primary: newcombe2011-kinectfusion
  references:
    - besl1992-icp
    - klein2007-ptam
  notes: |
    Newcombe et al., ISMAR 2011. Four components (Sec. 3, Fig. 3); surface
    measurement Eqs. 2-4; TSDF fusion Eqs. 5-13; raycast Eqs. 14-15; ICP
    tracking Eqs. 16-26 (Sec. 3.5); limits Sec. 4.3 and Sec. 6.
---

# Goal

Track the six-degree-of-freedom pose of a handheld depth camera and incrementally build a dense surface model of a room-sized indoor scene, from the depth stream alone (no colour, no features). The input is a Kinect depth stream, "a 11-bit 640x480 depth map is generated at 30Hz" (§2.1), with calibrated metric depth per pixel and one constant calibration matrix $K$. The outputs are a camera pose $T_{g,k} \in SE(3)$ per frame $k$, mapping the camera frame at time $k$ into the global frame $g$, and a global truncated signed distance function (TSDF) $S_k(\mathbf p) = [F_k(\mathbf p), W_k(\mathbf p)]$ whose zero level set is the surface. The system runs on a GPU at the 30 Hz sensor rate and, for a fixed voxel resolution, in constant time per frame (§1, §4.2).

The paper's central claim is that tracking is always performed against the fully up-to-date fused model rather than against the previous frame, which "close[s] the loop between mapping and localisation" (§3) and yields "drift-free operation without explicit global optimisation" on its turntable experiment (Fig. 11 caption).

# Algorithm

Notation. $\mathbf u = (u, v)$ is a pixel, $\dot{\mathbf u}$ its homogeneous form, $\dot{\mathbf V}$ a homogenised 3-D point, $\pi$ perspective projection, $R_k(\mathbf u)$ the raw depth map and $\nu[\mathbf x] = \mathbf x / \lVert \mathbf x \rVert_2$. $T_{g,k} = [R_{g,k} \mid \mathbf t_{g,k}]$ maps points from the camera frame of frame $k$ into the global frame; $\mathbf t_{g,k}$ is the camera centre in the global frame.

Each frame passes through four components (§3, Fig. 3):

1. Surface measurement: bilateral-filter the raw depth, back-project to vertices, compute normals, build a three-level pyramid.
2. Pose estimation: multi-scale ICP of the live measurement against the surface predicted from the global model at the previous pose.
3. Surface reconstruction update: fuse the raw depth into the TSDF at the new pose.
4. Surface prediction: raycast the TSDF zero crossing into the camera at the new pose, giving the model prediction used by the next frame.

## Surface measurement (§3.2)

The raw depth is smoothed by a [bilateral filter](/atlas/bilateral-filter) (Eq. 2):

$$
D_k(\mathbf u) = \frac{1}{W_p} \sum_{\mathbf q \in U} N_{\sigma_s}\!\left(\lVert \mathbf u - \mathbf q \rVert_2\right) N_{\sigma_r}\!\left(\lVert R_k(\mathbf u) - R_k(\mathbf q) \rVert_2\right) R_k(\mathbf q), \qquad N_\sigma(t) = \exp(-t^2 \sigma^{-2}),
$$

where $U$ is the filter window and $W_p$ a normalising constant. The vertex map is $V_k(\mathbf u) = D_k(\mathbf u) K^{-1} \dot{\mathbf u}$ (Eq. 3), and the normal map is, from neighbouring vertices (Eq. 4),

$$
N_k(\mathbf u) = \nu\!\left[\big(V_k(u{+}1, v) - V_k(u, v)\big) \times \big(V_k(u, v{+}1) - V_k(u, v)\big)\right].
$$

A validity mask $M_k(\mathbf u)$ is 1 where the depth gives a valid vertex and 0 where depth is missing. A pyramid of $L = 3$ levels is built: the bottom level is the filtered depth, and $D^{l+1}$ is "computed from $D^l$ by block averaging followed by sub-sampling to half the resolution", with values entering the average "only if they are within $3\sigma_r$ of the central pixel"; vertex and normal pyramids follow from Eqs. 3-4 at each level. Global-frame quantities are $V^g_k(\mathbf u) = T_{g,k} \dot V_k(\mathbf u)$ and $N^g_k(\mathbf u) = R_{g,k} N_k(\mathbf u)$. The paper states the bilateral filter "greatly increases the quality of the normal maps produced, improving the data association required in tracking" and shows in Fig. 7 fewer compatibility outliers with it.

## TSDF fusion (§3.3)

For each frame a projective TSDF is computed at every voxel centre $\mathbf p$ in the global frame (Eqs. 6-9):

$$
F_{R_k}(\mathbf p) = \Psi\!\left(\lambda^{-1} \lVert \mathbf t_{g,k} - \mathbf p \rVert_2 - R_k(\mathbf x)\right), \qquad \lambda = \lVert K^{-1} \dot{\mathbf x} \rVert_2, \qquad \mathbf x = \left\lfloor \pi\!\left(K\, T_{g,k}^{-1} \mathbf p\right) \right\rfloor,
$$

$$
\Psi(\eta) = \begin{cases} \min(1, \eta / \mu)\,\mathrm{sgn}(\eta) & \eta \ge -\mu, \\ \text{null} & \text{otherwise.} \end{cases}
$$

Here $\mathbf x$ is the pixel onto which $\mathbf p$ projects, looked up by nearest neighbour with no depth interpolation "to prevent smearing of measurements at depth discontinuities", $\lambda$ scales the ray-length difference into a depth difference, and $\mu$ is the truncation distance. The raw depth $R_k$, not the bilateral-filtered $D_k$, is fused: the early filtering "removes desired high frequency structure and noise alike which would reduce the ability to reconstruct finer scale structures". The per-frame weight $W_{R_k}(\mathbf p)$ is "proportional to $\cos(\theta)/R_k(\mathbf x)$", with $\theta$ the angle between the pixel ray and the surface normal measurement, and "simply letting $W_{R_k}(\mathbf p) = 1$ ... provides good results".

The L2-optimal fused value minimises $\sum_k \lVert W_{R_k} F_{R_k} - F \rVert_2$ (Eq. 10) and is obtained incrementally, point-wise wherever $F_{R_k}(\mathbf p) \ne \text{null}$ (Eqs. 11-12):

$$
F_k = \frac{W_{k-1} F_{k-1} + W_{R_k} F_{R_k}}{W_{k-1} + W_{R_k}}, \qquad W_k = W_{k-1} + W_{R_k}.
$$

Truncating the weight, $W_k \leftarrow \min(W_{k-1} + W_{R_k}, W_\eta)$ (Eq. 13), gives "a moving average surface reconstruction ... enabling reconstruction in scenes with dynamic object motion". The paper notes the projective TSDF is "only correct exactly at the surface ... or if there is only a single point measurement in isolation"; the cosine correction of an earlier method is not applied, and the fused field is said to converge, over many viewpoints, towards an SDF with a pseudo-Euclidean metric that "does not hinder mapping and tracking performance". The truncation is scaled so that a surface measurement is represented by at least one non-truncated voxel on either side, with support increasing linearly with distance from the sensor.

## Surface prediction by raycast (§3.4)

For each pixel the ray $T_{g,k} K^{-1} \dot{\mathbf u}$ is marched from the minimum sensor depth until a positive-to-negative zero crossing of $F$; it stops on a negative-to-positive (back-face) crossing or on leaving the volume, giving a non-surface pixel. The conservative range is "$\approx [0.4, 8]$ meters for the Kinect". The surface normal is the normalised TSDF gradient, scaled per dimension for voxel anisotropy (Eq. 14):

$$
R_{g,k}\,\hat N_k(\mathbf u) = \hat N^g_k(\mathbf u) = \nu\!\left[\nabla F(\mathbf p)\right], \qquad \nabla F = \left[\tfrac{\partial F}{\partial x},\ \tfrac{\partial F}{\partial y},\ \tfrac{\partial F}{\partial z}\right]^\top .
$$

Where $F$ holds positive truncated values the step is taken as less than $\mu$ (ray skipping); the Fig. 6 caption reports an approximately 6 times speed-up. The intersection is refined by linear interpolation between two trilinearly interpolated values $F^+_t$, $F^+_{t+\Delta t}$ either side of the crossing (Eq. 15): $t^* = t - \Delta t\, F^+_t / (F^+_{t+\Delta t} - F^+_t)$.

## Pose estimation by ICP (§3.5)

The tracker is a coarse-to-fine variant of [ICP registration](/atlas/icp-registration). It aligns the live measurement $(V_k, N_k)$ to the model prediction $(\hat V_{k-1}, \hat N_{k-1})$ raycast with the previous pose $T_{g,k-1}$. It differs from point-to-point ICP in three ways: the metric is point-to-plane, correspondences come from projective data association instead of a closest-point search, and the motion step is a linearised $6 \times 6$ system under a small-angle assumption. The paper assumes small inter-frame motion: "by maintaining a high tracking frame-rate, we can assume small motion from one frame to the next".

The energy is the point-to-plane distance (Eq. 16):

$$
E(T_{g,k}) = \sum_{\mathbf u \in U,\ \Omega_k(\mathbf u) \ne \text{null}} \left\lVert \left(T_{g,k} \dot V_k(\mathbf u) - \hat V^g_{k-1}(\hat{\mathbf u})\right)^\top \hat N^g_{k-1}(\hat{\mathbf u}) \right\rVert_2 .
$$

Projective data association (Eq. 17): the live vertex is transformed by the current estimate $\tilde T^z_{g,k}$ (iteration $z$), projected into the prediction as $\hat{\mathbf u} = \pi(K\,\tilde T_{k-1,k} \dot V_k(\mathbf u))$ with $\tilde T_{k-1,k} = T_{g,k-1}^{-1} \tilde T^z_{g,k}$, and accepted ($\Omega_k(\mathbf u) \ne \text{null}$) when $M_k(\mathbf u) = 1$, the vertex distance $\lVert \tilde T^z_{g,k} \dot V_k(\mathbf u) - \hat V^g_{k-1}(\hat{\mathbf u}) \rVert_2$ is at most $\varepsilon_d$, and the angle between $\tilde R^z_{g,k} N_k(\mathbf u)$ and $\hat N^g_{k-1}(\hat{\mathbf u})$ is within $\varepsilon_\theta$ (the paper describes this as a threshold on the distance of vertices and the difference in normal values). The iteration starts from the previous frame's pose $T_{g,k-1}$.

Linearisation. Each iteration uses the small-angle incremental transform (Eq. 18)

$$
\tilde T^z_{inc} = [\tilde R^z \mid \tilde{\mathbf t}^z] = \begin{bmatrix} 1 & \alpha & -\gamma & t_x \\ -\alpha & 1 & \beta & t_y \\ \gamma & -\beta & 1 & t_z \end{bmatrix}, \qquad \tilde T^z_{g,k} = \tilde T^z_{inc}\,\tilde T^{z-1}_{g,k},
$$

with parameter vector $\mathbf x = (\beta, \gamma, \alpha, t_x, t_y, t_z)^\top \in \mathbb R^6$ (Eq. 19). Writing $\tilde V^g_k(\mathbf u) = \tilde T^{z-1}_{g,k} \dot V_k(\mathbf u)$, the incremental transfer is (Eqs. 20-21)

$$
\tilde T^z_{g,k} \dot V_k(\mathbf u) = \tilde R^z \tilde V^g_k(\mathbf u) + \tilde{\mathbf t}^z = G(\mathbf u)\,\mathbf x + \tilde V^g_k(\mathbf u), \qquad G(\mathbf u) = \left[\,[\tilde V^g_k(\mathbf u)]_\times \mid I_{3 \times 3}\,\right],
$$

where $[\cdot]_\times$ is the skew-symmetric matrix. The squared linearised problem is $\min_{\mathbf x \in \mathbb R^6} \sum \lVert E \rVert_2^2$ with (Eqs. 22-23)

$$
E = \hat N^g_{k-1}(\hat{\mathbf u})^\top \left(G(\mathbf u)\,\mathbf x + \tilde V^g_k(\mathbf u) - \hat V^g_{k-1}(\hat{\mathbf u})\right),
$$

giving the normal equations $\sum A^\top A\,\mathbf x = \sum A^\top \mathbf b$ (Eq. 24) with $A^\top = G^\top(\mathbf u)\,\hat N^g_{k-1}(\hat{\mathbf u})$ (Eq. 25) and $\mathbf b = \hat N^g_{k-1}(\hat{\mathbf u})^\top\left(\hat V^g_{k-1}(\hat{\mathbf u}) - \tilde V^g_k(\mathbf u)\right)$ (Eq. 26). Each summand is computed in parallel on the GPU and summed by parallel tree reduction, keeping the upper-triangular part; $\mathbf x$ is then "efficiently computed using a Cholesky decomposition on the host (CPU)", coerced back into an $SE(3)$ transform and composed onto the previous estimate.

The following sketch is this page's own illustration of Eqs. 20-26 for one iteration, not code from the paper.

```python
import numpy as np

def skew(v):
    return np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])

def icp_step(V_tilde, V_hat, N_hat):
    """V_tilde: live vertices under the current estimate (Eq. 20);
    V_hat, N_hat: associated model vertices and normals (global frame)."""
    AtA, Atb = np.zeros((6, 6)), np.zeros(6)
    for v, vh, n in zip(V_tilde, V_hat, N_hat):
        G = np.hstack([skew(v), np.eye(3)])      # Eq. 21, 3x6
        a = G.T @ n                               # Eq. 25
        b = n @ (vh - v)                          # Eq. 26
        AtA += np.outer(a, a)
        Atb += a * b
    return np.linalg.solve(AtA, Atb)              # x = (beta, gamma, alpha, tx, ty, tz)
```

Coarse to fine. Tracking uses "the bottom 3 levels of a vertex and normal map pyramid", iterating for at most $z_{max} = [4, 5, 10]$ iterations in levels $[3, 2, 1]$ respectively, starting at the coarsest level 3; the final pose is $T_{g,k} \leftarrow \tilde T^{z_{max}}_{g,k}$.

Validity checks. A check on the null space of the normal system ensures it is adequately constrained, and a threshold on the magnitude of $\mathbf x$ ensures the small-angle assumption was not drastically broken; failing either puts the system in relocalisation mode. Relocalisation is interactive: the last known pose provides the prediction and the user aligns the live frame with the displayed model (§3.5).

# Parameters not given by the paper

The paper names, but gives no numerical value for, the truncation distance $\mu$, the bilateral spatial and range widths $\sigma_s$ and $\sigma_r$, the weight cap $W_\eta$, the association thresholds $\varepsilon_d$ and $\varepsilon_\theta$, and the stability thresholds; it contains no parameter table. The numbers it does state are the pyramid depth $L = 3$, the iteration schedule $z_{max} = [4, 5, 10]$, the $3\sigma_r$ averaging cutoff, the sensor range $\approx [0.4, 8]$ m, and a default volume of $256^3$ voxels (§4.1). Storage is 16 bits per component of $S(\mathbf p)$, with the paper noting that "as few as 6 bits are required for the SDF value" (§3.3).

# Remarks

- Accuracy evidence is qualitative. The paper reports no numerical trajectory error and no numerical reconstruction error. The drift claims rest on loop-closure figures from a turntable experiment (Figs. 8, 10, 11) in which the Kinect was fixed and the scene rotated, treated as equivalent to a circular camera path (§4.1). Frame-to-frame ICP drifts rapidly (Fig. 8a); using every 8th frame as the reference drastically reduces drift; frame-to-model tracking gives "drift-free operation without explicit global optimisation" (Fig. 11). Small loop-closure artefacts remain (a diagonal slash across the books, Fig. 8 caption). The claim of tracking through agile, rapid motion rests on the accompanying video (§4.3); the paper's only agile-motion figure is a hand-held reconstruction (Fig. 9), with no tracking-error measurement.
- Speed and memory. The paper reports TSDF updates at "over 65 gigavoxels/second (approximately 2 ms per full volume update for a $512^3$ voxel reconstruction)" (§3.3). Fig. 12 uses a $64^3$ volume with every 6th frame and 64 times less memory; Fig. 13 reports timings for $64^3$ to $512^3$ volumes in a $3\,\mathrm{m}^3$ region (figures only, no tables).
- The convergence guarantee of point-to-point [ICP registration](/atlas/icp-registration) requires exact closest points and an exact least-squares step. This tracker uses approximate projective association, a small-angle linearisation and a fixed iteration cap, and the paper makes no convergence claim for it.
- The tracker needs surface geometry that constrains all six degrees of freedom. "A planar scene leaves three of the sensor's 6DOF motion unconstrained in the linear systems null space, resulting in tracking drifting or failure" (§4.3); this is the main failure case in standard indoor scenes.
- Large inter-frame motion breaks both the linearisation and the projective association (§3.5). Depth holes (non-reflective materials, thin structures, glancing incidence) and motion blur give invalid pixels (§2.1). A static scene is assumed by default; the capped weight of Eq. 13 tolerates some motion, and Fig. 7 shows a person stepping into the scene producing association outliers.
- Scale. "Very large exploratory sequences would lead to reconstructions with inevitable drift" visible as misalignment at loop closures, and a dense volume "would require too much memory" for building-scale scenes (§6); sparse representations and relocalisation in large models are left as future work.
- Positioning. The paper contrasts its tracking-and-mapping split with the Parallel Tracking and Mapping system of Klein and Murray, whose mapping component it describes as "nothing but bundle adjustment" (§2.2); this system performs no global optimisation.

# References

1. R. A. Newcombe, S. Izadi, O. Hilliges, D. Molyneaux, D. Kim, A. J. Davison, P. Kohli, J. Shotton, S. Hodges, A. Fitzgibbon. *KinectFusion: Real-Time Dense Surface Mapping and Tracking.* ISMAR 2011.
2. P. J. Besl, N. D. McKay. *A method for registration of 3-D shapes.* IEEE TPAMI 14(2), 1992.
3. G. Klein, D. W. Murray. *Parallel Tracking and Mapping for Small AR Workspaces.* ISMAR 2007.
