---
paper_id: farid2004-differentiation
title: "Differentiation of Discrete Multidimensional Signals"
authors: ["H. Farid", "E. P. Simoncelli"]
year: 2004
url: https://www.cns.nyu.edu/pub/lcv/farid03-reprint.pdf
created: 2027-01-02
relevant_atlas_pages: [image-gradient]
---

Cache edition note: the cached PDF is the journal article (IEEE Transactions on Image Processing 13(4):496-508, April 2004, 13 pages). Page numbers below are the journal's. The paper has no appendix. Table I, the filter definitions and the equations were read from rendered pages. Bracketed numbers such as [5] are the paper's reference numbers. Items labelled "derived" are this note's own calculations, not statements of the paper.

# Setting

Design of finite-length, linear-phase, separable discrete derivative filters for signals sampled on a regular lattice (1-D, 2-D, K-D), for first and higher order derivatives (Abstract; §II). The lattice is assumed to have the same spacing $T$ on all axes, and the signal to come from uniform sampling of a continuous function above the Nyquist rate (§I-A, §I-B). Output: a matched set of 1-D filters, a low-pass prefilter $p$ and differentiators $d_1, d_2, \dots, d_N$, "meant to be used jointly in computing the full set of separable derivatives of the chosen order" (§IV). The authors state that the derivative so computed is that of a spectrally reshaped signal, not of the original signal, because the interpolator is not spectrally flat (§II, p. 498).

The authors' motivation (§I): with a fixed sampling lattice, finite differences can approximate the derivative poorly; the ideal sinc derivative decays slowly, needs very large filters and has a large response at high frequencies (§I-A, Fig. 1); polynomial fitting and truncated Gaussians are called "somewhat arbitrary" (§I-B, p. 498).

## From sampling to the sinc derivative (§I-A, §I-B)

$$
f(x)=\sum_k f[k]\,s_T(x-kT),\qquad s_T(x)=\frac{\sin(\pi x/T)}{\pi x/T}\tag{2}
$$

$$
\mathcal D\{f\}[n]=\sum_k f[k]\,d_T[n-k]\tag{4}
$$

with $d_T$ the $T$-sampled derivative of the sinc, $d(x)=\big(\pi^2x/T^2\cos(\pi x/T)-\pi/T\sin(\pi x/T)\big)/(\pi x/T)^2$ (text after (3)). In 2-D with the separable sinc interpolator (6), the $x$-derivative is $\sum_{k,l}f[k,l]\,d_T[n-k]\,\delta[m-l]$ (8): non-zero only along one row, so the synthesised oblique derivative is non-zero only on one row and one column (Fig. 2).

# Core idea

Choose the interpolator as a separable product of identical symmetric 1-D functions, $c(x,y)=p(x)\,p(y)$, so that the $x$-derivative filter is $d_1(x)\,p(y)$ with $d_1=p'$. Then require the linear-algebra property of the gradient to hold for the discrete filters: the derivative in any direction equals the same linear combination of the two axis derivatives (9). The paper calls this "rotation-invariance of the gradient operator" (Abstract, §II); the phrase "rotation-equivariant" occurs in the title of its reference [20]. Integrating the squared violation over frequency and direction reduces to a 1-D Rayleigh quotient in $p$ and $d_1$, solved as a generalised eigenvector problem. Higher orders are added by gradient descent on the analogous non-linear functionals.

# Design criterion

Constraint on directional derivatives, $\vec u=(u_x\;u_y)^t$ a unit vector:

$$
\mathcal D_{\vec u}\{f\}(x,y)=u_x\,\mathcal D_x\{f\}(x,y)+u_y\,\mathcal D_y\{f\}(x,y)\tag{9}
$$

Discrete filtering with the separable interpolator:

$$
\mathcal D_x\{f\}[n,m]=\sum_{k,l}f[k,l]\;d_1[n-k]\;p[m-l]\tag{11}
$$

Differentiation in $x$ is separable convolution with $d_1$ along $x$ (first index $n$) and with $p$ along $y$ (§II, p. 498). $p$ and $d_1$ are the $T$-sampled $p(\cdot)$ and $d_1(\cdot)$.

Fourier form, to hold for $-\pi<\{\omega_x,\omega_y\}<\pi$ and all $\vec u$ (12):

