---
title: "Pixelwise View Selection for Multi-View Stereo"
date: 2027-01-01
summary: "Dense multi-view stereo that estimates depth, normal and the usable source views for every pixel, then filters and fuses the maps into a point cloud with normals."
tags: ["classical", "stereo", "probabilistic", "optimization"]
domain: depth
author: "Vitaly Vorobyev"
difficulty: advanced
prerequisites: [dense-stereo-matching, homography, epipolar-geometry, colmap]
failureModes: []
sources:
  primary: schonberger2016-mvs
  references:
    - schonberger2016-colmap
  notes: |
    Base framework (Eqs. 1-4) from Zheng et al. 2014 as reviewed in §3.
    Additions: normals and seven hypotheses (§4.1), view priors (§4.2),
    temporal term (§4.3), bilateral NCC (§4.4), geometric consistency
    (§4.5), two-stage schedule (§4.6), filtering and fusion (§4.7).
    Constants from §4.5, §4.7 and §5. COLMAP facts at commit
    670179e812c5a76a20d44aa4ab9388e219e2972d.
---

# Goal

Compute a depth map and a normal map for every image of a calibrated, unordered collection, and fuse them into a point cloud with normals. The input is a set of images with intrinsics and relative poses; in the paper's experiments the poses come from sparse [structure-from-motion](/atlas/colmap). For each reference pixel the method estimates depth, surface normal and an occlusion indicator for every source image. Source images are drawn per pixel from a distribution that combines the indicator posterior with three geometric priors.

# Algorithm

Let $x_l$ denote a reference pixel in homogeneous coordinates, with third component 1.
Let $l = 1 \dots L$ index the pixels along one image row or column.
Let $m = 1 \dots M$ index the source images.
Let $K$ and $K^m$ denote the reference and source intrinsics.
Let $R^m$, $t^m$ denote the pose that maps a reference-frame point $y$ to the point $R^m y + t^m$ in the frame of source $m$.
Let $\theta_l$ denote the depth and $n_l$ the unit normal, both in the reference frame.
Let $p_l = \theta_l K^{-1} x_l$ denote the surface point; a normal that faces the camera has $p_l^T n_l < 0$.
Let $Z_l^m \in \{0, 1\}$ denote the indicator of source $m$ at pixel $l$: 1 means not occluded.
Let $\rho_l^m$ denote the photometric similarity between the reference patch and its source patch.

## Base framework of Zheng et al.

The paper takes the joint view selection and depth estimation of Zheng et al. (2014) as its base (§3). The base estimates depth only, uses NCC under a fronto-parallel homography as $\rho_l^m$, and treats each row or column independently.

:::definition[Photometric likelihood]
An NCC score is informative for a visible source and uniform on $[-1, 1]$ for an occluded one.

$$
P(X_l^m \mid Z_l^m, \theta_l) = \begin{cases} \frac{1}{NA} \exp\!\left(-\frac{(1-\rho_l^m)^2}{2\sigma_\rho^2}\right) & Z_l^m = 1 \\ \frac{1}{N}\,\mathcal{U} & Z_l^m = 0 \end{cases}
$$
:::

Here $X_l^m$ is the image observation, $A = \int_{-1}^{1} \exp\{-(1-\rho)^2/(2\sigma_\rho^2)\}\,d\rho$, $\mathcal{U}$ has density 0.5 and $N$ cancels. For $\sigma_\rho = 0.6$, $A = 0.7513$ and the two likelihoods are equal at $\rho = 0.16$.

:::definition[Spatial transition]
Neighbouring indicators of one source tend to be equal.

$$
\Gamma = P(Z_l^m \mid Z_{l-1}^m) = \begin{pmatrix} \gamma & 1-\gamma \\ 1-\gamma & \gamma \end{pmatrix}
$$
:::

