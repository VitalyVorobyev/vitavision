---
title: "LSD-SLAM"
date: 2026-12-13
summary: "Direct (feature-less) monocular SLAM that tracks each frame against a keyframe's semi-dense inverse depth map with a depth-variance-normalised photometric error, and keeps a global pose graph of keyframes joined by scale-aware sim(3) edges."
tags: ["classical", "optimization", "graph-based", "probabilistic", "pose-estimation", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, image-pyramid, pose-estimation, optical-flow]
failureModes: []
relations:
  - type: feeds_into
    target: dso
    confidence: low
    caution: "DSO borrows LSD-SLAM's epipolar candidate tracking; its sparse, prior-free joint optimisation is a different formulation."
  - type: compared_with
    target: orb-slam
    confidence: high
sources:
  primary: engel2014-lsd-slam
  references: [klein2007-ptam, murartal2015-orb-slam]
  notes: |
    Engel, Schöps and Cremers, ECCV 2014. Three components (Fig. 3):
    tracking, depth map estimation, map optimization. Equations: se(3)
    Gauss-Newton with left-multiplied increment and IRLS (Eq. 5-9);
    variance-normalised photometric residual (Eq. 12-14) with Huber norm
    (Eq. 15); keyframe selection (Eq. 16); sim(3) alignment with depth
    residual (Eq. 17-19); reciprocal tracking check (Eq. 20); pose-graph
    energy (Eq. 21). Constants: coarsest pyramid level 20 x 15 pixels,
    ten closest keyframes plus one appearance-based candidate, depth maps
    scaled to mean inverse depth 1, Fig. 9 ATE benchmark.
---

# Goal

Estimate the trajectory of a single moving camera and a globally consistent map from an image stream, using image intensities directly rather than extracted keypoints. The map is a pose graph whose vertices are keyframes, each carrying a semi-dense inverse depth map with a per-pixel variance, and whose edges are similarity transforms $\mathrm{sim}(3)$ between keyframes. Because the scale of a monocular reconstruction is unobservable and drifts, scale is a state of the map (one scale factor per edge) rather than a fixed constant, which allows drift in position, orientation and scale to be detected and corrected on loop closure.

# Algorithm

## Notation and conventions

Images are $I:\Omega\to\mathbb{R}$, inverse depth maps are $D:\Omega\to\mathbb{R}^+$ with variance maps $V:\Omega\to\mathbb{R}^+$, and $d=z^{-1}$ is inverse depth. Pixel coordinates $p=(p_x,p_y)^\top$ are normalised: the intrinsic calibration is folded into the image, so $(p_x,p_y,1)^\top$ is a viewing ray in the camera frame. A rigid motion is $G=\begin{bmatrix}R&t\\0&1\end{bmatrix}$ with $R\in SO(3)$, $t\in\mathbb{R}^3$, and a similarity is $S=\begin{bmatrix}sR&t\\0&1\end{bmatrix}$ with $s\in\mathbb{R}^+$; $\xi\in\mathfrak{se}(3)$ has 6 parameters and $\xi\in\mathfrak{sim}(3)$ has 7. $\xi_{ji}$ maps points expressed in camera frame $i$ to camera frame $j$; concatenation is $\xi_{ki}=\xi_{kj}\circ\xi_{ji}$, defined through $\exp$ and $\log$ of the corresponding Lie group.

:::definition[Projective warp]
Pixel $p$ of frame $i$ with inverse depth $d$, moved by $\xi$ and projected:

