---
paper_id: marr1980-edge-detection
title: "Theory of Edge Detection"
authors: ["D. Marr", "E. Hildreth"]
year: 1980
url: https://doi.org/10.1098/rspb.1980.0020
created: 2027-01-02
relevant_atlas_pages: [canny-edge-detector, scale-space, image-gradient, convolution]
---

Cache edition note: the cached PDF is a scan of the journal article, Proc. R. Soc. Lond. B 207, 187-217 (31 pages; received 22 February 1979). Page numbers below are the journal's. Equation numbers restart in the appendices: Appendix B's equations (3)-(6) reuse numbers of the main text, so they are cited as "App. B eq. n".

# Setting

Detection and symbolic description of intensity changes in a grey-level image $I(x,y)$, as a computational theory of early human vision. The output is the "raw primal sketch": zero-crossing segments per channel, then edge-segments, bars, blobs and terminations with attributes (position, orientation, contrast, length, width) (abstract; §Combining information; Fig. 8). The second half of the paper maps the scheme onto psychophysics and neurophysiology (pp. 205-212).

Input assumptions the paper states: natural images, with intensity changes over a wide range of scales (p. 189); the physical causes (illumination changes, changes in surface orientation or distance, changes in reflectance) are spatially localised at their own scale (p. 189). For the biological model the convolution is "probably" on linear intensity values, not their logarithms (p. 208). No noise model, no grey-level range and no image size requirement are stated.

# Core idea

Smooth the image with Gaussians of several sizes, and at each size find the zero-crossings of a second derivative of the smoothed image (pp. 189-193). Under a condition of linear variation of intensity along an edge, the oriented second derivative can be replaced by the rotationally symmetric Laplacian, so one filter $\nabla^2 G * I$ per size is enough (pp. 193-194, App. A). The zero-crossings of each filter are cut into short oriented segments with an amplitude (the slope at the crossing) (pp. 194-195). Segments that coincide in position and orientation across channels of adjacent sizes are taken to come from one physical cause and are merged into a description of the image (pp. 201-205).

# Claimed contributions

The paper has no enumerated list. Its own statements:

- C1: "An appropriate filter for this purpose at a given scale is found to be the second derivative of a Gaussian", and under "some simple conditions" the filter need not be orientation-dependent, so changes are "best detected by finding the zero values of $\nabla^2 G(x,y) * I(x,y)$" (abstract, p. 187).
- C2: zero-crossing segments represent each channel, and "evidence is given that this representation is complete" (abstract, p. 187). The body words it as "there are grounds for believing" and "probably completely" (p. 195).
- C3: rules for combining the segments of different channels into the raw primal sketch, from the spatial localisation of physical causes (abstract; pp. 201-205).
- C4: the theory "explains several basic psychophysical findings" and gives the basis for a physiological model of simple cells (abstract).
- C5: the ideas of using the Laplacian in a band-limited situation and of using its zero-crossings "do not appear in the computer vision literature" (p. 200). Narrow bandpass differential operators first appeared, per the authors, in Marr and Poggio (1979), "also the first theory to depend primarily on zero-crossings" (p. 200).

# Smoothing filter (pp. 189-192)

Two requirements: small variance $\Delta\omega$ of the filter's spectrum (to restrict the range of scales) and small spatial variance $\Delta x$ (each output is an average of nearby points). They are tied by $\Delta x\,\Delta\omega \ge \tfrac14\pi$, and "only one distribution" (the Gaussian) optimises the relation (Leipnik 1960) (p. 191; the printed bound cannot hold for Eqs. 1-2, see misprint 13):

$$
G(x) = \frac{1}{\sigma(2\pi)^{1/2}} \exp\!\left(-x^2/2\sigma^2\right), \qquad \tilde G(\omega) = \exp\!\left(-\tfrac12 \sigma^2\omega^2\right). \tag{1, 2}
$$

In two dimensions the page prints $G(r) = (\tfrac12\pi\sigma^2)\exp(-r^2/2\sigma^2)$ (p. 191). Derived: the normalised Gaussian is $G(r) = \frac{1}{2\pi\sigma^2}\exp(-r^2/2\sigma^2)$, and only this one reproduces the paper's $\nabla^2 G$ below.

# Zero-crossings of a second derivative (pp. 192-194)

