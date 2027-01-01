---
paper_id: lindeberg1994-scale-space
title: "Scale-space theory: a basic tool for analyzing structures at different scales"
authors: ["T. Lindeberg"]
year: 1994
url: http://urn.kb.se/resolve?urn=urn:nbn:se:kth:diva-40216
created: 2027-01-01
relevant_atlas_pages: [scale-space, image-pyramid, convolution]
---

# Setting

**Kind of work:** A tutorial review of linear scale-space representation (Abstract). Most results are cited from earlier work; proofs are only indicated, except a simplified necessity proof from scale invariance (§4.5.1). The section map at the end of this section marks the origin of each result.

**Problem class:** Represent a signal at all scales when the relevant scales are not known in advance, so that structures at coarse scales are simplifications of structures at fine scales.

**Inputs:** A signal $f : \mathbb{R}^N \to \mathbb{R}$, or a discrete signal on $\mathbb{Z}^N$. The derivative integrals converge for $t > 0$ if $f$ has at most polynomial growth, $|f(x)| \le C_1 (1 + x^T x)^{C_2}$ (Eq. 12).

**Outputs:** A one-parameter family $L(x;\,t)$, its spatial derivatives at any scale, and feature descriptors defined from them.

**Convention:** The scale parameter $t$ is the **variance** of the Gaussian; $\sigma = \sqrt{t}$ is the standard deviation (§4). The diffusion equation therefore carries a factor $1/2$.

| section | content | origin as the paper attributes it |
|---|---|---|
| §1-2 | motivation, terminology | author's framing |
| §3 | quad-trees, pyramids | Klinger, Burt, Crowley, Burt and Adelson, Meer et al. |
| §4, 4.1 | definition, 1-D non-creation of extrema | Witkin |
| §4.2 | causality | Koenderink; related: Yuille and Poggio, Babaud et al., Hummel |
| §4.3-4.4 | scale-space kernels, semigroup | Lindeberg 1990/1991, using Schoenberg |
| §4.5 | scale invariance | Florack et al.; Koenderink and van Doorn; Pauwels et al. |
| §4.6 | Gaussian properties | classical |
| §4.7-4.8 | discrete scale space, non-enhancement | Lindeberg 1990, 1991, 1993, using Schoenberg |
| §5 | wavelets, regularization | Strömberg, Meyer, Mallat; Tikhonov and Arsenin, Torre and Poggio |
| §6 | differential invariants, feature detectors | Koenderink, Florack, Kanatani, Lindeberg and others |
| §7 | behaviour across scales | Koenderink, Lifshitz and Pizer, Lindeberg, Bergholm, Johansen |
| §8 | scale sampling | Lindeberg |
| §9 | information content | Yuille and Poggio, Hummel and Moniot, Johansen |
| §10 | non-linear and shape-adapted smoothing | Perona and Malik, Alvarez et al., Sapiro and Tannenbaum, Lindeberg and Gårding |

# Core idea

Embed the signal in a family of increasingly smoothed signals with the same spatial sampling and a continuous scale parameter (§4). Several sets of requirements on the first stage of visual processing single out convolution with the Gaussian and, for operators derived from it, Gaussian derivatives.

## Definition (§4, pp. 11-12)

$$L(\cdot;\,t) = g(\cdot;\,t) * f, \qquad L(\cdot;\,0) = f \quad \text{(Eq. 7)}$$

$$g(x;\,t) = \frac{1}{(2\pi t)^{N/2}}\, e^{-x^T x/(2t)} \quad \text{(Eq. 8)}$$

$$\partial_t L = \tfrac12 \nabla^T\nabla L = \tfrac12 \sum_{i=1}^{N} \partial_{x_i^2} L \quad \text{(Eq. 9)}$$

Derivatives (Eq. 10): $L_{x^n}(\cdot;\,t) = \partial_{x^n} L(\cdot;\,t) = g_{x^n}(\cdot;\,t) * f$, with $n$ a multi-index.

## Uniqueness: several axiom sets, not one

1. **1-D non-creation of extrema** (§4.1). Witkin observed it for the Gaussian family; since differentiation commutes with convolution it holds for every derivative.
2. **Causality, isotropy, homogeneity** (§4.2, Koenderink 1984, first necessity proof). New level surfaces must not be created as scale increases; the representation must then satisfy $\partial_t L = \tfrac12 \nabla^2 L$ (Eq. 14), whose Green's function on an infinite domain is the Gaussian.
3. **Scale-space kernels** (§4.3, Lindeberg 1990/1991). A kernel $h \in L_1$ such that for every input $f_{in} \in L_1$ the number of extrema of $h * f_{in}$ does not exceed that of $f_{in}$. Classification in 1-D after Schoenberg (1950): the bilateral Laplace-Stieltjes transform has the form

