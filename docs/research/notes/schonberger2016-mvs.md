---
paper_id: schonberger2016-mvs
title: "Pixelwise View Selection for Unstructured Multi-View Stereo"
authors: ["J. L. Schönberger", "E. Zheng", "J.-M. Frahm", "M. Pollefeys"]
year: 2016
url: https://doi.org/10.1007/978-3-319-46487-9_31
created: 2027-01-01
relevant_atlas_pages: [colmap, homography, fast-normalized-cross-correlation]
---

Cache edition note: the cached PDF has 17 pages (running heads and page numbers 1-17, TeX file dated 2016-11-21). §4.6 and §5 refer to supplementary material, which is not in the cached file. The 3-page supplement on the first author's page (https://demuc.de/papers/schoenberger2016mvs_supp.pdf, PDF dated 2016-07-21) was read separately; what comes from it has the locator "supplement". Its equation numbers are one higher than those of the cached paper. Page numbers below are the printed ones.

# Setting

Dense multi-view stereo (MVS) from unstructured image collections, including crowd-sourced Internet photos with heterogeneous resolution and illumination and mis-registered views (§1). Inputs: a reference image $X^{\text{ref}}$, source images $\boldsymbol{X}^{\text{src}} = \{X^m \mid m = 1 \dots M\}$, calibrations $K$, $K^m$ and relative poses $R^m$, $t^m$ (§3, §4.1). In the experiments the sparse models come from structure-from-motion (SfM) (§5). Outputs: per-image depth and normal maps, and a fused point cloud with normals (§4.6, §4.7).

# Core idea

The method takes the optimisation framework of Zheng et al. 2014 (joint per-pixel view selection and PatchMatch depth estimation, solved by a variant of generalized expectation-maximisation, GEM) and changes what is estimated and how source views are weighted (§1, §3). Each pixel gets a depth and a surface normal; each source view gets a hidden occlusion indicator per pixel; source views are drawn by Monte Carlo from a distribution that combines the indicator posterior with three geometric priors. Photometric similarity is a bilaterally weighted NCC. A second stage adds a forward-backward reprojection term across views, and support counts from both kinds of evidence drive filtering and fusion.

# Claimed contributions

§1, p. 2, "to propose the following core contributions":

- C1: pixelwise normal estimation "embedded into an improved PatchMatch sampling scheme".
- C2: pixelwise view selection using triangulation-angle, incident-angle and image-resolution "geometric priors".
- C3: a "temporal" view selection smoothness term.
- C4: adaptive window support through bilateral photometric consistency, for occlusion boundaries.
- C5: a multi-view geometric consistency term for simultaneous depth/normal estimation and image-based fusion.
- C6: reliable depth/normal filtering and fusion.

Also claimed: outlier-free, accurate estimates that allow direct meshing; "state-of-the-art" results on the Middlebury and Strecha benchmarks (§1, §6); an open-source implementation (§1).

# Base method (Zheng et al. 2014, reviewed in §3)

Everything in this section is the earlier framework as this paper reviews it, not a contribution of this paper. The method processes each image row or column independently; $l$ indexes the pixel along it, $L$ pixels.

Photometric likelihood (Eq. 1):

$$
P(X_l^m \mid Z_l^m, \theta_l) = \begin{cases} \dfrac{1}{NA}\exp\!\left(-\dfrac{(1-\rho_l^m(\theta_l))^2}{2\sigma_\rho^2}\right) & \text{if } Z_l^m = 1 \\[2mm] \dfrac{1}{N}\,\mathcal{U} & \text{if } Z_l^m = 0 \end{cases}
$$

with $\theta_l$ the depth, $Z_l^m \in \{0,1\}$ the occlusion indicator (1 = source $m$ is non-occluded), $A = \int_{-1}^{1} \exp\{-(1-\rho)^2 / (2\sigma_\rho^2)\}\,d\rho$, $N$ a constant that cancels, and $\mathcal{U}$ uniform on $[-1, 1]$ with density 0.5. In Zheng et al. $\rho_l^m$ is NCC under a fronto-parallel homography.

Spatial transition (§3):

$$
P(Z_l^m \mid Z_{l-1}^m) = \begin{pmatrix} \gamma & 1-\gamma \\ 1-\gamma & \gamma \end{pmatrix}.
$$

Joint probability with a uniform prior $P(\theta)$ (Eq. 2):

