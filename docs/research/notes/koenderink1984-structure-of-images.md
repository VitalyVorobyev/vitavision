---
paper_id: koenderink1984-structure-of-images
title: "The Structure of Images"
authors: ["J. J. Koenderink"]
year: 1984
url: https://doi.org/10.1007/BF00336961
created: 2027-01-02
relevant_atlas_pages: [scale-space, image-pyramid, convolution]
---

Cache edition note: the cached PDF is the journal article, Biol. Cybern. 50, 363-370 (8 pages, received April 20, 1984), with a closing Note and no appendix. Page and section numbers below are the journal's. The paper's equations are not numbered. It uses $\Delta$ for the 2-D Laplacian.

# Setting

An image is "just a real function of two real variables", $L:\mathbb{R}^2 \to \mathbb{R}$, $L(x,y)=\lambda$; $\lambda$ is called luminance and need not be positive (§2). The problem: an image has an outer scale (extent or window) and an inner scale (resolution), and without prior knowledge of the features sought one cannot choose the right scale, so all levels of resolution have to be treated simultaneously, with links between them (§1). No noise model, sampling of $L$ or value range is assumed.

The aim is a one-parameter family $K(x,y,z)=\Lambda$ of "derived" images with $K(x,y,0)=L(x,y)$, where $z$ measures inner scale (§2). The paper's programme (§1): (1) embed the primal image in such a family; (2) study the "deep structure", the relations between features of different members; (3) mechanistic models of the visual system, not covered here.

# Core idea

Require that blurring never creates detail that has no source at finer resolution (causality), and that the blurring is the same everywhere. The paper derives that the family then satisfies the diffusion equation $\Delta K = K_t$, that is, Gaussian convolution. Because the equation is so constrained, the life of each feature across scales can be followed: extrema are annihilated with saddle points as $t$ grows, which orders light and dark blobs into a nested hierarchy. The same equation fixes how densely scale space has to be sampled, logarithmically in $t$.

# Claimed contributions

No enumerated list. The paper's own statements:

- C1: "any image can be embedded in a one-parameter family of derived images (with resolution as the parameter) in essentially only one unique way if the constraint that no spurious detail should be generated when the resolution is diminished, is applied" (abstract).
- C2: the family is governed by the diffusion equation (abstract, §2, §6); the relation "appears to have been overlooked previously" (§6).
- C3: extrema disappear one after another on blurring, so an image can be described as juxtaposed and nested light and dark blobs, each with a limited range of resolution; this gives a true ("linear") order of extrema (abstract, §4, §6).
- C4: the structure gives the sampling density required in scale space; the natural scale axis is logarithmic (abstract, §5).
- C5: a simple proof, extending to two dimensions, of the theorem that Gaussian blurring uniquely avoids spurious resolution (Note, p. 370).

# The hypotheses (§2, pp. 364-365)

Setup and hypotheses in the order the paper uses them:

1. **Family.** $K:\mathbb{R}^3\to\mathbb{R}$ with $K(x,y,0)=L(x,y)$; $z$ measures inner scale.
2. **Dependence on the level.** "I require that the family depends 'causally' on the primal image, i.e. I require the vertical derivative $K_z$ at any level to be given by a functional that depends solely on the function (or derived image) $K(x,y,z=\text{const})$."
3. **First hypothesis, causality:** "any feature at a coarse level of resolution is required to possess a (not necessarily unique) 'cause' at a finer level of resolution although the reverse need not be true." It "in effect forbids the generation of 'spurious resolution'".
4. **Second hypothesis, homogeneity and isotropy:** "The inner scale depends only on the parameter $z$, and in no way on $x$ or $y$. Thus I do not permit space variant blurring." The paper says this is not essential but simplifies the analysis greatly.

Used along the way: the primal image is generic (the Hessian does not vanish at stationary points for $z=0$; "easily eliminated later on"), and $K$ is differentiable (implicit). Linearity, shift invariance and a semigroup property are not listed as hypotheses.

