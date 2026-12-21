---
title: "Point Pair Feature Matching"
date: 2026-12-13
summary: "Recover the rigid pose of a known free-form 3D model in a point cloud without a pose prior: store a four-component feature of every model point pair in a hash table, then let scene point pairs vote for a model reference point and a rotation angle about its normal."
tags: ["classical", "voting", "pose-estimation"]
domain: geometry
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [object-pose-estimation]
failureModes: []
sources:
  primary: drost2010-ppf
  notes: |
    Drost, Ulrich, Navab, Ilic, CVPR 2010. Feature Eq. 1 (§3.1); quantisation and hash table (§3.2);
    local coordinates (m_r, alpha), Eq. 2, accumulator and Eq. 3 (§3.3); pose clustering (§3.4);
    parameters and hardware (§4); synthetic experiments, Eqs. 4-5 (§4.1); Mian dataset (§4.2).
    The paper states no asymptotic complexity.
---

# Goal

Find the rigid pose (rotation and translation) of a known free-form 3D object in a 3D scene, with no coarse pose as input. Input: a model $M$ and a scene $S$, each a finite set of oriented points (a point with an associated normal), computable from meshes or point clouds. Output: one or more rigid motions placing the model in the scene; several clusters may be returned for several instances. The method describes the model globally, as the feature of every model point pair stored in a hash table, and matches it locally: sparse scene reference points each vote in a two-dimensional space of model reference point and rotation angle. The paper calls its voting scheme similar to the Generalized Hough Transform.

# Algorithm

Let $m_1, m_2$ denote two oriented points with normals $n_1, n_2$, and let $d = m_2 - m_1$. Let $\angle(a, b) \in [0, \pi]$ denote the angle between two vectors. Let $\mathrm{diam}(M)$ denote the model diameter. Let $s_r \in S$ denote a scene reference point and $m_r \in M$ the model point it is assumed to correspond to. Let $T_{m \to g}$ denote the rigid motion that translates $m_r$ to the origin and rotates its normal onto the $x$-axis; $T_{s \to g}$ does the same for $s_r$. Let $R_x(\alpha)$ denote rotation about the $x$-axis by $\alpha$.

:::definition[Point pair feature]
The feature of an ordered pair of oriented points, with components $F_1$ (distance), $F_2, F_3$ (angles between each normal and $d$) and $F_4$ (angle between the normals):

$$
F(m_1, m_2) = \bigl(\|d\|_2,\ \angle(n_1, d),\ \angle(n_2, d),\ \angle(n_1, n_2)\bigr).
$$

The feature is asymmetric: $F(m_2, m_1) = (F_1,\ \pi - F_3,\ \pi - F_2,\ F_4)$. The paper states that it is based on the surflet pairs of Wahl et al. (2003) and that, contrary to that work, its feature is asymmetric.
:::

:::definition[Quantised feature]
Distances are sampled in steps $d_\mathrm{dist}$ and angles in steps $d_\mathrm{angle} = 2\pi / n_\mathrm{angle}$. Feature vectors whose discrete versions are equal are grouped together. In the paper's experiments $d_\mathrm{dist} = \tau_d\,\mathrm{diam}(M)$ with default $\tau_d = 0.05$, and $n_\mathrm{angle} = 30$, so $d_\mathrm{angle} = 2\pi/30 = 12^\circ$.
:::

:::definition[Global model description]
A mapping $L : \mathbb{Z}^4 \to A \subset M^2$ from each quantised feature to the set $A$ of all model pairs $(m_i, m_j)$ having that feature. In practice it is a hash table keyed by the quantised feature, so all model pairs similar to a scene pair are retrieved in constant time using the scene pair's quantised feature as key.
:::

:::definition[Local coordinates]
If $s_r$ lies on the object, some $m_r$ corresponds to it. Aligning the two points and their normals leaves one degree of freedom, rotation about the normal of $s_r$. The pose relative to $s_r$ is therefore the pair $(m_r, \alpha)$: three degrees of freedom (an angle and a point on the model surface) instead of six. A scene pair $(s_r, s_i)$ is aligned to a model pair $(m_r, m_i)$ of similar feature by

$$
s_i = T_{s \to g}^{-1}\, R_x(\alpha)\, T_{m \to g}\, m_i .
$$
:::

:::definition[Angle decomposition]
Solving the alignment equation per pair is avoided by splitting $\alpha = \alpha_m - \alpha_s$, where $\alpha_m$ depends only on the model pair and $\alpha_s$ only on the scene pair. With $R_x(\alpha) = R_x(-\alpha_s)\,R_x(\alpha_m)$,

$$
t = R_x(\alpha_s)\, T_{s \to g}\, s_i = R_x(\alpha_m)\, T_{m \to g}\, m_i \ \in\ \mathbb{R}x + \mathbb{R}_0^{+}y,
$$

so $t$ lies in the half-plane bounded by the $x$-axis and the non-negative $y$-axis and is unique for each pair. $\alpha_m$ is precomputed offline and stored in the model description; $\alpha_s$ is computed once per scene pair; $\alpha$ is their difference.
:::

## Procedure

:::algorithm[Point pair feature matching]
::input[Model $M$ and scene $S$ as oriented point sets; $\tau_d$, $n_\mathrm{angle}$; reference-point fraction.]
::output[One or more rigid poses of $M$ in $S$.]

