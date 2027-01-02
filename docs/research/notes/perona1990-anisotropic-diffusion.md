---
paper_id: perona1990-anisotropic-diffusion
title: "Scale-Space and Edge Detection Using Anisotropic Diffusion"
authors: ["P. Perona", "J. Malik"]
year: 1990
url: https://authors.library.caltech.edu/6498/1/PERieeetpami90.pdf
created: 2027-01-02
relevant_atlas_pages: [scale-space, canny-edge-detector, kaze, image-gradient, energy-minimization]
---

Cache edition note: the cached PDF is a scan with a recognised text layer of the journal article, IEEE TPAMI 12(7):629-639, July 1990 (11 pages). Equations below were read from the rendered pages. Page numbers are the printed journal pages. The paper has one appendix (proof of the maximum principle). Bracketed numbers are the paper's own reference numbers.

# Setting

A grey-level image $I_0(x,y)$ is embedded in a one-parameter family $I(x,y,t)$ with $I(x,y,0) = I_0(x,y)$; $t$ is the scale parameter (§I). The baseline is linear scale space, the convolution of $I_0$ with a Gaussian $G(x,y;t)$ of variance $t$ (Eq. 1), which the paper writes as the solution of the heat equation (Eqs. 1-2, p. 629):

$$
I(x,y,t) = I_0(x,y) * G(x,y;t), \tag{1}
$$

$$
I_t = \Delta I = I_{xx} + I_{yy}. \tag{2}
$$

Koenderink derives the diffusion equation from two criteria, causality and homogeneity-isotropy (blurring is space invariant); the paper keeps the first and replaces the second (§I).

The paper states no noise model and no range of grey values. Output: a family of piecewise smoothed images, from which edges are taken by thresholding the gradient or by thinning and linking (§VI-A, Figs. 16-17).

# Core idea

Let the diffusion coefficient vary in space and scale, so that smoothing happens inside regions and not across their boundaries (§III, p. 630):

$$
I_t = \mathrm{div}\big(c(x,y,t)\,\nabla I\big) = c(x,y,t)\,\Delta I + \nabla c\cdot\nabla I . \tag{3}
$$

The ideal coefficient is 1 inside regions and 0 on boundaries; since boundaries are unknown, an edge estimate $E(x,y,t)$ is used, and $c = g(\|E\|)$ with $g$ nonnegative, monotonically decreasing and $g(0) = 1$ (§III, p. 631, Fig. 4). The paper takes the simplest estimate, $E = \nabla I$ of the current image:

$$
c(x,y,t) = g\big(\|\nabla I(x,y,t)\|\big). \tag{4}
$$

With a suitable $g$ this "will not only preserve, but also sharpen" edges (§IV, p. 631).

Derived: $c$ is a scalar, so the continuous model (3)-(4) is a space-variant diffusion that does not prefer a direction through its coefficient; the discrete scheme actually used (Eq. 10 below) has a diagonal conduction tensor, as the paper says in §V.

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "we suggest a new definition of scale-space, and introduce a class of algorithms that realize it using a diffusion process" (Abstract).
- C2: the "no new maxima should be generated at coarse scales" property of linear scale space is preserved (Abstract; §IV-A).
- C3: region boundaries stay sharp, giving "a high quality edge detector which successfully exploits global information" (Abstract).
- C4: elementary local operations replicated over the image, suited to parallel hardware (Abstract; §VI-A).

## Scale-space criteria stated by the paper (§II, p. 630)

1. Causality: no spurious detail is generated passing from finer to coarser scales.
2. Immediate localization: at each resolution the region boundaries are sharp and coincide with the semantically meaningful boundaries at that resolution.
3. Piecewise smoothing: at all scales intraregion smoothing occurs preferentially over interregion smoothing.

Linear scale space fails 2 and 3: coarse-scale edges are shifted from their true positions (Fig. 2, 1-D), junctions are destroyed in 2-D, and recovering positions needs tracking across scales, which is "complicated and expensive" [5] (§II).

# Maximum principle

