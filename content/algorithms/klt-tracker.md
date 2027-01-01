---
title: "Kanade-Lucas-Tomasi Feature Tracker"
date: 2026-12-12
summary: "Selects point-feature windows whose 2x2 gradient matrix has a large minimum eigenvalue, then tracks each window across frames by Newton-Raphson iteration on a pure-translation displacement."
tags: ["optical-flow", "classical"]
domain: features
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [image-gradient, structure-tensor, optical-flow, point-tracking]
relations:
  - type: extended_by
    target: shi-tomasi-corner-detector
    confidence: medium
    caution: "Shi-Tomasi 1994 restates the minimum-eigenvalue criterion and adds affine dissimilarity monitoring; it does not cite the 1991 report."
failureModes: []
sources:
  primary: tomasi1991-detection-tracking
  references: [lucas1981-lucas-kanade, shi-tomasi1994-features]
  notes: |
    Tracking system G d = e (eq. 3.2) with G = int_W g g^T w dA, e = int_W (I-J) g w dA.
    Acceptance rule min(lambda1, lambda2) > tau (eq. 4.1). tau = 10 for a 15x15 window,
    chosen in the gap of the minor-eigenvalue histogram (sec. 5.1). Iteration stops when the
    update is below 1/100 pixel; typically fewer than 5 iterations (sec. 5.2).
---

# Goal

Select and track point features through an image sequence $I(x, y, t)$ whose consecutive frames differ by small motion. Input: a grayscale sequence, a square window size, and a selection threshold $\tau$. Output: one sub-pixel track $\{(x_i(t), y_i(t))\}$ per surviving feature window. A feature window is accepted when the $2 \times 2$ matrix of the tracking system has a minimum eigenvalue above $\tau$, so the selection rule is defined by the conditioning of the same linear system that later estimates the displacement, and the displacement of each accepted window is then refined by Newton-Raphson iteration under a pure-translation model.

# Algorithm

The displacement system is the translational case of [Lucas-Kanade registration](/atlas/lucas-kanade), whose derivation is not repeated here; the corner score is the one used by the [Shi-Tomasi detector](/atlas/shi-tomasi-corner-detector), whose 1994 paper adds an affine dissimilarity test on top. This page covers the 1991 report's tracker: its selection threshold, window-selection rule, and frame-to-frame iteration.

Let $I$ denote the earlier frame and $J$ the later frame. Let $W$ denote a square window and $w$ a weight on it. Let $\mathbf{g}$ denote the spatial gradient of the image intensity and $\mathbf{d}$ the window displacement between the frames. Let $h = I - J$ denote the intensity difference at a pixel. Let $\lambda_1 \geq \lambda_2$ denote the eigenvalues of $G$ below.

:::definition[Tracking system]
Brightness constancy under translation, linearised as $I(\mathbf{x} - \mathbf{d}) \approx I(\mathbf{x}) - \mathbf{g}\cdot\mathbf{d}$, gives one linear constraint $\mathbf{g}\cdot\mathbf{d} = h$ per pixel. Minimising the weighted squared residual over $W$ gives a $2 \times 2$ system.

$$
G\,\mathbf{d} = \mathbf{e}, \qquad
G = \int_W \mathbf{g}\,\mathbf{g}^{T} w \, dA, \qquad
\mathbf{e} = \int_W (I - J)\,\mathbf{g}\, w \, dA.
$$
:::

:::definition[Acceptance rule]
A window is trackable when $G$ is above the noise level and well-conditioned. Because pixel values are bounded, this reduces to a condition on the minor eigenvalue.

$$
\min(\lambda_1, \lambda_2) > \tau.
$$
:::

The threshold $\tau$ is set from the data: histogram the minor eigenvalues over the image, locate the gap between the near-zero cluster of uniform regions and the cluster of textured regions, and place $\tau$ in the gap. The report's experiments use $\tau = 10$ with $15 \times 15$ windows; the value is described as not critical when the histogram is bimodal.

:::algorithm[KLT selection and tracking]
::input[Frames $I_0, \ldots, I_T$; window size; threshold $\tau$; update tolerance $\epsilon$.]
::output[Tracks $\{(x_i(t), y_i(t))\}$ for the surviving windows.]

1. Compute $G$ and $\lambda_2 = \min(\lambda_1, \lambda_2)$ for the window centred at every pixel of $I_0$.
2. Sort the windows with $\lambda_2 > \tau$ by decreasing $\lambda_2$.
3. Walk the sorted list; keep a candidate unless its window overlaps an already kept window.
4. For each frame pair and each kept window, set $\mathbf{d} = \mathbf{0}$.
5. Resample the window at the current displacement by bilinear interpolation and form $\mathbf{e}$.
6. Solve $G\,\Delta\mathbf{d} = \mathbf{e}$ and update $\mathbf{d} \leftarrow \mathbf{d} + \Delta\mathbf{d}$.
7. Repeat steps 5-6 until $\|\Delta\mathbf{d}\| < \epsilon$; the report uses $\epsilon = 1/100$ pixel.
8. Append the displaced window position to the track.
:::