$$
\omega(p,d,\xi)=\left(\tfrac{x'}{z'},\tfrac{y'}{z'},\tfrac{1}{z'}\right)^\top,\qquad
(x',y',z',1)^\top=\exp_{\mathfrak{se}(3)}(\xi)\,\bigl(\tfrac{p_x}{d},\tfrac{p_y}{d},\tfrac{1}{d},1\bigr)^\top .
$$

The $\mathfrak{sim}(3)$ warp $\omega_s$ is defined analogously with $\exp_{\mathfrak{sim}(3)}$.
:::

## Pipeline

The system has three components that exchange keyframes and depth maps.

```mermaid
flowchart TB
    T["Tracking<br/>align new frame to keyframe, se(3)"] --> D["Depth map estimation<br/>refine keyframe or create new one"]
    D --> M["Map optimization<br/>sim(3) edges and pose graph"]
    D -.->|"current keyframe = tracking reference"| T
```

1. **Tracking.** Each new frame is aligned to the current keyframe over $\mathfrak{se}(3)$. A new frame has no depth map, so its scale is undefined and $\mathfrak{se}(3)$ suffices.
2. **Depth map estimation.** Tracked frames either refine the current keyframe's depth map or, when the camera has moved too far, give rise to a new keyframe.
3. **Map optimization.** A keyframe that stops being the tracking reference is added to the map; its $\mathfrak{sim}(3)$ constraints to other keyframes are estimated and the pose graph is optimised in the background.

## Tracking

:::definition[Variance-normalised photometric error]
For keyframe $i$ and frame $j$, the residual of pixel $p$ and its variance, obtained by propagating the inverse-depth variance $V_i$ and the image noise $\sigma_I^2$ through the residual, are

$$
r_p(p,\xi_{ji}) = I_i(p)-I_j\bigl(\omega(p,D_i(p),\xi_{ji})\bigr),\qquad
\sigma^2_{r_p}=2\sigma_I^2+\Bigl(\tfrac{\partial r_p}{\partial D_i(p)}\Bigr)^2V_i(p),
$$

and the tracking energy, with $\Omega_{D_i}$ the pixels where the keyframe has a depth estimate and $\|\cdot\|_\delta$ the Huber norm, is

$$
E_p(\xi_{ji})=\sum_{p\in\Omega_{D_i}}\Bigl\|\tfrac{r_p^2(p,\xi_{ji})}{\sigma^2_{r_p}(p,\xi_{ji})}\Bigr\|_\delta,\qquad
\|r^2\|_\delta=\begin{cases}\dfrac{r^2}{2\delta}&|r|\le\delta\\[4pt]|r|-\dfrac{\delta}{2}&\text{otherwise,}\end{cases}
$$

applied to the normalised residual.
:::

The weighting by $\sigma^2_{r_p}$ matters because monocular inverse-depth noise varies strongly between pixels, depending on how long they were visible, whereas for RGB-D it is roughly constant. The minimisation is iteratively re-weighted Gauss-Newton: with residual vector $r$, Jacobian $J=\partial r(\varepsilon\circ\xi^{(n)})/\partial\varepsilon\,|_{\varepsilon=0}$ (left-multiplied increment) and diagonal weight matrix $W$,

$$
\delta\xi^{(n)}=-(J^\top WJ)^{-1}J^\top W\,r(\xi^{(n)}),\qquad
\xi^{(n+1)}=\delta\xi^{(n)}\circ\xi^{(n)} .
$$

$(J^\top WJ)^{-1}$ from the last iteration is used as the covariance estimate $\Sigma_\xi$ of the pose, which is a lower bound because the residuals are in practice highly correlated. The covariance depends on whether increments are left- or right-multiplied; left multiplication is used.

## Depth map estimation

If the tracked frame is close enough to the keyframe, its pixels refine the keyframe's depth map by filtering over many pixelwise small-baseline stereo comparisons, interleaved with spatial regularisation, as in the preceding semi-dense visual odometry method of the same group. Otherwise a new keyframe is created when the weighted distance

$$
\mathrm{dist}(\xi_{ji})=\xi_{ji}^\top W\,\xi_{ji}
$$

($W$ a diagonal weight matrix) exceeds a threshold. The new keyframe's depth map is initialised by projecting the points of the previous keyframe into it, regularising, and rescaling to mean inverse depth 1; this scaling factor is incorporated directly into the $\mathfrak{sim}(3)$ pose. The normalisation matters because monocular distances are defined only up to scale: without it the Huber threshold $\delta$ and threshold-based outlier rejection would be ill-defined, and the keyframe-distance threshold is relative to the current scene scale. Depth is defined only for image regions in the vicinity of sufficiently large intensity gradient (semi-dense).

## Map optimization

Constraints are estimated between a keyframe and close-by keyframes (the ten closest, plus one appearance-based loop-closure candidate) by direct $\mathfrak{sim}(3)$ alignment. Photometric error alone does not constrain scale, so a depth residual is added:

:::definition[sim(3) alignment error]
With $p'=\omega_s(p,D_i(p),\xi_{ji})$,

$$
E(\xi_{ji})=\sum_{p\in\Omega_{D_i}}\Bigl\|\tfrac{r_p^2}{\sigma^2_{r_p}}+\tfrac{r_d^2}{\sigma^2_{r_d}}\Bigr\|_\delta,\qquad
r_d(p,\xi_{ji})=[p']_3-D_j([p']_{1,2}),
$$

$$
\sigma^2_{r_d}=V_j([p']_{1,2})\Bigl(\tfrac{\partial r_d}{\partial D_j([p']_{1,2})}\Bigr)^2+V_i(p)\Bigl(\tfrac{\partial r_d}{\partial D_i(p)}\Bigr)^2 .
$$

