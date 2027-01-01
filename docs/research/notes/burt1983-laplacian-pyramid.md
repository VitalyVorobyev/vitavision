---
paper_id: burt1983-laplacian-pyramid
title: "The Laplacian Pyramid as a Compact Image Code"
authors: ["P. J. Burt", "E. H. Adelson"]
year: 1983
url: https://doi.org/10.1109/tcom.1983.1095851
created: 2027-01-01
relevant_atlas_pages: [image-pyramid, scale-space]
---

# Setting

**Problem class:** Compact coding of a still grey-level image by removing pixel-to-pixel correlation, with a representation that is also usable for progressive transmission and image analysis.

**Inputs:** An array $g_0$ of $C$ columns and $R$ rows. Each pixel is an integer between $0$ and $K-1$ (the experiments use 256 grey levels). The dimensions are appropriate for pyramid construction if integers $M_C$, $M_R$, $N$ exist with $C = M_C 2^N + 1$ and $R = M_R 2^N + 1$; level $l$ then has $C_l = M_C 2^{N-l} + 1$ columns and $R_l = M_R 2^{N-l} + 1$ rows. The paper's example: $M_C = M_R = 3$, $N = 5$ gives 97 by 97 pixels (p. 533).

**Outputs:** A Gaussian pyramid $g_0, \dots, g_N$ of low-pass images and a Laplacian pyramid $L_0, \dots, L_N$ of difference images, from which $g_0$ is recovered exactly when the $L_l$ are not quantized. With quantization, a lossy code $C_l$ and a reconstructed image $r_0$.

# Core idea

A low-pass, half-resolution copy of the image serves as a prediction of the image; only the prediction error is coded, and the step is repeated on the low-pass copy. The prediction uses a symmetric neighbourhood, so it is noncausal, while the computation stays local (pp. 532-533).

**REDUCE** (Eq. 1, $g_l = \mathrm{REDUCE}(g_{l-1})$, p. 533), for nodes $0 \le i < C_l$, $0 \le j < R_l$:

$$g_l(i,j) = \sum_{m=-2}^{2}\sum_{n=-2}^{2} w(m,n)\, g_{l-1}(2i+m,\, 2j+n).$$

The level range is printed as $0 < l < N$ (see Suspected misprints).

**Generating kernel** (p. 533). The 5-by-5 kernel is separable, $w(m,n) = \hat w(m)\,\hat w(n)$, and $\hat w$ is

- normalized: $\sum_{m=-2}^{2} \hat w(m) = 1$;
- symmetric: $\hat w(i) = \hat w(-i)$ for $i = 0, 1, 2$;
- of equal contribution: all nodes of a level contribute the same total weight ($= 1/4$, in two dimensions) to nodes of the next higher level. With $\hat w(0) = a$, $\hat w(\pm1) = b$, $\hat w(\pm2) = c$ this requires $a + 2c = 2b$.

The three constraints give

$$\hat w(0) = a, \qquad \hat w(\pm 1) = 1/4, \qquad \hat w(\pm 2) = 1/4 - a/2,$$

with one free parameter $a$.

**Equivalent weighting functions** (p. 533). Iterated generation is equivalent to convolving $g_0$ with a function $h_l$, printed as $g_l = h_l \oplus g_0$, or

$$g_l(i,j) = \sum_{m=-M_l}^{M_l}\sum_{n=-M_l}^{M_l} h_l(m,n)\, g_0(i2^l + m,\; j2^l + n).$$

Here $M_l$ is the half-width of $h_l$, not the $M_C$ of the image dimensions. The paper states that the shape of $h_l$ converges rapidly to a characteristic form that depends on $a$ (p. 534, Fig. 3):

| $a$ | shape of the equivalent function as described |
|---|---|
| 0.3 | flatter and broader than a Gaussian |
| 0.4 | Gaussian-like |
| 0.5 | triangular |
| 0.6 | sharply peaked central positive mode flanked by small negative lobes (trimodal) |

**EXPAND** (Eq. 2, p. 534). EXPAND maps an $(M+1)$-by-$(N+1)$ array to a $(2M+1)$-by-$(2N+1)$ array by interpolation (here $M$, $N$ are generic sizes). With $g_{l,0} = g_l$ and $g_{l,n} = \mathrm{EXPAND}(g_{l,n-1})$, for $0 < l \le N$, $0 \le n$, $0 \le i < C_{l-n}$, $0 \le j < R_{l-n}$:

$$g_{l,n}(i,j) = 4 \sum_{m=-2}^{2}\sum_{n=-2}^{2} w(m,n)\; g_{l,n-1}\!\left(\frac{i-m}{2}, \frac{j-n}{2}\right),$$

where only terms with integer $(i-m)/2$ and $(j-n)/2$ are included. The symbol $n$ is used both for the number of expansions and for the summation index.