**Continuous (§IV-A, p. 631; Appendix, pp. 637-638).** If $c$ is nonnegative and differentiable, the solution of (3) takes its maxima and minima on the initial condition and on the boundary of the domain; with adiabatic boundaries ($\nabla_x I = 0$ on the sides) only on the initial condition. The paper uses this to establish causality, identifying features with blobs of $I(x,y,t)$, whose birth would require a new maximum or minimum.

The Appendix proves a slightly more general statement: $f$ continuous on the closure of the cylinder $D = A\times(a,b)$, with $C(x,t)\,f_t - c(x,t)\,\Delta f - \nabla c\cdot\nabla f \le 0$ and $C > 0$, reaches its maximum on the side and initial parts of the boundary (Eq. 20); the proof shows it first for the strict inequality (Eqs. 21-22) and then for $g = f - \lambda(t-a)$. The proof is adapted from John [10].

**Limit stated by the paper (Appendix, p. 638).** If $c = c(t)$ only, all spatial derivatives of a solution also obey the maximum principle. When $c$ varies in space this is not true in general: anisotropic diffusion can increase the gradient magnitude of edges.

# Edge sharpening: the flux argument (§IV-B, pp. 631-632)

The edge is modelled as a step convolved with a Gaussian, aligned with the $y$ axis (Fig. 5), so the analysis is 1-D. With the flux

$$
\phi(I_x) \doteq g(I_x)\cdot I_x,
$$

Eq. 3 becomes

$$
I_t = \frac{\partial}{\partial x}\phi(I_x) = \phi'(I_x)\, I_{xx}. \tag{5}
$$

For $c > 0$ the solution is smooth and derivatives may be exchanged:

$$
\frac{\partial}{\partial t}(I_x) = \frac{\partial}{\partial x}(I_t) = \phi''\, I_{xx}^2 + \phi'\, I_{xxx}. \tag{6}
$$

Take $I_x > 0$. At the inflection point $I_{xx} = 0$ and $I_{xxx} \ll 0$, so near it $\partial_t I_x$ has the sign opposite to $\phi'(I_x)$: the slope decreases where $\phi' > 0$ and increases, i.e. the edge sharpens, where $\phi' < 0$. The steepening is not a rescaling of the edge, which would violate the maximum principle (§IV-B).

**Flux shape (Fig. 6).** $\phi$ increases up to a threshold and decreases beyond it, which blurs small discontinuities and sharpens edges. Example given:

$$
g(I_x) = \frac{C}{1 + (I_x/K)^{1+\alpha}},\qquad \alpha > 0.
$$

The threshold is "related to $K$, and $\alpha$" (§IV-B).

Derived: for this family $\phi'$ vanishes at $I_x = \alpha^{-1/(1+\alpha)}K$; with $\alpha = 1$ exactly at $K$, with peak flux $CK/2$. For non-integer $1+\alpha$ and $I_x < 0$ the expression needs $|I_x|$.

**2-D form (derived; not in the paper).** With $s = \|\nabla I\|$, $\xi$ the unit tangent to the level line and $\eta$ the gradient direction, $\mathrm{div}(g(s)\nabla I) = g(s)\, I_{\xi\xi} + \phi'(s)\, I_{\eta\eta}$. Smoothing along an edge keeps the coefficient $g > 0$; across the edge the coefficient is $\phi'$, negative above the flux peak. The paper analyses only the 1-D case.

**What the paper says about ill-posedness and noise (§IV-B, pp. 631-632; §VII, p. 637).**
- Reconstructing blurred images by high-pass filtering or by running the linear diffusion backwards in time "is an ill-posed problem, and gives rise to numerically unstable computational methods, unless the problem is appropriately constrained or reformulated [9]" (§IV-B). This is said of backward linear diffusion, not of Eqs. 3-4.
- Where $\phi'(I_x) < 0$ the diffusion "may be thought of as running 'backwards'". The paper says the concern about instability and noise amplification "is unwarranted: the maximum principle guarantees that ripples are not produced. Experimentally one observes that the areas where $\phi'(I_x) < 0$ quickly shrink, and the process keeps stable."
- The paper proves no existence, uniqueness or continuous dependence on the data for Eqs. 3-4 with a nonmonotone flux. The maximum principle bounds the range of values; by itself it does not give these properties (derived).
- §VII: when the noise produces gradients larger than those of the edges and the noise level varies significantly across the image, "the scheme that we have described proves insufficient". A global noise estimate is then not accurate locally, and the local gradient value alone cannot separate noise from edges. If the typical contrast varies considerably, $K$ has to be set locally. The authors suggest local contrast and noise estimates; none is given.

