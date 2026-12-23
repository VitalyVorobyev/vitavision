---
title: "AprilTag"
date: 2026-12-13
summary: "Detect small square planar fiducials in a single image and recover their id and 6 DOF pose: gradient-based graph clustering into line segments, a depth-four quad search, a DLT homography factored into rotation and translation, and a lexicode-based coding system that reduces the false positives the permissive detector lets through."
tags: ["fiducial-markers", "classical"]
domain: targets
author: "Vitaly Vorobyev"
difficulty: intermediate
quality: canonical
prerequisites: [homography, pose-estimation, pinhole-camera-model, image-gradient]
failureModes: []
sources:
  primary: olson2011-apriltag
  references:
    - felzenszwalb2004-graph-segm
  notes: |
    Page follows Olson, ICRA 2011: §III-A line-segment clustering (Eq. 1),
    §III-B quad search, §III-C homography and pose (Eq. 2-3), §IV payload
    threshold (Eq. 4), §V coding system. Experimental values K_D = 100,
    K_M = 1200, sigma = 0.8 are the paper's; the paper gives no units for K.
---

# Goal

Detect planar square tags in a single image, each carrying a small binary payload ("perhaps 12 bits"), and return for every accepted tag its id and its 6 DOF pose relative to the camera. Tags use few data cells (the paper's tags span about 49 to 100 cells, which it calls pixels, including the payload, against about 268 for a QR code's alignment markers alone), which aids detection at long range; they may be unevenly lit, rotated, partly occluded or embedded in clutter, and several may appear in one image. Pose requires the camera focal lengths and the physical tag size; the output per tag is the id, the $3 \times 3$ tag-to-image homography, and the rotation $R$ and translation $T$.

The system has two components. The tag detector is deliberately permissive: its quad search has a very low false-negative rate and consequently a high false-positive rate. The coding system then rejects the false quads by requiring the sampled payload to be close to a code word of a code book designed for this purpose.

# Algorithm

A tag is a square grid of cells. The $n$ payload bits form a $\sqrt{n} \times \sqrt{n}$ grid, and the surrounding borders, which contain known black and known white cells, add 4 cells to each dimension: a 36-bit tag spans $10 \times 10$ cells.

## Line segments by gradient clustering

After low-pass filtering the image (the paper recommends $\sigma = 0.8$), compute the [image gradient](/atlas/image-gradient) direction and magnitude at every pixel. Build a graph with one node per pixel and edges between adjacent pixels, weighted by the difference in gradient direction. Edges are sorted by increasing weight (the weights are quantised to fixed point so that a linear-time counting sort applies) and processed with union-find. The scheme adapts the size-dependent merge test of Felzenszwalb and Huttenlocher's [graph-based segmentation](/atlas/felzenszwalb-graph-segmentation) to gradient direction and magnitude. Two components $n$ and $m$ are joined when both conditions hold:

$$
D(n \cup m) \le \min\bigl(D(n), D(m)\bigr) + \frac{K_D}{|n \cup m|}, \qquad
M(n \cup m) \le \min\bigl(M(n), M(m)\bigr) + \frac{K_M}{|n \cup m|}.
$$

Here $D(\cdot)$ and $M(\cdot)$ are the ranges (maximum minus minimum) of gradient direction and gradient magnitude over a component, and $|\cdot|$ is its pixel count. The $K$ terms allow extra intra-component variation that shrinks quickly as components grow; early on they let each component learn its own variation. The experimental values are $K_D = 100$ and $K_M = 1200$; the paper gives no units for them and reports that the method works well over a broad range. $D(\cdot)$ has to handle the $2\pi$ wrap-around; useful edges have a direction span much smaller than $\pi$.

Each resulting component is fitted with a line segment by least squares with gradient magnitude as the weight, and the segment is oriented so that the dark side is on its left and the light side on its right. Segmentation is the slowest phase; running it at half resolution gives a 4x speedup at the cost of a modestly reduced detection range, because very small quads may be lost.

## Quad search

