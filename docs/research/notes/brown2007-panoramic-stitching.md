---
paper_id: brown2007-panoramic-stitching
title: "Automatic Panoramic Image Stitching using Invariant Features"
authors: ["M. Brown", "D. G. Lowe"]
year: 2007
url: https://web.archive.org/web/20121105170322id_/http://www.cs.bath.ac.uk/brown/papers/ijcv2007.pdf
created: 2027-01-02
relevant_atlas_pages: [sift, fischler-bolles-ransac, ransac, homography, bundle-adjustment, feature-matching, dlt-normalisation, spatially-varying-image-stitching]
---

Cache edition note: the cached PDF (16 pages) is an author manuscript with no journal header, volume or page numbers. The registered publication is in the International Journal of Computer Vision (DOI 10.1007/s11263-006-0002-3). The two were not compared. Page, section, equation and figure numbers below are those of the cached file, pages 1-16. The paper has no appendix. Keys in square brackets such as [Low04] are the paper's own.

# Setting

Fully automatic panoramic stitching of $n$ unordered images (§1, Algorithm box p. 11). The camera is assumed to rotate about its optical centre (§2, p. 2). No initialisation, image order or user input is required (§1). The input may contain several panoramas and images that belong to none (Abstract; Fig. 2, p. 5).

Output: one composite image per connected component of matching images, together with a rotation and a focal length per image in that component (Algorithm box).

# Core idea

SIFT features are matched between all images with a k-d tree. For each image the few images with most matches are tested by fitting a homography with RANSAC, and a Bernoulli model on the inlier count accepts or rejects the pair. Connected components of accepted pairs are panoramas. In each component a bundle adjustment solves for one rotation and one focal length per image with a Huber cost. The result is straightened, one gain per image is solved in closed form, and the images are combined by multi-band blending.

# Claimed contributions

- C1: stitching formulated as multi-image matching with invariant local features, "insensitive to the ordering, orientation, scale and illumination of the input images" (Abstract).
- C2: recognition of multiple panoramas in unordered data sets, with rejection of noise images (Abstract; §1; §3).
- C3: gain compensation and automatic straightening, new relative to the authors' earlier work [BL03] (Abstract; §1).
- C4: "an efficient bundle adjustment implementation" and multi-band blending "for multiple overlapping images with any number of bands" (§1).
- C5: "Our work is novel in that we require no such initialisation to be provided" (§1).

# Pipeline (Algorithm box, p. 11; §§5-6)

1. Extract SIFT features from all $n$ images.
2. Find the $k$ nearest neighbours of each feature with a k-d tree.
3. For each image: take the $m$ images with most feature matches to it; fit a homography to each pair with RANSAC; verify with the probabilistic model.
4. Find connected components of image matches.
5. For each component: bundle adjustment of $\theta_1,\theta_2,\theta_3,f$ of all cameras; render with multi-band blending.

The box does not list straightening (§5) or gain compensation (§6). The body places both between registration and blending (§1: "the rendering pipeline including automatic straightening, gain compensation and multi-band blending").

# Features and matching (§2)

SIFT [Low04]: extrema of a difference-of-Gaussian scale space, a characteristic scale and orientation per feature, a descriptor of gradient orientation histograms, normalised to remove gain; gradients remove bias. Interest point locations are "typically only accurate in the 0-3 pixel range" [BSW05, SZ03] (§2).

Each feature is matched to its $k = 4$ nearest neighbours in feature space, because several images may overlap one ray. Approximate nearest neighbours come from a k-d tree [BL97], $O(n\log n)$; the tree splits at the mean in the dimension with highest variance (§2, p. 2). Feature extraction over the $n$ images is linear time. No distance-ratio or distance-threshold test on the matches is stated.

# Motion model and conventions (§2)

Each camera has 4 parameters: a rotation vector $\boldsymbol\theta_i=[\theta_1,\theta_2,\theta_3]$ and a focal length $f_i$. Pairwise homographies are

$$
\tilde{\mathbf u}_i=\mathbf H_{ij}\tilde{\mathbf u}_j,\qquad
\mathbf H_{ij}=\mathbf K_i\mathbf R_i\mathbf R_j^{T}\mathbf K_j^{-1}\qquad\text{(Eq. 1)}
$$

so $\mathbf H_{ij}$ maps image $j$ to image $i$. $\tilde{\mathbf u}_i=s_i[\mathbf u_i,1]$ is the homogeneous image position.

