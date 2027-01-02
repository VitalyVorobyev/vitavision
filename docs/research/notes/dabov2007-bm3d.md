---
paper_id: dabov2007-bm3d
title: "Image Denoising by Sparse 3-D Transform-Domain Collaborative Filtering"
authors: ["K. Dabov", "A. Foi", "V. Katkovnik", "K. Egiazarian"]
year: 2007
url: https://webpages.tuni.fi/foi/GCF-BM3D/BM3D_TIP_2007.pdf
created: 2027-01-02
relevant_atlas_pages: []
---

Cache edition note: the cached PDF (16 pages) is the authors' accepted version, headed "Accepted. To appear in IEEE Transactions on Image Processing, vol. 16, no. 8, August 2007", pages numbered 1-16. The journal pagination was not compared. Page numbers below are those of the cached file. The paper has no appendix. Bracketed numbers such as [10] are the paper's own reference numbers.

# Setting

Denoising of a grayscale (and, in §V, RGB) image observed as

$$
z(x) = y(x) + \eta(x), \qquad x \in X \subset \mathbb Z^2,
$$

with $y$ the true image and $\eta(\cdot) \sim \mathcal N(0, \sigma^2)$ i.i.d. (§III, p. 4). $\sigma$ enters the algorithm directly; how to estimate it is not discussed. PSNR uses the peak 255 (§VI-A), and the matching thresholds of Table I are on that scale (derived).

Outputs: a basic estimate $\hat y^{basic}$ after step 1 and a final estimate $\hat y^{final}$ after step 2.

# Core idea

Blocks of the image that resemble a reference block are stacked into a 3-D array (a "group"). A 3-D linear transform of the group is sparse because of correlation inside each block and between blocks, so shrinking its coefficients removes noise; the inverse transform returns a separate estimate for every block of the group ("collaborative filtering", §II). The overlapping block estimates are averaged with weights ("aggregation"). The procedure runs twice: hard thresholding gives a basic estimate, which then serves both to redo the block matching and as the pilot spectrum of an empirical Wiener filter applied to the noisy data (§III, Fig. 3).

# Claimed contributions

No enumerated list. The abstract and §I (pp. 1-2) state:

