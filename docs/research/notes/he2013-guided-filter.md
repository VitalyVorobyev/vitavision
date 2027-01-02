---
paper_id: he2013-guided-filter
title: "Guided Image Filtering"
authors: ["K. He", "J. Sun", "X. Tang"]
year: 2013
url: https://people.csail.mit.edu/kaiming/publications/pami12guidedfilter.pdf
created: 2027-01-02
relevant_atlas_pages: [integral-image, convolution, image-gradient]
---

Cache edition note: the cached PDF (13 pages, running head "IEEE Transactions on Pattern Analysis and Machine Intelligence, vol. 35, no. X, XXXXXXX 2013", DOI 10.1109/TPAMI.2012.213, published online 1 October 2012) is a pre-issue version. Page numbers below are its printed numbers 1-13. The paper has no appendix; the only proof is inline (§3.3, §3.7). Bracketed numbers such as [1] are the paper's own reference numbers; [1] is Tomasi and Manduchi 1998.

# Setting

A linear translation-variant filter with a guidance image $I$, a filtering input $p$ and an output $q$ (§3, p. 3):

$$
q_i = \sum_j W_{ij}(I)\, p_j \tag{1}
$$

$i, j$ are pixel indices; the kernel depends on $I$ and not on $p$, so the filter is linear in $p$. $I$ and $p$ are given by the application and may be identical (self-guided). The reference kernel of this class is the joint bilateral filter [14], written as

$$
W^{bf}_{ij}(I) = \frac{1}{K_i} \exp\!\left(-\frac{\|\mathbf x_i - \mathbf x_j\|^2}{\sigma_s^2}\right) \exp\!\left(-\frac{\|I_i - I_j\|^2}{\sigma_r^2}\right) \tag{2}
$$

with $K_i$ normalising the weights to sum to 1. The exponents have no factor $\tfrac12$, unlike the Gaussians of tomasi1998-bilateral-filter (derived: a $\sigma$ here equals $\sqrt2$ times the $\sigma$ there). Implicit weighted-average filters solve $\mathrm A\mathrm q = \mathrm p$ (Eq. 3), with $\mathrm A$ depending only on $I$.

Gray-level range: the input of Fig. 2 "is scaled in $[0, 1]$" (p. 5). The paper does not repeat this for the other figures.

Noise model: only the decomposition $q_i = p_i - n_i$, where $n$ is "some unwanted components" such as noise or textures (Eq. 5). No statistical noise model.

# Core idea

Assume the output is a linear function of the guide in every small window, fit the two coefficients of each window by ridge regression of $p$ on $I$, and average the coefficients of all windows that cover a pixel (§3.1). The output then follows the edges of $I$. Every sum over a window is a box mean and the rest is per-pixel arithmetic, so the exact filter costs a time linear in the number of pixels, whatever the window radius (§4).

# Claimed contributions

No enumerated list. The paper's statements (abstract, §1, §6):

- C1: "a novel explicit image filter called guided filter", derived from a local linear model (abstract).
- C2: edge-preserving smoothing "like the popular bilateral filter", but without gradient reversal artifacts (abstract, §1).
- C3: transfer of the structure of the guide to the output, enabling dehazing and guided feathering (abstract, §3.6).
- C4: "a fast and nonapproximate linear time algorithm, regardless of the kernel size and the intensity range"; "one of the fastest edge-preserving filters" (abstract). Typically 40 ms per megapixel for gray-scale filtering on a CPU (§1).

# Definition (§3.1, pp. 3-4)

Local linear model in a square window $\omega_k$ of radius $r$ centred at pixel $k$:

$$
q_i = a_k I_i + b_k, \qquad \forall i \in \omega_k \tag{4}
$$

with $(a_k, b_k)$ constant in the window. Hence $\nabla q = a \nabla I$: $q$ has an edge only if $I$ has one. Constraint from the input:

$$
q_i = p_i - n_i \tag{5}
$$

Cost in the window (linear ridge regression [51], [52]):

$$
E(a_k, b_k) = \sum_{i \in \omega_k} \left( (a_k I_i + b_k - p_i)^2 + \epsilon\, a_k^2 \right) \tag{6}
$$

$\epsilon$ penalises large $a_k$. Closed-form solution:

$$
a_k = \frac{\frac{1}{|\omega|}\sum_{i\in\omega_k} I_i p_i - \mu_k \bar p_k}{\sigma_k^2 + \epsilon} \tag{7}
$$

$$
b_k = \bar p_k - a_k \mu_k \tag{8}
$$

$\mu_k$, $\sigma_k^2$: mean and variance of $I$ in $\omega_k$; $|\omega|$: number of pixels in the window; $\bar p_k = \frac1{|\omega|}\sum_{i\in\omega_k} p_i$. Derived: $|\omega| = (2r+1)^2$ inside the image. Because $\epsilon a_k^2$ is inside the sum of Eq. 6, $\epsilon$ is compared with the variance and does not depend on the window size.

## Output averaging

A pixel lies in all windows that cover it, and Eq. 4 gives a different value in each. The values are averaged:

$$
q_i = \frac{1}{|\omega|} \sum_{k | i \in \omega_k} (a_k I_i + b_k) \tag{9}
$$

and, by the symmetry of the box window,

$$
q_i = \bar a_i I_i + \bar b_i \tag{10}
$$

with $\bar a_i = \frac1{|\omega|}\sum_{k\in\omega_i} a_k$, $\bar b_i = \frac1{|\omega|}\sum_{k\in\omega_i} b_k$. After averaging $\nabla q$ is no longer a scaling of $\nabla I$; since $\bar a$, $\bar b$ are mean-filtered, their gradients are expected to be much smaller than those of $I$ near strong edges, so $\nabla q \approx \bar a \nabla I$. The paper calls Eqs. 7, 8 and 10 the definition of the guided filter. It notes that averaging overlapping windows is popular in denoising [53] and is a building block of BM3D [54].

# Meaning of $\epsilon$ and $r$ (§3.2, p. 4)

Self-guided case $I \equiv p$:

$$
a_k = \frac{\sigma_k^2}{\sigma_k^2 + \epsilon}, \qquad b_k = (1 - a_k)\,\mu_k
$$

(both printed in the text). With $\epsilon = 0$, $a_k = 1$, $b_k = 0$ (derived: undefined where $\sigma_k^2 = 0$).

- High variance, $\sigma_k^2 \gg \epsilon$: $a_k \approx 1$, $b_k \approx 0$.
- Flat patch, $\sigma_k^2 \ll \epsilon$: $a_k \approx 0$, $b_k \approx \mu_k$.

So a pixel in the middle of a high-variance area keeps its value, and one in a flat area becomes the average of the nearby pixels. $\epsilon$ is the threshold between the two, and is likened to the range variance $\sigma_r^2$ of the bilateral filter. In a flat region the guided filter is a cascade of two box mean filters of radius $r$, which approximates a Gaussian. The paper therefore sets up "empirically" a correspondence $r \leftrightarrow \sigma_s$, $\epsilon \leftrightarrow \sigma_r^2$. These are the $\sigma$ of Eq. 2, without the factor $\tfrac12$ (derived: in the convention of tomasi1998-bilateral-filter, $\sigma_d = r/\sqrt2$ and $\sigma_r = \sqrt{\epsilon/2}$). Derived: the widths do not match exactly; two box means of radius $r$ have a standard deviation of $\sqrt{2r(r+1)/3}$ per axis, 6.9 pixels at $r = 8$, against $8/\sqrt2 = 5.7$ for $\sigma_s = 8$.

Fig. 2 (p. 5), cat image in $[0,1]$, self-guided: "PSNR" in dB between the guided and the bilateral result at corresponding parameters. The bilateral result is not ground truth (footnote 2), and no peak value is printed.

| | $r=2$ | $r=4$ | $r=8$ |
|---|---|---|---|
| $\epsilon = 0.1^2$ | 39.38 | 38.25 | 37.23 |
| $\epsilon = 0.2^2$ | 38.11 | 37.78 | 37.09 |
| $\epsilon = 0.4^2$ | 38.09 | 39.04 | 37.72 |

The text says results are often considered visually insensitive at PSNR $\ge 40$ dB [18]; all nine values are below 40 dB.

# Filter kernel (§3.3, pp. 4-6)

$a_k$ and $b_k$ are linear in $p$, so the filter has the form of Eq. 1 with