$$
j(\vec u^{\,t}\cdot\vec\omega)P(\omega_x)P(\omega_y)F=u_xD_1(\omega_x)P(\omega_y)F+u_yP(\omega_x)D_1(\omega_y)F
$$

Error functional (14): the squared violation integrated over $\vec\omega$ and $\vec u$, divided by $\int_{\vec\omega}|P(\omega_x)P(\omega_y)|^2$ so that it does not depend on filter magnitude and the zero solution is excluded. The $u_xu_y$ cross terms integrate to zero, the two remaining integrals are equal by symmetry of the axes, and $P^2(\omega_y)$ factors out:

$$
E\{P,D_1\}=\frac{\int_\omega|j\omega P(\omega)-D_1(\omega)|^2}{\int_\omega P^2(\omega)}\tag{16}
$$

(16) is "the fundamental error functional used within this paper" (p. 499). A frequency weighting may be put into the numerator for signals with a known frequency range; the paper mentions this as an option and does not say that any is used for Table I.

**Second order.** The constraint is $\mathcal D^2_{\vec u}=u_x^2\mathcal D_x^2+2u_xu_y\mathcal D_x\mathcal D_y+u_y^2\mathcal D_y^2$ (17), and the functional printed as (21) is

$$
E\{P,D_1,D_2\}=\frac{\int_{\vec\omega}\big|(j^2\omega_x^2P(\omega_x)-D_2(\omega_x))P(\omega_y)\big|^2+\big|j^2\omega_x\omega_yP(\omega_x)P(\omega_y)-D_1(\omega_x)D_1(\omega_y)\big|^2}{\int_{\vec\omega}|P(\omega_x)P(\omega_y)|^2}
$$

The first term reduces to 1-D, the second does not, so the 2-D expression is optimised (p. 499).

**Order $N$ and $K$ dimensions** (22), (23): $j^N(\vec u^{\,t}\cdot\vec\omega)^N\prod_kP(\omega_k)=\big[\sum_k u_kD(\omega_k)\prod_{l\ne k}P(\omega_l)\big]^N$, where powers of $D$ mean the derivative filter of that order, $D^n\equiv D_n$.

**Steerability.** Directional filters built by (9) need not be rotated copies of one filter. With a separable product of symmetric 1-D functions, imposing steerability exactly would force a Gaussian interpolator, so it is not a primary constraint (p. 498). It is used only as a secondary regulariser for long filters.

## Solving for first-order filters (§III-A)

Odd length $L$ is described; even length "requires only minor modifications", not given. Prefilter and even-order kernels are symmetric about the central tap, odd-order kernels antisymmetric. Unknowns: $\vec p$ with $(L+1)/2$ values, $\vec d_1$ with $(L-1)/2$ values.

$$
E(\vec p,\vec d_1)=\frac{|j\omega F_s\vec p-F_a\vec d_1|^2}{|F_s\vec p|^2}\tag{24}
$$

$F_s$, $F_a$: columns are the symmetric and antisymmetric parts of a discrete Fourier basis of size $K\gg L$. With $M_1=(j\omega F_s\;\;-F_a)$, $M_2=(F_s\;\;0)$, $\vec u=(\vec p;\vec d_1)$, $E=|M_1\vec u|^2/|M_2\vec u|^2$ (25). The solution is the generalised eigenvector of the minimal eigenvalue, $M_1^2\vec u=\lambda M_2^2\vec u$, rescaled "so that the resulting prefilter has unit sum", then mirrored (prefilter) and mirrored with negation (derivative). The unit-sum condition is applied after the fit because putting it into the error function would destroy the Rayleigh quotient.

**Uniqueness** (§III-A.1): the minimal eigenvalue comes within machine tolerance of zero at $L=11$; for longer filters the second eigenvalue also approaches zero, so for $L>11$ a further constraint is needed. The solution is then written $\vec u=\vec u_0+U_1\vec s$ (26), $U_1$ holding the zero-eigenvalue eigenvectors, and $\vec s$ minimises the steerability error

$$
E_1(\vec s)=\sum_{\theta=0}^{\pi}\Big[R_\theta\big\{\big|\mathcal F(\vec p\cdot\vec d_1^{\,t})\big|\big\}-\big|\mathcal F(\cos\theta\,\vec p\cdot\vec d_1^{\,t}+\sin\theta\,\vec d_1\cdot\vec p^{\,t})\big|\Big]^2\tag{27}
$$

