---
title: "Shum–Szeliski Panoramic Mosaics"
date: 2027-01-02
summary: "Full-view mosaics from a rotating hand-held camera: images with one rotation and one focal length each are registered by their pixels, a block adjustment removes the accumulated error, and a local warp reduces the remaining ghosting."
tags: ["classical", "optimization", "two-view-geometry"]
domain: stitching
tasks: [image-stitching]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [homography, bundle-adjustment, image-pyramid, image-stitching]
failureModes: []
sources:
  primary: shum1997-panoramic-mosaics
  references:
    - szeliski2006-stitching-tutorial
    - lucas1981-lucas-kanade
    - brown2007-panoramic-stitching
  notes: |
    Technical report MSR-TR-97-23. Rotational registration (Eqs. 9, 17-28),
    patch sums and local search (Eqs. 33-39), focal length from a homography
    (Eqs. 40-44), gap closing (section 5.1), block adjustment (Eqs. 49-60),
    deghosting (Eq. 64, section 7), experiments (section 8). The weight on
    the ray residual is from section 5.1 of Szeliski's tutorial.
---

# Goal

Build a panoramic mosaic, up to the full viewing sphere, from overlapping perspective images of a hand-held camera that turns about its centre of projection. Input: a sequence of images, and for each new image an initial alignment close to the solution. Output: a rotation $\mathbf R_k$ and a focal length $f_k$ for every image, a small local warp of every image against ghosting, and their composite. Images are registered by their pixel values in their own coordinates, without a cylindrical or spherical surface in between.

# Algorithm

## Conventions

| Symbol | Meaning |
|---|---|
| $\mathbf x = (x, y, 1)^\top$ | pixel, origin at the image centre, square pixels, no skew |
| $\mathbf V_k = \mathrm{diag}(f_k, f_k, 1)$ | focal length scaling |
| $\mathbf R_k$ | rotation from the common frame to camera $k$, with $\mathbf x \sim \mathbf V_k \mathbf R_k \mathbf p$ |
| $\mathbf p \sim \mathbf R_k^{-1} \mathbf V_k^{-1} \mathbf x$ | ray of a pixel in the common frame |
| $\mathbf M = \mathbf V_k \mathbf R_k \mathbf R_l^{-1} \mathbf V_l^{-1}$ | map from pixels of image $l$ to pixels of image $k$ |
| $I_0$, $I_1$ | in registration, $I_0$ is image $l$, fixed on its own grid; $I_1$ is image $k$, which is resampled |
| $\boldsymbol\Omega$ | small rotation vector, $\hat{\mathbf R}(\boldsymbol\Omega) = \exp([\boldsymbol\Omega]_\times)$ |
| $\mathbf u_{jl}$ | displacement of patch $j$ of image $k$ found in image $l$, in the frame of image $k$ |

In sequential registration the new image is $l$. The role of $I_1$ is played by a warped mosaic of the previous images, or only by the previous image.

:::definition[Warped image and error]
The second image resampled onto the grid of the first, the difference of the two, and the gradient of the resampled image.

$$
\tilde I_1(\mathbf x) = I_1(\mathbf M \mathbf x), \qquad e(\mathbf x) = \tilde I_1(\mathbf x) - I_0(\mathbf x), \qquad \mathbf g(\mathbf x) = \nabla \tilde I_1(\mathbf x)
$$
:::

## Rotational registration

Registration minimises $\sum e^2$ over the three parameters of the relative rotation, with the focal lengths held fixed. The report takes one known focal length for all images at this stage; the formulas here keep $f_k$ and $f_l$ apart. The report sums the error over three colour channels.

:::definition[Rotation Jacobian]
Motion of the pixel $\mathbf x$ under the small rotation, with $f = f_l$, the focal length of $I_0$.

$$
\mathbf J_\Omega^{\top}(\mathbf x) = \begin{bmatrix} -xy/f & f + x^2/f & -y \\ -f - y^2/f & xy/f & x \end{bmatrix}
$$
:::