1. Subsample model and scene so that points are at least $d_\mathrm{dist}$ apart, and recompute normals after resampling (the paper fits a plane in each point's neighbourhood).
2. Offline: for every ordered pair of model points compute $F$, quantise it, and store the pair together with $\alpha_m$ in the hash table.
3. Online: select a subset of scene reference points (default: one fifth of the subsampled scene points).
4. For each reference point $s_r$, create an accumulator with $|M|$ rows (model reference points) and $n_\mathrm{angle}$ columns (quantised $\alpha$).
5. Pair $s_r$ with every other scene point $s_i$, compute and quantise $F(s_r, s_i)$, compute $\alpha_s$, and look up the matching model pairs $(m_r, m_i)$.
6. For each retrieved model pair, compute $\alpha = \alpha_m - \alpha_s$ and cast one vote for $(m_r, \alpha)$.
7. Take as local coordinates the accumulator peak; the paper uses all peaks that received a certain amount of votes relative to the maximum peak (the fraction is not given). Each peak gives a rigid pose.
8. Cluster the poses from all reference points so that poses within a cluster differ in translation and rotation by no more than a predefined threshold (value not given). A pose's score is its vote count; a cluster's score is the sum of its poses' scores.
9. Return the poses of the best cluster averaged into one pose; further clusters give further instances.
:::

The reference point must lie on the object, so several are used; the success probability grows with their number. Poses from the accumulator only approximate the ground truth because the scene and model are sampled differently and $\alpha$ is discretised; clustering and averaging improve accuracy and remove isolated low-score poses. The paper applies no further pose refinement in any reported result.

# Implementation

The feature and its hash key in Rust, using an angle that stays well conditioned for parallel and antiparallel vectors:

```rust
type V3 = [f64; 3];

fn sub(a: V3, b: V3) -> V3 { [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
fn dot(a: V3, b: V3) -> f64 { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
fn cross(a: V3, b: V3) -> V3 {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

/// Angle in [0, pi]; atan2(|a x b|, a . b) is well conditioned near 0 and pi.
fn angle(a: V3, b: V3) -> f64 {
    let c = cross(a, b);
    dot(c, c).sqrt().atan2(dot(a, b))
}

/// F(m1, m2) = (|d|, angle(n1, d), angle(n2, d), angle(n1, n2)), d = m2 - m1.
fn ppf(m1: V3, n1: V3, m2: V3, n2: V3) -> [f64; 4] {
    let d = sub(m2, m1);
    [dot(d, d).sqrt(), angle(n1, d), angle(n2, d), angle(n1, n2)]
}

/// Quantised feature used as hash key. Floor is this page's choice; the paper does not say how
/// features are discretised. Angle keys lie in 0..=n_angle/2, where n_angle/2 is reached only
/// at exactly pi (e.g. antiparallel vectors); clamp with .min(n_angle/2 - 1) to merge it into the last bin.
fn ppf_key(f: &[f64; 4], d_dist: f64, d_angle: f64) -> [i64; 4] {
    [(f[0] / d_dist).floor() as i64, (f[1] / d_angle).floor() as i64,
     (f[2] / d_angle).floor() as i64, (f[3] / d_angle).floor() as i64]
}
```

# Remarks

- The paper states no asymptotic complexity. It states that a hash lookup takes constant time and that voting is reduced to a two-dimensional accumulator per reference point. Recognition rate and run time both depend on the number of reference points. Offline model construction, over all pairs of the subsampled model, took several minutes per model.
- Synthetic scenes (§4.1): 50 scenes with 4 to 9 randomly placed objects from four models, 347 objects in total, mean subsampled scene size $|S| \approx 1690$ points. Occlusion is $1 - $ (model surface area in the scene) / (total model surface area); clutter is $1 - $ (model surface area in the scene) / (total scene surface area). With one fifth of the scene points as reference points, 89.3% of all objects and 98% of objects with more than 15% visible surface were found, at 1.32 s per object; with one tenth, 0.76 s per object; with one fortieth, 77.2% of all objects and 89.1% of those with more than 15% visible, at 0.35 s per object, roughly four times faster than the one-fifth run. Missed objects are mostly highly occluded ones.
- Noise (§4.1): 200 single-object clouds (4 models, 50 viewing directions), Gaussian noise with standard deviation relative to the object diameter, success meaning translation error below $\mathrm{diam}(M)/10$ and rotation error below $12^\circ$. The detection rate stays near 1 for small noise and falls at large noise (plot reading, approximate; the text gives no numbers).
- Real range scans (§4.2): 50 Minolta scenes from Mian et al., four or five objects each, rhino excluded; recognition rate for objects with less than 84% occlusion. The method at $\tau_d = 0.025$ reached 97.0% in 85 s per object, against 96.6% in 90 s for tensor matching and 87.8% in 2 h for spin images (competitor data taken from Mian et al.). At $\tau_d = 0.04$ it reached 89.2% in 1.97 s per object, more than 40 times faster; that run also used one tenth instead of one fifth of the scene points as reference points, so the accuracy drop and the speed-up combine both changes. Method timings were measured in a single-threaded Java implementation on a 2.00 GHz Intel Core Duo T7300 with 1 GB RAM and include subsampling, normal computation, voting and pose clustering.
- Scope: the method needs the model and the scene as oriented point sets, uses geometry only, and assumes a rigid object with at least one reference point on it. The paper claims that, unlike local descriptors, it has no problem with self-similar surface parts such as planar patches, spheres and cylinders; it makes no claim about the pose ambiguity of symmetric objects or about large scene extents.

# References

1. B. Drost, M. Ulrich, N. Navab, S. Ilić. *Model Globally, Match Locally: Efficient and Robust 3D Object Recognition.* IEEE Conference on Computer Vision and Pattern Recognition (CVPR), 2010. [paper](https://cvg.cit.tum.de/_media/teaching/ss2019/seminar_3dcv/material/drost2010cvpr.pdf)
