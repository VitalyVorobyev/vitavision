---
paper_id: tomasi1998-bilateral-filter
title: "Bilateral Filtering for Gray and Color Images"
authors: ["C. Tomasi", "R. Manduchi"]
year: 1998
url: https://users.soe.ucsc.edu/~manduchi/Papers/ICCV98.pdf
created: 2027-01-02
relevant_atlas_pages: [convolution, kinectfusion]
---

Cache edition note: the cached PDF has 8 pages, headed "Proceedings of the 1998 IEEE International Conference on Computer Vision, Bombay, India". It prints no page numbers, so page numbers below are those of the file (pp. 1-8); pp. 6 and 8 hold Figs. 3-7 (p. 8 in colour). The paper has no appendix. Bracketed numbers such as [10] are the paper's own reference numbers.

# Setting

Edge-preserving smoothing of an image $\mathbf f(\mathbf x)$, gray-level or multiband; the output is $\mathbf h(\mathbf x)$ of the same kind (§2, p. 2). The method is stated for any function for which a distance in the domain and a distance in the range can be defined (§1, p. 2). The formulas are written for a continuous image with integrals over the whole plane. Gray levels in the discrete case are "typically an integer between 0 and 255" (§3, p. 3); the cat image of Fig. 3 has values 1 through 254 (§4, p. 4).

The motivation for averaging is that nearby pixels have similar signal values and mutually less correlated noise values, so noise is averaged away; the assumption of slow spatial variation fails at edges (§1, p. 1).

# Core idea

Weigh each neighbour by two factors: its geometric closeness to the centre pixel (domain) and its photometric similarity to the centre value (range). Normalise the product to one. In smooth regions the range factor is near one and the filter acts as a domain low-pass; across a sharp boundary the range factor suppresses the pixels of the other side (§2, p. 2). The filter is described as "noniterative, local, and simple" (abstract).

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "we propose a noniterative scheme for edge preserving smoothing that is noniterative and simple" (§1, p. 1, quoted as printed).
- C2: the scheme "allows explicit enforcement of any desired notion of photometric distance", which matters for colour images; with a joint distance over the three bands, separate-band colour artifacts "disappear" (§1, p. 1).
- C3: analysis of range filtering on its own as a gray-map transformation that compresses unimodal histograms (§3, pp. 3-4).
- C4: relative to Overton and Weymouth [10]: Gaussians, colour metrics, and an analysis of the interaction of range and domain components (§6, p. 7).

# Definitions (§2, p. 2)

## Domain filter

$$
\mathbf h(\mathbf x) = k_d^{-1}(\mathbf x) \int_{-\infty}^{\infty}\!\!\int_{-\infty}^{\infty} \mathbf f(\boldsymbol\xi)\, c(\boldsymbol\xi, \mathbf x)\, d\boldsymbol\xi \tag{1}
$$

$$
k_d(\mathbf x) = \int_{-\infty}^{\infty}\!\!\int_{-\infty}^{\infty} c(\boldsymbol\xi, \mathbf x)\, d\boldsymbol\xi \tag{2}
$$

$c$ is the geometric closeness of the neighbourhood centre $\mathbf x$ and a nearby point $\boldsymbol\xi$. Eq. 2 preserves the dc component of low-pass signals. For a shift-invariant filter $c$ depends only on $\boldsymbol\xi - \mathbf x$ and $k_d$ is constant.

## Range filter

$$
\mathbf h(\mathbf x) = k_r^{-1}(\mathbf x) \int_{-\infty}^{\infty}\!\!\int_{-\infty}^{\infty} \mathbf f(\boldsymbol\xi)\, s(\mathbf f(\boldsymbol\xi), \mathbf f(\mathbf x))\, d\boldsymbol\xi \tag{3}
$$

$$
k_r(\mathbf x) = \int_{-\infty}^{\infty}\!\!\int_{-\infty}^{\infty} s(\mathbf f(\boldsymbol\xi), \mathbf f(\mathbf x))\, d\boldsymbol\xi \tag{4}
$$