$$
P(\boldsymbol{X}, \boldsymbol{Z}, \boldsymbol{\theta}) = \prod_{l=1}^{L} \prod_{m=1}^{M} \left[ P(Z_l^m \mid Z_{l-1}^m)\, P(X_l^m \mid Z_l^m, \theta_l) \right].
$$

Inference: GEM variant; the E step solves for $\boldsymbol{Z}$ with the forward-backward algorithm on the hidden Markov chain, the M step solves for $\boldsymbol{\theta}$ with PatchMatch-inspired sampling, with interleaved row- and column-wise propagation.

Depth choice. Full inference (Eq. 3) is $\theta_l^{\text{opt}} = \arg\min_{\theta_l^*} \sum_{m=1}^{M} P_l(m)\,(1-\rho_l^m(\theta_l^*))$ with

$$
P_l(m) = \frac{q(Z_l^m = 1)}{\sum_{m=1}^{M} q(Z_l^m = 1)},
$$

$q(\boldsymbol{Z})$ the approximation of the posterior. Because NCC is expensive for large $M$, a subset $S \subset \{1 \dots M\}$ is sampled from $P_l(m)$ (Eq. 4):

$$
\hat{\theta}_l^{\text{opt}} = \arg\min_{\theta_l^*} \frac{1}{|S|} \sum_{m \in S} (1 - \rho_l^m(\theta_l^*)).
$$

# Algorithm (this paper's additions, §4)

## Normals and homography (§4.1)

Unknowns per pixel: depth $\theta_l$ and unit normal $n_l \in \mathbb{R}^3$. Reference pixel $x_l \in \mathbb{P}^2$ maps to $x_l^m = H_l x_l$. As printed:

$$
H_l = K^m \left( R^m - d_l^{-1}\, t^m n_l^T \right) K^{-1},
$$

with $R^m \in SO(3)$, $t^m \in \mathbb{R}^3$ "the relative transformation from the reference to the source camera frame", $p_l = \theta_l K^{-1} x_l$, and $d_l = n_l^T p_l$, called the orthogonal distance to the plane. The sign does not agree with that definition of $d_l$ (see Suspected misprints).

A uniform prior $P(N)$ is assumed on the normals. The likelihood and $P_l(m)$ now depend on $n_l$, and the choice becomes (Eq. 5)

$$
(\hat{\theta}_l^{\text{opt}}, \hat{n}_l^{\text{opt}}) = \arg\min_{\theta_l^*,\, n_l^*} \frac{1}{|S|} \sum_{m \in S} (1 - \rho_l^m(\theta_l^*, n_l^*)).
$$

Random normals are sampled as in Galliani et al. 2015.

## Propagation and hypothesis set (§4.1)

The propagated depth $\theta_{l-1}^{\text{prp}}$ is the depth at which the ray of the current pixel $x_l$ meets the plane of the previous pixel $(\theta_{l-1}, n_{l-1})$. Instead of a separate bisection refinement of normals between sweeps, a small set of extra hypotheses is tested at every propagation step. The best of seven is kept (Eq. 6):

$$
\{ (\theta_l, n_l),\ (\theta_{l-1}^{\text{prp}}, n_{l-1}),\ (\theta_l^{\text{rnd}}, n_l),\ (\theta_l, n_l^{\text{rnd}}),\ (\theta_l^{\text{rnd}}, n_l^{\text{rnd}}),\ (\theta_l^{\text{prt}}, n_l),\ (\theta_l, n_l^{\text{prt}}) \},
$$

with $\theta_l^{\text{prt}} = (1 \pm \epsilon)\,\theta_l$, $n_l^{\text{prt}} = R_\epsilon n_l$, $R_\epsilon \in SO(3)$ a small rotation subject to $p_l^T n_l^{\text{prt}} < 0$ (normal facing the reference camera).

## Geometric view selection priors (§4.2)

**Triangulation.** $\alpha_l^m = \cos^{-1} \dfrac{(p_l - c^m)^T p_l}{\lVert p_l - c^m \rVert\, \lVert p_l \rVert} \in [0, \pi)$, with source centre $c^m = -(R^m)^T t^m$ in the reference frame.

$$
P(\alpha_l^m) = 1 - \frac{(\min(\bar{\alpha}, \alpha_l^m) - \bar{\alpha})^2}{\bar{\alpha}^2}.
$$

Low for angles below the threshold $\bar{\alpha}$, equal to 1 above it. Motivation: purely photometric sampling favours small-baseline views, which carry no depth information.