**Laplacian pyramid** (p. 535), for $0 \le l < N$:

$$L_l = g_l - \mathrm{EXPAND}(g_{l+1}) = g_l - g_{l+1,1}, \qquad L_N = g_N.$$

**Decoding** (Eq. 4, p. 535):

$$g_0 = \sum_{l=0}^{N} L_{l,l},$$

or, more efficiently, $g_N = L_N$ and $g_l = L_l + \mathrm{EXPAND}(g_{l+1})$ for $l = N-1, N-2, \dots, 0$.

**Entropy** (p. 537), under the stated assumption of statistically independent pixel values, with $f(i)$ the observed frequency of grey level $i$:

$$H = -\sum_{i=0}^{255} f(i)\,\log_2 f(i).$$

**Uniform quantization** (Eq. 5, p. 538), with bin size $n$ and integer $m$:

$$C_l(i,j) = mn \quad \text{if } (m - 1/2)n < L_l(i,j) \le (m + 1/2)n.$$

The image is reconstructed by the expand-and-sum procedure with $C$ in place of $L$. The bit rate of a level is its estimated entropy times its sample density; the rate of the image is the sum over levels, assuming variable-length code words (pp. 538-539).

# Claimed contributions

The paper has no enumerated contribution list. The claims below come from the abstract, introduction and conclusion.

- C1: a coding technique built from local operators of many scales and identical shape, with code elements "localized in spatial frequency as well as in" space (Abstract).
- C2: a combination of predictive and transform coding: the prediction is noncausal, "yet computations" are relatively simple and local (Introduction, p. 532).
- C3: fast algorithms for coding and decoding (Abstract); the Gaussian pyramid algorithm is taken from Burt 1981 (reference [2]).
- C4: data compression, illustrated at 1.58 and 0.73 bits/pixel on two images (Results, Fig. 8).
- C5: suitability for progressive transmission (Progressive Transmission, Fig. 9).
- C6: suitability "for many image analysis tasks" in addition to compression (Abstract); no analysis experiment is reported.

# Assumptions

1. **Neighbouring pixels are highly correlated (soft).** The compression gain comes from removing this correlation (p. 532).
2. **Image dimensions of the form $M 2^N + 1$ (as stated).** The paper does not say how other sizes are handled.
3. **Statistically independent pixel values** for the entropy figure to be the minimum bits per pixel (p. 535). The reported bit rates are entropy estimates; no coder output is reported.
4. **A human observer is the judge of quality** for the quantized code. Bin sizes were chosen at a viewing distance of approximately five times the image width (p. 538).
5. **Border handling:** REDUCE and EXPAND index nodes outside the array near the borders. The paper does not say what values are used.

# Failure regime

- Quantization introduces errors; the paper states that degradation may be made almost imperceptible through the choice of the number and distribution of levels, and reports mean square errors of 0.88 percent ("Lady", 1.58 bits/pixel) and 0.43 percent ("Walter", 0.73 bits/pixel) (Fig. 8). It does not define the normalisation of the percentage.
- Human observers are more sensitive to contrast errors at low and medium spatial frequencies, and the data variance grows with level, so higher pyramid levels need more quantization levels than low levels (p. 538).
- The paper does not analyse aliasing, translation behaviour, or failure on particular image classes.

# Numerical sensitivity

**Parameter $a$.** For level 0 of the Laplacian pyramid of "Lady", entropy and variance are smallest near $a = 0.6$ (Fig. 7, sampled from 0.4 to 0.7); the caption states that the same estimate was obtained at other levels and for other images. The text states that Gaussian pyramid levels looked "crisper" with $a = 0.6$ than with a smaller value such as $a = 0.4$. Fig. 4 is generated with $a = 0.4$; Fig. 6 with $a = 0.6$. The paper does not say which value was used for Fig. 8 and Fig. 9.

**Statistics for "Lady" (Fig. 6).** Original: $\sigma^2 = 2736$, $H = 7.57$ bits (maximum 8). Laplacian levels with $a = 0.6$:

| level | $\sigma^2$ | $H$ before quantization | $H$ after quantization |
|---|---|---|---|
| 0 | 71 | 4.48 | 0.77 |
| 1 | 133 | 5.01 | 1.99 |
| 2 | 255 | 5.63 | 3.36 |
| 3 | 439 | 6.21 | 4.71 |

The bin sizes that produce the quantized column are not reported. The level-0 entropy in this table (4.48) is higher than the value that Fig. 7 plots at $a = 0.6$ (about 4.2, read from the graph); the paper does not comment on this.

**Bit rates (Fig. 9, "Lady").** Cumulative rates are 0.03 (levels 4-8), 0.10, 0.31, 0.81 and 1.58 bits/pixel after adding levels 3, 2, 1, 0. Check (ours): the quantized entropies above weighted by sample densities $1, 1/4, 1/16, 1/64$ sum to 1.551, and adding 0.03 reproduces the cumulative values to rounding.