$s$ is the photometric similarity and operates on image values. $k_r$ depends on the image. $s$ is called unbiased if it depends only on the difference $\mathbf f(\boldsymbol\xi) - \mathbf f(\mathbf x)$. On its own the range filter uses no spatial arrangement; the paper says that combining intensities from the entire image "makes little sense".

## Bilateral filter

$$
\mathbf h(\mathbf x) = k^{-1}(\mathbf x) \int_{-\infty}^{\infty}\!\!\int_{-\infty}^{\infty} \mathbf f(\boldsymbol\xi)\, c(\boldsymbol\xi, \mathbf x)\, s(\mathbf f(\boldsymbol\xi), \mathbf f(\mathbf x))\, d\boldsymbol\xi \tag{5}
$$

$$
k(\mathbf x) = \int_{-\infty}^{\infty}\!\!\int_{-\infty}^{\infty} c(\boldsymbol\xi, \mathbf x)\, s(\mathbf f(\boldsymbol\xi), \mathbf f(\mathbf x))\, d\boldsymbol\xi \tag{6}
$$

## Gaussian case (§2.1, p. 3)

$$
c(\boldsymbol\xi, \mathbf x) = e^{-\frac12 \left(\frac{d(\boldsymbol\xi, \mathbf x)}{\sigma_d}\right)^2}, \qquad d(\boldsymbol\xi, \mathbf x) = \|\boldsymbol\xi - \mathbf x\|
$$

$$
s(\boldsymbol\xi, \mathbf x) = e^{-\frac12 \left(\frac{\delta(\mathbf f(\boldsymbol\xi), \mathbf f(\mathbf x))}{\sigma_r}\right)^2}, \qquad \delta(\boldsymbol\phi, \mathbf f) = \|\boldsymbol\phi - \mathbf f\|
$$

- $\delta$ may be the absolute pixel difference in the scalar case, "or, since noise increases with image intensity, an intensity-dependent version of it". No form of the intensity-dependent version is given.
- $\sigma_d$ is chosen from the desired amount of low-pass filtering: larger values combine more distant locations. If the image is scaled up or down, $\sigma_d$ must be adjusted accordingly.
- $\sigma_r$ sets how much pixel values are combined: "Loosely speaking", values much closer to each other than $\sigma_r$ are mixed and values much more distant are not. If the image is amplified or attenuated, $\sigma_r$ must be adjusted to leave results unchanged.
- The Gaussian range filter is unbiased (insensitive to additive intensity offsets) and shift-invariant.
- Convention: these exponents carry the factor $\tfrac12$. Later papers that use the filter write $e^{-t^2/\sigma^2}$ without it: he2013-guided-filter Eq. 2, newcombe2011-kinectfusion Eq. 2, buades2005-non-local-means Eq. 3. Derived: their $\sigma$ (or $\rho$, $h$) equals $\sqrt2$ times $\sigma_d$, $\sigma_r$ here.

## Step-edge illustration (§2, p. 2; Fig. 1, p. 3)

A 100-gray-level step with Gaussian noise of $\sigma = 10$ gray levels is filtered with $\sigma_r = 50$ gray levels and $\sigma_d = 5$ pixels. Fig. 1(b) shows the combined weights $c\,s$ on a 23×23 neighbourhood centred two pixels to the right of the step. The paper says $s$ is close to one on the same side and "close to zero" on the dark side, that the filter "essentially ignores the dark pixels", and that crisp edges are preserved. No numerical error is reported.