$$
\mathbf K_i=\begin{bmatrix}f_i&0&0\\0&f_i&0\\0&0&1\end{bmatrix}\quad\text{(Eq. 2)},\qquad
\mathbf R_i=e^{[\boldsymbol\theta_i]_\times},\;
[\boldsymbol\theta_i]_\times=\begin{bmatrix}0&-\theta_{i3}&\theta_{i2}\\\theta_{i3}&0&-\theta_{i1}\\-\theta_{i2}&\theta_{i1}&0\end{bmatrix}\quad\text{(Eq. 3)}
$$

Derived from Eqs. 1-2: image coordinates are relative to the principal point (no principal-point term in $\mathbf K$), pixels are square with no skew, and $\mathbf R_i$ takes a direction in the common frame into camera $i$. The paper does not state where the coordinate origin is. Lens distortion is not modelled (§9).

The use of SIFT, which is only partially affine invariant, is justified by linearising the homography: for small changes in position each patch undergoes an affine map $\tilde{\mathbf u}_i=\mathbf A_{ij}\tilde{\mathbf u}_j$ with last row $[0\,0\,1]$ (Eqs. 4-5).

# Image matching (§3)

Only a small number of overlapping images per image is needed for a good solution, so each image is tested against the $m = 6$ images with the greatest number of feature matches to it (§3, p. 2).

## RANSAC (§3.1)

Samples of $r = 4$ correspondences, homography $\mathbf H$ by the direct linear transformation [HZ04], $n = 500$ trials, keep the solution with most inliers, an inlier being a correspondence whose projection is consistent with $\mathbf H$ within $\epsilon$ pixels. The value of $\epsilon$ is not given. With inlier probability $p_i$:

$$
p(\mathbf H\text{ is correct}) = 1-(1-p_i^{\,r})^{n}\qquad\text{(Eq. 6)}
$$

For $p_i = 0.5$ the paper gives a failure probability after 500 trials of "approximately $1\times10^{-14}$". Derived: $0.9375^{500}\approx 9.6\times10^{-15}$.

The paper notes that maximising the sum of log likelihoods instead of the inlier count gives MLESAC, and adding priors gives MAPSAC [Tor02]. Neither is stated to be used.

## Probabilistic verification (§3.2)

For a candidate pair: $n_f$ is "the total number of features in the area of overlap", $n_i$ the number of inliers, $m\in\{0,1\}$ whether the image match is correct (this $m$ is not the candidate count of §3), $f^{(i)}\in\{0,1\}$ whether feature match $i$ is an inlier, assumed independent Bernoulli. RANSAC outliers are described as features inside the overlap that are not consistent.

$$
p(f^{(1:n_f)}\mid m=1)=B(n_i;n_f,p_1),\qquad p(f^{(1:n_f)}\mid m=0)=B(n_i;n_f,p_0)\qquad\text{(Eqs. 7-8)}
$$

$$
B(x;n,p)=\frac{n!}{x!(n-x)!}\,p^{x}(1-p)^{n-x}\qquad\text{(Eq. 9)}
$$

with $p_1 = 0.6$ (inlier probability given a correct image match) and $p_0 = 0.1$ (given a false one). By Bayes' rule

$$
p(m=1\mid f^{(1:n_f)})=\frac{1}{1+\dfrac{p(f^{(1:n_f)}\mid m=0)\,p(m=0)}{p(f^{(1:n_f)}\mid m=1)\,p(m=1)}}\qquad\text{(Eqs. 10-11)}
$$

A match is accepted if this exceeds $p_{min}$:

$$
\frac{B(n_i;n_f,p_1)\,p(m=1)}{B(n_i;n_f,p_0)\,p(m=0)}\;\underset{reject}{\overset{accept}{\gtrless}}\;\frac{1}{\frac{1}{p_{min}}-1}\qquad\text{(Eq. 12)}
$$

With $p(m=1)=10^{-6}$ and $p_{min}=0.999$ this gives the inequality for a correct image match

$$
n_i > \alpha+\beta\, n_f,\qquad \alpha = 8.0,\;\beta = 0.3\qquad\text{(Eq. 13)}
$$

Derived check, taking $p(m=0)=1-p(m=1)$ (the paper does not write $p(m=0)$): the exact threshold is $n_i > 7.96 + 0.312\,n_f$, so $\alpha$ and $\beta$ are rounded values. Rounding $\beta$ down makes the printed rule more permissive when the overlap holds many features: the smallest accepted $n_i$ is 24 under both rules at $n_f=50$, 159 against 164 at $n_f=500$ and 309 against 320 at $n_f=1000$, and the posterior at 159 of 500 is about 0.004, not 0.999. With the rounded rule at least 12 features in the overlap are needed, since $n_i\le n_f$.