**Viewing condition.** Pixel separation about 3 min of arc (p. 538).

**Derived properties (ours, not stated in the paper):**

- The variance of $\hat w$ is $2.5 - 4a$ pixel$^2$: 0.9 at $a = 0.4$, 0.1 at $a = 0.6$. It is 1.0 at $a = 0.375$, the binomial $(1,4,6,4,1)/16$.
- $\hat w$ is non-negative only for $0 \le a \le 0.5$; at $a = 0.6$ the end weights are $-0.05$.
- The half-widths of $h_1, \dots, h_4$ are 2, 6, 14, 30. The paper's statement that $M_l$ doubles from level to level holds asymptotically.
- Equal contribution makes the factor 4 in Eq. 2 give unit gain: the weights of each parity sum to $1/2$ per dimension.
- Exact reconstruction does not depend on the kernel or the border rule, because decoding adds back the same $\mathrm{EXPAND}(g_{l+1})$ that coding subtracted. A numerical check with mirrored borders, sizes 97x97 and 33x49 and $a \in \{0.3, 0.375, 0.4, 0.5, 0.6\}$ reconstructed $g_0$ to floating-point error, by both the recursion and Eq. 4.
- The paper describes a Laplacian node as the difference of the convolutions of $h_l$ and $h_{l+1}$ with the image (p. 535). The definition subtracts $\mathrm{EXPAND}(g_{l+1})$, which includes the interpolation, so this description is approximate: at $a = 0.4$ the impulse response of $L_0$ at an even node differs from $\delta - h_1$ by up to 0.051.

# Applicability

- Use when: a lossy or lossless multi-resolution code of a still image is wanted, progressive transmission is useful, or band-pass copies of the image at octave spacing are wanted for later processing.
- Don't use when: the paper states no exclusion. It does not report results for video, colour, or noisy images.
- Compared against: causal predictive coding and transform coding, in qualitative terms only (p. 532). No quantitative comparison with another coder is reported.

# Stated relations

The paper has no Related Work section. Its positioning statements are in the introduction and results, and none of the methods named has an Atlas page or a registered paper id, so there are no table rows.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|

- Predictive coding and transform coding (recent reviews [9], [10]): the new technique "combines features of predictive and trans-" form methods (p. 532, hyphenated across lines).
- Laplacian operators of image enhancement (reference [13], Rosenfeld and Kak): the difference of two Gaussian-like functions "is similar to the" Laplacian operators (p. 532).
- Burt 1981, fast filter transforms (reference [2]): source of the fast pyramid algorithm and of the kernel constraints; "The size of the weighting function is not critical" (p. 533).

The paper does not mention scale space, and does not relate its levels to a continuous family of Gaussian blurs.

# Connections

- Builds on: Burt 1981 (fast filter transforms; not registered in `docs/papers/index.yaml`).
- Enables: [lindeberg1994-scale-space] reviews this pyramid (§3.2) and cites this paper (`index.yaml`).
- Refutes / supersedes: none stated.

**Difference from the Lindeberg 1994 review.** Lindeberg §3.2 reports that Burt and Adelson selected $a = 0.4$ so that the equivalent smoothing function is as similar to a Gaussian as possible. This 1983 paper does describe $a = 0.4$ as Gaussian-like and uses it in Fig. 4, but for coding it selects $a = 0.6$. A page should not give 0.4 as this paper's recommended value for compression.

**Level indexing differs between the two.** Here $g_0$ is the finest level and $g_N$ the coarsest. In Lindeberg §3.2 $f^{(K)}$ is the input and $f^{(0)}$ the coarsest level.

## Suspected misprints (recorded as printed)

The cached PDF is a re-typeset copy (produced in 1997, with typing errors of its own), so these may not be in the published article.

- p. 532: the second error image is printed as $L_2(ij) = g_1(ij) - g_2(ij)$. By the paper's own indexing it should be $L_1$. The introductory formulas also subtract arrays of different sizes without EXPAND; the formal definition on p. 535 includes it.
- p. 533: REDUCE is stated for levels $0 < l < N$, with $N$ called the number of levels. Level $N$ exists ($L_N = g_N$, of size $M_C+1$ by $M_R+1$), so $0 < l \le N$ appears to be meant.
- p. 533: the second argument of $g_0$ in the equivalent-weighting sum is preceded by a dot where a comma is expected.
- p. 534: the pyramid is said to reduce "the sample interval by the" same factor as the band limit. The sample interval doubles per level; sample density appears to be meant.
- pp. 535, 539: the text cites Eq. (3), but no equation carries that number; it refers to the Laplacian definition.

# Atlas update plan