Derived: at a gray difference of 100 with $\sigma_r = 50$ the printed formula gives $s = e^{-2} \approx 0.135$. This note's own run (100×100 step at columns 0-49 = 0 and 50-99 = 100, noise $\sigma = 10$, no clipping, 23×23 window, mirrored border, $\sigma_d = 5$) gave, for column means, 11.2 in the last dark column and 88.3 in the first bright column with $\sigma_r = 50$, against 0.2 and 99.3 with $\sigma_r = 25$. Away from the step the standard deviation fell from 10 to about 0.8 ($\sigma_r = 50$) and about 1.6 ($\sigma_r = 25$). So the step of Fig. 1 stays sharp but its two edge columns move toward each other by roughly a tenth of the step height each. The window, border rule and random numbers are this run's choices, not the paper's.

# Range filtering alone: a histogram transformation (§3, pp. 3-4)

Written for black-and-white images; the paper says analogous results apply to multiband images. Let $\nu(\phi)$ be the frequency distribution of gray levels in the input (the histogram in the discrete case). "Simple manipulation, omitted for lack of space", turns Eqs. 3-4 into

$$
h = \int_0^{\infty} \phi\, \tau(\phi, f)\, d\phi, \qquad \tau(\phi, f) = \frac{s(\phi, f)\,\nu(\phi)}{\int_0^{\infty} s(\phi, f)\,\nu(\phi)\, d\phi} \tag{7}
$$

independently of the position $\mathbf x$. $\tau$ is nonnegative with unit integral. Stated result: range filtering merely transforms the gray map; the new value is the mean of the input histogram around the input level $f$, weighted by $s$ centred at $f$.

Second statement: "Range filtering compresses unimodal histograms." The argument: for $f$ on the rising flank, $s\nu$ is skewed to the right and $h > f$; on the other flank $h < f$ (Fig. 2(a), p. 5).