$$
W_{ij}(I) = \frac{1}{|\omega|^2} \sum_{k:(i,j)\in\omega_k} \left( 1 + \frac{(I_i - \mu_k)(I_j - \mu_k)}{\sigma_k^2 + \epsilon} \right) \tag{11}
$$

Proof: $W_{ij} = \partial q_i / \partial p_j$ with $q_i = \frac1{|\omega|}\sum_{k\in\omega_i}(a_k(I_i - \mu_k) + \bar p_k)$ (Eqs. 12-16). The paper states $\sum_j W_{ij}(I) \equiv 1$, so no extra normalisation is needed.

- Ideal step edge (Fig. 3): $I_i - \mu_k$ and $I_j - \mu_k$ have the same sign on the same side and opposite signs across, so the bracket is much smaller, close to zero, across the edge: such pixels are almost not averaged.
- Flat patch $\sigma_k^2 \ll \epsilon$: $W_{ij} \approx \frac1{|\omega|^2}\sum_{k:(i,j)\in\omega_k} 1$, an LTI low-pass (cascade of two mean filters).
- Fig. 4: like the bilateral kernel, near-zero weights across a step; low-pass in textured and constant patches. Settings: step edge $r = 7$, $\epsilon = 0.1^2$ (bilateral $\sigma_s = 7$, $\sigma_r = 0.1$); texture and constant patch $r = 8$, $\epsilon = 0.2^2$ ($\sigma_s = 8$, $\sigma_r = 0.2$).