- C1: "a novel image denoising strategy based on an enhanced sparse representation in transform domain", obtained by "grouping similar 2D image fragments" into 3-D groups.
- C2: "Collaborative filtering": 3-D transformation of a group, shrinkage of the spectrum, inverse transformation.
- C3: "A significant improvement is obtained by a specially developed collaborative Wiener filtering."
- C4: an algorithm "and its efficient implementation ... presented in full detail", which "generalizes and improves our preliminary algorithm introduced in [12]".
- C5: an extension to colour-image denoising, based on [13].
- C6: "state-of-the-art denoising performance in terms of both peak signal-to-noise ratio and subjective visual quality" (the authors' claim, on the comparisons of §VI).

# Concepts (§II, pp. 2-4)

- **Grouping** (§II): collecting similar $d$-dimensional fragments of a signal into a $(d{+}1)$-dimensional array.
- **Grouping by matching** (§II-B): fragments whose distance to a reference fragment is below a threshold are grouped; groups need not be disjoint, unlike partitioning methods such as vector quantisation or K-means, and any fragment can be a reference.
- **Why not averaging** (§II-C): element-wise averaging over a group is a suitable estimator only if the noise-free blocks are identical; otherwise it is biased, so a strategy that gives a different estimate for each block is needed.
- **Sparsity argument** (§II-D): with a 2-D transform on each of $n$ similar blocks, about $n\alpha$ significant coefficients are needed; an additional 1-D transform across blocks with a DC basis element leaves about $\alpha$ (the paper calls this "just a qualitative statement").

# Algorithm

## Notation (§III, pp. 4-5)

$Z_x$ is the $N_1 \times N_1$ block of $z$ whose **top-left corner** is at $x$. $\mathbf Z_S$ is the 3-D array of the blocks located at $x \in S \subseteq X$. Superscripts "ht" and "wie" denote the parameters of step 1 and step 2.

## Step 1: grouping (§III-A.1, p. 5)

The ideal distance uses the true image:

$$
d^{ideal}(Z_{x_R}, Z_x) = \frac{\|Y_{x_R} - Y_x\|_2^2}{(N_1^{ht})^2} \tag{1}
$$

From noisy data,

$$
d^{noisy}(Z_{x_R}, Z_x) = \frac{\|Z_{x_R} - Z_x\|_2^2}{(N_1^{ht})^2}. \tag{2}
$$

For **non-overlapping** blocks this is a non-central chi-squared variable with

$$
E\{d^{noisy}\} = d^{ideal} + 2\sigma^2, \qquad
\mathrm{var}\{d^{noisy}\} = \frac{8\sigma^4}{(N_1^{ht})^2} + \frac{8\sigma^2 d^{ideal}}{(N_1^{ht})^2}. \tag{3}
$$

For large $\sigma$ or small $N_1^{ht}$ the densities of different distances overlap heavily and grouping errs. The distance actually used applies a coarse prefilter: a normalised 2-D transform $\mathcal T_{2D}^{ht}$ of both blocks followed by hard thresholding $\Upsilon'$ with threshold $\lambda_{2D}\sigma$:

$$
d(Z_{x_R}, Z_x) = \frac{\big\|\Upsilon'(\mathcal T_{2D}^{ht}(Z_{x_R})) - \Upsilon'(\mathcal T_{2D}^{ht}(Z_x))\big\|_2^2}{(N_1^{ht})^2}. \tag{4}
$$

The transform is not inverted; the distance is computed on the coefficients. For an orthonormal $\mathcal T_{2D}^{ht}$ it equals the $\ell^2$ distance of the denoised blocks in space (footnote 3, p. 5). The matched set is

$$
S^{ht}_{x_R} = \{x \in X : d(Z_{x_R}, Z_x) \le \tau^{ht}_{match}\}. \tag{5}
$$

$\tau^{ht}_{match}$ is fixed, chosen "from deterministic speculations about the acceptable value of the ideal difference, mainly ignoring the noisy components of the signal". The reference block is always in its own set ($d = 0$), so $|S^{ht}_{x_R}| \ge 1$.

## Step 1: collaborative hard thresholding (§III-A.1, p. 6)

The matched blocks form $\mathbf Z_{S^{ht}_{x_R}}$ of size $N_1^{ht} \times N_1^{ht} \times |S^{ht}_{x_R}|$ (the blocks may overlap). With a normalised 3-D transform $\mathcal T_{3D}^{ht}$ and hard-threshold operator $\Upsilon$ with threshold $\lambda_{3D}\sigma$,

$$
\hat{\mathbf Y}^{ht}_{S^{ht}_{x_R}} = (\mathcal T_{3D}^{ht})^{-1}\Big(\Upsilon\big(\mathcal T_{3D}^{ht}(\mathbf Z_{S^{ht}_{x_R}})\big)\Big). \tag{6}
$$

The result holds one block estimate $\hat Y_x^{ht,x_R}$ for each $x \in S^{ht}_{x_R}$ (superscript: the reference block that produced it).

## Step 2: grouping and Wiener filtering (§III-A.2, p. 6)

Matching is redone on the basic estimate, with the plain normalised squared $\ell^2$ distance (no prefilter), a close approximation of (1):

$$
S^{wie}_{x_R} = \Big\{x \in X : \frac{\|\hat Y^{basic}_{x_R} - \hat Y^{basic}_x\|_2^2}{(N_1^{wie})^2} < \tau^{wie}_{match}\Big\}. \tag{7}
$$

The same locations give two groups: $\hat{\mathbf Y}^{basic}_{S^{wie}_{x_R}}$ from the basic estimate and $\mathbf Z_{S^{wie}_{x_R}}$ from the noisy image. Element-wise Wiener coefficients:

$$
\mathbf W_{S^{wie}_{x_R}} = \frac{\big|\mathcal T_{3D}^{wie}(\hat{\mathbf Y}^{basic}_{S^{wie}_{x_R}})\big|^2}{\big|\mathcal T_{3D}^{wie}(\hat{\mathbf Y}^{basic}_{S^{wie}_{x_R}})\big|^2 + \sigma^2}. \tag{8}
$$

They multiply the spectrum of the **noisy** group:

$$
\hat{\mathbf Y}^{wie}_{S^{wie}_{x_R}} = (\mathcal T_{3D}^{wie})^{-1}\big(\mathbf W_{S^{wie}_{x_R}}\, \mathcal T_{3D}^{wie}(\mathbf Z_{S^{wie}_{x_R}})\big). \tag{9}
$$

## Aggregation weights (§III-B.1, pp. 6-7)

Weights are chosen inversely proportional to the total sample variance of a block-wise estimate (as in [6] and [9]). With independent noise in a group that variance is $\sigma^2 N^{x_R}_{har}$ after hard thresholding, $N^{x_R}_{har}$ being the number of retained (non-zero) coefficients, and $\sigma^2 \|\mathbf W_{S^{wie}_{x_R}}\|_2^2$ after Wiener filtering:

$$
w^{ht}_{x_R} = \begin{cases} \dfrac{1}{\sigma^2 N^{x_R}_{har}}, & N^{x_R}_{har} \ge 1 \\[2mm] 1, & \text{otherwise} \end{cases} \tag{10}
$$

$$
w^{wie}_{x_R} = \sigma^{-2}\, \big\|\mathbf W_{S^{wie}_{x_R}}\big\|_2^{-2}. \tag{11}
$$

One weight per group, shared by all its blocks. The noise in a group is independent only if its blocks do not overlap; enforcing that would restrict matching severely and computing the covariances is "a prohibitive complication", so overlapping blocks are used and covariances ignored: the weights are "only loosely inversely proportional" to the total sample variances.

## Aggregation (§III-B.2, p. 7)

$$
\hat y^{basic}(x) = \frac{\sum_{x_R \in X} \sum_{x_m \in S^{ht}_{x_R}} w^{ht}_{x_R}\, \hat Y^{ht,x_R}_{x_m}(x)}{\sum_{x_R \in X} \sum_{x_m \in S^{ht}_{x_R}} w^{ht}_{x_R}\, \chi_{x_m}(x)}, \qquad \forall x \in X, \tag{12}
$$

with $\chi_{x_m}$ the characteristic function of the square support of the block at $x_m$ and the block estimates zero-padded outside it. $\hat y^{final}$ is (12) with the "wie" estimates, sets and weights. A Kaiser window $N_1 \times N_1$ with parameter $\beta$ is used "as part of the weights in (12)" to reduce block-border effects that appear with transforms such as the 2-D DCT, 2-D DFT or periodised wavelets (§IV, p. 7). The formula including the window is not written out.

## Realisation and speed-ups (§IV, p. 7; §IV-B, p. 9)

- Reference blocks are taken every $N_{step}$ pixels in both directions: about $|X|/N_{step}^2$ reference blocks instead of $|X|$.
- A group holds at most $N_2$ blocks.
- Candidates are searched in an $N_S \times N_S$ neighbourhood centred on the current coordinate $x_R$.
- **Predictive search**: the search area is the union of $N_{PR} \times N_{PR}$ neighbourhoods ($N_{PR} \ll N_S$) centred at the previously matched coordinates, shifted by $N_{step}$ in the direction of processing (e.g. horizontally for raster scan). Every $N_{FS}$-th processed block uses exhaustive search over $N_S \times N_S$. $N_{FS} = 1$ means exhaustive search only.
- $\mathcal T_{3D}$ is separable: a 2-D transform $\mathcal T_{2D}$ of each block and a 1-D transform $\mathcal T_{1D}$ along the third dimension. The spectra $\mathcal T^{ht}_{2D}(Z_x)$, $\mathcal T^{wie}_{2D}(Z_x)$ and $\mathcal T^{wie}_{2D}(\hat Y^{basic}_x)$ are computed once per coordinate and reused.
- Aggregation uses two buffers of image size, one accumulating weighted estimates and one the weights, followed by element-wise division.
- The number of blocks in $S^{ht}$ and $S^{wie}$ is cut to the **largest power of 2** not exceeding the number found, as required by the full dyadic Haar decomposition (§IV-B).
- Blocks are ordered as block matching returns them, by distance, so the reference block is first. The paper finds that ordering has no significant effect on the result. Which blocks are dropped by the $N_2$ limit and the power-of-2 cut is not stated explicitly.

# Parameters (Table I, p. 8)

| Parameter | Fast Profile | Normal, $\sigma \le 40$ | Normal, $\sigma > 40$ |
|---|---|---|---|
| **Step 1 (ht)** | | | |
| $\mathcal T^{ht}_{2D}$ | 2D-Bior1.5 | 2D-Bior1.5 | 2D-DCT |
| $N_1^{ht}$ (block side) | 8 | 8 | 12 |
| $N_2^{ht}$ (max blocks) | 16 | 16 | 16 |
| $N_{step}^{ht}$ | 6 | 3 | 4 |
| $N_S^{ht}$ (search side) | 25 | 39 | 39 |
| $N_{FS}^{ht}$ | 6 | 1 | 1 |
| $N_{PR}^{ht}$ | 3 | - | - |
| $\beta^{ht}$ (Kaiser) | 2.0 | 2.0 | 2.0 |
| $\lambda_{2D}$ | 0 | 0 | 2.0 |
| $\lambda_{3D}$ | 2.7 | 2.7 | 2.8 |
| $\tau^{ht}_{match}$ | 2500 | 2500 | 5000 |
| **Step 2 (wie)** | | | |
| $\mathcal T^{wie}_{2D}$ | 2D-DCT | 2D-DCT | 2D-DCT |
| $N_1^{wie}$ | 8 | 8 | 11 |
| $N_2^{wie}$ | 16 | 32 | 32 |
| $N_{step}^{wie}$ | 5 | 3 | 6 |
| $N_S^{wie}$ | 25 | 39 | 39 |
| $N_{FS}^{wie}$ | 5 | 1 | 1 |
| $N_{PR}^{wie}$ | 2 | - | - |
| $\tau^{wie}_{match}$ | 400 | 400 | 3500 |
| $\beta^{wie}$ | 2.0 | 2.0 | 2.0 |
| **Common** | | | |
| $\mathcal T_{1D}$ | 1D-Haar | 1D-Haar | 1D-Haar |

**How $\sigma$ enters:** the thresholds $\lambda_{2D}\sigma$ and $\lambda_{3D}\sigma$, the $\sigma^2$ of the Wiener coefficients (8), the weights (10)-(11), and the switch of the Normal Profile at $\sigma = 40$. The matching thresholds do not scale with $\sigma$. The $\tau$ values are squared grey levels per pixel (derived from (4) and (7)): 2500, 5000, 400 and 3500 correspond to RMS differences of 50, about 71, 20 and about 59 grey levels (derived).

Reasons given for the two cases (§IV-B, p. 8): for $\sigma \le 40$ the noise is not severe enough to affect grouping, so the prefilter in (4) is disabled and small blocks are used; for $\sigma > 40$, $\lambda_{2D} = 2$ and larger blocks improve the correctness of grouping. The Fast Profile uses the predictive search; the Normal Profile uses exhaustive search only.

The Fast Profile has a single column; no separate values for it at $\sigma > 40$ are given.

## Choice of transforms (§IV-B, Table II, pp. 8-9)

Normalised transforms tried: DST, DCT, Walsh-Hadamard (WHT), full dyadic wavelet decompositions with Daubechies Db$p$ ($p = 1, 2, 4, 6$; $p = 1$ is Haar) and bi-orthogonal splines Bior1.$N_r$ (1 and $N_r$ vanishing moments of the decomposing and reconstructing wavelets), "DC+rand" (a DC element, the rest random and orthonormalised) and, for $\mathcal T_{1D}$ only, "DC-only" (element-wise averaging across the group).

**Table II**, output PSNR (dB), $\sigma = 25$, Normal Profile with only the transform of that column changed. The $\mathcal T^{ht}_{2D}$ columns are the PSNR of the basic estimate, the others of the final estimate.

| Transform | Boats $\mathcal T^{ht}_{2D}$ | Boats $\mathcal T^{wie}_{2D}$ | Boats $\mathcal T_{1D}$ | Lena $\mathcal T^{ht}_{2D}$ | Lena $\mathcal T^{wie}_{2D}$ | Lena $\mathcal T_{1D}$ |
|---|---|---|---|---|---|---|
| Haar | 29.31 | 29.84 | 29.91 | 31.24 | 31.93 | 32.08 |
| Db2 | 29.22 | 29.83 | 29.90 | 31.19 | 31.97 | 32.06 |
| Db4 | 29.34 | 29.88 | 29.89 | 31.31 | 32.01 | 32.06 |
| Db6 | 29.30 | 29.86 | 29.89 | 31.28 | 31.98 | 32.06 |
| Bior1.3 | 29.42 | 29.87 | 29.90 | 31.35 | 31.96 | 32.06 |
| Bior1.5 | 29.43 | 29.88 | 29.90 | 31.37 | 31.97 | 32.06 |
| WHT | 29.22 | 29.84 | 29.88 | 31.24 | 32.00 | 32.07 |
| DCT | 29.35 | 29.91 | 29.88 | 31.42 | 32.08 | 32.07 |
| DST | 29.33 | 29.91 | 29.79 | 31.36 | 31.97 | 31.92 |
| DC+rand | 29.07 | 29.75 | 29.88 | 31.06 | 31.88 | 32.06 |
| DC-only | - | - | 28.03 | - | - | 30.65 |

The paper's reading, for these two images at this noise level: the choice of $\mathcal T_{2D}$ has no significant impact (even DC+rand loses 0.1-0.4 dB); the method depends mainly on $\mathcal T_{1D}$; DST is worse for $\mathcal T_{1D}$ because it lacks a DC element; DC-only is poor because noise puts dissimilar blocks into a group and one DC element cannot capture their differences. Haar is chosen for $\mathcal T_{1D}$ for its efficient 2-tap filterbank.

# Colour extension, C-BM3D (§V, p. 9)

RGB with i.i.d. zero-mean Gaussian noise in each channel, converted to a luminance channel $Y$ and chrominances $U, V$ by

$$
A_{YCbCr} = \begin{bmatrix} 0.30 & 0.59 & 0.11 \\ -0.17 & -0.33 & 0.50 \\ 0.50 & -0.42 & -0.08 \end{bmatrix}, \qquad
A_{opp} = \begin{bmatrix} \tfrac13 & \tfrac13 & \tfrac13 \\ \tfrac{1}{\sqrt6} & 0 & \tfrac{-1}{\sqrt6} \\ \tfrac{1}{3\sqrt2} & \tfrac{-\sqrt2}{3} & \tfrac{1}{3\sqrt2} \end{bmatrix}. \tag{13}
$$

**Grouping constraint:** the sets (5) and (7) are found on $Y$ only (steps 1(a)i and 2(a)i) and reused for $U$ and $V$; collaborative filtering and aggregation are run separately on each of the three channels. Assumption: if the luminances of two blocks are similar, their chrominances are too. Reasons given: $Y$ has higher SNR and holds most of the information; $U$, $V$ are mostly low-frequency; iso-luminant regions that vary only in $U$, $V$ are unlikely. Since grouping takes about half of the run time, the constraint saves about one third compared with three independent grayscale runs.

Experiments use $A_{opp}$ and the Normal Profile (§VI-B). The conversion of the result back to RGB is implied.

The paper does not state which $\sigma$ is used for each transformed channel. Derived: the rows of $A_{opp}$ are mutually orthogonal with norm $1/\sqrt3$, so RGB noise of standard deviation $\sigma$ becomes independent noise of standard deviation $\sigma/\sqrt3$ in all three channels. The rows of $A_{YCbCr}$ have norms of about 0.671, 0.623 and 0.658.

# Results (§VI)

All experiments use the authors' Matlab codes (`http://www.cs.tut.fi/~foi/GCF-BM3D`) and, unless stated, the Normal Profile. PSNR for grayscale:

$$
\mathrm{PSNR}(\hat y) = 10 \log_{10}\!\left(\frac{255^2}{|X|^{-1} \sum_{x\in X} (y(x) - \hat y(x))^2}\right)
$$

and for RGB the same with the mean square error $(3|X|)^{-1}\sum_{c=R,G,B}\sum_{x\in X}(y_c(x)-\hat y_c(x))^2$. Number of noise realisations, seeds, and clipping or quantisation of the noisy images are not stated.

**Table III** (p. 11), grayscale BM3D, output PSNR (dB). First column: $\sigma$ / input PSNR. The first four images are $256^2$, the rest $512^2$.

| $\sigma$ / PSNR | C.man | House | Peppers | Montage | Lena | Barbara | Boats | F.print | Man | Couple | Hill | Lake |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2 / 42.11 | 43.96 | 44.63 | 43.48 | 46.47 | 43.59 | 43.66 | 43.18 | 42.90 | 43.61 | 43.17 | 43.04 | 43.02 |
| 5 / 34.16 | 38.29 | 39.83 | 38.12 | 41.14 | 38.72 | 38.31 | 37.28 | 36.51 | 37.82 | 37.52 | 37.14 | 36.58 |
| 10 / 28.14 | 34.18 | 36.71 | 34.68 | 37.35 | 35.93 | 34.98 | 33.92 | 32.46 | 33.98 | 34.04 | 33.62 | 32.85 |
| 15 / 24.61 | 31.91 | 34.94 | 32.70 | 35.15 | 34.27 | 33.11 | 32.14 | 30.28 | 31.93 | 32.11 | 31.86 | 31.08 |
| 20 / 22.11 | 30.48 | 33.77 | 31.29 | 33.61 | 33.05 | 31.78 | 30.88 | 28.81 | 30.59 | 30.76 | 30.72 | 29.87 |
| 25 / 20.18 | 29.45 | 32.86 | 30.16 | 32.37 | 32.08 | 30.72 | 29.91 | 27.70 | 29.62 | 29.72 | 29.85 | 28.94 |
| 30 / 18.59 | 28.64 | 32.09 | 29.28 | 31.37 | 31.26 | 29.81 | 29.12 | 26.83 | 28.86 | 28.87 | 29.16 | 28.18 |
| 35 / 17.25 | 27.93 | 31.38 | 28.52 | 30.46 | 30.56 | 28.98 | 28.43 | 26.09 | 28.22 | 28.15 | 28.56 | 27.50 |
| 50 / 14.16 | 25.84 | 29.37 | 26.41 | 27.35 | 28.86 | 27.17 | 26.64 | 24.36 | 26.59 | 26.38 | 27.08 | 25.78 |
| 75 / 10.63 | 24.05 | 27.20 | 24.48 | 25.04 | 27.02 | 25.10 | 24.96 | 22.68 | 25.10 | 24.63 | 25.58 | 24.11 |
| 100 / 8.14 | 22.81 | 25.50 | 22.91 | 23.38 | 25.57 | 23.49 | 23.74 | 21.33 | 23.97 | 23.37 | 24.45 | 22.91 |

**Table IV** (p. 12), C-BM3D, output PSNR (dB), RGB:

| $\sigma$ / PSNR | Lena | Peppers | Baboon | F16 | House |
|---|---|---|---|---|---|
| 5 / 34.15 | 37.82 | 36.82 | 35.25 | 39.68 | 38.97 |
| 10 / 28.13 | 35.22 | 33.78 | 30.64 | 36.69 | 36.23 |
| 15 / 24.61 | 33.94 | 32.60 | 28.39 | 35.00 | 34.85 |
| 20 / 22.11 | 33.02 | 31.83 | 26.97 | 33.77 | 33.84 |
| 25 / 20.17 | 32.27 | 31.20 | 25.95 | 32.78 | 33.03 |
| 30 / 18.59 | 31.59 | 30.62 | 25.14 | 31.94 | 32.33 |
| 35 / 17.25 | 30.91 | 30.00 | 24.46 | 31.13 | 31.58 |
| 50 / 14.15 | 29.72 | 28.68 | 23.14 | 29.41 | 30.22 |
| 75 / 10.63 | 28.19 | 27.12 | 21.71 | 27.60 | 28.33 |

**Table V** (p. 14), RGB comparison, $512^2$, output PSNR (dB) at $\sigma = 10 / 15 / 20 / 25$:

| Image | C-BM3D | Pointwise SA-DCT [9] | ProbShrink-MB [20] |
|---|---|---|---|
| Lena | 35.22 / 33.94 / 33.02 / 32.27 | 34.95 / 33.58 / 32.61 / 31.85 | 34.60 / 33.03 / 31.92 / 31.04 |
| Peppers | 33.78 / 32.60 / 31.83 / 31.20 | 33.70 / 32.42 / 31.57 / 30.90 | 33.44 / 32.05 / 31.12 / 30.35 |
| Baboon | 30.64 / 28.39 / 26.97 / 25.95 | 30.62 / 28.33 / 26.89 / 25.86 | 30.17 / 27.83 / 26.38 / 25.27 |

**Table VI** (p. 14), colour strategies, $\sigma = 25$ added in RGB, PSNR (dB) in RGB:

| Approach | Lena | House | Peppers |
|---|---|---|---|
| BM3D independently on R, G, B | 31.44 | 32.18 | 30.93 |
| BM3D independently on each opponent channel | 32.01 | 32.64 | 31.01 |
| C-BM3D with grouping constraint, opponent space | 32.27 | 33.03 | 31.20 |

**Comparison with other grayscale methods** (Fig. 4, p. 11; $\sigma \in \{10, 15, 20, 25\}$; Barbara, Lena, House, Boats, Peppers, Cameraman): BLS-GSM [3], FSP+TUP BLS-GSM [4], exemplar-based [11], K-SVD [8] with a dictionary trained on the noisy image (its best results), Pointwise SA-DCT [9]. The paper states that BM3D "uniformly outperforms all of the other techniques" there, with significant improvement on House and Barbara. Results of [4] for Boats and of [4], [11] for Cameraman are missing. NL-means is not among the compared methods.

**Fig. 8** (p. 13), $\sigma = 25$, PSNR (dB):

| Image | BLS-GSM [3] | K-SVD [8] | P. SA-DCT [9] | preliminary 3D-DFT BM3D [12] | BM3D |
|---|---|---|---|---|---|
| Boats | 29.33 | 29.32 | 29.48 | 29.68 | 29.91 |
| Cameraman | 28.29 | 28.91 | 29.11 | 29.08 | 29.45 |

**Fast against Normal** (§VI-A, Fig. 9): the text gives a difference of 0.05-0.2 dB for $\sigma < 35$. The markers of Fig. 9 give 0.20-0.35 dB on Barbara and 0.12-0.23 dB on Lena for $\sigma$ from 10 to 30 (derived from the vector graphics). With the "$\sigma \le 40$" parameters the PSNR drops sharply at about $\sigma = 40$ because of erroneous grouping; with the "$\sigma > 40$" parameters there is no sharp drop. Read from Fig. 9 (approximate): at $\sigma = 75$, Barbara about 22 dB with the "$\le 40$" set and about 25 dB with the "$> 40$" set; Lena about 24.4 and 27 dB.

**Step 2 against step 1** (§VII, p. 15): the Wiener step improves PSNR "typically greater than 0.5 dB", read from Table II.

**Subjective quality:** in the psycho-visual study of Vansteenkiste et al. [19], 35 evaluators ranked the **preliminary** version [12] best of 8 methods (criteria: perceived noisiness, blurriness, overall visual quality) (§VI-A).

## Run times and hardware (Table I; §VI, pp. 10, 12)

Denoising a $256 \times 256$ image on a 1.5 GHz Celeron M:

| Method | Time |
|---|---|
| BM3D Fast Profile (grayscale) | 0.7 s |
| BM3D Normal, $\sigma \le 40$ | 4.1 s |
| BM3D Normal, $\sigma > 40$ | 5.8 s |
| C-BM3D (RGB) | 7.6 s |
| BLS-GSM [3] | 22.1 s |
| SA-DCT filter [9] | 6.2 s |
| K-SVD [8], dictionary training on the noisy image | 9-30 min, depending on $\sigma$ |
| K-SVD [8], filtering with the found dictionary | 25-120 s |

Exemplar-based [11]: about 1 minute as reported in [11], on a 2 GHz Pentium IV (image size not stated here). FSP+TUP BLS-GSM [4]: not reported; "should not be faster than the BLS-GSM". Only the run times of Matlab codes are mentioned; how much of the implementation is compiled code is not stated.

## Complexity (§IV-A, p. 7)

$\mathcal O(|X|)$ for fixed parameters. Without predictive search, operations per pixel are approximately

$$
3\,\mathcal C_{\mathcal T_{2D}} + \frac{2\,(N_1^2 + N_2)\, N_S^2}{N_{step}^2} + \frac{3\,(N_2\, \mathcal C_{\mathcal T_{2D}} + N_1^2\, \mathcal C_{\mathcal T_{1D}})}{N_{step}^2}
$$

(step superscripts omitted), with $\mathcal C_{\mathcal T}$ the arithmetic cost of a transform: pre-computation of $\mathcal T_{2D}$ for each sliding block, exhaustive block matching, and the 3-D transforms.

# Assumptions

1. Additive white Gaussian noise of known standard deviation $\sigma$ (§III). The paper says other models (coloured, non-Gaussian) can be handled by changing the coefficient variances (§VIII); this is not demonstrated.
2. Mutually similar blocks exist at different positions in natural images (§II-D). Soft.
3. Colour: similar luminance implies similar chrominance (§V).
4. The weights (10)-(11) treat the noise in a group as independent, which overlapping blocks violate (§III-B.1).

# Failure regime

- Heavy noise: the block distance becomes unreliable and blocks are wrongly matched; with the parameters for $\sigma \le 40$ (and the Fast Profile, Fig. 9 and footnote 2) PSNR drops sharply around $\sigma = 40$.
- Derived: with $\lambda_{2D} = 0$ and an orthonormal transform, two non-overlapping blocks with identical content have expected distance $2\sigma^2$, which exceeds $\tau^{ht}_{match} = 2500$ for $\sigma > 35.4$. This agrees with the drop the paper reports. Bior1.5 is not orthonormal, so the figure is indicative.
- Groups can be "unbalanced": the other blocks similar to one another but not to the reference (§IV-B).
- Element-wise averaging across the group (DC-only) loses 1.4-1.9 dB against Haar on Boats and Lena at $\sigma = 25$ (derived from Table II).
- At $\sigma = 100$ (Barbara, Fig. 7) the paper describes reasonable detail preservation, with repeated patterns reconstructed.
- The paper gives no other failure case; artifacts and unique structures without similar blocks are not discussed.

# Numerical sensitivity

- The transforms are "normalized", which the thresholds $\lambda\sigma$ and the $\sigma^2$ in (8) presuppose. Bior1.5 is bi-orthogonal, not orthonormal, so the noise in its coefficients is not white (derived); how its basis is normalised is not stated.
- Derived: $\sigma^2$ cancels in (12) between groups with $N_{har} \ge 1$, and between all Wiener groups, so only the ratios $1/N_{har}$ and $1/\|\mathbf W\|_2^2$ matter there. The fallback weight 1 of (10) does not scale with $\sigma$: on the 0-255 scale and for $\sigma > 1$ an all-zero group estimate gets a larger weight than any group with retained coefficients. Such groups are rare: for 1024 independent coefficients of pure noise and $\lambda_{3D} = 2.7$ the probability is about $8 \cdot 10^{-4}$ (derived).
- Derived: (11) divides by zero if the basic-estimate group is identically zero; the paper gives no guard.
- The 1-D Haar transform needs a group size that is a power of 2.
- Block sides 11 and 12 ($\sigma > 40$) are used with the DCT.
- Image borders: **not stated** (block positions, search window and the last reference block of the step grid). The "border effects" of §IV are those of block edges.

# Applicability

- Use when: additive white Gaussian noise of known level, grayscale or RGB, and a run time of seconds per $256^2$ image on 2007 hardware is acceptable.
- Don't use when: not stated.
- Compared against: BLS-GSM, FSP+TUP BLS-GSM, exemplar-based estimator, K-SVD, Pointwise SA-DCT, ProbShrink-MB (colour), its own preliminary version; non-local means in discussion only.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| buades2005-non-local-means | "Since our method and the non-local estimators [10] and [11] are based on the same assumptions about the signal, it is worth comparing this class of techniques with our method." The non-local weighted mean "corresponds to a zero-order polynomial approximation"; collaborative filtering "allows for high-order estimates (not only weighted means)" (§VII) | compared_with | medium | [10] is the authors' 2005 article in Multiscale Model. Simul., not the registered CVPR paper. The comparison is argued, not measured: NL-means is in none of the experiments. No reduction of one method to the other is claimed, so not `generalized_by` (Rule A) |
| none (exemplar-based, Kervrann and Boulanger [11]) | "A significant extension of this approach is the exemplar-based estimator [11]" (§I); compared in Fig. 4 | compared_with | medium | Not registered |
| none (Pointwise SA-DCT [9]) | "The most efficient development of the idea of the adaptive order estimation in local neighborhoods" (§VII); compared in Figs. 4, 8, Table V | compared_with | high | Not registered |
| none (K-SVD [8]) | "our collaborative filtering is essentially different" (§VII); compared in Figs. 4, 8 | compared_with | high | Not registered |
| none (BLS-GSM [3], [4]) | compared in Fig. 4, Fig. 8 | compared_with | high | Not registered |
| none (preliminary BM3D [12]) | "generalizes and improves our preliminary algorithm introduced in [12]" (§I) | none | n/a | Earlier version of the same method; not registered |

# Connections

- Builds on: the preliminary block-matching and 3-D filtering algorithm [12]; the colour grouping constraint [13]; sliding-window transform-domain denoising [5], [6]; aggregation weights as in [6], [9]; block matching as used in video coding (§II-B).
- Enables: not stated.
- Refutes / supersedes: its own preliminary version [12].

# Suspected misprints and contradictions

1. Eq. (5) admits blocks with $d \le \tau^{ht}_{match}$, eq. (7) with strict $<\tau^{wie}_{match}$. A small inconsistency.
2. §VII: "The PSNR improvement (0.1 - 0.4 dB) of the proposed approach compared with [9]". Table V differences are 0.27-0.42 dB on Lena, 0.08-0.30 on Peppers and 0.02-0.09 on Baboon, so five of the twelve are below 0.1 dB.
3. §VII: C-BM3D is "0.3 - 0.8 dB" better than independent filtering of R, G, B. Table VI gives 0.83, 0.85 and 0.27 dB.
4. §VII: the Wiener step gains "typically greater than 0.5 dB" in Table II. This holds as "typically": against the final 29.91 (Boats) and 32.08 (Lena) the gain is 0.48-0.84 dB and 0.66-1.02 dB over the ten transforms, below 0.5 dB only for Bior1.3 and Bior1.5 on Boats. Not a contradiction.
5. Input PSNR for the same $\sigma$ differs by 0.01 dB between Tables III and IV (34.16/34.15, 28.14/28.13, 20.18/20.17, 14.16/14.15); Table IV equals $20\log_{10}(255/\sigma)$. Table III exceeds it by one constant between 0.004 and 0.005 dB at all eleven $\sigma$, as one noise field scaled by $\sigma$ would give (derived); the paper does not state it.
6. Eq. (10) gives weight 1, independent of $\sigma$, to a group with no retained coefficient (see "Numerical sensitivity"). It may be intended; the paper gives no reason.
7. Fig. 6(b) gives 30.73 dB for Barbara at $\sigma = 25$, Table III 30.72 dB.
8. §VI-A: the 0.05-0.2 dB between the two profiles for $\sigma < 35$ is exceeded on Barbara in Fig. 9 (0.27-0.35 dB for $\sigma$ from 15 to 30, derived from the vector graphics).

No error was found in eqs. (1)-(4), (6), (8), (9), (11), (12).

# Not stated

Estimation of $\sigma$; image-border handling; how the Kaiser window combines with (12) as a formula; which blocks are kept under $N_2$ and the power-of-2 cut; per-channel $\sigma$ in C-BM3D; normalisation of the bi-orthogonal transform; noise seeds and number of realisations; clipping of noisy images; implementation language of the time-critical parts.

# Atlas update plan

No denoising page exists. The paper warrants an algorithm page: a distinct two-step method with a complete specification (Eqs. 4-12, Table I). The relation above is a proposal; none is confirmed, so no `Relations:` line is recorded.

## NEW: bm3d
Type: algorithm
Category: image formation and low-level processing (denoising)
Primary source: this paper
- Goal: estimate $y$ from $z = y + \eta$ with known $\sigma$.
- Algorithm: step 1 (eqs. 4-6, 10, 12), step 2 (eqs. 7-9, 11, 12); the Normal Profile table with the $\sigma = 40$ switch.
- Implementation: power-of-2 group size, buffers, precomputed 2-D spectra, Kaiser window; name border handling and the zero-weight guard as implementation choices.
- Remarks: run times with hardware; Table III values with image and $\sigma$; C-BM3D grouping constraint; PSNR drop near $\sigma = 40$.
- References: this paper; `buades2005-non-local-means`.

## NEW: image-denoising
Type: concept
- Grouping and collaborative filtering as the transform-domain use of non-local self-similarity (§II).
- PSNR definition (§VI) and the dependence of results on image and $\sigma$ (Table III).

# Provenance

- Introduction, related work, claims: abstract and §I, pp. 1-2.
- Grouping, matching, collaborative filtering: §II, pp. 2-4; Figs. 1, 2.
- Algorithm outline, observation model: §III, p. 4; Fig. 3, p. 5.
- Eqs. (1)-(5), footnotes 2 and 3: §III-A.1, p. 5. Eq. (6): p. 6. Eqs. (7)-(9): §III-A.2, p. 6. Eqs. (10), (11): §III-B.1, pp. 6-7. Eq. (12): §III-B.2, p. 7.
- Speed-ups, Kaiser window, complexity: §IV, IV-A, p. 7.
- Table I, Table II, profiles: §IV-B, p. 8; transform discussion, power-of-2 rule: p. 9.
- Eq. (13), grouping constraint: §V, p. 9.
- PSNR formulas, comparisons, run times: §VI, pp. 10, 12. Table III, Fig. 4: p. 11. Table IV, Figs. 5, 6: p. 12. Figs. 7-9: p. 13. Tables V, VI, Fig. 10: p. 14.
- Discussion: §VII, pp. 12, 14-15. Conclusions: §VIII, p. 15.