An intensity change is a peak in the first directional derivative, "or equivalently" a zero-crossing in the second; the authors say the change may be defined this way (p. 192).

$$
f(x,y) = D^2\,[G(r) * I(x,y)] = D^2 G * I(x,y). \tag{3, 4}
$$

$$
G''(x) = \frac{-1}{\sigma^3(2\pi)^{1/2}} \left(1 - \frac{x^2}{\sigma^2}\right) \exp\!\left(-x^2/2\sigma^2\right). \tag{5}
$$

**Direction** (p. 193, Fig. 3). At a straight edge along the $y$-axis the second directional derivative is zero in every direction at the edge, but non-zero nearby in every direction except along $y$. The chosen derivative is the one perpendicular to the local line of zero-crossings.

**Laplacian** (pp. 193-194). $\nabla^2$ is "the only orientation-independent second-order differential operator". In two dimensions (unnumbered, p. 194):

$$
\nabla^2 G(r) = -\frac{1}{\pi\sigma^4}\left[1 - \frac{r^2}{2\sigma^2}\right] \exp\!\left(-r^2/2\sigma^2\right).
$$

**Sign convention.** As written, $G''$ and $\nabla^2 G$ are negative at the centre and positive in the surround. The drawings show the opposite sign: Fig. 2a (captioned $G''$) has a positive central lobe and negative side lobes, Fig. 2c (captioned $\nabla^2 G$) a bright centre, and Fig. 11c draws $\nabla^2 G$ with a positive peak. The biological model speaks of on-centre and off-centre parts of $\nabla^2 G * I$ (pp. 207-208). Zero-crossing positions do not depend on the sign; the sign of contrast does. The text does not name the sign used in the computed examples, but Fig. 4 shows it: the dark wires of image (a) come out black, that is negative ("positive values are shown white"), so the computed filter has the positive centre of the drawings, $-\nabla^2 G$ of the printed formula.

## When zero-crossings of the Laplacian coincide with edges (p. 193-194, App. A)

**Theorem 1** (p. 214, Fig. 10). $l$ is an open segment of the $y$-axis containing the origin, $f$ is twice continuously differentiable, $N(l)$ an open 2-D neighbourhood of $l$, and $\partial^2 f/\partial x^2 = 0$ on $l$. "Then, if $\partial f/\partial y$ is constant in $N(l)$, the slope of the second directional derivative taken perpendicular to $l$ is greater than the slope of the zero-crossing along any other line through O." The proof: along direction $\theta$,

$$
\frac{\partial^2 f}{\partial \Omega^2} = f_{xx}\cos^2\theta + f_{xy}\,2\sin\theta\cos\theta + f_{yy}\sin^2\theta = f_{xx}\cos^2\theta,
$$

because $f_{xy} = f_{yy} = 0$. The text calls the hypothesis the **condition of linear variation**: "the intensity variation near and parallel to the line of zero-crossings should locally be linear" (p. 193).

Derived: under the hypothesis the slope along direction $\theta$ at the origin is $f_{xxx}\cos^3\theta$, so the strict maximum at $\theta = 0$ needs $f_{xxx} \neq 0$, and the slope argument uses a third derivative although the theorem assumes only two.

**Theorem 2** (p. 215). $f$ real-valued, twice continuously differentiable on the plane, $l$ an open segment of the axis $x = 0$. The conditions (i) $\nabla^2 f = 0$ on $l$ and (ii) $\partial^2 f/\partial x^2 = 0$ on $l$ "are equivalent if and only if $f(0,y)$ is constant or linear on $l$". Proof: if $f(0,y)$ is linear then $f_{yy} = 0$ on $l$; conversely, if both vanish on $l$ then $f_{yy} = 0$ there.

Derived: what the proof shows is (a) $f_{yy}=0$ on $l$ implies (i) $\Leftrightarrow$ (ii), and (b) (i) and (ii) both true imply $f_{yy}=0$. It does not show that equivalence of two false conditions implies linearity: for $f = x^2 + y^2$ both conditions are false on $l$, hence equivalent, and $f(0,y) = y^2$ is not linear. The usable content is (a).