The authors say the values of $p_0, p_1, p(m=0), p(m=1), p_{min}$ were chosen, and could in principle be learnt from data (§3.2).

## Panorama recognition

Panoramas are the connected components of the graph of accepted image matches; images that match no other image are components of size one and are rejected (§3.2, Fig. 2).

# Bundle adjustment (§4)

Solved for all cameras of a component jointly, because concatenating pairwise homographies accumulates error and ignores constraints such as the two ends of a panorama meeting.

**Order.** Images are added one by one, the best matching image (most consistent matches) at each step. The new image is initialised with the same rotation and focal length as the image it best matches, then the parameters are updated with Levenberg-Marquardt (§4, p. 3). The initial focal length of the first image is not stated.

**Residual.** For a correspondence $\mathbf u_i^k\leftrightarrow\mathbf u_j^l$ ($\mathbf u_i^k$ = $k$-th feature of image $i$):

$$
\mathbf r_{ij}^k=\mathbf u_i^k-\mathbf p_{ij}^k,\qquad \tilde{\mathbf p}_{ij}^k=\mathbf K_i\mathbf R_i\mathbf R_j^{T}\mathbf K_j^{-1}\tilde{\mathbf u}_j^l\qquad\text{(Eqs. 14-15)}
$$

$\mathbf p_{ij}^k$ is the projection from image $j$ into image $i$, in pixels of image $i$. Ray directions are not unknowns; footnote 1 says estimating them jointly would also be possible "and in fact statistically optimal".

**Objective.**

$$
e=\sum_{i=1}^{n}\sum_{j\in\mathcal I(i)}\sum_{k\in\mathcal F(i,j)} h(\mathbf r_{ij}^k)\qquad\text{(Eq. 16)}
$$

$\mathcal I(i)$ = images matching image $i$, $\mathcal F(i,j)$ = feature matches between $i$ and $j$. Each feature "is projected into all the images in which it matches"; derived: with symmetric $\mathcal I$ and $\mathcal F$, each correspondence contributes twice, once in each image.

$$
h(\mathbf x)=\begin{cases}|\mathbf x|^2, & |\mathbf x|<\sigma\\ 2\sigma|\mathbf x|-\sigma^2, & |\mathbf x|\ge\sigma\end{cases}\qquad\text{(Eq. 17, Huber [Hub81])}
$$

$\sigma=\infty$ during initialisation and $\sigma = 2$ pixels for the final solution. How the Huber weighting enters the linear system is not stated.

**Step (as printed).**

$$
\boldsymbol\Phi=(\mathbf J^{T}\mathbf J+\lambda\mathbf C_p^{-1})^{-1}\mathbf J^{T}\mathbf r,\qquad \mathbf J=\partial\mathbf r/\partial\boldsymbol\Phi\qquad\text{(Eq. 18)}
$$

($\boldsymbol\Phi$ = "all the parameters"; see suspected misprint 2.) $\mathbf C_p$ is diagonal, in the per-camera order $\theta_1,\theta_2,\theta_3,f$:

$$
\mathbf C_p=\mathrm{diag}(\sigma_\theta^2,\sigma_\theta^2,\sigma_\theta^2,\sigma_f^2,\sigma_\theta^2,\dots)\qquad\text{(Eq. 19)}
$$

with $\sigma_\theta=\pi/16$ and $\sigma_f=\bar f/10$, $\bar f$ the mean of the focal lengths estimated so far. It encodes prior belief about parameter changes; with a spherical matrix a change of 1 radian would be penalised like a change of 1 pixel in focal length. $\lambda$ is varied at each iteration so that Eq. 16 decreases; the schedule, initial value and stopping rule are not stated.

**Derivatives** are analytic, by the chain rule:

$$
\frac{\partial\mathbf p_{ij}^k}{\partial\tilde{\mathbf p}_{ij}^k}=\begin{bmatrix}1/z&0&-x/z^2\\0&1/z&-y/z^2\end{bmatrix}\qquad\text{(Eq. 21)}
$$

$$
\frac{\partial\mathbf R_i}{\partial\theta_{i1}}=e^{[\boldsymbol\theta_i]_\times}\begin{bmatrix}0&0&0\\0&0&-1\\0&1&0\end{bmatrix}\qquad\text{(Eq. 23)}
$$

Only the derivative for $\theta_{i1}$ is written out (Eqs. 20, 22, 23).

**Direct assembly (§4.1).** $\mathbf J$ is sparse because each image matches a small subset of the others. The paper accumulates the blocks directly:

