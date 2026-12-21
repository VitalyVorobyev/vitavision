---
title: "PTAM (Parallel Tracking and Mapping)"
date: 2026-12-13
summary: "Monocular keyframe SLAM for small, mostly static workspaces: a frame-rate tracker and a separately scheduled mapper run in two threads, the mapper refining a map of thousands of patch features by Tukey-robust bundle adjustment on keyframes, initialised from a five-point stereo pair."
tags: ["classical", "optimization", "pose-estimation", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, bundle-adjustment, pose-estimation, feature-matching, epipolar-geometry, pinhole-camera-model, camera-distortion-models, image-pyramid, ransac]
failureModes: []
relations:
  - type: feeds_into
    target: svo
    confidence: medium
    caution: "SVO adopts PTAM's parallel tracking and mapping threads; its experiments compare against the MAV-modified PTAM of Weiss et al."
  - type: generalized_by
    target: orb-slam
    confidence: medium
    caution: "Adds loop closing, invariant relocalisation and automatic initialisation; PTAM is slightly more accurate on 3 of 16 TUM sequences (ORB-SLAM Table III)."
sources:
  primary: klein2007-ptam
  references: [rosten2006-fast, shi-tomasi1994-features, fischler1981-ransac, davison2007-monoslam]
  notes: |
    Klein and Murray, ISMAR 2007. Camera model and pose update (Sec. 5.2,
    Eq. 1-6); patch warp and pyramid level (Sec. 5.3, Eq. 7); robust
    tracking objective (Sec. 5.4, Eq. 8-9); initialisation, keyframe
    insertion, new points (Sec. 6.1-6.2); global and local bundle
    adjustment (Sec. 6.3, Eq. 10-11); timings (Sec. 7, Tables 1-2);
    failure modes (Sec. 8).
---

# Goal

Estimate, at frame rate, the pose of a calibrated hand-held monocular camera in a previously unknown scene, with no known object or initialisation target, while building a map of that scene. The intended use is augmented reality in a small workspace: the scene should be mostly static, not deformable, and small, meaning the user spends most of the time in one place (a desk, one corner of a room, one building facade). The input is a 640x480 greyscale video stream at 30 Hz from a wide-angle (2.1 mm lens) camera with known intrinsics $(f_u, f_v, u_0, v_0)$ and a known radial-distortion parameter $\omega$. The output is a camera pose $E_{CW}$ per frame and a map of $M$ point features and $N$ keyframes. The defining idea is to split tracking and mapping into two separately scheduled threads, so that the tracker is not slaved to map updates and the mapper can afford batch optimisation on keyframes only.

# Algorithm

Let $E_{CW} \in SE(3)$ denote the camera pose, mapping world coordinates to camera coordinates: $\mathbf{p}_{jC} = E_{CW}\,\mathbf{p}_{jW}$, with $\mathbf{p}_{jW}$ the world position of map point $j$ (homogeneous). Image measurements are pixel coordinates $(u, v)$, not normalised coordinates. The map holds $M$ points, each a locally planar textured patch with a world position, a unit normal and a reference to its source pixels (8x8 patches), and $N$ keyframes; reported operating sizes are $M = 2000$ to $6000$ and $N = 40$ to $120$. Each keyframe stores a four-level image pyramid from 640x480 down to 80x60. The map has arbitrary scale; metric scale is imposed by assuming a 10 cm translation between the two views of the initial stereo pair.

## Camera model

A map point projects as $(u, v)^\top = \mathrm{CamProj}(E_{CW}\,\mathbf{p}_W)$. For a camera-frame point $(x, y, z)$ the pinhole projection with the FOV radial-distortion model (attributed in the paper to Devernay and Faugeras) is