$R_\theta$: 2-D rotation on the lattice with bicubic interpolation; $\mathcal F$: 2-D Fourier transform. Gradient descent on $\vec s$, initialised with the optimal 11-tap filter padded with zeros.

## Second and higher order (§III-B, §III-C)

No closed form. Given the first-order $\vec p$, $\vec d_1$, the second-order filter is initialised from $E(\vec d_2)=|j^2\omega^2F_s\vec p-F_s\vec d_2|^2$ (29) as $\vec d_2=F_s^tj^2\omega^2F_s\vec p$ (30), then gradient descent on the full functional (21). Order $N$: $\vec d_N=F_s^tj^N\omega^NF_s\vec p$ for even $N$ (31), $F_a^tj^N\omega^NF_s\vec p$ for odd $N$, then gradient descent on (23) with the lower orders.

## Algorithm summary (§III-D)

1. Choose dimensionality $D$, order $N$, kernel size $L$.
2. Choose the number of Fourier samples $K\gg L$.
3. Precompute $F_s$, $F_a$.
4. Solve the first-order filters of size $\min(L,11)$ with (25).
5. If $L>11$, optimise (27) for size $L$, initialised with the $L=11$ solution.
6. For $n=2$ to $N$: initialise the order-$n$ filter with (31); optimise (23) over all orders 1 to $n$, with the order $n-1$ filters.

# Coefficient tables (Table I, p. 500)

Half of the taps, sample numbers 0 to 4. The other half follows from symmetry: $p$ and even-order derivatives symmetric, odd-order derivatives antisymmetric about sample 0. The set names (tap count, highest order) are this note's labels; the paper separates the six sets by rules only.

| set | filter | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|---|
| 3-tap, order 1 | $p$ | 0.540242 | 0.229879 | | | |
| | $d_1$ | 0.000000 | -0.425287 | | | |
| 5-tap, order 1 | $p$ | 0.426375 | 0.249153 | 0.037659 | | |
| | $d_1$ | 0.000000 | -0.276691 | -0.109604 | | |
| 5-tap, order 2 | $p$ | 0.439911 | 0.249724 | 0.030320 | | |
| | $d_1$ | 0.000000 | -0.292315 | -0.104550 | | |
| | $d_2$ | -0.471147 | 0.002668 | 0.232905 | | |
| 7-tap, order 2 | $p$ | 0.361117 | 0.245410 | 0.069321 | 0.004711 | |
| | $d_1$ | 0.000000 | -0.193091 | -0.125376 | -0.018708 | |
| | $d_2$ | -0.273118 | -0.056554 | 0.137778 | 0.055336 | |
| 7-tap, order 3 | $p$ | 0.365406 | 0.246217 | 0.067088 | 0.003992 | |
| | $d_1$ | 0.000000 | -0.193357 | -0.121482 | -0.015964 | |
| | $d_2$ | -0.288736 | -0.057325 | 0.147520 | 0.054174 | |
| | $d_3$ | 0.000000 | 0.336539 | 0.012759 | -0.111680 | |
| 9-tap, order 3 | $p$ | 0.317916 | 0.234494 | 0.090341 | 0.015486 | 0.000721 |
| | $d_1$ | 0.000000 | -0.143928 | -0.118739 | -0.035187 | -0.003059 |
| | $d_2$ | -0.191974 | -0.061661 | 0.085598 | 0.061793 | 0.010257 |
| | $d_3$ | 0.000000 | 0.203718 | 0.053614 | -0.065929 | -0.027205 |

There is no 7-tap set of order 1 only and no 3-tap set of order 2 in the table. Filters within a set have the same size by choice; the paper says they could have different sizes (§IV). The paper also says that the first-order filter of a higher-order set is not necessarily optimal for the first-order constraint alone (§IV). Source code (MATLAB) is announced at `http://www.cs.dartmouth.edu/farid/research/derivative.html` (footnote 1, p. 502); it was not fetched.

## Sign and sample order

- Filtering is convolution, $\sum_kf[k]\,d[n-k]$ (4), (11).
- $d_1$ is negative at positive sample numbers. Derived: under convolution this gives a positive output for a signal that increases with the index. Written over offsets $-1,0,+1$ the 3-tap $d_1$ is $(0.425287,\;0,\;-0.425287)$ for convolution and $(-0.425287,\;0,\;0.425287)$ for correlation. $p$ is $(0.229879,\;0.540242,\;0.229879)$ either way. The same reversal applies to $d_3$; $d_2$ is symmetric.
- $n$ indexes the $x$ axis and $m$ the $y$ axis. The direction of $y$ (up or down the image) is not stated.
- The table values correspond to unit sample spacing (derived from the gains below).