$$
(\mathbf J^{T}\mathbf J)_{ij}=\sum_{k\in\mathcal F(i,j)}\frac{\partial\mathbf r_{ij}^k}{\partial\boldsymbol\Phi_i}^{T}\frac{\partial\mathbf r_{ij}^k}{\partial\boldsymbol\Phi_j}=\mathbf C_{\boldsymbol\Phi}^{-1}\qquad\text{(Eq. 24, as printed)}
$$

$$
(\mathbf J^{T}\mathbf r)_i=\sum_{i=1}^{n}\sum_{j\in\mathcal I(i)}\sum_{k\in\mathcal F(i,j)}\frac{\partial\mathbf r_{ij}^k}{\partial\boldsymbol\Phi_i}^{T}\mathbf r_{ij}^k\qquad\text{(Eq. 25, as printed)}
$$

$\mathbf J$ is $M\times N$, $M$ twice the number of measurements, $N$ = 4 times the number of images, with $M$ typically around 100 times $N$. Forming $\mathbf J^{T}\mathbf J$ by explicit multiplication costs $O(MN^2)$ and would be the most expensive step; with direct assembly each iteration is $O(N^3)$, the cost of the linear solve (§4.1).

# Automatic straightening (§5)

Registration gives relative rotations only; a 3D rotation to a world frame remains. Setting $\mathbf R=\mathbf I$ for one image typically gives a wavy panorama because the camera was not level. Heuristic: people rarely twist the camera relative to the horizon, so the camera $\mathbf X$ vectors (horizontal image axes) lie in a plane. The up-vector $\mathbf u$ is the null vector

$$
\Big(\sum_{i=1}^{n}\mathbf X_i\mathbf X_i^{T}\Big)\mathbf u=\mathbf 0\qquad\text{(Eq. 26)}
$$

and a global rotation makes $\mathbf u$ vertical in the rendering frame (Figs. 3-4). Derived: with measured data the sum has full rank in general, so $\mathbf u$ is the eigenvector of the smallest eigenvalue; if all $\mathbf X_i$ are parallel (a purely vertical sweep) the plane is undetermined, and for a narrow horizontal sweep it is poorly determined. By Eq. 1, $\mathbf X_i$ is the first row of $\mathbf R_i$. The matrix of Eq. 26 is the second-moment matrix without subtraction of the mean, although the text calls it a covariance matrix; with the mean subtracted two images no longer fix $\mathbf u$. The paper does not state how the sign of $\mathbf u$ is chosen.

# Gain compensation (§6)

One overall gain $g_i$ per image. The error over all overlapping pixels is

$$
e=\frac12\sum_{i=1}^{n}\sum_{j=1}^{n}\sum_{\substack{\mathbf u_i\in\mathcal R(i,j)\\\tilde{\mathbf u}_i=\mathbf H_{ij}\tilde{\mathbf u}_j}}\big(g_iI_i(\mathbf u_i)-g_jI_j(\mathbf u_j)\big)^2\qquad\text{(Eq. 27)}
$$

$\mathcal R(i,j)$ = overlap of images $i$ and $j$. In practice $I(\mathbf u_i)$ is replaced by the mean over the overlap

$$
\bar I_{ij}=\frac{\sum_{\mathbf u_i\in\mathcal R(i,j)}I_i(\mathbf u_i)}{\sum_{\mathbf u_i\in\mathcal R(i,j)}1}\qquad\text{(Eq. 28)}
$$

which simplifies computation and gives some robustness to small misregistration. Since $\mathbf g=0$ is an optimal solution, a prior keeps the gains near 1:

$$
e=\frac12\sum_{i=1}^{n}\sum_{j=1}^{n}N_{ij}\Big((g_i\bar I_{ij}-g_j\bar I_{ji})^2/\sigma_N^2+(1-g_i)^2/\sigma_g^2\Big)\qquad\text{(Eq. 29)}
$$

$N_{ij}=|\mathcal R(i,j)|$ = number of pixels in image $i$ that overlap in image $j$. $\sigma_N = 10.0$ (intensities in $\{0..255\}$), $\sigma_g = 0.1$. The objective is quadratic in $\mathbf g$ and solved in closed form.

Derived (checked against a numerical minimiser): both ordered pairs $(i,j)$ and $(j,i)$ are summed; the prior sits inside the double sum, so its weight for $g_i$ is $\sum_j N_{ij}/\sigma_g^2$. Assuming $N_{ij}=N_{ji}$, setting $\partial e/\partial g_i=0$ gives the $n\times n$ linear system

