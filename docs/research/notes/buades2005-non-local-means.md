---
paper_id: buades2005-non-local-means
title: "A Non-Local Algorithm for Image Denoising"
authors: ["A. Buades", "B. Coll", "J.-M. Morel"]
year: 2005
url: https://stanford.edu/class/ee367/reading/NLM.pdf
created: 2027-01-02
relevant_atlas_pages: [convolution, classic-nl-flow]
---

Cache edition note: the cached PDF has 6 pages and prints no page numbers, venue line or publisher notice, so page numbers below are those of the file (pp. 1-6). The index registers the work as CVPR 2005; the CVPR proceedings pagination was not compared. The paper has no appendix. Bracketed numbers such as [13] are the paper's own reference numbers.

# Setting

Denoising of a single image from

$$
v(i) = u(i) + n(i) \tag{1}
$$

with $v(i)$ the observed value, $u(i)$ the "true" value and $n(i)$ the noise at pixel $i$. The "best simple way" to model noise on a digital image is additive Gaussian white noise, $n(i)$ i.i.d. Gaussian with zero mean and variance $\sigma^2$ (§1, p. 1). A denoising method $D_h$ with filtering parameter $h$, which "usually depends on the standard deviation of the noise", is written as a decomposition $v = D_h v + n(D_h, v)$; ideally $D_h v$ is smoother than $v$ and $n(D_h,v)$ looks like a realisation of white noise (§1, p. 1).

The range of grey values is not stated. The noise levels used (standard deviation 2.5, 20, 35; Figs. 3-5) and the MSE values of Table 1 are on the scale of 8-bit images (derived; not stated). The embedded image of Fig. 5, aligned with the original crop of Fig. 4, differs from it by a standard deviation of 20.0 grey levels of the 8-bit file (derived).

# Core idea

Each pixel is replaced by a weighted mean of pixel values, where the weight of pixel $j$ for pixel $i$ falls exponentially with a Gaussian-weighted squared distance between the square neighbourhoods of $i$ and $j$, not with their spatial distance and not with the difference of the two single grey values (§1, §3). The paper describes this as the systematic use of all possible self-predictions the image can provide, "in the spirit of" non-parametric texture synthesis [6] (§1, p. 1). The paper also defines the *method noise* $u - D_h u$ as a way to judge a denoiser by what it removes from an image (Definition 1, §2).

Continuous form (§1, p. 1), for $x \in \Omega$:

$$
NL[u](x) = \frac{1}{C(x)} \int_\Omega \exp\!\Big(-\frac{(G_a * |u(x+\cdot) - u(y+\cdot)|^2)(0)}{h^2}\Big)\, u(y)\, dy
$$

with $C(x)$ the integral of the same exponential over $z$ (in place of $y$), $G_a$ a Gaussian kernel and $h$ the filtering parameter.

# Claimed contributions

No enumerated list. The abstract (p. 1) states:

- C1: "We propose a new measure, the *method noise*, to evaluate and compare the performance of digital image denoising methods."
- C2: "We first compute and analyze this method noise for a wide class of denoising algorithms, namely the local smoothing filters."
- C3: "we propose a new algorithm, the non local means (NL-means), based on a non local averaging of all pixels in the image."
- C4: "we present some experiments comparing the NL-means algorithm and the local smoothing filters."

Section 4 adds a consistency result (Theorems 4 and 5).

# Method noise (§2, p. 2)

**Definition 1.** For an image $u$ and a denoising operator $D_h$, the method noise is the image difference $u - D_h u$.

The paper's reading: a denoiser should not alter noise-free images, so the method noise should be very small where the image is regular; for a good method it should look like noise, even on a non-noisy input, and contain as little structure as possible. Since good-quality images have some noise too, the measure can be applied directly to an image, without adding noise first (§2). The "original" image $u$ is "always slightly noisy" (§1).

# The compared local filters (§2)

## Gaussian filtering (§2.1, p. 2)

$$
G_h(\mathbf x) = \frac{1}{4\pi h^2}\, e^{-|\mathbf x|^2/(4h^2)}
$$

**Theorem 1 (attributed to Gabor 1960).** For $h$ small enough,

$$
u - G_h * u = -h^2 \Delta u + o(h^2).
$$

The method noise is zero in harmonic parts of the image and very large near edges and texture: optimal in flat parts, edges and texture blurred.

## Anisotropic filtering (§2.2, p. 2)