# Discrete scheme (§V, pp. 632-633)

Square lattice, brightness on the nodes, conduction coefficients on the arcs (Fig. 7), 4-nearest-neighbour Laplacian:

$$
I_{i,j}^{t+1} = I_{i,j}^{t} + \lambda\,\big[c_N\cdot\nabla_N I + c_S\cdot\nabla_S I + c_E\cdot\nabla_E I + c_W\cdot\nabla_W I\big]_{i,j}^{t}, \qquad 0 \le \lambda \le 1/4, \tag{7}
$$

the bound on $\lambda$ being stated as required "for the numerical scheme to be stable". $\nabla_{\cdot}$ with a compass subscript is a nearest-neighbour difference (not the gradient):

$$
\begin{aligned}
\nabla_N I_{i,j} &\equiv I_{i-1,j} - I_{i,j}, & \nabla_S I_{i,j} &\equiv I_{i+1,j} - I_{i,j},\\
\nabla_E I_{i,j} &\equiv I_{i,j+1} - I_{i,j}, & \nabla_W I_{i,j} &\equiv I_{i,j-1} - I_{i,j}.
\end{aligned} \tag{8}
$$

Coefficients are updated at every iteration from the gradient at the arc midpoint (Eq. 9, printed with half-integer indices; see misprint 2). The scheme used for the pictures takes the projection of the gradient on the arc, i.e. the neighbour difference:

$$
c_{N_{i,j}}^t = g\big(|\nabla_N I_{i,j}^t|\big),\;\;
c_{S_{i,j}}^t = g\big(|\nabla_S I_{i,j}^t|\big),\;\;
c_{E_{i,j}}^t = g\big(|\nabla_E I_{i,j}^t|\big),\;\;
c_{W_{i,j}}^t = g\big(|\nabla_W I_{i,j}^t|\big). \tag{10}
$$

Properties stated for Eq. 10 (§V):
- It is not the exact discretisation of Eq. 3 but of a similar equation with a diagonal conduction tensor with entries $g(|I_x|)$, $g(|I_y|)$ instead of $g(\|\nabla I\|)$ twice.
- The total amount of brightness is preserved.
- The flux through an arc depends only on the two end nodes, which suits analog VLSI [19] (Fig. 8: resistors with the I-V characteristic of Fig. 6).
- Less crude gradient approximations gave "perceptually similar results" at higher cost.

**Start and border.** Initial condition: the original image. Adiabatic boundary: "setting the conduction coefficient to zero at the boundaries of the image" (§V, p. 633).

Derived: with $\phi(s) = s\,g(|s|)$ the update is $I^{t+1}_{i,j} = I^t_{i,j} + \lambda\sum_{d} \phi(\nabla_d I^t_{i,j})$. The zero border coefficient is the same as padding with replicated edge pixels. Each arc gets the same coefficient from both ends, which gives the conservation of the mean.

**Discrete maximum principle (Eqs. 11-13, p. 633).** For $\lambda \in [0, 1/4]$ and $c \in [0,1]$, whatever the gradient approximation,

$$
(I_m)^t_{i,j} \le I^{t+1}_{i,j} \le (I_M)^t_{i,j}, \tag{11}
$$

where $I_M$, $I_m$ are the maximum and minimum of the node and its four neighbours at iteration $t$. Proof: rewrite Eq. 7 as $I^t_{i,j}\,(1 - \lambda\sum c) + \lambda\sum c\,I_{\text{neighbour}}$, which has nonnegative weights summing to 1 (Eqs. 12-13).

# Conductance functions used (§V, p. 633)

