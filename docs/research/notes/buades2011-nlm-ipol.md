---
paper_id: buades2011-nlm-ipol
title: "Non-Local Means Denoising"
authors: ["A. Buades", "B. Coll", "J.-M. Morel"]
year: 2011
url: https://www.ipol.im/pub/art/2011/bcm_nlm/article.pdf
created: 2027-01-02
relevant_atlas_pages: [non-local-means]
---

Cache edition note: the cached PDF is the IPOL article, 5 pages printed as pp. 208-212 (Image Processing On Line, vol. 1, 2011; published 2011-09-13; CC BY-NC-SA). It has no appendix. The web page, source code and online demo the article points to were not read. Bracketed numbers such as [3] are the article's own reference numbers.

# Setting

Denoising of a single image. The article writes the formulas for a colour image $u = (u_1, u_2, u_3)$ and gives parameter tables for grey and for colour images (§2, Table 1). The motivation is noise from photon counting in the sensor, which digital corrections can amplify (§1, p. 208). $\sigma$ is "the standard deviation of the noise" (§2, p. 210). No noise model (additive, Gaussian, independent between pixels or channels) is stated, and no rule to estimate $\sigma$. The grey-value range is not stated; the $\sigma$ intervals of Table 1 reach 100, which fits a 0-255 scale (derived).

# Core idea

Each pixel is replaced by an average of pixels whose surrounding patches resemble its own patch, searched in a large window and not only among close neighbours (§1). The continuous form is (§1, p. 209)

$$
NLu(p) = \frac{1}{C(p)} \int f\big(d(B(p), B(q))\big)\, u(q)\, dq
$$

with $d$ a Euclidean distance between the patches centred at $p$ and $q$, $f$ a decreasing function and $C(p)$ the normalising factor. The authors call the name "non-local" somewhat misleading, since the search is still local, and say "semi-local" would have been more appropriate (§1). The article presents two implementations: pixelwise (the original presentation) and patchwise. The current online demo uses the patchwise one (§1).

# Pixelwise implementation (§2, pp. 209-210)

$$
\hat u_i(p) = \frac{1}{C(p)} \sum_{q \in B(p,r)} u_i(q)\, w(p,q), \qquad C(p) = \sum_{q \in B(p,r)} w(p,q), \qquad i = 1, 2, 3
$$

$B(p,r)$ is a square neighbourhood of $(2r+1) \times (2r+1)$ pixels centred at $p$, the research window. It is limited because of computation: $21 \times 21$ for small and moderate $\sigma$, $35 \times 35$ for large $\sigma$, to find more similar pixels.

**Distance** between the $(2f+1) \times (2f+1)$ colour patches:

$$
d^2\big(B(p,f), B(q,f)\big) = \frac{1}{3(2f+1)^2} \sum_{i=1}^{3} \sum_{j \in B(0,f)} \big(u_i(p+j) - u_i(q+j)\big)^2
$$

It is a mean squared difference over the patch offsets and the channels, with equal weight for every patch pixel. For one channel it is $d^2 = (2f+1)^{-2} \sum_j (u(p+j) - u(q+j))^2$ (derived). All three channels of a pixel are averaged with the same weights.

**Weights:**

$$
w(p,q) = \exp\!\left(-\frac{\max(d^2 - 2\sigma^2,\, 0)}{h^2}\right)
$$

$h$ is the filtering parameter, set depending on $\sigma$. Patches with a squared distance below $2\sigma^2$ get weight 1; larger distances decay with the exponential.

**Reference pixel:** the weight of $p$ itself is set to the maximum of the weights in $B(p,r)$. The article gives the reason: it avoids an excessive weight of the reference point; otherwise $w(p,p)$ would be 1 and a larger $h$ would be needed to reduce the noise. The maximum is over the pixels other than $p$ (derived; with $w(p,p) = 1$ included the rule would have no effect). Derived from the rule: when any weight is non-zero, the share of the reference value in the output is at most one half.

# Patchwise implementation (§3, p. 210)

For the patch $B = B(p,f)$:

$$
\hat B_i = \frac{1}{C} \sum_{Q = Q(q,f) \in B(p,r)} u_i(Q)\, w(B,Q), \qquad C = \sum_{Q = Q(q,f) \in B(p,r)} w(B,Q)
$$

with $w(B(p,f), B(q,f))$ formulated as in the pixelwise version. Every pixel then has $N^2 = (2f+1)^2$ estimates, which are averaged:

$$
\hat u_i(p) = \frac{1}{N^2} \sum_{Q = Q(q,f)\,|\, q \in B(p,f)} \hat Q_i(p)
$$

**Difference between the versions** (§3): the patchwise one gains PSNR, through the larger noise reduction of the aggregation, and reduces spurious noise oscillations near edges. The preservation of details "is not improved". No PSNR value is given.

# Parameters (§3.1 and Table 1, pp. 210-211)

Patch and research window grow with $\sigma$: a larger patch makes the comparison robust, a larger window finds more similar pixels. The filtering parameter is $h = k\sigma$. $k$ decreases as the patch grows, because for larger patches the distance of two pure-noise patches concentrates more around $2\sigma^2$.

Derived: for two disjoint patches of $n$ pixels of one channel with independent Gaussian noise on equal clean content, $d^2 = 2\sigma^2 \chi^2_n / n$, with mean $2\sigma^2$ and standard deviation $2\sigma^2 \sqrt{2/n}$.

Table 1 is captioned "Parameters of the patchwise implementation of the method".

**Grey:**