The Huber weighting acts on the sum, since if one residual is an outlier the other typically is as well.
:::

The depth-map gradient is approximated as zero in this alignment, which significantly speeds up the computation. A candidate edge is accepted only after a reciprocal tracking check: the estimates $\xi_{jki}$ and $\xi_{ijk}$ must be consistent with each other,

$$
e(\xi_{jki},\xi_{ijk})=(\xi_{jki}\circ\xi_{ijk})^\top\bigl(\Sigma_{jki}+\mathrm{Adj}_{jki}\,\Sigma_{ijk}\,\mathrm{Adj}_{jki}^\top\bigr)^{-1}(\xi_{jki}\circ\xi_{ijk}),
$$

where the adjoint $\mathrm{Adj}$ transports $\Sigma_{ijk}$ into the correct tangent space.

:::definition[Pose-graph energy]
With world frame $W$, edge set $\mathcal{E}$ of pairs $(\xi_{ji},\Sigma_{ji})$:

$$
E(\xi_{W1},\dots,\xi_{Wn})=\sum_{(\xi_{ji},\Sigma_{ji})\in\mathcal{E}}
(\xi_{ji}\circ\xi_{Wi}^{-1}\circ\xi_{Wj})^\top\,\Sigma_{ji}^{-1}\,(\xi_{ji}\circ\xi_{Wi}^{-1}\circ\xi_{Wj}) .
$$

It is minimised in the background over all keyframe poses.
:::

:::algorithm[LSD-SLAM, per input frame]
::input[Image $I_j$; current keyframe $(I_i,D_i,V_i)$; keyframe pose graph.]
::output[Pose $\xi_{ji}$ of the frame; updated keyframe depth map or new keyframe; optimised keyframe poses.]

1. Minimise $E_p(\xi_{ji})$ over $\mathfrak{se}(3)$ with iteratively re-weighted Gauss-Newton, starting from the pose of the previous frame.
2. If $\mathrm{dist}(\xi_{ji})$ is below the threshold, refine $D_i,V_i$ by pixelwise small-baseline stereo filtering and regularisation.
3. Otherwise create a new keyframe: project the previous depth map into it, regularise, rescale to mean inverse depth 1.
4. For a keyframe leaving the tracking reference, estimate $\mathfrak{sim}(3)$ edges to its ten closest keyframes and one appearance-based candidate by minimising $E(\xi_{ji})$; keep an edge only if the reciprocal check $e$ passes.
5. In the background, minimise the pose-graph energy over the keyframe poses.
:::

# Implementation