The text reads theorem 2 as: if the variation in $G * I$ is linear "along but not necessarily near" a line of zero-crossings, the zero values of the Laplacian detect and accurately locate them (p. 194). The authors assume the condition holds approximately in smoothed images (p. 193-194). If intensity varies along a segment "in a very non-linear way", $\nabla^2 G$ sees the zero-crossing displaced to one side (p. 194).

Both theorems concern a straight segment. Curved edges are handled only by the statement that in a band-limited image a zero-crossing line can always be divided into small segments each of which approximately obeys linear variation (p. 194).

## Zero-crossing segments and amplitude (pp. 194-195)

- A **zero-crossing segment** is "a linear segment $l$ of zero-crossings in the second directional derivative operator whose direction lies perpendicular to $l$" (definition 1).
- The **amplitude** $\nu$ is defined (definition 2) "as the slope of the directional derivative taken perpendicular to the segment". The explanation that follows models a narrow bandpass output near the crossing as $\nu \sin\omega x$, whose slope at the origin is $\nu\omega$, so that for a measured slope $s$, $\nu = s/\omega$; $1/\omega$ is a space constant that scales with the required sampling interval.

## The zero-crossing rule on a pixel grid

Not given. Figs. 4-6 show "the loci of zero values" of the filtered image (p. 200) but no sign-change test, neighbourhood, sub-pixel interpolation, slope threshold or linking procedure is described. The only explicit sign-change rule is in the neural model: if an on-centre cell is active at P and an off-centre cell at a nearby Q, then $\nabla^2 G * I$ passes through zero between them, so an AND of the two detects a segment; several such pairs in a row, ANDed, detect an oriented segment (pp. 208-209, Fig. 9).

# Filter width w and sigma

- Figure captions give $w = 2\sigma$ (Fig. 4: $w = 2\sigma = 8$; Fig. 6: $w = 2\sigma = 6$, 12 and 24 pixels).
- $w$ is the width of the central excitatory region of the receptive field (p. 203); the foveal values 3.1' and 6.2' are stated for "the one-dimensional projection of the widths $w$" (p. 208).
- Derived: $2\sigma$ is the distance between the zeros $x = \pm\sigma$ of $G''(x)$ (Eq. 5). The 2-D $\nabla^2 G(r)$ above is zero at $r = \sqrt2\,\sigma$, so the diameter of its central disc is $2\sqrt2\,\sigma$, not $w = 2\sigma$. The two agree through the projection: $\int \nabla^2 G\,dy = G''(x)$, so $w = 2\sigma$ is the width of the 1-D projection.

Figure settings (widths of the central region in pixels): Fig. 1, Gaussian smoothing with $\sigma = 8$ and $\sigma = 4$ on a 320 x 320 image; Fig. 4, $w = 8$; Fig. 5, $w = 12$ for columns (a),(b) and 18 for (c),(d); Fig. 6, $w = 6, 12, 24$, said to span approximately the range of foveal filters; Fig. 8, $w = 9$ and 18.

The truncation radius or size of the discrete mask is not stated.

# DoG and its ratio (p. 207, App. B, Fig. 11)

$$
\mathrm{DOG}(\sigma_e,\sigma_i) = \frac{1}{(2\pi)^{1/2}\sigma_e}\exp(-x^2/2\sigma_e^2) - \frac{1}{(2\pi)^{1/2}\sigma_i}\exp(-x^2/2\sigma_i^2), \tag{App. B 3, 5}
$$

$\sigma_e$ excitatory, $\sigma_i$ inhibitory space constant, with transform

$$
\widetilde{\mathrm{DOG}}(\omega) = \exp(-\sigma_e^2\omega^2/2) - \exp(-\sigma_i^2\omega^2/2). \tag{App. B 6}
$$

**Limit.** With $\sigma_e = \sigma$, $\sigma_i = \sigma + \delta\sigma$, App. B eq. 4 writes the difference of the unnormalised terms as $\delta\sigma\,(\partial/\partial\sigma)\big((1/\sigma)\exp[-x^2/2\sigma^2]\big)$, and states that this derivative equals $-(1/\sigma^2 - x^2/\sigma^4)\exp(-x^2/2\sigma^2)$, "which equals $G''$ up to a constant". So $\nabla^2 G$ is the limit of the DoG as $\sigma_i/\sigma_e \to 1$ (p. 207). The paper proves this in one dimension.