:::definition[Normal equations]
One Gauss-Newton step for the rotation vector.

$$
\mathbf A = \sum_{\mathbf x} \mathbf J_\Omega\, \mathbf g\, \mathbf g^{\top} \mathbf J_\Omega^{\top}, \qquad
\mathbf b = \sum_{\mathbf x} e\, \mathbf J_\Omega\, \mathbf g, \qquad
\mathbf A \boldsymbol\Omega = -\mathbf b
$$
:::

:::definition[Rotation update]
The increment acts on pixels of $I_0$ before $\mathbf M$ does.

$$
\mathbf M \leftarrow \mathbf M (\mathbf I + \mathbf D), \qquad \mathbf D = \mathbf V_l [\boldsymbol\Omega]_\times \mathbf V_l^{-1}
$$
:::

With the exact rotation this is $\mathbf R_l \leftarrow \hat{\mathbf R}(-\boldsymbol\Omega)\, \mathbf R_l$. The order follows from $\tilde I_1(\mathbf x) = I_1(\mathbf M \mathbf x)$, and it is the forwards compositional form of [image alignment](/atlas/inverse-compositional-alignment).

A second pairing is equally valid. It takes the gradient of the unwarped $I_1$ and the Jacobian with $f_k$, both at $\mathbf x' \sim \mathbf M \mathbf x$, and updates $\mathbf R_k \leftarrow \hat{\mathbf R}(\boldsymbol\Omega)\, \mathbf R_k$. The two pairings must not be mixed.

Registration runs coarse to fine on an [image pyramid](/atlas/image-pyramid), typically with 3 or 4 levels.

## Patch sums

The image is divided into patches $\mathcal P_j$, and $\mathbf J_\Omega$ is taken as constant in each, for example at the patch centre. The sums $\mathbf A_j$ and $\mathbf b_j$ are the terms of patch-wise [Lucas-Kanade registration](/atlas/lucas-kanade).

$$
\mathbf A_j = \sum_{\mathcal P_j} \mathbf g \mathbf g^{\top}, \qquad \mathbf b_j = \sum_{\mathcal P_j} e\, \mathbf g, \qquad
\mathbf A \approx \sum_j \mathbf J_j \mathbf A_j \mathbf J_j^{\top}, \qquad \mathbf b \approx \sum_j \mathbf J_j \mathbf b_j
$$

A patch alone has the best displacement $\mathbf u_j^* = -\mathbf A_j^{-1} \mathbf b_j$. Before the gradient steps, mostly at the coarsest level, each patch can be searched over integer shifts in $\pm s$ pixels. Let $\hat{\mathbf A}_j$ and $\hat{\mathbf b}_j$ be recomputed at the best shift $\mathbf u_0$. The sub-pixel result and the terms that enter the sums are then

$$
\mathbf u_j^* = \mathbf u_0 - \hat{\mathbf A}_j^{-1} \hat{\mathbf b}_j, \qquad \mathbf A_j = \hat{\mathbf A}_j, \qquad \mathbf b_j = \hat{\mathbf b}_j - \hat{\mathbf A}_j \mathbf u_0
$$

## Focal length from a homography

Let $\mathbf M = [m_0, \dots, m_8]$, row by row, map image 0 to image 1 at any scale, in centred coordinates. With $\mathbf M \sim \mathbf V_1 \mathbf R \mathbf V_0^{-1}$ and $\mathbf R = [r_{ab}]$, the first two rows of $\mathbf R$ have equal norm and are orthogonal, and so are its first two columns. This gives two formulas for each focal length.

$$
f_0^2 = \frac{m_5^2 - m_2^2}{m_0^2 + m_1^2 - m_3^2 - m_4^2} \qquad \text{or} \qquad f_0^2 = -\frac{m_2 m_5}{m_0 m_3 + m_1 m_4}
$$

$$
f_1^2 = \frac{m_1^2 + m_4^2 - m_0^2 - m_3^2}{m_6^2 - m_7^2} \qquad \text{or} \qquad f_1^2 = -\frac{m_0 m_1 + m_3 m_4}{m_6 m_7}
$$