Derived, on the direction of the shift: $h > f$ left of the mode holds for a symmetric unimodal histogram (more generally when $\nu(f+t) \ge \nu(f-t)$ for all $t > 0$ left of the mode), not for every unimodal one. With a mode at 200, a Gaussian left side of standard deviation 80, a right side of standard deviation 3, and $\sigma_r = 10$, the level $f = 198$ (left of the mode) maps to $h \approx 193.4 < f$ (this note's own run).

Derived, on the compression itself: for the Gaussian $s$, $h'(f) = \mathrm{Var}_\tau(\phi)/\sigma_r^2$. For a log-concave $\nu$ this is at most 1, so the gray map never stretches differences; the skewed histogram above is log-concave and is still compressed (largest slope 0.985). A unimodal histogram with a narrow peak on a broad base can be stretched locally: $\nu = N_3 + 0.02\,N_{60}$ (unnormalised Gaussians of standard deviation 3 and 60 with the same centre) and $\sigma_r = 10$ give a slope of about 2.0 some 28 levels from the peak. The overall standard deviation still fell in every case run.

Local form (§3, p. 4): if $c$ is constant in a window and zero elsewhere, the bilateral filter is a range filter applied to the window, so it is a remapping of the gray map that differs from point to point. Similar considerations apply to other profiles such as the Gaussian. Fig. 2(b) shows the bimodal histogram of the noisy step before filtering and its two narrowed lobes after.

# Colour images (§1, pp. 1-2; §5, pp. 5, 7)

- Gray levels between two gray levels are gray levels, but between two colours lie other colours, for instance pinks and purples between blue and red. Low-pass filtering across colour edges therefore produces coloured bands and auras.
- Filtering R, G and B separately with an edge-preserving filter does not solve it: the intensity profiles across an edge differ between bands. In Fig. 6(c) separate bilateral filtering sharpens the pink band but does not shrink it. The text calls the result "an even more pronounced pink-purple band than in the original" but not widened as in the standard blur.
- The proposal: one bilateral filter on the three bands at once, with the photometric distance the Euclidean distance in CIE-Lab [16] (Wyszecki and Styles), where short distances "correlate strongly with human color discrimination performance". In the paper's words, "in a sense" the most natural type of filtering for colour images: only perceptually similar colours are averaged and perceptually important edges are preserved.
- Fig. 6(d): the pink band "has shrunk considerably, and no extraneous colors appear". The abstract: "no phantom colors along edges", and reduced phantom colours where they are in the original.

No conversion details are given (source RGB space, white point, illuminant), and no $\sigma_d$ or $\sigma_r$ for any colour experiment.

Derived: the output in Lab is a weighted mean of Lab vectors, so it lies in the convex hull of the window's colours. It can be a colour that no input pixel has; the weights keep it near the centre colour.

# Iteration (abstract; §5, p. 5; §6, p. 7)

The method is presented as noniterative. Fig. 7 shows one and five iterations on a colour image. One iteration "produces a much cleaner image" and "is probably sufficient for most image processing needs". Five iterations flatten colours considerably without blurring edges and give a cartoon-like appearance: shadows and edges are preserved, most shading is gone, and the paper says no "new" colors are introduced. Multiple iterations are useful "only when a cartoon-like image is desired as the output". §6 adds that a single iteration "drastically 'cleans' an image of noise and other small fluctuations, and preserves edges even when a very wide Gaussian is used for the domain component" (p. 7); §4 reports a hazy result at $\sigma_d = 10$, $\sigma_r = 100$. The paper does not state whether the range weights of a later iteration are taken from the previous output.

# Computational cost (§4, p. 5; §1, p. 2)

- The bilateral filter is "twice as expensive as a nonseparable domain filter of the same size". The range component depends nonlinearly on the image and is nonseparable. In §1 range filters are called "no more complex than standard nonseparable filters".
- Trick: precompute $s(\phi, f)$. In the Gaussian case with $n$ levels "there are $2n + 1$ possible values for $s$, one for each possible value of the difference $\phi - f$".
- No running time, image size or hardware is reported.

# Parameter values (all that the paper prints)

| Where | $\sigma_d$ (pixels) | $\sigma_r$ (gray levels) | Support / other |
|---|---|---|---|
| Fig. 1 (noisy step) | 5 | 50 | 23×23 shown for the weights; step 100, noise $\sigma = 10$ |
| Fig. 3 (cat detail) | 1, 3, 10 | 10, 30, 100, 300 | 12 combinations; image values 1-254 |
| Fig. 4(b) (still life) | 3 | 50 | not stated |
| Fig. 5(b) (cat) | not stated | not stated | |
| Fig. 2(c) (histograms of cat outputs) | 3 and 10 | 100 | |
| Fig. 6 (colour detail) | not stated | not stated | CIE-Lab in (d) |
| Fig. 7 (colour portrait) | not stated | not stated | 1 and 5 iterations |

The paper calls its parameter values "to some extent arbitrary", to be chosen by image properties and intended result; automatic design for a specific application "may be possible" (§7, p. 7).

# Observations on $\sigma_d$ and $\sigma_r$ (§4, p. 4; Fig. 3)

All on the cat detail, by visual judgement, no error measure.

- With $\sigma_r$ of 100 or 300, large against the image range, the range part has little effect for small $\sigma_d$ and the filter acts as a standard Gaussian.
- With $\sigma_r$ of 10 or 30 range filtering dominates perceptually, because edges are preserved.
- With $\sigma_d = 10$ detail removed at smaller $\sigma_d$ reappears, most clearly at $\sigma_r = 100$: the image is crisper than the one above it (at $\sigma_d = 3$) but hazy. The paper's explanation: such a broad Gaussian makes the filter essentially a range filter, which remaps values without losing detail and compresses the histogram.
- Thin structures (whiskers, "much thinner than the filter's window") stay crisp in Fig. 5(b).
- Fig. 4(b), (d): most fine texture is removed, contours stay crisp, and smooth shading is preserved because it is within the band of the domain filter.

# Assumptions

1. Signal varies slowly in space away from edges and noise is less correlated between neighbours than the signal (§1). Soft.
2. Edges to keep differ in value by an amount that is large against $\sigma_r$, and variations to remove are small against it (§2.1). Soft.
3. A meaningful distance between image values exists (Euclidean in CIE-Lab for colour) (§1, §5).

# Failure regime

The paper has no limitations section. It states:

- Range filtering without a domain term only remaps gray levels (§3).
- A very broad domain Gaussian turns the filter into essentially a range filter, with a hazy, histogram-compressed output (§4, p. 4).
- Bilateral filters are harder to analyse than domain filters because they are nonlinear (§7).

Derived (not discussed by the paper):

- The weights are computed from the noisy centre value, so an isolated outlier far from all neighbours (impulse noise) gets weights near zero for its neighbours and is left almost unchanged.
- Where an edge height is comparable to $\sigma_r$, values of the two sides are mixed (see the step run above).

# Numerical sensitivity

- $\sigma_r$ is in the units of the image values and $\sigma_d$ in pixels; both must be rescaled with the image (§2.1).
- Derived: $k(\mathbf x) \ge c(\mathbf x, \mathbf x)\, s(\mathbf f, \mathbf f) = 1$ in the discrete Gaussian case with the centre pixel included, so the normalisation cannot vanish.
- Derived: the integrals of Eqs. 2-6 run over an infinite plane; a discrete implementation must truncate the window, and the paper gives no truncation rule. Eq. 4 does not converge over an infinite plane for a constant image.

# Applicability

- Use when: noise or fine texture with small value differences has to be smoothed while large steps are kept, without solving a differential equation; colour images where a perceptual distance is wanted.
- Also named by the paper: picture "simplification" for image transmission, editing and retrieval (§4).
- Compared against: ordinary Gaussian low-pass (Fig. 6(b), Fig. 3 by description), separate-band bilateral filtering (Fig. 6(c)). Anisotropic diffusion, median and other edge-preserving filters are discussed in text only; there is no quantitative comparison with any of them.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| perona1990-anisotropic-diffusion | "Anisotropic diffusion [12, 14] is a popular answer"; diffusion methods solve partial differential equations "and are therefore inherently iterative" (§1) | compared_with (if a Perona-Malik page exists) | medium | [12] is Perona and Malik 1990; [14] is Sapiro and Ringach (colour). The comparison is a statement, not an experiment. |
| Overton and Weymouth 1979 [10] (not registered) | "the most closely related article", which "contains the idea of multiplying a geometric and a photometric term in the filter kernel" (§6) | none (no id) | high | Direct antecedent. It uses rational weights with slow decay, so only immediate neighbours and multiple iterations. The Gaussians here enforce what [10] calls "center pixel dominance". |
| Boult et al., G-neighbors [1] (not registered) | "G-neighbors are in a sense an extreme case of our method, in which a pixel is either counted or it is not" (§6) | none (no id) | high | Neighbours strictly adjacent, so iteration is needed. |
| median and K-means filters [3, 6, 9] (not registered) | "A common technique for preserving edges during smoothing is to compute the median" (§6) | none (no id) | high | Text only. |
| weighting schemes [4, 7, 15] (not registered) | average within a sliding window with weights from local differential or statistical measures (§6) | none (no id) | high | Includes Lee's local statistics filter [7] and the gradient inverse weighted scheme [15]. |

# Connections

- Builds on: Overton and Weymouth [10]; CIE-Lab colour space [16] (neither registered).
- Related, cited: perona1990-anisotropic-diffusion.
- Enables: the paper suggests other similarity metrics, oriented domain filters and a scale space in $\sigma_r$ (§7).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. "$2n + 1$ possible values" for $n$ gray levels (§4, p. 5). Derived: levels $0 \ldots n-1$ give differences $-(n-1) \ldots n-1$, which are $2n - 1$ values; $2n + 1$ fits levels $0 \ldots n$. With a Gaussian only $|\phi - f|$ matters, so $n$ values suffice.
2. "the normalized similarity function $k^{-1}s$ is close to one" in smooth regions (§2, p. 2). Derived: $s$ is close to one; $k^{-1}s$ is about $1/\int c$.
3. $s$ is written $s(\mathbf f(\boldsymbol\xi), \mathbf f(\mathbf x))$ in Eqs. 3-6, $s(\boldsymbol\xi, \mathbf x)$ in the Gaussian formula and $s(\phi, f)$ elsewhere (notation only).
4. $s$ is said to be "close to zero" on the dark side of the step (§2), while Fig. 1's parameters give 0.135 (derived, see the step illustration).
5. "Range filtering compresses unimodal histograms" (§3) is argued for any single-mode curve. Neither the direction argument nor local compression holds for all of them; see the two derived paragraphs above.
6. "a noniterative scheme for edge preserving smoothing that is noniterative and simple" (§1): repeated word.
7. The author of [10] is spelled "Weimouth" in §6 and "Weymouth" in the reference list.
8. §2 says that Fig. 1(b) shows "the similarity function"; the caption says combined weights $c\,s$. The plotted bell shape fits the caption.

# Not stated

- Window size or truncation radius of the domain kernel, except the 23×23 support shown for Fig. 1.
- Border handling.
- Data types and quantisation of the output.
- Any rule that sets $\sigma_r$ or $\sigma_d$ from the noise level; any estimate of the noise level.
- MSE, PSNR or any other quantitative quality measure.
- Running time and hardware.
- Parameters for Figs. 5(b), 6 and 7, and the window of Figs. 3 and 4.
- CIE-Lab conversion details and how the result is converted back.
- A recursive (updated-image) or synchronous rule for iteration.
- Earlier filters of the same form. The paper does not cite Aurich and Weule 1995, Smith and Brady (SUSAN) or Yaroslavsky 1985. He et al. 2013 (§1) say the filter was "independently proposed in [12], [13], and [1]" (the first two and this paper); Buades et al. 2005 (§2.4) call SUSAN and the bilateral filter more recent versions of the Yaroslavsky filter.

# Atlas update plan

A bilateral filter page is warranted: a distinct method with a compact core (Eqs. 5-6 and the Gaussian weights) that is on no current page. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: bilateral-filter
Type: algorithm
Category: image formation (denoising)
Primary source: this paper
- Goal: smooth an image while keeping edges, by a normalised average weighted by spatial closeness and value similarity.
- Algorithm: Eqs. 5-6 in discrete form (mark window truncation and border rule as implementation choices); Gaussian $c$ and $s$; units of $\sigma_d$ and $\sigma_r$.
- Implementation: lookup table over the value difference; window radius from $\sigma_d$ is a convention, not from the paper.
- Remarks: range filter alone is a gray-map transformation (Eq. 7); large $\sigma_d$ behaviour; CIE-Lab for colour against separate bands (Fig. 6); iteration (1 and 5); cost twice a nonseparable domain filter; no quantitative evaluation in the paper.
- References: this paper.

## UPDATE: kinectfusion
Section: none required
- The page already states its own bilateral equation from its source, which cites this paper as [27]. That equation has no factor $\tfrac12$ in the exponent. A link to the new page is optional.

## UPDATE: convolution
Section: where it appears (optional)
- One sentence: a bilateral filter is not a convolution, because its weights depend on the image values (§1, §4).

# Provenance

- Abstract, motivation, anisotropic diffusion: §1, pp. 1-2.
- Eqs. 1-6, step-edge description: §2, p. 2. Gaussian case, $\sigma_d$, $\sigma_r$, unbiasedness: §2.1, p. 3. Fig. 1: p. 3.
- Eq. 7, histogram compression: §3, pp. 3-4. Fig. 2: p. 5.
- Gray-level experiments, $\sigma$ observations, cost: §4, pp. 4-5. Figs. 3-4: p. 6.
- Colour: §5, pp. 5, 7. Figs. 5-7: p. 8.
- Related work: §6, pp. 5, 7. Conclusions: §7, p. 7.