Derived: the difference in Eq. 4 is $f(\sigma) - f(\sigma+\delta\sigma) = -\delta\sigma\,\partial f/\partial\sigma$ (sign missing in Eq. 4), and hence $\mathrm{DOG} \approx -\sigma\,\delta\sigma\, G''$: the DoG (narrow minus wide) has a positive centre, opposite in sign to Eq. 5.

**Choice of ratio** (p. 216). The authors want a narrow bandwidth and enough sensitivity. Their statements: the half-sensitivity bandwidth increases very slowly up to $\sigma_i/\sigma_e \approx 1.6$, faster up to 3.0, and is then approximately constant (not so, see misprint 14); peak sensitivity is "desultory" for small ratios and reaches about 33 % at 1.6 (the excitatory component alone being 100 %). "The minimal value one would in practice choose" is around **1.6**, giving a half-sensitivity bandwidth of 1.8 octaves and a half-power bandwidth of 1.3 octaves. On p. 207 about 1.6 is called "the optimal choice on engineering grounds".

Derived check from App. B eq. 6: at ratio 1.6, half-sensitivity bandwidth 1.83 octaves, half-power 1.27, peak 0.334; in the limit ratio $\to 1$, 1.76 and 1.22 octaves. These agree with the paper's 1.8, 1.3, 33 % and with its 1.75 (half sensitivity, p. 195) and 1.2 (half power, p. 193) for the second derivative.

Fig. 11c overlays the 1.6 DoG on $\nabla^2 G$ "with the appropriate $\sigma$"; the value of that $\sigma$ is not stated. Derived: matching the zero-crossing of the 1.6 DoG gives $\sigma \approx 1.24\,\sigma_e$ (same value for the 1-D and for normalised 2-D Gaussians).

The biological model uses other ratios: 1:1.75 for Wilson's sustained channels and 1:3.0 for the transient ones (p. 206), and 1:1.75 for the proposed geniculate approximation to $\nabla^2 G$ (pp. 207-208).

# Combining channels (pp. 201-205)

**Spatial coincidence assumption** (p. 202): "If a zero-crossing segment is present in a set of independent $\nabla^2 G$ channels over a contiguous range of sizes and the segment has the same position and orientation in each channel, then the set of such zero-crossing segments may be taken to indicate the presence of an intensity change in the image that is due to a single physical phenomenon (a change in reflectance, illumination, depth or surface orientation)." (the page prints "may may be taken".) At least two channels, reasonably separated in frequency, are needed. Segments that do not coincide probably come from distinct phenomena and are described separately (p. 202, p. 212).

A zero-crossing present at wavelength $\lambda_0$ should also be present at $\lambda > \lambda_0$; where it stops, either several local changes are averaged together in the larger channel (a thin bar, recognised by two nearby crossings in the small channels), or two independent phenomena act at different scales (a shadow over a reflectance edge, recognised by displaced crossings) (p. 202).

**Case 1, isolated edge** (pp. 202-203). One crossing at the same orientation in all channels above some size that depends on channel sensitivity and edge extent. Selection criterion: take the smallest channel to which the change is essentially indistinguishable from a step and estimate contrast from it alone; with two channels of amplitudes $\nu_1,\nu_2$, an approximation to the edge amplitude is $\sqrt{\nu_1^2+\nu_2^2}$. Width: for a narrow channel of central wavelength $\lambda$, intensity increases over $\tfrac12\lambda$, "which is approximately $w$" of the most excited channel ("in fact, $\lambda = \pi w$"). The psychophysics section words the selection as the smallest channel whose zero-crossing has maximum slope (p. 210).

**Case 2, bars** (pp. 203-205). For two parallel edges of opposite contrast a distance $d$ apart, channels with wavelength above about $2d$ cannot be relied on for the positions or contrasts; only small channels ($w < d$) are used, and each edge's contrast is taken individually. Four contrast configurations (Fig. 7a). Applies when neither segment terminates and they stay approximately parallel, $w$ or less apart. Closer than $w$ of the smallest channel, the crossings overestimate the separation; if the two contrasts are opposite and of similar magnitude, the line's centre is the midpoint of the two crossings.

**Case 3, blobs and terminations** (p. 205). Small closed contours are BLOBs with length, width, orientation and average contrast; terminations get a position and orientation. Fig. 7b caption: doubly terminated bars with $l \le 3w$ are blobs.