$$
g(\nabla I) = \exp\!\big(-(\|\nabla I\|/K)^2\big)
$$

and

$$
g(\nabla I) = \frac{1}{1 + \big(\|\nabla I\|/K\big)^2}.
$$

The paper: "the first privileges high-contrast edges over low-contrast ones, the second privileges wide regions over smaller ones". The images of Fig. 9 were obtained with the exponential, Figs. 12-14 with the rational one. Other functions gave perceptually similar results. In the discrete scheme of Eq. 10 the argument is the absolute neighbour difference.

Derived: the flux of the rational function peaks at $s = K$ (value $K/2$); that of the exponential at $s = K/\sqrt2$ (value $\approx 0.429K$). The same $K$ therefore does not give the same sharpening threshold for the two functions, and §VII's "abscissa $K$ of the peak" holds for the rational one only. A constant $g \equiv 1$ gives linear diffusion (the paper: "Gaussian blurring", Fig. 3).

# Setting $K$ and the scale

- $K$ "was fixed either by hand at some fixed value (see Figs. 9-14), or using the 'noise estimator' described by Canny [4]: a histogram of the absolute values of the gradient throughout the image was computed, and $K$ was set equal to the 90% value of its integral at every iteration (see Fig. 12(b))" (§V, pp. 633-634). No numerical value of $K$ is printed anywhere.
- §VII: the peak abscissa $K$ of the flux "has to be set according to the typical contrast value".
- The scale is the number of iterations. Counts shown: 0, 2, 4, 8, 16, 32 (Fig. 3, linear diffusion, 8-neighbour implementation); 10, 20, 80 (Fig. 12); 20, 60, 120, 160, 220, 280, 320, 400 (Fig. 14). The paper gives no stopping rule.
- Derived: with adiabatic boundaries and $g > 0$, the only stationary states of Eq. 7 are constant images, and the mean is conserved; there is no data term that holds the result near $I_0$.

# Experiments (§V-VI)

All results are qualitative; there is no error measure, no table and no timing.

| Figure | Content | Settings stated |
|---|---|---|
| 3 | Linear isotropic diffusion | 0-32 iterations, discrete 8-nearest-neighbour |
| 9 | Canaletto painting "View in Venice" [3]: (a) original, (b) diffused; a third panel (c) is not explained | exponential $g$ |
| 10 | Edges on the same image: anisotropic diffusion vs Canny | none |
| 11 | Scale space of horizontal line 400 of 480 | diffusion run in 2-D |
| 12 | Original, diffused, edges, Canny edges at comparable scales | 10, 20, 80 iterations; Canny kernel variance 1, 2, 4 pixels |
| 13 | 3-D brightness plot before and after | rational $g$ |
| 14 | Scale space | 20-400 iterations |
| 15 | Canny edges with linear smoothing | Gaussian variance 1/2, 1, 2, 4, 8, 16 pixels |
| 16 | Edges of Fig. 14 by thresholding the gradient | no linking; thinning only at finer scales |
| 17 | Edges of Fig. 14 with thinning and linking [4] | - |

Read from the plot labels of Fig. 13: brightness spans 7 to 252 before smoothing and 54 to 223 after.

# Comparison with other schemes (§VI)

**Fixed-neighbourhood detectors, represented by Canny [4] (§VI-A).** Their difficulties per the authors: the trade-off between localization and detectability of linear filtering, and combining outputs of filters at multiple scales. Advantages claimed for diffusion:
- Locality: size and shape of the smoothing neighbourhood adapt to the image; edge junctions survive.
- Simplicity: 4-8 differences, a function evaluation or table look-up and 4-8 sums per node of a 4 (8) connected lattice; edges are sharpened, so thinning and linking are "almost unnecessary", especially at coarse scales.
- Parallelism.

Stated disadvantage: on sequential machines it is computationally more expensive than convolution-based detectors, because a continuum of scales is generated instead of a few.

**Energy-based and Markov random field methods (§VI-B).** Methods such as Geman-Geman [6], Marroquin [14], Blake-Zisserman [2] and Mumford-Shah [16] minimise