A formula is usable only if its denominator is not zero, and a negative right-hand side is rejected.

| Rotation | Usable formulas |
|---|---|
| pan or tilt alone | first of each pair |
| about the axis $(1, 1, 0)$ | second of each pair |
| about the optical axis | none |
| general | the first $f_0$ formula fails if $\lvert r_{02} \rvert = \lvert r_{12} \rvert$, the second if $r_{02} r_{12} = 0$; likewise for $f_1$ with $r_{20}$, $r_{21}$ |

For one common focal length $f = \sqrt{f_0 f_1}$, and over several image pairs the median is taken.

## Gap closing

For a sequence that makes a full turn, the first image is registered again after the last. The two rotations of that image differ by the accumulated error. The error is spread over the sequence by dividing its rotation angle by the number of images. The gap angle $\theta_g$, positive for a gap and negative for an overlap, also corrects the focal length.

$$
f' = f \left( 1 - \frac{\theta_g}{360^\circ} \right)
$$

The correction is of first order, so registration and correction can be repeated. The report limits gap closing to sequences that follow a great circle of the viewing sphere and states that it works well only for uniform steps.

## Block adjustment

Each image is divided into patches, for example of $16 \times 16$ pixels. Patch $j$ of image $k$ is matched by local search in every image that overlaps image $k$ substantially, for example by more than a quarter. In this matching image $k$ is $I_0$, and image $l$ is resampled onto its grid as $\tilde I_1$. A patch is discarded if the smaller eigenvalue of its matrix $\mathbf A_j$ is below a threshold, which the report does not give. Let $\mathcal N_{jk}$ be the set of other images that contain the patch completely, $n_{jk}$ its size, and $(x_{jk}, y_{jk})$ the patch centre. The matched point $(x_{jl}, y_{jl})$ of image $l$ is $\mathbf x_{jk} + \mathbf u_{jl}$ mapped into image $l$ by the current $\mathbf V_l \mathbf R_l \mathbf R_k^{-1} \mathbf V_k^{-1}$. Its ray $\mathbf p_{jl}$ is formed like $\mathbf p_{jk}$.

:::definition[Ray-direction error]
The squared difference of the unit rays of matched points, over all matches. All rotations and focal lengths are unknowns, and no scene points are estimated.

$$
\mathbf p_{jk} = \frac{\mathbf R_k^{-1} (x_{jk},\, y_{jk},\, f_k)^{\top}}{\lambda_{jk}}, \quad
\lambda_{jk} = \sqrt{x_{jk}^2 + y_{jk}^2 + f_k^2}, \quad
E = \sum_{j,k} \sum_{l \in \mathcal N_{jk}} \| \mathbf p_{jk} - \mathbf p_{jl} \|^2
$$
:::

The unknowns of image $k$ are $\mathbf y_k = (\boldsymbol\Omega_k, \delta f_k)$, with the derivatives

$$
\frac{\partial \mathbf p_{jk}}{\partial \boldsymbol\Omega_k} = -[\mathbf p_{jk}]_\times, \qquad
\frac{\partial \mathbf p_{jk}}{\partial f_k} = \frac{\mathbf R_k^{-1} \left( -x_{jk} f_k,\; -y_{jk} f_k,\; \lambda_{jk}^2 - f_k^2 \right)^{\top}}{\lambda_{jk}^3}
$$

:::definition[Block normal equations]
With $\mathbf H_{jk}$ the $3 \times 4$ matrix of both derivatives and $\mathbf e = \mathbf p_{jk} - \mathbf p_{jl}$, each match adds to four blocks and two vectors.