## Gains of the printed taps (derived)

Computed from the six-digit values.

| set | sum of $p$ | $d_1$ on ramp $n$ | $d_2$ on $n^2$ (ideal 2) | $d_3$ on $n^3$ (ideal 6) | $d_3$ on ramp $n$ (ideal 0) | (16) for $p,d_1$ |
|---|---|---|---|---|---|---|
| 3, order 1 | 1.000000 | 0.8506 | | | | $1.4\times10^{-2}$ |
| 5, order 1 | 0.999999 | 0.9918 | | | | $1.8\times10^{-5}$ |
| 5, order 2 | 0.999999 | 1.0028 | 1.869 | | | $2.4\times10^{-4}$ |
| 7, order 2 | 1.000001 | 0.9999 | 1.985 | | | $1.6\times10^{-6}$ |
| 7, order 3 | 1.000000 | 0.9684 | 2.041 | 5.153 | -0.054 | $3.5\times10^{-4}$ |
| 9, order 3 | 1.000000 | 0.9984 | 2.002 | 5.777 | -0.0087 | $1.4\times10^{-6}$ |

So the filters are not scaled to unit response on a ramp: the 3-tap pair returns 0.85 for a slope of 1. Dividing $d_1$ by the gain $-\sum_n n\,d_1[n]$ gives unit response; the 3-tap $d_1$ then becomes $(-0.5,0,0.5)$ in correlation order, so the pair differs from Sobel and Scharr only in the prefilter. The direction $\operatorname{atan2}(g_y,g_x)$ is not affected by a common factor; magnitudes are.

# Comparison filters and errors (§IV)

Definitions as printed (p. 503, p. 507):

| name | prefilter $p$ | derivative filter |
|---|---|---|
| standard (binomial) 2-tap | $(1\;1)/2$ | $d_1=(-1\;1)$ |
| standard (binomial) 3-tap | $(1\;2\;1)/4$ | $d_1=(-1\;0\;1)/2$ |
| Sobel 3-tap [18] | $(1\;2\;1)/4$ | $d=(-\sqrt2\;0\;\sqrt2)/3.5$ |
| Gaussian 5-tap, 7-tap | $\frac{1}{\sqrt{2\pi}\sigma}e^{-x^2/2\sigma^2}$, $\sigma=0.96$ and $1.12$ px | $d=(-x/\sigma^2)\,p$ |
| truncated sinc 15-tap | flat: the unit impulse $\delta[m-l]$ of (8); Fig. 4 plots a pure ramp | sampled sinc derivative (Fig. 1) |
| standard 3-tap, second order | $(0.25\;0.5\;0.25)$ | $d_1=(-0.5\;0.0\;0.5)$, $d_2=(0.25\;-0.5\;0.25)$ |

The two Gaussian widths "minimize the rms error in the frequency response matching between the prefilter and derivative filter", and the authors state that they are therefore superior to most Gaussian differentiators in the literature, giving as an example Barron et al. [16], who suggest a 5-tap Gaussian of width $\sigma=1.5$ px (pp. 505, 507).

The listed orders $(-1\;0\;1)$ have the sign opposite to Table I if read as a convolution kernel (derived). A common sign on both axes does not change the orientation errors.

**Sobel, Scharr, Prewitt.** Sobel is used as a comparison filter (Fig. 4, Fig. 5), cited to Gonzalez and Woods [18]. Scharr is not mentioned. Prewitt appears only as reference [8], in the group of polynomial-fitting approaches (§I-B); no Prewitt kernel is discussed.

Derived: the 2-tap, standard 3-tap and the paper's Sobel pairs all have $D_1/P=\text{const}\cdot\tan(\omega/2)$ (the constant is 2 for the first two), so their gradient directions on a grating are identical. This agrees with the three identical rows of Fig. 5. The standard 3-tap pair is, up to the factor $1/8$, the kernel usually called Sobel, $(1\,2\,1)^T(-1\,0\,1)$.

## Test of first-order filters (Figs. 5, 6)