One Gauss-Newton step of the tracking minimisation (page's own illustration of the weighted normal equations above), where the input holds the raw photometric residuals $r_p$, their variances $\sigma^2_{r_p}$ and the Jacobian rows; the function normalises each residual internally. The Huber weight is derived from the norm above: it equals 1 for $|u|\le\delta$ and $\delta/|u|$ otherwise, up to a constant factor.

```rust
/// One IRLS step: returns delta_xi solving (J^T W J) d = -J^T W r.
/// r[i]: photometric residual, var[i]: sigma^2_{r_p}, j[i]: 6 partials of r[i] w.r.t. xi.
fn irls_step(r: &[f64], var: &[f64], j: &[[f64; 6]], delta: f64) -> Option<[f64; 6]> {
    let mut h = [[0.0f64; 6]; 6];
    let mut g = [0.0f64; 6];
    for i in 0..r.len() {
        let u = r[i] / var[i].sqrt();                       // normalised residual
        let huber = if u.abs() <= delta { 1.0 } else { delta / u.abs() };
        let w = huber / var[i];                             // diagonal entry of W
        for a in 0..6 {
            g[a] -= w * j[i][a] * r[i];                     // -J^T W r
            for b in 0..6 { h[a][b] += w * j[i][a] * j[i][b]; } // J^T W J
        }
    }
    // Cholesky solve of h * d = g (h is symmetric positive definite)
    let mut l = [[0.0f64; 6]; 6];
    for a in 0..6 {
        for b in 0..=a {
            let s: f64 = (0..b).map(|k| l[a][k] * l[b][k]).sum();
            if a == b {
                let v = h[a][a] - s;
                if v <= 0.0 { return None; }
                l[a][a] = v.sqrt();
            } else {
                l[a][b] = (h[a][b] - s) / l[b][b];
            }
        }
    }
    let mut y = [0.0f64; 6];
    for a in 0..6 { y[a] = (g[a] - (0..a).map(|k| l[a][k] * y[k]).sum::<f64>()) / l[a][a]; }
    let mut d = [0.0f64; 6];
    for a in (0..6).rev() { d[a] = (y[a] - (a + 1..6).map(|k| l[k][a] * d[k]).sum::<f64>()) / l[a][a]; }
    Some(d) // apply as xi <- exp(d) o xi (left-multiplied increment)
}
```

# Remarks

- Components and cost: tracking of new frames minimises a photometric energy over $\mathfrak{se}(3)$ (6 parameters), since a new frame has no depth map; keyframe poses and keyframe-to-keyframe edges live in $\mathfrak{sim}(3)$ (7 parameters), and edge estimation adds the depth residual that fixes the scale. The paper reports $\mathfrak{sim}(3)$ tracking to be only marginally more expensive than $\mathfrak{se}(3)$ tracking.
- Direct alignment is non-convex, so it needs a sufficiently accurate initialisation. Frame-to-frame tracking is initialised from the previous pose. For loop closures the paper reports that the convergence radius, enlarged by ESM and a coarse pyramid level of only $20\times15$ pixels, was sufficient even for large-scale loop closures; ESM does not significantly increase the precision of dense alignment. Fewer pyramid levels and no ESM track fewer frames (Fig. 10).
- Evaluation on the TUM RGB-D sequences and two simulated sequences (Fig. 9, absolute trajectory RMSE in cm, keyframe count in brackets; the first depth map bootstraps scale, so the figures are not scale-free monocular results): fr2/desk 4.52 (116), fr2/xyz 1.47 (38), sim/desk 0.04 (39), sim/slowmo 0.35 (12). The same table lists a keypoint-based monocular SLAM (PTAM) at "tracking failure" on fr2/desk and 24.28 cm on fr2/xyz, and the preceding semi-dense monocular odometry at 13.50, 3.79, 1.53 and 2.21 cm respectively.
- Stated difficulty: the TUM RGB-D benchmark contains fast rotational motion, strong motion blur and rolling-shutter artifacts. Random-depth initialisation, which locks to a configuration given enough translation, is not evaluated.
- Qualitative demonstration (Fig. 7, 8): a trajectory of roughly 500 m over 6 minutes, and views with average inverse depth from below 20 cm to over 10 m.
- Photometric consistency is assumed with Huber re-weighting for outliers such as occlusions and reflections; the method has no photometric-calibration, exposure or vignetting model. Values of $\delta$, $\sigma_I^2$ and $W$ are not specified.

## When to choose LSD-SLAM over ORB-SLAM

[ORB-SLAM](/atlas/orb-slam) tracks sparse ORB features; LSD-SLAM tracks image intensities against semi-dense depth maps. The only head-to-head numbers were measured by the ORB-SLAM authors (ORB Table III), not by the LSD-SLAM authors, so they carry that protocol.

- Choose LSD-SLAM when a denser map is wanted: it builds semi-dense depth maps (LSD abstract, §1.2), while the ORB-SLAM map is sparse (ORB §IX-C); the ORB-SLAM paper itself calls LSD-SLAM's output more useful for robotics (ORB §II-C).
- Choose LSD-SLAM for little texture, blur or edge-dominated scenes: it keeps edge information that keypoints discard (LSD §1.1), and the ORB-SLAM paper concedes that direct methods are more robust to blur, low texture and asphalt-like high-frequency texture (ORB §IX-B). Neither paper tests this head to head; the ORB-SLAM evaluation excluded the TUM sequences without texture.
- Shared ground: both run in real time on a CPU and correct scale drift with a Sim(3) pose graph (LSD §1.2; ORB §VII-D).
- Choose ORB-SLAM for a safer initialisation: LSD-SLAM starts from a random depth map and needs translational motion to lock to a configuration (LSD §3); ORB-SLAM also needs parallax, but waits until there is enough before initialising and refuses an ambiguous planar scene (ORB §IV, Table III: fr3 nstr tex far, where LSD-SLAM ran with 18.31 cm error). In the ORB-SLAM evaluation the first 10 LSD-SLAM keyframes were discarded (ORB §VIII-B), and on NewCollege LSD-SLAM initialised a corrupted planar map (ORB Fig. 3).
- Choose ORB-SLAM for accuracy and robustness, as measured by its authors (ORB Table III, TUM RGB-D, median over runs): lower trajectory error on all 12 of the 16 sequences where both produced a result, for example fr1 xyz 0.90 cm against 9.00 cm. LSD-SLAM lost track in 3 sequences and was less robust to dynamic objects (fr2 desk with person 0.63 against 31.73 cm; fr3 walk xyz 1.24 against 12.44 cm).
- Loop closing is not compared head to head. LSD-SLAM proposes loop candidates from the 10 closest keyframes plus FAB-MAP appearance matching and verifies them by direct sim(3) alignment, whose convergence radius its authors found sufficient even for large-scale loops (LSD §3.5); the ORB-SLAM paper notes that LSD-SLAM still needs features for loop detection (ORB §II-C). Choose ORB-SLAM when its authors' general case against direct methods applies: a narrower matching baseline, sensitivity to rolling shutter, auto-gain and auto-exposure, and a pose graph that discards sensor measurements (ORB §IX-B).
- Protocol caveat: LSD-SLAM's own reported fr2/xyz error is 1.47 cm, with PTAM at 24.28 cm, bootstrapped from the first depth map (LSD §4.2, Fig. 9). The ORB-SLAM authors measured LSD-SLAM at 2.15 cm and PTAM at 0.20 cm on that sequence and report they could not reproduce the 24.28 cm (ORB §VIII-B).

# References

1. J. Engel, T. Schöps, D. Cremers. *LSD-SLAM: Large-Scale Direct Monocular SLAM.* European Conference on Computer Vision, 2014. [pdf](https://vision.in.tum.de/_media/spezial/bib/engel14eccv.pdf)
2. G. Klein, D. Murray. *Parallel Tracking and Mapping for Small AR Workspaces.* International Symposium on Mixed and Augmented Reality, 2007.