$$
\begin{aligned}
\mathbf A_{kk} &\mathrel{+}= \mathbf H_{jk}^{\top} \mathbf H_{jk}, & \mathbf A_{ll} &\mathrel{+}= \mathbf H_{jl}^{\top} \mathbf H_{jl}, & \mathbf A_{kl} &\mathrel{-}= \mathbf H_{jk}^{\top} \mathbf H_{jl} = \mathbf A_{lk}^{\top} \\
\mathbf b_k &\mathrel{+}= \mathbf H_{jk}^{\top} \mathbf e, & \mathbf b_l &\mathrel{-}= \mathbf H_{jl}^{\top} \mathbf e, & \mathbf A \mathbf y &= -\mathbf b
\end{aligned}
$$
:::

The solution is applied as $\mathbf R_k \leftarrow \mathbf R_k\, \hat{\mathbf R}(-\boldsymbol\Omega_k)$ and $f_k \leftarrow f_k + \delta f_k$, and iterated. A common rotation of all cameras leaves $E$ unchanged, so one rotation is fixed with $\boldsymbol\Omega_0 = \mathbf 0$. A common focal length is one shared unknown.

The error $E$ has no weight by focal length. All unit rays become parallel as the focal lengths grow and the rotations shrink, so $E$ tends to 0 and the wanted solution is only a local minimum. The effect matters most when the images do not close a ring. The report does not discuss it. Szeliski's tutorial multiplies each residual by $\sqrt{f_k f_l}$. The derivative of this factor belongs in the Jacobian: with a common focal length, a factor held fixed during linearisation leaves the minimiser unchanged.

## Deghosting

After the global solution, small translation of the camera, lens distortion and other model errors still leave double images. Each patch centre is moved towards the mean position of its matches.

:::definition[Deghosting displacement]
The mean pairwise displacement, counting the zero displacement of the image itself.

$$
\bar{\mathbf u}_{jk} = \frac{1}{n_{jk} + 1} \sum_{l \in \mathcal N_{jk}} \mathbf u_{jl}
$$
:::

With two images, each moves half way. Image $k$ is warped by inverse mapping, $I_k'(\mathbf x) = I_k(\mathbf x + \mathbf v_k(\mathbf x))$. The field $\mathbf v_k$ interpolates the values $-\bar{\mathbf u}_{jk}$ placed at the moved centres $\bar{\mathbf x}_{jk} = \mathbf x_{jk} + \bar{\mathbf u}_{jk}$. The kernel $K$ is a tent twice the patch size, and $\epsilon$ is a small weight, about 0.1, that fades the field out where there are no estimates.

$$
\mathbf v_k(\mathbf x) = \frac{-\sum_j K(\mathbf x - \bar{\mathbf x}_{jk})\, \bar{\mathbf u}_{jk}}{\sum_j K(\mathbf x - \bar{\mathbf x}_{jk}) + \epsilon}
$$

The step can be repeated, from large to small patches.

## Procedure

:::algorithm[Shum–Szeliski panoramic mosaic]
::input[Sequence of overlapping images from a rotating camera; initial alignments; patch size.]
::output[$\mathbf R_k$ and $f_k$ per image, warped images and composite.]

1. If the focal length is unknown, fit homographies to a few overlapping pairs and apply the formulas above.
2. Register each new image by rotational Gauss-Newton steps with patch sums, coarse to fine.
3. For a full turn, optionally close the gap and repeat the registration.
4. Match patches between all substantially overlapping pairs and keep the confident ones.
5. Refine all rotations and focal lengths by block adjustment.
6. Compute $\bar{\mathbf u}_{jk}$ and warp every image; repeat with smaller patches if ghosting remains.
7. Composite by feathering.
:::

Safeguards that the report does not give are implementation conventions:

- Use only pixels that map inside $I_1$ with a positive third component, and compare mean errors, not sums.
- Accept a step only if the mean error falls, add damping and limit the number of iterations.
- Give patch matches a robust weight or an outlier test before the block adjustment and the deghosting.
- Limit $\lvert \bar{\mathbf u}_{jk} \rvert$ to the search range.

## Reported experiments

The report uses real sequences with about 50% overlap between neighbours. Typical settings are patches of 16 pixels, an alignment accuracy of 0.04 pixel and 3 pyramid levels. The quality of the mosaics is shown only in pictures; there is no ground truth and no error measure.