2-D sinusoidal gratings, $32\times32$, horizontal and vertical spatial frequencies from 0.0078 to 0.4062 cycles/pixel. Orientation is the least-squares estimate over the whole image, the $\theta$ minimising

$$
E(\theta)=\sum_{x,y}\big[g_x(x,y)\cos\theta+g_y(x,y)\sin\theta\big]^2
$$

(§IV-A, p. 507). The minimiser is the direction of zero derivative, perpendicular to the gradient (derived). The paper gives no numbers for these errors, only plots. **Values below are read from Figs. 5 and 6**, absolute orientation error in degrees along the radial and angular slices drawn in the figures.

| filter | radial slice, up to 0.4 cycles/px | angular slice, peak |
|---|---|---|
| standard 2-tap, standard 3-tap, Sobel 3-tap | rises to about 10 | about 2.1 |
| optimal 3-tap | rises to about 5 | about 1.5 |
| truncated sinc 15-tap | above 10 near 0.07-0.12; about 7.3 near 0.2; about 6 at 0.4 | about 8 |
| Gaussian 5-tap | peak about 1.7 near 0.31 | about 1.0 |
| Gaussian 7-tap | about 0.35 near 0.22; about 1.2 at 0.4 | about 0.35 |
| optimal 5-tap | about 0.18 near 0.22; about 0.37 at 0.4 | about 0.17 |
| optimal 7-tap | about 0.1 or less at 0.4 | close to 0 |

The colour and axis scales differ: 0-10 degrees for the 2-tap, 3-tap and sinc rows, 0-2 degrees for the others. The slices do not show the largest errors: the error images of the 2-tap, standard 3-tap and Sobel rows saturate above 10 degrees away from the slices (derived from the filters: 14.7 degrees is the largest value for horizontal and vertical frequencies up to 0.4062 cycles/px).

Derived check: analytic grating responses at a radial direction of 26.565 degrees (an assumed angle; the paper does not give it) give 9.78 degrees at 0.4 cycles/px for the standard pairs, 5.02 for the tabulated 3-tap pair, 0.38 for the 5-tap order-1 pair, 1.68 at 0.3 for the 5-tap Gaussian and 1.19 at 0.4 for the 7-tap Gaussian, as plotted. At 0.4 the $p,d_1$ of the 7-tap order-2 set gives 0.12 and that of the order-3 set 0.43; the plot is closer to the former.

## Test of second-order filters (Figs. 7, 8)

Same gratings. $g_{xy}$ is computed with $d_1$ in both directions; $g_{xx}$ ($g_{yy}$) with $d_2$ horizontally (vertically) and $p$ in the other direction. The printed estimator (p. 507) minimises

$$
E(\theta)=\sum_{x,y}\big[g_{xx}\sin^2\theta-g_{xy}\sin\theta\cos\theta+g_{yy}\cos^2\theta\big]^2
$$

Values read from Fig. 8, degrees: standard 3-tap above 10 over most of the range; Gaussian 5-tap about 1.8 near 0.02, zero near 0.23, above 2 beyond 0.33, angular peak about 0.3; optimal 3-tap about 6.3 near 0.02, angular peak about 4.8; optimal 5-tap about 1.0 near 0.02, zero near 0.22, about 0.8 near 0.35, angular peak about 0.1; optimal 7-tap about 0.1 or less, angular peak about 0.05. Fig. 7 plots the Fourier magnitudes of the same filters.

Derived: the principal-axis angle of the matrix $[[g_{xx},g_{xy}],[g_{xy},g_{yy}]]$, computed with the tabulated order-2 sets at 26.565 degrees, gives for 5 taps 0.99, 0.01, 0.82 and 0.42 degrees at 0.02, 0.22, 0.35 and 0.4 cycles/px, and for 7 taps 0.10, 0.06 and 0.08 degrees at 0.02, 0.22 and 0.4, matching Fig. 8. Minimising the printed expression does not give these curves (see "Suspected misprints").

## Statements on accuracy

The authors state that the optimal filters "of comparable (or smaller) support are seen to outperform all of the conventional filters, usually by a substantial margin" (p. 505) and that the orientation errors are "substantially smaller" than those of conventional (first order) and standard and Gaussian (second order) filters (p. 507). The evidence is the synthetic noise-free gratings and the frequency plots. No natural images or noisy data are tested.

# Assumptions