$$
g_i\Big(\tfrac{2}{\sigma_N^2}\sum_{j\ne i}N_{ij}\bar I_{ij}^2+\tfrac{1}{\sigma_g^2}\sum_{j}N_{ij}\Big)-\tfrac{2}{\sigma_N^2}\sum_{j\ne i}N_{ij}\bar I_{ij}\bar I_{ji}\,g_j=\tfrac{1}{\sigma_g^2}\sum_j N_{ij}
$$

$N_{ij}$ and $N_{ji}$ count pixels in different images and differ when the focal lengths differ. Then $2N_{ij}$ is replaced by $N_{ij}+N_{ji}$ in both sums with $\sigma_N$, and the prior keeps $N_{ij}$.

Treatment of colour channels is not stated.

# Multi-band blending (§7)

Motivation: after gain compensation, edges remain from vignetting, parallax, misregistration, radial distortion and other unmodelled effects.

**Surface.** Images are resampled into spherical coordinates, $I^i(\theta,\phi)$. Other 2D parameterisations are possible; a triangulated sphere with blending weights built in the image plane is suggested as a good choice (not the one used). The $\theta,\phi$ parameterisation is singular at the poles (§7, p. 11).

**Weights.** $W(x,y)=w(x)\,w(y)$, $w$ linear from 1 at the image centre to 0 at the edge, resampled to $W^i(\theta,\phi)$. Plain weighted averaging is

$$
I^{linear}(\theta,\phi)=\frac{\sum_{i=1}^{n}I^i(\theta,\phi)\,W^i(\theta,\phi)}{\sum_{i=1}^{n}W^i(\theta,\phi)}\qquad\text{(Eq. 30)}
$$

and can blur high-frequency detail under small registration errors (Fig. 7).

**Multi-band** (after Burt and Adelson [BA83]): low frequencies blended over a large range, high frequencies over a short range. Initial weights

$$
W^i_{max}(\theta,\phi)=\begin{cases}1 & \text{if } W^i(\theta,\phi)=\arg\max_j W^j(\theta,\phi)\\0&\text{otherwise}\end{cases}\qquad\text{(Eq. 31, as printed)}
$$

First band, with $g_\sigma$ a Gaussian of standard deviation $\sigma$:

$$
B^i_\sigma=I^i-I^i_\sigma,\qquad I^i_\sigma=I^i*g_\sigma,\qquad W^i_\sigma=W^i_{max}*g_\sigma\qquad\text{(Eqs. 32-34)}
$$

$B_\sigma$ holds wavelengths in $[0,\sigma]$. For $k\ge1$:

$$
B^i_{(k+1)\sigma}=I^i_{k\sigma}-I^i_{(k+1)\sigma},\quad I^i_{(k+1)\sigma}=I^i_{k\sigma}*g_{\sigma'},\quad W^i_{(k+1)\sigma}=W^i_{k\sigma}*g_{\sigma'}\qquad\text{(Eqs. 35-37)}
$$

with $\sigma'=\sqrt{(2k+1)}\,\sigma$, "set such that subsequent bands have the same range of wavelengths". Per band:

$$
I^{multi}_{k\sigma}=\frac{\sum_{i=1}^{n}B^i_{k\sigma}\,W^i_{k\sigma}}{\sum_{i=1}^{n}W^i_{k\sigma}}\qquad\text{(Eq. 38)}
$$

Derived: Gaussian variances add, so level $k$ equals the input blurred by a Gaussian of standard deviation $k\sigma$. The equations contain no subsampling, so all bands are at composite resolution. The paper does not write the equation that assembles the output; the expected one is the sum of the blended bands, the lowest being the remaining low-pass image (Fig. 6(d) is labelled "Band 3 (scale lower than 2σ)"). With that sum identical inputs are reproduced exactly; if Eq. 35 were used for the last band too, the mean intensity would be lost.

Figure 7 uses 5 bands and $\sigma = 5$ pixels. The caption of Fig. 6 says the blending widths are exaggerated there.

# Reported results (§8 and figures)