Convolution at $\mathbf x$ only along the direction orthogonal to $Du(\mathbf x)$. The paper says the idea of such a filter goes back to Perona and Malik [11] and cites [1, 11] for it.

$$
AF_h u(\mathbf x) = \int G_h(t)\, u\Big(\mathbf x + t\,\frac{Du(\mathbf x)^\perp}{|Du(\mathbf x)|}\Big)\, dt, \qquad Du(\mathbf x) \neq 0,
$$

with $(x,y)^\perp = (-y,x)$ and $G_h$ here the **one-dimensional** Gauss function of variance $h^2$.

**Theorem 2.** For $u \in C^2$ and $Du(\mathbf x) \neq 0$,

$$
u(\mathbf x) - AF_h u(\mathbf x) = -\tfrac12 h^2\, |Du|\, \mathrm{curv}(u)(\mathbf x) + o(h^2),
$$

with $\mathrm{curv}(u)(\mathbf x)$ the signed inverse of the radius of curvature of the level line through $\mathbf x$. Zero where $u$ behaves locally like a straight line, large on curved edges and texture: straight edges are well restored, "flat and textured regions are degraded" (p. 2).

## Total variation minimisation (§2.3, p. 2; Rudin, Osher, Fatemi [13])

$$
TVF_\lambda(v) = \arg\min_u\; TV(u) + \lambda \int |v(\mathbf x) - u(\mathbf x)|^2\, d\mathbf x
$$

$TV(u)$ is the total variation, $\lambda$ a Lagrange multiplier related to the noise statistics. The paper states that the minimum exists and is unique.

**Theorem 3.**

$$
u(\mathbf x) - TVF_\lambda(u)(\mathbf x) = -\frac{1}{2\lambda}\, \mathrm{curv}(TVF_\lambda(u))(\mathbf x).
$$

Straight edges are maintained because of their small curvature; details and texture "can be over smoothed if $\lambda$ is too small".

## Neighbourhood filtering (§2.4, p. 3)

Any filter that averages neighbouring pixels of similar grey level. Yaroslavsky (1985) [16], over the spatial neighbourhood $B_\rho(\mathbf x)$:

$$
YNF_{h,\rho} u(\mathbf x) = \frac{1}{C(\mathbf x)} \int_{B_\rho(\mathbf x)} u(\mathbf y)\, e^{-|u(\mathbf y) - u(\mathbf x)|^2/h^2}\, d\mathbf y \tag{2}
$$

Later versions, SUSAN [14] and the bilateral filter [15], replace the fixed neighbourhood by a Gaussian weight on distance:

$$
SNF_{h,\rho} u(\mathbf x) = \frac{1}{C(\mathbf x)} \int_{\Omega} u(\mathbf y)\, e^{-|\mathbf y - \mathbf x|^2/\rho^2}\, e^{-|u(\mathbf y) - u(\mathbf x)|^2/h^2}\, d\mathbf y \tag{3}
$$

$C(\mathbf x)$ is in each case the integral of the weights; $h$ is a filtering and $\rho$ a spatial parameter. The paper states that "in practice, there is no difference between $YNF_{h,\rho}$ and $SNF_{h,\rho}$" and compares only the Yaroslavsky filter. Edges are not blurred when the grey-level difference between regions is larger than $h$. Stated problems: comparing single noisy pixel values is not robust, and neighbourhood filters create artificial shocks, "which can be justified by the computation of its method noise, see [3]". **No method-noise formula for the neighbourhood filter is given in this paper.**

## Not analysed

Frequency-domain filters (empirical Wiener filters [16], wavelet thresholding [4, 5]) are outside the scope: their method noise can be computed but depends on the wavelet basis (§2, p. 2). They are not in the experiments.

# NL-means, discrete algorithm (§3, p. 3)

For a noisy image $v = \{v(i) \mid i \in I\}$,

$$
NL[v](i) = \sum_{j \in I} w(i,j)\, v(j), \qquad 0 \le w(i,j) \le 1, \quad \sum_j w(i,j) = 1.
$$

**Patches.** $\mathcal N_k$ is a square neighbourhood of fixed size centred at pixel $k$, and $v(\mathcal N_k)$ the vector of grey values on it.

**Distance.** $\|v(\mathcal N_i) - v(\mathcal N_j)\|^2_{2,a}$, a weighted squared Euclidean distance, where $a > 0$ is the standard deviation of the Gaussian kernel. Written out (derived from the continuous form), with $k$ running over the offsets of the patch:

$$
\|v(\mathcal N_i) - v(\mathcal N_j)\|^2_{2,a} = \sum_k G_a(k)\, \big(v(i+k) - v(j+k)\big)^2.
$$

Neither the value of $a$ nor the normalisation of the discrete kernel $G_a$ is stated.

**Weights.**

$$
w(i,j) = \frac{1}{Z(i)}\, \exp\!\Big(-\frac{\|v(\mathcal N_i) - v(\mathcal N_j)\|^2_{2,a}}{h^2}\Big), \qquad Z(i) = \sum_j \exp\!\Big(-\frac{\|v(\mathcal N_i) - v(\mathcal N_j)\|^2_{2,a}}{h^2}\Big).
$$

($Z(i)$ is written here with $\mathcal N_j$; the paper prints $\mathcal N_i$ twice, see "Suspected misprints".) $h$ acts as the degree of filtering: it controls the decay of the exponential and so of the weights with distance.

**Robustness to noise.** The paper states

$$
E\,\|v(\mathcal N_i) - v(\mathcal N_j)\|^2_{2,a} = \|u(\mathcal N_i) - u(\mathcal N_j)\|^2_{2,a} + 2\sigma^2,
$$

so that in expectation the distance keeps the order of similarity between pixels. Derived conditions: the identity requires $i \neq j$ (for $i = j$ the left side is zero) and a kernel $G_a$ with weights summing to 1; the paper states neither.

**Centre pixel.** The paper gives no special rule for $j = i$. Under the formulas above the self-distance is zero, so $w(i,i) = 1/Z(i)$ is the largest weight of the average (derived). The neighbourhoods of the consistency theorems, by contrast, exclude the centre pixel, $\mathcal N_i \setminus \{i\}$ (§4).

**Figure 1** (p. 3): pixels with similar neighbourhoods get large weights; a pixel with the same grey value as $p$ but a different neighbourhood gets a weight near zero.

## Search window, patch, h and complexity (§5, p. 4)

| Quantity | Value | Remark in the paper |
|---|---|---|
| Search window | $S \times S = 21 \times 21$ pixels | "for computational purposes"; fixed in all experiments |
| Similarity window $\mathcal N_i$ | $7 \times 7$ pixels | large enough to be robust to noise, small enough to take care of details and fine structure |
| $h$ | $10\sigma$ | "when a noise of standard deviation $\sigma$ is added" |
| $a$ | not stated | |

With $N^2$ pixels in the image, the complexity is about $49 \times 441 \times N^2$ operations (that is, $21\,609$ per pixel, derived). Large distances give nearly zero weights because of the fast decay of the exponential, which acts as an automatic threshold (§5; Fig. 2).

The algorithm is a single pass (no iteration, time step or stability limit). Not stated: border handling, running time, hardware, implementation language, whether the estimate is computed pixel-wise or patch-wise beyond the formula above, treatment of colour.

# Consistency (§4, p. 4)

Setting: $V$ is a random field and the noisy image $v$ a realisation of it; $Z_i = \{Y_i, X_i\}$ with $Y_i = V(i)$ real valued and $X_i = V(\mathcal N_i \setminus \{i\})$ in $\mathbb R^p$. NL-means is an estimator of the conditional expectation

$$
r(i) = E\big[\,Y_i \mid X_i = v(\mathcal N_i \setminus \{i\})\,\big].
$$

For a $7 \times 7$ window, $p = 48$ (derived).

**Theorem 4 (conditional expectation theorem).** Let $Z = \{V(i), V(\mathcal N_i \setminus \{i\})\}$, $i = 1, 2, \ldots$, be a **strictly stationary and mixing** process, and $NL_n$ the NL-means algorithm applied to the sequence $Z_n = \{V(i), V(\mathcal N_i \setminus \{i\})\}_{i=1}^n$. Then for $j \in \{1, \ldots, n\}$,

$$
|NL_n(j) - r(j)| \to 0 \quad \text{a.s.}
$$

The full hypotheses and proof are not in the paper; it refers to a more general framework, Roussas [12]. The paper's gloss: under stationarity, as the image grows many similar patches can be found for all details; the algorithm corrects the noisy image rather than trying to separate oscillatory noise from a smooth true image. How $h$ or the kernel must depend on $n$ is not stated.