**Resolution.** $\beta_l^m = b_l / b_l^m \in \mathbb{R}^+$, with $b_l$, $b_l^m$ the areas covered by the reference patch and the source patch; the reference patch is always square.

$$
P(\beta_l^m) = \min\!\left(\beta_l^m, (\beta_l^m)^{-1}\right).
$$

The paper notes that adaptive resampling of the source patch could instead handle undersampling, at higher cost.

**Incident angle.** As printed, $\kappa_l^m = \cos^{-1} \dfrac{(p_l - c^m)^T n_l^m}{\lVert p_l - c^m \rVert\, \lVert n_l^m \rVert} \in [0, \pi)$, required to lie in $0 \le \kappa_l^m < \pi/2$ (sign: see Suspected misprints).

$$
P(\kappa_l^m) = \exp\!\left( -\frac{(\kappa_l^m)^2}{2\sigma_\kappa^2} \right).
$$

The prior is soft: it keeps some belief in views with $\kappa \ge \pi/2$, because depth and normal are still unreliable at the start.

**Combination** (Eq. 7):

$$
P_l(m) = \frac{q(Z_l^m=1)\, q(\alpha_l^m)\, q(\beta_l^m)\, q(\kappa_l^m)}{\sum_{m=1}^{M} q(Z_l^m=1)\, q(\alpha_l^m)\, q(\beta_l^m)\, q(\kappa_l^m)}.
$$

$q(\alpha)$, $q(\beta)$, $q(\kappa)$ are described as the variational approximations that minimise the KL divergence to the real posterior; they need no normalisation because they only modulate $P_l(m)$. Independence of the priors is assumed as a simplification.

## Temporal view selection smoothness (§4.3)

With alternating propagation directions, $Z_l^m$ oscillates and produces striping. In iteration $t = 1 \dots T$ a second transition ties the indicator to its value in the previous iteration:

$$
P(Z_{l,t}^m \mid Z_{l,t-1}^m) = \begin{pmatrix} \lambda_t & 1-\lambda_t \\ 1-\lambda_t & \lambda_t \end{pmatrix}, \qquad \lambda_t = \frac{t}{2T} + 0.5,
$$

and (Eq. 8)

$$
P(Z_{l,t}^m \mid Z_{l-1,t}^m, Z_{l,t-1}^m) = P(Z_{l,t}^m \mid Z_{l-1,t}^m)\, P(Z_{l,t}^m \mid Z_{l,t-1}^m).
$$

## Bilaterally weighted NCC (§4.4)

Eq. 9, between reference patch $w_l$ at $x_l$ and source patch $w_l^m$ at $x_l^m$:

$$
\rho_l^m = \frac{\mathrm{cov}_w(w_l, w_l^m)}{\sqrt{\mathrm{cov}_w(w_l, w_l)\, \mathrm{cov}_w(w_l^m, w_l^m)}}
$$

with weighted mean $E_w(x) = \sum_i w_i x_i / \sum_i w_i$ and per-pixel weight

$$
w_i = \exp\!\left( -\frac{\Delta g_i^2}{2\sigma_g^2} - \frac{\Delta x_i^2}{2\sigma_x^2} \right), \quad \Delta g_i = |g_i - g_l|, \quad \Delta x_i = \lVert x_i - x_l \rVert,
$$

$g$ grayscale value. The reason given: plain NCC blurs depth discontinuities. The idea is credited as inspired by Bleyer et al. 2011 and Yoon and Kweon 2005.

## Geometric consistency (§4.5)

Forward-backward reprojection error

$$
\psi_l^m = \lVert x_l - H_l^m H_l x_l \rVert,
$$

where $H_l^m$ is the backward projective transformation, composed from the source image's own estimates $(\theta_l^m, n_l^m)$ interpolated at the forward projection $x_l^m = H_l x_l$. Occlusion indicators of the source image are not used in the backward projection (computational constraint), so the cost is truncated:

$$
\xi_l^m = 1 - \rho_l^m + \eta \min(\psi_l^m, \psi_{\max}), \qquad \eta = 0.5,\ \psi_{\max} = 3\ \text{px},
$$

and (Eq. 10)

$$
(\hat{\theta}_l^{\text{opt}}, \hat{n}_l^{\text{opt}}) = \arg\min_{\theta_l^*,\, n_l^*} \frac{1}{|S|} \sum_{m \in S} \xi_l^m(\theta_l^*, n_l^*).
$$