$$
U(\vec z) = \sum_{i\in I,\,j\in N(i)} V(z_i, z_j) + \sum_{i\in I} W_i(z_i) \tag{14}
$$

or maximise $P_z(\vec z) = \frac1K e^{-U(\vec z)}$ (Eq. 15). Dropping the data term (Eq. 16), gradient descent with $V$ even (Eq. 17: $\nabla U_i = 2\sum_{j\in N(i)} \dot V(z_i - z_j)$) is

$$
\frac{\partial}{\partial t} z_i = -A\sum_{j\in N(i)} \dot V(z_i - z_j), \tag{18}
$$

which the paper rewrites by defining $\phi = -\dot V$ (odd, $\phi(0)=0$) as $\phi(s) = s\,c(s)$, $c$ even and positive, to get (as printed; see misprint 3)

$$
\frac{\partial}{\partial t} z_i = A\sum_{j\in N(i)} c(z_j - z_i)\cdot(z_j - z_i), \tag{19}
$$

i.e. Eqs. 7, 8, 10 on the 4-neighbour lattice. The derivatives of the local energies of [6], [15], [2] resemble the flux shape of §IV-B (Fig. 18). In anisotropic diffusion the data enter only as the initial condition; in the energy methods a data term ties the solution to the data and makes the energy nonconvex, requiring slower optimisers (simulated annealing), with GNC [2] perhaps the exception.

# Assumptions

1. Boundaries that matter are marked by gradients large relative to $K$, noise and texture by small ones (§III, §VII). Hard.
2. Noise level and typical contrast are roughly uniform over the image, since one global $K$ is used (§VII). Hard.
3. $c \ge 0$ and differentiable for the continuous maximum principle; $c\in[0,1]$ and $\lambda\in[0,1/4]$ for the discrete one (Appendix, §V).
4. The edge analysis assumes a blurred straight step, 1-D (§IV-B).

# Failure regime

- Noise gradients larger than edge gradients with spatially varying noise (§VII).
- Strongly varying contrast with a global $K$ (§VII).
- Derived: an isolated noisy pixel with differences far above $K$ has small coefficients, since the edge estimate is taken on the unsmoothed current image. In this note's run (one pixel 200 grey levels above a flat background, $K = 10$, $\lambda = 1/4$) the exponential left it unchanged after 1000 iterations; the rational function lowered it slowly, to 191 of 250 after 100 iterations, and had removed it after about 250.

# Numerical sensitivity

- $K$ is in grey-value units and must be compared with nearest-neighbour differences (Eq. 10), so it scales with the grey range of the image (derived).
- $\lambda \le 1/4$ with $g \le 1$ for the 4-neighbour scheme (§V). No bound is given for the 8-neighbour variant.
- Derived, with this note's run: at $\lambda = 1/4$ no violation of Eq. 11 was found on random images for either $g$. Above it Eq. 11 fails: $g \equiv 1$ grows without bound at $\lambda = 0.26$, while the two nonlinear $g$ settle into a checkerboard oscillation whose neighbour differences satisfy $g = 1/(4\lambda)$ (at $\lambda = 0.3$, $K = 20$: $\pm 4.3$ grey levels for the exponential, $\pm 4.5$ for the rational function).
- Backward diffusion above the flux peak is bounded by the discrete maximum principle (Eq. 11).
- Conservation of total brightness needs the same coefficient on an arc from both ends (holds for Eq. 10; derived).

# Applicability