The non-overlap rule of step 3 can be relaxed to a minimum centre distance smaller than the window size.

:::definition[Cumulative residue]
The RMS intensity difference between the first window of a track and the current window. A threshold on this signal flags occlusions.

$$
\rho(t) = \sqrt{\frac{\sum_{W} \bigl(I_0(\mathbf{x}) - I_t(\mathbf{x}')\bigr)^{2}}{|W|}}
$$

where $\mathbf{x}'$ is the pixel corresponding to $\mathbf{x}$ under the tracked displacement.
:::

# Implementation

Greedy window selection and the Newton-Raphson update loop in Rust; `window_system` accumulates $G$ and $\mathbf{e}$ for a window at a displacement, with bilinear resampling:

```rust
/// Selection: candidates are (minor eigenvalue, x, y); win is the window side length.
fn select(mut cand: Vec<(f32, i32, i32)>, tau: f32, win: i32) -> Vec<(i32, i32)> {
    cand.retain(|c| c.0 > tau);
    cand.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap());          // decreasing lambda_2
    let mut kept: Vec<(i32, i32)> = Vec::new();
    for (_, x, y) in cand {
        if kept.iter().all(|&(kx, ky)| (kx - x).abs() >= win || (ky - y).abs() >= win) {
            kept.push((x, y));                                      // no window overlap
        }
    }
    kept
}

/// Tracking: solve G d = e repeatedly until the update falls below eps; None means the feature is lost.
fn track(
    window_system: impl Fn((f32, f32)) -> ([f32; 3], [f32; 2]),   // ([gxx, gxy, gyy], e)
    eps: f32,
    max_iter: usize,
) -> Option<(f32, f32)> {
    let mut d = (0.0f32, 0.0f32);
    for _ in 0..max_iter {
        let ([gxx, gxy, gyy], e) = window_system(d);
        let det = gxx * gyy - gxy * gxy;
        if det <= f32::EPSILON { return None; }                    // G singular: feature lost
        let dd = ((gyy * e[0] - gxy * e[1]) / det, (gxx * e[1] - gxy * e[0]) / det);
        d = (d.0 + dd.0, d.1 + dd.1);
        if (dd.0 * dd.0 + dd.1 * dd.1).sqrt() < eps { return Some(d); }
    }
    None                                                           // no convergence within max_iter: feature lost
}
```

Selection guarantees $\lambda_2 > \tau$ only in the first frame; $G$ is recomputed for every frame pair from a window whose appearance changes, so the solver returns `None` (feature lost) when $G$ becomes singular or the update does not fall below $\epsilon$ within the iteration cap, as the report does for weak and non-converging features.

# Remarks

- Typical features stabilise to $1/100$ pixel in fewer than five iterations on the report's smooth translating sequence; a slanted glossy surface needed 14 iterations and was lost when the cap was 10.
- Window size trades noise rejection against exposure to depth and occlusion discontinuities. The experiments use $15 \times 15$; a $31 \times 31$ window on one feature produced a 3-pixel horizontal and 0.8-pixel vertical error once an occluding boundary entered it.
- Straight edges are never selected because $\lambda_2 \approx 0$ there (aperture problem), and a window on the intersection of two edges at different depths keeps its local appearance while its position in space slides along both edges, so the tracker follows it with no residue signal. Such failures are detectable only at a later 3-D stage.
- The cumulative residue grows by about one intensity level per pixel per 100 frames for most features; a threshold on it flagged all six occluded features in the experiment, plus three false alarms on a part of the mug where strong reflections changed the pattern.
- The model is pure translation by design; an affine window is declined because larger windows would be needed to constrain it. The report places no pyramid in the method, so motion large relative to the texture scale is outside its scope.
- The report asserts that the selection criterion subsumes earlier interest operators (corners, high spatial frequency, high second derivatives, high variance) and lists an experimental comparison as future work. At corners the selector places the corner at the window edge, which the report conjectures may lose features in noisy images.

# References

1. C. Tomasi, T. Kanade. *Detection and Tracking of Point Features.* Carnegie Mellon University Technical Report CMU-CS-91-132, 1991. [link](https://kilthub.cmu.edu/articles/journal_contribution/Detection_and_tracking_of_point_features/6603148)
2. B. D. Lucas, T. Kanade. *An Iterative Image Registration Technique with an Application to Stereo Vision.* IJCAI, 1981.
3. J. Shi, C. Tomasi. *Good Features to Track.* CVPR, 1994.