$$\int_{-\infty}^{\infty} h(x)\, e^{-sx}\,dx = C\, e^{\gamma s^2 + \delta s} \prod_{i=1}^{\infty} \frac{e^{a_i s}}{1 + a_i s} \qquad (-c < \mathrm{Re}(s) < c) \quad \text{(Eq. 16)}$$

with $c > 0$, $C \ne 0$, $\gamma \ge 0$, $\delta$ and $a_i$ real, $\sum a_i^2$ convergent. The primitive smoothing operations are convolution with a Gaussian (Eq. 17), with one-sided truncated exponentials (Eq. 18), and the trivial translation and rescaling.
4. **Plus a semigroup** (§4.4, 1-D, Lindeberg 1990). With $h(\cdot;t_1) * h(\cdot;t_2) = h(\cdot;t_1+t_2)$ (Eq. 19), Borel-measurability in the parameter, symmetry and normalization,

$$h(x;\,t) = \frac{1}{\sqrt{2\pi\alpha t}}\, e^{-x^2/(2\alpha t)} \quad \text{(Eq. 21)}$$

5. **Scale invariance** (§4.5, Florack et al. 1992, any dimension): linearity, shift invariance, semigroup, scale invariance, and either rotational symmetry or separability in Cartesian coordinates; the solution must not tend to infinity. Proof sketch: $\hat h(\omega;\,t) = \hat H(\omega\sqrt t)$ (Eq. 24) with the semigroup gives an exponential, and choosing the constant $\alpha = -1/2$ gives

$$\hat g(\omega;\,t) = e^{-\omega^T\omega\, t/2} \quad \text{(Eq. 30)}$$

Semigroups in $\sigma^p$, $p \ge 1$, are fixed to $p = 2$ by rotational symmetry combined with separability; in 1-D $p$ stays free. There only even $p$ give differential equations in scale, and among them only $p = 2$ has a non-negative kernel; $p = 2$ is also the only choice satisfying causality (Pauwels et al.).
6. **Non-enhancement of local extrema** (§4.8, for discrete signals). A local maximum over space must not increase, and a minimum must not decrease, as the scale parameter increases. Together with a semigroup, spatial symmetry and strong continuity in the scale parameter it yields the semi-discrete equation (51), not a Gaussian kernel as such. For continuous images the paper states that the requirement is equivalent to causality (§4.8) and lists it among the routes to the uniqueness of the Gaussian (§4.9).

## Semigroup and cascade

$$L(\cdot;\,t_2) = T(\cdot;\,t_2 - t_1) * L(\cdot;\,t_1) \quad \text{(Eq. 20)}$$

$$g(\cdot;t_1) * g_{x^n}(\cdot;t_2) = g_{x^n}(\cdot;t_2+t_1), \qquad g_{x^m}(\cdot;t_1) * g_{x^n}(\cdot;t_2) = g_{x^{m+n}}(\cdot;t_2+t_1) \quad \text{(Eqs. 38-39)}$$

## Extrema in two and more dimensions

There are no non-trivial kernels in two or more dimensions that never increase the number of local extrema (§4.4). Example after Lifshitz and Pizer: two hills joined by a narrow sloping ridge; diffusion erodes the ridge faster than the hills, and the lower hill becomes a maximum again. The paper states: "The property that new local extrema can be created with" increasing scale is inherent in two and higher dimensions.

## Natural operators (§4.5.2, Koenderink and van Doorn)

Gaussian derivatives are related to Hermite polynomials $H_n$:

$$\partial_{x^n} g(x;\,t) = (-1)^n \frac{1}{(2t)^{n/2}}\, H_n\!\left(\frac{x}{\sqrt{2t}}\right) g(x;\,t) \quad \text{(Eq. 34)}$$

The operators of the form $\psi^{(\alpha)}(x;t) = (2t)^{-\alpha/2}\,\varphi^{(\alpha)}(x/\sqrt{2t})\,g(x;t)$ (Eq. 36) that satisfy the diffusion equation are identified with the derivatives of the Gaussian (see Suspected misprints for Eq. 37).

## Other Gaussian properties (§4.6)

Equality in the uncertainty relation (Eq. 43); the only rotationally symmetric kernel separable in Cartesian coordinates; the normal density of the central limit theorem.