- Use when: noise is small compared with the edge contrast and multiscale regions with sharp, well-placed boundaries are wanted (§VI, §VII).
- Don't use when: noise gradients exceed edge gradients and the noise level varies over the image, or the typical contrast varies strongly under one global $K$ (§VII); a few fixed scales on a sequential machine are enough and cost matters (§VI-A).
- Compared against: linear (Gaussian) scale space (Figs. 3, 15), Canny (Figs. 10, 12, 15), energy-based methods (§VI-B, analytically).

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| canny-edge-detector | "We pick Canny's scheme [4] as a representative of this class of detectors" (§VI-A) | compared_with | medium | Peer edge-detection route, compared qualitatively (Figs. 10, 12, 15). The comparison is of whole edge-detection chains, one of which can reuse Canny's thinning and linking (Fig. 17). Host would be the Canny page (older) under the tiebreaker. Not confirmed. |
| canny-edge-detector | "using the 'noise estimator' described by Canny [4]" (§V) | none | medium | One optional way to set $K$; the alternative is a hand-set value. |
| witkin1983-scale-space, koenderink1984-structure-of-images | "we suggest a new definition of scale-space" (Abstract); §III replaces Koenderink's constant coefficient | none (no algorithm page) | high | Linear scale space is covered by the scale-space concept page: candidate prerequisite. |
| energy-minimization | "anisotropic diffusion may be seen as a gradient descent on some energy function" (§VI-B) | none (shared concept) | high | The correspondence drops the data term. |
| Geman-Geman [6], Marroquin [15], Blake-Zisserman [2] (not registered) | flux functions from their local energies "are similar to the shape of flux function that the analysis in Section IV-B suggests" (§VI-B) | none (no id) | high | - |
| Hummel [7] (not registered) | a version of the maximum principle "is equivalent to causality" (§I) | none (no id) | high | Source of the causality argument. |

# Connections

- Builds on: witkin1983-scale-space, koenderink1984-structure-of-images, canny1986-edge (noise estimator, thinning and linking); Hummel [7], maximum principle of Nirenberg [17] and John [10] (not registered). The authors' 1987 workshop paper [18] has nearly the same title; the three criteria of §II are cited to it.
- Enables: the paper names analog VLSI and massively parallel implementations (§V, §VII). Atlas-side observation (derived, not from this paper): the KAZE page uses the two conductance functions.
- Refutes / supersedes: none stated.

# Suspected misprints and inconsistencies

1. Neighbour naming: Eq. 8 defines N, S, E, W as $(i-1,j)$, $(i+1,j)$, $(i,j+1)$, $(i,j-1)$; Fig. 7 labels them N $=I_{i,j+1}$, S $=I_{i,j-1}$, E $=I_{i+1,j}$, W $=I_{i-1,j}$. The two differ by an axis convention.
2. Eq. 9 puts $c_N$ at $(i+\tfrac12, j)$ and $c_S$ at $(i-\tfrac12, j)$; with Eq. 8 the N neighbour is $(i-1,j)$, so the two half-indices are swapped.
3. Eq. 19 has the opposite sign to what the definition given before it yields: $\phi = -\dot V$ turns Eq. 18 into $A\sum\phi(z_i - z_j) = -A\sum\phi(z_j - z_i)$, and with $V$ minimal at zero it makes $c = \phi(s)/s$ negative. $\phi = \dot V$ gives Eq. 19 with $c$ positive.
4. Appendix: $\partial_T D$ ("top") is defined at $t = a$ and $\partial_B D$ ("bottom") at $t = b$. The theorem (maximum on the side and bottom), the corollary and the "top face $I(x,y,t_f)$" of §IV-A need the opposite: initial face $t = a$ in $\partial_B D$, final face $t = b$ in $\partial_T D$.
5. Appendix proof: the inequality is printed $C f_t - c\,\Delta f - \nabla c\cdot\Delta f \ge 0$; the last term should be $\nabla c\cdot\nabla f$. Eq. 22 has no factor $\tfrac12$ on the second-order Taylor term (no effect on the argument).
6. §IV-A calls Eq. 3 a special case of "a more general class of elliptic equations"; it is parabolic (the cited Nirenberg title says parabolic).
7. Eqs. 1-2: a Gaussian of variance $t$ solves $I_t = \tfrac12\Delta I$, not $I_t = \Delta I$ (which corresponds to variance $2t$).
8. Fig. 15 shows nine panels; its caption lists six variances.
9. §V cites Figs. 9-14 for hand-set $K$ and Fig. 12(b), inside that range, for the noise estimator; which figures used which is not clear.
10. §VI-A: "multiple sales" for "multiple scales".
11. §VI-B says that the data term "makes the energy function nonconvex". Derived: with the saturating $V$ of Fig. 18(a) the a priori term is itself nonconvex (its flux decreases beyond the threshold), and a convex data term would not be the cause.