Quads are found by a depth-four depth-first search over the directed segments. At depth one every segment is a candidate. At depths two to four a segment is considered if it begins close enough to the end of the previous one, with a threshold of twice the length of the previous segment plus five pixels, and if it continues the counter-clockwise winding. A segment is not reused within a quad. The four corners are the intersections of the four fitted lines; because the lines are fitted from many pixels, the corner estimates are accurate to a small fraction of a pixel. The search accepts regions with a darker interior than exterior, and it is permissive: an image with two tags can yield extra quads, for instance one formed by three tag edges and the paper edge, or one around a single payload bit. These are discarded later because their payload is invalid.

## Homography and pose

Take tag coordinates with the tag centre at $[0\;0\;1]^T$ and the tag extending one unit in $x$ and $y$. The $3 \times 3$ [homography](/atlas/homography) $H$ from tag to image is estimated from the four corner correspondences by the direct linear transform. With a known projection matrix $P$ (focal lengths $f_x, f_y$) and the extrinsics matrix $E$ with its third column removed (tag points have $z = 0$),

$$
H = s\,P\,E = s
\begin{bmatrix} f_x & 0 & 0 & 0 \\ 0 & f_y & 0 & 0 \\ 0 & 0 & 1 & 0 \end{bmatrix}
\begin{bmatrix} R_{00} & R_{01} & T_x \\ R_{10} & R_{11} & T_y \\ R_{20} & R_{21} & T_z \\ 0 & 0 & 1 \end{bmatrix},
$$