In the model the term appears as $P(\theta_l, n_l \mid \theta_l^m, n_l^m)$.

## Integration and schedule (§4.6)

Joint likelihood:

$$
P(\boldsymbol{X}, \boldsymbol{Z}, \boldsymbol{\theta}, \boldsymbol{N}) = \prod_{l=1}^{L} \prod_{m=1}^{M} \left[ P(Z_{l,t}^m \mid Z_{l-1,t}^m, Z_{l,t-1}^m)\, P(X_l^m \mid Z_l^m, \theta_l, n_l)\, P(\theta_l, n_l \mid \theta_l^m, n_l^m) \right].
$$

Factorisation $q(Z, \theta, N) = q(Z)\,q(\theta, N)$ with $q(\theta_l, n_l) = \delta(\theta_l = \theta_l^*, n_l = n_l^*)$. E step (Eqs. 11-13):

$$
q(Z_{l,t}^m) = \tfrac{1}{A}\, \overrightarrow{m}(Z_{l,t}^m)\, \overleftarrow{m}(Z_{l,t}^m),
$$

$$
\overrightarrow{m}(Z_l^m) = P(X_l^m \mid Z_l^m, \theta_l, n_l) \sum_{Z_{l-1}^m} \overrightarrow{m}(Z_{l-1}^m)\, P(Z_{l,t}^m \mid Z_{l-1,t}^m, Z_{l,t-1}^m),
$$

$$
\overleftarrow{m}(Z_l^m) = \sum_{Z_{l+1}^m} \overleftarrow{m}(Z_{l+1}^m)\, P(X_{l+1}^m \mid Z_{l+1}^m, \theta_{l+1}, n_{l+1})\, P(Z_{l,t}^m \mid Z_{l+1,t}^m, Z_{l,t-1}^m),
$$

with an uninformative prior of 0.5 at both chain ends. M step: PatchMatch propagation and sampling (Eq. 6).

Two stages, because consistent inference over all images at once does not fit in memory:

1. Photometric: initial depth and normal maps for every image by Eq. 5. Typically converges after $I_1 = 3$ sweeps.
2. Geometric: coordinate descent with Eq. 10, all images except the current reference held constant. Typically another $I_2 = 2$ sweeps through the whole collection.

A sweep is four propagations, one in each direction; E and M steps are interleaved in both stages. In stage 2 the reference image changes after each sweep.

Order of operations (supplement, §1). Stage 1: for each image as reference, with all other images as sources, run $I_1$ sweeps with Eq. 5. Stage 2: repeat $I_2$ times over all images, one sweep with Eq. 10 per image. One sweep repeats four times:

1. Rotate the reference image by 90 degrees.
2. For $l = L$ to 1, compute the backward messages of all sources (Eq. 13).
3. For $l = 1$ to $L$: compute the forward messages (Eq. 12) and $q(Z_l^m)$ (Eq. 11) for all sources; propagate and sample (Eq. 6); estimate $(\theta_l^*, n_l^*)$ (Eq. 5 or 10); recompute the forward messages with the new estimate.

## Filtering (§4.7)

$$
\mathcal{S}_l^{\text{pho}} = \{ x_l^m \mid q(Z_l^m) > \bar{q}_Z \} \quad (14),
$$

$$
\mathcal{S}_l^{\text{geo}} = \{ x_l^m \mid q(\alpha_l^m) \ge \bar{q}_\alpha,\ q(\beta_l^m) \ge \bar{q}_\beta,\ q(\kappa_l^m) > \bar{q}_\kappa,\ \psi_l^m < \psi_{\max} \} \quad (15).
$$

The support $\mathcal{S}_l$ is the intersection of the two sets; observations with $|\mathcal{S}_l| < s$ are removed.

## Fusion (§4.7)