| Experiment | Condition | Reported result |
|---|---|---|
| Block adjustment (§8.1, Fig. 8) | 24 images of $384 \times 300$ | focal length changed from 256 to 251.8 |
| Gap closing (§5.1) | $f = 510$ instead of 468, a 9% error | gap of $32^\circ$, little misregistration visible elsewhere |
| Alignment time (§8) | two images of $384 \times 300$, about 30 pixels initial error, Pentium 200 MHz | a few seconds |
| Block adjustment time (§8) | 20 images, patch size 16, search range 4, same PC | several minutes |

# Implementation

One rotational Gauss-Newton step in Rust, for grayscale images and dense sums. The relative rotation $\mathbf R = \mathbf R_k \mathbf R_l^{-1}$ is updated as $\mathbf R\, \hat{\mathbf R}(\boldsymbol\Omega)$, which is the update above. The damping `mu`, the central differences and the singularity threshold are implementation conventions:

```rust
type M3 = [[f64; 3]; 3];

/// `pixels` holds [x, y, I_0] in centred coordinates; `i1` samples I_1, None outside.
/// Returns the new R and the mean squared error at the old R.
fn step(r: &M3, f_l: f64, f_k: f64, mu: f64, pixels: &[[f64; 3]],
        i1: impl Fn(f64, f64) -> Option<f64>) -> Option<(M3, f64)> {
    let warped = |x: f64, y: f64| { // I_1(Mx)
        let q = r.map(|m| (m[0] * x + m[1] * y) / f_l + m[2]);
        if q[2] > 0.0 { i1(f_k * q[0] / q[2], f_k * q[1] / q[2]) } else { None }
    };
    let (mut a, mut b, mut sum, mut n) = ([[0.0; 3]; 3], [0.0; 3], 0.0, 0.0);
    for &[x, y, i0] in pixels {
        let (Some(c), Some(e), Some(w), Some(s), Some(t)) = (warped(x, y),
            warped(x + 1.0, y), warped(x - 1.0, y), warped(x, y + 1.0), warped(x, y - 1.0))
        else { continue };
        let (d, gx, gy) = (c - i0, (e - w) / 2.0, (s - t) / 2.0);
        let v = [-gx * x * y / f_l - gy * (f_l + y * y / f_l), // J g
                 gx * (f_l + x * x / f_l) + gy * x * y / f_l,
                 gy * x - gx * y];
        for i in 0..3 {
            for j in 0..3 { a[i][j] += v[i] * v[j]; }
            b[i] -= d * v[i];
        }
        (sum, n) = (sum + d * d, n + 1.0);
    }
    for i in 0..3 { a[i][i] *= 1.0 + mu; }
    let det = |m: M3| m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
        - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
        + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    let d = det(a);
    if !(d > 1e-10 * a[0][0] * a[1][1] * a[2][2]) { return None; } // no pixels or no texture
    let o: [f64; 3] = std::array::from_fn(|c| { // Cramer's rule
        let mut m = a;
        for i in 0..3 { m[i][c] = b[i]; }
        det(m) / d
    });
    Some((compose(r, o), sum / n))
}
```

The composition $\mathbf R \exp([\boldsymbol\Omega]_\times)$ in Rust, by the Rodrigues formula applied to each row of $\mathbf R$:

```rust
fn compose(r: &M3, o: [f64; 3]) -> M3 {
    let angle = o.iter().map(|v| v * v).sum::<f64>().sqrt();
    if angle == 0.0 { return *r; }
    let (k, (s, c)) = (o.map(|v| v / angle), angle.sin_cos());
    r.map(|v| {
        let cross = [v[1] * k[2] - v[2] * k[1], v[2] * k[0] - v[0] * k[2],
                     v[0] * k[1] - v[1] * k[0]];
        let dot = v[0] * k[0] + v[1] * k[1] + v[2] * k[2];
        std::array::from_fn(|i| v[i] * c + cross[i] * s + k[i] * dot * (1.0 - c))
    })
}
```