so that, for example, $h_{00} = s R_{00} f_x$, $h_{01} = s R_{01} f_x$, $h_{02} = s T_x f_x$. The matrix has no principal-point terms, so image coordinates are taken relative to the principal point. $R$ and $T$ map tag coordinates to camera coordinates. The scale $s$ is the geometric average of the magnitudes of the two known rotation columns, its sign is fixed by requiring $T_z < 0$ (the paper's convention puts a visible tag at negative $T_z$), and the third rotation column is the cross product of the first two. Because the estimate does not guarantee an orthonormal matrix, $R$ is replaced by the nearest rotation in Frobenius norm via polar decomposition. $T$ comes out in tag units and is multiplied by the physical length of one unit (half the tag side when the corners are at $(\pm 1, \pm 1)$).

:::warning
The sign rule depends on the camera frame and the image axes. With positive $f_x, f_y$ and the usual pixel axes ($u$ right, $v$ down), only $T_z > 0$ gives a right-handed camera frame ($x$ right, $y$ down, $z$ forward). $T_z < 0$ fits an image with $v$ pointing up, or $-f_x$ in $P$ ($x$ right, $y$ up, $z$ backward). Changing the rule flips the sign of $s$, which negates $T$ and the first two columns of $R$ and leaves the third unchanged; with the wrong rule the four corners still reproject correctly, but the pose is wrong.
:::

See [pose estimation](/atlas/pose-estimation) for the general problem and [pinhole camera model](/atlas/pinhole-camera-model) for $P$.

## Payload decoding

Each payload bit-cell centre is mapped through $H$ and the image intensity is sampled there. The black/white decision uses a spatially varying threshold. Two intensity models of the form

$$
I(x, y) = A x + B x y + C y + D
$$

are fitted by least squares, one to the image samples on the tag border that should be black and one to those that should be white. The threshold at a bit cell is the average of the two models' predicted intensities there. This follows lighting variations across the tag that a single global threshold would miss.

## Coding system

The code book is a modified lexicode with parameters $n$ (bits) and minimum Hamming distance $d$, written for example "36h10" for $n = 36$, $d = 10$. Code words are generated greedily, and a lexicode of distance $d$ corrects $\lfloor (d-1)/2 \rfloor$ bit errors and detects $d/2$. Three modifications make it suitable for tags:

1. The minimum Hamming distance is enforced over all four rotations of every candidate, so a tag read at a different orientation cannot be mistaken for another tag.
2. Candidates whose complexity is below a threshold (typically 10) are rejected. Complexity is the number of rectangles needed to generate the tag's two-dimensional pattern (a solid square needs one, a black-white-black stripe two), approximated greedily by repeatedly adding the rectangle that most reduces the error. This removes the simple patterns, such as all zeros or a solid black square, that occur often in natural scenes.
3. Candidates are tried in the order $b, b+p, b+2p, \dots$, with $p$ a large prime and the lowest $n$ bits kept, rather than $0, 1, 2, \dots$. This gave empirically lower false-positive scores, at the cost of fewer distinguishable codes because the packing is less efficient.

A sampled word is compared with every code word by Hamming distance and accepted if the best distance is under a user-specified threshold; the cost is linear in the code-book size and negligible next to image processing. For random bit patterns the theoretical false-positive probability is the number of accepted code words (those within the chosen error-correction radius of a code word) divided by $2^n$. Allowing more bit corrections raises the false-positive rate.

The paper's families and sizes:

| Family | Length | Unique codes | Min. Hamming distance |
|---|---|---|---|
| 36h9 | 36 | 4164 | 9 |
| 36h10 | 36 | 2221 | 10 |
| 36h15 | 36 | 27 | 15 |

The family 25h9 is used in the paper's complexity experiment (its code count is not stated). Generation is cheap for $5 \times 5$ codes (seconds to minutes) and expensive for $6 \times 6$ codes (several days of CPU time).

:::algorithm[AprilTag detection]
::input[Grayscale image; focal lengths $f_x, f_y$; physical tag size; code book; Hamming acceptance threshold.]
::output[For each accepted tag: id, homography $H$, rotation $R$, translation $T$.]

1. Low-pass filter the image; compute gradient direction and magnitude.
2. Cluster pixels into components with the two-condition merge test, then fit an oriented line segment to each component.
3. Search depth-four chains of segments for quads; take corners at line intersections.
4. Compute $H$ by DLT and factor it into $R$ and $T$.
5. Sample the payload bits through $H$ with the spatially varying threshold.
6. Match the word against the code book under all four rotations; accept if the best Hamming distance is under the threshold.
:::

# Implementation

The pose step for pixel axes $u$ right, $v$ down, from a homography expressed relative to the principal point:

```rust
use nalgebra::{Matrix3, Vector3};

/// Factor H = s P E (image coordinates relative to the principal point).
/// Returns (R, T), T in tag units, in the camera frame x right, y down, z forward.
fn pose_from_homography(h: &Matrix3<f64>, fx: f64, fy: f64) -> (Matrix3<f64>, Vector3<f64>) {
    // Undo the focal lengths: the columns become s*r0, s*r1, s*T.
    let m = Matrix3::from_diagonal(&Vector3::new(1.0 / fx, 1.0 / fy, 1.0)) * h;
    let (c0, c1) = (m.column(0), m.column(1));
    let mut s = (c0.norm() * c1.norm()).sqrt(); // geometric average
    if m[(2, 2)] < 0.0 { s = -s; }              // visible tag: T.z > 0 in this frame
    let (r0, r1, t) = (c0 / s, c1 / s, m.column(2) / s);
    let q = Matrix3::from_columns(&[r0, r1, r0.cross(&r1)]);
    // Orthogonal polar factor: the nearest rotation in Frobenius norm.
    let svd = q.svd(true, true);
    (svd.u.unwrap() * svd.v_t.unwrap(), t)
}
```

The merge test of the clustering step. Each component's direction interval is stored unwrapped (it may extend below 0 or above $2\pi$). Components of useful edges span much less than $\pi$, so the $2\pi$ wrap-around that $D(\cdot)$ must handle reduces to shifting one interval by a multiple of $2\pi$ before taking the union. Directions are in radians here, and $K_D$ must be in the same unit: with $K_D = 100$ rad the direction condition would accept any union of up to 15 pixels.

```rust
use std::f64::consts::TAU;

/// Summary of a pixel component: pixel count and the [min, max] range of
/// gradient direction and of gradient magnitude over its pixels. The direction
/// interval is in radians, kept unwrapped (it may extend past 0 or 2*pi); the
/// wrap-around shift assumes that it spans < pi.
#[derive(Clone, Copy)]
struct Component {
    size: usize,
    dir: (f64, f64),
    mag: (f64, f64),
}

fn range(r: (f64, f64)) -> f64 {
    r.1 - r.0
}

fn union_range(a: (f64, f64), b: (f64, f64)) -> (f64, f64) {
    (a.0.min(b.0), a.1.max(b.1))
}

/// Shift direction interval `b` by a multiple of 2*pi so that its centre lies
/// within pi of the centre of `a` (handles the 2*pi wrap-around of D()).
fn align_dir(a: (f64, f64), b: (f64, f64)) -> (f64, f64) {
    let k = (((a.0 + a.1) - (b.0 + b.1)) / (2.0 * TAU)).round() * TAU;
    (b.0 + k, b.1 + k)
}

/// Eq. (1): join n and m iff both
///   D(n u m) <= min(D(n), D(m)) + K_D / |n u m|
///   M(n u m) <= min(M(n), M(m)) + K_M / |n u m|.
/// On a merge, store union_range(n.dir, align_dir(n.dir, m.dir)) as the new
/// direction interval.
fn should_merge(n: &Component, m: &Component, k_d: f64, k_m: f64) -> bool {
    let size = (n.size + m.size) as f64;
    let d_union = range(union_range(n.dir, align_dir(n.dir, m.dir)));
    let m_union = range(union_range(n.mag, m.mag));
    let d_ok = d_union <= range(n.dir).min(range(m.dir)) + k_d / size;
    let m_ok = m_union <= range(n.mag).min(range(m.mag)) + k_m / size;
    d_ok && m_ok
}
```

# Remarks

- The detector and the coding system are designed together: the quad search is tuned for a very low false-negative rate, and the code book, with its rotation, Hamming and complexity constraints, carries the burden of rejecting false quads.
- The minimum distance of the proposed codes holds by construction, whereas the paper's comparison shows other systems' code books containing some very similar code words. On a corpus of 180,829 natural images containing none of these tags, the paper ranks the false-positive rates of the 36h10 code (generated with minimum complexity 10) below those of the ARToolkitPlus BCH code and ARTag. The lowest rates in the same test belong to 36h15 and ARToolkitPlus-Simple, which the paper attributes to their much smaller code books (27 and 512 codes); per code, ARToolkitPlus-Simple performs about the same as 36h10.
- Evidence for localisation accuracy is synthetic: ray-traced $400 \times 400$ images with a pinhole camera of focal length 400 pixels. Orientation error is much lower than ARToolkitPlus's, and the detection rate holds up at larger off-axis angles; the paper reports reliable detection to 50 m, against a detection rate under 50% at about 25 m for ARToolkitPlus, with the tag facing the camera (the off-axis experiment fixes the range instead); the paper does not state the simulated tag size, so these distances apply only to its setup. The paper gives no real-world quantitative evaluation of localisation (its real-image experiment measures false positives only) and states that real performance will be lower because of noise, lighting variation, lens distortion and tag non-planarity.
- Segmentation is sensitive to noise unless the image is low-pass filtered, and higher image resolutions raise the runtime significantly because of the graph clustering. The paper's Java implementation runs at 30 fps on VGA images (Intel Core2, 2.6 GHz), although the method is generally more expensive than ARToolkitPlus's.
- The payload is small by design; the paper contrasts it with QR codes, which carry hundreds of bytes. The abstract claims robustness to warping and the worked example (Fig. 2) uses tags that are not rigidly planar, but the paper does not quantify the effect of non-planarity.

# References

1. E. Olson. *AprilTag: A Robust and Flexible Visual Fiducial System.* IEEE ICRA, 2011. [PDF](https://april.eecs.umich.edu/media/pdfs/olson2011tags.pdf)
2. P. F. Felzenszwalb, D. P. Huttenlocher. *Efficient Graph-Based Image Segmentation.* International Journal of Computer Vision 59(2), 2004.