**Implementation remarks** (p. 205). The two edges of a bar rarely have the same contrast. Small-mask crossings "weave around" more than large-mask ones, partly from image structure and partly from noise and the image tessellation; orientation has little meaning over distances shorter than $w$, so the larger mask's orientation can be used.

**Descriptor examples** (Fig. 8 caption, values as printed): BLOB (position 146 21, orientation 105, contrast 76, length 16, width 6); EDGE (position 104 23, orientation 120, contrast -25, length 25, width 4); BAR (position 118 134, orientation 120, contrast -25, length 25, width 4). Units are not stated.

# Completeness (p. 195)

Logan's (1977) theorem on zero-crossings of one-octave bandpass signals implies that with bandwidth of an octave or less the crossings would carry complete information about the filtered image. $\nabla^2 G$ has a half-sensitivity bandwidth of about 1.75 octaves, outside the theorem's range. The authors say it "seems likely" that adding the slopes extends the result, and that if so the segments would suffice to recover arbitrary intensity profiles. No proof is given.

# Examples and filter comparison (pp. 195-200)

Qualitative only. Fig. 4: zero-crossings "delineate well the visible edges" of three images. Fig. 5: an ideal one-octave bandpass filter has spatial side lobes, so strong edges produce echo zero-crossings; a square-wave approximation to the second derivative sees fewer zero-crossings, which the authors attribute to averaging over a wider range of scales.

No error measure, ground truth, noise experiment or running time is reported, and no hardware is named.

# Constants and settings

| Quantity | Value | Where |
|---|---|---|
| Uncertainty bound, as printed (misprint 13) | $\Delta x\,\Delta\omega \ge \pi/4$ | p. 191 |
| $w$ against $\sigma$ | $w = 2\sigma$ | Figs. 4, 6 captions |
| Half-power bandwidth of $G''$ | about 1.2 octaves | p. 193 |
| Half-sensitivity bandwidth of $\nabla^2 G$ | about 1.75 octaves | p. 195 |
| DoG ratio $\sigma_i/\sigma_e$ (engineering choice) | about 1.6 | pp. 207, 216 |
| DoG ratios of psychophysical channels | 1:1.75 sustained, 1:3.0 transient | p. 206 |
| Foveal $w$ of the two sustained channels | 3.1' and 6.2', scaling linearly with eccentricity | p. 208 |
| Channels at each point (Wilson and Bergen) | four, spanning about three octaves | p. 206 |
| Blob criterion | length $\le 3w$ | Fig. 7 caption |
| Wavelength and width | $\lambda = \pi w$ | p. 203 |
| Retinal adaptation constant | $K = 800$ quanta per receptor per second | p. 208 |

# Assumptions

1. Intensity changes of interest are spatially localised at their own scale (hard: it justifies both the Gaussian and the cross-channel rules).
2. Intensity in $G * I$ varies linearly along a zero-crossing line, locally (soft: otherwise crossings are displaced to one side).
3. Zero-crossing lines can be cut into short straight segments (soft).
4. Coincident segments across adjacent channels have one physical cause, and non-coincident ones have different causes (assumption, stated as such).
5. The two channels used are independent and reasonably separated in frequency.

# Failure regime

Stated by the paper: strongly non-linear variation along an edge displaces the crossing (p. 194); parallel edges closer than about $w$ are reported too far apart (p. 205); for two opposite edges $d$ apart, channels with wavelength above about $2d$ are unreliable (pp. 203-204); a shadow placed exactly on a reflectance change may not be separable from positions alone (p. 202); small-mask contours weave with noise and tessellation (p. 205).

Not stated: behaviour at corners and junctions, crossings that arise from minima of gradient magnitude (derived: a zero of the second derivative occurs at any extremum of the first, minima included; two equal steps of the same sign more than $2\sigma$ apart therefore give a third crossing between them; unequal steps need a larger distance), behaviour in flat regions where $\nabla^2 G * I$ is near zero, image borders.

Derived (own computation with the printed $\nabla^2 G$, unit-contrast shapes): the zero-crossing of a disc of radius $R$ lies outside the true boundary by about $\sigma^2/(2R)$ for $\sigma \ll R$ ($0.20$ at $R=10$, $\sigma=2$; $1.35$ at $\sigma=5$); at a 90° corner the contour passes through the vertex and bulges outwards by up to $0.30\,\sigma$ beside it.