Identification of points across scales, which motivates causality: $(x',y')$ at $z'$ is identified with $(x,y)$ at $z$ if $K(x',y',z')=K(x,y,z)$ (metrical identity) and $(x'-x)^2+(y'-y)^2$ is a local minimum (structural proximity).

# Derivation of the diffusion equation (pp. 364-365)

1. Stationary points of a derived image: $K_x=K_y=0$. They are extrema if the Hessian determinant $K_{xx}K_{yy}-K_{xy}^2$ is positive (dark blob, a minimum, if $K_{xx}+K_{yy}>0$; light blob if $<0$) and saddles if negative.
2. **Causality on level surfaces.** At an extremum the level surface $K=\Lambda_0$ in $(x,y,z)$ "should point its convex side towards the direction of decreasing resolution". Otherwise the more blurred image would have luminance values that could not be traced to less blurred ones.
3. With unit normal $\mathbf n=\mathbf p/p$, $\mathbf p=(K_x,K_y,K_z)$, the principal curvatures are $k_i = \lambda_i/\sqrt{K_x^2+K_y^2+K_z^2}$, $\lambda_i$ the roots of the bordered-Hessian determinant equation, which at the point considered reduces to
$$\lambda^2-\lambda(K_{xx}+K_{yy})+(K_{xx}K_{yy}-K_{xy}^2)=0.$$
4. At an extremum both roots have the sign of $K_{xx}+K_{yy}=\Delta K$, while convexity is defined relative to the sign of $K_z$. So the constraint is written
$$\Delta K = \alpha^2(x,y,z)\,K_z,$$
with $\alpha$ "an arbitrary but nowhere vanishing real function".
5. **From extrema to all points.** The equation "has really been derived at the location of the extrema solely"; since for an unknown image the extrema may be anywhere, it must hold everywhere, hence the function $\alpha(x,y,z)$.
6. Homogeneity and isotropy make $\alpha$ depend on $z$ only. A new parameter $t=\varphi(z)$, $\varphi$ monotonically increasing, gives
$$\boxed{\;\Delta K = K_t\;}$$
the heat conduction or diffusion equation, which "governs the deep structure of the image".

Derived: $t=\int dz/\alpha^2(z)$. The condition at the extrema is a sign condition, $\operatorname{sgn}\Delta K=\operatorname{sgn}K_t$; other evolutions also satisfy it (for example a positive factor that depends on derivatives of $K$). Linearity enters by taking $\alpha$ to be a function of position and scale, then of scale only, not of the image.

**Conventions.** Diffusivity 1, no factor $\tfrac12$. The kernel is
$$K(\mathbf r,\mathbf r') = \frac{\exp(-|\mathbf r-\mathbf r'|^2/4t)}{4\pi t},$$
so, derived, $t=\sigma^2/2$. Increasing $t$ is decreasing resolution. Any derived image at level $t$ can be obtained from the one at $t'<t$ by a Gaussian convolution. The paper then states: "if spurious resolution is prohibited (the first hypothesis), then the family of gaussians is unique (Note 1)" (p. 365).

**Boundary condition** (p. 365). On the whole plane, $K(x,y,0)=L(x,y)$. On a finite region $S$: first solve $\Delta L^*=0$ with $L^*=L$ on $\partial S$, then solve the heat equation with $K(x,y,0)=L(x,y)-L^*(x,y)$ and $K(\partial S,t)=0$. $L^*$ is invariant under the blurring. Derived: this is a Dirichlet condition, and the free-space kernel above does not solve the finite-region problem.

# Superficial structure (§3)

To delimit a blob, 1-D methods (extrema, or inflection points as in Witkin) do not transpose easily to 2-D. Parabolic curves ($K_{xx}K_{yy}-K_{xy}^2=0$) and zero-crossings $\Delta L=0$ (Marr et al.) can both fail to enclose single extrema. The paper uses the family of equiluminance curves instead (Koenderink and van Doorn 1979).