- Directed graph: nodes are pixels with sufficient support, edges go from a reference pixel to a source pixel.
- A cluster starts at the node with maximum $|\mathcal{S}|$, which is projected to 3D ($p_0$, $n_0$), and connected nodes are collected recursively, each node once.
- A node $i$ joins if all three hold: relative depth $|\tilde{\theta}_0 - \theta_i| / \tilde{\theta}_0 < \epsilon_\theta$ (with $\tilde{\theta}_0$ the depth of $p_0$ projected into that image; cf. Merrell et al. 2007); normals $1 - n_0^T n_i < \epsilon_n$; reprojection error $\psi_i$ of $p_0$ below $\bar{\psi}$.
- Several pixels of one image may fall in one cluster; $\bar{\psi}$ controls the resolution of the fused cloud.
- A cluster with at least three elements is fused: median location $\hat{p}_j$ (median to avoid artifacts at large depth discontinuities) and mean normal $n_j$.
- Fused nodes are removed and the procedure repeats until the graph is empty.
- Optional: colouring, and meshing, for example Poisson reconstruction, directly from points with normals.

## Constants (§4.5, §4.7, §5)

| Symbol | Meaning | Value |
|---|---|---|
| $\gamma$ | spatial transition probability | 0.999 (about one indicator change per 1000 pixels) |
| $\sigma_\rho$ | NCC likelihood width | 0.6 |
| $\bar{\alpha}$ | triangulation angle threshold | 1 degree |
| $\sigma_\kappa$ | incident angle width (printed "$\sigma_k$" in §5) | 45 degrees |
| $\eta$ | geometric term weight | 0.5 |
| $\psi_{\max}$ | maximum forward-backward error | 3 px |
| $I_1$, $I_2$ | sweeps in stage 1, stage 2 | 3, 2 |
| $s$ | minimum support | 3 |
| $\bar{q}_Z$ | filter threshold, occlusion posterior | 0.5 |
| $\bar{q}_\alpha$ | filter threshold, triangulation | 1 |
| $\bar{q}_\beta$ | filter threshold, resolution | 0.5 |
| $\bar{q}_\kappa$ | filter threshold, incident | $P(\kappa = 90^\circ)$ |
| cluster size | minimum for a fused point | 3 |

Derived from these: $\bar{q}_\alpha = 1$ requires $\alpha \ge \bar{\alpha}$; $\bar{q}_\beta = 0.5$ admits patch area ratios between 1/2 and 2; $\bar{q}_\kappa = e^{-2} \approx 0.135$.

# Reported results

Implementation: CUDA, Nvidia Titan X; parallel over rows/columns and over views (§5).

## Components (§5, South Building: 128 unstructured images of 7 MP, sparse model from SfM of Heinly et al. 2015)

- All other 127 images are source views; average run time 50 s per sweep (per reference view).
- Normal estimation needs the same number of sweeps as depth-only Zheng et al. and about 25% more run time, because of the additional hypotheses.
- The remaining component evidence on this scene is qualitative (Figs. 3-5): normals give more complete and accurate depth on oblique surfaces such as the ground; the temporal term reduces the oscillation of $Z$; the geometric term improves completeness and lets outliers be detected.

## Middlebury (Dino and Temple, 640 x 480; Full, Ring, Sparse)

All views used as sources; about 40 s per view for the Full models (about 300 images). Basic Poisson meshing. Rank at the time, standard settings: 1st for Dino Full (tied) and Dino Sparse; 4th for Temple Full, 8th for Temple Ring. No numeric scores are printed (they are on the benchmark web site). The authors state that the method "performs best for higher resolutions, as normal estimation needs large patch sizes".

## Strecha (Table 1, p. 14)

Fraction of pixels with error below 2 cm and 10 cm, protocol of Hu and Mordohai 2012. The paper evaluates its raw depth maps, for comparability with Zheng et al.; the results of Hu and Mordohai, Jancosek and Pajdla, and Tylecek and Sara are evaluated on projections of a fused 3D surface.

| Method | Fountain 2 cm | Fountain 10 cm | Herzjesu 2 cm | Herzjesu 10 cm |
|---|---|---|---|---|
| Zheng et al. [59] | 0.769 | 0.929 | 0.650 | 0.844 |
| Hu and Mordohai [24] | 0.754 | 0.930 | 0.649 | 0.848 |
| Furukawa and Ponce [13] | 0.731 | 0.838 | 0.646 | 0.836 |
| Zaharescu et al. [57] | 0.712 | 0.832 | 0.220 | 0.501 |
| Tylecek and Sara [51] | 0.732 | 0.822 | 0.658 | 0.852 |
| Jancosek and Pajdla [26] | 0.824 | 0.973 | **0.739** | 0.923 |
| Galliani et al. [15] | 0.693 | 0.838 | 0.283 | 0.455 |
| without normals (\N) | 0.799 | 0.937 | 0.673 | 0.901 |
| without geometric priors (\P) | 0.824 | 0.972 | 0.686 | 0.928 |
| without temporal smoothness (\S) | 0.825 | 0.973 | 0.688 | 0.927 |
| without bilateral NCC (\B) | 0.826 | 0.973 | 0.690 | 0.929 |
| without priors, smoothness, bilateral (\PSB) | 0.817 | 0.965 | 0.688 | 0.921 |
| without geometric consistency (\G) | 0.804 | 0.949 | 0.679 | 0.907 |
| all components | **0.827** | **0.975** | 0.691 | **0.931** |

