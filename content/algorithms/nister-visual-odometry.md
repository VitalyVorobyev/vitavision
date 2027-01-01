---
title: "Nistér Visual Odometry"
date: 2027-01-01
summary: "Real-time visual odometry from a calibrated stereo rig or a single camera: Harris corners matched by normalised correlation, motion by preemptive RANSAC over minimal solvers with iterative refinement, and firewalls that bound the reuse of old observations."
tags: ["classical", "pose-estimation", "robust-estimation", "stereo", "real-time"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [visual-slam, structure-tensor, non-maximum-suppression, feature-matching, epipolar-geometry, pose-estimation, ransac, minimal-solvers, bundle-adjustment]
failureModes: []
sources:
  primary: nister2004-visual-odometry
  references: [harris1988-corner, nister2004-five-point]
  notes: |
    Nistér, Naroditsky and Bergen, CVPR 2004; page numbers are those of the
    8-page PDF. Detector (Sec. 2); matching and correlation (Sec. 3, Eqs. 1-5);
    monocular scheme and firewall (Sec. 4.1); stereo scheme (Sec. 4.2);
    preemptive RANSAC and grouped Cauchy score (Sec. 4.3, Eq. 6); vehicle
    results (Sec. 5, Tables 1-2, Fig. 5). All quantitative results are stereo.
---

# Goal

Estimate, in real time and with low delay, the motion of a calibrated single camera or of a calibrated stereo rig from its video alone, without prior knowledge of the scene or of the motion. The input is a video stream, or a synchronised pair of streams with known rig geometry. The output is a sequence of camera or rig poses. With a single camera each reconstruction is known up to scale, and the scale is chained from one reconstruction to the next; with a stereo rig the known baseline gives metric scale. Point features are tracked without geometric constraints, and motion is then estimated from the tracks by hypothesise-and-test over [minimal solvers](/atlas/minimal-solvers).

# Algorithm

Let $I$ denote an 8-bit greyscale frame.
Let $I_x, I_y$ denote its horizontal and vertical derivatives, from filters of the type $[-1\ 0\ 1]$, shifted down by one bit.
Let $G_{xx}, G_{xy}, G_{yy}$ denote the products $I_x I_x$, $I_x I_y$, $I_y I_y$, smoothed vertically and horizontally with the binomial filter $[1\ 4\ 6\ 4\ 1]$.
Let $I_1, I_2$ denote two image patches of $n = 121$ pixels ($11 \times 11$), one around each of two features.
Let $u$ denote the scaled squared magnitude of a reprojection error.

## Front end

:::definition[Corner strength]
The Harris response of a pixel, computed in floating point.

$$
d = G_{xx} G_{yy} - G_{xy}^2, \qquad t = G_{xx} + G_{yy}, \qquad s = d - k t^2, \qquad k = 0.06.
$$
:::

A feature is a pixel whose strength exceeds that of every other pixel in its $5 \times 5$ neighbourhood. There is no subpixel step and no absolute or global threshold on $s$. Only a local saturation limits the count: typically up to 5000 features per image, distributed over $10 \times 10$ buckets, the survivors chosen by strength. At low image resolution the limit cannot be reached.

:::definition[Normalised correlation]
Three values are precomputed once per patch.

$$
A = \sum I, \qquad B = \sum I^2, \qquad C = \frac{1}{\sqrt{nB - A^2}}.
$$

Each candidate pair then needs a single scalar product $D = \sum I_1 I_2$, and its correlation is

$$
(nD - A_1 A_2)\, C_1 C_2 .
$$
:::

Each feature is compared with every feature of the other image inside a disparity limit, typically 10 % of the image size and from 3 % to 30 % depending on speed requirements and smoothness of the input. A match is accepted only if each of the two features is the other's best. Features are detected in every frame, and accepted matches between frame pairs are linked into tracks.

## Hypothesise and test

All camera motion estimation uses preemptive RANSAC. Typically 500 random samples of minimal size are drawn. The resulting hypotheses compete in a preemptive scoring scheme, which is defined in a separate work (Nistér, ICCV 2003) and is not reproduced here. The winner is refined iteratively with its support as the objective.

:::definition[Support]
A robust log-likelihood of the reprojection errors under a Cauchy distribution, constant factors ignored: each error contributes $-\ln(1 + u)$. One logarithm is taken per group of ten errors.

$$
-\ln \prod_{i=1}^{10} (1 + u_i).
$$
:::

Larger groups are avoided to keep the product within floating-point range. For three-view relative-pose hypotheses, the scoring error is a closed-form trifocal Sampson error and the refinement is a complete bundle adjustment.

## Monocular scheme

:::definition[Firewall]
A frame beyond which no observation is used for triangulation. For triangulation, the frame after the most recent firewall counts as the first frame.
:::

:::algorithm[Monocular visual odometry]
::input[Video from one calibrated camera.]
::output[Camera poses, with the scale chained between reconstructions.]

1. Track features over some frames; estimate the relative poses of three of the frames with the [five-point solver](/atlas/nister-five-point) in preemptive RANSAC, then refine iteratively.
2. Triangulate each track from its first and last observation, with closed-form triangulation that is optimal under directional error.
3. After the first pass, estimate the scale relative to the previous trajectory by another preemptive RANSAC, and move the reconstruction into the previous coordinate system.
4. Track additional frames; compute each camera pose from the known 3D points with a three-point pose solver in preemptive RANSAC, then refine iteratively.
5. Re-triangulate from the first and last observations, and repeat from step 4 a number of times.
6. Repeat from step 1 a number of times.
7. Insert a firewall and repeat from step 1.
:::

After a firewall, relative poses are estimated as if the system had been started afresh; the earlier state only fixes their coordinate system. The choice of frames for relative orientation is simplistic in the real-time system and is not specified.

## Stereo scheme

The stereo scheme replaces relative orientation by triangulation with the rig.

:::algorithm[Stereo visual odometry]
::input[Video from a calibrated stereo rig.]
::output[Rig poses in metric units.]

1. Match features between the left and right images and triangulate the matches.
2. Track features over some frames; compute the rig pose by preemptive RANSAC and iterative refinement, with three-point hypotheses from the left image, and with scoring and refinement on the reprojection errors in both images.
3. Repeat step 2 a number of times.
4. Triangulate all new matches between the left and right images, and repeat from step 2 a number of times.
5. Re-triangulate all 3D points to set up a firewall, and repeat from step 2.
:::

```mermaid
flowchart TB
    A["Match left and right,<br/>triangulate"] --> B["Track and estimate<br/>rig pose"]
    B -->|repeat| B
    B --> C["Triangulate<br/>new matches"]
    C -->|repeat| B
    C --> D["Re-triangulate all<br/>(firewall)"]
    D -->|repeat| B
```

# Implementation

The stereo support of a pose hypothesis in Rust, as an illustration of the formulas rather than the authors' code, with exhaustive scoring in place of preemption and a fixed large $u$ for points that have no usable projection:

```rust
type V3 = [f64; 3];
struct Pose { r: [V3; 3], t: V3 } // x -> r x + t
struct Obs { x: V3, left: [f64; 2], right: [f64; 2] } // 3D point, normalised image points

const U_MAX: f64 = 1e30; // (1 + U_MAX)^10 is still finite in f64

fn apply(p: &Pose, x: V3) -> V3 {
    std::array::from_fn(|i| p.r[i][0] * x[0] + p.r[i][1] * x[1] + p.r[i][2] * x[2] + p.t[i])
}

/// Scaled squared reprojection error of the camera-frame point q against z.
fn u(q: V3, z: [f64; 2], scale: f64) -> f64 {
    if q[2] <= 0.0 { return U_MAX; } // not in front of the camera
    let (du, dv) = (q[0] / q[2] - z[0], q[1] / q[2] - z[1]);
    (scale * (du * du + dv * dv)).min(U_MAX) // `min` also replaces NaN
}

/// Cauchy log-likelihood over both views, one logarithm per ten errors.
/// `pose` maps points into the left camera, `rig` maps the left camera to the right.
fn support(pose: &Pose, rig: &Pose, obs: &[Obs], scale: f64) -> f64 {
    let errors = obs.iter().flat_map(|o| {
        let l = apply(pose, o.x);
        [u(l, o.left, scale), u(apply(rig, l), o.right, scale)]
    });
    let (mut sum, mut prod) = (0.0, 1.0);
    for (i, e) in errors.enumerate() {
        prod *= 1.0 + e;
        if i % 10 == 9 { sum -= f64::ln(prod); prod = 1.0; }
    }
    sum - f64::ln(prod)
}

/// The hypothesis with the largest support; `None` without hypotheses or observations.
fn best(hyps: &[Pose], rig: &Pose, obs: &[Obs], scale: f64) -> Option<usize> {
    if obs.is_empty() { return None; }
    let scores = hyps.iter().map(|h| support(h, rig, obs, scale));
    scores.enumerate().max_by(|a, b| a.1.total_cmp(&b.1)).map(|(i, _)| i)
}
```

All quantitative results of the paper are for the stereo scheme, on an autonomous ground vehicle: 28 cm baseline, 50 degree horizontal field of view, $720 \times 240$ image fields, cameras tilted about 10 degrees to the side. The reference is an integrated differential GPS and inertial navigation system, aligned to the visual odometry by a least-squares fit of the first twenty poses, with no scale fitted.

| Run | Frames | Path length, DGPS (m) | Path length, visual odometry (m) |
|---|---|---|---|
| Loops | 1602 | 185.88 | 183.90 |
| Meadow | 2263 | 266.16 | 279.77 |
| Woods | 2944 | 365.96 | 372.02 |

These figures compare total path length, not position. In the Loops run the error between the end points is 4.1 m after three laps, 184 m in total. The frame-to-frame yaw difference to the inertial sensor has a standard deviation of 0.50 to 0.59 degrees and a mean between $-0.0102$ and $0.0147$ degrees over the three runs.

The paper states that all processing runs at video rates on a 1 GHz Pentium III class machine, without a timing table. On the vehicle, which ran other tasks at the same time, the frame rate was limited to about 13 Hz; that computer is not named.

# Remarks

- The stereo pose is computed from 3D points and image points, not by aligning two stereo triangulations. Alignment was tried and found much inferior: depth is the most uncertain coordinate, while a three-point pose from image quantities is largely insensitive to it.
- Both images are needed for scoring and refinement. With one view only, imperfections such as small calibration errors bias the re-triangulated points and produce a constant drift or torsion that grows with the frequency of re-triangulation.
- Poses accumulate by dead reckoning. The firewall limits the propagation of errors but does not remove drift, and no loop closure, relocalisation or global bundle adjustment is described; see [Visual SLAM and Visual Odometry](/atlas/visual-slam).
- The stereo scheme works even without camera motion. Many difficulties of monocular estimation come from small motions, and the monocular scheme has no quantitative evaluation in the paper.
- The method assumes calibrated cameras, and video with small distortion between consecutive frames and displacements inside the disparity limit.
- The numbers of frames per stage and of repetitions are not given, so the paper alone does not fix a complete implementation.

# References

1. D. Nistér, O. Naroditsky, J. Bergen. *Visual odometry.* IEEE Conference on Computer Vision and Pattern Recognition (CVPR), vol. 1, pp. 652–659, 2004. [doi:10.1109/CVPR.2004.1315094](https://doi.org/10.1109/CVPR.2004.1315094)
2. C. Harris, M. Stephens. *A Combined Corner and Edge Detector.* Alvey Vision Conference, 1988. [bmva-archive.org.uk](https://bmva-archive.org.uk/bmvc/1988/avc-88-023.pdf)
3. D. Nistér. *An efficient solution to the five-point relative pose problem.* IEEE Transactions on Pattern Analysis and Machine Intelligence, 2004. [doi:10.1109/tpami.2004.17](https://doi.org/10.1109/tpami.2004.17)