The focal lengths from a homography in Rust. The choice between the two formulas by the size of their rotation terms, and the threshold `tau`, are implementation conventions; `tau` has to lie above the noise of the estimated homography:

```rust
/// `m` maps image 0 to image 1, row by row, any scale, centred coordinates.
/// Returns (f_0, f_1); None where the rotation does not determine the value.
fn focal_lengths(m: &[f64; 9], tau: f64) -> (Option<f64>, Option<f64>) {
    let [m0, m1, m2, m3, m4, m5, m6, m7, _] = *m;
    // Between 1 and 2 times the squared scale of M, so tau compares rotation entries.
    let scale = m0 * m0 + m1 * m1 + m3 * m3 + m4 * m4;
    let root = |size: f64, f2: f64| {
        (size > tau * scale && f2 > 0.0 && f2.is_finite()).then(|| f2.sqrt())
    };
    // f_0: the denominators carry the rotation terms.
    let (d1, d2) = (m0 * m0 + m1 * m1 - m3 * m3 - m4 * m4, m0 * m3 + m1 * m4);
    let f0 = if d1.abs() >= 2.0 * d2.abs() {
        root(d1.abs(), (m5 * m5 - m2 * m2) / d1)
    } else {
        root(2.0 * d2.abs(), -m2 * m5 / d2)
    };
    // f_1: the numerators carry them.
    let (n1, n2) = (m1 * m1 + m4 * m4 - m0 * m0 - m3 * m3, m0 * m1 + m3 * m4);
    let f1 = if n1.abs() >= 2.0 * n2.abs() {
        root(n1.abs(), n1 / (m6 * m6 - m7 * m7))
    } else {
        root(2.0 * n2.abs(), -n2 / (m6 * m7))
    };
    (f0, f1)
}
```

# Remarks

- **Direct against feature-based stitching.** This method registers pixels, takes the images in a given sequence and needs a close initial alignment. The pipeline of [Brown and Lowe](/atlas/brown-lowe-panorama-stitching) matches features and takes unordered images without initialisation. Both keep one rotation and one focal length per image. Brown and Lowe note that direct methods as a class require a close initialisation; neither source measures one method against the other.
- **Model limits.** The camera model is a rotating pinhole with the principal point at the image centre. Translation, distortion and moving objects are not modelled, and deghosting only reduces their effect. There is no exposure compensation and no seam selection; compositing is feathering with a weight equal to the distance from the image border.
- **Three or eight parameters.** The same registration runs on a full [homography](/atlas/homography). The report states that it converges slowly and sometimes stops in a local minimum when the extra freedom is not needed, and gives no measurement.
- **Patch cost.** The Jacobian and the large sums are evaluated once per patch. The report gives the extra cost per pixel as 10 multiply-add operations and observed no worse convergence with patches of $8 \times 8$.
- **Relation to bundle adjustment.** The block adjustment is a [bundle adjustment](/atlas/bundle-adjustment) without structure unknowns, with four parameters per image and matches taken from patch centres.

# References

1. H.-Y. Shum, R. Szeliski. *Panoramic Image Mosaics.* Microsoft Research, MSR-TR-97-23, 1997. [PDF](https://pages.cs.wisc.edu/~dyer/cs766/readings/shum97.pdf)
2. R. Szeliski. *Image Alignment and Stitching: A Tutorial.* Microsoft Research MSR-TR-2004-92, 2006. [PDF](https://people.cs.umass.edu/~elm/Teaching/Docs/Image%20Align%20Szel.pdf)
3. B. D. Lucas, T. Kanade. *An Iterative Image Registration Technique with an Application to Stereo Vision.* IJCAI, 1981. [PDF](https://www.ri.cmu.edu/pub_files/pub3/lucas_bruce_d_1981_2/lucas_bruce_d_1981_2.pdf)
4. M. Brown, D. G. Lowe. *Automatic Panoramic Image Stitching using Invariant Features.* IJCV, 2007. DOI: [10.1007/s11263-006-0002-3](https://doi.org/10.1007/s11263-006-0002-3)