## UPDATE: image-pyramid

Section: frontmatter
- Proposal: make `burt1983-laplacian-pyramid` the primary source. The page currently takes its primary source from Lowe 2004 and does not cite this paper.

Section: Definition
- Add the paper's general Gaussian pyramid (REDUCE, $g_0$ = original image, one octave per level) alongside the SIFT octave scheme now in the definition box.

Section: Mathematical Description
- Add the 5-tap generating kernel with its three constraints and the parameter $a$.
- Add a Laplacian pyramid subsection: EXPAND, $L_l = g_l - \mathrm{EXPAND}(g_{l+1})$, $L_N = g_N$, exact reconstruction. Distinguish it from the DoG pyramid of SIFT, which differences images of equal resolution within an octave.

Section: Numerical Concerns
- State that the paper does not specify border handling or analyse aliasing.
- The kernel is non-negative only for $a \le 0.5$ (derived), and the paper's compression choice $a = 0.6$ has negative end weights.

Section: References
- Burt and Adelson, IEEE Trans. Communications COM-31(4):532-540, 1983.

Statements on the page when this note was written (the scale-space sentence was narrowed to the Gaussian pyramid on 2027-01-01):

| page statement (paraphrased) | verdict against this paper |
|---|---|
| A pyramid is a sequence of progressively coarser images, each smoothed and downsampled from its predecessor | supported |
| The base level is the input blurred to $\sigma_0$, with a $\sqrt3\sigma_0$ Gaussian between octaves | not from this paper: its level 0 is the original image and every step uses the same 5x5 kernel |
| Downsampling takes every second pixel in each direction | supported (REDUCE samples at $2i$, $2j$) |
| Level $o$ has size $W/2^o \times H/2^o$ | differs: the paper's sizes are $M 2^{N-l} + 1$ |
| Octaves are divided into $s$ sub-levels | not in this paper: one level per octave |
| The continuous object sampled by the pyramid is the Gaussian scale space | not supported: the paper does not mention it; its equivalent functions are Gaussian-like only near $a = 0.4$ |
| DoG subtracts adjacent Gaussian levels and approximates the Laplacian by the heat equation | only a qualitative similarity to Laplacian operators is stated; no heat-equation argument; the paper's difference is between levels of different resolution after EXPAND |
| Pre-smoothing to at least $\sigma = 1.0$ before halving keeps aliasing insignificant | not in this paper; the variance of its kernel is below 1 pixel$^2$ for $a > 0.375$ (derived) |
| A level keeps a quarter of the pixels of the previous one | supported (p. 533) |
| Cross-octave coordinate mapping is needed | consistent: EXPAND is the mapping back to finer levels |
| Stopping at a shorter side of about 8-16 pixels | not in this paper; it gives no stopping rule (Fig. 9 uses levels up to 8 on a 257x257 image) |

Statements about SIFT, SURF, ORB and the X-corner detector on the page are outside this paper.

## UPDATE: scale-space

Section: Discrete scale-space pyramids
- Optional supplementary reference: the pyramid with one fixed generating kernel, downsampled by two at every level, predates the octave scheme described there.

| page statement (paraphrased) | verdict against this paper |
|---|---|
| Between octaves the image is downsampled by 2 and the Gaussian kernel is reset | consistent in part: the same kernel is reused at every level; it is a 5-tap kernel, not a sampled Gaussian |
| Scales are sampled in a geometric progression | consistent in part: the filter band limit drops by an octave per level |
| $S+3$ Gaussian and $S+2$ DoG images per octave | not in this paper |
| Anti-aliasing requires $\sigma \ge 0.5$ at the new resolution | not in this paper |
| DoG approximates $(k-1)\sigma^2\nabla^2 L$ | not in this paper |

No new page is proposed: the Laplacian pyramid fits on `image-pyramid`. No typed relation is proposed.

# Provenance

Page numbers are those of IEEE Trans. Communications COM-31(4).

- Problem, predictive and transform coding, introductory formulas: pp. 532-533.
- Dimensions, REDUCE (Eq. 1), generating kernel, equivalent weighting functions: p. 533; Fig. 1.
- Shapes for four values of $a$, fast filter, EXPAND (Eq. 2): p. 534; Figs. 2-3.
- Fig. 4 (257x257 "Lady", $a = 0.4$, level 5 is 9x9): p. 535 and p. 534.
- Laplacian pyramid, decoding (Eq. 4): p. 535; Fig. 5 (p. 536).
- Entropy, statistics, choice $a = 0.6$: pp. 535 and 537; Fig. 6 (p. 537), Fig. 7 (p. 538).
- Quantization (Eq. 5), bin selection, results: pp. 537-539; Fig. 8.
- Progressive transmission: p. 539; Fig. 9. Summary and coding chain: pp. 539-540; Fig. 10.
