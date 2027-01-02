---
paper_id: bigun1987-linear-symmetry
title: "Optimal Orientation Detection of Linear Symmetry"
authors: ["J. Bigün", "G. H. Granlund"]
year: 1987
url: https://www2.hh.se/staff/josef/public/publications/bigun87london.pdf
created: 2027-01-02
relevant_atlas_pages: [structure-tensor, image-gradient]
---

Cache edition note: the cached PDF (17 pages) is a LaTeX re-typesetting whose first-page footnote reads "© Proceedings of the IEEE First International Conference on Computer Vision, London, June 8-11, IEEE Computer Society Press, pp. 433-438, 1987". A footnote on p. 8 refers to "Appendix B at the end of this chapter"; the file contains no appendix. It was not compared with the proceedings print. Page numbers below are those of the cached file, equation numbers the paper's.

# Setting

Estimate the dominant orientation of a neighbourhood of an $n$-dimensional image, with a certainty value; implemented and tested in 2-D. Definition 1 (p. 2): an image is a non-negative bounded function $f$ with real or complex values on the Euclidean space $E_n$; it is **linearly symmetric** if its iso-gray values are parallel hyperplanes of dimension $n-1$, that is $f(\bar r) = g(\bar k \cdot \bar r)$ for a 1-D function $g$ and a vector $\bar k$. Lines and edges are linearly symmetric structures (p. 2).

Output in 2-D: the orientation as the double angle $2\varphi_0$ and a certainty $C_{f1}$ or $C_{f2}$, per neighbourhood.

# Core idea

A linearly symmetric image has its Fourier energy on a line through the origin. The orientation of any neighbourhood is therefore estimated by fitting, in the least-squares sense, an axis through the origin to the energy $|\hat f|^2$: the principal-axis problem of rigid-body mechanics, solved by the eigenvector of the least eigenvalue of the inertia matrix. By Parseval's relation the matrix entries are integrals of products of spatial partial derivatives, so no Fourier transform is computed. In 2-D everything reduces to averaging the complex image $(\partial_1 f + j\,\partial_2 f)^2$.

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "a new approach for local orientation detection which is based on the well-known solution of the principal axis problem of rigid bodies in mechanics, but applied in the Fourier domain" (§1, p. 2).
- C2: "the necessary computations can be performed in the spatial domain without doing a Fourier transformation" (Abstract).
- C3: two certainty measures, the relative or the absolute distance between the two eigenvalues (Abstract; §3).
- C4: experiments "confirm an accurate orientation estimation and reliable certainty measure in the presence of additive noise at high as well as low level" (Abstract). The evaluation is qualitative; no error figure is given.
- C5: "We predict that the experimental results of this approach for the 3-D case should be similar to those for 2-D" (§1); a prediction, not tested.

# Prior approaches named (§1, pp. 1-2)

- Direction of the image gradient; the stated drawback is noise amplification, since the gradient enhances high frequencies.
- Linear combination, with complex coefficients, of the magnitudes of 3 or 4 quadrature directional filters [1, Knutsson 1982]: the argument of the result is the orientation, its magnitude the certainty.
- Projection of the neighbourhood onto fixed orthogonal functions [2, Lenz; 3, Hummel].

# Orientation in n dimensions (§2)

## Fourier theorem

**Theorem 1** (p. 2): a linearly symmetric image has a Fourier transform concentrated on a line through the origin:

$$
\mathcal F_n\big(f(\bar k_0^t \bar r)\big)(\bar s) = \mathcal F_1(f)(\bar s^t \bar k_0)\,\delta(\bar s^t \bar u_1)\,\delta(\bar s^t \bar u_2)\cdots\delta(\bar s^t \bar u_{n-1})
$$

with $\bar k_0, \bar u_1, \dots, \bar u_{n-1}$ orthonormal. Detecting linear symmetry is checking for concentration of energy on a line in the Fourier domain. Transforming every neighbourhood is "very cumbersome"; the fit is done in the spatial domain.