## Discrete signals (§4.7-4.8)

A discrete kernel $h \in l_1$ is a scale-space kernel if convolution never increases the number of local extrema. It is one if and only if its generating function $\sum_n h(n) z^n$ has the form (Eq. 44, after Schoenberg 1953)

$$\varphi(z) = c\, z^k\, e^{(q_{-1}z^{-1} + q_1 z)} \prod_{i=1}^{\infty} \frac{(1+\alpha_i z)(1+\delta_i z^{-1})}{(1-\beta_i z)(1-\gamma_i z^{-1})}$$

with $c > 0$, $k \in \mathbb{Z}$, $q_{-1}, q_1, \alpha_i, \beta_i, \gamma_i, \delta_i \ge 0$, $\beta_i, \gamma_i < 1$, $\sum(\alpha_i+\beta_i+\gamma_i+\delta_i) < \infty$. Primitive operations: generalized binomial smoothing, first-order recursive filtering, infinitesimal (diffusion) smoothing, rescaling, translation. The only non-trivial finite-support smoothing kernels come from generalized binomial smoothing.

With a semigroup and a continuous scale parameter there is in principle one 1-D discrete scale space:

$$L(x;\,t) = \sum_{n=-\infty}^{\infty} T(n;\,t)\, f(x-n) \quad \text{(Eq. 45)}, \qquad T(n;\,t) = e^{-\alpha t} I_n(\alpha t) \quad \text{(Eq. 46)}$$

where $I_n$ are the modified Bessel functions. For $\alpha = 1$:

$$\sum_{n} n^2\, T(n;\,t) = t \quad \text{(Eq. 47)}$$

$$\partial_t L(x;\,t) = \tfrac12\big(L(x+1;t) - 2L(x;t) + L(x-1;t)\big) = \tfrac12 (\nabla_2^2 L)(x;\,t) \quad \text{(Eq. 48)}$$

$T$ is the limit for $n \to \infty$ of $n$ explicit Euler steps of size $\Delta t = t/n$, that is of the kernel $(t/2n,\; 1 - t/n,\; t/2n)$ applied $n$ times (Eqs. 49-50). It tends to the discrete delta as $t \to 0$ and approaches the continuous Gaussian for large $t$.

In $N$ dimensions the family must satisfy $\partial_t L = \sum_{\xi \in \mathbb{Z}^N} a_\xi L(x-\xi;\,t)$ (Eq. 51), with $a_\xi = 0$ if $|\xi|_\infty > 1$, $a_\xi \ge 0$ if $\xi \ne 0$, $\sum a_\xi = 0$, and symmetry under sign changes and permutations of coordinates. In 2-D:

$$\partial_t L = \alpha_1 \nabla_5^2 L + \alpha_2 \nabla_{\times^2}^2 L, \qquad \alpha_1, \alpha_2 \ge 0 \quad \text{(Eq. 53)}$$

$$(\nabla_5^2 f)_{0,0} = f_{-1,0} + f_{+1,0} + f_{0,-1} + f_{0,+1} - 4f_{0,0}$$

$$(\nabla_{\times^2}^2 f)_{0,0} = 1/2\,(f_{-1,-1} + f_{-1,+1} + f_{+1,-1} + f_{+1,+1} - 4f_{0,0})$$

$\alpha_2 = 0$ gives separable smoothing with the 1-D discrete kernel along each axis; $\alpha_1 = 2\alpha_2$ gives maximum spatial isotropy in the Fourier domain. Derivative approximations $\delta_{x^n}$ may be any linear filters applied to the discrete scale space; they then keep the cascade property $\delta_{x^n}T(\cdot;t_1) * T(\cdot;t_2) = \delta_{x^n}T(\cdot;t_1+t_2)$ (Eq. 54).

## Laplacian reconstruction (§4.9, p. 29)