Checked by this note's runs: misprint 2 (coefficients assigned with the printed half-indices break the conservation of the mean; Eq. 10 keeps it), misprint 3 (signs), misprint 7 (an impulse under $g \equiv 1$ has variance $2\lambda n$ per axis after $n$ iterations).

# Not stated

- Values of $K$ and of $\lambda$ used for any figure; grey-value range; image sizes other than the 480 lines of the Canaletto image.
- Which $g$ was used for Figs. 10 and 11.
- Stopping rule or how to choose the number of iterations; relation between iteration count and Gaussian variance.
- Gradient threshold, thinning and linking settings for Figs. 12, 16, 17.
- Any experiment with added noise, any error measure (MSE, PSNR), any running time or hardware.
- Colour or multichannel images; regularisation or pre-smoothing of the gradient; well-posedness of the continuous problem.

# Atlas update plan

No page describes this method. It is a distinct method with a compact core (Eqs. 3, 4, 7, 10) and two conductance functions. No relation is confirmed, so no `Relations:` line is recorded.

## NEW: perona-malik-diffusion
Type: algorithm
Category: image-formation (filtering and scale; family to be chosen with the wave)
Primary source: this paper
- Goal: scale space with sharp, fixed region boundaries; the three criteria of §II.
- Algorithm: Eqs. 3-4; flux $\phi$, sign of $\phi'$ (Eqs. 5-6); Eqs. 7, 8, 10; the two $g$; adiabatic border; note that Eq. 10 is a diagonal-tensor variant.
- Implementation: $\lambda \le 1/4$; discrete maximum principle (Eq. 11); $K$ from the 90 % point of the gradient-magnitude histogram or by hand; use one index convention (misprints 1-2).
- Remarks: flux peaks differ for the two $g$ at equal $K$ (mark derived); no data term, iteration count is the scale; noise limitation of §VII; quote the paper's stability statement as the authors' claim and mark that no well-posedness result is given.
- Prerequisites candidates: scale-space, image-gradient.
- Relations: candidates compared_with canny-edge-detector (medium), see the table, and feeds_into kaze (KAZE §3.1 takes Eq. 3 and both conductance functions from this paper); not confirmed.
- References: this paper; canny1986-edge; witkin1983-scale-space; koenderink1984-structure-of-images.

## UPDATE: scale-space
Section: Mathematical Description (after "Heat equation connection")
- Nonlinear scale space: Eq. 3 with $c = g(\|\nabla I\|)$; causality by the maximum principle (§IV-A); coarse-scale edges keep their positions (§II, §III). Link to the new page.

## UPDATE: kaze
Section: "Why the diffusion is nonlinear" or "Conductivity functions"
- Link the Perona-Malik conductivities to the new page. Keep the smoothed-gradient variant attributed to KAZE's sources; this paper uses the gradient of the unsmoothed current image.

## UPDATE: canny-edge-detector
Section: none required
- Only if the compared_with relation is confirmed: a comparison section, which needs the Canny research note as well.

# Provenance

- Eqs. 1-2, Koenderink's criteria: §I, p. 629; Fig. 1.
- Weaknesses and the three criteria: §II, p. 630; Figs. 2, 3.
- Eq. 3, edge estimate, properties of $g$, Eq. 4: §III-IV, pp. 630-631; Fig. 4.
- Maximum principle: §IV-A, p. 631; Appendix, Eqs. 20-23, pp. 637-638.
- Edge enhancement, Eqs. 5-6, Figs. 5-6: §IV-B, pp. 631-632.
- Eqs. 7-9: §V, p. 632. Eqs. 10-13, Figs. 7-8, conductance functions, $K$: §V, pp. 633-634.
- Comparisons: §VI, pp. 634-637; Figs. 9-17, pp. 634-636; Eqs. 14-19, Fig. 18, pp. 636-637.
- Conclusion and limitations: §VII, p. 637.