1. Uniform sampling with equal spacing on all axes, of a continuous signal, above the Nyquist rate (§I-A, §I-B).
2. Separable interpolator made of identical symmetric 1-D functions (§II). The authors report that non-separable filters were explored and that the gain in accuracy did not appear worth the cost (§II, §V).
3. All axes treated the same (§II).
4. The quantity of interest is the gradient direction; the design emphasises it over the exact derivative of the original signal (§II, §V).
5. No noise model, no image prior, no model of the imaging sensor (§V).

# Failure regime

- The filters differentiate a low-pass version of the signal (§II).
- Noise is ignored in the design (§V). How the filters behave on noisy input is not evaluated.
- Filters longer than 11 taps are not determined by the primary constraint and depend on the steerability regulariser (§III-A.1).
- Directional filters synthesised with (9) are not exactly rotated copies of one another (§II).
- Errors grow towards high spatial frequencies for the short filters (Figs. 5, 6, 8). Frequencies above 0.4062 cycles/px are not tested.

# Numerical sensitivity

- The minimal eigenvalue is at machine tolerance by $L=11$, and a second one approaches zero for longer filters (§III-A.1).
- Taps are printed to six decimals.
- The 3-tap pair is noticeably less matched than the longer ones and has a ramp gain of 0.85 (derived, table above).
- Border handling: not stated. Noise: ignored. Range of grey values: not stated (the filters are linear and the orientation estimate does not depend on a common scale). Discretisation step: the sample spacing; no iteration or time step, so no stability limit applies. Running time and hardware: not stated. Error measures are orientation error in degrees and the functional (16); no MSE or PSNR.

# Applicability

- Use when: gradient or higher-derivative direction matters on a fixed lattice and a short separable filter is wanted (orientation, edge direction, optical flow and stereo are the uses named in §I and §I-B).
- Don't use when: the derivative of the unsmoothed original signal is required (§II); or when unit gain on a ramp is assumed without rescaling (derived).
- Compared against: binomial 2- and 3-tap differences, Sobel, sampled Gaussian derivatives, truncated sinc (§IV).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Danielsson 1980 (not registered) | "This type of rotation-invariance property was first examined by Danielsson, who compared various standard filter sets based on a similar criterion" (§II, p. 498) | none (no page) | high | Prior use of the criterion, as comparison |
| Simoncelli 1994 (not registered) | "a matched set of filters ... a concept first introduced in [19]" (§V) | none (no page) | high | Own earlier work |
| Farid and Simoncelli 1997 (not registered) | Non-separable designs: "see also [20]" (§V) | none (no page) | medium | Own earlier work |
| image-gradient (concept) | The Sobel operator is one of the comparison filters (§IV-A) | none | high | Filter inside the concept, not a page of its own |

# Connections

- Builds on: Simoncelli, "Design of multi-dimensional derivative filters", ICIP 1994 [19]; Danielsson 1980 [5]; Freeman and Adelson, steerable filters [7].
- Enables: not stated in the paper.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. §I-A: "frequencies no higher than $2\pi/T$ cycles/length at a sampling rate of $T$ samples/length". The units do not fit, and elsewhere $T$ is the sample spacing.
2. (13) has $e^{-j2\pi\omega n}$ while $\omega$ runs over $(-\pi,\pi)$; with that range the exponent would be $e^{-j\omega n}$.
3. (14) and the expanded form below it print a calligraphic $\mathcal D_1$ where the transform $D_1$ is meant. (25) prints $w$ for $\omega$.
4. Fig. 3 caption gives the oblique filter as 30 degrees; the text on p. 503 says $\pi/4$. The caption is wrong (derived): fitting the grey values of panel (c) as a combination of panels (a) and (b) gives equal weights, 45.0 degrees.
5. Second-order estimator, p. 507: the $g_{xy}$ term has coefficient 1. The second directional derivative across the direction $\theta$ has coefficient 2 there (derived, compare (17)). With exact derivatives of a grating at 26.565 degrees the printed form is wrong by 9.7 degrees and the form with 2 by 0 (derived), so the coefficient is a misprint. In addition, minimising the expression with the tabulated filters, with 1 or 2, does not reproduce Fig. 8, while the principal-axis angle does (derived).
6. (20), derived: only the $u_x^3u_y$ and $u_xu_y^3$ terms are said to vanish. The $u_x^2u_y^2$ product between the $u_x^2$ and $u_y^2$ parts of (19) does not integrate to zero over directions, does not appear in (20), and integration over the unit circle would also weight the remaining terms unequally (with residuals $A$, $B$, $C$ of the $u_x^2$, $2u_xu_y$, $u_y^2$ terms the mean is $\tfrac38(A^2+C^2)+\tfrac12B^2+\tfrac14AC$). (20) and (21) are therefore better read as the chosen functional than as the exact integral of (19).
7. Figs. 4 and 6 label "Gassian 7-tap".
8. The Sobel derivative is printed as $(-\sqrt2\;0\;\sqrt2)/3.5$, not the usual $(-1\;0\;1)/2$. It differs only by scale (derived), and Fig. 4 plots the Sobel response with this smaller gain, so it is intentional. Its ramp gain is 0.81.
9. (30) and (31) equal the least-squares minimiser of (29) only if the columns of $F_s$ (or $F_a$) are orthonormal; their normalisation is not stated.