| $\sigma$ | Comparison patch | Research block | $h$ |
|---|---|---|---|
| $0 < \sigma \le 15$ | $3 \times 3$ | $21 \times 21$ | $0.40\sigma$ |
| $15 < \sigma \le 30$ | $5 \times 5$ | $21 \times 21$ | $0.40\sigma$ |
| $30 < \sigma \le 45$ | $7 \times 7$ | $35 \times 35$ | $0.35\sigma$ |
| $45 < \sigma \le 75$ | $9 \times 9$ | $35 \times 35$ | $0.35\sigma$ |
| $75 < \sigma \le 100$ | $11 \times 11$ | $35 \times 35$ | $0.30\sigma$ |

**Colour:**

| $\sigma$ | Comparison patch | Research block | $h$ |
|---|---|---|---|
| $0 < \sigma \le 25$ | $3 \times 3$ | $21 \times 21$ | $0.55\sigma$ |
| $25 < \sigma \le 55$ | $5 \times 5$ | $35 \times 35$ | $0.40\sigma$ |
| $55 < \sigma \le 100$ | $7 \times 7$ | $35 \times 35$ | $0.35\sigma$ |

No separate table is given for the pixelwise implementation. Using these values pixelwise is an extrapolation (derived).

# Examples and code (§4, pp. 208, 211)

Figure 1: a colour image with noise of $\sigma = 15$ and the denoised result, judged by eye ("able to remove the noise while keeping the fine structures and details"). No error value and no comparison with another method.

Source code: ANSI C / C/C++, with documentation and online demo. "Some of the files use algorithms possibly linked to patent [3]" (EP 1,749,278, 2007). These files are made available only as a scientific tool to verify the algorithm description; compilation, execution and redistribution may violate patent rights in certain countries, and the user has to determine which restrictions apply. The other files are under the GPL (p. 208).

# Claimed contributions

No enumerated list. The abstract states: "The paper presents two implementations of the method and displays some results" (p. 208). The method itself is cited to [1, 2].

# Assumptions

1. $\sigma$ is known (it enters the weights and $h$) (§2, §3.1).
2. The image holds pixels with similar patches inside the research window (§1). Soft.
3. The $2\sigma^2$ offset is the expected squared distance of equal clean patches only for zero-mean noise of variance $\sigma^2$, independent between the compared pixels (derived; not stated in this article).

# Failure regime

The article reports none.

# Numerical sensitivity

- $h$ belongs to this weight: mean squared distance, offset $2\sigma^2$, reference weight equal to the maximum, patchwise aggregation. Derived: with the offset removed and the reference weight 1, values of $h$ near $0.4\sigma$ leave the noise almost unchanged, since equal noisy patches already have an exponent near $-2\sigma^2/h^2 = -12.5$.
- Derived: if every weight underflows to zero, the maximum is zero and $C(p) = 0$. The article states no guard.
- The method is a single pass. There is no time step, iteration or stability limit.

# Applicability

- Use when: grey or colour images with noise of known standard deviation, $0 < \sigma \le 100$ (Table 1).
- Don't use when: not stated.
- Compared against: nothing. The two implementations are compared with each other (§3).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| buades2005-non-local-means | "This new filter is called non-local means [1, 2]" (§1) | none (same method) | n/a | [2] is the CVPR 2005 paper, [1] the 2006 journal article; this article is a description of the same method |

# Connections

- Builds on: `buades2005-non-local-means`.
- Enables: not stated.
- Refutes / supersedes: none.

Differences from `buades2005-non-local-means` (derived from the two texts): the 2005 paper weights the patch distance with a Gaussian kernel, here all patch pixels count equally; the 2005 weights have no $2\sigma^2$ offset and no special reference weight; the 2005 paper uses a $7 \times 7$ patch, a $21 \times 21$ window and $h = 10\sigma$ with an unstated kernel normalisation, here patch, window and $h$ depend on $\sigma$; the patchwise version and colour are new here.

# Suspected misprints and contradictions

1. Title block: "Submitted on 2011-00-00, accepted on 2011-00-00". Placeholder dates.
2. §1: the text introducing the versions says all pixels of the patch "have the same importance". This agrees with §2 and not with the Gaussian weighting of the 2005 paper, which the article does not mention.
3. §1, p. 209: the printed formula has one closing bracket too few in $f(d(B(p), B(q))$; the form above is balanced.
4. §2, on the pixelwise version, gives window sizes in the text, and Table 1 is captioned for the patchwise version; which $h$ the pixelwise version takes is not stated.

# Not stated

Noise model; grey-value range; estimation of $\sigma$; border handling of patches and research window; number of estimates for pixels near the border in the patchwise version; whether the maximum-weight rule for the reference applies to the reference patch in the patchwise version; whether $Q(q,f) \in B(p,r)$ asks for the centre $q$ or the whole patch inside the research window; guard for $C = 0$; any PSNR or MSE; running time and hardware; parameters of the pixelwise version.

# Atlas update plan

## NEW: non-local-means
Type: algorithm
Category: image formation and low-level processing (denoising)
Primary source: `buades2005-non-local-means`; this article as reference
- Algorithm: mean squared patch distance, $2\sigma^2$ offset, maximum as reference weight, pixelwise and patchwise forms.
- Implementation: parameter values of Table 1, marked as given for the patchwise version.
- Remarks: source code patent notice.
- References: `buades2005-non-local-means`, this article.

# Provenance

- Venue, date, licence, abstract, source-code notice: p. 208.
- Motivation, continuous form, naming, two versions: §1, pp. 208-209.
- Pixelwise formulas, window sizes, distance: §2, p. 209. Weights, reference weight: §2, p. 210.
- Patchwise formulas: §3, p. 210. Difference between versions: §3, p. 210.
- Parameter rules: §3.1, p. 210. Table 1 and Figure 1: p. 211. Reference [3]: p. 212.