The authors state that they outperform the other methods in 3 of 4 categories. Reading of this note: on these two scenes the largest single-component losses come from removing normals or geometric consistency; removing priors, smoothness or bilateral weighting alone changes the values by at most 0.005. This says nothing about unstructured Internet data, where the authors expect the priors to matter most (§4.2).

## Internet photos (§5)

Dense models for the 100M-photo data of Heinly et al. on one machine with 4 Titan X: 41K images at 70 s per view with 2 threads per GPU, 4.2 days, in addition to 6 days of sparse modelling. When GPU memory is exhausted, the most connected source images by number of shared sparse points are selected; the limit is usually reached at about 200 images. Image sizes 0.01 MP to 9 MP. Filtering and fusion take negligible time. Derived: $41000 \times 70 / 8$ s $\approx 4.15$ days, so the 70 s is per view per thread.

# Assumptions

1. Calibrated pinhole cameras with known relative poses (hard; the homography of §4.1). Lens distortion is not discussed.
2. The surface is locally planar over the support window (§4.1); bilateral weights reduce the effect at discontinuities (soft).
3. Uniform priors on depth and normals (§3, §4.1).
4. The geometric priors are statistically independent (a stated simplification, §4.2).
5. Views are photometrically comparable under NCC; occluded patches have uniformly distributed similarity (Eq. 1).
6. A correct surface point is consistent in at least $s = 3$ views; points seen in fewer are removed (soft, affects completeness).

# Failure regime

- Textureless surfaces: photometric ambiguity there is not resolved by more views (§4.5). Textureless sky is a named source of outliers left to filtering (§4.7).
- Fronto-parallel homographies (the base method) give artifacts on oblique structures (§4.1).
- Plain NCC blurs depth discontinuities (§4.4).
- Zero-baseline pairs look similar but carry no depth information (§4.2).
- Low-resolution input: normal estimation needs large patches (§5, Middlebury).
- GPU memory limits the number of source images per reference (about 200 in the Internet experiment).
- Herzjesu 2 cm: below Jancosek and Pajdla (0.691 against 0.739).

# Numerical sensitivity

- The cost of Eq. 10 mixes a unitless term in $[0, 2]$ with pixels: $\eta \min(\psi, \psi_{\max})$ is at most 1.5 (derived), so $\psi_{\max}$ and $\eta$ depend on image resolution. The paper does not discuss rescaling them.
- NCC of a constant patch has zero variance; handling is not discussed.
- Numeric precision is not stated.

# Suspected misprints and inconsistencies