A variant of generalized expectation maximisation alternates two steps. The E step infers $q(Z)$, an approximation of the posterior, by forward-backward on the chain. The M step searches $\theta$ by PatchMatch-style sampling, on a subset $S$ of sources drawn from

$$
\begin{aligned} P_l(m) &= \frac{q(Z_l^m = 1)}{\sum_{m'=1}^{M} q(Z_l^{m'} = 1)}, \\ \hat\theta_l &= \arg\min_{\theta^*} \frac{1}{|S|} \sum_{m \in S} \bigl(1 - \rho_l^m(\theta^*)\bigr). \end{aligned}
$$

Everything below is added by the paper.

## Normals and plane-induced homography

Each pixel carries a plane, so the warp follows the slant of the surface (§4.1).

:::definition[Plane-induced homography]
Maps reference pixels to source pixels through the plane with normal $n_l$ that contains $p_l$.

$$
H_l = K^m \left( R^m + \frac{t^m n_l^T}{d_l} \right) K^{-1}, \qquad d_l = n_l^T p_l
$$
:::

The sign follows from the conventions above: the plane is $n_l^T y = d_l$, and $d_l$ is negative for a normal that faces the camera. The paper writes the same map with a minus sign and calls $d_l$ the orthogonal distance. That form holds for the positive distance $-n_l^T p_l$.

## Photometric cost

Each patch pixel is weighted by its grey-value and image distance to the patch centre (§4.4).

:::definition[Bilaterally weighted NCC]
Correlates the reference patch $w_l$ with the source patch $w_l^m$ that $H_l$ selects.

$$
\rho_l^m = \frac{\mathrm{cov}_w(w_l, w_l^m)}{\sqrt{\mathrm{cov}_w(w_l, w_l)\, \mathrm{cov}_w(w_l^m, w_l^m)}}
$$
:::

$$
\begin{aligned} \mathrm{cov}_w(x, y) &= E_w\big[(x - E_w x)(y - E_w y)\big] \\ E_w x &= \frac{\sum_i w_i x_i}{\sum_i w_i} \end{aligned}
$$

$$
\begin{aligned} w_i &= \exp\!\left( -\frac{\Delta g_i^2}{2\sigma_g^2} - \frac{\Delta x_i^2}{2\sigma_x^2} \right) \\ \Delta g_i &= |g_i - g_l|, \quad \Delta x_i = \lVert x_i - x_l \rVert \end{aligned}
$$

Here $g$ is the grey value and $i$ runs over the patch. The covariance is one expectation of a product. The paper writes it as $E_w(x - E_w x)\, E_w(y - E_w y)$; read as two separate expectations, that product would be zero for every patch.

## View selection priors

Three priors rank sources by geometry (§4.2). The source centre in the reference frame is $c^m = -(R^m)^T t^m$.

:::definition[Triangulation prior]
Penalises a triangulation angle $\alpha_l^m$ below the threshold $\bar\alpha$, because a small baseline carries little depth information.

$$
\begin{aligned} \alpha_l^m &= \cos^{-1} \frac{(p_l - c^m)^T p_l}{\lVert p_l - c^m \rVert\, \lVert p_l \rVert} \\ P(\alpha_l^m) &= 1 - \frac{(\min(\bar\alpha, \alpha_l^m) - \bar\alpha)^2}{\bar\alpha^2} \end{aligned}
$$
:::

:::definition[Resolution prior]
Favours a source patch of the same area as the square reference patch, with areas $b_l^m$ and $b_l$.

$$
\beta_l^m = \frac{b_l}{b_l^m}, \qquad P(\beta_l^m) = \min\!\left(\beta_l^m, (\beta_l^m)^{-1}\right)
$$
:::

:::definition[Incident angle prior]
Favours a source that sees the surface from the front.

$$
\begin{aligned} \kappa_l^m &= \cos^{-1} \frac{(c^m - p_l)^T n_l}{\lVert c^m - p_l \rVert} \\ P(\kappa_l^m) &= \exp\!\left( -\frac{(\kappa_l^m)^2}{2\sigma_\kappa^2} \right) \end{aligned}
$$
:::