- Fig. 1: input images 517×374 pixels, 247 correct feature matches.
- Fig. 2 and §8: an input with 4 panoramas and 4 noise images gives 4 blended panoramas.
- Fig. 5 and §8: 57 images, camera in automatic mode (aperture and exposure vary, flash fires on some), output $360°\times100°$ in spherical coordinates; $4\times57=228$ parameters. Input 2272×1704 pixels; matching and registration 60 s; rendering the 8908×2552 (23 megapixel) output a further 15 minutes; a 2000×573 preview 57 s. Hardware: 1.6 GHz Pentium M. Timings per stage beyond these are not given.
- Fig. 7: matches on a moving person cause small misregistrations; linear blending blurs, multi-band does not.
- Fig. 8: images with rotation and zoom; the insets at the base and tip of the tower are at 4 times the scale of the others.
- Fig. 9: synthetic first-order radial distortion $\mathbf x'=(1+\kappa|\mathbf x|^2)\mathbf x$, image height normalised to unit length, $\kappa\in[-0.5,0.5]$, 20 values, 44 images of one scene, distortion not modelled. Measure: consistent matches after RANSAC. The caption says matches per feature dropped "by around a third in the worst case" and correct matches stayed around 500 per image. Read from the plot: total matches about 38 000 at $\kappa=0$, 20 000 at $-0.5$, 25 000 at $0.5$; matches per feature about 0.49, 0.34 and 0.26. Visible misregistration in the rendering (Fig. 9(b)-(c)).
- Fig. 10: a Times Square sequence with moving objects and large brightness changes is registered.

No quantitative alignment error (RMSE, PSNR, SSIM or mean reprojection error) is reported, and there is no quantitative comparison with other stitching software.

# Parameters (all as stated)

| Symbol | Value | Where |
|---|---|---|
| nearest neighbours per feature $k$ | 4 | §2 |
| candidate images per image $m$ | 6 | §3 |
| RANSAC sample size $r$ | 4 | §3.1 |
| RANSAC trials $n$ | 500 | §3.1 |
| RANSAC tolerance $\epsilon$ | not given | §3.1 |
| $p_1$, $p_0$ | 0.6, 0.1 | §3.2 |
| $p(m=1)$, $p_{min}$ | $10^{-6}$, 0.999 | §3.2 |
| $\alpha$, $\beta$ | 8.0, 0.3 | Eq. 13 |
| Huber $\sigma$ | $\infty$ at initialisation, 2 px final | §4 |
| $\sigma_\theta$, $\sigma_f$ | $\pi/16$, $\bar f/10$ | §4 |
| $\sigma_N$, $\sigma_g$ | 10.0 (grey levels of 0..255), 0.1 | §6 |
| blending bands, $\sigma$ | 5, 5 px (Fig. 7 example) | Fig. 7 |

# Assumptions

1. Hard: the camera rotates about its optical centre (§2). Translation causes parallax errors (§9).
2. Hard: a pinhole camera with one focal length per image, zero principal-point offset and no distortion (Eq. 2; §9).
3. Soft: the scene is static; multi-band blending tolerates some motion, large object motion gives visible artefacts (§9).
4. Soft: exposure differences are a single gain per image (§6); vignetting is left to blending (§7).
5. Soft (straightening only): the camera is rarely twisted relative to the horizon (§5).
6. Model assumption of verification: feature inlier events are independent (§3.2).

# Failure regime

- Small motions of the optical centre give parallax errors; gross motions cause parallax artefacts, small motions during shooting give motion blur (§9).
- Large motion of scene objects gives visible artefacts when several images are blended (§9, which refers to Fig. 10).
- Radial distortion leaves visible artefacts in the rendering although recognition still works in the tested range (§9, Fig. 9).
- Vignetting is a common source of artefacts, particularly in uniform regions such as sky (§9).
- The $(\theta,\phi)$ surface has singularities at the poles (§7).

# Numerical sensitivity

- Rotations and focal length differ in scale; the prior $\mathbf C_p$ sets step sizes and speeds convergence (§4).
- The Huber threshold is infinite at initialisation and 2 pixels at the end (§4).
- DLT is used on 4-point samples; coordinate normalisation is not mentioned.
- Without the prior, zero gains minimise the intensity error (§6).

# Applicability