1. **Homography sign (§4.1).** The convention is $x^m = R^m x + t^m$, as $c^m = -(R^m)^T t^m$ in §4.2 confirms. With it and $d_l = n_l^T p_l$, the plane-induced homography is $K^m (R^m + d_l^{-1} t^m n_l^T) K^{-1}$. Derived and checked numerically in this note (300 random camera pairs and planes): the printed minus sign with $d_l = n_l^T p_l$ gives a median reprojection error above 100 px, the plus sign gives rounding error. The printed form is also wrong, by several pixels in the median, if $t^m$ is read as the source centre $c^m$. The printed formula is correct if $d_l = -n_l^T p_l$, the positive distance for a normal with $p_l^T n_l < 0$. Reversing $n_l$ alone does not help, since $n_l / d_l$ does not change.
2. **Weighted covariance (§4.4).** Printed $\mathrm{cov}_w(x,y) = E_w(x - E_w(x))\, E_w(y - E_w(y))$; each factor is zero. Intended: $E_w\big[(x - E_w(x))(y - E_w(y))\big]$.
3. **Incident angle (§4.2).** For a normal facing the cameras ($p_l^T n_l < 0$, §4.1), a front-facing source has $(p_l - c^m)^T n_l < 0$, so the printed $\kappa$ is above $\pi/2$, against the required $0 \le \kappa < \pi/2$. The vector should be $c^m - p_l$.
4. **Normal superscript (§4.2).** $n_l^m$ in the incident prior appears to mean the reference normal $n_l$; in §4.5 $n_l^m$ is the source image's own estimate.
5. **Backward message prior (§4.6).** Printed $\overrightarrow{m}(Z_0^m) = \overrightarrow{m}(Z_{L+1}^m) = 0.5$; the second should be the backward message $\overleftarrow{m}(Z_{L+1}^m)$.
6. **Temporal factor in the backward message (Eq. 13).** The printed transition is $P(Z_{l,t}^m \mid Z_{l+1,t}^m, Z_{l,t-1}^m)$, which holds the temporal factor of pixel $l$. Eq. 12 holds the same factor, so the product in Eq. 11 counts it twice. The exact marginal of the joint likelihood needs the factor of pixel $l+1$: $P(Z_{l+1,t}^m \mid Z_{l,t}^m, Z_{l+1,t-1}^m)$. Derived; checked against enumeration of all states of a 10-pixel chain with $\gamma = 0.9$: the printed form differs from the exact marginals by up to 0.2 for $\lambda = 0.7$ and 0.4 for $\lambda = 0.9$, the corrected form agrees to rounding. Without the temporal term both forms are equal.
7. **Temporal weight (§4.3).** The text says iterations $t = 1$ and $t = T-1$ have maximal and minimal influence on $Z_{l,T}$. With $\lambda_t$ increasing from near 0.5, the formula gives the reverse order: in the temporal chain alone, the influence of $Z_{l,t}$ on $Z_{l,T}$ is $\prod_{s=t+1}^{T} s/T$, for $T = 5$ it rises from 0.19 at $t = 1$ to 1 at $t = T-1$ (derived). Also $\lambda_T = 1$, which makes the temporal transition the identity in the last iteration (derived).
8. **Eq. 8** is a product of two conditionals and does not sum to 1 over $Z_{l,t}^m$ in general; normalisation is not mentioned (derived).
9. **Table 1 caption** says "with reported values from [24]". Reference [24] is from 2012 and cannot have reported the values of [59] (2014) or [15] (2015).
10. Minor: $A$ is the integral in Eq. 1 and a normaliser in Eq. 11; "$\sigma_k$" in §5 for $\sigma_\kappa$; the choice among the hypotheses of Eq. 6 is said to follow Eq. 4, which has no normal (Eq. 5 is meant); §5 cites the two-view taxonomy [38] for the Middlebury multi-view benchmark, which §1 cites as [41].

# Not stated

- Patch (window) size and sampling step; $\sigma_g$, $\sigma_x$ of the bilateral weight.
- Number of Monte Carlo samples $|S|$.
- Perturbation size $\epsilon$ and the angle of $R_\epsilon$; depth range for random samples; initialisation of depth and normals.
- Value of $T$ and its relation to the sweep counts $I_1$, $I_2$.
- Functional form of $P(\theta_l, n_l \mid \theta_l^m, n_l^m)$ and of $q(\alpha)$, $q(\beta)$, $q(\kappa)$.
- How the patch areas $b$ are computed; interpolation of source depth and normals.
- Fusion thresholds $\epsilon_\theta$, $\epsilon_n$, $\bar{\psi}$.
- GPU memory use.

The supplement gives the order of operations (see Integration and schedule) and states none of the items above.

# Applicability