The paper requires $\kappa < \pi/2$ and writes the vector as $p_l - c^m$. This page uses $c^m - p_l$, because with $p_l^T n_l < 0$ only this direction gives a source in front of the surface an angle below $\pi/2$. The prior is soft and keeps some weight on $\kappa \geq \pi/2$, since early depths and normals are unreliable.

:::definition[View sampling distribution]
Modulates the indicator posterior by the three priors, which are assumed independent.

$$
P_l(m) = \frac{q(Z_l^m=1)\, q(\alpha_l^m)\, q(\beta_l^m)\, q(\kappa_l^m)}{\sum_{m'} q(Z_l^{m'}=1)\, q(\alpha_l^{m'})\, q(\beta_l^{m'})\, q(\kappa_l^{m'})}
$$
:::

The factors $q(\alpha)$, $q(\beta)$, $q(\kappa)$ are described as variational approximations that need no normalisation. Their functional form is not stated.

## Temporal smoothness and inference

Alternating propagation directions make $Z$ oscillate, which produces stripes. A second transition ties each indicator to its value in the previous iteration $t - 1$, with $t = 1 \dots T$ (§4.3).

:::definition[Temporal transition]
The probability of keeping the previous state rises from about one half to one.

$$
P(Z_{l,t}^m \mid Z_{l,t-1}^m) = \begin{pmatrix} \lambda_t & 1-\lambda_t \\ 1-\lambda_t & \lambda_t \end{pmatrix}, \qquad \lambda_t = \frac{t}{2T} + \frac{1}{2}
$$
:::

The joint transition is the product of the spatial and temporal ones. In the temporal chain alone, iteration $t$ influences the final value by the factor $\prod_{s=t+1}^{T} (2\lambda_s - 1)$. For $T = 5$ this is 0.19, 0.48, 0.8 and 1 for iterations 1 to 4, so early iterations count least. The text of §4.3 gives the opposite order; the order here follows from $\lambda_t$ as defined. At $t = T$ the temporal transition is the identity.

:::definition[Forward-backward messages]
For one source, with $e_l(Z) = P(X_l \mid Z, \theta_l, n_l)$ and $\tau_l(Z) = P(Z_{l,t} = Z \mid Z_{l,t-1})$.

$$
f_l(Z) = e_l(Z)\, \tau_l(Z) \sum_{Z'} \Gamma(Z, Z')\, f_{l-1}(Z')
$$

$$
b_l(Z) = \sum_{Z'} \Gamma(Z', Z)\, e_{l+1}(Z')\, \tau_{l+1}(Z')\, b_{l+1}(Z')
$$
:::

Both chain ends start at $f_0 = b_L = 0.5$, and $q(Z_{l,t} = Z) \propto f_l(Z)\, b_l(Z)$. The backward message carries the temporal factor of pixel $l+1$, so each factor enters the product once and $q$ is the exact posterior of the chain. Eq. 13 of the paper attaches the factor of pixel $l$ instead, which the forward message already holds. The paper does not state how $Z_{l,t-1}$ is obtained from $q(Z_{l,t-1})$; averaging $\tau_l$ over that distribution is one option.

## Propagation and hypotheses

The depth propagated from the previous pixel is where the ray of $x_l$ meets that pixel's plane. The paper states this in words (§4.1); the formula is derived here by inserting $y = \theta K^{-1} x_l$ into $n_{l-1}^T y = n_{l-1}^T p_{l-1}$.

$$
\theta_{l-1}^{\mathrm{prp}} = \frac{n_{l-1}^T p_{l-1}}{n_{l-1}^T K^{-1} x_l}
$$

Every propagation step keeps the best of seven hypotheses:

$$
\begin{aligned} \{\, & (\theta_l, n_l),\ (\theta_{l-1}^{\mathrm{prp}}, n_{l-1}),\ (\theta_l^{\mathrm{rnd}}, n_l),\ (\theta_l, n_l^{\mathrm{rnd}}), \\ & (\theta_l^{\mathrm{rnd}}, n_l^{\mathrm{rnd}}),\ (\theta_l^{\mathrm{prt}}, n_l),\ (\theta_l, n_l^{\mathrm{prt}}) \,\} \end{aligned}
$$

The perturbed values are $\theta^{\mathrm{prt}} = (1 \pm \epsilon)\,\theta_l$ and $n^{\mathrm{prt}} = R_\epsilon n_l$, with $R_\epsilon$ a small rotation and $p_l^T n^{\mathrm{prt}} < 0$. Random normals are sampled as in Galliani et al. (2015). Each hypothesis is scored by the mean of $1 - \rho_l^m(\theta, n)$ over $m \in S$ (Eq. 5).

## Geometric consistency

The second stage also asks that a pixel warped to a source and back returns to itself (§4.5).

:::definition[Geometric cost]
Adds the truncated forward-backward reprojection error $\psi_l^m$, in pixels, to the photometric cost.

$$
\psi_l^m = \lVert x_l - H_l^m H_l x_l \rVert, \qquad \xi_l^m = 1 - \rho_l^m + \eta \min(\psi_l^m, \psi_{\max})
$$
:::

The norm is taken between pixel coordinates. The backward homography $H_l^m$ uses the source image's own depth and normal, interpolated at $H_l x_l$. Source occlusion indicators are not used, hence the truncation. The chosen hypothesis minimises the mean of $\xi_l^m$ over $S$ (Eq. 10).

## Procedure

The stages and sweeps are those of §4.6; the order inside a sweep is from the paper's supplementary material.

:::algorithm[Two-stage pixelwise multi-view stereo]
::input[Images, intrinsics, relative poses.]
::output[Depth and normal maps per image; fused points with normals.]

1. Run the photometric stage with each image as reference and all other images as sources, for $I_1$ sweeps.
2. In one sweep, propagate four times, once in each direction, rotating the reference image by 90 degrees each time.
3. In each propagation, first compute the backward messages of all sources along the whole line.
4. Then, pixel by pixel, compute the forward messages and $q(Z_l^m)$ for all sources.
5. Draw $S$ from $P_l(m)$ and keep the best of the seven hypotheses.
6. Recompute the forward messages with the new estimate and continue to the next pixel.
7. Run the geometric stage for $I_2$ sweeps over the whole collection, with the cost $\xi$ and all non-reference maps held fixed.
8. Filter each map and fuse the surviving pixels.
:::

```mermaid
flowchart TB
    A["Photometric stage: depth and normal per image"] --> B["Geometric stage: add forward-backward error"]
    B --> C["Filter by photometric and geometric support"]
    C --> D["Fuse into points with normals"]
```

## Filtering and fusion

:::definition[Pixel support]
The sources that are both photometrically and geometrically consistent with a pixel (§4.7).

$$
\begin{aligned} \mathcal{S}_l = \{\, x_l^m \mid\ & q(Z_l^m=1) > \bar q_Z,\ q(\alpha_l^m) \geq \bar q_\alpha,\ q(\beta_l^m) \geq \bar q_\beta, \\ & q(\kappa_l^m) > \bar q_\kappa,\ \psi_l^m < \psi_{\max} \,\} \end{aligned}
$$
:::

Pixels with $|\mathcal{S}_l| < s$ are removed. The survivors form a directed graph with edges from reference pixels to source pixels. A cluster starts at the node with the largest support, which gives a point $p_0$ with normal $n_0$. Connected nodes $i$ join recursively, each once, if all three tests pass:

$$
\frac{|\tilde\theta_0 - \theta_i|}{\tilde\theta_0} < \epsilon_\theta, \qquad 1 - n_0^T n_i < \epsilon_n, \qquad \psi_i < \bar\psi
$$

Here $\tilde\theta_0$ is the depth of $p_0$ in the image of node $i$, and $\psi_i$ is the reprojection error of $p_0$ there. A cluster of at least three elements gives one point: the median location and the mean normal. Fused nodes are removed until the graph is empty. Meshing, for example Poisson reconstruction, is optional.

## Constants

| Symbol | Meaning | Value in the paper |
|---|---|---|
| $\gamma$ | spatial no-change probability | 0.999 |
| $\sigma_\rho$ | likelihood width | 0.6 |
| $\bar\alpha$ | triangulation angle threshold | 1 degree |
| $\sigma_\kappa$ | incident angle width | 45 degrees |
| $\eta$, $\psi_{\max}$ | geometric weight, error cap | 0.5, 3 px |
| $I_1$, $I_2$ | photometric, geometric sweeps | 3, 2 |
| $s$ | minimum support | 3 |
| $\bar q_Z$, $\bar q_\alpha$, $\bar q_\beta$ | filter thresholds | 0.5, 1, 0.5 |
| $\bar q_\kappa$ | incident filter threshold | $P(\kappa = 90^\circ)$ |

The paper does not state the window size or step, $\sigma_g$, $\sigma_x$, $|S|$, $\epsilon$, $T$, the depth range or the fusion thresholds.

The values below are defaults of the [COLMAP code](https://github.com/colmap/colmap) (new BSD licence) at commit `670179e812c5a76a20d44aa4ab9388e219e2972d` of 2026-12-30. They are not the paper's settings.

| Item | Code default |
|---|---|
| window radius, step | 5, 1 |
| spatial, colour width | window radius when unset, 0.2 |
| sampled views, iterations | 15, 5 |
| perturbation | $1/2^{\,\mathrm{iteration} + \mathrm{sweep}/4}$ |
| fusion: reprojection, relative depth, normal | 2 px, 0.01, 10 degrees |
| fusion: minimum number of pixels | 5 |

The same code also departs from the paper:

| Item | Code | Paper |
|---|---|---|
| spatial no-change probability | 0.99999 | 0.999 |
| geometric weight | 0.3 | 0.5 |
| triangulation angle filter | 3 degrees | 1 degree |
| consistent images required | 2 | 3 |
| incident prior | on the cosine, width 0.9 | on the angle, 45 degrees |
| temporal term | linear mix of old and new $q$, old weight grows linearly | transition of Eq. 8 |

# Implementation

The homography and the weighted correlation of one patch pair in Rust:

```rust
type M3 = [[f64; 3]; 3];

fn mul(a: &M3, b: &M3) -> M3 {
    std::array::from_fn(|i| std::array::from_fn(|j| (0..3).map(|k| a[i][k] * b[k][j]).sum()))
}

/// H = K_src (R + t n^T / d) K_ref^-1, with d = n^T p < 0 and x_src = R x + t.
fn homography(k_src: &M3, r: &M3, t: [f64; 3], n: [f64; 3], d: f64, k_ref_inv: &M3) -> M3 {
    let m = std::array::from_fn(|i| std::array::from_fn(|j| r[i][j] + t[i] * n[j] / d));
    mul(&mul(k_src, &m), k_ref_inv)
}

/// Bilaterally weighted NCC. Square row-major patches of odd side; `src[i]`
/// is the source image sampled at H x_i. The weights come from `refp`.
fn bilateral_ncc(refp: &[f64], src: &[f64], sigma_g: f64, sigma_x: f64) -> Option<f64> {
    let side = refp.len().isqrt();
    assert!(side % 2 == 1 && side * side == refp.len() && src.len() == refp.len());
    let (c, g) = ((side / 2) as f64, refp[refp.len() / 2]);
    let w: Vec<f64> = (0..refp.len())
        .map(|i| {
            let dx2 = ((i % side) as f64 - c).powi(2) + ((i / side) as f64 - c).powi(2);
            let dg2 = (refp[i] - g).powi(2);
            (-dg2 / (2.0 * sigma_g * sigma_g) - dx2 / (2.0 * sigma_x * sigma_x)).exp()
        })
        .collect();
    let sum: f64 = w.iter().sum();
    let mean = |a: &[f64]| a.iter().zip(&w).map(|(a, w)| w * a).sum::<f64>() / sum;
    let cov = |a: &[f64], b: &[f64]| {
        let (ea, eb) = (mean(a), mean(b));
        let terms = a.iter().zip(b).zip(&w);
        terms
            .map(|((a, b), w)| w * (a - ea) * (b - eb))
            .sum::<f64>()
            / sum
    };
    let (vr, vs) = (cov(refp, refp), cov(src, src));
    // Variance floor (an added safeguard): a flat patch has no NCC.
    (vr > 1e-12 && vs > 1e-12).then(|| cov(refp, src) / (vr * vs).sqrt())
}
```

The paper does not contain the following safeguards; they are implementation conventions.

- A variance floor in the NCC, as in the snippet.
- Clamp every arccos argument to $[-1, 1]$.
- Give the worst cost to a source patch outside the image.
- Reject hypotheses with non-positive or out-of-range depth, and rays nearly parallel to the plane.
- Normalise both messages at every pixel; the product of the two transitions does not sum to one.
- Sample views uniformly if all $P_l(m)$ are zero.
- Keep $\lambda_t < 1$, or mix with the current value, if $Z$ must still change in the last iteration.

# Remarks

- The dense stage follows sparse reconstruction. The authors released it as part of the [COLMAP](/atlas/colmap) code base (§1). Lens distortion is not discussed.
- Strecha benchmark, raw depth maps (Table 1): 82.7 % (Fountain) and 69.1 % (Herzjesu) of pixels within 2 cm, 97.5 % and 93.1 % within 10 cm. This is the best value among the compared methods in three of the four categories; Jancosek and Pajdla have 73.9 % on Herzjesu at 2 cm. Their result, like two others in the table, is evaluated on the projection of a fused surface, not on raw depth maps.
- In the same table, as fractions of pixels, removing normals or geometric consistency costs most (0.012 to 0.038). Removing the priors, temporal smoothness or bilateral weighting alone changes values by at most 0.005.
- Run time (§5): about 50 s per sweep for a 7 MP reference with 127 sources on one Titan X. Normal estimation takes about 25 % more time than the depth-only method of Zheng et al. The authors process 41K Internet images in 4.2 days on one machine with four Titan X, after 6 days of sparse modelling.
- Textureless surfaces stay ambiguous with more views, and textureless sky is a source of outliers. Points seen consistently in too few views are removed. The authors state that the method performs best at higher resolutions, because normal estimation needs large patches. GPU memory limits the sources per reference, to about 200 images in the Internet experiment.
- The term $\eta \min(\psi, \psi_{\max})$ is measured in pixels and added to a unitless cost. Its effect therefore depends on image resolution; the paper does not discuss rescaling.

# References

1. J. L. Schönberger, E. Zheng, J.-M. Frahm, M. Pollefeys. *Pixelwise View Selection for Unstructured Multi-View Stereo.* ECCV 2016. [doi.org](https://doi.org/10.1007/978-3-319-46487-9_31)
2. J. L. Schönberger, J.-M. Frahm. *Structure-from-Motion Revisited.* CVPR 2016. [demuc.de](https://demuc.de/papers/schoenberger2016sfm.pdf)
3. E. Zheng, E. Dunn, V. Jojic, J.-M. Frahm. *PatchMatch Based Joint View Selection and Depthmap Estimation.* CVPR 2014. (Base framework; described here as reviewed in §3 of reference 1.)