**Theorem 5.** Let $V, U, N$ be random fields on $I$ with $V = U + N$ and $N$ signal-independent white noise. Then

1. $E[V(i) \mid X_i = x] = E[U(i) \mid X_i = x]$ for all $i \in I$ and $x \in \mathbb R^p$;
2. $E[U(i) \mid V(\mathcal N_i \setminus \{i\})]$ is the function $g$ of $V(\mathcal N_i \setminus \{i\})$ that minimises $E\big[U(i) - g(V(\mathcal N_i \setminus \{i\}))\big]^2$.

(The paper's display has the square outside the bracket.) The optimality is among functions of the neighbourhood **without** the centre pixel. The paper notes similar optimality results for the denoising of binary images in [9] and leaves the theoretical links to future work.

# Experiments (§5, pp. 4-6)

Three criteria: method noise, visual quality, mean square error. All denoising experiments add Gaussian white noise of standard deviation $\sigma$ to the image. Compared: Gaussian filtering (GF), anisotropic filtering (AF), total variation (TVF), Yaroslavsky neighbourhood filtering (YNF), NL-means (NL). The parameter values of GF, AF, TVF and YNF are not stated, nor the numerical schemes, step sizes and stopping rules for AF and TVF.

| Figure | Content | Noise |
|---|---|---|
| 2 (p. 4) | weight maps for the central pixel of six windows: flat, straight edge, curved edge, textured band, periodic brick pattern, thin parallel lines; weights shown from 1 (white) to 0 (black) | not stated |
| 3 (p. 5) | natural texture: noisy, GF, AF, TVF, YNF, NL | $\sigma = 35$ |
| 4 (p. 5) | method noise on Lena (a crop is shown): original, GF, AF, TVF, YNF, NL | $h$ "fixed in order to remove a noise of standard deviation 2.5" |
| 5 (p. 6) | natural image (a Lena crop is shown): noisy, GF, AF, TVF, YNF, NL | $\sigma = 20$ |

Method noise per method:

| Method | Formula (§2) | Visual statement |
|---|---|---|
| GF | $-h^2 \Delta u + o(h^2)$ | structures visible (Fig. 4) |
| AF | $-\tfrac12 h^2 \lvert Du\rvert\, \mathrm{curv}(u) + o(h^2)$ | structures visible (Fig. 4) |
| TVF | $-\frac{1}{2\lambda}\mathrm{curv}(TVF_\lambda(u))$ | structures visible (Fig. 4) |
| YNF | not given here ([3]) | shown in Fig. 4 |
| NL | none given | "does not present any noticeable geometrical structures" (§5, p. 5) |

The "structures visible" entries summarise the caption of Fig. 4 ("the visual experiments corroborate the formulas of section 2") and the figure itself; the text comments explicitly only on NL-means.

**Table 1** (p. 6), mean square error (smaller is closer to the original):

| Image | GF | AF | TVF | YNF | NL |
|---|---|---|---|---|---|
| Lena | 120 | 114 | 110 | 129 | 68 |
| Baboon | 507 | 418 | 365 | 381 | 292 |

The table gives "the mean square error for the denoising experiments given in the paper". It does not state the noise level of either row, the image size, or whether the error is over the whole image or a crop. Lena corresponding to Fig. 5 ($\sigma = 20$) and Baboon to Fig. 3 ($\sigma = 35$) is a reading of that sentence, not stated. The values are not those of the displayed Lena crop: on the embedded crops of Figs. 4 and 5 the mean square error is about 425 (GF), 219 (AF), 207 (TVF), 223 (YNF) and 128 (NL) (derived, JPEG-compressed 8-bit crops). No PSNR is reported.

The paper's own caveat: MSE is the most objective criterion as it relies on no visual interpretation, but it cannot be computed in a real problem and a small MSE does not assure high visual quality, so all three criteria seem necessary (§5, p. 6).

# Assumptions

1. Additive i.i.d. Gaussian noise with variance $\sigma^2$, with $\sigma$ known, as $h = 10\sigma$ (eq. 1, §5).
2. The image contains many patches similar to the patch of the pixel being restored (redundancy) (§4, §5). Soft.
3. For Theorem 4: the process $\{V(i), V(\mathcal N_i\setminus\{i\})\}$ is strictly stationary and mixing; further hypotheses are in [12].
4. For Theorem 5: $V = U + N$ with $N$ signal-independent white noise. Part 1 needs $E[N(i) \mid X_i] = 0$, which follows when $N(i)$ has zero mean and is independent of $U$ and of the noise at the other pixels; uncorrelated noise alone is not enough (derived).
5. For the method-noise theorems: $u$ regular enough ($C^2$ and $Du \neq 0$ for AF), $h$ small.

# Failure regime

The paper reports no failure case. Its statements on where the method is strongest: the most favourable case is the textured or periodic one, where every pixel has a large set of samples with very similar configuration; flat zones have many similar configurations inside the same object; straight and curved edges have a whole line of them; natural images also have similar configurations at far-away pixels (§5, p. 5; Fig. 2).

Derived: a pixel whose patch resembles no other patch in the search window gets weights concentrated on itself and is hardly changed. The paper does not discuss this.

# Numerical sensitivity

- $h$ has meaning only relative to the scale of the distance, which depends on the normalisation of $G_a$; the normalisation is not stated. With kernel weights summing to 1 and $h = 10\sigma$, two patches with equal noise-free content have an expected distance of $2\sigma^2$ and an exponent of $0.02$, so their weight factor is about $0.98$; the factor reaches $e^{-1}$ when the kernel-weighted RMS difference of the noise-free patches is about $10\sigma$ (derived, using the expected distance). The value $10\sigma$ should not be copied into an implementation without fixing the normalisation.
- Test of the normalisation (derived, own runs, $7 \times 7$ patches, $21 \times 21$ window, self-weight 1). With kernel weights summing to 1, $h = 10\sigma$ gives nearly the plain $21 \times 21$ mean. With the plain sum over the 49 pixels, $h = 10\sigma$ equals $h = \frac{10}{7}\sigma \approx 1.43\sigma$ on the mean squared difference, and equal noise-free patches get a weight factor of about $e^{-0.98} \approx 0.38$. Run on the embedded noisy crops of Figs. 3 and 5, the mean square difference to the published NL-means crops is 524 and 646 for $h = 10\sigma$ with unit sum, 216 and 65 for $h = 10\sigma$ with the plain sum, and smallest (72 and 47) for a mean squared difference with $h$ of about $0.9\sigma$ and $1.1\sigma$. So $10\sigma$ cannot refer to a unit-sum kernel, although the identity with $2\sigma^2$ in §3 requires one. Which kernel the authors used stays open.
- The $2\sigma^2$ bias of the distance is the same for all $j \neq i$, so it does not change the order of the candidates; it does not apply to $j = i$ (derived).
- Cost grows with the product of patch area and search-window area per pixel.

# Applicability

- Use when: grey-level images with additive white noise of known level and much self-similarity (textures, periodic patterns, flat regions, long edges) (§5).
- Don't use when: not stated. The paper gives no running time.
- Compared against: Gaussian filtering, anisotropic filtering, total variation minimisation, Yaroslavsky neighbourhood filtering.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| tomasi1998-bilateral-filter | "In practice, there is no difference between $YNF_{h,\rho}$ and $SNF_{h,\rho}$" (§2.4), and NL-means "allows a more robust comparison than neighborhood filters" (§3) | compared_with | medium | The experiments run the Yaroslavsky filter (eq. 2), not the bilateral filter (eq. 3); the link rests on the paper's equivalence statement |
| perona1990-anisotropic-diffusion | "The idea of such filter goes back to Perona and Malik [11]" (§2.2); compared in Figs. 3-5 and Table 1 | none | n/a | The tested AF is the directional Gaussian filter of §2.2; no experiment runs the Perona-Malik equation |
| rudin1992-total-variation | compared in §2.3, Figs. 3-5, Table 1: "details and texture can be over smoothed if $\lambda$ is too small" (§2.3) | compared_with | medium | $\lambda$ and the numerical scheme are not stated |
| none (Gaussian filtering) | "optimal in flat parts of the image but edges and texture are blurred" (§2.1) | none | n/a | No paper id for the baseline; concept `convolution` is a tool, not a peer method |
| none (Efros and Leung [6]) | "the systematic use of all possible self-predictions the image can provide, in the spirit of [6]" (§1) | none (Rule B) | n/a | Texture synthesis, another problem; not registered |
| none (DUDE [9]) | "Similar optimality theoretical results have been obtained in [9]" (§4) | none | n/a | Links left to future work |

# Connections

- Builds on: neighbourhood filtering (Yaroslavsky; `tomasi1998-bilateral-filter` as a later version), self-prediction as in texture synthesis [6], non-parametric regression under mixing [12].
- Enables: not stated in this paper. `dabov2007-bm3d` cites the authors' later journal article (Multiscale Modeling and Simulation, 2005) for non-local means, not this paper. `sun2010-secrets` cites this paper as [14], with Gilboa and Osher [15], for the non-local term of its flow objective and for the weight put into that term (its §5, §6).
- Refutes / supersedes: none.

# Suspected misprints and contradictions

1. §3: $Z(i)$ is printed as $\sum_j e^{-\|v(\mathcal N_i) - v(\mathcal N_i)\|^2_{2,a}/h^2}$. With $\mathcal N_i$ twice every term is 1 and the weights would not sum to 1, against the stated condition $\sum_j w(i,j) = 1$. $\mathcal N_j$ is meant.
2. §2.1: "$G_h$ has standard deviation $h$". The printed kernel $\frac{1}{4\pi h^2}e^{-|\mathbf x|^2/(4h^2)}$ has variance $2h^2$ per axis (derived). Theorem 1 ($-h^2\Delta u$) agrees with the printed kernel, not with a standard deviation $h$, which would give $-\frac{h^2}{2}\Delta u$.
3. $G_h$ denotes the two-dimensional kernel of variance $2h^2$ in §2.1 and a one-dimensional Gauss function of variance $h^2$ in §2.2.
4. Theorem 5(ii): the display $\min_g E[U(i) - g(\cdot)]^2$ puts the square outside the expectation bracket; a mean square error is meant, as the surrounding text says.
5. §2.4 dates SUSAN 1995; reference [14] is the 1997 journal article. Not a contradiction of content.
6. §3 against §5: the identity with $2\sigma^2$ holds only for kernel weights summing to 1, and with such weights $h = 10\sigma$ gives almost uniform weights, against the published results (see "Numerical sensitivity"). The kernel normalisation is not stated.

# Not stated

Grey-level range; value of $a$ and normalisation of $G_a$; special handling of the centre pixel; border handling of patches and search window; running time and hardware; parameters and discretisation of the four compared filters; noise level and evaluation region of Table 1; colour images.

# Atlas update plan

No denoising page exists. The paper warrants an algorithm page. Relations above are proposals; none is confirmed, so no `Relations:` line is recorded.

## NEW: non-local-means
Type: algorithm
Category: image formation and low-level processing (denoising)
Primary source: this paper
- Goal: restore $u$ from $v = u + n$ by averaging pixels with similar neighbourhoods.
- Algorithm: weights, patch distance, $Z(i)$ (with $\mathcal N_j$), search and similarity windows, cost per pixel.
- Implementation: state any choice for $a$, the kernel normalisation, the self-weight and the border as implementation choices; do not present $h = 10\sigma$ without the normalisation caveat.
- Remarks: method noise; consistency under stationarity and mixing; the favourable textured and periodic case; Table 1 only with the missing conditions named.
- References: this paper; baselines `perona1990-anisotropic-diffusion`, `rudin1992-total-variation`, `tomasi1998-bilateral-filter`.

## NEW: image-denoising
Type: concept
- Definition: eq. (1) and the decomposition $v = D_h v + n(D_h, v)$.
- Method noise (Definition 1) and Theorems 1-3 as the analytic comparison of Gaussian, anisotropic and TV filtering.
- MSE caveat of §5.

## UPDATE: convolution
Section: none required
- No edit proposed. Theorem 1 (method noise of Gaussian convolution) belongs on the denoising concept.

# Provenance

- Eq. (1), noise model, decomposition, method noise idea, continuous NL formula: §1, p. 1.
- Definition 1, §2.1 kernel and Theorem 1, §2.2 and Theorem 2, §2.3 and Theorem 3: p. 2.
- Eqs. (2), (3), neighbourhood filters: §2.4, p. 3. Discrete algorithm, distance, expectation identity, weights, $Z(i)$, Fig. 1: §3, p. 3.
- Fig. 2, Theorems 4 and 5: §4, p. 4. Search window, similarity window, complexity, $h$: §5, p. 4.
- Figs. 3 and 4, method-noise and favourable-case discussion: §5, p. 5. Fig. 5, Table 1, MSE caveat: p. 6.