Derived: "weighted average" does not mean nonnegative weights. The bracket is negative when $(I_i-\mu_k)(I_j-\mu_k) < -(\sigma_k^2+\epsilon)$, for instance for two opposite outliers in an otherwise constant window. A 1-D run with $r = 3$, $\epsilon = 10^{-3}$, guide zero except $+1$ and $-1$ two samples apart, gave a kernel entry of about $-0.25$ between the two (this note's own run).

## Gaussian guided filter (§3.3, p. 6)

The box window makes the kernel rotationally asymmetric, slightly biased to the x/y axes. Remedy: weights $w_{ik} = \exp(-\|\mathbf x_i - \mathbf x_k\|^2/\sigma_g^2)$ in the cost,

$$
E(a_k, b_k) = \sum_{i\in\omega_k} w_{ik}\left( (a_k I_i + b_k - p_i)^2 + \epsilon a_k^2 \right) \tag{17}
$$

computed by replacing every $f_{mean}$ of Algorithm 1 by a Gaussian filter, with $\sigma_g = \sigma_s/\sqrt2$ to match the bilateral filter in constant regions (footnote 3). Because "the original guided filter is always good enough" in practice, all remaining experiments use the box version. With a recursive Gaussian [58] it is also $O(N)$ but costs 15 operations against two per pixel per x/y direction (§4, p. 10).

# Gradient preservation (§3.4, p. 6; Figs. 5-7)

Detail enhancement: base layer $q$ = smoothed input, detail layer $d = p - q$; the enhanced signal is the boosted detail layer plus the base layer [15]. The bilateral filter at an edge pixel with few similar neighbours averages a group of pixels unreliably and, at an abrupt edge, with bias; the filtered value overshoots towards sharpening, so where $\partial_x p > 0$, $\partial_x q > \partial_x p$ and $\partial_x d < 0$: the detail gradient is reversed. The paper says this "cannot be safely avoided by tuning parameters".

Guided filter, argument of the paper:

- Patch-wise model (Eq. 4), self-guided: $a_k = \sigma_k^2/(\sigma_k^2+\epsilon) < 1$ and $b_k$ constant, so $\partial_x q = a_k\partial_x p$ and $\partial_x d = (1-a_k)\partial_x p$ have the same sign. Reversal is ruled out.
- Overlapping model (Eq. 9): $\partial_x q = \bar a\,\partial_x p + p\,\partial_x \bar a + \partial_x \bar b$; since $\bar a$, $\bar b$ are low-pass maps, $\partial_x q \approx \bar a\,\partial_x p$ and the conclusion is "still approximately true". "In practice, we do not observe the gradient reversal artifacts in all experiments."

Fig. 6 (clean edge, height 1, slope over 20 pixels): $r = 30$, $\epsilon = 0.15^2$; bilateral $\sigma_s = 30$, $\sigma_r = 0.15$. The guided kernel of an edge pixel gives "some small but essential weights" to the weaker side.

Derived: the guarantee is exact only for Eq. 4. This note's own 1-D self-guided runs on monotone ramps of height 1 showed no ramp sample with $\partial_x q > \partial_x p$ for the Fig. 6 setting (20 samples, $r=30$, $\epsilon = 0.15^2$), and up to $\partial_x q / \partial_x p \approx 1.047$ on 10 of 20 ramp samples with $r = 8$, $\epsilon = 0.01$. With a detail boost of 5 the enhanced ramp stayed monotone in both runs, while the bilateral filter at the Fig. 6 setting had 14 of 20 samples with $\partial_x q > \partial_x p$, a ratio up to 1.65, and a falling section in the enhanced ramp.

The Domain Transform filter [38] also shows gradient reversal (Fig. 7); the paper attributes this to its derivation from the 1-D bilateral kernel.

# Colour images (§3.5, pp. 6-7)

Multichannel input $p$: filter each channel independently. Multichannel guide:

$$
q_i = \mathbf a_k^T \mathbf I_i + b_k, \qquad \forall i\in\omega_k \tag{18}
$$

$$
\mathbf a_k = (\Sigma_k + \epsilon U)^{-1}\left( \frac1{|\omega|}\sum_{i\in\omega_k} \mathbf I_i p_i - \boldsymbol\mu_k \bar p_k \right) \tag{19}
$$

$$
b_k = \bar p_k - \mathbf a_k^T \boldsymbol\mu_k \tag{20}
$$

$$
q_i = \bar{\mathbf a}_i^T \mathbf I_i + \bar b_i \tag{21}
$$

$\mathbf I_i$, $\mathbf a_k$ are $3\times1$; $\Sigma_k$ is the $3\times3$ covariance of $\mathbf I$ in $\omega_k$; $U$ the $3\times3$ identity. The symmetric inverse takes about 30 operations per matrix (footnote 4). A colour guide preserves edges that are not distinguishable in gray-scale; with the gray version Fig. 8 shows halos. It is called essential for matting/feathering and dehazing, since the local linear model is more likely to hold in RGB than in gray [10].

# Structure transfer (§3.6, p. 7; Figs. 9, 10)

Since $q = aI + b$ locally, structure of $I$ appears in $q$ even if $p$ is smooth. "Guided feathering": a rough binary mask (from graph cut or other segmentation) is $p$, the colour image is $\mathbf I$, the output resembles an alpha matte near boundaries. Fig. 10: guided $r = 60$, $\epsilon = 0.01^2$; joint bilateral $\sigma_s = 60$, $\sigma_r = 0.01$; domain transform $\sigma_s = 60$, $\sigma_r = 0.5$. Observation: the guided filter recovers the hair, the bilateral filter may lose thin structures (pixel-wise colour difference against a patch-wise model), the domain transform filter only smooths.

# Relation to the matting Laplacian (§3.7, pp. 7-8)

The closed-form matting of [10] is also derived from a local linear model but seeks a global optimum instead of a local one per window. It minimises

$$
E(\mathrm q) = (\mathrm q - \mathrm p)^T \Lambda (\mathrm q - \mathrm p) + \mathrm q^T \mathrm L \mathrm q \tag{22}
$$

($\mathrm q$: alpha matte, $N\times1$; $\mathrm p$: constraint such as a trimap; $\mathrm L$: $N\times N$ matting Laplacian; $\Lambda$: diagonal constraint weights), solved by $(\mathrm L + \Lambda)\mathrm q = \Lambda \mathrm p$ (Eq. 23). Elements, as written in this paper:

$$
\mathrm L_{ij} = \sum_{k:(i,j)\in\omega_k}\left( \delta_{ij} - \frac1{|\omega|}\left( 1 + \frac{(I_i-\mu_k)(I_j-\mu_k)}{\sigma_k^2+\epsilon} \right) \right) \tag{24}
$$

$$
\mathrm L_{ij} = |\omega|\,(\delta_{ij} - W_{ij}) \tag{25}
$$

that is $\mathrm L = |\omega|(\mathrm U - \mathrm W)$ with $\mathrm U$ the identity (Eq. 27). Claim, proved "following the strategy in [43]" (Elad, who showed that the bilateral filter is one Jacobi iteration, §2.2): the guided output is one Jacobi iteration for (22), $q_i \approx \sum_j W_{ij}(I)\, p_j$ (Eq. 26). With $\mathrm W = \mathrm W_d + \mathrm W_o$ (diagonal, off-diagonal) and initial guess $\mathrm p$:

$$
\mathrm q \approx \left( \mathrm U - \mathrm W_d + \frac{\Lambda}{|\omega|} \right)^{-1} \left( \mathrm W - \mathrm W_d + \frac{\Lambda}{|\omega|} \right) \mathrm p \tag{29}
$$

Choosing $\Lambda = |\omega| \mathrm W_d$, that is

$$
\Lambda_{ii} = \frac1{|\omega|}\sum_{k\in\omega_i}\left(1 + \frac{(I_i-\mu_k)^2}{\sigma_k^2+\epsilon}\right) \tag{30}
$$

reduces (29) to $\mathrm q \approx \mathrm W\mathrm p$ (Eq. 31). The paper says the expectation of $\Lambda_{ii}$ is 2, so the constraint is soft. A second relation through conjugate gradient is in [55].

Derived: the identity with one Jacobi iteration holds for this particular $\Lambda$, computed from the guide, not for arbitrary trimap weights. The value 2 corresponds to $\epsilon \to 0$; with $\epsilon > 0$ the second term is on average below 1.

# Algorithm (§3.1, p. 4; §4, pp. 8-9)

**Algorithm 1** (gray guide; $f_{mean}$ is a mean filter of window radius $r$; `.*` and `./` are element-wise):

1. $\text{mean}_I = f_{mean}(I)$, $\text{mean}_p = f_{mean}(p)$, $\text{corr}_I = f_{mean}(I .\!* I)$, $\text{corr}_{Ip} = f_{mean}(I .\!* p)$
2. $\text{var}_I = \text{corr}_I - \text{mean}_I .\!* \text{mean}_I$, $\text{cov}_{Ip} = \text{corr}_{Ip} - \text{mean}_I .\!* \text{mean}_p$
3. $a = \text{cov}_{Ip} ./ (\text{var}_I + \epsilon)$, $b = \text{mean}_p - a .\!* \text{mean}_I$
4. $\text{mean}_a = f_{mean}(a)$, $\text{mean}_b = f_{mean}(b)$
5. $q = \text{mean}_a .\!* I + \text{mean}_b$

**Box filter.** The unnormalised box filter is $O(N)$ by integral images [57] or by a moving sum, separably in x and y. **Algorithm 2** (1-D moving sum of radius $r$):

$$
s_0 = \sum_{i=0}^{r} p_i, \qquad s_i = s_{i-1} + p_{i+r} - p_{i-r-1}
$$

Per the text, either method takes two operations per pixel along each direction, and $f_{mean}$ takes per pixel five additions/subtractions and one division (to normalise). The colour-guide version is computed "in a similar $O(N)$ time manner". The algorithm is nonapproximate and applies to any intensity range.

**Number of mean filters (Table 1, p. 9).** $d_I$, $d_p$: channels of $I$ and $p$.

| Case | Example | Mean filters | Running time (ms/Mp) |
|---|---|---|---|
| $d_I=1$, $d_p=1$ | flash/no-flash (gray) | 6 | 60 |
| $d_I=3$, $d_p=1$ | feathering/matting, dehazing | 17 | 140 |
| $d_I=3$, $d_p=3$ | flash/no-flash (colour) | 33 | 300 |
| $d_I=3$, $d_p=K$ | stereo [23] | $9+8K$ | about $100+70K$ (about 1200 if $K=16$) |
| $I\equiv p$, $d_p=1$ | smoothing (gray) | 4 | 40 |
| $I\equiv p$, $d_p=3$ | smoothing (colour) | 18 | 150 |

**Joint upsampling variant (§5, p. 11).** Guide at two scales, input at the coarse scale only: compute $a$ and $b$ by Eqs. 7-8 at the coarse scale, bilinearly upsample them to the fine scale "(replacing the mean filter on $a$ and $b$)", and output $q = aI + b$ with the fine-scale guide.

# Running times (all that the paper reports)

Hardware and setting for the paper's own measurements: PC with an Intel Core i7 3.0 GHz CPU and 8 GB RAM, C++, single core, no SIMD "unless specified" (§4, p. 9). A mean filter takes about 5-7 ms/Mp. Table 1 above is from this setting.

Gray-scale filtering (Table 2, p. 9). † reported by the authors of the method, hardware not given here. $B$: number of histogram bins or range samples.

| Method | ms/Mp |
|---|---|
| Porikli [18], $B=32$ † | 155 |
| Porikli [18], $B=64$ † | 310 |
| Porikli + moving histogram [56] + SSE, $B=32$ | 40 |
| Porikli + [56] + SSE, $B=64$ | 80 |
| Yang [19], $B=4$, box spatial | 65 |
| Yang [19], $B=8$, box spatial (authors' public code) | 120 |
| Yang [19], $B=8$, Gaussian spatial | 1000 |
| Guided filter | 40 |

Integral histograms need $6B$ operations per pixel to build, the moving histogram $2B+2$. The paper calls its combination of [18] and [56] an unpublished state of the art of bilateral filtering.

Colour filtering (Table 3, p. 9): Gaussian kd-tree [20] over 10,000 †; Permutohedral Lattice [21] at least 1,000 †; Domain Transform NC [38] 160 † and RF 60 †; guided 300 ($I\neq p$) and 150 ($I\equiv p$).

Applications (§5, pp. 10-11); the paper gives no separate hardware statement for these:

- Guided feathering of a 6-megapixel image: under 1 s, as Photoshop CS4 "Refine Edge"; closed-form matting about two minutes.
- Haze removal, 600×400 image: about 40 ms, against 10 s with the matting Laplacian as in [11].
- Joint upsampling: joint bilateral upsampling 180 ms per output megapixel in the authors' implementation (2 s/Mp reported in [31]); guided about 20 ms/Mp.

Other: implicit (optimisation-based) filters take at least a few seconds for one megapixel [41], [8] (§2.2). Brute-force bilateral filtering is $O(Nr^2)$ (§2.1).

# Application settings (§5)

| Figure | Task | Guided filter | Comparison settings |
|---|---|---|---|
| 12 | detail enhancement, detail layer ×5 | $r=16$, $\epsilon=0.1^2$ | bilateral $\sigma_s=16$, $\sigma_r=0.1$ |
| 13 | HDR compression (base layer compressed) | $r=15$, $\epsilon=0.12^2$ | bilateral $\sigma_s=15$, $\sigma_r=0.12$ |
| 14 | flash/no-flash denoising | $r=8$, $\epsilon=0.2^2$ | joint bilateral $\sigma_s=8$, $\sigma_r=0.2$ |
| 15 | feathering | $r=60$, $\epsilon=10^{-6}$ | closed-form on a trimap from eroding and dilating the mask; Photoshop |
| 16 | haze removal (transmission refinement) | $r=20$, $\epsilon=10^{-3}$ | matting Laplacian [11] |
| 18 | halos | $r=16$, $\epsilon=0.4^2$ | bilateral $\sigma_s=16$, $\sigma_r=0.4$; WLS $\alpha=1.2$, $\lambda=5$ |

- Detail enhancement and HDR: the bilateral results show gradient reversal in the zoom-ins.
- Flash/no-flash: gradient reversal is visible near some edges in the joint bilateral result.
- Feathering: "visually comparable" with closed-form matting "in this short hair case". In general matting with a large fuzzy region, a better initial guess (colour sampling [59]) is needed; combined with global sampling the guided filter is called the best-performing filtering-based matting method on alphamatting.com (as of June 2012).
- Haze: a max filter is first applied to the raw dark-channel transmission map, to counteract the min filter of [11]; results are "visually similar" to the matting Laplacian.
- Joint upsampling (colourisation): visually comparable to joint bilateral upsampling.

Apart from the alphamatting.com ranking, all quality comparisons in §5 are visual. No denoising experiment with ground truth, MSE or PSNR.

# Assumptions

1. The wanted output is locally an affine function of the guide (Eq. 4). Hard: structure absent from $I$ cannot be kept beyond what $b$ carries.
2. $\epsilon$ separates the variance of unwanted fluctuation from the variance of edges to keep (§3.2). Soft.
3. For a colour guide, the local linear model holds better in RGB than in gray (§3.5).

# Failure regime

Stated limitations (§5 "Limitations", pp. 11-12; Fig. 18):

- Halos near some edges, a limitation it shares with other explicit filters. "Halos" are unwanted smoothing of edges, "gradient reversal" unwanted sharpening; the paper separates them because their causes differ.
- Halos are unavoidable for local filters forced to smooth some edges: when strong texture is to be smoothed, weaker edges are smoothed too, and guided and bilateral filters concentrate the blur near them.
- Global optimisation filters (WLS [8]) distribute the blur and suppress halos, at the price of global intensity shifting.

Derived (not discussed by the paper): in the self-guided case noise next to a strong edge is kept, because every window that contains the edge has $a_k$ near 1. On a unit step with noise $\sigma = 0.1$ and $r = 5$, $\epsilon = 0.2^2$, this verification's run left a noise level of 0.022 away from the edge and 0.070 in the eight columns at the edge; the bilateral filter with $\sigma_s = 5$, $\sigma_r = 0.2$ left 0.037 and 0.038.

Also stated: the box window gives a slightly axis-biased kernel (§3.3); gray guidance gives halos where the edge is visible only in colour (Fig. 8).

# Numerical sensitivity

- Derived: $\epsilon$ is in squared units of the guide. The values above are of the form for intensities in $[0,1]$ (stated for Fig. 2 only); for a 0-255 guide the same behaviour needs $255^2\epsilon$.
- Derived: a gray image replicated into three guide channels is not equivalent to the gray guide at the same $\epsilon$; Eqs. 19-21 then equal the gray filter with $\epsilon/3$.
- Derived: $\text{var}_I$ and $\text{cov}_{Ip}$ are differences of two nearby means, and integral images or running sums accumulate large totals, so the working precision matters, most for small $\epsilon$ such as $10^{-6}$. The paper says nothing on precision.

# Difference to the ECCV 2010 version

"A preliminary version of this paper was published in ECCV '10 [22]" (§1, p. 2). The paper does not list what is new or changed. It mentions applications of the filter that appeared since [22]: real-time stereo cost filtering [23], [24], optical flow, interactive segmentation, saliency, illumination rendering (§1), and compares with the Domain Transform filters published after [22] (§4). The ECCV version was not compared for this note.

# Applicability

- Use when: edge-preserving smoothing or joint filtering is needed in time independent of the radius, without range quantisation; structure of a guide is to be transferred to a rough map (matte, transmission, upsampled channel).
- Don't use when: strong texture must be removed while weaker edges stay without halos (§5).
- Compared against: (joint) bilateral filter, Porikli and Yang $O(N)$ bilateral filters, Gaussian kd-tree, Permutohedral Lattice, Domain Transform, WLS, matting Laplacian.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| tomasi1998-bilateral-filter | "can be used as an edge-preserving smoothing operator like the popular bilateral filter [1], but it has better behaviors near edges" (abstract) | compared_with | high | Peer practitioner choice. Tomasi 1998 is the older paper and would host the "When to choose" section. "Better" rests on gradient reversal (§3.4) and speed (§4); the paper also says halos are common to both (§5). |
| integral-image | the unnormalised box filter is computed "using the integral image technique [57] or a simple moving sum method" (§4) | none (prerequisite candidate) | high | [57] is Crow 1984. One of two options. |
| Aurich and Weule [12], Smith and Brady (SUSAN) [13] (not registered) | the bilateral filter, "independently proposed in [12], [13], and [1] and later generalized in [14]" (§1) | none (no id) | high | Attribution for the bilateral filter page. |
| perona1990-anisotropic-diffusion | "The pioneer work of anisotropic diffusion [7] uses the gradients of the filtering image itself to guide a diffusion process" (§1) | none | medium | Background only, no experiment. |
| rudin1992-total-variation | TV filters listed among nonaverage filters, which "are often computationally expensive" (§2.3) | none | medium | Text only. |
| dabov2007-bm3d | averaging overlapping windows "is a building block of the very successful BM3D algorithm" (§3.1) | none | high | Shared technique, not lineage. |
| matting Laplacian, Levin et al. [10] (not registered) | "closely related to the matting Laplacian matrix" (§2.2, §3.7) | none (no id) | high | One Jacobi iteration for Eq. 22 with a particular $\Lambda$. |
| WLS [8], Domain Transform [38], joint bilateral [14] (not registered) | compared in Figs. 7, 10, 14, 18 | none (no id) | high | |

# Connections

- Builds on: the local linear model used in super-resolution [50], matting [10] and dehazing [11]; ridge regression [51], [52]; integral images (crow1984-summed-area).
- Related: tomasi1998-bilateral-filter.
- Enables (per the paper): cost-volume filtering for stereo [23], feathering, dehazing.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. "A public Matlab code is available in [22]" (§4, p. 9): [22] is the ECCV paper; the code is reference [27].
2. "five addition/subtraction operations" per pixel for $f_{mean}$, right after "either method takes two operations per pixel along each x/y direction" (§4, p. 8). Derived: a moving sum takes $2+2 = 4$; an integral image takes 2 to build and 3 to query, 5.
3. Fig. 8 caption: the edge "is not undistinguishable in gray-scale"; the meaning is "not distinguishable" (§3.5 text).
4. In Eq. 15 the summation index $i$ over $\omega_k$ reuses the letter of the output pixel $q_i$ (notation).
5. The Fig. 2 PSNR values are all below the 40 dB the text quotes as the level of visual insensitivity (§3.2). Not an error, but the text does not say they fall short.
6. §3.4 defines the enhanced signal as the boosted detail layer plus the base layer, and a paragraph later says the detail layer is "recombined with the input signal". The two differ: $q + m d$ against $p + m d$.
7. Fig. 16: the caption gives (d) to the matting Laplacian and (e) to the image recovered with (c); the labels inside the figure say the reverse.

# Not stated

- Border handling: windows at the image border, and the divisor of the mean filter there. Algorithm 2 prints sums with indices that leave the signal. Derived: truncating the window and dividing by the number of pixels inside it is one choice.
- Numeric precision and data types.
- A rule for choosing $\epsilon$ or $r$ from a noise level; any noise estimation.
- MSE or PSNR against ground truth.
- The intensity range for figures other than Fig. 2.
- Hardware for the application timings of §5, and for the numbers marked †.
- Whether $a$ and $b$ are averaged at the coarse scale before upsampling beyond the parenthesis quoted above.
- The changes with respect to the ECCV 2010 version.

# Atlas update plan

A guided filter page is warranted: a distinct method with a compact closed form (Eqs. 4-11) on no current page. The relation to the bilateral filter is a proposal above, not confirmed, so no `Relations:` line is recorded.

## NEW: guided-filter
Type: algorithm
Category: image formation (denoising)
Primary source: this paper
- Goal: filter $p$ under a guide $I$ with edge preservation, in time independent of $r$.
- Algorithm: Eqs. 4, 6-10; kernel Eq. 11; colour guide Eqs. 18-21.
- Implementation: Algorithm 1 with box means; border rule as an implementation choice; $\epsilon$ tied to the intensity range; cost table (Table 1) with its hardware.
- Remarks: meaning of $r$ and $\epsilon$; gradient reversal argument exact per patch and approximate after averaging; halos; Gaussian window variant; matting Laplacian; structure transfer; joint upsampling.
- References: this paper; `tomasi1998-bilateral-filter`.

## UPDATE: integral-image
Section: where it appears (optional)
- One sentence: box means of the guided filter, by integral image or moving sum (§4).

# Provenance

- Abstract, introduction, ECCV statement, 40 ms/Mp: pp. 1-2. Related work: §2, pp. 2-3.
- Eqs. 1-3: §3, p. 3. Eqs. 4-6: §3.1, p. 3. Eqs. 7-10, Algorithm 1: pp. 3-4.
- $\epsilon$, $r$, PSNR table: §3.2, p. 4; Fig. 2, p. 5.
- Eqs. 11-16: §3.3, pp. 4-5; Figs. 3-4, pp. 5-6. Eq. 17: p. 6.
- Gradient preservation: §3.4, p. 6; Figs. 5-7, p. 7. Colour: §3.5, Eqs. 18-21, p. 6; Fig. 8, p. 7. Structure transfer: §3.6, p. 7; Fig. 10, p. 8.
- Matting Laplacian: §3.7, Eqs. 22-31, pp. 7-8.
- Box filter, Algorithm 2, Tables 1-3, timings: §4, pp. 8-10.
- Applications: §5, pp. 10-11; Figs. 11-17. Limitations: pp. 11-12; Fig. 18. Conclusion: §6, pp. 11-12.