- Use when: images are taken from one viewpoint with rotation and zoom, possibly unordered and mixed with unrelated images (§1, §3).
- Don't use when: the optical centre moves noticeably relative to scene depth, or large objects move (§9).
- Compared against: no quantitative comparison. The introduction names Canon PhotoStitch and REALVIZ Stitcher 4 as software needing a capture order or manual placement, and direct and traditional feature-based methods as categories (§1).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| sift | "extract and match SIFT [Low04] features between all of the images" (§2) | feeds_into (sift to brown-lowe-panorama-stitching) | high | Named component; recorded on the sift page once the new page exists. |
| fischler-bolles-ransac | "we use RANSAC to select a set of inliers that are compatible with a homography" (§3) | feeds_into | medium | Component. |
| burt1983-multiresolution-spline | "we use the multi-band blending algorithm of Burt and Adelson [BA83]" (§7) | feeds_into (from planned multiband-blending) | high | Extended to many images in spherical coordinates. |
| bundle-adjustment | "we use bundle adjustment [TMHF99] to solve for all of the camera parameters jointly" (§4) | none (prerequisite) | high | Registered source: triggs2000-bundle-adjustment. |
| homography | DLT homography [HZ04] (§3.1); rotational homography (Eq. 1) | none (prerequisite) | high | |
| shum1997-panoramic-mosaics | basic geometry "is well understood" [HZ04, SS97] (§1); [SS00] listed among direct methods, which "require a close initialisation" (§1) | none | medium | [SS97] is the SIGGRAPH 1997 paper of Szeliski and Shum and [SS00] the IJCV 2000 paper of Shum and Szeliski, not the registered technical report MSR-TR-97-23. The contrast is with direct methods as a category. |
| Brown and Lowe, ICCV 2003 [BL03] (not registered) | "This paper extends our earlier work" (§1) | none (no id) | high | Earlier version of the same system. |
| Davis [Dav98]; Uyttendaele et al. [UES01]; Agarwala et al. [ADA+04] (not registered) | finding optimal seam lines "would be" another approach to moving objects (§9) | none | high | Future work, not used. |

# Connections

- Builds on: lowe2004-sift, fischler1981-ransac, burt1983-multiresolution-spline, triggs2000-bundle-adjustment (all registered and cited).
- Enables: not stated. The authors name a C++ implementation, Autostitch, with a demo at http://www.autostitch.net (§9).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Eq. 4 evaluates $\partial\mathbf u_i/\partial\mathbf u_j$ at $\mathbf u_{i0}$, and the text repeats "about $\mathbf u_{i0}$". Notation, not an error: the homography is invertible, so $\mathbf u_{i0}$ fixes the point $\mathbf u_{j0}$ it comes from. As an argument of the derivative $\mathbf u_{j0}$ is clearer (with $\Delta\mathbf u_j=\mathbf u_j-\mathbf u_{j0}$).
2. Eq. 18 writes $\boldsymbol\Phi$ ("all the parameters") on the left and has no minus sign. With $\mathbf J=\partial\mathbf r/\partial\boldsymbol\Phi$ and $\mathbf r$ as in Eq. 14, the damped Gauss-Newton expression is the update, $\Delta\boldsymbol\Phi=-(\mathbf J^{T}\mathbf J+\lambda\mathbf C_p^{-1})^{-1}\mathbf J^{T}\mathbf r$ (derived; on synthetic data this sign lowers Eq. 16 and the printed sign raises it).
3. Eq. 22 has $\mathbf R_j$; by Eq. 15 it should be $\mathbf R_j^{T}$ (confirmed by finite differences).
4. Eq. 23: $\partial e^{[\boldsymbol\theta]_\times}/\partial\theta_1=e^{[\boldsymbol\theta]_\times}[\mathbf e_1]_\times$ is not exact for general $\boldsymbol\theta$, because rotations about different axes do not commute. It holds at $\boldsymbol\theta=0$, when $\boldsymbol\theta$ is parallel to the first axis, or for a local right-multiplied increment $\mathbf R_i e^{[\delta]_\times}$ (derived; confirmed by finite differences). Eq. 23 is therefore consistent with the update $\mathbf R_i\leftarrow\mathbf R_i e^{[\delta_i]_\times}$, not with adding the step to $\boldsymbol\theta_i$.
5. Eq. 24 sums only $\mathbf r_{ij}$. The residuals $\mathbf r_{ji}$ of Eq. 16 also depend on both $\boldsymbol\Phi_i$ and $\boldsymbol\Phi_j$, and the diagonal blocks need a sum over all $j\in\mathcal I(i)$ (derived; the corrected sums reproduce the explicit product $\mathbf J^{T}\mathbf J$, the printed one does not). The label $\mathbf C_{\boldsymbol\Phi}^{-1}$ belongs to the whole matrix, not to one block.
6. Eq. 25 sums over $i$ on the right while $i$ is the free index on the left; the outer sum should not be there, and the $\mathbf r_{ji}$ terms are again absent (derived).
7. Eq. 31 writes $\arg\max_j W^j$ where a value is compared; $\max_j W^j$ is meant.
8. Fig. 9 caption: "around a third" for the worst-case drop in matches per feature; the plot shows about 31 % at $\kappa=-0.5$ and about 47 % at $\kappa=0.5$ (read from plot).
9. The Algorithm box omits straightening and gain compensation, which the Abstract presents as the additions of this paper.
10. Eqs. 7-8 give the probability of the sequence $f^{(1:n_f)}$ as a binomial probability of its count; the binomial coefficient cancels in the ratio of Eq. 12, so the decision is unaffected (derived).
11. The caption of Fig. 6 calls its three images $B_{k\sigma}$, $k=1,2,3$, but band 3, "scale lower than 2σ", is the low-pass image $I_{2\sigma}$, not $B_{3\sigma}=I_{2\sigma}-I_{3\sigma}$ of Eq. 35. It is shown with the weight $W_{3\sigma}$.