# Not stated

The number of Fourier samples $K$ (derived: solving (25) with $K=128$ samples $\omega=2\pi k/128$, $k=-64,\dots,63$, and no weighting gives the 3-tap and 5-tap order-1 rows of Table I to all six digits; $K=64$ or $K\ge200$ does not); any frequency weighting used for Table I; the gradient-descent step, stopping rule and iteration counts; the angle step in (27); how even-length filters are built; which Table I set the "optimal 7-tap" (order 1) and "optimal 3-tap" (order 2) curves use; the size of the filters shown in Fig. 3; the radial direction and radius of the slices in Figs. 5, 6 and 8; whether the Gaussian prefilters are renormalised to unit sum; the Gaussian second-derivative filter of Figs. 7 and 8; border handling; behaviour under noise; running time.

# Atlas update plan

## UPDATE: image-gradient
Section: frontmatter `sources.references`; # Mathematical Description (Discrete derivative kernels); # Numerical Concerns; # References
- Add `farid2004-differentiation` to `sources.references`.
- Add the design idea of a matched prefilter and derivative pair chosen so that (9) holds, with (16).
- Give the 3-tap and 5-tap first-order taps from Table I in the page's correlation convention: 3-tap $p=(0.229879, 0.540242, 0.229879)$, $d=(-0.425287, 0, 0.425287)$; 5-tap $p=(0.037659, 0.249153, 0.426375, 0.249153, 0.037659)$, $d=(-0.109604, -0.276691, 0, 0.276691, 0.109604)$. Say that the ramp gain is 0.85 and 0.99 (derived) and that magnitudes need rescaling.
- The paper's comparison: on noise-free sinusoidal gratings, along the radial slice drawn in Fig. 5 its Sobel pair has an orientation error of about 10 degrees at 0.4 cycles/px and its optimal 3-tap pair about 5 degrees (read from the plot). State the data and that it is a plot reading.
- Do not attribute any statement about Scharr to this paper, and do not call the 3-tap pair the most isotropic $3\times3$ choice: on the same gratings the $3\times3$ Scharr kernel $(3\,10\,3)/16$ with $(-1\,0\,1)/2$ has smaller orientation errors at the radial slice (derived: 0.10, 0.30, 0.01, 3.3 degrees at 0.1, 0.2, 0.3, 0.4 cycles/px against 0.35, 1.40, 3.15, 5.02 for the 3-tap pair).

# Provenance

- Sampling, sinc derivative, multidimensional sinc: §I-A, §I-B, (1)-(9), Figs. 1, 2 (pp. 496-498).
- Separability and symmetry assumptions, interpolator, filtering formula: §II, (10), (11) (p. 498).
- First-order functional: (12)-(16) (pp. 498-499). Second order: (17)-(21) (p. 499). Higher order: (22), (23) (p. 500).
- Design procedure, uniqueness, steerability: §III-A, (24)-(27) (pp. 500-501). Second and higher order: §III-B, §III-C, (28)-(31) (p. 501). Summary: §III-D (p. 502).
- Coefficients: Table I (p. 500). Code address: footnote 1 (p. 502).
- Frequency responses: Figs. 4 (p. 502), 7 (p. 505). Orientation errors: Figs. 5, 6, 8 (pp. 503, 504, 506). Comparison filter definitions and test set-up: §IV-A, §IV-B (pp. 503, 505, 507).
- Limits and discussion: §V (p. 507).
- Derived values: computed for this note from the Table I digits and the printed filter definitions.