# Numerical sensitivity

The paper gives no numerical analysis. Relevant statements: the sampling of $\nabla^2 G * I$ must be dense enough to localise crossings to hyperacuity precision, printed as "roughly to within 5'" (p. 209); convolution is "relatively expensive", the motivation for one non-oriented filter (p. 193); three measurements characterise the second derivative, and derivatives along four orientations are apparently enough in practice (p. 206). The authors also note that computer vision edge operators of the time looked at 10 to 20 image points at most, against over 500 foveal cones for the smallest psychophysical channel (p. 200).

Not stated: arithmetic precision, mask size, border handling, separability, thresholds, running time.

# Suspected misprints and internal inconsistencies

1. p. 191: 2-D Gaussian printed as $(\tfrac12\pi\sigma^2)\exp(\cdot)$. Reason: not normalised; the $\nabla^2 G$ of p. 194 follows from $1/(2\pi\sigma^2)$.
2. Figs. 2 and 11c draw $G''$ and $\nabla^2 G$ with positive centres; Eq. 5 and the p. 194 formula are negative at the centre.
3. p. 194, summary step (5): cites theorem 1 for the identity of the zero-crossing lines of (3) and of $\nabla^2$. Reason: that statement is theorem 2, as the text above the summary says.
4. p. 200: the transform of $G''$ is printed as $-4\pi^2\omega^2\exp(-\sigma^2\omega^2)$. Reason: with the convention of Eq. 2 it is $-\omega^2\exp(-\sigma^2\omega^2/2)$; with frequency in cycles per unit it is $-4\pi^2\omega^2\exp(-2\pi^2\sigma^2\omega^2)$.
5. p. 216: $\widetilde{\mathrm{DOG}}$ behaves like $\omega^2$ for $\omega$ "small compared with $\sigma_e$ and $\sigma_i$". Reason: dimensionally the condition is $\omega \ll 1/\sigma$.
6. App. B eq. 4: sign of the derivative term (see DoG section).
7. Definition 2 against the following sentences: $\nu$ is first the slope, then $s/\omega$ with $s$ the slope.
8. p. 203: "$\tfrac12\lambda$, which is approximately $w$" with "in fact, $\lambda = \pi w$". Reason (derived): then $\tfrac12\lambda \approx 1.57\,w$. Also derived: with $w = 2\sigma$ the spectral peak of $G''$ is at wavelength $\sqrt2\,\pi\sigma \approx 2.22\,w$, not $\pi w$; $\lambda = \pi w$ holds if $w$ is read as $\sqrt2\,\sigma$, the radius of the 2-D central disc.
9. p. 209: hyperacuity precision "5'" (arc minutes on the page). Reason (derived): larger than the smaller channel's $w = 3.1'$, against "extremely high precision"; seconds of arc were probably meant.
10. p. 205: "see figure 7c"; Fig. 7 has only panels (a) and (b). Fig. 1 caption refers to a panel (c) that is not labelled.
11. Fig. 11 caption says "for various values of $\sigma_e/\sigma_i$"; the axis is $\sigma_i/\sigma_e$.
12. Fig. 8: the EDGE and BAR examples have width 4 although the masks have $w = 9$ and 18. The paper's width estimate for an edge is about $w$ of the selected channel; how 4 was obtained is not explained.
13. p. 191: $\Delta x\,\Delta\omega \ge \tfrac14\pi$. Reason (derived): for Eqs. 1-2 the product of the energy spreads is $\tfrac12$ with angular frequency and $1/(4\pi)$ in cycles, both below $\pi/4$; $1/(4\pi)$ was probably meant (the 2-D Gaussian of misprint 1 has the same inverted factor).
14. p. 216: the half-sensitivity bandwidth is called "thereafter approximately constant" above $\sigma_i/\sigma_e = 3.0$. Reason: Fig. 11a keeps rising, and App. B eq. 6 gives 2.15, 2.39 and 2.61 octaves at ratios 3, 4 and 5 (derived).

# Applicability