For a generic image (stationary points isolated, Hessian determinant non-zero there, stationary values distinct), the singular equiluminance curves are points at the extrema and self-intersecting curves at the saddles (Maxwell's "false extrema"). Each saddle's curve has two loops, which define two disjoint families of closed equiluminance curves; inclusion gives a partial order of nested extrema and false extrema. After subtracting the invariant image $L^*$ the image boundary is itself a closed equiluminance curve.

# Deep structure (§4)

**Extrema under blurring** (p. 366): "the total number of extrema cannot increase, and generally decreases if the blurring is sufficiently strong. A single process accounts for this (an immediate consequence of Thom's theorem (Thom, 1972): when $t$ is increased it may happen that an extremum merges with a saddle-point, whereon both are annihilated." This is said of 2-D images.

The local model of the event (stated to satisfy the diffusion equation):
$$K(x_0+\delta x, y_0+\delta y, t_0+\delta t)=\Lambda_0+\frac{\delta x^3}{6}+\frac{\delta y^2}{2}+\delta t\,(\delta x+1).$$
For $\delta t<0$ the extremum is at $\delta y=0$, $\delta x=\sqrt{-2\,\delta t}$ and the saddle at $\delta x=-\sqrt{-2\,\delta t}$; afterwards both have vanished. $K(x,y,t_0)$ is not generic; in practical cases all but a finite number of isolated derived images are.

**1-D against 2-D: what the paper says and what holds.**

- The paper states non-increase of extrema for 2-D, with Thom's theorem as the only reason. The remark in the Note that the 1-D case follows from the 2-D one is about the uniqueness of Gaussian blurring, not about counting extrema.
- Derived (counterexample to the 2-D count): $F = x^3 - 6x(t+y^2) + y^2 + 2t$ satisfies $\Delta F = F_t = 2-6x$. Stationary points on $y=0$ are $x=\pm\sqrt{2t}$. There is none for $t<0$; for $0<t<1/72$ the point $x=+\sqrt{2t}$ is a minimum and $x=-\sqrt{2t}$ a saddle. The only other stationary points, at $x=\tfrac16$, $y=\pm\sqrt{1/72-t}$, are saddles. So increasing $t$ creates an extremum and saddle pair, and the number of extrema goes from 0 to 1. At the new minimum $F_t=2-6\sqrt{2t}>0$: it rises, so it is not enhanced. This is compatible with the level-surface condition of step 2 above (every value of the new minimum exists at finer scale) but not with the count on p. 366.
- A bounded example is the two hills joined by a narrow sloping ridge, which [lindeberg1994-scale-space] (§4.4) reports after Lifshitz and Pizer (1990): blurring erodes the ridge and the lower hill becomes a maximum. Derived (own run on a 512 x 512 grid): one maximum in the input, two from $\sigma=2$ to $\sigma=32$, one again at $\sigma=40$.
- Three statements have to be kept apart. (a) Causality: no level surface starts at a coarser scale; this is the hypothesis here, formalised as a curvature condition at extrema. (b) Non-enhancement: maxima do not rise and minima do not fall with $t$; the paper does not word it, but its condition $\Delta K=\alpha^2K_z$ at extrema has exactly this sign (derived), and [lindeberg1994-scale-space] (§4.8) states the equivalence with (a). (c) No increase in the number of extrema: claimed on p. 366, true in 1-D, false in 2-D.

**Projection between scales.** Requiring corresponding points of successive images to have equal luminance and to be as close as possible gives orbits that are integral curves of
$$\mathbf s=(-K_tK_x,\;-K_tK_y,\;K_x^2+K_y^2),$$
from $\nabla K\cdot d\mathbf r+K_t\,dt=0$ and motion along the gradient, $d\mathbf r/dt=-(K_t/\nabla K\cdot\nabla K)\,\nabla K$. The singularities of $\mathbf s$ are the stationary points of the images.

**Ranges and realms.** Projecting a derived image down to the primal plane leaves blank one disc-like region per extremum-saddle pair, with the saddle on its border and the extremum inside: the "range" of the extremum, taken to define the blob (Fig. 2). Ranges at intermediate levels sweep tube-like volumes in scale space, closed at the top where the pair merges: "realms" (Fig. 3). Realms can be juxtaposed and nested to arbitrary depth, and their boundaries never meet. A blob can be identified while $t$ is below the value at which its extremum meets its saddle; its range of existence runs from the top of its realm to the next lower top of any included subrealm. There is "some evidence" that long-lived features are the most conspicuous (citing Witkin).

**What determines the image** (pp. 367-368). A highly blurred image cannot be deblurred by down-projection, which leaves the ranges blank. A complete description: the image at a coarse level, the luminance on the loci of extrema (curves in $(x,y,t)$), and the geometry of the down-projecting paths. The paths alone determine the image up to $K'=\alpha K+\beta$: a relabelling $K'=\Phi(K)$ must still satisfy $\Delta K'=K'_t$, equivalent to $\Phi''|\nabla K|^2+\Phi'(\Delta K-K_t)=0$, so $\Phi''=0$.

**Logical filtering in scale** (p. 368). Within a range solve $\Delta L'=0$ with $L'=L$ on its boundary and lift off the detail $L-L'$; the primal image is then a superposition of light and dark blobs, and the diffusion of the sum is the sum of the diffusions, so one can keep or blur blobs by their scale range.

**Deblurring** (p. 368). Running the diffusion backwards enhances, but may terminate: $\exp(-(x^2+y^2)/4\mu)/4\pi\mu$ can only be sharpened to $t=-\mu$, where it is an impulse.

# Sampling of scale space (§5)

Basic solutions: $\varphi(\mathbf r,t)=\exp(-|\mathbf r|^2/4t)/4\pi t$ and $\psi(\mathbf r,t)=\operatorname{Re}\exp(-i\mathbf k\cdot\mathbf r-k^2t)$. Luminance is measured with relative accuracy $\exp(-R)$, $R\gg1$, that is $R/\ln2$ bits.

| Quantity | Paper's value |
|---|---|
| Radius of a cell collecting $1-e^{-R}$ of the flux | $2\sqrt{tR}$ |
| Centre spacing at which cells are said to sample uncorrelated fluxes (uncorrelated ground plane) | $\sqrt{tR}$ |
| Decay length in $t$ of wavelength $\lambda=2\pi/k$ | $1/k^2=\lambda^2/4\pi^2$ |
| Spectrum width from a white start | $1/\sqrt{2t}$ |
| Highest significant frequency | $k_{max}=\sqrt{R/t}$ |
| Nyquist spacing | $d=\pi/k_{max}=\pi\sqrt{t/R}$ |
| Scale step for accuracy | $\delta t<\sqrt2\,e^{-R/2}d^2/\pi^2$ |
| Scale step for stability of $I+\delta t\,\Delta I$ | $\delta t<2d^2/\pi^2$ |
| Relative step | $\delta t/t=\sqrt2\,e^{-R/2}/R=$ const |
| Resolution cell in $(\mathbf r,q)$, $q=1/t$ | $\xi=\Delta q\,\Delta\mathbf r=\sqrt2\,\pi^2e^{-R/2}/R^2$ |
| Samples for $N$ image elements | $M=N e^{R/2}/\sqrt2$; about $7N$ at 1 % accuracy |

Stability argument: one explicit step $I(\mathbf r,\delta t)\approx I(\mathbf r,0)+\delta t\,\Delta I(\mathbf r,0)$ has transfer function $1-\omega^2\delta t$, whose magnitude must stay below 1. Hence the sample planes are spaced logarithmically in $t$: no preferred scale. A "blob" of area $\Delta A$ exists only over a resolution interval $\Delta q=\xi/\Delta A$. The pyramids in use at the time (Burt et al. 1981) are much coarser than this, so the derived family cannot be obtained from them except from the primal image again; the correctly sampled stack is itself a slowly tapering pyramid.

Derived, for an implementer: the limit $2d^2/\pi^2$ uses the continuous symbol $-\omega^2$ at a single frequency $\pi/d$. The paper gives no discrete Laplacian. With the 5-point stencil in 2-D the explicit limit is $\delta t\le d^2/4$; with a spectral Laplacian the corner frequency $|\omega|^2=2\pi^2/d^2$ gives $\delta t<d^2/\pi^2$.

# Relation to the Laplacian and zero-crossings (§6)

The family is redundant, since one plane already contains all information. $K_t$ is equivalent to $\Delta K$, "and thus it is just Marr and Hildreth's (1980) scheme". For $\psi$, $K_t=-k^2\exp(-k^2t)\cos\mathbf k\cdot\mathbf r$: at fixed $t$ the primal spectrum seen through a bandpass filter of "relative (half-height) bandwidth of 0.5" (the definition of this bandwidth is not given; derived, the half-height points of $k^2e^{-k^2t}$ are 1.76 octaves apart). The curves $K_t=0$ are Marr and Hildreth's zero-crossings, here singled out as locally stable under erosion.

# Assumptions

1. Causality and homogeneity-isotropy (hypotheses above).
2. Genericity of the primal image for the topological statements; non-generic derived images are isolated.
3. $K$ smooth enough for the curvature argument.
4. Sampling results: $R\gg1$, cells on an uncorrelated ground plane.

# Failure regime

Stated: down-projection cannot reconstruct the primal image from a blurred one; backward diffusion may terminate at finite $t$; pyramid structures introduce severe quantisation effects.

Not stated: noise, discretisation of the Laplacian, linking of extrema in sampled data, behaviour of non-generic (symmetric) images beyond the remark above, creation events. No experiment, image, error measure, running time or hardware is reported.

# Numerical sensitivity

The accuracy and stability bounds of §5 are the only numerical analysis. The number of samples grows exponentially with $R$.

# Suspected misprints and internal inconsistencies

1. p. 365: "we consider the case $K_x=0$, $K_y=0$, $K_z=0$". Reason: the surface needs $K_z\neq0$; the reduced quadratic follows from $K_x=K_y=0$, $K_z\neq0$.
2. p. 366, genericity list: "$K_{xx}K_{yy}-K_{xy}^2=0$ at stationary points" should be $\neq0$ (p. 364 says it never vanishes).
3. p. 366: "For $t>0$ both have vanished" should be $\delta t>0$.
4. p. 366: "$dL=\nabla K\cdot d\mathbf r+K_t\,dt=0$" should be $dK$.
5. p. 366: "the total number of extrema cannot increase" in 2-D is false (see the counterexamples above).
6. p. 367: $\mathbf s\wedge(\mathbf s-(\mathbf s\cdot\mathbf e_t)\mathbf e_t)$ is said to give the normal to the surfaces $K=$ const. Derived: it is horizontal and perpendicular to $\nabla K$, hence tangent to the surface (the equiluminance direction); the normal follows from it together with $\mathbf s$.
7. p. 368: relative error printed as $\varepsilon\le d^4\delta t^2/2\pi^4$. Reason: the second-order term is $k^4\delta t^2/2=\pi^4\delta t^2/(2d^4)$, which also gives the printed step condition.
8. p. 369: resolution-space volume $L^2q_{max}=\pi^2L^2/R^2\delta^2$. Derived: with $d=\pi\sqrt{t/R}$ and $\delta=d$ one gets $q_{max}=\pi^2/(R\delta^2)$, a single power of $R$, which would give $M=NRe^{R/2}/\sqrt2$. The printed $M$ and "$7N$" follow from the $R^2$ form. $\delta$ is only called "resolution".
9. p. 368: cells of radius $2\sqrt{tR}$ at spacing $\sqrt{tR}$ overlap strongly, yet are said to sample uncorrelated fluxes. Meaning unclear.
10. References: Marr, Poggio and Ullman is dated 1977 with J. Opt. Soc. Am. 69 (volume 69 is 1979); Witkin is given as pp. 1019-1021 (the paper ends on 1022).

# Applicability

- Use when: justifying Gaussian (diffusion) scale space for 2-D images; reasoning about blob lifetimes and scale sampling.
- Don't use when: arguing that blurring in 2-D cannot increase the number of extrema.
- Compared against: pyramid structures (Burt et al. 1981) and zero-crossing schemes (Marr and Hildreth), in prose only.

# Stated relations

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| witkin1983-scale-space | the 1-D uniqueness theorem "was brought to my attention by Andrew Witkin ... Apparently the proof was complicated and yielded no intuitive insight" (Note); inflection-based blobs are "not easily transposed to two dimensions" (§3) | none (concept-level: 2-D treatment of the same family) | high | both feed the scale-space concept page |
| marr1980-edge-detection | $K_t$ "is just Marr and Hildreth's (1980) scheme (although these authors arrived at their method in a different, rather ad hoc, manner)" (§6) | none (no Atlas method page for either) | high | the zero-crossing curves $\Delta L=0$ "suffer from the same drawback" for delimiting blobs (§3, citing Marr et al.) |
| none registered | "hierarchical 'pyramid' structures ... are all much coarser than this" (§5) | none | high | target is Burt, Hong and Rosenfeld 1981, not registered; not `burt1983-laplacian-pyramid` |

# Connections

- Builds on: [witkin1983-scale-space] (the term "scale space", multi-scale analysis in 1-D); the author's work on the topology of 2-D scalar fields (Koenderink and van Doorn 1979) and on simultaneous resolution in the visual system (1978, 1982); Cayley, Maxwell, Thom (not registered).
- Enables: the axiomatic literature reviewed in [lindeberg1994-scale-space].
- Refutes / supersedes: none.

# Atlas update plan

No new page: the paper belongs to the `scale-space` concept.

## UPDATE: scale-space
Section: Mathematical Description, Axiomatic characterization / Heat equation connection
- Hypotheses as stated: causality, homogeneity and isotropy, for a family whose scale derivative depends only on the current level. Result $\Delta K=K_t$ with $t=\sigma^2/2$, the convention the page already uses.
- The paper states that extrema cannot increase in number in 2-D; the page's sentence that new extrema can be created in 2-D is correct but contradicts this paper, and its source is [lindeberg1994-scale-space] §4.4.
- The equivalence of causality with non-enhancement of extrema is not formulated in this paper; its source is [lindeberg1994-scale-space] §4.8.

Section: Discrete scale-space pyramids
- Logarithmic spacing of scale levels follows from the accuracy argument of §5 (constant $\delta t/t$).

Section: References
- The entry calls this the "First proof that Gaussian smoothing is necessary". The paper's Note credits an earlier 1-D theorem learned from Witkin and claims a simple proof in 2-D; the page's wording is that of [lindeberg1994-scale-space] §4.2 ("The first proof of the necessity of Gaussian smoothing for scale-space representation was given by Koenderink (1984)"), so attribute it to that survey and mention the earlier 1-D theorem.

## UPDATE: image-pyramid
Section: where scale sampling is discussed
- Koenderink's remark that pyramids of the time are much coarser than accurate sampling of scale space requires (optional).

# Provenance

- Abstract, inner and outer scale, programme: abstract, §1, pp. 363-364.
- Image, family, hypotheses, identification of points: §2, p. 364.
- Curvature argument, $\Delta K=K_t$, boundary condition, kernel, uniqueness: pp. 364-365.
- Equiluminance curves and genericity: §3, pp. 365-366.
- Extrema and saddles, local model, Fig. 1, projection field: §4, p. 366.
- Ranges, realms, Figs. 2-3, what determines the image, logical filtering, deblurring: pp. 366-368.
- Sampling: §5, pp. 368-369.
- Conclusions, relation to Marr and Hildreth: §6, pp. 369-370.
- Note on uniqueness, references: p. 370.
