---
title: "Brown–Lowe Panorama Stitching"
date: 2027-01-02
summary: "Automatic stitching of unordered photographs from one viewpoint: image pairs are verified from their inlier counts, each image gets one rotation and one focal length, and every panorama is straightened, gain compensated and multi-band blended."
tags: ["classical", "optimization", "probabilistic", "two-view-geometry"]
domain: stitching
tasks: [image-stitching]
author: "Vitaly Vorobyev"
difficulty: intermediate
prerequisites: [homography, feature-matching, ransac, bundle-adjustment, image-stitching]
failureModes: []
sources:
  primary: brown2007-panoramic-stitching
  references:
    - lowe2004-sift
    - fischler1981-ransac
    - burt1983-multiresolution-spline
    - triggs2000-bundle-adjustment
  notes: |
    Brown and Lowe, IJCV 2007 (authors' manuscript). Camera model (Eqs. 1-3),
    probabilistic match verification (Eqs. 7-13), Huber bundle adjustment
    (Eqs. 14-19, 21-25), straightening (Eq. 26), gain compensation
    (Eqs. 27-29), multi-band blending (Eqs. 31-38).
---

# Goal

Build panoramas from an unordered set of photographs taken from one viewpoint with rotation and zoom. Input: $n$ images, without order, initial camera values or user input. The set may hold several panoramas and images that belong to none. Output: one composite per group of matching images, with a rotation and a focal length for every image of the group. Pairs are accepted by a probabilistic test on their inlier counts, and all cameras of a group are refined jointly.

# Algorithm

Let $\mathbf u_i$ denote a pixel position in image $i$, measured from the principal point, and $\tilde{\mathbf u}_i$ its homogeneous form.
Let $f_i$ denote the focal length of image $i$ and $\boldsymbol\theta_i$ its rotation vector.
Let $\mathbf R_i$ map a direction of the common frame into camera $i$.
Let $\mathcal I(i)$ denote the images matched to image $i$, and $\mathcal F(i,j)$ the feature matches between images $i$ and $j$.

## Camera model

The camera turns about its optical centre and has square pixels. Each image has four parameters.

:::definition[Rotational homography]
The map from image $j$ to image $i$.

$$
\mathbf H_{ij} = \mathbf K_i \mathbf R_i \mathbf R_j^{\top} \mathbf K_j^{-1}, \qquad \mathbf K_i = \mathrm{diag}(f_i, f_i, 1), \qquad \mathbf R_i = e^{[\boldsymbol\theta_i]_\times}
$$
:::

## Matching and verification

Every [SIFT](/atlas/sift) feature is matched to its 4 nearest neighbours in descriptor space with a k-d tree, because several images may see one point. Each image is tested against the 6 images with the most matches to it. A homography is fitted to each such pair by RANSAC, with 500 trials of 4 correspondences and the DLT.

Let $n_f$ denote the number of features in the area of overlap, which is not the number of matches. Let $n_i$ denote the number of RANSAC inliers. Let $m = 1$ mean that the image match is correct. An inlier occurs with probability $p_1 = 0.6$ if $m = 1$ and $p_0 = 0.1$ if $m = 0$, independently for each feature. $B(x; n, p)$ is the binomial probability.

:::definition[Match posterior]
The probability that an image pair truly matches, given its inliers.

$$
p(m{=}1 \mid n_i, n_f) = \left( 1 + \frac{B(n_i; n_f, p_0)\, p(m{=}0)}{B(n_i; n_f, p_1)\, p(m{=}1)} \right)^{-1}
$$
:::

The pair is accepted if the posterior exceeds $p_{\min} = 0.999$, with $p(m{=}1) = 10^{-6}$. The paper reduces this to a linear test.

:::definition[Acceptance rule]
The rule as the paper states it.

$$
n_i > 8.0 + 0.3\, n_f
$$
:::

The exact rule, derived from the same constants with $p(m{=}0) = 1 - p(m{=}1)$, is $n_i > 7.96 + 0.312\, n_f$. The paper's coefficients are rounded, and the difference grows with $n_f$.

| $n_f$ | 12 | 50 | 100 | 500 | 1000 |
|---|---|---|---|---|---|
| Smallest accepted $n_i$, stated rule | 12 | 24 | 39 | 159 | 309 |
| Smallest accepted $n_i$, exact rule | 12 | 24 | 40 | 164 | 320 |

At 159 inliers of 500 features the stated rule accepts a pair whose posterior is about 0.004. The connected components of the accepted pairs are the panoramas. An image that matches no other image is rejected.

## Bundle adjustment

Each component is solved jointly. Images are added one at a time, the one with the most consistent matches first. A new image starts with the rotation and focal length of the image it matches best, and Levenberg-Marquardt then updates all parameters.

:::definition[Reprojection residual]
The difference, in pixels of image $i$, between feature $k$ and its match $l$ projected from image $j$.

$$
\mathbf r_{ij}^k = \mathbf u_i^k - \mathbf p_{ij}^k, \qquad \tilde{\mathbf p}_{ij}^k = \mathbf H_{ij}\, \tilde{\mathbf u}_j^l
$$
:::

:::definition[Robust cost]
Every correspondence is projected in both directions and penalised by the Huber function.

$$
e = \sum_{i=1}^{n} \sum_{j \in \mathcal I(i)} \sum_{k \in \mathcal F(i,j)} h(\mathbf r_{ij}^k), \qquad
h(\mathbf x) = \begin{cases} |\mathbf x|^2, & |\mathbf x| < \sigma \\ 2\sigma |\mathbf x| - \sigma^2, & |\mathbf x| \ge \sigma \end{cases}
$$
:::

The threshold is $\sigma = \infty$ during initialisation and $\sigma = 2$ pixels for the final solution.

:::definition[Damped step]
$\mathbf J = \partial \mathbf r / \partial \boldsymbol\Phi$ stacks the derivatives of all residuals with respect to all camera increments.

$$
\Delta\boldsymbol\Phi = -\left( \mathbf J^{\top} \mathbf W \mathbf J + \lambda\, \mathbf C_p^{-1} \right)^{-1} \mathbf J^{\top} \mathbf W \mathbf r
$$
:::

The increment of camera $i$ is $(\boldsymbol\delta_i, \Delta f_i)$, applied as $\mathbf R_i \leftarrow \mathbf R_i\, e^{[\boldsymbol\delta_i]_\times}$ and $f_i \leftarrow f_i + \Delta f_i$. The prior covariance $\mathbf C_p$ is diagonal with $\sigma_\theta = \pi/16$ for the three angles and $\sigma_f = \bar f / 10$ for the focal length, where $\bar f$ is the mean focal length so far. The weight $\mathbf W$ is an implementation convention: 1 for $|\mathbf r| < \sigma$ and $\sigma / |\mathbf r|$ otherwise, which gives the gradient of the Huber cost.

The derivatives of the projection are analytic, and $\mathbf J$ is their negative. Let $\mathbf q = \mathbf K_j^{-1} \tilde{\mathbf u}_j$, $(x, y, z)^{\top} = \mathbf K_i \mathbf R_i \mathbf R_j^{\top} \mathbf q$ and $\mathbf e_a$ the $a$-th unit vector.

$$
\mathbf P = \begin{bmatrix} 1/z & 0 & -x/z^2 \\ 0 & 1/z & -y/z^2 \end{bmatrix}
$$

$$
\begin{aligned}
\partial \mathbf p / \partial \delta_{i,a} &= \mathbf P\, \mathbf K_i \mathbf R_i\, [\mathbf e_a]_\times \mathbf R_j^{\top} \mathbf q \\
\partial \mathbf p / \partial \delta_{j,a} &= \mathbf P\, \mathbf K_i \mathbf R_i\, [\mathbf e_a]_\times^{\top} \mathbf R_j^{\top} \mathbf q \\
\partial \mathbf p / \partial f_i &= \mathbf P\, \mathrm{diag}(1, 1, 0)\, \mathbf R_i \mathbf R_j^{\top} \mathbf q \\
\partial \mathbf p / \partial f_j &= \mathbf P\, \mathbf K_i \mathbf R_i \mathbf R_j^{\top} \, (-\mathbf u_j / f_j^2,\; 0)^{\top}
\end{aligned}
$$

$\mathbf J$ is sparse, so the normal matrix is accumulated block by block over the matching pairs. Both residual directions $\mathbf r_{ij}$ and $\mathbf r_{ji}$ enter each block, with $\boldsymbol\Phi_i$ the increment of camera $i$ and the sum over $k$ implied.

$$
(\mathbf J^{\top} \mathbf W \mathbf J)_{ij} = \sum_{k} \left( \frac{\partial \mathbf r_{ij}}{\partial \boldsymbol\Phi_i}^{\top} \mathbf W \frac{\partial \mathbf r_{ij}}{\partial \boldsymbol\Phi_j} + \frac{\partial \mathbf r_{ji}}{\partial \boldsymbol\Phi_i}^{\top} \mathbf W \frac{\partial \mathbf r_{ji}}{\partial \boldsymbol\Phi_j} \right), \qquad i \ne j
$$

$$
(\mathbf J^{\top} \mathbf W \mathbf J)_{ii} = \sum_{j \in \mathcal I(i)} \sum_{k} \left( \frac{\partial \mathbf r_{ij}}{\partial \boldsymbol\Phi_i}^{\top} \mathbf W \frac{\partial \mathbf r_{ij}}{\partial \boldsymbol\Phi_i} + \frac{\partial \mathbf r_{ji}}{\partial \boldsymbol\Phi_i}^{\top} \mathbf W \frac{\partial \mathbf r_{ji}}{\partial \boldsymbol\Phi_i} \right)
$$

$$
(\mathbf J^{\top} \mathbf W \mathbf r)_{i} = \sum_{j \in \mathcal I(i)} \sum_{k} \left( \frac{\partial \mathbf r_{ij}}{\partial \boldsymbol\Phi_i}^{\top} \mathbf W \mathbf r_{ij} + \frac{\partial \mathbf r_{ji}}{\partial \boldsymbol\Phi_i}^{\top} \mathbf W \mathbf r_{ji} \right)
$$

Signs, transposes and sums are derived here from this residual and update; the paper writes some of them differently. A common rotation of all cameras leaves every residual unchanged, so $\mathbf J^{\top} \mathbf W \mathbf J$ has a null space of dimension 3. Keeping $\lambda > 0$ or fixing one rotation removes it.

## Straightening

The joint solution fixes only relative rotations. Photographers rarely twist the camera about the viewing axis, so the horizontal image axes $\mathbf X_i$ of all cameras lie close to one plane. $\mathbf X_i$ is the first row of $\mathbf R_i$.

:::definition[Up vector]
The eigenvector of the smallest eigenvalue of the second-moment matrix of the horizontal axes. The mean is not subtracted.

$$
\mathbf u = \arg\min_{\|\mathbf u\| = 1} \mathbf u^{\top} \Big( \sum_{i=1}^{n} \mathbf X_i \mathbf X_i^{\top} \Big) \mathbf u
$$
:::

A global rotation $\mathbf G$ with $\mathbf G \mathbf u$ vertical is then applied as $\mathbf R_i \leftarrow \mathbf R_i \mathbf G^{\top}$. It does not change any $\mathbf H_{ij}$.

## Gain compensation

Let $N_{ij}$ denote the number of pixels of image $i$ that overlap image $j$, and $\bar I_{ij}$ the mean intensity of image $i$ over those pixels. One gain $g_i$ per image brings the means into agreement.

:::definition[Gain error]
The second term keeps the gains near 1; without it all gains zero would be optimal.

$$
e = \frac12 \sum_{i=1}^{n} \sum_{j=1}^{n} N_{ij} \left( \frac{(g_i \bar I_{ij} - g_j \bar I_{ji})^2}{\sigma_N^2} + \frac{(1 - g_i)^2}{\sigma_g^2} \right)
$$
:::

The constants are $\sigma_N = 10$ for intensities from 0 to 255 and $\sigma_g = 0.1$. Setting the derivative by $g_i$ to zero gives one linear equation per image. The self terms $N_{ii}$ are left out.

$$
g_i \sum_{j \ne i} \left( \frac{(N_{ij} + N_{ji})\, \bar I_{ij}^2}{\sigma_N^2} + \frac{N_{ij}}{\sigma_g^2} \right) - \sum_{j \ne i} \frac{(N_{ij} + N_{ji})\, \bar I_{ij} \bar I_{ji}}{\sigma_N^2}\, g_j = \sum_{j \ne i} \frac{N_{ij}}{\sigma_g^2}
$$

## Blending

The images are resampled to spherical coordinates and combined by [multi-band blending](/atlas/multiband-blending) with $K$ bands. This pipeline takes any number of images and uses no pyramid: every band has the full resolution of the composite.

Let $W^i$ denote the weight of image $i$, $w(x)\,w(y)$ in its own coordinates with $w$ linear from 1 at the centre to 0 at the edge, then resampled to the sphere. The mask $W^i_0$ is 1 where $W^i = \max_j W^j$ and 0 elsewhere. With $g_s$ a Gaussian of standard deviation $s$:

$$
I^i_k = I^i * g_{k\sigma}, \qquad W^i_k = W^i_0 * g_{k\sigma}, \qquad I^i_0 = I^i
$$

$$
B^i_k = I^i_{k-1} - I^i_k \quad (k < K), \qquad B^i_K = I^i_{K-1}
$$

$$
I^{\text{out}} = \sum_{k=1}^{K} \frac{\sum_i B^i_k\, W^i_k}{\sum_i W^i_k}
$$

Level $k$ is obtained from level $k-1$ by a Gaussian of standard deviation $\sqrt{2k-1}\,\sigma$. The paper gives the blend of each band; the last low-pass band and the sum over bands complete it.

## Procedure

:::algorithm[Brown–Lowe panorama stitching]
::input[Unordered images $I_1, \dots, I_n$; number of bands $K$; blur $\sigma$.]
::output[One composite per group of matching images, with $\mathbf R_i$ and $f_i$.]

1. Extract SIFT features from all images and find the 4 nearest neighbours of each.
2. For each image, fit a homography by RANSAC to the 6 images with the most matches.
3. Accept the pairs that pass the acceptance rule, and take the connected components.
4. In each component, add images one at a time and refine all cameras by robust bundle adjustment.
5. Straighten the component with the up vector.
6. Solve the gain equations and multiply each image by its gain.
7. Resample to spherical coordinates and blend in $K$ bands.
:::

# Implementation

The verification test in Rust, with the posterior computed from the log odds:

```rust
/// The paper's rule: n_i > 8.0 + 0.3 n_f, in integers so that the boundary is exact.
fn accept_printed(n_i: u32, n_f: u32) -> bool {
    10 * u64::from(n_i) > 80 + 3 * u64::from(n_f)
}

/// p(m = 1 | f), with p1 = 0.6, p0 = 0.1 and p(m = 1) = 1e-6, from the log odds.
fn posterior(n_i: u32, n_f: u32) -> f64 {
    assert!(n_i <= n_f);
    let (p1, p0, prior) = (0.6_f64, 0.1_f64, 1e-6_f64);
    // The binomial coefficient cancels in the ratio of the two likelihoods.
    let log_odds = f64::from(n_i) * (p1 / p0).ln()
        + f64::from(n_f - n_i) * ((1.0 - p1) / (1.0 - p0)).ln()
        + (prior / (1.0 - prior)).ln();
    1.0 / (1.0 + (-log_odds).exp())
}

/// The unrounded rule that the same constants give (derived).
fn accept_exact(n_i: u32, n_f: u32) -> bool {
    posterior(n_i, n_f) > 0.999
}
```

The gain equations in Rust, assembled and solved; pairs without overlap are skipped:

```rust
/// Gains of `n` images. `count[i * n + j]` is N_ij; `mean[i * n + j]` is the mean of
/// image i over its overlap with image j, read only where N_ij > 0 and N_ji > 0.
fn gains(n: usize, count: &[f64], mean: &[f64], sigma_n: f64, sigma_g: f64) -> Vec<f64> {
    assert!(count.len() == n * n && mean.len() == n * n && sigma_n > 0.0 && sigma_g > 0.0);
    let (mut a, mut b) = (vec![0.0; n * n], vec![0.0; n]);
    for i in 0..n {
        for j in (0..n).filter(|&j| j != i && count[i * n + j] > 0.0 && count[j * n + i] > 0.0) {
            let (m_ij, m_ji) = (mean[i * n + j], mean[j * n + i]);
            let data = (count[i * n + j] + count[j * n + i]) / (sigma_n * sigma_n);
            let prior = count[i * n + j] / (sigma_g * sigma_g);
            a[i * n + i] += data * m_ij * m_ij + prior;
            a[i * n + j] = -data * m_ij * m_ji;
            b[i] += prior;
        }
        if a[i * n + i] == 0.0 {
            (a[i * n + i], b[i]) = (1.0, 1.0); // no overlap: gain 1
        }
    }
    // Elimination without pivoting: the matrix is symmetric positive definite.
    for k in 0..n {
        for i in k + 1..n {
            let f = a[i * n + k] / a[k * n + k];
            for j in k..n {
                a[i * n + j] -= f * a[k * n + j];
            }
            b[i] -= f * b[k];
        }
    }
    for i in (0..n).rev() {
        let tail: f64 = (i + 1..n).map(|j| a[i * n + j] * b[j]).sum();
        b[i] = (b[i] - tail) / a[i * n + i];
    }
    b
}
```

# Remarks

- **Against direct registration.** [Shum and Szeliski](/atlas/shum-szeliski-panoramic-mosaics) also keep one rotation and one focal length per image, but register pixels and take the images in a given sequence. Brown and Lowe note that direct methods as a class require a close initialisation. Neither source measures one method against the other.
- **Model limits.** One rotation and one focal length per image, with no lens distortion. The authors name parallax errors from a moving optical centre, large object motion and vignetting as remaining sources of artefacts, without measurements. Spherical coordinates are singular at the poles.
- **Cost.** Direct block assembly avoids the product $\mathbf J^{\top}\mathbf J$, which costs $O(MN^2)$ for $M$ residual components and $N$ parameters. An iteration is then $O(N^3)$, the cost of the linear solve.
- **Choices left to the implementer.** RANSAC tolerance, a descriptor ratio test, a refit on the inliers, DLT normalisation, the first focal length and the schedule of $\lambda$. For the up vector, the sign can be taken opposite to the sum of the camera $y$ axes, with $y$ pointing down. In a vertical or narrow sweep all $\mathbf X_i$ are nearly parallel, the two smallest eigenvalues are close and $\mathbf u$ is poorly determined, so straightening is best skipped. Blurring needs normalisation at image borders, and uncovered pixels need a guard against $\sum_i W^i_k = 0$.
- **Gain residual.** The prior leaves part of an exposure difference in place. For two images with overlap means 100 and 150, the corrected means still differ by a factor of about 1.06. The paper defines one gain per image and does not say how colour channels are treated.
- **Reported run.** 57 images of $2272 \times 1704$ pixels were matched and registered in 60 s on a 1.6 GHz Pentium M, and rendering the $8908 \times 2552$ output took a further 15 minutes. The paper reports no accuracy measure and no quantitative comparison with other software.
- **Unmodelled distortion.** On 44 images of one scene with synthetic radial distortion $\kappa \in [-0.5, 0.5]$, image height normalised to 1, around 500 matches per image remained consistent after RANSAC. The rendering still shows misregistration.

# References

1. M. Brown, D. G. Lowe. *Automatic Panoramic Image Stitching using Invariant Features.* IJCV, 2007. DOI: [10.1007/s11263-006-0002-3](https://doi.org/10.1007/s11263-006-0002-3)
2. D. G. Lowe. *Distinctive Image Features from Scale-Invariant Keypoints.* IJCV, 2004. DOI: [10.1023/B:VISI.0000029664.99615.94](https://doi.org/10.1023/B:VISI.0000029664.99615.94)
3. M. A. Fischler, R. C. Bolles. *Random Sample Consensus: A Paradigm for Model Fitting with Applications to Image Analysis and Automated Cartography.* Communications of the ACM, 1981. DOI: [10.1145/358669.358692](https://doi.org/10.1145/358669.358692)
4. P. J. Burt, E. H. Adelson. *A Multiresolution Spline With Application to Image Mosaics.* ACM Transactions on Graphics, 1983. DOI: [10.1145/245.247](https://doi.org/10.1145/245.247)
5. B. Triggs, P. F. McLauchlan, R. I. Hartley, A. W. Fitzgibbon. *Bundle Adjustment: A Modern Synthesis.* Vision Algorithms: Theory and Practice, 2000. DOI: [10.1007/3-540-44480-7_21](https://doi.org/10.1007/3-540-44480-7_21)