## Least-squares formulation

With mass $dm = |\hat f(\bar r)|^2 dE_n$, find the unit vector $\bar k_0$ whose axis $t\bar k_0$ minimises the inertia ($\bar r$ here is a Fourier-domain point):

$$
V_f^2 = \int_{E_n} d^2(\bar r, \bar k_0)\, dm(\bar r) \tag{1}
$$

$$
\min V_f^2 = \min \int_{E_n} d^2(\bar r, \bar k_0)\, |\hat f(\bar r)|^2\, dE_n \tag{2}
$$

$$
d^2(\bar r, \bar k_0) = \big(\bar r - (\bar r^t \bar k_0)\bar k_0\big)^t \big(\bar r - (\bar r^t\bar k_0)\bar k_0\big) = \bar k_0^t \big(I\,\bar r^t\bar r - \bar r\,\bar r^t\big)\bar k_0, \qquad \|\bar k_0\| = 1
$$

$$
V_f^2 = \bar k_0^t\, \mathbf J\, \bar k_0 \tag{3}
$$

$\mathbf J$ has diagonal entries $J_{ii}$ and off-diagonal entries $-J_{ij}$:

$$
J_{ii} = \int_{E_n} \sum_{j\ne i} x_j^2\, |\hat f(\bar r)|^2\, dE_n \tag{4}
$$

$$
J_{ij} = \int_{E_n} x_i x_j\, |\hat f(\bar r)|^2\, dE_n \tag{5}
$$

The minimum is attained by the eigenvector of the least eigenvalue of $\mathbf J$ [4]; $\mathbf J$ is symmetric positive semi-definite.

## Spatial form

**Lemma 1** (p. 4), by Parseval and the derivative rule:

$$
J_{ii} = \frac{1}{4\pi^2}\sum_{j\ne i}\int_{E_n}\Big(\frac{\partial f}{\partial x'_j}\Big)^2 dE_n \tag{6}
$$

$$
-J_{ij} = -\frac{1}{4\pi^2}\int_{E_n}\frac{\partial f}{\partial x'_i}\frac{\partial f}{\partial x'_j}\, dE_n \tag{7}
$$

$x'_j$ is the spatial coordinate corresponding to the Fourier coordinate $x_j$. Derived: the forms (6)-(7) hold for real $f$; for complex $f$ (allowed by Definition 1) the products need a conjugate.

Derived: with $T_{ij} = \frac{1}{4\pi^2}\int \partial_i f\, \partial_j f$, $\mathbf J = \mathrm{tr}(T)\,I - T$. The eigenvectors are those of the gradient tensor $T$, the least eigenvalue of $\mathbf J$ belonging to the largest of $T$; in 2-D the two matrices have the same pair of eigenvalues with the eigenvectors exchanged. The factor $1/4\pi^2$ cancels in the orientation and in $C_{f1}$.

## Uniqueness and degenerate cases (pp. 4-5, 7)

- The orientation is unique when the least eigenvalue is simple. If it is repeated, any axis in its eigenspace (dimension = multiplicity) is equally good.
- $V_f^2 = 0$ if and only if $f$ is linearly symmetric.
- After rotating to eigen-axes $\hat u_i$ ($\mathbf J' = \mathbf P^t \mathbf J \mathbf P$), equal eigenvalues $J'_{00} = J'_{11} = \lambda_0$ give $\int (\partial f/\partial u_0)^2 = \int (\partial f/\partial u_1)^2$ (8): "perfectly balanced" with respect to $\hat u_0, \hat u_1$.
- **Lemma 2** (p. 5): a zero eigenvalue of $\mathbf J$ has multiplicity 1 or $n$; 1 if and only if the image is linearly symmetric, $n$ if and only if it is constant.
- Example of a balanced image (Fig. 1): $A\sin(2\pi a u_1) + A\sin(2\pi a u_2)$, four Fourier masses $m$ at distance $a$ on the axes; every axis through the origin gives the same error (printed $2a^2m^2$). In 3-D, constant along $u_3$, the eigenvalues are printed $2m^2a^2$, $2m^2a^2$, $4m^2a^2$.
- A repeated least eigenvalue in 3-D does not imply parallel iso-gray lines: counter-example $A\sin u_1 + A\sin u_2 + A\sin(u_3/2)$, eigenvalues proportional to $5/2$, $5/2$, $4$.

# 2-D implementation (§3)

Two algorithms with the same orientation, from the eigenvector of the least eigenvalue, and different certainties.

## Window

$$
h_j(\bar r) = f(\bar r)\, w(\bar r, \bar r_j) \tag{9}
$$

$$
w(\bar r, \bar r_j) = \exp\Big(-\frac{4}{d_w^2}\|\bar r - \bar r_j\|^2\Big) \tag{10}
$$

"For simplicity" a Gaussian; $d_w$ controls the "diameter" of the neighbourhood.

## Orientation and double angle

$\pm\bar k_0$ describe the same axis, so the orientation is defined as $2\varphi_0$, with $\varphi_0$ the direction angle of $\bar k_0 = k_x\hat x_1 + k_y \hat x_2$:

$$
\varphi_0 = \tan^{-1}(k_x, k_y) \tag{11}
$$

$$
\lambda_{0,1} = \tfrac12\Big(J_{22} + J_{11} \pm \sqrt{(J_{22}-J_{11})^2 + 4J_{12}^2}\Big) \tag{12}
$$

$$
(J_{11} - \lambda_0)\,k_x - J_{12}\,k_y = 0 \tag{13}
$$

$$
2\varphi_0 = 2\tan^{-1}(k_x, k_y) \tag{14}
$$

From (12)-(14), $2\varphi_0 = \tan^{-1}(J_{22}-J_{11},\, 2J_{12})$, that is

$$
z = J_{22} - J_{11} + j\,2J_{12}, \qquad 2\varphi_0 = \arg z \tag{15}
$$

The two-argument $\tan^{-1}$ takes the cosine part first, then the sine part (derived from (11) and (15)). $\varphi_0$ is the direction of the Fourier-domain axis, which is the dominant gradient direction, normal to the iso-gray lines (derived from Theorem 1 and Definition 1).

## Certainty measures

A linear symmetry is probable when $\lambda_0$ is small relative to $\lambda_1$; ideal when $\lambda_0 = 0$ and $\lambda_1 \gg 0$.

$$
C_{f1} = \Big(\frac{\lambda_1-\lambda_0}{\lambda_1+\lambda_0}\Big)^c = \Bigg[\frac{\sqrt{(J_{22}-J_{11})^2+4J_{12}^2}}{J_{22}+J_{11}}\Bigg]^c = \Big(\frac{|z|}{J_{22}+J_{11}}\Big)^c \tag{16}
$$

$c > 0$ controls the dynamic range; $C_{f1} = 0$ by definition when $J_{22}+J_{11} = 0$ (constant image). It equals 1 if and only if $\lambda_0 = 0$ and decreases as the eigenvalues approach each other, which tests for a repeated $\lambda_0$.

$$
C_{f2} = \lambda_1 - \lambda_0 = |z| \tag{17}
$$

With $\lambda_0 = 0$ it still varies with $\lambda_1$: a linearly symmetric neighbourhood of small energy counts as less reliable although its orientation is correct. "This is justified when it is desired that the certainty decreases continuously as the image becomes constant."

## Discretisation

The band-limited image is reconstructed from samples $f_i$ through an "interpixel function" $\mu$:

$$
f(\bar r) = \sum_i f_i\, \mu(\bar r - \bar r_i) \tag{18}
$$

$$
\mu(\bar r) = \exp\Big(-\frac{4}{d_p^2}\|\bar r\|^2\Big) \tag{19}
$$

The ideal $\mu$ is the inverse Fourier transform of the passband indicator; the Gaussian is chosen for concentration in both domains and is not strictly band-limited.

The paper's approximation to $J_{11}$:

$$
J^j_{11} = \frac{1}{4\pi^2}\int_{E_2}\Big(\frac{\partial h_j}{\partial x_2}\Big)^2 dE_2 = \frac{1}{4\pi^2}\sum_i\Big(\frac{\partial f(\bar r_i)}{\partial x_2}\Big)^2 \int_{E_2}\exp\Big(-\frac{4}{d_p^2}\|\bar r+\bar r_j-\bar r_i\|^2 - \frac{4}{d_w^2}\|\bar r\|^2\Big)dE_2 \tag{20}
$$

using

$$
\Big(\frac{\partial f(\bar r)}{\partial x_2}\Big)^2 = \sum_i \Big(\frac{\partial f(\bar r_i)}{\partial x_2}\Big)^2 \mu(\bar r - \bar r_i) \tag{21}
$$

which requires a version of $\partial f/\partial x_2$ "oversampled by at least a factor 2 in every dimension", because squaring doubles the passband; this "can be removed easily by resampling, if necessary".

Derived: the window enters (20) once, applied to the squared derivative of $f$. The literal derivative of $h_j = f w$ would have a term in $\partial w$ and the weight $w^2$.

$$
J^j_{11} = \frac{1}{4\pi^2}\sum_i \Big(\frac{\partial f(\bar r_i)}{\partial x_2}\Big)^2 m^j_i \tag{22}
$$

$$
m^j_i = \frac{\pi}{4}\frac{d_p^2 d_w^2}{d_p^2+d_w^2}\exp\Big(-\frac{4}{d_p^2+d_w^2}\|\bar r_j - \bar r_i\|^2\Big) \tag{23}
$$

So (22) is a Gaussian convolution. The filter is truncated "when it has decreased to about 1% of its maximum". Derived: that is at radius $1.07\sqrt{d_p^2+d_w^2}$, and the Gaussian's standard deviation is $\sqrt{(d_p^2+d_w^2)/8}$.

$$
J^j_{22} = \frac{1}{4\pi^2}\sum_i\Big(\frac{\partial f(\bar r_i)}{\partial x_1}\Big)^2 m^j_i, \qquad J^j_{12} = \frac{1}{4\pi^2}\sum_i \frac{\partial f(\bar r_i)}{\partial x_1}\frac{\partial f(\bar r_i)}{\partial x_2}\, m^j_i \tag{24}
$$

## Complex form

$$
z^j = \frac{1}{4\pi^2}\sum_i \Big(\frac{\partial f(\bar r_i)}{\partial x_1} + j\frac{\partial f(\bar r_i)}{\partial x_2}\Big)^2 m^j_i = \frac{1}{4\pi^2}\sum_i u_i\, m^j_i \tag{25}
$$

$$
u_i = \Big(\frac{\partial f(\bar r_i)}{\partial x_1} + j\,\frac{\partial f(\bar r_i)}{\partial x_2}\Big)^2 \tag{26}
$$

$$
J^j_{11} + J^j_{22} = \frac{1}{4\pi^2}\sum_i |u_i|\, m^j_i \tag{27}
$$

$$
2\varphi_0 = \arg(u * m), \qquad C_{f1} = \frac{|u*m|^c}{(|u|*m)^c}, \qquad C_{f2} = \frac{1}{4\pi^2}\,|u*m| \tag{28}
$$

All operations outside the convolutions are pointwise. $u$ is the gradient, read as a complex number, squared: its argument is twice the gradient angle, so opposite gradients add instead of cancelling (derived reading of Eqs. 11 and 26).

**Derivative filters**, from the same expansion (printed with $\partial/\partial x_i$):

$$
\frac{\partial f(\bar r_j)}{\partial x_1} = \sum_i f_i\, \frac{\partial}{\partial x_1}\mu(\bar r_j - \bar r_i) \tag{29}
$$

a filter that is negligible outside a small region (a Gaussian derivative, given (19)).

**Cost** (§5): 5 real convolutions for $C_{f1}$ with $2\varphi_0$, 4 for $C_{f2}$ with $2\varphi_0$. For band-limited $f$ the compact forms are $\dfrac{m*(\nabla * f)^2}{m*|\nabla * f|^2}$ (complex; the case $c = 1$) and $m*(\nabla * f)^2$, with $\nabla = D_{x_1} + j D_{x_2}$ the complex gradient filter. The complex result can be shown on a colour monitor, magnitude as intensity and argument as colour [7]. Computer used: GOP-300. Running time is not given.

# Experiments (§4)

Procedure: (1) compute $\partial_1 f + j\,\partial_2 f$ with (29) and square it; (2) compute $2\varphi_0$ and $C_{f1}$ or $C_{f2}$ with (28).

**Test image** (Fig. 2): concentric circular sine waves, so that all directions occur, with exponentially increasing frequency in the radial direction (in the figure the rings get finer toward the centre). The right half has added uncorrelated white Gaussian noise, mixed as $0.25 f_i + 0.75 Y_i$ with $Y_i \sim N(0,32)$; the left half is $0.25 f_i$. Profiles are taken along a straight line through the centre; the profile axis runs from 0 to 507, with 253 marked (Figs. 3-5). Image size, gray value range and the amplitude of $f$ are not stated; whether 32 is the variance or the standard deviation is not stated. The text says the proportion is varied, but results are shown for one.

**Filter size observation** (p. 11): the size of the first-step (derivative) filter affects the orientation accuracy more than the size of the Gaussian neighbourhood of the second step. Reason given: natural errors (aliasing, discretisation, measurement) are mostly high-frequency, and squaring the gradient image carries them to lower frequencies, so they are hard to remove by a larger low-pass filter.

**Orientation profiles** (Fig. 3, range $-\pi$ to $\pi$; both should be constant):

| Graph | Derivative filter | Gaussian averaging filter |
|---|---|---|
| 1 | 9×9 | 15×15 |
| 2 | 5×5 (Gaussian derivative) | 21×21 |

The authors: with configuration 2 noise is removed at low and medium frequencies, while at high frequencies the estimate is not as good as at lower frequencies. Read from the plot: on the noise-free side both graphs are constant over most of the range and break down near the centre; on the noisy side they fluctuate, strongly near the centre.

**Certainty profiles** (Fig. 4, for orientation profile 1): graph 1 is $C_{f1}$ with $c = 6$, graph 3 $C_{f1}$ with $c = 1$, graph 2 $C_{f2}$. Read from the plot: on the noise-free side $C_{f1}$ is close to 1 for both $c$ over the ring pattern, while $C_{f2}$ is a single hump; on the noisy side graph 1 lies mostly below graph 2, and graph 2 below graph 3. The authors: $C_{f2}$, not being a relative measure, "has a high degree of frequency dependence" and is "considerably more 'suspect' outside of the pass band".

**Frequency selectivity of $C_{f2}$** (Fig. 5): differentiation in the first step and averaging in the second multiply an increasing and a decreasing function of frequency, so the centre frequency can be moved by the two filter scales. Graph 1: 15×15 and 21×21, peaking at lower frequencies; graph 2: 5×5 and 19×19, at higher ones (positions read from the plot). The authors: usable to restrict orientation measurements to neighbourhoods of a priori known frequencies.

No numerical orientation error, no comparison with another method and no 3-D experiment is reported.

# Conclusion (§5)

The authors state: the problem is experimentally solved in the Fourier domain for 2-D; 3-D "is possible to solve in a similar way"; 2-D was evaluated first partly because 3-D orientations with certainties are hard to display; even without an obvious linear symmetry the estimate is optimal in the least-squares sense.

# Assumptions

1. $f$ band-limited (§3, §5). Soft: the chosen interpolation Gaussian is not strictly band-limited.
2. Squared derivatives sampled at twice the rate of the image (§3). Soft; the violation aliases high frequencies.
3. A single dominant orientation per neighbourhood, for the orientation to describe the structure; otherwise the fit is still defined and the certainty is low (§2, §5). Hard for interpretation.
4. Real gray values, for the spatial form (derived, see above).

# Failure regime

- Constant neighbourhood: all eigenvalues zero, no orientation; $C_{f1} = 0$ by definition (§3).
- Balanced neighbourhood ($\lambda_0 = \lambda_1$): no unique orientation (§2).
- High frequencies: the orientation estimate degrades, with noise carried to lower frequencies by squaring (§4).
- Derived from (16)-(17): $C_{f1}$ does not depend on contrast, so weak structure can have high certainty; $C_{f2}$ depends on contrast and frequency (§3, §4).

# Numerical sensitivity

- $C_{f2}$ carries squared gray-level gradient units and the filter normalisation; (23) includes the factor $\frac{\pi}{4}\frac{d_p^2 d_w^2}{d_p^2+d_w^2}$. $C_{f1}$ is dimensionless.
- Derived: with $m \ge 0$, $|u*m| \le |u|*m$, so $0 \le C_{f1} \le 1$; the ratio is $0/0$ in flat areas.
- A large $c$ (6 in Fig. 4) lowers the certainty of noisy neighbourhoods while values near 1 stay near 1.

# Applicability

- Use when: a dense orientation field with a confidence is needed, from separable convolutions only.
- Don't use when (derived): two or more orientations in one neighbourhood must be separated; a localised point is needed (the paper gives none).
- Compared against: gradient direction, quadrature filter combination, projection onto basis functions, in prose only.

# Stated relations

No relation toward an existing Atlas page or a registered paper is stated.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| Knutsson 1982 (not registered) | "Another approach is to combine linearly the magnitudes of a number, 3 or 4, of quadrature, directional filters, [1]" (§1) | none (no id) | high | Alternative method. This is the 1982 dissertation, not the 1989 tensor paper cited on the structure-tensor page. |
| Lenz 1985; Hummel 1979 (not registered) | "finding the local orientation by projecting the neighbourhood to a number of fixed orthogonal functions" (§1, refs. [2,3]) | none (no id) | high | Alternative methods. |
| Bigün and Granlund 1986; Bigün 1986 (not registered) | principal-axis solution "applied in the Fourier domain [5, 6,10]" (§1) | none (no id) | high | The authors' earlier symmetry modelling. |

# Connections

- Builds on: Bigün and Granlund 1986, Bigün 1986, Meriam (statics); none registered.
- Enables: the authors name detection of lines and edges and orientation estimation in applications (§1).
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. §1 announces definition, 2-D application and experiments as Sections 1, 2, 3; the headings are 2, 3, 4. §5 uses the announced numbers.
2. Definition 1 requires $f$ to be non-negative and allows complex values; the sinusoidal examples take negative values.
3. Proof of Theorem 1: $\bar r = t\bar k_o + u_2\bar u_1 + u_2\bar u_2\dots$ should begin $u_1\bar u_1$; a comma stands for a factor in the exponent; $f(t)$ is the 1-D profile.
4. Eq. 2 text: $dE_n = dx_1 dx_1 \cdots$ and $\bar r = x_1.\hat x_1 + \hat x_2 \dots$ should read $dx_1 dx_2 \cdots$ and $x_1\hat x_1 + x_2 \hat x_2 + \dots$.
5. Eq. 12 prints $\lambda_{0,1}$ with $\pm$. $\lambda_0$ is the least eigenvalue in (13), (16) and (17), so it takes the minus sign (the order should be $\mp$).
6. Distance formula: the second line prints $\bar k^t(\dots)\bar k^t$ without the subscript; the last factor must be $\bar k_0$.
7. Fig. 1 example: with $m$ the energy (mass) of a site, the error is $2ma^2$, not $2a^2m^2$, and the 3-D eigenvalues are $2ma^2, 2ma^2, 4ma^2$ (derived from Eq. 2, linear in $m$).
8. 3-D counter-example: Fourier sites printed $(\pm1,\pm1,0)$, $(0,0,\pm\frac12)$. With equal masses these give eigenvalues in the ratio $4.5 : 4.5 : 8$. The stated $5/2, 5/2, 4$ and the stated sum of three sinusoids correspond to the sites $(\pm1,0,0)$, $(0,\pm1,0)$, $(0,0,\pm\frac12)$ (derived).
9. Eq. 20 prints $4/(d_w^2\|\bar r\|^2)$ in the exponent; Eq. 23 has $\frac{4}{d_w^2}\|\bar r\|^2$.
10. Eq. 29 differentiates with respect to $x_i$; it should be $x_1$.
11. §4: "$C_{f2}$ is given by profile 1". The Fig. 4 caption and the preceding sentence give profiles 1 and 3 to $C_{f1}$; $C_{f2}$ is profile 2.
12. "$d_\omega$" in the text under Eq. 10 is $d_w$.
13. Footnote on p. 8 cites an Appendix B that the file does not contain; the step from (12)-(14) to $2\varphi_0 = \tan^{-1}(J_{22}-J_{11}, 2J_{12})$ is therefore not shown.
14. References [8] and [9] are listed and not cited in the text.
15. §4 says the profiles "at the left part of the test circles" demonstrate the noise effects; the noise is on the right half (Fig. 2). The intended part is unclear.

# Not stated

- Values of $d_p$ and $d_w$, and how the quoted filter sizes relate to them.
- The derivative kernel coefficients and their normalisation.
- Whether the derivative images were oversampled in the experiments, as (21) requires.
- Image border handling.
- Image size, gray value range, sine amplitude; whether $N(0,32)$ gives variance or standard deviation.
- Any error measure for orientation, and running time.
- A threshold on either certainty, and a recommended $c$.
- The 3-D implementation and certainty measures for $n > 2$.

# Atlas update plan

The paper is cited in the body of `structure-tensor` and supplies the coherence measure there. It needs no page of its own: its 2-D result is the orientation and coherence part of that concept. No relation is recorded.

## UPDATE: structure-tensor
Section: Mathematical Description
- Add the origin: least-squares fit of an axis to the Fourier energy (Eqs. 2-3), equal to gradient integrals by Parseval (Eqs. 6-7).
- Add the double-angle form $z = \sum w\,(I_x + jI_y)^2$, orientation $\arg z = 2\varphi_0$, coherence $(|z|/\sum w\,|I_x+jI_y|^2)^c$ (Eqs. 15, 16, 28).
- The page's sentence "certainty measure of Bigün and Granlund 1987, with exponent 2" is consistent with Eq. 16; state that $c$ is a free positive constant in the paper (its experiments use 1 and 6).
- Add the second measure $\lambda_1-\lambda_0$ (Eq. 17).
- Add `bigun1987-linear-symmetry` to `sources.references`.

## UPDATE: image-gradient
Section: none required
- No edit proposed.

# Provenance

- Abstract, §1: pp. 1-2. Definition 1, Theorem 1 and proof: p. 2.
- Eqs. 1-5: p. 3. Lemma 1, Eqs. 6-8: p. 4. Lemma 2, Fig. 1 discussion: p. 5; Fig. 1: p. 6. Counter-example: p. 7.
- §3, Eqs. 9-12: p. 7. Eqs. 13-17: p. 8. Eqs. 18-23: p. 9. Eqs. 24-28: p. 10. Eq. 29, GOP-300: p. 11.
- §4 text: p. 11; Fig. 2: p. 12; Fig. 3: p. 13; Fig. 4 and text: p. 14; Fig. 5: p. 15.
- §5: p. 16. References: p. 17.