$$
\mathrm{CamProj}\big((x,y,z,1)^\top\big) = \begin{pmatrix} u_0 \\ v_0 \end{pmatrix} + \begin{bmatrix} f_u & 0 \\ 0 & f_v \end{bmatrix} \frac{r'}{r} \begin{pmatrix} x/z \\ y/z \end{pmatrix},
$$

$$
r = \sqrt{\frac{x^2 + y^2}{z^2}}, \qquad r' = \frac{1}{\omega}\arctan\!\left(2 r \tan\frac{\omega}{2}\right).
$$

Pose updates are left-multiplied: $E'_{CW} = M E_{CW} = \exp(\boldsymbol{\mu})\,E_{CW}$, where $\boldsymbol{\mu}$ is a six-vector minimal parametrisation of $M \in SE(3)$; typically the first three elements are a translation and the last three a rotation axis scaled by the angle. Partial derivatives of $\mathrm{CamProj}$ are obtained in closed form.

## Two threads

:::algorithm[Parallel tracking and mapping]
::input[Greyscale video frames; camera intrinsics and $\omega$; two key presses from the user for initialisation.]
::output[Per-frame pose $E_{CW}$; map of patch points and keyframes.]

1. **Initialisation (mapper).** On the first key press, take 1000 2D patch-tracks at maximal FAST corners in the lowest pyramid level; the user translates the camera smoothly and presses the key again. The five-point algorithm of Stewénius, Engels and Nistér with RANSAC gives an essential matrix and a triangulated base map, refined by bundle adjustment. A dominant plane is extracted by RANSAC and placed at $z = 0$ for AR content; the method itself makes no assumption of planarity. Initialisation takes around three seconds including user interaction.
2. **Tracker (every frame).** Compute FAST-10 corners on the four pyramid levels; predict the pose with a decaying-velocity motion model; project map points; search the 50 coarsest-scale features over a large radius; update the pose; re-project up to 1000 points and search a tight radius; compute the final pose from coarse and fine measurements together.
3. **Keyframe insertion (tracker to mapper).** A frame is sent as a keyframe when tracking quality is good, more than twenty frames have passed since the last keyframe, and the camera is a minimum distance (scaled by the mean observed depth) from the nearest keypoint already in the map.
4. **Mapper (on keyframes only).** Re-measure map features the tracker skipped; add new points by epipolar search against the keyframe nearest in camera position; run local bundle adjustment after each insertion and global bundle adjustment when idle; in remaining idle time refine data association.
:::

## Tracker

**Patch search.** To find a map point in the current frame, the 8x8 template is affine-warped and compared at FAST corner locations. Let $(u_s, v_s)$ be pixel displacements in the patch's source pyramid level and $(u_c, v_c)$ displacements in level 0 of the current frame. The warp is

$$
A = \begin{bmatrix} \partial u_c/\partial u_s & \partial u_c/\partial v_s \\ \partial v_c/\partial u_s & \partial v_c/\partial v_s \end{bmatrix},
$$

found by back-projecting unit source-pixel displacements onto the patch plane and projecting them into the current frame. The pyramid level $l$ of the current frame is chosen so that $\det(A)/4^l$ is closest to unity, and the template is warped by $A/2^l$ with bilinear interpolation. After subtracting mean intensity, the zero-mean SSD is evaluated at FAST corner locations inside a fixed-radius circle, and the best is accepted if below a threshold. Because integer pixel accuracy is not sufficient at high pyramid levels, a subset of matches is refined to sub-pixel accuracy by the inverse compositional approach of Baker and Matthews, minimising over translation and mean intensity. For tracking, FAST-10 corners are used without non-maximal suppression.

**Pose update.** With measurements $\hat{\mathbf{u}}_j = (\hat u_j, \hat v_j)^\top$ of the points $j \in S$ found in the current frame, the reprojection error is

$$
\mathbf{e}_j = \hat{\mathbf{u}}_j - \mathrm{CamProj}\big(\exp(\boldsymbol{\mu})\,E_{CW}\,\mathbf{p}_j\big),
$$

and the pose update minimises a robust objective,

$$
\boldsymbol{\mu}' = \arg\min_{\boldsymbol{\mu}} \sum_{j \in S} \mathrm{Obj}\!\left(\frac{|\mathbf{e}_j|}{\sigma_j}, \sigma_T\right),
$$

where $\mathrm{Obj}$ is the Tukey biweight, $\sigma_T$ is a robust (median-based) standard-deviation estimate from all residuals, and $\sigma_j$ is the noise of observation $j$. The measurement noise is $\sigma^2 = 2^{2l} I_2$ in level-0 pixel units, with $l$ the pyramid level of the match. The paper uses ten iterations of reweighted least squares; full non-linear projections and Jacobians are recomputed only every fourth iteration.

**Tracking quality.** Quality is the fraction of attempted feature observations that succeed. Below a threshold the frame may not be sent as a keyframe; below a lower threshold for more than a few frames tracking is declared lost, and the relocalisation method of Williams, Klein and Reid (ICCV 2007) runs.

## Mapper

**New points.** Candidates are FAST corners away from existing observations, after non-maximal suppression and thresholding on the Shi-Tomasi score. The second view is the keyframe closest in camera position. The match is a zero-mean SSD search along the epipolar line, at the same pyramid level only and without template warping, with a search range limited by a depth prior from the existing points of the keyframe; a match is triangulated and inserted. Newly created patches get a normal parallel to the imaging plane of the first frame that observes them, and the normal is not optimised.

**Global bundle adjustment.** Over keyframes $i = 1, \dots, N$ with poses $\boldsymbol{\mu}_i$ and map points $\mathbf{p}_j$, where $S_i$ is the set of points measured in keyframe $i$ and keyframe 1 is fixed as the datum:

$$
\{\boldsymbol{\mu}_2, \dots, \boldsymbol{\mu}_N\},\ \{\mathbf{p}'_1, \dots, \mathbf{p}'_M\} = \arg\min_{\{\boldsymbol{\mu}\},\{\mathbf{p}\}} \sum_{i=1}^{N} \sum_{j \in S_i} \mathrm{Obj}\!\left(\frac{|\mathbf{e}_{ji}|}{\sigma_{ji}}, \sigma_T\right).
$$

This is Levenberg-Marquardt bundle adjustment with the Tukey M-estimator.

**Local bundle adjustment.** Let $X$ be five keyframes (the newest and its four nearest), $Z$ all map points visible in $X$, and $Y$ the keyframes outside $X$ that measure any point of $Z$. Only $X$ and $Z$ are optimised; $Y$ is held fixed but its measurements enter the cost:

$$
\{\boldsymbol{\mu}_x : x \in X\},\ \{\mathbf{p}'_z : z \in Z\} = \arg\min \sum_{i \in X \cup Y} \sum_{j \in Z \cap S_i} \mathrm{Obj}(i, j).
$$

The paper gives the cost of the sparse-structure factorisation as $O(N^3)$ rather than $O((N+M)^3)$, in practice dominated by $O(N^2 M)$ camera-point-camera outer products, and local adjustment as approximately $O(NM)$ in the worst case.

**Data association refinement.** In idle time the mapper makes new measurements of existing points in old keyframes. A measurement in the zero-weight region of the Tukey function gets a second chance, being re-measured with a tighter search, before it is removed permanently.

# Implementation

The camera model of Eq. above, as the page's own illustration of the stated formulas (not the authors' code), for a point already in the camera frame with $z > 0$:

```rust
/// CamProj for the FOV radial-distortion model: camera-frame point (x, y, z) -> pixel (u, v).
fn cam_proj(p: [f64; 3], fu: f64, fv: f64, u0: f64, v0: f64, omega: f64) -> [f64; 2] {
    let (xn, yn) = (p[0] / p[2], p[1] / p[2]);
    let r = (xn * xn + yn * yn).sqrt();
    // r' = (1/omega) * atan(2 r tan(omega/2)); the ratio r'/r tends to 2 tan(omega/2) / omega as r -> 0
    let scale = if r < 1e-12 {
        2.0 * (omega / 2.0).tan() / omega
    } else {
        (2.0 * r * (omega / 2.0).tan()).atan() / (omega * r)
    };
    [u0 + fu * scale * xn, v0 + fv * scale * yn]
}
```

Parameters reported by the paper: four pyramid levels, 8x8 patches, 50 coarse and up to 1000 fine searches per frame, FAST-10 corners, ten reweighted-least-squares iterations, more than twenty frames between keyframes, five keyframes in local bundle adjustment. On an Intel Core 2 Duo at 2.66 GHz (dual-core, C++, described as not highly optimised), tracking a map of $M = 4000$ points takes 19.2 ms per frame (Table 1): keyframe preparation 2.2 ms, feature projection 3.5 ms, patch search 9.8 ms, iterative pose update 3.7 ms. Mean bundle-adjustment times (Table 2) for 2 to 49, 50 to 99 and 100 to 149 keyframes are 170 ms, 270 ms and 440 ms for local adjustment, and 380 ms, 1.7 s and 6.9 s for global adjustment.

# Remarks

- Scaling: on a desk video of 1656 frames the final map had 57 keyframes and 4997 points, with features at the four pyramid levels (finest to coarsest) distributed 51%, 33%, 9% and 7%, and typical tracking time about 20 ms per frame (Sec. 7.1). The largest map tested (11000 points, 280 keyframes, a 360 degree single office) impaired adding keyframes; the practical limit is about 6000 points and 150 keyframes, and global adjustment cannot keep up beyond about 100 keyframes and is almost always aborted during exploration (Sec. 7.2).
- Failure modes (Sec. 8): rapid motion blur can remove most corner features, and tracking proceeds only when FAST fires; repeated structure produces outliers through incorrect epipolar matches, and a keyframe inserted while tracking is in a local minimum can corrupt the map; failed stereo initialisation, wrong data inserted when tracking has failed undetected, and permanent scene change are the three mapping failures.
- Not designed to close large loops: the tracker's M-estimator is not informed of feature-map uncertainties. There is no self-occlusion model of the map, so the unexplained absence of an expected feature degrades quality estimates and may wrongly remove features as outliers.
- Coarse-then-fine tracking can increase jitter; it is disabled when the motion model believes the camera nearly stationary.
- The camera is assumed calibrated and the scene reasonably textured, relatively static and not substantially self-occluding, and initialisation needs a cooperative user translation.
- For the choice between this system and MonoSLAM, see [When to choose MonoSLAM over PTAM](/atlas/monoslam#when-to-choose-monoslam-over-ptam).

# References

1. G. Klein, D. W. Murray. *Parallel Tracking and Mapping for Small AR Workspaces.* IEEE and ACM International Symposium on Mixed and Augmented Reality (ISMAR), 2007. [doi:10.1109/ismar.2007.4538852](https://doi.org/10.1109/ismar.2007.4538852)