- Use when: many calibrated views of a static scene, with varying resolution, baseline and occlusion, such as Internet photo collections; depth, normals and a fused cloud are wanted.
- Don't use when: surfaces are textureless, or a pixel is seen in fewer than three consistent views.
- The paper says about COLMAP only this: "The entire algorithm is released to the public as an open-source implementation as part of [39] at https://github.com/colmap/colmap." (§1, p. 2), where [39] is Schönberger and Frahm, *Structure-from-Motion Revisited*. This paper does not use "COLMAP" as a method name in Table 1 and gives no code-level defaults.
- Compared against: Zheng et al. 2014, Hu and Mordohai 2012, Furukawa and Ponce, Zaharescu et al., Tylecek and Sara, Jancosek and Pajdla, Galliani et al. 2015 (Table 1); on Internet photos, §5 refers to the supplement for Furukawa et al. 2010, Furukawa and Ponce, and Goesele et al. 2007, but the supplement read here compares with Goesele et al. only, as images without numbers.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Zheng et al. 2014 (not registered) | "This work leverages the optimization framework" "by Zheng et al." (§1); "Their method is most closely related" (§2, across a line break) | extended_by (from Zheng to this) | high | No id and no page, so no edge now. |
| colmap (schonberger2016-colmap) | "implementation as part of [39]" (§1) | none (data-flow) | high | SfM supplies poses and sparse points; the dense method is not presented as built on the ideas of that paper. Shared code base only. |
| Bleyer et al. 2011 (not registered) | "use PatchMatch to estimate per-pixel normals" (§2); bilateral NCC "Inspired by [5,54]" (§4.4) | none (no page) | high | Component lineage for normals and weighted support. |
| Galliani et al. 2015 (not registered) | "we follow the approach by Galliani et al." (§4.1) | none (no page) | high | Random normal sampling. |
| Zhang et al. 2008 (not registered) | "Similar to Zhang et al. [58]" (§4.5) | none (no page) | high | Geometric consistency inside inference. |
| Furukawa et al. 2010; Gallup et al.; Goesele et al. 2007 (not registered) | "heuristic pre-selection of views" (§2) | none (no page) | high | Positioning claim about view selection. |
| scharstein2002-taxonomy | cited as two-view stereo (§2) and for benchmarking (§2, §5) | none (Rule B) | high | Two-view stereo survey. |

# Connections

- Builds on: Zheng, Dunn, Jojic and Frahm, *PatchMatch based joint view selection and depthmap estimation*, CVPR 2014; Bleyer et al. 2011; Galliani et al. 2015 (none registered); schonberger2016-colmap (code base, sparse models).
- Enables: not stated. yao2018-mvsnet later compares against it under the name COLMAP (that paper's claim, not this one's).
- Refutes / supersedes: none stated.

# Atlas update plan

No relation is confirmed, so no `Relations:` line is recorded.

## NEW: pixelwise-view-selection-mvs
Type: algorithm
Category: geometry
Primary source: this paper
- Goal: depth and normal maps plus a fused cloud from calibrated, unstructured views.
- Algorithm: first state the base framework as Zheng et al.'s (Eqs. 1-4), then the additions: normals and seven-hypothesis propagation (Eqs. 5-6), three priors (Eq. 7), temporal smoothness (Eq. 8), bilateral NCC (Eq. 9), geometric consistency (Eq. 10), two-stage schedule, filtering (Eqs. 14-15), fusion.
- Implementation: write the homography with the sign that matches $d = -n^T p$ and the covariance as one expectation of a product; say that both differ from the printed text. Window size, $\sigma_g$, $\sigma_x$, $|S|$ need a code source and must be attributed to it.
- Remarks: constants table; Titan X timings; Strecha values with the raw-depth-map caveat; the dense stage is released in COLMAP (§1); textureless failure.
- References: this paper; the sparse paper only for the code base.

## UPDATE: colmap
Section: Remarks
- One sentence: the dense multi-view stereo stage is a separate paper (this one), whose implementation the authors released as part of COLMAP (§1). Add to `sources.references` only if used.

## UPDATE: homography
Section: none required
- No edit proposed. The page may later use $K^m (R - t n^T / \delta) K^{-1}$ with $\delta = -n^T p > 0$ as the plane-induced form, from a source that defines it consistently.

# Provenance

- Claims, code release: Abstract, §1, pp. 1-2. Related work: §2, pp. 2-3.
- Base method, Eqs. 1-4, $\gamma$ matrix, uniform densities: §3, pp. 3-4.
- Homography, Eqs. 5-6, perturbations: §4.1, pp. 5-6. Priors, Eq. 7: §4.2, pp. 6-8, Fig. 2.
- Eq. 8, $\lambda_t$: §4.3, p. 8. Eq. 9 and weights: §4.4, pp. 8-9. Eq. 10, $\eta$, $\psi_{\max}$: §4.5, p. 9.
- Joint likelihood, Eqs. 11-13, stages, $I_1$, $I_2$: §4.6, pp. 9-10. Order of operations: supplement, §1, p. 1.
- Eqs. 14-15, thresholds, fusion: §4.7, pp. 11-12.
- Hardware, $\gamma$, $\sigma_\rho$, $\bar{\alpha}$, $\sigma_\kappa$, experiments: §5, pp. 12-14; Table 1, p. 14; Conclusion: §6, p. 14.