# Not stated

- RANSAC tolerance $\epsilon$; DLT normalisation; whether $\mathbf H$ is refitted to all inliers.
- Any ratio or distance test on descriptor matches; SIFT settings.
- How the area of overlap and $n_f$ are computed, and from which image of the pair.
- Initial focal length of the first image; which pair starts the adjustment; how the gauge rotation is fixed during optimisation.
- Levenberg-Marquardt $\lambda$ schedule, iteration counts, stopping rule; handling of the Huber weights.
- Sign of the up-vector; the ray-to-$(\theta,\phi)$ formulas and the output resolution rule.
- Colour handling in gain compensation and blending; whether $\mathcal R(i,i)$ is counted in Eq. 29.
- Number of bands and $\sigma$ for the examples other than Fig. 7; the unit of $\sigma$ in composite coordinates beyond "pixels"; handling of the blur at image borders and of pixels no image covers.
- Memory use; time per stage; any residual or error value.

# Atlas update plan

No Brown-Lowe page exists. The paper defines a complete, widely referenced pipeline; it warrants an algorithm page (planned slug of wave 14). No relation is confirmed, so no `Relations:` line is recorded; candidates are in "Stated relations".

## NEW: brown-lowe-panorama-stitching
Type: algorithm
Category: image stitching
Primary source: this paper
- Goal: from unordered photographs taken from one viewpoint, find the panoramas, estimate $\boldsymbol\theta_i, f_i$, and render each.
- Algorithm: Eq. 1-3; matching with $k=4$, $m=6$; RANSAC (4 points, 500 trials); Eqs. 7-13; Eqs. 14-19 with the sign of the update written as in misprint 2 and marked as derived; Eq. 26; Eq. 29; Eqs. 31-38.
- Implementation: the verification test $n_i > 8.0+0.3\,n_f$; incremental bundle adjustment; the gain linear system (marked derived). State that $\epsilon$, the initial focal length and the LM schedule are implementer's choices.
- Remarks: rotation-only model and what breaks it; recognition of multiple panoramas; timing of §8 with hardware; no quantitative comparison in the paper; distortion experiment of Fig. 9.
- References: this paper; `lowe2004-sift`, `fischler1981-ransac`, `burt1983-multiresolution-spline`, `triggs2000-bundle-adjustment`.

## UPDATE: bundle-adjustment
Section: Where it appears
- A rotation-plus-focal-length bundle adjustment with no 3D points: $4n$ parameters, pairwise reprojection residuals, Huber cost, prior covariance in the damping term (§4).

## UPDATE: homography
Section: Where it appears
- The rotating-camera homography $\mathbf K_i\mathbf R_i\mathbf R_j^{T}\mathbf K_j^{-1}$ (Eq. 1) as the motion model of panoramic stitching.

## UPDATE: spatially-varying-image-stitching
Section: the global-warp baseline
- The rotation-only global model with its stated limits (§9), citing this paper, if the page adds it to its references.

# Provenance

- Problem, related systems, contributions: Abstract, §1, p. 1.
- SIFT, camera model, Eqs. 1-5, k-d tree, $k=4$: §2, pp. 1-2. Fig. 1: p. 4.
- $m=6$: §3, p. 2. RANSAC, Eq. 6: §3.1, pp. 2-3. Eqs. 7-13: §3.2, p. 3. Fig. 2: p. 5.
- Order of addition, Eqs. 14-19: §4, pp. 3 and 6. Eqs. 20-23: p. 6. Eqs. 24-25, complexity: §4.1, p. 6.
- Eq. 26: §5, p. 7; Figs. 3-4, p. 8. Eqs. 27-29: §6, p. 7; Fig. 5, p. 9.
- Eqs. 30-31: §7, p. 7. Eqs. 32-38, rendering surface: p. 11; Fig. 6, p. 10; Fig. 7, p. 12. Algorithm box: p. 11.
- Results and timing: §8, p. 11; Fig. 8, p. 12.
- Limits and future work: §9, p. 13; Figs. 9-10, p. 14.