- Use when: one wants closed-form, isotropic, multi-scale zero-crossing contours with a single filter per scale.
- Don't use when (derived from the theorems' hypotheses): intensity varies strongly along the edge, or features are closer together than the filter's central width.
- Compared against: an ideal one-octave bandpass filter and a square-wave second-derivative operator (Fig. 5), both qualitatively.

# Stated relations

No predecessor named below is registered in `docs/papers/index.yaml`, and none has an Atlas page.

| target (paper-id or slug) | paper's claim (quote + §) | proposed type | confidence | notes |
|---|---|---|---|---|
| scale-space (concept) | "one first takes local averages of the image at various resolutions and then detects the changes in intensity that occur at each one" (p. 189) | none (concept page, not a method) | high | the multi-scale premise; no relation entry follows from this paper |
| image-gradient (concept) | "there will be a corresponding peak in the first directional derivative, or equivalently, a zero-crossing in the second directional derivative" (p. 192) | none (concept page) | high | |
| none registered | Rosenfeld and Kak discuss the Laplacian for edge detection "but they do not report its having been used very effectively" (p. 200) | none | high | target is a textbook (Rosenfeld and Kak 1976), not registered |
| none registered | $G''$ "closely resembles Wilson & Giese's (1977) difference of two Gaussians" (p. 193) | none | high | psychophysics model, not registered |

# Connections

- Builds on: the primal sketch of Marr (1976); the stereo theory of Marr and Poggio (1979); Logan (1977); the channel models of Wilson and Giese (1977) and Wilson and Bergen (1979). None registered.
- Enables: [canny1986-edge] compares against the Laplacian-of-Gaussian detector (see that note; the comparison is Canny's, not this paper's).
- Refutes / supersedes: none.

# Atlas update plan

## NEW: marr-hildreth-edge-detector
Type: algorithm
Category: edge detection
Primary source: this paper. Candidate only; whether to author it is a wave-plan decision.
- Goal: contours as zero-crossings of $\nabla^2 G * I$ at one or several scales.
- Algorithm: the $\nabla^2 G$ formula with its sign; $w = 2\sigma$ and the 2-D diameter $2\sqrt2\,\sigma$ (derived); theorem 2 condition; DoG approximation at ratio 1.6; spatial coincidence across scales.
- Implementation: the paper gives no grid zero-crossing rule, mask size, threshold or border handling; any such choice must be marked as an implementation convention.
- Remarks: comparison with Canny belongs on this page (older paper hosts), written from both notes; `relations[]` need confirmation.
- References: this paper.

## UPDATE: scale-space
Section: Difference of Gaussians (DoG)
- Marr and Hildreth showed that $\nabla^2 G$ is the limit of a DoG as the ratio of space constants tends to 1 (in 1-D, App. B), and chose about 1.6 as an engineering ratio from bandwidth and sensitivity.
- Their 1.6 is the ratio $\sigma_i/\sigma_e$ of the two Gaussians. It is not the same quantity as SIFT's base blur $\sigma_0 = 1.6$.

## UPDATE: canny-edge-detector
Section: Remarks
- One bullet linking to a Marr-Hildreth comparison if that page is authored; nothing otherwise.

## UPDATE: image-gradient
Section: second-derivative edge localisation, if the page gains one
- The Laplacian's zeros coincide with those of the across-edge second derivative where intensity varies at most linearly along the (straight) edge (theorem 2).

# Provenance

- Abstract, claimed contributions: p. 187. Programme and structure: pp. 188-189.
- Smoothing filter, Eqs. 1-2, 2-D Gaussian: pp. 189-192.
- Eqs. 3-5, direction, linear variation: pp. 192-193, Fig. 3.
- Laplacian, formula, displaced crossings, summary (1)-(6): pp. 193-194.
- Segment and amplitude definitions, Logan, completeness: pp. 194-195.
- Examples and filter comparison, Fourier remark: pp. 195-200, Figs. 4-5.
- Channel widths in figures: Figs. 1, 4, 5, 6, 8.
- Spatial coincidence and parsing cases 1-3, remarks: pp. 201-205, Figs. 7-8.
- Psychophysical channels and neural model: pp. 206-209, Fig. 9. Predictions: pp. 209-211.
- Discussion: pp. 211-212.
- Theorems 1 and 2: pp. 214-215, Fig. 10. DoG: pp. 215-217, Fig. 11.