If $L$ tends to zero at infinite scale, $L$ at scale $t$ is an integral of its Laplacian over all coarser scales, printed as $L(x;t) = -\int_t^\infty \nabla^2 L(x;t')\,dt'$ (Eq. 55; a factor $1/2$ appears to be missing). The paper notes the similarity with reconstruction from a band-pass pyramid (Eq. 6).

## Pyramids (§3.2)

For a $2^K \times 2^K$ image and a separable filter with coefficients $c(n)$, $f^{(K)} = f$ and

$$f^{(k-1)}(x) = \sum_{n=-N}^{N} c(n)\, f^{(k)}(2x - n) \quad \text{(Eq. 1)}$$

Design criteria listed: positivity $c(n) \ge 0$; unimodality $c(|n|) \ge c(|n+1|)$; symmetry; normalization; equal contribution $\sum c(2n) = \sum c(2n+1)$. For width 3 equal contribution gives uniquely the binomial $(1/4, 1/2, 1/4)$ (Eq. 2), whose iterated equivalent kernel tends to a triangle. For width 5 the form is $(1/4 - a/2,\; 1/4,\; a,\; 1/4,\; 1/4 - a/2)$ (Eq. 3). The band-pass (Laplacian, or DOLP) pyramid is

$$L^{(k)} = f^{(k)} - \mathrm{EXPAND}(f^{(k-1)}), \qquad L^{(0)} = f^{(0)} \quad \text{(Eq. 4)}$$

$$\mathrm{EXPAND}(f^{(k-1)})(x) = 2 \sum_{n=-N}^{N} c(n)\, f^{(k-1)}\!\left(\tfrac{x-n}{2}\right), \quad x - n \text{ even} \quad \text{(Eq. 5)}$$

with reconstruction $\bar f^{(0)} = \bar L^{(0)}$, $\bar f^{(k)} = \bar L^{(k)} + \mathrm{EXPAND}(\bar f^{(k-1)})$ from the coded images (Eq. 6).

Stated advantages: rapidly decreasing image size, small memory. Stated disadvantages: "they correspond to quite a coarse quantization along the scale direction" (p. 11), which makes matching across scales algorithmically complicated, and pyramids are not translationally invariant. Oversampled pyramids give denser scale sampling.

## Related representations (§5)

- Scale space is presented as a special case of the continuous wavelet transform with $h$ a Gaussian derivative; the zero-order kernel fails the admissibility condition $\int |\hat h(\omega)|^2/|\omega|\,d\omega < \infty$ (Eqs. 56-59).
- Regularization with a second-derivative stabilizer gives approximating cubic splines; Torre and Poggio observed that the corresponding filters are very close to Gaussians (Eqs. 60-61).

## Feature detectors from differential invariants (§6)

Local frame: $v$ along the gradient, $u$ perpendicular, $\partial_{\bar u} = \sin\alpha\,\partial_x - \cos\alpha\,\partial_y$, $\partial_{\bar v} = \cos\alpha\,\partial_x + \sin\alpha\,\partial_y$ (Eqs. 62-63). Invariants under monotonic intensity changes up to order two (Florack et al., Kanatani):

$$\kappa = \frac{L_x^2 L_{yy} + L_y^2 L_{xx} - 2 L_x L_y L_{xy}}{(L_x^2 + L_y^2)^{3/2}} \quad \text{(Eq. 66)}$$

the curvature of level curves. Eq. 67 gives the curvature of gradient flow lines (see Suspected misprints).

- **Edges** (non-maximum suppression): $L_{\bar v\bar v} = 0$, $L_{\bar v\bar v\bar v} < 0$ (Eq. 70), in Cartesian form $L_x^2 L_{xx} + 2 L_x L_y L_{xy} + L_y^2 L_{yy} = 0$ and $L_x^3 L_{xxx} + 3L_x^2 L_y L_{xxy} + 3 L_x L_y^2 L_{xyy} + L_y^3 L_{yyy} < 0$ (Eq. 71).
- **Junctions:** extrema of $|\tilde\kappa| = |L_{\bar v}^2 L_{\bar u\bar u}| = |L_y^2 L_{xx} - 2 L_x L_y L_{xy} + L_x^2 L_{yy}|$ (Eq. 73; conditions in Eq. 74).
- **Blobs and stereo:** zero-crossings of $\nabla^2 L = L_{xx} + L_{yy}$ (Eq. 75), or local extrema. As an edge detector the Laplacian localizes poorly at curved edges, since $\nabla^2 L = L_{\bar v\bar v} + \kappa L_{\bar v}$ (Eq. 76).
- **Ridges:** $L_{\bar p} = 0$, $L_{\bar p\bar p} < 0$ (or the same in $q$), in principal-curvature coordinates; equivalently zero-crossings of $L_{\bar u\bar v}$ with $L_{\bar u\bar u}^2 - L_{\bar v\bar v}^2 > 0$.

Detectors defined as zero sets of such expressions commute with translation, rotation, uniform rescaling (with $t \to s^2 t$) and affine intensity changes (§6.2, table p. 34). Figs. 12-13 show examples; no quantitative evaluation is given.

## Across scales (§7)

- Iso-intensity paths (Koenderink) follow $v = (L_x L_t,\, L_y L_t,\, -(L_x^2 + L_y^2))$ (Eq. 77); Lifshitz and Pizer observed non-containment.
- A feature $h(x;t) = 0$ with isolated solutions drifts with $\partial_t x = -(\partial_x^T h)^{-1}\,\partial_t h$ (Eq. 79) where the Jacobian is non-degenerate; for critical points $\partial_t x = -\tfrac12 (\mathcal{H}L)^{-1}\, \nabla^T\nabla(\nabla L)$ (Eq. 80). Curve features have only a determined normal drift (Eqs. 81-83); for a straight edge $(\partial_t u, \partial_t v) = -\tfrac12 (L_{\bar v\bar v\bar v\bar v}/L_{\bar v\bar v\bar v})(0,1)$ (Eq. 84).
- Linking across scales in scale space is expressed by differential equations; in a pyramid it is a combinatorial matching problem.
- Bifurcations: in 1-D a maximum and a minimum annihilate; in 2-D a saddle and an extremum can be annihilated or created. Fold model in Eqs. 85-86.

## Scale sampling (§8)

For continuous signals a default sampling uniform in effective scale $\tau$ requires

$$\tau(t) = A + B \log t \quad \text{(Eq. 87)},$$

that is a constant ratio between successive scale values. For discrete signals $\tau(t) = A + B\log p(t)$ (Eq. 89), with $p(t)$ a measure of the amount of structure, in practice the number of local extrema in a reference signal; it is approximately linear at fine scales and asymptotically logarithmic.

## Information content and non-uniform scale space (§9-10)

The original signal can be reconstructed from the evolution of Laplacian zero-crossings up to certain constants, but unstably unless regularized. Linear Gaussian smoothing distorts shape and moves edges. Alternatives reviewed: Perona-Malik $\partial_t L = \tfrac12 \nabla^T(h(|\nabla L(x;t)|)\nabla L)$ with $h$ decreasing (Eq. 91); the Alvarez et al. evolution $\partial_t L = \tfrac12 L_{\bar u\bar u}$ (Eq. 92); the affine-invariant $\partial_t L = \tfrac12 (|\nabla L|^2 L_{\bar u\bar u})^{1/3}$ (Eq. 93); and linear shape-adapted smoothing with direction-dependent scales.

# Claimed contributions

The paper claims no new result of its own; it states its aim as an overview: "This chapter gives a tutorial review of a special type of multi-scale represen-" tation (Abstract, hyphenated across lines).

# Assumptions

1. **Uncommitted first stage (soft).** No prior knowledge of relevant scales or structures (§1.1, §4.9). The paper states that for a specific application another filter may perform better.
2. **Linearity and shift invariance (hard for the uniqueness results).**
3. **The further axioms differ by result:** see the list under Uniqueness. A page must not merge them into one theorem.
4. **Dimension (hard).** The non-creation-of-extrema classification is 1-D.
5. **Infinite domain** for the Gaussian as Green's function (§4.2).
6. **Continuous signals** for the causality and scale-invariance arguments; these do not transfer directly to grids (§4.8).

# Failure regime

- Smoothing across object boundaries affects the shape and localization of edges, and surface-orientation estimates from texture (§4.9, §10).
- In two or more dimensions new local extrema can be created as scale increases (§4.4).
- Suppression of structures smaller than $\sigma$ is not exact: adjacent extrema can remain arbitrarily close after large amounts of smoothing (footnote 4, p. 12).
- Iso-intensity linking can leave its region (non-containment, §7.1); drift velocity tends to infinity at bifurcations (§7.3).

# Numerical sensitivity

- Differentiation is ill-posed; computing derivatives at a coarse enough scale suppresses a high-frequency disturbance (§5.2).
- Discretization should follow the discrete theory ($T(n;t)$, Eq. 51) to keep scale-space properties exactly; Fig. 10 compares discrete and sampled Gaussian derivative kernels at $t = 1.0$ and $t = 16.0$.
- The paper does not discuss aliasing, subsampling thresholds for scale space, kernel truncation, border handling, the cost of scale-space smoothing, or numeric precision.
- The paper gives no normalization of derivatives across scales and no method for selecting the scale of a feature. Its reference list contains the author's 1993 and 1994 works on scale selection for differential operators, but the text presents no such result. In §8.1 "scale selection" means the default sampling of scale levels.

**Numerical checks (ours).** With $g$ as in Eq. 8, the semigroup property holds to floating-point error in 1-D and 2-D, and finite differences satisfy $\partial_t g = \tfrac12\nabla^2 g$ (not $\nabla^2 g$). With $T(n;t) = e^{-t}I_n(t)$, the semigroup property, unit sum, Eq. 47 and Eq. 48 hold to floating-point error, and the kernel of Eq. 50 converges to it as $n$ grows. The 2-D family of Eq. 53 with $\alpha_1 = 1/2$, $\alpha_2 = 0$ equals $T \times T$. Eq. 46 with $\alpha \ne 1$ has second moment $\alpha t$ and satisfies Eq. 48 with $\alpha/2$ in place of $1/2$. A sampled Gaussian does not satisfy the semigroup property exactly (maximum error 0.0057 for two steps of $t = 0.5$).

# Applicability

- Use when: a multi-scale representation with a continuous scale parameter and the same sampling at all scales is wanted, features are to be related across scales, or derivative operators at several scales are needed.
- Don't use when: prior knowledge calls for an adapted filter, edge-preserving smoothing is needed (§10), or only a compact coarse-to-fine representation is wanted (pyramids are smaller, §3.2).
- Compared against: quad-trees, pyramids, wavelets, regularization, anisotropic diffusion. Comparisons are qualitative.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| burt1983-laplacian-pyramid | "Burt and Adelson (1983) argued that a should be selected such that the equivalent" (§3.2) | none (review of the method, not a competing method) | high | The sentence continues that they empirically selected $a = 0.4$. The 1983 paper selects $a = 0.6$ for coding; see Connections. |
| image-pyramid | "The main disadvantage with pyramids is that" (§3.2) | alternative_formulation_of (scale-space to image-pyramid) | medium | Proposal only. Both are multi-scale representations of one signal: continuous scale and fixed sampling against coarse scale steps with subsampling. |
| canny1986-edge | "This method is usually referred to as" non-maximum suppression, "see e.g. Canny (1986)" (§6.2.1, quote split across lines) | none (citation in an example) | high | Canny is one cited source for the edge definition of Eq. 70. |

Further statements without a target in the Atlas: pyramid, wavelet and multi-grid theories are "more or less related to scale-" space theory (Abstract).

# Connections

- Builds on: [burt1983-laplacian-pyramid] for §3.2 (`index.yaml` cites); Witkin 1983, Koenderink 1984, Lindeberg 1990 and Florack et al. 1992 for the theory (not registered).
- Enables: [lowe2004-sift] cites this paper (`index.yaml`). The survey itself contains no DoG approximation of the Laplacian and no $\sigma^2$-normalized Laplacian, so those statements need another source. Lowe's text attributes the $\sigma^2$ normalization to this entry of his reference list (J. Applied Statistics 21(2), 1994).
- Refutes / supersedes: none stated.

**Difference from Burt and Adelson 1983.** §3.2 reports their choice as $a = 0.4$, for similarity to a Gaussian. The 1983 paper describes $a = 0.4$ as Gaussian-like but selects $a = 0.6$ for compression. Level indices also run the other way (here $f^{(K)}$ is the input, there $g_0$).

## Suspected misprints and internal inconsistencies (recorded as printed)

These concern the KTH version in the cache (PDF produced in 2002). The published article was not checked and may differ.

| where (printed page) | as printed | why it seems wrong |
|---|---|---|
| Fig. 5 caption, p. 8 | "A Laplacian (low-pass) pyramid" | the figure is titled band-pass |
| Eq. 21, p. 18 | the condition reads $(t > 0 \;\; \delta \in R)$ | the formula contains $\alpha$, not $\delta$; $\alpha > 0$ appears to be meant |
| Eqs. 36-37, p. 21 | $\varphi^{(\alpha)}$ satisfies $\nabla^T\nabla\varphi + ((2\alpha+N) - \xi^T\xi)\varphi = 0$ | its solutions are Hermite functions $H_n(\xi)e^{-\xi^2/2}$, which inserted into Eq. 36 do not satisfy the diffusion equation; with the factor $g$ already in Eq. 36, $\varphi = H_n$ does, and it solves Hermite's equation instead (checked numerically, $n = 3$) |
| Eqs. 41-43, p. 22 | $\Delta x$, $\Delta\omega$ defined as variances, with $\Delta x\,\Delta\omega \ge 1/2$ | a Gaussian gives a product of variances of $1/4$; $1/2$ is the bound for the standard deviations |
| Eq. 55, p. 29 | $L = -\int_t^\infty \nabla^2 L\,dt'$ | with Eq. 9 it is $-\tfrac12\int_t^\infty \nabla^2 L\,dt'$ (checked numerically) |
| §5.2, p. 31 | $f(x) \mapsto (x) + \varepsilon\cos\omega x$ and a disturbance $\varepsilon\,\omega e^{\omega^2 t/2}\cos\omega x$ in $L_x$ | $f$ is missing; smoothing and differentiating gives $-\varepsilon\,\omega e^{-\omega^2 t/2}\sin\omega x$, which is what the following claim of suppression requires |
| Eq. 64, p. 33 | both $\cos\beta$ and $\sin\beta$ as non-negative square roots | $L_{\bar p\bar q} = 0$ then holds only for $L_{xy} \ge 0$ (or $L_{xx} = L_{yy}$); a sign depending on $L_{xy}$ is missing |
| Eq. 67, p. 33 | $\mu = \dfrac{(L_x^2 - L_y^2)L_{xy} - L_x L_y(L_{yy} - L_{xx})}{(L_x^2+L_y^2)^{3/2}}$ | nonzero for the radial function $r^4$, whose flow lines are straight; a plus sign between the two terms gives zero |
| Fig. 12, p. 37 | row labels $t = 1, 4, 16, 64, 256$; caption lists $t = 2, 8, 32$, and 128 | labels and caption disagree, and the caption has four values for five rows |
| Eq. 85, p. 40 | $x_1^3 + 3x(t-t_0) + \sum_{i=1}^{N} \pm(x_i^2 + t - t_0)$ | the sum should start at $i = 2$ for Eq. 86 to give the critical points, and $x$ should be $x_1$ |

Minor: Eq. 44 writes $\varphi_K$ where the text says $\varphi_h$; the Fig. 11 caption refers to $\gamma = 0$ for the separable case without defining $\gamma$ (the text uses $\alpha_2 = 0$).

# Atlas update plan

## UPDATE: scale-space

Section: Definition
- State that the paper's parameter is the variance $t = \sigma^2$, and that the page writes the family in $\sigma$.

Section: Axiomatic characterization
- Replace the single six-axiom statement by the separate results: causality with isotropy and homogeneity (Koenderink); 1-D non-creation of extrema with semigroup (Lindeberg); scale invariance with semigroup and rotational symmetry or separability (Florack et al.); non-enhancement, equivalent to causality for continuous signals and the basis of the discrete theory. Applied 2027-01-01.

Section: Heat equation connection
- Either keep $t = \sigma^2/2$ and say that it differs from the source, or use the source form $\partial_t L = \tfrac12\nabla^2 L$ with $t = \sigma^2$.

Section: new subsection on discrete signals
- $T(n;t) = e^{-t}I_n(t)$, Eq. 48, and the remark that a sampled Gaussian does not satisfy the semigroup property exactly (the numeric figure is our check, not the paper's).

Section: Discrete scale-space pyramids and Numerical Concerns
- Distinguish scale space (same sampling) from pyramids; cite the paper for coarse scale quantization, matching difficulty and lack of translation invariance.
- Default scale sampling with a constant ratio can cite §8.1.

Statements on the page when this note was written (the axiom, anti-aliasing, disc, SIFT and Koenderink entries were corrected on 2027-01-01):

| page statement (paraphrased) | verdict |
|---|---|
| Family $L = G_\sigma * I$ with the isotropic Gaussian of standard deviation $\sigma$ | supported (Eqs. 7-8, $N = 2$, change of parameter) |
| $L = I$ at $\sigma = 0$ | supported |
| Increasing $\sigma$ suppresses fine structure | supported, not exactly (footnote 4) |
| Attenuation $\exp(-2\pi^2\sigma^2 f^2)$ at frequency $f$ | follows from Eq. 30 with $\omega = 2\pi f$, $t = \sigma^2$ |
| A representation, not an algorithm | consistent with §4 |
| Algorithms select the scale of strongest response | not in this paper |
| Koenderink and Lindeberg showed that linearity, shift invariance, semigroup, scale invariance, rotational symmetry and non-enhancement together leave only the Gaussian | partly supported: the paper reports several different axiom sets, none of them this list; scale invariance is due to Florack et al.; non-creation of extrema is 1-D; non-enhancement is equivalent to causality for continuous signals |
| $\partial_t L = \nabla^2 L$ with $t = \sigma^2/2$ | equivalent to Eq. 9 after a change of variable; not the paper's convention |
| Maxima do not increase and minima do not decrease | supported (§4.8) |
| No new extrema in 1-D, possible in 2-D | supported (§4.4, §7.3) |
| $\gamma$-normalized derivatives and scale selection | not in this paper (the page cites Lindeberg 1998) |
| DoG approximates $(k-1)\sigma^2\nabla^2 L$ | not in this paper; it only says derivatives can be approximated by differences of Gaussians at different spatial positions (§4.9) |
| SIFT extrema and preference for DoG | not in this paper |
| Scales sampled geometrically | supported for continuous signals (Eq. 87); discrete signals differ at fine scales (Eq. 89) |
| Octaves with downsampling and kernel reset; $S+3$ and $S+2$ images | not in this paper |
| Anti-aliasing $\sigma \ge 0.5$ at the new resolution | not in this paper |
| Characteristic scale $r/\sqrt2$ of a disc | not in this paper |
| Gaussian is separable | supported; the complexity and tap-count figures are not in this paper |
| Incremental blurring by the semigroup property | supported for the continuous Gaussian and for $T(n;t)$ (Eqs. 19-20); the formula for $\sigma_\Delta$ follows from additivity of variance; quantization error accumulation is not discussed |
| Floating-point intermediates; boundary handling | not in this paper |
| SIFT is an instance of Lindeberg's scale-normalized Laplacian theory | not supported by this paper, which has no normalized Laplacian |
| Reference entry: journal, volume, pages | supported by the title page (the PDF spells analysing) |
| Koenderink 1984 as early proof of Gaussian uniqueness | supported: first necessity proof, by causality, isotropy and homogeneity |

## UPDATE: image-pyramid

Section: Definition / Mathematical Description
- The paper can support: pyramids as subsampled multi-scale representations (Eq. 1), the five kernel design criteria, the binomial kernel, the Laplacian pyramid (Eqs. 4-6), advantages and disadvantages.

Statements on the page when this note was written (the scale-space sentence was narrowed to the Gaussian pyramid on 2027-01-01):

| page statement (paraphrased) | verdict |
|---|---|
| Progressively coarser images, each smoothed and downsampled | supported (§3.2) |
| Octaves, $s$ sub-levels, SIFT blur values | not in this paper |
| The pyramid is the sampled, downsampled realisation of Gaussian scale space | not supported: the paper treats pyramids and scale space as distinct representations, and notes that the iterated 3-tap binomial tends to a triangular function; Fig. 8 only matches scale levels approximately by standard deviation |
| DoG pyramid and heat-equation argument | not in this paper; its band-pass pyramid differences adjacent resolutions after EXPAND |
| Anti-aliasing thresholds | not in this paper; it only reports that Meer et al. motivated kernel design by the sampling theorem |
| A quarter of the pixels per level, less memory | supported in substance (exponentially decreasing size, small memory) |
| Cross-level correspondence needs extra work | supported (matching across scales is algorithmically complicated) |
| Level-count convention, SURF, ORB, X-corner statements | not in this paper |

## UPDATE: convolution

Section: Fourier domain
- The existing citation of Eqs. 22-23 for the convolution theorem is supported (stated for continuous linear shift-invariant operators). No change needed.

No new page is proposed. The one typed-relation proposal is the row in Stated relations; it needs confirmation before any `Relations:` line is recorded.

# Provenance

Page numbers are the printed page numbers of the KTH version in the cache (PDF page = printed page + 1), which identifies itself as Journal of Applied Statistics 21(2):225-270, 1994. They are not journal page numbers.

- Aim, audience, term definitions: Abstract, §1-2, pp. i-4.
- Quad-tree and pyramids, Eqs. 1-6: §3, pp. 4-11.
- Definition, derivatives, Eqs. 7-13: §4-4.1, pp. 11-13.
- Koenderink, Eqs. 14-15: §4.2, pp. 15-16.
- Scale-space kernels and semigroup, Eqs. 16-21: §4.3-4.4, pp. 16-18.
- Scale invariance and natural operators, Eqs. 22-39: §4.5, pp. 18-22.
- Gaussian properties, Eqs. 40-43: §4.6, p. 22.
- Discrete theory and non-enhancement, Eqs. 44-54: §4.7-4.8, pp. 22-28; Figs. 10-11.
- Summary, biological vision, Eq. 55: §4.9, pp. 28-29.
- Wavelets and regularization, Eqs. 56-61: §5, pp. 29-31.
- Differential invariants and detectors, Eqs. 62-76: §6, pp. 31-36; Figs. 12-13.
- Behaviour across scales, Eqs. 77-86: §7, pp. 36-40.
- Scale sampling, Eqs. 87-89: §8, p. 41.
- Information content and non-uniform scale space, Eqs. 90-93: §9-10, pp. 41-43.
